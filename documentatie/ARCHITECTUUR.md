# GymCoach — architectuur

Hoe de code in elkaar zit, voor wie GymCoach wil aanpassen of uitbreiden. Wat de app doet en hoe de berekeningen werken, staat ook in de app zelf: Instellingen → Over GymCoach → *Hoe GymCoach werkt* (`public/explain.js`).

## Uitgangspunten

- **Geen afhankelijkheden.** Alleen Node.js 22.5+: `node:http`, `node:sqlite`, `node:crypto`, `node:tls`. Geen npm-pakketten, geen build-stap. De browserkant is gewone JavaScript-modules zonder framework; voor nieuwe schermen gebruikt hij lit-html, als bestand meegeleverd in `public/vendor/lit-html/`.
- **Zelf hosten.** Eén proces, één SQLite-database, meerdere gebruikers. Draait in Docker of als systemd-gebruikersdienst. Er is geen centrale server: elke installatie staat op zichzelf.
- **Regels eerst, AI optioneel.** Het plan komt altijd uit een vaste set regels (`lib/engine.js`). De AI-coach mag alleen voorstellen doen binnen grenzen; de gebruiker beslist.
- **Vier talen, donker thema standaard.** Nederlands is de bron; Engels, Duits en Noors zijn vertalingen (zie *Meertaligheid*).

## Overzicht

```
 Gym Monster ── Speediance-cloud ──► speediance-cli ──► lib/cli.js, lib/speediance.js ─┐
 Withings-weegschaal ──────────────────────────────────► lib/withings.js ───────────────┤
 iPhone (GymCoach Sync / Health Auto Export) ── POST /api/health/ingest ► lib/health.js ┤
                                                                                         ▼
                                       server.js (HTTP, routes, sync, per-gebruiker-context)
                                         │            │              │
                                 lib/store.js   lib/engine.js   lib/insights.js   lib/ai.js
                                  (SQLite)      (plan, stats)   (rapport, analyse) (AI-coach)
                                         │            │
                                         │     lib/muscleRecovery.js ─► lib/weekbalance.js (spierherstel, dagverdeling)
                                         │
                                 lib/summary.js, lib/report.js, lib/year.js + lib/pdf.js (PDF's) ─ lib/mail.js (SMTP)
                                 lib/phone.js ──► GymCoach Sync (scherm onderweg, widgets)
                                         │
                               public/ (app in de browser: app.js + app/<tabblad>.js, bodymap.js, explain.js, terms.js)
```

## Bestanden

