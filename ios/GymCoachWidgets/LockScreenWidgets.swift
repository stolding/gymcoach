import ActivityKit
import WidgetKit
import SwiftUI
import UIKit

// Widgets van GymCoach Sync. Ze lezen de samenvatting die de app in de App Group zet (WidgetBridge in PhoneClient.swift):
// het laatste scherm van de server plus eten en stappen live uit Apple Health.
// Thuisscherm: "Vandaag" (status van je dag, in elke maat) en "Week". Vergrendelscherm: losse ronde en rechthoekige widgets.
// iOS toont die in één kleur, dus de informatie zit in de vorm: ringen, meters, stippen en balkjes.

private let appGroup = "group.com.stolding.gymcoachsync"

private let ink = Color(red: 0.925, green: 0.922, blue: 0.906)
private let muted = Color(red: 0.604, green: 0.612, blue: 0.631)
private let card = Color(red: 0.102, green: 0.106, blue: 0.118)
private let accent = Color(red: 1, green: 0.478, blue: 0.180)
private let ok = Color(red: 0.298, green: 0.761, blue: 0.416)
private let warn = Color(red: 0.90, green: 0.72, blue: 0.29)
private let bad = Color(red: 1, green: 0.420, blue: 0.420)
private let blue = Color(red: 0.424, green: 0.612, blue: 1)

struct PhoneScore: Codable, Identifiable {
    var key: String
    var value: Double
    var id: String { key }
}

private struct DayCell {
    var label: String
    var state: String   // done, plan, rest
    var today: Bool
    var name: String
}

private struct MuscleBit {
    var key: String
    var name: String
    var pct: Double
}

/// Wat de widgets weten. Alles optioneel: een leeg veld toont een streepje.
private struct Snap {
    var iso: String = ""
    var dateLabel: String = ""
    var week: Int = 0
    var kcal: Int?
    var kcalTarget: Int?
    var protein: Int?
    var proteinTarget: Int?
    var steps: Int?
    var stepGoal: Int = 8000
    var liveAt: Date?
    var tName: String?
    var tToday = false
    var tMinutes: Int?
    var tHour: Int?
    var tState: String?
    var tExercises: Int?
    var rTitle: String?
    var rPct: Int?
    var rRated = false
    var done: Int?
    var target: Int?
    var streak: Int?
    var days: [DayCell] = []
    var deficit: String?
    var outdoor: String?
    var tiredName: String?
    var tiredPct: Int?
    var recovery: String?
    var score: Double?
    var scoreDelta: Double?
    var kg: Double?
    var kgDelta: Double?
    var kgTarget: Double?
    var kgStart: Double?
    var alert: String?
    var figure: String = "man"
    var muscles: [MuscleBit] = []

    /// Kcal die vandaag nog over zijn (negatief = erboven).
    var kcalLeft: Int? {
        guard let t = kcalTarget, t > 0 else { return nil }
        return t - (kcal ?? 0)
    }

    /// Starttijd van de training van vandaag, of nil.
    var trainingDate: Date? {
        guard tToday, let h = tHour else { return nil }
        return Calendar.current.date(bySettingHour: h, minute: 0, second: 0, of: Date())
    }

    /// Is dit de stand van vandaag? Anders is het gisteren en klopt eten en stappen niet meer.
    var isToday: Bool { iso == Self.todayKey() }

    static func todayKey() -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: Date())
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}

private func num(_ value: Any?) -> Int? {
    guard let n = value as? NSNumber else { return nil }
    if CFGetTypeID(n) == CFBooleanGetTypeID() { return nil }
    return Int(n.doubleValue.rounded())
}

private func dbl(_ value: Any?) -> Double? {
    guard let n = value as? NSNumber else { return nil }
    if CFGetTypeID(n) == CFBooleanGetTypeID() { return nil }
    return n.doubleValue
}

