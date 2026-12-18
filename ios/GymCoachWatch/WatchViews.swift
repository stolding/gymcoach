import SwiftUI
import WatchKit

private let accent = Color(red: 1, green: 0.48, blue: 0.18)
private let heartColor = Color(red: 1, green: 0.42, blue: 0.42)

/// Hoofdscherm: tijdens een sessie de oefening (als die er zijn), de meting, de hartslag en pauze/stop; anders het startscherm.
struct WatchRoot: View {
    @EnvironmentObject var m: WorkoutManager

    var body: some View {
        if m.active {
            TabView {
                if !m.exercises.isEmpty { ExerciseView() }
                MetricsView()
                HeartView()
                ControlsView()
            }
            .tabViewStyle(.verticalPage)
        } else {
            IdleView()
        }
    }
}

extension View {
    /// Dubbeltik (wijsvinger en duim, Series 9 / Ultra 2 en nieuwer) voor de belangrijkste knop; vanaf watchOS 11.
    @ViewBuilder func primaryGesture() -> some View {
        if #available(watchOS 11.0, *) { self.handGestureShortcut(.primaryAction) } else { self }
    }
}

/// De oefening van nu: set x van y met herhalingen en gewicht (met de Digital Crown aan te passen), Set klaar en de rust.
struct ExerciseView: View {
    @EnvironmentObject var m: WorkoutManager
    @State private var reps = 10
    @State private var weight = 0.0
    @State private var editWeight = true
    @State private var crown = 0.0
    @State private var cursor = ""

    var body: some View {
        Group {
            if let ex = m.current {
                VStack(alignment: .leading, spacing: 4) {
                    Text(ex.title).font(.headline).lineLimit(2).minimumScaleFactor(0.7)
                    Text(ex.finished ? "Klaar · oefening \(m.exIndex + 1) van \(m.exercises.count)" : "Set \(ex.done.count + 1) van \(ex.targets.count) · oefening \(m.exIndex + 1)/\(m.exercises.count)")
                        .font(.caption2).foregroundStyle(.secondary)
                    if let end = m.restEnd {
                        restBlock(end)
                    } else if ex.finished {
                        nextButton
                    } else {
                        valueRow(ex)
                        Button { m.logSet(reps: reps, weight: weight) } label: {
                            Label("Set klaar", systemImage: "checkmark").frame(maxWidth: .infinity)
                        }
                        .tint(accent)
                        .primaryGesture()
                        if ex.first && ex.done.isEmpty { Text("Startgewicht: pas aan met de Crown").font(.caption2).foregroundStyle(.secondary) }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .focusable()
                .digitalCrownRotation($crown, from: 0, through: editWeight ? 400 : 60, by: editWeight ? max(ex.step, 0.5) : 1,
                                      sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
                .onChange(of: crown) { _, v in if editWeight { weight = max(0, v) } else { reps = max(1, Int(v.rounded())) } }
                .onAppear { sync() }
                .onChange(of: key(ex)) { _, _ in sync() }
            } else {
                Text("Geen oefeningen").foregroundStyle(.secondary)
            }
        }
        .padding(.horizontal, 4)
    }

    /// Herhalingen × gewicht; tik op een vak om dat met de Crown te veranderen.
    private func valueRow(_ ex: LiveExercise) -> some View {
        HStack(spacing: 6) {
            valueBox("\(reps)", "herh.", selected: !editWeight) { editWeight = false; crown = Double(reps) }
            Text("×").foregroundStyle(.secondary)
            valueBox(ex.step > 0 || weight > 0 ? weight.formatted(.number.precision(.fractionLength(0...1))) : "–", ex.step > 0 || weight > 0 ? "kg" : "eigen", selected: editWeight) {
                editWeight = true; crown = weight
            }
        }
    }

    private func valueBox(_ value: String, _ unit: String, selected: Bool, tap: @escaping () -> Void) -> some View {
        Button(action: tap) {
            VStack(spacing: 0) {
                Text(value).font(.system(size: 26, weight: .bold, design: .rounded)).monospacedDigit()
                Text(unit).font(.caption2).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 2)
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(selected ? accent : Color.clear, lineWidth: 2))
        }
        .buttonStyle(.plain)
    }

    private func restBlock(_ end: Date) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Rust").font(.caption).foregroundStyle(.secondary)
            Text(timerInterval: min(Date(), end)...end, countsDown: true)
                .font(.system(size: 34, weight: .bold, design: .rounded)).monospacedDigit()
            Button { m.skipRest() } label: { Text("Verder").frame(maxWidth: .infinity) }
                .primaryGesture()
        }
    }

    private var nextButton: some View {
        Group {
            if let next = m.exercises.indices.first(where: { !m.exercises[$0].finished }) {
                Button { m.goTo(next) } label: { Text("Naar \(m.exercises[next].title)").lineLimit(1).frame(maxWidth: .infinity) }
                    .primaryGesture()
            } else {
                Text("Alle oefeningen gedaan. Stop de sessie op de laatste pagina.").font(.footnote)
            }
        }
    }

