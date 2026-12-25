# Exercise scores: review

Status: **for review.** The proposed values are in `docs/exercise-scores.json`; nothing is in the app yet. Rules: `docs/exercise-scoring.md`.

## How it went

- Two agents scored all 134 exercises separately. Of 866 muscle and joint scores, 712 were the same, 154 were one apart and none differed by more.
- **That agreement proves less than it seems.** The agents think alike, and both missed the same thing: they gave back squats and front squats almost no shoulder strain.
- **Against a source that doesn't think like them** (free-exercise-db), the main muscle matched for 89 of the 90 exercises that could be paired up. The odd one out is sumo deadlift: hamstrings there, glutes and quads here.
- **Hidden test:** on the 22 exercises already in the bank, both agents' muscle scores were mostly the same or one higher. Your existing muscle scores are kept, so the new exercises are scored slightly more generously, mostly in small helper muscles.

## Changed from the plan

Where the agents were one apart, the plan said to take the lower score. That's kept for muscles. For **joints the higher one** is used, since the score is there to protect a sore joint.

## Settled by Claude, say if you disagree

| Exercise | The agents | Used |
|---|---|---|
| Back squat, front squat, good morning | Shoulder 1–2 | **Shoulder 3**: the bar's position twists the shoulder, and you stopped two of them for that reason |
| Bench press, incline bench press | Shoulder 3 | **Shoulder 2**, as the rules say for pressing in front of the body |
| Dips | Both: vertical push | Horizontal push: works the chest, not the shoulders as a press does |
| Bench dips, face pull | Vertical push, horizontal pull | Isolation |
| Bicycle crunches | Rotation / trunk flexion | Trunk flexion |
| Nordic curl, sliding leg curl | Both: isolation | Isolation, so they become alternatives to the leg curl machines instead of deadlifts |
| Pallof press (cable and band), woodchop | One side at a time: no / yes | Yes |
| Russian twist | Without / with weight | Without, so it works anywhere |
| Assisted pull-ups | Both: log the weight | No weight: more help means an easier set, so it would count backwards in "kg lifted" |
| Standing dumbbell presses, step-ups, decline push-ups | Bench: no / yes | No bench needed |
| Pulldowns | Cable / machine | Cable |

## For you to check

**1. Shoulders.** Only you know this one. With "nothing above 2 for shoulders", these would be ruled out:

Overhead press, Pull-ups, Lat pulldown, Hanging knee raises, Ab wheel, Back squat, Front squat, Good morning, Dips, Machine shoulder press, Dumbbell shoulder press, Arnold press, Band shoulder press, Pike push-ups, Chin-ups, Assisted pull-ups, Overhead carry, Hanging leg raises, Cable overhead triceps extension, Bench dips, Dumbbell overhead triceps extension, Dumbbell fly.

**2. A spot check.** Read through a few exercises you know well in the table below.

## All new exercises

