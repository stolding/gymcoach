import Foundation
import HealthKit

/// De workout op de Watch: HKWorkoutSession met live gegevens, gespiegeld naar de iPhone.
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

    let store = HKHealthStore()
    private(set) var session: HKWorkoutSession?
    private(set) var builder: HKLiveWorkoutBuilder?
    private var planKey: String?
    private var focus: String?

    var active: Bool { session != nil }

    /// Toestemming: de workout schrijven, hartslag en energie lezen.
    func authorize() async {
        let share: Set<HKSampleType> = [HKObjectType.workoutType()]
        let read: Set<HKObjectType> = [HKObjectType.workoutType(), HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned)]
        try? await store.requestAuthorization(toShare: share, read: read)
    }

    /// Start de workout en spiegelt hem naar de iPhone.
    func start(_ config: HKWorkoutConfiguration) async {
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
            planKey = nil
            focus = nil
            title = config.activityType == .mixedCardio ? "Cardio" : "Sportschool"
            try? await s.startMirroringToCompanionDevice()
            let now = Date()
            s.startActivity(with: now)
            try await b.beginCollection(at: now)
            running = true
            paused = false
        } catch {
            self.error = error.localizedDescription
            session = nil
            builder = nil
        }
    }

    /// Start op de Watch zelf (zonder de iPhone): krachttraining binnen.
    func startHere() async {
        let c = HKWorkoutConfiguration()
        c.activityType = .traditionalStrengthTraining
        c.locationType = .indoor
        await start(c)
    }

    func pause() { session?.pause() }
    func resume() { session?.resume() }
    func stop() { session?.stopActivity(with: Date()) }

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
                var meta: [String: Any] = [HKMetadataKeyIndoorWorkout: true]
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

    fileprivate func collected(heartRate hr: Double?, kcal: Double?) {
        if let hr { heartRate = hr }
        if let kcal { activeKcal = kcal }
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
        let hr = workoutBuilder.statistics(for: HKQuantityType(.heartRate))?.mostRecentQuantity()?.doubleValue(for: bpm)
        let kcal = workoutBuilder.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie())
        Task { @MainActor in WorkoutManager.shared.collected(heartRate: hr, kcal: kcal) }
    }
}
