import ActivityKit
import Foundation

/// Live Activity van een lopende sessie (vergrendelscherm en Dynamic Island): tijd, hartslag, energie en wat er loopt.
/// Gedeeld door de app (die hem start en bijwerkt) en de widget-extensie (die hem tekent).
struct GymActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var heartRate: Int?
        var kcal: Int
        /// "Leg press · set 2 van 3", "3,42 km" of leeg.
        var line: String
        var paused: Bool
        /// Start van de klok zonder pauzes (nu min de verstreken tijd), en de verstreken seconden voor als hij gepauzeerd is.
        var timerStart: Date
        var elapsed: Int
    }

    var name: String
}
