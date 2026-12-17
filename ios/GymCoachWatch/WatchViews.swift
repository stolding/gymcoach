import SwiftUI

/// Hoofdscherm: tijdens een sessie de meting (en een tweede pagina met pauze en stop), anders uitleg.
struct WatchRoot: View {
    @EnvironmentObject var m: WorkoutManager

    var body: some View {
        if m.active {
            TabView {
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

/// Tijd, hartslag, actieve energie en buiten de afstand.
struct MetricsView: View {
    @EnvironmentObject var m: WorkoutManager
    private let accent = Color(red: 1, green: 0.48, blue: 0.18)
    private let heart = Color(red: 1, green: 0.42, blue: 0.42)

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { ctx in
            VStack(alignment: .leading, spacing: 2) {
                Text(m.paused ? "\(m.title) · pauze" : m.title).font(.footnote.weight(.semibold)).foregroundStyle(accent)
                Text(clock(m.elapsed(at: ctx.date)))
                    .font(.system(size: 40, weight: .bold, design: .rounded))
                    .monospacedDigit()
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(m.heartRate.map { "\(Int($0.rounded()))" } ?? "—")
                        .font(.system(size: 30, weight: .bold, design: .rounded)).monospacedDigit().foregroundStyle(heart)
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

/// Geen sessie: de geplande sportschool- en buitensessies om te starten, en altijd Wandelen (ook zonder iPhone), of de bevestiging dat de vorige is bewaard.
struct IdleView: View {
    @EnvironmentObject var m: WorkoutManager
    @EnvironmentObject var plan: PlanLink
    private let accent = Color(red: 1, green: 0.48, blue: 0.18)

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                if m.saved {
                    Label("Opgeslagen in Apple Health", systemImage: "checkmark.circle.fill").foregroundStyle(.green)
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

    /// "vandaag · 60 min · bovenlichaam", of "deze week · 45 min" voor buiten
    private func subtitle(_ p: PlannedGym) -> String {
        var bits: [String] = []
        if p.date == PlanLink.todayISO() { bits.append("vandaag") } else if p.date == nil { bits.append("deze week") }
        bits.append("\(p.minutes) min")
        if !p.focusLabel.isEmpty { bits.append(p.focusLabel.lowercased()) }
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
                    .foregroundStyle(Color(red: 1, green: 0.42, blue: 0.42))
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
