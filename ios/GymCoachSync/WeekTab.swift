import SwiftUI

/// Week: de weekstrook van de computer, verticaal. Status per training; op een vrije dag + Kort (korte training voor de tekorten).
/// Een tik op een training toont de oefeningen en Zet op Gym Monster.
struct WeekTab: View {
    @EnvironmentObject var phone: PhoneModel
    @State private var shortDay: PhoneDay?

    init() {}

    var body: some View {
        TabScreen(kicker: kicker, title: "Week", refresh: { await phone.syncAndRefresh() }) {
            if let snap = phone.snapshot {
                if let days = snap.days {
                    weekCard(snap, days)
                } else {
                    oldServer(snap)
                }
                if let key = snap.todayKey ?? snap.nextKey, let s = snap.sessions.first(where: { $0.key == key }), !s.outdoor {
                    SessionPanel(session: s, title: s.key == snap.todayKey ? "Vandaag" : "Volgende")
                }
                deficitCard(snap)
                if snap.weekPlan.balance != nil || snap.muscleRecovery != nil {
                    NavigationLink { MuscleRecoveryView(snap: snap) } label: {
                        PhoneCard {
                            HStack {
                                Text("Vermoeidheid door de week").font(.subheadline.weight(.semibold)).foregroundStyle(PhoneChrome.ink)
                                Spacer()
                                Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary)
                            }
                        }
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .sheet(item: $shortDay) { day in
            ShortSheet(day: day).environmentObject(phone)
        }
    }

    private var kicker: String {
        guard let days = phone.snapshot?.days, let first = days.first, let last = days.last else {
            return phone.snapshot.map { $0.weekPlan.week > 0 ? "week \($0.weekPlan.week)" : "" } ?? ""
        }
        let week = phone.snapshot?.weekPlan.week ?? 0
        return (week > 0 ? "week \(week) · " : "") + "\(first.day) – \(last.day) \(monthName(last.iso))"
    }

    private func monthName(_ iso: String) -> String {
        guard let d = PhoneDates.day(iso) else { return "" }
        return AxisFormat.monthName(AxisFormat.parts(d).month)
    }

    private func weekCard(_ snap: PhoneSnapshot, _ days: [PhoneDay]) -> some View {
        PhoneCard {
            CardHead(text: snap.weekPlan.week > 0 ? "Week \(snap.weekPlan.week)" : "Deze week", pill: "\(snap.week.done) van \(snap.week.target) gedaan", tone: snap.week.done >= snap.week.target && snap.week.target > 0 ? .good : .neutral)
            if snap.deload {
                Pill(text: "deload-week", tone: .warn)
            }
            VStack(spacing: 0) {
                ForEach(days) { day in
                    if day.sessions.isEmpty {
                        dayRow(day, nil, snap)
                    } else {
                        ForEach(Array(day.sessions.enumerated()), id: \.offset) { i, s in
                            dayRow(day, s, snap, first: i == 0)
                        }
                    }
                    if day.d < 6 { Divider().overlay(Color.white.opacity(0.06)) }
                }
            }
            outdoorLine(snap)
        }
    }

    @ViewBuilder private func dayRow(_ day: PhoneDay, _ s: PhoneDaySession?, _ snap: PhoneSnapshot, first: Bool = true) -> some View {
        let label = HStack(spacing: 4) {
            Text(day.label).font(.subheadline.weight(.semibold))
            Text("\(day.day)").font(.subheadline).foregroundStyle(.secondary)
        }
        .opacity(first ? 1 : 0)
        .frame(width: 56, alignment: .leading)
        if let s {
            NavigationLink { SessionDetailView(key: s.key) } label: {
                HStack(spacing: 10) {
                    label
                    Text(s.name).font(.subheadline).foregroundStyle(PhoneChrome.ink).lineLimit(1)
                    Spacer(minLength: 6)
                    let p = sessionPill(s.state)
                    Pill(text: p.0, tone: p.1)
                }
                .padding(.vertical, 10)
                .padding(.horizontal, 6)
                .background(day.today ? Color.white.opacity(0.06) : Color.clear, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .opacity(day.past && s.state != "done" ? 0.6 : 1)
        } else {
            HStack(spacing: 10) {
                label
                Text("Rust").font(.subheadline).foregroundStyle(.secondary)
                Spacer(minLength: 6)
                if day.canAdd {
                    Button { shortDay = day } label: {
                        Label("Kort", systemImage: "plus").font(.caption.weight(.semibold))
                    }
                    .buttonStyle(.bordered)
                    .controlSize(.small)
                    .accessibilityLabel("Korte training op \(day.label) \(day.day)")
                }
            }
            .padding(.vertical, 8)
            .padding(.horizontal, 6)
            .background(day.today ? Color.white.opacity(0.06) : Color.clear, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
        }
    }

    @ViewBuilder private func outdoorLine(_ snap: PhoneSnapshot) -> some View {
        let goals = snap.activityGoals ?? []
        if !goals.isEmpty {
            Text("Buiten deze week: " + goals.map { "\($0.name) \($0.doneTimes) van \($0.times)" }.joined(separator: " · "))
                .font(.caption).foregroundStyle(.secondary)
        }
    }

    @ViewBuilder private func deficitCard(_ snap: PhoneSnapshot) -> some View {
        if let list = snap.deficits, !list.isEmpty {
            PhoneCard {
                CardHead(text: "Tekort deze week", pill: "onder 6 sets", tone: .warn)
                ForEach(list) { d in
                    HStack {
                        Text(d.name).font(.subheadline)
                        Spacer()
                        Text("\(AxisFormat.number(d.sets, decimals: 1)) sets").font(.subheadline.monospacedDigit()).foregroundStyle(.secondary)
                    }
                    Meter(value: d.sets, total: 12, color: PhoneChrome.warn, height: 4)
                }
                Text("Vul aan met een korte training op een vrije dag (+ Kort).").font(.caption).foregroundStyle(.secondary)
            }
        }
    }

    /// Server ouder dan 2.59: de lijst zoals vroeger.
    private func oldServer(_ snap: PhoneSnapshot) -> some View {
        VStack(spacing: 12) {
            ForEach(snap.sessions) { s in
                SessionCard(session: s, expanded: false)
            }
            Text("Werk GymCoach bij naar 2.59 of nieuwer voor de weekstrook en korte trainingen.")
                .font(.caption).foregroundStyle(.secondary)
        }
    }
}

/// Oefeningen van één training met Zet op Gym Monster.
struct SessionPanel: View {
    @EnvironmentObject var phone: PhoneModel
    var session: PhoneSession
    var title: String
    @State private var confirm = false
    @State private var busy = false

    init(session: PhoneSession, title: String) {
        self.session = session
        self.title = title
    }

    var body: some View {
        PhoneCard {
            let p = sessionPill(session.state)
            CardHead(text: "\(title) · \(session.name)", pill: p.0, tone: p.1)
            if session.outdoor {
                Text(session.advice.isEmpty ? "Buiten." : session.advice).font(.subheadline).foregroundStyle(.secondary)
            } else if session.gym {
                Text(gymSummary(session)).font(.subheadline).foregroundStyle(.secondary)
                if !session.gymExercises.isEmpty { GymExerciseList(exercises: session.gymExercises) }
                if session.done && session.rating == nil { GymRateRow(key: session.key) }
            } else {
                VStack(spacing: 0) {
                    ForEach(Array(session.exercises.prefix(expanded ? 99 : 4).enumerated()), id: \.offset) { i, e in
                        HStack(alignment: .firstTextBaseline) {
                            Text(e.title).font(.subheadline).lineLimit(1)
                            Spacer(minLength: 8)
                            Text(e.summary).font(.subheadline.monospacedDigit()).foregroundStyle(.secondary).lineLimit(1)
                        }
                        .padding(.vertical, 7)
                        if i < min(session.exercises.count, expanded ? 99 : 4) - 1 { Divider().overlay(Color.white.opacity(0.06)) }
                    }
                }
                if session.exercises.count > 4 && !expanded {
                    Button("+ \(session.exercises.count - 4) oefeningen") { expanded = true }
                        .font(.caption).foregroundStyle(.secondary)
                }
                pushButton
            }
        }
        .confirmationDialog("\(session.name) op je Gym Monster zetten?", isPresented: $confirm, titleVisibility: .visible) {
            Button("Zet op Gym Monster") {
                Task {
                    busy = true
                    _ = await phone.push(session.key)
                    busy = false
                }
            }
            Button("Annuleren", role: .cancel) {}
        }
    }

    @State private var expanded = false

    @ViewBuilder private var pushButton: some View {
        if session.state == "done" {
            EmptyView()
        } else if session.state == "device" {
            Label("Staat op je Gym Monster", systemImage: "checkmark.circle").font(.subheadline).foregroundStyle(PhoneChrome.blue)
        } else if !session.exercises.isEmpty {
            Button { confirm = true } label: {
                HStack {
                    Spacer()
                    if busy { ProgressView().tint(.black) } else { Text(session.state == "changed" ? "Opnieuw op Gym Monster" : "Zet op Gym Monster").font(.headline) }
                    Spacer()
                }
                .padding(.vertical, 12)
                .background(PhoneChrome.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .foregroundStyle(.black)
            }
            .buttonStyle(.plain)
            .disabled(busy)
        }
    }
}

/// Eén training: alle oefeningen met sets en gewichten, en Zet op Gym Monster.
struct SessionDetailView: View {
    @EnvironmentObject var phone: PhoneModel
    var key: String

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if let s = phone.snapshot?.sessions.first(where: { $0.key == key }) {
                    SessionPanel(session: s, title: dayTitle(s))
                    if s.gym && s.state != "done" {
                        GymTodayCard(session: s)
                    } else {
                        SessionCard(session: s, expanded: true)
                    }
                } else {
                    PhoneCard { Text("Deze training staat niet meer in het plan.").foregroundStyle(.secondary) }
                }
            }
            .padding(16)
        }
        .background(PhoneChrome.bg.ignoresSafeArea())
        .navigationTitle(phone.snapshot?.sessions.first(where: { $0.key == key })?.name ?? "Training")
        .navigationBarTitleDisplayMode(.inline)
        .refreshable { await phone.refresh() }
    }

    private func dayTitle(_ s: PhoneSession) -> String {
        guard let d = s.weekday, let day = phone.snapshot?.days?.first(where: { $0.d == d }) else { return "Training" }
        return "\(day.label) \(day.day)" + (s.hour.map { " · \(hourText($0))" } ?? "")
    }
}

/// Korte training op een vrije dag: kies de spiergroepen (de grootste tekorten staan al aan) en de duur.
struct ShortSheet: View {
    @EnvironmentObject var phone: PhoneModel
    @Environment(\.dismiss) private var dismiss
    var day: PhoneDay

    @State private var options: ShortOptions?
    @State private var chosen: Set<String> = []
    @State private var minutes = 25
    @State private var error = ""
    @State private var busy = false

    init(day: PhoneDay) { self.day = day }

    var body: some View {
        NavigationStack {
            Form {
                if let o = options {
                    Section {
                        ForEach(o.options) { opt in
                            Button { toggle(opt.muscle) } label: {
                                HStack {
                                    Image(systemName: chosen.contains(opt.muscle) ? "checkmark.circle.fill" : "circle")
                                        .foregroundStyle(chosen.contains(opt.muscle) ? PhoneChrome.accent : .secondary)
                                    VStack(alignment: .leading, spacing: 1) {
                                        Text(opt.label).foregroundStyle(PhoneChrome.ink)
                                        if opt.blocked == true {
                                            Text("al zwaar getraind op de dag ervoor of erna").font(.caption).foregroundStyle(.secondary)
                                        }
                                    }
                                    Spacer()
                                    Text("\(AxisFormat.number(opt.sets, decimals: 1)) sets")
                                        .font(.subheadline.monospacedDigit())
                                        .foregroundStyle(opt.sets < 6 ? PhoneChrome.warn : .secondary)
                                }
                            }
                            .disabled(!chosen.contains(opt.muscle) && chosen.count >= 4)
                        }
                    } header: {
                        Text("Spiergroepen (hooguit 4)")
                    } footer: {
                        Text(o.suggested.isEmpty ? "Deze week heeft geen spiergroep een tekort. Kies zelf." : "Sets deze week. Onder de 6 is een tekort; die staan al aan.")
                    }
                    Section("Duur") {
                        Picker("Duur", selection: $minutes) {
                            ForEach([15, 20, 25, 30], id: \.self) { Text("\($0) min").tag($0) }
                        }
                        .pickerStyle(.segmented)
                    }
                } else if error.isEmpty {
                    HStack { Spacer(); ProgressView(); Spacer() }
                }
                if !error.isEmpty {
                    Section { Text(error).foregroundStyle(PhoneChrome.bad) }
                }
            }
            .navigationTitle("Korte training · \(day.label) \(day.day)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Annuleren") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Toevoegen") {
                        Task {
                            busy = true
                            let ok = await phone.addShort(day: day.d, muscles: Array(chosen), minutes: minutes)
                            busy = false
                            if ok { dismiss() } else { error = phone.toast }
                        }
                    }
                    .disabled(chosen.isEmpty || busy)
                }
            }
            .task { await load() }
        }
        .presentationDetents([.medium, .large])
    }

    private func toggle(_ m: String) {
        if chosen.contains(m) { chosen.remove(m) } else if chosen.count < 4 { chosen.insert(m) }
    }

    private func load() async {
        do {
            let o = try await PhoneClient.shortOptions(day: day.d)
            options = o
            chosen = Set(o.suggested)
        } catch {
            self.error = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }
}