| Bestand | Wat |
|---|---|
| `server.js` | HTTP-server: statische bestanden, alle `/api/…`-routes, inloggen, automatische sync, plan maken en naar het toestel sturen. |
| `lib/store.js` | Database (`node:sqlite`): tabellen, lezen/schrijven per gebruiker, import van oude JSON-bestanden, standaardinstellingen. |
| `lib/engine.js` | Regels-engine: schema's, voorschrift per doel, dubbele progressie, rust, deload, focus, tijdbudget; trainingsdetails, statistieken en overzicht; omzetten naar een programma voor de Gym Monster. |
| `lib/signals.js` | Signalen uit gecombineerde data: vertraging binnen een set (tijd per herhaling), afvaltempo naast spiermassa, cardio vlak voor kracht, herstelscore (rusthartslag, HRV, prestatie, vertraging). Gebruikt door de progressie, het plan (eerdere deload), het overzicht, de analyse, het rapport en de AI-coach. |
| `lib/muscleRecovery.js` | Herstel per spiergroep uit afgeronde sets (los van de herstelscore uit rusthartslag/HRV). Eén curve: vermoeidheid halveert elke 24 uur en daalt minstens 25 punten per dag; een blok van 6 uur is een kwart dag. Een meewerkende spier telt half. Gebruikt door het overzicht, de weekverdeling, de telefoon en de widgets. |
| `lib/weekbalance.js` | Verdeelt de oefeningen van een week over de dagen op basis van spierherstel. Met `settings.weekBalance === 'off'` blijft het vaste schema van `buildPlan`. |
| `lib/weekdays.js` | Weekdag (0 = maandag) en dagdeel (zes blokken, 0 = 6–9 uur) van trainingen. Zonder weekdag ligt de week gelijkmatig over zes dagen. |
| `lib/goal.js` | Doel: streefinname (Mifflin-St Jeor) en of een doel in de gevraagde tijd past. Stopt als lengte, geslacht, geboortejaar of gewicht ontbreekt. |
| `lib/actgoal.js` | Weekdoelen voor activiteiten buiten de Gym Monster (wandelen, zwemmen, padel, …): voorstel van de coach naast je eigen doel, omhoog als Apple Health laat zien dat je al meer doet. |
| `lib/healthscore.js`, `lib/scoring-norms.json` | Deterministische gezondheidsscore; de normen staan in het JSON-bestand. |
| `lib/scores.js` | Bewaart en leest de gezondheidsscore per meetdatum (tabel `health_scores`). Opnieuw berekenen na een weging, een Health-sync of een wijziging van geslacht of geboortedatum. |
| `lib/healthmd.js` | Gezondheidsstatus als Markdown, in blokken voor de telefoon (koppen en tabel blijven heel); goed, aandacht of neutraal. |
| `lib/insights.js` | Rapport en analyse: vergelijking met eerdere trainingen, hartslag en zones, balans, krachtindex, records, energie, herstel. |
| `lib/ai.js` | AI-coach: Claude API of OpenAI-compatibele server; context opbouwen en de voorgestelde aanpassingen begrenzen. |
| `lib/cli.js` | Aanroepen van `speediance-cli` (trainingen, details, catalogus, programma's maken). |
| `lib/speediance.js` | Directe Speediance-API met de CLI-sessie (programma's tonen en verwijderen). |
| `lib/withings.js` | Withings OAuth en metingen ophalen. |
| `lib/health.js` | Ontvanger voor Apple Health: workouts, hartslagverloop, dagwaarden (stappen, energie, afstand, rusthartslag, HRV, VO2max), koppelsleutel. |
| `lib/phone.js` | Compact antwoord voor GymCoach Sync (`/api/phone`): de vijf tabbladen en de widgets, plus het rapport van één training (`report`). Teksten in de taal van het account. Acties (zetten, beoordelen, gewicht, korte training) gaan via de gewone routes. |
| `lib/guide.js` | Handleiding in de taal van de gebruiker (`/api/guide`), dezelfde tekst als in de webapp. |
| `lib/exinfo.js` | Uitleg, foto's en video's per oefening van Speediance, met gedeelde cache (database + `data/media`). |
| `lib/acttypes.js` | Soorten activiteiten uit Apple Health → Nederlandse naam en categorie. |
| `lib/auth.js` | Gebruikers, scrypt-wachtwoorden, sessies en cookies. |
| `lib/summary.js` | Trainingsrapport als PDF en als mail. |
| `lib/report.js` | Rapport van Voortgang als PDF en de gedeelde opmaak (kop, voet, tegels, tabellen, grafieken) die ook het jaaroverzicht gebruikt. |
| `lib/year.js` | Jaaroverzicht als PDF: 52 weken op één A4, met de opmaak uit `lib/report.js`. |
| `lib/pdf.js` | Minimale PDF-schrijver (tekst met getekende pijl, lijnen, vlakken, ronde hoeken, SVG-paden). |
| `lib/mail.js` | Minimale SMTP-client (TLS/STARTTLS, AUTH, bijlagen). |
| `public/index.html`, `style.css` | De pagina en de opmaak (thema's via CSS-variabelen). |
| `public/app.js` | Startpunt in de browser: laadt de modules in `public/app/` in vaste volgorde. |
| `public/app/core.js` | Gedeelde kern: `state` (alleen-lezen import; wijzigen met `setState`), `api()`, `toast`, `busy`, thema, datums en kleine hulpjes. Importeert geen tabbladen. |
| `public/app/charts.js` | Eigen SVG-grafieken: lijn, staaf, combinatie, legenda en banden. Importeert alleen core. |
| `public/app/today.js`, `today-model.js` | Overzicht: kaart Vandaag en de tegels van deze week. `today.js` zijn de lit-html-sjablonen (tekst wordt vanzelf ontsnapt, handlers via `@click`); `today-model.js` rekent de gegevens uit zonder DOM en heeft tests. |
| `lib/outliers.js`, `public/app/suspects.js` | Onmogelijke wegingen: `splitBodyLog` splitst de metingen in goede en afwijkende (≥ 3 kg én ≥ 4% van de mediaan van de buren binnen 21 dagen). `context()` en de score gebruiken alleen de goede; de browser krijgt `bodySuspects` en toont een melding met Verwijderen / Toch meetellen (`settings.bodyKeep`; verwijderde Withings-dagen in `settings.bodyDrop`). Getest in `test/outliers.test.mjs`. |
| `public/app/body-model.js` | Lichaam: indeling van de metingen in drie groepen en van de band in de grafiek naar het label Goed / Let op / Aandacht. Getest in `test/body-model.test.mjs`. |
| `public/app/goal-model.js` | Doel: pure berekeningen voor de stand per doel (voortgang, status, weekdoel activiteit, stappen), de kolommen van *Per dag*, en het doelvenster (streefgewicht en einddatum naar het bewaarde formaat; ongewijzigd blijft precies het bewaarde doel). Het venster vraagt `POST /api/goal/preview` (zelfde regels als bewaren, zonder te bewaren). Getest in `test/goal-model.test.mjs`. |
| `public/app/short-dialog.js` | Plan: venster *Korte training* vanuit een rustdag in de weekstrook. Vraagt `GET /api/plan/short-options` (sets per spiergroep, tekorten, afgeraden buren; `engine.shortOptions`) en `POST /api/plan/short` (`engine.buildShortSession`, dezelfde bouwsteen `assembleShort` als `fillShortDays`). Getest in `test/short-add.test.mjs`. |
| `public/app/plan-view.js`, `plan-model.js` | Plan: weekstrook en trainingskaarten in lit-html. De knoppen houden `data-act`/`data-open`, zodat de klikafhandeling in `plan.js` alles doet. `plan-model.js` (status, weekstrook, wat nog naar het toestel moet, spiergroepen met richtlijnband) heeft geen DOM en heeft tests. |
| `public/vendor/lit-html/` | lit-html 3.3.3 (BSD-3-Clause), ongewijzigd: `lit-html.js`, `directive.js`, `directives/unsafe-html.js`. Bijwerken staat in de README daar. |
| `public/app/nav.js`, `start.js` | Tabblad- en themawissel; opstarten (`boot`), alles laden en tekenen (`load`), sync-knop. |
| `public/app/overview.js`, `plan.js`, `exercise.js`, `goal.js`, `body.js`, `stats.js`, `workouts.js`, `review.js`, `settings.js`, `about.js`, `templates.js` | Eén module per tabblad of onderdeel: Overzicht; Plan (weekplan, vorige weken, coach); oefeningen (popup, warming-up, wisselen, nieuw plan); Doel; Lichaam; Voortgang (statistieken, de vijf onderdelen); trainingsrapport en zones; patronen op Voortgang (analyse, kalender); Instellingen en inloggen; wizard, voorwaarden, uitleg en bijwerken; eigen trainingen en sjablonen. |
| `public/editor.js` | Trainingseditor en de kiezer voor oefeningen (met "Oefening bekijken"). |
| `public/dialogs.js` | Eigen vragen en bevestigingen (`askConfirm`, `askText`) in plaats van `confirm()`/`prompt()` van de browser. |
| `public/accessories.js` | Hulpmiddelen van de Gym Monster, afgeleid uit de oefeningnaam. Gedeeld door browser en engine, zodat de iconen op de kaart dezelfde set zijn als de instelling. |
| `public/warmedit.js` | Warming-up en cooldown bewerken als een gewone oefening; tijdsoefeningen houden seconden. |
| `public/weekring.js` | Ringen van het weekdoel: elke volledige ronde een eigen ring. |
| `public/periodpref.js` | Laatst gekozen periode per gebruiker en per scherm (Voortgang, samenstelling, segmenten). |
| `public/langpick.js` | Taalkeuze met vlaggetjes (SVG) voor inlogscherm, menubalk en gebruikersvenster; de keuze op het inlogscherm staat in `localStorage` (`gc-lang`) en gaat als `Accept-Language` mee naar de server. |
| `public/i18n.js`, `public/locales/` | Meertaligheid: woordenboek per taal (`nl.js` is de bron; `en.js`, `de.js`, `no.js`), `t()`, meervoud, opmaak met `Intl`, `applyI18n()` voor `data-i18n` in de pagina. Ook gebruikt door de server via `lib/lang.js`. |
| `public/bodymap.js` | Spierkaart (SVG) met man-, vrouw- en neutraal figuur; ook gebruikt door de PDF. |
| `public/explain.js` | Uitleg "Hoe GymCoach werkt"; de tekst per taal in `explain.<taal>.js`. |
| `public/terms.js` | Voorwaarden en gezondheidsverklaring (met versienummer); de tekst per taal in `terms.<taal>.js`. |
| `backup.js`, `restore.js` | Back-up maken; oude JSON-gegevens terugzetten. |
| `Dockerfile`, `docker-compose.yml` | Container met Node.js 22 en speediance-cli; gegevens in het volume `/data`. Het image wordt gebouwd door `.github/workflows/docker.yml` (amd64 en arm64, naar ghcr.io). |
| `install.sh`, `tools/build-cli.sh` | Installatie zonder Docker: Node-controle, speediance-cli gebouwd met de NANO-patch, systemd-dienst. |
| `lib/update.js` | Bijwerken vanaf GitHub `main`: vergelijken, syntaxcontrole, `reset --hard`, herstart van de systemd-gebruikersdienst. Alleen de beheerder, alleen een eigen git-checkout. |
| `deploy/tunnel/` | Optioneel: reverse SSH-tunnel naar je eigen VPS, met bewaker. |
| `ios/` | iPhone-app GymCoach Sync (SwiftUI, HealthKit, widgets), gebouwd via GitHub Actions. Zie `ios/README.md`. |
| `test/`, `lib/*.test.js` | Tests met `node --test` (`npm test`), zonder testframework. |

## Meerdere gebruikers

Elke API-aanroep loopt via `store.runAs(user, fn)`: met `AsyncLocalStorage` weet elke `get…`/`save…` in `lib/store.js` voor welke gebruiker hij werkt, zonder dat het gebruikers-id overal doorgegeven hoeft te worden. Ook de speediance-cli krijgt per gebruiker een eigen map met de login (`data/users/<naam>/speediance/`).

Gedeelde instellingen (AI, Withings-app, SMTP, automatisch syncen) staan in `global_settings` en zijn alleen voor de beheerder te wijzigen.

## Database

`data/gymcoach.db` (WAL-modus). De belangrijkste tabellen:

| Tabel | Inhoud |
|---|---|
| `users`, `auth_sessions` | Accounts en inlogsessies. |
| `global_settings` | Gedeelde instellingen. |
| `user_docs` | Documenten per gebruiker als JSON: `settings`, `plan`, `meta`, `withings`, `health` (koppelsleutel), `workoutHealth` (Apple Health bij Gym Monster-trainingen), … |
| `workouts` | Lijst met trainingen per gebruiker. |
| `training_sessions` | Details per training (sets, herhalingen, gewichten, tijden, hartslag). |
| `body_measurements` | Lichaamsmetingen (Withings en handmatig). |
| `activities` | Activiteiten uit Apple Health. |
| `health_daily` | Dagwaarden: stappen, actieve energie, afstand, rusthartslag. |
| `exercise_library` | Oefeningencatalogus per toesteltype. |
| `exercise_info` | Gedeelde cache: uitleg en beelden per oefening en taal (30 dagen). Foto's en video's staan in `data/media/`. |
| `plan_archive` | Elk weekplan per kalenderweek (de laatste versie van die week), voor terugkijken. `store.savePlan` schrijft hier automatisch mee. |
| `templates` | Sjablonen voor trainingen: eigenaar, naam, de training als JSON en of hij gedeeld is met alle gebruikers op de server. |
| `health_scores` | Gezondheidsscore per gebruiker en meetdatum: totaal, dekking, scores per categorie en per meting, gebruikte normversie. |
| `avatars` | Profielfoto's. |

Nieuwe kolommen worden bij het opstarten toegevoegd (zie "kolommen die later zijn toegevoegd" in `lib/store.js`).

## Van training tot plan

1. **Sync** (`server.js` → `sync`): nieuwe trainingen ophalen, details per set opslaan, rapport mailen.
2. **Historie** (`engine.buildHistory`): per oefening een log met sets per training.
3. **Plan** (`engine.buildPlan`, met `engine.usableLibrary`: zonder oefeningen voor accessoires die je niet gebruikt, zie `engine.ACCESSORIES`): schema kiezen → per bewegingspatroon een oefening uit de catalogus (`pickExercise`) → voorschrift per doel → progressie (`progress`) → rust (`restFor`, met geslacht en eigen herstel) → deload → focus en tijdbudget. Gewone trainingen duren minstens 60 minuten; korte trainingen van 25–30 minuten vullen de vrije dagen. Daarna verdeelt `lib/weekbalance.js` de oefeningen over de dagen op basis van spierherstel (`lib/muscleRecovery.js`).
4. **Zelf aanpassen** (`public/editor.js`, `PUT /api/plan`): een bewerkte training krijgt `locked`; bij een nieuw plan houdt `engine.progressSession` de opbouw en schuift alleen het gewicht mee met de progressie (behalve sets met `fixed`). Eigen trainingen (`custom`, sleutel `X<n>`) maak je leeg, als kopie of uit een sjabloon (`POST /api/plan/session`); `engine.adaptSession` geeft een gedeeld sjabloon gewichten uit de eigen historie.
5. **AI-coach** (optioneel, `lib/ai.js`): advies en aanpassingen, begrensd door `validateAdjustments`. De coach ziet welke trainingen eigen, bewerkt of vastgezet zijn, met hun opbouw; voorstellen daarvoor staan in de app standaard uit, en `applyAdjustments` laat de opbouw per set intact. Met `{ session }` vraag je advies voor één training.
6. **Naar het toestel** (`engine.toPushPlan` → `cli.push`): programma `GC <jaar>-W<week> <training>` met warming-up en cooldown. Een superset (oefeningen met dezelfde `group`) wordt om en om gezet: per ronde één set van elke oefening, 5 s rust ertussen en de ingestelde rust na de laatste.
7. **Gedaan** (`engine.planStatus`): trainingen van deze kalenderweek worden aan het plan gekoppeld. `engine.buildHistory` voegt de stappen van een superset weer samen tot één oefening met al zijn sets.

**Volume.** Per set neemt GymCoach de `capacity` die Speediance opslaat (alle handgrepen samen; bij twee handgrepen 2 × het gewicht per handgreep), anders herhalingen × gewicht (`engine.setVolume`). Gewicht en geschat 1RM zijn per handgreep. Voor geplande trainingen schat `engine.volumeFactors` per oefening de verhouding uit je eigen historie.

## API

Alle routes staan in het object `routes` in `server.js`, als `'METHODE /pad': async (req, url) => …`. Een route geeft een object terug (wordt JSON), of `{ __binary }` voor een bestand, of `{ __redirect }`. Fouten zijn `Error`-objecten met een `status`.

Groepen:
- **Toestand en weergave**: `/api/state`, `/api/stats`, `/api/stats/review.pdf`, `/api/stats/year.pdf`, `/api/analysis`, `/api/workouts`, `/api/workout`, `/api/workout/pdf`, `/api/workout/rating`, `/api/activities`, `/api/about` (inclusief de wijzigingen uit `CHANGELOG.md`).
- **Plan**: `/api/plan/generate`, `/api/plan` (PUT), `/api/plan/warmcool`, `/api/plan/when`, `/api/plan/lighter`, `/api/plan/session` (POST: nieuwe eigen training; DELETE), `/api/plan/push`, `/api/focus`, `/api/swap`, `/api/avoid`, `/api/alternatives`, `/api/coach`, `/api/coach/apply`, `/api/coach/dismiss`.
- **Vorige weken**: `/api/plan/weeks` (bewaarde weken met samenvatting), `/api/plan/week?w=2026-W44` (gepland tegenover gedaan per oefening, `engine.planWeekReport`).
- **Oefeningen en sjablonen**: `/api/library` (catalogus met je historie), `/api/exercise/info` (uitleg en beelden, gecachet), `/api/exercise/template`, `/api/media` (foto's en video's uit de cache, met Range), `/api/templates` (GET, POST, DELETE), `/api/template`, `/api/templates/share`.
- **Toestel**: `/api/sync`, `/api/account`, `/api/account/detect`, `/api/programs`, `/api/programs/delete`, `/api/library/refresh`.
- **Koppelingen**: `/api/withings/*`, `/api/health/*` (de ingest-route gebruikt de koppelsleutel in plaats van een sessie), `/api/mail/test`, `/api/workout/mail`.
- **Lichaam en gezondheid**: `/api/bodyweight`, `/api/health-score/latest`, `/api/health-score/history`, `/api/health-status`, `/api/goal` (GET, PUT).
- **Telefoon en handleiding**: `/api/phone` (GymCoach Sync), `/api/phone/workout` (rapport met beoordeling), `/api/phone/health-link` (Apple Health koppelen na het inloggen, eigen sleutel), `/api/guide`.
- **Gebruikers en instellingen**: `/api/auth/*`, `/api/me*`, `/api/users*`, `/api/settings`, `/api/terms/accept`, `/api/avatar`, `/api/update` (GET: vergelijken met `main`; POST: binnenhalen en herstarten, alleen beheerder).

## Meertaligheid

De app is er in het Nederlands (de bron), Engels, Duits en Noors. Alle tekst staat in `public/locales/<taal>.js` onder een sleutel (`plan.*`, `set.*`, `ui.<onderdeel>.*`, `err.*`, …). In de browser `t('sleutel', { n })`; in vaste HTML `data-i18n="sleutel"`. Op de server `tr()` uit `lib/lang.js`, in de taal van de huidige gebruiker (instelling `lang`, anders de browser). Een ontbrekende vertaling valt terug op Engels en daarna Nederlands. De taal kiest de gebruiker in Instellingen (`lang`; leeg = automatisch); zonder keuze geldt de browsertaal, en de server onthoudt die (`langSeen`) voor mails bij automatisch syncen. Plannen worden bewaard zoals ze gemaakt zijn; `engine.localizePlan()` vertaalt bij het versturen de standaardteksten die het plan bewaart (patroonnamen, cardiodagen, vaste adviezen). Uitleg en voorwaarden staan per taal in `explain.<taal>.js` en `terms.<taal>.js`. Oefeningen van Speediance komen in de taal van de gebruiker als Speediance die levert, anders in het Engels (`INFO_LANGS`). `tools/i18n-check.mjs` bewaakt dat er geen nieuwe losse Nederlandse tekst bijkomt. Het plan in fasen staat in issue #1.

## Ontwikkelen en testen

Starten met een aparte datamap en een nep-CLI (zodat je geen echt toestel nodig hebt):

```bash
GYMCOACH_DATA=/tmp/gc-test SPEEDIANCE_BIN=/pad/naar/nep-speediance-cli PORT=8799 node server.js
```

Tests: `npm test` (of `node --test`). Syntaxcontrole van alles: `for f in server.js lib/*.js public/*.js public/app/*.js public/locales/*.js; do node --check $f; done`. Meertaligheid: `node tools/i18n-check.mjs`.

## Afspraken

- **Versie** in `package.json` (MAJOR.MINOR.PATCH), bij elke wijziging omhoog, met een regel in `CHANGELOG.md`. De app toont de versie in Over GymCoach en op het inlogscherm.
- **Commentaar**: elk bestand begint met een korte uitleg; elke functie heeft een regel commentaar erboven.
- **Logo**: `public/logo.svg` is hetzelfde ontwerp als het app-icoon van GymCoach Sync; maak de PNG-iconen opnieuw als het logo verandert.
- **README** in twee talen: `README.md` (Engels) en `README.nl.md` (Nederlands); wijzig ze samen. Schermafbeeldingen staan in `documentatie/afbeeldingen/app-*.png`.
- **Brochure**: bron in `tools/brochure-build.mjs` (nl, en, de). `node tools/brochure-build.mjs` schrijft de HTML; `tools/brochure-render.ps1` maakt daarvan op Windows met Edge de PDF's in `documentatie/` en de afbeeldingen per pagina in `documentatie/afbeeldingen/` (gebruikt in de README). Samen bijwerken.
- **Licentie**: MIT, © A. Stoelwinder Holding B.V.
- **lit-html**: nieuwe schermen of onderdelen bouw je met `html`/`render` uit `public/vendor/lit-html/lit-html.js`. Rekenwerk in een apart model zonder DOM (zoals `today-model.js`), zodat het met `node --test` te testen is. `unsafeHTML` alleen voor HTML die de app zelf maakt en al ontsnapt (bijv. `bodyMap`, de ring). Teken met `render()` in een eigen element en meng dat element niet met `innerHTML`.
- **Modules in de browser**: `core.js` en `charts.js` importeren geen tabbladen; zo worden ze als eerste uitgevoerd. Een variabele uit een andere module is alleen-lezen: wijzig hem met zijn setter (`setState`, `setGoalView`, …). Code die bij het laden draait (top-level) gebruikt alleen wat al geladen is; de rest staat in functies.
- **Bouwstenen**: kleuren, lagen, hoeken, lettergroottes en afstanden staan als CSS-variabelen bovenaan `public/style.css` (licht en donker). `--accent` alleen voor acties en selectie, `--data` voor grafieken en data, `--ok`/`--attn`/`--warn` voor status. Het ontwerp staat in het GymCoach-project (canvas "GymCoach – nieuw Overzicht").
- **CSP**: `server.js` stuurt een Content-Security-Policy met een nonce per verzoek (`cspFor`, `withNonce`). Geen inline event-handlers (`onclick="…"`) en geen `<script>` in opgebouwde HTML; gebruik `addEventListener` of `data-go-tab="<tab>"`. Een inline `<script>` zonder attributen in `index.html` of in een `__html`-antwoord krijgt de nonce vanzelf. Tekst uit data altijd via `esc()` in HTML.
