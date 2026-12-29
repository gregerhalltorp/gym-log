// The rest timer's arithmetic. Pure functions only; times are milliseconds since 1970.

/** Whole seconds left until `end`, rounded up; 0 once it's passed. */
export const secondsLeft = (end: number, now: number): number => Math.max(0, Math.ceil((end - now) / 1000));

/** "+30 s": 30 more seconds, or a fresh 30 if the rest is already over. */
export const plus30 = (end: number, now: number): number => (now >= end ? now : end) + 30_000;
