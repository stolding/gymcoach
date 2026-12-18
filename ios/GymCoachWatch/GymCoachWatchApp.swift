import HealthKit
import SwiftUI
import WatchKit

/// GymCoach op de Apple Watch: meet een sportschoolsessie (hartslag, energie, tijd) en bewaart hem in Apple Health.
/// Start vanzelf als je op de iPhone in GymCoach Sync op Start sessie tikt (HKHealthStore.startWatchApp).
@main
struct GymCoachWatchApp: App {
    @WKApplicationDelegateAdaptor(WatchDelegate.self) private var delegate
    @StateObject private var manager = WorkoutManager.shared
    @StateObject private var plan = PlanLink.shared

    init() {
        // de geplande sportschoolsessies van de iPhone, voor starten zonder iPhone
        PlanLink.shared.activate()
    }

    var body: some Scene {
        WindowGroup {
            WatchRoot().environmentObject(manager).environmentObject(plan)
        }
    }
}

/// Ontvangt de workout die de iPhone laat starten.
final class WatchDelegate: NSObject, WKApplicationDelegate {
    func handle(_ workoutConfiguration: HKWorkoutConfiguration) {
        Task { @MainActor in await WorkoutManager.shared.start(workoutConfiguration) }
    }

    /// Na een crash of update met een lopende workout: sessie terugnemen (en opslaan als hij al gestopt was).
    func handleActiveWorkoutRecovery() {
        Task { @MainActor in await WorkoutManager.shared.recover() }
    }
}
