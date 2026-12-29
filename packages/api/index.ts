// What the server and the apps say to each other, for the web app. openapi.json describes it,
// and types.ts is made from that; both are written by `bun run api` from the schemas in
// apps/server/src/api. Don't edit them by hand.

import type { components, paths } from './types';

export type { paths };

type Schemas = components['schemas'];
export type Me = Schemas['Me'];
export type Problem = Schemas['Problem'];
export type Reply = Schemas['Reply'];
