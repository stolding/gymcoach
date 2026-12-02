import SwiftUI
import WebKit

enum PhoneChrome {
    static let bg = Color(red: 0.059, green: 0.063, blue: 0.071)
    static let card = Color(white: 0.12)
    static let ink = Color(red: 0.925, green: 0.922, blue: 0.906)
    static let accent = Color(red: 1, green: 0.48, blue: 0.18)
    static let good = Color(red: 0.30, green: 0.76, blue: 0.42)
    static let warn = Color(red: 0.90, green: 0.72, blue: 0.29)
    static let bad = Color(red: 1, green: 0.42, blue: 0.42)
    static let blue = Color(red: 0.42, green: 0.61, blue: 1)
}

struct PhoneCard<Content: View>: View {
    @ViewBuilder var content: () -> Content
    var body: some View {
        VStack(alignment: .leading, spacing: 8) { content() }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .background(PhoneChrome.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}

struct StaleBanner: View {
    @EnvironmentObject var phone: PhoneModel
    var body: some View {
        if phone.stale {
            Text("Geen verbinding. Dit is de laatst bekende stand.")
                .font(.footnote)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(10)
                .background(Color.orange.opacity(0.22), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
        }
    }
}

struct Sparkline: View {
    var values: [Double]
    var unit: String = ""
    /// Overzichtstegel: alleen min en max, binnen de bestaande hoogte.
    var minimal: Bool = false

    var body: some View {
        Canvas { ctx, size in
            let ys = values.filter(\.isFinite)
            guard ys.count > 1, size.width > 12, size.height > 8 else { return }
            let lo = ys.min() ?? 0
            let hi = ys.max() ?? lo
            let shownUnit = minimal ? "" : unit
            var dec = AxisFormat.decimals(span: hi - lo, unit: unit)
            var hiText = AxisFormat.tick(hi, decimals: dec, unit: shownUnit)
            var loText = AxisFormat.tick(lo, decimals: dec, unit: shownUnit)
            if hiText == loText, hi - lo > 0.000_001, dec < 2 {
                dec = 2
                hiText = AxisFormat.tick(hi, decimals: dec, unit: shownUnit)
                loText = AxisFormat.tick(lo, decimals: dec, unit: shownUnit)
            }
            let font = Font.system(size: CGFloat(minimal ? 9.0 : 10.5)).monospacedDigit()
            let hiRes = ctx.resolve(Text(hiText).font(font).foregroundColor(.secondary))
            let loRes = ctx.resolve(Text(loText).font(font).foregroundColor(.secondary))
            let box = CGSize(width: 220, height: 32)
            let gutter = min(max(hiRes.measure(in: box).width, loRes.measure(in: box).width) + 4, size.width * 0.46)
            let plot = CGRect(x: gutter, y: 2, width: max(size.width - gutter, 1), height: max(size.height - 4, 1))
            let flat = hi - lo < 0.000_001
            let span = max(hi - lo, 0.001)
            var path = Path()
            for (i, v) in ys.enumerated() {
                let x = plot.minX + plot.width * CGFloat(i) / CGFloat(ys.count - 1)
                let y = flat ? plot.midY : plot.minY + plot.height * CGFloat(1 - (v - lo) / span)
                if i == 0 { path.move(to: CGPoint(x: x, y: y)) } else { path.addLine(to: CGPoint(x: x, y: y)) }
            }
            ctx.stroke(path, with: .color(Color(red: 1, green: 0.48, blue: 0.18)), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
            if hiText == loText {
                ctx.draw(hiRes, at: CGPoint(x: gutter - 3, y: plot.midY), anchor: .trailing)
            } else {
                ctx.draw(hiRes, at: CGPoint(x: gutter - 3, y: plot.minY), anchor: .topTrailing)
                ctx.draw(loRes, at: CGPoint(x: gutter - 3, y: plot.maxY), anchor: .bottomTrailing)
            }
        }
        .frame(height: minimal ? 28 : 44)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(scaleLabel)
    }

    private var scaleLabel: String {
        let ys = values.filter(\.isFinite)
        guard let lo = ys.min(), let hi = ys.max() else { return "Geen verloop" }
        let dec = AxisFormat.decimals(span: hi - lo, unit: unit)
        if hi - lo < 0.000_001 { return AxisFormat.tick(lo, decimals: dec, unit: unit) }
        return "\(AxisFormat.tick(lo, decimals: dec, unit: unit)) tot \(AxisFormat.tick(hi, decimals: dec, unit: unit))"
    }
}

struct SessionCard: View {
    var session: PhoneSession
    var expanded: Bool
    var toggle: (() -> Void)? = nil

    var body: some View {
        PhoneCard {
            if let toggle {
                Button(action: toggle) { header(chevron: true) }.buttonStyle(.plain)
            } else {
                header(chevron: false)
            }
            if expanded { bodyList }
        }
    }

    private func header(chevron: Bool) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Image(systemName: session.done ? "checkmark.circle.fill" : "circle")
                .foregroundStyle(session.done ? Color.green : .secondary)
            VStack(alignment: .leading, spacing: 2) {
                Text(session.name).font(.headline).foregroundStyle(PhoneChrome.ink).multilineTextAlignment(.leading)
                HStack(spacing: 8) {
                    if session.outdoor {
                        Text(session.when.isEmpty ? "Deze week" : session.when)
                    } else if let m = session.minutes {
                        Text("\(m) min")
                    }
                    if session.done, !session.doneDate.isEmpty { Text(session.doneDate) }
                }
                .font(.subheadline)
                .foregroundStyle(.secondary)
                ForEach(Array(session.shifts.enumerated()), id: \.offset) { _, line in
                    Text(line).font(.caption).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer(minLength: 8)
            if chevron {
                Image(systemName: expanded ? "chevron.up" : "chevron.down")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
    }

    @ViewBuilder private var bodyList: some View {
        if session.outdoor {
            Text(session.advice.isEmpty ? "Buiten." : session.advice)
                .font(.subheadline)
                .foregroundStyle(.secondary)
        } else if session.exercises.isEmpty {
            Text("Geen oefeningen in deze training.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        } else {
            ForEach(session.exercises, id: \.index) { e in
                VStack(alignment: .leading, spacing: 4) {
                    Text(e.title).font(.subheadline.weight(.semibold))
                    HStack(spacing: 8) {
                        if !e.muscle.isEmpty { Text(e.muscle) }
                        if !e.summary.isEmpty { Text(e.summary) }
                    }
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    if !e.note.isEmpty {
                        Text(e.note).font(.caption).foregroundStyle(.secondary)
                    }
                    ForEach(Array(e.sets.enumerated()), id: \.offset) { i, set in
                        HStack {
                            Text("\(i + 1)").foregroundStyle(.secondary).frame(width: 18, alignment: .leading)
                            Text(set.text).textSelection(.enabled)
                            Spacer(minLength: 8)
                            if let rest = set.rest { Text("\(rest) s").foregroundStyle(.secondary) }
                        }
                        .font(.subheadline.monospacedDigit())
                    }
                }
                .padding(.top, 8)
            }
        }
    }
}

/// De gezondheidsstatus: score met onderdelen en de tekst van de coach (koppen, lijsten, trendtabel).
struct HealthStatusView: View {
    var snap: PhoneSnapshot
    let orange = PhoneChrome.accent

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                healthCard(snap)
            }
            .padding(16)
        }
        .background(PhoneChrome.bg.ignoresSafeArea())
        .navigationTitle("Gezondheidsstatus")
        .navigationBarTitleDisplayMode(.inline)
    }

    @ViewBuilder private func healthCard(_ snap: PhoneSnapshot) -> some View {
        let blocks = snap.health?.blocks ?? []
        let hasText = !(snap.health?.text ?? "").isEmpty
        if snap.score != nil || hasText {
            PhoneCard {
                Text("Gezondheidsstatus").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                if let score = snap.score { healthScore(score) }
                if !blocks.isEmpty {
                    VStack(alignment: .leading, spacing: 12) {
                        ForEach(Array(blocks.enumerated()), id: \.offset) { _, block in
                            healthBlock(block)
                        }
                    }
                } else if hasText, let health = snap.health {
                    Text(markdown(health.text)).font(.subheadline).textSelection(.enabled)
                }
                if let at = snap.health?.at, !healthWhen(at).isEmpty {
                    Text(healthWhen(at)).font(.caption2).foregroundStyle(.secondary)
                }
            }
        }
    }

    private func healthScore(_ score: PhoneHealthScore) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Image(systemName: "heart.text.square").foregroundStyle(scoreColor(score.total))
                Text(scoreNumber(score.total)).font(.title.weight(.semibold)).monospacedDigit()
                Text("/ 10").font(.subheadline).foregroundStyle(.secondary)
                Spacer(minLength: 8)
                if let delta = score.delta {
                    HStack(spacing: 4) {
                        Image(systemName: trendSymbol(score.trend))
                        Text(scoreDelta(delta, since: score.since))
                    }
                    .font(.caption.weight(.medium))
                    .foregroundStyle(score.trend == "up" ? scoreGood : score.trend == "down" ? scoreLow : .secondary)
                }
            }
            ForEach(score.categories) { cat in
                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 8) {
                        Image(systemName: catIcon(cat.id)).frame(width: 18).foregroundStyle(scoreColor(cat.score))
                        Text(cat.label).font(.subheadline)
                        Spacer(minLength: 8)
                        Text(scoreNumber(cat.score)).font(.subheadline.weight(.semibold).monospacedDigit()).foregroundStyle(scoreColor(cat.score))
                    }
                    Capsule()
                        .fill(Color.white.opacity(0.08))
                        .overlay(alignment: .leading) {
                            Capsule()
                                .fill(scoreColor(cat.score))
                                .scaleEffect(x: min(1, max(0.04, cat.score / 10)), y: 1, anchor: .leading)
                        }
                        .frame(height: 4)
                }
            }
        }
    }

    @ViewBuilder private func healthBlock(_ block: PhoneHealthBlock) -> some View {
        switch block.type {
        case "h":
            HStack(spacing: 8) {
                Image(systemName: block.icon ?? "smallcircle.filled.circle").foregroundStyle(orange)
                Text(block.text ?? "").font(.subheadline.weight(.semibold))
            }
            .padding(.top, 4)
        case "ul":
            VStack(alignment: .leading, spacing: 6) {
                ForEach(Array((block.items ?? []).enumerated()), id: \.offset) { _, item in
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Image(systemName: "circle.fill").font(.system(size: 5)).foregroundStyle(.secondary)
                        Text(inlineMd(item)).font(.subheadline).textSelection(.enabled)
                    }
                }
            }
        case "ol":
            VStack(alignment: .leading, spacing: 6) {
                ForEach(Array((block.items ?? []).enumerated()), id: \.offset) { i, item in
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text("\(i + 1)").font(.caption.weight(.semibold).monospacedDigit()).foregroundStyle(.secondary).frame(width: 16, alignment: .leading)
                        Text(inlineMd(item)).font(.subheadline).textSelection(.enabled)
                    }
                }
            }
        case "table":
            healthTable(block)
        default:
            Text(inlineMd(block.text ?? "")).font(.subheadline).textSelection(.enabled)
        }
    }

    private func healthTable(_ block: PhoneHealthBlock) -> some View {
        let kinds = block.kinds ?? []
        return VStack(alignment: .leading, spacing: 0) {
            ForEach(Array((block.rows ?? []).enumerated()), id: \.offset) { i, row in
                if i > 0 { Divider().overlay(Color.white.opacity(0.08)) }
                healthRow(row, kinds: kinds)
            }
        }
    }

    private func healthRow(_ row: PhoneHealthRow, kinds: [String]) -> some View {
        let cells = row.cells
        let kindAt: (String) -> String? = { kind in
            guard let i = kinds.firstIndex(of: kind), i < cells.count else { return nil }
            let s = cells[i].trimmingCharacters(in: .whitespaces)
            return s.isEmpty ? nil : s
        }
        let extras = cells.enumerated().compactMap { i, value -> String? in
            let kind = i < kinds.count ? kinds[i] : ""
            let s = value.trimmingCharacters(in: .whitespaces)
            return (i > 0 && kind.isEmpty && !s.isEmpty) ? s : nil
        }
        var detail: [String] = []
        if extras.count >= 2 { detail.append(extras.joined(separator: " → ")) }
        else if let one = extras.first { detail.append(one) }
        if let delta = kindAt("delta") { detail.append("Δ \(delta)") }
        let tone = row.tone
        return HStack(alignment: .center, spacing: 10) {
            Image(systemName: toneIcon(tone)).foregroundStyle(toneColor(tone)).frame(width: 18)
            VStack(alignment: .leading, spacing: 2) {
                Text(cells.first ?? "").font(.subheadline.weight(.semibold)).textSelection(.enabled)
                if !detail.isEmpty {
                    Text(detail.joined(separator: " · ")).font(.caption).foregroundStyle(.secondary).textSelection(.enabled)
                }
            }
            Spacer(minLength: 8)
            if let trend = kindAt("trend") {
                Image(systemName: arrowSymbol(trend)).foregroundStyle(toneColor(tone))
            }
            if let judge = kindAt("judge") {
                Text(judge).font(.caption.weight(.medium)).foregroundStyle(toneColor(tone)).multilineTextAlignment(.trailing).frame(maxWidth: 96, alignment: .trailing)
            }
        }
        .padding(.vertical, 7)
    }

    private func inlineMd(_ raw: String) -> AttributedString {
        var options = AttributedString.MarkdownParsingOptions()
        options.interpretedSyntax = .inlineOnlyPreservingWhitespace
        return (try? AttributedString(markdown: raw, options: options)) ?? AttributedString(raw)
    }

    private func markdown(_ raw: String) -> AttributedString {
        var options = AttributedString.MarkdownParsingOptions()
        options.interpretedSyntax = .full
        return (try? AttributedString(markdown: raw, options: options)) ?? AttributedString(raw)
    }

    private var scoreGood: Color { Color(red: 0.30, green: 0.76, blue: 0.42) }
    private var scoreMid: Color { Color(red: 0.90, green: 0.72, blue: 0.29) }
    private var scoreLow: Color { Color(red: 1, green: 0.42, blue: 0.42) }

    private func scoreColor(_ n: Double) -> Color {
        if n >= 7 { return scoreGood }
        if n >= 5.5 { return scoreMid }
        return scoreLow
    }

    private func scoreNumber(_ n: Double) -> String {
        n.formatted(.number.precision(.fractionLength(1)))
    }

    private func scoreDelta(_ delta: Double, since: String) -> String {
        let n = delta.formatted(.number.precision(.fractionLength(1)).sign(strategy: .always(includingZero: true)))
        guard let date = scoreDate(since) else { return n }
        return "\(n) sinds \(date)"
    }

    private func scoreDate(_ iso: String) -> String? {
        let parts = iso.split(separator: "-")
        guard parts.count == 3, let y = Int(parts[0]), let m = Int(parts[1]), let d = Int(parts[2]) else { return nil }
        var c = DateComponents()
        c.year = y; c.month = m; c.day = d
        guard let date = Calendar.current.date(from: c) else { return nil }
        return date.formatted(.dateTime.day().month(.abbreviated))
    }

    private func trendSymbol(_ trend: String) -> String {
        if trend == "up" { return "arrow.up" }
        if trend == "down" { return "arrow.down" }
        return "arrow.right"
    }

    private func arrowSymbol(_ raw: String) -> String {
        if raw.contains("↓") || raw.contains("⬇") { return "arrow.down" }
        if raw.contains("↑") || raw.contains("⬆") { return "arrow.up" }
        return "arrow.right"
    }

    private func toneIcon(_ tone: String) -> String {
        if tone == "good" { return "checkmark.circle.fill" }
        if tone == "watch" { return "exclamationmark.triangle.fill" }
        if tone == "bad" { return "xmark.circle.fill" }
        return "minus.circle"
    }

    private func toneColor(_ tone: String) -> Color {
        if tone == "good" { return scoreGood }
        if tone == "watch" { return scoreMid }
        if tone == "bad" { return scoreLow }
        return .secondary
    }

    private func catIcon(_ id: String) -> String {
        switch id {
        case "body": return "figure.stand"
        case "heart": return "heart.fill"
        case "fitness": return "bolt.heart"
        case "other": return "sparkles"
        default: return "circle.fill"
        }
    }

    private func healthWhen(_ iso: String) -> String {
        let withFraction = ISO8601DateFormatter()
        withFraction.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let plain = ISO8601DateFormatter()
        guard let date = withFraction.date(from: iso) ?? plain.date(from: iso) else { return "" }
        return date.formatted(date: .abbreviated, time: .shortened)
    }
}

