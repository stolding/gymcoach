import CoreLocation
import Foundation
import HealthKit
import WatchKit

/// Eén punt in de hartslaggrafiek.
struct HRPoint: Equatable {
    let t: TimeInterval
    let bpm: Double
}

/// Soort onderdeel: een oefening met sets, of een warming-up of cooling-down op tijd.
enum LiveKind: String, Equatable { case sets, warmup, cooldown }

/// Eén onderdeel tijdens de sessie: het voorschrift en de sets die je afvinkte, of een warming-up/cooling-down op tijd.
struct LiveExercise: Identifiable, Equatable {
    let id: String
    let title: String
    let step: Double
    let first: Bool
    var targets: [PlannedSet]
    var done: [PlannedSet] = []
    var kind: LiveKind = .sets
    /// Warming-up/cooling-down: minuten, het toestel (loopband, fiets …), het eind van de timer en of hij klaar is.
    var minutes = 0
    var timerEnd: Date?
    var cardioDone = false
    /// Uniek binnen de sessie (dezelfde oefening kan twee keer voorkomen).
    var uid = UUID()
    var finished: Bool { kind == .sets ? done.count >= targets.count : cardioDone }
    var isCardio: Bool { kind != .sets }
}

/// De workout op de Watch: sportschool (met of zonder oefeningen), of wandelen, fietsen en hardlopen buiten.
/// HKWorkoutSession met live gegevens, gespiegeld naar de iPhone. Bij het stoppen komt de workout in Apple Health met
/// de sleutel van de geplande sessie (GCPlanKey), de afgevinkte sets (GCSets) of anders de focus (GCFocus), en buiten de route.
@MainActor
final class WorkoutManager: NSObject, ObservableObject {
    static let shared = WorkoutManager()

    @Published var running = false
    @Published var paused = false
    @Published var heartRate: Double?
    @Published var activeKcal: Double = 0
    @Published var saved = false
    @Published var error = ""
    @Published var title = "Sportschool"
    /// "gym" (sportschool) of de soort buiten: "wandelen", "fietsen", "hardlopen".
    @Published var kind = "gym"
    /// Afstand buiten in km (wandelen, hardlopen, fietsen).
    @Published var distanceKm: Double?
    /// Hartslag van de laatste 30 minuten voor de grafiek (sec vanaf de start, bpm), ongeveer elke 5 seconden.
    @Published var hrSeries: [HRPoint] = []
    /// Seconden per hartslagzone 1–5 over de hele sessie.
    @Published var zoneSeconds: [Double] = [0, 0, 0, 0, 0]
    /// Waarschuwing bij een lange tijd in zone 5 (een minuut of langer), met een tik op de pols.
    @Published var alert = ""
    /// Oefeningen van de geplande sportschoolsessie, met de huidige oefening en het einde van de rust.
    @Published var exercises: [LiveExercise] = []
    @Published var exIndex = 0
    @Published var restEnd: Date?
    /// Stop is ingedrukt: de workout wordt opgeslagen (de knoppen tonen dat, en doen niets dubbel).
    @Published var stopping = false
    private var finishing = false
    /// Afgevinkte sets van voor een herstart (de oefeningen zelf zijn dan niet meer in het geheugen).
    private var restoredSets: String?
    /// Maximale hartslag voor de zones: 220 min leeftijd (geboortedatum uit Apple Health), anders 190.
    private(set) var maxHR: Double = 190
    private var lastBeat: HRPoint?
    private var highSince: TimeInterval?
    private var lastAlert: Date?
    private var restTask: Task<Void, Never>?

    let store = HKHealthStore()
    private(set) var session: HKWorkoutSession?
    private(set) var builder: HKLiveWorkoutBuilder?
    private var routeBuilder: HKWorkoutRouteBuilder?
    private let location = CLLocationManager()
    private var planKey: String?
    private var focus: String?

    var active: Bool { session != nil }
    var current: LiveExercise? { exercises.indices.contains(exIndex) ? exercises[exIndex] : nil }
    /// Wat je nu invult voor de volgende set: in de manager (niet in het scherm), zodat het niet terugspringt als het scherm opnieuw tekent.
    @Published var draftReps = 10
    @Published var draftWeight = 0.0
    private var draftKey = ""

