export function computeNextSendAt(
  lastReleasedAt: Date | null,
  intervalMs: number,
  now: Date,
): Date {
  const earliest = lastReleasedAt ? new Date(lastReleasedAt.getTime() + intervalMs) : now;
  return earliest.getTime() > now.getTime() ? earliest : now;
}

export function computeEtaForPosition(
  nextSendAt: Date,
  intervalMs: number,
  position: number,
): Date {
  return new Date(nextSendAt.getTime() + position * intervalMs);
}
