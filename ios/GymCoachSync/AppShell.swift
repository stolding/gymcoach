import SwiftUI

/// Vijf tabbladen (iOS toont er maar vijf zonder "Meer"). Instellingen zitten achter het tandwiel rechtsboven.
struct MainTabs: View {
    @EnvironmentObject var phone: PhoneModel
    @ObservedObject private var gym = GymSession.shared
    @State private var tab = 0

    var body: some View {
        TabView(selection: $tab) {
            NavigationStack { TodayTab(openWeek: { tab = 1 }, openTrainings: { tab = 2 }) }
                .tabItem { Label("Vandaag", systemImage: "sun.max") }.tag(0)
            NavigationStack { WeekTab() }
                .tabItem { Label("Week", systemImage: "calendar") }.tag(1)
            NavigationStack { TrainingsTab() }
                .tabItem { Label("Trainingen", systemImage: "list.bullet") }.tag(2)
            NavigationStack { GoalTab() }
                .tabItem { Label("Doel", systemImage: "flag") }.tag(3)
            NavigationStack { BodyTab() }
                .tabItem { Label("Lichaam", systemImage: "heart") }.tag(4)
        }
        .overlay(alignment: .bottom) { ToastView().padding(.bottom, 64) }
        // sportschoolsessie: volledig scherm zolang hij loopt (of de samenvatting open staat), tenzij verborgen
        .fullScreenCover(isPresented: Binding(get: { gym.phase != .idle && !gym.minimized }, set: { if !$0 { gym.minimized = true } })) {
            GymLiveView()
        }
    }
}

/// Melding na een actie, drie seconden onderaan.
struct ToastView: View {
    @EnvironmentObject var phone: PhoneModel

    var body: some View {
        Group {
            if !phone.toast.isEmpty {
                Text(phone.toast)
                    .font(.subheadline.weight(.medium))
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 10)
                    .background(.ultraThinMaterial, in: Capsule())
                    .padding(.horizontal, 24)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .onTapGesture { phone.toast = "" }
            }
        }
        .animation(.easeOut(duration: 0.25), value: phone.toast)
        .task(id: phone.toast) {
            guard !phone.toast.isEmpty else { return }
            try? await Task.sleep(for: .seconds(3.5))
            phone.toast = ""
        }
    }
}

/// Kop van elk tabblad: kleine regel, grote titel en het tandwiel. Daaronder de inhoud, met omlaag trekken om te verversen.
struct TabScreen<Content: View>: View {
    var kicker: String
    var title: String
    var refresh: () async -> Void
    @ViewBuilder var content: () -> Content
    @EnvironmentObject var phone: PhoneModel
    @EnvironmentObject var sync: SyncModel
    @EnvironmentObject var live: LiveHealth
    @State private var settings = false

    init(kicker: String, title: String, refresh: @escaping () async -> Void, @ViewBuilder content: @escaping () -> Content) {
        self.kicker = kicker
        self.title = title
        self.refresh = refresh
        self.content = content
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack(alignment: .bottom, spacing: 12) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(kicker).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                        Text(title).font(.largeTitle.weight(.bold)).foregroundStyle(PhoneChrome.ink).lineLimit(1).minimumScaleFactor(0.6)
                    }
                    Spacer(minLength: 8)
                    Button { settings = true } label: {
                        Image(systemName: "gearshape")
                            .font(.body.weight(.semibold))
                            .foregroundStyle(PhoneChrome.ink)
                            .frame(width: 36, height: 36)
                            .background(PhoneChrome.card, in: Circle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Instellingen")
                }
                .padding(.top, 4)
                StaleBanner()
                content()
            }
            .padding(16)
            .padding(.bottom, 24)
        }
        .background(PhoneChrome.bg.ignoresSafeArea())
        .refreshable { await refresh() }
        .toolbar(.hidden, for: .navigationBar)
        .sheet(isPresented: $settings) {
            SettingsView()
                .environmentObject(phone)
                .environmentObject(sync)
                .environmentObject(live)
        }
    }
}

