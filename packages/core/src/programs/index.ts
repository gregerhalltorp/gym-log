// Programs made to a request, and changes to one you have: what the app and the server both
// need. The server makes them (apps/server/src/generate); the app asks for them, shows them
// and saves them.
export { applyChanges, describeChanges, readProgram, readSlot, type Change, type ChangeAnswer } from './change-apply';
export { area, type Area } from './area';
export { PRIVACY, type ChangeBody, type MakeBody, type Me, type Person, type Problem, type Reply } from './api';
export { dataOf, personOf } from './person';
export { isLegWork, landings, PROFILES, type Activity, type Phase, type Purpose } from './profiles';
export type { ChangeRequest, Generated, GeneratedProgram, GeneratedSlot, Goal, ProgramRequest, Split } from './request';
export { programMinutes, slotSeconds, WARMUP, warmupMinutes, wholeMinutes } from './time';
export { repsText, restText, toPrograms } from './to-programs';
