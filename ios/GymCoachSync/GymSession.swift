import ActivityKit
import Foundation
import HealthKit
import SwiftUI

/// Sportschoolsessie op de iPhone. Start sessie zet de GymCoach-app op de Apple Watch aan (startWatchApp);
/// de Watch meet (HKWorkoutSession) en spiegelt de sessie naar de iPhone. Hartslag en energie stuurt de Watch zelf mee
/// (sendToRemoteWorkoutSession; een live-builder op de iPhone bestaat pas vanaf iOS 26), de tijd houdt de iPhone bij.
/// De Watch bewaart de workout in Apple Health met de sleutel van de geplande sessie (GCPlanKey); de gewone sync stuurt hem naar de server.
/// Zonder Watch houdt de iPhone alleen de tijd bij en bewaart hij zelf een workout (zonder hartslag-meting tijdens de sessie).
@MainActor
final class GymSession: NSObject, ObservableObject {
    static let shared = GymSession()
    /// Metadata op de workout in Apple Health (ook gebruikt door HealthSync en de Watch-app).
    nonisolated static let planKeyMeta = "GCPlanKey"
    nonisolated static let focusMeta = "GCFocus"

    enum Phase: Equatable { case idle, starting, running, paused, ending, finished }

    @Published var phase: Phase = .idle
    @Published var minimized = false
    @Published var key: String?
    @Published var name = ""
    @Published var focus: String?
    @Published var focusLabel = ""
    @Published var plannedMinutes = 60
    @Published var start: Date?
    @Published var heartRate: Double?
    @Published var avgHeartRate: Double?
    @Published var maxHeartRate: Double?
    @Published var activeKcal: Double = 0
    /// "gym" of de soort buiten ("wandelen" …), zoals de Watch die meldt.
    @Published var kind = "gym"
    @Published var distanceKm: Double?
    /// Wat er op de Watch loopt: "Leg press · set 2 van 3".
    @Published var exerciseLine = ""
    /// true: de Apple Watch meet; false: alleen de tijd op de iPhone.
    @Published var watch = false
    /// Korte melding op het scherm (Watch start, verbinding kwijt …).
    @Published var note = ""

    private let store = HKHealthStore()
    private var session: HKWorkoutSession?
    private var pausedAt: Date?
    private var pausedTotal: TimeInterval = 0
    private var finalElapsed: TimeInterval?
    private var fallback: Task<Void, Never>?
    private var activity: Activity<GymActivityAttributes>?
    private var lastActivityUpdate = Date.distantPast

    var isActive: Bool { phase == .starting || phase == .running || phase == .paused || phase == .ending }

    /// Luistert naar een sessie die de Watch naar de iPhone spiegelt. Bij het starten van de app aanroepen,
    /// want iOS kan de app op de achtergrond wekken om de gespiegelde sessie af te leveren.
    func listen() {
        guard HKHealthStore.isHealthDataAvailable() else { return }
        store.workoutSessionMirroringStartHandler = { mirrored in
            Task { @MainActor in GymSession.shared.attach(mirrored) }
        }
    }

    /// Soort workout: cardio als dat de focus is, anders krachttraining; altijd binnen.
    static func configuration(focus: String?) -> HKWorkoutConfiguration {
        let c = HKWorkoutConfiguration()
        c.activityType = focus == "cardio" ? .mixedCardio : .traditionalStrengthTraining
        c.locationType = .indoor
        return c
    }

