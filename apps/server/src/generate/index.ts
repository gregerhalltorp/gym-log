// Makes programs, and changes to them, with the LLM's help; see docs/program-generation.md.

export { check, type Report } from './check';
export {
  type Ask,
  type Attempt,
  type ChangeAttempt,
  changeProgram,
  generate,
  type Question,
  type Result,
} from './generate';
export { type Gap, type Offer, type Offered, offer } from './offer';