/// Spiervermoeidheid: lichaamsschema, keuze per spiergroep en het verloop van de laatste weken.
struct MuscleRecoveryView: View {
    var snap: PhoneSnapshot
    @State private var recKey = ""
    @State private var recTip: String? = nil

    init(snap: PhoneSnapshot) { self.snap = snap }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if let rec = snap.muscleRecovery {
                    PhoneCard {
                        if !rec.note.isEmpty { Text(rec.note).font(.footnote).foregroundStyle(.secondary) }
                        if rec.muscles.isEmpty {
                            Text(rec.empty ?? "Nog geen afgeronde training met sets.").font(.subheadline).foregroundStyle(.secondary)
                        } else {
                            muscleBody(rec)
                        }
                    }
                }
                if let grid = snap.weekPlan.balance, !grid.rows.isEmpty {
                    PhoneCard { WeekBalanceStrip(grid: grid) }
                }
            }
            .padding(16)
        }
        .background(PhoneChrome.bg.ignoresSafeArea())
        .navigationTitle("Spiervermoeidheid")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func chosenRecKey(_ rec: PhoneMuscleRecovery) -> String {
        if rec.muscles.contains(where: { $0.key == recKey }) { return recKey }
        return rec.muscles.first?.key ?? ""
    }

    @ViewBuilder private func muscleRecoveryCard(_ snap: PhoneSnapshot) -> some View {
        if let rec = snap.muscleRecovery {
            PhoneCard {
                Text("Spiervermoeidheid").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                if !rec.note.isEmpty { Text(rec.note).font(.footnote).foregroundStyle(.secondary) }
                if rec.muscles.isEmpty {
                    Text(rec.empty ?? "Nog geen afgeronde training met sets.").font(.subheadline).foregroundStyle(.secondary)
                } else {
                    muscleBody(rec)
                }
            }
        }
    }

    private func muscleBody(_ rec: PhoneMuscleRecovery) -> some View {
        let key = chosenRecKey(rec)
        let series = rec.series.first { $0.key == key }
        let tip = rec.muscles.first { $0.key == recTip }
        return VStack(alignment: .leading, spacing: 8) {
            if !rec.legend.isEmpty {
                Text(rec.legend).font(.caption2).foregroundStyle(.secondary)
                    .onTapGesture { recTip = nil }
            }
            BodyFigure(scores: rec.scores, figure: rec.figure, fatigue: true, accessLabel: "Spiervermoeidheid", onSelect: { hit in
                guard let hit, rec.muscles.contains(where: { $0.key == hit }) else {
                    recTip = nil
                    return
                }
                recTip = recTip == hit ? nil : hit
            })
            .frame(maxWidth: 280)
            .overlay(alignment: .topLeading) {
                if let tip { recoveryCallout(tip).padding(6) }
            }
            Picker("Spiergroep", selection: Binding(get: { key }, set: { recKey = $0 })) {
                ForEach(rec.muscles) { m in
                    Text(m.name).tag(m.key)
                }
            }
            .pickerStyle(.menu)
            Text("percentage vermoeid").font(.caption2).foregroundStyle(.secondary)
                .onTapGesture { recTip = nil }
            if let line = series, !line.points.isEmpty {
                // Serie is herstel%; toon percentage vermoeid.
                let fatiguePoints = line.points.map { PhonePoint(d: $0.d, y: 100 - $0.y) }
                CompChart(points: fatiguePoints, trend: [], marks: [], legend: [], bands: [], unit: "%", range: "28d")
                    .frame(height: 180)
                    .contentShape(Rectangle())
                    .onTapGesture { recTip = nil }
            } else {
                Text(rec.empty ?? "Geen verloop om te tekenen.").font(.footnote).foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, minHeight: 80)
            }
        }
    }

    private func recoveryCallout(_ m: PhoneMuscleNow) -> some View {
        let fresh = m.pct.isFinite ? m.pct : 100
        let fatigue = 100 - fresh
        let bar = min(100.0, max(0.0, fatigue))
        let tint = BodyShapes.recoveryFill(fresh)
        return VStack(alignment: .leading, spacing: 3) {
            Text(m.name).font(.subheadline.weight(.semibold))
            Text("percentage vermoeid").font(.caption2).foregroundStyle(.secondary)
            ProgressView(value: bar, total: 100.0)
                .tint(tint)
            Text("\(fatigue.isFinite ? Int(fatigue.rounded()) : 0)% vermoeid")
                .font(.caption.monospacedDigit())
                .foregroundStyle(tint)
        }
        .padding(8)
        .frame(maxWidth: 180, alignment: .leading)
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
        .allowsHitTesting(false)
    }
}

