// Runs the checks of .upptimerc.yml once, for real, from this computer, and leaves the page with
// their results in local/ (not in git). Nothing here is made up: no result, no file.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { parse } from 'yaml';

const root = new URL('../', import.meta.url);
const { sites, 'user-agent': agent } = parse(await readFile(new URL('.upptimerc.yml', root), 'utf8'));
await rm(new URL('local/', root), { recursive: true, force: true });
await cp(new URL('page/', root), new URL('local/', root), { recursive: true });
await mkdir(new URL('local/history/', root));
for (const s of sites) {
  const start = Date.now();
  let code = 0, body = '';
  try {
    const headers = Object.fromEntries((s.headers ?? []).map((h) => [h.slice(0, h.indexOf(':')), h.slice(h.indexOf(':') + 1).trim()]));
    const r = await fetch(s.url, { headers: { 'user-agent': agent, ...headers }, signal: AbortSignal.timeout(15000) });
    code = r.status; body = await r.text();
  } catch (e) { console.error(s.slug, e.message); }
  const missing = s.__dangerous__body_down_if_text_missing;
  const ok = (s.expectedStatusCodes ? s.expectedStatusCodes.includes(code) : code >= 200 && code < 400) && (!missing || body.includes(missing));
  const now = new Date().toISOString();
  await writeFile(new URL(`local/history/${s.slug}.yml`, root),
    `url: ${s.url}\nstatus: ${ok ? 'up' : 'down'}\ncode: ${code}\nresponseTime: ${Date.now() - start}\nlastUpdated: ${now}\nstartTime: ${now}\n`);
  console.log(s.slug.padEnd(8), ok ? 'up' : 'DOWN', code);
}
