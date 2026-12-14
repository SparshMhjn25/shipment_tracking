import { appendFileSync, readFileSync, existsSync } from 'node:fs';
export const STALE_AFTER_HOURS = 24;

const withTimeout = (promise, ms) => {
  let timer;
  const limit = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timed out')), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
};

export function createTracker(providers, logFile) {
  const lastGood = new Map();
  if (logFile && existsSync(logFile))
    for (const line of readFileSync(logFile, 'utf8').split('\n').filter(Boolean)) {
      let r;
      try { r = JSON.parse(line); } catch { continue; } // skip a half-written line
      if (r.data && r.state !== 'UNVERIFIED') lastGood.set(`${r.provider}:${r.reference}`, r);
    }

  return async function track(providerId, input) {
    const reference = String(input).trim().toUpperCase();
    const provider = providers.find(p => p.id === providerId);
    const checkedAt = new Date().toISOString();
    const base = { provider: providerId, reference, checkedAt, simulated: true };
    const done = (result) => { if (logFile) appendFileSync(logFile, JSON.stringify(result) + '\n'); return result; };
    const unavailable = reason => done({ ...base, state: 'UNAVAILABLE', reason, data: null });

    if (!provider) return unavailable('unsupported provider');
    if (!provider.valid(reference)) return unavailable('reference format or check digit is invalid');

    let error;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const data = await withTimeout(provider.track(reference), 2000);
        if (!data) return unavailable('provider has no record of this reference');
        const age = (Date.now() - Date.parse(data.eventTime)) / 3600e3;
        const stale = !(age <= STALE_AFTER_HOURS);
        const unknown = data.status === 'UNKNOWN';
        const result = { ...base, data,
          state: unknown ? 'UNVERIFIED' : stale ? 'STALE' : 'VERIFIED',
          reason: unknown ? 'status code not recognised' : stale ? `last carrier event is over ${STALE_AFTER_HOURS}h old` : 'fresh response from provider' };
        if (!unknown) lastGood.set(`${providerId}:${reference}`, result);
        return done(result);
      } catch (e) { error = e; }
    }
    const cached = lastGood.get(`${providerId}:${reference}`);
    if (!cached) return unavailable(`${error.message} after 3 attempts`);
    return done({ ...base, state: 'STALE', data: cached.data, lastSuccessAt: cached.lastSuccessAt ?? cached.checkedAt,
      reason: `${error.message}; showing last known result` });
  };
}
