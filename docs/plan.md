# Plan and open questions

## Next up

1. ~~**New data model.**~~ Built for version 2.0 (`docs/data-model.md`).
2. ~~**Logic tests.**~~ `test/model.test.js`, run with `node --test`; they run in CI and before every release.
3. **Program changes.** Partly covered by tests (renaming, replacing, new slots in a saved session, archived exercises). Try it in real use and add tests for anything that looks off.
4. **Browser tests.** Playwright: phone-sized screen, importing a backup, logging a set, working offline. Include Android and iPhone emulation.
5. ~~**Android back gesture.**~~ Done with the router (`docs/routing.md`): each tab has its own URL and history entry, so back moves between tabs.

## Next chapter (25 Dec): order agreed

The app is for Greger only for now. Keep choices easy to scale if it finds a market later, but don't build for that yet.

1. ~~**Muscle map.**~~ Done, see `docs/muscle-map.md`. Body, front and back, coloured by how much each muscle was worked. Opens from a program (what it targets) and shows in the finish summary (what was actually done, after swaps and skips).
2. ~~**Bigger exercise bank.**~~ Done, see `docs/exercise-bank.md`. More exercises, plus fields for picking them: equipment, one side at a time, joints loaded, difficulty. (`pattern` is already our movement pattern.) No descriptions or videos yet.
   - ACE: don't scrape; its terms prohibit copying.
   - ExerciseBank: storing metadata is allowed, but not a public product on the free sandbox, nor use in a product after cancelling, and this repo is public. Look, don't copy: its concepts (loaded joints and so on) are inspiration for our own fields.
   - free-exercise-db: public domain, about 900 exercises. Usable as raw material; it has no movement patterns or activation scores. This is the source for now; Greger may find more data later.
3. ~~**Injuries and limits**~~, for anyone, not one kind of injury. Done, see `docs/limits.md`. Program generation needs it.
4. **Program generation with an LLM.** See `docs/program-generation.md`; the rules, prompt and script are built and tried on made-up requests, for new programs, activities and changes. Send the filtered bank in the prompt, get a program back as JSON with exercise ids, check it with our own rules. No RAG to begin with. Start as a local script with test cases.
5. **Start page** for someone with nothing set up: describe what you want, get a program, adjust it by asking. Needs step 4 and a small server that asks Claude. Agreed plan in `docs/cloud.md`; the server runs on a computer, and Google Cloud is described in `infra/`.
   - **Privacy notice:** injuries and similar go to the LLM, so show a notice before anything is sent, and store that it was accepted (which version, and when). A placeholder text is enough while Greger is the only user; it must be done properly before anyone else uses the app.

6. **After that,** Greger's ideas from 27 Dec, in the order they depend on each other (`docs/cloud.md`). More will come.
   - Everything stored with an account and synced, with login and other account information
   - Native apps with the same functions, in sync with each other
   - Running, with its own sessions and programs
   - Data from Garmin and similar

### From the gym (31 Dec)

- ~~**The weight hint should be the highest from last time.**~~ Done (1 Jan). The hint for reps is what was done with that weight, and "Use last weights" fills in the same weight. An exercise without weights still hints set by set.
- **A report after a workout, by Claude.** (Greger) Encouragement, tips, and which exercises are ready for more weight. Will matter even more for running.
  - **Ready for more weight can be a rule on the server,** such as every set at the top of the rep range. Then it's the same every time, works without Claude, and can show in the next workout. Claude gets the result, and puts it in words together with the rest.
  - **Needs a new privacy notice:** today's says that Claude never gets workouts or notes on them. Limits and "This hurt" matter for the tips too.
  - It comes when the workout has been sent, so not at once without a connection. It should be kept with the workout, to read again in History.
  - **A note about the whole workout, when finishing** (Greger), such as why something was skipped or how the day was. It goes to the report, so that skipping something for a good reason isn't met with advice about not skipping. Today there are only notes on each exercise. The report comes after the note, so Finish has to leave room for writing it. Stored with the workout, so the notice has to mention it too.
  - **After every workout, always,** not when asked for (Greger). To decide: how much of the history it gets.