private func parse(_ data: Data) -> Snap? {
    guard let r = try? JSONSerialization.jsonObject(with: data) as? [String: Any], num(r["v"]) == 2 else { return nil }
    var s = Snap()
    s.iso = r["iso"] as? String ?? ""
    s.dateLabel = r["dateLabel"] as? String ?? ""
    s.week = num(r["week"]) ?? 0
    s.kcal = num(r["kcal"])
    s.kcalTarget = num(r["kcalTarget"])
    s.protein = num(r["protein"])
    s.proteinTarget = num(r["proteinTarget"])
    s.steps = num(r["steps"])
    s.stepGoal = num(r["stepGoal"]) ?? 8000
    s.liveAt = dbl(r["liveAt"]).map { Date(timeIntervalSince1970: $0) }
    s.tName = r["tName"] as? String
    s.tToday = r["tToday"] as? Bool ?? false
    s.tMinutes = num(r["tMinutes"])
    s.tHour = num(r["tHour"])
    s.tState = r["tState"] as? String
    s.tExercises = num(r["tExercises"])
    s.rTitle = r["rTitle"] as? String
    s.rPct = num(r["rPct"])
    s.rRated = r["rRated"] as? Bool ?? false
    s.done = num(r["done"])
    s.target = num(r["target"])
    s.streak = num(r["streak"])
    s.days = ((r["days"] as? [[String: Any]]) ?? []).map {
        DayCell(label: $0["l"] as? String ?? "", state: $0["s"] as? String ?? "rest", today: $0["t"] as? Bool ?? false, name: $0["n"] as? String ?? "")
    }
    s.deficit = r["deficit"] as? String
    s.outdoor = r["outdoor"] as? String
    s.tiredName = r["tiredName"] as? String
    s.tiredPct = num(r["tiredPct"])
    s.recovery = r["recovery"] as? String
    s.score = dbl(r["score"])
    s.scoreDelta = dbl(r["scoreDelta"])
    s.kg = dbl(r["kg"])
    s.kgDelta = dbl(r["kgDelta"])
    s.kgTarget = dbl(r["kgTarget"])
    s.kgStart = dbl(r["kgStart"])
    s.alert = r["alert"] as? String
    s.figure = r["figure"] as? String ?? "man"
    s.muscles = ((r["muscles"] as? [[String: Any]]) ?? []).compactMap { row in
        guard let key = row["key"] as? String, let pct = dbl(row["pct"]) else { return nil }
        return MuscleBit(key: key, name: row["name"] as? String ?? key, pct: pct)
    }
    return s
}

private enum Store {
    static func load() -> Snap? {
        let defaults = UserDefaults(suiteName: appGroup)
        if let data = defaults?.data(forKey: "widget"), let snap = parse(data) { return snap }
        guard let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup),
              let data = try? Data(contentsOf: base.appendingPathComponent("widget.json")) else { return nil }
        return parse(data)
    }
}

private struct Entry: TimelineEntry {
    let date: Date
    let snap: Snap?
}

/// De app vraagt een nieuwe tijdlijn na elke verversing. Zelf kijkt de widget elk kwartier opnieuw (o.a. na middernacht).
private struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date(), snap: sample) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(Entry(date: Date(), snap: Store.load() ?? (context.isPreview ? sample : nil)))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let next = Date().addingTimeInterval(15 * 60)
        completion(Timeline(entries: [Entry(date: Date(), snap: Store.load())], policy: .after(next)))
    }
}

private let sample: Snap = {
    var s = Snap()
    s.iso = Snap.todayKey()
    s.dateLabel = "wo 2 dec"
    s.week = 49
    s.kcal = 1250; s.kcalTarget = 1990; s.protein = 82; s.proteinTarget = 164
    s.steps = 6240; s.stepGoal = 8000; s.liveAt = Date()
    s.tName = "Cardio-circuit"; s.tToday = true; s.tMinutes = 61; s.tHour = 18; s.tState = "draft"; s.tExercises = 8
    s.done = 2; s.target = 5; s.streak = 7
    s.days = [DayCell(label: "ma", state: "done", today: false, name: "A"), DayCell(label: "di", state: "rest", today: false, name: ""),
              DayCell(label: "wo", state: "plan", today: true, name: "Circ."), DayCell(label: "do", state: "rest", today: false, name: ""),
              DayCell(label: "vr", state: "plan", today: false, name: "B"), DayCell(label: "za", state: "rest", today: false, name: ""),
              DayCell(label: "zo", state: "plan", today: false, name: "C")]
    s.deficit = "kuiten, onderrug"; s.outdoor = "wandelen 1 van 3"
    s.tiredName = "Triceps"; s.tiredPct = 44; s.recovery = "Goed hersteld"
    s.score = 6.3; s.scoreDelta = 0.2; s.kg = 82.0; s.kgDelta = -0.4; s.kgTarget = 80; s.kgStart = 84
    return s
}()

// MARK: hulp

private func home(_ family: WidgetFamily) -> Bool {
    family == .systemSmall || family == .systemMedium || family == .systemLarge
}

private extension View {
    @ViewBuilder
    func gymBackground(_ family: WidgetFamily) -> some View {
        if home(family) {
            containerBackground(for: .widget) { card }
        } else {
            containerBackground(for: .widget) { Color.clear }
        }
    }
}

private func n0(_ n: Int?) -> String {
    guard let n else { return "—" }
    let f = NumberFormatter()
    f.locale = Locale(identifier: "nl_NL")
    f.numberStyle = .decimal
    return f.string(from: NSNumber(value: n)) ?? "\(n)"
}

private func n1(_ n: Double?) -> String {
    guard let n else { return "—" }
    let f = NumberFormatter()
    f.locale = Locale(identifier: "nl_NL")
    f.numberStyle = .decimal
    f.minimumFractionDigits = 1
    f.maximumFractionDigits = 1
    return f.string(from: NSNumber(value: n)) ?? "\(n)"
}

private func kShort(_ n: Int?) -> String {
    guard let n else { return "—" }
    if n >= 10000 { return "\(n / 1000)k" }
    if n >= 1000 { return n1(Double(n) / 1000).replacingOccurrences(of: ",0", with: "") + "k" }
    return "\(n)"
}

