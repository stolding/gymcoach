import Foundation
import HealthKit
import Network

/// Houdt bij of de iPhone op wifi zit (voor "alleen thuis synchroniseren").
final class NetWatch: @unchecked Sendable {
    static let shared = NetWatch()
    private let monitor = NWPathMonitor()
    private(set) var onWifi = false
    private init() {
        monitor.pathUpdateHandler = { [weak self] path in
            self?.onWifi = path.status == .satisfied && path.usesInterfaceType(.wifi)
        }
        monitor.start(queue: DispatchQueue(label: "netwatch"))
    }
}

/// Fouten met een Nederlandse uitleg voor in de app.
enum SyncError: LocalizedError {
    case noHealth, badURL, noToken, server(Int, String)
    var errorDescription: String? {
        switch self {
        case .noHealth: return "Apple Health is niet beschikbaar op dit toestel."
        case .badURL: return "Ongeldig serveradres. Voorbeeld: https://gymcoach.stolding.com"
        case .noToken: return "Apple Health is nog niet gekoppeld. Log in, dan koppelt de app dit zelf."
        case let .server(code, msg): return "Server antwoordde \(code): \(msg)"
        }
    }
}

/// Leest precies wat GymCoach nodig heeft uit Apple Health en stuurt het naar /api/health/ingest.
/// Formaat is gelijk aan dat van Health Auto Export, zodat de server één ontvanger heeft.
@MainActor
final class SyncModel: ObservableObject {
    static let shared = SyncModel()
    let store = HKHealthStore()

    /// Eigen thuisadres (Geavanceerd). Leeg: hetzelfde adres als bij inloggen, overal via internet.
    @Published var serverURL: String = UserDefaults.standard.string(forKey: "serverURL") ?? "" {
        didSet { UserDefaults.standard.set(serverURL, forKey: "serverURL") }
    }
    /// De sleutel is na het inloggen door de app zelf gemaakt (en wordt bij uitloggen weer ingetrokken).
    @Published var linkedToAccount: Bool = UserDefaults.standard.bool(forKey: "linkedToAccount") {
        didSet { UserDefaults.standard.set(linkedToAccount, forKey: "linkedToAccount") }
    }
    /// Automatisch synchroniseren (standaard aan).
    @Published var autoEnabled: Bool = UserDefaults.standard.object(forKey: "autoEnabled") as? Bool ?? true {
        didSet { UserDefaults.standard.set(autoEnabled, forKey: "autoEnabled") }
    }
    @Published var token: String = Keychain.get("token") ?? "" {
        didSet { Keychain.set(token.trimmingCharacters(in: .whitespacesAndNewlines), for: "token") }
    }
    @Published var busy = false
    /// Begin van de lopende sync. Hangt een sync langer dan 3 minuten, dan mag een nieuwe toch starten
    /// (anders synchroniseert de app niets meer tot je hem opnieuw opent).
    private var busySince: Date?
    private var stuck: Bool { busy && Date().timeIntervalSince(busySince ?? .distantPast) > 180 }
    @Published var message = ""
    @Published var lastSync: Date? = UserDefaults.standard.object(forKey: "lastSync") as? Date
    @Published var lastResult: String = UserDefaults.standard.string(forKey: "lastResult") ?? ""
    /// Automatisch alleen thuis: op wifi én de server reageert binnen een paar seconden. Standaard uit: overal via internet.
    @Published var homeOnly: Bool = SyncModel.initialHomeOnly() {
        didSet { UserDefaults.standard.set(homeOnly, forKey: "homeOnly") }
    }
    @Published var autoNote: String = ""
    /// Bij openen: alleen als de vorige sync langer dan 5 minuten geleden is.
    static let openInterval: TimeInterval = 300
    /// Op de achtergrond (dagwaarden): ongeveer elke 15 minuten; iOS bepaalt het precieze moment.
    static let backgroundInterval: TimeInterval = 900

    private var observing = false

    var isConfigured: Bool { !token.isEmpty }

    /// Vanaf versie 2.0 is "alleen thuis" een keuze die standaard uit staat; een oude instelling vervalt één keer.
    private static func initialHomeOnly() -> Bool {
        let d = UserDefaults.standard
        if !d.bool(forKey: "syncV2") {
            d.set(true, forKey: "syncV2")
            d.set(false, forKey: "homeOnly")
            return false
        }
        return d.object(forKey: "homeOnly") as? Bool ?? false
    }

