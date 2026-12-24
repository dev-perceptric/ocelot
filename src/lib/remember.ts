// A big answer kept in this server's memory. The Next.js data cache refuses anything over 2 MB without an error, so a
// list that outgrows it is read again on every view. Here everyone who asks at the same moment waits for one read. Once
// there's an answer, nobody waits again: an old one is given out while the next is read. After a failed read, the next
// try waits for retryMs, so a slow database isn't asked again on every view.
export function remember<T>(read: () => Promise<T>, o: { keepMs: number; retryMs: number; now?: () => number }): () => Promise<T | null> {
  const now = o.now ?? Date.now;
  let kept: { at: number; value: T } | null = null;
  let failedAt = -Infinity;
  let reading: Promise<T | null> | null = null;
  return async () => {
    if (kept && now() - kept.at < o.keepMs) return kept.value;
    if (!reading && now() - failedAt >= o.retryMs) {
      reading = read()
        .then((value) => { kept = { at: now(), value }; return value; })
        .catch((e) => { console.error(e); failedAt = now(); return null; })
        .finally(() => { reading = null; });
    }
    return kept ? kept.value : reading;
  };
}