private func frac(_ v: Int?, _ t: Int?) -> Double {
    guard let v, let t, t > 0 else { return 0 }
    return min(1, max(0, Double(v) / Double(t)))
}

private func hh(_ h: Int?) -> String { h.map { String(format: "%02d:00", $0) } ?? "" }

private func stateText(_ s: String?) -> String {
    switch s {
    case "device": return "op toestel"
    case "changed": return "gewijzigd na zetten"
    case "done": return "gedaan"
    default: return "niet op toestel"
    }
}

/// Balk voor het thuisscherm.
private struct HomeBar: View {
    var value: Double
    var color: Color
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(Color.white.opacity(0.08))
                Capsule().fill(color).frame(width: max(value > 0 ? 4 : 0, g.size.width * value))
            }
        }
        .frame(height: 5)
    }
}

private struct HomeRow: View {
    var label: String
    var value: String
    var fill: Double
    var color: Color
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack {
                Text(label).font(.caption).foregroundStyle(muted)
                Spacer(minLength: 4)
                Text(value).font(.caption.weight(.semibold)).foregroundStyle(ink).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
            }
            HomeBar(value: fill, color: color)
        }
    }
}

private struct AlertPill: View {
    var text: String
    var body: some View {
        Text(text).font(.system(size: 10, weight: .semibold)).foregroundStyle(warn)
            .padding(.horizontal, 6).padding(.vertical, 2)
            .background(warn.opacity(0.18), in: Capsule())
            .lineLimit(1)
    }
}

private struct EmptyNote: View {
    var body: some View {
        Text("Open GymCoach Sync").font(.caption).foregroundStyle(muted)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/// Weekstrook als zeven blokjes (thuisscherm).
private struct WeekBlocks: View {
    var days: [DayCell]
    var tall: Bool
    var body: some View {
        HStack(spacing: 4) {
            ForEach(Array(days.enumerated()), id: \.offset) { _, d in
                VStack(spacing: 3) {
                    Text(d.label).font(.system(size: 9)).foregroundStyle(muted)
                    ZStack {
                        RoundedRectangle(cornerRadius: 5, style: .continuous)
                            .fill(d.state == "done" ? ok.opacity(tall ? 0.30 : 0.9) : d.state == "plan" ? blue.opacity(tall ? 0.30 : 0.6) : Color.white.opacity(0.06))
                        if d.today {
                            RoundedRectangle(cornerRadius: 5, style: .continuous).stroke(ink, lineWidth: 1.2)
                        }
                        if tall && !d.name.isEmpty {
                            Text(d.name + (d.state == "done" ? " ✓" : "")).font(.system(size: 9, weight: .semibold)).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.6)
                        }
                    }
                    .frame(height: tall ? 46 : 14)
                }
                .frame(maxWidth: .infinity)
            }
        }
    }
}

// MARK: Vandaag (thuisscherm en vergrendelscherm-rechthoek)

private struct TodayView: View {
    @Environment(\.widgetFamily) private var family
    let snap: Snap?

    var body: some View {
        Group {
            if let s = snap, s.isToday {
                switch family {
                case .systemSmall: small(s)
                case .systemMedium: medium(s)
                case .systemLarge: large(s)
                case .accessoryRectangular: TrainingRect(s: s)
                case .accessoryInline: inline(s)
                default: small(s)
                }
            } else if family == .accessoryInline {
                Text("GymCoach")
            } else {
                EmptyNote()
            }
        }
        .gymBackground(family)
    }

    private func kcalHeadline(_ s: Snap) -> String {
        guard let left = s.kcalLeft else { return s.kcal.map { "\(n0($0)) kcal" } ?? "—" }
        return left >= 0 ? "\(n0(left)) kcal over" : "\(n0(-left)) kcal boven"
    }

    private func trainingLine(_ s: Snap) -> String {
        if let r = s.rTitle { return "Rapport klaar · \(r)" + (s.rPct.map { " · \($0 >= 0 ? "+" : "")\($0)%" } ?? "") }
        guard let t = s.tName else { return "Rustdag" }
        return s.tToday ? "\(hh(s.tHour)) \(t)".trimmingCharacters(in: .whitespaces) : "Volgende: \(t)"
    }

