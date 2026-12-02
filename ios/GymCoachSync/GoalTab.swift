import SwiftUI

/// Doel: dezelfde stand per doel als op de computer, met eten vandaag live en de macro's. Doelen stellen blijft op de computer.
struct GoalTab: View {
    @EnvironmentObject var phone: PhoneModel
    @EnvironmentObject var live: LiveHealth
    @State private var openChart: String?

    init() {}

    var body: some View {
        TabScreen(kicker: kicker, title: "Doel", refresh: { await phone.syncAndRefresh() }) {
            if let snap = phone.snapshot {
                let tracks = snap.tracks ?? []
                if tracks.isEmpty && snap.goal == nil {
                    PhoneCard {
                        Text("Er is nog geen doel. Dat stel je op de computer in, op Doel.").foregroundStyle(.secondary)
                    }
                }
                ForEach(Array(tracks.enumerated()), id: \.offset) { _, t in trackCard(t) }
                if tracks.isEmpty, let goal = snap.goal {
                    PhoneCard {
                        CardHead(text: "Doel", pill: goal.pace, tone: paceTone(goal.paceState))
                        ForEach(Array(goal.lines.enumerated()), id: \.offset) { _, line in Text(line).font(.subheadline) }
                    }
                }
                ForEach(snap.activityGoals ?? []) { a in activityCard(a) }
                stepsCard(snap)
                foodCard(snap)
                Text("Doelen stellen en aanpassen doe je op de computer.").font(.footnote).foregroundStyle(.secondary).padding(.horizontal, 4)
            }
        }
    }

    private var kicker: String {
        guard let since = phone.snapshot?.goalSince, !since.isEmpty else { return "stand van je doelen" }
        return "sinds \(since)"
    }

    private func paceTone(_ state: String) -> Tone {
        switch state {
        case "on", "ahead": return .good
        case "behind": return .warn
        default: return .neutral
        }
    }

    // MARK: gewicht en kracht

    private func trackCard(_ t: PhoneTrack) -> some View {
        PhoneCard {
            CardHead(text: t.name, pill: t.pace, tone: paceTone(t.state))
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(value(t.now ?? t.start, t.unit)).font(.title2.weight(.bold)).monospacedDigit()
                if let target = t.target {
                    Text("→ \(value(target, t.unit))" + ((t.when ?? "").isEmpty ? "" : " · gemeten \(t.when ?? "")"))
                        .font(.subheadline).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
                }
            }
            if let s = t.start, let target = t.target, abs(target - s) > 0.0001 {
                let done = ((t.now ?? s) - s) / (target - s)
                Meter(value: max(0, done), total: 1, color: PhoneChrome.blue)
            }
            if !t.place.isEmpty { Text(t.place).font(.caption).foregroundStyle(.secondary) }
            if !t.note.isEmpty { Text(t.note).font(.caption2).foregroundStyle(.secondary) }
            if let line = t.line, line.count >= 2 {
                Button {
                    withAnimation(.easeOut(duration: 0.2)) { openChart = openChart == t.name ? nil : t.name }
                } label: {
                    Label(openChart == t.name ? "Grafiek verbergen" : "Grafiek", systemImage: "chart.xyaxis.line").font(.caption)
                }
                .buttonStyle(.plain)
                .foregroundStyle(PhoneChrome.accent)
                if openChart == t.name {
                    GoalChart(line: line, points: t.points ?? [], unit: t.unit).frame(height: 168)
                }
            }
        }
    }

    private func value(_ n: Double?, _ unit: String) -> String {
        guard let n, n > 0 else { return "—" }
        return unit == "kg" ? "\(kgText(n)) kg" : kgText(n)
    }

    // MARK: buiten

    private func activityCard(_ a: PhoneActGoal) -> some View {
        PhoneCard {
            CardHead(text: a.name, pill: a.finished ? "Gehaald" : "Nog \(max(1, a.left))×", tone: a.finished ? .good : a.doneTimes > 0 ? .warn : .neutral)
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text("\(a.doneTimes) van \(a.times)").font(.title2.weight(.bold)).monospacedDigit()
                Text("deze week · \(a.minutes) min per keer").font(.subheadline).foregroundStyle(.secondary)
            }
            Meter(value: a.progress, total: 1, color: PhoneChrome.warn)
            Text(a.finished ? "Weekdoel gehaald" : "nog \(a.leftMin) min te gaan").font(.caption).foregroundStyle(.secondary)
        }
    }

    /// Stappen van vandaag (live uit Apple Health), met het gemiddelde van de vorige dagen eronder.
    @ViewBuilder private func stepsCard(_ snap: PhoneSnapshot) -> some View {
        let goal = max(snap.stepsStand?.goal ?? snap.steps.goal, 1)
        let today = live.today?.steps ?? snap.steps.today ?? 0
        PhoneCard {
            HStack {
                CardHead(text: "Stappen vandaag", pill: today >= goal ? "Gehaald" : "Nog \(intText(goal - today))", tone: today >= goal ? .good : .neutral)
                if live.today != nil { LiveDot(at: nil) }
            }
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(intText(today)).font(.title2.weight(.bold)).monospacedDigit()
                Text("doel \(intText(goal))").font(.subheadline).foregroundStyle(.secondary)
            }
            Meter(value: Double(today), total: Double(goal), color: PhoneChrome.good)
            if let st = snap.stepsStand, let avg = st.avg {
                Text("Gemiddeld \(intText(avg)) per dag · doel gehaald op \(st.hit) van de laatste \(st.days) dagen")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
    }

    // MARK: eten

    @ViewBuilder private func foodCard(_ snap: PhoneSnapshot) -> some View {
        let v = live.today
        let kcal = v?.kcal ?? snap.food?.kcal
        let protein = v?.protein ?? snap.food?.protein
        if let food = snap.food {
            PhoneCard {
                HStack {
                    CardHead(text: "Eten vandaag")
                    if v != nil { LiveDot(at: v?.at) }
                }
                if let target = food.target, target > 0 {
                    line("Energie", "\(intText(kcal ?? 0)) / \(intText(target)) kcal")
                    Meter(value: Double(kcal ?? 0), total: Double(target), color: (kcal ?? 0) > target ? PhoneChrome.bad : PhoneChrome.blue)
                }
                if let pt = food.proteinTarget, pt > 0 {
                    line("Eiwit", "\(protein ?? 0) / \(pt) g")
                    Meter(value: Double(protein ?? 0), total: Double(pt), color: PhoneChrome.warn)
                }
                let carbs = v?.carbs ?? food.carbs
                let fat = v?.fat ?? food.fat
                let macros = [carbs.map { "koolhydraten \($0) g" }, fat.map { "vet \($0) g" }].compactMap { $0 }
                if !macros.isEmpty { Text(macros.joined(separator: " · ")).font(.caption).foregroundStyle(.secondary) }
                if let avg = snap.foodAvg, let k = avg.kcal {
                    Text("gemiddeld \(avg.days) dagen: \(intText(k)) kcal" + (avg.protein.map { " · \($0) g eiwit" } ?? ""))
                        .font(.caption).foregroundStyle(.secondary)
                }
                if !food.line.isEmpty { Text(food.line).font(.caption).foregroundStyle(.secondary) }
            }
        }
    }

    private func line(_ label: String, _ value: String) -> some View {
        HStack {
            Text(label).font(.subheadline).foregroundStyle(.secondary)
            Spacer()
            Text(value).font(.subheadline.monospacedDigit())
        }
    }
}
