import SwiftUI

/// Instellingen, achter het tandwiel: account, Apple Health, meldingen en de rest.
struct SettingsView: View {
    @EnvironmentObject var phone: PhoneModel
    @EnvironmentObject var sync: SyncModel
    @Environment(\.dismiss) private var dismiss
    @State private var notify: [Notifier.Kind: Bool] = Dictionary(uniqueKeysWithValues: Notifier.Kind.allCases.map { ($0, Notifier.isOn($0)) })

    init() {}

    var body: some View {
        NavigationStack {
            Form {
                Section("Account") {
                    LabeledContent(phone.snapshot?.name.isEmpty == false ? phone.snapshot!.name : phone.username, value: host)
                    Text(sync.linkedToAccount
                         ? "Ingelogd. Apple Health is met dit account gekoppeld; geen aparte sleutel nodig."
                         : sync.isConfigured ? "Ingelogd. Apple Health gebruikt een zelf ingevulde koppelsleutel (Geavanceerd)." : "Ingelogd. Apple Health is nog niet gekoppeld.")
                        .font(.footnote).foregroundStyle(.secondary)
                    if !sync.isConfigured {
                        Button("Apple Health koppelen") { Task { await phone.linkHealth(force: true) } }
                    }
                }

                Section {
                    LabeledContent("Laatste sync", value: lastLine)
                    Toggle("Automatisch", isOn: $sync.autoEnabled)
                    Button {
                        Task { await phone.syncAndRefresh() }
                    } label: {
                        HStack {
                            Text("Nu synchroniseren")
                            if sync.busy { Spacer(); ProgressView() }
                        }
                    }
                    .disabled(sync.busy || !sync.isConfigured)
                    if !sync.message.isEmpty { Text(sync.message).font(.footnote).foregroundStyle(.secondary) }
                    NavigationLink("Geavanceerd") { AdvancedSyncView() }
                } header: {
                    Text("Apple Health")
                } footer: {
                    Text("Nieuwe workouts gaan direct; stappen, eten en hartslag ongeveer elke 15 minuten (iOS bepaalt het precieze moment), en bij openen als de vorige sync meer dan 5 minuten geleden is. Overal via internet.")
                }

                Section("Meldingen") {
                    ForEach(Notifier.Kind.allCases) { kind in
                        Toggle(kind.label, isOn: Binding(
                            get: { notify[kind] ?? true },
                            set: { on in
                                notify[kind] = on
                                Notifier.set(kind, on)
                                if on { Task { await Notifier.requestAccess() } }
                            }))
                    }
                }

                Section {
                    NavigationLink("Handleiding") { GuideView() }
                    NavigationLink("Over GymCoach") { AboutView() }
                    Button("Uitloggen", role: .destructive) {
                        Task {
                            await phone.logout()
                            dismiss()
                        }
                    }
                } footer: {
                    Text("Het plan en je doelen stel je op de computer in.")
                }
            }
            .navigationTitle("Instellingen")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Klaar") { dismiss() } }
            }
        }
    }

    private var host: String {
        (try? GymServer.baseURL().host) ?? phone.serverURL
    }

    private var lastLine: String {
        guard let last = sync.lastSync else { return "—" }
        let when = Calendar.current.isDateInToday(last) ? last.formatted(date: .omitted, time: .shortened) : last.formatted(date: .abbreviated, time: .shortened)
        return sync.lastResult.isEmpty ? when : "\(when) · \(sync.lastResult)"
    }
}

/// Geavanceerd: volledige historie, alleen thuis, eigen thuisadres en een zelf ingevulde sleutel (Health Auto Export-stijl).
struct AdvancedSyncView: View {
    @EnvironmentObject var sync: SyncModel
    @State private var showToken = false

    init() {}

