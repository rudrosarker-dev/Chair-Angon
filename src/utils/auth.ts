/**
 * Admin Authentication Lockout Guard & Password Hashing Helper.
 * Enforces 5-attempt brute-force lockout (15-minute cooldown).
 */

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export interface LoginLockoutState {
  failedAttempts: number;
  lockedUntilMs: number | null;
}

export function getLockoutStatus(
  state: LoginLockoutState,
  nowMs: number = Date.now()
): { isLocked: boolean; remainingSeconds: number; attemptsLeft: number } {
  if (state.lockedUntilMs && state.lockedUntilMs > nowMs) {
    return {
      isLocked: true,
      remainingSeconds: Math.ceil((state.lockedUntilMs - nowMs) / 1000),
      attemptsLeft: 0,
    };
  }
  const activeAttempts = state.lockedUntilMs && state.lockedUntilMs <= nowMs ? 0 : state.failedAttempts;
  return {
    isLocked: false,
    remainingSeconds: 0,
    attemptsLeft: Math.max(0, MAX_LOGIN_ATTEMPTS - activeAttempts),
  };
}

export function recordFailedLogin(
  state: LoginLockoutState,
  nowMs: number = Date.now()
): LoginLockoutState {
  const baseAttempts =
    state.lockedUntilMs && state.lockedUntilMs <= nowMs ? 0 : state.failedAttempts;
  const nextAttempts = baseAttempts + 1;

  if (nextAttempts >= MAX_LOGIN_ATTEMPTS) {
    return {
      failedAttempts: nextAttempts,
      lockedUntilMs: nowMs + LOCKOUT_DURATION_MS,
    };
  }

  return {
    failedAttempts: nextAttempts,
    lockedUntilMs: null,
  };
}

export function resetLoginLockout(): LoginLockoutState {
  return { failedAttempts: 0, lockedUntilMs: null };
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
