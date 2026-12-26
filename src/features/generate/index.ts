// Generate slice: public API. Programs made to a request. So far only the rules around the
// LLM call; see docs/program-generation.md.
export type { Generated, GeneratedProgram, GeneratedSlot, Goal, ProgramRequest, Split } from './request';
export { offer, type Gap, type Offer, type Offered } from './offer';
export { check, type Report } from './check';
export { programMinutes } from './time';
export { toPrograms } from './to-programs';