    private func key(_ ex: LiveExercise) -> String { "\(m.exIndex)-\(ex.done.count)" }

    /// Nieuwe set: het voorschrift (of wat je de vorige set deed) als beginwaarde.
    private func sync() {
        guard let ex = m.current, cursor != key(ex) else { return }
        cursor = key(ex)
        if let last = ex.done.last { reps = last.reps; weight = last.weight }
        else if let t = ex.targets.first { reps = t.reps; weight = t.weight }
        if !ex.done.isEmpty, ex.done.count < ex.targets.count { reps = ex.targets[ex.done.count].reps }
        editWeight = ex.step > 0
        crown = editWeight ? weight : Double(reps)
    }
}

/// Tijd, hartslag, actieve energie en buiten de afstand; een waarschuwing bij een lange tijd in zone 5.
struct MetricsView: View {
    @EnvironmentObject var m: WorkoutManager

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { ctx in
            VStack(alignment: .leading, spacing: 2) {
                Text(m.paused ? "\(m.title) · pauze" : m.title).font(.footnote.weight(.semibold)).foregroundStyle(accent).lineLimit(1)
                Text(clock(m.elapsed(at: ctx.date)))
                    .font(.system(size: 40, weight: .bold, design: .rounded))
                    .monospacedDigit()
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(m.heartRate.map { "\(Int($0.rounded()))" } ?? "—")
                        .font(.system(size: 30, weight: .bold, design: .rounded)).monospacedDigit().foregroundStyle(heartColor)
                    Text("bpm").font(.footnote).foregroundStyle(.secondary)
                }
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text("\(Int(m.activeKcal.rounded()))").font(.title3.weight(.semibold)).monospacedDigit()
                    Text("kcal actief").font(.footnote).foregroundStyle(.secondary)
                }
                if m.kind != "gym" {
                    HStack(alignment: .firstTextBaseline, spacing: 4) {
                        Text(String(format: "%.2f", m.distanceKm ?? 0).replacingOccurrences(of: ".", with: ",")).font(.title3.weight(.semibold)).monospacedDigit()
                        Text("km").font(.footnote).foregroundStyle(.secondary)
                    }
                }
                if !m.alert.isEmpty {
                    Text(m.alert).font(.caption2.weight(.semibold)).foregroundStyle(heartColor)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, 4)
    }

    private func clock(_ t: TimeInterval) -> String {
        let s = Int(t)
        return s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, (s / 60) % 60, s % 60) : String(format: "%02d:%02d", s / 60, s % 60)
    }
}

/// Pauze/verder en stop.
struct ControlsView: View {
    @EnvironmentObject var m: WorkoutManager

    var body: some View {
        if m.stopping {
            VStack(spacing: 8) {
                ProgressView()
                Text("Workout opslaan…").font(.footnote)
                if !m.error.isEmpty { Text(m.error).font(.caption2).foregroundStyle(.secondary).multilineTextAlignment(.center) }
            }
        } else {
            controls
        }
    }

    private var controls: some View {
        VStack(spacing: 10) {
            Button { m.paused ? m.resume() : m.pause() } label: {
                Label(m.paused ? "Verder" : "Pauze", systemImage: m.paused ? "play.fill" : "pause.fill").frame(maxWidth: .infinity)
            }
            .tint(.yellow)
            Button(role: .destructive) { m.stop() } label: {
                Label("Stop", systemImage: "stop.fill").frame(maxWidth: .infinity)
            }
            .tint(.red)
        }
        .padding(.horizontal, 4)
    }
}

/// Geen sessie: herstel, de geplande sportschool- en buitensessies om te starten, en altijd Wandelen.
struct IdleView: View {
    @EnvironmentObject var m: WorkoutManager
    @EnvironmentObject var plan: PlanLink

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                if m.saved {
                    Label("Opgeslagen in Apple Health", systemImage: "checkmark.circle.fill").foregroundStyle(.green)
                }
                if !plan.fresh.isEmpty || !plan.tired.isEmpty {
                    VStack(alignment: .leading, spacing: 1) {
                        if !plan.fresh.isEmpty { Text(plan.fresh).foregroundStyle(.green) }
                        if !plan.tired.isEmpty { Text(plan.tired).foregroundStyle(.orange) }
                    }
                    .font(.caption2)
                }
                ForEach(plan.available) { p in
                    Button { Task { await m.startHere(p) } } label: {
                        VStack(alignment: .leading, spacing: 1) {
                            Label("Start \(p.name)", systemImage: icon(p)).font(.headline)
                            Text(subtitle(p)).font(.caption2).foregroundStyle(.secondary)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .tint(accent)
                }
                Button { Task { await m.startWalk() } } label: {
                    Label("Wandelen", systemImage: "figure.walk").frame(maxWidth: .infinity)
                }
                Button { Task { await m.startHere() } } label: {
                    Label("Sportschool zonder plan", systemImage: "dumbbell").frame(maxWidth: .infinity)
                }
                Text("Een sportschoolsessie kun je ook op je iPhone starten; deze app gaat dan vanzelf meten.")
                    .font(.footnote).foregroundStyle(.secondary)
                if !m.error.isEmpty {
                    Text(m.error).font(.footnote).foregroundStyle(.red)
                }
            }
        }
    }

    private func icon(_ p: PlannedGym) -> String {
        switch p.activity {
        case "wandelen"?: return "figure.walk"
        case "fietsen"?: return "figure.outdoor.cycle"
        case "hardlopen"?: return "figure.run"
        default: return "dumbbell.fill"
        }
    }

    /// "vandaag · 60 min · 6 oefeningen", of "deze week · 45 min" voor buiten
    private func subtitle(_ p: PlannedGym) -> String {
        var bits: [String] = []
        if p.date == PlanLink.todayISO() { bits.append("vandaag") } else if p.date == nil { bits.append("deze week") }
        bits.append("\(p.minutes) min")
        if !p.exercises.isEmpty { bits.append("\(p.exercises.count) oefeningen") }
        else if !p.focusLabel.isEmpty { bits.append(p.focusLabel.lowercased()) }
        return bits.joined(separator: " · ")
    }
}

