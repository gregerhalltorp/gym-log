// Firestore's emulator, for the tests that need it. It runs on GitHub (.github/workflows/test.yml).

import { Firestore } from '@google-cloud/firestore';

const host = process.env.FIRESTORE_EMULATOR_HOST;
export const hasEmulator = !!host;

/** New, empty databases, and `cleanUp` to empty and close them again. */
export function databases(name: string) {
  const open: { id: string; db: Firestore }[] = [];
  return {
    empty(): Firestore {
      const id = `${name}-${Date.now()}-${open.length}`;
      const db = new Firestore({ projectId: id });
      open.push({ id, db });
      return db;
    },
    async cleanUp(): Promise<void> {
      for (const { id, db } of open.splice(0)) {
        await fetch(`http://${host}/emulator/v1/projects/${id}/databases/(default)/documents`, {
          method: 'DELETE',
        });
        await db.terminate();
      }
    },
  };
}
