import Foundation
import HealthKit

/// Eén punt in de hartslaggrafiek.
struct HRPoint: Equatable {
    let t: TimeInterval
    let bpm: Double
}

/// De workout op de Watch: sportschool, of wandelen, fietsen en hardlopen buiten. HKWorkoutSession met live gegevens, gespiegeld naar de iPhone.
/// Bij het stoppen komt de workout in Apple Health met de sleutel van de geplande sessie (GCPlanKey) en de focus (GCFocus),
/// die de iPhone na het starten stuurt. Zo vinkt GymCoach de juiste training af.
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
    /// Maximale hartslag voor de zones: 220 min leeftijd (geboortedatum uit Apple Health), anders 190.
    private(set) var maxHR: Double = 190
    private var lastBeat: HRPoint?

    let store = HKHealthStore()
    private(set) var session: HKWorkoutSession?
    private(set) var builder: HKLiveWorkoutBuilder?
    private var planKey: String?
    private var focus: String?

    var active: Bool { session != nil }

    /// Toestemming: de workout schrijven, hartslag en energie lezen.
    func authorize() async {
        let share: Set<HKSampleType> = [HKObjectType.workoutType()]
        let read: Set<HKObjectType> = [HKObjectType.workoutType(), HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned),
                                       HKQuantityType(.distanceWalkingRunning), HKQuantityType(.distanceCycling), HKCharacteristicType(.dateOfBirth)]
        try? await store.requestAuthorization(toShare: share, read: read)
    }

    /// Start de workout en spiegelt hem naar de iPhone. key en focus: de geplande sessie, als de Watch die al kent.
    func start(_ config: HKWorkoutConfiguration, key: String? = nil, focus: String? = nil, title name: String? = nil) async {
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
            heartRate = nil
            activeKcal = 0
            distanceKm = nil
            kind = Self.kind(of: config.activityType)
            planKey = key
            self.focus = focus
            hrSeries = []
            zoneSeconds = [0, 0, 0, 0, 0]
            lastBeat = nil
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
            sendIntro()
        } catch {
            self.error = error.localizedDescription
            session = nil
            builder = nil
        }
    }

    /// Start op de Watch zelf (zonder de iPhone). Met een geplande sessie: diens sleutel, focus en soort; anders krachttraining binnen.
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
        await start(c, key: planned?.key, focus: planned?.focus, title: planned?.name)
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

    /// Eerste bericht aan de iPhone: wat er loopt (titel, soort en, als bekend, de sleutel).
    private func sendIntro() {
        guard let session else { return }
        var o: [String: String] = ["title": title, "kind": kind]
        if let planKey { o["key"] = planKey }
        guard let data = try? JSONSerialization.data(withJSONObject: o) else { return }
        Task { _ = try? await session.sendToRemoteWorkoutSession(data: data) }
    }

    func pause() { session?.pause() }
    func resume() { session?.resume() }
    func stop() { session?.stopActivity(with: Date()) }

    /// Zone 0–4 (Z1–Z5) bij een hartslag: onder 60, 70, 80, 90 procent van de maximale hartslag, of daarboven.
    func zone(_ bpm: Double) -> Int {
        let pct = bpm / maxHR
        return pct < 0.6 ? 0 : pct < 0.7 ? 1 : pct < 0.8 ? 2 : pct < 0.9 ? 3 : 4
    }

    /// Nieuwe hartslag: tijd in de zone van de vorige meting erbij (hooguit een minuut), en een punt voor de grafiek.
    private func addHeart(_ bpm: Double) {
        let t = elapsed(at: Date())
        if let b = lastBeat { zoneSeconds[zone(b.bpm)] += min(60, max(0, t - b.t)) }
        lastBeat = HRPoint(t: t, bpm: bpm)
        if let last = hrSeries.last, t - last.t < 5 { return }
        hrSeries.append(HRPoint(t: t, bpm: bpm))
        hrSeries.removeAll { $0.t < t - 1800 }
    }

    /// Verstreken tijd zonder pauzes.
    func elapsed(at date: Date) -> TimeInterval { builder?.elapsedTime(at: date) ?? 0 }

    fileprivate func changed(_ state: HKWorkoutSessionState, _ date: Date) async {
        switch state {
        case .running:
            running = true
            paused = false
        case .paused:
            paused = true
        case .stopped:
            guard let builder, let session else { return }
            do {
                try await builder.endCollection(at: date)
                var meta: [String: Any] = [HKMetadataKeyIndoorWorkout: kind == "gym"]
                if let planKey { meta["GCPlanKey"] = planKey }
                if let focus { meta["GCFocus"] = focus }
                try await builder.addMetadata(meta)
                _ = try await builder.finishWorkout()
                saved = true
            } catch {
                self.error = error.localizedDescription
            }
            session.end()
        case .ended:
            running = false
            paused = false
            session = nil
            builder = nil
        default:
            break
        }
    }

    /// Gegevens van de iPhone: {"key": "X1", "focus": "heel"}.
    fileprivate func receive(_ data: [Data]) {
        for d in data {
            guard let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: String] else { continue }
            if let k = o["key"] { planKey = k }
            if let f = o["focus"] { focus = f }
        }
    }

    /// Nieuwe meting: op het scherm, en naar de iPhone (die heeft onder iOS 26 geen eigen live-builder).
    fileprivate func collected(heartRate hr: Double?, avg: Double?, max: Double?, kcal: Double?, km: Double?) {
        if let hr { heartRate = hr }
        if let kcal { activeKcal = kcal }
        if let km, kind != "gym" { distanceKm = km }
        if let hr { addHeart(hr) }
        guard let session else { return }
        var o: [String: Double] = ["kcal": activeKcal]
        if let hr { o["hr"] = hr }
        if let avg { o["avg"] = avg }
        if let max { o["max"] = max }
        if let km = distanceKm { o["km"] = km }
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