    /// Toestemming: de workout en de route schrijven, hartslag, energie, afstand en geboortedatum lezen.
    func authorize() async {
        let share: Set<HKSampleType> = [HKObjectType.workoutType(), HKSeriesType.workoutRoute()]
        let read: Set<HKObjectType> = [HKObjectType.workoutType(), HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned),
                                       HKQuantityType(.distanceWalkingRunning), HKQuantityType(.distanceCycling), HKCharacteristicType(.dateOfBirth)]
        try? await store.requestAuthorization(toShare: share, read: read)
    }

    /// Start de workout en spiegelt hem naar de iPhone. key en focus: de geplande sessie, als de Watch die al kent.
    func start(_ config: HKWorkoutConfiguration, key: String? = nil, focus: String? = nil, title name: String? = nil, exercises planned: [PlannedExercise] = []) async {
        guard session == nil else { return }
        await authorize()
        do {
            let s = try HKWorkoutSession(healthStore: store, configuration: config)
            let b = s.associatedWorkoutBuilder()
            b.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: config)
            s.delegate = self
            b.delegate = self
            session = s
            builder = b
            saved = false
            error = ""
            alert = ""
            heartRate = nil
            activeKcal = 0
            distanceKm = nil
            kind = Self.kind(of: config.activityType)
            planKey = key
            self.focus = focus
            hrSeries = []
            zoneSeconds = [0, 0, 0, 0, 0]
            lastBeat = nil
            highSince = nil
            loadExercises(planned)
            if let year = (try? store.dateOfBirthComponents())?.year {
                let age = Double(Calendar.current.component(.year, from: Date()) - year)
                if age > 10 && age < 100 { maxHR = 220 - age }
            }
            title = name ?? Self.defaultTitle(kind, config.activityType)
            try? await s.startMirroringToCompanionDevice()
            let now = Date()
            s.startActivity(with: now)
            try await b.beginCollection(at: now)
            running = true
            paused = false
            if kind != "gym" { startRoute() }
            stopping = false
            finishing = false
            saveActive()
            sendIntro()
        } catch {
            self.error = error.localizedDescription
            session = nil
            builder = nil
        }
    }

    /// Start op de Watch zelf (zonder de iPhone). Met een geplande sessie: diens sleutel, focus, soort en oefeningen; anders krachttraining binnen.
    func startHere(_ planned: PlannedGym? = nil) async {
        let c = HKWorkoutConfiguration()
        switch planned?.activity {
        case "wandelen"?: c.activityType = .walking; c.locationType = .outdoor
        case "fietsen"?: c.activityType = .cycling; c.locationType = .outdoor
        case "hardlopen"?: c.activityType = .running; c.locationType = .outdoor
        default:
            c.activityType = planned?.focus == "cardio" ? .mixedCardio : .traditionalStrengthTraining
            c.locationType = .indoor
        }
        await start(c, key: planned?.key, focus: planned?.focus, title: planned?.name, exercises: planned?.exercises ?? [])
    }

    /// Wandelen buiten, ook zonder plan; telt op de server mee voor het wandeldoel en de buitensessie van de week.
    func startWalk() async {
        let c = HKWorkoutConfiguration()
        c.activityType = .walking
        c.locationType = .outdoor
        await start(c)
    }

    static func kind(of type: HKWorkoutActivityType) -> String {
        switch type {
        case .walking, .hiking: return "wandelen"
        case .cycling: return "fietsen"
        case .running: return "hardlopen"
        default: return "gym"
        }
    }

    static func defaultTitle(_ kind: String, _ type: HKWorkoutActivityType) -> String {
        switch kind {
        case "wandelen": return "Wandelen"
        case "fietsen": return "Fietsen"
        case "hardlopen": return "Hardlopen"
        default: return type == .mixedCardio ? "Cardio" : "Sportschool"
        }
    }

    func pause() { session?.pause() }
    func resume() { session?.resume() }
    /// Stop: de sessie gaat naar "gestopt", daarna bewaart finish(at:) de workout. Staat hij al op gestopt
    /// (bijv. als het opslaan bleef hangen), dan meteen afronden in plaats van nog een keer stoppen.
    func stop() {
        guard let session else { return }
        stopping = true
        if session.state == .stopped { Task { await finish(at: Date()) } }
        else { session.stopActivity(with: Date()) }
        // komt "gestopt" niet binnen 10 seconden, dan toch opslaan en beëindigen
        Task {
            try? await Task.sleep(nanoseconds: 10_000_000_000)
            if self.stopping, !self.finishing, self.session != nil { await self.finish(at: Date()) }
        }
    }

    /// Workout opslaan (met sleutel, sets of focus, en buiten de route) en de sessie beëindigen.
    /// Hangt het opslaan langer dan 15 seconden, dan de sessie toch beëindigen, zodat Watch en iPhone niet blijven staan.
    /// Het opslaan loopt daarna gewoon door (met de eigen verwijzing naar de builder), zodat de workout niet verloren gaat.
    private func finish(at date: Date) async {
        guard let session, !finishing else { return }
        finishing = true
        stopping = true
        location.stopUpdatingLocation()
        skipRest()
        let watchdog = Task {
            try? await Task.sleep(nanoseconds: 15_000_000_000)
            guard !Task.isCancelled, self.finishing else { return }
            self.finishing = false
            session.end()
        }
        if let builder {
            do {
                try await builder.endCollection(at: date)
                var meta: [String: Any] = [HKMetadataKeyIndoorWorkout: kind == "gym"]
                if let planKey { meta["GCPlanKey"] = planKey }
                if let sets = setsJSON() { meta["GCSets"] = sets } // echte sets: de server rekent daarmee in plaats van met de focus
                else if let focus { meta["GCFocus"] = focus }
                try await builder.addMetadata(meta)
                let workout = try await builder.finishWorkout()
                if let workout, let routeBuilder { _ = try? await routeBuilder.finishRoute(with: workout, metadata: nil) }
                saved = true
            } catch {
                self.error = error.localizedDescription
            }
        }
        watchdog.cancel()
        routeBuilder = nil
        if finishing {
            finishing = false
            session.end()
        }
    }

    // MARK: herstel na een crash of update

    /// watchOS start de app opnieuw met een lopende workout (na een crash of update): sessie terugnemen, en als hij al
    /// gestopt was meteen opslaan. Sleutel, focus en afgevinkte sets komen uit wat de app bewaarde.
    func recover() async {
        guard session == nil else { return }
        let recovered: HKWorkoutSession? = await withCheckedContinuation { cont in
            store.recoverActiveWorkoutSession { s, _ in cont.resume(returning: s) }
        }
        guard let s = recovered else { return }
        let b = s.associatedWorkoutBuilder()
        b.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: s.workoutConfiguration)
        s.delegate = self
        b.delegate = self
        session = s
        builder = b
        kind = Self.kind(of: s.workoutConfiguration.activityType)
        restoreActive()
        running = s.state == .running || s.state == .paused
        paused = s.state == .paused
        if s.state == .stopped { await finish(at: Date()) }
    }

    /// Bewaart wat nodig is om na een herstart de workout goed op te slaan.
    private func saveActive() {
        var o: [String: Any] = ["title": title, "kind": kind]
        if let planKey { o["key"] = planKey }
        if let focus { o["focus"] = focus }
        if let sets = setsJSON() { o["sets"] = sets }
        if let data = try? JSONSerialization.data(withJSONObject: o) { UserDefaults.standard.set(data, forKey: "activeWorkout") }
    }

    private func restoreActive() {
        guard let data = UserDefaults.standard.data(forKey: "activeWorkout"),
              let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        title = o["title"] as? String ?? title
        planKey = o["key"] as? String
        focus = o["focus"] as? String
        restoredSets = o["sets"] as? String
    }

    private func clearActive() {
        UserDefaults.standard.removeObject(forKey: "activeWorkout")
        restoredSets = nil
    }

    // MARK: oefeningen en sets

    private func loadExercises(_ planned: [PlannedExercise]) {
        exercises = planned.map { LiveExercise(id: $0.id, title: $0.title, step: $0.step, first: $0.first, targets: $0.sets) }
        exIndex = 0
        restEnd = nil
        restTask?.cancel()
        prepareDraft(force: true)
    }

    /// Beginwaarden voor de volgende set: wat je de vorige set deed, anders het voorschrift. Gewicht per 0,5 kg.
    /// Alleen bij een nieuwe set of een andere oefening; tussendoor blijft wat je met de Crown instelde staan.
    func prepareDraft(force: Bool = false) {
        guard let ex = current, ex.kind == .sets else { return }
        let key = "\(ex.uid)-\(ex.done.count)"
        guard force || key != draftKey else { return }
        draftKey = key
        let i = min(ex.done.count, max(ex.targets.count - 1, 0))
        if let last = ex.done.last { draftReps = last.reps; draftWeight = last.weight }
        else if let t = ex.targets.first { draftReps = t.reps; draftWeight = t.weight }
        if !ex.done.isEmpty, ex.targets.indices.contains(i) { draftReps = ex.targets[i].reps }
        draftWeight = Self.half(draftWeight)
    }

    /// Afronden op 0,5 kg.
    static func half(_ w: Double) -> Double { max(0, (w * 2).rounded() / 2) }

    // MARK: volgorde en extra onderdelen

    /// Oefening uit de lijst erbij, meteen als volgende (bijvoorbeeld omdat een toestel vrij is).
    func addExercise(_ p: PlannedExercise) {
        let ex = LiveExercise(id: p.id, title: p.title, step: p.step, first: p.first, targets: p.sets)
        insertNow(ex)
    }

    /// Warming-up of cooling-down op tijd, op een toestel naar keuze.
    func addCardio(_ kind: LiveKind, machine: String, minutes: Int) {
        let name = kind == .warmup ? "Warming-up" : "Cooling-down"
        var ex = LiveExercise(id: kind.rawValue, title: "\(name) · \(machine)", step: 0, first: false, targets: [], kind: kind)
        ex.minutes = minutes
        insertNow(ex)
    }

    /// Nieuw onderdeel vóór wat nog moet komen, en er meteen naartoe.
    private func insertNow(_ ex: LiveExercise) {
        let at = exercises.indices.contains(exIndex) && !exercises[exIndex].finished ? exIndex : exercises.count
        exercises.insert(ex, at: at)
        exIndex = at
        skipRest()
        prepareDraft(force: true)
        saveActive()
    }

    /// Nog een set bij de huidige oefening (zelfde voorschrift als de laatste).
    func addSet(to index: Int) {
        guard exercises.indices.contains(index), exercises[index].kind == .sets else { return }
        let last = exercises[index].targets.last ?? PlannedSet(reps: draftReps, weight: draftWeight, rest: 90)
        exercises[index].targets.append(last)
        exIndex = index
        prepareDraft(force: true)
    }

    /// Onderdeel weghalen (alleen als er nog niets van gedaan is).
    func remove(at index: Int) {
        guard exercises.indices.contains(index), exercises[index].done.isEmpty, !exercises[index].cardioDone else { return }
        exercises.remove(at: index)
        if exIndex >= index { exIndex = max(0, exIndex - (exIndex > index ? 1 : 0)) }
        if !exercises.indices.contains(exIndex) { exIndex = max(0, exercises.count - 1) }
        prepareDraft(force: true)
        saveActive()
    }

    /// Warming-up/cooling-down starten (met de minuten die je koos); een tik als de tijd om is.
    func startCardio(minutes: Int) {
        guard exercises.indices.contains(exIndex), exercises[exIndex].isCardio else { return }
        let i = exIndex, uid = exercises[i].uid
        exercises[i].minutes = minutes
        let end = Date().addingTimeInterval(TimeInterval(minutes * 60))
        exercises[i].timerEnd = end
        Task {
            try? await Task.sleep(nanoseconds: UInt64(minutes * 60) * 1_000_000_000)
            guard let j = self.exercises.firstIndex(where: { $0.uid == uid }), self.exercises[j].timerEnd == end, !self.exercises[j].cardioDone else { return }
            WKInterfaceDevice.current().play(.notification)
        }
    }

    /// Warming-up/cooling-down klaar: de echte minuten tellen (minstens 1), dan door naar wat nog moet.
    func finishCardio() {
        guard exercises.indices.contains(exIndex), exercises[exIndex].isCardio else { return }
        let ex = exercises[exIndex]
        if let end = ex.timerEnd {
            let start = end.addingTimeInterval(TimeInterval(-ex.minutes * 60))
            exercises[exIndex].minutes = max(1, min(ex.minutes, Int((Date().timeIntervalSince(start) / 60).rounded())))
        }
        exercises[exIndex].cardioDone = true
        exercises[exIndex].timerEnd = nil
        WKInterfaceDevice.current().play(.click)
        if let next = exercises.indices.first(where: { !exercises[$0].finished }) { exIndex = next }
        prepareDraft(force: true)
        saveActive()
    }

    /// Set klaar: bewaren met wat je echt deed, dan de rust met een tik op de pols aan het eind.
    /// Na de laatste set van een oefening door naar de volgende die nog niet af is.
    func logSet(reps: Int, weight: Double) {
        guard exercises.indices.contains(exIndex), exercises[exIndex].kind == .sets, !exercises[exIndex].finished else { return }
        let ex = exercises[exIndex]
        let target = ex.targets.indices.contains(ex.done.count) ? ex.targets[ex.done.count] : (ex.targets.last ?? PlannedSet(reps: reps, weight: weight, rest: 90))
        exercises[exIndex].done.append(PlannedSet(reps: reps, weight: Self.half(weight), rest: target.rest))
        WKInterfaceDevice.current().play(.click)
        if exercises[exIndex].finished, let next = exercises.indices.first(where: { !exercises[$0].finished }) { exIndex = next }
        prepareDraft()
        saveActive()
        startRest(seconds: target.rest)
    }

    /// Rust: aftellen en een tik als hij voorbij is (de workout houdt de app actief, ook met het scherm uit).
    func startRest(seconds: Int) {
        restTask?.cancel()
        guard seconds > 0 else { restEnd = nil; return }
        let end = Date().addingTimeInterval(TimeInterval(seconds))
        restEnd = end
        restTask = Task {
            try? await Task.sleep(nanoseconds: UInt64(seconds) * 1_000_000_000)
            guard !Task.isCancelled, self.restEnd == end else { return }
            self.restEnd = nil
            WKInterfaceDevice.current().play(.notification)
        }
    }

    func skipRest() {
        restTask?.cancel()
        restEnd = nil
    }

    /// Naar een andere oefening (bijv. als het toestel bezet is).
    func goTo(_ index: Int) {
        guard exercises.indices.contains(index) else { return }
        exIndex = index
        skipRest()
        prepareDraft()
    }

    /// Afgevinkte sets voor de metadata van de workout: [{"id", "sets": [{"reps", "weight"}]}].
    private func setsJSON() -> String? {
        if exercises.isEmpty, let restoredSets { return restoredSets }
        // van voor een herstart, plus wat er daarna nog bij kwam
        var list: [[String: Any]] = []
        if let restoredSets, let data = restoredSets.data(using: .utf8), let old = (try? JSONSerialization.jsonObject(with: data)) as? [[String: Any]] { list = old }
        list += exercises.compactMap { e -> [String: Any]? in
            if e.isCardio { return e.cardioDone ? ["id": e.id, "minutes": e.minutes, "title": e.title] : nil }
            return e.done.isEmpty ? nil : ["id": e.id, "sets": e.done.map { ["reps": $0.reps, "weight": $0.weight] }]
        }
        guard !list.isEmpty, let data = try? JSONSerialization.data(withJSONObject: list) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    // MARK: hartslag

    /// Zone 0–4 (Z1–Z5) bij een hartslag: onder 60, 70, 80, 90 procent van de maximale hartslag, of daarboven.
    func zone(_ bpm: Double) -> Int {
        let pct = bpm / maxHR
        return pct < 0.6 ? 0 : pct < 0.7 ? 1 : pct < 0.8 ? 2 : pct < 0.9 ? 3 : 4
    }

    /// Nieuwe hartslag: tijd in de zone van de vorige meting erbij (hooguit een minuut), een punt voor de grafiek,
    /// en een waarschuwing na een minuut in zone 5 (hooguit eens per vijf minuten).
    private func addHeart(_ bpm: Double) {
        let t = elapsed(at: Date())
        if let b = lastBeat { zoneSeconds[zone(b.bpm)] += min(60, max(0, t - b.t)) }
        lastBeat = HRPoint(t: t, bpm: bpm)
        if zone(bpm) >= 4 {
            if highSince == nil { highSince = t }
            if let h = highSince, t - h >= 60, lastAlert.map({ Date().timeIntervalSince($0) > 300 }) ?? true {
                lastAlert = Date()
                alert = "Hartslag hoog: even rustiger"
                WKInterfaceDevice.current().play(.directionDown)
            }
        } else {
            highSince = nil
            if !alert.isEmpty && zone(bpm) <= 2 { alert = "" }
        }
        if let last = hrSeries.last, t - last.t < 5 { return }
        hrSeries.append(HRPoint(t: t, bpm: bpm))
        hrSeries.removeAll { $0.t < t - 1800 }
    }

    /// Verstreken tijd zonder pauzes.
    func elapsed(at date: Date) -> TimeInterval { builder?.elapsedTime(at: date) ?? 0 }

    // MARK: route buiten

    private func startRoute() {
        routeBuilder = HKWorkoutRouteBuilder(healthStore: store, device: nil)
        location.delegate = self
        location.desiredAccuracy = kCLLocationAccuracyBest
        location.requestWhenInUseAuthorization()
        location.startUpdatingLocation()
    }

    fileprivate func addRoute(_ locations: [CLLocation]) {
        guard let routeBuilder, !locations.isEmpty else { return }
        Task { try? await routeBuilder.insertRouteData(locations) }
    }

    // MARK: sessie

    fileprivate func changed(_ state: HKWorkoutSessionState, _ date: Date) async {
        switch state {
        case .running:
            running = true
            paused = false
        case .paused:
            paused = true
        case .stopped:
            await finish(at: date)
        case .ended:
            running = false
            paused = false
            stopping = false
            session = nil
            builder = nil
            clearActive()
        default:
            break
        }
    }

    /// Eerste bericht aan de iPhone: wat er loopt (titel, soort en, als bekend, de sleutel).
    private func sendIntro() {
        guard let session else { return }
        var o: [String: String] = ["title": title, "kind": kind]
        if let planKey { o["key"] = planKey }
        guard let data = try? JSONSerialization.data(withJSONObject: o) else { return }
        Task { _ = try? await session.sendToRemoteWorkoutSession(data: data) }
    }

    /// Gegevens van de iPhone: {"key": "X1", "focus": "heel"}. Zijn de oefeningen nog niet bekend, dan uit het plan op de Watch.
    fileprivate func receive(_ data: [Data]) {
        for d in data {
            guard let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: String] else { continue }
            if let k = o["key"] {
                planKey = k
                if exercises.isEmpty, let p = PlanLink.shared.sessions.first(where: { $0.key == k }) {
                    loadExercises(p.exercises)
                    title = p.name
                }
            }
            if let f = o["focus"] { focus = f }
        }
        saveActive()
    }

    /// Nieuwe meting: op het scherm, en naar de iPhone (die heeft onder iOS 26 geen eigen live-builder).
    fileprivate func collected(heartRate hr: Double?, avg: Double?, max: Double?, kcal: Double?, km: Double?) {
        if let hr { heartRate = hr }
        if let kcal { activeKcal = kcal }
        if let km, kind != "gym" { distanceKm = km }
        if let hr { addHeart(hr) }
        guard let session else { return }
        var o: [String: Any] = ["kcal": activeKcal]
        if let hr { o["hr"] = hr }
        if let avg { o["avg"] = avg }
        if let max { o["max"] = max }
        if let km = distanceKm { o["km"] = km }
        if let c = current { o["ex"] = "\(c.title) · set \(min(c.done.count + 1, c.targets.count)) van \(c.targets.count)" }
        guard let data = try? JSONSerialization.data(withJSONObject: o) else { return }
        Task { _ = try? await session.sendToRemoteWorkoutSession(data: data) }
    }
}

