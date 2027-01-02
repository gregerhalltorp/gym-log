// What the server and the apps say to each other, for the web app. openapi.json describes it,
// types.ts is made from that, and version.ts has its number; all are written by `bun run api` from the schemas in
// apps/server/src/api. Don't edit them by hand.

import type { components, paths } from './types';

export { API } from './version';
export type { paths };

type Schemas = components['schemas'];
export type Me = Schemas['Me'];
export type Problem = Schemas['Problem'];
export type Reply = Schemas['Reply'];
export type RecordChange = Schemas['RecordChange'];
export type Saved = Schemas['Saved'];
export type StoredRecord = Schemas['Record'];
export type History = Schemas['History'];
export type Progress = Schemas['Progress'];
export type Summary = Schemas['Summary'];
export type Worked = Schemas['Worked'];
export type Workouts = Schemas['Workouts'];
export type Programs = Schemas['Programs'];
export type Overview = Schemas['Overview'];