- **A roomier look.** (1 Jan, Greger) The screens felt cramped: one exercise in Train took 600 px and a workout had 31 buttons. Drawn in Claude as "Träna, roomier screens"; the page "Chosen" has what was decided: one exercise open at a time, the colours Blue plate and the font Familjen Grotesk. Red is only for warnings and for what can't be undone. In this order, before the rest of step 5:
  1. ~~Colours and font everywhere.~~ Done (1 Jan). The font is in the app, so nothing is fetched from Google.
  2. ~~Train with one exercise open, and the rest and what comes next always at the bottom.~~ Done (2 Jan), its own release, to try in the gym. The finished workout is in the same style. Programs and the date are under Change; progress, skipping and "This hurt" under More.
     - **Plus and minus for weight and reps,** so the keyboard stays away (2 Jan, Greger). The number can still be tapped to type it. Only the set you're doing has them, and "Set 2 done" at the bottom logs it, starts the rest and goes on. The numbers start from the set before or from last time, so "Use last weights" is gone. A tap is 5 kg for barbells and leg machines and 2,5 kg for the rest, until you choose something else under More; that's remembered for the exercise.
  3. ~~History (a line per workout, by month, with how long it took) and App.~~ Done (2 Jan).
  4. ~~Program, together with 5d: one exercise open, and the muscles and the time always in view at the bottom, with what they were before the changes.~~ Done (2 Jan). The muscles shown are those the open exercise works, then the hardest worked; a tap shows the map.
  5. ~~Exercises, limits, asking for a program and logging in.~~ Done (2 Jan) in the same style, without drawing them first; they work as before. How an exercise is shown and edited is looked at again in 5e.
  - Maybe later: the theme as a setting. Four others were drawn.

### Before anyone else uses the app

- **A test copy of the server and the database.** (30 Dec, Greger and Claude) A new server version can then be tried without being near anyone's log. Until then Greger tries things with a test account, which keeps the data apart but uses the same server and database.
  - A Google Cloud project of its own, made by the same Terraform files with other values, so mistakes in rules and permissions can't reach the real one. It needs its own Terraform state, login client, and permission to ask Claude.
  - To decide: when it gets a new version (every push to `dev`, or when asked), and where the web app that uses it is served, since GitHub Pages has one address for each repository. The app's server address is fixed today (`features/account/config.ts`).
  - Low limits for asking Claude, and made-up data only.
- **Try restoring the database** once (`docs/google-cloud.md`). The test copy is a good place for it.
- **The privacy notice** read by someone who knows the law (`docs/account.md`).
- **Claude on Google Cloud with its EU endpoint,** so health information stays in the EU (`docs/cloud.md`).

### Notes for later (25 Dec)

- **New name: Träna** (28 Dec), since the app will hold more than what's done in a gym. `trana` where ä could cause trouble: ids, file names, addresses. Greger changes the infrastructure first, before it's created; the app can wait. When the app's turn comes, these need care:
  - **Keep the storage keys** `gymlog` and `gymlog.version` (`store.ts`, `Updates.tsx`), or move the data over. Just renaming them makes the app start empty.
  - **Backups** say `app: 'gym-log'`. Write the new name, but keep reading files with the old one.
  - **Renaming the repository** changes the app's address on GitHub Pages, and the old one stops working. The app has to be installed again, and on iPhone the data doesn't come along: make a backup first.
