const key = "pindi-ad-visits-v1";
const visitGap = 30 * 60 * 1000;

type Visit = { lastSeen: number; skipped: number };

function readVisit(): Visit | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    const visit = JSON.parse(raw);
    if (Number.isFinite(visit?.lastSeen) && [0, 1, 2].includes(visit.skipped)) return visit;
  } catch {
    // Replace damaged records on the next eligible visit.
  }
  return null;
}

/** Only eligible homepage views count. Reloads extend the current visit. */
export function claimAdVisit(): boolean {
  try {
    const now = Date.now();
    const last = readVisit();
    const isNew = !last || now - last.lastSeen >= visitGap;
    const show = isNew && (!last || last.skipped === 2);
    const skipped = !last || show ? 0 : last.skipped + Number(isNew);
    localStorage.setItem(key, JSON.stringify({ lastSeen: now, skipped }));
    return show;
  } catch {
    // Unable to enforce the cap on this device. Leave the storefront unobstructed.
    return false;
  }
}
