import SwiftUI

/// Vandaag: het dagdashboard. Bovenaan alleen een melding als er iets te kiezen is, dan de training van vandaag,
/// eten en stappen live uit Apple Health, het weekdoel en het herstel in één regel.
struct TodayTab: View {
    @EnvironmentObject var phone: PhoneModel
    @EnvironmentObject var sync: SyncModel
    @EnvironmentObject var live: LiveHealth
    var openWeek: () -> Void
    var openTrainings: () -> Void

    @State private var confirmPush: PhoneSession?
    @State private var pushing = false
    @State private var shortDay: PhoneDay?

    init(openWeek: @escaping () -> Void, openTrainings: @escaping () -> Void) {
        self.openWeek = openWeek
        self.openTrainings = openTrainings
    }

    var body: some View {
        TabScreen(kicker: kicker, title: "Vandaag", refresh: { await phone.syncAndRefresh() }) {
            if let snap = phone.snapshot {
                ForEach(snap.suspects ?? []) { s in suspectCard(s) }
                reportCard(snap)
                trainingCard(snap)
                foodCard(snap)
                HStack(alignment: .top, spacing: 12) {
                    stepsCard(snap)
                    weekCard(snap)
                }
                recoveryLine(snap)
            }
        }
        .confirmationDialog(confirmPush.map { "\($0.name) op je Gym Monster zetten?" } ?? "", isPresented: Binding(get: { confirmPush != nil }, set: { if !$0 { confirmPush = nil } }), titleVisibility: .visible) {
            Button("Zet op Gym Monster") {
                guard let s = confirmPush else { return }
                Task {
                    pushing = true
                    _ = await phone.push(s.key)
                    pushing = false
                }
            }
            Button("Annuleren", role: .cancel) {}
        } message: {
            Text("De training komt als programma op het toestel te staan.")
        }
        .sheet(item: $shortDay) { day in
            ShortSheet(day: day).environmentObject(phone)
        }
    }

    private var kicker: String {
        guard let snap = phone.snapshot else { return "" }
        return snap.weekPlan.week > 0 ? "\(snap.today) · week \(snap.weekPlan.week)" : snap.today
    }

    // MARK: afwijkende weging

    private func suspectCard(_ s: PhoneSuspect) -> some View {
        PhoneCard {
            HStack {
                Pill(text: "Afwijkende weging", tone: .warn)
                Spacer()
                Text(s.day).font(.caption).foregroundStyle(.secondary)
            }
            Text(s.line).font(.subheadline)
            Text("Tot je kiest telt hij niet mee in de grafieken, je doel en de gezondheidsscore.")
                .font(.caption).foregroundStyle(.secondary)
            HStack(spacing: 10) {
                Button { Task { await phone.deleteWeight(s.date) } } label: {
                    Text("Verwijderen").frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
                Button { Task { await phone.keepWeight(s.date) } } label: {
                    Text("Toch meetellen").frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
            }
            .controlSize(.large)
        }
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(PhoneChrome.warn.opacity(0.35), lineWidth: 1))
    }

    // MARK: rapport na de training

    @ViewBuilder private func reportCard(_ snap: PhoneSnapshot) -> some View {
        if let r = snap.latest, r.date == snap.iso {
            NavigationLink { ReportView(id: r.id, title: r.title) } label: {
                PhoneCard {
                    CardHead(text: "Vandaag getraind", pill: r.rated ? "Beoordeeld" : "Rapport klaar", tone: .good)
                    Text(r.title).font(.title3.weight(.semibold)).foregroundStyle(PhoneChrome.ink)
                    Text(reportLine(r)).font(.subheadline).foregroundStyle(.secondary)
                    if !r.rated {
                        HStack {
                            Text("Hoe ging het? Beoordeel de oefeningen").font(.subheadline.weight(.semibold)).foregroundStyle(PhoneChrome.accent)
                            Spacer()
                            Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary)
                        }
                    }
                }
            }
            .buttonStyle(.plain)
        }
    }

