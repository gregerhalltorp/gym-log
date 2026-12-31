# Step 5: the logic moves to the server

Status: **proposed 31 Dec,** waiting for Greger. The questions are at the end. It's step 5 of `docs/account.md`, which has the idea and what's already decided.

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

**Without a connection** the app shows a thin line at the top, and buttons that need one are grey, with a word on why. It goes by whether the server answers, not by what the phone claims.

## The workouts, prepared

This is the important part, since it has to work in a basement. One address gives everything Train needs, for all programs in use:

- The programs, in the order they're up next
- For each exercise: name, how it's counted, target, rest, hint, warning
- Which exercise to start with, and what it can be swapped to
- Last time's sets, for each of those

The app keeps the latest and makes a workout from it. It asks again when it opens, after a finished workout and after a program has been changed.

**What stays in the app:** the workout being typed, the clocks, saving on the phone and sending when it can, and one small rule: after a workout, move that program last and take the next one.

**What gets a little worse without a connection:** a second workout before the first has been sent shows last time from before both. The muscle map in the finish summary comes when the workout has been sent (decided 29 Dec).

## The parts

Each is released by itself, and the app works after each one.

| | What moves | Offline afterwards |
|---|---|---|
| **5a. Groundwork, and History** | Asking and keeping answers, the line at the top, the login screen. History's list and filter, the graph | Last seen |
| **5b. Muscles** | Hard sets per muscle, "Mainly", how long a program takes, the finish summary | Last seen; the finish summary has no map |
| **5c. The workouts, prepared** | Up next, last time, what to swap to, warnings. Train is rebuilt on top of it | **Everything** |
| **5d. Programs** | What's allowed, new ids, archive, going back after a change | Last seen, no editing |
| **5e. Exercises and limits** | The catalogue, what's allowed, alternatives, the questions about limits | Last seen, no editing |
| **5f. Cleaning up** | Export and import. The phone's full copy of your data goes away, and with it most of the code that keeps two phones alike | |

- **History first,** because it only shows things. If the way of asking and keeping answers is wrong, it's better to find out there than in the middle of a workout.
- **Until 5f the phone still has its full copy,** and everything is sent as today. So nothing can be lost on the way, and each part can be taken back.
- **5c is the risky one.** It gets tried in the gym before 5d starts.
- **Searching among exercises stays in the app.** It gets the list (143 today) and filters it as you type. Asking the server for every letter would be slow, and it's more showing than deciding.

## In the code

- `apps/server/src/` gets a folder per area with its rules and tests, like the slices in the app. The rules mostly move as they are, with their tests.
- **Core disappears, bit by bit.** What's left when both sides don't need a rule any more is types, and those come from the API's description. Writing dates and numbers the way you're used to goes to the app.
- **During a move, the old and the new are compared:** the same made-up data through both, and the answers have to be the same. Then the old one is deleted.

## To decide

1. **Show what was last seen while asking, and without a connection?** I suggest yes, with the line at the top when it may be old. Otherwise History is empty in the basement.
2. **The login screen already in 5a?** I suggest yes: from then on, one way for everything instead of two. A log on a phone without an account isn't lost: it can be exported, and it's saved with the account when you log in. Those who aren't invited can't use the app any more.
3. **"This hurt" during a workout,** without a connection. Today it changes the exercise at once, which will need the server. I suggest it becomes part of the workout instead: it's saved with it, and the server marks the exercise when the workout arrives.
4. **While you edit a program,** the muscles and the time change as you go. I suggest the app asks the server about the draft when you pause, so it stays that way, a moment later. The other way is to show them only after you've saved.
5. **Correcting an old workout** needs a connection. Fine? Today's always works.
