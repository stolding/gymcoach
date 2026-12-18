import Foundation
import WidgetKit

enum PhonePhase { case login, ready }

enum PhoneError: LocalizedError {
    case badURL, unauthorized, oldServer, decode
    case server(Int, String)
    var errorDescription: String? {
        switch self {
        case .badURL: return "Vul een geldig adres in voor het scherm. Voorbeeld: https://gymcoach.stolding.com"
        case .unauthorized: return "Log opnieuw in."
        case .oldServer: return "Deze GymCoach-server kent het scherm onderweg nog niet. Werk de server bij naar 2.13.1 of nieuwer."
        case .decode: return "Het antwoord van de server was niet te lezen."
        case let .server(_, msg): return msg
        }
    }
}

struct PhoneSnapshot: Codable {
    var version: String
    var name: String
    var today: String
    var iso: String
    var fetchedAt: String
    var week: PhoneWeek
    var tip: String
    var deload: Bool
    var recovery: PhoneRecovery?
    var muscleRecovery: PhoneMuscleRecovery?
    var steps: PhoneSteps
    var food: PhoneFood?
    var sessions: [PhoneSession]
    var nextKey: String?
    var goal: PhoneGoal?
    var tracks: [PhoneTrack]?
    var body: PhoneBody?
    var composition: PhoneComposition
    var recent: [PhoneRecent]
    var progress: [PhoneProgress]
    var records: [PhoneRecord]
    var weekPlan: PhoneWeekPlan
    var health: PhoneHealth?
    var score: PhoneHealthScore?
    // GymCoach 2.59 en nieuwer (apiLevel 2); een oudere server laat ze weg
    var apiLevel: Int?
    var todayKey: String?
    var days: [PhoneDay]?
    var workouts: [PhoneWorkoutRow]?
    var latest: PhoneLatest?
    var activities: [PhoneActivity]?
    var suspects: [PhoneSuspect]?
    var activityGoals: [PhoneActGoal]?
    var stepsStand: PhoneStepsStand?
    var foodAvg: PhoneFoodAvg?
    var goalSince: String?
    var deficits: [PhoneDeficit]?
    /// Alle sportschooloefeningen met de uitrusting van je sportschool, om er op de Watch een toe te voegen.
    var gymCatalog: [PhoneGymCatalogItem]?
}

/// Oefening uit de sportschoollijst, met het gewicht en de herhalingen van de vorige keer (of een startgewicht).
struct PhoneGymCatalogItem: Codable {
    var id: String
    var title: String
    var step: Double
    var weight: Double
    var reps: Int
    var first: Bool
}

struct PhoneDay: Codable, Identifiable {
    var d: Int
    var iso: String
    var label: String
    var day: Int
    var today: Bool
    var past: Bool
    var sessions: [PhoneDaySession]
    var canAdd: Bool
    var id: Int { d }
}

struct PhoneDaySession: Codable {
    var key: String
    var name: String
    var state: String
    var short: Bool
}

struct PhoneWorkoutRow: Codable, Identifiable {
    var id: String
    var date: String
    var day: String
    var title: String
    var minutes: Int?
    var volume: Int
    var kcal: Int?
    var hrAvg: Int?
    var exercises: Int?
    var records: Int
    var rated: Bool
    var fresh: Bool
}

struct PhoneLatest: Codable {
    var id: String
    var date: String
    var day: String
    var title: String
    var minutes: Int?
    var volume: Int?
    var volumePct: Int?
    var kcal: Int?
    var hrAvg: Int?
    var rated: Bool
}

struct PhoneActivity: Codable, Identifiable {
    var id: String
    var date: String
    var day: String
    var name: String
    var minutes: Int?
    var km: Double?
    var kcal: Int?
    var hrAvg: Int?
    var source: String
}

struct PhoneSuspect: Codable, Identifiable {
    var date: String
    var day: String
    var kg: Double?
    var ref: Double?
    var line: String
    var id: String { date }
}

struct PhoneActGoal: Codable, Identifiable {
    var id: String
    var name: String
    var times: Int
    var minutes: Int
    var doneTimes: Int
    var doneMinutes: Int
    var left: Int
    var leftMin: Int
    var finished: Bool
    var progress: Double
}

struct PhoneStepsStand: Codable {
    var goal: Int
    var avg: Int?
    var days: Int
    var hit: Int
}

struct PhoneFoodAvg: Codable {
    var days: Int
    var kcal: Int?
    var protein: Int?
}

struct PhoneDeficit: Codable, Identifiable {
    var key: String
    var name: String
    var sets: Double
    var id: String { key }
}

/// Rapport van één training (GET /api/phone/workout).
struct PhoneReport: Codable {
    var id: String
    var date: String
    var day: String
    var title: String
    var minutes: Int?
    var volume: Int?
    var kcal: Int?
    var hrAvg: Int?
    var hrMax: Int?
    var volumePct: Int?
    var compareNote: String
    var compare: [PhoneCompareRow]
    var exercises: [PhoneReportExercise]
    var scale: String
}

