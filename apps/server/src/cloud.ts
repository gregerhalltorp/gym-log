// Starts the server on Cloud Run. Everything it needs to know comes from infra/cloud-run.tf,
// as environment variables. None of them is secret.

import { Firestore } from '@google-cloud/firestore';
import { claudeApi } from './claude-api';
import { deleteFirebaseLogin, firebaseAuth } from './firebase-auth';
import { FirestoreStore } from './firestore-store';
import { googleIdentity } from './google';
import { FirestoreRecords } from './records/firestore';
import { createServer, MAX_BODY } from './server';

const setting = (name: string): string =>
  process.env[name] ||
  (() => {
    throw new Error(`${name} isn't set`);
  })();
const list = (name: string): string[] =>
  setting(name)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
const number = (name: string): number => {
  const n = Number(setting(name));
  if (!(n >= 0)) throw new Error(`${name} isn't a number`);
  return n;
};

const project = setting('PROJECT');
const db = new Firestore({ projectId: project });
const claude = claudeApi(
  {
    identity: googleIdentity,
    federation: {
      organization: setting('CLAUDE_ORGANIZATION'),
      workspace: setting('CLAUDE_WORKSPACE'),
      account: setting('CLAUDE_ACCOUNT'),
      rule: setting('CLAUDE_RULE'),
    },
  },
  setting('MODEL'),
);

Bun.serve({
  port: Number(process.env.PORT) || 8080,
  idleTimeout: 255, // an answer can take minutes
  maxRequestBodySize: MAX_BODY * 2, // the server says no before this, with an answer the app understands
  fetch: createServer({
    auth: firebaseAuth(project),
    deleteLogin: deleteFirebaseLogin(project),
    invited: list('INVITED').map((e) => e.toLowerCase()),
    origins: list('ORIGINS'),
    limits: { perPerson: number('PER_PERSON'), everybody: number('EVERYBODY') },
    store: new FirestoreStore(db),
    records: new FirestoreRecords(db),
    ask: claude.ask,
    release: process.env.K_REVISION ?? 'cloud', // Cloud Run's name for this version
    checks: { claude: claude.check, store: () => db.collection('counts').limit(1).get() },
    log: (line) => console.log(JSON.stringify(line)),
  }),
});
console.log('started');