    var body: some View {
        Form {
            Section {
                Button {
                    Task { await sync.sync(full: true) }
                } label: {
                    Label("Volledige historie versturen", systemImage: "clock.arrow.circlepath")
                }
                .disabled(sync.busy || !sync.isConfigured)
                if sync.busy { ProgressView() }
                if !sync.message.isEmpty { Text(sync.message).font(.callout) }
            } footer: {
                Text("Eenmalig na het koppelen gebeurt dit vanzelf. Daarna gaat alleen wat nieuw is.")
            }

            Section {
                Toggle("Alleen thuis", isOn: $sync.homeOnly)
                TextField("Eigen thuisadres, bijv. http://192.168.1.50:8765", text: $sync.serverURL)
                    .keyboardType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                Button("Test verbinding") { Task { await sync.testConnection() } }
                    .disabled(sync.busy || !sync.isConfigured)
                if !sync.autoNote.isEmpty { Text(sync.autoNote).font(.footnote).foregroundStyle(.secondary) }
            } header: {
                Text("Netwerk")
            } footer: {
                Text("\"Alleen thuis\": automatisch alleen op wifi en als het thuisadres reageert. Leeg thuisadres: hetzelfde adres als bij inloggen. Met een thuisadres probeert de app eerst dat, en anders het gewone adres.")
            }

            Section {
                HStack {
                    if showToken {
                        TextField("gch_…", text: $sync.token)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                    } else {
                        SecureField("Koppelsleutel (gch_…)", text: $sync.token)
                    }
                    Button(showToken ? "Verberg" : "Toon") { showToken.toggle() }
                        .font(.footnote)
                }
            } header: {
                Text("Koppelsleutel")
            } footer: {
                Text("Normaal maakt de app deze zelf na het inloggen. Een sleutel uit GymCoach → Instellingen → Apple Health werkt ook.")
            }

            Section("Wat wordt gedeeld") {
                Text("Workouts (soort, duur, afstand, actieve energie, hartslag en hartslagverloop) en per dag: stappen, actieve energie, wandel-/loopafstand, hartslag in rust, HRV, VO2max en voeding. Niets anders.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("Geavanceerd")
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// Eerste start: één keer inloggen. Daarna koppelt de app Apple Health zelf met je account.
struct LoginView: View {
    @EnvironmentObject var phone: PhoneModel
    @EnvironmentObject var sync: SyncModel
    @State private var password = ""

    init() {}

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 12) {
                    PhoneCard {
                        VStack(spacing: 10) {
                            Mark(size: 72)
                            Text("Welkom bij GymCoach").font(.title2.weight(.semibold))
                            Text("Eén keer inloggen. Daarna koppelt de app Apple Health zelf met je account.")
                                .font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 10)
                    }
                    PhoneCard {
                        CardHead(text: "Server")
                        TextField("https://gymcoach.stolding.com", text: $phone.serverURL)
                            .keyboardType(.URL)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                    }
                    PhoneCard {
                        CardHead(text: "Gebruiker en wachtwoord")
                        TextField("Gebruikersnaam", text: $phone.username)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                        Divider()
                        SecureField("Wachtwoord", text: $password)
                            .onSubmit { if password.count >= 8 { Task { await phone.login(password: password) } } }
                    }
                    Button {
                        Task { await phone.login(password: password) }
                    } label: {
                        HStack {
                            Spacer()
                            if phone.busy { ProgressView().tint(.black) } else { Text("Inloggen").font(.headline) }
                            Spacer()
                        }
                        .padding(.vertical, 14)
                        .background(PhoneChrome.accent, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .foregroundStyle(.black)
                    }
                    .buttonStyle(.plain)
                    .disabled(phone.busy || phone.serverURL.trimmingCharacters(in: .whitespaces).isEmpty || phone.username.isEmpty || password.count < 8)
                    if !phone.error.isEmpty {
                        Text(phone.error).font(.subheadline).foregroundStyle(PhoneChrome.bad).frame(maxWidth: .infinity, alignment: .leading)
                    }
                    PhoneCard {
                        CardHead(text: "Daarna, vanzelf")
                        Text("1. Toegang tot Gezondheid vragen").font(.subheadline)
                        Text("2. Koppelsleutel aanmaken op de server").font(.subheadline)
                        Text("3. Historie versturen (eenmalig, op de achtergrond)").font(.subheadline)
                    }
                    HStack(spacing: 16) {
                        NavigationLink("Alleen Apple Health") { AdvancedSyncView() }
                        NavigationLink("Over GymCoach") { AboutView() }
                    }
                    .font(.footnote)
                    .padding(.top, 4)
                }
                .padding(16)
            }
            .background(PhoneChrome.bg.ignoresSafeArea())
            .toolbar(.hidden, for: .navigationBar)
        }
    }
}
