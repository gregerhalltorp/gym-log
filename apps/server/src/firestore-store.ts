// The store in the cloud. Three collections: results, counts and usage. The first two have a
// time when they expire, and Firestore removes them then (infra/project.tf).

import {
  type DocumentReference,
  FieldPath,
  FieldValue,
  type Firestore,
} from '@google-cloud/firestore';
import type { Reply } from './api/schemas';
import {
  DAY,
  dayOf,
  isNew,
  KEEP,
  type Kept,
  type Limits,
  monthOf,
  noAnswer,
  replyNow,
  type Store,
  type Usage,
} from './store';

/** The reply is kept as text: we never search in it, and Firestore doesn't take every shape. */
interface ResultDoc {
  reply: string;
  at: number;
  day: string;
  expires: Date;
}

const read = (d: ResultDoc | undefined): Kept | null =>
  d ? { reply: JSON.parse(d.reply) as Reply, at: d.at, day: d.day } : null;
const write = (k: Kept): ResultDoc => ({
  reply: JSON.stringify(k.reply),
  at: k.at,
  day: k.day,
  expires: new Date(k.at + KEEP),
});

export class FirestoreStore implements Store {
  constructor(private readonly db: Firestore) {}

  private resultRef = (user: string, id: string) =>
    this.db.collection('results').doc(`${user}_${id}`) as DocumentReference<ResultDoc>;
  /** One for the person and one for everybody. */
  private countRefs = (user: string, day: string) =>
    [
      this.db.collection('counts').doc(`${day}_${user}`),
      this.db.collection('counts').doc(day),
    ] as const;

  async result(user: string, id: string, now: number): Promise<Reply | null> {
    return replyNow(read((await this.resultRef(user, id).get()).data()), now);
  }

  begin(
    user: string,
    id: string,
    limits: Limits,
    now: number,
  ): Promise<'new' | 'too-many-today' | 'busy-today' | Reply> {
    const ref = this.resultRef(user, id);
    const day = dayOf(now);
    const [mine, all] = this.countRefs(user, day);
    return this.db.runTransaction(async (tx) => {
      const [kept, my, everybody] = await Promise.all([tx.get(ref), tx.get(mine), tx.get(all)]);
      const before = replyNow(read(kept.data()), now);
      const count = (d: typeof my) => (d.data()?.n as number | undefined) ?? 0;
      if (!isNew(before)) return before;
      if (count(my) >= limits.perPerson) return 'too-many-today';
      if (count(everybody) >= limits.everybody) return 'busy-today';
      const expires = new Date(now + 2 * DAY);
      tx.set(mine, { n: count(my) + 1, expires });
      tx.set(all, { n: count(everybody) + 1, expires });
      tx.set(ref, write({ reply: { status: 'working' }, at: now, day }));
      return 'new';
    });
  }

  async finish(user: string, id: string, reply: Reply, now: number): Promise<void> {
    const ref = this.resultRef(user, id);
    await this.db.runTransaction(async (tx) => {
      const day = (await tx.get(ref)).data()?.day ?? dayOf(now);
      tx.set(ref, write({ reply, at: now, day }));
      if (noAnswer(reply))
        for (const c of this.countRefs(user, day))
          tx.set(c, { n: FieldValue.increment(-1) }, { merge: true });
    });
  }

  async addUsage(user: string, { model, input, output }: Usage, now: number): Promise<void> {
    const month = monthOf(now);
    await this.db
      .collection('usage')
      .doc(`${month}_${user}_${model}`)
      .set(
        {
          user,
          month,
          model,
          input: FieldValue.increment(input),
          output: FieldValue.increment(output),
        },
        { merge: true },
      );
  }

  async forget(user: string): Promise<void> {
    // Results have the user first in their id; '`' is the character after '_'.
    const id = FieldPath.documentId();
    const results = this.db
      .collection('results')
      .where(id, '>=', `${user}_`)
      .where(id, '<', `${user}\``);
    const usage = this.db.collection('usage').where('user', '==', user);
    const found = await Promise.all([results.get(), usage.get()]);
    await Promise.all(found.flatMap((f) => f.docs).map((d) => d.ref.delete()));
  }
}