struct ChipFlow: Layout {
    var spacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let rows = rows(in: proposal.width ?? 0, subviews: subviews)
        let height = rows.reduce(CGFloat(0)) { $0 + ($1.map(\.height).max() ?? 0) } + spacing * CGFloat(max(rows.count - 1, 0))
        return CGSize(width: proposal.width ?? 0, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let rows = rows(in: bounds.width, subviews: subviews)
        var y = bounds.minY
        var index = 0
        for row in rows {
            let rowH = row.map(\.height).max() ?? 0
            let used = row.reduce(CGFloat(0)) { $0 + $1.width } + spacing * CGFloat(max(row.count - 1, 0))
            var x = bounds.minX + max(0, (bounds.width - used) / 2)
            for size in row {
                subviews[index].place(at: CGPoint(x: x, y: y), anchor: .topLeading, proposal: ProposedViewSize(size))
                x += size.width + spacing
                index += 1
            }
            y += rowH + spacing
        }
    }

    private func rows(in width: CGFloat, subviews: Subviews) -> [[CGSize]] {
        var lines: [[CGSize]] = [[]]
        var x: CGFloat = 0
        for view in subviews {
            let size = view.sizeThatFits(.unspecified)
            if x > 0, x + size.width > width, width > 0 {
                lines.append([])
                x = 0
            }
            lines[lines.count - 1].append(size)
            x += size.width + spacing
        }
        return lines.filter { !$0.isEmpty }
    }
}

