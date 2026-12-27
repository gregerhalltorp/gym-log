# Data model (version 2): design

Status: **agreed** (21 Dec 2026), built in version 2.0.

## Why change

In version 1 an exercise is identified by its position in the program (`a1` = first exercise on Day A). Renaming and replacing look the same, the same exercise on two days has two unrelated histories, and a slot like "Deadlift or trap bar deadlift" can't say which one was done. The three days are also locked into one fixed program.

Version 2 is built from four things:

| Concept | What it is | Example |
| --- | --- | --- |
| **Exercise** | A real movement in the exercise bank, with the muscles it works. | *Hack squat* |
| **Program** | One workout: an ordered list of slots. What used to be a "day". You can have any number, and do any of them on any day. | *Squat focus* (old Day A) |
| **Slot** | A place in a program with a prescription (sets, reps, rest) and an exercise. | 4 × 6–8 of hack squat |
| **Session** | One program done on one date (a second time that day is its own session), with an **entry** per exercise actually done. | 17 Dec, Squat focus |

History and "last time" follow the **exercise**, wherever and whenever it was done.

## Stored data

Everything lives under one key in local storage (`gymlog`), with a schema number so the app can upgrade older data.

```jsonc
{
  "schema": 2,
  "exercises": { "hack-squat": { /* Exercise */ }, … },
  "programs":  { "squat-focus": { /* Program */ }, … },
  "sessions":  { "2026-12-17_squat-focus": { /* Session */ }, … },
  "settings":  { "lastBackup": 1797600000000 }
}
```

### Exercise

```jsonc
{
  "id": "hanging-knee-raise",     // stable, never reused; renaming doesn't change it
  "name": "Hanging knee raises",
  "measure": "reps",              // "reps" | "time" (seconds) | "distance" (metres)
  "weighted": false,              // whether a weight is logged
  "load": "total",                // "total" | "per-hand" (dumbbells, farmer's carry)
  "pattern": "trunk-flexion",     // movement pattern, from the list below
  "muscles": [                    // which muscles it works, and how hard
    { "muscle": "abs",          "activation": 4 },
    { "muscle": "hip-flexors",  "activation": 4 },
    { "muscle": "grip",         "activation": 2 }
  ],
  "notes": "",                    // optional: cues, setup
  "archived": false               // hidden from pickers, kept for history
}
```

