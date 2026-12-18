import Foundation
import WatchConnectivity

/// Een set: herhalingen, gewicht (0 = eigen gewicht) en de rust erna in seconden.
struct PlannedSet: Equatable {
    let reps: Int
    let weight: Double
    let rest: Int
}

/// Een oefening van een geplande sportschoolsessie, zoals de iPhone hem doorgeeft.
struct PlannedExercise: Identifiable, Equatable {
    let id: String
    let title: String
    /// Stap in kilo's van de uitrusting (toestel 5, dumbbells 2 …); 0 = eigen gewicht.
    let step: Double
    /// Eerste keer: het gewicht is een startgewicht om aan te passen.
    let first: Bool
    let sets: [PlannedSet]
}

/// Een geplande sessie, zoals de iPhone hem doorgeeft: sportschool (met of zonder oefeningen) of buiten.
struct PlannedGym: Identifiable, Equatable {
    let key: String
    let name: String
    let minutes: Int
    let focus: String?
    let focusLabel: String
    let date: String?
    /// Buiten: "wandelen", "fietsen" of "hardlopen"; nil voor de sportschool.
    let activity: String?
    let exercises: [PlannedExercise]
    var id: String { key }
}

/// Ontvangt de open sportschool- en buitensessies van deze week van GymCoach Sync op de iPhone (applicationContext),
/// met het herstel per spiergroep, en bewaart ze, zodat je ook zonder iPhone in de buurt de juiste sessie start.
@MainActor
final class PlanLink: NSObject, ObservableObject {
    static let shared = PlanLink()
    @Published private(set) var sessions: [PlannedGym] = []
    @Published private(set) var until = ""
    /// "Fris: benen, rug" en "Nog vermoeid: borst" (uit het spierherstel van de iPhone).
    @Published private(set) var fresh = ""
    @Published private(set) var tired = ""
    /// Alle sportschooloefeningen (uitrusting van je sportschool), om er tijdens een sessie een toe te voegen: 3 sets met het gewicht van de vorige keer.
    @Published private(set) var catalog: [PlannedExercise] = []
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
        fresh = o["fresh"] as? String ?? ""
        tired = o["tired"] as? String ?? ""
        catalog = (o["catalog"] as? [[String: Any]] ?? []).compactMap { c in
            guard let id = c["id"] as? String else { return nil }
            let reps = (c["reps"] as? NSNumber)?.intValue ?? 10, weight = (c["weight"] as? NSNumber)?.doubleValue ?? 0
            return PlannedExercise(id: id, title: c["title"] as? String ?? id, step: (c["step"] as? NSNumber)?.doubleValue ?? 0, first: c["first"] as? Bool ?? false,
                                   sets: Array(repeating: PlannedSet(reps: reps, weight: weight, rest: 90), count: 3))
        }
        sessions = (o["gym"] as? [[String: Any]] ?? []).compactMap { g in
            guard let key = g["key"] as? String else { return nil }
            let exercises: [PlannedExercise] = (g["exercises"] as? [[String: Any]] ?? []).compactMap { e in
                guard let id = e["id"] as? String else { return nil }
                let sets: [PlannedSet] = (e["sets"] as? [[String: Any]] ?? []).map { s in
                    PlannedSet(reps: (s["reps"] as? NSNumber)?.intValue ?? 10, weight: (s["weight"] as? NSNumber)?.doubleValue ?? 0, rest: (s["rest"] as? NSNumber)?.intValue ?? 60)
                }
                return PlannedExercise(id: id, title: e["title"] as? String ?? id, step: (e["step"] as? NSNumber)?.doubleValue ?? 0, first: e["first"] as? Bool ?? false, sets: sets)
            }
            return PlannedGym(key: key, name: g["name"] as? String ?? "Sportschool", minutes: (g["minutes"] as? NSNumber)?.intValue ?? 60,
                              focus: g["focus"] as? String, focusLabel: g["focusLabel"] as? String ?? "", date: g["date"] as? String,
                              activity: g["activity"] as? String, exercises: exercises)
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