- ~~**Split the repo by who runs what.**~~ (29 Dec) Done: `apps/web`, `apps/server` and `packages/core`, see `docs/architecture.md`. Decided at the same time: logic lives on the server as far as possible, and the native apps are written in Kotlin and Swift.
- **Translations.** (29 Dec, Greger) The app should be able to speak more than English, Swedish first. Goes for all the apps, so think it through before the native ones: where the texts live, plurals, exercise names (134 in the catalogue), numbers and dates, and what the server writes in words today (warnings from the checks). Claude can answer in the person's language: the prompt has to say which. Until then: the server answers with codes rather than sentences where it can.
- **The finish summary's muscle map offline.** Look at it again when the native apps are in place (`docs/account.md`).
- **Other languages for the backend.** (30 Dec, Greger) Look into what else the server could be written in, and what it would give: Kotlin (the same language as the Android app), Go, C# and so on. To weigh in: how fast it builds and starts, since the server scales to zero; types and tests; the OpenAPI description, which is what the apps depend on and which makes a change possible without touching them; and that the web app and the server share `packages/core` today, less so after step 5 in `docs/account.md`.
- **Dates and time zones.** Look over `today()` in `packages/core/src/format.ts` and everything that uses it, for someone who logs in one time zone and opens the app in another.
  - Session dates are stored as plain dates (`2026-12-22`) and read back without a time zone, so a logged date doesn't change when shown elsewhere.
  - What can go wrong is "today": it follows the phone, so after flying west it can be *earlier* than a session already logged. That affects "In progress", "Up next", moving to a new day, and a limit's date.
  - `updated`, `finished` and `lastBackup` are moments in time; "last export" is shown as a date in the phone's current zone.
- **Exercises the bank lacks.** Pulling without equipment (inverted rows under a table, towel rows), and a vertical pull with dumbbells. Found while planning program generation.
- **Ask about equipment** when creating a program with the LLM. Greger's regular gym is a normal full gym.
- **Programs with a purpose,** such as a winter program for a runner. Running and cross-country skiing are built (`docs/profiles.md`), without a screen; following the season over the year belongs with scheduling.
- **Changing a program with the LLM.** The rules are built (`docs/program-generation.md`); the screen comes with the start page. Moving an exercise to another program belongs in the ordinary editor.
- **Adjusting today's workout.** (28 Dec) “My knee hurts today” or “I only have half an hour” is said at the gym, on Train, and is about today and not the program. So it's something else than asking for a change to a program, which is lasting:
  - The change goes in the session; the program stays as it is. Next time everything is back.
  - Sets already logged are left alone.
  - What's swapped in is logged as what it is, so history and the progress graphs stay right.
  - It has to be quick, one hand between two sets: a few choices to tap, and words if they're needed.
  - Some of it may not need an LLM: the app already finds alternatives for one exercise.
  - If the same thing is asked for several times, suggest making it lasting: a limit, or a change to the program.
- **Session time.** (27 Dec) The first part is done (31 Dec): it starts by itself when something is logged, shows on Train, stops at Finish and goes on after "Not finished". Breaks count. More than 12 hours isn't shown: it was left open.
  - It shows in History too (2 Jan). Left: comparing it with the estimated time in program generation.
- **Timer for timed exercises,** such as a plank. (27 Dec) About 5 seconds to get into position, then the time for the set. It has to work by ear, because it's often hard to see a watch or the phone: a sound for each second of the intro, one at the start and one at the end.
  - Builds on the rest timer (`features/timer`), which already beeps. For one-sided exercises: a pause to change sides, then the other side.
  - To decide: whether the time is filled in as done afterwards, and whether the length of the intro can be changed.
- **Scheduling.** Plan programs on dates or weekdays, several weeks ahead.
- **Swap a day to other equipment.** When travelling there may be only a small gym, or none. For a scheduled day it must be easy to swap in another program, or make one on the spot, that targets the same muscles as closely as possible with the equipment at hand.
  - Only that day changes; the rest of the schedule stays. (Another app forced a new 8-week plan for this.)
  - Could be a primary program with ready-made secondary versions, or a swap when needed. Decide when we get there.
  - Building blocks: equipment per exercise (the exercise bank) and hard sets per muscle (`apps/server/src/workload/load.ts`) to compare how close two programs are.

