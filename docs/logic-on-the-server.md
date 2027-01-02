# Step 5: the logic moves to the server

Status: **agreed 31 Dec.** The decisions are at the end. It's step 5 of `docs/account.md`, which has the idea and what's already decided.

## Why

The web app has about 1,500 lines of rules and the whole exercise catalogue: up next, last time, what to swap to, limits, hard sets, the graph. Kotlin and Swift can't use any of that. Without this step it would be written three times, and the three would slowly come to say different things.

Afterwards an app asks "what does my history look like?" and draws the answer. A new rule is written once, and all apps have it the same minute.

**What it costs:** screens that open at once today have to ask first, and the server may be asleep. Most of this plan is about not noticing that.

## What you'll notice

| | Today | After |
|---|---|---|
| Logging a workout | Works everywhere | The same, also without a connection |
| History, the graph | At once | Shows what it had last time at once, then the latest |
| Editing programs, exercises, limits | Works everywhere | Needs a connection |
| Without an account | Everything but Claude | Only the login screen |

## How it works

**Ask, and keep the answer.** Every screen asks for what it shows. The app keeps the last answer on the phone and shows it while it's asking. So a screen is empty only the very first time, and without a connection you can still look at what you saw last.

**Nothing new is quick.** Each answer has a label: the account's version, the server's version and the date. The app sends the label along next time, and if nothing has changed the server says so after reading a single record. That matters for the cost too: History has to read every workout, and Firestore is paid per read.

**Your own changes come first.** Before it asks, the app sends what's waiting, as it does before asking Claude since step 4. Otherwise you'd log a set, open History, and not find it.

**The person's date.** "Today" and "up next" depend on where you are, so the app sends its date. The server never uses its own.

**Codes and numbers, not sentences.** `{ "limit": "careful", "joint": "knee" }`, and the app has the words. That keeps the way open for translation.

**While it's asking** a small sign in the header turns. **Without a connection** it becomes a crossed-out cloud that stays until the connection is back. Tapping it says what still works, that nothing is lost, and how much is waiting. It's in the header so that nothing on the page moves. Buttons that need a connection are grey, with a word on why. It goes by whether the server answers, not by what the phone claims.

## The workouts, prepared

This is the important part, since it has to work in a basement. One address gives everything Train needs, for all programs in use:

- The programs, in the order they're up next
- For each exercise: name, how it's counted, target, rest, hint, warning
- Which exercise to start with, and what it can be swapped to
- Last time's sets, for each of those

The app keeps the latest and makes a workout from it. It asks again when it opens, after a finished workout and after a program has been changed. Not after every set: nothing in it changes during a workout.

**What stays in the app:** the workout being typed, the clocks, saving on the phone and sending when it can, and one small rule: after a workout, move that program last and take the next one.

**What gets a little worse without a connection:** a second workout before the first has been sent shows last time from before both. The muscle map in the finish summary comes when the workout has been sent (decided 29 Dec).

### How it was built (5c)

- **`GET /v1/workouts?date=…`**, about 15 KB. The rules are in `apps/server/src/workouts/`. Warnings are codes. Each exercise has its two latest times, so that the workout on screen is never its own "last time".
- **It's always kept on the phone,** however many other answers there are (`WORKOUTS` in `features/latest/`). After a change on another screen it's asked for in the background (`train/ask.ts`), so what you changed at home is there in the basement.
- **If there's never been an answer on this phone,** such as right after an update without a connection, Train makes do with the phone's own copy: the programs, without last time and what to swap to (`fromCopy` in `train/session.ts`). That goes away in 5f.
- **An old workout of a program that isn't in use any more** can be looked at and corrected, but its targets (4 × 8) aren't shown.

## Programs (5d)

