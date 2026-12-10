export const IDLE_MS = 30 * 60_000;
export const ABSOLUTE_MS = 8 * 60 * 60_000;
export const WARNING_MS = 2 * 60_000;

export type SessionWindow = {
  id: string;
  expiresAt: number;
  absoluteAt: number;
  serverNow: number;
};
