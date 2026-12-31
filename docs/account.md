# Stage 2: your data with your account

Status: **agreed 29 Dec.** Steps 1 to 4 are done. The decisions are at the end.

What you get: your log and programs are stored with your account and are the same on every phone. If the phone is lost, nothing is. For what comes after, it's what the Kotlin and Swift apps will stand on.

## The idea

**The server has your data and the logic. An app shows it, and can do one thing by itself: log a workout.**

Everything else can wait for a connection. You don't redo your programs in a basement, but you do lift there. So only this has to work offline:

| Offline | How |
|---|---|
| See today's workout: exercises, sets, rest, last time's weights, what to swap to | The server prepares it, and the app keeps the latest |
| Log sets, skip, swap, add a note, finish | The app saves on the phone, and sends when it can |
| The rest timer | In the app |

That makes this stage much smaller than "sync everything", which is where it usually gets hard: two phones that have both changed the same thing without knowing about each other. Here that can only happen to a session.

```
 app                                          server
 ┌──────────────────────────┐                 ┌─────────────────────────────┐
 │ screens                  │ ── asks ──────▶ │ history, progress, muscles, │
 │                          │ ◀─ gets shown ─ │ programs, exercises, limits │
 │ the workouts, prepared   │ ◀─ kept ─────── │ prepares the workouts       │
 │ waiting sessions         │ ── when it can ▶│ saves sessions              │
 └──────────────────────────┘                 └──────────────┬──────────────┘
                                                             ▼
                                                    your records, by account
```

**When there's no connection,** the app shows it at the top, and buttons that need one are greyed out with a word on why, rather than failing when tapped. A phone can say it's connected when it isn't (a gym's Wi-Fi with a login page), so the app goes by whether the server answers, not only by what the phone says.

## What's stored

Each thing is a record of its own: a session, a program, an exercise, a limit, and your settings. Every record has a **version**, a number that goes up by one for each change to anything in the account.

- **Exercises:** only your own and the ones you've changed or marked, as when you ask for programs today. The rest come from the catalogue, which moves to the server so that all apps get the same.
- **A workout's id is random,** made by the app when it's started. Today it's the date and the program, so two phones that log the same program on the same day without a connection would get the same id, and one workout would be lost. The server only takes random ids, so no app can get this wrong. It can't hand them out itself: when a phone sends something again because the reply got lost, the id is how the server knows that it's the same workout and not a new one.
- **A workout also gets a start time.** That gives the order within a day, and "session 2" is counted from it instead of being part of the id. Old workouts get new ids when they're moved to the account, or imported.
- **Programs and exercises** get their ids from the server from step 5. Until then: if an id is taken by something else, the server says so, and the app sends it again with the next free one.
- **Deleted records leave a mark** saying so. Otherwise an old phone that wakes up would bring them back.
- **What stays on the phone:** a workout being logged, and what's needed to show things quickly.

It's little data: a session is about 1 kB, so four workouts a week for ten years is about 2 MB.

## How changes travel

**Changing something** (a program, an exercise, a limit): the app sends the record and the version it started from.
- The version is still the latest: saved.
- Someone else, probably you on another phone, got there first: the server says no and sends the newer one. The app shows it and says so. Nothing is overwritten without you knowing.

**Sessions** are sent the same way, but they may be hours old when they are.
- The app saves on the phone first, always, then sends after each pause in the typing and when the workout is finished. If there's no connection it tries again when there is one, and when the app is opened.
- Sending the same thing twice changes nothing, so it's always safe to try again.
- **The same workout changed in two places** (logged on one phone and corrected on another): the one edited last wins, and the server keeps the other for 30 days. That should be very rare, so no screen for it: I'd dig it out.

**Getting changes:** the app asks "what's new since version 512?" when it's opened and when it comes back to the front. No connection that's always open; it would cost more, and you have one phone in your hand at a time.

### How it's built

`GET /v1/records?since=512` gives what's new, and `POST /v1/records` saves up to 100 changes at once. The rules are in `apps/server/src/records/rules.ts`, and the two stores (memory and Firestore) only carry them out.

- All changes that are sent together are saved together, but each gets its own result: one that's refused doesn't stop the others.
- **What gets refused comes with what's there instead** (`newer`), so the app can show it without asking again.
- **A limit's id is what it's about,** such as `joint:knee`. Settings are one record.
- **An exercise from the catalogue that's been deleted** is a deleted record with its id.
- **If the database has been restored,** a phone can be ahead of it. The server then says `fresh`, and the phone starts from the beginning.
- **Nothing is saved without a yes to the notice** (`PRIVACY_KEEPING`).