struct WeekBalanceStrip: View {
    var grid: PhoneBalance
    let tired = Color(red: 1, green: 0.48, blue: 0.18)
    let fresh = Color(red: 0.30, green: 0.76, blue: 0.42)

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(usesBlocks ? "Vermoeidheid door de week" : "Vermoeidheid aan het begin van elke training")
                .font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            if usesBlocks {
                blockGrid
                Text(stacked
                     ? "Oranje onder is vermoeid, groen erboven is uitgerust. Een stip is een training. De witte lijn is nu."
                     : "Het getal is percentage vermoeid. De kleur loopt van groen (uitgerust) naar oranje/rood. Een stip is een training. De witte lijn is nu.")
                    .font(.caption2).foregroundStyle(.secondary)
            } else {
                legacyGrid
            }
        }
    }

    private var usesBlocks: Bool {
        guard let blocks = grid.rows.first?.blocks else { return false }
        return !blocks.isEmpty
    }

    private var stacked: Bool { grid.mode == "stack" }

    private func blend(_ pct: Int) -> Color {
        let t = CGFloat(min(100, max(0, pct))) / 100
        return Color(red: 1 + (0.30 - 1) * t, green: 0.48 + (0.76 - 0.48) * t, blue: 0.18 + (0.42 - 0.18) * t)
    }

    private var blockGrid: some View {
        TimelineView(.periodic(from: .now, by: 60)) { context in
            gridRows
                .overlay { nowLine(at: context.date) }
        }
    }

    private var gridRows: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 4) {
                Color.clear.frame(width: 78, height: 1)
                ForEach(Array(grid.days.enumerated()), id: \.offset) { _, name in
                    Text(name).font(.caption2).lineLimit(1).minimumScaleFactor(0.7)
                        .frame(maxWidth: .infinity)
                }
            }
            ForEach(grid.rows) { row in
                HStack(spacing: 4) {
                    Text(row.name).font(.caption2).lineLimit(1).minimumScaleFactor(0.7)
                        .frame(width: 78, alignment: .leading)
                    let blocks = row.blocks ?? []
                    let per = max(1, blocks.count / max(grid.days.count, 1))
                    ForEach(0..<grid.days.count, id: \.self) { day in
                        HStack(spacing: 1) {
                            ForEach(0..<per, id: \.self) { j in
                                let index = day * per + j
                                block(pct: index < blocks.count ? blocks[index] : 0, role: (row.hits ?? []).first { $0.block == index }?.role ?? "")
                            }
                        }
                        .frame(maxWidth: .infinity)
                    }
                }
            }
        }
    }

    /// Dag 0 is maandag. De lijn staat in het juiste blok van 6 uur, op de plek van de klok in dat blok.
    private func nowLine(at date: Date) -> some View {
        GeometryReader { geo in
            let days = max(grid.days.count, 1)
            let per = max(1, (grid.rows.first?.blocks?.count ?? 0) / days)
            let cal = Calendar.current
            let weekday = cal.component(.weekday, from: date)
            let day = (weekday + 5) % 7
            let hours = Double(cal.component(.hour, from: date))
                + Double(cal.component(.minute, from: date)) / 60
                + Double(cal.component(.second, from: date)) / 3600
            let blockHours = 24.0 / Double(per)
            let block = min(per - 1, Int(hours / blockHours))
            let into = min(1, max(0, (hours - Double(block) * blockHours) / blockHours))
            let name: CGFloat = 78
            let gap: CGFloat = 4
            let segGap: CGFloat = 1
            let dayW = (geo.size.width - name - gap - gap * CGFloat(days - 1)) / CGFloat(days)
            let segW = (dayW - segGap * CGFloat(per - 1)) / CGFloat(per)
            let x = name + gap
                + CGFloat(day) * (dayW + gap)
                + CGFloat(block) * (segW + segGap)
                + segW * into
            ZStack {
                Rectangle().fill(Color.black.opacity(0.55)).frame(width: 4)
                Rectangle().fill(Color.white).frame(width: 2)
            }
            .frame(height: geo.size.height)
            .position(x: x, y: geo.size.height / 2)
            .allowsHitTesting(false)
        }
    }

    private func block(pct: Int, role: String) -> some View {
        let freshPct = min(100, max(0, pct))
        return ZStack {
            if stacked {
                VStack(spacing: 0) {
                    Rectangle().fill(fresh).frame(height: 20 * CGFloat(freshPct) / 100)
                    Rectangle().fill(tired).frame(height: 20 * CGFloat(100 - freshPct) / 100)
                }
            } else {
                Rectangle().fill(blend(pct))
            }
            if role == "prime" {
                Circle().fill(Color.primary).frame(width: 4, height: 4)
            } else if role == "secondary" {
                Circle().stroke(Color.primary, lineWidth: 1).frame(width: 4, height: 4)
            }
        }
        .frame(maxWidth: .infinity, minHeight: 20, maxHeight: 20)
        .clipShape(RoundedRectangle(cornerRadius: 2, style: .continuous))
    }

    private var legacyGrid: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Color.clear.frame(width: 88, height: 1)
                    ForEach(Array(grid.days.enumerated()), id: \.offset) { _, name in
                        Text(name).font(.caption2).lineLimit(2).minimumScaleFactor(0.7)
                            .frame(width: 52, alignment: .center)
                    }
                }
                ForEach(grid.rows) { row in
                    HStack(spacing: 6) {
                        Text(row.name).font(.caption2).lineLimit(1).minimumScaleFactor(0.7)
                            .frame(width: 88, alignment: .leading)
                        ForEach(Array(row.cells.enumerated()), id: \.offset) { _, cell in
                            ZStack {
                                RoundedRectangle(cornerRadius: 6, style: .continuous)
                                    .fill(BodyShapes.recoveryFill(Double(cell.pct)).opacity(0.45))
                                VStack(spacing: 1) {
                                    if cell.role == "prime" {
                                        Circle().fill(Color.primary).frame(width: 5, height: 5)
                                    } else if cell.role == "secondary" {
                                        Circle().stroke(Color.primary, lineWidth: 1.2).frame(width: 5, height: 5)
                                    }
                                    Text("\(cell.pct)").font(.caption2.monospacedDigit())
                                }
                            }
                            .frame(width: 52, height: 32)
                        }
                    }
                }
            }
        }
    }
}

struct GoalChart: View {
    var line: [PhonePoint]
    var points: [PhonePoint]
    var unit: String

    let orange = Color(red: 1, green: 0.48, blue: 0.18)

    var body: some View {
        Canvas { ctx, size in
            paint(&ctx, size)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessLabel)
    }

    private var accessLabel: String {
        guard line.count >= 2, let from = PhoneDates.day(line[0].d), let to = PhoneDates.day(line[line.count - 1].d) else { return "Grafiek" }
        let dec = AxisFormat.decimals(span: abs(line[line.count - 1].y - line[0].y), unit: unit)
        let a = AxisFormat.tick(line[0].y, decimals: dec, unit: unit)
        let b = AxisFormat.tick(line[line.count - 1].y, decimals: dec, unit: unit)
        return "Streeflijn van \(a) naar \(b), \(AxisFormat.dayMonth(from)) tot \(AxisFormat.dayMonth(to))"
    }

    private func paint(_ ctx: inout GraphicsContext, _ size: CGSize) {
        guard line.count >= 2, size.width > 48, size.height > 48 else { return }
        guard let from = PhoneDates.day(line[0].d), let to = PhoneDates.day(line[line.count - 1].d), to >= from else { return }
        let ys = line.map(\.y) + points.map(\.y)
        var lo = ys.min() ?? line[0].y
        var hi = ys.max() ?? lo
        if unit.isEmpty {
            let goalLo = min(line[0].y, line[line.count - 1].y)
            let goalHi = max(line[0].y, line[line.count - 1].y)
            lo = min(lo, goalLo)
            hi = max(hi, goalHi)
            let mid = (goalLo + goalHi) / 2
            let minSpan = max(goalHi - goalLo, abs(mid) * 0.12, 8)
            if hi - lo < minSpan {
                let extra = (minSpan - (hi - lo)) / 2
                lo -= extra
                hi += extra
            }
        }
        let pad = max((hi - lo) * 0.1, max(abs(hi) * 0.02, 0.4))
        let y0 = lo - pad
        let y1 = hi + pad
        let spanY = max(y1 - y0, 0.001)
        let nice = AxisFormat.niceTicks(lo: y0, hi: y1)
        let yValues = nice.count >= 2 ? nice : [lo, hi]
        let step = yValues.count >= 2 ? abs(yValues[1] - yValues[0]) : 0.1
        let dec = AxisFormat.decimals(step: step, unit: unit)
        let yTexts = yValues.map { AxisFormat.tick($0, decimals: dec, unit: unit) }
        let font = Font.system(size: 11).monospacedDigit()
        let box = CGSize(width: 240, height: 32)
        var widest: CGFloat = 28
        for text in yTexts {
            let w = ctx.resolve(Text(text).font(font).foregroundColor(.secondary)).measure(in: box).width
            if w > widest { widest = w }
        }
        let gutter = min(max(widest + 8, 8), size.width * 0.48)
        let top: CGFloat = 8
        let xBand: CGFloat = 16
        let plotH = size.height - top - xBand
        guard plotH > 24 else { return }
        let plot = CGRect(x: gutter, y: top, width: max(size.width - gutter - 2, 1), height: plotH)
        let spanT = max(to.timeIntervalSince(from), 1)
        func xOf(_ d: String) -> CGFloat? {
            guard let t = PhoneDates.day(d) else { return nil }
            return plot.minX + plot.width * CGFloat(t.timeIntervalSince(from) / spanT)
        }
        func yOf(_ v: Double) -> CGFloat { plot.minY + plot.height * CGFloat(1 - (v - y0) / spanY) }
        stroke(&ctx, line, xOf, yOf, Color.secondary.opacity(0.85), 1.6, dashed: true)
        let drawn = points.filter { PhoneDates.day($0.d) != nil }
        if unit.isEmpty {
            let best = runningMax(drawn)
            if best.count >= 2 { stroke(&ctx, best, xOf, yOf, orange, 2.2, dashed: false) }
        } else if drawn.count >= 2 {
            stroke(&ctx, drawn, xOf, yOf, orange, 2.2, dashed: false)
        }
        for p in drawn {
            guard let x = xOf(p.d) else { continue }
            let y = yOf(p.y)
            let r: CGFloat = 3.2
            ctx.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), with: .color(orange))
        }
        var yKept: [(y: CGFloat, text: String)] = []
        let yRows: [(y: CGFloat, text: String)] = zip(yValues, yTexts).map { (y: yOf($0.0), text: $0.1) }.sorted { $0.y < $1.y }
        if let topRow = yRows.first {
            yKept.append(topRow)
            if yRows.count > 1, let bottomRow = yRows.last {
                for row in yRows.dropFirst().dropLast() {
                    let prev = yKept[yKept.count - 1]
                    if abs(row.y - prev.y) < 13 || abs(row.y - bottomRow.y) < 13 || prev.text == row.text { continue }
                    yKept.append(row)
                }
                let prev = yKept[yKept.count - 1]
                if abs(bottomRow.y - prev.y) >= 13, prev.text != bottomRow.text { yKept.append(bottomRow) }
            }
        }
        for row in yKept {
            let text = ctx.resolve(Text(row.text).font(font).foregroundColor(.secondary))
            ctx.draw(text, at: CGPoint(x: plot.minX - 4, y: row.y), anchor: .trailing)
        }
        let days = to.timeIntervalSince(from) / 86400
        var ticks = AxisFormat.xLabels(first: from, last: to, count: 3, range: days <= 100 ? "3m" : "all")
        var shrinks = 0
        while ticks.count >= 3 && shrinks < 2 {
            var slot: CGFloat = 36
            for tick in ticks {
                let w = ctx.resolve(Text(tick.text).font(font).foregroundColor(.secondary)).measure(in: box).width
                if w + 10 > slot { slot = w + 10 }
            }
            if plot.width >= slot * 3.05 { break }
            ticks = AxisFormat.xLabels(first: from, last: to, count: 2, range: days <= 100 ? "3m" : "all")
            shrinks += 1
        }
        for (i, tick) in ticks.enumerated() {
            let anchor: UnitPoint
            let x: CGFloat
            if i == 0 {
                anchor = .bottomLeading
                x = plot.minX
            } else if i == ticks.count - 1 {
                anchor = .bottomTrailing
                x = plot.maxX
            } else {
                anchor = .bottom
                x = plot.minX + plot.width * CGFloat(tick.date.timeIntervalSince(from) / spanT)
            }
            let text = ctx.resolve(Text(tick.text).font(font).foregroundColor(.secondary))
            ctx.draw(text, at: CGPoint(x: x, y: size.height - 1), anchor: anchor)
        }
    }

    private func runningMax(_ points: [PhonePoint]) -> [PhonePoint] {
        var best = -Double.greatestFiniteMagnitude
        return points.map { p in
            best = max(best, p.y)
            return PhonePoint(d: p.d, y: (best * 10).rounded() / 10)
        }
    }

    private func stroke(_ ctx: inout GraphicsContext, _ pts: [PhonePoint], _ xOf: (String) -> CGFloat?, _ yOf: (Double) -> CGFloat, _ color: Color, _ width: CGFloat, dashed: Bool) {
        var path = Path()
        var started = false
        for p in pts {
            guard let x = xOf(p.d) else { continue }
            let y = yOf(p.y)
            if started { path.addLine(to: CGPoint(x: x, y: y)) } else { path.move(to: CGPoint(x: x, y: y)); started = true }
        }
        let style = dashed
            ? StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round, dash: [5, 4])
            : StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round)
        ctx.stroke(path, with: .color(color), style: style)
    }
}

