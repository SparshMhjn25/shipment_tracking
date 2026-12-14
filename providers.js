// SIMULATED providers. None of these call a real carrier.
const hoursAgo = h => new Date(Date.now() - h * 3600e3).toISOString();
export const outage = new Set(); // provider ids forced to fail, for demos

const digits = r => r.replace(/\D/g, '');
function validAwb(r) {
  const d = digits(r);
  return /^\d{3}-?\d{8}$/.test(r) && Number(d.slice(3, 10)) % 7 === Number(d[10]);
}
function validContainer(r) { // ISO 6346 check digit
  if (!/^[A-Z]{4}\d{7}$/.test(r)) return false;
  const values = {}; 
  let v = 10;
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') { 
    if (v % 11 === 0) v++; 
    values[c] = v++; 
  }
  const sum = [...r.slice(0, 10)].reduce((s, c, i) => s + (values[c] ?? Number(c)) * 2 ** i, 0);
  return (sum % 11) % 10 === Number(r[10]);
}

// Each adapter has its own raw shape and maps it to {status, location, eventTime}.
function adapter({ id, name, valid, data, parse }) {
  return { id, name, valid, async track(ref) {
    if (outage.has(id)) throw new Error('provider not responding');
    return data[ref] ? { ...parse(data[ref]), raw: data[ref] } : null;
  } };
}

export const providers = [
  adapter({ id: 'ocean', name: 'Ocean line (simulated JSON API)', valid: validContainer,
    data: { CSQU3054383: { event: 'DEPA', port: 'INNSA', at: hoursAgo(5) } },
    parse: d => ({ status: { DEPA: 'IN_TRANSIT', ARRI: 'ARRIVED' }[d.event] ?? 'UNKNOWN', location: d.port, eventTime: d.at }) }),
  adapter({ id: 'air', name: 'Air cargo (simulated portal)', valid: validAwb,
    data: { '176-12345675': { text: 'Arrived at destination', station: 'BLR', epoch: Date.now() - 2 * 3600e3 },
            '098-76543213': { text: 'Departed', station: 'DEL', epoch: Date.now() - 60 * 3600e3 } },
    parse: d => ({ status: /arrived/i.test(d.text) ? 'ARRIVED' : /departed/i.test(d.text) ? 'IN_TRANSIT' : 'UNKNOWN', location: d.station, eventTime: new Date(d.epoch).toISOString() }) }),
  adapter({ id: 'courier', name: 'Courier (simulated)', valid: r => /^TEST-\d{3}$/.test(r),
    data: { 'TEST-001': { s: 3, city: 'Bengaluru', updated: hoursAgo(1) } },
    parse: d => ({ status: ({ 2: 'IN_TRANSIT', 3: 'DELIVERED' })[d.s] ?? 'UNKNOWN', location: d.city, eventTime: d.updated }) }),
];
