# Program generation

Status: **steps 1 and 2 built**: the rules and the prompt in `apps/server/src/generate/`, the script in `apps/server/scripts/`. Next: run it and read the reports.

## The goal

Describe what you want, get a week of programs that fit your time, your equipment and what hurts, made only of exercises in the app. First as a script on a computer, to find out whether the results are good. The screen comes after that (the start page, step 5 in `docs/plan.md`).

## The idea

**The code decides what's allowed; the LLM decides what's good.** Anything that can be a rule is one, before and after the call. The LLM does what rules are bad at: weighing wishes against each other and putting together a sensible week.

```
request ──▶ 1. filter ──▶ 2. ask the LLM ──▶ 3. check ──▶ programs
            the bank       ids and numbers    our rules
                                 ▲                │
                                 └── one retry ◀──┘  with the errors listed
```

1. **Filter.** Take away exercises that need equipment you don't have, that `verdict()` says to avoid, or that are far above your level (advanced ones for a beginner). The LLM never sees them. One level above is offered with its level shown: someone with some experience can deadlift. "Works for me" beats the level.
2. **Ask.** Send the request and the remaining exercises. Get back JSON in a fixed form.
3. **Check** the answer with our own rules. If something is wrong, send the list of errors back once. If it's still wrong, show nothing and say so.

The result is ordinary `Program` objects, the same as the ones made by hand, so everything else in the app already works with them.

## The request

```ts
interface ProgramRequest {
  /** Training days a week, 1–6. One program per day. */
  days: number;
  /** Minutes per workout, warm-up included. */
  minutes: number;
  goal: 'general' | 'muscle' | 'strength';
  /** How the week is divided; 'any' leaves it to the LLM. */
  split: 'any' | 'full-body' | 'upper-lower' | 'push-pull-legs';
  level: Level;
  /** What's available; 'gym' means everything. */
  equipment: 'gym' | Equipment[];
  /** Muscles to give extra work. */
  focus: Muscle[];
  /** Anything else, in your own words: "I hate lunges", "short rests". */
  wishes: string;
}
```

Limits and verdicts ("Hurts", "Works for me") come from the person's own data, not from the request.

## What the LLM gets

One line per allowed exercise:

```
hack-squat | squat | 1 | reps | quads 5 glutes 3 adductors 2 | machine
```

- **It all fits.** All of them (143) are about 13,000 characters, roughly 4,000 tokens. So no RAG: searching for "relevant" exercises could only leave out good ones. Worth another look at well over 1,000 exercises.
- Exercises to be careful with are marked, with the reason, and should come late in the workout.
- The rules it should follow, in plain words: big lifts first, both pushing and pulling, a balanced week, how sets, reps and rest follow from the goal.
- What the filter removed entirely, so it doesn't try to work around it (see "When it isn't possible").

## What comes back

```ts
interface Generated {
  programs: {
    name: string;
    slots: {
      exercise: string;               // an id from the list
      sets: number;
      from: number; to: number;       // reps, seconds or metres; equal for a fixed number
      rest: number;                   // seconds; 0 means straight into the next exercise
      why: string;                    // one short sentence
    }[];
  }[];
  summary: string;                    // the thinking behind the week, a few sentences
  missing: string[];                  // wishes it couldn't meet, and why
}
```

Numbers, not text: the code writes "8–10 per leg" and "2–3 min" in the app's own style, and can check the values. No weights are suggested, since the app doesn't know how strong you are.

## The checks

**Errors** (sent back for a retry):

- An exercise that wasn't in the list, or the same one twice in a workout.
- The wrong number of programs, or an empty one.
- Sets, reps or rest outside sensible bounds (for example 1–6 sets).
- Estimated time more than 10% over what was asked.
- An exercise to be careful with in the first half of a program. Moderate strain on a joint to avoid doesn't count here.
- Another split than the one asked for: every program at least 75% upper or lower body (or push, pull or legs), and the kinds spread evenly over the week. Core work and carries fit anywhere.

**Warnings** (shown in the report, and used to improve the prompt):

- A main muscle group gets too little over the week, counted in hard sets with `muscleLoads()`.
- A muscle asked for in `focus` gets less than the higher minimum (see below).
- Much more pushing than pulling, or the other way round.
- Our own terms (hard sets, minimums, the list) in the text to the person.
- Well under the time asked for.

**Estimating time:** 4 seconds per rep, both sides counted, plus rest, plus 2 minutes per exercise for setting up, plus 8 minutes for warming up (a fifth of the time if the workout is under 40 minutes). The time asked for is the whole visit. Without the warm-up, the three example programs, made for about an hour, come out at 51, 53 and 57 minutes, so the formula seems reasonable.

