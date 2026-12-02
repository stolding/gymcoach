import Foundation
import UserNotifications

/// Meldingen op de iPhone. Elk soort staat apart aan of uit (Instellingen → Meldingen); elke melding komt hooguit één keer.
@MainActor
enum Notifier {
    enum Kind: String, CaseIterable, Identifiable {
        case report, training, protein, suspect
        var id: String { rawValue }
        var label: String {
            switch self {
            case .report: return "Rapport klaar na een training"
            case .training: return "Training van vandaag (1 uur ervoor)"
            case .protein: return "Eiwit loopt achter (20:00)"
            case .suspect: return "Afwijkende weging"
            }
        }
        var key: String { "notify.\(rawValue)" }
    }

    nonisolated static func isOn(_ kind: Kind) -> Bool {
        UserDefaults.standard.object(forKey: kind.key) as? Bool ?? true
    }

    nonisolated static func set(_ kind: Kind, _ on: Bool) {
        UserDefaults.standard.set(on, forKey: kind.key)
        if kind == .training && !on {
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["training-today"])
        }
    }

    static func requestAccess() async {
        _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])
    }

    /// Na elke verversing: wat is er nieuw om te melden? Plant ook de herinnering voor de training van vandaag.
    static func check(_ snap: PhoneSnapshot, live: LiveValues?) {
        let d = UserDefaults.standard
        if isOn(.report), let r = snap.latest, r.date == snap.iso, !r.rated, d.string(forKey: "notified.report") != r.id {
            d.set(r.id, forKey: "notified.report")
            let pct = r.volumePct.map { " Volume \($0 >= 0 ? "+" : "")\($0)% tegen de vorige keren." } ?? ""
            post("report-\(r.id)", title: "Rapport klaar: \(r.title)", body: "Hoe ging het? Beoordeel de oefeningen." + pct)
        }
        if isOn(.suspect), let s = snap.suspects?.first, d.string(forKey: "notified.suspect") != s.date {
            d.set(s.date, forKey: "notified.suspect")
            post("suspect-\(s.date)", title: "Afwijkende weging", body: s.line)
        }
        let hour = Calendar.current.component(.hour, from: Date())
        let fresh = live.flatMap { $0.day == LiveHealth.todayKey() ? $0 : nil }
        if isOn(.protein), hour >= 20, hour < 23, d.string(forKey: "notified.protein") != snap.iso,
           let pt = snap.food?.proteinTarget, pt > 0,
           TodayStatus.proteinBehind(snap, kcal: fresh?.kcal ?? snap.food?.kcal, protein: fresh?.protein ?? snap.food?.protein) {
            d.set(snap.iso, forKey: "notified.protein")
            let p = fresh?.protein ?? snap.food?.protein ?? 0
            post("protein-\(snap.iso)", title: "Eiwit loopt achter", body: "\(p) van \(pt) g vandaag. Nog \(max(0, pt - p)) g te gaan.")
        }
        scheduleTraining(snap)
    }

    /// Eén herinnering, een uur voor de training van vandaag (dagdeel uit het plan).
    private static func scheduleTraining(_ snap: PhoneSnapshot) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: ["training-today"])
        guard isOn(.training), let key = snap.todayKey, let s = snap.sessions.first(where: { $0.key == key }),
              !s.done, let h = s.hour else { return }
        var when = Calendar.current.dateComponents([.year, .month, .day], from: Date())
        when.hour = max(0, h - 1)
        when.minute = 0
        guard let date = Calendar.current.date(from: when), date > Date() else { return }
        let content = UNMutableNotificationContent()
        content.title = "Om \(h):00: \(s.name)"
        content.body = s.state == "device" ? "Staat al op je Gym Monster." : "Nog niet op je Gym Monster. Zet hem erop vanuit Vandaag."
        content.sound = .default
        let trigger = UNCalendarNotificationTrigger(dateMatching: when, repeats: false)
        center.add(UNNotificationRequest(identifier: "training-today", content: content, trigger: trigger))
    }

    private static func post(_ id: String, title: String, body: String) {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: nil))
    }
}
