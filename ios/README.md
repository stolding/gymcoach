# GymCoach Sync (iPhone)

iPhone-app bij GymCoach: je dagdashboard naast de computer, en Apple Health naar je eigen server. Versie 2.0 heeft GymCoach 2.59 of nieuwer nodig voor alles hieronder; met een oudere server werken de Health-sync en het meeste lezen nog.

**Vijf tabbladen**, instellingen achter het tandwiel rechtsboven:

- **Vandaag**: bovenaan alleen een melding als er iets te kiezen is (afwijkende weging: verwijderen of toch meetellen). Dan de training van vandaag met *Zet op Gym Monster*, of na de training *Rapport klaar*. Eten (kcal over, eiwit) en stappen komen **live uit Apple Health op de iPhone**, niet via de server, dus ze zijn altijd bij. Weekdoel en herstel in één regel. Op een rustdag: *Korte training vandaag*.
- **Week**: de weekstrook van de computer, verticaal, met de status per training (concept, op toestel, gedaan). Op een vrije dag vanaf vandaag *+ Kort*: een korte training voor de spiergroepen met een tekort (onder de 6 sets). Een tik op een training toont de oefeningen en *Zet op Gym Monster*.
- **Trainingen**: het logboek, Gym Monster-trainingen en wandelingen uit Apple Health door elkaar. Een nieuwe training staat bovenaan; het rapport toont tijd, volume, hartslag en kcal tegen de vorige keren, en per oefening de beoordeling 1–5 (dezelfde als op de computer, die stuurt het gewicht van de volgende keer). Records van 14 dagen en kracht per oefening.
- **Doel**: dezelfde stand per doel als op de computer (gewicht, kracht, wandelen, stappen) en eten vandaag met de macro's. Doelen stellen blijft op de computer.
- **Lichaam**: gezondheidsscore met de vier onderdelen, de belangrijkste metingen met hun label, herstel, *+ Gewicht*, de gezondheidsstatus en alle metingen met grafieken.

**Sportschoolsessie en Apple Watch** (vanaf 2.1, server 2.65 of nieuwer). Een sportschoolsessie plan je op de computer (Plan → + Nieuwe training → Sportschool): dag, duur en eventueel een focus, zonder oefeningen. Op Vandaag staat dan *Start sessie*. Die knop start de GymCoach-app op de Apple Watch (`HKHealthStore.startWatchApp`); de Watch meet met een `HKWorkoutSession` en spiegelt die naar de iPhone, waar tijd, hartslag en actieve energie meelopen (pauze en stop kan op beide). Bij het stoppen zet de Watch de workout in Apple Health met de sleutel van de sessie (`GCPlanKey`) en de focus (`GCFocus`); de gewone sync stuurt hem naar de server, die de sessie dan afvinkt. Zonder Watch houdt de iPhone de tijd bij en bewaart hij zelf een workout. Zonder iPhone start je op de Watch zelf: de iPhone geeft de open sportschoolsessies van de week vooraf door (WatchConnectivity), dus *Start <naam>* kent de sessie al. De Watch toont ook de hartslag van de laatste 30 minuten met de tijd per zone. Ook wandelen, fietsen en hardlopen buiten start je op de Watch (geplande buitensessies en altijd *Wandelen*), met afstand; zo is de Watch de ene plek om een training te beginnen. Een sportschoolsessie kan oefeningen hebben (server 2.67): op de Watch vink je sets af (herhalingen en gewicht met de Digital Crown, *Set klaar* ook met dubbeltik), met rusttimer; de sets gaan als metadata `GCSets` mee in de workout. De volgorde kies je zelf (lijstknop: tik op een onderdeel om ermee verder te gaan), en tijdens de sessie voeg je een warming-up of cooling-down op tijd, een extra set of een andere oefening uit de lijst van je sportschool toe (die lijst komt van de server als `gymCatalog` mee in de applicationContext). Het gewicht gaat met de Crown per 0,5 kg. Verder: zonewaarschuwing, herstel op het startscherm, route buiten, Live Activity op de iPhone (`GymActivity.swift`, gedeeld met de widget-extensie) en een complicatie (`GymCoachWatchWidgets`, bundle `com.stolding.gymcoachsync.watchkitapp.widgets`). Na afloop een cijfer 1–5 met notitie. De Watch-app (`GymCoachWatch`, bundle `com.stolding.gymcoachsync.watchkitapp`, watchOS 10) zit in de iPhone-app en heeft HealthKit nodig op zijn App ID.

**Widgets**, in de kiezer onder GymCoach Sync:

- Thuisscherm: *Vandaag* in klein, middel en groot (training, eten en stappen live, en wat er achterloopt; na de training "Rapport klaar") en *Week* (de weekstrook met het tekort). *Spieren* toont het lichaamsschema.
- Vergrendelscherm: elk rondje en elke rechthoek is een eigen widget. Rond: eten (kcal-ring met eiwit binnenin), stappen, weekdoel als stippen, meest vermoeide spier, gezondheidsscore, gewicht naar je doel. Rechthoek: training met aftellen, eten als balkjes, de week. Regel boven de klok: de training van vandaag, "nog 740 kcal" of je reeks. iOS toont deze widgets in één kleur, dus de informatie zit in de vorm.

