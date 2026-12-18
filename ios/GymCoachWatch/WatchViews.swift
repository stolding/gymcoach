import SwiftUI
import WatchKit

private let accent = Color(red: 1, green: 0.48, blue: 0.18)
private let heartColor = Color(red: 1, green: 0.42, blue: 0.42)

/// Schermbreedte in punten: 40 mm = 162, 41 mm = 176, 44 mm = 184, 45 mm = 198, 49 mm (Ultra) = 205.
/// Op de kleinste Watch (40 mm, ook de SE) passen de grote cijfers anders niet naast elkaar of onder elkaar.
private let screenW = WKInterfaceDevice.current().screenBounds.width
private let isCompact = screenW < 170
/// Grote cijfers, op een kleine Watch tot 20 procent kleiner (44 mm is de maat).
private func digits(_ size: CGFloat) -> Font {
    .system(size: (size * min(1, max(0.8, screenW / 184))).rounded(), weight: .bold, design: .rounded)
}

/// Hoofdscherm: tijdens een sessie de oefening (als die er zijn), de meting, de hartslag en pauze/stop; anders het startscherm.
struct WatchRoot: View {
    @EnvironmentObject var m: WorkoutManager

    var body: some View {
        if m.active {
            TabView {
                if m.kind == "gym" { ExerciseView() }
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

/// Het onderdeel van nu: set x van y met herhalingen en gewicht (Digital Crown: herhalingen per 1, gewicht per 0,5 kg),
/// Set klaar en de rust; of een warming-up/cooling-down op tijd. Met de lijstknop kies je de volgorde en voeg je iets toe.
struct ExerciseView: View {
    @EnvironmentObject var m: WorkoutManager
    @State private var editWeight = true
    @State private var crown = 0.0
    @State private var cardioMinutes = 10.0
    @State private var showList = false
    @FocusState private var focused: Bool

    var body: some View {
        Group {
            if let ex = m.current {
                VStack(alignment: .leading, spacing: isCompact ? 2 : 4) {
                    HStack(alignment: .top, spacing: 4) {
                        Text(ex.title).font(isCompact ? .footnote.weight(.semibold) : .headline).lineLimit(isCompact ? 1 : 2).minimumScaleFactor(0.7)
                        Spacer(minLength: 0)
                        listButton
                    }
                    Text(subtitle(ex)).font(.caption2).foregroundStyle(.secondary)
                    if let end = m.restEnd {
                        restBlock(end)
                    } else if ex.isCardio {
                        cardioBlock(ex)
                    } else if ex.finished {
                        nextButton
                    } else {
                        valueRow(ex)
                        Button { m.logSet(reps: m.draftReps, weight: m.draftWeight) } label: {
                            Label("Set klaar", systemImage: "checkmark").frame(maxWidth: .infinity)
                        }
                        .tint(accent)
                        .primaryGesture()
                        if ex.first && ex.done.isEmpty && !isCompact { Text("Startgewicht: pas aan met de Crown").font(.caption2).foregroundStyle(.secondary) }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .focusable()
                .focused($focused)
                .digitalCrownRotation(detent: $crown, from: 0, through: crownMax(ex), by: crownStep(ex),
                                      sensitivity: .medium, isContinuous: false, isHapticFeedbackEnabled: true)
                .onChange(of: crown) { _, v in apply(v) }
                .onAppear { m.prepareDraft(); syncCrown(); focused = true }
                .onChange(of: "\(ex.uid)-\(ex.done.count)") { _, _ in m.prepareDraft(); editWeight = true; syncCrown() }
            } else {
                VStack(spacing: 8) {
                    Text("Nog geen oefeningen").foregroundStyle(.secondary)
                    Button { showList = true } label: { Label("Toevoegen", systemImage: "plus").frame(maxWidth: .infinity) }
                }
            }
        }
        .padding(.horizontal, 4)
        .sheet(isPresented: $showList) { ExerciseListView(close: { showList = false }) }
    }

    private var listButton: some View {
        Button { showList = true } label: { Image(systemName: "list.bullet").font(.footnote) }
            .buttonStyle(.plain)
            .foregroundStyle(accent)
            .accessibilityLabel("Volgorde en toevoegen")
    }

    private func subtitle(_ ex: LiveExercise) -> String {
        let pos = "\(m.exIndex + 1)/\(m.exercises.count)"
        if ex.isCardio { return ex.finished ? "Klaar · \(ex.minutes) min · \(pos)" : "\(ex.minutes) min · \(pos)" }
        return ex.finished ? "Klaar · oefening \(pos)" : "Set \(ex.done.count + 1) van \(ex.targets.count) · oefening \(pos)"
    }

    // Crown: bij een warming-up de minuten, anders herhalingen (per 1) of gewicht (per 0,5 kg).
    private func crownStep(_ ex: LiveExercise) -> Double { ex.isCardio ? 1 : (editWeight ? 0.5 : 1) }
    private func crownMax(_ ex: LiveExercise) -> Double { ex.isCardio ? 60 : (editWeight ? 400 : 60) }

    /// Crown-waarde naar de invoer; het gewicht altijd op 0,5 kg afgerond.
    private func apply(_ v: Double) {
        guard let ex = m.current else { return }
        if ex.isCardio { cardioMinutes = max(1, v.rounded()) }
        else if editWeight { m.draftWeight = WorkoutManager.half(v) }
        else { m.draftReps = max(1, Int(v.rounded())) }
    }

    /// Crown op de waarde die nu bewerkt wordt (na een nieuwe set, een andere oefening of een tik op een vak).
    private func syncCrown() {
        guard let ex = m.current else { return }
        if ex.isCardio { cardioMinutes = Double(max(1, ex.minutes)); crown = cardioMinutes; return }
        if editWeight && ex.step == 0 && m.draftWeight == 0 { editWeight = false }
        crown = editWeight ? m.draftWeight : Double(m.draftReps)
    }

    /// Herhalingen × gewicht; tik op een vak om dat met de Crown te veranderen.
    private func valueRow(_ ex: LiveExercise) -> some View {
        HStack(spacing: 6) {
            valueBox("\(m.draftReps)", "herh.", selected: !editWeight) { editWeight = false; crown = Double(m.draftReps); focused = true }
            Text("×").foregroundStyle(.secondary)
            valueBox(ex.step > 0 || m.draftWeight > 0 ? m.draftWeight.formatted(.number.precision(.fractionLength(0...1))) : "–", ex.step > 0 || m.draftWeight > 0 ? "kg" : "eigen", selected: editWeight) {
                editWeight = true; crown = m.draftWeight; focused = true
            }
        }
    }

    private func valueBox(_ value: String, _ unit: String, selected: Bool, tap: @escaping () -> Void) -> some View {
        Button(action: tap) {
            VStack(spacing: 0) {
                Text(value).font(digits(26)).monospacedDigit()
                Text(unit).font(.caption2).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 2)
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(selected ? accent : Color.clear, lineWidth: 2))
        }
        .buttonStyle(.plain)
    }

    /// Warming-up/cooling-down: minuten kiezen met de Crown, starten, en Klaar (ook eerder).
    private func cardioBlock(_ ex: LiveExercise) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            if ex.finished {
                nextButton
            } else if let end = ex.timerEnd {
                Text(timerInterval: min(Date(), end)...max(Date(), end), countsDown: true)
                    .font(digits(34)).monospacedDigit()
                Button { m.finishCardio() } label: { Label("Klaar", systemImage: "checkmark").frame(maxWidth: .infinity) }
                    .tint(accent).primaryGesture()
            } else {
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text("\(Int(cardioMinutes))").font(digits(30)).monospacedDigit()
                    Text("min · draai aan de Crown").font(.caption2).foregroundStyle(.secondary)
                }
                Button { m.startCardio(minutes: Int(cardioMinutes)) } label: { Label("Start", systemImage: "play.fill").frame(maxWidth: .infinity) }
                    .tint(accent).primaryGesture()
            }
        }
    }

    private func restBlock(_ end: Date) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Rust").font(.caption).foregroundStyle(.secondary)
            Text(timerInterval: min(Date(), end)...end, countsDown: true)
                .font(digits(34)).monospacedDigit()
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
                Text("Alles gedaan. Voeg iets toe met de lijstknop, of stop de sessie op de laatste pagina.").font(.footnote)
            }
        }
    }
}

