# Data model (version 2): design

Status: **draft for review, round 2**. No code changes until this is agreed.

## Why change

In version 1 an exercise is identified by its position in the program (`a1` = first exercise on Day A). Renaming and replacing look the same, the same exercise on two days has two unrelated histories, and a slot like "Deadlift or trap bar deadlift" can't say which one was done. The three days are also locked into one fixed program.

Version 2 is built from four things:

| Concept | What it is | Example |
| --- | --- | --- |
| **Exercise** | A real movement in the exercise bank, with the muscles it works. | *Hack squat* |
| **Program** | One workout: an ordered list of slots. What used to be a "day". You can have any number, and do any of them on any day. | *Squat focus* (old Day A) |
| **Slot** | A place in a program with a prescription (sets, reps, rest), a default exercise and alternatives. | 4 × 6–8, hack squat or goblet squat |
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
- **Activation** is a score from 1 (barely works it) to 5 (works it very hard) per muscle. Exercises that work the same muscle can then be ranked from softer to harder. Example: reverse crunch (abs 3), hanging knee raises (abs 4), lying leg raises (abs 4–5). That ranking is how progression works: the app (or later an LLM) can suggest the next harder or softer exercise for a slot.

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
      "exercise": "hack-squat",          // the default choice
      "alternatives": ["goblet-squat"],  // also allowed here, picked from a dropdown
      "sets": 4,
      "reps": "6–8",                     // free text: "8", "10 per leg", "45 s", "30–40 m"
      "rest": "2–3 min",                 // free text; the timer reads the first number
      "hint": ""                         // optional free text, e.g. "move up when 3 × 12 is easy"
    }
  ],
  "archived": false
}
```

- How a slot is logged (reps, time, distance, weight, per hand) comes from the picked exercise, so switching to an alternative switches the inputs too.
- **Up next** is the active program done least recently. With three programs done in turn this gives the same rotation as today, and it keeps working with any number of programs or an irregular order.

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
- **Default pick** in a slot: the exercise done in that slot last time, if it's still allowed there, else the slot's default. You don't have to re-pick goblet squat every week.
- **Renaming** an exercise changes the bank entry; past entries keep their own name.
- **Replacing** the exercise in a slot points it at another exercise. Its history starts fresh, and the old exercise keeps its history.
- **Removing** an exercise or program that sessions refer to archives it instead of deleting it.
- **History** shows entries in the order done, using each entry's own name and the exercise's measure for units.

## Upgrading version 1 data

Runs automatically on load, and when importing a version 1 backup. The old data is kept under `gymlog.v1` until the next successful backup export.

1. **Programs:** Day A, B and C become the programs *Squat focus*, *Hinge focus* and *Strength and carries*. Slot ids become `s1`, `s2`… in their current order.
2. **Exercises:** split the "X or Y" exercises into two, default first:

   | Version 1 | Default | Alternative | Past logs go to |
   | --- | --- | --- | --- |
   | Pull-ups or lat pulldown | Pull-ups | Lat pulldown | Lat pulldown |
   | Leg press or goblet squat | Leg press | Goblet squat | Goblet squat |
   | Barbell or dumbbell row | Barbell row | Dumbbell row | Barbell row |
   | Deadlift or trap bar deadlift | Deadlift | Trap bar deadlift | Deadlift |
   | Captain's chair knee raises or reverse crunch | Captain's chair knee raises | Reverse crunch | (none logged) |

   Every other exercise maps one to one. Past entries whose name differs from today's (e.g. "Hanging knee raises") get their own, archived exercise.
3. **Per hand:** incline dumbbell press, goblet squat, calf raises, farmer's carry, dumbbell row, walking lunges and Bulgarian split squat are set to `per-hand`.
4. **Muscles:** each exercise gets its main muscles and starting activation scores, marked as estimates to adjust.
5. **Sessions:** get the program id instead of the day letter. Entries with no sets and the note "Skipped" become `skipped: true`.
6. **Settings:** `lastBackup` is copied over.

## Open questions

1. **Lunges and split squats**: per hand like the others? (Assumed yes above.)
2. **Activation scale**: is 1–5 per muscle fine-grained enough?
3. **Muscle list**: anything to add or merge?
4. **Starting scores**: should I fill in estimated muscles and activation for the current exercises, to adjust later, or start them empty?

## Code layout after the change

- `js/model.js`: pure functions with no screen or storage code (upgrade, up next, last time, default pick, summaries, backup checks). This is what the logic tests cover.
- `js/store.js`: reading and writing local storage, and the upgrade on load.
- `js/app.js`: the screens.
- `test/model.test.js`: run with `node --test`; no extra libraries.