/// Alle metingen: tegels per meting en de grafiek van de gekozen meting, met periode, activiteiten en trendlijn.
struct CompositionView: View {
    @EnvironmentObject var phone: PhoneModel
    var start = "fat"
    @State private var metric = ""
    init(start: String = "fat") { self.start = start }
    @State private var range = PhonePeriod.remembered(user: PhoneModel.shared.username)
    @State private var showMarks = true
    @State private var showTrend = true

    private let orange = Color(red: 1, green: 0.48, blue: 0.18)

    var body: some View {
        ScrollView {
            if let snap = phone.snapshot {
                VStack(alignment: .leading, spacing: 12) {
                    StaleBanner()
                    composition(snap.composition)
                }
                .padding(16)
            }
        }
        .background(PhoneChrome.bg.ignoresSafeArea())
        .navigationTitle("Alle metingen")
        .navigationBarTitleDisplayMode(.inline)
        .refreshable { await phone.refresh() }
        .onAppear {
            if metric.isEmpty { metric = start }
            restorePeriod()
        }
        .onChange(of: phone.username) { _, _ in restorePeriod() }
        .onChange(of: range) { _, next in
            PhonePeriod.remember(next, user: phone.username)
        }
    }

    private func restorePeriod() {
        let saved = PhonePeriod.remembered(user: phone.username)
        if range != saved { range = saved }
    }

    @ViewBuilder private func composition(_ comp: PhoneComposition) -> some View {
        if comp.metrics.isEmpty {
            PhoneCard {
                Text("Nog geen meting. Gewicht en samenstelling komen van de weegschaal. Hartslag in rust, HRV en VO2max komen uit Apple Health.")
                    .foregroundStyle(.secondary)
            }
        } else {
            HStack(alignment: .firstTextBaseline) {
                Text("Lichaamssamenstelling").font(.headline)
                Spacer()
                if !comp.measured.isEmpty {
                    Text(comp.measured).font(.caption2).foregroundStyle(.secondary).multilineTextAlignment(.trailing)
                }
            }
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
                ForEach(comp.metrics) { m in
                    Button { metric = m.key } label: { tile(m, on: chosen(comp).key == m.key) }
                        .buttonStyle(.plain)
                }
            }
            chartCard(comp)
        }
    }

    private func chosen(_ comp: PhoneComposition) -> PhoneMetric {
        comp.metrics.first { $0.key == metric } ?? comp.metrics[0]
    }

    private func tile(_ m: PhoneMetric, on: Bool) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(m.label).font(.caption2.weight(.semibold)).foregroundStyle(.secondary).lineLimit(1)
            Text(metricValue(m)).font(.title3.monospacedDigit()).lineLimit(1).minimumScaleFactor(0.7)
            Text(deltaLine(m)).font(.caption2).foregroundStyle(deltaColor(m)).lineLimit(2)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(10)
        .background(PhoneChrome.card, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(alignment: .leading) {
            RoundedRectangle(cornerRadius: 2).fill(zoneColor(m.zone)).frame(width: 3).padding(.vertical, 8)
        }
        .overlay {
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .stroke(on ? orange : Color.white.opacity(0.08), lineWidth: on ? 1.5 : 1)
        }
    }

    private func metricValue(_ m: PhoneMetric) -> String {
        let digits = m.key == "ecwTbw" ? 3 : 1
        let body = m.value.formatted(.number.precision(.fractionLength(digits)))
        return m.unit.isEmpty ? body : "\(body) \(m.unit)"
    }

    private func deltaLine(_ m: PhoneMetric) -> String {
        guard let d = m.delta else { return " " }
        let digits = m.key == "ecwTbw" ? 3 : 1
        let n = (d > 0 ? "+" : "") + d.formatted(.number.precision(.fractionLength(0...digits)))
        let unit = m.unit.isEmpty ? "" : " \(m.unit)"
        return m.since.isEmpty ? "\(n)\(unit)" : "\(n)\(unit) sinds \(m.since)"
    }

    private func deltaColor(_ m: PhoneMetric) -> Color {
        if m.better == true { return .green }
        if m.better == false { return Color(red: 1, green: 0.42, blue: 0.42) }
        return .secondary
    }

    private func zoneColor(_ zone: String) -> Color {
        switch zone {
        case "ok", "ffmi4", "vo2good", "pwvok": return Color(red: 0.18, green: 0.62, blue: 0.33)
        case "ffmi3": return Color(red: 0.49, green: 0.81, blue: 0.63)
        case "warn", "ffmi2", "vo2avg", "pwvmid": return Color(red: 0.90, green: 0.72, blue: 0.29)
        case "bad", "pwvhigh": return Color(red: 1, green: 0.42, blue: 0.42)
        case "ffmi1", "vo2low": return Color(red: 0.54, green: 0.63, blue: 0.78)
        case "ffmi5": return Color(red: 0.78, green: 0.49, blue: 1)
        default: return .clear
        }
    }

    private func chartCard(_ comp: PhoneComposition) -> some View {
        let m = chosen(comp)
        let visible = filtered(m.points, range: range)
        let trend = showTrend ? trendLine(visible) : []
        let marks = showMarks ? comp.marks.filter { mark in visibleRange(mark.d, points: m.points, range: range) } : []
        let kinds = Set(marks.map(\.kind))
        return PhoneCard {
            Text("\(m.label) over tijd").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            Picker("Periode", selection: $range) {
                Text("3 mnd").tag("3m")
                Text("Jaar").tag("1y")
                Text("Alles").tag("all")
            }
            .pickerStyle(.segmented)
            HStack(spacing: 8) {
                chartChip("Activiteiten", on: showMarks) { showMarks.toggle() }
                chartChip("Trendlijn", on: showTrend) { showTrend.toggle() }
            }
            if visible.isEmpty {
                Text("Geen metingen in deze periode.").font(.footnote).foregroundStyle(.secondary).frame(maxWidth: .infinity, minHeight: 120)
            } else {
                CompChart(points: visible, trend: trend, marks: marks, legend: comp.legend, bands: m.bands, unit: m.unit, range: range)
                    .frame(height: 210)
            }
            if !m.note.isEmpty {
                Text(bandCaption(m) + m.note).font(.caption2).foregroundStyle(.secondary)
            }
            if showMarks && !kinds.isEmpty {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 108), spacing: 6)], alignment: .leading, spacing: 4) {
                    ForEach(comp.legend.filter { kinds.contains($0.kind) }) { item in
                        HStack(spacing: 4) {
                            Circle().fill(colorHex(item.color)).frame(width: 7, height: 7)
                            Text(item.label).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                        }
                    }
                }
            }
        }
    }

    private func bandCaption(_ m: PhoneMetric) -> String {
        m.bands.contains(where: { ["ok", "warn", "bad"].contains($0.cls) }) ? "goed · let op · niet goed · " : ""
    }

    private func chartChip(_ title: String, on: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 4) {
                Circle().fill(on ? orange : Color.white.opacity(0.25)).frame(width: 7, height: 7)
                Text(title).font(.caption)
            }
            .padding(.horizontal, 8).padding(.vertical, 5)
            .background((on ? orange : Color.white).opacity(on ? 0.16 : 0.06), in: Capsule())
        }
        .buttonStyle(.plain)
    }
}