/// Volgorde en toevoegen: tik op een onderdeel om er nu mee verder te gaan (toestel bezet? kies een ander),
/// veeg om iets weg te halen, voeg een set, een warming-up, een cooling-down of een andere oefening toe.
struct ExerciseListView: View {
    @EnvironmentObject var m: WorkoutManager
    let close: () -> Void

    var body: some View {
        NavigationStack {
            List {
                Section("Nu en straks") {
                    ForEach(Array(m.exercises.enumerated()), id: \.element.uid) { i, ex in
                        Button { m.goTo(i); close() } label: { row(i, ex) }
                            .swipeActions {
                                if ex.done.isEmpty && !ex.cardioDone {
                                    Button(role: .destructive) { m.remove(at: i) } label: { Label("Weg", systemImage: "trash") }
                                }
                                if ex.kind == .sets {
                                    Button { m.addSet(to: i); close() } label: { Label("Set", systemImage: "plus") }.tint(accent)
                                }
                            }
                    }
                }
                Section("Toevoegen") {
                    NavigationLink { CardioPicker(kind: .warmup, close: close) } label: { Label("Warming-up", systemImage: "flame") }
                    NavigationLink { CardioPicker(kind: .cooldown, close: close) } label: { Label("Cooling-down", systemImage: "wind") }
                    NavigationLink { CatalogPicker(close: close) } label: { Label("Andere oefening", systemImage: "dumbbell") }
                    if let i = m.current.flatMap({ c in m.exercises.firstIndex(where: { $0.uid == c.uid }) }), m.exercises[i].kind == .sets {
                        Button { m.addSet(to: i); close() } label: { Label("Extra set: \(m.exercises[i].title)", systemImage: "plus.circle") }
                    }
                }
            }
            .navigationTitle("Oefeningen")
        }
    }

