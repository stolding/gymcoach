# Wijzigingen

Versienummers volgen MAJOR.MINOR.PATCH:
- **PATCH** (laatste cijfer): elke wijziging of reparatie
- **MINOR** (middelste cijfer): een kleine nieuwe functie
- **MAJOR** (eerste cijfer): een grote wijziging

## 2.68.4 — 18 december 2026
- GymCoach Sync 2.4.3, Apple Watch in de sportschool:
  - Zelf de volgorde kiezen: met de lijstknop bij de oefening zie je alle onderdelen; tik er een aan om daar nu mee verder te gaan (toestel bezet? neem een ander). Veeg om iets weg te halen of een set toe te voegen.
  - Toevoegen tijdens de sessie: een warming-up of cooling-down op tijd (loopband, fiets, crosstrainer, roeier, traploper of mobiliteit; minuten met de Crown), of een andere oefening uit de lijst van je sportschool met het gewicht van de vorige keer. Warming-up en cooling-down staan daarna ook op de kaart.
  - Hartslaggrafiek: de zones staan nu als gekleurde banden achter de lijn (Z1–2, Z3, Z4, Z5, zelfde kleuren als de balk eronder), zodat je ziet in welke zone je zat. De schaal loopt altijd van 55 tot 95 procent van je maximale hartslag (of verder als je daarbuiten komt).
  - Kleinere Watch (40/41 mm, ook de SE): grote cijfers worden tot 20 procent kleiner, de oefeningnaam past op één regel en de klok krimpt als hij niet past, zodat Set klaar niet onder de rand verdwijnt.
  - Invullen met de Crown: het gewicht gaat nu per 0,5 kg (was 0,1) en springt niet meer terug naar de beginwaarde tijdens het draaien. Wat je instelt blijft staan tot je de set afvinkt.
- Server: */api/phone* geeft de lijst sportschooloefeningen mee (`gymCatalog`) voor de Watch.