// Laatste periode van de lichaamsgrafiek (3 mnd, jaar of alles), per gebruiker op dit toestel.
enum PhonePeriod {
    static let allowed = ["3m", "1y", "all"]

    static func remembered(user username: String) -> String {
        let key = storageKey(username)
        guard !key.isEmpty, let stored = UserDefaults.standard.string(forKey: key), allowed.contains(stored) else { return "all" }
        return stored
    }

    static func remember(_ value: String, user username: String) {
        let key = storageKey(username)
        guard !key.isEmpty, allowed.contains(value) else { return }
        UserDefaults.standard.set(value, forKey: key)
    }

    // Zelfde gebruikers-id als op de server, zodat Ada en ada één keuze delen.
    private static func storageKey(_ username: String) -> String {
        let raw = username.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        var id = ""
        for scalar in raw.unicodeScalars {
            let ok = (scalar >= "a" && scalar <= "z") || (scalar >= "0" && scalar <= "9") || scalar == "_" || scalar == "-"
            id.append(ok ? Character(scalar) : "-")
            if id.count == 40 { break }
        }
        return id.isEmpty ? "" : "gc-period:\(id):bodyComp"
    }
}

func filtered(_ points: [PhonePoint], range: String) -> [PhonePoint] {
    guard let last = points.last?.d, let from = rangeStart(last, range) else { return points }
    return points.filter { $0.d >= from }
}

func visibleRange(_ date: String, points: [PhonePoint], range: String) -> Bool {
    guard let last = points.last?.d, let first = filtered(points, range: range).first?.d else { return false }
    return date >= first && date <= last
}

func rangeStart(_ last: String, _ range: String) -> String? {
    let days = range == "3m" ? 91 : range == "1y" ? 365 : 0
    guard days > 0 else { return nil }
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone(secondsFromGMT: 0) ?? .gmt
    guard let date = PhoneDates.day(last), let from = cal.date(byAdding: .day, value: -days, to: date) else { return nil }
    return PhoneDates.text(from)
}

func trendLine(_ points: [PhonePoint]) -> [PhonePoint] {
    guard points.count > 2, let t0 = PhoneDates.day(points[0].d) else { return [] }
    let xs = points.map { (PhoneDates.day($0.d) ?? t0).timeIntervalSince(t0) / 86400 }
    let ys = points.map(\.y)
    let n = Double(xs.count)
    let mx = xs.reduce(0, +) / n
    let my = ys.reduce(0, +) / n
    let den = xs.reduce(0) { $0 + ($1 - mx) * ($1 - mx) }
    var num = 0.0
    for i in xs.indices { num += (xs[i] - mx) * (ys[i] - my) }
    let slope = den > 0 ? num / den : 0
    func at(_ x: Double) -> Double { ((my + slope * (x - mx)) * 100).rounded() / 100 }
    return [PhonePoint(d: points[0].d, y: at(xs[0])), PhonePoint(d: points[points.count - 1].d, y: at(xs[xs.count - 1]))]
}

enum PhoneDates {
    static let parser: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(secondsFromGMT: 0)
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()
    static func day(_ s: String) -> Date? { parser.date(from: String(s.prefix(10))) }
    static func text(_ d: Date) -> String { parser.string(from: d) }
    static func shift(_ s: String, days: Int) -> String? {
        guard let d = day(s) else { return nil }
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(secondsFromGMT: 0) ?? .gmt
        guard let n = cal.date(byAdding: .day, value: days, to: d) else { return nil }
        return text(n)
    }
}

struct CompChart: View {
    var points: [PhonePoint]
    var trend: [PhonePoint]
    var marks: [PhoneMark]
    var legend: [PhoneLegend]
    var bands: [PhoneBand]
    var unit: String
    var range: String

    var body: some View {
        Canvas { ctx, size in
            paint(&ctx, size)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessLabel)
    }

    private var accessLabel: String {
        let series = points.sorted { $0.d < $1.d }
        guard let first = series.first, let last = series.last else { return "Grafiek" }
        let lo = series.map(\.y).min() ?? first.y
        let hi = series.map(\.y).max() ?? last.y
        let dec = AxisFormat.decimals(span: hi - lo, unit: unit)
        let value = hi - lo < 0.000_001
            ? AxisFormat.tick(lo, decimals: dec, unit: unit)
            : "\(AxisFormat.tick(lo, decimals: dec, unit: unit)) tot \(AxisFormat.tick(hi, decimals: dec, unit: unit))"
        guard let from = PhoneDates.day(first.d) else { return value }
        let start = AxisFormat.dayMonth(from)
        guard series.count > 1, let to = PhoneDates.day(last.d), to != from else { return "\(value), \(start)" }
        return "\(value), \(start) tot \(AxisFormat.dayMonth(to))"
    }

