// The description of the whole API, as it's written to packages/api/openapi.json.

import { MemoryRecords } from '../records/memory';
import { createApp } from '../server';
import { MemoryStore } from '../store';
import { API } from './versions';

export function apiDocument() {
  // Only described, never called.
  const app = createApp({
    auth: async () => null,
    deleteLogin: async () => {},
    invited: [],
    store: new MemoryStore(),
    records: new MemoryRecords(),
    ask: () => () => Promise.reject(new Error('Only a description')),
    limits: { perPerson: 0, everybody: 0 },
    origins: [],
  });
  app.openAPIRegistry.registerComponent('securitySchemes', 'google', {
    type: 'http',
    scheme: 'bearer',
    description: 'A Firebase ID token, from a login with Google',
  });
  return app.getOpenAPI31Document({
    openapi: '3.1.0',
    info: { title: 'Träna', version: String(API) },
    servers: [{ url: 'https://server-ctwgfxrpaa-ma.a.run.app' }],
  });
}