- **Ids** are readable slugs made from the name when the exercise is created (`trap-bar-deadlift`), with `-2`, `-3` added on a clash. They're easier to read in backups and for an LLM than random ids.
- **Muscles** and **pattern** come from fixed lists in the app (see below), so exercises can be compared.
- **More fields**, missing when nobody has filled them in: `equipment`, `joints` (strain 1–3), `positions`, `unilateral`, `level` (all explained in `docs/exercise-scoring.md`) and `feels` (`works` or `hurts`, the person's own verdict).
- **Limits:** `data.limits` is what the person watches out for (`docs/limits.md`). It's personal, like sessions, and never part of the catalogue.
- **The catalogue:** the exercises that come with the app are in `src/shared/catalogue.json`. `data.catalogue` says which version the data has; a newer one adds its new exercises and fills in missing fields, and changes nothing else.
- **Activation** is a score from 1 (barely works it) to 5 (works it very hard) per muscle. It drives both alternatives and progression; see *Alternatives and progression* below.

#### Movement patterns

`squat`, `lunge`, `hinge`, `horizontal-push`, `vertical-push`, `horizontal-pull`, `vertical-pull`, `carry`, `trunk-flexion`, `anti-extension`, `anti-rotation`, `anti-lateral-flexion`, `isolation`

Squats and lunges are separate patterns, so a two-leg squat isn't offered as a swap for a single-leg exercise.

#### Muscle list

A short, fixed list that's easy to pick from on a phone:

`chest`, `front-delts`, `side-delts`, `rear-delts`, `triceps`, `biceps`, `forearms`, `grip`, `lats`, `upper-back`, `traps`, `lower-back`, `abs`, `obliques`, `hip-flexors`, `glutes`, `quads`, `hamstrings`, `adductors`, `calves`

### Program and slot

```jsonc
{
  "id": "squat-focus",
  "name": "Squat focus",
  "slots": [
    {
      "id": "s1",                        // stable within the program
      "exercise": "hack-squat",          // the planned exercise; alternatives come from the exercise bank
      "sets": 4,
      "reps": "6–8",                     // free text: "8", "10 per leg", "45 s", "30–40 m"
      "rest": "2–3 min",                 // free text; the timer reads the first number
      "hint": ""                         // optional free text, e.g. "move up when 3 × 12 is easy"
    }
  ],
  "archived": false
}
```

- How a slot is logged (reps, time, distance, weight, per hand) comes from the exercise picked, so switching to an alternative switches the inputs too.
- **Up next** is the active program done least recently. A workout in progress (the session saved last today, not finished) doesn't count as done yet, and Train opens it when the app restarts. If Finish is forgotten, it counts as done from the next day. With three programs done in turn this gives the same rotation as today, and it keeps working with any number of programs or an irregular order.

### Alternatives and progression

Alternatives belong to the exercises, not the slots: two exercises are alternatives when they **have the same movement pattern and work mostly the same muscles in similar proportions**. In a slot, the dropdown lists the planned exercise's alternatives, marked softer or harder.

- **Same pattern:** both exercises must have the same movement pattern.
- **Similar enough:** treat each exercise's activations as a profile over the muscle list and compare the two profiles (cosine similarity). At **0.85 or more** they're alternatives. The threshold is one constant, easy to tune once it's been used for a while.
- **Softer or harder:** compare the total activation on the planned exercise's main muscles (those it works at 4 or 5). Lower is softer, higher is harder. This is the progression path: e.g. reverse crunch → captain's chair knee raises → lying leg raises.
- **Later, with an LLM:** the same scores give it something concrete to reason with when suggesting changes.

With the starting estimates below, these come out as alternatives:

Among the first 27 exercises (the catalogue has since grown):

| Exercise | Alternatives (similarity) |
| --- | --- |
| Hack squat | squat | leg press (1.00), goblet squat (0.93) |
| Walking lunges | lunge | Bulgarian split squat (0.95) |
| Bench press | horizontal-push | incline dumbbell press (0.98) |
| Barbell row | horizontal-pull | dumbbell row (0.96), seated cable row (0.96) |
| Pull-ups | vertical-pull | lat pulldown (0.95) |
| Deadlift | hinge | trap bar deadlift (0.93) |
| Captain's chair knee raises | trunk-flexion | lying leg raises (0.99), reverse crunch (0.98) |
| Dead bug | anti-extension | ab wheel (0.92) |
| Overhead press, Romanian deadlift, calf raises, plank, side plank, Pallof press, farmer's carry | none yet |

Exercises with no alternatives get some as the bank grows. Hanging knee raises (0.84 against captain's chair) just misses because of the grip and forearm work; adjusting its scores or the threshold would bring it in.

### Session and entry

```jsonc
{
  "id": "2026-12-17_squat-focus",
  "date": "2026-12-17",
  "program": "squat-focus",
  "programName": "Squat focus",  // name on the day, kept for history
  "entries": [
    {
      "slot": "s1",              // null for an exercise added on the spot (later)
      "exercise": "hack-squat",
      "name": "Hack squat",      // name on the day, kept for history
      "sets": [ { "w": 15, "r": 8 }, { "w": 15, "r": 8 } ],   // r = reps, seconds or metres per the exercise
      "note": "",
      "skipped": false
    }
  ],
  "finished": 1797603600000,    // when you tapped "Finish"; absent while in progress
  "updated": 1797600000000
}
```

- **Id:** `date_program` for the first session of a program that day, then `date_program_2`, `_3` and so on. Neither dates nor program ids contain `_`.
- A **finished** session can still be edited; it stays finished.
- Entries are a **list** in the order they were done, so a session can contain an exercise twice or an extra exercise later.
- `skipped: true` replaces today's habit of writing "Skipped" as a note.

## Rules the app follows

- **Last time** for a slot: the newest earlier session with an entry for the *exercise currently picked in that slot* that has at least one logged set. Switching the dropdown to an alternative shows that exercise's last time.
- **Default pick** in a slot: the exercise done in that slot last time, if it's still the planned exercise or one of its alternatives, else the planned exercise. You don't have to re-pick goblet squat every week.
- **Renaming** an exercise changes the bank entry; past entries keep their own name.
- **Replacing** the exercise in a slot points it at another exercise. Its history starts fresh, and the old exercise keeps its history.
- **Removing** an exercise or program that sessions refer to archives it instead of deleting it.
- **History** shows entries in the order done, using each entry's own name and the exercise's measure for units.

## Upgrading version 1 data

Runs automatically on load, and when importing a version 1 backup. The old data is kept under `gymlog.v1` until the next successful backup export.

1. **Programs:** Day A, B and C become the programs *Squat focus*, *Hinge focus* and *Strength and carries*. Slot ids become `s1`, `s2`… in their current order.
2. **Exercises:** split the "X or Y" exercises into two. The first becomes the slot's exercise; the second goes into the bank (and comes back as an alternative through its muscles). Lying leg raises are added to the bank too.

   | Version 1 | Slot's exercise | Also in the bank | Past logs go to |
   | --- | --- | --- | --- |
   | Pull-ups or lat pulldown | Pull-ups | Lat pulldown | vertical-pull | Lat pulldown |
   | Leg press or goblet squat | Leg press | squat | Goblet squat | squat | Goblet squat |
   | Barbell or dumbbell row | Barbell row | Dumbbell row | horizontal-pull | Barbell row |
   | Deadlift or trap bar deadlift | Deadlift | Trap bar deadlift | hinge | Deadlift |
   | Captain's chair knee raises or reverse crunch | Captain's chair knee raises | Reverse crunch | trunk-flexion | (none logged) |

   Every other exercise maps one to one. Past entries whose name differs from today's (e.g. "Hanging knee raises") get their own exercise, archived if it isn't one that comes with the app.
3. **Per hand:** incline dumbbell press, calf raises, farmer's carry, dumbbell row, walking lunges and Bulgarian split squat are logged per hand. Goblet squat uses one dumbbell held in both hands, so its weight is the total.
4. **Muscles and patterns:** each exercise gets the starting estimates below, to adjust as you go.
5. **Sessions:** get the program id instead of the day letter. Entries with no sets and the note "Skipped" become `skipped: true`.
6. **Settings:** `lastBackup` is copied over.

## Starting estimates

Activation 1–5 per muscle. Rough estimates from how the exercises are usually described, meant to be adjusted.

| Exercise | Pattern | Muscles (activation) |
| --- | --- | --- |
| Hack squat | quads 5, glutes 3, adductors 2 |
| Leg press | quads 5, glutes 3, adductors 2 |
| Goblet squat | quads 4, glutes 3, adductors 2, abs 2 |
| Walking lunges | quads 4, glutes 4, adductors 2, hamstrings 2 |
| Bulgarian split squat | lunge | quads 4, glutes 4, adductors 2 |
| Bench press | chest 5, triceps 3, front-delts 3 |
| Incline dumbbell press | horizontal-push | chest 4, front-delts 4, triceps 3 |
| Overhead press | vertical-push | front-delts 5, side-delts 3, triceps 3, traps 2 |
| Barbell row | upper-back 4, lats 4, rear-delts 3, biceps 3, lower-back 2 |
| Dumbbell row | lats 4, upper-back 4, rear-delts 3, biceps 3 |
| Seated cable row | horizontal-pull | upper-back 4, lats 4, rear-delts 3, biceps 3 |
| Pull-ups | lats 5, biceps 3, upper-back 3, grip 2 |
| Lat pulldown | lats 4, biceps 3, upper-back 3 |
| Romanian deadlift | hinge | hamstrings 5, glutes 4, lower-back 3, grip 2 |
| Deadlift | glutes 4, hamstrings 4, lower-back 4, grip 4, quads 3, upper-back 3, traps 3 |
| Trap bar deadlift | quads 4, glutes 4, grip 4, hamstrings 3, lower-back 3, traps 3 |
| Calf raises | isolation | calves 5 |
| Captain's chair knee raises | abs 4, hip-flexors 4 |
| Reverse crunch | abs 3, hip-flexors 2 |
| Lying leg raises | trunk-flexion | hip-flexors 5, abs 4 |
| Hanging knee raises | trunk-flexion | abs 4, hip-flexors 4, grip 3, forearms 2 |
| Plank | anti-extension | abs 3, obliques 2 |
| Side plank | anti-lateral-flexion | obliques 4, abs 2 |
| Dead bug | abs 3, hip-flexors 2 |
| Pallof press | anti-rotation | obliques 4, abs 3 |
| Ab wheel | anti-extension | abs 5, lats 2, hip-flexors 2 |
| Farmer's carry | carry | grip 5, traps 4, forearms 4, obliques 3, abs 2 |

## Code layout after the change

- `js/model.js`: pure functions with no screen or storage code (upgrade, up next, last time, default pick, summaries, backup checks). This is what the logic tests cover.
- `js/store.js`: reading and writing local storage, and the upgrade on load.
- `js/app.js`: the screens.
- `test/model.test.js`: run with `node --test`; no extra libraries.
