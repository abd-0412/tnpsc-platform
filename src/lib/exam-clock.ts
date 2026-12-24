/** Wall-clock countdown for a single browser attempt. Not a server-enforced expiry. */
export function examClock(durationSeconds: number, deadlineMs: number, nowMs: number, previousElapsed = 0) {
  const duration = Math.max(0, Math.floor(durationSeconds));
  const remaining = Math.max(0, Math.min(duration, Math.ceil((deadlineMs - nowMs) / 1000)));
  const elapsed = Math.min(duration, Math.max(previousElapsed, duration - remaining));
  return { remaining: Math.min(remaining, duration - elapsed), elapsed, expired: elapsed >= duration };
}
