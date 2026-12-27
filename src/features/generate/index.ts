// Generate slice: public API. Programs made to a request. No screen yet, only
// scripts/generate.ts; see docs/program-generation.md. Runs outside the browser too, so
// nothing here may import a screen or a stylesheet.
export type { Generated, GeneratedProgram, GeneratedSlot, Goal, ProgramRequest, Split } from './request';
export { PROFILES, type Activity, type Phase, type Purpose } from './profiles';
export { offer, type Gap, type Offer, type Offered } from './offer';
export { check, type Report } from './check';
export { generate, type Ask, type Question, type Result } from './generate';
export { programMinutes, warmupMinutes } from './time';
export { repsText, restText, toPrograms } from './to-programs';