In the web app it's the slice `features/saving/`. `saving.ts` does the work and knows nothing about screens or the browser, `records.ts` turns the data into records and back, and `mount.ts` says when: 2.5 seconds after a change, when the app is opened or comes back to the front, and when the connection returns.

- **There's no queue.** The app remembers what the server has (a version and a fingerprint of each record), and what's waiting is whatever differs from that. Nothing can be forgotten if the app is closed, and a change that's undone before it was sent is never sent.
- **Lost data must not look like deleted data.** The browser can throw away the log. The same random mark is therefore kept both in the log and next to what's remembered, and if they don't match, the app fetches instead of sends.
- **If a reply gets lost** and the same thing is changed again before the next try, what's "newer" on the server is what the app sent itself. It sees that, and sends again from there.
- **A yes to the notice counts on all your phones:** a phone with an old one, or none, uses the newer one from the account. If the notice has changed and nobody has said yes to the new one, the App page asks again, and nothing is sent until then.
- **If the server doesn't take something,** the app halves the batch until it has found it. The rest is saved, and the App page says that one thing is only on this phone.
- **Logging a workout on two phones at the same time** is the weak spot: a session is one record, so the phone that wrote last has the whole of it.
- `test/saving.test.ts` runs the app's saving against the real server code: two phones, lost connections and replies, a lost log, a deleted account.

## The first time

This is the step where something could really be lost, so it goes slowly:

1. The app saves a copy of the data on the phone, as it was.
2. **The account is empty:** the notice, and "Save your 9 sessions, 3 programs and 4 changed exercises with your account?" Yes sends everything. On a new phone, with nothing on it, the log is just fetched.
3. **The account has data already:** the two are put together, and the numbers are shown first. All workouts are kept. If both have the same program, exercise or limit, the account's is used.
4. The app reads everything back and checks that it's there. Only then is the copy thrown away.

The export and import of files stay.

**Logging out** removes your data from the phone, after making sure that everything is sent. Otherwise the next person to log in on it would get your log. If something can't be sent, it asks first. If someone else has logged in anyway, nothing is sent or fetched until one of the logs is taken off the phone.

## Which logic moves

What the app has today, and where it should end up:

| Rule | Today | After |
|---|---|---|
| Last time, up next, what to swap to, warnings from limits | App | Server, in the prepared workouts |
| Hard sets per muscle, finish summary | App | Server |
| History's list and filter, progress graph | App | Server |
| Changing programs, exercises, limits: what's allowed, new ids | App | Server |
| Which exercises suit you, making programs | Server | Server |
| The session being typed: sets, weights, commas | App | App |
| "Up next" right after a workout, before it's sent | App | App: mark it as done, take the next in the order the server gave |
| Timer, drawing, words on buttons | App | App |

**Core shrinks as this happens.** In the end it has the types of what's sent and little more. The types of what's sent come from the API's description instead, see below.

**One thing gets a little worse:** without a connection, the finish summary shows what you did but not the muscle map. It comes when the workout has been sent.

## The API's description

**Written once, in the server, with each address.** What a request and its answer look like is a schema (Zod, through `@hono/zod-openapi`). From that comes:
- the check of what comes in, instead of a handwritten one
- the types in the server's code
- `packages/api/openapi.json`, written by `bun run api`. A test fails if it doesn't match the server.

**Each app gets its code from `openapi.json`:**

| App | Made with |
|---|---|
| Web | `openapi-typescript` for the types, `openapi-fetch` to call with. In `features/account/api.ts` |
| iPhone | Apple's Swift OpenAPI Generator |
| Android | OpenAPI Generator for Kotlin, or Fabrikt; to be tried in stage 3 |

- `openapi-fetch` rather than `got`, which is for Node and doesn't run in a browser. It's under 3 kB, and knows which addresses there are and what they take. It'll be the app's fourth package.
- Tried 29 Dec with our versions, from the server to a typed call: works.
- **Done first in this stage,** not last: the new addresses are then written the right way from the start. The ones we have are moved at the same time.
- **Old apps and new versions of the API:** see `docs/api-versions.md`.

## Texts and translation

Not in this stage, but two things here make it easier later (`docs/plan.md`, "Translations"):
- **The server answers with codes and numbers,** not sentences, wherever it can: `{ "limit": "careful", "joint": "shoulder" }`. The app has the words.
- **Dates and numbers are sent plain** (`2026-12-29`, `52.5`), and the app writes them as the person is used to.

## Asking for programs

The server knows your exercises, limits and programs, so the app only sends the form (since 31 Dec). What goes on to Claude is the same as before: never notes on exercises, and never sessions.

