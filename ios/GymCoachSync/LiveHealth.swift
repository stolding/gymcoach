import Foundation
import HealthKit

/// Eten en stappen van vandaag, rechtstreeks uit Apple Health op deze iPhone. Zo is Vandaag altijd bij, ook als de server nog niet gesynchroniseerd is.
struct LiveValues: Codable, Equatable {
    /// Dag in lokale tijd, yyyy-MM-dd. Waarden van gisteren tellen niet.
    var day: String
    var kcal: Int?
    var protein: Int?
    var carbs: Int?
    var fat: Int?
    var steps: Int?
    var at: Date
}

@MainActor
final class LiveHealth: ObservableObject {
    static let shared = LiveHealth()
    @Published private(set) var values: LiveValues?

    private let cacheKey = "liveHealth"
    private var observing = false
    private var refreshing = false

    init() {
        if let data = UserDefaults.standard.data(forKey: cacheKey), let v = try? JSONDecoder().decode(LiveValues.self, from: data) {
            values = v
        }
    }

    /// Waarden van vandaag, of nil als ze van een andere dag zijn.
    var today: LiveValues? {
        guard let v = values, v.day == Self.todayKey() else { return nil }
        return v
    }

    nonisolated static func todayKey(_ date: Date = Date()) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    /// Leest de dagtotalen opnieuw en werkt de widgets bij. Als Health op slot zit (toestel vergrendeld) blijft de vorige stand staan.
    func refresh() async {
        guard HKHealthStore.isHealthDataAvailable(), !refreshing else { return }
        refreshing = true
        defer { refreshing = false }
        let source = UserDefaults.standard.string(forKey: "foodSource")
        async let kcal = todaySum(.dietaryEnergyConsumed, .kilocalorie(), source: source)
        async let protein = todaySum(.dietaryProtein, .gram(), source: source)
        async let carbs = todaySum(.dietaryCarbohydrates, .gram(), source: source)
        async let fat = todaySum(.dietaryFatTotal, .gram(), source: source)
        async let steps = todaySum(.stepCount, .count(), source: nil)
        let k = await kcal, p = await protein, c = await carbs, f = await fat, st = await steps
        // niets gelezen (geen toegang of vergrendeld): niets overschrijven
        if k == nil && p == nil && st == nil { return }
        let next = LiveValues(day: Self.todayKey(), kcal: k.map { Int($0.rounded()) }, protein: p.map { Int($0.rounded()) },
                              carbs: c.map { Int($0.rounded()) }, fat: f.map { Int($0.rounded()) },
                              steps: st.map { Int($0.rounded()) }, at: Date())
        values = next
        if let data = try? JSONEncoder().encode(next) { UserDefaults.standard.set(data, forKey: cacheKey) }
        if let snap = PhoneModel.shared.snapshot {
            WidgetBridge.publish(snap, live: next)
            Notifier.check(snap, live: next)
        }
    }

    /// Bij elke nieuwe stap of maaltijd bijwerken: in de app meteen, op de achtergrond als iOS de app wekt (background delivery).
    func startObserving() {
        guard !observing, HKHealthStore.isHealthDataAvailable() else { return }
        observing = true
        let store = SyncModel.shared.store
        for id in [HKQuantityTypeIdentifier.stepCount, .dietaryEnergyConsumed, .dietaryProtein] {
            store.execute(HKBridge.observer(HKQuantityType(id)) {
                await LiveHealth.shared.refresh()
                await SyncModel.shared.autoSync(minGap: 900)
            })
        }
    }

    /// Som van vandaag. Voor eten één bron (dezelfde app als bij de sync), zodat twee apps hetzelfde eten niet dubbel tellen.
    private func todaySum(_ id: HKQuantityTypeIdentifier, _ unit: HKUnit, source: String?) async -> Double? {
        let store = SyncModel.shared.store
        let start = Calendar.current.startOfDay(for: Date())
        let pred = HKQuery.predicateForSamples(withStart: start, end: nil)
        let type = HKQuantityType(id)
        let food = id != .stepCount
        let options: HKStatisticsOptions = food ? [.cumulativeSum, .separateBySource] : [.cumulativeSum]
        let descriptor = HKStatisticsQueryDescriptor(predicate: .quantitySample(type: type, predicate: pred), options: options)
        let result: HKStatistics?
        do {
            result = try await descriptor.result(for: store)
        } catch let e as HKError where e.code == .errorNoData {
            return 0
        } catch {
            return nil
        }
        guard let stats = result else { return 0 }
        if food, let sources = stats.sources, !sources.isEmpty {
            if let source, let hit = sources.first(where: { $0.bundleIdentifier == source }) {
                return stats.sumQuantity(for: hit)?.doubleValue(for: unit) ?? 0
            }
            // onbekende bron: de app met het meeste vandaag
            return sources.compactMap { stats.sumQuantity(for: $0)?.doubleValue(for: unit) }.max() ?? 0
        }
        return stats.sumQuantity()?.doubleValue(for: unit) ?? 0
    }
}

/// HealthKit roept zijn afhandelingen aan op een eigen thread. Deze helpers maken die afhandelingen buiten de main actor,
/// zodat iOS de app niet stopt omdat code "op de verkeerde thread" draait; het werk zelf gaat met await naar de main actor.
enum HKBridge {
    static func observer(_ type: HKSampleType, _ work: @escaping @Sendable () async -> Void) -> HKObserverQuery {
        HKObserverQuery(sampleType: type, predicate: nil) { _, completion, error in
            if error != nil {
                completion()
                return
            }
            Task {
                await work()
                completion()
            }
        }
    }

    static func enableDelivery(_ store: HKHealthStore, _ type: HKObjectType, _ frequency: HKUpdateFrequency) {
        store.enableBackgroundDelivery(for: type, frequency: frequency) { _, _ in }
    }
}