struct PhoneCompareRow: Codable {
    var label: String
    var unit: String
    var cur: Double?
    var ref: Double?
    var pct: Int?
    var tone: String
}

struct PhoneReportExercise: Codable, Identifiable {
    var key: String
    var name: String
    var muscle: String
    var summary: String
    var top: Double?
    var e1rm: Double?
    var delta: Double?
    var rating: Int?
    var id: String { key }
}

struct ShortOptions: Codable {
    var day: Int
    var suggested: [String]
    var options: [ShortOption]
}

struct ShortOption: Codable, Identifiable {
    var muscle: String
    var label: String
    var sets: Double
    var blocked: Bool?
    var id: String { muscle }
}

struct GuideDoc: Codable {
    var sections: [GuideSection]
}

struct GuideSection: Codable, Identifiable {
    var id: String
    var title: String
    var html: String
}

struct PhoneHealth: Codable {
    var text: String
    var at: String
    var blocks: [PhoneHealthBlock]?
}

struct PhoneHealthBlock: Codable {
    var type: String
    var text: String?
    var icon: String?
    var items: [String]?
    var columns: [String]?
    var kinds: [String]?
    var rows: [PhoneHealthRow]?
}

struct PhoneHealthRow: Codable {
    var cells: [String]
    var tone: String
}

struct PhoneHealthScore: Codable {
    var total: Double
    var delta: Double?
    var trend: String
    var since: String
    var categories: [PhoneHealthCat]
}

struct PhoneHealthCat: Codable, Identifiable {
    var id: String
    var label: String
    var score: Double
}

struct PhoneWeek: Codable {
    var done: Int
    var target: Int
    var planned: Int
    var minutes: Int
    var streak: Int
    var kcal: Int
    var volume: Int
    var volumeNote: String

    enum CodingKeys: String, CodingKey {
        case done, target, planned, minutes, streak, kcal, volume, volumeNote
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        done = try c.decode(Int.self, forKey: .done)
        target = try c.decode(Int.self, forKey: .target)
        planned = try c.decodeIfPresent(Int.self, forKey: .planned) ?? 0
        minutes = try c.decode(Int.self, forKey: .minutes)
        streak = try c.decode(Int.self, forKey: .streak)
        kcal = try c.decode(Int.self, forKey: .kcal)
        volume = try c.decode(Int.self, forKey: .volume)
        volumeNote = try c.decode(String.self, forKey: .volumeNote)
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(done, forKey: .done)
        try c.encode(target, forKey: .target)
        try c.encode(planned, forKey: .planned)
        try c.encode(minutes, forKey: .minutes)
        try c.encode(streak, forKey: .streak)
        try c.encode(kcal, forKey: .kcal)
        try c.encode(volume, forKey: .volume)
        try c.encode(volumeNote, forKey: .volumeNote)
    }
}

struct PhoneRecovery: Codable {
    var state: String
    var label: String
    var detail: String
    var note: String
}

struct PhoneMuscleNow: Codable, Identifiable {
    var key: String
    var name: String
    var pct: Double
    var id: String { key }
}

struct PhoneMuscleSeries: Codable {
    var key: String
    var points: [PhonePoint]
}

struct PhoneMuscleRecovery: Codable {
    var note: String
    var legend: String
    var empty: String?
    var fresh: Double
    var muscles: [PhoneMuscleNow]
    var series: [PhoneMuscleSeries]
    var scores: [PhoneScore]
    var figure: String
}

struct PhoneSteps: Codable {
    var today: Int?
    var goal: Int
}

struct PhoneFood: Codable {
    var kcal: Int?
    var target: Int?
    var protein: Int?
    var proteinTarget: Int?
    var carbs: Int?
    var fat: Int?
    var line: String
    var maintenance: Int?
    var rmr: Int?
    var tone: String?
}

struct PhoneSession: Codable, Identifiable {
    var key: String
    var name: String
    var minutes: Int?
    var when: String = ""
    var outdoor: Bool
    var advice: String
    var done: Bool
    var doneDate: String
    var onDevice: Bool
    var superset: Bool
    var exercises: [PhoneExercise]
    var shifts: [String] = []
    var weekday: Int?
    var hour: Int?
    var state: String?
    var short: Bool = false
    /// Sportschoolsessie: geen oefeningen; Start sessie zet de Apple Watch aan (zie GymSession.swift).
    var gym: Bool = false
    var focus: String?
    var focusLabel: String = ""
    var liveStart: String?
    var doneMinutes: Int?
    var doneKcal: Int?
    var doneHrAvg: Int?
    var doneHrMax: Int?
    var rating: Int?
    /// Buiten: de soort ("wandelen", "fietsen", "hardlopen" …), voor de Watch.
    var activity: String?
    /// Sportschool met oefeningen: per oefening de sets (voor de Watch), en hoeveel sets deze week al afgevinkt zijn.
    var gymExercises: [PhoneGymExercise] = []
    var doneSets: Int?
    var id: String { key }

