'use strict';
{
const API = 'https://apirally.ficr.it/RAL/';
const $ = id => document.getElementById(id);
const FONT = 'Arimo, Arial, sans-serif';
const COLORS = ['#e1c254', '#c0c0c0', '#b08d57'];
const ROW_BG = '#eaeaea';

const S = {
  cfg: null, events: [], event: null, races: [], race: null, shakedown: null,
  sponsors: [], stages: [], choice: null, kind: 'stage', fmt: 'story', sponsor: null, sponsorManual: false,
  rows: [], classes: [], cls: '', count: 5, title: '', titleManual: false,
  updatedAt: null, timer: null, loading: 0,
};

/* ---------- FICR ---------- */
async function api(path) {
  const r = await fetch(API + path, { cache: 'no-store' });
  if (!r.ok) throw new Error('FICR ' + r.status);
  const j = await r.json();
  if (j && j.status === false) throw new Error(j.message || 'FICR errore');
  return j.data;
}
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const day = s => String(s || '').slice(0, 10);

function parseTime(t) {
  if (t == null) return NaN;
  const s = String(t).trim().replace(',', '.');
  if (!s) return NaN;
  let m = s.match(/^(?:(\d+):)?(\d+)'(\d+(?:\.\d+)?)$/);
  if (m) return ((+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3])) * 1000;
  m = s.match(/^(\d+(?:\.\d+)?)$/);
  if (m) return +m[1] * 1000;
  return NaN;
}
function fmtGap(ms) {
  if (!isFinite(ms) || ms < 0) return '';
  const tenths = Math.round(ms / 100);
  const sec = tenths / 10;
  if (sec < 60) return '+ ' + sec.toFixed(1) + ' s';
  const m = Math.floor(sec / 60), r = (sec - m * 60).toFixed(1).padStart(4, '0');
  return "+ " + m + "'" + r;
}
function gapFromFicr(d) {
  const s = String(d || '').trim();
  if (!s) return '';
  return s.includes("'") ? '+ ' + s : '+ ' + s + ' s';
}
const up = s => String(s || '').replace(/\s+/g, ' ').trim().toUpperCase();
function surname(cognome, nCognome) {
  if (cognome) return up(cognome);
  const n = String(nCognome || '');
  const i = n.indexOf('. ');
  return up(i >= 0 ? n.slice(i + 2) : n);
}
const crew = (a, b) => [a, b].filter(Boolean).join(' - ');

async function loadEvents() {
  const now = new Date();
  const years = [now.getFullYear()];
  if (now.getMonth() < 2) years.push(now.getFullYear() - 1);
  const lists = await Promise.all(years.map(y => api('mpcache-30/get/schedule/' + y + '/*/*').catch(() => [])));
  const all = lists.flat().filter(e => e && e.ID != null);
  all.sort((a, b) => day(b.ma_Data).localeCompare(day(a.ma_Data)) || (b.ID - a.ID));
  S.events = all;
}
function pickDefaultEvent() {
  const t = today();
  return S.events.find(e => day(e.ma_Data) <= t) || S.events[S.events.length - 1] || null;
}

async function loadEvent(ev) {
  S.event = ev; S.races = []; S.shakedown = null; S.race = null;
  let subs = [ev];
  if ((ev.numSotto || 0) > 1) {
    try { const d = await api('mpcache-20/get/sottomanif/' + ev.Year + '/' + ev.TeamCode + '/' + ev.ID + '/1'); if (d && d.length) subs = d; } catch (e) { /* keep main */ }
  }
  for (const s of subs) {
    const base = { y: s.Year, t: s.TeamCode, m: s.ID, label: s.Description };
    if (s.RallyType === 7) { if (!S.shakedown) S.shakedown = { ...base, g: s.RaceID || 1 }; continue; }
    let gare = [];
    try { gare = await api('mpcache-60/get/gare/' + s.Year + '/' + s.TeamCode + '/' + s.ID); } catch (e) { gare = []; }
    if (!gare || !gare.length) gare = [{ Gara: s.RaceID || 1, Descr: '' , RallyType: s.RallyType }];
    for (const g of gare) {
      if (g.RallyType === 7) { if (!S.shakedown) S.shakedown = { ...base, g: g.Gara }; continue; }
      S.races.push({ ...base, g: g.Gara, label: base.label + (gare.length > 1 && g.Descr ? ' · ' + g.Descr : '') });
    }
  }
  S.race = S.races[0] || null;
}

async function loadStages() {
  S.stages = [];
  const r = S.race; if (!r) return;
  let list = [];
  try { list = await api('mpcache-30/get/listps/' + r.y + '/' + r.t + '/' + r.m + '/' + r.g); } catch (e) { list = []; }
  S.stages = (list || []).map(p => ({
    n: p.ps_ProvaSpeciale, sigla: String(p.ps_Sigla || p.ps_ProvaSpeciale), name: p.ps_Descrizione || '',
    status: p.ps_StatoProvaSpeciale, time: p.ps_Orario, km: p.ps_Lunghezza,
  })).sort((a, b) => a.n - b.n);
}

async function loadResults() {
  const c = S.choice; if (!c) { S.rows = []; return; }
  let rows = [];
  if (c.type === 'shake') {
    const s = S.shakedown;
    const d = await api('mpcache-10/get/shakedownresult/' + s.y + '/' + s.t + '/' + s.m + '/' + s.g + '/*/*/*/*/*/*/1');
    rows = (d || []).map(x => ({ n1: surname('', x.NCognome1), n2: surname('', x.NCognome2), ms: parseTime(x.MinTime), time: x.MinTime || '', cls: x.Classe || '' }))
      .filter(x => isFinite(x.ms) && x.ms > 0).sort((a, b) => a.ms - b.ms);
    rows.forEach((x, i) => { x.pos = i + 1; });
    const lead = rows[0] ? rows[0].ms : 0;
    rows.forEach((x, i) => { x.gap = i ? fmtGap(x.ms - lead) : ''; });
  } else if (c.type === 'final') {
    const r = S.race;
    const d = await api('mpcache-20/get/finalresult/' + r.y + '/' + r.t + '/' + r.m + '/' + r.g + '/*/*/*/*/*/*');
    rows = (d || []).filter(x => /^\d+$/.test(String(x.StatoFormattato || '').trim()))
      .map(x => ({ pos: +x.StatoFormattato, n1: surname(x.Cognome1, x.NCognome1), n2: surname(x.Cognome2, x.NCognome2), time: x.Tempo || '', ms: parseTime(x.Tempo), gap: gapFromFicr(x.Distacco), cls: x.Classe || '' }))
      .sort((a, b) => a.pos - b.pos);
  } else {
    const r = S.race;
    const d = await api('mpcache-5/get/clasps/' + r.y + '/' + r.t + '/' + r.m + '/' + r.g + '/' + c.n + '/1/*/*/*/*/*');
    const src = (S.kind === 'after' ? d.clasdopo : d.clasdella) || [];
    rows = src.filter(x => x.formattedTime && /^\d+$/.test(String(x.ri_Posizione)) && x.ri_Posizione > 0 && (S.kind !== 'after' || /^\d+$/.test(String(x.ri_StatoFormattato || x.ri_Posizione).trim())))
      .map(x => ({ pos: +x.ri_Posizione, n1: surname(x.co_Cognome1, x.co_N_Cognome1), n2: surname(x.co_Cognome2, x.co_N_Cognome2), time: x.formattedTime, ms: parseTime(x.formattedTime), gap: gapFromFicr(x.dist), cls: x.co_Classe1 || '' }))
      .sort((a, b) => a.pos - b.pos);
  }
  S.allRows = rows;
  S.classes = [...new Set(rows.map(r => r.cls).filter(Boolean))].sort();
  S.updatedAt = new Date();
}

function visibleRows() {
  let rows = S.allRows || [];
  if (S.cls) {
    rows = rows.filter(r => r.cls === S.cls).map(r => ({ ...r }));
    const lead = rows[0] ? rows[0].ms : NaN;
    rows.forEach((r, i) => { r.pos = i + 1; r.gap = i ? fmtGap(r.ms - lead) : ''; });
  }
  return rows.slice(0, S.count);
}

/* ---------- titles & defaults ---------- */
function autoTitle() {
  const c = S.choice; if (!c) return '';
  const head = 'CLASSIFICA' + (c.type === 'ps' && S.kind === 'after' ? ' DOPO' : '') + (S.cls ? ' ' + up(S.cls) : '');
  let second;
  if (c.type === 'shake') second = 'SHAKEDOWN';
  else if (c.type === 'final') second = 'FINALE';
  else second = 'PS' + c.sigla + ' - ' + up(c.name);
  const prov = c.type === 'ps' && c.status !== 2 ? ' (PROVVISORIA)' : '';
  return head + prov + '\n' + second;
}
function defaultSponsor() {
  const sp = S.sponsors.filter(s => s.psDefault && s.psDefault.length);
  if (!sp.length) return S.sponsors[0] ? S.sponsors[0].id : 'none';
  if (S.choice && S.choice.type === 'ps') {
    const f = sp.find(s => s.psDefault.includes(S.choice.n));
    if (f) return f.id;
    return sp[(S.choice.n - 1) % sp.length].id;
  }
  return sp[0].id;
}
const sponsorById = id => S.sponsors.find(s => s.id === id) || null;

/* ---------- drawing ---------- */
const imgCache = {};
function loadImg(src) {
  if (!imgCache[src]) imgCache[src] = new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  return imgCache[src];
}
function para(ctx, x, y, w, h, color, flatLeft, flatRight) {
  const s = h / 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(flatRight ? x + w : x + w - s, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(flatLeft ? x : x + s, y + h);
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
}
function fitText(ctx, text, maxW, size) {
  let s = size;
  ctx.font = '700 ' + s + 'px ' + FONT;
  while (s > 12 && ctx.measureText(text).width > maxW) { s -= 1; ctx.font = '700 ' + s + 'px ' + FONT; }
  return s;
}
function drawSponsor(ctx, slot, img, sp) {
  const pad = sp.banner ? 0 : slot.pad;
  const sc = Math.min((slot.width - 2 * pad) / img.width, (slot.height - 2 * pad) / img.height, sp.banner ? 1 : 3);
  const w = Math.round(img.width * sc), h = Math.round(img.height * sc);
  const x = slot.left, y = slot.bottom - h - 2 * pad;
  if (!sp.banner) {
    const r = 12, W = w + 2 * pad, H = h + 2 * pad;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + W, y, x + W, y + H, r); ctx.arcTo(x + W, y + H, x, y + H, r); ctx.arcTo(x, y + H, x, y, r); ctx.arcTo(x, y, x + W, y, r); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  }
  ctx.drawImage(img, x + pad, y + pad, w, h);
}
async function render(canvas, fmtKey, sponsorId, rows, title) {
  const f = S.cfg.formats[fmtKey];
  const sp = sponsorById(sponsorId);
  const [bg, logo] = await Promise.all([
    loadImg('templates/' + f.file),
    sp ? loadImg('templates/' + sp.file).catch(() => null) : null,
  ]);
  canvas.width = f.width; canvas.height = f.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bg, 0, 0, f.width, f.height);
  if (logo) drawSponsor(ctx, f.sponsorSlot, logo, sp);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';

  // title
  const T = f.title;
  const lines = String(title || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 3);
  if (lines.length) {
    let size = T.size;
    ctx.font = '700 ' + size + 'px ' + FONT;
    const widest = () => Math.max(...lines.map(l => ctx.measureText(l).width));
    while (size > 20 && (widest() > T.width || lines.length * size * T.lineHeight > T.maxHeight)) { size -= 1; ctx.font = '700 ' + size + 'px ' + FONT; }
    const lh = size * T.lineHeight;
    ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, T.left + T.width / 2, T.top + lh * (i + 0.5)));
  }

  // rows
  const R = f.rows, C = f.cols, F = f.fonts;
  const n = rows.length;
  if (!n) return;
  let h = R.rowHeight, step;
  const span = R.bottom - R.top;
  if (n === 1) step = 0;
  else { step = (span - h) / (n - 1); if (step < h * 1.08) { h = span / (n * 1.15 - 0.15); step = h * 1.15; } }
  const k = h / R.rowHeight;
  const timeSquareW = 131;
  rows.forEach((r, i) => {
    const y = R.top + i * step;
    const col = i < 3 ? COLORS[i] : ROW_BG;
    para(ctx, C.posLeft, y, C.posWidth, h, col, true, false);
    para(ctx, C.nameLeft, y, C.nameWidth, h, ROW_BG);
    para(ctx, C.timeLeft, y, C.timeWidth, h, ROW_BG, false, true);
    ctx.fillStyle = ROW_BG; ctx.fillRect(C.squareRight - timeSquareW, y, timeSquareW, h);
    ctx.fillStyle = '#000';
    const cy = y + h / 2 + 1;
    // position
    ctx.font = '700 ' + Math.round(F.pos * k) + 'px ' + FONT; ctx.textAlign = 'right';
    ctx.fillText(String(r.pos), C.posLeft + C.squareWidth - 6 * k, cy);
    // names
    const name = crew(r.n1, r.n2);
    const s = h / 3;
    fitText(ctx, name, C.nameWidth - 2 * s - 10, Math.round(F.name * k)); ctx.textAlign = 'center';
    ctx.fillText(name, C.nameLeft + C.nameWidth / 2, cy);
    // time / gap
    const tt = i === 0 ? r.time : (r.gap || r.time);
    if (i === 0) { fitText(ctx, tt, C.timeWidth - s - 16, Math.round(F.time * k)); ctx.textAlign = 'center'; ctx.fillText(tt, (C.timeLeft + s * 0.5 + C.squareRight) / 2, cy); }
    else { fitText(ctx, tt, C.timeWidth - s - 16, Math.round(F.time * k)); ctx.textAlign = 'right'; ctx.fillText(tt, C.squareRight - 12, cy); }
  });
}

