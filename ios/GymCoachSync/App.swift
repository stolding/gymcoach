import SwiftUI
import BackgroundTasks

/// De app: het dagdashboard bij je training, en Apple Health naar je eigen GymCoach-server.
@main
struct GymCoachSyncApp: App {
    @StateObject private var model = SyncModel.shared
    @StateObject private var phone = PhoneModel.shared
    @StateObject private var live = LiveHealth.shared
    @Environment(\.scenePhase) private var phase

    init() {
        // na een herstart van de iPhone opnieuw luisteren naar nieuwe workouts, eten en stappen
        _ = NetWatch.shared
        SyncModel.shared.startBackgroundDelivery()
        LiveHealth.shared.startObserving()
        // eerst de achtergrondtaak aanmelden (moet tijdens het starten), pas daarna inplannen
        BackgroundWork.register()
        BackgroundWork.schedule()
        // sportschoolsessie: de Watch spiegelt zijn workout naar de iPhone (ook als iOS de app daarvoor wekt)
        GymSession.shared.listen()
        // de sportschoolsessies van deze week naar de Watch, voor starten zonder iPhone
        WatchLink.shared.activate()
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .environmentObject(phone)
                .environmentObject(live)
                .preferredColorScheme(.dark)
                .tint(PhoneChrome.accent)
        }
        .onChange(of: phase) { _, newPhase in
            if newPhase == .active {
                Task {
                    await LiveHealth.shared.refresh()
                    if model.isConfigured { await model.autoSync() }
                    if phone.phase == .ready { await phone.refresh(quick: true) }
                }
            } else if newPhase == .background {
                BackgroundWork.schedule()
            }
        }
    }
}

/// Ongeveer elk kwartier op de achtergrond (iOS kiest het moment): eten en stappen, sync, scherm en widgets bijwerken.
/// Niet aan de main actor gebonden: iOS roept de taak aan op een eigen moment.
enum BackgroundWork {
    static let id = "com.stolding.gymcoachsync.refresh"
    private static var registered = false

    /// Meldt de taak één keer aan bij iOS, op de hoofdthread.
    static func register() {
        guard !registered else { return }
        registered = true
        BGTaskScheduler.shared.register(forTaskWithIdentifier: id, using: .main) { task in
            let job = Task {
                await BackgroundWork.run()
                if !Task.isCancelled { task.setTaskCompleted(success: true) }
            }
            task.expirationHandler = {
                job.cancel()
                task.setTaskCompleted(success: false)
            }
        }
    }

    static func schedule() {
        guard registered else { return }
        let request = BGAppRefreshTaskRequest(identifier: id)
        request.earliestBeginDate = Date(timeIntervalSinceNow: 900)
        try? BGTaskScheduler.shared.submit(request)
    }

    @MainActor
    static func run() async {
        schedule()
        await LiveHealth.shared.refresh()
        await SyncModel.shared.autoSync(minGap: SyncModel.backgroundInterval)
        await PhoneModel.shared.refresh()
    }
}
