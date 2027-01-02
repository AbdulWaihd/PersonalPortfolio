const usage = new Map();
export function allowed(ip) {
  // Best effort per isolate. Use Cloudflare rate limiting for a site-wide policy.
  const minute = Math.floor(Date.now() / 60000);
  if (usage.size >= 4096) {
    for (const [key, bucket] of usage) if (bucket.minute !== minute) usage.delete(key);
    if (usage.size >= 4096 && !usage.has(ip)) return false;
  }
  const bucket = usage.get(ip);
  const count = bucket?.minute === minute ? bucket.count + 1 : 1;
  usage.set(ip, { minute, count });
  return count <= 8;
}