| Exercise | Muscles | Joints | Equipment | Level |
|---|---|---|---|---|
| Back squat | quads 5, glutes 4, adductors 3, lower-back 3, abs 2 | knee 3, lower-back 3, shoulder 3, hip 2, ankle 2 | barbell, rack | 3 |
| Front squat | quads 5, glutes 3, upper-back 3, abs 2, lower-back 2, adductors 2 | knee 3, wrist 3, shoulder 3, hip 2, lower-back 2, ankle 2 | barbell, rack | 3 |
| Smith machine squat | quads 5, glutes 4, adductors 3 | knee 3, hip 2, lower-back 2, ankle 2, shoulder 2 | machine | 1 |
| Dumbbell squat | quads 4, glutes 3, grip 3, adductors 2, lower-back 2 | knee 2, hip 2, lower-back 2, ankle 2 | dumbbells | 1 |
| Band squat | quads 3, glutes 3, adductors 2 | knee 2, hip 1, ankle 1, lower-back 1 | bands | 1 |
| Bodyweight squat | quads 3, glutes 2 | knee 2, hip 1, ankle 1 | none | 1 |
| Pistol squat | quads 5, glutes 4, adductors 2, hip-flexors 2, abs 2 | knee 3, ankle 3, hip 2, lower-back 1 | none | 3 |
| Reverse lunges | quads 4, glutes 4, hamstrings 2, adductors 2, grip 2 | knee 2, hip 2, ankle 1, lower-back 1 | dumbbells | 1 |
| Split squat | quads 4, glutes 4, adductors 2, grip 2 | knee 2, hip 2, ankle 1, lower-back 1 | dumbbells | 1 |
| Step-ups | quads 4, glutes 4, adductors 2, hamstrings 2 | knee 2, hip 2, ankle 1, lower-back 1 | dumbbells | 1 |
| Bodyweight walking lunges | quads 3, glutes 3, adductors 2 | knee 2, hip 1, ankle 1 | none | 1 |
| Bodyweight Bulgarian split squat | quads 4, glutes 3, adductors 2 | knee 2, hip 2, ankle 1 | bench | 2 |
| Barbell hip thrust | glutes 5, hamstrings 3, quads 2, adductors 2 | hip 2, lower-back 2, knee 1 | barbell, bench | 2 |
| Barbell glute bridge | glutes 5, hamstrings 2 | hip 2, lower-back 2, knee 1 | barbell | 1 |
| Good morning | hamstrings 4, lower-back 4, glutes 3, adductors 2 | lower-back 3, shoulder 3, hip 2, knee 1 | barbell, rack | 3 |
| Sumo deadlift | glutes 4, quads 4, grip 4, adductors 3, hamstrings 3, lower-back 3, traps 3 | lower-back 3, hip 3, knee 2, shoulder 1 | barbell | 3 |
| Cable pull-through | glutes 4, hamstrings 3, lower-back 2 | hip 2, lower-back 2, knee 1 | cable | 1 |
| Back extension | lower-back 4, glutes 4, hamstrings 3 | lower-back 2, hip 1, knee 1 | machine | 1 |
| Nordic curl | hamstrings 5, glutes 2, calves 2 | knee 3, hip 1, lower-back 1 | none | 3 |
| Dumbbell Romanian deadlift | hamstrings 4, glutes 4, lower-back 3, grip 3 | lower-back 2, hip 2, knee 1, shoulder 1 | dumbbells | 1 |
| Single-leg Romanian deadlift | hamstrings 4, glutes 4, lower-back 2, adductors 2, grip 2 | hip 2, lower-back 2, knee 1, ankle 1 | dumbbells | 2 |
| Kettlebell swing | glutes 4, hamstrings 4, lower-back 3, grip 3, abs 2 | lower-back 3, hip 2, shoulder 1, knee 1 | kettlebell | 2 |
| Band good morning | hamstrings 3, glutes 3, lower-back 2 | lower-back 2, hip 1 | bands | 1 |
| Glute bridge | glutes 3, hamstrings 2 | hip 1, lower-back 1, knee 1 | none | 1 |
| Single-leg glute bridge | glutes 4, hamstrings 3 | hip 1, lower-back 1, knee 1 | none | 1 |
| Sliding leg curl | hamstrings 4, glutes 3 | knee 2, hip 1, lower-back 1 | none | 2 |
| Incline bench press | chest 4, front-delts 4, triceps 3 | shoulder 2, elbow 2, wrist 2 | barbell, rack, bench | 2 |
| Close-grip bench press | triceps 5, chest 4, front-delts 3 | elbow 3, shoulder 2, wrist 2 | barbell, rack, bench | 2 |
| Machine chest press | chest 5, triceps 3, front-delts 3 | shoulder 2, elbow 2, wrist 1 | machine | 1 |
| Cable chest press | chest 4, triceps 3, front-delts 3, abs 2 | shoulder 2, elbow 1, wrist 1 | cable | 1 |
| Dips | chest 4, triceps 4, front-delts 3 | shoulder 3, elbow 3, wrist 2 | dip-bars | 2 |
| Dumbbell bench press | chest 5, triceps 3, front-delts 3 | shoulder 2, elbow 2, wrist 1 | dumbbells, bench | 1 |
| Dumbbell floor press | chest 4, triceps 4, front-delts 3 | elbow 2, shoulder 1, wrist 1 | dumbbells | 1 |
| Push-ups | chest 4, triceps 4, front-delts 3, abs 2 | shoulder 2, elbow 2, wrist 2 | none | 1 |
| Incline push-ups | chest 3, triceps 3, front-delts 2 | shoulder 1, elbow 1, wrist 1 | none | 1 |
| Decline push-ups | chest 4, front-delts 4, triceps 4, abs 2 | shoulder 2, elbow 2, wrist 2 | none | 2 |
| Close-grip push-ups | triceps 4, chest 4, front-delts 3, abs 2 | wrist 3, shoulder 2, elbow 2 | none | 2 |
| Machine shoulder press | front-delts 5, triceps 4, side-delts 3 | shoulder 3, elbow 2, wrist 1 | machine | 1 |
| Landmine press | front-delts 4, triceps 3, chest 3, upper-back 2, obliques 2 | shoulder 2, elbow 1, wrist 1, lower-back 1 | barbell, landmine | 1 |
| Dumbbell shoulder press | front-delts 5, side-delts 3, triceps 3 | shoulder 3, elbow 2, wrist 1, lower-back 1 | dumbbells | 1 |
| Arnold press | front-delts 5, side-delts 3, triceps 3 | shoulder 3, elbow 2, wrist 1, lower-back 1 | dumbbells | 2 |
| Band shoulder press | front-delts 4, side-delts 3, triceps 3 | shoulder 3, elbow 1, wrist 1 | bands | 1 |
| Pike push-ups | front-delts 4, triceps 4, side-delts 2, chest 2, upper-back 2 | shoulder 3, wrist 3, elbow 2 | none | 2 |
| T-bar row | upper-back 4, lats 4, rear-delts 3, biceps 3, lower-back 2, grip 2 | lower-back 3, shoulder 2, elbow 1 | barbell, landmine | 2 |
| Machine row | upper-back 4, lats 4, rear-delts 3, biceps 3 | shoulder 2, elbow 1 | machine | 1 |
| Single-arm cable row | lats 4, upper-back 4, rear-delts 3, biceps 3, obliques 2 | shoulder 2, elbow 1, lower-back 1 | cable | 1 |
| Inverted row | upper-back 4, lats 3, rear-delts 3, biceps 3, grip 2, abs 2 | shoulder 2, elbow 1, wrist 1 | barbell, rack | 1 |
| Chest-supported dumbbell row | upper-back 5, lats 4, rear-delts 3, biceps 3, grip 2 | shoulder 2, elbow 1 | dumbbells, bench | 1 |
| Band row | upper-back 3, lats 3, rear-delts 2, biceps 2 | shoulder 1, elbow 1 | bands | 1 |
| Suspension row | upper-back 4, lats 3, rear-delts 3, biceps 3, abs 2, grip 2 | shoulder 2, elbow 1 | suspension | 1 |
| Reverse snow angels | upper-back 3, rear-delts 3, lower-back 2 | shoulder 2, lower-back 1 | none | 1 |
| Chin-ups | lats 5, biceps 4, upper-back 3, grip 3, abs 2 | shoulder 3, elbow 3, wrist 2 | pull-up-bar | 2 |
| Assisted pull-ups | lats 4, biceps 3, upper-back 3, grip 2 | shoulder 3, elbow 2, wrist 1 | machine | 1 |
| Neutral-grip pulldown | lats 5, upper-back 3, biceps 3, grip 2 | shoulder 2, elbow 1 | cable | 1 |
| Single-arm pulldown | lats 5, upper-back 3, biceps 3 | shoulder 2, elbow 1 | cable | 1 |
| Band pulldown | lats 3, upper-back 3, biceps 2 | shoulder 2, elbow 1 | bands | 1 |
| Suitcase carry | obliques 4, grip 4, forearms 3, traps 3, abs 2, glutes 2 | lower-back 2, shoulder 1, wrist 1 | dumbbells | 1 |
| Overhead carry | side-delts 3, front-delts 3, traps 3, obliques 3, abs 2, triceps 2, upper-back 2 | shoulder 3, wrist 2, lower-back 2, elbow 1 | dumbbells | 2 |
| Cable crunch | abs 5, obliques 2 | lower-back 2 | cable | 1 |
| Hanging leg raises | abs 5, hip-flexors 4, grip 3, obliques 3 | shoulder 3, lower-back 2, hip 2, elbow 1 | pull-up-bar | 3 |
| Decline sit-ups | abs 4, hip-flexors 4, obliques 2 | lower-back 2, hip 1 | bench | 2 |
| Crunches | abs 4, obliques 2 | lower-back 1 | none | 1 |
| Bicycle crunches | abs 4, obliques 4, hip-flexors 2 | lower-back 2, hip 1 | none | 1 |
| V-ups | abs 4, hip-flexors 4, obliques 2 | lower-back 2, hip 2 | none | 2 |
| Exercise ball rollout | abs 4, obliques 2, lats 2 | lower-back 2, shoulder 2 | ball | 2 |
| Hollow hold | abs 4, hip-flexors 3, obliques 2 | lower-back 2, shoulder 1, hip 1 | none | 2 |
| Bear hold | abs 3, quads 2, obliques 2, front-delts 2 | wrist 2, shoulder 1, knee 1 | none | 1 |
| Band Pallof press | obliques 3, abs 2 | shoulder 1, lower-back 1 | bands | 1 |
| Bird dog | lower-back 2, glutes 2, abs 2, obliques 2 | shoulder 1, wrist 1, lower-back 1, hip 1 | none | 1 |
| Plank shoulder taps | abs 3, obliques 3, front-delts 2 | shoulder 2, wrist 2, lower-back 1 | none | 1 |
| Side plank with leg lift | obliques 4, glutes 4, abs 2 | shoulder 2, lower-back 1, hip 1 | none | 2 |
| Copenhagen plank | adductors 5, obliques 3, abs 2 | hip 2, knee 2, shoulder 2, lower-back 1 | bench | 3 |
| Cable woodchop | obliques 4, abs 3, front-delts 2 | lower-back 2, shoulder 2 | cable | 1 |
| Russian twist | obliques 4, abs 3, hip-flexors 2 | lower-back 2, hip 1 | none | 1 |
| Leg extension | quads 5 | knee 3 | machine | 1 |
| Lying leg curl | hamstrings 5, calves 2 | knee 2, lower-back 1 | machine | 1 |
| Seated leg curl | hamstrings 5, calves 2 | knee 2 | machine | 1 |
| Standing machine calf raise | calves 5 | ankle 2, lower-back 1, shoulder 1 | machine | 1 |
| Seated calf raise | calves 5 | ankle 2, knee 1 | machine | 1 |
| Hip adduction machine | adductors 5 | hip 2, knee 1 | machine | 1 |
| Hip abduction machine | glutes 5 | hip 2, knee 1 | machine | 1 |
| Cable glute kickback | glutes 4, hamstrings 2 | hip 1, lower-back 1 | cable | 1 |
| Single-leg calf raise | calves 5 | ankle 2 | none | 1 |
| Barbell curl | biceps 5, forearms 3, grip 2 | elbow 2, wrist 2, shoulder 1 | barbell | 1 |
| Cable curl | biceps 5, forearms 2 | elbow 2, wrist 1 | cable | 1 |
| Preacher curl | biceps 5, forearms 2 | elbow 3, wrist 2 | barbell, bench | 1 |
| Triceps pushdown | triceps 5 | elbow 2, wrist 1 | cable | 1 |
| Cable overhead triceps extension | triceps 5 | elbow 3, shoulder 3, wrist 1 | cable | 1 |
| Skullcrusher | triceps 5 | elbow 3, wrist 2, shoulder 1 | barbell, bench | 2 |
| Bench dips | triceps 4, front-delts 3, chest 2 | shoulder 3, wrist 3, elbow 2 | bench | 1 |
| Dumbbell curl | biceps 5, forearms 2 | elbow 2, wrist 1 | dumbbells | 1 |
| Hammer curl | biceps 4, forearms 4, grip 2 | elbow 2, wrist 1 | dumbbells | 1 |
| Dumbbell overhead triceps extension | triceps 5 | elbow 3, shoulder 3, wrist 1 | dumbbells | 1 |
| Wrist curl | forearms 5, grip 3 | wrist 3, elbow 1 | dumbbells | 1 |
| Reverse wrist curl | forearms 5, grip 2 | wrist 3, elbow 2 | dumbbells | 1 |
| Cable lateral raise | side-delts 5, traps 2, front-delts 2 | shoulder 2 | cable | 1 |
| Reverse pec deck | rear-delts 5, upper-back 3 | shoulder 2 | machine | 1 |
| Face pull | rear-delts 4, upper-back 4, biceps 2, side-delts 2 | shoulder 2, elbow 1 | cable | 1 |
| Cable fly | chest 5, front-delts 2 | shoulder 2, elbow 1 | cable | 1 |
| Pec deck | chest 5, front-delts 2 | shoulder 2, elbow 1 | machine | 1 |
| Straight-arm pulldown | lats 4, triceps 2, rear-delts 2, abs 2 | shoulder 2, elbow 1 | cable | 1 |
| Dumbbell lateral raise | side-delts 5, traps 2, front-delts 2 | shoulder 2 | dumbbells | 1 |
| Rear delt fly | rear-delts 5, upper-back 3 | shoulder 2, lower-back 2 | dumbbells | 1 |
| Band pull-apart | rear-delts 3, upper-back 3 | shoulder 1 | bands | 1 |
| Dumbbell fly | chest 5, front-delts 2 | shoulder 3, elbow 1 | dumbbells, bench | 2 |
| Dumbbell shrug | traps 5, grip 3, forearms 2 | shoulder 1, wrist 1 | dumbbells | 1 |
| Band external rotation | rear-delts 3 | shoulder 1, elbow 1 | bands | 1 |