    private func row(_ i: Int, _ ex: LiveExercise) -> some View {
        HStack(spacing: 6) {
            Image(systemName: ex.finished ? "checkmark.circle.fill" : i == m.exIndex ? "play.circle.fill" : "circle")
                .foregroundStyle(ex.finished ? .green : i == m.exIndex ? accent : .secondary)
            VStack(alignment: .leading, spacing: 0) {
                Text(ex.title).font(.footnote).lineLimit(2)
                Text(ex.isCardio ? "\(ex.minutes) min" : "\(ex.done.count)/\(ex.targets.count) sets").font(.caption2).foregroundStyle(.secondary)
            }
        }
    }
}

/// Warming-up of cooling-down: kies het toestel; de minuten stel je daarna in met de Crown.
struct CardioPicker: View {
    @EnvironmentObject var m: WorkoutManager
    let kind: LiveKind
    let close: () -> Void
    private let machines = ["Loopband", "Fiets", "Crosstrainer", "Roeier", "Traploper", "Mobiliteit"]

    var body: some View {
        List(machines, id: \.self) { name in
            Button(name) { m.addCardio(kind, machine: name, minutes: kind == .warmup ? 10 : 5); close() }
        }
        .navigationTitle(kind == .warmup ? "Warming-up" : "Cooling-down")
    }
}

/// Een andere oefening uit de lijst van je sportschool, met het gewicht van de vorige keer; komt meteen als volgende.
struct CatalogPicker: View {
    @EnvironmentObject var m: WorkoutManager
    @ObservedObject private var plan = PlanLink.shared
    let close: () -> Void