extension WorkoutManager: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
        Task { @MainActor in await WorkoutManager.shared.changed(toState, date) }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        let text = error.localizedDescription
        Task { @MainActor in WorkoutManager.shared.error = text }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didReceiveDataFromRemoteWorkoutSession data: [Data]) {
        Task { @MainActor in WorkoutManager.shared.receive(data) }
    }
}

extension WorkoutManager: HKLiveWorkoutBuilderDelegate {
    nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

    nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
        let bpm = HKUnit.count().unitDivided(by: .minute())
        let stats = workoutBuilder.statistics(for: HKQuantityType(.heartRate))
        let hr = stats?.mostRecentQuantity()?.doubleValue(for: bpm)
        let avg = stats?.averageQuantity()?.doubleValue(for: bpm)
        let max = stats?.maximumQuantity()?.doubleValue(for: bpm)
        let kcal = workoutBuilder.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie())
        let km = (workoutBuilder.statistics(for: HKQuantityType(.distanceWalkingRunning)) ?? workoutBuilder.statistics(for: HKQuantityType(.distanceCycling)))?
            .sumQuantity()?.doubleValue(for: .meterUnit(with: .kilo))
        Task { @MainActor in WorkoutManager.shared.collected(heartRate: hr, avg: avg, max: max, kcal: kcal, km: km) }
    }
}

extension WorkoutManager: CLLocationManagerDelegate {
    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        let good = locations.filter { $0.horizontalAccuracy >= 0 && $0.horizontalAccuracy <= 50 }
        Task { @MainActor in WorkoutManager.shared.addRoute(good) }
    }
}