- **The app sends everything that's waiting first** (`saving.send`), and asks only when the server has it. So Claude never works from an old version, and gets what was changed on your other phones too.
- **If something can't be sent, it says why:** two logs that haven't been put together, or a program with a too long text. That program can't be changed by asking, since the server only has an older version of it.
- **On the server,** `person.ts` reads the exercises, limits, programs and the yes to the notice. Sessions aren't read at all. Long texts in a program are cut in the question to Claude, but never in the program you get back.

## Privacy

This is a bigger step than asking for programs. Limits, "Hurts" and notes can say something about your health, and now they're stored for good.

- **A new version of the notice,** which has to be accepted before anything is stored: what, where (Google in Stockholm), that Claude gets the part it needs, and how to get rid of it.
- **Download everything:** Export, which fetches the latest first.
- **Delete the account:** removes every record, and the login. The log on the phone you do it on stays, and other phones are logged out. Copies in the database's own backups are gone after at most a week.
- **Every request only reaches your own records.** The server takes who you are from the login and never from the request, and there are tests that try to get at someone else's.
- Still true: a proper legal check of the text before anyone else uses it.

## Where it's stored: Firestore, later Postgres

Since the server does the work, Firestore's big advantage, that phones can use it offline by themselves, doesn't matter any more. What's left:

| | Firestore | Postgres (Cloud SQL) |
|---|---|---|
| Cost now | Nothing: far below the free 50,000 reads and 20,000 writes a day | About $9–11 a month for the smallest, also when nobody uses it |
| To run | Nothing. Already there, keyless, with tests | Changes to tables, connections, updates |
| Fits | One person's records, fetched together | Questions across many records, such as statistics |
| Tests | Google's emulator, already in our workflow | An ordinary Postgres |
| When it grows | Paid per read, so think before reading a lot | A bigger machine |

**Firestore now.** Everything in this stage is about one person at a time, and a person's whole log fits in memory, so the server can read it and count in TypeScript. **Postgres when running and Garmin come** (stages 4 and 5): they give thousands of measurements, and questions across them.

The server only knows a `Store`, so changing later means writing a new one and moving the records. All `Store` tests run against every kind.

**Backups:** turn on Firestore's point-in-time recovery, so the last seven days can be restored to the minute. It costs per stored GB, which for us is next to nothing.

## Steps

Each is released by itself, and the app works after each one.

1. ~~**The API's description,** for the addresses there are.~~ (29 Dec) Nothing shows in the app.
2. ~~**Records on the server:**~~ (30 Dec) saving, reading, versions, deleting; what the records may look like; tests, also for getting at someone else's. Nothing shows in the app. *Terraform: point-in-time recovery.*
3. ~~**The web app saves with the account:**~~ (30 Dec) random ids for workouts, the first time, "3 changes waiting" and "Saved with your account" on the App page, logging out. All logic still in the app. **From here on your log is safe.**
   **The new notice, download everything, delete the account.** Released at the same time, since nothing may be stored before it. *Terraform: permission to delete a login.*
4. ~~**Asking for programs reads from the account.**~~ (31 Dec) The app sends the form and an id, nothing else.
5. **Logic moves,** one area at a time: history and progress, then muscles and the finish summary, then the prepared workouts, and last programs, exercises and limits. The app gets smaller each time. The plan: `docs/logic-on-the-server.md`.

Steps 1–4 make your log safe. Step 5 is for the native apps, and so that new features are built the new way from the start.

## What it means for the web app

It's written so that everything can be done offline, and it can go on like that through step 4: any record is sent when there's a connection, not only sessions. In step 5 it changes to the same way as the native apps, and editing programs then needs a connection.

## Decided (Greger, 29 Dec)

1. **Only logging a workout has to work offline.** What needs a connection says so when there isn't one.
2. **An account is optional through step 4 and required from step 5** (since 31 Dec).
3. **Firestore now, Postgres when running and Garmin come.** The cost isn't a problem.
4. **Logging out removes the data from the phone; logging in brings it back** from the server.
5. **No muscle map in the finish summary without a connection,** for now. Look at it again when the native apps are in place.
6. **Step 5 comes straight after step 4.** New features after that.
7. **Two workouts are always two workouts,** also when two phones logged them without a connection.
8. **The API is described in OpenAPI,** and the apps' code for it is generated from that.
9. What belongs in the apps is talked through as it comes up. Timers do: the rest timer, and the one for timed exercises.

His existing log isn't crucial to keep, but the first time is still done carefully: it's the same step for anyone who comes later.
