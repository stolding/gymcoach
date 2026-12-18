import Foundation
import WatchConnectivity

/// Stuurt de open sportschool- en buitensessies van deze week naar de Apple Watch (applicationContext).
/// Zo weet "Start" op de Watch ook zonder iPhone in de buurt welke sessie het is (sleutel en focus),
/// en vinkt de server de juiste training af, ook op een andere dag dan gepland.
final class WatchLink: NSObject, WCSessionDelegate, @unchecked Sendable {
    static let shared = WatchLink()
    private let lock = NSLock()
    private var pending: Data?

    /// Bij het starten van de app.
    func activate() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// Na elke verversing van het plan: de sportschoolsessies die nog niet gedaan zijn, met hun datum.
    func update(_ snap: PhoneSnapshot) {
        let days = snap.days ?? []
        let list: [[String: Any]] = snap.sessions.filter { ($0.gym || $0.outdoor) && $0.state != "done" && !$0.done }.map { s in
            var o: [String: Any] = ["key": s.key, "name": s.name, "minutes": s.minutes ?? (s.outdoor ? 45 : 60), "focusLabel": s.focusLabel]
            if let f = s.focus { o["focus"] = f }
            if s.outdoor { o["activity"] = s.activity ?? "wandelen" }
            if !s.gymExercises.isEmpty {
                o["exercises"] = s.gymExercises.map { e -> [String: Any] in
                    ["id": e.id, "title": e.title, "step": e.step, "first": e.first,
                     "sets": e.sets.map { ["reps": $0.reps, "weight": $0.weight, "rest": $0.rest] }]
                }
            }
            if let d = s.weekday, let day = days.first(where: { $0.d == d }) { o["date"] = day.iso }
            return o
        }
        // herstel voor het startscherm: frisse en nog vermoeide spiergroepen
        let muscles = snap.muscleRecovery?.muscles ?? []
        let fresh = muscles.filter { $0.pct >= (snap.muscleRecovery?.fresh ?? 90) }.prefix(3).map { $0.name.lowercased() }
        let tired = muscles.filter { $0.pct < 70 }.sorted { $0.pct < $1.pct }.prefix(2).map { $0.name.lowercased() }
        // de hele lijst sportschooloefeningen, om er op de Watch een toe te voegen
        let catalog: [[String: Any]] = (snap.gymCatalog ?? []).map { ["id": $0.id, "title": $0.title, "step": $0.step, "weight": $0.weight, "reps": $0.reps, "first": $0.first] }
        let ctx: [String: Any] = ["gym": list, "catalog": catalog, "until": days.last?.iso ?? snap.iso,
                                  "fresh": fresh.isEmpty ? "" : "Fris: " + fresh.joined(separator: ", "),
                                  "tired": tired.isEmpty ? "" : "Nog vermoeid: " + tired.joined(separator: ", ")]
        guard let data = try? JSONSerialization.data(withJSONObject: ctx) else { return }
        send(data)
    }

    private func send(_ data: Data) {
        guard WCSession.isSupported() else { return }
        let s = WCSession.default
        guard s.activationState == .activated else {
            lock.lock(); pending = data; lock.unlock()
            return
        }
        guard s.isPaired, s.isWatchAppInstalled else { return }
        try? s.updateApplicationContext(["plan": data])
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        guard activationState == .activated else { return }
        lock.lock(); let p = pending; pending = nil; lock.unlock()
        if let p { send(p) }
    }

    func sessionDidBecomeInactive(_ session: WCSession) {}

    /// Na het wisselen van Watch: opnieuw aanmelden.
    func sessionDidDeactivate(_ session: WCSession) { WCSession.default.activate() }
}