    // MARK: toegang

    private var readTypes: Set<HKObjectType> {
        [
            HKObjectType.workoutType(),
            HKQuantityType(.stepCount),
            HKQuantityType(.activeEnergyBurned),
            HKQuantityType(.distanceWalkingRunning),
            HKQuantityType(.distanceCycling),
            HKQuantityType(.distanceSwimming),
            HKQuantityType(.heartRate),
            HKQuantityType(.restingHeartRate),
            HKQuantityType(.heartRateVariabilitySDNN),
            HKQuantityType(.vo2Max),
            HKQuantityType(.dietaryEnergyConsumed),
            HKQuantityType(.dietaryProtein),
            HKQuantityType(.dietaryCarbohydrates),
            HKQuantityType(.dietaryFatTotal),
            HKQuantityType(.dietaryFiber),
        ]
    }

    /// Vraagt toestemming om de benodigde Health-gegevens te lezen.
    func requestAccess() async throws {
        guard HKHealthStore.isHealthDataAvailable() else { throw SyncError.noHealth }
        try await store.requestAuthorization(toShare: [], read: readTypes)
    }

    /// Op de achtergrond: een nieuwe workout gaat meteen (iOS wekt de app), eten en stappen werken Vandaag en de widgets bij.
    func startBackgroundDelivery() {
        guard !observing, isConfigured, HKHealthStore.isHealthDataAvailable() else { return }
        observing = true
        let workouts = HKObjectType.workoutType()
        store.execute(HKBridge.observer(workouts) {
            await SyncModel.shared.autoSync(minGap: 0)
            await PhoneModel.shared.refresh()
        })
        HKBridge.enableDelivery(store, workouts, .immediate)
        // eten en stappen: LiveHealth luistert (werkt Vandaag en de widgets bij en synct hooguit elk kwartier); iOS wekt de app ervoor
        HKBridge.enableDelivery(store, HKQuantityType(.dietaryEnergyConsumed), .immediate)
        HKBridge.enableDelivery(store, HKQuantityType(.stepCount), .hourly)
    }

    /// Automatische sync, hooguit eens per minGap seconden. Met "alleen thuis" alleen op wifi en als het thuisadres reageert.
    func autoSync(minGap: TimeInterval = 300) async {
        guard isConfigured, autoEnabled, !busy || stuck else { return }
        if let last = lastSync, Date().timeIntervalSince(last) < minGap {
            autoNote = ""
            return
        }
        if homeOnly {
            if !NetWatch.shared.onWifi { try? await Task.sleep(nanoseconds: 700_000_000) } // netwerkstatus is net na de start soms nog onbekend
            guard NetWatch.shared.onWifi else { autoNote = "Niet op wifi: automatische sync overgeslagen"; return }
            guard await serverReachable() else { autoNote = "Server niet bereikbaar (niet thuis?): overgeslagen"; return }
        }
        await sync(full: false, quiet: true)
        autoNote = ""
    }

    /// Snelle controle of de GymCoach-server op dit adres bereikbaar is (max. 3 seconden).
    func serverReachable(_ base: URL? = nil) async -> Bool {
        guard var url = base ?? (try? homeBase()) ?? (try? GymServer.baseURL()) else { return false }
        url.appendPathComponent("api/auth/status")
        var req = URLRequest(url: url)
        req.timeoutInterval = 3
        guard let result = try? await URLSession.shared.data(for: req) else { return false }
        return (result.1 as? HTTPURLResponse) != nil
    }

    // MARK: synchroniseren

    func testConnection() async {
        busy = true; defer { busy = false }
        do {
            let empty: [String: Any] = ["workouts": [[String: Any]](), "metrics": [[String: Any]]()]
            let r = try await post(["data": empty])
            message = (r["ok"] as? Bool) == true ? "Verbinding in orde ✓" : "Onverwacht antwoord van de server"
        } catch { message = error.localizedDescription }
    }

