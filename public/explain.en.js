// "How GymCoach works" (English): what the app does and the choices behind the calculations.
// Every section has an id, so the app can jump straight to a part. Same ids as explain.nl.js.

export default [
  {
    id: 'starten', title: 'New: connecting',
    html: `<p>Three connections put GymCoach to work. Speediance is required for the plan and the workouts. The scale and Apple Health can wait: without those readings, Body, the health score and activities stay empty.</p>
    <h4>Speediance account</h4>
    <ol>
      <li>Open <b>Settings → Speediance account</b>.</li>
      <li>Enter the email and password of your Speediance account. In Europe the region is usually <b>EU</b>.</li>
      <li>Choose your Gym Monster, or tap <b>Detect my machine</b>.</li>
      <li><b>Save and test</b>. GymCoach then fetches the exercise catalogue of that machine.</li>
    </ol>
    <p>The password stays on your own server. Then set your goal, days and minutes under Training, and make your first week plan.</p>
    <h4>Withings scale</h4>
    <p>This has two parts. First the administrator creates a connection at Withings, once. Then each user connects their own scale. The keys are not on the scale and not in the Withings app on your phone. Withings creates them on the developer site.</p>
    <p><b>Once, by the administrator</b></p>
    <ol>
      <li>Go to <b>developer.withings.com</b> and log in with a Withings account.</li>
      <li>Open <b>Dashboard</b> and choose <b>Create an application</b>. Type: <b>Public API</b>. Name the app, for example GymCoach.</li>
      <li>Withings then shows a <b>Client ID</b> and a <b>Client secret</b>. Those are the keys. Copy them and keep that page open until they are in GymCoach.</li>
      <li>In GymCoach: <b>Settings → Withings</b>. You only see the <b>Withings app</b> block if you are the administrator.</li>
      <li>Next to Callback URL, click <b>Fill in this page's address</b>. An address appears that ends in <code>/api/withings/callback</code>. Click <b>Copy</b> and paste it into the callback field at Withings. It has to be exactly the same.</li>
      <li>Paste the Client ID and Client secret into GymCoach and click <b>Save</b>.</li>
    </ol>
    <p><b>Then, by each user</b>, including the administrator</p>
    <ol>
      <li>Stay on <b>Settings → Withings</b>.</li>
      <li>Click the orange button <b>Connect Withings</b>. A Withings page opens.</li>
      <li>Log in with the Withings account that owns the scale, the same account as in the Withings app on your phone. Allow access.</li>
      <li>You see <b>Withings connected</b>. Close that tab. GymCoach then shows <b>connected</b> and the measurements have been fetched.</li>
    </ol>
    <p>If the <b>Connect Withings</b> button is missing, the administrator has not saved the Client ID and Client secret yet. You do not change anything on the scale itself. Weigh as usual, fasted if you can, in the morning, before showering. The resting heart rate on the scale is a standing snapshot.</p>
    <h4>Apple Health</h4>
    <p>With the iPhone app <b>GymCoach Sync</b> you do not have to copy a key. The buttons on the iPhone are in Dutch.</p>
    <ol>
      <li>Install <b>GymCoach Sync</b> through TestFlight and open the app.</li>
      <li>Log in with your GymCoach address (for example <code>https://gymcoach.stolding.com</code>), your username and your password.</li>
      <li>The iPhone asks for access to Health. Allow what GymCoach asks: workouts, heart rate, steps, energy, distance, resting heart rate, HRV, VO2max and nutrition.</li>
      <li>The app creates a connection key on the server itself and sends your history once, in the background. <b>Settings → Apple Health</b> then shows <b>GymCoach Sync linked</b>.</li>
    </ol>
    <p>After that it goes by itself: a new workout right away, steps, food and heart rate about every 15 minutes, and when you open the app. That works anywhere over the internet. On the iPhone, under the gear → Apple Health → <b>Geavanceerd</b>, you can send the full history again, turn on <b>Alleen thuis</b> (only on wifi and when the home address responds) and enter a home address. Logging out in the app revokes the app's key.</p>
    <p>GymCoach Sync reads workouts (walking, cycling and the rest), heart rate, steps, active energy, distance, resting heart rate, HRV, VO2max and nutrition. The app also shows today's food and steps straight from Health, so they are always current on Vandaag and in the widgets. Strength workouts that Speediance itself writes to Apple Health are skipped, so nothing is counted twice.</p>
    <p>Prefer another app, such as Health Auto Export: under <b>Settings → Apple Health</b>, click <b>Create connection key</b>. The key starts with <code>gch_</code> and is shown only once; if you lose it, click <b>New key</b>. <b>Or: set up Health Auto Export</b> explains where the URL and key go. The key belongs in the <code>Authorization</code> header, as <code>Bearer</code> followed by the key. That key is separate from the GymCoach Sync one.</p>
    <p>The Apple Watch resting heart rate is the day value. GymCoach uses it once there are enough days; otherwise it uses the scale.</p>`,
  },
  {
    id: 'kort', title: 'In short',
    html: `<ol>
      <li><b>Fetch.</b> GymCoach fetches your workouts from your Speediance account: per exercise the sets, reps, weights, times and (if you wear a heart rate strap) your heart rate.</li>
      <li><b>Plan.</b> A fixed set of rules turns your settings and history into a weekly plan. The AI coach (if set up) may then make suggestions, but only within limits, and you decide.</li>
      <li><b>On the machine.</b> With one click a workout is on your Gym Monster as a programme, with weights, reps and rest already filled in.</li>
      <li><b>Look back.</b> A report after every workout; plus the Progress tab, together with your Withings measurements and your activities from Apple Health.</li>
    </ol>
    <p>Everything runs on your own server. Your data only goes to Speediance, Withings and Apple (which you connect yourself) and, if you use the AI coach, to the AI service the administrator has chosen.</p>`,
  },
  {
    id: 'schermen', title: 'The screens',
    html: `<p>The screenshots show an example user, Sam Demo. Workouts, scale and Apple Health are made up. The overview of a tab has orange numbers. After that comes a close-up per block.</p>
    <p>At the top are six tabs: Overview, Plan, Goal, Body, Progress and Settings. On the right are Sync, the theme button (dark, light or automatic) and your own menu with language and sign out.</p>
    <h4>Overview</h4>
    <p>The start page: what is on today and how the week is going.</p>
    <img class="guide-shot" src="/guide/overzicht.png" alt="Overview of Sam Demo, with a number on each block">
    <ol>
      <li><b>Greeting.</b> Date and week, your name and a tip, for example a record or how many workouts are still open this week.</li>
      <li><b>Today.</b> The next workout with time, exercises and planned kilos, and the button to put it on the Gym Monster. On the right the weekly-goal ring with your streak, your recovery (resting heart rate, HRV, reps achieved) and the most fatigued muscle groups.</li>
      <li><b>Tiles.</b> Volume and training time this week, your latest weight with its direction, and the health score from 0 to 10.</li>
      <li><b>This week.</b> The sets you did against what would be done by this point in the week, with workouts and minutes. Red is behind, green is ahead.</li>
      <li><b>Health status.</b> A text from the AI coach about the last four weeks. Without an AI coach this keeps saying “Create status”.</li>
      <li><b>Muscle fatigue.</b> The figure is the state now, the lines are the percentage fatigued per day. Green is rested, through orange to red. Click a muscle group to follow it.</li>
      <li><b>Goal.</b> Whether you are on track, with today’s kcal and protein. The button goes to Goal.</li>
      <li><b>Strength.</b> Estimated 1RM of your heaviest exercises in the last four weeks, with a small line.</li>
      <li><b>Records.</b> New records from the last fourteen days.</li>
      <li><b>Calendar.</b> Eight weeks in a row; the colour is the minutes of that day. Click a day for the exercises.</li>
      <li><b>Plan this week.</b> The figure shows the sets per muscle group in blue: the lighter, the more. Next to it the number of workouts, the working sets and the planned volume.</li>
    </ol>
    <img class="guide-shot" src="/guide/overzicht-volgende.png" alt="The Today card">
    <p class="guide-cap muted small">Today: the next workout on the left; on the right the weekly goal, your recovery and the most fatigued muscles.</p>
    <img class="guide-shot" src="/guide/overzicht-midden.png" alt="Tiles and This week">
    <p class="guide-cap muted small">The four tiles, and below them whether you are ahead of or behind this week’s plan.</p>
    <img class="guide-shot" src="/guide/overzicht-spieren.png" alt="Muscle fatigue">
    <p class="guide-cap muted small">Muscle fatigue. The figure is the state now; the lines are the percentage fatigued per day.</p>
    <img class="guide-shot" src="/guide/overzicht-kracht.png" alt="Strength and records">
    <p class="guide-cap muted small">Strength on the left, records on the right.</p>
    <img class="guide-shot" src="/guide/overzicht-kalender.png" alt="Calendar and this week’s plan">
    <p class="guide-cap muted small">The eight-week calendar and this week’s plan.</p>
    <h4>Plan</h4>
    <p>The week that goes onto the Gym Monster. This is where you change it.</p>
    <img class="guide-shot" src="/guide/plan.png" alt="Plan tab of Sam Demo">
    <ol>
      <li><b>Header and buttons.</b> The week, with arrows to earlier weeks. + New workout, Put the week on the Gym Monster (the number is how many workouts are not yet, or changed, on the machine) and ⋯ with New proposal. With an AI coach there is also AI coach advice.</li>
      <li><b>Week strip.</b> Monday to Sunday, per day the workouts with their status: Draft, On device, Changed or Done. Today is outlined. Drag a workout to another day to move it. On a free day (today or later) <b>+ Short workout</b> adds a workout of 15 to 30 minutes; the muscle groups with fewer than 6 sets this week are already selected, and muscle groups already trained hard the day before or after are discouraged.</li>
      <li><b>Muscle groups.</b> The figure and the sets per muscle group this week, with the guideline band of 6 to 12 sets. The top 8 by default; “show all” gives the rest. Click a muscle group to see it in the figure.</li>
      <li><b>Workouts.</b> A card per workout with the exercises, sets and weights. At the bottom Put on Gym Monster, Edit and ⋯ (replace, delete, save as template). An outdoor activity shows your weekly goal and what is left. Click an exercise for the exercise window: this time on the left (sets, reps, kg and rest), your history on the right with a chart, the change against the previous time of the same kind of session, the estimated 1RM and your rating. You can also change sets, reps, kg, rest and the mode (standard, eccentric, isokinetic, constant, spotter) per set there. How to, key points and muscles sit below in tabs.</li>
      <li><b>Manage.</b> Your templates and the programs already on your Gym Monster, collapsed.</li>
    </ol>
    <img class="guide-shot" src="/guide/plan-spieren.png" alt="Muscle groups this week">
    <p class="guide-cap muted small">Muscle groups this week: the figure and the sets per muscle group, with the guideline band.</p>
    <img class="guide-shot" src="/guide/plan-sessies.png" alt="Workout cards">
    <p class="guide-cap muted small">The workouts of the week. Done has a green border. Outdoor cardio has no program on the machine; that activity comes from Apple Health.</p>
    <h4>Goal</h4>
    <p>What you want to achieve and what you eat for it. The scale itself is under Body.</p>
    <img class="guide-shot" src="/guide/doel.png" alt="Goal tab of Sam Demo">
    <ol>
      <li><b>Header.</b> Since when the goal has been running, and the Adjust goal button.</li>
      <li><b>Status per goal.</b> A card per goal: weight, muscle mass, strength per muscle group, steps (28-day average) and each activity this week. The bar runs to the end goal; the label says On track, Watch out or Reached.</li>
      <li><b>Eating today.</b> How many kcal you have left today, and the protein. “How is this calculated?” shows the sum: resting expenditure, maintenance and the deficit or surplus for your goal.</li>
      <li><b>Weight.</b> Your measurements and the straight line to the target weight.</li>
      <li><b>Intake.</b> What you ate against that day’s target kcal. Past days use the real activity from Apple Health; today the 7-day average, higher when a workout is planned.</li>
      <li><b>Calories and weight.</b> Active energy per week next to your weight, over the last 12 weeks.</li>
      <li><b>Strength.</b> The strength index of the chosen muscle group, here the back, against the line of the strength goal.</li>
      <li><b>Per day.</b> The last 7 days, newest first. Columns without data are left out; All days shows the rest.</li>
    </ol>
    <img class="guide-shot" src="/guide/doel-formulier.png" alt="The Adjust goal window">
    <p class="guide-cap muted small">Adjust goal opens this window. At the top choose Lose weight, Keep weight, Gain weight or Strength only. Enter a target weight and an end date (or choose 8, 16 or 26 weeks), and optionally muscle mass to add in kg. Below that the strength goals per muscle group, and Move: steps and activities per week. On the right you see straight away what it means: food and protein per day, pace, end date and whether it is achievable. Too fast? One button sets the earliest achievable date. What you do not change does not start over.</p>
    <h4>Body</h4>
    <p>The scale, your composition and your recovery.</p>
    <img class="guide-shot" src="/guide/lichaam.png" alt="Body tab of Sam Demo">
    <ol>
      <li><b>Withings.</b> Whether the scale is connected and when the last measurement was, with Fetch now or Connect Withings, and Add measurement.</li>
      <li><b>Health score.</b> The same score as on Overview, on a fixed scale from 0 to 10, with its four parts beside it. “Per measurement” shows what each value contributes.</li>
      <li><b>Measurements.</b> In three groups: composition (weight, fat % and muscle mass large, with their trend), heart and vessels, and fitness and other. The label Good, Watch out or Attention follows the reference values for your age and sex. Click a measurement for the chart. The (i) next to each measurement tells you what it is, where it comes from and how to read it.</li>
      <li><b>Chart.</b> The trend of the chosen measurement, with the reference values as background. Drag across the chart to zoom in; double-click or the date button shows the chosen period again.</li>
      <li><b>Recovery.</b> Your training minutes per week against your resting heart rate, over the last 8 weeks, with the recovery score.</li>
      <li><b>All measurements.</b> Every weighing day, collapsed.</li>
    </ol>
    <p>If a weighing differs a lot from the days around it, for example because someone else stood on the scale, the notice <b>Unusual weighing</b> appears on Overview, Body and Goal. Until you choose, that measurement does not count anywhere. <b>Delete</b> removes it, also for a later Withings sync; <b>Count it anyway</b> keeps it.</p>
    <h4>Progress</h4>
    <p>Everything about a period you choose at the top right. Report (PDF) puts the whole period on paper.</p>
    <img class="guide-shot" src="/guide/voortgang.png" alt="Progress tab of Sam Demo, with Summary open">
    <ol>
      <li><b>Period and reports.</b> The period applies to the whole tab. <b>Report (PDF)</b> puts that period on paper: a summary with a short explanation in plain words, workouts, strength, muscle groups (with the balance as a sentence), activity, patterns and records. <b>Year overview (PDF)</b> shows the last 52 weeks on one A4 page. Both in the same layout; print from the PDF.</li>
      <li><b>Sections.</b> Summary, Workouts, Strength, Muscle groups and Activity. Your choice is remembered.</li>
      <li><b>Numbers.</b> Tiles over the period: workouts, per week, time, kcal, week streak, favourite day, volume, sets, reps per set, heaviest set, records and muscle groups.</li>
      <li><b>Per week.</b> Workouts, volume and minutes per week.</li>
      <li><b>Over the years.</b> All years with data, independent of the period. A bar is a month. You choose the bars (minutes, workouts or volume) and the line (weight, muscle mass or fat %).</li>
    </ol>
    <img class="guide-shot" src="/guide/voortgang-trainingen.png" alt="Workouts section">
    <p class="guide-cap muted small">Workouts: the searchable log; a row opens the report of that workout. Next to it the calendar with your whole history, per month or per year.</p>
    <img class="guide-shot" src="/guide/voortgang-kracht.png" alt="Strength section">
    <p class="guide-cap muted small">Strength: the index per muscle group (100 is the start of the period), Exercise over time, and the table per exercise. Click an exercise in the table and the chart above shows it. At the bottom the records.</p>
    <img class="guide-shot" src="/guide/voortgang-spiergroepen.png" alt="Muscle groups section">
    <p class="guide-cap muted small">Muscle groups: sets per muscle group per week (green is within the guideline of about 6 to 12 working sets), the balance of push against pull and upper against lower, muscle mass against volume, and the tables per muscle group.</p>
    <img class="guide-shot" src="/guide/voortgang-activiteit.png" alt="Activity section">
    <p class="guide-cap muted small">Activity: cardio and activities from Apple Health, kilometres per week, steps per day and when you train.</p>
    <h4>Settings</h4>
    <p>The menu on the left, the open section on the right, here Profile. Sam Demo is not an administrator, so AI coach and Users are missing. You only see those two as an administrator.</p>
    <img class="guide-shot" src="/guide/instellingen.png" alt="Settings, with Profile open">
    <ul>
      <li><b>Speediance account.</b> Email, password, region and Gym Monster. Save and test fetches the catalogue. Detect my device picks the model.</li>
      <li><b>Training.</b> Goal, days, minutes, experience, deload, warm-up, cool-down and whether the week is one plan.</li>
      <li><b>Profile.</b> Sex, date of birth, maximum heart rate, figure and height. These drive the reference values, the heart-rate zones and the score.</li>
      <li><b>Apple Health.</b> This is where you create the link key. How that works is under New: connecting.</li>
      <li><b>Withings.</b> The Connect Withings button. Only the administrator fills in the Client ID.</li>
      <li><b>Email.</b> Your address, and whether you want a PDF after a workout. The administrator sets up the mail server.</li>
      <li><b>Sync and catalogue.</b> When the last sync was, and how many exercises there are for your device.</li>
      <li><b>Guide.</b> This text.</li>
      <li><b>Terms.</b> The text you accept at first start.</li>
      <li><b>About GymCoach.</b> Version and licence.</li>
    </ul>`,
  },
  {
    id: 'plan', title: 'The weekly plan',
    html: `<p><b>Schedule.</b> The number of workouts per week sets the split: 2 or 3 days full body (A/B/C), 4 days upper/lower. Each workout fills fixed movement patterns (push, pull, squat, hip hinge, …) with an exercise from your machine's catalogue.</p>
    <p><b>Prescription per goal</b> (working sets):</p>
    <table class="about-tbl"><thead><tr><td></td><td>Compound</td><td>Isolation</td></tr></thead><tbody>
      <tr><td class="muted">Muscle building</td><td>3 × 8–12, 90 s rest</td><td>3 × 10–15, 60 s</td></tr>
      <tr><td class="muted">Combination</td><td>3 × 10–12, 60 s</td><td>3 × 12–15, 45 s</td></tr>
      <tr><td class="muted">Weight loss</td><td>3 × 12–15, 45 s</td><td>2 × 15–20, 30 s</td></tr>
      <tr><td class="muted">Cardio circuit</td><td colspan="2">3 × 15–20, light (60%), 20 s rest</td></tr>
    </tbody></table>
    <p class="muted small">Advanced: one extra set on compound exercises. New exercise: two sessions with 2 sets first, for technique.</p>
    <p><b>Progression</b> (double progression): if you reach the top of the rep range in all sets, the weight goes up (+2 kg compound, +1 kg isolation) and you start at the bottom again. If you reach the bottom, +1 rep. Twice in a row below target: −10%.</p>
    <p><b>Deload.</b> Every so many training weeks (adjustable, default 6) a lighter week: one set less and 10% lighter. Weeks without training do not count.</p>
    <p><b>Accessories.</b> If you do not use an accessory (bar, bench, handles, rope, belt, rowing/ski handle or mat), switch it off under Settings → Training. Exercises that need it will no longer appear in your plan, in swaps or in the AI coach's suggestions. GymCoach derives which accessory an exercise needs from its name (for example <i>Barbell</i>, <i>Rope</i>, <i>Incline</i>, <i>Seated</i>) and the type of exercise. In the picker you filter the list by that equipment. No choice shows everything; several choices show exercises that use at least one of them.</p>
    <p><b>Focus and time.</b> Focus areas come first and get an extra set as long as the workout stays within your set time. GymCoach estimates the duration at 4 s per rep plus rest. A regular workout on the machine, strength or cardio circuit, lasts at least 60 minutes. If the slider is higher, that is the maximum. Short workouts of 25 to 30 minutes sit on the free days between the regular ones. They train the muscle groups with fewer sets, not the main muscle of the day before or after. A deload week stays shorter.</p>
    <p><b>Warm-up and cool-down.</b> These come from the warm-up and stretch exercises in the catalogue, matched to upper or lower body. Each workout and each week gets a different selection, so it is not the same exercises every time. In Edit you can add or remove exercises or change the seconds, and Again picks a different selection. Save keeps that with this workout.</p>
    <p><b>Edit it yourself.</b> With <i>Edit</i> you change a workout: sets, reps, weight, rest and mode per set (standard, eccentric, isokinetic, constant, spotter), the order, the warm-up and the cool-down. The figure and the sets per muscle group for the whole week update straight away. <i>View</i> next to an exercise shows the video, how to and key points. An edited workout is <i>locked</i>: with a new proposal it stays, and the weights follow your progression, except for exercises with a <i>fixed weight</i>. A session you already did this week and a short session you added yourself also stay with a new proposal, on their own day. <i>Delete</i> removes one workout from this week. <i>Replace</i> puts another in its place. The other workouts stay. You can also add a walk, a bike ride, swimming, padel or another activity.</p>
    <p><b>Supersets.</b> Two or more exercises alternated, without rest in between; after each round the rest of the last exercise. On the Gym Monster they appear as alternating steps (A1, A2, A1, A2 …), because a programme has no supersets.</p>
    <p><b>Your own workouts and templates.</b> With <i>+ New workout</i> you build a workout yourself (empty, as a copy or from a template). You save a workout as a template under <i>Workouts</i>, and you can share it with everyone on your server. Whoever puts a shared template in their plan gets weights from their own history, or a starting weight if they have not done the exercise yet.</p>
    <p><b>One week.</b> With <i>Week as one plan</i> on (Settings → Training), an exercise moves to a later day when that prime muscle has not recovered. Upper and lower stay separate, a locked workout stays put, and the weekly total per muscle group stays the same. The plan shows recovery at the start of each workout. When you make a new weekly plan you choose the weekday and the time of day of each workout. Recovery runs as a bar across the whole week, in blocks of 6 hours. Once you have done an exercise, the real weight counts, not only the plan. A button switches between a gradual colour blend and a stack. That choice is remembered. A white line marks the current moment: the right day, the right 6-hour block, and the place inside that block. The same line is in GymCoach Sync. Drag a dot in the bar onto another block: the other workouts of that day move with it and recovery is recalculated at once. Turn the switch off and make a new weekly plan to get the fixed days back.</p>
    <p><b>Previous weeks.</b> GymCoach keeps every weekly plan. With the arrows next to the week title you look back: per exercise what was planned and what you did, with ✓ (achieved), ↓ (fewer sets, reps or weight), ↑ (more) or – (not done). A good workout can be brought back to this week or saved as a template.</p>
    <p><b>Week number.</b> The plan carries the calendar week it was made in, for example <i>GC 2026-W45 Full Body A</i> on your machine.</p>`,
  },
  {
    id: 'persoonlijk', title: 'Men, women and age',
    html: `<p>Research shows that men and women build muscle mass and strength <b>equally fast in relative terms</b>; in the upper body women even progress slightly faster in relative terms (Roberts et al., 2020, meta-analysis). Men do start higher, especially in the upper body. The muscles, exercises and principles are the same for everyone.</p>
    <p>Where it does make a difference, and what GymCoach does with it:</p>
    <ul>
      <li><b>Recovery between sets.</b> Women usually recover faster between sets (in one study they managed almost twice as many reps with short rest; with a single set there was no difference). <i>GymCoach:</i> 20% shorter rest for women.</li>
      <li><b>Volume.</b> Women often tolerate a bit more volume per workout without recovering more slowly. <i>GymCoach:</i> focus exercises up to 5 sets instead of 4, and basic exercises an extra set when time allows (not in a deload week).</li>
      <li><b>Maximum heart rate.</b> For women there is a separate formula that fits better: Gulati, 206 − 0.88 × age. For men and in general: Tanaka, 208 − 0.7 × age. If you know your real maximum from a test, enter it; it always takes precedence.</li>
      <li><b>Your own recovery counts most.</b> Differences between people are larger than between men and women. That is why GymCoach also looks at your own sets: if your reps drop by 20% or more on average in later sets, rest becomes 25% longer; if you hit all your reps in every set three times in a row, slightly shorter (−10%). Rest stays between 30 s (isolation 20 s) and 180 s.</li>
      <li><b>Age.</b> Determines the estimated maximum heart rate, the reference ranges for body fat, the VO2max ranges and pulse wave velocity. Your age comes from your date of birth (Settings → Profile), in the health status on each measurement day. A year of birth entered earlier still applies as long as there is no date. The AI coach receives your age and sex and knows that strength training becomes extra important for bones and muscle mass from about age 50.</li>
      <li><b>Body figure.</b> The muscle maps show a male, female or neutral figure. Only the shape differs.</li>
    </ul>
    <p class="muted small">With <i>non-binary</i>, <i>other</i> or <i>prefer not to say</i> you choose yourself which table GymCoach uses (or none: then the general values) and which figure you see. What you choose only affects these calculations.</p>`,
  },
  {
    id: 'meten', title: 'How GymCoach measures',
    html: `<dl class="explain-dl">
      <dt>Estimated 1RM</dt><dd>The weight you could lift once, estimated with the Epley formula: weight × (1 + reps ÷ 30). This lets you compare sets with different reps fairly. Per workout the best set counts.</dd>
      <dt>Volume</dt><dd>Reps × kilos, added up over all sets: how much work you did. GymCoach uses the volume the Gym Monster stores per set; for exercises with two handles both sides count (2 × the weight per handle). Weights and estimated 1RM are per handle, as on the machine.</dd>
      <dt>Muscle map</dt><dd>Each exercise counts towards the muscle groups it trains: the main muscle as 1 set, assisting muscles as ½ set.</dd>
      <dt>Strength index</dt><dd>Per muscle group the estimated 1RM relative to the first time in the chosen period (= 100). 110 means 10% stronger.</dd>
      <dt>Balance</dt><dd>Working sets push versus pull, and upper body versus lower body. Around 1 : 1 is balanced.</dd>
      <dt>Records</dt><dd>A record is a workout in which an exercise reached a higher estimated 1RM than ever before.</dd>
      <dt>Comparison in the report</dt><dd>With the average of the last 4 times you did the same workout on the Gym Monster (the week number in the name does not count), or otherwise your last 4 workouts. A walk on the same day does not count.</dd>
      <dt>Year in review</dt><dd>On Progress, Year opens a PDF of the last 52 weeks: the health score and weight as a line, workouts per week (Gym Monster and outdoor) and minutes per week. Weeks before your first data are grey. The score holds until the next reading, so you can see the change over the year. The Gym Monster and your other sports. Plus your health score and the main figures. One page, ready to print.</dd>
      <dt>Time under tension and rest</dt><dd>From the times the Gym Monster stores per rep and per pause.</dd>
      <dt>Heart rate</dt><dd>Per set from the Gym Monster (with a heart rate strap); the course over the whole workout, including rest, comes from Apple Health (Apple Watch). Zones: 50–60% of your maximum recovery, 60–70% base, 70–80% aerobic, 80–90% threshold, 90%+ maximum.</dd>
      <dt>Recovery</dt><dd>The recovery score uses your resting heart rate from Apple Health (Apple Watch): the average of the last 7 days against the 4 weeks before. With fewer than 10 of those days, it uses the Withings scale. On Body, resting heart rate comes from Apple Health as soon as there are days, otherwise from the scale. 3 beats higher: take care; 5 or more: probably not recovered, or you are getting ill.</dd>
      <dt>Body</dt><dd>BMI according to the WHO. Body fat against the tables of Gallagher et al. (2000), by age and sex. FFMI (fat-free mass ÷ height²), with ranges by sex. Pulse wave velocity with ranges by age; a higher value means stiffer vessels. Weight, fat, muscle mass, FFMI, pulse wave velocity and ECW/TBW come from the Withings scale. ECW/TBW is the water outside the cells divided by all body water; below 0.40 is usual, and above that you watch the trend. Resting heart rate, HRV and VO2max on the same page come from the Apple Watch.</dd>
      <dt>Energy and steps</dt><dd>Active energy from Apple Health (what you burn on top of your resting metabolism); without Apple Health the calories of your workouts. Step goal 8,000 per day by default. For walking, swimming and other activities you set a weekly goal on Goal. In the week plan that activity belongs to the whole week, not to one day and time. The suggestion beside it comes from your last four weeks in Apple Health, or from a fixed guideline when that measurement is not there yet.</dd>
      <dt>Health score</dt><dd>A number from 1.0 to 10.0 for your sex and age, on Overview and on Body. Four categories count: body composition, heart and vessels, fitness and recovery, and other. Each reading in a category has equal weight. Weight, fat, muscle mass, FFMI, visceral fat, bone percentage, pulse wave velocity, vascular age, metabolic age, nerve health and the ratio of extracellular to total body water come from the Withings scale, as the average of the last two weigh-ins. Resting heart rate and HRV are seven days from Apple Health; VO2max is the latest Apple Watch estimate. A higher score is always better. For the reading itself, green is the healthier direction: a BMI moving toward 22 is green, a BMI moving further from 22 is red. The score number takes the same colour. This summarises your own numbers. It is not a diagnosis.</dd>
    </dl>
    <p class="muted small">All values are estimates for your own progress, not medical measurements.</p>`,
  },
  {
    id: 'signalen', title: 'Signals: recovery and adjusting',
    html: `<p>GymCoach combines data from different sources. Each signal on its own says little; together they say more.</p>
    <dl class="explain-dl">
      <dt>Slowdown within a set</dt><dd>The Gym Monster stores the time per rep. GymCoach compares the last two reps with the first two. Up to 25% slower is fresh, 25–40% hard, from 40% the set went to the limit. Research on velocity loss shows that stopping around 20–25% favours strength and that going further may give more muscle growth (Hickmott et al. 2022). If you hit all reps but the last ones were 40% or more slower, the weight stays the same one more time. Deliberately slow modes (eccentric, isokinetic) do not count.</dd>
      <dt>Recovery score</dt><dd>From your resting heart rate (Apple Health, the Apple Watch day value; with fewer than 10 days, the scale) and HRV (also Apple Health), the last 7 days against the 4 weeks before, plus the reps you achieved and the slowdown in your last three workouts. Resting heart rate varies about 10% day to day and HRV 10–20% (Buchheit 2014), so one deviating signal means nothing: only when two or more point the same way does the score say <i>take care</i>, and with clear deviations <i>take it easy</i>. You can then make the next workout lighter (10% less weight, one set fewer), and the deload week comes earlier than the fixed rhythm. HRV counts but never decides alone: in strength training, HRV-guided training gave no extra gains (Bittencourt et al. 2024); in endurance training a small benefit (Granero-Gallegos et al. 2020).</dd>
      <dt>Rate of weight loss</dt><dd>When losing weight, GymCoach compares your weekly weight loss with your muscle mass (Withings, last 4 weeks). Athletes losing ~0.7% per week kept their muscle mass; at ~1.4% per week they did not (Garthe et al. 2011). If you go faster than ~1% per week and your muscle mass drops, you get a tip; the plan keeps the training volume up.</dd>
      <dt>Cardio right before strength training</dt><dd>A walk or ride that ended within 3 hours before a strength workout is shown in the report. Combining endurance and strength training costs no muscle mass or maximal strength, but some explosive strength when both are in one session; not with 3 hours or more in between (Schumann et al. 2021).</dd>
      <dt>HRV and VO2max</dt><dd>From the Apple Watch, via GymCoach Sync or Health Auto Export. HRV (SDNN, in ms) differs a lot between people: compare with yourself. VO2max is an Apple Watch estimate and shows what walking and cardio bring. The chart sets that estimate against broad ranges by age and sex.</dd>
    </dl>
    <p class="muted small">These are observations, not a diagnosis. A higher resting heart rate can also mean illness; with complaints, see a doctor.</p>`,
  },
  {
    id: 'ai', title: 'The AI coach',
    html: `<p>The AI coach reviews the coming week's plan. It compares that plan with recent weeks, what you achieved, the trend and recovery. It may only swap an exercise from your catalogue, or suggest how the session fits: balance (an exercise moved to another day), a repeated exercise, the length, and the warm-up or cool-down. Weights and reps stay with the app. You see the difference and tick what you want. If the coach is off, or the box on a new proposal is off, it is not asked.</p>
    <p><b>Your own workouts.</b> The coach sees which workouts you built, edited or locked yourself. There it only suggests a swap, with a reason, and that box starts unticked. It does not remove or move exercises in those workouts. With <i>AI advice</i> on a workout you ask about that workout alone.</p>
    <p><b>Health status.</b> On Overview the same connection summarises the measurements of the last 4 weeks: Withings, the Apple Watch and training volume. The instruction assumes a fasted morning measurement, before showering, and a standing resting heart rate on the scale. Sleep duration is not included; GymCoach does not store it. It is not a diagnosis and it does not change the plan.</p>
    <p>The coach answers in your language.</p>
    <p>In case of pain or complaints: see your doctor or a physiotherapist.</p>`,
  },
  {
    id: 'bronnen', title: 'Sources',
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
