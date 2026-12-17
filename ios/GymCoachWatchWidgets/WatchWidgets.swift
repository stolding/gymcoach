import SwiftUI
import WidgetKit

// Complicatie en Smart Stack-widget van GymCoach op de Apple Watch: één tik opent de app op het startscherm
// (geplande sessies, Wandelen, Sportschool zonder plan).

struct LaunchEntry: TimelineEntry {
    let date: Date
}

struct LaunchProvider: TimelineProvider {
    func placeholder(in context: Context) -> LaunchEntry { LaunchEntry(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (LaunchEntry) -> Void) { completion(LaunchEntry(date: .now)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<LaunchEntry>) -> Void) {
        completion(Timeline(entries: [LaunchEntry(date: .now)], policy: .never))
    }
}

struct LaunchView: View {
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Label("GymCoach", systemImage: "dumbbell.fill").font(.headline).widgetAccentable()
                Text("Start een training").font(.caption)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        case .accessoryCorner:
            Image(systemName: "dumbbell.fill").font(.title3).widgetAccentable().widgetLabel("GymCoach")
        case .accessoryInline:
            Label("GymCoach", systemImage: "dumbbell.fill")
        default:
            ZStack {
                AccessoryWidgetBackground()
                Image(systemName: "dumbbell.fill").font(.title3).widgetAccentable()
            }
        }
    }
}

struct LaunchWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GymCoachLaunch", provider: LaunchProvider()) { _ in
            LaunchView().containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("GymCoach")
        .description("Start een training op je Watch.")
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryRectangular, .accessoryInline])
    }
}

@main
struct GymCoachWatchWidgets: WidgetBundle {
    var body: some Widget {
        LaunchWidget()
    }
}