    /// Start sessie: de server weet dat hij loopt, de Watch-app start. Komt er binnen 12 seconden geen gespiegelde sessie, dan telt de iPhone alleen de tijd.
    func start(_ s: PhoneSession) async {
        guard !isActive else { minimized = false; return }
        reset()
        key = s.key
        name = s.name
        focus = s.focus
        focusLabel = s.focusLabel
        plannedMinutes = s.minutes ?? 60
        phase = .starting
        minimized = false
        note = "Apple Watch wordt gestart…"
        try? await PhoneClient.gymLive(key: s.key, action: "start")
        if await startWatch(Self.configuration(focus: s.focus)) {
            fallback = Task {
                try? await Task.sleep(nanoseconds: 12_000_000_000)
                if !Task.isCancelled { self.startLocal(reason: "Geen antwoord van de Apple Watch: de iPhone houdt de tijd bij.") }
            }
        } else {
            startLocal(reason: "Geen Apple Watch gevonden: de iPhone houdt de tijd bij.")
        }
    }

    /// Vraagt iOS de GymCoach-app op de Watch te starten met deze workout.
    private func startWatch(_ config: HKWorkoutConfiguration) async -> Bool {
        guard HKHealthStore.isHealthDataAvailable() else { return false }
        return await withCheckedContinuation { (cont: CheckedContinuation<Bool, Never>) in
            store.startWatchApp(with: config) { ok, _ in cont.resume(returning: ok) }
        }
    }

    /// Zonder Watch: alleen de klok op de iPhone.
    private func startLocal(reason: String) {
        guard phase == .starting else { return }
        watch = false
        start = Date()
        phase = .running
        note = reason
        startActivity()
    }

    // MARK: Live Activity

    /// Tijd en hartslag op het vergrendelscherm en in het Dynamic Island, zolang de sessie loopt.
    private func startActivity() {
        guard activity == nil, ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        let attrs = GymActivityAttributes(name: name.isEmpty ? "Training" : name)
        activity = try? Activity.request(attributes: attrs, content: ActivityContent(state: activityState(), staleDate: nil), pushType: nil)
        lastActivityUpdate = Date()
    }

    private func activityState() -> GymActivityAttributes.ContentState {
        let el = elapsed(at: Date())
        let line = !exerciseLine.isEmpty ? exerciseLine : distanceKm.map { String(format: "%.2f km", $0).replacingOccurrences(of: ".", with: ",") } ?? ""
        return .init(heartRate: heartRate.map { Int($0.rounded()) }, kcal: Int(activeKcal.rounded()), line: line,
                     paused: phase == .paused, timerStart: Date().addingTimeInterval(-el), elapsed: Int(el))
    }

    /// Bijwerken, hooguit eens per 10 seconden (iOS beperkt het aantal updates), behalve bij pauze of verder.
    private func updateActivity(force: Bool = false) {
        guard let activity, force || Date().timeIntervalSince(lastActivityUpdate) > 10 else { return }
        lastActivityUpdate = Date()
        let content = ActivityContent(state: activityState(), staleDate: nil)
        Task { await activity.update(content) }
    }

    private func endActivity() {
        guard let a = activity else { return }
        activity = nil
        let content = ActivityContent(state: activityState(), staleDate: nil)
        Task { await a.end(content, dismissalPolicy: .after(Date().addingTimeInterval(300))) }
    }

    /// De Watch spiegelt zijn sessie: vanaf nu komen tijd, hartslag en energie van de Watch.
    func attach(_ mirrored: HKWorkoutSession) {
        fallback?.cancel()
        fallback = nil
        if phase == .idle || phase == .finished {
            // de Watch startte zelf (zonder de knop hier): titel, soort en sleutel komen in het eerste bericht van de Watch
            reset()
            name = "Workout"
        }
        session = mirrored
        mirrored.delegate = self
        watch = true
        start = mirrored.startDate ?? start ?? Date()
        phase = mirrored.state == .paused ? .paused : .running
        if phase == .paused && pausedAt == nil { pausedAt = Date() }
        note = ""
        sendPlan()
        if key != nil { startActivity() } // gestart op de Watch: wacht op de titel die de Watch meestuurt
    }

