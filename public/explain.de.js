// „So funktioniert GymCoach“ (Deutsch): was die App macht und die Entscheidungen hinter den Berechnungen.
// Jeder Abschnitt hat eine id, damit die App direkt zu einem Teil springen kann. Gleiche ids wie explain.nl.js.

export default [
  {
    id: 'starten', title: 'Neu: verbinden',
    html: `<p>Drei Verbindungen setzen GymCoach in Gang. Speediance brauchst du für den Plan und die Trainings. Waage und Apple Health können warten: ohne diese Messungen bleiben Körper, Gesundheitsscore und Aktivitäten leer.</p>
    <h4>Speediance-Konto</h4>
    <ol>
      <li>Öffne <b>Einstellungen → Speediance-Konto</b>.</li>
      <li>Trag E-Mail und Passwort deines Speediance-Kontos ein. In Europa ist die Region meist <b>EU</b>.</li>
      <li>Wähle deinen Gym Monster, oder tippe auf <b>Mein Gerät erkennen</b>.</li>
      <li><b>Speichern und testen</b>. GymCoach holt danach den Übungskatalog dieses Geräts.</li>
    </ol>
    <p>Das Passwort bleibt auf deinem eigenen Server. Stell danach unter Training Ziel, Tage und Minuten ein und mach deinen ersten Wochenplan.</p>
    <h4>Withings-Waage</h4>
    <p>Das hat zwei Teile. Zuerst legt der Administrator einmalig eine Verbindung bei Withings an. Danach verbindet jeder Benutzer die eigene Waage. Die Schlüssel stehen nicht auf der Waage und nicht in der Withings-App auf dem Telefon. Withings erzeugt sie auf der Entwicklerseite.</p>
    <p><b>Einmalig, durch den Administrator</b></p>
    <ol>
      <li>Geh zu <b>developer.withings.com</b> und melde dich mit einem Withings-Konto an.</li>
      <li>Öffne <b>Dashboard</b> und wähle <b>Create an application</b>. Typ: <b>Public API</b>. Gib der App einen Namen, zum Beispiel GymCoach.</li>
      <li>Withings zeigt danach eine <b>Client ID</b> und ein <b>Client secret</b>. Das sind die Schlüssel. Kopiere sie und lass die Seite offen, bis sie in GymCoach stehen.</li>
      <li>In GymCoach: <b>Einstellungen → Withings</b>. Den Block <b>Withings-App</b> siehst du nur als Administrator.</li>
      <li>Bei Callback-URL klickst du auf <b>Adresse dieser Seite eintragen</b>. Es erscheint eine Adresse, die auf <code>/api/withings/callback</code> endet. Klick auf <b>Kopieren</b> und füge sie bei Withings ins Callback-Feld ein. Sie muss genau gleich sein.</li>
      <li>Füge Client ID und Client secret in GymCoach ein und klick auf <b>Speichern</b>.</li>
    </ol>
    <p><b>Danach, durch jeden Benutzer</b>, auch den Administrator</p>
    <ol>
      <li>Bleib auf <b>Einstellungen → Withings</b>.</li>
      <li>Klick auf den orangen Knopf <b>Withings verbinden</b>. Eine Withings-Seite öffnet sich.</li>
      <li>Melde dich mit dem Withings-Konto der Waage an, demselben Konto wie in der Withings-App auf dem Telefon. Erlaube den Zugriff.</li>
      <li>Du siehst <b>Withings verbunden</b>. Schließ den Tab. In GymCoach steht danach <b>verbunden</b> und die Messungen sind geholt.</li>
    </ol>
    <p>Fehlt der Knopf <b>Withings verbinden</b>, hat der Administrator Client ID und Client secret noch nicht gespeichert. An der Waage selbst stellst du nichts um. Wiege wie gewohnt, möglichst nüchtern, morgens, vor dem Duschen. Der Ruhepuls auf der Waage ist eine stehende Momentmessung.</p>
    <h4>Apple Health</h4>
    <p>Mit der iPhone-App <b>GymCoach Sync</b> musst du keinen Schlüssel abtippen. Die Schaltflächen auf dem iPhone sind auf Niederländisch.</p>
    <ol>
      <li>Installiere <b>GymCoach Sync</b> über TestFlight und öffne die App.</li>
      <li>Melde dich mit der Adresse deines GymCoach (zum Beispiel <code>https://gymcoach.stolding.com</code>), deinem Benutzernamen und deinem Passwort an.</li>
      <li>Das iPhone fragt nach Zugriff auf Health. Erlaube, was GymCoach fragt: Workouts, Herzfrequenz, Schritte, Energie, Strecke, Ruhepuls, HRV, VO2max und Ernährung.</li>
      <li>Die App erstellt selbst einen Kopplungsschlüssel auf dem Server und sendet einmalig deinen Verlauf, im Hintergrund. Unter <b>Einstellungen → Apple Health</b> steht danach <b>GymCoach Sync gekoppelt</b>.</li>
    </ol>
    <p>Danach läuft es von selbst: ein neues Workout sofort, Schritte, Ernährung und Herzfrequenz etwa alle 15 Minuten und beim Öffnen der App. Das funktioniert überall über das Internet. Auf dem iPhone unter dem Zahnrad → Apple Health → <b>Geavanceerd</b> kannst du den ganzen Verlauf erneut senden, <b>Alleen thuis</b> einschalten (nur im WLAN und wenn die Heimadresse antwortet) und eine Heimadresse eintragen. Abmelden in der App zieht den Schlüssel der App zurück.</p>
    <p>GymCoach Sync liest Workouts (Gehen, Radfahren und der Rest), Herzfrequenz, Schritte, aktive Energie, Strecke, Ruhepuls, HRV, VO2max und Ernährung. Ernährung und Schritte von heute zeigt die App auch direkt aus Health, sie sind also auf Vandaag und in den Widgets immer aktuell. Krafttrainings, die Speediance selbst in Apple Health schreibt, überspringt GymCoach, damit nichts doppelt zählt.</p>
    <p>Lieber eine andere App, etwa Health Auto Export: Klicke unter <b>Einstellungen → Apple Health</b> auf <b>Verbindungsschlüssel erstellen</b>. Der Schlüssel beginnt mit <code>gch_</code> und wird nur einmal gezeigt; ist er weg, klicke auf <b>Neuer Schlüssel</b>. Unter <b>Oder: Health Auto Export einrichten</b> steht, wohin URL und Schlüssel gehören. Der Schlüssel gehört in den Header <code>Authorization</code>, als <code>Bearer</code> gefolgt vom Schlüssel. Dieser Schlüssel ist von dem für GymCoach Sync getrennt.</p>
    <p>Der Ruhepuls der Apple Watch ist der Tageswert. GymCoach nutzt ihn, sobald genug Tage da sind; sonst die Messung der Waage.</p>`,
  },
  {
    id: 'kort', title: 'Kurz gesagt',
    html: `<ol>
      <li><b>Abrufen.</b> GymCoach holt deine Trainings aus deinem Speediance-Konto: pro Übung die Sätze, Wiederholungen, Gewichte, Zeiten und (wenn du einen Brustgurt trägst) deine Herzfrequenz.</li>
      <li><b>Planen.</b> Feste Regeln machen aus deinen Einstellungen und deinem Verlauf einen Wochenplan. Der KI-Coach (falls eingerichtet) darf danach Vorschläge machen, aber nur innerhalb von Grenzen, und du entscheidest.</li>
      <li><b>Aufs Gerät.</b> Mit einem Klick ist ein Training als Programm auf deinem Gym Monster, mit Gewichten, Wiederholungen und Pausen schon ausgefüllt.</li>
      <li><b>Rückblick.</b> Nach jedem Training ein Bericht; dazu der Tab Fortschritt, zusammen mit deinen Withings-Messungen und deinen Aktivitäten aus Apple Health.</li>
    </ol>
    <p>Alles läuft auf deinem eigenen Server. Deine Daten gehen nur an Speediance, Withings und Apple (die du selbst verbindest) und, wenn du den KI-Coach nutzt, an den KI-Dienst, den der Administrator gewählt hat.</p>`,
  },
  {
    id: 'schermen', title: 'Die Bildschirme',
    html: `<p>Die Bildschirmfotos zeigen einen Beispielnutzer, Sam Demo. Trainings, Waage und Apple Health sind erfunden. In der Übersicht eines Tabs stehen orange Nummern. Danach folgt pro Block eine Nahaufnahme.</p>
    <p>Oben stehen sechs Tabs: Übersicht, Plan, Ziel, Körper, Fortschritt und Einstellungen. Rechts stehen Sync, die Schaltfläche für das Thema (dunkel, hell oder automatisch) und dein eigenes Menü mit Sprache und Abmelden.</p>
    <h4>Übersicht</h4>
    <p>Die Startseite: was heute ansteht und wie die Woche läuft.</p>
    <img class="guide-shot" src="/guide/overzicht.png" alt="Übersicht von Sam Demo, mit einer Nummer auf jedem Block">
    <ol>
      <li><b>Begrüßung.</b> Datum und Woche, dein Name und ein Tipp, zum Beispiel ein Rekord oder wie viele Trainings diese Woche noch offen sind.</li>
      <li><b>Heute.</b> Das nächste Training mit Zeit, Übungen und geplanten Kilos, und die Schaltfläche, um es auf die Gym Monster zu senden. Rechts der Ring des Wochenziels mit deiner Serie, deine Erholung (Ruhepuls, HRV, erreichte Wiederholungen) und die am stärksten ermüdeten Muskelgruppen.</li>
      <li><b>Kacheln.</b> Volumen und Trainingszeit dieser Woche, dein letztes Gewicht mit der Richtung, und die Gesundheitsbewertung von 0 bis 10.</li>
      <li><b>Diese Woche.</b> Die erledigten Sätze gegenüber dem, was zu diesem Zeitpunkt der Woche erledigt wäre, mit Trainings und Minuten. Rot ist hinter dem Plan, Grün ist voraus.</li>
      <li><b>Gesundheitsstatus.</b> Ein Text des KI-Coachs über die letzten vier Wochen. Ohne KI-Coach steht hier weiter „Status erstellen“.</li>
      <li><b>Muskelermüdung.</b> Die Figur zeigt den Stand jetzt, die Linien den Prozentsatz Ermüdung pro Tag. Grün ist erholt, über Orange zu Rot. Klicke eine Muskelgruppe, um ihr zu folgen.</li>
      <li><b>Ziel.</b> Ob du im Plan liegst, mit den kcal und dem Eiweiß von heute. Die Schaltfläche führt zu Ziel.</li>
      <li><b>Kraft.</b> Geschätztes 1RM deiner schwersten Übungen in den letzten vier Wochen, mit einer kleinen Linie.</li>
      <li><b>Rekorde.</b> Neue Rekorde der letzten vierzehn Tage.</li>
      <li><b>Kalender.</b> Acht Wochen in einer Reihe; die Farbe sind die Minuten des Tages. Klicke einen Tag für die Übungen.</li>
      <li><b>Plan dieser Woche.</b> Die Figur zeigt die Sätze pro Muskelgruppe in Blau: je heller, desto mehr. Daneben die Anzahl der Trainings, die Arbeitssätze und das geplante Volumen.</li>
    </ol>
    <img class="guide-shot" src="/guide/overzicht-volgende.png" alt="Die Karte Heute">
    <p class="guide-cap muted small">Heute: links das nächste Training, rechts das Wochenziel, deine Erholung und die am stärksten ermüdeten Muskeln.</p>
    <img class="guide-shot" src="/guide/overzicht-midden.png" alt="Kacheln und Diese Woche">
    <p class="guide-cap muted small">Die vier Kacheln und darunter, ob du dem Plan dieser Woche voraus bist oder hinterher.</p>
    <img class="guide-shot" src="/guide/overzicht-spieren.png" alt="Muskelermüdung">
    <p class="guide-cap muted small">Muskelermüdung. Die Figur ist der Stand jetzt; die Linien sind der Prozentsatz Ermüdung pro Tag.</p>
    <img class="guide-shot" src="/guide/overzicht-kracht.png" alt="Kraft und Rekorde">
    <p class="guide-cap muted small">Kraft links, Rekorde rechts.</p>
    <img class="guide-shot" src="/guide/overzicht-kalender.png" alt="Kalender und der Plan dieser Woche">
    <p class="guide-cap muted small">Der Kalender über acht Wochen und der Plan dieser Woche.</p>
    <h4>Plan</h4>
    <p>Die Woche, die auf die Gym Monster kommt. Hier änderst du sie.</p>
    <img class="guide-shot" src="/guide/plan.png" alt="Tab Plan von Sam Demo">
    <ol>
      <li><b>Kopf und Schaltflächen.</b> Die Woche, mit Pfeilen zu früheren Wochen. + Neues Training, Die Woche auf die Gym Monster (die Zahl ist, wie viele Trainings noch nicht oder geändert auf dem Gerät sind) und ⋯ mit Neuer Vorschlag. Mit einem KI-Coach gibt es auch KI-Coach-Rat.</li>
      <li><b>Wochenleiste.</b> Montag bis Sonntag, pro Tag die Trainings mit ihrem Status: Entwurf, Auf dem Gerät, Geändert oder Erledigt. Heute ist umrandet. Ziehe ein Training auf einen anderen Tag, um es zu verschieben. An einem freien Tag (heute oder später) fügt <b>+ Kurzes Training</b> ein Training von 15 bis 30 Minuten hinzu; die Muskelgruppen mit weniger als 6 Sätzen diese Woche sind schon ausgewählt, und Muskelgruppen, die am Tag davor oder danach schon stark trainiert werden, werden abgeraten.</li>
      <li><b>Muskelgruppen.</b> Die Figur und die Sätze pro Muskelgruppe dieser Woche, mit dem Richtwertband von 6 bis 12 Sätzen. Standardmäßig die Top 8; „alle zeigen“ gibt den Rest. Klicke eine Muskelgruppe, um sie in der Figur zu sehen.</li>
      <li><b>Trainings.</b> Eine Karte pro Training mit den Übungen, Sätzen und Gewichten. Unten Auf die Gym Monster, Bearbeiten und ⋯ (ersetzen, löschen, als Vorlage speichern). Eine Aktivität draußen zeigt dein Wochenziel und was noch fehlt. Klicke eine Übung für das Übungsfenster: links diesmal (Sätze, Wiederholungen, kg und Pause), rechts dein Verlauf mit einer Grafik, der Unterschied zum letzten Mal derselben Art von Einheit, das geschätzte 1RM und deine Bewertung. Sätze, Wiederholungen, kg, Pause und den Modus (Standard, exzentrisch, isokinetisch, konstant, Spotter) änderst du dort auch pro Satz. Ausführung, Worauf achten und Muskeln stehen darunter in Tabs.</li>
      <li><b>Verwaltung.</b> Deine Vorlagen und die Programme, die schon auf deiner Gym Monster sind, eingeklappt.</li>
    </ol>
    <img class="guide-shot" src="/guide/plan-spieren.png" alt="Muskelgruppen diese Woche">
    <p class="guide-cap muted small">Muskelgruppen diese Woche: die Figur und die Sätze pro Muskelgruppe, mit dem Richtwertband.</p>
    <img class="guide-shot" src="/guide/plan-sessies.png" alt="Trainingskarten">
    <p class="guide-cap muted small">Die Trainings der Woche. Erledigt hat einen grünen Rand. Cardio draußen hat kein Programm auf dem Gerät; diese Aktivität kommt aus Apple Health.</p>
    <h4>Ziel</h4>
    <p>Was du erreichen willst und was du dafür isst. Die Waage selbst ist unter Körper.</p>
    <img class="guide-shot" src="/guide/doel.png" alt="Tab Ziel von Sam Demo">
    <ol>
      <li><b>Kopf.</b> Seit wann das Ziel läuft, und die Schaltfläche Ziel anpassen.</li>
      <li><b>Stand pro Ziel.</b> Eine Karte pro Ziel: Gewicht, Muskelmasse, Kraft pro Muskelgruppe, Schritte (Durchschnitt über 28 Tage) und jede Aktivität dieser Woche. Der Balken läuft bis zum Endziel; das Etikett sagt Im Plan, Achtung oder Erreicht.</li>
      <li><b>Heute essen.</b> Wie viele kcal du heute noch hast, und das Eiweiß. „Wie wird das berechnet?“ zeigt die Rechnung: Ruheumsatz, Erhaltung und das Defizit oder den Überschuss für dein Ziel.</li>
      <li><b>Gewicht.</b> Deine Messungen und die gerade Linie zum Zielgewicht.</li>
      <li><b>Aufnahme.</b> Was du gegessen hast gegenüber den Ziel-kcal des Tages. Vergangene Tage nutzen die echte Bewegung aus Apple Health; heute den Durchschnitt über 7 Tage, höher wenn ein Training geplant ist.</li>
      <li><b>Kalorien und Gewicht.</b> Aktive Energie pro Woche neben deinem Gewicht, über die letzten 12 Wochen.</li>
      <li><b>Kraft.</b> Der Kraftindex der gewählten Muskelgruppe, hier der Rücken, gegenüber der Linie des Kraftziels.</li>
      <li><b>Pro Tag.</b> Die letzten 7 Tage, neueste zuerst. Spalten ohne Daten fallen weg; Alle Tage zeigt den Rest.</li>
    </ol>
    <img class="guide-shot" src="/guide/doel-formulier.png" alt="Das Fenster Ziel anpassen">
    <p class="guide-cap muted small">Ziel anpassen öffnet dieses Fenster. Wähle oben Abnehmen, Gewicht halten, Zunehmen oder Nur Kraft. Gib ein Zielgewicht und ein Enddatum ein (oder wähle 8, 16 oder 26 Wochen) und auf Wunsch Muskelmasse dazu in kg. Darunter die Kraftziele pro Muskelgruppe und Bewegen: Schritte und Aktivitäten pro Woche. Rechts siehst du sofort, was das bedeutet: Essen und Eiweiß pro Tag, Tempo, Enddatum und ob es erreichbar ist. Zu schnell? Eine Schaltfläche setzt das früheste erreichbare Datum. Was du nicht änderst, beginnt nicht neu.</p>
    <h4>Körper</h4>
    <p>Die Waage, deine Zusammensetzung und deine Erholung.</p>
    <img class="guide-shot" src="/guide/lichaam.png" alt="Tab Körper von Sam Demo">
    <ol>
      <li><b>Withings.</b> Ob die Waage verbunden ist und wann die letzte Messung war, mit Jetzt abrufen oder Withings verbinden, und Messung hinzufügen.</li>
      <li><b>Gesundheitsbewertung.</b> Dieselbe Bewertung wie in der Übersicht, auf einer festen Skala von 0 bis 10, mit den vier Teilen daneben. „Pro Messwert“ zeigt, was jeder Wert beiträgt.</li>
      <li><b>Messwerte.</b> In drei Gruppen: Zusammensetzung (Gewicht, Fett % und Muskelmasse groß, mit ihrem Verlauf), Herz und Gefäße, und Kondition und Sonstiges. Das Etikett Gut, Achtung oder Beachten folgt den Richtwerten für dein Alter und Geschlecht. Klicke einen Messwert für die Grafik. Das (i) bei jedem Messwert sagt, was es ist, woher es kommt und wie du es liest.</li>
      <li><b>Grafik.</b> Der Verlauf des gewählten Messwerts, mit den Richtwerten als Hintergrund. Ziehe über die Grafik, um hineinzuzoomen; Doppelklick oder die Datumsschaltfläche zeigt wieder den gewählten Zeitraum.</li>
      <li><b>Erholung.</b> Deine Trainingsminuten pro Woche gegenüber deinem Ruhepuls, über die letzten 8 Wochen, mit der Erholungsbewertung.</li>
      <li><b>Alle Messungen.</b> Jeder Wiegetag, eingeklappt.</li>
    </ol>
    <p>Weicht eine Messung stark von den Tagen davor und danach ab, zum Beispiel weil jemand anderes auf der Waage stand, erscheint der Hinweis <b>Ungewöhnliche Messung</b> in der Übersicht, unter Körper und unter Ziel. Bis du wählst, zählt diese Messung nirgends. <b>Löschen</b> entfernt sie, auch bei einer späteren Withings-Synchronisierung; <b>Trotzdem mitzählen</b> behält sie.</p>
    <h4>Fortschritt</h4>
    <p>Alles über einen Zeitraum, den du oben rechts wählst. Bericht (PDF) bringt den ganzen Zeitraum aufs Papier.</p>
    <img class="guide-shot" src="/guide/voortgang.png" alt="Tab Fortschritt von Sam Demo, mit geöffneter Übersicht">
    <ol>
      <li><b>Zeitraum und Berichte.</b> Der Zeitraum gilt für den ganzen Tab. <b>Bericht (PDF)</b> bringt diesen Zeitraum aufs Papier: Zusammenfassung mit einer kurzen Erklärung in einfachen Worten, Trainings, Kraft, Muskelgruppen (mit der Balance als Satz), Aktivität, Muster und Rekorde. <b>Jahresübersicht (PDF)</b> zeigt die letzten 52 Wochen auf einer A4-Seite. Beide im gleichen Layout; gedruckt wird aus dem PDF.</li>
      <li><b>Bereiche.</b> Übersicht, Trainings, Kraft, Muskelgruppen und Aktivität. Deine Wahl bleibt gespeichert.</li>
      <li><b>Zahlen.</b> Kacheln über den Zeitraum: Trainings, pro Woche, Zeit, kcal, Wochenserie, Lieblingstag, Volumen, Sätze, Wiederholungen pro Satz, schwerster Satz, Rekorde und Muskelgruppen.</li>
      <li><b>Pro Woche.</b> Trainings, Volumen und Minuten pro Woche.</li>
      <li><b>Über die Jahre.</b> Alle Jahre mit Daten, unabhängig vom Zeitraum. Ein Balken ist ein Monat. Du wählst die Balken (Minuten, Trainings oder Volumen) und die Linie (Gewicht, Muskelmasse oder Fett %).</li>
    </ol>
    <img class="guide-shot" src="/guide/voortgang-trainingen.png" alt="Bereich Trainings">
    <p class="guide-cap muted small">Trainings: das Protokoll mit Suche; eine Zeile öffnet den Bericht dieses Trainings. Daneben der Kalender mit deiner ganzen Historie, pro Monat oder pro Jahr.</p>
    <img class="guide-shot" src="/guide/voortgang-kracht.png" alt="Bereich Kraft">
    <p class="guide-cap muted small">Kraft: der Index pro Muskelgruppe (100 ist der Beginn des Zeitraums), Übung im Zeitverlauf und die Tabelle pro Übung. Klicke eine Übung in der Tabelle und die Grafik darüber zeigt sie. Unten die Rekorde.</p>
    <img class="guide-shot" src="/guide/voortgang-spiergroepen.png" alt="Bereich Muskelgruppen">
    <p class="guide-cap muted small">Muskelgruppen: Sätze pro Muskelgruppe pro Woche (Grün liegt im Richtwert von etwa 6 bis 12 Arbeitssätzen), die Balance Drücken gegen Ziehen und oben gegen unten, Muskelmasse gegen Volumen und die Tabellen pro Muskelgruppe.</p>
    <img class="guide-shot" src="/guide/voortgang-activiteit.png" alt="Bereich Aktivität">
    <p class="guide-cap muted small">Aktivität: Cardio und Aktivitäten aus Apple Health, Kilometer pro Woche, Schritte pro Tag und wann du trainierst.</p>
    <h4>Einstellungen</h4>
    <p>Links das Menü, rechts der geöffnete Bereich, hier Profil. Sam Demo ist kein Administrator, darum fehlen KI-Coach und Benutzer. Diese beiden siehst du nur als Administrator.</p>
    <img class="guide-shot" src="/guide/instellingen.png" alt="Einstellungen, mit geöffnetem Profil">
    <ul>
      <li><b>Speediance-Konto.</b> E-Mail, Passwort, Region und Gym Monster. Speichern und testen ruft den Katalog ab. Mein Gerät erkennen wählt das Modell.</li>
      <li><b>Training.</b> Ziel, Tage, Minuten, Erfahrung, Deload, Aufwärmen, Abkühlen und ob die Woche ein Plan ist.</li>
      <li><b>Profil.</b> Geschlecht, Geburtsdatum, maximale Herzfrequenz, Figur und Größe. Diese steuern die Richtwerte, die Herzfrequenzzonen und die Bewertung.</li>
      <li><b>Apple Health.</b> Hier erstellst du den Verbindungsschlüssel. Wie das geht, steht unter Neu: verbinden.</li>
      <li><b>Withings.</b> Die Schaltfläche Withings verbinden. Die Client ID trägt nur der Administrator ein.</li>
      <li><b>E-Mail.</b> Deine Adresse, und ob du nach einem Training ein PDF willst. Den Mailserver richtet der Administrator ein.</li>
      <li><b>Sync und Katalog.</b> Wann die letzte Synchronisierung war, und wie viele Übungen es für dein Gerät gibt.</li>
      <li><b>Anleitung.</b> Dieser Text.</li>
      <li><b>Bedingungen.</b> Der Text, den du beim ersten Start akzeptierst.</li>
      <li><b>Über GymCoach.</b> Version und Lizenz.</li>
    </ul>`,
  },
  {
    id: 'plan', title: 'Der Wochenplan',
    html: `<p><b>Aufteilung.</b> Die Zahl der Trainings pro Woche bestimmt die Aufteilung: 2 oder 3 Tage Ganzkörper (A/B/C), 4 Tage Oberkörper/Unterkörper. Jedes Training füllt feste Bewegungsmuster (Drücken, Ziehen, Kniebeuge, Hüftbeuge, …) mit einer Übung aus dem Katalog deines Geräts.</p>
    <p><b>Vorgabe pro Ziel</b> (Arbeitssätze):</p>
    <table class="about-tbl"><thead><tr><td></td><td>Grundübung</td><td>Isolation</td></tr></thead><tbody>
      <tr><td class="muted">Muskelaufbau</td><td>3 × 8–12, 90 s Pause</td><td>3 × 10–15, 60 s</td></tr>
      <tr><td class="muted">Kombination</td><td>3 × 10–12, 60 s</td><td>3 × 12–15, 45 s</td></tr>
      <tr><td class="muted">Abnehmen</td><td>3 × 12–15, 45 s</td><td>2 × 15–20, 30 s</td></tr>
      <tr><td class="muted">Cardio-Zirkel</td><td colspan="2">3 × 15–20, leicht (60 %), 20 s Pause</td></tr>
    </tbody></table>
    <p class="muted small">Fortgeschritten: ein zusätzlicher Satz bei Grundübungen. Neue Übung: zuerst zwei Einheiten mit 2 Sätzen, für die Technik.</p>
    <p><b>Progression</b> (doppelte Progression): Schaffst du in allen Sätzen das obere Ende des Wiederholungsbereichs, steigt das Gewicht (+2 kg Grundübung, +1 kg Isolation) und du beginnst wieder unten. Schaffst du das untere Ende, +1 Wiederholung. Zweimal hintereinander unter dem Ziel: −10 %.</p>
    <p><b>Deload.</b> Alle soundso viele Trainingswochen (einstellbar, Standard 6) eine leichtere Woche: ein Satz weniger und 10 % leichter. Wochen ohne Training zählen nicht.</p>
    <p><b>Zubehör.</b> Wenn du ein Zubehör nicht nutzt (Stange, Bank, Griffe, Seil, Gurt, Ruder-/Skigriff oder Matte), schalte es unter Einstellungen → Training aus. Übungen, die es brauchen, erscheinen dann nicht mehr in deinem Plan, beim Tauschen oder in den Vorschlägen des KI-Coachs. GymCoach leitet aus dem Namen (zum Beispiel <i>Barbell</i>, <i>Rope</i>, <i>Incline</i>, <i>Seated</i>) und der Art der Übung ab, welches Zubehör sie braucht. In der Auswahl filterst du die Liste nach diesem Material. Keine Wahl zeigt alles; mehrere Wahlen zeigen Übungen, die mindestens eines davon brauchen.</p>
    <p><b>Fokus und Zeit.</b> Fokusbereiche kommen zuerst und bekommen einen zusätzlichen Satz, solange das Training innerhalb deiner eingestellten Zeit bleibt. GymCoach schätzt die Dauer mit 4 s pro Wiederholung plus Pausen. Eine normale Einheit am Gerät, Kraft oder Cardio-Zirkel, dauert mindestens 60 Minuten. Steht der Regler höher, ist das das Maximum. Kurze Einheiten von 25 bis 30 Minuten stehen an den freien Tagen zwischen den normalen. Sie trainieren die Muskelgruppen mit weniger Sätzen, nicht den Hauptmuskel des Tages davor oder danach. Eine Deload-Woche bleibt kürzer.</p>
    <p><b>Aufwärmen und Cool-down.</b> Die kommen aus den Aufwärm- und Dehnübungen des Katalogs, passend zu Ober- oder Unterkörper. Jede Einheit und jede Woche bekommt eine andere Auswahl, also nicht immer dieselben Übungen. Unter Bearbeiten kannst du Übungen hinzufügen, entfernen oder die Sekunden ändern, und Neu wählt eine andere Auswahl. Speichern behält sie bei dieser Einheit.</p>
    <p><b>Selbst bearbeiten.</b> Mit <i>Bearbeiten</i> änderst du ein Training: Sätze, Wiederholungen, Gewicht, Pause und Modus pro Satz (Standard, exzentrisch, isokinetisch, konstant, Spotter), die Reihenfolge, das Aufwärmen und das Cool-down. Die Figur und die Sätze pro Muskelgruppe für die ganze Woche aktualisieren sich sofort. <i>Ansehen</i> bei einer Übung zeigt Video, Ausführung und Hinweise. Ein bearbeitetes Training ist <i>fixiert</i>: bei einem neuen Vorschlag bleibt es, und die Gewichte folgen deiner Progression, außer bei Übungen mit <i>festem Gewicht</i>. Eine Einheit, die du diese Woche schon gemacht hast, und eine selbst hinzugefügte kurze Einheit bleiben bei einem neuen Vorschlag ebenfalls stehen, an ihrem eigenen Tag. Mit <i>Löschen</i> nimmst du ein Training aus dieser Woche, mit <i>Ersetzen</i> setzt du ein anderes an seine Stelle. Die anderen Trainings bleiben. Dabei kannst du auch einen Spaziergang, eine Radtour, Schwimmen, Padel oder eine andere Aktivität einfügen.</p>
    <p><b>Supersätze.</b> Zwei oder mehr Übungen abwechselnd, ohne Pause dazwischen; nach jeder Runde die Pause der letzten Übung. Auf dem Gym Monster erscheinen sie als abwechselnde Schritte (A1, A2, A1, A2 …), weil ein Programm keine Supersätze kennt.</p>
    <p><b>Eigene Trainings und Vorlagen.</b> Mit <i>+ Neues Training</i> baust du ein Training selbst (leer, als Kopie oder aus einer Vorlage). Unter <i>Trainings</i> speicherst du ein Training als Vorlage und kannst es mit allen auf deinem Server teilen. Wer eine geteilte Vorlage in seinen Plan holt, bekommt Gewichte aus dem eigenen Verlauf oder ein Startgewicht, wenn er die Übung noch nicht gemacht hat.</p>
    <p><b>Eine Woche.</b> Mit <i>Woche als ein Plan</i> an (Einstellungen → Training) rückt eine Übung auf einen späteren Tag, wenn der Hauptmuskel noch nicht erholt ist. Ober- und Unterkörper bleiben getrennt, ein fixiertes Training bleibt stehen, und die Wochensumme pro Muskelgruppe bleibt gleich. Der Plan zeigt die Erholung zu Beginn jedes Trainings. Bei einem neuen Wochenplan wählst du den Wochentag und die Tageszeit jedes Trainings. Die Erholung läuft als Balken durch die ganze Woche, in Blöcken von 6 Stunden. Hast du eine Übung schon gemacht, zählt das echte Gewicht, nicht nur der Plan. Ein Knopf wechselt zwischen einem allmählichen Farbverlauf und einem Stapel. Die Wahl bleibt gespeichert. Eine weiße Linie steht auf dem aktuellen Moment: der richtige Tag, der richtige 6-Stunden-Block und die Stelle in diesem Block. Dieselbe Linie steht auch in GymCoach Sync. Zieh einen Punkt im Balken auf einen anderen Block: die anderen Einheiten dieses Tages gehen mit und die Erholung wird sofort neu gerechnet. Schalte es aus und erstelle einen neuen Wochenplan, um die festen Tage zurückzubekommen.</p>
    <p><b>Vorige Wochen.</b> GymCoach bewahrt jeden Wochenplan auf. Mit den Pfeilen neben dem Wochentitel blickst du zurück: pro Übung, was geplant war und was du gemacht hast, mit ✓ (geschafft), ↓ (weniger Sätze, Wiederholungen oder Gewicht), ↑ (mehr) oder – (nicht gemacht). Ein gutes Training holst du in diese Woche zurück oder speicherst es als Vorlage.</p>
    <p><b>Wochennummer.</b> Der Plan trägt die Kalenderwoche, in der er erstellt wurde, zum Beispiel <i>GC 2026-W45 Full Body A</i> auf deinem Gerät.</p>`,
  },
  {
    id: 'persoonlijk', title: 'Männer, Frauen und Alter',
    html: `<p>Forschung zeigt, dass Männer und Frauen Muskelmasse und Kraft <b>relativ gleich schnell</b> aufbauen; im Oberkörper machen Frauen relativ sogar etwas schneller Fortschritte (Roberts et al., 2020, Metaanalyse). Männer beginnen allerdings höher, vor allem im Oberkörper. Muskeln, Übungen und Prinzipien sind für alle gleich.</p>
    <p>Wo es doch einen Unterschied macht, und was GymCoach damit tut:</p>
    <ul>
      <li><b>Erholung zwischen Sätzen.</b> Frauen erholen sich zwischen Sätzen meist schneller (in einer Studie schafften sie mit kurzer Pause fast doppelt so viele Wiederholungen; bei einem einzelnen Satz gab es keinen Unterschied). <i>GymCoach:</i> 20 % kürzere Pausen für Frauen.</li>
      <li><b>Volumen.</b> Frauen vertragen oft etwas mehr Volumen pro Training, ohne sich langsamer zu erholen. <i>GymCoach:</i> Fokusübungen bis zu 5 Sätze statt 4, und Grundübungen einen zusätzlichen Satz, wenn die Zeit es zulässt (nicht in einer Deload-Woche).</li>
      <li><b>Maximale Herzfrequenz.</b> Für Frauen gibt es eine eigene, besser passende Formel: Gulati, 206 − 0,88 × Alter. Für Männer und allgemein: Tanaka, 208 − 0,7 × Alter. Wenn du dein echtes Maximum aus einem Test kennst, trage es ein; es hat immer Vorrang.</li>
      <li><b>Deine eigene Erholung zählt am meisten.</b> Die Unterschiede zwischen Menschen sind größer als zwischen Männern und Frauen. Darum schaut GymCoach auch auf deine eigenen Sätze: Sinken deine Wiederholungen in späteren Sätzen im Schnitt um 20 % oder mehr, wird die Pause 25 % länger; schaffst du dreimal hintereinander in jedem Satz alle Wiederholungen, etwas kürzer (−10 %). Die Pause bleibt zwischen 30 s (Isolation 20 s) und 180 s.</li>
      <li><b>Alter.</b> Bestimmt die geschätzte maximale Herzfrequenz, die Richtwerte für Körperfett, die VO2max-Grenzen und die Pulswellengeschwindigkeit. Dein Alter kommt aus deinem Geburtsdatum (Einstellungen → Profil), im Gesundheitsstatus an jedem Messtag. Ein früher eingetragenes Geburtsjahr gilt weiter, solange es kein Datum gibt. Der KI-Coach erhält dein Alter und Geschlecht und weiß, dass Krafttraining ab etwa 50 Jahren für Knochen und Muskelmasse besonders wichtig wird.</li>
      <li><b>Körperfigur.</b> Die Muskelkarten zeigen eine männliche, weibliche oder neutrale Figur. Nur die Form unterscheidet sich.</li>
    </ul>
    <p class="muted small">Bei <i>nicht-binär</i>, <i>anderes</i> oder <i>möchte ich nicht angeben</i> wählst du selbst, welche Tabelle GymCoach verwendet (oder keine: dann die allgemeinen Werte) und welche Figur du siehst. Was du wählst, wirkt sich nur auf diese Berechnungen aus.</p>`,
  },
  {
    id: 'meten', title: 'Wie GymCoach misst',
    html: `<dl class="explain-dl">
      <dt>Geschätztes 1RM</dt><dd>Das Gewicht, das du einmal heben könntest, geschätzt mit der Epley-Formel: Gewicht × (1 + Wiederholungen ÷ 30). So lassen sich Sätze mit unterschiedlichen Wiederholungen fair vergleichen. Pro Training zählt der beste Satz.</dd>
      <dt>Volumen</dt><dd>Wiederholungen × Kilo, über alle Sätze addiert: wie viel Arbeit du geleistet hast. GymCoach verwendet das Volumen, das der Gym Monster pro Satz speichert; bei Übungen mit zwei Griffen zählen beide Seiten (2 × das Gewicht pro Griff). Gewichte und geschätztes 1RM gelten pro Griff, wie auf dem Gerät.</dd>
      <dt>Muskelkarte</dt><dd>Jede Übung zählt für die Muskelgruppen, die sie trainiert: der Hauptmuskel als 1 Satz, unterstützende Muskeln als ½ Satz.</dd>
      <dt>Kraftindex</dt><dd>Pro Muskelgruppe das geschätzte 1RM im Verhältnis zum ersten Mal im gewählten Zeitraum (= 100). 110 heißt 10 % stärker.</dd>
      <dt>Gleichgewicht</dt><dd>Arbeitssätze Drücken gegenüber Ziehen und Oberkörper gegenüber Unterkörper. Etwa 1 : 1 ist ausgeglichen.</dd>
      <dt>Rekorde</dt><dd>Ein Rekord ist ein Training, in dem eine Übung ein höheres geschätztes 1RM erreicht hat als je zuvor.</dd>
      <dt>Vergleich im Bericht</dt><dd>Mit dem Durchschnitt der letzten 4 Male, die du dasselbe Training auf dem Gym Monster gemacht hast (die Wochennummer im Namen zählt nicht), sonst mit deinen letzten 4 Trainings. Ein Spaziergang am selben Tag zählt nicht.</dd>
      <dt>Jahresbericht</dt><dd>Unter Fortschritt öffnet Jahresbericht ein PDF der letzten 52 Wochen: Gesundheitsscore und Gewicht als Linie, Trainings pro Woche (Gym Monster und draußen) und Minuten pro Woche. Wochen vor deinen ersten Daten sind grau. Der Score bleibt stehen bis zur nächsten Messung, damit du die Veränderung über das Jahr siehst. Gym Monster und deine anderen Sportarten. Plus Gesundheitsscore und die wichtigsten Zahlen. Eine Seite, druckfertig.</dd>
      <dt>Zeit unter Spannung und Pausen</dt><dd>Aus den Zeiten, die der Gym Monster pro Wiederholung und pro Pause speichert.</dd>
      <dt>Herzfrequenz</dt><dd>Pro Satz vom Gym Monster (mit Brustgurt); der Verlauf über das ganze Training, einschließlich der Pausen, kommt aus Apple Health (Apple Watch). Zonen: 50–60 % deines Maximums Erholung, 60–70 % Grundlage, 70–80 % aerob, 80–90 % Schwelle, 90 %+ Maximum.</dd>
      <dt>Erholung</dt><dd>Der Erholungswert nutzt deinen Ruhepuls aus Apple Health (Apple Watch): den Durchschnitt der letzten 7 Tage gegenüber den 4 Wochen davor. Gibt es weniger als 10 solcher Tage, dann die Messungen der Withings-Waage. Unter Körper kommt der Ruhepuls aus Apple Health, sobald es Tage gibt, sonst von der Waage. 3 Schläge höher: Achtung; 5 oder mehr: wahrscheinlich nicht erholt, oder du wirst krank.</dd>
      <dt>Körper</dt><dd>BMI nach der WHO. Körperfett nach den Tabellen von Gallagher et al. (2000), nach Alter und Geschlecht. FFMI (fettfreie Masse ÷ Größe²), mit Grenzen nach Geschlecht. Pulswellengeschwindigkeit mit Grenzen nach Alter; ein höherer Wert bedeutet steifere Gefäße. Gewicht, Fett, Muskelmasse, FFMI, Pulswellengeschwindigkeit und ECW/TBW kommen von der Withings-Waage. ECW/TBW ist das Wasser außerhalb der Zellen geteilt durch das gesamte Körperwasser; unter 0,40 ist üblich, darüber zählt die Tendenz. Ruhepuls, HRV und VO2max auf derselben Seite kommen von der Apple Watch.</dd>
      <dt>Energie und Schritte</dt><dd>Aktive Energie aus Apple Health (was du über deinen Grundumsatz hinaus verbrennst); ohne Apple Health die Kalorien deiner Trainings. Schrittziel standardmäßig 8.000 pro Tag. Für Gehen, Schwimmen und andere Aktivitäten stellst du unter Ziel ein Wochenziel. Im Wochenplan gehört die Aktivität zur ganzen Woche, nicht zu einem Tag und einer Uhrzeit. Der Vorschlag daneben kommt aus deinen letzten vier Wochen in Apple Health, oder aus einer festen Richtlinie, wenn diese Messung noch fehlt.</dd>
      <dt>Gesundheitsscore</dt><dd>Eine Zahl von 1,0 bis 10,0 für dein Geschlecht und dein Alter, auf der Übersicht und unter Körper. Vier Kategorien zählen: Körperzusammensetzung, Herz und Gefäße, Kondition und Erholung, und Sonstiges. Jede Messung in einer Kategorie zählt gleich schwer. Gewicht, Fett, Muskelmasse, FFMI, viszerales Fett, Knochenanteil, Pulswellengeschwindigkeit, Gefäßalter, Stoffwechselalter, Nervengesundheit und das Verhältnis von extrazellulärem zu Gesamtkörperwasser kommen von der Withings-Waage, als Mittel der letzten zwei Wägungen. Ruhepuls und HRV sind sieben Tage aus Apple Health; VO2max ist die letzte Schätzung der Apple Watch. Ein höherer Score ist immer besser. Bei der Messung selbst ist Grün die gesündere Richtung: ein BMI, der auf 22 zugeht, ist grün, ein BMI, der sich weiter von 22 entfernt, ist rot. Die Scorezahl bekommt dieselbe Farbe. Das fasst deine eigenen Zahlen zusammen. Es ist keine Diagnose.</dd>
    </dl>
    <p class="muted small">Alle Werte sind Schätzungen für deinen eigenen Fortschritt, keine medizinischen Messungen.</p>`,
  },
  {
    id: 'signalen', title: 'Signale: Erholung und Anpassen',
    html: `<p>GymCoach legt Daten aus verschiedenen Quellen nebeneinander. Jedes Signal für sich sagt wenig; zusammen sagen sie mehr.</p>
    <dl class="explain-dl">
      <dt>Verlangsamung im Satz</dt><dd>Der Gym Monster speichert die Zeit pro Wiederholung. GymCoach vergleicht die letzten zwei Wiederholungen mit den ersten zwei. Bis 25 % langsamer ist frisch, 25–40 % schwer, ab 40 % ging der Satz bis zum Limit. Forschung zum Geschwindigkeitsverlust zeigt, dass ein Abbruch bei etwa 20–25 % die Kraft begünstigt und Weitermachen mehr Muskelwachstum bringen kann (Hickmott et al. 2022). Schaffst du alle Wiederholungen, aber die letzten waren 40 % oder mehr langsamer, bleibt das Gewicht noch einmal gleich. Bewusst langsame Modi (exzentrisch, isokinetisch) zählen nicht.</dd>
      <dt>Erholungswert</dt><dd>Aus dem Ruhepuls (Apple Health, der Tageswert der Apple Watch; bei weniger als 10 Tagen die Waage) und der HRV (ebenfalls Apple Health), die letzten 7 Tage gegenüber den 4 Wochen davor, plus den geschafften Wiederholungen und der Verlangsamung in deinen letzten drei Trainings. Der Ruhepuls schwankt von Tag zu Tag um etwa 10 %, die HRV um 10–20 % (Buchheit 2014); ein einzelnes abweichendes Signal sagt daher nichts: erst wenn zwei oder mehr in dieselbe Richtung zeigen, steht der Wert auf <i>Achtung</i>, bei deutlichen Abweichungen auf <i>ruhig angehen</i>. Dann kannst du das nächste Training leichter machen (10 % weniger Gewicht, ein Satz weniger), und die Deload-Woche kommt früher als im festen Rhythmus. Die HRV zählt mit, entscheidet aber nie allein: beim Krafttraining brachte HRV-gesteuertes Training keinen zusätzlichen Gewinn (Bittencourt et al. 2024); beim Ausdauertraining einen kleinen Vorteil (Granero-Gallegos et al. 2020).</dd>
      <dt>Abnehmtempo</dt><dd>Beim Abnehmen vergleicht GymCoach deinen wöchentlichen Gewichtsverlust mit deiner Muskelmasse (Withings, letzte 4 Wochen). Athleten, die ~0,7 % pro Woche abnahmen, behielten ihre Muskelmasse; bei ~1,4 % pro Woche nicht (Garthe et al. 2011). Nimmst du schneller als ~1 % pro Woche ab und sinkt deine Muskelmasse, bekommst du einen Tipp; der Plan hält das Trainingsvolumen.</dd>
      <dt>Cardio kurz vor dem Krafttraining</dt><dd>Ein Spaziergang oder eine Radtour, die innerhalb von 3 Stunden vor einem Krafttraining endete, steht im Bericht. Ausdauer- und Krafttraining zusammen kosten keine Muskelmasse oder Maximalkraft, aber etwas Schnellkraft, wenn beides in einer Einheit liegt; nicht mit 3 Stunden oder mehr dazwischen (Schumann et al. 2021).</dd>
      <dt>HRV und VO2max</dt><dd>Von der Apple Watch, über GymCoach Sync oder Health Auto Export. Die HRV (SDNN, in ms) unterscheidet sich stark zwischen Menschen: vergleiche mit dir selbst. VO2max ist eine Schätzung der Apple Watch und zeigt, was Gehen und Cardio bringen. Die Grafik setzt die Schätzung gegen grobe Grenzen nach Alter und Geschlecht.</dd>
    </dl>
    <p class="muted small">Das sind Beobachtungen, keine Diagnose. Ein höherer Ruhepuls kann auch auf eine Krankheit hindeuten; bei Beschwerden: zum Arzt.</p>`,
  },
  {
    id: 'ai', title: 'Der KI-Coach',
    html: `<p>Der KI-Coach prüft den Plan der kommenden Woche. Er vergleicht ihn mit den letzten Wochen, mit dem, was du geschafft hast, mit dem Trend und mit der Erholung. Er darf nur eine Übung aus deinem Katalog tauschen oder die Passform vorschlagen: Balance (eine Übung auf einen anderen Tag), eine doppelte Übung, die Länge, und Aufwärmen oder Cooldown. Gewicht und Wiederholungen bleiben bei der App. Du siehst den Unterschied und hakst an, was du übernimmst. Ist der Coach aus, oder das Häkchen bei einem neuen Vorschlag aus, wird er nicht gefragt.</p>
    <p><b>Deine eigenen Trainings.</b> Der Coach sieht, welche Trainings du selbst gebaut, bearbeitet oder fixiert hast. Dort schlägt er nur einen Tausch vor, mit Begründung, und der ist standardmäßig nicht angehakt. Weglassen oder Verschieben macht er dort nicht. Mit <i>KI-Rat</i> bei einem Training fragst du nur für dieses Training.</p>
    <p><b>Gesundheitsstatus.</b> Unter Übersicht fasst dieselbe Verbindung die Messungen der letzten 4 Wochen zusammen: Withings, die Apple Watch und das Trainingsvolumen. Der Auftrag geht von einer nüchternen Morgenmessung vor dem Duschen aus, und von einem stehenden Ruhepuls auf der Waage. Die Schlafdauer geht nicht mit, GymCoach speichert sie nicht. Es ist keine Diagnose, und der Plan ändert sich dadurch nicht.</p>
    <p>Der Coach antwortet in deiner Sprache.</p>
    <p>Bei Schmerzen oder Beschwerden: wende dich an deinen Arzt oder einen Physiotherapeuten.</p>`,
  },
  {
    id: 'bronnen', title: 'Quellen',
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
