import SwiftUI

/// Lichaam: gezondheidsscore met de vier onderdelen, de belangrijkste metingen met hun label, en herstel.
/// Gewicht invoeren kan hier; de lange gezondheidsstatus en alle metingen staan achter een knop.
struct BodyTab: View {
    @EnvironmentObject var phone: PhoneModel
    @State private var weightSheet = false

    private let main = ["kg", "fat", "muscle", "restHr"]

    init() {}

    var body: some View {
        TabScreen(kicker: kicker, title: "Lichaam", refresh: { await phone.syncAndRefresh() }) {
            if let snap = phone.snapshot {
                if let score = snap.score { scoreCard(score) }
                metricGrid(snap)
                recoveryCard(snap)
                HStack(spacing: 12) {
                    Button { weightSheet = true } label: { bigButton("+ Gewicht") }
                        .buttonStyle(.plain)
                    if snap.health != nil || snap.score != nil {
                        NavigationLink { HealthStatusView(snap: snap) } label: { bigButton("Gezondheidsstatus ›") }
                            .buttonStyle(.plain)
                    }
                }
                NavigationLink { CompositionView() } label: {
                    PhoneCard {
                        HStack {
                            Text("Alle metingen en grafieken").font(.subheadline.weight(.semibold)).foregroundStyle(PhoneChrome.ink)
                            Spacer()
                            Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary)
                        }
                    }
                }
                .buttonStyle(.plain)
            }
        }
        .sheet(isPresented: $weightSheet) {
            WeightSheet().environmentObject(phone)
        }
    }

    private var kicker: String {
        let m = phone.snapshot?.composition.measured ?? ""
        return m.isEmpty ? "metingen" : m
    }

    private func bigButton(_ text: String) -> some View {
        Text(text)
            .font(.headline)
            .foregroundStyle(PhoneChrome.ink)
            .frame(maxWidth: .infinity, minHeight: 48)
            .background(PhoneChrome.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    // MARK: score

    private func scoreTone(_ n: Double) -> Tone { n >= 7 ? .good : n >= 5.5 ? .warn : .bad }
    private func scoreWord(_ n: Double) -> String { n >= 7 ? "Goed" : n >= 5.5 ? "Redelijk" : "Let op" }

    private func scoreCard(_ s: PhoneHealthScore) -> some View {
        PhoneCard {
            CardHead(text: "Gezondheidsscore", pill: scoreWord(s.total), tone: scoreTone(s.total))
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(AxisFormat.number(s.total, decimals: 1)).font(.system(size: 30, weight: .bold)).monospacedDigit()
                Text(scoreSub(s)).font(.subheadline).foregroundStyle(.secondary)
            }
            ForEach(s.categories) { c in
                HStack(spacing: 10) {
                    Text(c.label).font(.subheadline).frame(width: 128, alignment: .leading).lineLimit(1)
                    Meter(value: c.score, total: 10, color: scoreTone(c.score).color)
                    Text(AxisFormat.number(c.score, decimals: 1)).font(.subheadline.monospacedDigit()).frame(width: 30, alignment: .trailing)
                }
            }
        }
    }

    private func scoreSub(_ s: PhoneHealthScore) -> String {
        guard let d = s.delta else { return "/ 10" }
        return "/ 10 · \(d >= 0 ? "+" : "")\(AxisFormat.number(d, decimals: 1)) in 4 weken"
    }

    // MARK: metingen

    @ViewBuilder private func metricGrid(_ snap: PhoneSnapshot) -> some View {
        let shown = main.compactMap { k in snap.composition.metrics.first { $0.key == k } }
        if shown.isEmpty {
            PhoneCard {
                Text("Nog geen meting. Gewicht en samenstelling komen van de weegschaal, hartslag in rust uit Apple Health. Een gewicht kun je ook hier invoeren.")
                    .font(.subheadline).foregroundStyle(.secondary)
            }
        } else {
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                ForEach(shown) { m in
                    NavigationLink { CompositionView(start: m.key) } label: { tile(m) }
                        .buttonStyle(.plain)
                }
            }
        }
    }

    private func zone(_ z: String) -> (String, Tone)? {
        switch z {
        case "ok", "ffmi4", "vo2good", "pwvok": return ("Goed", .good)
        case "ffmi3": return ("Goed", .good)
        case "warn", "ffmi2", "vo2avg", "pwvmid": return ("Let op", .warn)
        case "bad", "pwvhigh": return ("Niet goed", .bad)
        default: return nil
        }
    }

    private func tile(_ m: PhoneMetric) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(m.label.uppercased()).font(.caption.weight(.semibold)).tracking(0.5).foregroundStyle(.secondary).lineLimit(1)
                Spacer(minLength: 4)
                if let z = zone(m.zone) { Pill(text: z.0, tone: z.1) }
            }
            Text(metricText(m)).font(.title3.weight(.bold)).monospacedDigit().foregroundStyle(PhoneChrome.ink).lineLimit(1).minimumScaleFactor(0.7)
            Text(deltaText(m)).font(.caption).foregroundStyle(m.better == true ? PhoneChrome.good : m.better == false ? PhoneChrome.bad : .secondary).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(PhoneChrome.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func metricText(_ m: PhoneMetric) -> String {
        let n = AxisFormat.number(m.value, decimals: m.key == "restHr" ? 0 : 1)
        if m.unit.isEmpty { return n }
        return m.unit == "%" ? "\(n) %" : "\(n) \(m.unit)"
    }

    private func deltaText(_ m: PhoneMetric) -> String {
        guard let d = m.delta else { return m.key == "restHr" ? "Apple Watch" : " " }
        let n = (d > 0 ? "+" : d < 0 ? "−" : "") + AxisFormat.number(abs(d), decimals: 1)
        let unit = m.unit.isEmpty || m.unit == "%" ? "" : " \(m.unit)"
        return "\(n)\(unit) · 30 d"
    }

    // MARK: herstel

    @ViewBuilder private func recoveryCard(_ snap: PhoneSnapshot) -> some View {
        if let r = snap.recovery {
            PhoneCard {
                CardHead(text: "Herstel · 8 weken", pill: r.label, tone: recoveryTone(r.state))
                if !r.detail.isEmpty { Text(r.detail.replacingOccurrences(of: "\n", with: " · ")).font(.subheadline) }
                if !r.note.isEmpty { Text(r.note).font(.caption).foregroundStyle(.secondary) }
            }
        }
    }
}