    var body: some View {
        Group {
            if plan.catalog.isEmpty {
                Text("Open GymCoach Sync op je iPhone om de lijst met oefeningen op te halen.").font(.footnote).foregroundStyle(.secondary)
            } else {
                List(plan.catalog) { p in
                    Button { m.addExercise(p); close() } label: {
                        VStack(alignment: .leading, spacing: 0) {
                            Text(p.title).font(.footnote).lineLimit(2)
                            if let s = p.sets.first {
                                Text(s.weight > 0 ? "\(s.reps) × \(s.weight.formatted(.number.precision(.fractionLength(0...1)))) kg" : "\(s.reps) herh.")
                                    .font(.caption2).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Oefening")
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
                    .font(digits(40))
                    .monospacedDigit()
                    .lineLimit(1).minimumScaleFactor(0.6) // 1:05:32 past ook op 40 mm
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(m.heartRate.map { "\(Int($0.rounded()))" } ?? "—")
                        .font(digits(30)).monospacedDigit().foregroundStyle(heartColor)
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
        VStack(alignment: .leading, spacing: isCompact ? 4 : 6) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(m.heartRate.map { "\(Int($0.rounded()))" } ?? "—")
                    .font(digits(28)).monospacedDigit()
                    .foregroundStyle(heartColor)
                Text(m.heartRate.map { "bpm · zone \(m.zone($0) + 1)" } ?? "bpm").font(.footnote).foregroundStyle(.secondary)
            }
            HeartLine(points: m.hrSeries, maxHR: m.maxHR).frame(height: isCompact ? 50 : 64)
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

/// De lijn: tijd van links naar rechts, hartslag van laag naar hoog, met de hartslagzones als gekleurde banden erachter.
struct HeartLine: View {
    let points: [HRPoint]
    /// Maximale hartslag (voor de grenzen van de zones).
    let maxHR: Double

    var body: some View {
        GeometryReader { g in
            // schaal: de hartslag van de grafiek, maar altijd van 55 tot 95 procent van je maximum, zodat de zones te zien zijn
            let bpms = points.map(\.bpm)
            let lo = min((bpms.min() ?? maxHR * 0.6) - 5, maxHR * 0.55)
            let hi = max((bpms.max() ?? maxHR * 0.8) + 5, maxHR * 0.95)
            let range = max(10, hi - lo)
            let y = { (bpm: Double) -> Double in g.size.height - (bpm - lo) / range * g.size.height }
            ZStack(alignment: .topLeading) {
                // zones als horizontale banden: Z1–2 onder 70 %, Z3 70–80 %, Z4 80–90 %, Z5 erboven
                let edges = [lo, maxHR * 0.7, maxHR * 0.8, maxHR * 0.9, hi]
                ForEach(0..<4, id: \.self) { i in
                    let top = y(min(hi, max(lo, edges[i + 1]))), bottom = y(min(hi, max(lo, edges[i])))
                    if bottom > top {
                        Rectangle().fill(HeartView.zoneColors[i].opacity(0.32))
                            .frame(width: g.size.width, height: bottom - top)
                            .offset(y: top)
                    }
                }
                if points.count >= 2 {
                    Path { p in
                        let t0 = points[0].t
                        let span = max(1, points[points.count - 1].t - t0)
                        for (i, pt) in points.enumerated() {
                            let pnt = CGPoint(x: (pt.t - t0) / span * g.size.width, y: y(pt.bpm))
                            if i == 0 { p.move(to: pnt) } else { p.addLine(to: pnt) }
                        }
                    }
                    .stroke(Color.white, style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
                } else {
                    Text("De lijn verschijnt na een halve minuut.").font(.caption2).foregroundStyle(.secondary)
                        .frame(width: g.size.width, height: g.size.height)
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 6))
        }
        .accessibilityLabel("Hartslaggrafiek van de laatste 30 minuten, met de zones als banden erachter")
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