    private func small(_ s: Snap) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text("VANDAAG").font(.system(size: 10, weight: .bold)).foregroundStyle(accent)
            Text(kcalHeadline(s)).font(.headline).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.7)
            HomeBar(value: frac(s.kcal, s.kcalTarget), color: blue)
            Text("\(n0(s.steps)) stappen").font(.subheadline).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.7)
            HomeBar(value: frac(s.steps, s.stepGoal), color: ok)
            Spacer(minLength: 2)
            Text(trainingLine(s)).font(.caption).foregroundStyle(muted).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private func medium(_ s: Snap) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("VANDAAG · \(s.dateLabel.uppercased())").font(.system(size: 10, weight: .bold)).foregroundStyle(muted).lineLimit(1)
                Spacer()
                if let a = s.alert { AlertPill(text: a) }
            }
            HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(trainingLine(s)).font(.subheadline.weight(.semibold)).foregroundStyle(ink).lineLimit(2).minimumScaleFactor(0.8)
                    if s.rTitle == nil, s.tToday {
                        Text(metaLine(s)).font(.caption).foregroundStyle(muted).lineLimit(2)
                    }
                    Spacer(minLength: 0)
                    Text(weekLine(s)).font(.caption).foregroundStyle(muted).lineLimit(1).minimumScaleFactor(0.7)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                VStack(spacing: 6) {
                    HomeRow(label: "kcal", value: "\(n0(s.kcal))/\(n0(s.kcalTarget))", fill: frac(s.kcal, s.kcalTarget), color: blue)
                    HomeRow(label: "eiwit", value: "\(n0(s.protein))/\(n0(s.proteinTarget)) g", fill: frac(s.protein, s.proteinTarget), color: warn)
                    HomeRow(label: "stappen", value: n0(s.steps), fill: frac(s.steps, s.stepGoal), color: ok)
                }
                .frame(maxWidth: .infinity)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private func large(_ s: Snap) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("VANDAAG · \(s.dateLabel.uppercased())").font(.system(size: 10, weight: .bold)).foregroundStyle(muted)
                Spacer()
                if let at = s.liveAt {
                    HStack(spacing: 3) {
                        Circle().fill(ok).frame(width: 5, height: 5)
                        Text(at, style: .time).font(.system(size: 10, weight: .semibold)).foregroundStyle(ok)
                    }
                }
            }
            Text(headline(s))
                .font(.headline).foregroundStyle(s.alert == nil ? ink : warn).lineLimit(1).minimumScaleFactor(0.7)
            Grid(horizontalSpacing: 12, verticalSpacing: 8) {
                GridRow {
                    HomeRow(label: "kcal", value: "\(n0(s.kcal))/\(n0(s.kcalTarget))", fill: frac(s.kcal, s.kcalTarget), color: blue)
                    HomeRow(label: "eiwit", value: "\(n0(s.protein))/\(n0(s.proteinTarget)) g", fill: frac(s.protein, s.proteinTarget), color: warn)
                }
                GridRow {
                    HomeRow(label: "stappen", value: "\(n0(s.steps))/\(n0(s.stepGoal))", fill: frac(s.steps, s.stepGoal), color: ok)
                    HomeRow(label: "weekdoel", value: "\(n0(s.done)) van \(n0(s.target))", fill: frac(s.done, s.target), color: blue)
                }
            }
            Divider().overlay(Color.white.opacity(0.08))
            HStack {
                Text(trainingWithMinutes(s))
                    .font(.subheadline.weight(.semibold)).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.7)
                Spacer()
                if s.rTitle == nil, s.tToday {
                    Text(s.tState == "device" ? "Op toestel" : s.tState == "done" ? "Gedaan" : "Concept")
                        .font(.system(size: 10, weight: .semibold)).foregroundStyle(ink)
                        .padding(.horizontal, 6).padding(.vertical, 2)
                        .background(Color.white.opacity(0.1), in: Capsule())
                }
            }
            if s.recovery != nil {
                Text(recoveryText(s)).font(.caption).foregroundStyle(muted).lineLimit(1).minimumScaleFactor(0.7)
            }
            Text(scoreLine(s))
                .font(.caption).foregroundStyle(muted).lineLimit(1).minimumScaleFactor(0.7)
            Spacer(minLength: 0)
            WeekBlocks(days: s.days, tall: false)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private func metaLine(_ s: Snap) -> String {
        var bits: [String] = []
        if let m = s.tMinutes { bits.append("\(m) min") }
        bits.append(stateText(s.tState))
        return bits.joined(separator: " · ")
    }

    private func weekLine(_ s: Snap) -> String {
        var t = "Weekdoel \(n0(s.done)) van \(n0(s.target))"
        if let st = s.streak, st > 0 { t += " · reeks \(st)" }
        return t
    }

    private func headline(_ s: Snap) -> String {
        var t = s.alert ?? "Op schema"
        if let left = s.kcalLeft { t += left >= 0 ? " · nog \(n0(left)) kcal" : " · \(n0(-left)) kcal boven" }
        return t
    }

    private func trainingWithMinutes(_ s: Snap) -> String {
        var t = trainingLine(s)
        if s.rTitle == nil, s.tToday, let m = s.tMinutes { t += " · \(m) min" }
        return t
    }

    private func recoveryText(_ s: Snap) -> String {
        var t = "Herstel \((s.recovery ?? "").lowercased())"
        if let n = s.tiredName { t += " · meest vermoeid \(n.lowercased()) \(s.tiredPct ?? 0)%" }
        return t
    }

    private func scoreLine(_ s: Snap) -> String {
        var bits: [String] = []
        if let sc = s.score { bits.append("Score \(n1(sc))") }
        if let kg = s.kg {
            var w = "gewicht \(n1(kg)) kg"
            if let d = s.kgDelta { w += " (\(d > 0 ? "+" : "")\(n1(d)))" }
            bits.append(w)
        }
        return bits.joined(separator: " · ")
    }

    private func inline(_ s: Snap) -> some View {
        if let r = s.rTitle { return Text("Rapport klaar · \(r)") }
        if let t = s.tName, s.tToday { return Text("⚡ \(hh(s.tHour)) \(t)") }
        if let t = s.tName { return Text("Volgende: \(t)") }
        return Text("Rustdag")
    }
}

