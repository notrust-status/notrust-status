// Reads the results that the checks leave in the repository. If it cannot read them, or they are
// old, it says so: it never takes silence for "everything works".
const repo = document.querySelector('meta[name=repository]').content;
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const base = local ? 'history/' : `https://raw.githubusercontent.com/${repo}/HEAD/history/`;
// The time and the result of the last check, together in one file. The API gives it fresh, but only
// 60 times an hour to each address; raw.githubusercontent.com can be minutes behind.
const LAST = local ? ['history/last-check.txt'] : [
  `https://api.github.com/repos/${repo}/contents/last-check.txt?ref=last-check`,
  `https://raw.githubusercontent.com/${repo}/last-check/last-check.txt`];
const STALE_MS = 2 * 3600 * 1000;
const DAY = 86400000;
const SERVICES = ['web', 'secrets', 'vault', 'p2p', 'mailbox'];
const TEXT = {
  en: {
    title: 'NoTrust.now status', loading: 'Loading…',
    all: { up: 'Everything is working', degraded: 'Something is slow', down: 'There is a problem', unknown: 'We cannot confirm the status' },
    allDetail: { up: 'All five services answer as they should.', degraded: 'Answering, but not as it should: ', down: 'Not working: ', unknown: 'The latest results are missing or old. That does not mean the site is down.' },
    state: { up: 'Working', degraded: 'Slow', down: 'Not working', unknown: 'No data' },
    services: 'Services', incidents: 'Incidents', issues: 'Every incident is published on GitHub', none: 'with the date it started and the date it was solved.',
    names: { web: 'Website', secrets: 'Secrets', vault: 'Key vault', p2p: 'Direct transfer and chat', mailbox: 'Device mailbox' },
    what: { web: 'The pages open', secrets: 'The service that stores and delivers them answers', vault: 'The vault in your browser loads', p2p: 'The service that puts two browsers in touch answers', mailbox: 'Messages for ESP32, Raspberry Pi, PCs and servers' },
    up: (n) => `Working ${n} of the time`, ms: (n) => `Answers in ${n} ms`, since: (d) => `Measured since ${d}`, checked: (ago, at) => `Last check: ${ago} (${at})`,
    day: (d, m) => m === null ? `${d}: no data` : m ? `${d}: ${m} minutes down` : `${d}: no failures`, days: 'Last 90 days, one bar per day', recent: 'Last hours, one bar per check', noCheck: 'No check',
    legend: 'The newest bar is on the right. Green: it worked. Amber: slow, or less than 30 minutes down that day. Red: not working, or 30 minutes or more down that day. Grey: not measured.',
    about: 'The checks run on GitHub, not on our server, every few minutes. This page has no cookies.',
  },
  es: {
    title: 'Estado de NoTrust.now', loading: 'Cargando…',
    all: { up: 'Todo funciona', degraded: 'Algo va lento', down: 'Hay un problema', unknown: 'No podemos confirmar el estado' },
    allDetail: { up: 'Los cinco servicios responden como deben.', degraded: 'Responde, pero no como debe: ', down: 'No funciona: ', unknown: 'Faltan los últimos resultados o son antiguos. Eso no significa que la web esté caída.' },
    state: { up: 'Funciona', degraded: 'Lento', down: 'No funciona', unknown: 'Sin datos' },
    services: 'Servicios', incidents: 'Incidencias', issues: 'Todas las incidencias se publican en GitHub', none: 'con la fecha en que empezaron y la fecha en que se resolvieron.',
    names: { web: 'Web', secrets: 'Secretos', vault: 'Bóveda de claves', p2p: 'Envío directo y chat', mailbox: 'Buzón para aparatos' },
    what: { web: 'Las páginas se abren', secrets: 'Responde el servicio que los guarda y los entrega', vault: 'La bóveda de tu navegador carga', p2p: 'Responde el servicio que pone en contacto dos navegadores', mailbox: 'Mensajes para ESP32, Raspberry Pi, PC y servidores' },
    up: (n) => `Ha funcionado el ${n} del tiempo`, ms: (n) => `Responde en ${n} ms`, since: (d) => `Medido desde el ${d}`, checked: (ago, at) => `Última comprobación: ${ago} (${at})`,
    day: (d, m) => m === null ? `${d}: sin datos` : m ? `${d}: ${m} minutos sin funcionar` : `${d}: sin fallos`, days: 'Últimos 90 días, una barra por día', recent: 'Últimas horas, una barra por comprobación', noCheck: 'Sin comprobación',
    legend: 'La barra más nueva está a la derecha. Verde: funcionó. Ámbar: iba lento, o menos de 30 minutos sin funcionar ese día. Rojo: no funcionaba, o 30 minutos o más ese día. Gris: no se midió.',
    about: 'Las comprobaciones se hacen en GitHub, no en nuestro servidor, cada pocos minutos. Esta página no usa cookies.',
  },
};
const $ = (id) => document.getElementById(id);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const wanted = new URLSearchParams(location.search).get('lang') || navigator.language.slice(0, 2);
let lang = wanted === 'es' ? 'es' : 'en';
let results = null;

let last = { at: 0, status: {}, checks: [] };