    enum CodingKeys: String, CodingKey {
        case key, name, minutes, when, outdoor, advice, done, doneDate, onDevice, superset, exercises, shifts, weekday, hour, state, short
        case gym, focus, focusLabel, liveStart, doneMinutes, doneKcal, doneHrAvg, doneHrMax, rating, activity, gymExercises, doneSets
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        key = try c.decode(String.self, forKey: .key)
        name = try c.decode(String.self, forKey: .name)
        minutes = try c.decodeIfPresent(Int.self, forKey: .minutes)
        when = try c.decodeIfPresent(String.self, forKey: .when) ?? ""
        outdoor = try c.decode(Bool.self, forKey: .outdoor)
        advice = try c.decode(String.self, forKey: .advice)
        done = try c.decode(Bool.self, forKey: .done)
        doneDate = try c.decode(String.self, forKey: .doneDate)
        onDevice = try c.decode(Bool.self, forKey: .onDevice)
        superset = try c.decode(Bool.self, forKey: .superset)
        exercises = try c.decode([PhoneExercise].self, forKey: .exercises)
        shifts = try c.decodeIfPresent([String].self, forKey: .shifts) ?? []
        weekday = try c.decodeIfPresent(Int.self, forKey: .weekday)
        hour = try c.decodeIfPresent(Int.self, forKey: .hour)
        state = try c.decodeIfPresent(String.self, forKey: .state)
        short = try c.decodeIfPresent(Bool.self, forKey: .short) ?? false
        gym = try c.decodeIfPresent(Bool.self, forKey: .gym) ?? false
        focus = try c.decodeIfPresent(String.self, forKey: .focus)
        focusLabel = try c.decodeIfPresent(String.self, forKey: .focusLabel) ?? ""
        liveStart = try c.decodeIfPresent(String.self, forKey: .liveStart)
        doneMinutes = try c.decodeIfPresent(Int.self, forKey: .doneMinutes)
        doneKcal = try c.decodeIfPresent(Int.self, forKey: .doneKcal)
        doneHrAvg = try c.decodeIfPresent(Int.self, forKey: .doneHrAvg)
        doneHrMax = try c.decodeIfPresent(Int.self, forKey: .doneHrMax)
        rating = try c.decodeIfPresent(Int.self, forKey: .rating)
        activity = try c.decodeIfPresent(String.self, forKey: .activity)
        gymExercises = try c.decodeIfPresent([PhoneGymExercise].self, forKey: .gymExercises) ?? []
        doneSets = try c.decodeIfPresent(Int.self, forKey: .doneSets)
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(key, forKey: .key)
        try c.encode(name, forKey: .name)
        try c.encodeIfPresent(minutes, forKey: .minutes)
        try c.encode(when, forKey: .when)
        try c.encode(outdoor, forKey: .outdoor)
        try c.encode(advice, forKey: .advice)
        try c.encode(done, forKey: .done)
        try c.encode(doneDate, forKey: .doneDate)
        try c.encode(onDevice, forKey: .onDevice)
        try c.encode(superset, forKey: .superset)
        try c.encode(exercises, forKey: .exercises)
        try c.encode(shifts, forKey: .shifts)
        try c.encodeIfPresent(weekday, forKey: .weekday)
        try c.encodeIfPresent(hour, forKey: .hour)
        try c.encodeIfPresent(state, forKey: .state)
        try c.encode(short, forKey: .short)
        try c.encode(gym, forKey: .gym)
        try c.encodeIfPresent(focus, forKey: .focus)
        try c.encode(focusLabel, forKey: .focusLabel)
        try c.encodeIfPresent(liveStart, forKey: .liveStart)
        try c.encodeIfPresent(doneMinutes, forKey: .doneMinutes)
        try c.encodeIfPresent(doneKcal, forKey: .doneKcal)
        try c.encodeIfPresent(doneHrAvg, forKey: .doneHrAvg)
        try c.encodeIfPresent(doneHrMax, forKey: .doneHrMax)
        try c.encodeIfPresent(rating, forKey: .rating)
        try c.encodeIfPresent(activity, forKey: .activity)
        try c.encode(gymExercises, forKey: .gymExercises)
        try c.encodeIfPresent(doneSets, forKey: .doneSets)
    }
}

/// Oefening van een sportschoolsessie (sets met gewicht en rust; stap in kilo's van de uitrusting).
struct PhoneGymExercise: Codable {
    var id: String
    var title: String
    var step: Double
    var lo: Int?
    var hi: Int?
    var first: Bool
    var sets: [PhoneGymSet]
}

struct PhoneGymSet: Codable {
    var reps: Int
    var weight: Double
    var rest: Int
}

struct PhoneExercise: Codable {
    var title: String
    var muscle: String
    var note: String
    var summary: String
    var sets: [PhoneSet]
    var index: Int
}

struct PhoneSet: Codable {
    var text: String
    var rest: Int?
}

