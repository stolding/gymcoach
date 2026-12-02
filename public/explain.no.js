// «Slik fungerer GymCoach» (norsk bokmål): hva appen gjør og valgene bak beregningene.
// Hver seksjon har en id, slik at appen kan hoppe rett til en del. Samme id-er som explain.nl.js.

export default [
  {
    id: 'starten', title: 'Ny: koble til',
    html: `<p>Tre koblinger setter GymCoach i gang. Speediance trengs for planen og treningsøktene. Vekten og Apple Health kan vente: uten de målingene blir Kropp, helsescoren og aktivitetene tomme.</p>
    <h4>Speediance-konto</h4>
    <ol>
      <li>Gå til <b>Innstillinger → Speediance-konto</b>.</li>
      <li>Fyll inn e-postadressen og passordet til Speediance-kontoen din. I Europa er regionen som regel <b>EU</b>.</li>
      <li>Velg Gym Monster, eller trykk <b>Finn maskinen min</b>.</li>
      <li><b>Lagre og test</b>. GymCoach henter deretter øvelseskatalogen til den maskinen.</li>
    </ol>
    <p>Passordet blir på din egen server. Velg deretter mål, dager og minutter under Trening, og lag den første ukeplanen.</p>
    <h4>Withings-vekt</h4>
    <p>Dette har to deler. Først lager administratoren en tilkobling hos Withings, én gang. Deretter kobler hver bruker sin egen vekt. Nøklene står ikke på vekten og ikke i Withings-appen på telefonen. Withings lager dem på utviklersiden.</p>
    <p><b>Én gang, av administratoren</b></p>
    <ol>
      <li>Gå til <b>developer.withings.com</b> og logg inn med en Withings-konto.</li>
      <li>Åpne <b>Dashboard</b> og velg <b>Create an application</b>. Type: <b>Public API</b>. Gi appen et navn, for eksempel GymCoach.</li>
      <li>Withings viser deretter en <b>Client ID</b> og en <b>Client secret</b>. Det er nøklene. Kopier dem og la siden stå åpen til de er inne i GymCoach.</li>
      <li>I GymCoach: <b>Innstillinger → Withings</b>. Blokken <b>Withings-app</b> ser du bare som administrator.</li>
      <li>Ved Callback-URL trykker du <b>Fyll inn adressen til denne siden</b>. Det kommer en adresse som slutter på <code>/api/withings/callback</code>. Trykk <b>Kopier</b> og lim den inn i callback-feltet hos Withings. Den må være helt lik.</li>
      <li>Lim Client ID og Client secret inn i GymCoach og trykk <b>Lagre</b>.</li>
    </ol>
    <p><b>Deretter, av hver bruker</b>, også administratoren</p>
    <ol>
      <li>Bli på <b>Innstillinger → Withings</b>.</li>
      <li>Trykk den oransje knappen <b>Koble til Withings</b>. En Withings-side åpnes.</li>
      <li>Logg inn med Withings-kontoen til vekten, samme konto som i Withings-appen på telefonen. Gi tilgang.</li>
      <li>Du ser <b>Withings koblet til</b>. Lukk fanen. I GymCoach står det deretter <b>koblet til</b>, og målingene er hentet.</li>
    </ol>
    <p>Mangler knappen <b>Koble til Withings</b>, har administratoren ikke lagret Client ID og Client secret ennå. På selve vekten stiller du ingenting. Vei deg som vanlig, helst fastende, om morgenen, før du dusjer. Hvilepulsen på vekten er en stående øyeblikksmåling.</p>
    <h4>Apple Health</h4>
    <p>Med iPhone-appen <b>GymCoach Sync</b> trenger du ikke å skrive av en nøkkel. Knappene på iPhone er på nederlandsk.</p>
    <ol>
      <li>Installer <b>GymCoach Sync</b> via TestFlight og åpne appen.</li>
      <li>Logg inn med adressen til GymCoach (for eksempel <code>https://gymcoach.stolding.com</code>), brukernavnet og passordet ditt.</li>
      <li>iPhone ber om tilgang til Helse. Tillat det GymCoach ber om: økter, puls, skritt, energi, distanse, hvilepuls, HRV, VO2max og ernæring.</li>
      <li>Appen lager selv en koblingsnøkkel på serveren og sender historikken én gang, i bakgrunnen. Under <b>Innstillinger → Apple Health</b> står det deretter <b>GymCoach Sync koblet</b>.</li>
    </ol>
    <p>Etter det går det av seg selv: en ny økt med en gang, skritt, mat og puls omtrent hvert kvarter, og når du åpner appen. Det virker overalt via internett. På iPhone, under tannhjulet → Apple Health → <b>Geavanceerd</b>, kan du sende hele historikken på nytt, slå på <b>Alleen thuis</b> (bare på wifi og når hjemmeadressen svarer) og legge inn en hjemmeadresse. Logger du ut i appen, trekkes appens nøkkel tilbake.</p>
    <p>GymCoach Sync leser økter (gåing, sykling og resten), puls, skritt, aktiv energi, distanse, hvilepuls, HRV, VO2max og ernæring. Appen viser også dagens mat og skritt direkte fra Helse, så de er alltid oppdatert på Vandaag og i widgetene. Styrkeøkter som Speediance selv skriver til Apple Health, hopper GymCoach over, så ingenting telles dobbelt.</p>
    <p>Vil du heller bruke en annen app, som Health Auto Export: under <b>Innstillinger → Apple Health</b> klikker du <b>Lag tilkoblingsnøkkel</b>. Nøkkelen begynner med <code>gch_</code> og vises bare én gang; har du mistet den, klikk <b>Ny nøkkel</b>. Under <b>Eller: sett opp Health Auto Export</b> står det hvor URL og nøkkel skal. Nøkkelen hører hjemme i headeren <code>Authorization</code>, som <code>Bearer</code> fulgt av nøkkelen. Den nøkkelen er skilt fra den for GymCoach Sync.</p>
    <p>Hvilepulsen fra Apple Watch er dagsverdien. GymCoach bruker den når det finnes nok dager; ellers målingen fra vekten.</p>`,
  },
  {
    id: 'kort', title: 'Kort sagt',
    html: `<ol>
      <li><b>Hent.</b> GymCoach henter treningsøktene dine fra Speediance-kontoen din: per øvelse sett, repetisjoner, vekter, tider og (hvis du bruker pulsbånd) pulsen din.</li>
      <li><b>Planlegg.</b> Faste regler gjør innstillingene og historikken din om til en ukeplan. KI-coachen (hvis den er satt opp) kan deretter komme med forslag, men bare innenfor grenser, og du bestemmer.</li>
      <li><b>På maskinen.</b> Med ett klikk ligger en treningsøkt på Gym Monster som et program, med vekter, repetisjoner og pause allerede fylt inn.</li>
      <li><b>Se tilbake.</b> En rapport etter hver treningsøkt; pluss fanen Fremgang, sammen med Withings-målingene dine og aktivitetene dine fra Apple Health.</li>
    </ol>
    <p>Alt kjører på din egen server. Dataene dine går bare til Speediance, Withings og Apple (som du kobler til selv) og, hvis du bruker KI-coachen, til KI-tjenesten administratoren har valgt.</p>`,
  },
  {
    id: 'schermen', title: 'Skjermene',
    html: `<p>Skjermbildene viser en eksempelbruker, Sam Demo. Økter, vekt og Apple Health er oppdiktet. Oversikten for en fane har oransje numre. Etter det kommer et nærbilde per blokk.</p>
    <p>Øverst er det seks faner: Oversikt, Plan, Mål, Kropp, Fremgang og Innstillinger. Til høyre står Synk, knappen for tema (mørkt, lyst eller automatisk) og din egen meny med språk og logg ut.</p>
    <h4>Oversikt</h4>
    <p>Startsiden: hva som skjer i dag og hvordan uken går.</p>
    <img class="guide-shot" src="/guide/overzicht.png" alt="Oversikt for Sam Demo, med et nummer på hver blokk">
    <ol>
      <li><b>Hilsen.</b> Dato og uke, navnet ditt og et tips, for eksempel en rekord eller hvor mange økter som gjenstår denne uken.</li>
      <li><b>I dag.</b> Neste økt med tid, øvelser og planlagte kilo, og knappen for å sende den til Gym Monster. Til høyre ringen for ukemålet med rekken din, restitusjonen din (hvilepuls, HRV, oppnådde repetisjoner) og de mest slitne muskelgruppene.</li>
      <li><b>Fliser.</b> Volum og treningstid denne uken, siste vekt med retning, og helsepoengsummen fra 0 til 10.</li>
      <li><b>Denne uken.</b> Settene du har gjort mot det som ville vært gjort på dette tidspunktet i uken, med økter og minutter. Rødt er bak planen, grønt er foran.</li>
      <li><b>Helsestatus.</b> En tekst fra KI-coachen om de siste fire ukene. Uten KI-coach står det fortsatt «Lag status» her.</li>
      <li><b>Muskeltretthet.</b> Figuren er tilstanden nå, linjene er prosent sliten per dag. Grønt er uthvilt, via oransje til rødt. Klikk en muskelgruppe for å følge den.</li>
      <li><b>Mål.</b> Om du er i rute, med dagens kcal og protein. Knappen går til Mål.</li>
      <li><b>Styrke.</b> Anslått 1RM for de tyngste øvelsene dine de siste fire ukene, med en liten linje.</li>
      <li><b>Rekorder.</b> Nye rekorder de siste fjorten dagene.</li>
      <li><b>Kalender.</b> Åtte uker på rad; fargen er minuttene den dagen. Klikk en dag for øvelsene.</li>
      <li><b>Plan denne uken.</b> Figuren viser settene per muskelgruppe i blått: jo lysere, jo flere. Ved siden av antall økter, arbeidssett og planlagt volum.</li>
    </ol>
    <img class="guide-shot" src="/guide/overzicht-volgende.png" alt="Kortet I dag">
    <p class="guide-cap muted small">I dag: til venstre neste økt, til høyre ukemålet, restitusjonen din og de mest slitne musklene.</p>
    <img class="guide-shot" src="/guide/overzicht-midden.png" alt="Fliser og Denne uken">
    <p class="guide-cap muted small">De fire flisene, og under dem om du ligger foran eller bak denne ukens plan.</p>
    <img class="guide-shot" src="/guide/overzicht-spieren.png" alt="Muskeltretthet">
    <p class="guide-cap muted small">Muskeltretthet. Figuren er tilstanden nå; linjene er prosent sliten per dag.</p>
    <img class="guide-shot" src="/guide/overzicht-kracht.png" alt="Styrke og rekorder">
    <p class="guide-cap muted small">Styrke til venstre, rekorder til høyre.</p>
    <img class="guide-shot" src="/guide/overzicht-kalender.png" alt="Kalender og denne ukens plan">
    <p class="guide-cap muted small">Kalenderen over åtte uker og denne ukens plan.</p>
    <h4>Plan</h4>
    <p>Uken som går til Gym Monster. Her endrer du den.</p>
    <img class="guide-shot" src="/guide/plan.png" alt="Fanen Plan for Sam Demo">
    <ol>
      <li><b>Topp og knapper.</b> Uken, med piler til tidligere uker. + Ny økt, Send uken til Gym Monster (tallet er hvor mange økter som ennå ikke, eller endret, ligger på apparatet) og ⋯ med Nytt forslag. Med en KI-coach finnes også KI-coach-råd.</li>
      <li><b>Ukestripe.</b> Mandag til søndag, per dag øktene med status: Utkast, På apparatet, Endret eller Fullført. I dag har en ramme. Dra en økt til en annen dag for å flytte den. På en fri dag (i dag eller senere) legger <b>+ Kort økt</b> til en økt på 15 til 30 minutter; muskelgruppene med færre enn 6 sett denne uken er allerede valgt, og muskelgrupper som allerede trenes hardt dagen før eller etter, frarådes.</li>
      <li><b>Muskelgrupper.</b> Figuren og settene per muskelgruppe denne uken, med retningslinjebåndet på 6 til 12 sett. Topp 8 som standard; «vis alle» gir resten. Klikk en muskelgruppe for å se den i figuren.</li>
      <li><b>Økter.</b> Et kort per økt med øvelser, sett og vekter. Nederst Send til Gym Monster, Rediger og ⋯ (bytt ut, slett, lagre som mal). En utendørsaktivitet viser ukemålet ditt og hva som gjenstår. Klikk en øvelse for øvelsesvinduet: til venstre denne gangen (sett, repetisjoner, kg og pause), til høyre historikken din med en graf, endringen mot forrige gang av samme type økt, estimert 1RM og vurderingen din. Sett, repetisjoner, kg, pause og modus (standard, eksentrisk, isokinetisk, konstant, spotter) endrer du der også per sett. Utførelse, viktige punkter og muskler ligger under i faner.</li>
      <li><b>Administrasjon.</b> Malene dine og programmene som allerede ligger på Gym Monster, sammenslått.</li>
    </ol>
    <img class="guide-shot" src="/guide/plan-spieren.png" alt="Muskelgrupper denne uken">
    <p class="guide-cap muted small">Muskelgrupper denne uken: figuren og settene per muskelgruppe, med retningslinjebåndet.</p>
    <img class="guide-shot" src="/guide/plan-sessies.png" alt="Øktkort">
    <p class="guide-cap muted small">Ukens økter. Fullført har en grønn ramme. Kondisjon ute har ikke noe program på apparatet; den aktiviteten kommer fra Apple Health.</p>
    <h4>Mål</h4>
    <p>Hva du vil oppnå og hva du spiser for det. Selve vekten ligger under Kropp.</p>
    <img class="guide-shot" src="/guide/doel.png" alt="Fanen Mål for Sam Demo">
    <ol>
      <li><b>Topp.</b> Siden når målet har pågått, og knappen Juster målet.</li>
      <li><b>Status per mål.</b> Et kort per mål: vekt, muskelmasse, styrke per muskelgruppe, skritt (snitt over 28 dager) og hver aktivitet denne uken. Linjen går mot sluttmålet; etiketten sier I rute, Obs eller Nådd.</li>
      <li><b>Spise i dag.</b> Hvor mange kcal du har igjen i dag, og proteinet. «Hvordan er dette beregnet?» viser regnestykket: hvileforbruk, vedlikehold og underskuddet eller overskuddet for målet ditt.</li>
      <li><b>Vekt.</b> Målingene dine og den rette linjen mot målvekten.</li>
      <li><b>Inntak.</b> Hva du spiste mot dagens mål-kcal. Tidligere dager bruker ekte bevegelse fra Apple Health; i dag snittet over 7 dager, høyere når en økt er planlagt.</li>
      <li><b>Kalorier og vekt.</b> Aktiv energi per uke ved siden av vekten din, over de siste 12 ukene.</li>
      <li><b>Styrke.</b> Styrkeindeksen for valgt muskelgruppe, her ryggen, mot linjen for styrkemålet.</li>
      <li><b>Per dag.</b> De siste 7 dagene, nyeste først. Kolonner uten data utelates; Alle dager viser resten.</li>
    </ol>
    <img class="guide-shot" src="/guide/doel-formulier.png" alt="Vinduet Juster målet">
    <p class="guide-cap muted small">Juster målet åpner dette vinduet. Velg øverst Gå ned, Hold vekten, Gå opp eller Bare styrke. Skriv inn en målvekt og en sluttdato (eller velg 8, 16 eller 26 uker), og eventuelt mer muskelmasse i kg. Under det styrkemålene per muskelgruppe, og Bevegelse: skritt og aktiviteter per uke. Til høyre ser du med en gang hva det betyr: mat og protein per dag, tempo, sluttdato og om det er mulig. For raskt? Én knapp setter den tidligste mulige datoen. Det du ikke endrer, starter ikke på nytt.</p>
    <h4>Kropp</h4>
    <p>Vekten, sammensetningen din og restitusjonen din.</p>
    <img class="guide-shot" src="/guide/lichaam.png" alt="Fanen Kropp for Sam Demo">
    <ol>
      <li><b>Withings.</b> Om vekten er tilkoblet og når siste måling var, med Hent nå eller Koble til Withings, og Legg til måling.</li>
      <li><b>Helsepoengsum.</b> Samme poengsum som på Oversikt, på en fast skala fra 0 til 10, med de fire delene ved siden av. «Per måling» viser hva hver verdi bidrar med.</li>
      <li><b>Målinger.</b> I tre grupper: sammensetning (vekt, fett % og muskelmasse store, med utviklingen), hjerte og kar, og kondisjon og annet. Etiketten Bra, Obs eller Viktig følger referanseverdiene for alder og kjønn. Klikk en måling for grafen. (i) ved hver måling forteller hva det er, hvor det kommer fra og hvordan du leser det.</li>
      <li><b>Graf.</b> Utviklingen for valgt måling, med referanseverdiene som bakgrunn. Dra over grafen for å zoome inn; dobbeltklikk eller datoknappen viser valgt periode igjen.</li>
      <li><b>Restitusjon.</b> Treningsminuttene dine per uke mot hvilepulsen, over de siste 8 ukene, med restitusjonspoengsummen.</li>
      <li><b>Alle målinger.</b> Hver veiedag, sammenslått.</li>
    </ol>
    <p>Avviker en veiing mye fra dagene rundt, for eksempel fordi noen andre stod på vekten, vises meldingen <b>Uvanlig veiing</b> på Oversikt, Kropp og Mål. Til du velger, teller den målingen ikke noe sted. <b>Slett</b> fjerner den, også ved en senere Withings-synkronisering; <b>Tell med likevel</b> beholder den.</p>
    <h4>Fremgang</h4>
    <p>Alt om en periode du velger øverst til høyre. Rapport (PDF) setter hele perioden på papir.</p>
    <img class="guide-shot" src="/guide/voortgang.png" alt="Fanen Fremgang for Sam Demo, med Sammendrag åpen">
    <ol>
      <li><b>Periode og rapporter.</b> Perioden gjelder hele fanen. <b>Rapport (PDF)</b> setter perioden på papir: sammendrag med en kort forklaring i vanlige ord, økter, styrke, muskelgrupper (med balansen som en setning), aktivitet, mønstre og rekorder. <b>Årsoversikt (PDF)</b> viser de siste 52 ukene på én A4-side. Begge i samme oppsett; skriv ut fra PDF-en.</li>
      <li><b>Deler.</b> Sammendrag, Treningsøkter, Styrke, Muskelgrupper og Aktivitet. Valget ditt huskes.</li>
      <li><b>Tall.</b> Fliser over perioden: økter, per uke, tid, kcal, ukerekke, favorittdag, volum, sett, repetisjoner per sett, tyngste sett, rekorder og muskelgrupper.</li>
      <li><b>Per uke.</b> Økter, volum og minutter per uke.</li>
      <li><b>Gjennom årene.</b> Alle år med data, uavhengig av perioden. En stolpe er en måned. Du velger stolpene (minutter, økter eller volum) og linjen (vekt, muskelmasse eller fett %).</li>
    </ol>
    <img class="guide-shot" src="/guide/voortgang-trainingen.png" alt="Delen Treningsøkter">
    <p class="guide-cap muted small">Treningsøkter: loggen med søk; en rad åpner rapporten for den økten. Ved siden av kalenderen med hele historikken, per måned eller per år.</p>
    <img class="guide-shot" src="/guide/voortgang-kracht.png" alt="Delen Styrke">
    <p class="guide-cap muted small">Styrke: indeksen per muskelgruppe (100 er starten av perioden), Øvelse over tid og tabellen per øvelse. Klikk en øvelse i tabellen, så viser grafen over den. Nederst rekordene.</p>
    <img class="guide-shot" src="/guide/voortgang-spiergroepen.png" alt="Delen Muskelgrupper">
    <p class="guide-cap muted small">Muskelgrupper: sett per muskelgruppe per uke (grønt er innenfor retningslinjen på omtrent 6 til 12 arbeidssett), balansen skyv mot trekk og over mot under, muskelmasse mot volum, og tabellene per muskelgruppe.</p>
    <img class="guide-shot" src="/guide/voortgang-activiteit.png" alt="Delen Aktivitet">
    <p class="guide-cap muted small">Aktivitet: kondisjon og aktiviteter fra Apple Health, kilometer per uke, skritt per dag og når du trener.</p>
    <h4>Innstillinger</h4>
    <p>Menyen til venstre, den åpne delen til høyre, her Profil. Sam Demo er ikke administrator, så KI-coach og Brukere mangler. De to ser du bare som administrator.</p>
    <img class="guide-shot" src="/guide/instellingen.png" alt="Innstillinger, med Profil åpen">
    <ul>
      <li><b>Speediance-konto.</b> E-post, passord, region og Gym Monster. Lagre og test henter katalogen. Finn apparatet mitt velger modellen.</li>
      <li><b>Trening.</b> Mål, dager, minutter, erfaring, deload, oppvarming, nedtrapping og om uken er én plan.</li>
      <li><b>Profil.</b> Kjønn, fødselsdato, makspuls, figur og høyde. De styrer referanseverdiene, pulssonene og poengsummen.</li>
      <li><b>Apple Health.</b> Her lager du koblingsnøkkelen. Hvordan står under Nytt: koble til.</li>
      <li><b>Withings.</b> Knappen Koble til Withings. Bare administratoren fyller inn Client ID.</li>
      <li><b>E-post.</b> Adressen din, og om du vil ha en PDF etter en økt. Administratoren setter opp e-postserveren.</li>
      <li><b>Synk og katalog.</b> Når siste synkronisering var, og hvor mange øvelser det finnes for apparatet ditt.</li>
      <li><b>Brukerveiledning.</b> Denne teksten.</li>
      <li><b>Vilkår.</b> Teksten du godtar ved første oppstart.</li>
      <li><b>Om GymCoach.</b> Versjon og lisens.</li>
    </ul>`,
  },
  {
    id: 'plan', title: 'Ukeplanen',
    html: `<p><b>Oppsett.</b> Antall treningsøkter per uke bestemmer fordelingen: 2 eller 3 dager helkropp (A/B/C), 4 dager overkropp/underkropp. Hver treningsøkt fyller faste bevegelsesmønstre (press, trekk, knebøy, hoftehengsel, …) med en øvelse fra maskinens katalog.</p>
    <p><b>Forskrivning per mål</b> (arbeidssett):</p>
    <table class="about-tbl"><thead><tr><td></td><td>Baseøvelse</td><td>Isolasjonsøvelse</td></tr></thead><tbody>
      <tr><td class="muted">Muskelbygging</td><td>3 × 8–12, 90 s pause</td><td>3 × 10–15, 60 s</td></tr>
      <tr><td class="muted">Kombinasjon</td><td>3 × 10–12, 60 s</td><td>3 × 12–15, 45 s</td></tr>
      <tr><td class="muted">Vektnedgang</td><td>3 × 12–15, 45 s</td><td>2 × 15–20, 30 s</td></tr>
      <tr><td class="muted">Kondisjonssirkel</td><td colspan="2">3 × 15–20, lett (60%), 20 s pause</td></tr>
    </tbody></table>
    <p class="muted small">Avansert: ett ekstra sett på baseøvelser. Ny øvelse: to treningsøkter med 2 sett først, for teknikk.</p>
    <p><b>Progresjon</b> (dobbel progresjon): hvis du når toppen av repetisjonsområdet i alle sett, går vekten opp (+2 kg baseøvelse, +1 kg isolasjonsøvelse) og du starter nederst igjen. Hvis du når bunnen, +1 repetisjon. To ganger på rad under målet: −10%.</p>
    <p><b>Deload.</b> Hver så mange treningsuker (justerbart, standard 6) en lettere uke: ett sett færre og 10% lettere. Uker uten trening teller ikke.</p>
    <p><b>Tilbehør.</b> Hvis du ikke bruker et tilbehør (stang, benk, håndtak, tau, belte, ro-/skihåndtak eller matte), slår du det av under Innstillinger → Trening. Øvelser som trenger det, vises ikke lenger i planen din, i bytter eller i forslagene fra KI-coachen. GymCoach utleder hvilket tilbehør en øvelse trenger ut fra navnet (for eksempel <i>Barbell</i>, <i>Rope</i>, <i>Incline</i>, <i>Seated</i>) og øvelsestypen. I velgeren filtrerer du listen på det utstyret. Ingen valg viser alt; flere valg viser øvelser som bruker minst ett av dem.</p>
    <p><b>Fokus og tid.</b> Fokusområder kommer først og får et ekstra sett så lenge treningsøkten holder seg innenfor tiden du har satt. GymCoach anslår varigheten til 4 s per repetisjon pluss pause. En vanlig økt på apparatet, styrke eller kardiosirkel, varer minst 60 minutter. Står skyveren høyere, er det maks. Korte økter på 25 til 30 minutter ligger på de ledige dagene mellom de vanlige. De trener muskelgruppene med færre sett, ikke hovedmuskelen dagen før eller etter. En deload-uke blir kortere.</p>
    <p><b>Oppvarming og nedtrapping.</b> De kommer fra oppvarmings- og tøyeøvelsene i katalogen, tilpasset over- eller underkropp. Hver økt og hver uke får et annet utvalg, så det ikke er de samme øvelsene hver gang. I Rediger kan du legge til eller fjerne øvelser eller endre sekundene, og På nytt velger et annet utvalg. Lagre beholder det på denne økten.</p>
    <p><b>Rediger selv.</b> Med <i>Rediger</i> endrer du en treningsøkt: sett, repetisjoner, vekt, pause og modus per sett (standard, eksentrisk, isokinetisk, konstant, spotter), rekkefølgen, oppvarmingen og nedtrappingen. Figuren og settene per muskelgruppe for hele uken oppdateres med en gang. <i>Vis</i> ved en øvelse viser video, utførelse og viktige punkter. En redigert treningsøkt er <i>låst</i>: ved et nytt forslag blir den stående, og vektene følger progresjonen din, unntatt øvelser med <i>fast vekt</i>. En økt du allerede har gjort denne uka og en kort økt du har lagt til selv blir også stående ved et nytt forslag, på sin egen dag. Med <i>Slett</i> tar du én økt ut av denne uken, med <i>Erstatt</i> setter du en annen i stedet. De andre øktene blir. Du kan også legge inn en gåtur, en sykkeltur, svømming, padel eller en annen aktivitet.</p>
    <p><b>Supersett.</b> To eller flere øvelser vekselvis, uten pause imellom; etter hver runde pausen til den siste øvelsen. På Gym Monster vises de som vekslende steg (A1, A2, A1, A2 …), fordi et program ikke har supersett.</p>
    <p><b>Egne treningsøkter og maler.</b> Med <i>+ Ny treningsøkt</i> bygger du en treningsøkt selv (tom, som kopi eller fra en mal). Du lagrer en treningsøkt som mal under <i>Treningsøkter</i>, og du kan dele den med alle på serveren din. Den som legger en delt mal inn i planen sin, får vekter fra egen historikk, eller en startvekt hvis øvelsen ikke er gjort før.</p>
    <p><b>Én uke.</b> Med <i>Uke som én plan</i> på (Innstillinger → Trening) flyttes en øvelse til en senere dag når hovedmuskelen ikke er uthvilt. Over- og underkropp holdes fra hverandre, en låst økt blir stående, og ukesummen per muskelgruppe blir den samme. Planen viser restitusjonen ved starten av hver økt. Når du lager en ny ukeplan, velger du ukedag og tidspunkt for hver økt. Restitusjonen går som en stolpe gjennom hele uken, i blokker på 6 timer. Har du allerede gjort en øvelse, teller den ekte vekten, ikke bare planen. En knapp bytter mellom en gradvis fargeovergang og en stabel. Valget blir lagret. En hvit linje står på øyeblikket nå: riktig dag, riktig blokk på 6 timer, og stedet inne i blokken. Den samme linjen står også i GymCoach Sync. Dra en prikk i stolpen til en annen blokk: de andre øktene den dagen følger med, og restitusjonen regnes med en gang på nytt. Slå av bryteren og lag en ny ukeplan for å få de faste dagene tilbake.</p>
    <p><b>Tidligere uker.</b> GymCoach tar vare på hver ukeplan. Med pilene ved siden av uketittelen ser du tilbake: per øvelse hva som var planlagt og hva du gjorde, med ✓ (oppnådd), ↓ (færre sett, repetisjoner eller vekt), ↑ (mer) eller – (ikke gjort). En god treningsøkt kan hentes tilbake til denne uken eller lagres som mal.</p>
    <p><b>Ukenummer.</b> Planen bærer kalenderuken den ble laget i, for eksempel <i>GC 2026-W45 Full Body A</i> på maskinen din.</p>`,
  },
  {
    id: 'persoonlijk', title: 'Menn, kvinner og alder',
    html: `<p>Forskning viser at menn og kvinner bygger muskelmasse og styrke <b>like raskt relativt sett</b>; i overkroppen går kvinner til og med litt raskere frem relativt sett (Roberts et al., 2020, metaanalyse). Menn starter høyere, særlig i overkroppen. Musklene, øvelsene og prinsippene er de samme for alle.</p>
    <p>Der det likevel utgjør en forskjell, og hva GymCoach gjør med det:</p>
    <ul>
      <li><b>Restitusjon mellom sett.</b> Kvinner restituerer vanligvis raskere mellom sett (i én studie klarte de nesten dobbelt så mange repetisjoner med kort pause; med ett enkelt sett var det ingen forskjell). <i>GymCoach:</i> 20% kortere pause for kvinner.</li>
      <li><b>Volum.</b> Kvinner tåler ofte litt mer volum per treningsøkt uten å restituere saktere. <i>GymCoach:</i> fokusøvelser opptil 5 sett i stedet for 4, og baseøvelser et ekstra sett når tiden tillater det (ikke i en deload-uke).</li>
      <li><b>Maksimal puls.</b> For kvinner finnes det en egen formel som passer bedre: Gulati, 206 − 0,88 × alder. For menn og generelt: Tanaka, 208 − 0,7 × alder. Hvis du kjenner den virkelige makspulsen din fra en test, legger du den inn; den har alltid forrang.</li>
      <li><b>Din egen restitusjon teller mest.</b> Forskjellene mellom personer er større enn mellom menn og kvinner. Derfor ser GymCoach også på dine egne sett: hvis repetisjonene dine i snitt faller med 20% eller mer i senere sett, blir pausen 25% lenger; hvis du klarer alle repetisjonene i hvert sett tre ganger på rad, litt kortere (−10%). Pausen holder seg mellom 30 s (isolasjonsøvelse 20 s) og 180 s.</li>
      <li><b>Alder.</b> Bestemmer den anslåtte makspulsen, referanseområdene for kroppsfett, VO2max-grensene og pulsbølgehastigheten. Alderen kommer fra fødselsdatoen din (Innstillinger → Profil), i helsestatusen på hver måledag. Et tidligere utfylt fødselsår gjelder så lenge det ikke finnes noen dato. KI-coachen får alderen og kjønnet ditt og vet at styrketrening blir ekstra viktig for skjelett og muskelmasse fra omtrent 50 år.</li>
      <li><b>Kroppsfigur.</b> Muskelkartene viser en mannlig, kvinnelig eller nøytral figur. Bare formen er forskjellig.</li>
    </ul>
    <p class="muted small">Med <i>ikke-binær</i>, <i>annet</i> eller <i>ønsker ikke å oppgi</i> velger du selv hvilken tabell GymCoach bruker (eller ingen: da de generelle verdiene) og hvilken figur du ser. Det du velger, påvirker bare disse beregningene.</p>`,
  },
  {
    id: 'meten', title: 'Slik måler GymCoach',
    html: `<dl class="explain-dl">
      <dt>Anslått 1RM</dt><dd>Vekten du kunne løfte én gang, anslått med Epley-formelen: vekt × (1 + repetisjoner ÷ 30). Slik kan du sammenligne sett med ulike repetisjoner på en rettferdig måte. Per treningsøkt teller det beste settet.</dd>
      <dt>Volum</dt><dd>Repetisjoner × kilo, lagt sammen over alle sett: hvor mye arbeid du gjorde. GymCoach bruker volumet Gym Monster lagrer per sett; for øvelser med to håndtak teller begge sider (2 × vekten per håndtak). Vekter og anslått 1RM er per håndtak, som på maskinen.</dd>
      <dt>Muskelkart</dt><dd>Hver øvelse teller for muskelgruppene den trener: hovedmuskelen som 1 sett, støttemuskler som ½ sett.</dd>
      <dt>Styrkeindeks</dt><dd>Per muskelgruppe det anslåtte 1RM sett i forhold til første gang i den valgte perioden (= 100). 110 betyr 10% sterkere.</dd>
      <dt>Balanse</dt><dd>Arbeidssett press mot trekk, og overkropp mot underkropp. Omtrent 1 : 1 er balansert.</dd>
      <dt>Rekorder</dt><dd>En rekord er en treningsøkt der en øvelse nådde et høyere anslått 1RM enn noen gang før.</dd>
      <dt>Sammenligning i rapporten</dt><dd>Med gjennomsnittet av de siste 4 gangene du gjorde den samme økten på Gym Monster (ukenummeret i navnet teller ikke), ellers de siste 4 treningsøktene dine. En gåtur samme dag teller ikke.</dd>
      <dt>Årsoversikt</dt><dd>Under Fremgang åpner Årsoversikt en PDF for de siste 52 ukene: helsescoren og vekten som linje, økter per uke (Gym Monster og ute) og minutter per uke. Uker før dine første data er grå. Scoren står til neste måling, så du ser endringen gjennom året. Gym Monster og øvrig idrett. Pluss helsescoren og de viktigste tallene. Én side, klar til utskrift.</dd>
      <dt>Tid under spenning og pause</dt><dd>Fra tidene Gym Monster lagrer per repetisjon og per pause.</dd>
      <dt>Puls</dt><dd>Per sett fra Gym Monster (med pulsbånd); forløpet over hele treningsøkten, også i pausene, kommer fra Apple Health (Apple Watch). Soner: 50–60% av makspulsen din restitusjon, 60–70% basis, 70–80% aerob, 80–90% terskel, 90%+ maksimal.</dd>
      <dt>Restitusjon</dt><dd>Restitusjonsscoren bruker hvilepulsen din fra Apple Health (Apple Watch): gjennomsnittet av de siste 7 dagene mot de 4 ukene før. Er det færre enn 10 slike dager, brukes Withings-vekten. Under Kropp kommer hvilepulsen fra Apple Health så snart det finnes dager, ellers fra vekten. 3 slag høyere: pass på; 5 eller mer: sannsynligvis ikke restituert, eller du er i ferd med å bli syk.</dd>
      <dt>Kropp</dt><dd>BMI ifølge WHO. Kroppsfett mot tabellene til Gallagher et al. (2000), etter alder og kjønn. FFMI (fettfri masse ÷ høyde²), med grenser etter kjønn. Pulsbølgehastighet med grenser etter alder; en høyere verdi betyr stivere årer. Vekt, fett, muskelmasse, FFMI, pulsbølgehastighet og ECW/TBW kommer fra Withings-vekten. ECW/TBW er vannet utenfor cellene delt på alt kroppsvann; under 0,40 er vanlig, og over det følger du trenden. Hvilepuls, HRV og VO2max på samme side kommer fra Apple Watch.</dd>
      <dt>Energi og skritt</dt><dd>Aktiv energi fra Apple Health (det du forbrenner oppå hvileforbrenningen); uten Apple Health kaloriene fra treningsøktene dine. Skrittmål 8 000 per dag som standard. For gange, svømming og andre aktiviteter setter du et ukemål under Mål. I ukeplanen hører aktiviteten til hele uken, ikke til én dag og ett klokkeslett. Forslaget ved siden av kommer fra de siste fire ukene i Apple Health, eller fra en fast retningslinje når den målingen ikke er der ennå.</dd>
      <dt>Helsescore</dt><dd>Et tall fra 1,0 til 10,0 for kjønn og alder, på Oversikt og under Kropp. Fire kategorier teller: kroppssammensetning, hjerte og årer, kondisjon og restitusjon, og annet. Hver måling i en kategori teller likt. Vekt, fett, muskelmasse, FFMI, visceralt fett, beinprosent, pulsbølgehastighet, karalder, metabolsk alder, nervehelse og forholdet mellom ekstracellulært vann og totalt kroppsvann kommer fra Withings-vekten, som gjennomsnitt av de to siste veiingene. Hvilepuls og HRV er sju dager fra Apple Health; VO2max er det siste anslaget fra Apple Watch. En høyere score er alltid bedre. For selve målingen er grønt den sunnere retningen: en BMI som går mot 22 er grønn, en BMI som går lenger fra 22 er rød. Scoretallet får samme farge. Dette oppsummerer dine egne tall. Det er ingen diagnose.</dd>
    </dl>
    <p class="muted small">Alle verdier er anslag for din egen fremgang, ikke medisinske målinger.</p>`,
  },
  {
    id: 'signalen', title: 'Signaler: restitusjon og justering',
    html: `<p>GymCoach setter sammen data fra ulike kilder. Hvert signal alene sier lite; sammen sier de mer.</p>
    <dl class="explain-dl">
      <dt>Nedbremsing innenfor et sett</dt><dd>Gym Monster lagrer tiden per repetisjon. GymCoach sammenligner de to siste repetisjonene med de to første. Opptil 25% saktere er friskt, 25–40% hardt, fra 40% gikk settet til grensen. Forskning på hastighetstap viser at det å stoppe rundt 20–25% favoriserer styrke, og at det å gå lenger kan gi mer muskelvekst (Hickmott et al. 2022). Hvis du klarer alle repetisjonene, men de siste var 40% eller mer saktere, blir vekten stående én gang til. Bevisst langsomme modi (eksentrisk, isokinetisk) teller ikke.</dd>
      <dt>Restitusjonsscore</dt><dd>Fra hvilepulsen (Apple Health, dagsverdien fra Apple Watch; ved færre enn 10 dager vekten) og HRV (også Apple Health), de siste 7 dagene mot de 4 ukene før, pluss repetisjonene du klarte og nedbremsingen i de tre siste treningsøktene dine. Hvilepulsen varierer omtrent 10% fra dag til dag og HRV 10–20% (Buchheit 2014), så ett avvikende signal betyr ingenting: først når to eller flere peker samme vei, sier scoren <i>pass på</i>, og ved tydelige avvik <i>ta det rolig</i>. Da kan du gjøre neste treningsøkt lettere (10% mindre vekt, ett sett færre), og deload-uken kommer tidligere enn den faste rytmen. HRV teller med, men avgjør aldri alene: i styrketrening ga HRV-styrt trening ingen ekstra fremgang (Bittencourt et al. 2024); i utholdenhetstrening en liten fordel (Granero-Gallegos et al. 2020).</dd>
      <dt>Vektnedgangstakt</dt><dd>Ved vektnedgang sammenligner GymCoach den ukentlige vektnedgangen din med muskelmassen din (Withings, siste 4 uker). Utøvere som gikk ned ~0,7% per uke, beholdt muskelmassen; ved ~1,4% per uke gjorde de det ikke (Garthe et al. 2011). Hvis du går raskere enn ~1% per uke og muskelmassen synker, får du et tips; planen holder treningsvolumet oppe.</dd>
      <dt>Kondisjon rett før styrketrening</dt><dd>En gåtur eller sykkeltur som sluttet innen 3 timer før en styrketreningsøkt, vises i rapporten. Å kombinere utholdenhets- og styrketrening koster ikke muskelmasse eller maksimal styrke, men noe eksplosiv styrke når begge er i samme treningsøkt; ikke med 3 timer eller mer imellom (Schumann et al. 2021).</dd>
      <dt>HRV og VO2max</dt><dd>Fra Apple Watch, via GymCoach Sync eller Health Auto Export. HRV (SDNN, i ms) varierer mye mellom personer: sammenlign med deg selv. VO2max er et anslag fra Apple Watch og viser hva gange og kondisjon gir. Grafen setter anslaget mot grove grenser etter alder og kjønn.</dd>
    </dl>
    <p class="muted small">Dette er observasjoner, ikke en diagnose. En høyere hvilepuls kan også bety sykdom; ved plager, oppsøk lege.</p>`,
  },
  {
    id: 'ai', title: 'KI-coachen',
    html: `<p>KI-coachen går gjennom planen for neste uke. Den sammenligner den med de siste ukene, det du fikk til, trenden og restitusjonen. Den kan bare bytte en øvelse fra katalogen din, eller foreslå passformen: balanse (en øvelse til en annen dag), en øvelse som går igjen, lengden, og oppvarming eller nedtrapping. Vekt og repetisjoner blir i appen. Du ser forskjellen og krysser av det du vil ta med. Er coachen av, eller avkrysningen ved et nytt forslag av, blir den ikke spurt.</p>
    <p><b>Egne treningsøkter.</b> Coachen ser hvilke økter du har bygget, redigert eller låst selv. Der foreslår den bare et bytte, med en begrunnelse, og det er ikke avkrysset som standard. Den fjerner eller flytter ikke øvelser der. Med <i>KI-råd</i> på en økt ber du om råd bare for den økten.</p>
    <p><b>Helsestatus.</b> Under Oversikt lager den samme koblingen et sammendrag av målingene de siste 4 ukene: Withings, Apple Watch og treningsvolum. Oppdraget forutsetter en fastende morgenmåling, før dusjen, og en stående hvilepuls på vekten. Søvnlengde følger ikke med; GymCoach lagrer den ikke. Det er ingen diagnose, og planen endres ikke.</p>
    <p>Coachen svarer på språket ditt.</p>
    <p>Ved smerte eller plager: oppsøk lege eller fysioterapeut.</p>`,
  },
  {
    id: 'bronnen', title: 'Kilder',
    html: `<ul class="small">
      <li>Roberts BM et al. (2020). Sex differences in resistance training: a systematic review and meta-analysis. <i>J Strength Cond Res</i>.</li>
      <li>The effects of biological sex on fatigue during and recovery from resistance exercise. <i>PeerJ</i>.</li>
      <li>Gulati M et al. (2010). Heart rate response to exercise stress testing in asymptomatic women. <i>Circulation</i>.</li>
      <li>Tanaka H et al. (2001). Age-predicted maximal heart rate revisited. <i>J Am Coll Cardiol</i>.</li>
      <li>Gallagher D et al. (2000). Healthy percentage body fat ranges. <i>Am J Clin Nutr</i>.</li>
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
