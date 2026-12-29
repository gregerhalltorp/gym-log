// Programs made to a request, and changes to one you have: what the app and the server both
// need. The server makes them (apps/server/src/generate); the app asks for them, shows them
// and saves them.

export {
  type ChangeBody,
  type MakeBody,
  type Me,
  type Person,
  PRIVACY,
  type Problem,
  type Reply,
} from './api';
export { type Area, area } from './area';
export {
  applyChanges,
  type Change,
  type ChangeAnswer,
  describeChanges,
  readProgram,
  readSlot,
} from './change-apply';
export { dataOf, personOf } from './person';
export { type Activity, isLegWork, landings, type Phase, PROFILES, type Purpose } from './profiles';
export type {
  ChangeRequest,
  Generated,
  GeneratedProgram,
  GeneratedSlot,
  Goal,
  ProgramRequest,
  Split,
} from './request';
export { programMinutes, slotSeconds, WARMUP, warmupMinutes, wholeMinutes } from './time';
export { repsText, restText, toPrograms } from './to-programs';
