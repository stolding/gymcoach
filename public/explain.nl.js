// Uitleg "Hoe GymCoach werkt" (Nederlands): wat de app doet en welke keuzes er achter de berekeningen zitten.
// Elke sectie heeft een id, zodat je vanuit de app direct naar een onderdeel kunt springen.

export default [
  {
    id: 'starten', title: 'Nieuw: koppelen',
    html: `<p>Drie koppelingen zetten GymCoach aan het werk. Speediance is nodig voor het plan en de trainingen. De weegschaal en Apple Health mogen later: zonder die metingen blijven Lichaam, de gezondheidsscore en de activiteiten leeg.</p>
    <h4>Speediance-account</h4>
    <ol>
      <li>Ga naar <b>Instellingen → Speediance-account</b>.</li>
      <li>Vul het e-mailadres en het wachtwoord van je Speediance-account in. In Europa is de regio meestal <b>EU</b>.</li>
      <li>Kies je Gym Monster, of tik op <b>Detecteer mijn toestel</b>.</li>
      <li><b>Opslaan en testen</b>. GymCoach haalt daarna de oefeningencatalogus van dat toestel op.</li>
    </ol>
    <p>Het wachtwoord blijft op je eigen server staan. Kies daarna bij Training je doel, dagen en minuten, en maak je eerste weekplan.</p>
    <h4>Withings-weegschaal</h4>
    <p>Dit gaat in twee delen. Eerst maakt de beheerder eenmalig een koppeling bij Withings. Daarna koppelt iedere gebruiker de eigen weegschaal. De sleutels staan niet op de weegschaal en niet in de Withings-app op je telefoon. Withings maakt ze aan op de ontwikkelaarssite.</p>
    <p><b>Eenmalig, door de beheerder</b></p>
    <ol>
      <li>Ga naar <b>developer.withings.com</b> en log in met een Withings-account.</li>
      <li>Open <b>Dashboard</b> en kies <b>Create an application</b>. Type: <b>Public API</b>. Geef de app een naam, bijvoorbeeld GymCoach.</li>
      <li>Withings toont daarna een <b>Client ID</b> en een <b>Client secret</b>. Dat zijn de sleutels. Kopieer ze en laat die pagina open tot ze in GymCoach staan.</li>
      <li>In GymCoach: <b>Instellingen → Withings</b>. Het blok <b>Withings-app</b> zie je alleen als beheerder.</li>
      <li>Bij Callback-URL klik je op <b>Vul adres van deze pagina in</b>. Er komt een adres dat eindigt op <code>/api/withings/callback</code>. Klik op <b>Kopieer</b> en plak het bij Withings in het veld voor de callback. Het moet precies hetzelfde zijn.</li>
      <li>Plak Client ID en Client secret in GymCoach en klik op <b>Opslaan</b>.</li>
    </ol>
    <p><b>Daarna, door iedere gebruiker</b>, ook de beheerder zelf</p>
    <ol>
      <li>Blijf op <b>Instellingen → Withings</b>.</li>
      <li>Klik op de oranje knop <b>Koppel Withings</b>. Er opent een pagina van Withings.</li>
      <li>Log in met het Withings-account van de weegschaal, hetzelfde account als in de Withings-app op je telefoon. Sta toegang toe.</li>
      <li>Je ziet <b>Withings gekoppeld</b>. Sluit dat tabblad. In GymCoach staat daarna <b>gekoppeld</b> en de metingen zijn opgehaald.</li>
    </ol>
    <p>Staat de knop <b>Koppel Withings</b> er niet, dan heeft de beheerder Client ID en Client secret nog niet opgeslagen. Op de weegschaal zelf hoef je niets in te stellen. Weeg zoals je gewend bent, bij voorkeur nuchter, ’s ochtends, vóór het douchen. De rusthartslag op de weegschaal is een staande momentmeting.</p>
    <h4>Apple Health</h4>
    <p>Met de iPhone-app <b>GymCoach Sync</b> hoef je geen sleutel over te typen.</p>
    <ol>
      <li>Installeer <b>GymCoach Sync</b> via TestFlight en open de app.</li>
      <li>Log in met het adres van je GymCoach (bijvoorbeeld <code>https://gymcoach.stolding.com</code>), je gebruikersnaam en je wachtwoord.</li>
      <li>De iPhone vraagt toegang tot Gezondheid. Sta toe wat GymCoach vraagt: workouts, hartslag, stappen, energie, afstand, rusthartslag, HRV, VO2max en voeding.</li>
      <li>De app maakt zelf een koppelsleutel op de server en stuurt eenmalig je historie, op de achtergrond. Op <b>Instellingen → Apple Health</b> staat daarna <b>GymCoach Sync gekoppeld</b>.</li>
    </ol>
    <p>Daarna gaat het vanzelf: een nieuwe workout direct, stappen, eten en hartslag ongeveer elk kwartier, en bij het openen van de app. Dat werkt overal via internet. Op de iPhone staan onder het tandwiel → Apple Health → <b>Geavanceerd</b>: volledige historie opnieuw versturen, <b>Alleen thuis</b> (alleen op wifi en als het thuisadres reageert) en een eigen thuisadres. Uitloggen in de app trekt de sleutel van de app weer in.</p>
    <p>GymCoach Sync leest workouts (wandelen, fietsen en de rest), hartslag, stappen, actieve energie, afstand, rusthartslag, HRV, VO2max en voeding. Eten en stappen van vandaag toont de app ook rechtstreeks uit Gezondheid, dus ze zijn op Vandaag en in de widgets altijd bij. Krachttrainingen die Speediance zelf naar Apple Health schrijft, slaat GymCoach over, zodat niets dubbel telt.</p>
    <p>Liever een andere app, zoals Health Auto Export: klik op <b>Instellingen → Apple Health</b> op <b>Koppelsleutel maken</b>. De sleutel begint met <code>gch_</code> en wordt maar één keer getoond; ben je hem kwijt, klik dan op <b>Nieuwe sleutel</b>. Onder <b>Of: Health Auto Export instellen</b> staat waar de URL en de sleutel horen. De sleutel hoort in de header <code>Authorization</code>, als <code>Bearer</code> gevolgd door de sleutel. Die sleutel staat los van die van GymCoach Sync.</p>
    <p>De rusthartslag van de Apple Watch is de dagwaarde. Die gebruikt GymCoach zodra er genoeg dagen zijn; anders de meting van de weegschaal.</p>`,
  },
  {
    id: 'kort', title: 'In het kort',
    html: `<ol>
      <li><b>Ophalen.</b> GymCoach haalt je trainingen op van je Speediance-account: per oefening de sets, herhalingen, gewichten, tijden en (als je een hartslagband draagt) je hartslag.</li>
      <li><b>Plannen.</b> Uit je instellingen en je historie maakt een vaste set regels een weekplan. De AI-coach (als die is ingesteld) mag daarna voorstellen doen, maar alleen binnen grenzen en jij beslist.</li>
      <li><b>Op het toestel.</b> Met één klik staat een training als programma op je Gym Monster, met gewichten, herhalingen en rust al ingevuld.</li>
      <li><b>Terugkijken.</b> Na elke training een rapport; daarnaast het tabblad Voortgang, samen met je metingen van Withings en je activiteiten uit Apple Health.</li>
    </ol>
    <p>Alles draait op je eigen server. Je gegevens gaan alleen naar Speediance, Withings en Apple (die je zelf koppelt) en, als je de AI-coach gebruikt, naar de AI-dienst die de beheerder heeft gekozen.</p>`,
  },
  {
    id: 'schermen', title: 'De schermen',
    html: `<p>De schermafbeeldingen zijn van een voorbeeldgebruiker, Sam Demo. Trainingen, weegschaal en Apple Health zijn verzonnen. Op het overzicht van een tab staan oranje nummers. Daarna volgt per blok een close-up.</p>
    <p>Bovenaan staan zes tabbladen: Overzicht, Plan, Doel, Lichaam, Voortgang en Instellingen. Rechts staan Sync, de knop voor het thema (donker, licht of automatisch) en je eigen menu met taal en uitloggen.</p>
    <h4>Overzicht</h4>
    <p>De startpagina: wat er vandaag speelt en hoe de week loopt.</p>
    <img class="guide-shot" src="/guide/overzicht.png" alt="Overzicht van Sam Demo, met een nummer op elk blok">
    <ol>
      <li><b>Begroeting.</b> Datum en week, je naam en een tip, bijvoorbeeld een record of hoeveel trainingen deze week nog openstaan.</li>
      <li><b>Vandaag.</b> De volgende training met tijd, oefeningen en geplande kilo’s, en de knop om hem op de Gym Monster te zetten. Rechts de ring van het weekdoel met je reeks, je herstel (rusthartslag, HRV, gehaalde herhalingen) en de spiergroepen die het meest vermoeid zijn.</li>
      <li><b>Tegels.</b> Volume en trainingstijd deze week, je laatste gewicht met de richting, en de gezondheidsscore van 0 tot 10.</li>
      <li><b>Deze week.</b> De sets die je deed tegenover wat er op dit moment van de week gedaan zou zijn, met trainingen en minuten. Rood is achter op schema, groen is voor.</li>
      <li><b>Gezondheidsstatus.</b> Een tekst van de AI-coach over de laatste vier weken. Zonder AI-coach blijft hier “Maak status” staan.</li>
      <li><b>Spiervermoeidheid.</b> Het figuur is de stand nu, de lijnen zijn het percentage vermoeid per dag. Groen is uitgerust, via oranje naar rood. Klik een spiergroep om hem te volgen.</li>
      <li><b>Doel.</b> Of je op schema ligt, met de kcal en het eiwit van vandaag. De knop gaat naar Doel.</li>
      <li><b>Kracht.</b> Geschat 1RM van je zwaarste oefeningen in de laatste vier weken, met een kleine lijn.</li>
      <li><b>Records.</b> Nieuwe records van de laatste veertien dagen.</li>
      <li><b>Kalender.</b> Acht weken op een rij; de kleur is de minuten van die dag. Klik een dag voor de oefeningen.</li>
      <li><b>Plan deze week.</b> Het figuur toont de sets per spiergroep in blauw: hoe lichter, hoe meer. Daarnaast het aantal trainingen, de werksets en het geplande volume.</li>
    </ol>
    <img class="guide-shot" src="/guide/overzicht-volgende.png" alt="De kaart Vandaag">
    <p class="guide-cap muted small">Vandaag: links de volgende training, rechts het weekdoel, je herstel en de meest vermoeide spieren.</p>
    <img class="guide-shot" src="/guide/overzicht-midden.png" alt="Tegels en Deze week">
    <p class="guide-cap muted small">De vier tegels, en daaronder of je voor of achter ligt op het plan van deze week.</p>
    <img class="guide-shot" src="/guide/overzicht-spieren.png" alt="Spiervermoeidheid">
    <p class="guide-cap muted small">Spiervermoeidheid. Het figuur is de stand nu; de lijnen zijn het percentage vermoeid per dag.</p>
    <img class="guide-shot" src="/guide/overzicht-kracht.png" alt="Kracht en records">
    <p class="guide-cap muted small">Kracht links, records rechts.</p>
    <img class="guide-shot" src="/guide/overzicht-kalender.png" alt="Kalender en het plan van deze week">
    <p class="guide-cap muted small">De kalender van acht weken en het plan van deze week.</p>
    <h4>Plan</h4>
    <p>De week die op de Gym Monster komt. Wijzigen doe je hier.</p>
    <img class="guide-shot" src="/guide/plan.png" alt="Tabblad Plan van Sam Demo">
    <ol>
      <li><b>Kop en knoppen.</b> De week, met pijlen naar vorige weken. + Nieuwe training, Zet de week op Gym Monster (het getal is hoeveel trainingen nog niet of gewijzigd op het toestel staan) en ⋯ met Nieuw voorstel. Met een AI-coach staat er ook AI-coach advies.</li>
      <li><b>Weekstrook.</b> Maandag tot zondag, per dag de trainingen met hun status: Concept, Op toestel, Gewijzigd of Gedaan. Vandaag is omlijnd. Sleep een training naar een andere dag om hem te verplaatsen. Op een vrije dag (vandaag of later) voegt <b>+ Korte training</b> een training van 15 tot 30 minuten toe; de spiergroepen met minder dan 6 sets deze week staan al aan, en spiergroepen die de dag ervoor of erna al zwaar trainen worden afgeraden.</li>
      <li><b>Spiergroepen.</b> Het figuur en de sets per spiergroep deze week, met de richtlijnband van 6 tot 12 sets. Standaard de top 8; “toon alle” geeft de rest. Klik een spiergroep om hem in het figuur te zien.</li>
      <li><b>Trainingen.</b> Een kaart per training met de oefeningen, sets en gewichten. Onderaan Zet op Gym Monster, Bewerken en ⋯ (vervangen, wissen, als sjabloon bewaren). Een activiteit buiten toont je weekdoel en wat er nog resteert. Klik een oefening voor het oefeningvenster: links deze keer (sets, herhalingen, kg en rust), rechts je geschiedenis met een grafiek, het verschil met de vorige keer van hetzelfde soort training, het geschatte 1RM en je beoordeling. Sets, herhalingen, kg, rust en de modus (standaard, excentrisch, isokinetisch, constant, spotter) pas je daar ook per set aan. Uitvoering, aandachtspunten en spieren staan daaronder in tabbladen.</li>
      <li><b>Beheer.</b> Je sjablonen en de programma’s die al op je Gym Monster staan, ingeklapt.</li>
    </ol>
    <img class="guide-shot" src="/guide/plan-spieren.png" alt="Spiergroepen deze week">
    <p class="guide-cap muted small">Spiergroepen deze week: het figuur en de sets per spiergroep, met de band van de richtlijn.</p>
    <img class="guide-shot" src="/guide/plan-sessies.png" alt="Trainingskaarten">
    <p class="guide-cap muted small">De trainingen van de week. Gedaan heeft een groene rand. Cardio buiten heeft geen programma op het toestel; die activiteit komt uit Apple Health.</p>
    <h4>Doel</h4>
    <p>Wat je wilt bereiken en wat je daarvoor eet. De weegschaal zelf staat onder Lichaam.</p>
    <img class="guide-shot" src="/guide/doel.png" alt="Tabblad Doel van Sam Demo">
    <ol>
      <li><b>Kop.</b> Sinds wanneer het doel loopt, en de knop Doel aanpassen.</li>
      <li><b>Stand per doel.</b> Een kaart per doel: gewicht, spiermassa, kracht per spiergroep, stappen (gemiddelde van 28 dagen) en elke activiteit deze week. De balk loopt naar het einddoel; het label zegt Op schema, Let op of Gehaald.</li>
      <li><b>Vandaag eten.</b> Hoeveel kcal je vandaag nog hebt, en het eiwit. “Hoe is dit berekend?” toont de som: rustverbruik, onderhoud en het tekort of overschot voor je doel.</li>
      <li><b>Gewicht.</b> Je metingen en de rechte lijn naar het streefgewicht.</li>
      <li><b>Inname.</b> Wat je at tegen de streefkcal van die dag. Voorbije dagen gebruiken de echte beweging uit Apple Health; vandaag het gemiddelde van 7 dagen, hoger als er een training gepland is.</li>
      <li><b>Calorieën en gewicht.</b> Actieve energie per week naast je gewicht, over de laatste 12 weken.</li>
      <li><b>Kracht.</b> De krachtindex van de gekozen spiergroep, hier de rug, tegen de lijn van het krachtdoel.</li>
      <li><b>Per dag.</b> De laatste 7 dagen, nieuwste eerst. Kolommen zonder gegevens vallen weg; Alle dagen toont de rest.</li>
    </ol>
    <img class="guide-shot" src="/guide/doel-formulier.png" alt="Het venster Doel aanpassen">
    <p class="guide-cap muted small">Doel aanpassen opent dit venster. Kies bovenaan Afvallen, Gewicht houden, Aankomen of Alleen kracht. Vul een streefgewicht en een einddatum in (of kies 8, 16 of 26 weken), en eventueel spiermassa erbij in kg. Daaronder de krachtdoelen per spiergroep, en Bewegen: stappen en activiteiten per week. Rechts zie je meteen wat het betekent: eten en eiwit per dag, tempo, einddatum en of het haalbaar is. Te snel? Eén knop zet de vroegst haalbare datum. Wat je niet wijzigt, begint niet opnieuw.</p>
    <h4>Lichaam</h4>
    <p>De weegschaal, je samenstelling en je herstel.</p>
    <img class="guide-shot" src="/guide/lichaam.png" alt="Tabblad Lichaam van Sam Demo">
    <ol>
      <li><b>Withings.</b> Of de weegschaal gekoppeld is en wanneer de laatste meting was, met Nu ophalen of Withings koppelen, en Meting toevoegen.</li>
      <li><b>Gezondheidsscore.</b> Dezelfde score als op Overzicht, op een vaste schaal van 0 tot 10, met de vier onderdelen ernaast. “Per meting” toont wat elke waarde bijdraagt.</li>
      <li><b>Metingen.</b> In drie groepen: samenstelling (gewicht, vet% en spiermassa groot, met hun verloop), hart en vaten, en conditie en overig. Het label Goed, Let op of Aandacht volgt de richtwaarden voor jouw leeftijd en geslacht. Klik een meting voor de grafiek. De (i) bij elke meting vertelt wat het is, waar het vandaan komt en hoe je het leest.</li>
      <li><b>Grafiek.</b> Het verloop van de gekozen meting, met de richtwaarden als achtergrond. Sleep over de grafiek om in te zoomen; dubbelklik of de datumknop toont weer de gekozen periode.</li>
      <li><b>Herstel.</b> Je trainingsminuten per week tegen je rusthartslag, over de laatste 8 weken, met de herstelscore.</li>
      <li><b>Alle metingen.</b> Elke weegdag, ingeklapt.</li>
    </ol>
    <p>Wijkt een weging sterk af van de dagen eromheen, bijvoorbeeld omdat iemand anders op de weegschaal stond, dan verschijnt de melding <b>Afwijkende weging</b> op Overzicht, Lichaam en Doel. Tot je kiest telt die meting nergens mee. <b>Verwijderen</b> haalt hem weg, ook bij een volgende Withings-sync; <b>Toch meetellen</b> houdt hem.</p>
    <h4>Voortgang</h4>
    <p>Alles over een periode die je rechtsboven kiest. Rapport (PDF) zet de hele periode op papier.</p>
    <img class="guide-shot" src="/guide/voortgang.png" alt="Tabblad Voortgang van Sam Demo, met Samenvatting open">
    <ol>
      <li><b>Periode en rapporten.</b> De periode geldt voor de hele tab. <b>Rapport (PDF)</b> zet die periode op papier: samenvatting met een korte uitleg in gewone taal, trainingen, kracht, spiergroepen (met de balans als zin), activiteit, patronen en records. <b>Jaaroverzicht (PDF)</b> toont de laatste 52 weken op één A4. Beide in dezelfde opmaak; afdrukken doe je vanuit de PDF.</li>
      <li><b>Onderdelen.</b> Samenvatting, Trainingen, Kracht, Spiergroepen en Activiteit. Je keuze blijft bewaard.</li>
      <li><b>Cijfers.</b> Tegels over de periode: trainingen, per week, tijd, kcal, weekreeks, favoriete dag, volume, sets, herhalingen per set, zwaarste set, records en spiergroepen.</li>
      <li><b>Per week.</b> Trainingen, volume en minuten per week.</li>
      <li><b>Over de jaren.</b> Alle jaren met data, los van de periode. Een balk is een maand. Je kiest de balken (minuten, trainingen of volume) en de lijn (gewicht, spiermassa of vet%).</li>
    </ol>
    <img class="guide-shot" src="/guide/voortgang-trainingen.png" alt="Onderdeel Trainingen">
    <p class="guide-cap muted small">Trainingen: het logboek met zoeken; een rij opent het rapport van die training. Ernaast de kalender met je hele historie, per maand of per jaar.</p>
    <img class="guide-shot" src="/guide/voortgang-kracht.png" alt="Onderdeel Kracht">
    <p class="guide-cap muted small">Kracht: de index per spiergroep (100 is het begin van de periode), Oefening in de tijd, en de tabel per oefening. Klik een oefening in de tabel en de grafiek erboven toont hem. Onderaan de records.</p>
    <img class="guide-shot" src="/guide/voortgang-spiergroepen.png" alt="Onderdeel Spiergroepen">
    <p class="guide-cap muted small">Spiergroepen: sets per spiergroep per week (groen valt in de richtlijn van ongeveer 6 tot 12 werksets), de balans duwen tegen trekken en boven tegen onder, spiermassa tegen volume, en de tabellen per spiergroep.</p>
    <img class="guide-shot" src="/guide/voortgang-activiteit.png" alt="Onderdeel Activiteit">
    <p class="guide-cap muted small">Activiteit: cardio en activiteiten uit Apple Health, kilometers per week, stappen per dag en wanneer je traint.</p>
    <h4>Instellingen</h4>
    <p>Links het menu, rechts het open onderdeel, hier Profiel. Sam Demo is geen beheerder, dus AI-coach en Gebruikers ontbreken. Die twee zie je alleen als beheerder.</p>
    <img class="guide-shot" src="/guide/instellingen.png" alt="Instellingen, met Profiel open">
    <ul>
      <li><b>Speediance-account.</b> E-mail, wachtwoord, regio en Gym Monster. Opslaan en testen haalt de catalogus op. Detecteer mijn toestel kiest het model.</li>
      <li><b>Training.</b> Doel, dagen, minuten, ervaring, deload, warming-up, cooldown en of de week één plan is.</li>
      <li><b>Profiel.</b> Geslacht, geboortedatum, maximale hartslag, figuur en lengte. Die sturen de richtwaarden, de hartslagzones en de score.</li>
      <li><b>Apple Health.</b> Hier maak je de koppelsleutel. Hoe dat gaat staat bij Nieuw: koppelen.</li>
      <li><b>Withings.</b> De knop Koppel Withings. De Client ID vult alleen de beheerder in.</li>
      <li><b>E-mail.</b> Je adres, en of je na een training een PDF wilt. De mailserver stelt de beheerder in.</li>
      <li><b>Sync en catalogus.</b> Wanneer de laatste sync was, en hoeveel oefeningen er voor je toestel staan.</li>
      <li><b>Handleiding.</b> Deze tekst.</li>
      <li><b>Voorwaarden.</b> De tekst die je bij de eerste start accepteert.</li>
      <li><b>Over GymCoach.</b> Versie en licentie.</li>
    </ul>`,
  },
  {
    id: 'plan', title: 'Het weekplan',
    html: `<p><b>Schema.</b> Het aantal trainingen per week bepaalt de indeling: 2 of 3 dagen full body (A/B/C), 4 dagen boven/onder. Elke training vult vaste bewegingspatronen (duwen, trekken, squat, hip hinge, …) met een oefening uit de catalogus van jouw toestel.</p>
    <p><b>Voorschrift per doel</b> (werksets):</p>
    <table class="about-tbl"><thead><tr><td></td><td>Samengesteld</td><td>Isolatie</td></tr></thead><tbody>
      <tr><td class="muted">Spieropbouw</td><td>3 × 8–12, 90 s rust</td><td>3 × 10–15, 60 s</td></tr>
      <tr><td class="muted">Combinatie</td><td>3 × 10–12, 60 s</td><td>3 × 12–15, 45 s</td></tr>
      <tr><td class="muted">Afvallen</td><td>3 × 12–15, 45 s</td><td>2 × 15–20, 30 s</td></tr>
      <tr><td class="muted">Cardio-circuit</td><td colspan="2">3 × 15–20, licht (60%), 20 s rust</td></tr>
    </tbody></table>
    <p class="muted small">Gevorderd: één set extra op samengestelde oefeningen. Nieuwe oefening: eerst twee keer met 2 sets, voor de techniek.</p>
    <p><b>Progressie</b> (dubbele progressie): haal je in alle sets de bovenkant van de bandbreedte, dan gaat het gewicht omhoog (+2 kg samengesteld, +1 kg isolatie) en begin je weer onderaan. Haal je de onderkant, dan +1 herhaling. Twee keer achter elkaar onder het doel: −10%.</p>
    <p><b>Deload.</b> Elke zoveel trainingsweken (instelbaar, standaard 6) een lichtere week: een set minder en 10% lichter. Weken zonder training tellen niet mee.</p>
    <p><b>Accessoires.</b> Gebruik je een accessoire niet (stang, bank, handgrepen, touw, heupgordel, roei- en skihandvat of mat), zet het dan uit bij Instellingen → Training. Oefeningen die het nodig hebben, komen dan niet meer in je plan, bij wisselen of in de voorstellen van de AI-coach. Welk accessoire een oefening nodig heeft, leidt GymCoach af uit de naam (bijvoorbeeld <i>Barbell</i>, <i>Rope</i>, <i>Incline</i>, <i>Seated</i>) en het soort oefening. In de kiezer filter je de lijst op dat materiaal. Geen keuze toont alles; meerdere keuzes tonen oefeningen die minstens één ervan gebruiken.</p>
    <p><b>Focus en tijd.</b> Focusgebieden komen vooraan en krijgen een extra set zolang de training binnen je ingestelde tijd blijft. GymCoach schat de duur met 4 s per herhaling plus de rust. Een gewone training op het toestel, kracht of cardio-circuit, duurt minstens 60 minuten. Staat de schuif hoger, dan is dat het maximum. Korte trainingen van 25 tot 30 minuten staan op de vrije dagen tussen de gewone. Die pakken de spiergroepen met minder sets, niet de hoofdspier van de dag ervoor of erna. Een deloadweek blijft korter.</p>
    <p><b>Warming-up en cooldown.</b> Die komen uit de warming-up- en stretch-oefeningen van de catalogus, passend bij boven- of onderlichaam. Elke training en elke week krijgt een andere greep, zodat het niet steeds dezelfde oefeningen zijn. In Bewerken kun je oefeningen toevoegen, weghalen of de seconden aanpassen, en met Opnieuw een andere greep kiezen. Opslaan bewaart die bij deze training.</p>
    <p><b>Zelf aanpassen.</b> Met <i>Bewerken</i> pas je een training aan: sets, herhalingen, gewicht, rust en modus per set (standaard, excentrisch, isokinetisch, constant, spotter), de volgorde, de warming-up en de cooldown. Het figuur en de sets per spiergroep voor de hele week rekenen direct mee. <i>Bekijk</i> bij een oefening toont de video, uitvoering en aandachtspunten. Een bewerkte training is <i>vastgezet</i>: bij een nieuw voorstel blijft hij staan en schuiven de gewichten mee met je progressie, behalve bij oefeningen met <i>vast gewicht</i>. Een training die je deze week al deed en een zelf toegevoegde korte training blijven bij een nieuw voorstel ook staan, op hun eigen dag. Met <i>Wissen</i> haal je één training uit deze week, met <i>Vervangen</i> zet je er een andere voor in de plaats. De andere trainingen blijven staan. Daarbij kun je ook een wandeling, fietstocht, zwemmen, padel of een andere activiteit invoegen.</p>
    <p><b>Supersets.</b> Twee of meer oefeningen om en om, zonder rust ertussen; na elke ronde de rust van de laatste oefening. Op de Gym Monster staan ze als afwisselende stappen (A1, A2, A1, A2 …), omdat een programma geen supersets kent.</p>
    <p><b>Eigen trainingen en sjablonen.</b> Met <i>+ Nieuwe training</i> maak je zelf een training (leeg, als kopie of uit een sjabloon). Een training bewaar je als sjabloon in <i>Trainingen</i>, en die kun je delen met iedereen op je server. Wie een gedeeld sjabloon in zijn plan zet, krijgt gewichten uit zijn eigen historie, of een startgewicht als hij de oefening nog niet deed.</p>
    <p><b>Eén week.</b> Met <i>Week als één plan</i> aan (Instellingen → Training) schuift een oefening naar een latere dag als die hoofdspier nog niet uitgerust is. Boven- en onderlichaam blijven apart, een vastgezette training blijft staan, en het weektotaal per spiergroep blijft gelijk. Op het weekplan zie je het herstel aan het begin van elke training. Bij een nieuw weekplan kies je de weekdag en het dagdeel van elke training. Het herstel loopt als een balk door de hele week, in blokken van 6 uur. Heb je een oefening al gedaan, dan telt het echte gewicht, niet alleen het plan. Een knop wisselt tussen een geleidelijk kleurverloop en een stapel. Die keuze blijft bewaard. Een witte lijn staat op het huidige moment: de juiste dag, het juiste blok van 6 uur, en de plek binnen dat blok. Die lijn staat ook in GymCoach Sync. Sleep een bolletje in de balk naar een ander blok: de andere trainingen van die dag gaan mee en het herstel wordt meteen herberekend. Zet de schakelaar uit en maak een nieuw weekplan om de vaste dagen terug te krijgen.</p>
    <p><b>Vorige weken.</b> GymCoach bewaart elk weekplan. Met de pijltjes naast de weektitel kijk je terug: per oefening wat er gepland stond en wat je deed, met ✓ (gehaald), ↓ (minder sets, herhalingen of gewicht), ↑ (meer) of – (niet gedaan). Een goede training haal je zo terug naar deze week of bewaar je als sjabloon.</p>
    <p><b>Weeknummer.</b> Het plan draagt de kalenderweek waarin het is gemaakt, bijvoorbeeld <i>GC 2026-W45 Full Body A</i> op je toestel.</p>`,
  },
  {
    id: 'persoonlijk', title: 'Man, vrouw en leeftijd',
    html: `<p>Onderzoek laat zien dat mannen en vrouwen <b>procentueel even snel</b> spiermassa en kracht opbouwen; bij het bovenlichaam gaan vrouwen procentueel zelfs iets sneller vooruit (Roberts e.a., 2020, meta-analyse). Mannen beginnen wel hoger, vooral in het bovenlichaam. De spieren, oefeningen en principes zijn voor iedereen gelijk.</p>
    <p>Waar het wél verschil maakt, en wat GymCoach ermee doet:</p>
    <ul>
      <li><b>Herstel tussen sets.</b> Vrouwen herstellen tussen sets meestal sneller (in een studie haalden ze bij korte rust bijna twee keer zoveel herhalingen; bij één set was er geen verschil). <i>GymCoach:</i> rust 20% korter voor vrouwen.</li>
      <li><b>Volume.</b> Vrouwen verdragen per training vaak iets meer volume zonder trager te herstellen. <i>GymCoach:</i> focusoefeningen tot 5 sets in plaats van 4, en basisoefeningen een extra set als de tijd het toelaat (niet in een deload-week).</li>
      <li><b>Maximale hartslag.</b> Voor vrouwen is een eigen formule die beter klopt: Gulati, 206 − 0,88 × leeftijd. Voor mannen en algemeen: Tanaka, 208 − 0,7 × leeftijd. Ken je je echte maximum uit een test, vul die dan in; die gaat altijd voor.</li>
      <li><b>Eigen herstel weegt het zwaarst.</b> De verschillen tussen mensen zijn groter dan die tussen man en vrouw. Daarom kijkt GymCoach ook naar je eigen sets: zakken je herhalingen in latere sets met gemiddeld 20% of meer, dan wordt de rust 25% langer; haal je drie keer op rij in elke set al je herhalingen, dan iets korter (−10%). Rust blijft tussen 30 s (isolatie 20 s) en 180 s.</li>
      <li><b>Leeftijd.</b> Bepaalt de geschatte maximale hartslag, de richtwaarden voor vetpercentage, de VO2max-grenzen en de polsgolfsnelheid. De leeftijd komt uit je geboortedatum (Instellingen → Profiel), in de gezondheidsstatus op elke meetdag. Een eerder ingevuld geboortejaar blijft gelden zolang er geen datum is. De AI-coach krijgt je leeftijd en geslacht mee en weet dat krachttraining vanaf ongeveer 50 jaar extra belangrijk is voor botten en spiermassa.</li>
      <li><b>Lichaamsfiguur.</b> De spierkaarten tonen een mannelijk, vrouwelijk of neutraal figuur. Alleen de vorm verschilt.</li>
    </ul>
    <p class="muted small">Bij <i>non-binair</i>, <i>anders</i> of <i>zeg ik liever niet</i> kies je zelf met welke tabel GymCoach rekent (of geen: dan de algemene waarden) en welk figuur je ziet. Wat je kiest, bepaalt alleen deze berekeningen.</p>`,
  },
  {
    id: 'meten', title: 'Hoe GymCoach meet',
    html: `<dl class="explain-dl">
      <dt>Geschat 1RM</dt><dd>Het gewicht dat je één keer zou kunnen tillen, geschat met de formule van Epley: gewicht × (1 + herhalingen ÷ 30). Zo kun je sets met verschillende herhalingen eerlijk vergelijken. Per training telt de beste set.</dd>
      <dt>Volume</dt><dd>Herhalingen × kilo's, opgeteld over alle sets: hoeveel werk je hebt gedaan. GymCoach neemt het volume dat de Gym Monster per set opslaat; bij oefeningen met twee handgrepen tellen beide kanten mee (2 × het gewicht per handgreep). Gewichten en geschat 1RM zijn per handgreep, zoals op het toestel.</dd>
      <dt>Spierkaart</dt><dd>Elke oefening telt mee voor de spiergroepen die hij traint: de hoofdspier als 1 set, meewerkende spieren als ½ set.</dd>
      <dt>Krachtindex</dt><dd>Per spiergroep het geschatte 1RM ten opzichte van de eerste keer in de gekozen periode (= 100). 110 betekent 10% sterker.</dd>
      <dt>Balans</dt><dd>Werksets duwen tegenover trekken, en bovenlichaam tegenover onderlichaam. Rond 1 : 1 is evenwichtig.</dd>
      <dt>Records</dt><dd>Een record is een training waarin een oefening een hoger geschat 1RM haalde dan ooit ervoor.</dd>
      <dt>Vergelijking in het rapport</dt><dd>Met het gemiddelde van de laatste 4 keer dezelfde training op de Gym Monster (het weeknummer in de naam telt niet mee), of anders je laatste 4 trainingen. Een wandeling op dezelfde dag telt niet mee.</dd>
      <dt>Jaaroverzicht</dt><dd>Op Voortgang opent Jaaroverzicht een PDF van de laatste 52 weken: de gezondheidsscore en het gewicht als lijn, trainingen per week (Gym Monster en buiten) en minuten per week. Weken vóór je eerste gegevens zijn grijs. De score loopt door tot de volgende meting, zodat je de verandering over het jaar ziet. Gym Monster en je andere sporten. Plus de gezondheidsscore en de belangrijkste cijfers. Eén pagina, klaar om te printen.</dd>
      <dt>Tijd onder spanning en rust</dt><dd>Uit de tijden die de Gym Monster per herhaling en per pauze opslaat.</dd>
      <dt>Hartslag</dt><dd>Per set van de Gym Monster (met hartslagband); het verloop over de hele training, ook in de rust, komt van Apple Health (Apple Watch). Zones: 50–60% van je maximum herstel, 60–70% basis, 70–80% aeroob, 80–90% drempel, 90%+ maximaal.</dd>
      <dt>Herstel</dt><dd>De herstelscore gebruikt je hartslag in rust uit Apple Health (Apple Watch): het gemiddelde van de laatste 7 dagen tegenover de 4 weken daarvoor. Zijn er minder dan 10 van die dagen, dan de metingen van de Withings-weegschaal. Op Lichaam komt de hartslag in rust uit Apple Health zodra er dagen zijn, anders van de weegschaal. 3 slagen hoger: let op; 5 of meer: waarschijnlijk niet hersteld of je wordt ziek.</dd>
      <dt>Lichaam</dt><dd>BMI volgens de WHO. Vetpercentage tegen de tabellen van Gallagher e.a. (2000), naar leeftijd en geslacht. FFMI (vetvrije massa ÷ lengte²), met grenzen per geslacht. Polsgolfsnelheid met grenzen per leeftijd; een hogere waarde betekent stijvere vaten. Gewicht, vet, spiermassa, FFMI, polsgolfsnelheid en ECW/TBW komen van de Withings-weegschaal. ECW/TBW is het water buiten de cellen gedeeld door al het lichaamswater; onder 0,40 is gebruikelijk, daarboven kijk je naar de trend. Hartslag in rust, HRV en VO2max op dezelfde pagina komen van de Apple Watch.</dd>
      <dt>Energie en stappen</dt><dd>Actieve energie uit Apple Health (wat je verbrandt bovenop je rustverbruik); zonder Apple Health de calorieën van je trainingen. Stappendoel standaard 8.000 per dag. Voor wandelen, zwemmen en andere activiteiten stel je op Doel een weekdoel. In het weekplan hoort die activiteit bij de hele week, niet bij één dag en uur. Het voorstel ernaast komt uit je laatste vier weken in Apple Health, of uit een vaste richtlijn als die meting er nog niet is.</dd>
      <dt>Gezondheidsscore</dt><dd>Een getal van 1,0 tot 10,0 voor jouw geslacht en leeftijd, op Overzicht en op Lichaam. Vier categorieën tellen mee: lichaamssamenstelling, hart en vaten, conditie en herstel, en overig. Elke meting in een categorie telt even zwaar. Gewicht, vet, spiermassa, FFMI, visceraal vet, botpercentage, polsgolfsnelheid, vaatleeftijd, metabole leeftijd, zenuwgezondheid en de verhouding buiten- en totaalwater komen van de Withings-weegschaal, als gemiddelde van de laatste twee wegingen. Rusthartslag en HRV zijn zeven dagen uit Apple Health; VO2max is de laatste schatting van de Apple Watch. Een hogere score is altijd beter. Bij de meting zelf is groen de gezondere richting: een BMI die naar 22 zakt is groen, een BMI die verder van 22 af gaat is rood. Het scoregetal krijgt dezelfde kleur. Dit vat je eigen cijfers samen. Het is geen diagnose.</dd>
    </dl>
    <p class="muted small">Alle waarden zijn schattingen voor je eigen voortgang, geen medische metingen.</p>`,
  },
  {
    id: 'signalen', title: 'Signalen: herstel en bijsturen',
    html: `<p>GymCoach legt gegevens uit verschillende bronnen naast elkaar. Elk signaal staat los weinig vast; samen zeggen ze meer.</p>
    <dl class="explain-dl">
      <dt>Vertraging binnen een set</dt><dd>De Gym Monster bewaart de tijd per herhaling. GymCoach vergelijkt de laatste twee herhalingen met de eerste twee. Tot 25% trager is fris, 25–40% zwaar, vanaf 40% ging de set tot het uiterste. Onderzoek naar snelheidsverlies laat zien dat stoppen rond 20–25% gunstig is voor kracht en dat doorgaan meer spiergroei kan geven (Hickmott e.a. 2022). Haal je alle herhalingen maar werden de laatste 40% of meer trager, dan blijft het gewicht nog één keer gelijk. Bewust trage modi (excentrisch, isokinetisch) tellen niet mee.</dd>
      <dt>Herstelscore</dt><dd>Uit je rusthartslag (Apple Health, de dagwaarde van de Apple Watch; bij minder dan 10 dagen de weegschaal) en HRV (ook Apple Health), de laatste 7 dagen tegenover de 4 weken ervoor, plus de herhalingen die je haalde en de vertraging in je laatste drie trainingen. Rusthartslag schommelt dag op dag zo'n 10% en HRV 10–20% (Buchheit 2014), daarom zegt één afwijkend signaal niets: pas als twee of meer dezelfde kant op wijzen, staat de score op <i>let op</i>, en bij duidelijke afwijkingen op <i>rustig aan</i>. Dan kun je de volgende training lichter maken (10% minder gewicht, een set minder), en komt de deloadweek eerder dan het vaste ritme. HRV laat GymCoach meewegen maar niet alleen beslissen: bij krachttraining gaf trainen op basis van HRV geen extra winst (Bittencourt e.a. 2024); bij duurtraining een klein voordeel (Granero-Gallegos e.a. 2020).</dd>
      <dt>Afvaltempo</dt><dd>Bij afvallen vergelijkt GymCoach je gewichtsverlies per week met je spiermassa (Withings, laatste 4 weken). Atleten die ~0,7% per week afvielen, behielden hun spiermassa; bij ~1,4% per week niet (Garthe e.a. 2011). Ga je sneller dan ~1% per week en daalt je spiermassa, dan krijg je een tip; het plan houdt het trainingsvolume op peil.</dd>
      <dt>Cardio vlak voor krachttraining</dt><dd>Een wandel- of fietsactiviteit die binnen 3 uur vóór een krachttraining eindigde, staat in het rapport. Duur- en krachttraining samen kosten geen spiermassa of maximale kracht, wel wat explosieve kracht als ze in één sessie vallen; met 3 uur of meer ertussen niet (Schumann e.a. 2021).</dd>
      <dt>HRV en VO2max</dt><dd>Van de Apple Watch, via GymCoach Sync of Health Auto Export. HRV (SDNN, in ms) verschilt sterk tussen mensen: vergelijk met jezelf. VO2max is een schatting van de Apple Watch en laat zien wat wandelen en cardio opleveren. De grafiek zet die schatting tegen globale grenzen per leeftijd en geslacht.</dd>
    </dl>
    <p class="muted small">Dit zijn waarnemingen, geen diagnose. Een hogere rusthartslag kan ook op ziekte wijzen; bij klachten: naar de dokter.</p>`,
  },
  {
    id: 'ai', title: 'De AI-coach',
    html: `<p>De AI-coach loopt het plan van de komende week na. Hij vergelijkt het met de laatste weken, wat je haalde, de trend en het herstel. Hij mag alleen een oefening ruilen uit je catalogus, of de pasvorm van de training voorstellen: balans (een oefening naar een andere dag), een dubbele oefening, de lengte, en de warming-up of cooldown. Gewicht en herhalingen blijven van de app. Je ziet het verschil en vinkt aan wat je overneemt. Staat de coach uit, of het vinkje bij een nieuw voorstel uit, dan wordt hij niet gevraagd.</p>
    <p><b>Eigen trainingen.</b> De coach ziet welke trainingen je zelf hebt gemaakt, bewerkt of vastgezet. Daar stelt hij alleen een ruil voor, met een reden, en die staat standaard uit. Weglaten of verplaatsen doet hij daar niet. Met <i>AI-advies</i> op een training vraag je advies voor alleen die training.</p>
    <p><b>Gezondheidsstatus.</b> Op Overzicht maakt dezelfde koppeling een samenvatting van de metingen over de laatste 4 weken: Withings, de Apple Watch en het trainingsvolume. De opdracht gaat uit van een nuchtere ochtendmeting, vóór het douchen, en van een staande rusthartslag op de weegschaal. Slaapduur gaat niet mee, die bewaart GymCoach niet. Het is geen diagnose en het plan verandert er niet door.</p>
    <p>De coach antwoordt in jouw taal.</p>
    <p>Bij pijn of klachten: huisarts of fysiotherapeut.</p>`,
  },
  {
    id: 'bronnen', title: 'Bronnen',
    html: `<ul class="small">
      <li>Roberts BM e.a. (2020). Sex differences in resistance training: a systematic review and meta-analysis. <i>J Strength Cond Res</i>.</li>
      <li>The effects of biological sex on fatigue during and recovery from resistance exercise. <i>PeerJ</i>.</li>
      <li>Gulati M e.a. (2010). Heart rate response to exercise stress testing in asymptomatic women. <i>Circulation</i>.</li>
      <li>Tanaka H e.a. (2001). Age-predicted maximal heart rate revisited. <i>J Am Coll Cardiol</i>.</li>
      <li>Gallagher D e.a. (2000). Healthy percentage body fat ranges. <i>Am J Clin Nutr</i>.</li>
      <li>Epley B (1985). Poundage chart. <i>Boyd Epley Workout</i>.</li>
      <li>Hickmott LM et al. (2022). The effect of load and volume autoregulation on muscular strength and hypertrophy: a systematic review and meta-analysis. <i>Sports Medicine – Open</i> 8:9.</li>
      <li>Garthe I et al. (2011). Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes. <i>Int J Sport Nutr Exerc Metab</i> 21(2).</li>
      <li>Schumann M et al. (2022). Compatibility of concurrent aerobic and strength training for skeletal muscle size and function: an updated systematic review and meta-analysis. <i>Sports Med</i>.</li>
      <li>Buchheit M (2014). Monitoring training status with HR measures: do all roads lead to Rome? <i>Front Physiol</i>.</li>
      <li>Bittencourt D et al. (2024). Effects of individualized resistance training prescription with heart rate variability in older women. <i>Front Physiol</i>.</li>
      <li>Granero-Gallegos A et al. (2020). HRV-based training for improving VO2max in endurance athletes. <i>Int J Environ Res Public Health</i> 17:7999.</li>
    </ul>`,
  },
];
