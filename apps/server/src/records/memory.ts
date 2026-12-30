// Records in memory, for tests and for running on your own computer.

import type { RecordChange, Records, Saved, StoredRecord } from '../api/schemas';
import { carryOut, page, type RecordStore, type Replaced, startFrom } from './rules';

interface Account {
  version: number;
  records: Map<string, StoredRecord>;
  replaced: Replaced[];
}

export class MemoryRecords implements RecordStore {
  private accounts = new Map<string, Account>();

  private account(user: string): Account {
    const a = this.accounts.get(user) ?? { version: 0, records: new Map(), replaced: [] };
    this.accounts.set(user, a);
    return a;
  }

  async save(user: string, changes: RecordChange[], now: number): Promise<Saved> {
    const a = this.account(user);
    const { reply, version, save, aside } = carryOut(changes, a, now);
    a.version = version;
    for (const [key, r] of save) a.records.set(key, structuredClone(r));
    a.replaced.push(...aside);
    return reply;
  }

  async since(user: string, version: number, most: number): Promise<Records> {
    const a = this.account(user);
    const { from, fresh } = startFrom(version, a.version);
    const found = [...a.records.values()]
      .filter((r) => r.version > from)
      .sort((x, y) => x.version - y.version);
    return structuredClone(page(found.slice(0, most + 1), most, from, fresh));
  }

  replaced = async (user: string): Promise<Replaced[]> => this.account(user).replaced;
}