    /// Stuurt de sleutel en de focus naar de Watch; die zet ze als metadata op de workout.
    private func sendPlan() {
        guard let session, let key else { return }
        var info: [String: String] = ["key": key]
        if let focus { info["focus"] = focus }
        guard let data = try? JSONSerialization.data(withJSONObject: info) else { return }
        Task { _ = try? await session.sendToRemoteWorkoutSession(data: data) }
    }

    /// Verstreken tijd zonder pauzes.
    func elapsed(at now: Date) -> TimeInterval {
        if let finalElapsed { return finalElapsed }
        guard let start else { return 0 }
        return max(0, (pausedAt ?? now).timeIntervalSince(start) - pausedTotal)
    }

    func pause() {
        if watch { session?.pause(); return }
        guard phase == .running else { return }
        pausedAt = Date()
        phase = .paused
        updateActivity(force: true)
    }

    func resume() {
        if watch { session?.resume(); return }
        if let p = pausedAt { pausedTotal += Date().timeIntervalSince(p) }
        pausedAt = nil
        phase = .running
        updateActivity(force: true)
    }

    /// Stop sessie: de Watch rondt af en bewaart de workout; zonder Watch bewaart de iPhone hem.
    func stop() {
        // tweede keer tijdens het opslaan: niet langer wachten op de Watch
        if phase == .ending { finish(at: Date()); return }
        if phase == .starting {
            fallback?.cancel()
            fallback = nil
            startLocal(reason: "")
        }
        if watch, let session {
            phase = .ending
            note = "De Watch bewaart de workout…"
            session.stopActivity(with: Date())
            // reageert de Watch niet, rond dan hier toch af (de Watch bewaart hem later zelf)
            Task {
                try? await Task.sleep(nanoseconds: 20_000_000_000)
                if self.phase == .ending { self.finish(at: Date()) }
            }
        } else {
            phase = .ending
            Task { await self.saveLocal() }
        }
    }

    /// Zonder Watch: zelf een workout in Apple Health zetten, met de sleutel van de sessie.
    private func saveLocal() async {
        let stop = Date()
        guard let start else { finish(at: stop); return }
        let pauses = pausedTotal + (pausedAt.map { stop.timeIntervalSince($0) } ?? 0)
        do {
            try await store.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [])
            let b = HKWorkoutBuilder(healthStore: store, configuration: Self.configuration(focus: focus), device: .local())
            try await b.beginCollection(at: start)
            try await b.addMetadata(metadata())
            try await b.endCollection(at: stop.addingTimeInterval(-pauses))
            _ = try await b.finishWorkout()
        } catch {
            note = "Niet bewaard in Apple Health: \(error.localizedDescription)"
        }
        finish(at: stop)
    }

    private func metadata() -> [String: Any] {
        var m: [String: Any] = [HKMetadataKeyIndoorWorkout: true]
        if let key { m[Self.planKeyMeta] = key }
        if let focus { m[Self.focusMeta] = focus }
        return m
    }

    /// Klaar: de server hoort dat de sessie niet meer loopt, en na een paar seconden een sync (de workout staat dan in Apple Health).
    private func finish(at date: Date) {
        guard phase != .finished else { return }
        finalElapsed = elapsed(at: date)
        endActivity()
        phase = .finished
        minimized = false
        session = nil
        if note.hasPrefix("De Watch") { note = "" }
        if let key { Task { try? await PhoneClient.gymLive(key: key, action: "stop") } }
        Task {
            try? await Task.sleep(nanoseconds: 8_000_000_000)
            await PhoneModel.shared.syncAndRefresh()
        }
    }

    /// Samenvatting gesloten: eventueel het cijfer naar de server, dan terug naar Vandaag.
    func close(rating: Int?, note text: String) async {
        if let key, let rating { try? await PhoneClient.gymLive(key: key, action: "rate", rating: rating, note: text) }
        reset()
        await PhoneModel.shared.refresh()
    }

    private func reset() {
        phase = .idle
        key = nil; name = ""; focus = nil; focusLabel = ""
        start = nil; heartRate = nil; avgHeartRate = nil; maxHeartRate = nil; activeKcal = 0
        watch = false; note = ""; kind = "gym"; distanceKm = nil; exerciseLine = ""
        pausedAt = nil; pausedTotal = 0; finalElapsed = nil
        session = nil
    }

    fileprivate func changed(_ state: HKWorkoutSessionState, _ date: Date) {
        switch state {
        case .running:
            if let p = pausedAt { pausedTotal += date.timeIntervalSince(p) }
            pausedAt = nil
            phase = .running
            updateActivity(force: true)
        case .paused:
            if pausedAt == nil { pausedAt = date }
            phase = .paused
            updateActivity(force: true)
        case .stopped:
            // de Watch bewaart nu de workout; komt "beëindigd" niet binnen 40 seconden, dan hier toch afronden
            phase = .ending
            note = "De Watch bewaart de workout…"
            Task {
                try? await Task.sleep(nanoseconds: 40_000_000_000)
                if self.phase == .ending { self.finish(at: Date()) }
            }
        case .ended:
            finish(at: date)
        default:
            break
        }
    }

    /// Van de Watch: eerst {"title", "kind", "key"}, daarna metingen {"hr", "avg", "max", "kcal", "km"}.
    fileprivate func received(_ data: [Data]) {
        for d in data {
            guard let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { continue }
            if let t = o["title"] as? String { name = t }
            if let k = o["kind"] as? String { kind = k }
            if let k = o["key"] as? String, key == nil { key = k }
            if let v = o["hr"] as? Double { heartRate = v }
            if let v = o["avg"] as? Double { avgHeartRate = v }
            if let v = o["max"] as? Double { maxHeartRate = v }
            if let v = o["kcal"] as? Double { activeKcal = v }
            if let v = o["km"] as? Double { distanceKm = v }
            if let v = o["ex"] as? String { exerciseLine = v }
        }
        if activity == nil && (phase == .running || phase == .paused) { startActivity() } else { updateActivity() }
    }
}

