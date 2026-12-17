import Foundation
import WatchConnectivity

/// Een geplande sportschoolsessie, zoals de iPhone hem doorgeeft.
struct PlannedGym: Identifiable, Equatable {
    let key: String
    let name: String
    let minutes: Int
    let focus: String?
    let focusLabel: String
    let date: String?
    /// Buiten: "wandelen", "fietsen" of "hardlopen"; nil voor de sportschool.
    let activity: String?
    var id: String { key }
}

/// Ontvangt de open sportschool- en buitensessies van deze week van GymCoach Sync op de iPhone (applicationContext)
/// en bewaart ze, zodat je ook zonder iPhone in de buurt de juiste sessie start.
@MainActor
final class PlanLink: NSObject, ObservableObject {
    static let shared = PlanLink()
    @Published private(set) var sessions: [PlannedGym] = []
    @Published private(set) var until = ""
    private static let storeKey = "gymPlan"

    /// Bij het starten van de app: eerst wat er bewaard is, dan luisteren naar de iPhone.
    func activate() {
        if let data = UserDefaults.standard.data(forKey: Self.storeKey) { apply(data) }
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// Wat je nu kunt starten: alleen in de week van het plan; vandaag eerst, dan de rest op datum.
    var available: [PlannedGym] {
        let today = Self.todayISO()
        guard !until.isEmpty, today <= until else { return [] }
        return sessions.sorted { a, b in
            let ta = a.date == today, tb = b.date == today
            if ta != tb { return ta }
            return (a.date ?? "9") < (b.date ?? "9")
        }
    }

    static func todayISO() -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }

    fileprivate func receive(_ data: Data) {
        UserDefaults.standard.set(data, forKey: Self.storeKey)
        apply(data)
    }

    private func apply(_ data: Data) {
        guard let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        until = o["until"] as? String ?? ""
        sessions = (o["gym"] as? [[String: Any]] ?? []).compactMap { g in
            guard let key = g["key"] as? String else { return nil }
            return PlannedGym(key: key, name: g["name"] as? String ?? "Sportschool", minutes: g["minutes"] as? Int ?? 60,
                              focus: g["focus"] as? String, focusLabel: g["focusLabel"] as? String ?? "", date: g["date"] as? String,
                              activity: g["activity"] as? String)
        }
    }
}

extension PlanLink: WCSessionDelegate {
    nonisolated func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        guard let data = session.receivedApplicationContext["plan"] as? Data else { return }
        Task { @MainActor in PlanLink.shared.receive(data) }
    }

    nonisolated func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        guard let data = applicationContext["plan"] as? Data else { return }
        Task { @MainActor in PlanLink.shared.receive(data) }
    }
}