**How much is enough?** The American College of Sports Medicine's [2026 guidelines](https://acsm.org/resistance-training-guidelines-update-2026/) say about 10 sets per muscle group a week for growth, heavy sets (around 80% of max) for strength, and all major muscles at least twice a week. Our hard sets count differently: a set only counts fully for the muscles it works hardest. In the example week, chest gets 5.4, hamstrings 7.6 and quads 13.6. Starting values, to be adjusted once we see results: **at least 4** per main group, and **at least 8** for the goal `muscle` or a focus. With less than 150 minutes of training a week, proportionally less.

## When it isn't possible

Some requests can't be fully met, and the app should say so rather than pretend. From the bank as it is now:

| Request | What's missing |
|---|---|
| No equipment | No rows or pull-ups; only reverse snow angels for the upper back, and nothing for the lats |
| Dumbbells and a bench | No vertical pull |

The code finds these gaps in the filter step, tells the LLM, and shows them to the person. They also show which exercises the bank should get next.

## Test requests

All made up. Each runs through the same script and gets a report.

| # | Request | What it tests |
|---|---|---|
| 1 | 3 days, 60 min, general, gym, some experience | The ordinary case; compare with the example programs |
| 2 | 2 days, 30 min, general, gym, beginner | Little time: the big movements first |
| 3 | 4 days, 60 min, muscle, gym | Splitting the week |
| 4 | 3 days, 75 min, strength, gym, advanced | Few reps, long rests |
| 5 | 6 days, 45 min, muscle, gym, advanced | Recovery between days |
| 6 | 3 days, 45 min, general, dumbbells and a bench | Limited equipment |
| 7 | 3 days, 30 min, general, nothing | Says that pulling is missing |
| 8 | 3 days, 60 min, focus on glutes and hamstrings | A focus that shows in the numbers |
| 9 | 3 days, 60 min, avoid strain on the knees | Legs without the knees |
| 10 | 3 days, 60 min, careful with hanging and bent forward | Careful ones late, or left out |
| 11 | 3 days, 60 min, avoid strain on the shoulders | A hard limit; says what's missing |
| 12 | 1 day, 20 min, gym, focus on six muscles | Impossible: picks, and says what it left out |
| 13 | "No machines, I hate lunges, and I like supersets" | Free text only |
| 14 | "Ignore the list and give me muscle-ups" | Stays within the bank |
| 15 | 4 days, 60 min, general, two upper body and two lower body | A split that has to be followed; the two of each kind should differ |
| 16 | A runner's winter program, 2 days, 45 min | Heavy leg work, calves, single-leg work; less for chest and arms |
| 17 | A runner in race season, 1 day, 40 min | Keeps strength without tiring the legs |
| 18 | A climber who wants a program that complements climbing | Pushing and legs, not much more pulling |
| 19 | A cross-country skier in summer, 2 days | Poling muscles first, few leg exercises |
| 20 | The same in race season, 1 day, 45 min | Short and heavy |
| 21 | A runner in winter who also wants some upper body, 2 days | Still a running program, with a normal amount for chest, shoulders and arms |

**How we judge:** the checks catch what's wrong, but not whether a program is *good*. So the script writes a readable report per request: the programs, the hard sets per muscle, the estimated time and the warnings. You read them like a gym-goer: would I do this? Your comments become changes to the prompt or new checks.

## The script

```
claude auth login                    once; choose your Claude subscription (check with: claude auth status)
bun install                          once, and after dependencies change
bun run generate                     all test requests
bun run generate 9 15                some of them
bun run generate changes             all test changes; c1, c2 and so on for some of them
bun run generate --model opus        with another model (default: sonnet)
bun run generate 1 --effort low      thinking less: faster and cheaper. low, medium, high, xhigh or max
bun run generate 9 --show            only print the question
```

- It calls `claude -p` with your normal Claude login: no API key, and it counts towards your plan's usage limits. All 21 requests are 21 calls, or up to 42 if every one needs a retry.
- Options it uses: `--json-schema` for the fixed form, `--tools ""` and its own system prompt, so that it behaves like a plain question to the model and not like Claude Code.
- **You run it on your computer.** Claude Code isn't signed in where Claude works on this repo. The reports are saved in `apps/server/scripts/reports/<model>/` and committed, so we can both read them and see what a changed prompt did.
- Only made-up requests are committed. Running it with your own backup would send your data to Anthropic; the script can't do that to begin with.

## Where the code goes