/* ---------- UI ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function setStatus(msg) { const el = $('status'); el.hidden = !msg; el.textContent = msg || ''; }
function fmtDate(s) { const d = day(s).split('-'); return d.length === 3 ? d[2] + '/' + d[1] + '/' + d[0] : ''; }

function fillEvents() {
  const t = today();
  $('event').innerHTML = S.events.map((e, i) => '<option value="' + i + '">' + esc(fmtDate(e.ma_Data) + ' · ' + e.Description + (day(e.ma_Data) > t ? ' (in arrivo)' : '')) + '</option>').join('');
}
function fillEventInfo() {
  const e = S.event; if (!e) { $('eventInfo').textContent = ''; return; }
  const live = S.stages.some(s => s.status === 1) || (S.stages.some(s => s.status === 2) && S.stages.some(s => s.status !== 2));
  $('eventInfo').textContent = (e.Place || '') + ' · ' + fmtDate(e.ma_Data) + (live ? ' · in corso' : '');
  const rs = $('race');
  rs.hidden = S.races.length < 2;
  rs.innerHTML = S.races.map((r, i) => '<option value="' + i + '">' + esc(r.label) + '</option>').join('');
}
function stageStatus(st) { return st === 2 ? '' : st === 1 ? 'live' : 'todo'; }
function fillStages() {
  const items = [];
  if (S.shakedown) items.push({ type: 'shake', key: 'shake', label: 'Shakedown', sub: '' });
  for (const p of S.stages) items.push({ type: 'ps', key: 'ps' + p.n, n: p.n, sigla: p.sigla, name: p.name, status: p.status, label: 'PS' + p.sigla, sub: p.name });
  if (S.race) items.push({ type: 'final', key: 'final', label: 'Finale', sub: 'classifica generale' });
  S.items = items;
  $('stages').innerHTML = items.map((it, i) => '<button type="button" role="option" class="chip' + (S.choice && S.choice.key === it.key ? ' on' : '') + '" data-i="' + i + '"><b>' +
    (it.type === 'ps' ? '<i class="dot ' + stageStatus(it.status) + '"></i>' : '') + esc(it.label) + '</b><span>' + esc(it.sub) + '</span></button>').join('') || '<p class="muted">Nessuna prova trovata.</p>';
  $('kindWrap').hidden = !(S.choice && S.choice.type === 'ps');
}
function defaultChoice() {
  const ps = S.items.filter(i => i.type === 'ps');
  const done = ps.filter(p => p.status === 2);
  const live = ps.find(p => p.status === 1);
  if (live) return live;
  if (done.length) return done[done.length - 1];
  return S.items.find(i => i.type === 'shake') || ps[0] || S.items[0] || null;
}
function fillCount() {
  const f = S.cfg.formats[S.fmt];
  const max = f.rows.maxCount;
  if (S.count > max) S.count = max;
  $('count').innerHTML = Array.from({ length: max - 2 }, (_, i) => i + 3).map(n => '<option' + (n === S.count ? ' selected' : '') + '>' + n + '</option>').join('');
}
function fillClasses() {
  if (S.cls && !S.classes.includes(S.cls)) S.cls = '';
  $('cls').innerHTML = '<option value="">Tutte</option>' + S.classes.map(c => '<option' + (c === S.cls ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
}

const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function buildSponsors() {
  const tile = s => '<button type="button" class="sp" data-id="' + esc(s.id) + '" data-q="' + esc(norm(s.name)) + '">' +
    (s.file ? '<img loading="lazy" alt="" src="templates/' + esc(s.file) + '">' : '<i>—</i>') + '<span>' + esc(s.name) + '</span></button>';
  $('sponsors').innerHTML = tile({ id: 'none', name: 'Nessuno' }) + S.sponsors.map(tile).join('');
}
function markSponsor() {
  for (const b of $('sponsors').querySelectorAll('.sp')) b.classList.toggle('on', b.dataset.id === S.sponsor);
  const sp = sponsorById(S.sponsor);
  $('sponsorNow').textContent = sp ? sp.name : 'Nessuno sponsor';
}
function filterSponsors() {
  const q = norm($('sponsorSearch').value.trim());
  for (const b of $('sponsors').querySelectorAll('.sp')) b.hidden = !!q && !b.dataset.q.includes(q) && b.dataset.id !== S.sponsor;
}

async function redraw() {
  const rows = visibleRows();
  const title = S.titleManual ? S.title : autoTitle();
  if (!S.titleManual) { S.title = title; $('title').value = title; }
  await render($('out'), S.fmt, S.sponsor, rows, title);
  $('stamp').textContent = S.updatedAt ? 'Dati FICR delle ' + S.updatedAt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + (rows.length ? '' : ' · nessun tempo ancora') : '';
  markSponsor();
}

async function guarded(msg, fn) {
  setStatus(msg);
  try { await fn(); setStatus(''); }
  catch (e) { console.error(e); setStatus('Non riesco a leggere FICR (' + e.message + '). Riprova con Aggiorna.'); }
}

async function selectEvent(i) {
  await guarded('Carico il rally…', async () => {
    await loadEvent(S.events[i]);
    await loadStages();
    fillEventInfo(); S.choice = null; fillStages();
    S.choice = defaultChoice(); fillStages();
    if (!S.sponsorManual) S.sponsor = defaultSponsor();
    await loadResults(); fillClasses();
  });
  await redraw();
}
async function selectChoice(it) {
  S.choice = it; S.titleManual = false;
  if (!S.sponsorManual) S.sponsor = defaultSponsor();
  fillStages();
  await guarded('Carico la classifica…', loadResults);
  fillClasses();
  await redraw();
}
async function refresh() {
  await guarded('Aggiorno…', async () => {
    await loadStages();
    const key = S.choice && S.choice.key;
    fillStages();
    if (key) S.choice = S.items.find(i => i.key === key) || S.choice;
    fillStages(); fillEventInfo();
    await loadResults(); fillClasses();
  });
  await redraw();
}

function fileName() {
  const c = S.choice || {};
  const part = c.type === 'ps' ? 'ps' + c.sigla + (S.kind === 'after' ? '-generale' : '') + '-' + c.name : c.type === 'shake' ? 'shakedown' : 'finale';
  return ((S.fmt === 'story' ? 'storia-' : 'post-') + part).toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/-+$/, '') + '.png';
}
const toBlob = () => new Promise(r => $('out').toBlob(r, 'image/png'));

function bind() {
  $('event').addEventListener('change', e => { S.sponsorManual = false; selectEvent(+e.target.value); });
  $('race').addEventListener('change', async e => { S.race = S.races[+e.target.value]; await guarded('Carico…', loadStages); S.choice = null; fillStages(); selectChoice(defaultChoice()); });
  $('stages').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) selectChoice(S.items[+b.dataset.i]); });
  $('kindWrap').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    S.kind = b.dataset.kind; S.titleManual = false;
    for (const x of $('kindWrap').children) x.classList.toggle('on', x === b);
    await guarded('Carico la classifica…', loadResults); fillClasses(); redraw();
  });
  $('format').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    S.fmt = b.dataset.fmt;
    for (const x of $('format').children) x.classList.toggle('on', x === b);
    fillCount(); redraw();
  });
  $('sponsors').addEventListener('click', e => { const b = e.target.closest('.sp'); if (!b) return; S.sponsor = b.dataset.id; S.sponsorManual = true; redraw(); });
  $('sponsorSearch').addEventListener('input', filterSponsors);
  $('sponsorAuto').addEventListener('click', () => { S.sponsorManual = false; S.sponsor = defaultSponsor(); $('sponsorSearch').value = ''; filterSponsors(); redraw(); });
  $('title').addEventListener('input', e => { S.title = e.target.value; S.titleManual = true; redraw(); });
  $('resetTitle').addEventListener('click', () => { S.titleManual = false; redraw(); });
  $('count').addEventListener('change', e => { S.count = +e.target.value; redraw(); });
  $('cls').addEventListener('change', e => { S.cls = e.target.value; redraw(); });
  $('refresh').addEventListener('click', refresh);
  $('live').addEventListener('change', e => { clearInterval(S.timer); S.timer = e.target.checked ? setInterval(refresh, 30000) : null; });
  $('download').addEventListener('click', async () => {
    const blob = await toBlob(); const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = fileName(); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  });
  $('share').addEventListener('click', async () => {
    const blob = await toBlob();
    const file = new File([blob], fileName(), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) { /* annullato */ }
    } else { $('download').click(); }
  });
  if (!(navigator.canShare)) $('share').textContent = 'Condividi / Scarica';
}

async function init() {
  bind();
  setStatus('Carico i rally da FICR…');
  try { S.cfg = await (await fetch('templates/templates.json', { cache: 'no-store' })).json(); }
  catch (e) { setStatus('Template non trovati.'); return; }
  $('canvaLink').href = S.cfg.canvaSource.editUrl;
  try { S.sponsors = await (await fetch('templates/' + (S.cfg.sponsorsFile || 'sponsors.json'), { cache: 'no-store' })).json(); }
  catch (e) { S.sponsors = []; }
  buildSponsors(); fillCount();
  try { await document.fonts.load('700 40px Arimo'); } catch (e) { /* fallback font */ }
  try { await loadEvents(); } catch (e) { setStatus('Non riesco a leggere FICR (' + e.message + ').'); return; }
  fillEvents();
  const def = pickDefaultEvent();
  if (!def) { setStatus('Nessun rally trovato su FICR.'); return; }
  const idx = S.events.indexOf(def);
  $('event').value = String(idx);
  await selectEvent(idx);
}
init();
}
