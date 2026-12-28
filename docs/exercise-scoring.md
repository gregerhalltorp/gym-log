# Scoring exercises

The rules behind the numbers in the exercise bank, so exercises added later are scored the same way. Scores describe the exercise done with good form, at a weight that makes the last reps hard. They're estimates and can be changed in the app. They describe the exercise for anyone: what bothers one particular person goes in that person's own data, never here.

## Muscles: activation 1–5

| Score | Meaning |
|---|---|
| 5 | What the exercise is for. A set to near failure ends because this muscle gives out |
| 4 | Works nearly as hard; the exercise is a good way to train it |
| 3 | Clearly works, gets some training from it, but isn't the reason to do it |
| 2 | Helps or stabilises noticeably |
| 1 | Barely; normally leave it out |

- List 1 to 7 muscles, only those at 2 or more. When unsure between two scores, pick the lower.
- Most exercises have no more than three muscles at 4 or 5. Many have no 5 at all: an easy exercise (glute bridge without weight, plank) tops out at 3 or 4, since it's hard to push the muscle near its limit.
- Jumps get at most 3: they train speed and spring, and are stopped long before a muscle gives out.
- Muscles: `chest`, `front-delts`, `side-delts`, `rear-delts`, `triceps`, `biceps`, `forearms`, `grip`, `lats`, `upper-back`, `traps`, `lower-back`, `abs`, `obliques`, `hip-flexors`, `glutes` (hip abduction counts here), `quads`, `hamstrings`, `adductors`, `calves`.
- `traps` is the upper part; the middle and lower parts count as `upper-back`. `grip` is holding on; `forearms` is bending the wrist or gripping hard for long.

## Joints: strain 1–3

How much the exercise asks of a joint, for someone with a sore one. Leave a joint out if it's hardly involved.

| Score | Meaning |
|---|---|
| 1 | Moves or carries some load; rarely a problem |
| 2 | Real load through a comfortable range |
| 3 | Heavy load, or load at the end of the range, where a sore joint complains first |

- Joints: `shoulder`, `elbow`, `wrist`, `lower-back`, `hip`, `knee`, `ankle`.
- For shoulders, pushing overhead or hanging from a bar is 3, and so is holding a bar on the back or pulling the arms far back. Pressing or rowing in front of the body, and pulling down to the chest, are normally 2.
- When unsure between two joint scores, pick the higher.

## Positions

Strain says *how much*, positions say *how*. A sore joint often tolerates a heavy load but not a certain position, so these are listed whatever the load:

| Position | Meaning |
|---|---|
| `hanging` | Body weight hanging from straight arms |
| `arms-overhead` | Arms above the head |
| `arms-back` | Arms turned back (a bar on the back) or pulled behind the body (dips, flies) |
| `wrists-bent-back` | Weight on bent wrists |
| `bent-forward` | Upper body leaning forward with a load |
| `back-rounding` | The lower back bends again and again |
| `twisting` | The trunk turns against resistance |
| `deep-knee-bend` | Knees bent to about 90° or more under load |
| `kneeling` | Weight on the knees |
| `jumping` | Leaving the ground and landing |
| `held-still` | Held in one position instead of moving |

## Movement pattern

One of `squat`, `lunge`, `hinge`, `horizontal-push`, `vertical-push`, `horizontal-pull`, `vertical-pull`, `carry`, `trunk-flexion`, `anti-extension`, `anti-rotation`, `anti-lateral-flexion`, `rotation`, `jump`, `isolation`.

- `lunge` is any split stance or one-leg squat with a step. A one-leg squat without support (pistol) is `squat`.
- `jump` is anything that leaves the ground, on one leg or two. Landing counts for the joints: knees and ankles are normally 3, and 2 when the landing is soft or low.
- `isolation` is movement in mainly one joint for one muscle group, whatever the body part.

## Other fields

- **equipment:** everything needed, from `barbell`, `rack`, `bench`, `dumbbells`, `kettlebell`, `cable`, `machine`, `trap-bar`, `pull-up-bar`, `dip-bars`, `bands`, `suspension`, `ball`, `ab-wheel`, `landmine`. Empty if nothing is needed, or only a floor, wall, chair, step or sturdy box. An EZ bar counts as `barbell`. `rack` when the bar must start at shoulder or bench height.
- **unilateral:** true when one arm or leg does the work at a time (including alternating).
- **level:** 1 a beginner can do it safely after a short introduction; 2 needs some practice or strength; 3 needs good technique or considerable strength.
- **measure:** `reps`, `time` (held positions) or `distance` (carries).
- **weighted:** true when you'd normally write down a weight.
- **load:** `per-hand` when there's a weight in each hand or you write down the weight of one of two, otherwise `total`. One dumbbell or kettlebell used by one arm at a time is `per-hand`; one held in both hands is `total`.

## Examples

```json
{ "id": "hack-squat", "pattern": "squat", "muscles": { "quads": 5, "glutes": 3, "adductors": 2 }, "joints": { "knee": 3, "hip": 2, "lower-back": 1, "ankle": 2 }, "equipment": ["machine"], "unilateral": false, "level": 1, "measure": "reps", "weighted": true, "load": "total" }
{ "id": "barbell-row", "pattern": "horizontal-pull", "muscles": { "upper-back": 4, "lats": 4, "rear-delts": 3, "biceps": 3, "lower-back": 2 }, "joints": { "shoulder": 2, "elbow": 1, "lower-back": 3 }, "equipment": ["barbell"], "unilateral": false, "level": 2, "measure": "reps", "weighted": true, "load": "total" }
{ "id": "deadlift", "pattern": "hinge", "muscles": { "glutes": 4, "hamstrings": 4, "lower-back": 4, "grip": 4, "quads": 3, "upper-back": 3, "traps": 3 }, "joints": { "lower-back": 3, "hip": 2, "knee": 2, "shoulder": 1 }, "equipment": ["barbell"], "unilateral": false, "level": 3, "measure": "reps", "weighted": true, "load": "total" }
{ "id": "farmers-carry", "pattern": "carry", "muscles": { "grip": 5, "traps": 4, "forearms": 4, "obliques": 3, "abs": 2 }, "joints": { "shoulder": 1, "lower-back": 2, "wrist": 1 }, "equipment": ["dumbbells"], "unilateral": false, "level": 1, "measure": "distance", "weighted": true, "load": "per-hand" }
{ "id": "plank", "pattern": "anti-extension", "muscles": { "abs": 3, "obliques": 2 }, "joints": { "shoulder": 1, "lower-back": 1 }, "equipment": [], "unilateral": false, "level": 1, "measure": "time", "weighted": false, "load": "total" }
```
