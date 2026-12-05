// Shared helpers for the joining-two-sets review (synthetic data only; in-memory rosters; nothing touches disk or network).
import { generateIdentity, setIdFor, type DeviceIdentity } from '@src/main/mesh/crypto/identity';
import { makeAddEntry, makeGenesisEntry, seenForNextEntry, type SignedEntry } from '@src/main/mesh/crypto/roster';
import { newSetSecret } from '@src/main/mesh/crypto/keys';

export interface Set { ids: DeviceIdentity[]; names: string[]; log: SignedEntry[]; setId: Buffer; secret: Buffer }
/** A set of n devices; admissions spread so no signer passes the 4-admission limit. */
export function makeSet(n: number, prefix: string): Set {
  const ids = Array.from({ length: n }, () => generateIdentity());
  const names = ids.map((_, i) => `${prefix}${i}`);
  const log: SignedEntry[] = [makeGenesisEntry(ids[0], names[0], 'linux', 1)];
  const count = new Map<number, number>();
  for (let i = 1; i < n; i++) {
    let by = 0; while ((count.get(by) ?? 0) >= 4) by++;
    count.set(by, (count.get(by) ?? 0) + 1);
    log.push(makeAddEntry(ids[by], { name: names[i], platform: 'linux', signKey: ids[i].signKey, agreeKey: ids[i].agreeKey }, seenForNextEntry(log, ids[by].deviceId), 2 + i));
  }
  return { ids, names, log, setId: setIdFor(ids[0].signKey), secret: newSetSecret() };
}
export const guardHome = (): void => { const h = process.env.HOME ?? ''; if (!h.includes('js-recheck-home-')) throw new Error('not the review sandbox'); };
