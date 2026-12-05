import type { CredentialStore } from './index';

export interface SecureKeyValue {
  get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void>; remove(key: string): Promise<void>;
}
/** Inactive-bank writes then one pointer commit; a failed write retains the prior record. */
export function chunkedCredentialStore(storage: SecureKeyValue): CredentialStore {
  const pointer = 'campuslife.session.pointer';
  async function metadata() {
    const raw = await storage.get(pointer);
    if (raw === null || raw === 'signed-out') return null;
    const match = /^([ab]):(\d{1,3})$/u.exec(raw);
    if (!match || Number(match[2]) < 1 || Number(match[2]) > 128) throw new Error('Invalid secure record.');
    return { bank: match[1], count: Number(match[2]) };
  }
  const key = (bank: string, index: number) => `campuslife.session.${bank}.${index}`;
  return {
    async read() {
      const meta = await metadata();
      if (!meta) return null;
      let value = '';
      for (let index = 0; index < meta.count; index++) {
        const chunk = await storage.get(key(meta.bank, index));
        if (chunk === null) throw new Error('Incomplete secure record.');
        value += chunk;
      }
      return value;
    },
    async write(value) {
      const previous = await metadata();
      const bank = previous?.bank === 'a' ? 'b' : 'a';
      // Code-point boundaries avoid splitting surrogate pairs across native writes.
      const characters = Array.from(value);
      const count = Math.ceil(characters.length / 400);
      if (count < 1 || count > 128) throw new Error('Secure record is too large.');
      for (let index = 0; index < count; index++) await storage.set(key(bank, index), characters.slice(index * 400, (index + 1) * 400).join(''));
      await storage.set(pointer, `${bank}:${count}`);
      if (previous) for (let index = 0; index < previous.count; index++) {
        try { await storage.remove(key(previous.bank, index)); } catch { /* unreachable old bank; clear retries all keys */ }
      }
    },
    async clear() {
      // Durable tombstone first: a partial cleanup cannot resurrect authorization.
      await storage.set(pointer, 'signed-out');
      for (const bank of ['a', 'b']) for (let index = 0; index < 128; index++) await storage.remove(key(bank, index));
    },
  };
}
