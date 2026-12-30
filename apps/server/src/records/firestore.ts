// Records in Firestore, all of a person's under one document, which has their version:
//
//   people/<user>                       { version }
//   people/<user>/records/<kind>_<id>   { version, record }
//   people/<user>/replaced/…            { record, expires }   removed after 30 days
//
// The user always comes from the login, so nobody can get at someone else's.

import type { DocumentReference, Firestore } from '@google-cloud/firestore';
import type { RecordChange, Records, Saved, StoredRecord } from '../api/schemas';
import { carryOut, keyOf, page, type RecordStore, type Replaced, startFrom } from './rules';

/** As text: we never search in it, and it comes back exactly as it was. */
interface RecordDoc {
  version: number;
  record: string;
}
const read = (d: RecordDoc): StoredRecord => JSON.parse(d.record) as StoredRecord;

export class FirestoreRecords implements RecordStore {
  constructor(private readonly db: Firestore) {}

  private person = (user: string) =>
    this.db.collection('people').doc(user) as DocumentReference<{ version: number }>;
  private record = (user: string, key: string) =>
    this.person(user).collection('records').doc(key) as DocumentReference<RecordDoc>;

  save(user: string, changes: RecordChange[], now: number): Promise<Saved> {
    const person = this.person(user);
    const keys = [...new Set(changes.map(keyOf))];
    return this.db.runTransaction(async (tx) => {
      // Everyone who saves reads the person first, so two at a time take turns.
      const [was, ...found] = await Promise.all([
        tx.get(person),
        ...keys.map((k) => tx.get(this.record(user, k))),
      ]);
      const records = new Map<string, StoredRecord>();
      keys.forEach((key, i) => {
        const doc = found[i]?.data();
        if (doc) records.set(key, read(doc));
      });
      const before = { version: was.data()?.version ?? 0, records };
      const { reply, version, save, aside } = carryOut(changes, before, now);
      if (version !== before.version) tx.set(person, { version });
      for (const [key, r] of save)
        tx.set(this.record(user, key), { version: r.version, record: JSON.stringify(r) });
      for (const { record, expires } of aside)
        tx.set(person.collection('replaced').doc(), { record: JSON.stringify(record), expires });
      return reply;
    });
  }

  async since(user: string, version: number, most: number): Promise<Records> {
    const person = this.person(user);
    const { from, fresh } = startFrom(version, (await person.get()).data()?.version ?? 0);
    const found = await person
      .collection('records')
      .where('version', '>', from)
      .orderBy('version')
      .limit(most + 1)
      .get();
    return page(
      found.docs.map((d) => read(d.data() as RecordDoc)),
      most,
      from,
      fresh,
    );
  }

  async replaced(user: string): Promise<Replaced[]> {
    const all = await this.person(user).collection('replaced').get();
    return all.docs.map((d) => ({
      record: JSON.parse(d.get('record') as string),
      expires: d.get('expires').toDate(),
    }));
  }
}
