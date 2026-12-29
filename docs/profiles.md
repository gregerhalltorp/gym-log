# Activity profiles: running and cross-country skiing

Status: **reviewed 27 Dec and built** in `packages/core/src/programs/profiles.ts`, used by the script so far. Change the values here and there together.

Each value is marked: **R** comes from research or from how elite athletes train, **J** is our own judgement. Muscles and sets are in our own units (`docs/muscle-map.md`).

## Running

**In short:** heavy leg work with few reps, some jumps, and calves in every program. Upper body only as much as is needed. The aim is a stronger, springier stride, not bigger muscles.

| | Building up | Competing | |
|---|---|---|---|
| Strength workouts a week | 2 (up to 3) | 1 | R |
| Main lifts | 3–4 sets of 3–8 | 2–3 sets of 3–6 | R / J |
| Rest, main lifts | 2–3 min | 2–3 min | J |
| Leg sets a week, calves included | 12–18 | 4–8 | J |
| Jumps | 1–2 exercises, 30–60 landings per workout | 1 exercise, 20–30 landings | R / J |
| Lasts | At least 8–10 weeks | The season | R |

- **More:** calves, glutes, hamstrings, quads.
- **Less is fine:** chest, front delts, triceps, biceps.
- **In every week:** one-leg work (lunges, split squats, step-ups), a hinge, a squat or leg press, and calf raises. At least one calf exercise with bent knees, which works the deeper calf muscle (soleus). (J, except calf work: R)
- **Start jumps low:** pogo jumps first, then hops on one leg. Bounding and drop jumps only for the advanced. (R)
- **To tell the person:** leave at least a day between heavy leg work and hard running, and 6 hours between strength and any run. (R)

**What we know**

- Two or three workouts a week help running economy in runners of all levels ([Blagrove 2018, review](https://link.springer.com/article/10.1007%2Fs40279-017-0835-7)).
- Heavy loads work better than light ones, and mixing heavy lifting with jumps seems to work best. Evidence: moderate to low ([Llanos-Lagos 2024, review](https://pmc.ncbi.nlm.nih.gov/articles/PMC11052887/); [Blagrove 2025, lecture notes](https://static1.squarespace.com/static/57f8526ce3df285aab609e84/t/67cac1c36189bc149514b897/1741341125503/Strength+for+Endurance+-+Principles+of+S&C+Mar25+-+Rich+Blagrove.pdf)).
- Studies have used 30–228 landings per workout ([Blagrove, lecture notes](https://globaluserfiles.com/media/258327_f07357f8488eed598692fdb0d60af7c975845d5e.pdf/o/blagrove_allenamento%20della%20forza%20per%20mezzofondisti.pdf)); we start at the low end.
- One workout a week in season comes from a single 40-week study ([Beattie 2017, summary](https://www.ideafit.com/resistance-training-for-runners-has-arrived)).

**What we don't know:** how many leg sets are too many next to a given amount of running. The numbers above are a careful guess.

## Cross-country skiing

**In short:** almost the opposite balance. The upper body gets the most work, above all the pulling and pushing down of the poling motion, with a strong trunk. Legs get one or two exercises per workout.

| | Building up (May–Oct) | Competing (Nov–Apr) | |
|---|---|---|---|
| Strength workouts a week | 2 (up to 3) | 1 | R |
| Main lifts | 3–4 sets of 4–8 | 2–3 sets of 4–6 | R |
| Rest, main lifts | 2–3 min | 2–3 min | R |
| Leg sets a week | 6–12 | 2–6 | J |
| Upper-body exercises per workout | 3–4 | 2–3 | R / J |
| Jumps | 1 exercise, 15–30 landings per workout | 1 exercise, 10–15 landings | R / J |

- **More:** lats, triceps, upper back, abs.
- **Less is fine:** chest, biceps, front delts, calves.
- **In every week:** a pulldown, a straight-arm pulldown (the closest we have to poling), triceps, a row, one leg exercise on one leg, and trunk work. Some pushing, to balance the shoulders. (R / J)
- **Order:** legs before arms. (R)
- **Jumps:** squat jumps or skater jumps, which resemble the push in skating. (R / J)

**What we know**

- World-class skiers do about two heavy workouts a week from May to October and one from November, with one or two leg exercises and three or four for the upper body, at 3–10 reps ([Sandbakk 2018](https://hrcak.srce.hr/file/285391)).
- Heavy strength training may improve double-poling economy, performance and strength ([2022 review](https://www.mdpi.com/1660-4601/19/11/6522)). The studies used 2–3 workouts a week over 6–12 weeks ([Stöggl & Holmberg 2022, review](https://pmc.ncbi.nlm.nih.gov/articles/PMC9741725/)).
- Studies mostly used a seated pulldown, standing double poling in a cable machine, triceps press and half squat.

**What we don't know:** whether one workout a week is enough to keep strength through the season; the same review says the grounds for it are unclear. Core work is common among skiers, but has little research behind it. Most studies are on well-trained skiers, not people who ski for fun.

## How flexible they are

A profile sets priorities, it doesn't lock the program. The person can always add wishes:

- **Muscles to focus on.** A muscle that's normally given little (chest or arms for a runner) goes back to the ordinary amount. Not more, since the activity comes first.
- **Their own words,** such as "a bit of upper body, for looks".
- **More time or days.** The extra goes to the rest of the body, since the leg sets have a limit.

What wishes can't change: the most leg sets and landings in a week, and the person's own limits. If something doesn't fit, the answer says so.

## What the checks do

- **Sent back:** more leg sets or landings than the most in the tables.
- **Warned about:** too few leg sets, something missing that every week should have, and a first lift with too many reps.
- While competing, jumps and one-leg work are optional.
- The advice on fitting it in with the activity is shown by the app, word for word, not written by the LLM. For running it's from research (R); for skiing it's our own (J).

## Adding an activity

Research it, write a section here with sources, have it reviewed, then add it to `profiles.ts`. The two so far show that the same fields fit very different sports.