struct PhoneGoal: Codable {
    var lines: [String]
    var pace: String
    var paceState: String
}

struct PhoneTrack: Codable {
    var name: String
    var unit: String
    var note: String
    var start: Double?
    var now: Double?
    var target: Double?
    var state: String
    var pace: String
    var place: String
    /// Dag van de laatste meting ("di 1 dec"), voor gewicht en spiermassa.
    var when: String?
    var line: [PhonePoint]?
    var points: [PhonePoint]?
}

struct PhoneBody: Codable {
    var kg: Double?
    var date: String
    var muscle: Double?
    var muscleDate: String
    var fat: Double?
    var slope: Double?
    var slopeNote: String
    var spark: [Double]
}

struct PhoneComposition: Codable {
    var measured: String
    var metrics: [PhoneMetric]
    var marks: [PhoneMark]
    var legend: [PhoneLegend]
}

struct PhoneMetric: Codable, Identifiable {
    var key: String
    var label: String
    var unit: String
    var value: Double
    var delta: Double?
    var since: String
    var better: Bool?
    var zone: String
    var note: String
    var bands: [PhoneBand]
    var points: [PhonePoint]
    var id: String { key }
}

struct PhonePoint: Codable {
    var d: String
    var y: Double
}

struct PhoneBand: Codable {
    var from: Double
    var to: Double
    var cls: String
}

struct PhoneMark: Codable {
    var d: String
    var kind: String
}

struct PhoneLegend: Codable, Identifiable {
    var kind: String
    var label: String
    var color: String
    var id: String { kind }
}

struct PhoneBalanceCell: Codable {
    var pct: Int
    var role: String
}

struct PhoneBalanceHit: Codable {
    var block: Int
    var role: String
}

struct PhoneBalanceRow: Codable, Identifiable {
    var name: String
    var cells: [PhoneBalanceCell]
    var blocks: [Int]?
    var hits: [PhoneBalanceHit]?
    var id: String { name }
}

struct PhoneBalance: Codable {
    var days: [String]
    var rows: [PhoneBalanceRow]
    var mode: String?
}

struct PhoneWeekPlan: Codable {
    var week: Int
    var goal: String
    var focus: [String]
    var figure: String
    var sessions: Int
    var avgMinutes: Int
    var sets: Int
    var exercises: Int
    var volume: Int
    var heavier: Int
    var scores: [PhoneScore]
    var muscles: [PhoneMuscle]
    var balance: PhoneBalance?

    enum CodingKeys: String, CodingKey {
        case week, goal, focus, figure, sessions, avgMinutes, sets, exercises, volume, heavier, scores, muscles, balance
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        week = try c.decode(Int.self, forKey: .week)
        goal = try c.decode(String.self, forKey: .goal)
        focus = try c.decode([String].self, forKey: .focus)
        figure = try c.decode(String.self, forKey: .figure)
        sessions = try c.decode(Int.self, forKey: .sessions)
        avgMinutes = try c.decode(Int.self, forKey: .avgMinutes)
        sets = try c.decode(Int.self, forKey: .sets)
        exercises = try c.decode(Int.self, forKey: .exercises)
        volume = try c.decode(Int.self, forKey: .volume)
        heavier = try c.decode(Int.self, forKey: .heavier)
        scores = try c.decode([PhoneScore].self, forKey: .scores)
        muscles = try c.decode([PhoneMuscle].self, forKey: .muscles)
        balance = try c.decodeIfPresent(PhoneBalance.self, forKey: .balance)
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(week, forKey: .week)
        try c.encode(goal, forKey: .goal)
        try c.encode(focus, forKey: .focus)
        try c.encode(figure, forKey: .figure)
        try c.encode(sessions, forKey: .sessions)
        try c.encode(avgMinutes, forKey: .avgMinutes)
        try c.encode(sets, forKey: .sets)
        try c.encode(exercises, forKey: .exercises)
        try c.encode(volume, forKey: .volume)
        try c.encode(heavier, forKey: .heavier)
        try c.encode(scores, forKey: .scores)
        try c.encode(muscles, forKey: .muscles)
        try c.encodeIfPresent(balance, forKey: .balance)
    }
}

struct PhoneScore: Codable, Identifiable {
    var key: String
    var value: Double
    var id: String { key }
}

struct PhoneMuscle: Codable {
    var name: String
    var value: Double
    var share: Double
}

struct PhoneRecent: Codable {
    var date: String
    var title: String
    var minutes: Int?
}

struct PhoneProgress: Codable {
    var name: String
    var e1rm: Double
    var delta: Double
    var spark: [Double]
}

struct PhoneRecord: Codable {
    var name: String
    var date: String
    var e1rm: Double
}

enum GymServer {
    static let defaultsKey = "phoneServerURL"
    static let defaultAddress = "https://gymcoach.stolding.com"

    static func storedAddress() -> String {
        UserDefaults.standard.string(forKey: defaultsKey) ?? defaultAddress
    }

