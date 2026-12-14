import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { providers, outage } from './providers.js';
import { createTracker } from './tracker.js';

const track = createTracker(providers, 'history.jsonl');
const json = (res, body, code = 200) => { 
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body)); 
};

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/track') {
    const id = url.searchParams.get('provider');
    url.searchParams.get('outage') === '1' ? outage.add(id) : outage.delete(id);
    return json(res, await track(id, url.searchParams.get('ref') ?? ''));
  }
  if (url.pathname === '/') { 
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); 
    return res.end(readFileSync(new URL('./index.html', import.meta.url))); 
  }
  json(res, { error: 'not found' }, 404);
}).listen(3000, '127.0.0.1', () => console.log('http://localhost:3000'));