    /// Stuurt workouts en dagwaarden sinds de laatste sync (of de volledige historie) naar de server.
    func sync(full: Bool, quiet: Bool = false) async {
        guard !busy || stuck else { return }
        guard isConfigured else { if !quiet { message = SyncError.noToken.localizedDescription }; return }
        busy = true; busySince = Date(); defer { busy = false }
        if !quiet { message = full ? "Volledige historie ophalen…" : "Synchroniseren…" }
        do {
            try await requestAccess()
            let cal = Calendar.current
            let now = Date()
            // workouts: alles (volledig) of vanaf de vorige sync met een marge van 3 dagen
            let workoutSince: Date = full ? cal.date(byAdding: .year, value: -15, to: now)!
                : min(cal.date(byAdding: .day, value: -3, to: lastSync ?? now)!, cal.date(byAdding: .day, value: -30, to: now)!)
            // dagwaarden: hele dagen opnieuw sturen, de server vervangt ze per dag
            let daysSince: Date = full ? cal.date(byAdding: .year, value: -3, to: now)!
                : cal.date(byAdding: .day, value: -7, to: cal.startOfDay(for: lastSync ?? now))!

            let workouts = try await fetchWorkouts(since: workoutSince)
            let metrics = try await fetchDaily(since: daysSince)

            var acts = 0, linked = 0, days = 0
            // in porties, zodat ook jaren historie probleemloos doorkomen
            let chunk = 150
            var i = 0
            repeat {
                let part = Array(workouts[i..<min(i + chunk, workouts.count)])
                let payload: [String: Any] = ["workouts": part, "metrics": i == 0 ? metrics : [[String: Any]]()]
                let body: [String: Any] = ["data": payload]
                let r = try await post(body)
                acts += r["activities"] as? Int ?? 0
                linked += r["linked"] as? Int ?? 0
                days += r["days"] as? Int ?? 0
                i += chunk
                if !quiet && workouts.count > chunk { message = "Versturen… \(min(i, workouts.count)) van \(workouts.count)" }
            } while i < workouts.count

            lastSync = now
            UserDefaults.standard.set(now, forKey: "lastSync")
            lastResult = "\(acts) activiteiten · \(days) dagen" + (linked > 0 ? " · hartslag bij \(linked) Gym Monster-trainingen" : "")
            UserDefaults.standard.set(lastResult, forKey: "lastResult")
            if !quiet { message = "Klaar ✓" }
            startBackgroundDelivery()
        } catch {
            if !quiet { message = error.localizedDescription }
        }
    }

    // MARK: Apple Health uitlezen