extension GymSession: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
        Task { @MainActor in GymSession.shared.changed(toState, date) }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        let text = error.localizedDescription
        Task { @MainActor in GymSession.shared.note = text }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didReceiveDataFromRemoteWorkoutSession data: [Data]) {
        Task { @MainActor in GymSession.shared.received(data) }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didDisconnectFromRemoteDeviceWithError error: Error?) {
        Task { @MainActor in
            let g = GymSession.shared
            if g.phase == .running || g.phase == .paused { g.note = "Verbinding met de Watch even kwijt; de Watch meet gewoon door." }
        }
    }
}

// MARK: schermen

/// Kaart op Vandaag voor een sportschoolsessie: geen oefeningen, wel de knop Start sessie.
struct GymTodayCard: View {
    let session: PhoneSession
    @ObservedObject private var gym = GymSession.shared

    var body: some View {
        let pill = sessionPill(session.state)
        PhoneCard {
            CardHead(text: session.hour.map { "Training vandaag · \(hourText($0))" } ?? "Training vandaag", pill: pill.0, tone: pill.1)
            HStack(spacing: 12) {
                Image(systemName: "dumbbell.fill")
                    .font(.title3)
                    .foregroundStyle(PhoneChrome.blue)
                    .frame(width: 44, height: 44)
                    .background(PhoneChrome.blue.opacity(0.18), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(session.name).font(.title3.weight(.semibold)).foregroundStyle(PhoneChrome.ink)
                    Text(meta).font(.subheadline).foregroundStyle(.secondary)
                }
            }
            Button {
                if gym.isActive || gym.phase == .finished { gym.minimized = false }
                else { Task { await gym.start(session) } }
            } label: {
                HStack(spacing: 8) {
                    Spacer()
                    Image(systemName: gym.isActive ? "waveform.path.ecg" : "play.fill")
                    Text(gym.isActive ? "Sessie openen" : "Start sessie").font(.headline)
                    Spacer()
                }
                .padding(.vertical, 14)
                .background(PhoneChrome.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .foregroundStyle(.black)
            }
            .buttonStyle(.plain)
            Label("Je Apple Watch meet hartslag en energie", systemImage: "applewatch")
                .font(.caption).foregroundStyle(.secondary)
        }
    }

    private var meta: String {
        var bits: [String] = []
        if let m = session.minutes { bits.append("\(m) min") }
        if !session.gymExercises.isEmpty { bits.append("\(session.gymExercises.count) oefeningen") }
        bits.append(session.focusLabel.isEmpty ? "geen focus" : session.focusLabel.lowercased())
        return bits.joined(separator: " · ")
    }
}

/// Volledig scherm tijdens en na de sessie: klok, hartslag, energie, pauze en stop; daarna samenvatting en cijfer.
struct GymLiveView: View {
    @ObservedObject private var gym = GymSession.shared
    @State private var rating: Int?
    @State private var noteText = ""
    @State private var saving = false

