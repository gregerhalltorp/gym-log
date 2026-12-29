# Injuries and limits

Status: **built**, except the parts about program generation. The rule is in `packages/core/src/limits.ts`, the screen under Program → Limits.

## The idea

The app should work for anyone with something that hurts, not just one kind of injury. Three separate layers, each with one job:

| Layer | Says | Where |
|---|---|---|
| **1. The exercise** | How much it strains each joint (1–3), and which positions it involves: hanging, bent forward, deep knee bend and so on | The catalogue, the same for everyone |
| **2. The person's limits** | "Careful with hanging", "Avoid strain on the knees" | That person's own data |
| **3. The verdict on one exercise** | "Works for me" or "Hurts" | That person's own data |

**The more specific layer wins.** If you avoid arms overhead but say one overhead exercise works, that one is allowed. If something hurts, it's out, whatever its scores say.

Why both joints and positions: a sore joint often takes a heavy load in one position and none at all in another. A score alone can't tell those apart, and a position alone misses plain overload.

## Limits

```ts
interface Limit {
  /** What to watch: a position, or strain on a joint. */
  on: { position: Position } | { joint: Joint };
  /** careful: allowed, but marked (and, once programs are generated, placed late in the session). avoid: not suggested. */
  level: 'careful' | 'avoid';
  /** Free text: "fine once warm". */
  note: string;
  /** For something temporary; after this date the app asks whether it still applies. */
  until?: string;
}
```

A person has at most one limit per position or joint, so that's also what identifies it. Limits are in `data.limits`; positions the app has asked about and been told are fine are in `settings.notLimits`.

One rule, `verdict(exercise, limits)`, answers `ok`, `careful` or `avoid` with the reason in words:

1. Marked "Hurts": `avoid`. Marked "Works for me": `ok`.
2. Otherwise the strictest limit that matches. A position matches if the exercise has it. For a joint, heavy strain (3) counts in full. Moderate strain (2) on a joint to avoid is only `careful`, with "some strain on the shoulder" as the reason: what works differs from person to person, so it's still offered, to try and then mark as "Works for me" or "Hurts". (Until 27 Dec, moderate strain was left out too; for the shoulders that ruled out nearly every row.)
3. Once there are limits, an exercise without the information filled in is `careful`, with that as the reason. The app never claims that something is safe.

## Adding a limit

Pick where it hurts (shoulder, elbow, wrist, lower back, hip, knee, ankle). The app shows the positions that matter for that joint, with example exercises to recognise, and you mark the ones that hurt or need care. If you don't know, you can choose the whole joint.

**Suggestions:** when at least two exercises marked as "Hurts" share a position, and more of those than of the ones that work, the app asks: "These all have you hanging from a bar. Be careful with hanging in general?" It only asks, never decides.

## Where it's used

- **Alternatives and the exercise list:** `avoid` is left out of suggestions and marked in the list; `careful` is marked, with the reason.
- **Programs:** a planned exercise that should be avoided gets a note and a suggested swap.
- **In Train:** "This hurt" on each exercise marks it right away, with Undo. Verdicts are saved at once, also under Exercises, so an open draft there can't overwrite one.
- **Program generation:** the code filters first, so the LLM is only offered exercises that are allowed. Limits are also sent as text so it can explain its choices. The result is checked with the same `verdict`.

## Being careful with it

- The app isn't medical advice and shouldn't sound like it. It avoids what you've said hurts; it doesn't diagnose, and it says to see a professional when something keeps hurting or gets worse.
- Limits and verdicts are health information. They stay on the device and in your own backup file, and are only sent to an LLM after the privacy notice (`docs/plan.md`).
- The repo is public: no real person's injuries in docs, tests or examples.
