# Cloud: start page, accounts and what comes after

Status: **agreed 27 Dec; stage 1 is done** (28 Dec). Stage 2 is planned in `docs/account.md`.

Google Cloud is chosen (27 Dec). The load will be small for a long time, but it's built as if it could grow: that's part of the point.

## The stages, in the order they depend on each other

| Stage | What you get | Needs |
|---|---|---|
| **1. Server and start page** | Programs made and changed by asking, in the app | Login, a server that may ask Claude |
| **2. Account and sync** | Programs, sessions and settings stored with your account; the same on every phone | Stage 1's login |
| **3. Native apps** | Android and iPhone apps with the same functions | Stage 2, or each app has its own data |
| **4. Running** | Running sessions and programs next to strength | New kinds of sessions in the data model |
| **5. Garmin** | Runs come in by themselves | Stages 2 and 4 |

Each stage is useful by itself, and gets its own plan before it's built. This document plans stage 1 and says enough about the others to avoid painting ourselves into a corner.

**One rule for all of it:** logging a workout works without a connection. Logging a set in a gym basement can't depend on a server. (Until 29 Dec the rule was that everything works without an account and a connection. Now logic lives on the server, and an account is required once it has moved there: `docs/account.md`.)

## Stage 1: server and start page

### What it looks like

**Make programs.** From Train when there are no programs, and from Program → Programs.