/// B · Training: aftellen naar de training, of na afloop het rapport.
private struct TrainingRect: View {
    let s: Snap
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            if let r = s.rTitle {
                Text("Rapport klaar").font(.headline).widgetAccentable()
                Text(r).font(.subheadline.weight(.semibold)).lineLimit(1)
                Text(reportSub).font(.caption).lineLimit(1)
            } else if let t = s.tName {
                HStack(spacing: 4) {
                    Text("⚡ \(s.tToday ? hh(s.tHour) : "Volgende")").font(.headline).widgetAccentable()
                    Spacer(minLength: 2)
                    if let d = s.trainingDate, d > Date() {
                        Text(d, style: .relative).font(.caption).multilineTextAlignment(.trailing).lineLimit(1)
                    }
                }
                Text(t).font(.subheadline.weight(.semibold)).lineLimit(1)
                Text(trainingSub).font(.caption).lineLimit(1)
            } else {
                Text("Rustdag").font(.headline).widgetAccentable()
                Text(s.deficit.map { "tekort: \($0)" } ?? "geen training gepland").font(.caption).lineLimit(2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var reportSub: String {
        guard let p = s.rPct else { return s.rRated ? "beoordeeld" : "beoordeel de oefeningen" }
        return "\(p >= 0 ? "+" : "")\(p)% volume" + (s.rRated ? "" : " · beoordeel")
    }

    private var trainingSub: String {
        var bits: [String] = []
        if let m = s.tMinutes { bits.append("\(m) min") }
        if s.tToday { bits.append(stateText(s.tState)) }
        return bits.joined(separator: " · ")
    }
}

// MARK: Eten (vergrendelscherm)

private struct FoodView: View {
    @Environment(\.widgetFamily) private var family
    let snap: Snap?

    var body: some View {
        Group {
            if let s = snap, s.isToday {
                switch family {
                case .accessoryCircular: rings(s)
                case .accessoryRectangular: bars(s)
                default: inline(s)
                }
            } else if family == .accessoryInline {
                Text("Eten: open de app")
            } else {
                Text("—").font(.headline)
            }
        }
        .gymBackground(family)
    }

    /// A · Dagringen: kcal over (buitenring) en eiwit (binnenring).
    private func rings(_ s: Snap) -> some View {
        ZStack {
            AccessoryWidgetBackground()
            Circle().stroke(Color.white.opacity(0.25), lineWidth: 5).padding(3)
            Circle().trim(from: 0, to: frac(s.kcal, s.kcalTarget)).stroke(style: StrokeStyle(lineWidth: 5, lineCap: .round))
                .rotationEffect(.degrees(-90)).padding(3).widgetAccentable()
            Circle().stroke(Color.white.opacity(0.2), lineWidth: 3).padding(10)
            Circle().trim(from: 0, to: frac(s.protein, s.proteinTarget)).stroke(style: StrokeStyle(lineWidth: 3, lineCap: .round))
                .rotationEffect(.degrees(-90)).padding(10)
            VStack(spacing: -1) {
                Text(s.kcalLeft.map { n0(abs($0)) } ?? n0(s.kcal)).font(.system(size: 13, weight: .bold)).minimumScaleFactor(0.5).lineLimit(1)
                Text((s.kcalLeft ?? 0) < 0 ? "boven" : "kcal").font(.system(size: 8))
            }
            .padding(.horizontal, 12)
        }
    }

    /// B · Dag: kcal, eiwit en stappen als balkjes.
    private func bars(_ s: Snap) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            lockBar("kcal", "\(n0(s.kcal))/\(n0(s.kcalTarget))", frac(s.kcal, s.kcalTarget))
            lockBar("eiwit", "\(n0(s.protein))/\(n0(s.proteinTarget)) g", frac(s.protein, s.proteinTarget))
            lockBar("stappen", "\(n0(s.steps)) / \(n0(s.stepGoal))", frac(s.steps, s.stepGoal))
        }
    }

    private func lockBar(_ label: String, _ value: String, _ f: Double) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack {
                Text(label).font(.system(size: 11))
                Spacer(minLength: 2)
                Text(value).font(.system(size: 11, weight: .semibold)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
            }
            GeometryReader { g in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color.white.opacity(0.25))
                    Capsule().frame(width: max(f > 0 ? 3 : 0, g.size.width * f)).widgetAccentable()
                }
            }
            .frame(height: 3)
        }
    }

    private func inline(_ s: Snap) -> Text {
        guard let left = s.kcalLeft else { return Text("\(n0(s.kcal)) kcal") }
        return Text(left >= 0 ? "nog \(n0(left)) kcal" : "\(n0(-left)) kcal boven")
    }
}

