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
        BackgroundWork.schedule()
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
        .backgroundTask(.appRefresh(BackgroundWork.id)) {
            await BackgroundWork.run()
        }
    }
}

/// Ongeveer elk kwartier op de achtergrond (iOS kiest het moment): eten en stappen, sync, scherm en widgets bijwerken.
@MainActor
enum BackgroundWork {
    static let id = "com.stolding.gymcoachsync.refresh"

    static func schedule() {
        let request = BGAppRefreshTaskRequest(identifier: id)
        request.earliestBeginDate = Date(timeIntervalSinceNow: SyncModel.backgroundInterval)
        try? BGTaskScheduler.shared.submit(request)
    }

    static func run() async {
        schedule()
        await LiveHealth.shared.refresh()
        await SyncModel.shared.autoSync(minGap: SyncModel.backgroundInterval)
        await PhoneModel.shared.refresh()
    }
}