## Restructure into vertical slices

Done: see `docs/architecture.md`. Released on its own as a patch (2.0.1), before the notes from the gym.

## TypeScript, Bun and Solid

Plan in `docs/stack.md`. Phase 1 (TypeScript and Bun) done; phase 2 (Solid, one slice at a time, starting with Train) next.

## From the gym (21 Dec): after the data model release

- ~~**Save indicator → toast.**~~ Done. The "Saved" text at the top is out of view once you've scrolled past the first exercise. Show a short toast instead.
- ~~**Weights: fill the remaining sets.**~~ Done. Typing the first set's weight fills the same weight into the sets below that are still empty. Try it at the gym and adjust.
- ~~**Finish button.**~~ Done, together with several sessions of the same program on one day. Marks the session finished (`finished` time), shows a short summary and moves "Up next" on.

## Data model: ideas so far

- **Exercise library.** Each real exercise has a stable id, a name, and how it's logged (reps, seconds or metres; with or without weight). Later it could hold equipment, muscle groups and notes.
- **Program slots point to exercises.** A day is a list of slots; each slot points to exercise ids and adds the prescription (sets, reps, rest, order). Renaming edits the library entry; replacing points the slot at another exercise.
- **More than one exercise per slot.** A slot has a main exercise plus suggested alternatives, picked from a dropdown while training. This covers today's "Deadlift or trap bar deadlift", "Leg press or goblet squat" and "Captain's chair knee raises or reverse crunch".
- **Sessions log by exercise id.** Each logged entry records which exercise was actually done in that slot (and its name at the time), so two sessions of the same day can differ. History and "last time" follow the exercise, across days and program changes.
- **Progressions and hints.** Slots or exercises can carry hints such as "do reverse crunch, then progress to lying leg raises". Later, LLM support can use these to suggest changes to the program.
- **Data version.** Stored data and backup files carry a version number so the app can upgrade older data automatically, including older backups.
- **Upgrading today's data.** Sessions store each exercise's name as it was on the day, so the upgrade can split histories that shared a slot, e.g. "Hanging knee raises" vs. later entries under `a5`.

## Ideas (not planned)

- **A simple version,** without an account or a server. (31 Dec, Greger) For someone who knows which programs they want, and only wants to write them down, log them, and perhaps schedule them. Requiring an account takes something away from that.
  - It could start from **v2.7.1**, the last release before Claude made programs: everything on the phone, nothing to connect to. Then it's an app of its own, and every improvement is made twice.
  - The other way is one app, where some of it works without an account and logging in gives more. That means keeping the rules in two places, which is what step 5 gets rid of.
  - Decided for now: go on with the account, and see how it feels.
- **Tiers.** (31 Dec, Greger) Some features only for those on a certain tier. The server should say what someone may do (`GET /v1/me`), and check it itself with every request, so that no app has rules about it. What Claude costs per person is counted already (`docs/cloud.md`), and today's limits per person could become part of a tier.
- **Mutation testing, as an experiment.** (30 Dec) A tool makes small mistakes in the code, one at a time (`>` becomes `>=`, a line disappears), and runs the tests on each. A mistake that no test notices shows where the tests are weak, which coverage can't.
  - Start with `packages/core`: pure rules and fast tests, so it's where it costs least and says most. Then `apps/web/src/features/saving` and the server's `records/`, where a mistake could lose someone's log. Not the screens.
  - StrykerJS is the usual tool. It has no runner of its own for Bun: there are ones made by others, or it can run a command, which means every test for every mistake.
  - By hand now and then, not on GitHub. The answers are something to read, not a score to reach.
- **Slot-specific variants.** Let a slot list its own allowed variants on top of the exercise's alternatives, e.g. when one program should only ever offer two specific choices.