De widgets lezen een samenvatting in de app-groep `group.com.stolding.gymcoachsync`. Zet die groep aan bij het App ID van de app én van de widget (`com.stolding.gymcoachsync.widgets`).

**Apple Health.** De app leest precies wat GymCoach nodig heeft:

- **Workouts** (iPhone en Apple Watch): soort, start/eind, duur, afstand, actieve energie, gemiddelde en maximale hartslag, het hartslagverloop tijdens de workout (ook in de rust tussen sets), bron.
- **Dagwaarden**: stappen, actieve energie, wandel-/loopafstand, hartslag in rust, hartslagvariabiliteit (HRV, SDNN), VO2max-schatting (Apple Watch) en voeding (calorieën, eiwit, koolhydraten, vet, vezels).

Een nieuwe workout gaat direct (HealthKit wekt de app). Eten en stappen werken Vandaag en de widgets bij zodra iOS de app wekt, en gaan hooguit elk kwartier naar de server; daarnaast een achtergrondtaak ongeveer elk kwartier (iOS bepaalt het precieze moment) en bij openen als de vorige sync meer dan 5 minuten geleden is. Overal via internet. *Alleen thuis* en een eigen thuisadres staan onder Instellingen → Apple Health → Geavanceerd. Gym Monster-trainingen die Speediance zelf naar Apple Health schrijft, slaat de server over; het hartslagverloop ervan wordt wel aan de training gekoppeld voor het rapport.

**Meldingen**, per soort aan of uit: rapport klaar na een training, training van vandaag (1 uur ervoor), eiwit loopt achter (rond 20:00) en afwijkende weging.

Versie: `MARKETING_VERSION` in `project.yml` (los van de versie van GymCoach zelf).

## Bouwen zonder Mac

De app wordt gebouwd door GitHub Actions op een macOS-machine (`.github/workflows/ios.yml`). Het Xcode-project wordt met [XcodeGen](https://github.com/yonaskolb/XcodeGen) gemaakt uit `project.yml`.

- Elke push naar `ios/` doet een controle-build (simulator, zonder ondertekenen).
- **Actions → iOS-app → Run workflow** (TestFlight aan), een tag `ios-v…` of een commit met `[testflight]` in de tekst ondertekent de app en zet hem op TestFlight.

### Eenmalig instellen

Gebruik je eigen bundle-ID: pas `bundleIdPrefix` en `PRODUCT_BUNDLE_IDENTIFIER` in `project.yml` aan (bijv. `nl.jouwnaam.gymcoachsync`) en gebruik die hieronder in plaats van `com.stolding.gymcoachsync`.

1. **developer.apple.com → Identifiers → +**: App ID `com.stolding.gymcoachsync`, capability **HealthKit** aan (inclusief *Background Delivery*) en **App Groups** met `group.com.stolding.gymcoachsync`. Tweede App ID `com.stolding.gymcoachsync.widgets` met dezelfde App Group.
2. **App Store Connect → Apps → +**: nieuwe app, platform iOS, naam bijv. *GymCoach Sync*, bundle-ID `com.stolding.gymcoachsync`, SKU bijv. `gymcoachsync`.
3. **App Store Connect → Users and Access → Integrations → App Store Connect API → +**: sleutel met rol **Admin**. Noteer *Issuer ID* en *Key ID* en download het `.p8`-bestand (kan maar één keer).
4. **GitHub → repo → Settings → Secrets and variables → Actions**: voeg toe
   - `APPLE_TEAM_ID` – je Team ID (developer.apple.com → Membership)
   - `ASC_ISSUER_ID`, `ASC_KEY_ID`
   - `ASC_KEY_P8` – de volledige inhoud van het `.p8`-bestand
5. Draai de workflow. Na 10–30 minuten verwerking staat de build in **TestFlight**; voeg jezelf toe als interne tester en installeer via de TestFlight-app.

Elke buildmachine maakt een eigen ontwikkelcertificaat (`Created via API`) en gooit de sleutel daarna weg. Voor het archief trekt de workflow die oude certificaten in, anders weigert Apple een nieuw certificaat zodra het maximum bereikt is. Certificaten op je eigen Mac blijven staan.

## Gebruik

1. Log in met het adres van je GymCoach (standaard `https://gymcoach.stolding.com`), je gebruikersnaam en wachtwoord. Het wachtwoord wordt niet bewaard; de sessie wel.
2. De app vraagt toegang tot Gezondheid, maakt zelf een koppelsleutel op de server (los van die van Health Auto Export) en stuurt eenmalig de historie, op de achtergrond.
3. Daarna gaat het vanzelf. Uitloggen trekt de sleutel van de app weer in.

Gebruik je liever een sleutel uit GymCoach → Instellingen → Apple Health, of alleen de Health-sync zonder in te loggen: Instellingen → Apple Health → Geavanceerd (of *Alleen Apple Health* op het inlogscherm). Gewone `http://` naar je thuisnetwerk is toegestaan.