    private func paint(_ ctx: inout GraphicsContext, _ size: CGSize) {
        let series = points.sorted { $0.d < $1.d }
        guard !series.isEmpty, size.width > 48, size.height > 48 else { return }
        guard let first = PhoneDates.day(series[0].d), let last = PhoneDates.day(series[series.count - 1].d) else { return }
        let ys = series.map(\.y) + trend.map(\.y)
        let lo = ys.min() ?? 0
        let hi = ys.max() ?? lo
        let flat = hi - lo < 0.000_001
        let single = series.count < 2
        let pad = max((hi - lo) * 0.08, 0.05)
        let y0 = lo - pad
        let y1 = hi + pad
        let spanY = max(y1 - y0, 0.001)
        let yValues: [Double]
        if single || flat {
            yValues = [lo]
        } else {
            let nice = AxisFormat.niceTicks(lo: y0, hi: y1)
            yValues = nice.count >= 2 ? nice : [lo, hi]
        }
        let step = yValues.count >= 2 ? abs(yValues[1] - yValues[0]) : 0.1
        let dec = AxisFormat.decimals(step: step, unit: unit)
        let yTexts = yValues.map { AxisFormat.tick($0, decimals: dec, unit: unit) }
        let font = Font.system(size: 11).monospacedDigit()
        let box = CGSize(width: 240, height: 32)
        var widest: CGFloat = 28
        for text in yTexts {
            let w = ctx.resolve(Text(text).font(font).foregroundColor(.secondary)).measure(in: box).width
            if w > widest { widest = w }
        }
        let gutter = min(max(widest + 8, 8), size.width * 0.48)
        let xBand: CGFloat = 18
        let markBand: CGFloat = marks.isEmpty ? 0 : 14
        let top: CGFloat = 11
        let plotH = size.height - top - xBand - markBand
        guard plotH > 24 else { return }
        let plot = CGRect(x: gutter, y: top, width: max(size.width - gutter - 2, 1), height: plotH)
        let spanT = last.timeIntervalSince(first)
        func xOf(_ d: String) -> CGFloat? {
            guard let t = PhoneDates.day(d) else { return nil }
            if spanT < 1 { return plot.midX }
            return plot.minX + plot.width * CGFloat(t.timeIntervalSince(first) / spanT)
        }
        func yOf(_ v: Double) -> CGFloat { plot.minY + plot.height * CGFloat(1 - (v - y0) / spanY) }
        for band in bands where band.to > y0 && band.from < y1 {
            let bandTop = yOf(min(band.to, y1))
            let bandBot = yOf(max(band.from, y0))
            let rect = CGRect(x: plot.minX, y: bandTop, width: plot.width, height: max(bandBot - bandTop, 0))
            ctx.fill(Path(rect), with: .color(zoneFill(band.cls)))
        }
        let orange = Color(red: 1, green: 0.48, blue: 0.18)
        let drawable = series.filter { PhoneDates.day($0.d) != nil }
        if drawable.count == 1, let p = drawable.first, let x = xOf(p.d) {
            let y = yOf(p.y)
            let r: CGFloat = 3.5
            ctx.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), with: .color(orange))
        } else {
            stroke(&ctx, series, xOf, yOf, orange, 2)
        }
        if trend.count >= 2 { stroke(&ctx, trend, xOf, yOf, Color(red: 0.62, green: 0.78, blue: 1), 1.5) }
        let byKind = Dictionary(uniqueKeysWithValues: legend.map { ($0.kind, $0.color) })
        if !marks.isEmpty {
            for mark in marks {
                guard let x = xOf(mark.d), x >= plot.minX, x <= plot.maxX else { continue }
                let rect = CGRect(x: x - 1, y: plot.maxY + 3, width: 2, height: 8)
                ctx.fill(Path(rect), with: .color(colorHex(byKind[mark.kind] ?? "#9a9ca1")))
            }
        }
        var yKept: [(y: CGFloat, text: String)] = []
        let yRows: [(y: CGFloat, text: String)] = zip(yValues, yTexts).map { (y: yOf($0.0), text: $0.1) }.sorted { $0.y < $1.y }
        if let topRow = yRows.first {
            yKept.append(topRow)
            if yRows.count > 1, let bottomRow = yRows.last {
                for row in yRows.dropFirst().dropLast() {
                    let prev = yKept[yKept.count - 1]
                    if abs(row.y - prev.y) < 13 || abs(row.y - bottomRow.y) < 13 || prev.text == row.text { continue }
                    yKept.append(row)
                }
                let prev = yKept[yKept.count - 1]
                if abs(bottomRow.y - prev.y) >= 13, prev.text != bottomRow.text {
                    yKept.append(bottomRow)
                }
            }
        }
        for row in yKept {
            let text = ctx.resolve(Text(row.text).font(font).foregroundColor(.secondary))
            ctx.draw(text, at: CGPoint(x: plot.minX - 4, y: row.y), anchor: .trailing)
        }
        var ticks = AxisFormat.xLabels(first: first, last: last, count: 4, range: range)
        var shrinks = 0
        while ticks.count >= 3 && shrinks < 3 {
            var slot: CGFloat = 36
            for tick in ticks {
                let w = ctx.resolve(Text(tick.text).font(font).foregroundColor(.secondary)).measure(in: box).width
                if w + 10 > slot { slot = w + 10 }
            }
            let need = ticks.count >= 4 ? slot * 4.5 : slot * 3.05
            if plot.width >= need { break }
            ticks = AxisFormat.xLabels(first: first, last: last, count: ticks.count - 1, range: range)
            shrinks += 1
        }
        for (i, tick) in ticks.enumerated() {
            let anchor: UnitPoint
            let x: CGFloat
            if ticks.count == 1 || spanT < 1 {
                anchor = .bottom
                x = plot.midX
            } else if i == 0 {
                anchor = .bottomLeading
                x = plot.minX
            } else if i == ticks.count - 1 {
                anchor = .bottomTrailing
                x = plot.maxX
            } else {
                anchor = .bottom
                x = plot.minX + plot.width * CGFloat(tick.date.timeIntervalSince(first) / spanT)
            }
            let text = ctx.resolve(Text(tick.text).font(font).foregroundColor(.secondary))
            ctx.draw(text, at: CGPoint(x: x, y: size.height - 1), anchor: anchor)
        }
    }

    private func stroke(_ ctx: inout GraphicsContext, _ pts: [PhonePoint], _ xOf: (String) -> CGFloat?, _ yOf: (Double) -> CGFloat, _ color: Color, _ width: CGFloat) {
        var path = Path()
        var started = false
        for p in pts {
            guard let x = xOf(p.d) else { continue }
            let y = yOf(p.y)
            if started { path.addLine(to: CGPoint(x: x, y: y)) } else { path.move(to: CGPoint(x: x, y: y)); started = true }
        }
        ctx.stroke(path, with: .color(color), style: StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round))
    }

    private func zoneFill(_ cls: String) -> Color {
        switch cls {
        case "ok", "ffmi4", "vo2good", "pwvok": return Color(red: 0.18, green: 0.62, blue: 0.33).opacity(0.16)
        case "ffmi3": return Color(red: 0.49, green: 0.81, blue: 0.63).opacity(0.16)
        case "warn", "ffmi2", "vo2avg", "pwvmid": return Color(red: 0.90, green: 0.72, blue: 0.29).opacity(0.14)
        case "bad", "pwvhigh": return Color(red: 1, green: 0.42, blue: 0.42).opacity(0.12)
        case "ffmi1", "vo2low": return Color(red: 0.54, green: 0.63, blue: 0.78).opacity(0.16)
        case "ffmi5": return Color(red: 0.78, green: 0.49, blue: 1).opacity(0.16)
        default: return .clear
        }
    }
}

enum AxisFormat {
    static let months = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"]

    static func tick(_ v: Double, decimals: Int, unit: String) -> String {
        let n = number(v, decimals: decimals)
        if unit.isEmpty { return n }
        if unit == "%" { return n + unit }
        return n + " " + unit
    }

    static func number(_ v: Double, decimals: Int) -> String {
        let f = NumberFormatter()
        f.locale = Locale(identifier: "nl_NL")
        f.numberStyle = .decimal
        f.usesGroupingSeparator = true
        f.roundingMode = .halfUp
        f.minimumFractionDigits = 0
        f.maximumFractionDigits = decimals > 0 ? decimals : 0
        return f.string(from: NSNumber(value: v)) ?? "0"
    }

    static func decimals(span: Double, unit: String) -> Int {
        decimals(step: span > 0 ? span / 3 : 1, unit: unit)
    }

    static func decimals(step: Double, unit: String) -> Int {
        if unit == "bpm" || unit == "kcal" || unit == "g" { return step < 0.999 ? 1 : 0 }
        if step >= 0.999 { return 0 }
        if step >= 0.099 { return 1 }
        return 2
    }

    static func niceTicks(lo: Double, hi: Double) -> [Double] {
        guard lo.isFinite, hi.isFinite, hi - lo > 0.000_001 else { return [lo] }
        let rough = (hi - lo) / 3
        guard rough > 0, rough.isFinite else { return [lo, hi] }
        var mag = 1.0
        var hops = 0
        if rough >= 1 {
            while mag * 10 <= rough && hops < 12 {
                mag *= 10
                hops += 1
            }
        } else {
            while mag > rough && hops < 12 {
                mag /= 10
                hops += 1
            }
        }
        guard mag.isFinite, mag > 0 else { return [lo, hi] }
        let norm = rough / mag
        let nice: Double
        if norm <= 1.6 { nice = 1 }
        else if norm <= 3 { nice = 2 }
        else if norm <= 7.5 { nice = 5 }
        else { nice = 10 }
        let step = nice * mag
        guard step.isFinite, step > 0 else { return [lo, hi] }
        var out: [Double] = []
        let start = (lo / step).rounded(.up) * step
        var i = 0
        while i < 8 {
            let raw = start + Double(i) * step
            if raw > hi + step * 0.01 { break }
            if raw >= lo - step * 0.001 {
                out.append((raw / step).rounded() * step)
            }
            i += 1
        }
        return out.isEmpty ? [lo, hi] : out
    }

    enum DateStyle { case dayMonth, monthYear, year }