/// Gewicht invoeren (handmatig, zoals op de computer). Vetpercentage mag leeg.
struct WeightSheet: View {
    @EnvironmentObject var phone: PhoneModel
    @Environment(\.dismiss) private var dismiss
    @State private var date = Date()
    @State private var kg = ""
    @State private var fat = ""
    @State private var busy = false
    @State private var error = ""

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    DatePicker("Datum", selection: $date, in: ...Date(), displayedComponents: .date)
                    HStack {
                        Text("Gewicht")
                        Spacer()
                        TextField("82,0", text: $kg).keyboardType(.decimalPad).multilineTextAlignment(.trailing).frame(width: 90)
                        Text("kg").foregroundStyle(.secondary)
                    }
                    HStack {
                        Text("Vet (mag leeg)")
                        Spacer()
                        TextField("—", text: $fat).keyboardType(.decimalPad).multilineTextAlignment(.trailing).frame(width: 90)
                        Text("%").foregroundStyle(.secondary)
                    }
                } footer: {
                    Text("Een weging van de weegschaal op dezelfde dag wordt vervangen.")
                }
                if !error.isEmpty { Section { Text(error).foregroundStyle(PhoneChrome.bad) } }
            }
            .navigationTitle("Gewicht")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Annuleren") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Bewaren") { Task { await save() } }.disabled(busy || number(kg) == nil)
                }
            }
            .onAppear {
                if kg.isEmpty, let last = phone.snapshot?.composition.metrics.first(where: { $0.key == "kg" }) {
                    kg = AxisFormat.number(last.value, decimals: 1)
                }
            }
        }
        .presentationDetents([.medium])
    }

    private func number(_ s: String) -> Double? {
        var t = s.trimmingCharacters(in: .whitespaces)
        if t.contains(",") { t = t.replacingOccurrences(of: ".", with: "").replacingOccurrences(of: ",", with: ".") }
        guard !t.isEmpty, let n = Double(t) else { return nil }
        return n
    }

    private func save() async {
        guard let k = number(kg), k > 20, k < 400 else { error = "Vul een gewicht tussen 20 en 400 kg in."; return }
        let f = number(fat)
        if let f, !(f > 2 && f < 70) { error = "Vul een vetpercentage tussen 2 en 70 in, of laat het leeg."; return }
        busy = true
        defer { busy = false }
        let ok = await phone.addWeight(date: LiveHealth.todayKey(date), kg: k, fat: f)
        if ok { dismiss() } else { error = phone.toast }
    }
}