## 2.68.3 — 18 december 2026
- Sportschool: met **Sets bewerken** op de kaart pas je achteraf de gedane sets aan (herhalingen en kilo's), voeg je sets of een extra oefening toe of haal je ze weg. Een oefening die je erbij deed, staat ook op de kaart. Wat je met de hand bewaart, gaat voor: sets die later nog van de Watch binnenkomen, overschrijven het niet.

## 2.68.2 — 18 december 2026
- GymCoach Sync 2.4.2: een sync die bleef hangen hield alle volgende syncs tegen (*Nu synchroniseren* bleef draaien en nieuwe workouts gingen niet naar de server, tot je de app opnieuw opende). Na 3 minuten mag een nieuwe sync nu toch starten.

## 2.68.1 — 18 december 2026
- GymCoach Sync 2.4.1, reparaties na de eerste sessie in de sportschool:
  - Watch: na *Stop* bleef de sessie op "gestopt" hangen en werd de workout niet bewaard (nog een keer Stop gaf "Unable to perform Stop from current state stopped"). Nu toont de Watch *Workout opslaan…*; staat de sessie al op gestopt, dan rondt Stop hem af; hangt het opslaan langer dan 15 seconden, dan wordt de sessie toch beëindigd terwijl het opslaan doorloopt; komt "gestopt" niet binnen 10 seconden, dan wordt er toch opgeslagen.
  - Watch: herstel na een crash of update (`handleActiveWorkoutRecovery`): de lopende sessie wordt teruggenomen en, als hij al gestopt was, opgeslagen; sleutel, focus en afgevinkte sets worden onderweg bewaard.
  - iPhone: bleef "loopt" tonen als de Watch de sessie niet afsloot. Nu rondt de iPhone 40 seconden na "gestopt" zelf af, en tijdens het opslaan staat er *Niet wachten, sluiten*.
  - iPhone: de afgevinkte sets (`GCSets`) gingen niet mee naar de server; nu wel.

## 2.68.0 — 17 december 2026
- Sportschool: *Afdrukken* op de kaart (`GET /api/plan/gym.pdf?key=…`, `lib/gympdf.js`): één A4 in de stijl van GymCoach met duur, oefeningen, sets en rust, wat je nodig hebt, en per oefening een vak per set om op te schrijven wat je deed, plus ruimte voor notities.
- *Nodig*: per oefening de toestellen en spullen (leg press, kabelstation, dumbbells met het gewichtsbereik, bankje …; `gearOf`/`gearList` in `lib/gymex.js`, namen in `gymgear.*`), op de kaart en op de afdruk.

## 2.67.1 — 17 december 2026
- Plan, kaart Sportschool: één regel per oefening (naam, sets, ruilen en weghalen als kleine knoppen); "startgewicht" als sterretje bij de kilo's met één regel uitleg onder de lijst.

## 2.67.0 — 17 december 2026
- Sportschool met oefeningen: een sportschoolsessie krijgt oefeningen met toestellen en vrije gewichten (zoals bij Basic-Fit; 34 oefeningen in `lib/gymex.js`) die aanvullen op de Gym Monster-week: spiergroepen met een tekort (onder 6 sets) eerst, spieren die op een buurdag zwaar gaan achteraan, binnen de duur. Uitrusting in Instellingen → Training. Per oefening *Ruilen* of weghalen, en *Nieuw voorstel* op de kaart.
- Gewichten per oefening (los van de Gym Monster): de eerste keer een startgewicht, daarna eerst herhalingen tot de bovengrens en dan een stap zwaarder (toestel 5 kg, kabel 2,5, dumbbells 2).
- Sets afvinken op de Apple Watch komen via de workout in Apple Health (metadata `GCSets`) in een eigen logboek (`gymLog`). Ze tellen als echte sets in spierherstel en progressie (historie met sleutel `g-…`), in plaats van de schatting uit de focus.
- GymCoach Sync 2.4.0 en de Watch-app: pagina *Oefening* met set x van y, herhalingen en gewicht met de Digital Crown, *Set klaar* (ook met dubbeltik vanaf watchOS 11) en rusttimer met een tik op de pols. Waarschuwing na een minuut in zone 5. Herstel (fris / nog vermoeid) op het startscherm. Route bij wandelen, fietsen en hardlopen in Apple Health. Live Activity op de iPhone (vergrendelscherm en Dynamic Island). Complicatie op de Watch die de app opent. Oefeningen ook in Week op de iPhone.

## 2.66.0 — 17 december 2026
- Watch als centrale plek: ook wandelen, fietsen en hardlopen buiten start je op de Watch. De geplande buitensessies van de week staan erbij (*Start Wandelen*, deze week), en *Wandelen* staat er altijd, ook zonder plan. De Watch meet buiten ook de afstand; de workout telt via Apple Health mee voor het wandeldoel en de buitensessie van de week.
- `/api/phone`: buitensessies hebben `activity` (wandelen, fietsen …).
- GymCoach Sync 2.3.0: een workout die op de Watch begint, meldt zelf titel, soort en sleutel aan de iPhone (geen gok meer naar de sportschoolsessie van vandaag); buiten toont het live scherm de afstand, en het cijfer vraagt de iPhone alleen bij een sportschoolsessie.
- Reparatie iOS-build: `HKHealthStore.startWatchApp(with:completion:)` (was een verkeerd argumentlabel).

## 2.65.2 — 17 december 2026
- GymCoach Sync 2.2.0 en de Watch-app: starten zonder iPhone. De iPhone stuurt de open sportschoolsessies van deze week naar de Watch (WatchConnectivity); op de Watch staat *Start <naam>* met sleutel en focus, zodat de server de juiste sessie afvinkt, ook op een andere dag. *Start zonder plan* blijft.
- Watch: nieuwe pagina met de hartslag van de laatste 30 minuten als lijn, en de tijd per zone (Z1–2, Z3, Z4, Z5) als balk. Zones naar 220 min leeftijd (geboortedatum uit Apple Health), anders 190.
- iPhone: bij een gedane sportschoolsessie zonder cijfer staat in Week *Hoe ging het?* met 1–5.

## 2.65.1 — 17 december 2026
- GymCoach Sync 2.1.1: bouwt weer voor iOS 17. De iPhone gebruikt geen live-builder meer voor de gespiegelde sessie (die bestaat pas vanaf iOS 26); de Watch stuurt hartslag (nu, gemiddeld, max) en actieve energie zelf naar de iPhone, en de iPhone houdt de tijd en de pauzes bij.

## 2.65.0 — 17 december 2026
- Sportschoolsessie: een training buiten de Gym Monster zonder vaste oefeningen. Plan → + Nieuwe training → *Sportschool* met duur (30–90 min) en eventueel een focus (hele lichaam, bovenlichaam, benen, cardio). Gaat niet naar de Gym Monster; de AI-coach en de weekverdeling laten hem staan.
- Afvinken via Apple Health: een workout met de sleutel van de sessie (`GCPlanKey`, gezet door de Watch-app van GymCoach Sync 2.1) telt altijd, ook op een dag met een Gym Monster-training; anders telt een krachttraining van minstens 15 minuten op de geplande dag. Tijd, hartslag en kcal staan op de kaart en in de iPhone-app.
- Met focus telt de sessie mee in spierherstel en de spierkaart van de week, als schatting uit focus en duur (voorzichtig, factor 0,8); zonder focus alleen in het weekdoel.
- `POST /api/plan/gym-live`: start, stop en na afloop een cijfer 1–5 met notitie vanaf de iPhone; op het web en de telefoon staat de sessie dan op *Bezig*.
- Activiteiten bewaren `plan_key` en `focus` (nieuwe kolommen, vanzelf toegevoegd bij opstarten).
- GymCoach Sync 2.1.0: knop *Start sessie* op Vandaag en in Week, live scherm met tijd, hartslag en energie, samenvatting met cijfer; nieuwe Watch-app (`GymCoachWatch`). De iOS-build bouwt zonder `-sdk`, zodat de Watch-app voor watchOS wordt gebouwd.

## 2.64.0 — 2 december 2026
- Oefeningvenster: per set aanpassen. Herhalingen, kg, rust en de modus van de Gym Monster (standaard, excentrisch, isokinetisch, constant, spotter) per set, plus een set toevoegen of weghalen en *Alle sets gelijk*. De bovenste rij past alle sets tegelijk aan, ook de modus. Zelfde grenzen als de editor; wordt direct opgeslagen.
- Trainingseditor: knop *Bekijk* bij elke oefening, met de video, uitvoering en aandachtspunten in een venster boven de editor.

## 2.63.0 — 2 december 2026
- Oefeningvenster opnieuw ingedeeld en breder (980 px), zodat het zonder scrollen past. Links *Deze keer*: advies, sets, herhalingen, kg en rust, één samenvattingsregel (de tabel per set alleen als de sets verschillen of er een opwarmset is, anders ingeklapt), de vorige keer, je zwaarste set ooit en het geschatte 1RM. Rechts *Geschiedenis*: een grafiek van de laatste 8 keer (totaal en kg per set) en een tabel met gewone datums, de training waarin het was, het verschil met de vorige keer van hetzelfde soort training (circuit met circuit), het geschatte 1RM en je beoordeling. *Alle tonen* laat tot 30 keer zien. Uitvoering, aandachtspunten en spieren staan in tabbladen; de knoppen staan vast onderaan.

## 2.62.0 — 2 december 2026
- Spiervermoeidheid telt wandelingen mee. Een wandeling uit Apple Health van 20 minuten of langer belast kuiten (1,5 werkset per uur), bovenbenen en billen (0,75) en hamstrings (0,5). Het tempo uit afstand en duur weegt mee: onder 4,5 km/u ×0,5, tot 5,5 ×0,8, tot 6,5 ×1, tot 7,5 ×1,4, daarboven ×1,8; een wandeltocht ×1,3. Die vermoeidheid halveert elke 12 uur (een set 24 uur). Geldt voor het figuur op Overzicht, GymCoach Sync en de week als één plan.
- Nieuw plan: een training die je deze week al deed blijft ongewijzigd staan, en een zelf toegevoegde korte training blijft op zijn eigen dag. Een korte training van het nieuwe plan met dezelfde sleutel (K1) nam eerder zijn plaats en dag over.

## 2.61.2 — 2 december 2026
- Nieuw logo, meer het profiel van de Gym Monster: het scherm staat rechtop tussen de zijlijnen van de halter, met een losse lijn erboven. De zijlijnen en gewichten blijven op de stang gecentreerd, zodat het een halter blijft. `public/logo.svg`, de PNG-iconen en het app-icoon zijn opnieuw gemaakt.
- iPhone-app 2.0.2: nieuw app-icoon, en hetzelfde logo bij inloggen, in Over GymCoach en in Instellingen.

## 2.61.1 — 2 december 2026
- Brochure (nl, en, de) bijgewerkt: Voortgang met Rapport en Jaaroverzicht als PDF in plaats van Terugkijken en afdrukken; GymCoach Sync 2.0 in plaats van alleen-lezen; koppelen van Apple Health door in te loggen in de app; stappen van vandaag op Doel; uitleg (i) bij elke meting; polsgolfsnelheid komt van de weegschaal. Nieuwe pagina 13: Op de iPhone.
- `tools/brochure-render.ps1` maakt de pagina-PNG's en de PDF's met Edge (Segoe UI).
- README en handleiding in de app noemen de (i) bij elke meting op Lichaam.

## 2.61.0 — 2 december 2026
- Lichaam: elke meting heeft nu een (i) met uitleg, niet alleen FFMI, VO2max, polsgolfsnelheid en ECW/TBW. Een venster zegt wat het is, waar het vandaan komt (weegschaal, Apple Watch of berekend) en hoe je het leest, in vier talen. De vier metingen met een eigen venster en richtlijnen houden dat venster.
- Lange namen naast de (i) worden afgebroken in plaats van afgekapt ("Zenuwgezond-heid").

## 2.60.1 — 2 december 2026
- Jaaroverzicht: "sinds 15 dec" kreeg geen jaartal en leek daardoor een datum in de toekomst. Nu "sinds 15 dec 2025". In het rapport krijgen datums uit een ander jaar (trainingen, records) ook het jaartal.

## 2.60.0 — 2 december 2026
- Rapporten in één opmaak (ontwerp op het canvas). Op Voortgang staan nu twee knoppen: **Rapport (PDF)** en **Jaaroverzicht (PDF)**. Afdrukken is vervallen: dat drukte het scherm af, met knoppen, een lege kalender en 9 pagina's. Afdrukken doe je vanuit de PDF.
- Rapport (nieuw, lib/report.js): kop met naam, periode en datum van maken; samenvatting met acht tegels, een alinea in gewone taal en de drie weekgrafieken; de trainingen van de periode met het verschil tegen de vorige keer; kracht per spiergroep en per oefening; sets per spiergroep tegen de richtlijn 6–12 met label; balans als zin; spiermassa en volume; activiteit uit Apple Health; patronen in volzinnen; records met een gewone datum. Het heette nog "Terugkijken", met een te kleine inhoud. Komma's, gewone datums en een pijl die werkt (het standaardlettertype van PDF kent geen pijl; die tekent GymCoach nu zelf).
- Jaaroverzicht: dezelfde kop, tegels en kleuren als het rapport. Score en gewicht als lijn, trainingen per week (Gym Monster en buiten) en minuten. Weken vóór je eerste gegevens zijn grijs met "nog geen gegevens". De voettekst past.
- Bestandsnaam met de periode, bijvoorbeeld "GymCoach Voortgang 9 sep - 2 dec 2026.pdf".

## 2.59.1 — 2 december 2026
- iPhone-app 2.0.1: de app stopte direct bij het openen. De achtergrondtaak (elk kwartier) wordt nu eerst bij iOS aangemeld en pas daarna ingepland, en de afhandelingen van Apple Health draaien niet meer vast aan de hoofdthread.

## 2.59.0 — 2 december 2026
- Server voor de nieuwe iPhone-app (GymCoach Sync 2.0). /api/phone geeft nu ook de zeven dagen van de week met de status per training, de training van vandaag met het tijdstip, het logboek (Gym Monster-trainingen en wandelingen uit Apple Health), de nieuwste training met het volume tegen de vorige keren, afwijkende wegingen, de activiteitsdoelen van deze week, het stappengemiddelde, de gemiddelde inname en de spiergroepen met een tekort. Een oudere app negeert die velden.
- Nieuw: GET /api/phone/workout (rapport van één training met de beoordeling per oefening), POST en DELETE /api/phone/health-link. Daarmee koppelt de iPhone-app Apple Health zelf na het inloggen, met een eigen sleutel naast die van Health Auto Export (de ene vervangt de andere niet).
- Doel: de kaart Stappen toont nu de stappen van vandaag (tot de laatste sync), met het gemiddelde van de vorige dagen eronder. Eerst stond daar alleen het gemiddelde, waardoor het leek alsof het de stappen van vandaag waren. Bij gewicht en spiermassa staat de datum van de laatste meting ("gemeten di 1 dec"), ook in de iPhone-app.
- Instellingen → Apple Health en de handleiding: GymCoach Sync koppel je nu door in de app in te loggen; er staat "GymCoach Sync gekoppeld" zodra dat gebeurd is. De koppelsleutel is alleen nog nodig voor Health Auto Export.
- GymCoach Sync 2.0 (iPhone): vijf tabbladen (Vandaag, Week, Trainingen, Doel, Lichaam), instellingen achter het tandwiel. Eten en stappen live uit Apple Health; training op de Gym Monster zetten; na de training het rapport beoordelen; korte training op een vrije dag; gewicht invoeren; afwijkende weging verwijderen of toch meetellen. Synchroniseren: workouts direct, de rest ongeveer elk kwartier en bij openen; overal via internet, alleen thuis is een keuze. Meldingen per soort. Widgets: Vandaag (klein, middel, groot) en Week, en op het vergrendelscherm losse ringen, meters en rechthoeken.

## 2.58.1 — 2 december 2026
- Korte training: een cardio-circuit (of een andere korte training) op de dag ervoor of erna telt niet meer als zwaar getraind. Daardoor werden bijna alle spiergroepen afgeraden, ook de echte tekorten zoals kuiten.
- Onderrug (via het heupscharnier), adductoren, trapezius en onderarmen staan nu ook in de keuze; de laatste drie met oefeningen uit de catalogus.
- Alleen echte tekorten (onder de 6 sets) staan vanzelf aan, het grootste tekort eerst. Onderarmen en trapezius worden niet vanzelf aangezet. Zonder tekort staat niets aan, in plaats van de twee laagste spiergroepen.
- De naam van de korte training volgt de gekozen spiergroepen. Kreeg een gekozen spiergroep geen oefening, dan meldt GymCoach dat.

## 2.58.0 — 2 december 2026
- Korte training op een vrije dag: in de weekstrook op Plan heeft elke rustdag (vandaag of later) de knop + Korte training. Een venster toont per spiergroep de sets van deze week (zoals bij Spiergroepen deze week); de spiergroepen onder de 6 sets staan al aan, spiergroepen die de dag ervoor of erna al zwaar trainen worden afgeraden. Kies tot 4 spiergroepen en 15, 20, 25 of 30 minuten.
- De training wordt samengesteld met dezelfde regels als de korte dagen in een nieuw voorstel, staat vast (blijft bij een nieuw voorstel) en is een concept tot je hem op de Gym Monster zet. Een oefening die deze week al gepland staat, komt alleen terug als een gekozen spiergroep anders niets krijgt.
- Nieuw: GET /api/plan/short-options en POST /api/plan/short.

## 2.57.1 — 2 december 2026
- Handleiding, De schermen: herschreven voor de zes tabbladen (Overzicht, Plan, Doel, Lichaam, Voortgang, Instellingen), in vier talen, met nieuwe schermafbeeldingen (oranje nummers per blok en close-ups). Ook In het kort, Man, vrouw en leeftijd (leeftijd uit de geboortedatum) en Hoe GymCoach meet verwijzen niet meer naar Training en Terugkijken.
- De schermafbeeldingen training.png, terugkijken.png en overzicht-herstel.png zijn vervallen.
- Grafiek Inname en de streeflijn: de gekleurde achtergrond loopt niet meer buiten de grafiek.

## 2.57.0 — 2 december 2026
- Doel aanpassen opent een venster in plaats van het lange formulier onderaan de pagina.
- Bovenaan kies je Afvallen, Gewicht houden, Aankomen of Alleen kracht. Je vult een streefgewicht in (geen verschil met een minteken meer) en een einddatum, met snelkeuzes voor 8, 16 en 26 weken. Spiermassa erbij in kg, met het percentage ernaast. Krachtdoelen hebben ook een einddatum.
- Rechts staat direct wat het doel betekent: eten en eiwit per dag, tempo, einddatum en of het haalbaar is. Te snel: één knop zet de vroegst haalbare datum. Daarvoor is er /api/goal/preview, dat niets bewaart.
- Een deel dat je niet wijzigt, blijft precies zoals het was en begint dus niet opnieuw.
- Stappen en activiteiten staan in hetzelfde venster, onder Bewegen.

## 2.56.0 — 2 december 2026
- Onmogelijke wegingen worden herkend: een gewicht dat minstens 3 kg én 4% afwijkt van de metingen in de drie weken ervoor en erna (bijvoorbeeld iemand anders op de weegschaal). Zo'n meting telt niet mee in de grafieken, het doel, de gezondheidsscore en de AI-coach.
- Een melding op Overzicht, Lichaam en Doel noemt de meting en het gewicht eromheen, met de keuze Verwijderen of Toch meetellen. Bij Alle metingen staat zo'n meting met het label "telt niet mee".
- Een verwijderde Withings-dag komt bij een volgende sync (ook "Historie opnieuw ophalen") niet terug.
- De gezondheidsscore wordt opnieuw berekend zonder de afwijkende meting.

## 2.55.1 — 2 december 2026
- De themaknop (donker, licht, automatisch) staat weer in de menubalk, naast Sync. In het gebruikersvenster kan het ook nog.

## 2.55.0 — 2 december 2026
- Tabblad Lichaam heet nu ook zo bovenaan. Withings staat als kopregel onder de titel: gekoppeld of niet, de laatste meting, en Nu ophalen, Meting toevoegen of Withings koppelen.
- Gezondheidsscore compacter: het getal met een label (Goed, Redelijk, Aandacht) in plaats van een gekleurde rand, de vier onderdelen als balken ernaast, de grafiek op een vaste schaal van 0 tot 10. De metingen staan ingeklapt onder Per meting.
- Samenstelling in drie groepen: samenstelling (gewicht, vet% en spiermassa groot, met verloop), hart en vaten, conditie en overig. Elke meting heeft een label Goed, Let op of Aandacht in plaats van een gekleurde rand. Klik op een meting voor de grafiek, zoals eerder.
- Herstel (rusthartslag en HRV tegen je trainingsminuten) staat nu bij Lichaam, steeds over de laatste 8 weken.
- Instellingen: "Lichaam en doelen" heet Profiel. Het geboortejaar is weg; de leeftijd komt uit de geboortedatum. De tekst bij de stappen zegt nu dat je het doel bij Doel instelt.

## 2.54.0 — 2 december 2026
- Nieuw tabblad Doel. Bovenaan de stand per doel: gewicht, spiermassa, kracht per spiergroep, stappen (gemiddelde van 28 dagen) en elke activiteit deze week, met een balk naar het einddoel en Op schema, Let op of Gehaald.
- Kaart Vandaag eten: wat je nog kunt eten en het eiwit tegenover wat je al at. De berekening staat achter "Hoe is dit berekend?".
- Calorieën en gewicht staat nu bij Doel, steeds over de laatste 12 weken.
- Per dag toont de laatste 7 dagen, nieuwste eerst, zonder kolommen zonder gegevens; "Alle dagen" toont de rest.
- Het formulier "Doel stellen" is ingeklapt; "Doel aanpassen" opent het. Zonder doel staat het open.
- /api/goal geeft ook wat je deze week deed per activiteitsdoel en een samenvatting van je stappen.

## 2.53.0 — 2 december 2026
- Training en Terugkijken zijn samen het tabblad Voortgang. Eén periode bovenaan geldt voor alles; Afdrukken, PDF en Jaaroverzicht staan ernaast.
- Een schakelaar met vijf onderdelen: Samenvatting, Trainingen, Kracht, Spiergroepen en Activiteit. De keuze blijft bewaard; pijltjestoetsen werken ook.
- Kracht: klik op een oefening in de tabel en de grafiek erboven toont die oefening.
- Afdrukken en PDF nemen alle onderdelen mee.
- Herstel en Calorieën en gewicht staan voorlopig bij Activiteit; ze verhuizen naar Lichaam en Doel.

## 2.52.0 — 2 december 2026
- Nieuw tabblad Plan. Bovenaan een weekstrook van maandag tot zondag: per dag de trainingen met hun status, of Rust; vandaag is omlijnd. Sleep een training naar een andere dag om hem te verplaatsen. Trainingen zonder dag en buitentrainingen staan eronder.
- Status per training: Concept, Op toestel, Gewijzigd (na het zetten) of Gedaan.
- Zet de week op Gym Monster: één knop voor alle concepten en gewijzigde trainingen; de bevestiging noemt ze. Nieuw voorstel staat onder ⋯; AI-coach advies is een gewone knop. Grotere pijlen voor de week.
- Spiergroepen deze week: het figuur toont de sets in blauw met de legenda (zoals de staven). Standaard de top 8 met "toon alle". Achter de staven de richtlijnband van 6–12 sets. Vermoeidheid staat alleen als label bij spiergroepen die vermoeid zijn.
- Trainingskaarten tonen de oefeningen meteen (sets × herhalingen · kg, ↑ bij zwaarder) en zijn zo hoog als hun inhoud. Eén hoofdknop (Zet op Gym Monster, Opnieuw op toestel of Bekijk training) en Bewerken; Vastzetten, Terugzetten, AI-advies, Controleer, Vervangen en Wissen staan in het menu ⋯ (Wissen in rood, onderaan). Het lichaamsfiguur per kaart is weg; het staat in het trainingsoverzicht.
- Sjablonen en programma’s op je Gym Monster staan ingeklapt onder Beheer.
- De weekstrook en de kaarten zijn gebouwd met lit-html (`public/app/plan-view.js`); de gegevens komen uit `public/app/plan-model.js` (met tests). Een gekozen spiergroep tekent de kaarten opnieuw in plaats van de pagina achteraf aan te passen.

## 2.51.0 — 2 december 2026
- Menubalk: logo, tabbladen en Sync in één balk. De syncstatus is kort (vandaag alleen de tijd; de volledige datum in de tooltip). Taal en thema kies je in het gebruikersvenster (klik op je avatar); op een smal scherm staan de tabbladen onder het logo.
- Overzicht: achter de datum staat de week ("Woensdag 2 december · week 49"); alleen de eerste letter is een hoofdletter.
- Kracht in vier kolommen met de lijn onder het getal; het geschatte 1RM en het percentage staan in de notatie van je taal (41,3 in plaats van 41.3).
- Trainingskalender als strook van 8 weken, oudste links: per week het aantal tegen het weekdoel, per dag de kleur van de minuten. Datum, minuten en trainingen staan in de tooltip; een klik opent de dag. Een stip is een dag met alleen een activiteit uit Apple Health. Kalender en Plan deze week staan elk over de volle breedte.

## 2.50.1 — 2 december 2026
- Het intensiteitsfiguur (Plan deze week, trainingsoverzicht, editor) heeft vaste blauwe trappen. In het donkere thema: hoe lichter het blauw, hoe meer sets een spiergroep krijgt. In het lichte thema: hoe voller het blauw, hoe meer (lichtblauw valt op wit weg).
- Bij Plan deze week en in het trainingsoverzicht staat een legenda: geen, weinig, gemiddeld en veel sets (deze week of in deze training).
- Het vermoeidheidsfiguur houdt groen → amber → rood: dat is een status, geen hoeveelheid.

## 2.50.0 — 2 december 2026
- Nieuw Overzicht. Bovenaan staat de kaart Vandaag: de volgende training (tijd, oefeningen, sets en gepland volume, de oefeningen als labels, Zet op Gym Monster en Bekijk in plan), het weekdoel met de reeks, het herstel en de drie meest vermoeide spiergroepen. Een klik op een spiergroep toont die in het spierherstel.
- Daaronder vier tegels van deze week: volume, trainingstijd, lichaamsgewicht en de gezondheidsscore met een kleine lijn. Historie gaat naar de volledige score op Lichaam. De reeks staat nu bij het weekdoel.
- Zonder gezondheidsstatus staat er één regel met de knop in plaats van een volle kaart.
- Spierherstel bij Alle groepen: de drie meest vermoeide groepen in kleur, de rest grijs, met + N andere groepen in de legenda.
- De kaart Vandaag en de tegels zijn gebouwd met lit-html (`public/app/today.js`); de gegevens komen uit `public/app/today-model.js` (met tests). lit-html 3.3.3 staat als bestand in `public/vendor/lit-html/` (BSD-3-Clause); geen npm, geen build-stap.

## 2.49.1 — 2 december 2026
- `public/app.js` is opgesplitst in modules per tabblad in `public/app/` (core, charts, nav, start, overview, plan, exercise, goal, body, stats, workouts, review, settings, about, templates). De code is letterlijk verplaatst; de app werkt en ziet er hetzelfde uit (alle tabbladen, dialogen en instellingen pixel voor pixel vergeleken).
- Variabelen die een andere module wijzigt, gaan via een setter (`setState`, `setGoalView`, `setBodyCompRange`, `setBodySegRange`, `assignTheme`). Bij een verlopen sessie laadt `api()` het inlogscherm dynamisch, zodat de kern niet van Instellingen afhangt.
- De vertaalcheck neemt `public/app/` mee.

## 2.49.0 — 2 december 2026
- Nieuwe bouwstenen in `style.css`: lagen (`--surface`, `--surface-2`, `--surface-3`), een datakleur (`--data`), statuskleuren (`--ok`, `--attn`, `--warn`), hoeken (6, 10 en 16 px), een letterschaal en afstanden.
- Oranje is alleen nog voor knoppen, het actieve tabblad en selectie. Grafieken, kalender, staven, weekring, spierkaart en jaaroverzicht zijn blauw. Een kleurreeks begint met blauw.
- Kaarten zonder rand; de kaart met de volgende training zonder oranje waas. Knoppen zijn vlakken die bij hover een rand krijgen. Het actieve tabblad is een lichter vlak.
- Vermoeidheid loopt van groen via amber naar rood.
- Cijfers zijn overal even breed. Kleine lettergroottes volgen de schaal (12 en 13 px).
- Dialogen en tabbladen komen kort in beeld; dat staat uit bij minder beweging (`prefers-reduced-motion`).

## 2.48.6 — 2 december 2026
- Beveiliging: elke pagina krijgt een Content-Security-Policy. Scripts komen alleen van de eigen server; een inline script mag alleen met de nonce van dat verzoek. Geen frames, plugins of externe bronnen. Daarbij `Referrer-Policy: same-origin`.
- De supersetletter van een oefening wordt overal ontsnapt (weekplan en editor). Een gedeeld sjabloon met een gemaakte letter kon zo HTML in het scherm van een andere gebruiker zetten. De server bewaart nu alleen letters en cijfers als supersetletter, bij het plan en bij sjablonen.
- De twee inline `onclick`'s (naar Overzicht en naar Lichaam) zijn vervangen door `data-go-tab`.

## 2.48.5 — 2 december 2026
- De architectuurbeschrijving (`documentatie/ARCHITECTUUR.md`) is bijgewerkt. Daarin staan nu de vier talen, de modules voor spierherstel, weekverdeling, weekdagen, doel, activiteitsdoelen, gezondheidsscore, gezondheidsstatus, jaaroverzicht, telefoon en handleiding, de browsermodules voor hulpmiddelen, warming-up, weekringen en periodekeuze, de tabel `health_scores`, de nieuwe routes en de tests.

## 2.48.4 — 30 november 2026
- Na een gedane training staat het werkelijke getal onder het geplande: tijd, volume, sets en oefeningen. De extra tegels ernaast zijn weg.

## 2.48.3 — 30 november 2026
- De percentages vermoeid in het trainingsoverzicht staan kleiner: het getal op 12 px, het woord eronder lichter.

## 2.48.2 — 30 november 2026
- De calorieschatting in de editor volgt de Gym Monster. Krachttraining is 3,5 MET over de hele duur, rust inbegrepen. 8 MET rekende de rust als hard werk en kwam ongeveer twee keer zo hoog uit (740 tegen 329 kcal).

## 2.48.1 — 30 november 2026
- Het volume op het weekplan is hetzelfde getal als in de editor. Bij twee handgrepen tellen beide kanten mee.

## 2.48.0 — 30 november 2026
- Een gewone training op het toestel duurt minstens 60 minuten: kracht en het cardio-circuit. De schuif is het maximum als die hoger staat. Een dag zakt daar niet meer onder. Cardio buiten houdt de tijd van de schuif. Een deloadweek mag korter.
- Korte trainingen op de vrije dagen tussen de gewone trainingen duren 25–30 minuten en staan in het weekplan, ook tussen de laatste en de eerste dag van de week. Ze pakken de spiergroepen die in de gewone dagen minder sets krijgen, en slaan de hoofdspier van de dag ervoor en erna over. Bij een nieuw plan staat het vakje aan.

## 2.47.17 — 30 november 2026
- Zenuwgezondheid is de geleiding aan de voeten (Withings-type 167, in µS), niet de score van 0 tot 100. Onder 40 is ernstig, 40–60 matig, vanaf 60 geen stoornis. De tegel, de grafiek en de gezondheidsscore gebruiken die grenzen. De volgende Withings-sync haalt de historie opnieuw op.

## 2.47.16 — 30 november 2026
- Zenuwgezondheid slaat een geleiding met een decimaal niet meer op (zoals 48,2). Dat is geen score van 0 tot 100. De tegel en de grafiek houden daardoor de laatste echte score. Een latere sync met alleen type 167 vervangt die score niet. Type 196 wordt apart opgevraagd, omdat een lange lijst hem niet altijd meestuurt. De volgende Withings-sync haalt de historie opnieuw op.

## 2.47.15 — 30 november 2026
- Zenuwgezondheid is de score van 0 tot 100. Withings-type 196 (Nerve Response Score) gaat voor. Ontbreekt die, dan telt de hoogste van type 158 en 159 (linker- en rechtervoet). Type 167 blijft alleen de terugval. De huidgeleiding (type 229) wordt niet opgeslagen. De volgende Withings-sync haalt de historie opnieuw op.

## 2.47.14 — 30 november 2026
- Bij de Withings-weegschaal staat naast Nu ophalen ook Historie opnieuw ophalen. Die haalt alle dagen opnieuw op, zodat bestaande metingen (ook de zenuwscore) worden ververst. Nu ophalen zelf blijft alleen de nieuwe metingen ophalen. Een handmatige meting blijft staan.

## 2.47.13 — 30 november 2026
- De kaart Deze week telt alleen wat er deze kalenderweek echt gedaan is. Maandagochtend begint die op 0 sets, 0 trainingen en 0 minuten, ook als het plan nog van vorige week is. De balk en de stand volgen die telling. Het weekdoel rechts bleef al op 0.
- Zenuwgezondheid is de Withings Nerve Health Score van 0 tot 100. De huidgeleiding in µS overschrijft die score niet meer. De lichaamstegel en de gezondheidsscore gebruiken hetzelfde getal. Groen is vanaf 50; Withings noemt dat normaal. De score schuift niet nog eens voor leeftijd, want Withings heeft leeftijd en geslacht er al in verwerkt. De volgende Withings-sync haalt de historie opnieuw op.

## 2.47.12 — 28 november 2026
- Spiervermoeidheid toont overal percentage vermoeid (grid, figuur, grafiek en popup), niet percentage hersteld. De kleuren blijven groen (uitgerust) tot rood (vermoeid). GymCoach Sync 1.14.3 doet hetzelfde.

## 2.47.11 — 28 november 2026
- Op de trainingskaart staan iconen van de hulpmiddelen die de oefeningen gebruiken, naast het lichaamsschema.

## 2.47.10 — 28 november 2026
- De minuten op Deze week zijn de gymsessies, dezelfde als de teller Trainingen. Een wandeling of andere buitensessie telt daar niet bij; die houdt een eigen doel. Gedaan blijft de kloktijd van de gekoppelde training.

## 2.47.9 — 28 november 2026
- GymCoach Sync 1.14.2 onthoudt de periode bij de lichaamsgrafiek (3 maanden, jaar of alles), per gebruiker op het toestel. Na opnieuw openen of opnieuw inloggen staat dezelfde keuze weer.

## 2.47.8 — 28 november 2026
- De periode bij Terugkijken, de lichaamssamenstelling en de segmenten blijft staan, per gebruiker en per scherm. Na herladen of opnieuw inloggen staat dezelfde keuze weer.

## 2.47.7 — 28 november 2026
- Elke volledige ronde van het weekdoel is een eigen ring. Vijf van drie is een volle ring en een tweede op twee derde; zeven van drie is twee volle ringen en een derde op een derde. Elke volgende ring is iets helderder. GymCoach Sync 1.14.1 tekent dezelfde ringen.

## 2.47.6 — 27 november 2026
- De bicepscurl van vrijdag 12–15 telt in dat blok, ook als het dagdeel al begonnen is: drie sets vol en de lat pulldown half, tot de sets gelogd zijn.

## 2.47.5 — 27 november 2026
- De vermoeidheid van een gedane training valt in het blok van de stip, ook als de sets een ander uur hebben.
- Een meewerkende spier, zoals de biceps op vrijdag, telt half mee. De kleur begint bij de eerste punten, niet pas bij 20%.

## 2.47.4 — 27 november 2026
- Het figuur en de witte lijn in het raster tonen hetzelfde getal. Een training die vandaag al gedaan is, telt niet nog een keer op het latere stipje.

## 2.47.3 — 27 november 2026
- Een gedane training zonder kloktijd telt in het blok van de stip, niet in het blok erna.

## 2.47.2 — 27 november 2026
- Een blok van 6 uur is een kwart dag. De vermoeidheid halveert in 24 uur, dus na vier blokken is de helft er nog.

## 2.47.1 — 27 november 2026
- Het figuur en het raster op de witte lijn gebruiken dezelfde vermoeidheid van de gedane sets. Een training die nog komt telt alleen de hoofdspier; de halve last van een meewerkende spier telt niet mee. Onder 20% is het raster hetzelfde groen als het figuur.

## 2.47.0 — 26 november 2026
- Vermoeidheid halveert nog elke 24 uur, en daalt minstens 25 punten per dag. Onder 25 punten is de last de volgende dag 0. Hetzelfde geldt voor het raster, het figuur en de widgets. 90 punten is na een dag 45, 40 punten wordt 15, 20 punten wordt 0.

## 2.46.9 — 26 november 2026
- Vermoeidheid halveert elke 24 uur, in het herstelraster, het spierfiguur en de widgets. Een last van 90 punten is na één rustdag 45 en na twee rustdagen 22,5.

## 2.46.8 — 26 november 2026
- Het herstelraster toont vermoeidheid, niet het herstelpercentage. Op een rustdag daalt dat getal met de halfwaardetijd van 48 uur. Er komt geen last bij van een geplande of meewerkende set buiten de stip.

## 2.46.7 — 26 november 2026
- Het herstelraster toont de echte daling op een rustdag. De halfwaardetijd blijft 48 uur; die is aan het eind maar een paar punten, en die punten waren weg door afronden en één groene kleur onder 20.

## 2.46.6 — 26 november 2026
- Bij Sets per spiergroep staan het aantal sets en het procent op één regel, direct achter de balk.

## 2.46.5 — 26 november 2026
- De widgets lezen een korte samenvatting uit de App Group, dezelfde cijfers als het scherm. Weekdoel, score, spieren, vandaag en calorieën blijven niet op 0 staan. De kaart toont een groot getal, de regels ernaast en een strook onderaan.

## 2.46.4 — 26 november 2026
- De widgets tonen de gegevens van het scherm: gezondheidsscore, weekdoel met ringen, het spierfiguur (groen tot rood), de training van vandaag, en calorieën met streef, onderhoud, BMR en inname. Ze staan op het thuisscherm en het vergrendelscherm, in de kleuren van de app.

## 2.46.3 — 26 november 2026
- De vier widgets heten in de kiezer GymCoach Sync, dezelfde naam als de app. Ze staan op het thuisscherm (klein, middel en groot) en op het vergrendelscherm (cirkel, rechthoek en één regel).

## 2.46.2 — 26 november 2026
- Versienummer opgehoogd zodat een nieuwe TestFlight-build in de wachtrij komt.

## 2.46.1 — 26 november 2026
- De TestFlight-build zet de App Group op beide App ID's voordat het archief wordt gemaakt. Het eerste archief weigerde omdat het profiel die groep nog niet kende.

## 2.46.0 — 26 november 2026
- GymCoach Sync 1.14.0 heeft vier widgets voor het vergrendelscherm: weekvoortgang (voor op schema, op schema of achter), de training van vandaag, de meest vermoeide spiergroep en het calorietekort. Ze lezen het scherm dat de app al heeft. Het scherm stuurt nu ook weekStand mee, dezelfde stand als de kaart op Overzicht.

## 2.45.0 — 26 november 2026
- Op Overzicht staat een kaart voor deze week. Die zet de sets die je al deed naast wat er op dit uur al aan de beurt was, en zegt of je voorloopt, op schema zit of achterloopt. Eronder staat het plan van deze week naast vorige week: trainingen, sets, minuten en gepland volume.

## 2.44.2 — 26 november 2026
- Op Inname en de streeflijn telt een voorbije dag de echte beweging uit Apple Health, niet het gemiddelde. De kleur vergelijkt de inname met dat onderhoud en die streeflijn. Vandaag blijft het gemiddelde van 7 dagen, en dat gaat omhoog als er die dag een training gepland is.

## 2.44.1 — 26 november 2026
- Het lichaamsschema op het weekplan toont de vermoeidheid: onder 20% groen, tot 75% van groen naar oranje, tot 100% van oranje naar rood. Boven 100 punten blijft rood en het getal loopt door. De set-aantallen blijven ernaast staan.

## 2.44.0 — 26 november 2026
- Als de AI-coach aan staat, loopt die het plan van de komende week na. Hij vergelijkt het met de laatste weken, wat je haalde, de trend en het herstel. Hij mag alleen een oefening ruilen uit de catalogus, of de pasvorm van de training voorstellen: balans, een dubbele oefening, de lengte, de warming-up en de cooldown. Gewicht en herhalingen blijven van de app. Je ziet het verschil en kiest zelf. Staat de coach uit, of het vinkje uit, dan wordt hij niet gevraagd.

## 2.43.4 — 26 november 2026
- Spiervermoeidheid kleurt onder 20% groen, van 20% tot 75% van groen naar oranje, en van 75% tot 100% van oranje naar rood. Boven 100 punten blijft de kleur rood en het getal loopt door, in het lichaamsschema, de balk en het weekoverzicht.

## 2.43.3 — 26 november 2026
- Tussen de streeflijn en de ruststofwisseling kleurt de bovenste helft groen, het kwart daaronder geel en het kwart het dichtst bij de BMR rood. De kleur vult de hele kolom. Onder de BMR blijft de dag leeg. Een overschot is rood alleen boven onderhoud.

## 2.43.2 — 26 november 2026
- Een groot tekort wordt geel vanaf het midden tussen de streeflijn en de ruststofwisseling. De kleur vult de hele kolom. De hover is donker, zodat het witte onderhoudsstip en de som leesbaar blijven; elke berekening staat op een eigen regel.

## 2.43.1 — 26 november 2026
- De innamegrafiek kleurt ruimer. Onder de streeflijn blijft groen, ook bij een groter tekort. Geel pas als de inname minstens 10% van het onderhoud boven de streeflijn zit. Rood alleen boven onderhoud. Onder de ruststofwisseling blijft de dag leeg. De hover, ook op het kleine lijntje, toont hoe de streeflijn is opgebouwd, het doeltekort en het tekort van die dag.

## 2.43.0 — 26 november 2026
- De grafiek Inname en de streeflijn, en het lijntje bij Doel op het overzicht, tonen ook onderhoud (wat het lichaam nodig heeft) en de ruststofwisseling (BMR, als je niets doet). Het verschil met de streeflijn blijft zichtbaar. De achtergrond kleurt het tekort: groen als het bij het doel past, geel als het iets te veel of te weinig is, rood als het ver uit de buurt ligt.

## 2.42.0 — 25 november 2026
- Warming-up en cooldown bewerk je hetzelfde als de oefeningen: sets, rust, modus, superset, wisselen en verwijderen. Een oefening op tijd (Bird Dog, wandelen) houdt seconden; kilo geldt daar niet.

## 2.41.7 — 25 november 2026
- Het oefeningenvenster heeft één schuifbalk. Rechtsboven staat een sluitknop die blijft staan tijdens het scrollen; dezelfde knop staat op elk venster.

## 2.41.6 — 25 november 2026
- In het oefeningenvenster toont het paneel naast de video de spierkaart. Dat vlak was leeg: alleen de donkere achtergrond, met de namen en hoofdspier/meewerkend langs de rand.

## 2.41.5 — 25 november 2026
- In Oefening toevoegen sluit het oefeningenvenster alleen zichzelf. Escape en de achtergrond van dat venster laten de lijst, de filters en de scrollpositie staan.

## 2.41.4 — 25 november 2026
- Laatste keren haalt de kilo niet meer uit het losse veld weight van de set. Daar stond bij de rope pushdown het aantal herhalingen (22), en 14 kg stond in de lijst per herhaling. De rij toont nu 22/22 op 14 kg; het totaal blijft 616.

## 2.41.3 — 25 november 2026
- Voor de cijfers staat het woord inspanning: Inspanning: 1 eenvoudig, 3 gemiddeld, 5 zwaar.

## 2.41.2 — 25 november 2026
- Bij de cijfers na een training staat op één regel wat ze betekenen: 1 eenvoudig, 3 gemiddeld, 5 zwaar.

## 2.41.1 — 25 november 2026
- Eén beoordeling stuurt het plan van de week erna: eenvoudig (1 of 2) een stap omhoog, zwaar (4 of 5) 10% lichter, gemiddeld hetzelfde. Staat dat plan er al, dan passen de sets zich aan zodra je het cijfer opslaat.

## 2.41.0 — 25 november 2026
- Na een training beoordeel je elke oefening van 1 (eenvoudig) tot 5 (zwaar). Twee keer eenvoudig na elkaar zet de volgende keer een stap omhoog, twee keer zwaar maakt hem 10% lichter, gemiddeld houdt het plan.

## 2.40.2 — 24 november 2026
- Het wisselvenster blijft dicht tot je een oefening wisselt. Het stond onderaan elke tab.

## 2.40.1 — 24 november 2026
- Het wisselvenster houdt één vaste maat. Foto's en uitvoering scrollen daarbinnen, ook als je over een andere oefening gaat.

## 2.40.0 — 24 november 2026
- Bij het wisselen toont een klik op de naam de foto's en de uitvoering. Wisselen blijft een aparte knop. Die foto's blijven op de server staan in data/media.

## 2.39.1 — 24 november 2026
- In het oefeningvenster staat de lijst met de laatste vijf keer op de plaats van "vorige keer" en de rustzin. De uitvoering staat naast de video, en het venster is weer smaller en duidelijker een popup.

## 2.39.0 — 24 november 2026
- De laatste vijf keer staan naast het advies, bij "vorige keer". Elke set toont herhalingen × kilo, en die vijf keer het totaal van de getoonde sets.

## 2.38.0 — 24 november 2026
- In het oefeningvenster staan rechts de laatste vijf keer dat je die oefening deed: datum, sets, kilo en de rust als die bekend is.

## 2.37.0 — 23 november 2026
- In de oefeningkiezer filter je op materiaal: stang, bank, handgrepen, touw, heupgordel, roei- en skihandvat of mat. Geen keuze toont alles; meerdere keuzes tonen oefeningen die minstens één ervan gebruiken.

## 2.36.3 — 23 november 2026
- Een eigen training zonder dag krijgt op de kaart een dag en een tijdstip. Daarna verplaats je hem via het bolletje in het herstel.

## 2.36.2 — 22 november 2026
- Op de trainingskalender toont de weeknaam een samenvatting: doel, trainingen, activiteiten, minuten, kcal en de dagen.

## 2.36.1 — 22 november 2026
- De dagpopup in de kalender ligt duidelijker boven de pagina en noemt bij het dagtotaal ook de kcal.

## 2.36.0 — 22 november 2026
- Bij een nieuw plan kun je optioneel korte trainingen op de dagen tussen de gewone trainingen zetten, voor één spiergroep die daar niet de hoofdspier is.

## 2.35.12 — 22 november 2026
- Op Lichaam zoom je een periode in door een rechthoek over de samenstellingsgrafiek te slepen.

## 2.35.11 — 21 november 2026
- GymCoach Sync 1.13.12 toont de witte lijn op het herstelraster, op de juiste dag en de juiste plek in het blok.

## 2.35.10 — 21 november 2026
- GymCoach Sync wordt gebouwd met de iOS 27 SDK (Xcode 27).

## 2.35.9 — 21 november 2026
- In Over de jaren toont een maand alleen de maandnaam, en je kiest de balken (minuten, trainingen of volume) en de lijn (gewicht, spiermassa of vet%).

## 2.35.8 — 21 november 2026
- Terugkijken toont over alle jaren het gewicht als lijn en de trainingsminuten per maand als balk.

## 2.35.7 — 21 november 2026
- Progressie per oefening vergelijkt de laatste twee weken, met per week de mediaan van het geschatte 1RM.
- GymCoach Sync 1.13.11 heeft op Overzicht een knop Sync nu.

## 2.35.6 — 18 november 2026
- De gezondheidsstatus wordt opnieuw opgebouwd als het model midden in een zin stopt, en een afgekapte staart wordt niet bewaard.

## 2.35.5 — 17 november 2026
- In het weekherstel staat een witte lijn op het huidige moment: de juiste dag en de juiste plek binnen het blok van 6 uur.

## 2.35.4 — 16 november 2026
- Het jaaroverzicht toont de gezondheidsscore per week, zodat de verandering over het jaar te zien is.

## 2.35.3 — 16 november 2026
- Het jaaroverzicht telt alle trainingen. Per week een staaf, en de trainingen gestapeld per soort sport.

## 2.35.2 — 16 november 2026
- Wandelen en andere activiteiten buiten de Gym Monster horen bij de hele week, niet bij één dag en uur. GymCoach Sync 1.13.10 toont hetzelfde.

## 2.35.1 — 16 november 2026
- GymCoach Sync 1.13.9 draait mee: staand en liggend. Ondersteboven blijft uit.

## 2.35.0 — 16 november 2026
- Op Terugkijken opent Jaaroverzicht een PDF van één pagina: lijnen voor gewicht, oefeningen en duur per week over de laatste 52 weken, plus de gezondheidsscore en de belangrijkste cijfers. Alleen Gym Monster-trainingen.

## 2.34.14 — 16 november 2026
- De vergelijking in het trainingsrapport telt alleen de Gym Monster-sessie. Een wandeling op dezelfde dag telt niet meer mee in duur, calorieën of hartslag.

## 2.34.13 — 16 november 2026
- Een training die je vandaag zwaarder hebt gedaan telt zo mee in het weekherstel. Het geplande aantal sets geldt alleen zolang die oefening nog niet gedaan is.

## 2.34.12 — 16 november 2026
- In Bewerken kies je met Opnieuw een andere warming-up of cooldown voor die ene training. Toevoegen, weghalen en de seconden aanpassen blijven.

## 2.34.11 — 16 november 2026
- Warming-up en cooldown wisselen per training en per week. De oefeningen komen uit de catalogus en passen bij boven- of onderlichaam.

## 2.34.10 — 16 november 2026
- GymCoach Sync 1.13.8 bouwt weer: de weekring kon niet worden gelezen omdat de sleutels ontbraken. TestFlight volgt deze build.

## 2.34.9 — 16 november 2026
- Een AI-voorstel voor meer gewicht gaat tot 15% boven de vorige keer van die oefening. Zonder historie blijft het plafond 15% boven het voorstel.

## 2.34.8 — 16 november 2026
- Slepen in het weekherstel verschuift per kolom van 6 uur. Twee trainingen naast elkaar blijven twee kolommen, ook als je de linker of de rechter sleept.

## 2.34.7 — 16 november 2026
- Een training verschuif je door het bolletje in het weekherstel te slepen. De andere trainingen van die dag gaan mee.

## 2.34.6 — 16 november 2026
- De AI-coach leest het advies ook als het model geen geldige JSON teruggeeft: losse tekst blijft het advies, en een afgekapt antwoord wordt één keer opnieuw gevraagd.

## 2.34.5 — 16 november 2026
- Sleep de dag en het uur van een training naar een andere plek in het weekherstel. De andere trainingen van die dag gaan mee, en het herstel wordt meteen herberekend.

## 2.34.4 — 16 november 2026
- Het weekherstel opent als een geleidelijk kleurverloop van oranje naar groen. Een knop zet de stapel aan. De keuze blijft per gebruiker bewaard. GymCoach Sync 1.13.8 volgt die keuze.

## 2.34.3 — 16 november 2026
- Zonder Docker bouwt GymCoach de speediance-cli zelf met de NANO-patch en vervangt een oude binary. Inloggen blijft NANO, ook na Bijwerken.

## 2.34.2 — 16 november 2026
- Elk blok van het weekherstel is een stapel: oranje onder is de vermoeidheid, groen erboven het herstel. GymCoach Sync 1.13.7 toont dezelfde blokken.

## 2.34.1 — 16 november 2026
- Een vastgezet wandelen vult de cardio-buiten-dag. Dezelfde dag en hetzelfde uur geven geen tweede kaart meer.

## 2.34.0 — 16 november 2026
- Het herstel op het weekplan is een balk over alle dagen, in blokken van 6 uur. Bij het plan kies je ook het dagdeel, want dat bepaalt de hersteltijd.

## 2.33.0 — 16 november 2026
- Bij een nieuw weekplan kies je de weekdag van elke training. Het herstel rekent met de dagen daartussen, dus één dag telt anders dan drie.

## 2.32.20 — 16 november 2026
- De AI-coach vraagt het planadvies als een vast formulier, en leest het denkblok als de zichtbare tekst geen JSON is.

## 2.32.19 — 16 november 2026
- De AI-coach over het plan leest een antwoord ook als het model een komma vergeet of 3|null schrijft.

## 2.32.18 — 15 november 2026
- Op een activiteit buiten het toestel tonen balken hoeveel keer, minuten en kilometers je deed. Wat boven het doel uitkomt, staat als een helderder stuk.

## 2.32.17 — 15 november 2026
- Een activiteit buiten het toestel krijgt een dichte groene rand als het weekdoel gehaald is, en een gestippelde oranje rand als je al bezig bent maar nog niet klaar.

## 2.32.16 — 15 november 2026
- De ring van het weekdoel telt ook de extra trainingen uit het plan. Boven het doel loopt een helderdere oranje ring over de buitenste helft. GymCoach Sync 1.13.6 doet hetzelfde.

## 2.32.15 — 15 november 2026
- Op Lichaam staat ECW/TBW: het water buiten de cellen gedeeld door al het lichaamswater, met uitleg en een grens bij 0,40. GymCoach Sync 1.13.5 toont dezelfde tegel.

## 2.32.14 — 15 november 2026
- De brochure (Nederlands, Engels en Duits) volgt de app: doel, gezondheidsscore, Terugkijken met PDF, en de handleiding. De bron staat in `tools/brochure-build.mjs`.

## 2.32.13 — 15 november 2026
- De handleiding toont elk tabblad van een voorbeeldgebruiker: een genummerde pagina en een close-up per blok, met uitleg wat je daar ziet. GymCoach Sync 1.13.4 laadt die afbeeldingen mee.

## 2.32.12 — 15 november 2026
- De handleiding zegt stap voor stap waar de Withings-sleutels en de Apple Health-koppelsleutel vandaan komen, en welke knop je daarna indrukt.

## 2.32.11 — 15 november 2026
- Instellingen → Apple Health toont weer de koppeling. De handleiding staat in Instellingen en in GymCoach Sync 1.13.3 onder Meer: bronnen, hoe er gemeten wordt, en hoe je weegschaal, Apple Health en Speediance koppelt.

## 2.32.10 — 15 november 2026
- GymCoach Sync 1.13.2 toont op Overzicht de gezondheidsscore. De gezondheidsstatus staat in koppen, met iconen en een trendtabel, in plaats van één lap tekst.

## 2.32.9 — 14 november 2026
- In de PDF van Terugkijken staat meer ruimte tussen de delen. Een deel dat niet meer past schuift in zijn geheel naar de volgende pagina.

## 2.32.8 — 14 november 2026
- Afdrukken en PDF gelden voor de hele tab Terugkijken: cijfers, grafieken, spiergroepen, oefeningen en patronen.

## 2.32.7 — 14 november 2026
- De krachtontwikkeling kun je afdrukken of als PDF bewaren. De PDF toont de spiergroepen die op het scherm aan staan.

## 2.32.6 — 14 november 2026
- De krachtindex laat een sessie weg die meer dan 15% van de mediaan van die oefening afwijkt. Per week telt de mediaan van de oefeningen, zodat één uitschieter de spiergroep niet meetrekt.

## 2.32.5 — 14 november 2026
- Het scoregetal rechts kleurt mee met de meting: groen als die gezonder werd, rood als die ongezonder werd. Een hogere BMI of rusthartslag kleurt daardoor rood.

## 2.32.4 — 14 november 2026
- Een activiteit toont de geplande tijd, en wat Apple Health binnenkreeg staat apart als gedaan. Hetzelfde patroon als bij een training op de Gym Monster.

## 2.32.3 — 14 november 2026
- De teller "gedaan" op het weekplan telt een wandeling of andere activiteit mee, niet alleen de blokken van de coach.

## 2.32.2 — 14 november 2026
- De velden voor een activiteitsdoel staan recht onder hun label, ook in het weekplan.

## 2.32.1 — 14 november 2026
- Het verschil staat bij de meetwaarde, niet bij de score. De kleur volgt of de meting gezonder werd: een BMI die naar 22 zakt is groen, een BMI die verder stijgt is rood. Vet, rusthartslag en leeftijden werken zo ook: lager is daar groener.

## 2.32.0 — 14 november 2026
- Bij de gezondheidsscore zie je welke categorie en welke meting sinds de vergelijkingsdatum omhoog of omlaag ging. In de grafiek staat dat per punt ten opzichte van de meting ervoor.

## 2.31.0 — 14 november 2026
- De oefeningen op een trainingskaart staan ingeklapt. Je klapt ze open, of je ziet de lijst als je over de naam van de training gaat.

## 2.30.1 — 14 november 2026
- Een wandeling of andere activiteit toont wat Apple Health deze week al binnenkreeg, op dezelfde balk als een gedane training. Wat nog ontbreekt tot het weekdoel staat eronder, op een gele balk.

## 2.30.0 — 14 november 2026
- Op Doel stel je een weekdoel voor wandelen, zwemmen, padel of een andere activiteit. Het voorstel van de coach staat ernaast: uit je laatste vier weken in Apple Health, of een vaste richtlijn als die meting er nog niet is. Hetzelfde staat bij de activiteit in het weekplan.

## 2.29.1 — 14 november 2026
- Een wandeling of andere activiteit toont de minuten en kilometers die Apple Health deze week binnenkreeg. De geplande tijd staat erbij, in plaats van volume, sets en nul oefeningen.

## 2.29.0 — 14 november 2026
- Bij een nieuwe training of bij vervangen kun je een wandeling, fietstocht, zwemmen, padel of een andere activiteit invoegen. De rest van de week blijft staan.

## 2.28.0 — 14 november 2026
- In het weekplan kun je één training wissen of vervangen. De andere trainingen van die week blijven staan.

## 2.27.3 — 12 november 2026
- De volgorde in een training gebruikt de kabelpositie van Speediance. Oefeningen met de kabels op de bodemplaat blijven bij elkaar. Zonder die gegevens blijft de inschatting op de naam.

## 2.27.2 — 12 november 2026
- Terugkijken naar een weekplan houdt oefening, gepland en gedaan in hun eigen kolom, ook als de gedane sets per set verschillen.

## 2.27.1 — 12 november 2026
- Speediance-login gebruikt het app-type NANO en hergebruikt een geldig token. De iPhone-app en de Gym Monster blijven ingelogd. Een verlopen token wordt één keer ververst.

## 2.27.0 — 12 november 2026
- Een weekplan verdeelt de oefeningen over de dagen zodat een spiergroep kan herstellen voor de volgende training. Het weekoverzicht toont dat herstel. Instellingen → Training → Week als één plan uit, en een nieuw weekplan, zet de vaste dagen terug.
- GymCoach Sync 1.13.1 toont die verdeling als strook onder het lichaamsschema.

## 2.26.9 — 12 november 2026
- Controleer op een training zet de oefeningen in dezelfde volgorde: kabels op de bodemplaat bij elkaar, niet twee keer dezelfde spiergroep achter elkaar.

## 2.26.8 — 12 november 2026
- Een training zet oefeningen met de kabels op de bodemplaat bij elkaar. Twee keer dezelfde spiergroep achter elkaar blijft uit elkaar, ook als de kabels dan een keer extra om moeten.

## 2.26.7 — 12 november 2026
- TestFlight trekt voor het archief de oude ontwikkelcertificaten van eerdere buildmachines in. Apple weigerde een nieuw certificaat omdat het maximum bereikt was.

## 2.26.6 — 12 november 2026
- In de uitleg van FFMI, VO2max en polsgolfsnelheid blijven de titel en de sluitknop staan als de tekst scrolt.

## 2.26.5 — 12 november 2026
- Bij de categorieën van de gezondheidsscore staat dat de getallen het gemiddelde zijn van de laatste twee wegingen, of van zeven dagen voor hartslag en HRV.

## 2.26.4 — 12 november 2026
- VO2max in de gezondheidsscore houdt één decimaal, gelijk aan de tegel.

## 2.26.3 — 12 november 2026
- Spierherstel opent op alle groepen. Een spiergroep kies je daarna zelf.

## 2.26.2 — 12 november 2026
- Polsgolfsnelheid en vasculaire leeftijd in de gezondheidsscore gebruiken de laatste echte meting. Een nulmeting telt niet meer mee.

## 2.26.1 — 12 november 2026
- De grafiek van de gezondheidsscore heeft een y-as en een raster, zodat de score af te lezen is.

## 2.26.0 — 12 november 2026
- Een gezondheidsscore van 1,0 tot 10,0, gecorrigeerd voor geslacht en leeftijd. De tegel staat op Overzicht naast Herstel en op Lichaam, met de historie. Dezelfde score gaat mee naar de AI-samenvatting.

## 2.25.6 — 12 november 2026
- In de trendtabel krijgen de delta en de pijl een groene, amber of rode achtergrond, dezelfde kleur als de beoordeling.

## 2.25.5 — 12 november 2026
- GymCoach Sync 1.13 toont op Lichaam ook FFMI, polsgolfsnelheid, HRV en VO2max, met dezelfde grenzen als op de computer. Op Overzicht staat de laatst gemaakte gezondheidsstatus.

## 2.25.4 — 12 november 2026
- Op Lichaam komt de hartslag in rust uit Apple Health. De weegschaal blijft alleen als er geen van die dagen zijn.

## 2.25.3 — 12 november 2026
- In de trendtabel van de gezondheidsstatus kleuren de delta, de pijl en de beoordeling mee: groen is gunstig, amber vraagt aandacht, grijs blijft binnen de meetruis.

## 2.25.2 — 12 november 2026
- De gezondheidsstatus leest ook een antwoord dat in het denkblok van het model staat, en vraagt opnieuw als het antwoord werd afgekapt.

## 2.25.1 — 12 november 2026
- Bij Lichaam en doelen staat een geboortedatum. De gezondheidsstatus rekent daarmee de leeftijd uit op elke meetdag.

## 2.25.0 — 12 november 2026
- Op Overzicht staat een gezondheidsstatus. Dezelfde AI-koppeling vat de metingen van de laatste 4 weken samen. Het plan verandert er niet door.

## 2.24.1 — 12 november 2026
- De uitleg Hoe GymCoach werkt noemt de huidige pagina's, en waar de hartslag in rust, VO2max en polsgolfsnelheid vandaan komen.

## 2.24.0 — 12 november 2026
- De grafiek van de polsgolfsnelheid gebruikt grenzen per leeftijd. Op de tegel staat een info-icoon met wat de waarde betekent, hoe ze wordt gemeten en hoe je haar kunt verlagen.

## 2.23.0 — 12 november 2026
- De VO2max-grafiek gebruikt grenzen per leeftijd en geslacht. Op de tegel staat een info-icoon met de tabel en hoe je de VO2max kunt verbeteren.

## 2.22.0 — 12 november 2026
- De FFMI-grafiek gebruikt grenzen per geslacht, van weinig spiermassa tot uitzonderlijk. Op de tegel staat een info-icoon met wat FFMI is en hoe het wordt berekend.

## 2.21.8 — 10 november 2026
- Links en rechts van een set staan naast elkaar.

## 2.21.7 — 10 november 2026
- Vermogen en uitslag in een set staan links en rechts apart, op dezelfde schaal. De kolom blijft het gemiddelde verval.

## 2.21.6 — 10 november 2026
- Een klik op een uitgevoerde set toont het vermogen en de bewegingsuitslag per herhaling van Speediance, met het verval daarin. De kolom gebruikt dat verval; de herstelscore blijft de tijd per herhaling.

## 2.21.5 — 10 november 2026
- In de tabel Per dag staat elke kolomkop boven de getallen, met dezelfde uitlijning.

## 2.21.4 — 10 november 2026
- De krachtgrafiek zet elke training als stip en houdt het beste geschatte 1RM tot dan toe vast. De as dekt het hele doel. Trendlijnen lopen door alle punten van de grafiek.

## 2.21.3 — 10 november 2026
- In het trainingsoverzicht staat elk figuur boven zijn eigen kolom. De kolom met spiergroepnamen is smaller.

## 2.21.2 — 10 november 2026
- In het trainingsoverzicht staat elke spiergroep één keer, met de drie balken ernaast. Een klik licht die spier uit en dimt de rest.

## 2.21.1 — 10 november 2026
- In het trainingsoverzicht is het percentage de vermoeidheid. Dezelfde spiergroep staat op één regel in de drie kolommen, en de balk is oranje voor vermoeid en groen voor hersteld.

## 2.21.0 — 10 november 2026
- Het trainingsoverzicht heeft een derde figuur: de vermoeidheid per spiergroep als je de geplande training nu doet, bovenop de huidige vermoeidheid.

## 2.20.0 — 10 november 2026
- Een klik op een training in het plan opent het overzicht van die training: spiergroepen en intensiteit, vermoeidheid, tijd en volume. Een oefening toont de details, met foto's en video.

## 2.19.0 — 10 november 2026
- Op Training staan de weekgrafieken bovenaan: aantal trainingen, volume en het totaal aantal minuten van de Gym Monster-trainingen.

## 2.18.1 — 10 november 2026
- In het rapport staat de trainingsnaam bij deze training, onder het dagtotaal.

## 2.18.0 — 10 november 2026
- Het menu is Overzicht, Plan, Doel, Lichaam, Training, Terugkijken en Instellingen. Training is het logboek. Terugkijken toont de cijfers en de patronen onder één periode. De doelgrafieken blijven op Doel. Overzicht is ongewijzigd.
- In de agenda staat de tijd van de dag ook als er alleen een Apple Health-training is, zonder Gym Monster.

## 2.17.4 — 10 november 2026
- Op Voortgang staan de doelgrafieken onder elkaar, elk over de volle breedte.

## 2.17.3 — 10 november 2026
- In de trainingskalender is het getal op een dag de hele dag: de Gym Monster-training plus de Apple Health-activiteiten, zoals een wandeling. Elke training in het rapport toont zijn eigen tijd.

## 2.17.2 — 10 november 2026
- In het rapport van een dag staat het totaal (duur, calorieën, hartslag) apart bovenaan. Elke training, ook de Gym Monster-training, toont daaronder alleen zijn eigen cijfers. De vergelijking met de vorige keer blijft de hele dag.

## 2.17.1 — 10 november 2026
- De PDF van een dag bevat ook de Apple Health-activiteiten van die dag, zoals een wandeling, met duur, afstand, tempo, calorieën en hartslag.

## 2.17.0 — 10 november 2026
- In het trainingsrapport is een lagere gemiddelde hartslag groen en een hogere rood. Duur, calorieën en hartslag tellen de Apple Health-trainingen van die dag mee; de vergelijking met de vorige keer zet dezelfde samenstelling tegen elkaar (krachttraining plus de Apple Health-trainingen van die dag). Sets en volume blijven de krachtsets.

## 2.16.0 — 9 november 2026
- Op Voortgang staat per gesteld doel een grafiek van de startdatum tot de einddatum, met de metingen en een streeflijn van vertrek naar doel. De metingen blijven dicht tot je ze opent. In GymCoach Sync staat dezelfde grafiek op de doelkaart.

## 2.15.0 — 9 november 2026
- Op Voortgang staan de gestelde doelen bovenaan: start, waar je nu bent, het doel, en of je op schema, voor of achter ligt. De metingen (volume, geschat 1RM en trainingen) blijven, maar staan dicht tot je ze opent. In GymCoach Sync staat hetzelfde op het tabblad Voortgang.

## 2.14.2 — 9 november 2026
- Bij meer dan 50% vermoeidheid kleurt het herstelfiguur weer met het oranje verloop; vanaf 50% hersteld loopt de kleur naar groen.

## 2.14.1 — 9 november 2026
- Op Spierherstel kleurt het lichaamsschema van oranje (vermoeid) naar groen (hersteld), geleidelijk met het percentage. Naam en percentage hersteld verschijnen als je de spier aanwijst of aantikt; de lijst met balkjes is weg. De grafiek blijft. In GymCoach Sync doet een tik hetzelfde. Het lichaamsschema van het weekplan blijft de geplande belasting.

## 2.14.0 — 9 november 2026
- Op Overzicht staat per spiergroep hoe uitgerust die nog is, gerekend uit je afgeronde trainingen, met een grafiek van de laatste weken. GymCoach Sync toont hetzelfde bij Herstel. Het lichaamsschema van het weekplan blijft de geplande belasting.

## 2.13.3 — 9 november 2026
- De grafieken in GymCoach Sync hebben aslabels voor de waarde (met eenheid) en de tijd.

## 2.13.2 — 9 november 2026
- De videovoorbeeld van een oefening speelt in de verhouding van het bestand, ook als de video hoger is dan breed.

## 2.13.1 — 9 november 2026
- Het overzicht in GymCoach Sync toont het lichaamsschema bij het weekplan. Herstel en het plan staan bovenaan, de voortgang van de week onderaan, in gelijke vakken.

## 2.13.0 — 6 november 2026
- Op Lichaam in GymCoach Sync staan zeven tegels (gewicht, vet, spiermassa, vetvrije massa, spiermassa-percentage en hartslag in rust) met een grafiek van de gekozen tegel.

## 2.12.3 — 6 november 2026
- GymCoach Sync opent op een overzicht: herstel, de volgende training, het weekdoel, streak, volume, trainingstijd, gewicht, het doel en het plan van deze week.

## 2.12.2 — 6 november 2026
- In GymCoach Sync staan het adres voor het scherm en het adres voor Apple Health los van elkaar. Het scherm begint op https://gymcoach.stolding.com.

## 2.12.1 — 6 november 2026
- GymCoach Sync blijft een iPhone-app. HealthKit blijft aan, maar de app eist het niet meer als apparaatvermogen, zodat de meldingen voor Mac en Vision Pro wegvallen.

## 2.12.0 — 6 november 2026
- GymCoach Sync toont onderweg het schema met sets en gewichten, de week, stappen, inname, herstel, voortgang, lichaam en doel. Alleen lezen; het plan en de instellingen wijzig je op de computer. Apple Health synchroniseert zoals voorheen.

## 2.11.1 — 6 november 2026
- Het stappendoel per dag stel je op Doel. Opslaan daarvan laat het lichaams- en krachtdoel staan.

## 2.11.0 — 6 november 2026
- Een krachtdoel is een of meer spiergroepen, elk met een percentage. Het weekplan houdt het schema passend bij de andere doelen en geeft de oefeningen die zo'n spiergroep trainen zwaardere sets. Ontbreekt de groep, dan komt er één passende oefening bij.

## 2.10.1 — 6 november 2026
- Op Doel staan het lichaamsdoel en het krachtdoel apart. Bij het lichaam zie je het huidige gewicht en de spiermassa; bij een gekozen oefening het laatste geschatte 1RM.

## 2.10.0 — 6 november 2026
- Een Docker-installatie laat ook zien of er een nieuwere versie op GitHub staat, na het inloggen en daarna elk uur. Bijwerken gaat daar niet met de knop: het venster geeft het commando `docker compose pull && docker compose up -d`. De map `data/` blijft staan.

## 2.9.0 — 6 november 2026
- Het weekplan kan het doel volgen. Afvallen wordt kortere rust, spier erbij wordt combinatie, aankomen of alleen kracht wordt spieropbouw. Een krachtdoel komt in het schema met zwaardere sets. Cardio-dagen en vastgezette trainingen blijven staan. Wat al op de Gym Monster staat, blijft daar tot je een training opnieuw zet.
- Op Overzicht staat een tegel zolang er een doel is: of je op de lijn ligt, de inname en het eiwit van vandaag, en een lijntje van de laatste dagen.
- Het menu is Overzicht, Plan, Doel, Lichaam, Voortgang, Statistieken, Analyse, Instellingen.

## 2.8.0 — 6 november 2026
- Na het inloggen, en daarna elk uur zolang GymCoach openstaat, kijkt de beheerder of `main` op GitHub nieuwer is. Zo ja, dan een venster met de wijzigingen en een knop *Bijwerken*.

## 2.7.0 — 6 november 2026
- Nieuw tabblad Doel. De streefinname staat er regel voor regel: Mifflin-St Jeor, × 1,2, plus het gemiddelde van je beweging uit Apple Health. Zonder lengte, geslacht (man of vrouw), geboortejaar of gewicht stopt de som.
- Een doel kan gewicht en spier tegelijk zijn. Het tekort wordt gerekend op het vet, niet op de weegschaal. Een te korte datum wordt niet bewaard; je ziet de vroegste datum die nog past. Spierplafond: 0,25 kg per maand als beginner, 0,1 kg als gevorderd, en hooguit 0,5% van je gewicht aan vet per week.
- Per dag vanaf de startdatum: gewicht, spier, inname, streefgetal, verschil, eiwit en beweging. Vandaag telt nog niet mee in het gemiddelde.
- GymCoach Sync 1.6 leest calorieën, eiwit, koolhydraten, vet en vezels per uur uit Apple Health en stuurt één dagtotaal van één bron. De app vraagt daar opnieuw toestemming voor. Dezelfde waarden staan in de uitleg bij Health Auto Export.

## 2.6.3 — 6 november 2026
- De editor schat het calorieverbruik van een training: 8 MET × je lichaamsgewicht × de geschatte duur. Zonder gewicht in het logboek blijft het vak leeg.

## 2.6.2 — 6 november 2026
- Chest Stretch in de cooldown gaat per kant: 30 seconden links en 30 seconden rechts. Ook in een plan dat nog één set van 30 seconden had.

## 2.6.1 — 6 november 2026
- Mobiliteit zonder kabel (zoals World's Greatest Stretch en Prisoner Squat) gaat als seconden naar de Gym Monster, ongeveer 30 seconden. Die oefeningen kan het toestel niet als herhalingen tellen. Kabeloefeningen blijven herhalingen.

## 2.6.0 — 6 november 2026
- In het oefeningenvenster opent *Instructies* de uitleg van Speediance, met tekst, foto's en video.

## 2.5.0 — 6 november 2026
- Noors (bokmål) als vierde taal, met vlag. De browsercodes `no`, `nb` en `nn` kiezen die taal. Uitleg en voorwaarden zijn meevertaald; bij verschil geldt de Nederlandse tekst van de voorwaarden. Oefeningen van Speediance blijven Engels of Duits.

## 2.4.3 — 6 november 2026
- Over GymCoach heeft een knop *Wijzigingen* die de geschiedenis per versie in een venster opent.

## 2.4.2 — 6 november 2026
- De wijzigingen per versie staan weer alleen onder Over GymCoach, zonder apart menu-item.

## 2.4.1 — 6 november 2026
- Bij een beschikbare update zie je eerst wat die versie wijzigt, in het scherm en in de bevestiging.
- Instellingen heeft een eigen onderdeel *Wijzigingen* met de geschiedenis per versie. Over GymCoach heeft een knop daarheen.
- Na het bijwerken vernieuwt de pagina vanzelf zodra GymCoach weer draait.

## 2.4.0 — 6 november 2026
- Instellingen → Over GymCoach toont de wijzigingen per versie, uit `CHANGELOG.md`. De versie die nu draait staat open.

## 2.3.0 — 6 november 2026
- Instellingen → Over GymCoach: de beheerder kan op *Controleren op updates* kijken of `main` op GitHub nieuwer is en die versie meteen binnenhalen. GymCoach herstart daarna vanzelf als hij als systemd-gebruikersdienst draait. `data/` en `.env` blijven staan. Werkt alleen als de installatie een git-checkout is.

## 2.2.1 — 5 november 2026
- Brochures (nl, en, de) bijgewerkt met de signalen uit 2.2.0: HRV en VO2max, herstelweek eerder als je herstel erom vraagt, vertraging per herhaling in het rapport en de herstelscore in de analyse.

## 2.2.0 — 5 november 2026
Slimmer plannen met gecombineerde signalen (uit het onderzoek naar verborgen inzichten). Uitleg en bronnen staan in de app bij *Hoe GymCoach werkt → Signalen*.
- HRV en VO2max-schatting van de Apple Watch: ingelezen via GymCoach Sync (iOS 1.5) en Health Auto Export, als tegels bij Lichaam.
- Vertraging binnen een set: uit de tijd per herhaling (Gym Monster) hoeveel trager de laatste herhalingen waren dan de eerste, per set in het rapport (app en PDF). Haal je alle herhalingen maar werden de laatste 40% of meer trager, dan blijft het gewicht nog één keer gelijk.
- Herstelscore op het overzicht en in de analyse: goed / let op / rustig aan, uit rusthartslag, HRV, gehaalde herhalingen en vertraging. Pas bij twee of meer afwijkende signalen. Bij *rustig aan*: knop om de volgende krachttraining lichter te maken (10% minder, een set minder), en een eerdere deloadweek bij een nieuw plan. De AI-coach krijgt de score mee.
- Afvaltempo: waarschuwing op het overzicht bij meer dan ~1% gewichtsverlies per week met dalende spiermassa (Withings).
- Cardio vlak voor krachttraining: melding in het rapport als een activiteit binnen 3 uur vóór de training eindigde; in de analyse hoe vaak dat gebeurde en de gehaalde herhalingen op die dagen.
- Nieuwe uitlegsectie *Signalen* met bronnen (Hickmott 2022, Garthe 2011, Schumann 2022, Buchheit 2014, Bittencourt 2024, Granero-Gallegos 2020), in nl, en en de.

## 2.1.0 — 5 november 2026
GymCoach in het Duits, en taalkeuze met vlaggetjes.
- Duits woordenboek compleet, met de uitleg *So funktioniert GymCoach* en de voorwaarden in het Duits (de Nederlandse tekst van de voorwaarden is leidend). Oefeningen komen van Speediance in het Duits.
- Taalkeuze met vlaggetjes op het inlogscherm, in de menubalk en in het gebruikersvenster. De keuze op het inlogscherm wordt per browser onthouden; in de app wordt hij voor je account bewaard.
- Gebruikersvenster: nieuw blok *Voorkeuren* met taal en thema, en een knop naar alle instellingen.
- Duitse zelfstandige naamwoorden houden hun hoofdletter midden in een zin; de weeknaam in de editor komt uit het woordenboek.
- Brochure in het Engels en Duits (`documentatie/GymCoach-brochure-en.pdf`, `-de.pdf`), met schermbeelden in die taal; README toont de Engelse pagina's. Het voorbeeldrapport in alle brochures gebruikt nu demodata.

## 2.0.0 — 5 november 2026
GymCoach is meertalig: Nederlands en Engels (fase 6 van issue #1). Voor Nederlandse gebruikers verandert er niets behalve de nieuwe taalkeuze; schermen, PDF-rapporten, mail en een nieuw plan zijn voor en na vergeleken en gelijk.
- Taalkeuze in Instellingen → Training: *Automatisch* (de taal van je browser) of een vaste taal. Ook het inlogscherm volgt de taal van de browser. Rapporten, mails en de AI-coach gebruiken dezelfde taal; bij *Automatisch* onthoudt de server de taal van je browser voor mails bij automatisch syncen.
- Engels woordenboek compleet, met de uitleg *Hoe GymCoach werkt* en de voorwaarden in het Engels (de Nederlandse tekst van de voorwaarden is leidend).
- Uitleg en beelden van oefeningen komen van Speediance in jouw taal als Speediance die heeft, anders in het Engels.
- Een plan dat in de ene taal is gemaakt, wordt in de andere taal getoond: namen van patronen, cardiodagen en vaste adviezen worden vertaald (eigen namen blijven staan).
- Laatste losse teksten naar het woordenboek: cardio-tegels, segmentbalans, hartslagtegel, tegels van het trainingsrapport, doseringen van warming-up en cooldown, uren, decimalen in de taal van de gebruiker.

## 1.17.0 — 5 november 2026
Meertaligheid, fase 5: rapport, mail en AI-coach. Voor Nederlandse gebruikers verandert er niets; PDF-rapporten, mail en trainingsgegevens zijn voor en na vergeleken en gelijk.
- PDF-rapport en mail na een training in de taal van de gebruiker, ook datums en getallen; meervoud via het woordenboek.
- Vergelijking, hartslagzones en de uitleg van de maximale hartslag (rapport en analyse) uit het woordenboek.
- Foutmeldingen van de mailserver en de AI-coach vertaald.
- De AI-coach antwoordt in de taal van de gebruiker (advies en redenen).
- Uitleg en beelden van oefeningen in de taal van de gebruiker als Speediance die goed levert (nu Engels en Duits), anders Engels; de kiezer toont welke taal.

## 1.16.0 — 5 november 2026
Meertaligheid, fase 4: server en plan. Voor gebruikers verandert er nog niets; teksten en een nieuw gemaakt plan zijn voor en na vergeleken en gelijk.
- Foutmeldingen en meldingen van de server (`server.js`, inloggen, Withings) in de taal van de gebruiker, via `tr()` uit `lib/lang.js`.
- Regels-engine: notities bij progressie, rust en deload, de tip op het overzicht en de namen van cardiodagen uit het woordenboek. Labels van bewegingspatronen, focusgebieden, accessoires, spiergroepen en dagsoorten worden bij het lezen vertaald.
- Activiteiten uit Apple Health worden bij het tonen vertaald (de database houdt de Nederlandse naam).
- Het controlescript herkent sleutels die met een voorvoegsel worden samengesteld.

## 1.15.0 — 5 november 2026
Meertaligheid, fase 3: alle tabbladen en vensters in `public/app.js` via het woordenboek (ongeveer 650 sleutels). Voor gebruikers verandert er nog niets; alle teksten zijn voor en na vergeleken.
- Vaste lijsten (doelen, dagsoorten, thema's, activiteiten, lichaamsmetingen, perioden) via `tmap()`, dat bij het lezen vertaalt.
- Meervoud via de woordenboeken (bijv. "1 training" / "3 trainingen") in plaats van Nederlandse uitgangen in de code.
- Datums, maand- en dagnamen in de taal van de gebruiker via `Intl` (`localeOf()`), ook in de editor.

## 1.14.0 — 5 november 2026
Meertaligheid, fase 1 en 2 (zie issue #1). Voor gebruikers verandert er nog niets; de app blijft Nederlands.
- Woordenboeken per taal in `public/locales/` (`nl.js` is de bron, `en.js` volgt). `public/i18n.js` doet het vertalen voor browser én server: plaatshouders, meervoud via `Intl.PluralRules`, terugval Engels → Nederlands, en opmaak van getallen, datums en duur met `Intl`.
- Vaste teksten in de pagina via `data-i18n` (ook `-html`, `-placeholder`, `-title`, `-aria-label`, `-label` en `-vars`); `index.html` heeft geen losse Nederlandse tekst meer (175 nieuwe sleutels).
- Server: `lib/lang.js` vertaalt in de taal van de gebruiker; fouten kunnen een code uit het woordenboek meegeven.
- Instelling `lang` per gebruiker (nog verborgen tot de Engelse vertaling compleet is).
- `tools/i18n-check.mjs`: controleert sleutels en vertalingen en telt Nederlandse tekst buiten het woordenboek; het aantal mag niet stijgen (`tools/i18n-baseline.json`). Draait in de GitHub-workflow vóór het bouwen van het image.

## 1.13.1 — 5 november 2026
- Afspraken voor commitberichten bijgewerkt.

## 1.13.0 — 5 november 2026
- Vorige weken terugkijken in Plan: met ‹ › naast de weektitel blader je door bewaarde weekplannen. Per week: trainingen gedaan, sets gehaald, volume en tijd. Per training per oefening wat gepland stond tegenover wat je deed (✓ gehaald, ↓ minder, ↑ meer, – niet gedaan), en oefeningen die je deed maar niet gepland waren. Vanuit een vorige week kun je een training naar deze week kopiëren, als sjabloon bewaren of het rapport openen.
- Elk weekplan wordt nu bewaard (tabel `plan_archive`, per week de laatste versie). De geschiedenis begint bij deze versie; het huidige plan wordt meteen bewaard.

## 1.12.1 — 5 november 2026
- Accessoires die je niet gebruikt staan nu duidelijk aangegeven: felle rode rand en een zachte rode achtergrond.

## 1.12.0 — 5 november 2026
- Accessoires die je niet gebruikt (Instellingen → Training): stang, bank, handgrepen, touw, heupgordel, roei- en skihandvat en mat. Oefeningen die zo'n accessoire nodig hebben, komen niet meer in je plan, niet bij wisselen en niet in de voorstellen van de AI-coach, net als in de Speediance-app. Per gebruiker. In de oefeningenkiezer staan ze standaard verborgen (met een filter om ze toch te tonen). GymCoach leidt het accessoire af uit de naam en het soort oefening, omdat de catalogus van Speediance het niet meegeeft.

## 1.11.2 — 5 november 2026
- Vragen en bevestigingen (opslaan als sjabloon, op het toestel zetten, verwijderen, wachtwoord instellen …) in een eigen GymCoach-venster in de stijl van de app, in plaats van het venster van de browser met het IP-adres van de server erboven. Verwijderen heeft een rode knop. Nieuw bestand `public/dialogs.js`.

## 1.11.1 — 5 november 2026
- Brochure: nieuwe pagina *Zelf samenstellen* over de editor, supersets, sjablonen en de AI-coach (nu 9 pagina's); afbeeldingen in `documentatie/afbeeldingen/` en de README's bijgewerkt, met schermafbeeldingen van de editor en de kiezer.
- `documentatie/ARCHITECTUUR.md`: editor, eigen trainingen, sjablonen, supersets, volume en de nieuwe routes.
- Editor: bij Volume staat nu "herh. × kg, alle handgrepen".

## 1.11.0 — 5 november 2026
- AI-coach voor eigen trainingen: de coach weet welke trainingen je zelf hebt gemaakt, bewerkt of vastgezet, en ziet de opbouw (supersets, modi, rust, piramides en vast gewicht). Hij respecteert die opbouw en stelt alleen iets voor met een reden. Zijn voorstellen voor eigen trainingen staan standaard uit: je vinkt zelf aan wat je overneemt. Overnemen houdt de opbouw per set intact; vast gewicht verandert nooit.
- Nieuwe knop *AI-advies* op elke training in het plan: advies voor alleen die training, in de context van je week.
- Volume telt nu echt: bij oefeningen met twee handgrepen tellen beide kanten mee (de *capacity* die Speediance per set opslaat). Het totaal in het rapport is gelijk aan de som van de oefeningen, en statistieken, weekvolume, voortgang en vergelijkingen rekenen op dezelfde manier. Geplande volumes in het plan en de editor gebruiken de verhouding die uit je eigen trainingen blijkt.
- Supersets getest op de Gym Monster: om en om, rust en herhalingen kloppen, en het rapport voegt de stappen samen tot oefeningen met hun sets.

## 1.10.0 — 5 november 2026
- Supersets in de editor: *+ Superset* koppelt een oefening aan de volgende (ook drie of meer). In een blauw kader met het aantal rondes en de rust na elke ronde; *Superset opheffen* maakt ze weer los. In het plan staan ze als A1, A2 …
- Naar de Gym Monster gaat een superset om en om per ronde (A1, A2, A1, A2 …) met 5 s om te wisselen en de ingestelde rust na de laatste oefening van de ronde. Nog te testen op het toestel.
- Historie: als een oefening vaker in één training voorkomt (superset), worden de sets samengevoegd, zodat progressie en rapport kloppen.

## 1.9.0 — 5 november 2026
- Eigen trainingen: *+ Nieuwe training* in het plan, leeg, als kopie van een training uit het plan, of uit een sjabloon. Eigen trainingen staan vast, blijven bij een nieuw voorstel en krijgen progressie; *Uit plan halen* verwijdert ze weer.
- Sjablonen (*Trainingen* onder het plan): bewaar een training met *Opslaan als sjabloon* in de editor; in dit plan zetten, bewerken (in de editor), delen met iedereen op de server of niet meer delen, verwijderen. Sjablonen van anderen zie je bij *Gedeeld op deze server*: in je plan zetten of kopiëren naar je eigen trainingen. De gewichten passen zich aan de gebruiker aan (eigen historie, anders een startgewicht).
- Meewerkende spieren uit de Speediance-gegevens tellen nu blijvend mee in de spierkaart.

## 1.8.0 — 5 november 2026
- Oefening toevoegen: onderaan kies je waar de oefeningen heen gaan (warming-up, oefeningen of cooldown). De kiezer opent op de juiste soort; ontbreekt die soort in de catalogus van je toestel, dan zie je alles.
- Wisselen in de editor: per oefening een andere kiezen, met de kiezer op dezelfde spiergroep.
- "Niet meer voorstellen" in het scherm Oefening bekijken (zonder dat het plan opnieuw wordt gemaakt).
- Plan: per training *Vastzetten* / *Losmaken*, en *Terug naar voorstel* bij een bewerkte training.

## 1.7.0 — 5 november 2026
- Trainingseditor stap 2: oefeningen toevoegen aan oefeningen, warming-up en cooldown. Bladeren per spiergroep en soort (kracht, eigen gewicht, warming-up, stretch, herstel …), zoeken op naam, filters (eerder gedaan, "niet meer voorstellen" verbergen). Per oefening je historie; nieuwe oefeningen krijgen sets, herhalingen, rust en gewicht volgens je doel en historie (of het aanbevolen startgewicht van Speediance).
- Oefening bekijken: demovideo van de coach, foto's met aandachtspunten, uitvoering in stappen, ademhaling, wat je moet voelen, veelgemaakte fout, hoofd- en meewerkende spieren, Speediance-voorinstellingen en je eigen verloop (geschat 1RM). Bladeren met vorige/volgende.
- Gedeelde cache: uitleg per oefening staat 30 dagen in de database voor alle gebruikers; foto's en video's worden pas bij bekijken gedownload naar `data/media` en daarna vanaf de eigen server getoond (met ondersteuning voor doorspoelen in video). Back-ups slaan deze cache over.

## 1.6.0 — 5 november 2026
- Trainingseditor (stap 1): knop *Bewerken* bij elke training. Pas sets, herhalingen, gewicht, rust en modus per set aan (standaard, excentrisch, isokinetisch, constant, spotter), voeg sets toe of verwijder ze, alle sets gelijk, opwarmset, piramide, volgorde, oefeningen verwijderen, warming-up en cooldown aanpassen. Rechts live het figuur, duur, sets, volume, duwen/trekken en de sets per spiergroep voor de hele week, met waarschuwingen. Ongedaan maken, terug naar voorstel.
- Bewerkte trainingen staan standaard vast: bij een nieuw voorstel blijven ze staan en schuiven de gewichten mee met de progressie (uit te zetten per oefening met *vast gewicht*). De modus per set gaat mee naar de Gym Monster.
- Teksten van de editor staan in `public/i18n.js`, als begin van meertaligheid.

## 1.5.4 — 5 november 2026
- Voorbereiding trainingseditor: `tools/oefening-info.mjs` toont wat de Speediance-API over een oefening weet (uitleg, beelden, talen); de API-aanroepen kunnen een taal meekrijgen.

## 1.5.3 — 5 november 2026
- README in het Engels (`README.md`) en Nederlands (`README.nl.md`), met schermafbeeldingen van de app.
- Overzicht: bij "Cardio buiten" als volgende training staat nu het advies en geen knop "Zet op Gym Monster" meer.
- Telefoon: de synctijd bovenin is verborgen, zodat de kop niet meer over meerdere regels loopt.

## 1.5.2 — 5 november 2026
- README: de pagina's van de brochure als afbeeldingen ("Zo ziet GymCoach eruit"), in `documentatie/afbeeldingen/`.

## 1.5.1 — 5 november 2026
- "Geen Speediance-abonnement nodig" verwijderd uit de README en de brochure (nieuwe ondertitel op de voorkant: "Een plan dat met je meegroeit.").

## 1.5.0 — 5 november 2026
- Installeren met Docker: `Dockerfile` en `docker-compose.yml`; het image wordt automatisch gebouwd voor amd64 en arm64 en staat op `ghcr.io/stolding/gymcoach`.
- Geen persoonlijke standaardwaarden meer: de VPS-tunnel vraagt om je eigen VPS (`GYMCOACH_VPS_HOST` in `.env`), voorbeeldadressen in Instellingen zijn neutraal. README beschrijft Tailscale, een eigen reverse proxy of een eigen VPS om GymCoach buitenshuis te gebruiken.

## 1.4.8 — 5 november 2026
- Per segment: visceraal vet staat nu in de kolom Vetmassa, met één decimaal en "index" erbij (het is een index zonder eenheid), en met de richtwaarde.

## 1.4.7 — 5 november 2026
- Popups in grafieken dekken de trainingsstreepjes onderaan nooit meer af: is er boven het punt geen ruimte, dan staat de popup naast de hulplijn, altijd binnen het grafiekvlak.

## 1.4.6 — 5 november 2026
- De zonekleur op de tegels staat nu als lijn aan de linkerkant in plaats van bovenaan (popups houden de lijn bovenaan).

## 1.4.5 — 5 november 2026
- Reparatie: popups met een zonekleur stonden soms over de hele breedte onder de grafiek (de opmaak van de tegels gold ook voor de popup).

## 1.4.4 — 5 november 2026
- Popups in grafieken krijgen bovenaan een lijn in de kleur van de zone waar de waarde in valt (groen/geel/rood zoals de achtergrond van de grafiek). De hartslaggrafieken in het rapport hebben nu ook zo'n popup (tijd, gemiddeld, maximaal en zone), in de kleur van de hartslagzone.

## 1.4.3 — 5 november 2026
- Tegels boven de grafieken krijgen een gekleurde lijn bovenaan voor de zone waarin de laatste meting valt: groen goed, geel let op, rood niet goed (dezelfde kleuren als de achtergrond in de grafiek). Hartslag-tegels bij trainingen en activiteiten volgen de kleur van de hartslagzone van het gemiddelde.

## 1.4.2 — 5 november 2026
- Documentatie: elke functie en elk bestand heeft commentaar (ook de iPhone-app); nieuwe README; `documentatie/ARCHITECTUUR.md` (hoe de code in elkaar zit); `.env.example` met proxy- en tunnelinstellingen.
- Brochure bijgewerkt (nieuw logo, nieuwe pagina "Afgestemd op jou", iPhone-app, wizard, buitenshuis via VPS) en als PDF in `documentatie/`.

## 1.4.1 — 5 november 2026
- Uitleg: het gekozen onderdeel blijft oranje gemarkeerd, ook bij korte onderdelen onderaan (AI-coach, Bronnen); helemaal onderaan gescrold wordt het laatste onderdeel gemarkeerd.

## 1.4.0 — 5 november 2026
- Spierkaarten met een mannelijk, vrouwelijk of neutraal figuur (automatisch volgens geslacht, of zelf te kiezen); ook in de PDF.
- Berekeningen per geslacht: maximale hartslag voor vrouwen met Gulati (206 − 0,88 × leeftijd), rust 20% korter en wat meer volume per training voor vrouwen. Bij non-binair/anders kies je zelf de tabel.
- Rust wordt ook afgestemd op je eigen herstel: zakken je herhalingen in latere sets, dan langere rust; haal je steeds alles, dan iets korter. De reden staat bij de oefening.
- AI-coach krijgt geslacht en leeftijd mee.
- Nieuw: "Hoe GymCoach werkt" (Instellingen → Over GymCoach, en "Waarom?" bij Lichaam en doelen): uitleg van het plan, de persoonlijke afstemming, hoe alles wordt gemeten, de AI-coach en de bronnen.

## 1.3.2 — 5 november 2026
- Plan gebruikt de kalenderweek (jaar-weeknummer) in plaats van een eigen weekteller: "Week 45 · 2026"; programma's op het toestel heten nu "GC 2026-W45 Full Body A". Oude namen ("GC W12 …") worden nog herkend.

## 1.3.1 — 5 november 2026
Plan: de groene balk "Gedaan op …" staat nu onder de oefeningen, boven de knoppen, zodat alle trainingen dezelfde opbouw houden.

## 1.3.0 — 5 november 2026
Plan: trainingen die deze week al gedaan zijn, krijgen een groene balk "Gedaan op …" met duur, volume en kcal, een vinkje per gedane oefening en de knop "Bekijk training". Bovenaan "x van y gedaan"; Overzicht slaat gedane trainingen over bij "Volgende training".

## 1.2.1 — 5 november 2026
Oefeningencatalogus pas na het koppelen van het Speediance-account en toestel; meteen opgehaald voor dat toestel. Geen standaardlijst meer voor gebruikers zonder account; bron en datum zichtbaar bij Sync en catalogus.

## 1.2.0 — 5 november 2026
Alle soorten activiteiten uit Apple Health herkend, met Nederlandse naam (bijv. Voetbal, Padel, Zwemmen) en nieuwe categorieën: racketsport, teamsport, watersport, wintersport, vechtsport en dansen. Ook oudere gegevens ("Other 41") krijgen de juiste naam. Tempo per sport: zwemmen per 100 m, fietsen in km/u; geen afstand/tempo bij balsporten.

## 1.1.3 — 5 november 2026
Lichaamsgrafiek: activiteiten in een eigen strook tussen de grafiek en de datums.

## 1.1.2 — 5 november 2026
Lichaamsgrafiek: activiteiten alleen als streepjes onderaan, geen gekleurde balken meer over de richtwaarden heen.

## 1.1.1 — 5 november 2026
AI-coach: toegepast of genegeerd advies blijft niet als open voorstel staan (korte regel met "Toon advies"); knop "Negeren"; bij een nieuw plan vervalt het oude advies.

## 1.1.0 — 5 november 2026
Nieuw logo: de halter met het scherm van de Gym Monster (variant C2), in de web-app, als favicon en beginschermicoon, en als app-icoon van GymCoach Sync 1.4.

## 1.0.1 — 5 november 2026
Copyright-vermeldingen aangepast aan open source (MIT-licentie): Over GymCoach, inlogscherm en voorwaarden.

## 1.0.0 — 5 november 2026
Eerste genummerde versie: weekplan en progressie, statistieken en analyse, trainingskalender, lichaamsmetingen (Withings), Apple Health via GymCoach Sync, trainingsrapport per mail, AI-coach, meerdere gebruikers met welkomststappen en voorwaarden, logo en "Over GymCoach".