    private func reportLine(_ r: PhoneLatest) -> String {
        var bits: [String] = []
        if let m = r.minutes { bits.append("\(m) min") }
        if let v = r.volume, v > 0 { bits.append("\(intText(v)) kg") }
        if let p = r.volumePct { bits.append("\(p >= 0 ? "+" : "")\(p)% volume") }
        if let k = r.kcal { bits.append("\(intText(k)) kcal") }
        return bits.joined(separator: " · ")
    }

    // MARK: training van vandaag

    @ViewBuilder private func trainingCard(_ snap: PhoneSnapshot) -> some View {
        let todays = snap.todayKey.flatMap { k in snap.sessions.first { $0.key == k } }
        if let s = todays, s.gym {
            GymTodayCard(session: s)
        } else if let s = todays {
            let pill = sessionPill(s.state)
            PhoneCard {
                CardHead(text: s.hour.map { "Training vandaag · \(hourText($0))" } ?? "Training vandaag", pill: pill.0, tone: pill.1)
                NavigationLink { SessionDetailView(key: s.key) } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(s.name).font(.title3.weight(.semibold)).foregroundStyle(PhoneChrome.ink)
                        Text(sessionMeta(s)).font(.subheadline).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(.plain)
                if s.state == "device" {
                    Label("Staat op je Gym Monster", systemImage: "checkmark.circle").font(.subheadline).foregroundStyle(PhoneChrome.blue)
                } else {
                    Button { confirmPush = s } label: {
                        HStack {
                            Spacer()
                            if pushing { ProgressView().tint(.black) } else { Text("Zet op Gym Monster").font(.headline) }
                            Spacer()
                        }
                        .padding(.vertical, 12)
                        .background(PhoneChrome.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .foregroundStyle(.black)
                    }
                    .buttonStyle(.plain)
                    .disabled(pushing)
                }
            }
        } else if snap.latest?.date != snap.iso {
            freeDayCard(snap)
        }
    }

    private func sessionMeta(_ s: PhoneSession) -> String {
        var bits: [String] = []
        if let m = s.minutes { bits.append("\(m) min") }
        if !s.exercises.isEmpty { bits.append("\(s.exercises.count) oefeningen") }
        if s.superset { bits.append("superset") }
        return bits.joined(separator: " · ")
    }

    /// Geen training vandaag: wat de volgende is, en een korte training als de dag vrij is.
    private func freeDayCard(_ snap: PhoneSnapshot) -> some View {
        let next = snap.nextKey.flatMap { k in snap.sessions.first { $0.key == k } }
        let today = snap.days?.first { $0.today }
        return PhoneCard {
            CardHead(text: "Vandaag", pill: "Rustdag", tone: .neutral)
            if let next {
                Text("Volgende: \(next.name)").font(.headline).foregroundStyle(PhoneChrome.ink)
                if let d = next.weekday, let day = snap.days?.first(where: { $0.d == d }) {
                    Text("\(day.label) \(day.day)\(next.hour.map { " · \(hourText($0))" } ?? "")").font(.subheadline).foregroundStyle(.secondary)
                }
            } else if snap.sessions.isEmpty {
                Text("Er staat nog geen weekplan. Dat maak je op de computer.").foregroundStyle(.secondary)
            } else {
                Text("Deze week staat alles op gedaan.").font(.headline)
            }
            if let today, today.canAdd {
                Button { shortDay = today } label: {
                    Label("Korte training vandaag", systemImage: "plus").frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
                .controlSize(.large)
                if let deficits = snap.deficits, !deficits.isEmpty {
                    Text("Tekort deze week: \(deficits.map { $0.name.lowercased() }.joined(separator: ", "))")
                        .font(.caption).foregroundStyle(.secondary)
                }
            }
        }
    }

    // MARK: eten

    @ViewBuilder private func foodCard(_ snap: PhoneSnapshot) -> some View {
        let v = live.today
        let kcal = v?.kcal ?? snap.food?.kcal
        let protein = v?.protein ?? snap.food?.protein
        let target = snap.food?.target
        let pTarget = snap.food?.proteinTarget
        if kcal != nil || target != nil {
            PhoneCard {
                HStack {
                    CardHead(text: "Eten vandaag")
                    if v != nil { LiveDot(at: v?.at) }
                }
                if let target, target > 0 {
                    let k = kcal ?? 0
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Text(intText(abs(target - k))).font(.system(size: 34, weight: .bold)).monospacedDigit()
                        Text(k <= target ? "kcal over van \(intText(target))" : "kcal boven \(intText(target))")
                            .font(.subheadline).foregroundStyle(.secondary)
                    }
                    row("Energie", "\(intText(k)) / \(intText(target)) kcal")
                    Meter(value: Double(k), total: Double(target), color: k > target ? PhoneChrome.bad : PhoneChrome.blue)
                } else if let kcal {
                    Text("\(intText(kcal)) kcal").font(.system(size: 30, weight: .bold)).monospacedDigit()
                }
                if let pTarget, pTarget > 0 {
                    row("Eiwit", "\(protein ?? 0) / \(pTarget) g")
                    Meter(value: Double(protein ?? 0), total: Double(pTarget), color: PhoneChrome.warn)
                }
                if TodayStatus.proteinBehind(snap, kcal: kcal, protein: protein) {
                    Text("Eiwit loopt achter.").font(.caption.weight(.semibold)).foregroundStyle(PhoneChrome.warn)
                }
            }
        }
    }

    private func row(_ label: String, _ value: String) -> some View {
        HStack {
            Text(label).font(.subheadline).foregroundStyle(.secondary)
            Spacer()
            Text(value).font(.subheadline.monospacedDigit())
        }
    }

    // MARK: stappen en weekdoel

    private func stepsCard(_ snap: PhoneSnapshot) -> some View {
        let v = live.today
        let steps = v?.steps ?? snap.steps.today ?? 0
        let goal = max(snap.steps.goal, 1)
        return PhoneCard {
            HStack {
                CardHead(text: "Stappen")
                if v != nil { LiveDot(at: nil) }
            }
            Text(intText(steps)).font(.title2.weight(.bold)).monospacedDigit()
            Meter(value: Double(steps), total: Double(goal), color: PhoneChrome.good)
            Text("doel \(intText(goal))").font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private func weekCard(_ snap: PhoneSnapshot) -> some View {
        Button(action: openWeek) {
            PhoneCard {
                CardHead(text: "Weekdoel")
                Text("\(snap.week.done) van \(snap.week.target)").font(.title2.weight(.bold)).monospacedDigit().foregroundStyle(PhoneChrome.ink)
                Meter(value: Double(snap.week.done), total: Double(max(snap.week.target, 1)), color: PhoneChrome.blue)
                Text(snap.week.streak > 0 ? "reeks \(snap.week.streak) \(snap.week.streak == 1 ? "week" : "weken")" : "deze week")
                    .font(.caption).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
        .buttonStyle(.plain)
    }

    // MARK: herstel in één regel

    @ViewBuilder private func recoveryLine(_ snap: PhoneSnapshot) -> some View {
        let tired = snap.muscleRecovery?.muscles.min { $0.pct < $1.pct }
        if snap.recovery != nil || tired != nil {
            NavigationLink { MuscleRecoveryView(snap: snap) } label: {
                PhoneCard {
                    HStack(spacing: 8) {
                        CardHead(text: "Herstel", pill: snap.recovery?.label ?? "", tone: recoveryTone(snap.recovery?.state))
                        Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary)
                    }
                    if let tired {
                        Text("Meest vermoeid: \(tired.name.lowercased()) \(Int((100 - tired.pct).rounded()))%")
                            .font(.subheadline).foregroundStyle(PhoneChrome.ink)
                    }
                }
            }
            .buttonStyle(.plain)
        }
    }
}

func recoveryTone(_ state: String?) -> Tone {
    switch state {
    case "good": return .good
    case "easy": return .warn
    case nil: return .neutral
    default: return .warn
    }
}
