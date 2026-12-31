// Records in Firestore, all of a person's under one document, which has their version:
//
//   people/<user>                       { version }, or { deleted, expires } for two days
//   people/<user>/records/<kind>_<id>   { version, record }
//   people/<user>/replaced/…            { record, expires }   removed after 30 days
//
// The user always comes from the login, so nobody can get at someone else's.

import { type DocumentReference, FieldPath, type Firestore } from '@google-cloud/firestore';
import type { RecordChange, Records, Saved, StoredRecord } from '../api/schemas';
import {
  carryOut,
  KEEP_REMOVED,
  type Kind,
  keyOf,
  page,
  type RecordStore,
  type Replaced,
  startFrom,
} from './rules';

interface PersonDoc {
  version?: number;
  deleted?: true;
  expires?: Date;
}
/** As text: we never search in it, and it comes back exactly as it was. */
interface RecordDoc {
  version: number;
  record: string;
}
const read = (d: RecordDoc): StoredRecord => JSON.parse(d.record) as StoredRecord;

export class FirestoreRecords implements RecordStore {
  constructor(private readonly db: Firestore) {}

  private person = (user: string) =>
    this.db.collection('people').doc(user) as DocumentReference<PersonDoc>;
  private record = (user: string, key: string) =>
    this.person(user).collection('records').doc(key) as DocumentReference<RecordDoc>;

  save(user: string, changes: RecordChange[], now: number): Promise<Saved | null> {
    const person = this.person(user);
    const keys = [...new Set(changes.map(keyOf))];
    return this.db.runTransaction(async (tx) => {
      // Everyone who saves reads the person first, so two at a time take turns.
      const [was, ...found] = await Promise.all([
        tx.get(person),
        ...keys.map((k) => tx.get(this.record(user, k))),
      ]);
      if (was.data()?.deleted) return null;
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

  async since(user: string, version: number, most: number): Promise<Records | null> {
    const person = this.person(user);
    const now = (await person.get()).data();
    if (now?.deleted) return null;
    const { from, fresh } = startFrom(version, now?.version ?? 0);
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

  async version(user: string): Promise<number | null> {
    const now = (await this.person(user).get()).data();
    return now?.deleted ? null : (now?.version ?? 0);
  }

  async read(user: string, kinds: readonly Kind[]): Promise<StoredRecord[] | null> {
    const person = this.person(user);
    const [now, ...found] = await Promise.all([
      person.get(),
      ...kinds.map((kind) =>
        // The ids that begin with it: "`" is the character after "_". Nothing else is read.
        person
          .collection('records')
          .where(FieldPath.documentId(), '>=', `${kind}_`)
          .where(FieldPath.documentId(), '<', `${kind}\``)
          .get(),
      ),
    ]);
    if (now.data()?.deleted) return null;
    return found.flatMap((f) => f.docs.map((d) => read(d.data() as RecordDoc)));
  }

  async remove(user: string, now: number): Promise<void> {
    const person = this.person(user);
    // First the mark, so nothing is saved meanwhile.
    await person.set({ deleted: true, expires: new Date(now + KEEP_REMOVED) });
    await this.db.recursiveDelete(person.collection('records'));
    await this.db.recursiveDelete(person.collection('replaced'));
  }

  async replaced(user: string): Promise<Replaced[]> {
    const all = await this.person(user).collection('replaced').get();
    return all.docs.map((d) => ({
      record: JSON.parse(d.get('record') as string),
      expires: d.get('expires').toDate(),
    }));
  }
}
