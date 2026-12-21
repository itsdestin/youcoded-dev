// Dev checks step aside for the person using the computer.
//
// WHY (2026-12-21): the owner's freeze log showed his installed app stalling for seconds at 8:20 pm on Dec 19 while eight
// test-run Chrome windows (a screenshot/check run started by a Claude session) used several cores and 1+ GB each. Checks are
// background work: run at low CPU priority (nice 10) and best-effort low disk priority, so the apps he is using come first.
// They only slow down when the computer is actually busy. Children (Chrome, Vite, vitest) inherit it.
// Opt out with YC_FULL_PRIORITY=1 (the promo film recorder sets it: dropped frames there would spoil a recording).
import { execFile } from 'node:child_process';
import { setPriority, getPriority } from 'node:os';

export const BACKGROUND_NICE = 10;

/** Lower this process's priority once. Never throws; a no-op on opt-out or when already at least this low. */
export function yieldToUser(env = process.env, pid = process.pid) {
  if (env.YC_FULL_PRIORITY === '1') return false;
  try {
    if (getPriority(pid) >= BACKGROUND_NICE) return false;
    setPriority(pid, BACKGROUND_NICE);
  } catch { return false; }
  // Disk: best-effort class, lowest level (not "idle", which can starve a check outright). Linux only; ignored elsewhere.
  if (process.platform === 'linux') execFile('ionice', ['-c2', '-n7', '-p', String(pid)], () => {});
  return true;
}
