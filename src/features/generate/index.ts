// Generate slice: public API. Programs made to a request, and changes to one you have. No screen yet, only
// scripts/generate.ts; see docs/program-generation.md. Runs outside the browser too, so
// nothing here may import a screen or a stylesheet.
export type { Generated, GeneratedProgram, GeneratedSlot, Goal, ProgramRequest, Split } from './request';
export { PROFILES, type Activity, type Phase, type Purpose } from './profiles';
export { PRIVACY, type ChangeBody, type MakeBody, type Me, type Person, type Problem, type Reply } from './api';
export { dataOf, personOf } from './person';
export { offer, type Gap, type Offer, type Offered } from './offer';
export { check, type Report } from './check';
export { changeProgram, generate, type Ask, type Attempt, type ChangeAttempt, type Question, type Result } from './generate';
export { describeChanges, type Change, type ChangeAnswer } from './change-apply';
export { wholeMinutes, type ChangeRequest } from './change-check';
export { programMinutes, warmupMinutes } from './time';
export { repsText, restText, toPrograms } from './to-programs';