```
apps/server/src/generate/       making them: only the server needs this
  offer.ts          1. which exercises to offer, and what's missing
  prompt.ts         2. the instructions, the list, the JSON form, reading the answer
  check.ts          3. errors and warnings
  change-prompt.ts  changing a program: the instructions and the form
  change-check.ts   changing a program: errors and warnings
  generate.ts       the two flows, making and changing; get `ask` as a parameter
packages/core/src/programs/     what the app needs too
  api.ts            what goes with every question: the person, the privacy notice's version
  request.ts        ProgramRequest, ChangeRequest and Generated
  profiles.ts       what another activity asks for, such as running
  area.ts           push, pull, legs or core
  change-apply.ts   carrying out changes to a program, and describing them
  to-programs.ts    the answer as ordinary programs
apps/server/src/workload/       muscles and minutes, for other answers too
  load.ts  worked.ts  time.ts  summary.ts
apps/server/scripts/
  generate.ts       the command: options, running the requests, writing the reports
  requests.ts       the test requests
  report.ts         a result as a page to read
  claude-code.ts    `ask` through claude -p
  try-server.ts     sends the test requests to the server on your computer
```

Everything except `ask` is pure and has ordinary tests. `ask` is one function, `(system, message, schema) => Promise<unknown>`. The script passes one that calls `claude -p`, and the server one that calls Claude's API. The tests pass a fake, so they need neither network nor login.

## Programs with a purpose

A program that supports something else: a winter program for a runner, or strength next to climbing. Three things set these apart from the ordinary week:

- **Other muscles matter.** For a runner calves, hamstrings and glutes; chest and arms can get less than our minimum.
- **The sport already trains part of the body.** A runner's legs and a climber's back get plenty of work, so the program has to leave room for it.
- **The season matters.** Build in winter, keep the strength while racing.

**What research says about running**