- **`/v1/programs`** has your programs: list, create, save, archive, delete, and go back after a change that was asked for. The rules are in `apps/server/src/programs/`. The server gives programs and slots their ids, and says what may be deleted (one without workouts).
- **Each program has a version,** and saving says which one was changed. If someone else was first the answer is `409 changed`: the app fetches theirs, keeps what you typed, and lets you choose.
- **Asking Claude for programs moved** from `POST /v1/programs` to `POST /v1/suggestions`. Using a suggestion is creating programs; making a suggested change is saving a program with the wish along.
- **In the app** a program is a draft until Save. You can go on typing without a connection, but not save. `latest.change` sends what's waiting first (a new exercise may be used in the program), and fetches the result to the phone's own copy afterwards, which Train and the backup use until 5f.
- **`POST /v1/overview`** can be given how the program was, and answers with that too, for "was 4".
- **Left for 5e:** warnings and swaps in the editor, and the list of exercises, still come from the phone's copy.

## The parts

Each is released by itself, and the app works after each one.

| | What moves | Offline afterwards |
|---|---|---|
| **5a. Groundwork, and History** ✓ 31 Dec | Asking and keeping answers, the sign in the header, the login screen. History's list and filter, the graph | Last seen |
| **5b. Muscles** ✓ 1 Jan | Hard sets per muscle, "Mainly", how long a program takes, the finish summary | Last seen; the finish summary comes when the workout has been sent |
| **5c. The workouts, prepared** ✓ 1 Jan | Up next, last time, what to swap to, warnings. Train is rebuilt on top of it | **Everything** |
| **5d. Programs** ✓ 2 Jan | What's allowed, new ids, archive, going back after a change | Last seen, no editing |
| **5e. Exercises and limits** | The catalogue, what's allowed, alternatives, the questions about limits | Last seen, no editing |
| **5f. Cleaning up** | Export and import. The phone's full copy of your data goes away, and with it most of the code that keeps two phones alike | |

- **History first,** because it only shows things. If the way of asking and keeping answers is wrong, it's better to find out there than in the middle of a workout.
- **Until 5f the phone still has its full copy,** and everything is sent as today. So nothing can be lost on the way, and each part can be taken back.
- **5c is the risky one.** It gets tried in the gym before 5d starts.
- **Searching among exercises stays in the app.** It gets the list (143 today) and filters it as you type. Asking the server for every letter would be slow, and it's more showing than deciding.

## In the code

- **On the server,** `saved.ts` is what every such answer goes through: it reads what's needed, and adds the label (HTTP's `ETag`; with the same label, the reply is `304`). The release is part of the label, so a new version of a rule is never hidden by an old answer.
- **In the app,** `features/latest/` asks and keeps. A screen says `useLatest(key, get)` and gets what there is, whether it's loading, and why it couldn't be fetched. The last twelve answers are kept. For a program being edited there's `POST /v1/overview`, which answers about the draft without storing it; `useLatest` waits for a pause before it asks again.
- **Reading all workouts for one page of History** is fine for one person, but it's a read for each workout every time something has changed. Before there are many people: keep the date next to the record in Firestore, and read only the page.
- `apps/server/src/` gets a folder per area with its rules and tests, like the slices in the app. The rules mostly move as they are, with their tests.
- **Core disappears, bit by bit.** What's left when both sides don't need a rule any more is types, and those come from the API's description. Writing dates and numbers the way you're used to goes to the app.
- **During a move, the old and the new are compared:** the same made-up data through both, and the answers have to be the same. Then the old one is deleted.

## Decided (Greger, 31 Dec)

1. **Show what was last seen while asking,** with a small sign that it's loading, and another when there's no connection. The second one can be tapped for an explanation.
2. **The login screen comes in 5a.** But nobody is thrown out of a workout: if a login runs out, the app goes on with what's on the phone and asks to log in again. See also "A simple version" and "Tiers" in `docs/plan.md`.
3. **"This hurt" becomes part of the workout,** and the server marks the exercise when the workout arrives. Done together with the exercises (5e): until then it's saved as a change to the exercise, as before, and works without a connection too.
4. **Muscles and time follow while a program is edited:** the app asks about the draft when you pause.
5. **Correcting an old workout needs a connection.** Everything that's admin can wait until after the workout.

**How often there's no connection:** seldom. A gym in a deep basement, or flight mode to be left alone. So logging has to work fully, and the rest only has to say clearly why it can't be done right now.

**Open for the native apps:** some logic in a native app worries Greger less than logic in a web app. So what an app may work out by itself is looked at again when they're started, one rule at a time. The price is the same as ever: each rule is written once per app.
