/* Everything on top of the map: the counters, the dock, the build menu, the panels for each kind of building, orders,
   storage, the trade depot, citizens, land, the mayor's look, level ups, settings, and Ava the planner's tutorial. */
import { BUILD, ITEMS, CATS, SPECS, INCIDENTS, RAW, HOME_POP, HOME_NEED, HOME_MAX, LEVEL_XP, FACTORY_UPGRADE, SHOP_SLOTS, SHOP_SLOT_COST, storageUpgradeCost, FIRST } from './data.js';
import { W, now, costOf, count, maxOf, stored, has, hasAll, give, take, readyOf, slotsOf, startMaking, collect, speedUp, speedUpCost, upgradeFactory, addShopSlot, upgradeStorage, sellToCity,
  canUpgradeHome, upgradeHome, needsRoad, sendHelp, incidentFee, rerollNeeds, fillOrder, skipOrder, listForSale, collectSale, cancelSale, collectTax, buyLand, demolish, save, addXP, exportSave, importSave, resetCity } from './world.js';
import { iconURL, thumb, portrait, personSheet, A } from './assets.js';
import { SKIN, HAIR, CLOTH, PANTS, SHOES } from './paint.js';
import { sfx, setAudio } from './audio.js';
import { R, buildingKey, animate } from './render.js';
import { haptic, bump } from './fx.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'K' : Math.floor(n).toLocaleString('en-US');
export const dur = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m` : s >= 60 ? `${Math.floor(s / 60)}m ${s % 60 ? (s % 60) + 's' : ''}` : `${s}s`; };
export const ic = (e, sz = 20) => `<img class="ic" src="${iconURL(e, 20)}" width="${sz}" height="${sz}" alt="">`;
const COIN = '🪙', GEM = '💎';
let H = null;          // the game's controls (main.js)
let cur = null;        // the open panel: { render, key }

export function initUI(handlers) {
  H = handlers;
  $('#dock').innerHTML = [['build', '🔨', 'Build'], ['orders', '🚚', 'Orders'], ['storage', '📦', 'Storage'], ['bulldoze', '🚜', 'Bulldoze'], ['menu', '⚙️', 'Menu']]
    .map(([id, e, t]) => `<button class="dk" data-dk="${id}">${ic(e, 28)}<span>${t}</span></button>`).join('');
  $('#dock').addEventListener('click', e => {
    const b = e.target.closest('[data-dk]'); if (!b) return; sfx('tap');
    const id = b.dataset.dk;
    if (id === 'build') openBuild(); else if (id === 'orders') openOrders(); else if (id === 'storage') openStorage();
    else if (id === 'bulldoze') H.bulldoze(); else if (id === 'menu') openMenu();
  });
  $('#hud').addEventListener('click', e => {
    const t = e.target.closest('[data-hud]'); if (!t) return; sfx('tap');
    const k = t.dataset.hud;
    if (k === 'level') openLevelInfo(); else if (k === 'pop') openCityInfo(); else if (k === 'utils') openCityInfo();
    else if (k === 'coins' || k === 'gems') openCityInfo();
    else if (k === 'lens') { if (R.overlay) closeLens(); else openLens('happy'); }
  });
  $('#sheet').addEventListener('click', onSheetClick);
  $('#modal').addEventListener('click', onSheetClick);
  setInterval(() => { refreshHUD(); if (cur && !$('#sheet').hidden) redraw(); }, 500);
}

/* ---------- the counters ----------
   Built once; after that only the values change, so a counter can bounce while it counts up. */
const shown = { coins: null, gems: null, pop: null };
let hudBuilt = false;
function buildHUD() {
  $('#hud').innerHTML = `
    <div class="row">
      <button class="pill lv" data-hud="level"><b id="h-lv"></b><i><u id="h-xp"></u></i></button>
      <button class="pill" data-hud="pop">${ic('👥', 18)}<b id="h-pop"></b> <span id="h-face"></span><small id="h-happy"></small></button>
      <span class="sp"></span>
      <button class="pill gold" data-hud="coins">${ic(COIN, 18)}<b id="h-coins"></b></button>
      <button class="pill gem" data-hud="gems">${ic(GEM, 16)}<b id="h-gems"></b></button>
    </div>
    <div class="row2"><button class="utils" data-hud="utils" id="h-utils"></button><button class="pill lens" data-hud="lens" aria-label="Map views">${ic('🗺️', 18)}</button></div>`;
  hudBuilt = true;
}
/* a number counting toward its new value */
function countTo(id, key, v) {
  const el = document.getElementById(id); if (!el) return;
  if (shown[key] == null || Math.abs(v - shown[key]) < 1) { shown[key] = v; el.textContent = fmt(v); return; }
  const from = shown[key], t0 = performance.now(), d = 450;
  shown[key] = v;
  const step = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(from + (v - from) * e)); if (k < 1 && shown[key] === v) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
let lastFace = '', lastUt = '', lastLv = 0;
export function refreshHUD() {
  const s = W.s, D = W.derived; if (!s || !D) return;
  if (!hudBuilt) buildHUD();
  const l0 = LEVEL_XP[s.level], l1 = LEVEL_XP[s.level + 1] || l0 + 1, pct = Math.min(100, (s.xp - l0) / (l1 - l0) * 100);
  if (lastLv !== s.level) { $('#h-lv').textContent = s.level; if (lastLv) bump('[data-hud="level"]'); lastLv = s.level; }
  $('#h-xp').style.width = pct + '%';
  countTo('h-coins', 'coins', s.coins); countTo('h-gems', 'gems', s.gems); countTo('h-pop', 'pop', D.pop);
  const face = D.happy >= 75 ? '😄' : D.happy >= 55 ? '🙂' : D.happy >= 35 ? '😐' : '😟';
  if (face !== lastFace) { $('#h-face').innerHTML = ic(face, 16); lastFace = face; }
  $('#h-happy').textContent = D.happy + '%';
  const u = k => { const [a, b] = D[k]; return `<span class="ut ${a < b ? 'bad' : ''}">${ic({ power: '⚡', water: '💧', sewer: '🚽' }[k], 14)}${fmt(a)}<small>/${fmt(b)}</small></span>`; };
  const ut = u('power') + u('water') + u('sewer');
  if (ut !== lastUt) { $('#h-utils').innerHTML = ut; lastUt = ut; }
  const ob = document.querySelector('[data-dk="orders"]'); if (ob) ob.classList.toggle('alert', s.orders.some(o => !o.done && hasAll(o.items)));
}

/* ---------- panels ---------- */
function open(key, render, opts = {}) {
  cur = { key, render, opts };
  const sh = $('#sheet'); sh.hidden = false; sh.className = 'sheet ' + (opts.cls || '');
  redraw(true);
  sfx('open');
}
function redraw(first) {
  const sh = $('#sheet'), body = sh.querySelector('.body'), top = body ? body.scrollTop : 0, left = body && body.querySelector('.hs') ? body.querySelector('.hs').scrollLeft : 0;
  const html = cur.render();
  if (html == null) { closeSheet(); return; }
  sh.innerHTML = `<div class="grab"></div><button class="x" data-a="close" aria-label="Close">✕</button>${html}`;
  const nb = sh.querySelector('.body'); if (nb && !first) { nb.scrollTop = top; const hs = nb.querySelector('.hs'); if (hs) hs.scrollLeft = left; }
}
export function closeSheet() { if (!$('#sheet').hidden) sfx('close'); $('#sheet').hidden = true; cur = null; R.sel = null; }
export const sheetOpen = () => !$('#sheet').hidden;
export { modal as modalHTML, open as openSheet, ACT };
function modal(html, cls = '') { const m = $('#modal'); m.hidden = false; m.className = 'modal ' + cls; m.innerHTML = `<div class="card">${html}</div>`; }
export function closeModal() { $('#modal').hidden = true; }

var ACT = {};
function onSheetClick(e) {
  const t = e.target.closest('[data-a]'); if (!t) { if (e.currentTarget.id === 'modal' && e.target.id === 'modal' && !$('#modal').classList.contains('stay')) closeModal(); return; }
  const a = t.dataset.a, v = t.dataset.v;
  if (a === 'close') { closeSheet(); return; }
  if (a === 'mclose') { closeModal(); sfx('close'); return; }
  if (ACT[a]) { ACT[a](v, t); if (cur && !$('#sheet').hidden) redraw(); refreshHUD(); }
}
export function toast(msg, kind = '') {
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = msg;
  $('#toasts').appendChild(t);
  if (kind.includes('stay')) return t;
  setTimeout(() => t.classList.add('go'), 2200); setTimeout(() => t.remove(), 2700);
  return t;
}
const fail = msg => { toast(msg, 'bad'); sfx('error'); };
const costTag = (c, e = COIN) => `${ic(e, 14)}${fmt(c)}`;

/* ---------- build menu ---------- */
let buildCat = 'home', buildHL = null;
export function openBuild(cat, hl = null) {
  if (cat) buildCat = cat;
  buildHL = hl;
  open('build', () => {
    const s = W.s;
    const tabs = CATS.map(c => `<button class="tab ${c.id === buildCat ? 'on' : ''}" data-a="cat" data-v="${c.id}">${ic(c.icon, 20)}<span>${c.name}</span></button>`).join('');
    const list = Object.values(BUILD).filter(b => b.cat === buildCat && b.lvl < 99);
    const cards = list.map(b => {
      const lockedLvl = s.level < b.lvl, n = count(b.id), max = maxOf(b.id), full = n >= max;
      const c = costOf(b.id), key = b.id === 'home' ? 'res1_0' : b.id === 'road' ? 'road10' : buildingKey({ t: b.id, lvl: 1, v: 0, uid: 0, done: 0 }, 0);
      const stat = b.power ? `${ic('⚡', 12)}+${b.power}` : b.water ? `${ic('💧', 12)}+${b.water}` : b.sewer ? `${ic('🚽', 12)}+${b.sewer}` : b.boost ? `${ic('👥', 12)}+${b.boost}%` : b.r ? `${ic('😊', 12)}+${b.happy}` : '';
      return `<button class="bcard ${lockedLvl || full ? 'off' : ''} ${b.id === buildHL ? 'hl' : ''}" data-a="pick" data-v="${b.id}">
        <div class="pic"><img src="${thumb(key, 92)}" alt=""></div>
        <b>${esc(b.name)}</b>
        <div class="meta">${lockedLvl ? `🔒 Level ${b.lvl}` : full ? `${n}/${max} built` : `${costTag(c)}`}</div>
        ${stat ? `<div class="stat">${stat}</div>` : ''}
        ${max < 999 && !lockedLvl && !full ? `<small>${n}/${max}</small>` : ''}</button>`;
    }).join('');
    return `<div class="tabs hs2">${tabs}</div><div class="body"><div class="hs">${cards}</div><p class="hint">${esc(CATS.find(c => c.id === buildCat).name)}: ${catHint(buildCat)}</p></div>`;
  }, { cls: 'build' });
}
const catHint = c => ({ home: 'zones grow into houses and towers as you upgrade them.', road: 'everything needs a road that leads to the highway.', util: 'homes need power, water and sewage. Keep supply above demand.', industry: 'factories make raw materials. More unlock as you level up.', shop: 'shops turn raw materials into goods.', service: 'homes outside a fire, police or health service’s reach can have fires, break-ins or illness.', edu: 'schools and libraries add an education bonus to the homes in reach.', park: 'parks and beaches raise happiness and add a population bonus nearby.', fun: 'courts, cinemas and the arena add a fun bonus. Mix bonus kinds: each one tops out.', land: 'landmarks give a big bonus over a wide area.', civic: 'the trade depot sells your goods to other cities.' }[c]);
ACT.cat = v => { buildCat = v; buildHL = null; sfx('tap'); };
ACT.pick = v => {
  const B = BUILD[v], s = W.s;
  if (s.level < B.lvl) return fail(`${B.name} unlocks at level ${B.lvl}`);
  if (count(v) >= maxOf(v)) return fail(B.maxBy ? 'Level up to build more' : 'You already have this');
  if (v !== 'road' && s.coins < costOf(v)) return fail('Not enough coins');
  closeSheet();
  if (v === 'road') H.roadMode(); else H.placeMode(v);
};

/* ---------- a building's panel ---------- */
export function openBuilding(b) {
  R.sel = b;
  open('b' + b.uid, () => {
    if (!W.s.b.includes(b)) return null;
    const B = BUILD[b.t], t = now();
    const head = `<div class="bh"><img class="bt" src="${thumb(buildingKey(b, 0), 76)}" alt=""><div><h2>${esc(b.t === 'home' ? homeName(b) : B.name)}</h2><p>${esc(B.desc)}</p></div></div>`;
    let body = '';
    if (b.done) {
      const left = b.done - t;
      body = `<div class="build-wait">${ic('🏗️', 28)}<div><b>Under construction</b><div class="bar"><u style="width:${Math.max(3, 100 - left / Math.max(1, b.doneSpan || 15000) * 100)}%"></u></div><small>${dur(left)} left</small></div>
        <button class="btn gem" data-a="speed">${ic(GEM, 14)}${speedUpCost(left)} Finish</button></div>`;
    } else if (b.t === 'home') body = homePanel(b);
    else if (b.t === 'factory') body = factoryPanel(b);
    else if (B.cat === 'shop') body = shopPanel(b);
    else if (b.t === 'cityhall') body = hallPanel();
    else if (b.t === 'storage') body = storageBody();
    else if (b.t === 'market') body = marketPanel(b);
    else body = infoPanel(b);
    const moves = B.cat !== 'civic' || b.t === 'market' ? `<div class="row end"><button class="btn ghost" data-a="move">${ic('✋', 14)} Move</button>${b.t !== 'cityhall' && b.t !== 'storage' ? `<button class="btn ghost red" data-a="demolish">${ic('💥', 14)} Demolish</button>` : ''}</div>` : `<div class="row end"><button class="btn ghost" data-a="move">${ic('✋', 14)} Move</button></div>`;
    return `${head}<div class="body">${!b.road && needsRoad(b.t) ? `<div class="warn">${ic('🚧', 16)} Not connected to a road that leads to the highway.</div>` : ''}${body}${moves}</div>`;
  });
  ACT.speed = () => { if (!speedUp(b)) fail('Not enough gems'); else { sfx('upgrade'); } };
  ACT.move = () => { closeSheet(); H.placeMode(b.t, b); };
  ACT.demolish = () => confirmBox(`Demolish this ${esc(BUILD[b.t].name)}?`, 'You get nothing back.', () => { if (demolish(b)) { sfx('demolish'); R.shake = 4; closeSheet(); } });
}
const homeName = b => ['', 'Cottage', 'Family House', 'Two-storey Home', 'Townhouses', 'Apartments', 'Mid-rise', 'Residential Tower', 'Skyscraper'][b.lvl] + ` · Lv ${b.lvl}`;
function homePanel(b) {
  const D = W.derived, miss = b.miss || [];
  const issue = { road: 'No road connection', power: 'Needs more power', water: 'Needs more water', sewer: 'Needs sewage service', smog: 'Polluted by industry nearby', inc: b.inc ? `${INCIDENTS[b.inc.type].name} ${b.inc.sent ? 'Help is on the way.' : 'Half the residents have left until help comes.'}` : '' };
  const svc = ['fire', 'police', 'clinic'].map(k => `<span class="svc ${b.svc && b.svc[k] ? 'on' : ''}">${ic({ fire: '🚒', police: '🚓', clinic: '🏥' }[k], 16)}</span>`).join('');
  /* the specializations around this home: how far each fills toward its cap */
  const specs = Object.entries(SPECS).map(([k, S]) => { const v = (b.spec && b.spec[k]) || 0; return `<div class="spec ${v ? 'on' : ''}">${ic(S.icon, 16)}<i><u style="width:${v / S.cap * 100}%"></u></i><small>+${v}%</small></div>`; }).join('');
  let up = '';
  if (b.lvl < HOME_MAX && b.need) {
    const cells = Object.entries(b.need).map(([id, n]) => { const h = W.s.items[id] || 0; return `<div class="need ${h >= n ? 'ok' : ''}">${ic(ITEMS[id].icon, 28)}<small>${Math.min(h, n)}/${n}</small><i>${esc(ITEMS[id].name)}</i></div>`; }).join('');
    up = `<h3>Upgrade to level ${b.lvl + 1} <small>${ic('👥', 12)} ${HOME_POP[b.lvl]} → ${HOME_POP[b.lvl + 1]}</small></h3><div class="needs">${cells}</div>
      <div class="row"><button class="btn green big" data-a="upgrade" ${canUpgradeHome(b) ? '' : 'disabled'}>${ic('⬆️', 16)} Upgrade</button><button class="btn ghost" data-a="reroll" title="Ask for different goods">${ic('🔄', 14)} ${ic(GEM, 12)}1</button></div>
      <p class="hint">Make goods in factories and shops. Higher levels also need more power, water and sewage (${HOME_NEED[b.lvl + 1]} each).</p>`;
  } else if (b.lvl >= HOME_MAX) up = `<p class="hint good">${ic('🏆', 16)} Fully grown! A landmark of the skyline.</p>`;
  return `<div class="stats"><span>${ic('👥', 16)} <b>${b.pop || 0}</b> residents</span><span>${ic('😊', 16)} <b>${b.happy ?? 50}%</b></span>${b.boost ? `<span>${ic('🌳', 16)} +${b.boost}%</span>` : ''}</div>
    ${miss.length ? miss.map(m => `<div class="warn">${ic({ road: '🚧', power: '⚡', water: '💧', sewer: '🚽', smog: '😷', inc: b.inc ? INCIDENTS[b.inc.type].icon : '❗' }[m], 16)} ${issue[m]}</div>`).join('') : ''}
    ${b.inc && !b.inc.sent ? `<div class="row"><button class="btn red" data-a="help">${ic('🚨', 14)} Send help ${costTag(incidentFee())}</button></div>` : ''}
    <div class="svcs">Services in reach: ${svc}</div>
    <h3>Neighborhood <small>more people move in</small></h3><div class="specs">${specs}</div>${up}`;
}
ACT.upgrade = () => { const b = R.sel; const r = upgradeHome(b); if (r) { sfx('upgrade'); haptic(15); animate(b, 'pop'); closeSheet(); H.celebrate(b, `+${fmt(r.coins)}`, null, [COIN, 'coins', 6]); setTimeout(() => H.celebrate(b, '', null, ['⭐', 'xp', 3]), 250); toast(`${ic('⬆️', 16)} Home upgraded! ${ic(COIN, 14)}+${fmt(r.coins)} · +${r.xp} XP`); } else fail('Missing goods'); };
ACT.help = () => { const r = sendHelp(R.sel); if (r === 'coins') fail('Not enough coins'); else if (r) { haptic(); closeSheet(); } };
/* an incident: what happened, and help to send */
export function openIncident(b) {
  const I = INCIDENTS[b.inc.type], fee = incidentFee(), svc = BUILD[I.svc];
  R.sel = b;
  modal(`<button class="x" data-a="mclose">✕</button><div class="inc">${ic(I.icon, 56)}<h2>${I.name}</h2><p>${I.say} Until help comes, half the family stays away.</p>
    ${b.inc.sent ? `<p class="hint good">${ic('🚨', 16)} Help is on the way!</p>` : `<button class="btn red big" data-a="incgo">${ic('🚨', 16)} Send help from the next town ${costTag(fee)}</button>`}
    <p class="hint">${W.s.level >= svc.lvl ? `Build a <b>${svc.name}</b> nearby and it will take care of these for free.` : `You’ll be able to build a <b>${svc.name}</b> at level ${svc.lvl}.`}</p></div>`);
}
ACT.incgo = () => { const r = sendHelp(R.sel); if (r === 'coins') fail('Not enough coins'); else if (r) { haptic(); closeModal(); refreshHUD(); } };
ACT.reroll = () => { if (!rerollNeeds(R.sel)) fail('Not enough gems'); else sfx('tap'); };

function slotsHTML(b) {
  const t = now(), n = slotsOf(b), out = [];
  for (let k = 0; k < n; k++) {
    const x = b.q[k];
    if (!x) { out.push(`<div class="slot empty">${ic('➕', 16)}</div>`); continue; }
    const done = x.end <= t, it = ITEMS[x.item], started = x.start <= t;
    out.push(`<div class="slot ${done ? 'done' : ''}">${ic(it.icon, 28)}${done ? '<small>Ready</small>' : started ? `<div class="bar"><u style="width:${Math.min(100, (t - x.start) / (x.end - x.start) * 100)}%"></u></div><small>${dur(x.end - t)}</small>` : '<small>Queued</small>'}</div>`);
  }
  const ready = readyOf(b).length, running = b.q.some(x => x.end > t);
  return `<div class="slots">${out.join('')}</div><div class="row">${ready ? `<button class="btn green" data-a="collect">${ic('📥', 14)} Collect ${ready}</button>` : ''}${running ? `<button class="btn gem" data-a="speed">${ic(GEM, 12)}${speedUpCost(Math.max(...b.q.filter(x => x.end > t).map(x => x.end - t)))} Rush</button>` : ''}</div>`;
}
ACT.collect = () => { const b = R.sel; const it = readyOf(b)[0] && readyOf(b)[0].item; const n = collect(b); if (n) { sfx('collect'); haptic(); animate(b, 'pop'); H.celebrate(b, `+${n}`, null, [ITEMS[it].icon, 'item', n]); } else if (stored() >= W.s.cap) fail('Storage is full'); };
ACT.make = v => { const b = R.sel; const r = startMaking(b, v); if (r === 'full') fail('All slots are busy'); else if (r === 'missing') fail('Missing ingredients'); else sfx('tap'); };
function recipeRow(it, locked) {
  const needs = it.needs ? Object.entries(it.needs).map(([id, n]) => `<span class="ing ${has(id, n) ? 'ok' : ''}">${ic(ITEMS[id].icon, 14)}${W.s.items[id] || 0}/${n}</span>`).join('') : '';
  return `<button class="recipe ${locked ? 'off' : ''}" data-a="${locked ? 'nop' : 'make'}" data-v="${it.id}">${ic(it.icon, 30)}<div><b>${esc(it.name)}</b><small>${locked ? `🔒 Level ${it.lvl}` : `${ic('⏱️', 12)}${dur(it.time * 1000)} · have ${W.s.items[it.id] || 0}`}</small><div class="ings">${needs}</div></div></button>`;
}
ACT.nop = () => fail('Unlocks at a higher level');
function factoryPanel(b) {
  const list = RAW.map(id => ITEMS[id]).map(it => recipeRow(it, it.lvl > W.s.level)).join('');
  const u = FACTORY_UPGRADE[b.lvl];
  return `${slotsHTML(b)}<h3>Make</h3><div class="recipes">${list}</div>
    ${u ? `<div class="row"><button class="btn" data-a="facup" ${W.s.level < u.lvl ? 'disabled' : ''}>${ic('⬆️', 14)} Upgrade to ${b.lvl + 1} slots+ · ${costTag(u.coins)}${W.s.level < u.lvl ? ` (Lv ${u.lvl})` : ''}</button></div>` : ''}`;
}
ACT.facup = () => { if (upgradeFactory(R.sel)) { sfx('build'); toast('Factory upgrading!'); } else fail('Not enough coins'); };
function shopPanel(b) {
  const items = Object.values(ITEMS).filter(it => it.at === b.t).map(it => recipeRow(it, it.lvl > W.s.level)).join('');
  const next = SHOP_SLOT_COST[slotsOf(b)];
  return `${slotsHTML(b)}<h3>Make</h3><div class="recipes">${items}</div>${next ? `<div class="row"><button class="btn" data-a="slot">${ic('➕', 14)} Add a slot · ${costTag(next)}</button></div>` : ''}`;
}
ACT.slot = () => { if (addShopSlot(R.sel)) sfx('coin'); else fail('Not enough coins'); };
function hallPanel() {
  const s = W.s, D = W.derived, pct = Math.min(100, s.tax / D.taxCap * 100);
  return `<div class="tax">${ic(COIN, 40)}<div><b class="big">${fmt(s.tax)}</b><small>${fmt(D.taxRate * 60)} an hour · holds up to ${fmt(D.taxCap)}</small><div class="bar gold"><u style="width:${pct}%"></u></div></div></div>
    <button class="btn green big wide" data-a="tax" ${s.tax < 1 ? 'disabled' : ''}>${ic('🪙', 16)} Collect taxes</button>
    <p class="hint">Taxes grow with your population and its happiness.</p>${cityStats()}`;
}
ACT.tax = () => { const c = collectTax(); if (c) { sfx('coin'); haptic(); H.celebrate(W.s.b.find(b => b.t === 'cityhall'), `+${fmt(c)}`, null, [COIN, 'coins', Math.ceil(Math.log2(c + 1))]); } };
function cityStats() {
  const D = W.derived, s = W.s;
  const li = (e, a, b) => `<div class="li">${ic(e, 16)}<span>${a}</span><b>${b}</b></div>`;
  return `<h3>${esc(s.name)}</h3><div class="list">${li('👥', 'Population', fmt(D.pop))}${li('😊', 'Happiness', D.happy + '%')}${li('🏠', 'Homes', D.homes)}${li('⚡', 'Power', `${D.power[0]} / ${D.power[1]}`)}${li('💧', 'Water', `${D.water[0]} / ${D.water[1]}`)}${li('🚽', 'Sewage', `${D.sewer[0]} / ${D.sewer[1]}`)}${li('🏗️', 'Buildings built', s.stats.built)}${li('⬆️', 'Home upgrades', s.stats.upgrades)}${li('🚚', 'Orders filled', s.stats.orders)}${li('💰', 'Coins earned', fmt(s.stats.earned))}</div>`;
}
function infoPanel(b) {
  const B = BUILD[b.t];
  const li = [];
  if (B.power) li.push(`${ic('⚡', 16)} Makes <b>${B.power}</b> power`);
  if (B.water) li.push(`${ic('💧', 16)} Pumps <b>${B.water}</b> water`);
  if (B.sewer) li.push(`${ic('🚽', 16)} Treats <b>${B.sewer}</b> sewage`);
  if (B.r) li.push(`${ic('📡', 16)} Reaches homes within <b>${B.r}</b> tiles`);
  if (B.happy) li.push(`${ic('😊', 16)} +${B.happy} happiness`);
  if (B.boost) li.push(`${ic(SPECS[B.spec].icon, 16)} ${SPECS[B.spec].name}: +${B.boost} toward the nearby homes’ ${SPECS[B.spec].name.toLowerCase()} bonus (up to +${SPECS[B.spec].cap}%)`);
  if (B.on === 'sand') li.push(`${ic('🏖️', 16)} Stands on sand by the water`);
  if (B.smog) li.push(`${ic('😷', 16)} Pollutes homes within ${B.smog + 1} tiles`);
  let homes = 0; if (B.r) for (const h of W.s.b) if (h.t === 'home' && Math.hypot(h.cx - b.cx, h.cy - b.cy) <= B.r) homes++;
  if (B.r) li.push(`${ic('🏠', 16)} <b>${homes}</b> homes in reach`);
  return `<div class="list">${li.map(x => `<div class="li">${x}</div>`).join('')}</div>`;
}

/* ---------- storage ---------- */
export function openStorage() { R.sel = W.s.b.find(b => b.t === 'storage'); open('storage', () => `<div class="bh"><img class="bt" src="${thumb('storage', 76)}" alt=""><div><h2>City Storage</h2><p>Everything your city has made.</p></div></div><div class="body">${storageBody()}</div>`); }
function storageBody() {
  const s = W.s, n = stored(), pct = Math.min(100, n / s.cap * 100);
  const ids = Object.keys(s.items).filter(id => s.items[id] > 0).sort((a, b) => ITEMS[a].value - ITEMS[b].value);
  const grid = ids.length ? ids.map(id => `<button class="item" data-a="sell1" data-v="${id}">${ic(ITEMS[id].icon, 30)}<b>${s.items[id]}</b><i>${esc(ITEMS[id].name)}</i></button>`).join('') : '<p class="hint">Nothing yet. Build a factory and make something!</p>';
  return `<div class="cap"><span>${ic('📦', 16)} <b>${n}</b> / ${s.cap}</span><div class="bar ${pct > 90 ? 'red' : ''}"><u style="width:${pct}%"></u></div></div>
    <div class="items">${grid}</div>
    <div class="row"><button class="btn" data-a="stup">${ic('⬆️', 14)} +20 space · ${costTag(storageUpgradeCost(s.storeUps))}</button></div><p class="hint">Tap an item to sell one to the city at 40% of its value.</p>`;
}
ACT.stup = () => { if (upgradeStorage()) { sfx('build'); toast('Storage is bigger!'); } else fail('Not enough coins'); };
ACT.sell1 = v => { const c = sellToCity(v, 1); if (c) { sfx('coin'); toast(`Sold ${ITEMS[v].icon} for ${ic(COIN, 14)}${c}`); } };

/* ---------- the trade depot ---------- */
let saleItem = null, saleN = 1, salePrice = 0;
function marketPanel(b) {
  const s = W.s, t = now();
  const slots = [];
  for (let k = 0; k < s.marketSlots; k++) {
    const x = s.market[k];
    if (!x) { slots.push(`<button class="slot empty" data-a="newsale">${ic('➕', 18)}<small>Sell</small></button>`); continue; }
    const done = x.end <= t;
    slots.push(`<button class="slot ${done ? 'done' : ''}" data-a="${done ? 'salecollect' : 'salecancel'}" data-v="${x.id}">${ic(ITEMS[x.item].icon, 26)}<small>×${x.n}</small><small>${done ? `${ic(COIN, 12)}${fmt(x.price)}` : 'For sale'}</small></button>`);
  }
  let form = '';
  if (saleItem) {
    const it = ITEMS[saleItem], have = s.items[saleItem] || 0, base = it.value * saleN;
    if (!salePrice) salePrice = base;
    form = `<div class="saleform"><div class="row">${ic(it.icon, 30)}<b>${esc(it.name)}</b><span class="sp"></span><button class="btn ghost" data-a="salen" data-v="-1">−</button><b>${saleN}</b><button class="btn ghost" data-a="salen" data-v="1" ${saleN >= have ? 'disabled' : ''}>+</button></div>
      <div class="row"><span>Price</span><button class="btn ghost" data-a="salep" data-v="-0.1">−</button><b>${ic(COIN, 14)}${fmt(salePrice)}</b><button class="btn ghost" data-a="salep" data-v="0.1">+</button><small>${salePrice > base * 1.1 ? 'sells slowly' : salePrice < base * 0.9 ? 'sells fast' : 'fair price'}</small></div>
      <div class="row"><button class="btn green" data-a="salego">List for sale</button><button class="btn ghost" data-a="salex">Cancel</button></div></div>`;
  }
  const ids = Object.keys(s.items).filter(id => s.items[id] > 0);
  const pick = !saleItem && s.market.length < s.marketSlots ? `<h3>Pick something to sell</h3><div class="items">${ids.map(id => `<button class="item" data-a="salepick" data-v="${id}">${ic(ITEMS[id].icon, 26)}<b>${s.items[id]}</b></button>`).join('') || '<p class="hint">Your storage is empty.</p>'}</div>` : '';
  return `<div class="slots">${slots.join('')}</div>${form}${pick}<p class="hint">Other cities buy what you list. A higher price takes longer to sell.</p>`;
}
ACT.newsale = () => { saleItem = null; };
ACT.salepick = v => { saleItem = v; saleN = 1; salePrice = 0; };
ACT.salen = v => { saleN = Math.max(1, Math.min(W.s.items[saleItem] || 1, saleN + +v)); salePrice = 0; };
ACT.salep = v => { const base = ITEMS[saleItem].value * saleN; salePrice = Math.round(Math.max(base * 0.5, Math.min(base * 1.6, salePrice + base * +v))); };
ACT.salex = () => { saleItem = null; };
ACT.salego = () => { if (listForSale(saleItem, saleN, salePrice)) { sfx('coin'); saleItem = null; } else fail('Could not list that'); };
ACT.salecollect = v => { const x = W.s.market.find(m => m.id == v); const c = x && collectSale(x); if (c) { sfx('coin'); toast(`Sold! ${ic(COIN, 14)}+${fmt(c)}`); } };
ACT.salecancel = v => { const x = W.s.market.find(m => m.id == v); if (x) confirmBox('Take it off the market?', 'The goods go back to storage.', () => { cancelSale(x); }); };

/* ---------- orders ---------- */
export function openOrders() {
  open('orders', () => {
    const t = now();
    const cards = W.s.orders.map(o => {
      if (o.done) return `<div class="order wait">${ic('🚚', 28)}<small>Next truck in ${dur(o.wait - t)}</small></div>`;
      const ok = hasAll(o.items);
      return `<div class="order ${ok ? 'ready' : ''}"><div class="oi">${Object.entries(o.items).map(([id, n]) => `<span class="ing ${has(id, n) ? 'ok' : ''}">${ic(ITEMS[id].icon, 22)}<small>${Math.min(W.s.items[id] || 0, n)}/${n}</small></span>`).join('')}</div>
        <div class="or">${ic(COIN, 14)}${fmt(o.coins)} · ${o.xp} XP${o.gems ? ` · ${ic(GEM, 12)}${o.gems}` : ''}</div>
        <div class="row"><button class="btn green" data-a="fill" data-v="${o.id}" ${ok ? '' : 'disabled'}>Deliver</button><button class="btn ghost" data-a="skip" data-v="${o.id}">Skip</button></div></div>`;
    }).join('');
    return `<div class="bh"><div class="bigic">${ic('🚚', 44)}</div><div><h2>Delivery Orders</h2><p>Trucks from out of town want your goods.</p></div></div><div class="body"><div class="orders">${cards}</div></div>`;
  });
}
ACT.fill = v => { const o = W.s.orders.find(x => x.id == v); if (o && fillOrder(o)) { sfx('coin'); toast(`${ic('🚚', 16)} Delivered! ${ic(COIN, 14)}+${fmt(o.coins)}`); } };
ACT.skip = v => { const o = W.s.orders.find(x => x.id == v); if (o) skipOrder(o); };

/* ---------- citizens ---------- */
export function openCitizen(a) {
  const p = a.p || a; if (!p.look) return;
  W.s.stats.people = (W.s.stats.people || 0) + 1;
  const D = W.derived;
  const moods = [];
  if (D.issues.power) moods.push('The lights keep flickering. We need more power!');
  if (D.issues.water) moods.push('Our taps run dry. More water, please!');
  if (D.issues.sewer) moods.push('Something smells... we need sewage service.');
  if (D.issues.smog) moods.push('The smoke from the factories makes me cough.');
  if (D.happy < 45) moods.push('There’s not much to do here. How about a park?');
  if (!W.s.b.some(b => b.t === 'court')) moods.push('A basketball court would be great for pickup games!');
  if (D.happy >= 70) moods.push('I love living in ' + W.s.name + '!', 'What a beautiful day in the city.');
  moods.push(`I really like ${p.likes}.`, 'Have you seen the new buildings downtown?', 'Great job, Mayor!');
  const say = moods[(p.id + Math.floor(now() / 60000)) % moods.length];
  const req = a.req;
  let reqHTML = '';
  if (req) {
    if (req.gift) reqHTML = `<div class="req">${ic('🎁', 24)}<span>“Thanks for all you do, Mayor! This is for you.”</span></div><button class="btn green big wide" data-a="gift">Accept ${ic(COIN, 14)}${fmt(req.coins)}</button>`;
    else { const it = ITEMS[req.item]; reqHTML = `<div class="req">${ic(it.icon, 26)}<span>“Could you spare <b>${req.n} ${esc(it.name)}</b>? I’ll pay ${ic(COIN, 12)}${fmt(req.coins)}.”</span></div><button class="btn green big wide" data-a="give" ${has(req.item, req.n) ? '' : 'disabled'}>Give (have ${W.s.items[req.item] || 0})</button>`; }
  }
  modal(`<button class="x" data-a="mclose">✕</button><div class="cit"><canvas id="ptr" width="56" height="56"></canvas><div><h2>${esc(p.name)}</h2><p>${p.age} · ${esc(p.job)}</p></div></div><div class="say">“${esc(say)}”</div>${reqHTML}`, 'citizen');
  $('#ptr').getContext('2d').drawImage(portrait(p.look), 0, 0);
  ACT.gift = () => { W.s.coins += req.coins; addXP(5); a.req = null; sfx('coin'); toast(`${ic('🎁', 16)} ${ic(COIN, 14)}+${fmt(req.coins)}`); closeModal(); save(); refreshHUD(); };
  ACT.give = () => { if (!has(req.item, req.n)) return fail('You don’t have enough'); take(req.item, req.n); W.s.coins += req.coins; addXP(req.xp); a.req = null; sfx('coin'); toast(`${ic('😊', 16)} Thank you! ${ic(COIN, 14)}+${fmt(req.coins)}`); closeModal(); save(); refreshHUD(); };
  sfx('open');
}

/* ---------- land ---------- */
export function openLand(o) {
  const s = W.s, ok = s.coins >= o.coins && s.level >= o.lvl;
  modal(`<button class="x" data-a="mclose">✕</button><div class="bigic">${ic('🏷️', 44)}</div><h2>Expand the city</h2><p>Buy this ${8}×${8} piece of land to build on.</p>
    <div class="list"><div class="li">${ic(COIN, 16)}<span>Price</span><b>${fmt(o.coins)}</b></div><div class="li">${ic('⭐', 16)}<span>Needs level</span><b>${o.lvl}</b></div></div>
    <button class="btn green big wide" data-a="buyland" ${ok ? '' : 'disabled'}>${s.level < o.lvl ? `Reach level ${o.lvl}` : s.coins < o.coins ? 'Not enough coins' : 'Buy land'}</button>`);
  ACT.buyland = () => { if (buyLand(o)) { sfx('build'); R.shake = 3; toast('New land! Room to grow.'); closeModal(); refreshHUD(); } };
}

/* ---------- confirm ---------- */
function confirmBox(title, text, yes) {
  modal(`<h2>${title}</h2><p>${text}</p><div class="row"><button class="btn red" data-a="yes">Yes</button><button class="btn ghost" data-a="mclose">No</button></div>`);
  ACT.yes = () => { closeModal(); yes(); };
}
export { confirmBox };

/* ---------- level up ---------- */
export function levelUp(level, reward) {
  const B = Object.values(BUILD).filter(b => b.lvl === level), I = Object.values(ITEMS).filter(i => i.lvl === level);
  const un = [...B.map(b => `<div class="un"><img src="${thumb(b.id === 'home' ? 'res1_0' : buildingKey({ t: b.id, lvl: 1, v: 0, uid: 0, done: 0 }, 0), 56)}" alt=""><small>${esc(b.name)}</small></div>`), ...I.map(i => `<div class="un">${ic(i.icon, 36)}<small>${esc(i.name)}</small></div>`)].join('');
  modal(`<div class="lvup"><div class="burst"></div><small>LEVEL UP</small><b>${level}</b></div><p>${ic(COIN, 16)}+${fmt(reward.coins)} &nbsp; ${ic(GEM, 14)}+${reward.gems}</p>${un ? `<h3>New</h3><div class="uns">${un}</div>` : ''}<button class="btn green big wide" data-a="mclose">Awesome!</button>`, 'levelup');
  sfx('level');
}
function openLevelInfo() {
  const s = W.s, next = LEVEL_XP[s.level + 1];
  const soon = Object.values(BUILD).filter(b => b.lvl > s.level && b.lvl < 99).sort((a, b) => a.lvl - b.lvl).slice(0, 6);
  modal(`<button class="x" data-a="mclose">✕</button><h2>Level ${s.level}</h2><p>${fmt(s.xp)} / ${fmt(next)} XP</p><div class="bar"><u style="width:${Math.min(100, (s.xp - LEVEL_XP[s.level]) / (next - LEVEL_XP[s.level]) * 100)}%"></u></div>
    <p class="hint">Earn XP by building, making goods, upgrading homes and filling orders.</p><h3>Coming up</h3><div class="uns">${soon.map(b => `<div class="un"><img src="${thumb(b.id === 'home' ? 'res1_0' : buildingKey({ t: b.id, lvl: 1, v: 0, uid: 0, done: 0 }, 0), 56)}" alt=""><small>${esc(b.name)}<br>Lv ${b.lvl}</small></div>`).join('')}</div>`);
}
function openCityInfo() { modal(`<button class="x" data-a="mclose">✕</button>${cityStats()}<div class="row"><button class="btn ghost" data-a="ov" data-v="power">${ic('⚡', 14)} Power map</button><button class="btn ghost" data-a="ov" data-v="happy">${ic('😊', 14)} Happiness map</button></div>`); }
ACT.ov = v => { closeModal(); openLens(v); };
/* ---------- map views ---------- */
const LENSES = [['happy', '😊', 'Happiness'], ['boost', '👥', 'Bonuses'], ['power', '⚡', 'Power'], ['water', '💧', 'Water'], ['sewer', '🚽', 'Sewage'], ['smog', '😷', 'Pollution'], ['fire', '🚒', 'Fire'], ['police', '🚓', 'Police'], ['clinic', '🏥', 'Health']];
const LENS_TIP = { happy: 'How happy each home is.', boost: 'Population bonus from parks, schools, fun and landmarks nearby.', power: 'Homes without power.', water: 'Homes without water.', sewer: 'Homes without sewage service.', smog: 'Where industry pollutes.', fire: 'Fire station reach. Homes outside can catch fire.', police: 'Police reach. Homes outside can be broken into.', clinic: 'Clinic and hospital reach. Homes outside can fall sick.' };
export function openLens(v) {
  R.overlay = v; closeSheet();
  const el = $('#lens'); el.hidden = false;
  el.innerHTML = `<div class="chips">${LENSES.map(([k, e, n]) => `<button class="chipb ${k === v ? 'on' : ''}" data-l="${k}">${ic(e, 16)}<span>${n}</span></button>`).join('')}</div><p>${LENS_TIP[v]}</p><button class="x" data-l="x" aria-label="Close">✕</button>`;
  el.onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; sfx('tap'); if (b.dataset.l === 'x') closeLens(); else { const sc = el.querySelector('.chips').scrollLeft; openLens(b.dataset.l); el.querySelector('.chips').scrollLeft = sc; } };
  document.body.classList.add('lensing');
}
export function closeLens() { R.overlay = null; $('#lens').hidden = true; document.body.classList.remove('lensing'); }

/* ---------- the menu ---------- */
export function openMenu() {
  const s = W.s;
  open('menu', () => `<div class="bh"><canvas id="mayorp" width="56" height="56" class="bt"></canvas><div><h2>${esc(s.name)}</h2><p>Mayor’s office · Level ${s.level}</p></div></div><div class="body">
    <div class="menu">
      <button class="btn wide" data-a="mayor">${ic('🧑', 16)} Change your look</button>
      <button class="btn wide" data-a="rename">${ic('✏️', 16)} Rename the city</button>
      <button class="btn wide" data-a="cityinfo">${ic('📊', 16)} City stats</button>
      <button class="btn wide" data-a="help">${ic('❓', 16)} How to play</button>
    </div>
    <h3>Settings</h3><div class="list">
      ${[['music', '🎵', 'Music'], ['sfx', '🔊', 'Sound effects'], ['day', '🌙', 'Day and night'], ['names', '🏷️', 'Tips from Ava']].map(([k, e, n]) => `<button class="li tog ${s.settings[k] !== false ? 'on' : ''}" data-a="set" data-v="${k}">${ic(e, 16)}<span>${n}</span><b>${s.settings[k] !== false ? 'On' : 'Off'}</b></button>`).join('')}
    </div>
    <h3>Your save</h3><p class="hint">Your city lives on this device. Back it up to move it to another one.</p>
    <div class="row"><button class="btn ghost" data-a="export">${ic('📤', 14)} Back up</button><button class="btn ghost" data-a="import">${ic('📥', 14)} Restore</button><button class="btn ghost red" data-a="reset">${ic('🗑️', 14)} New city</button></div>
    <p class="credits">PocketCity · townsfolk are PocketBasketball’s player model, rendered as pixel art · every building drawn in code. Add to your home screen to play offline.</p></div>`);
  setTimeout(() => { const c = $('#mayorp'); if (c) c.getContext('2d').drawImage(portrait(W.s.mayor), 0, 0); }, 0);
}
ACT.set = v => { const s = W.s; s.settings[v] = s.settings[v] === false; setAudio(s.settings); R.dayCycle = s.settings.day !== false; save(); };
ACT.mayor = () => { closeSheet(); mayorCreator(W.s.mayor, W.s.name, (look, name) => { W.s.mayor = look; W.s.name = name; save(); toast('Looking sharp, Mayor!'); }); };
ACT.rename = () => { const n = prompt('City name', W.s.name); if (n && n.trim()) { W.s.name = n.trim().slice(0, 24); save(); } };
ACT.cityinfo = () => { closeSheet(); openCityInfo(); };
ACT.help = () => { closeSheet(); help(); };
ACT.export = () => { const t = exportSave(); try { navigator.clipboard.writeText(t); toast('Backup copied to the clipboard'); } catch (e) { prompt('Copy this backup', t); } };
ACT.import = () => { const t = prompt('Paste a backup'); if (t) { if (importSave(t)) { toast('City restored'); W.noSave = true; setTimeout(() => location.reload(), 300); } else fail('That backup did not work'); } };
ACT.reset = () => confirmBox('Start a new city?', 'This city will be gone for good.', () => { resetCity().then(() => location.reload()); });
function help() {
  modal(`<button class="x" data-a="mclose">✕</button><h2>How to play</h2><div class="helps">
    <p>${ic('🛣️', 18)} <b>Roads</b> connect everything to the highway. Drag to draw them.</p>
    <p>${ic('🏠', 18)} <b>Homes</b> need power ⚡, water 💧 and sewage 🚽. Keep supply above what they use.</p>
    <p>${ic('🏭', 18)} <b>Factories</b> make raw materials. <b>Shops</b> turn them into goods.</p>
    <p>${ic('⬆️', 18)} <b>Upgrade homes</b> with goods to grow from cottages to skyscrapers.</p>
    <p>${ic('🏛️', 18)} <b>City Hall</b> collects taxes. More people and happier people pay more.</p>
    <p>${ic('🚒', 18)} <b>Services</b> and ${ic('🌳', 18)} <b>parks</b> make homes in reach happier; parks also boost population.</p>
    <p>${ic('🚚', 18)} <b>Orders</b> pay well for goods. ${ic('🏷️', 18)} Buy <b>land</b> to grow.</p>
    <p>${ic('❗', 18)} Citizens with a bubble have a request. Tap anyone to say hi!</p>
    <p>${ic('🤏', 18)} Pinch or double-tap to zoom. Two fingers pan while drawing roads.</p></div>`);
}

/* ---------- the mayor's look (and the city's name) ---------- */
export function mayorCreator(look, name, done, first = false) {
  const L = { ...look };
  const sw = (key, list) => `<div class="sw">${list.map(c => `<button class="${L[key] === c ? 'on' : ''}" style="background:${c}" data-a="lk" data-v="${key}|${c}"></button>`).join('')}</div>`;
  const draw = () => {
    modal(`${first ? '<h1 class="logo">Pocket<span>City</span></h1><p>Welcome, Mayor! First, who are you?</p>' : '<button class="x" data-a="mclose">✕</button><h2>Your look</h2>'}
      <div class="mc"><canvas id="mcp" width="56" height="56"></canvas><canvas id="mcw" width="28" height="34"></canvas></div>
      <div class="row center"><button class="btn ghost" data-a="hs" data-v="-1">◀</button><b>Hair: ${esc(A.pmeta.looks[L.style])}</b><button class="btn ghost" data-a="hs" data-v="1">▶</button></div>
      <label>Skin</label>${sw('skin', SKIN)}<label>Hair</label>${sw('hair', HAIR)}<label>Shirt</label>${sw('shirt', CLOTH.slice(0, 12))}<label>Pants</label>${sw('pants', PANTS)}
      <div class="row center"><button class="btn ghost ${L.beard ? 'on' : ''}" data-a="lb" data-v="beard">Beard</button><button class="btn ghost" data-a="lb" data-v="sleeves">Sleeves: ${['tank', 'tee', 'long'][L.sleeves]}</button><button class="btn ghost" data-a="lb" data-v="legs">${L.legs ? 'Pants' : 'Shorts'}</button></div>
      <label>City name</label><input id="cityname" maxlength="24" value="${esc(name)}">
      <button class="btn green big wide" data-a="mcdone">${first ? 'Found my city!' : 'Done'}</button>`, 'mayor stay');
    $('#mcp').getContext('2d').drawImage(portrait(L), 0, 0);
  };
  let k = 0, raf = 0;
  const walk = () => { const c = $('#mcw'); if (!c) return; const x = c.getContext('2d'), sh = personSheet(L), M = A.pmeta, list = M.anims.walk_se; x.clearRect(0, 0, 28, 34); x.drawImage(sh.day, list[Math.floor(k / 6) % list.length] * M.fw, 0, M.fw, M.fh, 0, 0, M.fw, M.fh); k++; raf = requestAnimationFrame(walk); };
  draw(); walk();
  ACT.lk = v => { const [key, c] = v.split('|'); L[key] = c; const nm = $('#cityname').value; draw(); $('#cityname').value = nm; sfx('tap'); };
  ACT.hs = v => { L.style = (L.style + +v + A.pmeta.looks.length) % A.pmeta.looks.length; const nm = $('#cityname').value; draw(); $('#cityname').value = nm; sfx('tap'); };
  ACT.lb = v => { if (v === 'beard') L.beard = !L.beard; else if (v === 'sleeves') L.sleeves = (L.sleeves + 1) % 3; else L.legs = L.legs ? 0 : 1; const nm = $('#cityname').value; draw(); $('#cityname').value = nm; sfx('tap'); };
  ACT.mcdone = () => { const nm = ($('#cityname').value || 'Pocket City').trim().slice(0, 24) || 'Pocket City'; cancelAnimationFrame(raf); closeModal(); sfx('upgrade'); done(L, nm); };
}

/* ---------- Ava, the city planner: the tutorial ---------- */
const AVA = { style: 7, skin: '#b07a4f', hair: '#3a2618', shirt: '#2f9e7a', pants: '#3b4250', shoe: '#1f2228', sock: '#f2f2ee', sleeves: 2, legs: 1, beard: false };
export const TUT = [
  { say: () => `Welcome to <b>${esc(W.s.name)}</b>, Mayor! I’m Ava, your city planner. Let’s build a town people will love.`, next: true },
  { say: () => 'Everything needs a road to the highway. Tap <b>Build</b>, pick <b>Roads</b>, and drag a road off the highway.', done: () => W.s.road.filter(r => r === 1).length >= 3 },
  { say: () => 'Now people need homes. Build a <b>Residential Zone</b> next to your road.', done: () => W.s.b.some(b => b.t === 'home') },
  { say: () => 'Homes need power, water and sewage. Build a <b>Wind Turbine</b>, a <b>Water Tower</b> and a <b>Sewage Outflow</b> on the road (Build → Utilities).', done: () => ['wind', 'watertower', 'sewpipe'].every(t => W.s.b.some(b => b.t === t)) },
  { say: () => 'People are moving in! Build a <b>Factory</b> (Build → Industry) and make some <b>Metal</b>.', done: () => W.s.b.some(b => b.t === 'factory' && (b.q.length || (W.s.items.metal || 0) > 4)) },
  { say: () => 'When a 🔩 bubble shows over the factory, tap it to collect. Then tap a home with a ⬆️ to <b>upgrade</b> it.', done: () => W.s.stats.upgrades > 0 },
  { say: () => 'Wonderful! Your city pays taxes at <b>City Hall</b>. Tap the 🪙 bubble over it to collect.', done: () => W.s.stats.earned > 300 || W.s.tax < 1 && W.s.stats.upgrades > 1 },
  { say: () => 'Trucks bring <b>orders</b> (the 🚚 button) that pay well for goods. Level up to unlock shops, parks, services and the <b>Pocket Arena</b>. Have fun, Mayor!', next: true, last: true },
];
export function tutorial() {
  const s = W.s, el = $('#advisor');
  if (s.tut >= TUT.length || s.settings.names === false) { el.hidden = true; return; }
  const st = TUT[s.tut];
  if (st.done && st.done()) { s.tut++; addXP(10); s.coins += 150; sfx('collect'); save(); refreshHUD(); return tutorial(); }
  const key = s.tut + '|' + s.name;
  if (el.dataset.k === key && !el.hidden) return;
  el.dataset.k = key; el.hidden = false;
  el.innerHTML = `<canvas width="56" height="56"></canvas><div><b>Ava</b><p>${st.say()}</p>${st.next ? `<button class="btn green" data-t="next">${st.last ? 'Let’s go!' : 'Next'}</button>` : ''}<button class="tskip" data-t="skip">Skip tips</button></div>`;
  el.querySelector('canvas').getContext('2d').drawImage(portrait(AVA), 0, 0);
  el.onclick = e => { const t = e.target.closest('[data-t]'); if (!t) return; if (t.dataset.t === 'next') { s.tut++; if (TUT[s.tut - 1].last) { s.coins += 500; toast(`${ic(COIN, 14)}+500 to get you started`); } } else { s.tut = TUT.length; } sfx('tap'); save(); el.dataset.k = ''; tutorial(); };
}
