# Muscle map

Status: **built** as reviewed; the button is on the Program tab only. First sketch: `docs/muscle-map-sketch.svg`, drawn from the starting programs with the scoring below.

## What it is

A body, front and back, where each muscle is coloured by how much it's worked. It shows in two places:

- **A program:** what it targets, from its planned exercises and sets.
- **The finish summary:** what you actually did. Skipped exercises and sets you didn't do don't count, and a swapped exercise counts as the one you did.

## Scoring

Each muscle gets **sets × activation ÷ 5**, added up over the exercises. A set of an exercise that works a muscle as hard as possible (5) counts as 1; activation 2 counts as 0.4. So the number reads as "hard sets".

Example, quads in Squat focus: hack squat 4 × 5/5 + walking lunges 3 × 4/5 = **6.4**.

- Weight and reps don't count. They'd need to be compared with your own strength to mean anything.
- Done sets come from `doneSets()`, the same rule as the summary's set count.
- Exercises without muscles in the bank are listed under the map, so it never quietly leaves something out.

## Colours

Six steps on a **fixed scale**: none, under 2, 2–3, 3–4, 4–5, 5 or more. A short workout looks lighter than a full one, and programs can be compared. The steps are set from three example programs, whose top muscles score 5.4 to 6.4.

- The colours become tokens in `base.css`, with their own dark versions.
- Colour isn't the only way to read it: "Mainly: Quads, Glutes, Abs, Chest" is shown as text (muscles at 3 or more, five at most), and tapping a muscle, or its name, shows its name, its score and the exercises behind it.

## The drawing

Our own SVG: one half of the body, mirrored. All 20 muscles in the bank have a place. Grip is shown on the hands. Muscles seen from both sides (traps, side delts, forearms, grip, calves) are drawn on both.

## In the code

A new slice, `apps/web/src/features/muscles/`, used by Train and Programs through its `index.ts`:

| File | Role |
|---|---|
| `@trana/core/muscle-load` | Rules: scores for a program or a session, exercises behind a muscle. Shared, because program generation uses them too |
| `load.ts` | Rules: colour steps and the "Mainly" line |
| `body.ts` | The drawing: outline and one path per muscle, front and back |
| `MuscleMap.tsx` | The component: takes scores, shows both views |
| `muscles.css` | Layout |

Tests: the scoring; that every muscle in the bank has a path; that the summary's map follows skips, swaps and missing sets.

The scoring is also what program generation needs later, to check that a suggested program matches the goal. That's a reason to keep `load.ts` free of anything to do with the screen.

## Where to open it

- **Program tab → Programs:** a "Show muscles" button under the program's name folds the map out. It follows the draft, so it changes as you add, remove or swap exercises, before you save.
- **Finish summary:** shown straight away under the summary line.

## A whole week

The scale above is for one workout. A week adds up to so much more that nearly everything would be darkest, so a suggestion for a week uses its own: under 4, 4–7, 7–10, 10–13, and 13 hard sets or more (28 Dec).