    var body: some View {
        ZStack {
            PhoneChrome.bg.ignoresSafeArea()
            ScrollView {
                VStack(spacing: 16) {
                    if gym.phase == .finished { summary } else { live }
                }
                .padding(16)
            }
        }
        .preferredColorScheme(.dark)
    }

    private var live: some View {
        VStack(spacing: 16) {
            HStack {
                Button { gym.minimized = true } label: {
                    Image(systemName: "chevron.down").font(.headline).frame(width: 44, height: 44)
                }
                .accessibilityLabel("Verbergen")
                Spacer()
                Label(gym.watch ? "Watch meet" : (gym.phase == .starting ? "Starten…" : "iPhone telt"), systemImage: gym.watch ? "applewatch" : "iphone")
                    .font(.caption.weight(.semibold))
                    .padding(.horizontal, 10).padding(.vertical, 5)
                    .background((gym.watch ? PhoneChrome.good : PhoneChrome.warn).opacity(0.18), in: Capsule())
                    .foregroundStyle(gym.watch ? PhoneChrome.good : PhoneChrome.warn)
            }
            Text(gym.focusLabel.isEmpty ? gym.name : "\(gym.name) · \(gym.focusLabel.lowercased())")
                .font(.subheadline).foregroundStyle(.secondary)
            if !gym.exerciseLine.isEmpty {
                Label(gym.exerciseLine, systemImage: "dumbbell.fill").font(.headline).foregroundStyle(PhoneChrome.ink)
            }
            TimelineView(.periodic(from: .now, by: 1)) { ctx in
                let t = gym.elapsed(at: ctx.date)
                VStack(spacing: 6) {
                    Text(clock(t))
                        .font(.system(size: 64, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(gym.phase == .paused ? Color.secondary : PhoneChrome.ink)
                    Text(gym.phase == .paused ? "gepauzeerd" : "van \(gym.plannedMinutes) min").font(.subheadline).foregroundStyle(.secondary)
                    ProgressView(value: min(1, t / Double(max(1, gym.plannedMinutes) * 60))).tint(PhoneChrome.blue)
                }
            }
            if gym.watch {
                HStack(spacing: 10) {
                    tile("Hartslag", gym.heartRate.map { "\(Int($0.rounded()))" } ?? "—", "bpm", PhoneChrome.bad)
                    if gym.kind == "gym" {
                        tile("Gemiddeld", gym.avgHeartRate.map { "\(Int($0.rounded()))" } ?? "—", gym.maxHeartRate.map { "max \(Int($0.rounded()))" } ?? "bpm", PhoneChrome.ink)
                    } else {
                        tile("Afstand", km(gym.distanceKm), "km", PhoneChrome.ink)
                    }
                    tile("Actief", "\(Int(gym.activeKcal.rounded()))", "kcal", PhoneChrome.ink)
                }
            }
            if !gym.note.isEmpty {
                Text(gym.note).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
            }
            HStack(spacing: 10) {
                Button { gym.phase == .paused ? gym.resume() : gym.pause() } label: {
                    Text(gym.phase == .paused ? "Verder" : "Pauze").font(.headline).frame(maxWidth: .infinity).padding(.vertical, 16)
                        .background(PhoneChrome.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .foregroundStyle(PhoneChrome.ink)
                }
                .buttonStyle(.plain)
                .disabled(gym.phase != .running && gym.phase != .paused)
                Button { gym.stop() } label: {
                    HStack {
                        Spacer()
                        if gym.phase == .ending { ProgressView().tint(.black) } else { Text("Stop sessie").font(.headline) }
                        Spacer()
                    }
                    .padding(.vertical, 16)
                    .background(PhoneChrome.accent, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .foregroundStyle(.black)
                }
                .buttonStyle(.plain)
                .disabled(gym.phase == .ending)
            }
            if gym.phase == .ending {
                Button("Niet wachten, sluiten") { gym.stop() }
                    .font(.footnote)
            } else {
                Text(gym.watch ? "Ook te stoppen op de Watch" : "Draag je je Apple Watch, start dan opnieuw voor hartslag")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
    }

    private var summary: some View {
        VStack(spacing: 16) {
            Image(systemName: "checkmark.circle.fill").font(.system(size: 56)).foregroundStyle(PhoneChrome.good).padding(.top, 24)
            Text("Sessie opgeslagen").font(.title2.weight(.bold)).foregroundStyle(PhoneChrome.ink)
            Text(gym.name).foregroundStyle(.secondary)
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
                tile("Duur", "\(Int((gym.elapsed(at: Date()) / 60).rounded())) min", "", PhoneChrome.ink)
                if gym.watch {
                    tile("Actieve energie", "\(Int(gym.activeKcal.rounded())) kcal", "", PhoneChrome.ink)
                    tile("Hartslag gem.", gym.avgHeartRate.map { "\(Int($0.rounded())) bpm" } ?? "—", "", PhoneChrome.ink)
                    tile("Hartslag max", gym.maxHeartRate.map { "\(Int($0.rounded())) bpm" } ?? "—", "", PhoneChrome.ink)
                    if gym.kind != "gym" { tile("Afstand", "\(km(gym.distanceKm)) km", "", PhoneChrome.ink) }
                }
            }
            Text(gym.kind == "gym" ? "Telt als training in je plan zodra Apple Health de workout heeft doorgegeven." : "Telt mee voor je weekdoel buiten zodra Apple Health de workout heeft doorgegeven.")
                .font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
            if !gym.note.isEmpty { Text(gym.note).font(.footnote).foregroundStyle(PhoneChrome.warn).multilineTextAlignment(.center) }
            if gym.kind == "gym" && gym.key != nil {
            PhoneCard {
                Text("Hoe ging het?").font(.headline).foregroundStyle(PhoneChrome.ink)
                HStack(spacing: 8) {
                    ForEach(1...5, id: \.self) { n in
                        Button { rating = n } label: {
                            Text("\(n)").font(.headline).frame(maxWidth: .infinity, minHeight: 44)
                                .background(rating == n ? PhoneChrome.accent : Color(white: 0.18), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                                .foregroundStyle(rating == n ? Color.black : PhoneChrome.ink)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(n) van 5")
                    }
                }
                TextField("Notitie (optioneel)", text: $noteText)
                    .textFieldStyle(.roundedBorder)
            }
            }
            Button {
                Task {
                    saving = true
                    await gym.close(rating: rating, note: noteText)
                    saving = false
                    rating = nil
                    noteText = ""
                }
            } label: {
                HStack {
                    Spacer()
                    if saving { ProgressView().tint(.black) } else { Text("Klaar").font(.headline) }
                    Spacer()
                }
                .padding(.vertical, 16)
                .background(PhoneChrome.accent, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .foregroundStyle(.black)
            }
            .buttonStyle(.plain)
            .disabled(saving)
        }
    }

    private func tile(_ label: String, _ value: String, _ sub: String, _ color: Color) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label).font(.caption).foregroundStyle(.secondary)
            Text(value).font(.title2.weight(.bold)).monospacedDigit().foregroundStyle(color).lineLimit(1).minimumScaleFactor(0.6)
            if !sub.isEmpty { Text(sub).font(.caption2).foregroundStyle(.secondary) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(PhoneChrome.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func km(_ v: Double?) -> String {
        guard let v else { return "—" }
        return String(format: "%.2f", v).replacingOccurrences(of: ".", with: ",")
    }

    private func clock(_ t: TimeInterval) -> String {
        let s = Int(t)
        return s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, (s / 60) % 60, s % 60) : String(format: "%02d:%02d", s / 60, s % 60)
    }
}

/// Eén regel over een sportschoolsessie: wat de Watch mat als hij gedaan is, anders de uitleg.
func gymSummary(_ s: PhoneSession) -> String {
    guard s.done else { return s.advice.isEmpty ? "Sportschool, zonder vaste oefeningen." : s.advice }
    var bits = ["Gedaan"]
    if let m = s.doneMinutes { bits.append("\(m) min") }
    if let a = s.doneHrAvg { bits.append(s.doneHrMax.map { "hartslag \(a) gem. · \($0) max" } ?? "hartslag \(a) gem.") }
    if let k = s.doneKcal { bits.append("\(k) kcal") }
    if let r = s.rating { bits.append("cijfer \(r)/5") }
    return bits.joined(separator: " · ")
}

/// Cijfer 1–5 achteraf, voor een sessie die je op de Watch zonder iPhone deed (of zonder cijfer afsloot).
struct GymRateRow: View {
    @EnvironmentObject var phone: PhoneModel
    let key: String
    @State private var busy = false

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Hoe ging het?").font(.subheadline.weight(.semibold)).foregroundStyle(PhoneChrome.ink)
            HStack(spacing: 8) {
                ForEach(1...5, id: \.self) { n in
                    Button {
                        Task {
                            busy = true
                            _ = await phone.act("Cijfer bewaard") { try await PhoneClient.gymLive(key: key, action: "rate", rating: n) }
                            busy = false
                        }
                    } label: {
                        Text("\(n)").font(.headline).frame(maxWidth: .infinity, minHeight: 44)
                            .background(Color(white: 0.18), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                            .foregroundStyle(PhoneChrome.ink)
                    }
                    .buttonStyle(.plain)
                    .disabled(busy)
                    .accessibilityLabel("\(n) van 5")
                }
            }
        }
    }
}

/// De oefeningen van een sportschoolsessie: "Leg press   3 × 10 · 60 kg". Afvinken gaat op de Watch.
struct GymExerciseList: View {
    let exercises: [PhoneGymExercise]

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(exercises.enumerated()), id: \.offset) { i, e in
                HStack(alignment: .firstTextBaseline) {
                    Text(e.title).font(.subheadline).lineLimit(1)
                    Spacer(minLength: 8)
                    Text(Self.summary(e)).font(.subheadline.monospacedDigit()).foregroundStyle(.secondary).lineLimit(1)
                }
                .padding(.vertical, 7)
                if i < exercises.count - 1 { Divider().overlay(Color.white.opacity(0.06)) }
            }
        }
    }

    static func summary(_ e: PhoneGymExercise) -> String {
        guard let first = e.sets.first else { return "" }
        let kg = e.sets.map(\.weight).max() ?? 0
        let w = kg > 0 ? "\(kg.formatted(.number.precision(.fractionLength(0...1)))) kg" : "eigen gewicht"
        return "\(e.sets.count) × \(first.reps) · \(w)" + (e.first ? " (start)" : "")
    }
}