    private static let dateFormat: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd HH:mm:ss Z"
        return f
    }()
    /// Datum als ISO 8601-tekst.
    private func fmt(_ d: Date) -> String { Self.dateFormat.string(from: d) }

    /// Workouts sinds een datum, met afstand, energie, hartslag en hartslagverloop.
    private func fetchWorkouts(since: Date) async throws -> [[String: Any]] {
        let pred = HKQuery.predicateForSamples(withStart: since, end: nil)
        let descriptor = HKSampleQueryDescriptor(predicates: [.workout(pred)], sortDescriptors: [SortDescriptor(\.startDate, order: .forward)])
        let workouts = try await descriptor.result(for: store)
        var result: [[String: Any]] = []
        for w in workouts {
            var o: [String: Any] = [
                "id": w.uuid.uuidString,
                "name": Self.activityName(w.workoutActivityType),
                "start": fmt(w.startDate),
                "end": fmt(w.endDate),
                "duration": w.duration,
                "source": "\(w.sourceRevision.source.name) (\(w.sourceRevision.source.bundleIdentifier))",
            ]
            let km = Self.sum(w, .distanceWalkingRunning, .meterUnit(with: .kilo))
                ?? Self.sum(w, .distanceCycling, .meterUnit(with: .kilo))
                ?? Self.sum(w, .distanceSwimming, .meterUnit(with: .kilo))
            if let km { o["distance"] = ["qty": km, "units": "km"] as [String: Any] }
            if let kcal = Self.sum(w, .activeEnergyBurned, .kilocalorie()) { o["activeEnergyBurned"] = ["qty": kcal, "units": "kcal"] as [String: Any] }
            let bpm = HKUnit.count().unitDivided(by: .minute())
            // hartslag van de workout zelf, of anders alle metingen (bijv. Apple Watch) tijdens die training.
            // Zo krijgt ook een Gym Monster-training die Speediance in Health zet een hartslag.
            var hr = w.statistics(for: HKQuantityType(.heartRate))
            if hr?.averageQuantity() == nil { hr = await windowStats(.heartRate, w.startDate, w.endDate, [.discreteAverage, .discreteMax]) }
            // sportschoolsessie uit GymCoach (Watch): sleutel van de geplande sessie en de focus, zodat de server hem afvinkt
            if let k = w.metadata?[GymSession.planKeyMeta] as? String { o["planKey"] = k }
            if let f = w.metadata?[GymSession.focusMeta] as? String { o["focus"] = f }
            // afgevinkte sets van de Watch (JSON-tekst); de server zet ze in het logboek van de sportschool
            if let s = w.metadata?["GCSets"] as? String { o["sets"] = s }
            if let hr {
                var h: [String: Any] = [:]
                if let a = hr.averageQuantity()?.doubleValue(for: bpm) { h["avg"] = ["qty": a, "units": "bpm"] as [String: Any] }
                if let m = hr.maximumQuantity()?.doubleValue(for: bpm) { h["max"] = ["qty": m, "units": "bpm"] as [String: Any] }
                if !h.isEmpty { o["heartRate"] = h }
            }
            // hartslagverloop voor de grafiek met zones (alleen recente workouts, om de volledige historie licht te houden)
            if w.startDate > Calendar.current.date(byAdding: .day, value: -400, to: Date())! {
                let series = await heartSeries(w.startDate, w.endDate)
                if series.count >= 3 { o["heartRateData"] = series }
            }
            if o["activeEnergyBurned"] == nil,
               let kcal = await windowStats(.activeEnergyBurned, w.startDate, w.endDate, .cumulativeSum)?.sumQuantity()?.doubleValue(for: .kilocalorie()),
               kcal > 0 {
                o["activeEnergyBurned"] = ["qty": kcal, "units": "kcal"] as [String: Any]
            }
            result.append(o)
        }
        return result
    }

    /// Hartslag per tijdvak (30 s tot 2 min, afhankelijk van de duur) als [{date, Avg, Max}].
    private func heartSeries(_ start: Date, _ end: Date) async -> [[String: Any]] {
        let duration = end.timeIntervalSince(start)
        guard duration > 120 else { return [] }
        let step = duration > 2 * 3600 ? 120 : duration > 3600 ? 60 : 30
        let type = HKQuantityType(.heartRate)
        let pred = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
        let descriptor = HKStatisticsCollectionQueryDescriptor(
            predicate: .quantitySample(type: type, predicate: pred),
            options: [.discreteAverage, .discreteMax], anchorDate: start, intervalComponents: DateComponents(second: step))
        guard let collection = try? await descriptor.result(for: store) else { return [] }
        let bpm = HKUnit.count().unitDivided(by: .minute())
        var out: [[String: Any]] = []
        collection.enumerateStatistics(from: start, to: end) { stats, _ in
            guard let avg = stats.averageQuantity()?.doubleValue(for: bpm) else { return }
            var p: [String: Any] = ["date": self.fmt(stats.startDate), "Avg": (avg * 10).rounded() / 10, "units": "bpm"]
            if let mx = stats.maximumQuantity()?.doubleValue(for: bpm) { p["Max"] = mx.rounded() }
            out.append(p)
        }
        return out
    }

    /// Statistiek over een tijdvak, uit alle bronnen (iPhone, Watch …).
    private func windowStats(_ id: HKQuantityTypeIdentifier, _ start: Date, _ end: Date, _ options: HKStatisticsOptions) async -> HKStatistics? {
        let type = HKQuantityType(id)
        let pred = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
        let descriptor = HKStatisticsQueryDescriptor(predicate: .quantitySample(type: type, predicate: pred), options: options)
        return try? await descriptor.result(for: store)
    }

    private static func sum(_ w: HKWorkout, _ id: HKQuantityTypeIdentifier, _ unit: HKUnit) -> Double? {
        guard let q = w.statistics(for: HKQuantityType(id))?.sumQuantity() else { return nil }
        let v = q.doubleValue(for: unit)
        return v > 0 ? v : nil
    }

    /// Dagtotalen (iPhone en Watch samengevoegd zoals Apple Health dat zelf doet).
    private func fetchDaily(since: Date) async throws -> [[String: Any]] {
        let defs: [(String, HKQuantityTypeIdentifier, HKUnit, String)] = [
            ("step_count", .stepCount, .count(), "count"),
            ("active_energy", .activeEnergyBurned, .kilocalorie(), "kcal"),
            ("walking_running_distance", .distanceWalkingRunning, .meterUnit(with: .kilo), "km"),
        ]
        let anchor = Calendar.current.startOfDay(for: since)
        var out: [[String: Any]] = []
        for (name, id, unit, units) in defs {
            let type = HKQuantityType(id)
            let descriptor = HKStatisticsCollectionQueryDescriptor(
                predicate: .quantitySample(type: type, predicate: HKQuery.predicateForSamples(withStart: anchor, end: nil)),
                options: .cumulativeSum, anchorDate: anchor, intervalComponents: DateComponents(day: 1))
            let collection = try await descriptor.result(for: store)
            var data: [[String: Any]] = []
            collection.enumerateStatistics(from: anchor, to: Date()) { stats, _ in
                if let q = stats.sumQuantity() {
                    data.append(["date": self.fmt(stats.startDate), "qty": q.doubleValue(for: unit)] as [String: Any])
                }
            }
            out.append(["name": name, "units": units, "data": data] as [String: Any])
        }
        // gemiddelde per dag (Apple Watch): hartslag in rust, HRV (SDNN) en VO2max-schatting
        let bpm = HKUnit.count().unitDivided(by: .minute())
        let vo2 = HKUnit.literUnit(with: .milli).unitDivided(by: HKUnit.gramUnit(with: .kilo).unitMultiplied(by: .minute()))
        let averages: [(String, HKQuantityTypeIdentifier, HKUnit, String)] = [
            ("resting_heart_rate", .restingHeartRate, bpm, "count/min"),
            ("heart_rate_variability", .heartRateVariabilitySDNN, .secondUnit(with: .milli), "ms"),
            ("vo2_max", .vo2Max, vo2, "ml/(kg·min)"),
        ]
        for (name, id, unit, units) in averages {
            let descriptor = HKStatisticsCollectionQueryDescriptor(
                predicate: .quantitySample(type: HKQuantityType(id), predicate: HKQuery.predicateForSamples(withStart: anchor, end: nil)),
                options: .discreteAverage, anchorDate: anchor, intervalComponents: DateComponents(day: 1))
            guard let result = try? await descriptor.result(for: store) else { continue }
            var data: [[String: Any]] = []
            result.enumerateStatistics(from: anchor, to: Date()) { stats, _ in
                if let q = stats.averageQuantity() { data.append(["date": self.fmt(stats.startDate), "qty": q.doubleValue(for: unit)] as [String: Any]) }
            }
            if !data.isEmpty { out.append(["name": name, "units": units, "data": data] as [String: Any]) }
        }
        out.append(contentsOf: await fetchNutrition(since: anchor))
        return out
    }

    /// Inname per uur, daarna één dagtotaal. Eén bron: de app met de meeste dagen energie, zodat twee apps hetzelfde eten niet dubbel tellen.
    private func fetchNutrition(since: Date) async -> [[String: Any]] {
        let defs: [(String, HKQuantityTypeIdentifier, HKUnit, String)] = [
            ("dietary_energy", .dietaryEnergyConsumed, .kilocalorie(), "kcal"),
            ("dietary_protein", .dietaryProtein, .gram(), "g"),
            ("dietary_carbohydrates", .dietaryCarbohydrates, .gram(), "g"),
            ("dietary_fat", .dietaryFatTotal, .gram(), "g"),
            ("dietary_fiber", .dietaryFiber, .gram(), "g"),
        ]
        let cal = Calendar.current
        var byMetric: [String: [String: (name: String, days: [String: Double])]] = [:]
        for (name, id, unit, _) in defs {
            let type = HKQuantityType(id)
            let descriptor = HKStatisticsCollectionQueryDescriptor(
                predicate: .quantitySample(type: type, predicate: HKQuery.predicateForSamples(withStart: since, end: nil)),
                options: [.cumulativeSum, .separateBySource],
                anchorDate: since,
                intervalComponents: DateComponents(hour: 1))
            guard let collection = try? await descriptor.result(for: store) else { continue }
            var sources: [String: (name: String, days: [String: Double])] = [:]
            collection.enumerateStatistics(from: since, to: Date()) { stats, _ in
                let day = self.fmt(cal.startOfDay(for: stats.startDate))
                let list = stats.sources ?? []
                if list.isEmpty {
                    if let q = stats.sumQuantity() {
                        let v = q.doubleValue(for: unit)
                        if v > 0 {
                            var row = sources[""] ?? (name: "", days: [:])
                            row.days[day, default: 0] += v
                            sources[""] = row
                        }
                    }
                    return
                }
                for src in list {
                    guard let q = stats.sumQuantity(for: src) else { continue }
                    let v = q.doubleValue(for: unit)
                    if v <= 0 { continue }
                    let key = src.bundleIdentifier
                    var row = sources[key] ?? (name: src.name, days: [:])
                    row.days[day, default: 0] += v
                    sources[key] = row
                }
            }
            if !sources.isEmpty { byMetric[name] = sources }
        }
        let energy = byMetric["dietary_energy"] ?? [:]
        guard let winner = energy.max(by: { a, b in
            if a.value.days.count != b.value.days.count { return a.value.days.count < b.value.days.count }
            return a.value.days.values.reduce(0, +) < b.value.days.values.reduce(0, +)
        })?.key else { return [] }
        if !winner.isEmpty { UserDefaults.standard.set(winner, forKey: "foodSource") }
        var out: [[String: Any]] = []
        for (name, _, _, units) in defs {
            guard let row = byMetric[name]?[winner], !row.days.isEmpty else { continue }
            let data = row.days.keys.sorted().map { ["date": $0, "qty": row.days[$0]!] as [String: Any] }
            var item: [String: Any] = ["name": name, "units": units, "data": data]
            if !row.name.isEmpty { item["source"] = row.name }
            out.append(item)
        }
        return out
    }

    /// Engelse naam van een workoutsoort (de server vertaalt naar het Nederlands).
    static func activityName(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .walking: return "Walking"
        case .hiking: return "Hiking"
        case .cycling: return "Cycling"
        case .handCycling: return "Hand Cycling"
        case .running: return "Running"
        case .swimming: return "Swimming"
        case .rowing: return "Rowing"
        case .traditionalStrengthTraining: return "Traditional Strength Training"
        case .functionalStrengthTraining: return "Functional Strength Training"
        case .coreTraining: return "Core Training"
        case .highIntensityIntervalTraining: return "HIIT"
        case .crossTraining: return "Cross Training"
        case .mixedCardio: return "Mixed Cardio"
        case .elliptical: return "Elliptical"
        case .stairClimbing: return "Stair Climbing"
        case .yoga: return "Yoga"
        case .pilates: return "Pilates"
        case .flexibility: return "Flexibility"
        case .cooldown: return "Cooldown"
        case .dance: return "Dance"
        case .tennis: return "Tennis"
        case .golf: return "Golf"
        default: return "Other \(t.rawValue)"
        }
    }

    // MARK: versturen

    /// Het eigen thuisadres (Geavanceerd), zonder /api/health/ingest erachter.
    private func homeBase() throws -> URL? {
        var s = serverURL.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.isEmpty { return nil }
        if !s.lowercased().hasPrefix("http") { s = "http://" + s }
        guard var url = URL(string: s), url.host != nil else { throw SyncError.badURL }
        if url.path.hasSuffix("/api/health/ingest") {
            url.deleteLastPathComponent(); url.deleteLastPathComponent(); url.deleteLastPathComponent()
        }
        return url
    }

    /// Waar de sync heen gaat: het thuisadres als dat is ingevuld en bereikbaar is, anders het adres van het account.
    private func endpoint() async throws -> URL {
        if let home = try homeBase() {
            if homeOnly { return home.appendingPathComponent("api/health/ingest") }
            if await serverReachable(home) { return home.appendingPathComponent("api/health/ingest") }
        }
        return try GymServer.baseURL().appendingPathComponent("api/health/ingest")
    }

    /// Stuurt JSON naar de server met de koppelsleutel; geeft het antwoord terug.
    private func post(_ body: [String: Any]) async throws -> [String: Any] {
        guard !token.isEmpty else { throw SyncError.noToken }
        var req = URLRequest(url: try await endpoint())
        req.httpMethod = "POST"
        req.timeoutInterval = 120
        req.setValue("Bearer \(token.trimmingCharacters(in: .whitespacesAndNewlines))", forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, resp) = try await URLSession.shared.data(for: req)
        let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
        let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
        guard code == 200 else { throw SyncError.server(code, json["error"] as? String ?? "HTTP \(code)") }
        return json
    }
}