// MARK: Stappen

private struct StepsView: View {
    @Environment(\.widgetFamily) private var family
    let snap: Snap?

    var body: some View {
        Group {
            if let s = snap, s.isToday {
                Gauge(value: frac(s.steps, s.stepGoal)) {
                    Image(systemName: "figure.walk")
                } currentValueLabel: {
                    Text(kShort(s.steps))
                }
                .gaugeStyle(.accessoryCircular)
                .widgetAccentable()
            } else {
                Gauge(value: 0) { Image(systemName: "figure.walk") } currentValueLabel: { Text("—") }
                    .gaugeStyle(.accessoryCircular)
            }
        }
        .gymBackground(family)
    }
}

// MARK: Week

private struct WeekView: View {
    @Environment(\.widgetFamily) private var family
    let snap: Snap?

    var body: some View {
        Group {
            if let s = snap {
                switch family {
                case .systemMedium: medium(s)
                case .accessoryCircular: dots(s)
                case .accessoryRectangular: rect(s)
                default: inline(s)
                }
            } else if family == .accessoryInline {
                Text("Week: open de app")
            } else {
                EmptyNote()
            }
        }
        .gymBackground(family)
    }

    private func medium(_ s: Snap) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(s.week > 0 ? "WEEK \(s.week)" : "DEZE WEEK").font(.system(size: 10, weight: .bold)).foregroundStyle(muted)
                Spacer()
                Text(s.streak.map { $0 > 0 ? "\(n0(s.done)) van \(n0(s.target)) · reeks \($0)" : "\(n0(s.done)) van \(n0(s.target))" } ?? "\(n0(s.done)) van \(n0(s.target))")
                    .font(.caption).foregroundStyle(muted)
            }
            WeekBlocks(days: s.days, tall: true)
            Text([s.deficit.map { "tekort: \($0)" }, s.outdoor].compactMap { $0 }.joined(separator: " · "))
                .font(.caption).foregroundStyle(muted).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    /// A · Weekdoel als stippen: gevuld = gedaan.
    private func dots(_ s: Snap) -> some View {
        let target = max(1, min(7, s.target ?? 0))
        let done = s.done ?? 0
        return ZStack {
            AccessoryWidgetBackground()
            ForEach(0..<target, id: \.self) { i in
                let angle = Angle.degrees(-90 + 360 * Double(i) / Double(target))
                Circle()
                    .fill(i < done ? Color.white : Color.white.opacity(0.3))
                    .frame(width: 7, height: 7)
                    .offset(x: 20 * cos(angle.radians), y: 20 * sin(angle.radians))
                    .widgetAccentable(i < done)
            }
            VStack(spacing: -2) {
                Text("\(done)/\(s.target ?? 0)").font(.system(size: 13, weight: .bold))
                Text("week").font(.system(size: 8))
            }
        }
    }

    /// C · Week: zeven blokjes (vol = gedaan, rand = vandaag, half = gepland) en het tekort.
    private func rect(_ s: Snap) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack {
                Text(s.week > 0 ? "Week \(s.week)" : "Deze week").font(.system(size: 12, weight: .bold)).widgetAccentable()
                Spacer()
                Text("\(n0(s.done)) van \(n0(s.target))").font(.system(size: 11))
            }
            HStack(spacing: 3) {
                ForEach(Array(s.days.enumerated()), id: \.offset) { _, d in
                    VStack(spacing: 1) {
                        Text(String(d.label.prefix(1))).font(.system(size: 8))
                        ZStack {
                            RoundedRectangle(cornerRadius: 3)
                                .fill(Color.white.opacity(d.state == "done" ? 1 : d.state == "plan" ? 0.45 : 0.15))
                            if d.today { RoundedRectangle(cornerRadius: 3).stroke(Color.white, lineWidth: 1.2) }
                        }
                        .frame(height: 11)
                        .widgetAccentable(d.state == "done")
                    }
                    .frame(maxWidth: .infinity)
                }
            }
            if let d = s.deficit {
                Text("tekort: \(d)").font(.system(size: 10)).lineLimit(1)
            }
        }
    }

    private func inline(_ s: Snap) -> Text {
        if let st = s.streak, st > 0 { return Text("reeks \(st) \(st == 1 ? "week" : "weken") 🔥") }
        return Text("week \(n0(s.done)) van \(n0(s.target))")
    }
}

// MARK: Spieren

private func recoveryColor(_ pct: Double) -> Color {
    let f = 100 - min(100, max(0, pct))
    if f < 20 { return ok }
    if f <= 75 { return mix(ok, accent, (f - 20) / 55) }
    return mix(accent, bad, (f - 75) / 25)
}

private func mix(_ a: Color, _ b: Color, _ t: Double) -> Color {
    let u = min(1, max(0, t))
    let ar = UIColor(a), br = UIColor(b)
    var arR: CGFloat = 0, ag: CGFloat = 0, ab: CGFloat = 0, aa: CGFloat = 0
    var brR: CGFloat = 0, bg: CGFloat = 0, bb: CGFloat = 0, ba: CGFloat = 0
    ar.getRed(&arR, green: &ag, blue: &ab, alpha: &aa)
    br.getRed(&brR, green: &bg, blue: &bb, alpha: &ba)
    return Color(red: Double(arR + (brR - arR) * u), green: Double(ag + (bg - ag) * u), blue: Double(ab + (bb - ab) * u))
}

