# Data model (version 2): design

Status: **draft for review**. No code changes until this is agreed.

## Why change

In version 1 an exercise is identified by its position in the program (`a1` = first exercise on Day A). Renaming and replacing look the same, the same exercise on two days has two unrelated histories, and a slot like "Deadlift or trap bar deadlift" can't say which one was done.

Version 2 separates three things:

| Concept | What it is | Changes when… |
| --- | --- | --- |
| **Exercise** | A real movement, e.g. *Hack squat*. Lives in a library. | You rename it or edit its notes. |
| **Slot** | A place in a program day with a prescription (sets, reps, rest) and the exercises allowed there. | You edit the program. |
| **Entry** | What you actually did in a session: which exercise, which slot, and the sets. | You log a workout. |

History and "last time" follow the **exercise**, wherever and whenever it was done.

## Stored data

Everything lives under one key in local storage (`gymlog`), with a schema number so the app can upgrade older data.

```jsonc
{
  "schema": 2,
  "exercises": { "hack-squat": { /* Exercise */ }, … },
  "programs":  { "full-body-3": { /* Program */ } },
  "activeProgram": "full-body-3",
  "sessions":  { "2026-12-17_A": { /* Session */ }, … },
  "settings":  { "lastBackup": 1797600000000 }
}
```

### Exercise

```jsonc
{
  "id": "hack-squat",          // stable, never reused; renaming does not change it
  "name": "Hack squat",
  "measure": "reps",           // "reps" | "time" (seconds) | "distance" (metres)
  "weighted": true,            // whether a weight is logged
  "load": "total",             // "total" | "per-hand" (dumbbells, farmer's carry)
  "harder": ["lying-leg-raise"],  // optional: progressions, easier → harder
  "notes": "",                 // optional: cues, setup
  "archived": false            // hidden from pickers, kept for history
}
```

- **Ids** are readable slugs made from the name when the exercise is created (`trap-bar-deadlift`), with `-2`, `-3` added on a clash. They are easier to read in backups and for an LLM than random ids.
- **Progressions** belong to the exercise, not the program: "reverse crunch → lying leg raise" holds in any program. `harder` lists the next steps up. Easier steps are found by reading it backwards.

### Program, day and slot

```jsonc
{
  "id": "full-body-3",
  "name": "Full body, 3 days",
  "days": [
    {
      "id": "A",
      "name": "Squat focus",
      "slots": [
        {
          "id": "a1",                    // stable within the program
          "exercise": "hack-squat",      // the default choice
          "alternatives": ["goblet-squat"],  // also allowed here, picked from a dropdown
          "sets": 4,
          "reps": "6–8",                 // free text: "8", "10 per leg", "45 s", "30–40 m"
          "rest": "2–3 min",             // free text; the timer reads the first number
          "hint": ""                     // optional free text, e.g. "progress to lying leg raises when 3 × 12 is easy"
        }
      ]
    }
  ]
}
```

- How a slot is measured (reps, time, distance, weight) comes from its exercise, so switching to an alternative switches the inputs too.
- **One program is active.** The structure allows several (e.g. a holiday program), but the app shows only the active one for now.
- Days stay an ordered list, so "Up next" is still "the day after the last one done".

### Session and entry

```jsonc
{
  "id": "2026-12-17_A",
  "date": "2026-12-17",
  "program": "full-body-3",
  "day": "A",
  "entries": [
    {
      "slot": "a1",              // null for an exercise added on the spot (later)
      "exercise": "hack-squat",
      "name": "Hack squat",      // the name on the day, kept for history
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
- **Default pick** in a slot: the exercise done in that slot last time, if it's still allowed there, else the slot's default. (You don't have to re-pick trap bar every week.)
- **Renaming** an exercise changes the library entry; past entries keep their own `name`.
- **Replacing** the exercise in a slot points it at another exercise. Its history starts fresh, and the old exercise keeps its own history.
- **Removing** an exercise from every program archives it instead of deleting it if any session uses it.
- **History** shows entries in the order done, using each entry's own name and the exercise's measure for units.

## Upgrading version 1 data

Runs automatically on load (and when importing a version 1 backup). The old data is kept under `gymlog.v1` until the next successful backup export.

1. Build the library from the current program, plus every distinct name found in past session entries.
2. Turn each program exercise into a slot with the same id (`a1`…), pointing at its library exercise.
3. Map each past entry to an exercise **by slot and name**. Entries whose name differs from today's (e.g. "Hanging knee raises" under `a5`) get their own, archived exercise.
4. Entries with no sets and the note "Skipped" become `skipped: true`.
5. Copy `lastBackup` into settings.

## Open questions

1. **"X or Y" exercises.** Proposal: split them into two exercises, one as the slot's default and one as an alternative. Past logs need one of the two. The numbers suggest:
   - *Pull-ups or lat pulldown* at 40–45 kg → **lat pulldown**
   - *Leg press or goblet squat* at 16–18 kg → **goblet squat**
   - *Barbell or dumbbell row* at 40–50 kg (one note says "Barbell") → **barbell row**
   - *Deadlift or trap bar deadlift* at 70–75 kg → can't tell: **deadlift or trap bar?**
   - *Captain's chair knee raises or reverse crunch* → nothing logged yet

   Are these right, and which was the deadlift?
2. **Per-hand weights.** Farmer's carry, dumbbell presses, goblet squat and calf raises: is the logged weight per hand or total? The proposal records it per exercise (`load`), and the app labels the input "kg per hand" where needed.
3. **Progressions**: is a `harder` list on the exercise enough to start with, plus the free-text `hint` on the slot?
4. **Several programs**: keep the structure ready but the app single-program for now?

## Code layout after the change

- `js/model.js`: pure functions with no screen or storage code (upgrade, next day, last time, default pick, summaries, backup checks). This is what the logic tests cover.
- `js/store.js`: reading and writing local storage, and the upgrade on load.
- `js/app.js`: the screens.
- `test/model.test.js`: run with `node --test`; no extra libraries.