1. **A short form:** days, minutes, what for (general, muscle, strength, or an activity and whether you're building up or competing), experience, equipment, muscles to focus on, and your own words. Equipment and experience are remembered for next time.
2. **The privacy notice,** the first time: what is sent, to whom, and why. Nothing is sent before you've said yes. Your answer is saved with the notice's version and the time.
3. **Waiting.** It takes a while, so it says what's going on. You can leave the screen; the result is there when you come back.
4. **The suggestion:** the programs with estimated time, the muscle map for the week, why it's put together this way, and what couldn't be met. *Use these*, *Try again with a comment*, or *Discard*.

**Change a program.** On each program: "Change with help". You write what you want, see the list of changes, and accept or discard. *Undo* stays available until the next change to that program.

### How it fits together

```
app (GitHub Pages)                    server (Cloud Run)                Claude API
  form, suggestion  ── request ──▶  who are you? within the limit?
                                    filter, ask, check, retry  ─────▶  answer as JSON
                    ◀─ programs ──  save the result            ◀─────
```

- **The server makes the whole program, not just the call.** If the app sent finished prompts, anyone who logged in could use our key for anything. The server only accepts a request in our form.
- **The same code.** making programs ran outside the browser from the start and takes `ask` as a parameter. The server is a thin layer around it, in `apps/server/`, in TypeScript with Bun.
- **What's sent:** the request, your limits, your own exercises and marks ("Hurts", "Works for me"), and your programs when changing one. Not your sessions.
- **The result is saved for a while,** under an id the app chooses. If the phone locks or loses its connection, the app can fetch it again instead of paying for a new one.

### What we use

| For | Service | Cost at our size |
|---|---|---|
| The server | Cloud Run, stops completely when unused | Free |
| Login | Firebase Authentication, with Google | Free |
| Usage counts, saved results | Firestore | Free |
| Access to Claude | No API key: Google vouches for the server (`docs/google-cloud.md`) | Free |
| The model | Claude API with Sonnet 5.6, on the API credit from the Max plan | About $0.05 for the first real one (28 Dec); estimated $0.08 |

- **Where:** Stockholm (`europe-north2`). Cloud Run and Firestore are both there. Firestore's location can't be changed later.
- **The Google credit doesn't pay for Claude.** It's for Google's own services, and we hardly use any.
- **Before anyone else uses the app:** move the calls to Claude on Google Cloud with its EU endpoint, so health information stays in the EU. It costs 10% more, and is a new `ask` function, nothing else.

### Keeping it safe

- **Login is always required** by the server, and to begin with only accounts on a list are let in. Yours.
- **Limits:** a number of programs a day per person, and one for everybody together. Google's budget alerts only warn; they don't stop anything.
- **A spending limit** for Gym log's workspace in the Claude Console, as the last line of defence.
- **No keys to leak:** the server, GitHub and Google recognise each other (`docs/google-cloud.md`).
- **At most a couple of server instances,** so a mistake can't multiply.
- **No health information in logs.** Log how long it took, how many tokens and whether it passed. Not the request.

### Building and releasing

- **Set up with Terraform,** so everything in Google Cloud is described in the repo and can be recreated. More to learn than clicking, but that's part of the point.
- **Released by GitHub Actions** together with the app, without a stored Google key (Google can trust GitHub's own identity instead).
- **Tests:** the server's own rules (who gets in, limits, form of the request) with a fake `ask`, as now. The prompt is still tested with `bun run generate`.

### Steps

1. **Try Haiku** (done 28 Dec, see `docs/program-generation.md`: good for ordinary requests, but four times slower than Sonnet and a bit weaker, so Sonnet it is) on the test requests (`bun run generate --model haiku`). It costs a twentieth of Sonnet. If it's good enough, that changes what we can afford.
2. ~~**Server on your computer:** the endpoints, limits and tests. `ask` through the Claude API.~~ Done.
3. **Google Cloud:** the project and Terraform (`infra/`, created 28 Dec) and the server's cloud version are done, and released 28 Dec. The server answers only you.
4. **Login and privacy notice** in the app: built 28 Dec, on the App page. Saying yes to the notice comes with the form in step 5, where it's needed. The text is a draft; have it checked before anyone but invited people use it.
5. **The form and the suggestion:** released in 2.8.0, 28 Dec (`apps/web/src/features/suggest/`), under Program → Get a suggestion. The first real one, on an iPhone, worked.
6. **Changing a program:** built 28 Dec, under Programs → Ask for a change. The program remembers how it was before the last such change, so it can be tried in the gym and undone.

Steps 1 and 2 need nothing from Google.

## What the later stages mean for stage 1

**2. Account and sync.** Agreed plan: `docs/account.md`. The app's data already has the right shape: programs, sessions and exercises each have an id, and sessions know when they were saved. Each becomes a record of its own under the account.
- **Where:** Firestore now, Postgres when running and Garmin come (decided 29 Dec, see `docs/account.md`).
- To solve then: the same session changed on two phones, deleting (a deleted thing mustn't come back from the other phone), and deleting your whole account.
- **Which logic moves to the server,** and what has to stay in the app because it's needed offline: logging a set, last time's weights, the rest timer and today's program at least.

**3. Native apps.** Decided 29 Dec: two separate native apps, in Kotlin and in Swift. Not the web app wrapped, and no framework such as React Native.
- They can't use our TypeScript. So logic belongs on the server as far as possible, and the apps show the result (`docs/architecture.md`). What has to work offline in the gym is written once per app, so keep that part small.
- They need a description of the API that their code can be made from (OpenAPI). It's `packages/api/openapi.json` (29 Dec).

**4. Running.** A run has distance, time, pace and heart rate, not sets. That needs another kind of session, and programs that can hold both. The activity profiles are a start: they already know that a runner's legs have other work to do.

**5. Garmin.** Better than expected; Garmin opened its programme to individuals in October 2026.
- **Personal key:** free, made on Garmin's site in a moment, for your own data only. Enough for us for a long time. The server fetches your runs.
- **For other users:** apply as a business. Up to 1,000 users for free, after that a paid level.
- **The other way:** Garmin Connect passes activities on to Health Connect (Android 14 and later) and Apple Health. A native app can read those, for any brand of watch, without an agreement with Garmin.

Sources: [Garmin's levels](https://developerportal.garmin.com/developer-programs/connect-developer-api), [DC Rainmaker on the change](https://www.dcrainmaker.com/2026/10/garmin-connect-api-revamps-connect-developer.html), [Garmin to Health Connect and Apple Health](https://the5krunner.com/garmin-features/platform/third-party-sync/), [Firestore offline](https://firebase.google.com/docs/firestore), [Claude in the EU](https://aiwiz.uk/blog/claude-sonnet-5-6/).

## Decided (27 Dec)

1. **The order** is right.
2. **An account only when it's needed:** for asking for programs, and later sync.
3. **Google login first, other OAuth logins later. No passwords,** so there are none to store or lose.
4. **Terraform** for everything in Google Cloud.
5. **If it goes public, asking for programs has to cost something.** So the server keeps how many tokens each person uses, per month and model, from the start. Tokens and not money, since prices change. How to charge is for later.
6. **Gym log gets its own Google Cloud project** (28 Dec), and no API keys.
7. **The Google account is already a paid one,** so nothing stops when the credit runs out on **2 February**. What stage 1 uses is nearly free anyway. No Postgres experiment in January after all: it comes with running and Garmin.

## The server so far

`apps/server/`, with the code in `src/`. It takes everything it depends on as parameters, so the same code runs in tests, on a computer and in the cloud.

| File | What |
|---|---|
| `server.ts` | Which addresses there are, and what every request passes through: the app's address, login, size. Built with [Hono](https://hono.dev) |
| `routes/` | One file per address: `me`, `programs`, `changes`, `results`, `records`, `history`, `progress`, `sessions`, `overview`, `workouts`, `health` |
| `answer.ts` | What all questions to Claude have in common: limits, keeping the result, usage, the log |
| `http/app-version.ts` | Turns away apps that are too old (`docs/api-versions.md`) |
| `http/login.ts`, `http/problem.ts` | Who's asking, as `c.get('user')`; `stop('…')`, which ends a request with an error |
| `api/schemas.ts` | What the server and the apps say to each other. Checks what comes in, gives us the types, and describes it for the apps |
| `api/routes.ts`, `api/document.ts` | What all addresses have in common; the whole description, for `bun run api` |
| `generate/` | Making programs: which exercises, the prompt, the checks (`docs/program-generation.md`) |
| `setup.ts` | What it depends on: login, store, Claude, limits, clock |
| `store.ts`, `firestore-store.ts` | Counts, results and usage: in memory on your computer, in Firestore in the cloud |
| `person.ts` | What making programs needs of what someone has saved, and the check of the privacy notice |
| `records/` | What's kept with an account: the rules, in memory, and in Firestore (`docs/account.md`) |
| `saved.ts` | Answers made from what's saved, with a label so nothing is read twice in vain (`docs/logic-on-the-server.md`) |
| `history/` | The rules for past workouts, and for how an exercise has developed |
| `workouts/` | The rules for what Train needs: up next, last time, what to start with and swap to, warnings |
| `workload/` | The rules for hard sets per muscle, how long a program takes, and what was done in a workout |
| `firebase-auth.ts` | Is the login token real, and from our own app |
| `claude-api.ts` | `ask` through the Claude API, with a key or with Google vouching |
| `local.ts` | Starts it on your own computer. Refuses to run in the cloud, since anyone gets in |
| `cloud.ts`, `Dockerfile` | Starts it on Cloud Run |

### What happens when you ask for a program

A change to a program goes the same way, through `routes/changes.ts`.

| Step | Where |
|---|---|
| 1. The app first sends everything that's waiting, so it's all in the account. Then it sends the form, an id for the question and the login token. It keeps the question on the phone, and asks again until there's an answer | `suggest/Suggest.tsx` `submit`, `suggest/asking.ts` `run`, `suggest/parts.tsx` `ready`, `saving/saving.ts` `send`, `account/api.ts` |
| 2. The server checks who's asking, that they're invited and the form of the request. It reads exercises, limits and programs from the account, and the yes to the privacy notice | `server.ts`; `http/login.ts` and `firebase-auth.ts`; `routes/programs.ts` with `api/schemas.ts`; `person.ts` |
| 3. It looks for the id. Known: that result is the reply, and nothing more happens. New: it checks the daily limits, counts the question and notes "working", all in one transaction | `answer.ts`; `firestore-store.ts` `begin` |
| 4. It leaves out exercises that don't suit the person, writes the prompt and asks Claude | `routes/programs.ts` `makePrograms`; `generate/generate.ts`, `offer.ts`, `prompt.ts`; `claude-api.ts` |
| 5. It checks the answer. Errors give one more try, with what was wrong; warnings are only passed on | `generate.ts` `askUntilRight`, `check.ts` |
| 6. It saves the result and the tokens used, and replies. The app keeps the suggestion until it's used or thrown away | `answer.ts`; `firestore-store.ts` `finish`, `addUsage` |

### Adding an address

1. Say what goes in and out as schemas in `api/schemas.ts`.
2. Write a file in `routes/`: `createRoute` describes the address, `newRoutes().openapi(…)` does the work. What comes in is already checked: `c.req.valid('json')`.
3. Connect it in `server.ts`. Under `/v1` everything is behind login.
4. Run `bun run api`, and commit what it changes in `packages/api`. The app can now call it, with the right types.

A larger area can have several files and its own middleware; it's still one line in `server.ts`.

### Which code actually runs

`createServer` in `server.ts` gets its parts as parameters, so "go to definition" on `ask` or `store` leads to a type. Look where the parts are put together instead:

| Running | Put together in | `ask` | `store` |
|---|---|---|---|
| In the cloud | `cloud.ts` | `claude-api.ts` | `firestore-store.ts` |
| On your computer | `local.ts` | `scripts/claude-code.ts`, or `claude-api.ts` with a key | `MemoryStore` in `store.ts` |
| In the tests | `tests/server.test.ts` | a made-up answer | `MemoryStore` |

What the app and the server say to each other is in `apps/server/src/api/schemas.ts`. From that, `bun run api` writes `packages/api`, which the app uses. What Claude gets to know about you is picked out by the server, in `person.ts`: your limits, exercises and programs. Not your notes on exercises, or sessions.

```
bun run server                 through Claude Code, no key needed
bun run try-server 15 c2       in another terminal: send test requests
ANTHROPIC_API_KEY=… bun run server    through the Claude API
MODEL=claude-haiku-5-5 EFFORT=low …    another model, thinking less
```

- **Asking again is safe.** Each question has an id made up by the app. The same id gives the same result, without asking Claude or counting twice, so a phone that lost its connection can just ask again.
- **No answer doesn't count** towards the daily limit. Two answers that didn't pass the checks do, since they cost money.
- **Results are kept for a week.**
- **When the phone goes away while it works,** Cloud Run may pause the server, since nobody is waiting. It continues when the app asks how it went. So the app asks again every three seconds until there's an answer, and carries on if it was closed meanwhile.