// MARK: kleine bouwstenen

enum Tone {
    case good, warn, bad, neutral, accent, info

    var color: Color {
        switch self {
        case .good: return PhoneChrome.good
        case .warn: return PhoneChrome.warn
        case .bad: return PhoneChrome.bad
        case .neutral: return Color.secondary
        case .accent: return PhoneChrome.accent
        case .info: return PhoneChrome.blue
        }
    }
}

/// Label rechtsboven op een kaart ("Op schema", "Concept", "Gedaan").
struct Pill: View {
    var text: String
    var tone: Tone = .neutral

    var body: some View {
        Text(text)
            .font(.caption.weight(.semibold))
            .foregroundStyle(tone == .neutral ? PhoneChrome.ink : tone.color)
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .background((tone == .neutral ? Color.white : tone.color).opacity(tone == .neutral ? 0.10 : 0.18), in: Capsule())
            .lineLimit(1)
    }
}

/// Kopje in hoofdletters bovenaan een kaart, met eventueel een label rechts.
struct CardHead: View {
    var text: String
    var pill: String = ""
    var tone: Tone = .neutral

    var body: some View {
        HStack(alignment: .center, spacing: 8) {
            Text(text.uppercased())
                .font(.caption.weight(.semibold))
                .tracking(0.6)
                .foregroundStyle(.secondary)
                .lineLimit(1)
            Spacer(minLength: 6)
            if !pill.isEmpty { Pill(text: pill, tone: tone) }
        }
    }
}

/// Balk van 0 tot totaal (afgerond, nooit voller dan vol).
struct Meter: View {
    var value: Double
    var total: Double
    var color: Color = PhoneChrome.accent
    var height: CGFloat = 6

    var body: some View {
        GeometryReader { geo in
            let f = total > 0 ? min(1, max(0, value / total)) : 0
            ZStack(alignment: .leading) {
                Capsule().fill(Color.white.opacity(0.08))
                Capsule().fill(color).frame(width: max(f > 0 ? height : 0, geo.size.width * f))
            }
        }
        .frame(height: height)
        .accessibilityElement(children: .ignore)
        .accessibilityValue("\(Int((total > 0 ? min(1, max(0, value / total)) : 0) * 100)) procent")
    }
}

/// "Live · 13:26": eten en stappen komen rechtstreeks uit Apple Health op deze iPhone.
struct LiveDot: View {
    var at: Date?

    var body: some View {
        HStack(spacing: 4) {
            Circle().fill(PhoneChrome.good).frame(width: 6, height: 6)
            Text(at.map { "live · \($0.formatted(date: .omitted, time: .shortened))" } ?? "live")
        }
        .font(.caption.weight(.semibold))
        .foregroundStyle(PhoneChrome.good)
    }
}

/// Label en status van een training: concept, op het toestel, gewijzigd, gedaan, buiten.
func sessionPill(_ state: String?) -> (String, Tone) {
    switch state {
    case "done": return ("✓ Gedaan", .good)
    case "device": return ("Op toestel", .info)
    case "changed": return ("Gewijzigd", .warn)
    case "outdoor": return ("Buiten", .neutral)
    case "gym": return ("Sportschool", .info)
    case "live": return ("Bezig", .warn)
    default: return ("Concept", .neutral)
    }
}

/// Uur van het dagdeel als tekst ("18:00").
func hourText(_ h: Int?) -> String {
    guard let h else { return "" }
    return String(format: "%02d:00", h)
}

/// Getal met duizendtallen en hooguit één decimaal, op z'n Nederlands.
func kgText(_ n: Double) -> String { AxisFormat.number(n, decimals: 1) }
func intText(_ n: Int) -> String { AxisFormat.number(Double(n), decimals: 0) }

/// Vandaag als yyyy-MM-dd (lokale tijd), voor het invoeren van een gewicht.
func todayISO() -> String { LiveHealth.todayKey() }