    static func baseURL() throws -> URL {
        var s = storedAddress().trimmingCharacters(in: .whitespacesAndNewlines)
        if s.isEmpty { throw PhoneError.badURL }
        if !s.lowercased().hasPrefix("http") { s = "https://" + s }
        while s.hasSuffix("/") { s.removeLast() }
        guard let url = URL(string: s), let host = url.host, !host.isEmpty else { throw PhoneError.badURL }
        return url
    }

    static func url(_ path: String) throws -> URL {
        try baseURL().appending(path: path)
    }
}

enum PhoneClient {
    static func login(username: String, password: String) async throws {
        let body = try JSONSerialization.data(withJSONObject: ["username": username, "password": password])
        let (data, http) = try await send(try request("api/auth/login", method: "POST", body: body))
        guard http.statusCode == 200 else { throw PhoneError.server(http.statusCode, message(data) ?? "Inloggen mislukt.") }
    }

    static func logout() async {
        if let req = try? request("api/auth/logout", method: "POST") {
            _ = try? await URLSession.shared.data(for: req)
        }
        guard let host = try? GymServer.baseURL().host else { return }
        let store = HTTPCookieStorage.shared
        for cookie in store.cookies ?? [] where cookie.domain.contains(host) || host.hasSuffix(cookie.domain.trimmingCharacters(in: CharacterSet(charactersIn: "."))) {
            store.deleteCookie(cookie)
        }
    }

    static func fetchGuide() async throws -> [GuideSection] {
        let data = try await call("api/guide")
        do { return try JSONDecoder().decode(GuideDoc.self, from: data).sections }
        catch { throw PhoneError.decode }
    }

    static func fetchPhone() async throws -> PhoneSnapshot {
        let data = try await call("api/phone")
        do {
            let snap = try JSONDecoder().decode(PhoneSnapshot.self, from: data)
            WidgetBridge.save(data)
            return snap
        } catch { throw PhoneError.decode }
    }

    /// Rapport van één training, met de beoordeling per oefening.
    static func fetchReport(_ id: String) async throws -> PhoneReport {
        let data = try await call("api/phone/workout", query: [URLQueryItem(name: "id", value: id)])
        do { return try JSONDecoder().decode(PhoneReport.self, from: data) }
        catch { throw PhoneError.decode }
    }

    /// Beoordeling 1 (eenvoudig) tot 5 (zwaar), zoals op de computer. Bepaalt het gewicht van de volgende keer.
    static func rate(workout: String, exercise: String, rating: Int) async throws {
        _ = try await call("api/workout/rating", method: "POST", json: ["id": workout, "exercise": exercise, "rating": rating])
    }

    /// Sportschoolsessie: start, stop of na afloop een cijfer 1–5 met notitie (POST /api/plan/gym-live).
    static func gymLive(key: String, action: String, rating: Int? = nil, note: String = "") async throws {
        var body: [String: Any] = ["key": key, "action": action]
        if let rating { body["rating"] = rating; body["note"] = note }
        _ = try await call("api/plan/gym-live", method: "POST", json: body)
    }

    /// Zet een training op de Gym Monster. Geeft de naam van het programma terug.
    static func push(_ sessionKey: String) async throws -> String {
        let data = try await call("api/plan/push", method: "POST", json: ["sessionKey": sessionKey, "dryRun": false], timeout: 60)
        let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        return ((root?["plan"] as? [String: Any])?["name"] as? String) ?? ""
    }

    static func shortOptions(day: Int) async throws -> ShortOptions {
        let data = try await call("api/plan/short-options", query: [URLQueryItem(name: "day", value: String(day))])
        do { return try JSONDecoder().decode(ShortOptions.self, from: data) }
        catch { throw PhoneError.decode }
    }

    /// Voegt een korte training toe. Geeft de spiergroepen terug waarvoor geen oefening te vinden was.
    static func addShort(day: Int, muscles: [String], minutes: Int) async throws -> [String] {
        let data = try await call("api/plan/short", method: "POST", json: ["day": day, "muscles": muscles, "minutes": minutes], timeout: 30)
        let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        return (root?["missing"] as? [String]) ?? []
    }

    static func addWeight(date: String, kg: Double, fat: Double?) async throws {
        var body: [String: Any] = ["date": date, "kg": kg]
        if let fat { body["fat"] = fat }
        _ = try await call("api/bodyweight", method: "POST", json: body)
    }

    static func deleteWeight(date: String) async throws {
        _ = try await call("api/bodyweight", method: "DELETE", query: [URLQueryItem(name: "date", value: date)])
    }

    static func keepWeight(date: String) async throws {
        _ = try await call("api/bodyweight/keep", method: "POST", json: ["date": date, "keep": true])
    }

    /// Koppelsleutel voor Apple Health van dit account, voor deze app (naast die van Health Auto Export).
    static func createHealthLink() async throws -> (token: String, url: String) {
        let data = try await call("api/phone/health-link", method: "POST", json: [:])
        let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        guard let token = root?["token"] as? String, !token.isEmpty else { throw PhoneError.decode }
        return (token, root?["url"] as? String ?? "")
    }