const get = async (url) => {
  const r = await fetch(url, { cache: 'no-cache', headers: { Accept: 'application/vnd.github.raw' }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(String(r.status));
  return r;
};
async function readLast() {
  for (const url of LAST) {
    try {
      const [time, ...lines] = (await (await get(url)).text()).trim().split('\n');
      const status = Object.fromEntries(lines.slice(0, SERVICES.length).map((l) => l.split(' ')));
      // Then one line for each of the last checks, the newest first: "<time> web:up vault:up …"
      const checks = lines.slice(SERVICES.length).filter(Boolean).map((l) => {
        const [when, ...each] = l.split(' ');
        return { at: Date.parse(when), status: Object.fromEntries(each.map((e) => e.split(':'))) };
      }).filter((c) => c.at);
      // An old copy never replaces a newer one.
      if (Date.parse(time) > last.at && SERVICES.every((s) => status[s])) last = { at: Date.parse(time), status, checks };
      return;
    } catch { /* try the next one */ }
  }
}
function parse(slug, yaml) {
  const field = (name) => (yaml.match(new RegExp(`^${name}: (.+)$`, 'm')) || [])[1];
  const saved = { status: field('status'), updated: Date.parse(field('lastUpdated')) || 0 };
  const { status, updated } = last.at > saved.updated ? { status: last.status[slug], updated: last.at } : saved;
  const known = ['up', 'down', 'degraded'].includes(status) && Date.now() - updated < STALE_MS;
  return { status: known ? status : 'unknown', updated, start: Date.parse(field('startTime')), ms: Number(field('responseTime')) };
}
let loadedAt = 0;
async function load() {
  loadedAt = Date.now();
  const [summary, files] = await Promise.all([
    get(base + 'summary.json').then((r) => r.json()).catch(() => []),
    Promise.all(SERVICES.map((slug) => get(`${base}${slug}.yml`).then((r) => r.text()).catch(() => ''))),
    readLast(),
  ]);
  results = SERVICES.map((slug, i) => ({
    slug, ...parse(slug, files[i]), past: Array.isArray(summary) ? summary.find((s) => s.slug === slug) : undefined,
  }));
  draw();
}

// One bar for each check, the newest on the right. Checks that never came leave a grey bar.
function checks(r, t) {
  const EVERY = 5 * 60 * 1000;
  const time = (ms) => new Date(ms).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
  const bars = [];
  let next = Date.now() - 3 * 60 * 1000; // the page can be a few minutes behind the checks
  for (const c of last.checks) {
    const missed = Math.floor((next - c.at) / EVERY + .25) - 1;
    for (let n = 0; n < missed && bars.length < 90; n++) bars.push(['', t.noCheck]);
    const s = c.status[r.slug];
    bars.push([{ up: 'ok', degraded: 'part', down: 'bad' }[s] || '', `${time(c.at)}: ${t.state[s] || t.state.unknown}`]);
    next = c.at;
  }
  while (bars.length < 90) bars.push(['', t.noCheck]);
  const row = make('div', 'days');
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${t.recent}. ${t.state[r.status]}`);
  row.append(...bars.slice(0, 90).reverse().map(([cls, title]) => { const bar = make('i', cls); bar.title = title; return bar; }));
  return row;
}

function days(r, t, date) {
  const row = make('div', 'days');
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${t.days}. ${r.past ? t.up(r.past.uptime) : t.state.unknown}`);
  for (let n = 89; n >= 0; n--) {
    const at = Date.now() - n * DAY;
    const key = new Date(at).toISOString().slice(0, 10);
    const measured = r.past && r.start && key >= new Date(r.start).toISOString().slice(0, 10);
    const down = measured ? Math.round((r.past.dailyMinutesDown || {})[key] || 0) : null;
    const bar = make('i', down === null ? '' : down === 0 ? 'ok' : down < 30 ? 'part' : 'bad');
    bar.title = t.day(date(at), down);
    row.append(bar);
  }
  return row;
}

// The oldest of the five, so that it never sounds fresher than it is.
function drawChecked() {
  const times = (results || []).map((r) => r.updated).filter(Boolean);
  if (!times.length) { $('checked').textContent = ''; return; }
  const at = Math.min(...times);
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60000));
  const relative = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const ago = minutes < 60 ? relative.format(-minutes, 'minute') : relative.format(-Math.round(minutes / 60), 'hour');
  $('checked').textContent = TEXT[lang].checked(ago, new Date(at).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' }));
}

function draw() {
  const t = TEXT[lang];
  const date = (ms) => new Date(ms).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
  document.documentElement.lang = lang;
  document.title = t.title;
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $('services-title').textContent = t.services;
  $('incidents-title').textContent = t.incidents;
  $('legend').textContent = t.legend;
  $('about').textContent = t.about;
  const link = make('a', '', t.issues);
  link.href = `https://github.com/${repo}/issues?q=is%3Aissue`;
  $('incidents').replaceChildren(link, `, ${t.none}`);
  if (!results) { $('headline').textContent = t.loading; return; }

  const overall = ['down', 'unknown', 'degraded', 'up'].find((s) => results.some((r) => r.status === s));
  const named = results.filter((r) => r.status === overall).map((r) => t.names[r.slug]).join(', ');
  $('overall').className = `overall ${overall}`;
  $('headline').textContent = t.all[overall];
  $('detail').textContent = t.allDetail[overall] + (overall === 'down' || overall === 'degraded' ? `${named}.` : '');
  drawChecked();
  $('services').replaceChildren(...results.map((r) => {
    const li = make('li');
    const top = make('div', 'top');
    top.append(make('span', '', t.names[r.slug]), make('span', `state ${r.status}`, t.state[r.status]));
    const facts = [];
    if (r.past) facts.push(t.up(r.past.uptime));
    if (r.status !== 'unknown' && r.ms) facts.push(t.ms(r.ms));
    if (r.start) facts.push(t.since(date(r.start)));
    li.append(top, make('p', 'what', t.what[r.slug]),
      make('p', 'span', t.recent), checks(r, t), make('p', 'span', t.days), days(r, t, date), make('p', 'figures', facts.join(' · ')));
    return li;
  }));
}

document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => { lang = b.dataset.lang; draw(); }));
draw();
load();
setInterval(load, 2 * 60 * 1000);
setInterval(drawChecked, 15 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - loadedAt > 60 * 1000) load(); });
