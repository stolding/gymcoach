import SwiftUI

/// Trainingen: het logboek. Een nieuwe training staat bovenaan met "Rapport klaar" en de vraag hoe het ging.
/// Daaronder Gym Monster-trainingen en wandelingen (Apple Health) door elkaar, en de records.
struct TrainingsTab: View {
    @EnvironmentObject var phone: PhoneModel
    @State private var showProgress = false

    init() {}

    var body: some View {
        TabScreen(kicker: "logboek", title: "Trainingen", refresh: { await phone.syncAndRefresh() }) {
            if let snap = phone.snapshot {
                if let rows = snap.workouts {
                    if let top = rows.first, top.fresh, !top.rated {
                        NavigationLink { ReportView(id: top.id, title: top.title) } label: { newCard(top) }
                            .buttonStyle(.plain)
                    }
                    let list = entries(snap, rows)
                    if list.isEmpty {
                        PhoneCard { Text("Nog geen trainingen.").foregroundStyle(.secondary) }
                    }
                    ForEach(list) { e in entryRow(e) }
                } else {
                    recentOld(snap)
                }
                recordsCard(snap)
                progressBlock(snap)
            }
        }
    }

    // MARK: nieuwste training

    private func newCard(_ w: PhoneWorkoutRow) -> some View {
        PhoneCard {
            CardHead(text: "Nieuw · \(w.day)", pill: "Rapport klaar", tone: .good)
            Text(w.title).font(.title3.weight(.semibold)).foregroundStyle(PhoneChrome.ink)
            Text(workoutLine(w)).font(.subheadline).foregroundStyle(.secondary)
            HStack {
                Text("Hoe ging het?").font(.subheadline.weight(.semibold)).foregroundStyle(PhoneChrome.ink)
                Text(w.exercises.map { "beoordeel \($0) oefeningen" } ?? "beoordeel de oefeningen").font(.subheadline).foregroundStyle(.secondary)
                Spacer()
                Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary)
            }
        }
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(PhoneChrome.blue.opacity(0.55), lineWidth: 1))
    }

    private func workoutLine(_ w: PhoneWorkoutRow) -> String {
        var bits: [String] = []
        if let m = w.minutes { bits.append("\(m) min") }
        if w.volume > 0 { bits.append("\(intText(w.volume)) kg") }
        if w.records > 0 { bits.append(w.records == 1 ? "1 record" : "\(w.records) records") }
        if let hr = w.hrAvg { bits.append("gem. \(hr) bpm") }
        return bits.joined(separator: " · ")
    }

    // MARK: logboek

    private struct Entry: Identifiable {
        var id: String
        var date: String
        var workout: PhoneWorkoutRow?
        var activity: PhoneActivity?
    }

    private func entries(_ snap: PhoneSnapshot, _ rows: [PhoneWorkoutRow]) -> [Entry] {
        let skip = rows.first.flatMap { $0.fresh && !$0.rated ? $0.id : nil }
        var list = rows.filter { $0.id != skip }.map { Entry(id: "w\($0.id)", date: $0.date, workout: $0) }
        list += (snap.activities ?? []).map { Entry(id: "a\($0.id)", date: $0.date, activity: $0) }
        return list.sorted { $0.date > $1.date }.prefix(20).map { $0 }
    }

    @ViewBuilder private func entryRow(_ e: Entry) -> some View {
        if let w = e.workout {
            NavigationLink { ReportView(id: w.id, title: w.title) } label: {
                row(title: w.title, sub: "\(w.day) · " + workoutLine(w), mark: w.rated ? nil : "nog beoordelen")
            }
            .buttonStyle(.plain)
        } else if let a = e.activity {
            row(title: a.name, sub: activityLine(a), mark: nil, chevron: false)
        }
    }

    private func activityLine(_ a: PhoneActivity) -> String {
        var bits = [a.day]
        if let m = a.minutes { bits.append("\(m) min") }
        if let km = a.km, km > 0 { bits.append("\(kgText(km)) km") }
        if let k = a.kcal { bits.append("\(k) kcal") }
        if !a.source.isEmpty { bits.append(a.source) }
        return bits.joined(separator: " · ")
    }

    private func row(title: String, sub: String, mark: String?, chevron: Bool = true) -> some View {
        PhoneCard {
            HStack(alignment: .center, spacing: 8) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(title).font(.headline).foregroundStyle(PhoneChrome.ink)
                    Text(sub).font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                }
                Spacer(minLength: 6)
                if let mark { Pill(text: mark, tone: .accent) }
                if chevron { Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary) }
            }
        }
    }

    // MARK: records en kracht

    @ViewBuilder private func recordsCard(_ snap: PhoneSnapshot) -> some View {
        if !snap.records.isEmpty {
            PhoneCard {
                CardHead(text: "Records · 14 dagen")
                ForEach(Array(snap.records.enumerated()), id: \.offset) { i, r in
                    HStack {
                        Text("★ \(r.name)").font(.subheadline)
                        Spacer()
                        Text("~\(kgText(r.e1rm)) kg 1RM").font(.subheadline.monospacedDigit()).foregroundStyle(.secondary)
                    }
                    if i < snap.records.count - 1 { Divider().overlay(Color.white.opacity(0.06)) }
                }
            }
        }
    }

    @ViewBuilder private func progressBlock(_ snap: PhoneSnapshot) -> some View {
        if !snap.progress.isEmpty {
            DisclosureGroup(isExpanded: $showProgress) {
                VStack(spacing: 10) {
                    ForEach(Array(snap.progress.enumerated()), id: \.offset) { _, p in
                        VStack(alignment: .leading, spacing: 4) {
                            HStack {
                                Text(p.name).font(.subheadline.weight(.semibold))
                                Spacer()
                                Text(signedPct(p.delta)).font(.subheadline.weight(.semibold))
                                    .foregroundStyle(p.delta < 0 ? PhoneChrome.warn : PhoneChrome.good)
                            }
                            Text("\(phoneKg(p.e1rm)) kg 1RM").font(.caption).foregroundStyle(.secondary)
                            if p.spark.count > 1 { Sparkline(values: p.spark, unit: "kg") }
                        }
                        .padding(.top, 6)
                    }
                }
            } label: {
                Text("Kracht per oefening").font(.headline)
            }
            .tint(PhoneChrome.ink)
            .padding(14)
            .background(PhoneChrome.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
    }

    /// Server ouder dan 2.59: de korte lijst van vroeger.
    @ViewBuilder private func recentOld(_ snap: PhoneSnapshot) -> some View {
        ForEach(Array(snap.recent.enumerated()), id: \.offset) { _, w in
            row(title: w.title, sub: w.date + (w.minutes.map { " · \($0) min" } ?? ""), mark: nil, chevron: false)
        }
    }
}

/// Rapport na de training: tijd, volume, hartslag en kcal tegen de vorige keren. Per oefening de beoordeling 1–5,
/// dezelfde als op de computer; die stuurt het gewicht van de volgende keer.
struct ReportView: View {
    @EnvironmentObject var phone: PhoneModel
    var id: String
    var title: String

    @State private var report: PhoneReport?
    @State private var error = ""
    @State private var saving: String?

    init(id: String, title: String) {
        self.id = id
        self.title = title
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if let r = report {
                    summary(r)
                    ratings(r)
                } else if !error.isEmpty {
                    PhoneCard { Text(error).foregroundStyle(.secondary) }
                } else {
                    HStack { Spacer(); ProgressView(); Spacer() }.padding(.top, 40)
                }
            }
            .padding(16)
        }
        .background(PhoneChrome.bg.ignoresSafeArea())
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
        .refreshable { await load() }
    }

    private func load() async {
        do {
            report = try await PhoneClient.fetchReport(id)
            error = ""
        } catch {
            self.error = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }

    private func summary(_ r: PhoneReport) -> some View {
        PhoneCard {
            HStack {
                Text(r.day.uppercased()).font(.caption.weight(.semibold)).tracking(0.6).foregroundStyle(.secondary)
                Spacer()
                if let p = r.volumePct {
                    Pill(text: "\(p >= 0 ? "+" : "")\(p)% volume", tone: p >= 0 ? .good : .warn)
                }
            }
            Text(r.title).font(.title3.weight(.semibold))
            Grid(alignment: .leading, horizontalSpacing: 16, verticalSpacing: 10) {
                GridRow {
                    stat("Tijd", r.minutes.map { "\($0) min" })
                    stat("Volume", r.volume.map { "\(intText($0)) kg" })
                }
                GridRow {
                    stat("Hartslag", r.hrAvg.map { avg in r.hrMax.map { "\(avg) / \($0)" } ?? "\(avg)" })
                    stat("kcal", r.kcal.map { intText($0) })
                }
            }
            if !r.compareNote.isEmpty {
                Text(r.compareNote).font(.caption).foregroundStyle(.secondary)
            }
        }
    }

    private func stat(_ label: String, _ value: String?) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(label).font(.caption).foregroundStyle(.secondary)
            Text(value ?? "—").font(.title3.weight(.semibold)).monospacedDigit()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func ratings(_ r: PhoneReport) -> some View {
        PhoneCard {
            CardHead(text: "Hoe ging het?")
            ForEach(Array(r.exercises.enumerated()), id: \.element.key) { i, e in
                VStack(alignment: .leading, spacing: 8) {
                    HStack(alignment: .firstTextBaseline) {
                        Text(e.name).font(.subheadline.weight(.semibold))
                        Spacer(minLength: 8)
                        Text(e.summary).font(.caption.monospacedDigit()).foregroundStyle(.secondary).lineLimit(1)
                        if let d = e.delta, d > 0 { Text("★").font(.caption).foregroundStyle(PhoneChrome.accent) }
                    }
                    HStack(spacing: 6) {
                        ForEach(1...5, id: \.self) { n in
                            Button { Task { await rate(r, e, n) } } label: {
                                Text("\(n)")
                                    .font(.subheadline.weight(.semibold))
                                    .frame(maxWidth: .infinity, minHeight: 34)
                                    .background(e.rating == n ? PhoneChrome.accent : Color.white.opacity(0.07), in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                                    .foregroundStyle(e.rating == n ? Color.black : PhoneChrome.ink)
                            }
                            .buttonStyle(.plain)
                            .disabled(saving != nil)
                            .accessibilityLabel("\(n), \(n <= 2 ? "eenvoudig" : n == 3 ? "gemiddeld" : "zwaar")")
                        }
                    }
                    HStack {
                        Text("eenvoudig")
                        Spacer()
                        Text("gemiddeld")
                        Spacer()
                        Text("zwaar")
                    }
                    .font(.caption2).foregroundStyle(.secondary)
                }
                .padding(.vertical, 6)
                if i < r.exercises.count - 1 { Divider().overlay(Color.white.opacity(0.06)) }
            }
            Text("Je keuze stuurt het gewicht van de volgende keer.").font(.caption).foregroundStyle(.secondary)
        }
    }

    private func rate(_ r: PhoneReport, _ e: PhoneReportExercise, _ n: Int) async {
        saving = e.key
        defer { saving = nil }
        do {
            try await PhoneClient.rate(workout: r.id, exercise: e.key, rating: n)
            if var copy = report, let i = copy.exercises.firstIndex(where: { $0.key == e.key }) {
                copy.exercises[i].rating = n
                report = copy
            }
            if report?.exercises.allSatisfy({ $0.rating != nil }) == true {
                phone.toast = "Beoordeling bewaard. Het plan is bijgewerkt."
                await phone.refresh()
            }
        } catch {
            phone.toast = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }
}