private struct RecoveryFigure: View {
    var muscles: [MuscleBit]
    var figure: String

    var body: some View {
        Canvas { ctx, size in
            let shapes = BodyShapes.make(figure.isEmpty ? "man" : figure)
            let vb = CGSize(width: 400, height: 424)
            let s = min(size.width / vb.width, size.height / vb.height)
            let ox = (size.width - vb.width * s) / 2
            let oy = (size.height - vb.height * s) / 2
            let byKey = Dictionary(muscles.map { ($0.key, $0.pct) }, uniquingKeysWith: { a, _ in a })
            func paint(_ parts: [(String, String)], _ base: [String], _ dx: CGFloat) {
                for d in base {
                    ctx.fill(BodyShapes.path(d, scale: s, ox: ox + dx * s, oy: oy), with: .color(Color.white.opacity(0.08)))
                }
                for (key, d) in parts {
                    let path = BodyShapes.path(d, scale: s, ox: ox + dx * s, oy: oy)
                    ctx.fill(path, with: .color(byKey[key].map(recoveryColor) ?? Color.white.opacity(0.16)))
                    ctx.stroke(path, with: .color(Color(red: 0.07, green: 0.07, blue: 0.08)), lineWidth: max(0.6, 1.1 * s))
                }
            }
            paint(shapes.front, shapes.base, 0)
            paint(shapes.back, shapes.base, 200)
        }
        .aspectRatio(400 / 424, contentMode: .fit)
    }
}

private struct MuscleView: View {
    @Environment(\.widgetFamily) private var family
    let snap: Snap?

