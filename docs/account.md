# Stage 2: your data with your account

Status: **proposal, 29 Dec.** Waiting for Greger's review; the decisions are at the end.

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

## What's stored

Each thing is a record of its own: a session, a program, an exercise, a limit, and your settings. They have ids already. Every record has a **version**, a number that goes up by one for each change to anything in the account.

- **Exercises:** only your own and the ones you've changed or marked, as when you ask for programs today. The rest come from the catalogue, which moves to the server so that all apps get the same.
- **Deleted records leave a mark** saying so. Otherwise an old phone that wakes up would bring them back.
- **What stays on the phone:** a workout being logged, and what's needed to show things quickly.

It's little data: a session is about 1 kB, so four workouts a week for ten years is about 2 MB.

## How changes travel

**Changing something** (a program, an exercise, a limit): the app sends the record and the version it started from.
- The version is still the latest: saved.
- Someone else, probably you on another phone, got there first: the server says no and sends the newer one. The app shows it and says so. Nothing is overwritten without you knowing.

**Sessions** are sent the same way, but from a queue, since they may be hours old.
- The app saves on the phone first, always, then sends after each pause in the typing and when the workout is finished. If there's no connection it tries again when there is one, and when the app is opened.
- Sending the same thing twice changes nothing, so it's always safe to try again.
- **The same session changed in two places:** the one edited last wins, and the server keeps the other for 30 days. That should be very rare, so no screen for it: I'd dig it out.

**Getting changes:** the app asks "what's new since version 512?" when it's opened and when it comes back to the front. No connection that's always open; it would cost more, and you have one phone in your hand at a time.

## The first time

This is the step where something could really be lost, so it goes slowly:

1. The app saves a backup file's worth of data on the phone, as it was.
2. **The account is empty:** "Save your 9 sessions, 3 programs and 4 changed exercises with your account?" Yes sends everything.
3. **The account has data already:** the two are put together, by the same rules as Import today, and the numbers are shown first.
4. The app reads everything back and compares it before it says "Saved with your account".

The export and import of files stay.

**Logging out** removes your data from the phone, after making sure that everything is sent. Otherwise the next person to log in on it would get your log.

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

**Core shrinks as this happens.** In the end it has the types of what's sent and little more. For Kotlin and Swift that's a description in OpenAPI, written from the same types, so all three apps get their code from one place. That's done last in this stage, when the addresses have settled.

**One thing gets a little worse:** without a connection, the finish summary shows what you did but not the muscle map. It comes when the workout has been sent.

## Asking for programs gets simpler

The server knows your exercises, limits and programs, so the app only sends the form. `Person`, which picks out what to send today, disappears. What goes on to Claude is the same as now: never notes or sessions.

## Privacy

This is a bigger step than asking for programs. Limits, "Hurts" and notes can say something about your health, and now they're stored for good.

- **A new version of the notice,** which has to be accepted before anything is stored: what, where (Google in Stockholm), that Claude gets the part it needs, and how to get rid of it.
- **Download everything,** as today's backup file, but from the server.
- **Delete the account:** removes every record, and the login. Copies in the database's own backups are gone after at most a week.
- **Every request only reaches your own records.** The server takes who you are from the login and never from the request, and there are tests that try to get at someone else's.
- Still true: a proper legal check of the text before anyone else uses it.

## Where it's stored: Firestore or Postgres

Since the server does the work, Firestore's big advantage, that phones can use it offline by themselves, doesn't matter any more. What's left:

| | Firestore | Postgres (Cloud SQL) |
|---|---|---|
| Cost now | Nothing: far below the free 50,000 reads and 20,000 writes a day | About $9–11 a month for the smallest, also when nobody uses it |
| To run | Nothing. Already there, keyless, with tests | Changes to tables, connections, updates |
| Fits | One person's records, fetched together | Questions across many records, such as statistics |
| Tests | Google's emulator, already in our workflow | An ordinary Postgres |
| When it grows | Paid per read, so think before reading a lot | A bigger machine |

**Suggestion: Firestore.** Everything we do is about one person at a time, and a person's whole log fits in memory, so the server can read it and count in TypeScript. Postgres starts to pay off with running and Garmin, which give thousands of measurements, or with statistics over many people.

The server only knows a `Store`, so changing later means writing a new one and moving the records. All `Store` tests run against every kind.

**If you want to use the credit for Postgres:** it can be a separate experiment in January. A third `Store`, same tests, and we compare. It has to be removed by 2 February, or it costs money every month. Good for the experience, but nothing in this plan needs it.

**Backups:** turn on Firestore's point-in-time recovery, so the last seven days can be restored to the minute. It costs per stored GB, which for us is next to nothing.

## Steps

Each is released by itself, and the app works after each one.

1. **Records on the server:** saving, reading, versions, deleting; what the records may look like; tests, also for getting at someone else's. Nothing shows in the app. *Terraform: point-in-time recovery.*
2. **The web app saves with the account:** the first time, the queue, "3 changes waiting" and "Saved with your account" on the App page, logging out. All logic still in the app. **From here on your log is safe.**
3. **The new notice, download everything, delete the account.** Released together with 2, or before it.
4. **Asking for programs reads from the account.**
5. **Logic moves,** one area at a time: history and progress, then muscles and the finish summary, then the prepared workouts, and last programs, exercises and limits. The app gets smaller each time.
6. **The description for Kotlin and Swift** (OpenAPI), checked against the server in the tests.

Steps 1–4 are the ones that give you something. 5 and 6 are for the native apps, and could wait until just before stage 3, but new features (running, session time) should be built the new way from the start.

## What it means for the web app

It's written so that everything can be done offline, and it can go on like that through step 4: the queue takes any record, not only sessions. In step 5 it changes to the same way as the native apps, and editing programs then needs a connection.

## Decisions

1. **Only logging a workout works offline;** everything else needs a connection. OK?
2. **An account is required in the end.** Until now the rule has been that the app works without one (`docs/cloud.md`). That can't be kept if the logic is on the server. Suggestion: optional through step 4, required from step 5.
3. **Firestore,** and Postgres as an experiment only if you feel like it.
4. **Logging out removes the data** from the phone.
5. **The finish summary without a muscle map** when there's no connection.
6. **Order:** step 5 directly after, or first something new in between?