/// Hartslag van de laatste 30 minuten als lijn, met de tijd per zone eronder (zelfde kleuren als op de iPhone).
struct HeartView: View {
    @EnvironmentObject var m: WorkoutManager
    static let line = Color(red: 0.48, green: 0.64, blue: 1)
    static let zoneColors = [Color(red: 0.24, green: 0.35, blue: 0.6), Color(red: 0.37, green: 0.82, blue: 0.48), Color(red: 0.95, green: 0.71, blue: 0.27), Color(red: 1, green: 0.42, blue: 0.42)]

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(m.heartRate.map { "\(Int($0.rounded()))" } ?? "—")
                    .font(.system(size: 28, weight: .bold, design: .rounded)).monospacedDigit()
                    .foregroundStyle(heartColor)
                Text(m.heartRate.map { "bpm · zone \(m.zone($0) + 1)" } ?? "bpm").font(.footnote).foregroundStyle(.secondary)
            }
            HeartLine(points: m.hrSeries).frame(height: 56)
            ZoneBar(seconds: m.zoneSeconds).frame(height: 6)
            HStack {
                Text("Z1–2 \(minutes(m.zoneSeconds[0] + m.zoneSeconds[1]))")
                Spacer()
                Text("Z3 \(minutes(m.zoneSeconds[2]))")
                Spacer()
                Text("Z4+ \(minutes(m.zoneSeconds[3] + m.zoneSeconds[4]))")
            }
            .font(.caption2).foregroundStyle(.secondary).monospacedDigit()
        }
        .padding(.horizontal, 4)
    }

    private func minutes(_ s: Double) -> String { "\(Int((s / 60).rounded()))m" }
}

/// De lijn: tijd van links naar rechts, hartslag van laag naar hoog (schaal van de getoonde waarden).
struct HeartLine: View {
    let points: [HRPoint]

    var body: some View {
        GeometryReader { g in
            if points.count >= 2 {
                Path { p in
                    let t0 = points[0].t
                    let span = max(1, points[points.count - 1].t - t0)
                    let lo = (points.map(\.bpm).min() ?? 60) - 5
                    let range = max(10, (points.map(\.bpm).max() ?? 160) + 5 - lo)
                    for (i, pt) in points.enumerated() {
                        let x = (pt.t - t0) / span * g.size.width
                        let y = g.size.height - (pt.bpm - lo) / range * g.size.height
                        if i == 0 { p.move(to: CGPoint(x: x, y: y)) } else { p.addLine(to: CGPoint(x: x, y: y)) }
                    }
                }
                .stroke(HeartView.line, style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
            } else {
                Text("De lijn verschijnt na een halve minuut.").font(.caption2).foregroundStyle(.secondary)
            }
        }
        .accessibilityLabel("Hartslaggrafiek van de laatste 30 minuten")
    }
}

/// Tijd per zonegroep (Z1–2, Z3, Z4, Z5) als balk; leeg grijs zolang er nog niets is.
struct ZoneBar: View {
    let seconds: [Double]

    var body: some View {
        let parts = [seconds[0] + seconds[1], seconds[2], seconds[3], seconds[4]]
        let total = parts.reduce(0, +)
        GeometryReader { g in
            if total <= 0 {
                Capsule().fill(Color.gray.opacity(0.3))
            } else {
                HStack(spacing: 2) {
                    ForEach(0..<4, id: \.self) { i in
                        if parts[i] > 0 {
                            Capsule().fill(HeartView.zoneColors[i])
                                .frame(width: max(3, (g.size.width - 6) * parts[i] / total))
                        }
                    }
                }
            }
        }
        .accessibilityHidden(true)
    }
}
