import SwiftUI

/// Hoofdscherm: tijdens een sessie de meting (en een tweede pagina met pauze en stop), anders uitleg.
struct WatchRoot: View {
    @EnvironmentObject var m: WorkoutManager

    var body: some View {
        if m.active {
            TabView {
                MetricsView()
                ControlsView()
            }
            .tabViewStyle(.verticalPage)
        } else {
            IdleView()
        }
    }
}

/// Tijd, hartslag en actieve energie.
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

/// Geen sessie: uitleg, of de bevestiging dat de vorige is bewaard.
struct IdleView: View {
    @EnvironmentObject var m: WorkoutManager

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                if m.saved {
                    Label("Opgeslagen in Apple Health", systemImage: "checkmark.circle.fill").foregroundStyle(.green)
                }
                Text("Start de sessie op je iPhone in GymCoach Sync. Deze app gaat dan vanzelf meten.")
                    .font(.footnote)
                Button { Task { await m.startHere() } } label: {
                    Label("Start hier", systemImage: "play.fill").frame(maxWidth: .infinity)
                }
                .tint(Color(red: 1, green: 0.48, blue: 0.18))
                if !m.error.isEmpty {
                    Text(m.error).font(.footnote).foregroundStyle(.red)
                }
            }
        }
    }
}