    static func xLabels(first: Date, last: Date, count: Int, range: String) -> [(date: Date, text: String)] {
        let span = last.timeIntervalSince(first)
        let days = span / 86400
        let n = count < 1 ? 1 : count
        if n == 1 || span < 1 {
            return [(first, format(first, dateStyle(range: range, days: days)))]
        }
        var dates: [Date] = []
        for i in 0..<n {
            if i == 0 { dates.append(first) }
            else if i == n - 1 { dates.append(last) }
            else { dates.append(first.addingTimeInterval(span * Double(i) / Double(n - 1))) }
        }
        var style = dateStyle(range: range, days: days)
        var texts = dates.map { format($0, style) }
        var hops = 0
        while Set(texts).count < 2, hops < 3 {
            guard let next = finer(style) else { break }
            style = next
            texts = dates.map { format($0, style) }
            hops += 1
        }
        var kept: [(date: Date, text: String)] = []
        for pair in zip(dates, texts) {
            if kept.last?.text == pair.1 { continue }
            kept.append((date: pair.0, text: pair.1))
        }
        if kept.isEmpty { return [(first, format(first, style))] }
        return kept
    }

    static func dateStyle(range: String, days: Double) -> DateStyle {
        if range == "3m" { return .dayMonth }
        if days >= 1825 { return .year }
        if range == "1y" { return .monthYear }
        if days <= 100 { return .dayMonth }
        return .monthYear
    }

    static func finer(_ style: DateStyle) -> DateStyle? {
        switch style {
        case .year: return .monthYear
        case .monthYear: return .dayMonth
        case .dayMonth: return nil
        }
    }

    static func format(_ date: Date, _ style: DateStyle) -> String {
        switch style {
        case .dayMonth: return dayMonth(date)
        case .monthYear: return monthYear(date)
        case .year: return yearText(date)
        }
    }

    static func dayMonth(_ date: Date) -> String {
        let p = parts(date)
        return "\(p.day ?? 1) \(monthName(p.month))"
    }

    static func monthYear(_ date: Date) -> String {
        let p = parts(date)
        return "\(monthName(p.month)) \(p.year ?? 0)"
    }

    static func yearText(_ date: Date) -> String {
        "\(parts(date).year ?? 0)"
    }

    static func monthName(_ month: Int?) -> String {
        guard let month, month >= 1, month <= 12 else { return months[0] }
        return months[month - 1]
    }

    static func parts(_ date: Date) -> DateComponents {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(secondsFromGMT: 0) ?? .gmt
        cal.locale = Locale(identifier: "nl_NL")
        return cal.dateComponents([.year, .month, .day], from: date)
    }
}

func colorHex(_ s: String) -> Color {
    var n: UInt64 = 0
    Scanner(string: s.trimmingCharacters(in: CharacterSet(charactersIn: "#"))).scanHexInt64(&n)
    return Color(red: Double((n >> 16) & 255) / 255, green: Double((n >> 8) & 255) / 255, blue: Double(n & 255) / 255)
}

struct GuideView: View {
    @State private var sections: [GuideSection] = []
    @State private var error = ""
    @State private var page: WKWebView?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if !sections.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(sections) { section in
                            Button(section.title) {
                                let id = section.id.replacingOccurrences(of: "'", with: "")
                                page?.evaluateJavaScript("document.getElementById('\(id)')?.scrollIntoView({behavior:'smooth',block:'start'})")
                            }
                            .font(.caption.weight(.semibold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .background(PhoneChrome.card, in: Capsule())
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)
                }
                GuideWeb(html: guideHTML(sections), page: $page)
            } else if !error.isEmpty {
                Text(error).font(.subheadline).foregroundStyle(.secondary).padding(16)
            } else {
                ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .background(PhoneChrome.bg.ignoresSafeArea())
        .navigationTitle("Handleiding")
        .navigationBarTitleDisplayMode(.inline)
        .task { await loadGuide() }
    }

    private func loadGuide() async {
        if !sections.isEmpty { return }
        do { sections = try await PhoneClient.fetchGuide() }
        catch { self.error = (error as? LocalizedError)?.errorDescription ?? "De handleiding is nu niet te laden." }
    }
}

private func guideHTML(_ sections: [GuideSection]) -> String {
    let body = sections.map { "<section id=\"\($0.id)\"><h2>\($0.title)</h2>\($0.html)</section>" }.joined()
    return """
    <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      body { margin: 0; padding: 8px 16px 32px; background: #0f1012; color: #ecebe7;
        font: 16px/1.45 -apple-system, sans-serif; }
      h2 { font-size: 1.15rem; margin: 1.4rem 0 .4rem; }
      h4 { font-size: 1rem; margin: 1rem 0 .2rem; }
      a { color: #ff7a2e; }
      dt { font-weight: 650; margin-top: .8rem; }
      dd { margin: .15rem 0 .2rem; }
      table { border-collapse: collapse; width: 100%; font-size: .9rem; }
      td { border-bottom: 1px solid #2a2c31; padding: .3rem .35rem; vertical-align: top; }
      code { font-size: .9em; }
      .muted, .small { color: #9a9ca3; }
    </style></head><body>\(body)</body></html>
    """
}

struct GuideWeb: UIViewRepresentable {
    var html: String
    @Binding var page: WKWebView?

    func makeUIView(context: Context) -> WKWebView {
        let web = WKWebView()
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.backgroundColor = .clear
        page = web
        web.loadHTMLString(html, baseURL: try? GymServer.baseURL())
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {
        if page !== web { page = web }
    }
}

struct AboutView: View {
    @EnvironmentObject var phone: PhoneModel

    private var appVersion: String {
        let v = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""
        let b = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? ""
        return b.isEmpty ? v : "\(v) (\(b))"
    }

    var body: some View {
        Form {
            Section {
                HStack { Spacer(); Mark(size: 72); Spacer() }
                    .listRowBackground(Color.clear)
                LabeledContent("App", value: "GymCoach Sync")
                LabeledContent("Versie", value: appVersion)
                LabeledContent("Server", value: phone.snapshot?.version ?? "—")
            }
            Section {
                Text("Je dag bij de training: eten en stappen live uit Apple Health, de training zetten, na afloop het rapport beoordelen en je gewicht invoeren. Het plan en je doelen stel je op de computer in. Apple Health synchroniseert met je eigen GymCoach-server.")
                    .font(.subheadline)
            }
            Section {
                Text("© 2026 A. Stoelwinder Holding B.V.")
                Text("MIT-licentie")
            }
        }
        .navigationTitle("Over GymCoach")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct SplashView: View {
    var body: some View {
        ZStack {
            PhoneChrome.bg.ignoresSafeArea()
            VStack(spacing: 18) {
                Mark(size: 96)
                Text("GymCoach")
                    .font(.title.weight(.semibold))
                    .foregroundStyle(PhoneChrome.ink)
                Text("Sync")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
        }
    }
}

struct RootView: View {
    @EnvironmentObject var phone: PhoneModel
    @State private var splash = true

    var body: some View {
        ZStack {
            if phone.phase == .ready, phone.snapshot != nil {
                MainTabs()
            } else {
                LoginView()
            }
            if splash {
                SplashView().transition(.opacity)
            }
        }
        .task {
            phone.loadCache()
            let cached = phone.snapshot != nil
            if cached { phone.phase = .ready }
            try? await Task.sleep(for: .milliseconds(800))
            if cached {
                withAnimation(.easeOut(duration: 0.35)) { splash = false }
                await phone.refresh()
            } else {
                await phone.refresh()
                withAnimation(.easeOut(duration: 0.35)) { splash = false }
            }
            await LiveHealth.shared.refresh()
            // al ingelogd van een vorige versie: Apple Health nu aan het account koppelen
            if phone.phase == .ready { await phone.linkHealth() }
        }
    }
}

func phoneInt(_ n: Int) -> String { n.formatted(.number.grouping(.automatic)) }
func phoneKg(_ n: Double) -> String { n.formatted(.number.precision(.fractionLength(0...1))) }
func signedPct(_ n: Double) -> String {
    let body = n.formatted(.number.precision(.fractionLength(0...1)))
    return (n > 0 ? "+" : "") + body + "%"
}
func signedKg(_ n: Double) -> String {
    let body = n.formatted(.number.precision(.fractionLength(0...2)))
    return (n > 0 ? "+" : "") + body
}
func recoveryColor(_ state: String) -> Color {
    switch state {
    case "good": return .green
    case "easy": return .orange
    default: return .yellow
    }
}
func paceColor(_ state: String) -> Color {
    switch state {
    case "behind": return .orange
    case "ahead", "on": return .green
    default: return .secondary
    }
}
