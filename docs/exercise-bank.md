# A bigger exercise bank

Status: **built.** The exercises are in `packages/core/src/catalogue.json`. What changed along the way:

- **Positions** were added next to joint strain, since the position often matters more than the load (`docs/exercise-scoring.md`).
- **"How it feels for you"** (works / hurts) on each exercise. One that hurts isn't suggested as an alternative.
- **The two agents** agreed almost completely: of 866 scores, 712 were the same and none differed by more than one. That says little about whether they're right, since they think alike; both underrated shoulder strain with a bar on the back. The main muscle also matched free-exercise-db for 89 of 90 exercises that could be compared.
- **Joints use the higher score** when the agents differed, muscles the lower.
- **Exercises known only by name from old history** get their pattern and muscles from the catalogue if they're in it.

## Goals

- From 27 exercises to about 134: 107 new ones, listed below.
- Every movement gets versions for **a full gym**, **a small gym** (dumbbells, a bench, a kettlebell, bands, perhaps an exercise ball or suspension straps) and, where possible, **no equipment**. That's what makes swapping a day while travelling possible later.
- New fields that program generation can filter on.
- Nothing you've changed yourself is overwritten.

## New fields

| Field | Values | Used for |
|---|---|---|
| `equipment` | list, everything that's needed: `barbell`, `rack`, `bench`, `dumbbells`, `kettlebell`, `cable`, `machine`, `trap-bar`, `pull-up-bar`, `dip-bars`, `bands`, `suspension`, `ball`, `ab-wheel`, `landmine`. Empty: nothing needed | "What can I do here?" |
| `joints` | how much each joint is strained, 1–3, in `shoulder`, `elbow`, `wrist`, `lower-back`, `hip`, `knee`, `ankle` | Working around pain |
| `unilateral` | yes/no | One side at a time; affects time and balance |
| `level` | 1–3: beginner, some experience, advanced | Fitting the program to the person |

**Why joints get a number.** ExerciseBank, the inspiration for this, only lists which joints are loaded. That isn't enough: many exercises load a joint, but far fewer strain it.

**One new pattern:** `rotation`, for woodchops and Russian twists. They don't fit any of the 13 we have.

## The new exercises

\* = our own addition; it isn't in free-exercise-db, or not clearly. The dataset is strong on gym exercises but thin on bodyweight legs, hips and core.

| Movement | Full gym | Small gym | No equipment |
|---|---|---|---|
| Squat | Back squat, Front squat, Smith machine squat | Dumbbell squat, Band squat | Bodyweight squat, Pistol squat\* |
| Lunge | – | Reverse lunges, Split squat, Step-ups | Bodyweight walking lunges, Bodyweight Bulgarian split squat\* |
| Hinge | Barbell hip thrust, Barbell glute bridge, Good morning, Sumo deadlift, Cable pull-through, Back extension, Nordic curl | Dumbbell Romanian deadlift, Single-leg Romanian deadlift, Kettlebell swing, Band good morning | Glute bridge, Single-leg glute bridge, Sliding leg curl |
| Horizontal push | Incline bench press, Close-grip bench press, Machine chest press, Cable chest press, Dips | Dumbbell bench press, Dumbbell floor press | Push-ups, Incline push-ups, Decline push-ups, Close-grip push-ups |
| Vertical push | Machine shoulder press, Landmine press | Dumbbell shoulder press, Arnold press, Band shoulder press | Pike push-ups\* |
| Horizontal pull | T-bar row, Machine row, Single-arm cable row, Inverted row | Chest-supported dumbbell row, Band row\*, Suspension row | Reverse snow angels\* |
| Vertical pull | Chin-ups, Assisted pull-ups, Neutral-grip pulldown, Single-arm pulldown | Band pulldown\* | – |
| Carry | – | Suitcase carry\*, Overhead carry\* | – |
| Trunk flexion | Cable crunch, Hanging leg raises, Decline sit-ups | – | Crunches, Bicycle crunches, V-ups |
| Anti-extension | – | Exercise ball rollout\* | Hollow hold\*, Bear hold\* |
| Anti-rotation | – | Band Pallof press\* | Bird dog\*, Plank shoulder taps\* |
| Anti-lateral flexion | – | – | Side plank with leg lift\*, Copenhagen plank\* |
| Rotation (new) | Cable woodchop | – | Russian twist |
| Isolation, legs | Leg extension, Lying leg curl, Seated leg curl, Standing machine calf raise, Seated calf raise, Hip adduction machine, Hip abduction machine, Cable glute kickback | – | Single-leg calf raise\* |
| Isolation, arms | Barbell curl, Cable curl, Preacher curl, Triceps pushdown, Cable overhead triceps extension, Skullcrusher, Bench dips | Dumbbell curl, Hammer curl, Dumbbell overhead triceps extension, Wrist curl, Reverse wrist curl | – |
| Isolation, shoulders, chest and back | Cable lateral raise, Reverse pec deck, Face pull, Cable fly, Pec deck, Straight-arm pulldown | Dumbbell lateral raise, Rear delt fly, Band pull-apart, Dumbbell fly, Dumbbell shrug, Band external rotation | – |

