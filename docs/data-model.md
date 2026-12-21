# Data model (version 2): design

Status: **draft for review, round 3**. No code changes until this is agreed.

## Why change

In version 1 an exercise is identified by its position in the program (`a1` = first exercise on Day A). Renaming and replacing look the same, the same exercise on two days has two unrelated histories, and a slot like "Deadlift or trap bar deadlift" can't say which one was done. The three days are also locked into one fixed program.

Version 2 is built from four things:

| Concept | What it is | Example |
| --- | --- | --- |
| **Exercise** | A real movement in the exercise bank, with the muscles it works. | *Hack squat* |
| **Program** | One workout: an ordered list of slots. What used to be a "day". You can have any number, and do any of them on any day. | *Squat focus* (old Day A) |
| **Slot** | A place in a program with a prescription (sets, reps, rest) and an exercise. | 4 × 6–8 of hack squat |
| **Session** | One program done on one date, with an **entry** per exercise actually done. | 17 Dec, Squat focus |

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
- **Muscles** come from a fixed list in the app (see below), so exercises can be compared.
- **Activation** is a score from 1 (barely works it) to 5 (works it very hard) per muscle. It drives both alternatives and progression; see *Alternatives and progression* below.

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
- **Up next** is the active program done least recently. With three programs done in turn this gives the same rotation as today, and it keeps working with any number of programs or an irregular order.

### Alternatives and progression

Alternatives belong to the exercises, not the slots: two exercises are alternatives when they **work mostly the same muscles in similar proportions**. In a slot, the dropdown lists the planned exercise's alternatives, marked softer or harder.

- **Similar enough:** treat each exercise's activations as a profile over the muscle list and compare the two profiles (cosine similarity). At **0.85 or more** they're alternatives. The threshold is one constant, easy to tune.
- **Softer or harder:** compare the total activation on the planned exercise's main muscles (those it works at 4 or 5). Lower is softer, higher is harder. This is the progression path: e.g. reverse crunch → captain's chair knee raises → lying leg raises.
- **Later, with an LLM:** the same scores give it something concrete to reason with when suggesting changes.

With the starting estimates below, these come out as alternatives:

| Exercise | Alternatives (similarity) |
| --- | --- |
| Hack squat | leg press (1.00), Bulgarian split squat (0.97), goblet squat (0.93), walking lunges (0.92) |
| Bench press | incline dumbbell press (0.98) |
| Pull-ups | lat pulldown (0.95) |
| Barbell row | dumbbell row (0.96), seated cable row (0.96), lat pulldown (0.86) |
| Deadlift | trap bar deadlift (0.93) |
| Captain's chair knee raises | lying leg raises (0.99), reverse crunch (0.98), dead bug (0.98), ab wheel (0.86) |
| Plank | Pallof press (0.94), side plank (0.87) |
| Overhead press, Romanian deadlift, calf raises, farmer's carry | none |

Two things this shows about muscle profiles alone:

- **Movement direction is invisible.** Lat pulldown counts as an alternative to rows, because pulling down and pulling towards you use similar muscles. Adding a movement pattern to each exercise (squat, hinge, horizontal pull, vertical pull…) and requiring it to match would fix that.
- **Small extras can push an exercise out.** Hanging knee raises (0.84 against captain's chair) misses because of grip and forearms.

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
  "updated": 1797600000000
}
```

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
   | Pull-ups or lat pulldown | Pull-ups | Lat pulldown | Lat pulldown |
   | Leg press or goblet squat | Leg press | Goblet squat | Goblet squat |
   | Barbell or dumbbell row | Barbell row | Dumbbell row | Barbell row |
   | Deadlift or trap bar deadlift | Deadlift | Trap bar deadlift | Deadlift |
   | Captain's chair knee raises or reverse crunch | Captain's chair knee raises | Reverse crunch | (none logged) |

   Every other exercise maps one to one. Past entries whose name differs from today's (e.g. "Hanging knee raises") get their own, archived exercise.
3. **Per hand:** incline dumbbell press, goblet squat, calf raises, farmer's carry, dumbbell row, walking lunges and Bulgarian split squat are logged per hand.
4. **Muscles:** each exercise gets the starting estimates below, to adjust as you go.
5. **Sessions:** get the program id instead of the day letter. Entries with no sets and the note "Skipped" become `skipped: true`.
6. **Settings:** `lastBackup` is copied over.

## Starting estimates

Activation 1–5 per muscle. Rough estimates from how the exercises are usually described, meant to be adjusted.

| Exercise | Muscles (activation) |
| --- | --- |
| Hack squat | quads 5, glutes 3, adductors 2 |
| Leg press | quads 5, glutes 3, adductors 2 |
| Goblet squat | quads 4, glutes 3, adductors 2, abs 2 |
| Walking lunges | quads 4, glutes 4, adductors 2, hamstrings 2 |
| Bulgarian split squat | quads 4, glutes 4, adductors 2 |
| Bench press | chest 5, triceps 3, front-delts 3 |
| Incline dumbbell press | chest 4, front-delts 4, triceps 3 |
| Overhead press | front-delts 5, side-delts 3, triceps 3, traps 2 |
| Barbell row | upper-back 4, lats 4, rear-delts 3, biceps 3, lower-back 2 |
| Dumbbell row | lats 4, upper-back 4, rear-delts 3, biceps 3 |
| Seated cable row | upper-back 4, lats 4, rear-delts 3, biceps 3 |
| Pull-ups | lats 5, biceps 3, upper-back 3, grip 2 |
| Lat pulldown | lats 4, biceps 3, upper-back 3 |
| Romanian deadlift | hamstrings 5, glutes 4, lower-back 3, grip 2 |
| Deadlift | glutes 4, hamstrings 4, lower-back 4, grip 4, quads 3, upper-back 3, traps 3 |
| Trap bar deadlift | quads 4, glutes 4, grip 4, hamstrings 3, lower-back 3, traps 3 |
| Calf raises | calves 5 |
| Captain's chair knee raises | abs 4, hip-flexors 4 |
| Reverse crunch | abs 3, hip-flexors 2 |
| Lying leg raises | hip-flexors 5, abs 4 |
| Hanging knee raises (archived) | abs 4, hip-flexors 4, grip 3, forearms 2 |
| Plank | abs 3, obliques 2 |
| Side plank | obliques 4, abs 2 |
| Dead bug | abs 3, hip-flexors 2 |
| Pallof press | obliques 4, abs 3 |
| Ab wheel | abs 5, lats 2, hip-flexors 2 |
| Farmer's carry | grip 5, traps 4, forearms 4, obliques 3, abs 2 |

## Open questions

1. **Movement pattern**: add it now so alternatives must also share a pattern (fixes rows vs. pulldown), or start with muscles only?
2. **Threshold**: 0.85 gives the table above. Keep it, or tune after trying it?

## Code layout after the change

- `js/model.js`: pure functions with no screen or storage code (upgrade, up next, last time, default pick, summaries, backup checks). This is what the logic tests cover.
- `js/store.js`: reading and writing local storage, and the upgrade on load.
- `js/app.js`: the screens.
- `test/model.test.js`: run with `node --test`; no extra libraries.
