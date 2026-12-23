// // In-memory replacement for the Upstash limiter: 3 attempts per minute.
// // Counts reset when the server restarts.

// const LIMIT = 3;
// const WINDOW_MS = 60_000;
// const hits = new Map<string, number[]>();

// export const loginRateLimit = {
//   async limit(key: string) {
//     const now = Date.now();
//     const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
//     const success = recent.length < LIMIT;
//     if (success) recent.push(now);
//     hits.set(key, recent);

//     return {
//       success,
//       limit: LIMIT,
//       remaining: LIMIT - recent.length,
//       reset: (recent[0] ?? now) + WINDOW_MS, // time in ms, same as Upstash
//     };
//   },
// };


// In-memory login lockout. First 5 wrong attempts lock for 1 minute,
// then every 3 further wrong attempts lock for 3 minutes.
// Resets on a successful login or a server restart.

type Entry = { attempts: number; lockedUntil: number };
const entries = new Map<string, Entry>();

const secondsLeft = (e: Entry) =>
  Math.max(0, Math.ceil((e.lockedUntil - Date.now()) / 1000));

export const loginRateLimit = {
  // Call before checking the password. Counts the attempt straight away,
  // so many parallel requests cannot slip past the limit.
  attempt(key: string) {
    const e = entries.get(key) ?? { attempts: 0, lockedUntil: 0 };
    if (secondsLeft(e) > 0) {
      return { allowed: false, retryAfter: secondsLeft(e) };
    }
    e.attempts += 1;
    if (e.attempts === 5) e.lockedUntil = Date.now() + 60_000;
    else if (e.attempts > 5 && (e.attempts - 5) % 3 === 0) {
      e.lockedUntil = Date.now() + 180_000;
    }
    entries.set(key, e);
    // retryAfter > 0 means: if this password is wrong, the lock starts now
    return { allowed: true, retryAfter: secondsLeft(e) };
  },

  clear(key: string) {
    entries.delete(key);
  },
};