Known gap: there's no real way to train a vertical pull with nothing at all. A band or a bar to hang from solves it, which is good to know when packing.

Left out on purpose: Olympic lifts, strongman, stretching, cardio, and most of the near-duplicates (the dataset has over 30 kinds of curl).

## Where the values come from

From the dataset (public domain): the names, mostly simplified, and a first guess at equipment and level. Pattern, muscle scores, joints and one-side-at-a-time are ours. The dataset only has "primary" and "secondary" muscles, in 17 groups to our 20. It has one we lack, the hip abductors; the abduction machine is scored under glutes.

**Scoring with two agents:**

1. I write scoring rules: what each number means, with your current exercises as examples.
2. Two agents score all 107 new exercises separately, without seeing each other's answers. They also score some of the exercises already in the bank, without being told, so we see how well they match scores you already use.
3. Same pattern and scores at most 1 apart: settled by a fixed rule (the lower score for muscles, the higher for joints). Anything else goes on a list for you, with both answers and the dataset's.
4. You look through that list and spot-check a few that agreed.

Two agents that agree can still both be wrong, since they think alike. That's what steps 2 and 4 are for. The scores remain estimates that you can change in the app.

## Getting them into your app

The new exercises ship with the app as a **catalogue** with a version number, and your data remembers which version it has. When a newer catalogue arrives:

- **New exercises** are added. If you already have one with the same id, yours stays.
- **Exercises you already have** only get the new fields filled in. Name, muscles, notes and everything else are left alone.
- **Exercises you've deleted** don't come back; the 27 you started with count as already delivered.

Importing an older backup goes through the same steps. It's also how later additions reach the app, for example if you find more data. Because the data gets a new shape, export a backup before updating.

## Screens that need to cope with 134 exercises

- **Exercises:** a search field, and filters for movement and equipment, instead of one long dropdown.
- **Picking an exercise for a slot:** the same search.
- **Alternatives in Train:** the closest eight, with the rest behind "Show all". Otherwise some lists get very long.
- **Exercise form:** the new fields.

## Steps

1. Fields, catalogue and the update rules, with tests, for the 27 existing exercises.
2. Scoring rules, the two agents, your review.
3. The new exercises in the catalogue.
4. Search and filters.

Release after step 4 as one minor version, so the long lists never appear without search.

## Questions

1. Is anything missing from the list, or should anything go?
2. Is 1–3 per joint a good idea, and are the joints the right ones?
3. Fine to use two agents for the scoring?

## Added later

**Catalogue 2 (27 Dec): nine jumps,** for programs that support running and skiing. Existing users get them with the update. From easiest to hardest:

| Exercise | Level | Knee | Ankle | For |
|---|---|---|---|---|
| Pogo jumps | 1 | 1 | 2 | Springy ankles; the place to start |
| Box jumps | 1 | 2 | 2 | Power with a soft landing |
| Squat jumps | 1 | 3 | 2 | Power |
| Single-leg hops | 2 | 2 | 3 | Spring on one leg |
| Broad jumps | 2 | 3 | 2 | Power forwards |
| Split squat jumps | 2 | 3 | 2 | Power in a running stance |
| Skater jumps | 2 | 3 | 3 | Sideways, one leg; close to skate skiing |
| Bounding | 3 | 3 | 3 | Running with long leaps, in metres |
| Drop jumps | 3 | 3 | 3 | Hardest landing |

They have a movement type of their own (`jump`) and the position `jumping`, which can be avoided under Limits when a knee, ankle, hip or the lower back hurts.
