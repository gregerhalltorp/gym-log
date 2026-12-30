# Old apps and a changing server

Status: **agreed 30 Dec.** The version check is built. The rest starts with the first app in a store.

The server can be released in minutes. An app in a store takes days, and then sits on phones until someone updates it. So a new server meets old apps, and mustn't make them crash. At the same time we have to be able to clean up: "never change anything" would leave every mistake in the API for good.

## The rules

1. **A new version only for a breaking change.** `/v1` becomes `/v2` when something is removed, gets a new meaning, or becomes required. New addresses and optional fields go into the version there is.
2. **The two latest versions work,** and the previous one for **at least 30 days** after the apps for the new one are in the stores. So two breaking changes in a week don't lock anyone out.
3. **The server's own code only knows the newest version.** What an older one needs is translated at the edge, in one file per old version: its requests on the way in, our answers on the way out. That file is deleted with the version. (Stripe does it like this.)
4. **An app that's too old is told so, and never crashes:** `update-needed`.
5. **A workout is never in the way.** The update screen comes before or after, not in the middle, and what's logged is always kept on the phone. Workouts waiting to be sent have to survive the update, so saving a workout is the address to be most careful with.

**Until the first app is in a store,** only the web app calls the server, and it updates itself. `/v1` may change freely, and the native apps start from a clean one.

## What counts as breaking

| Change | Breaking? |
|---|---|
| New address, new optional field in a request, new field in an answer | No |
| Removing or renaming, another type, a new required field in a request, stricter limits | Yes |
| Same shape, other meaning, such as seconds that become minutes | Yes, and no tool will notice |
| **A new value in a fixed list in an answer,** such as a muscle or an error | Yes, unless every app copes with values it doesn't know |

The last one is easy to miss: code generated for Kotlin and Swift can fail on a value that wasn't there when it was made. So the native apps have to cope with unknown values from the start: show the exercise without the unknown muscle, treat an unknown error as "something went wrong". To be tried when we choose the generators.

## How it works now

- Every request says what it comes from: `trana-app: web/2.10.0 api/1`. The last number is what the app was built for.
- The numbers are in `apps/server/src/api/versions.ts`: `API`, which apps are built for now, and `OLDEST`, which still gets answers.
- Older than `OLDEST` gets `410` and `update-needed`, before login is looked at. The web app then looks for its new version and offers a restart.
- An app that doesn't say (2.9.1 and earlier) counts as 1.
- The server logs each version it sees, once each while it's running, without whose it is: search for `"kind":"app"` in the logs.

**After a breaking change, until the stores:** raise both `API` and `OLDEST`, and run `bun run api`. The server is released a minute or so before the web app, so for that long the app may offer a restart that doesn't help yet.

## With the native apps

- **The number and the path become the same:** 1 is `/v1`.
- **When an app starts** it also asks if there's a newer one, for a friendly reminder before it's needed.
- **One app version can be stopped by itself,** if it turns out to have a serious bug.
- **Android:** Google Play can do the update inside the app, on a full screen that has to be finished before you can go on.
- **iPhone:** there's nothing like that. We show our own screen with a link to the App Store.
- **Old phones:** when an app stops supporting an old Android or iOS, people there can't update at all. Look at how many they are before the version they have is removed.
- **A tool that finds breaking changes:** oasdiff compares `openapi.json` with the last release, in GitHub's test run. To be tried first: its support for OpenAPI 3.1, which we use, is in beta.

## Why not GraphQL

Apps name every field they use, so it's visible when one can be removed. But removing it still breaks an old app, so the check above would be needed anyway, and it's more to build and protect. It pays off with many teams or unknown apps. We have three, and make them ourselves.