    static func deleteHealthLink() async {
        _ = try? await call("api/phone/health-link", method: "DELETE")
    }

    // MARK: verzoeken

    private static func call(_ path: String, method: String = "GET", query: [URLQueryItem] = [], json: [String: Any]? = nil, timeout: TimeInterval = 10) async throws -> Data {
        let body = try json.map { try JSONSerialization.data(withJSONObject: $0) }
        var req = try request(path, method: method, body: body, query: query)
        req.timeoutInterval = timeout
        let (data, http) = try await send(req)
        if http.statusCode == 401 { throw PhoneError.unauthorized }
        if http.statusCode == 404 && message(data) == nil { throw PhoneError.oldServer }
        guard http.statusCode == 200 else { throw PhoneError.server(http.statusCode, message(data) ?? "HTTP \(http.statusCode)") }
        return data
    }

    private static func request(_ path: String, method: String = "GET", body: Data? = nil, query: [URLQueryItem] = []) throws -> URLRequest {
        var url = try GymServer.url(path)
        if !query.isEmpty { url = url.appending(queryItems: query) }
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.timeoutInterval = 10
        req.setValue(Locale.preferredLanguages.prefix(4).joined(separator: ","), forHTTPHeaderField: "Accept-Language")
        if let body {
            req.httpBody = body
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        return req
    }

    private static func send(_ req: URLRequest) async throws -> (Data, HTTPURLResponse) {
        let (data, resp) = try await URLSession.shared.data(for: req)
        guard let http = resp as? HTTPURLResponse else { throw PhoneError.decode }
        return (data, http)
    }

    private static func message(_ data: Data) -> String? {
        (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error"] as? String
    }
}

@MainActor
final class PhoneModel: ObservableObject {
    static let shared = PhoneModel()
    @Published var serverURL: String = GymServer.storedAddress() {
        didSet { UserDefaults.standard.set(serverURL, forKey: GymServer.defaultsKey) }
    }
    @Published var phase: PhonePhase = .login
    @Published var snapshot: PhoneSnapshot?
    @Published var stale = false
    @Published var busy = false
    @Published var error = ""
    /// Korte melding onderaan het scherm na een actie (gezet op toestel, gewicht bewaard …).
    @Published var toast = ""
    @Published var lastRefresh: Date?
    @Published var username: String = UserDefaults.standard.string(forKey: "phoneUser") ?? "" {
        didSet { UserDefaults.standard.set(username, forKey: "phoneUser") }
    }

    private var cacheURL: URL {
        FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("gymcoach-phone.json")
    }

    func loadCache() {
        if let data = try? Data(contentsOf: cacheURL), let snap = try? JSONDecoder().decode(PhoneSnapshot.self, from: data) {
            snapshot = snap
            WidgetBridge.publish(snap, live: LiveHealth.shared.values)
        }
    }

    func bootstrap() async {
        loadCache()
        await refresh()
    }

    /// Haalt het scherm opnieuw op. Bij openen alleen als het langer dan een halve minuut geleden is (quick = true).
    func refresh(quick: Bool = false) async {
        if quick, let last = lastRefresh, Date().timeIntervalSince(last) < 30 { return }
        do {
            let snap = try await PhoneClient.fetchPhone()
            snapshot = snap
            lastRefresh = Date()
            WatchLink.shared.update(snap)
            WidgetBridge.publish(snap, live: LiveHealth.shared.values)
            Notifier.check(snap, live: LiveHealth.shared.values)
            stale = false
            phase = .ready
            error = ""
            try? JSONEncoder().encode(snap).write(to: cacheURL, options: .atomic)
        } catch PhoneError.unauthorized {
            phase = .login
            stale = false
        } catch PhoneError.oldServer {
            phase = .login
            stale = false
            error = PhoneError.oldServer.localizedDescription
        } catch {
            if snapshot != nil {
                stale = true
                phase = .ready
            } else {
                phase = .login
                self.error = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
            }
        }
    }

    func login(password: String) async {
        busy = true
        error = ""
        defer { busy = false }
        do {
            try await PhoneClient.login(username: username.trimmingCharacters(in: .whitespacesAndNewlines), password: password)
            await refresh()
            if phase != .ready && error.isEmpty {
                error = "Inloggen lukte, maar het scherm kon niet laden."
            }
            if phase == .ready { await linkHealth() }
        } catch {
            self.error = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }

    /// Na het inloggen: Apple Health koppelen aan dit account. Toegang vragen, sleutel maken, historie op de achtergrond.
    func linkHealth(force: Bool = false) async {
        let sync = SyncModel.shared
        if sync.isConfigured && !force { return }
        guard snapshot?.apiLevel ?? 0 >= 2 else { return }
        do {
            let link = try await PhoneClient.createHealthLink()
            sync.token = link.token
            sync.linkedToAccount = true
            try? await sync.requestAccess()
            await Notifier.requestAccess()
            sync.startBackgroundDelivery()
            Task { await sync.sync(full: sync.lastSync == nil, quiet: true) }
        } catch {
            sync.message = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }

    func logout() async {
        if SyncModel.shared.linkedToAccount {
            await PhoneClient.deleteHealthLink()
            SyncModel.shared.token = ""
            SyncModel.shared.linkedToAccount = false
        }
        await PhoneClient.logout()
        snapshot = nil
        stale = false
        phase = .login
        error = ""
        try? FileManager.default.removeItem(at: cacheURL)
        WidgetBridge.clear()
    }

    // MARK: acties vanaf de iPhone

    /// Voert een actie uit, toont de melding en laadt daarna het scherm opnieuw.
    func act(_ done: String, _ work: () async throws -> Void) async -> Bool {
        do {
            try await work()
            toast = done
            await refresh()
            return true
        } catch {
            toast = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
            return false
        }
    }

    func push(_ key: String) async -> Bool {
        var name = ""
        let ok = await act("") { name = try await PhoneClient.push(key) }
        if ok { toast = name.isEmpty ? "Staat op je Gym Monster" : "\(name) staat op je Gym Monster" }
        return ok
    }

    func deleteWeight(_ date: String) async {
        _ = await act("Meting verwijderd") { try await PhoneClient.deleteWeight(date: date) }
    }

    func keepWeight(_ date: String) async {
        _ = await act("Meting telt weer mee") { try await PhoneClient.keepWeight(date: date) }
    }

    func addWeight(date: String, kg: Double, fat: Double?) async -> Bool {
        await act("Gewicht bewaard") { try await PhoneClient.addWeight(date: date, kg: kg, fat: fat) }
    }

    func addShort(day: Int, muscles: [String], minutes: Int) async -> Bool {
        var missing: [String] = []
        let ok = await act("Korte training toegevoegd") { missing = try await PhoneClient.addShort(day: day, muscles: muscles, minutes: minutes) }
        if ok && !missing.isEmpty { toast = "Toegevoegd. Geen oefening gevonden voor: \(missing.joined(separator: ", "))" }
        return ok
    }

    /// Naar de server en de Gym Monster: ververs na een sync, zodat het rapport en de widgets meteen kloppen.
    func syncAndRefresh() async {
        await LiveHealth.shared.refresh()
        await SyncModel.shared.sync(full: false, quiet: true)
        await refresh()
    }
}

/// Samenvatting voor de widgets, in de App Group. Combineert het laatste scherm met wat Apple Health nu zegt (eten en stappen).
enum WidgetBridge {
    static let group = "group.com.stolding.gymcoachsync"
    static let filename = "widget.json"
    static let defaultsKey = "widget"

    static func publish(_ snap: PhoneSnapshot, live: LiveValues?) {
        let iso = snap.iso
        let fresh = live.flatMap { $0.day == LiveHealth.todayKey() ? $0 : nil }
        var p: [String: Any] = ["v": 2, "iso": iso, "dateLabel": snap.today, "week": snap.weekPlan.week]
        // eten en stappen: live uit Apple Health als die van vandaag zijn, anders wat de server weet
        let kcal = fresh?.kcal ?? snap.food?.kcal
        let protein = fresh?.protein ?? snap.food?.protein
        let steps = fresh?.steps ?? snap.steps.today
        if let kcal { p["kcal"] = kcal }
        if let protein { p["protein"] = protein }
        if let steps { p["steps"] = steps }
        if let t = snap.food?.target { p["kcalTarget"] = t }
        if let t = snap.food?.proteinTarget { p["proteinTarget"] = t }
        p["stepGoal"] = snap.steps.goal
        if let at = fresh?.at { p["liveAt"] = at.timeIntervalSince1970 }

        // training van vandaag, anders de volgende
        let todays = snap.todayKey.flatMap { k in snap.sessions.first { $0.key == k } }
        if let s = todays ?? snap.nextKey.flatMap({ k in snap.sessions.first { $0.key == k } }) {
            p["tName"] = s.name
            p["tToday"] = todays != nil
            if let m = s.minutes { p["tMinutes"] = m }
            if let h = s.hour { p["tHour"] = h }
            p["tState"] = s.state ?? (s.done ? "done" : s.onDevice ? "device" : "draft")
            p["tExercises"] = s.exercises.count
            if let d = s.weekday { p["tWeekday"] = d }
        }
        if let r = snap.latest, r.date == iso {
            p["rTitle"] = r.title
            p["rRated"] = r.rated
            if let pct = r.volumePct { p["rPct"] = pct }
        }
        p["done"] = snap.week.done
        p["target"] = snap.week.target
        p["planned"] = snap.week.planned
        p["streak"] = snap.week.streak
        if let days = snap.days {
            p["days"] = days.map { d -> [String: Any] in
                let first = d.sessions.first
                let state: String
                if first == nil { state = "rest" }
                else if d.sessions.contains(where: { $0.state == "done" }) { state = "done" }
                else { state = "plan" }
                return ["l": String(d.label.prefix(2)), "s": state, "t": d.today, "n": first.map { shortName($0.name) } ?? ""]
            }
        }
        if let deficits = snap.deficits, !deficits.isEmpty { p["deficit"] = deficits.map { $0.name.lowercased() }.joined(separator: ", ") }
        if let tired = snap.muscleRecovery?.muscles.min(by: { $0.pct < $1.pct }) {
            p["tiredName"] = tired.name
            p["tiredPct"] = Int((100 - tired.pct).rounded())
        }
        if let rec = snap.recovery { p["recovery"] = rec.label }
        if let rec = snap.muscleRecovery {
            p["figure"] = rec.figure
            p["muscles"] = rec.muscles.map { ["key": $0.key, "name": $0.name, "pct": $0.pct] as [String: Any] }
        }
        if let goals = snap.activityGoals, !goals.isEmpty {
            p["outdoor"] = goals.map { "\($0.name.lowercased()) \($0.doneTimes) van \($0.times)" }.joined(separator: " · ")
        }
        if let score = snap.score {
            p["score"] = score.total
            if let d = score.delta { p["scoreDelta"] = d }
        }
        if let kg = snap.composition.metrics.first(where: { $0.key == "kg" }) {
            p["kg"] = kg.value
            if let d = kg.delta { p["kgDelta"] = d }
        }
        if let w = snap.tracks?.first(where: { $0.unit == "kg" && $0.target != nil }) {
            if let t = w.target { p["kgTarget"] = t }
            if let s0 = w.start { p["kgStart"] = s0 }
        }
        if let alert = TodayStatus.alert(snap, kcal: kcal, protein: protein) { p["alert"] = alert }
        guard let data = try? JSONSerialization.data(withJSONObject: p, options: [.sortedKeys]) else { return }
        // niets veranderd (los van het tijdstip): de widgets niet opnieuw laten tekenen, iOS geeft er maar een beperkt aantal per dag
        var bare = p
        bare.removeValue(forKey: "liveAt")
        let stamp = (try? JSONSerialization.data(withJSONObject: bare, options: [.sortedKeys])) ?? data
        if UserDefaults(suiteName: group)?.data(forKey: "widgetPrint") == stamp { return }
        UserDefaults(suiteName: group)?.set(stamp, forKey: "widgetPrint")
        if let url = fileURL() {
            try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            try? data.write(to: url, options: .atomic)
        }
        UserDefaults(suiteName: group)?.set(data, forKey: defaultsKey)
        WidgetCenter.shared.reloadAllTimelines()
    }

    /// "Full Body A" → "A", "Cardio-circuit" → "Circ.", "Kort · borst" → "Kort".
    static func shortName(_ name: String) -> String {
        let words = name.split(separator: " ")
        if let last = words.last, last.count == 1, words.count > 1 { return String(last) }
        if name.lowercased().hasPrefix("kort") { return "Kort" }
        return String(name.prefix(4)) + (name.count > 4 ? "." : "")
    }

    static func save(_ data: Data) {
        guard let url = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?
            .appendingPathComponent("phone-snapshot.json") else { return }
        try? data.write(to: url, options: .atomic)
    }

    static func clear() {
        if let url = fileURL() { try? FileManager.default.removeItem(at: url) }
        UserDefaults(suiteName: group)?.removeObject(forKey: defaultsKey)
        UserDefaults(suiteName: group)?.removeObject(forKey: "widgetPrint")
        WidgetCenter.shared.reloadAllTimelines()
    }

    private static func fileURL() -> URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?
            .appendingPathComponent(filename)
    }
}

/// Wat er nu achterloopt, in één korte regel (voor Vandaag, de widgets en de meldingen).
enum TodayStatus {
    static func alert(_ snap: PhoneSnapshot, kcal: Int?, protein: Int?) -> String? {
        if !(snap.suspects ?? []).isEmpty { return "Afwijkende weging" }
        if proteinBehind(snap, kcal: kcal, protein: protein) { return "Eiwit loopt achter" }
        if weekBehind(snap) { return "Weekdoel loopt achter" }
        return nil
    }

    /// Zelfde regel als op de computer: minder dan 90% eiwit terwijl je al de helft van je kcal op hebt.
    static func proteinBehind(_ snap: PhoneSnapshot, kcal: Int?, protein: Int?) -> Bool {
        guard let target = snap.food?.target, target > 0, let pt = snap.food?.proteinTarget, pt > 0,
              let kcal, let protein else { return false }
        return Double(protein) < Double(pt) * 0.9 && Double(kcal) >= Double(target) * 0.5
    }

    /// Minder dagen over dan trainingen die nog moeten.
    static func weekBehind(_ snap: PhoneSnapshot) -> Bool {
        guard let days = snap.days, snap.week.target > 0 else { return false }
        let left = snap.week.target - snap.week.done
        guard left > 0 else { return false }
        let daysLeft = days.filter { !$0.past }.count
        return daysLeft < left
    }
}