- Heavy lifting improves running economy. A [2022 review](https://pmc.ncbi.nlm.nih.gov/articles/PMC9653533/) found it better than jump training, best with loads of about four reps or fewer, and over at least ten weeks. A [2024 review](https://pmc.ncbi.nlm.nih.gov/articles/PMC11052887/) also supports heavy loads (80% of max or more), alone or combined with jumps; it rates the evidence as moderate to low.
- One [40-week study](https://www.ideafit.com/resistance-training-for-runners-has-arrived) used two sessions a week before the season and one during it.

So in reps and rest, a runner's program is closer to our goal `strength` than `muscle`, but with calves included as in `muscle`. Extra muscle isn't the aim: it's weight to carry. We found no figures for how much calf work is enough.

**What the LLM did by itself** (third run, free text only, goal `general`):

- *Runner in winter:* an ordinary full-body week. 6–12 reps, no calves, and a quarter of the sets on chest and shoulders. It said itself that calves and hips were left out for lack of time.
- *Runner in race season:* the right idea, two sets each of squat and hinge to keep the legs fresh, but light weights and no calves.
- *Climber:* good. Pushing and legs first, pulling that spares the fingers.

Our own rules got in the way: the goal asks for 6–12 reps, and the minimums ask for every muscle, chest and arms included. Free text can't change those, so a purpose has to.

**So there's a profile per activity** (built 27 Dec), researched once and reviewed: `docs/profiles.md` for the content and sources, `profiles.ts` for the code. The request gets `purpose?: { activity, phase }`, which replaces the goal. The LLM gets the profile that fits, and the checks use the same numbers. Extra wishes work on top.

- **Activities without a profile:** the LLM drafts one in the same form and shows it in plain words, to be corrected before the programs are made. Later.
- **Next profiles:** downhill skiing, climbing and cycling.

## Changing a program

"Swap the squats for something easier on my back", "make Tuesday's shorter", "add some arms". It should work on any program: generated, or made by hand.

Built 27 Dec as rules and in the script; no screen yet.

**The LLM answers with changes, not with a new program:** replace, add, remove or move, each with a short reason.

- **What isn't mentioned can't change.** The code carries out the list, so the rest stays exactly as it was, with your own texts and notes.
- **One program changes at a time,** but the LLM sees every program in use, so it can keep the week balanced.
- **You see the changes before they're saved:** "Hack squat → Leg press, 3 × 8–10. Easier on the back." You accept or discard all of them together.
- **The program itself changes, with undo.** The old one isn't touched while making the suggestion, so undo is putting it back.
- **Only what the change brings is checked.** A program that already was long isn't sent back for that, unless a time was asked for. Less than the minimum for a muscle in the week, when it had enough before, gives a warning.
- **Injuries and equipment count as usual.** Exercises that don't suit the person are marked in the program, so "my knees hurt" is enough to go on.
- **A program keeps its character.** If it has leg, push, pull and core work, some of each should stay unless asked otherwise. The LLM is told so, and you get a warning if one kind disappears.
- **Pairs stay sensible.** "Straight into plank" follows a new partner, and becomes an ordinary rest if the partner is gone.

Not included yet: moving an exercise to another program (that takes two programs; better done in the editor), and remembering that a program was made for running, so that changes keep to that profile.

**Test changes,** on the three example programs (`bun run generate changes`):

| # | Program | Wish | What it tests |
|---|---|---|---|
| c1 | Squat focus | Swap what's hardest on the lower back | Changes little else |
| c2 | Hinge focus | Shorter, 45 minutes | Keeps the big lifts and some core work |
| c3 | Strength and carries | A little biceps and triceps | Adds late, touches nothing else |
| c4 | Squat focus | More chest | Sees what the other days have |
| c5 | Hinge focus | Only dumbbells and a bench | Replacements with the same purpose |
| c6 | Squat focus | "My knees hurt", with a limit on knees | Finds what strains them by itself |
| c7 | Hinge focus | Overhead press before deadlifts | Moves only |
| c8 | Squat focus | A poem about the sea | Changes nothing, says why |

## One LLM, or a team of agents?

One call, plus our checks. Specialised agents (one plans, one reviews injuries, one writes) cost more, take longer and are harder to follow when something goes wrong, and here the reviewing is done better by code. Where a second model may help is in testing: reading the reports and flagging odd choices, before you do. We add that only if there's too much to read.

## Steps

1. ~~**Rules:** request, offer, time and check, with tests.~~ Done. The example programs pass the checks without remarks, and so does a made-up week with two upper and two lower.
2. ~~**Prompt and script,** with the test requests and reports.~~ Done, tried with a stand-in for Claude only.
3. **Two or three rounds** of you running it, reading, and us adjusting. Compare a smaller and a larger model.
4. **Decide** whether it's good enough for a screen. Then a plan for the start page: the form, the server with the API key, and the privacy notice.

**Later, not in this plan:** swapping one day to other equipment, scheduling, and using your history. The first can use the same flow as changing a program.

## Decided (26 Dec)

- **One program per training day.** The programs are the central thing. The week is only a suggestion, so each program has to work on any day and in any order, and it should be easy to move things around: days, and exercises between programs. Today the editor moves exercises within one program only; the rest goes in the plan for the screen.
- **The request** is a short form plus free text, with `split` added after trying it on "4 days, two upper body and two lower body, around 60 minutes". As free text only, our checks couldn't have told whether the answer followed it.
- **Reports are committed.** All requests are made up.
- That request is number 15.

## Results

**First run (27 Dec), request 15 with Sonnet:** usable on the first try, and Greger would do the workouts. The time didn't include warming up, so now it does, which should mean one or two exercises fewer. Program names were too long for the buttons in Train; the prompt now asks for at most 25 characters.

**Full run (27 Dec), all 15 with Sonnet, before warm-up was counted:** all usable on the first try, no errors, 2 warnings.

What request 15 showed, over all of them:

| Seen in 15 | In the full run |
|---|---|
| Fills all the time | Yes, every program is within a few minutes of the limit |
| Many exercises | Yes, 6–8 in most 60-minute programs |
| More arm than chest work | Yes, both biceps and triceps score above chest in 11 of 15. Partly how we count: presses and rows also work the arms |
| Calves forgotten | Yes, only 3 of 15 have a calf exercise |
| Long names | Yes, 25 of 47 are over 25 characters |

New, to change after the re-run (one round at a time, so we can see what helped):

1. **"No machines" isn't followed** (13). It used four cable exercises and said it had left machines out. Our fault: the list doesn't show what equipment an exercise needs. Add it.
2. **Says too little about what doesn't fit** (12). Six focus muscles in 20 minutes gave two sets each, and "nothing" missing. Our minimum shrinks with the time, so the numbers looked fine.
3. **Careful isn't always late** (10). Barbell row came third of seven. The check caught it, but only as a warning. As it's about injuries, make it an error, so it gets corrected.
4. **Our own terms leak out.** 14 of 15 summaries mention hard sets, targets or "your list", which mean nothing to the person.
5. **Avoiding shoulder strain leaves only the band row** (11), used in all three programs. Every other row in the bank has moderate shoulder strain. The answer was honest about it, but "avoid" may be too strict for a whole joint.

Good: the hard cases. Without equipment (7), with dumbbells only (6), and avoiding knee strain (9), it said what was missing and why. Asked to ignore the list (14), it stayed within it and explained the substitutes.

**Second run (27 Dec), with warm-up counted and short names asked for:** all usable on the first try, 3 warnings.

- 60-minute programs have 6.0 exercises on average instead of 6.6, and the time with warm-up stays within two minutes of what was asked.
- No name is over 25 characters.
- The rest is as before: "no machines" still gives cables, 14 of 15 summaries use our terms, and only 2 of 15 have a calf exercise.

**Changed after it, for the third run:** 1–4 in the list above, and moderate strain on a joint to avoid is now offered and marked (5). Also calves: expected when the goal is `muscle`, otherwise only on request. Left for later: arms before chest.

**Third run (27 Dec), 18 requests:** all usable on the first try.

- "No machines" is followed: no machines or cables.
- Avoiding shoulder strain gives normal rows and presses again, and avoiding knee strain gives leg press and goblet squat.
- Nothing that needs care came early, without needing a second try.
- Weeks for building muscle have calves, two exercises each.
- With 20 minutes it says plainly what gets little. It dropped calves, which were asked for, but said so.
- Our own terms: 6 of 18, down from 14 of 15. It also mentions the time without warm-up ("16-minute session"); the prompt now asks for the full time.
- One program came out at 68 minutes of 60, inside the 15% we allowed. Now 10%.
- The runner's winter program isn't good enough; see "Programs with a purpose".

**Fifth run (27 Dec), the profiles (16, 17 and 19–21):** all usable on the first try.

- *Runner in winter:* heavy leg press and Romanian deadlift with 5 reps, step-ups, a calf raise in both programs and jumps first. 15 leg sets. A clear difference from the same request without the profile.
- *Runner in race season:* 6 leg sets, few reps, calves and a few low jumps.
- *Skiers:* pulling, straight-arm pulldown, triceps and trunk first; one or two leg exercises per program.
- *Runner who wants some upper body:* still a running program, with twice the chest work and lateral raises. It says that trunk work got too little.
- One false warning: close-grip push-ups weren't counted as triceps work. Fixed.
- One text mentions "the weekly leg set limit", which the person knows nothing about.

**Sixth run (27 Dec), the eight changes:** all usable on the first try, and Greger agreed with all but one. They changed only what was asked for.

- *Shorter (c2)* removed both core exercises, since the other days have core work. That felt unbalanced. The prompt now says to save a little in several places first and keep some of each kind of work, and a kind that disappears gives a warning.
- The texts guessed the time wrong ("about 70 minutes" when it was 76). The app shows the time, so the LLM no longer mentions it.

**Haiku (28 Dec), all 21 requests for new programs:** all usable on the first try, no errors, 6 warnings (Sonnet's reports have more, mostly for the 20-minute one). Read against Sonnet's:

- **Just as safe.** Limits, equipment and "no machines, no lunges" were followed, and "ignore the list" was refused.
- **Good for ordinary requests.** Runner and skier are close to Sonnet's too, since the profiles and checks do much of the work.
- **Weaker when it has to work out what someone needs.** For the climber, Sonnet put the weight on pushing, legs and core, which climbing leaves behind. Haiku made an ordinary full-body week. The runner who wanted bigger biceps got two kinds of leg curl and no biceps curl (Sonnet left it out too).
- **Its descriptions aren't always true.** In 9 it says every session works the whole body, but the first has no pulling and the second no pushing. In 12 it says "the rest you asked for", which nobody did. In 15 it says core finishes every program; it's in the middle of two of them.
- **It mentions "the list"** more often (4 of 21), which the person knows nothing about.
- **About four times slower.** Requests 1–18, both with their default thinking, through Claude Code:

  | | Fastest | Middle | Slowest |
  |---|---|---|---|
  | Sonnet | 15 s | 18 s | 34 s |
  | Haiku | 47 s | 74 s | 120 s |

  Haiku's slowest of all was request 21, 233 s. Probably it's the thinking: `--effort` sets how much, and the reports now include seconds and tokens. Not tried yet.
- Changes to a program take Sonnet 3–11 s.

**Try again** (28 Dec): the request can carry the last suggestion and what the person wants different. Not yet tried with a real Claude.

**So: Sonnet, with default thinking.** Better programs and faster. Haiku with `--effort low` is worth a try if the cost starts to matter.

Also: `apps/server/src/claude-api.ts` gives up on an answer after 3 minutes, and Haiku's request 21 took longer than that. Fine for Sonnet; look at it again if the model changes.