    var body: some View {
        Group {
            if family == .accessoryCircular {
                Gauge(value: Double(snap?.tiredPct ?? 0), in: 0...100) {
                    Image(systemName: "dumbbell")
                } currentValueLabel: {
                    Text(snap?.tiredPct.map { "\($0)%" } ?? "—")
                }
                .gaugeStyle(.accessoryCircular)
                .widgetAccentable()
            } else if family == .systemMedium {
                HStack(spacing: 10) {
                    RecoveryFigure(muscles: snap?.muscles ?? [], figure: snap?.figure ?? "man")
                    VStack(alignment: .leading, spacing: 4) {
                        Text("SPIEREN").font(.system(size: 10, weight: .bold)).foregroundStyle(accent)
                        Text(snap?.recovery ?? "—").font(.headline).foregroundStyle(ink).lineLimit(2)
                        if let n = snap?.tiredName {
                            Text("meest vermoeid \(n.lowercased()) \(snap?.tiredPct ?? 0)%").font(.caption).foregroundStyle(muted).lineLimit(2)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                VStack(alignment: .leading, spacing: 4) {
                    Text("SPIEREN").font(.system(size: 10, weight: .bold)).foregroundStyle(accent)
                    Text(snap?.tiredPct.map { "\($0)%" } ?? "—").font(.system(size: 30, weight: .bold)).foregroundStyle(ink)
                    Text(snap?.tiredName.map { "vermoeid · \($0.lowercased())" } ?? "vermoeid").font(.caption).foregroundStyle(muted).lineLimit(2)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
        }
        .gymBackground(family)
    }
}

// MARK: Score en gewicht

/// C · Gezondheidsscore als ring met de trend.
private struct ScoreView: View {
    @Environment(\.widgetFamily) private var family
    let snap: Snap?

    var body: some View {
        Gauge(value: min(10, max(0, snap?.score ?? 0)), in: 0...10) {
            Text("score")
        } currentValueLabel: {
            VStack(spacing: -2) {
                Text(n1(snap?.score)).font(.system(size: 15, weight: .bold))
                if let d = snap?.scoreDelta {
                    Text("\(d >= 0 ? "▲" : "▼") \(n1(abs(d)))").font(.system(size: 8))
                }
            }
        }
        .gaugeStyle(.accessoryCircularCapacity)
        .widgetAccentable()
        .gymBackground(family)
    }
}

/// C · Gewicht als meter van start naar doel.
private struct WeightView: View {
    @Environment(\.widgetFamily) private var family
    let snap: Snap?

    var body: some View {
        Gauge(value: progress) {
            Text("kg")
        } currentValueLabel: {
            Text(n1(snap?.kg)).font(.system(size: 12, weight: .bold)).minimumScaleFactor(0.6)
        } minimumValueLabel: {
            Text("")
        } maximumValueLabel: {
            Text(snap?.kgTarget.map { "→\(Int($0.rounded()))" } ?? "").font(.system(size: 8))
        }
        .gaugeStyle(.accessoryCircular)
        .widgetAccentable()
        .gymBackground(family)
    }

    private var progress: Double {
        guard let s = snap, let kg = s.kg, let start = s.kgStart, let target = s.kgTarget, abs(target - start) > 0.01 else { return 0 }
        return min(1, max(0, (kg - start) / (target - start)))
    }
}

// MARK: widgets

private func widget<V: View>(_ name: String, _ about: String, kind: String, families: [WidgetFamily], @ViewBuilder view: @escaping (Entry) -> V) -> some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: Provider()) { entry in view(entry) }
        .configurationDisplayName(name)
        .description(about)
        .supportedFamilies(families)
}

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        widget("Vandaag", "Status van je dag: training, eten en stappen live, en wat er achterloopt.", kind: "todaySession",
               families: [.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline]) { TodayView(snap: $0.snap) }
    }
}
struct FoodWidget: Widget {
    var body: some WidgetConfiguration {
        widget("Eten", "Kcal over en eiwit als ringen, of kcal, eiwit en stappen als balkjes.", kind: "calorieDeficit",
               families: [.accessoryCircular, .accessoryRectangular, .accessoryInline]) { FoodView(snap: $0.snap) }
    }
}
struct StepsWidget: Widget {
    var body: some WidgetConfiguration {
        widget("Stappen", "Stappen van vandaag tegen je doel.", kind: "steps",
               families: [.accessoryCircular]) { StepsView(snap: $0.snap) }
    }
}
struct WeekGoalWidget: Widget {
    var body: some WidgetConfiguration {
        widget("Week", "De weekstrook: gedaan, vandaag en gepland, met het tekort. Of je reeks.", kind: "weekProgress",
               families: [.systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline]) { WeekView(snap: $0.snap) }
    }
}
struct MuscleWidget: Widget {
    var body: some WidgetConfiguration {
        widget("Spieren", "De meest vermoeide spiergroep, of het lichaamsschema.", kind: "muscleFatigue",
               families: [.accessoryCircular, .systemSmall, .systemMedium]) { MuscleView(snap: $0.snap) }
    }
}
struct ScoreWidget: Widget {
    var body: some WidgetConfiguration {
        widget("Gezondheidsscore", "Je score van 0 tot 10, met de trend.", kind: "healthScore",
               families: [.accessoryCircular]) { ScoreView(snap: $0.snap) }
    }
}
struct WeightWidget: Widget {
    var body: some WidgetConfiguration {
        widget("Gewicht", "Je gewicht op weg naar je doel.", kind: "weightGoal",
               families: [.accessoryCircular]) { WeightView(snap: $0.snap) }
    }
}

@main
struct GymCoachWidgets: WidgetBundle {
    var body: some Widget {
        TodayWidget()
        FoodWidget()
        StepsWidget()
        WeekGoalWidget()
        MuscleWidget()
        ScoreWidget()
        WeightWidget()
        GymLiveActivity()
    }
}

// MARK: Live Activity van een lopende sessie (GymActivityAttributes in GymActivity.swift)

/// Klok zonder pauzes: loopt vanaf timerStart, of staat stil op de verstreken tijd als de sessie gepauzeerd is.
private struct GymClock: View {
    let state: GymActivityAttributes.ContentState

    var body: some View {
        if state.paused {
            Text(String(format: "%d:%02d", state.elapsed / 60, state.elapsed % 60))
        } else {
            Text(timerInterval: state.timerStart...Date.distantFuture, countsDown: false)
        }
    }
}

struct GymLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: GymActivityAttributes.self) { context in
            HStack(alignment: .center, spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(context.state.paused ? "\(context.attributes.name) · pauze" : context.attributes.name)
                        .font(.subheadline.weight(.semibold)).foregroundStyle(Color(red: 1, green: 0.48, blue: 0.18))
                    GymClock(state: context.state).font(.system(size: 34, weight: .bold, design: .rounded)).monospacedDigit().foregroundStyle(ink)
                    if !context.state.line.isEmpty { Text(context.state.line).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    Label(context.state.heartRate.map { "\($0)" } ?? "—", systemImage: "heart.fill")
                        .font(.title3.weight(.bold)).monospacedDigit().foregroundStyle(Color(red: 1, green: 0.42, blue: 0.42))
                    Text("\(context.state.kcal) kcal").font(.caption).foregroundStyle(.secondary)
                }
            }
            .padding(16)
            .activityBackgroundTint(Color.black.opacity(0.85))
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(context.attributes.name, systemImage: "dumbbell.fill").font(.caption).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Label(context.state.heartRate.map { "\($0)" } ?? "—", systemImage: "heart.fill").font(.caption.monospacedDigit()).foregroundStyle(.red)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        GymClock(state: context.state).font(.title2.weight(.bold)).monospacedDigit()
                        Spacer()
                        Text(context.state.line).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                    }
                }
            } compactLeading: {
                Image(systemName: "heart.fill").foregroundStyle(.red)
            } compactTrailing: {
                Text(context.state.heartRate.map { "\($0)" } ?? "—").monospacedDigit()
            } minimal: {
                Image(systemName: "dumbbell.fill")
            }
        }
    }
}
