/* Goals and reasons to come back: Ava's quest chain (one clear target at a time, with a "Show me"), population
   milestones (each a headline in the Pocket Post and a choice of two rewards), three daily tasks and a daily gift with
   a streak, achievements that pay gems, a "while you were away" summary, and the Pocket Post's headlines. */
import { BUILD, ITEMS, HOME_MAX } from './data.js';
import { W, save, addXP, now, collectTax, collect, readyOf, stored, count } from './world.js';
import { sfx } from './audio.js';
import { confetti, haptic } from './fx.js';
import * as UI from './ui.js';
import { tutDone } from './tutor.js';
import { fireworks } from './sky.js';

const $ = s => document.querySelector(s);
let H = null;
const S = () => W.s;
const st = k => (W.s.stats[k] || 0);
const homes = () => W.s.b.filter(b => b.t === 'home');
const has = t => W.s.b.some(b => b.t === t && !b.done);
const maxHome = () => homes().reduce((a, b) => Math.max(a, b.done ? b.lvl - 1 : b.lvl), 0);
const pop = () => (W.derived ? W.derived.pop : 0);

/* ---------- the quest chain ---------- */
const build = (t, extra = {}) => ({ text: `Build ${/^[AEIOU]/.test(BUILD[t].name) ? 'an' : 'a'} ${BUILD[t].name}`, icon: '🏗️', prog: () => [has(t) ? 1 : 0, 1], show: { build: t }, ...extra });
export const QUESTS = [
  { text: 'Collect 4 Metal from the factory', icon: '🔩', prog: () => [Math.min(4, st('m_metal')), 4], show: { find: 'factory' }, r: { coins: 200, xp: 10 } },
  { text: 'Upgrade a home to level 2', icon: '⬆️', prog: () => [Math.min(1, maxHome() >= 2 ? 1 : 0), 1], show: { find: 'home' }, r: { coins: 250, xp: 15 } },
  { text: 'Deliver a truck order', icon: '🚚', prog: () => [Math.min(1, st('orders')), 1], show: { orders: 1 }, r: { coins: 300, xp: 15 } },
  { text: 'Reach 100 residents', icon: '👥', prog: () => [Math.min(100, pop()), 100], show: { build: 'home' }, r: { coins: 400, gems: 1, xp: 20 } },
  build('park', { r: { coins: 300, xp: 15 } }),
  build('supplies', { r: { coins: 600, xp: 25 } }),
  { text: 'Make Nails at the supplies store', icon: '📌', prog: () => [Math.min(1, st('m_nails')), 1], show: { find: 'supplies' }, r: { coins: 400, xp: 20 } },
  build('fire', { r: { coins: 800, gems: 1, xp: 30 } }),
  { text: 'Have 5 homes at level 2 or higher', icon: '🏘️', prog: () => [Math.min(5, homes().filter(b => b.lvl >= 2).length), 5], show: { find: 'home' }, r: { coins: 800, xp: 30 } },
  build('hardware', { r: { coins: 900, xp: 30 } }),
  { text: 'Buy a block of land', icon: '🏷️', prog: () => [Math.min(1, W.s.landBought), 1], show: { land: 1 }, r: { coins: 1000, gems: 2, xp: 40 } },
  { text: 'Reach 300 residents', icon: '👥', prog: () => [Math.min(300, pop()), 300], show: { build: 'home' }, r: { coins: 1200, xp: 40 } },
  build('police', { r: { coins: 1200, xp: 40 } }),
  build('market', { r: { coins: 1200, xp: 40 } }),
  { text: 'Sell something at the Trade Depot', icon: '💰', prog: () => [Math.min(1, st('sold')), 1], show: { find: 'market' }, r: { coins: 800, xp: 30 } },
  build('beachhut', { r: { coins: 1000, xp: 40 } }),
  { text: 'Raise happiness to 70%', icon: '😄', prog: () => [Math.min(70, W.derived ? W.derived.happy : 0), 70], show: { lens: 'happy' }, r: { coins: 1500, gems: 2, xp: 50 } },
  build('clinic', { r: { coins: 1500, xp: 50 } }),
  { text: 'Upgrade a home to level 4', icon: '🏢', prog: () => [Math.min(4, maxHome()), 4], show: { find: 'home' }, r: { coins: 2000, xp: 60 } },
  build('court', { r: { coins: 2000, xp: 60 } }),
  { text: 'Reach 1,000 residents', icon: '👥', prog: () => [Math.min(1000, pop()), 1000], show: { build: 'home' }, r: { coins: 3000, gems: 3, xp: 80 } },
  build('library', { r: { coins: 2500, xp: 70 } }),
  build('cinema', { r: { coins: 3500, xp: 80 } }),
  { text: 'Upgrade a factory', icon: '🏭', prog: () => [W.s.b.some(b => b.t === 'factory' && b.lvl >= 2) ? 1 : 0, 1], show: { find: 'factory' }, r: { coins: 3000, xp: 80 } },
  { text: 'Reach 2,500 residents', icon: '👥', prog: () => [Math.min(2500, pop()), 2500], show: { build: 'home' }, r: { coins: 6000, gems: 4, xp: 120 } },
  build('arena', { r: { coins: 8000, gems: 5, xp: 150 } }),
  build('lighthouse', { r: { coins: 6000, xp: 120 } }),
  { text: 'Grow a home into a Skyscraper', icon: '🌆', prog: () => [Math.min(HOME_MAX, maxHome()), HOME_MAX], show: { find: 'home' }, r: { coins: 10000, gems: 5, xp: 200 } },
  build('university', { r: { coins: 12000, gems: 5, xp: 200 } }),
  { text: 'Reach 10,000 residents', icon: '🏙️', prog: () => [Math.min(10000, pop()), 10000], show: { build: 'home' }, r: { coins: 25000, gems: 10, xp: 400 } },
];
export function quest() {
  const s = W.s; if (!s.q) s.q = 0;
  if (!tutDone() || s.q >= QUESTS.length) return null;
  const q = QUESTS[s.q], [a, b] = q.prog();
  /* a quest whose building can't be built yet waits for its level */
  const t = q.show && q.show.build, lvl = t ? BUILD[t].lvl : 0;
  return { q, a, b, done: a >= b, wait: lvl > s.level ? lvl : 0 };
}
export function claimQuest() {
  const c = quest(); if (!c || !c.done) return false;
  give(c.q.r); W.s.q++; save(); return c.q.r;
}
function give(r) { const s = W.s; if (r.coins) s.coins += r.coins; if (r.gems) s.gems += r.gems; if (r.xp) addXP(r.xp); if (r.cap) s.cap += r.cap; }
const rewardHTML = r => [r.coins ? `${UI.ic('🪙', 14)}${UI.fmt(r.coins)}` : '', r.gems ? `${UI.ic('💎', 14)}${r.gems}` : '', r.xp ? `${UI.ic('⭐', 14)}${r.xp}` : '', r.cap ? `${UI.ic('📦', 14)}+${r.cap} storage` : ''].filter(Boolean).join(' ');

/* ---------- milestones ---------- */
export const MILESTONES = [
  { name: 'Hamlet', pop: 0 },
  { name: 'Village', pop: 150, head: 'Hamlet grows into a village! Locals say the new homes “smell like fresh paint”.', a: { coins: 3000 }, b: { cap: 20 } },
  { name: 'Town', pop: 600, head: 'It’s official: we’re a town! Mayor cuts a ribbon, then a cake.', a: { gems: 8 }, b: { coins: 8000 } },
  { name: 'City', pop: 2000, head: 'CITY STATUS! Crowds cheer as the welcome sign gets a new word.', a: { coins: 20000 }, b: { gems: 10 } },
  { name: 'Big City', pop: 6000, head: 'Big city, bright lights: night-time skyline wows visitors.', a: { cap: 40 }, b: { gems: 15 } },
  { name: 'Metropolis', pop: 15000, head: 'Metropolis! Economists baffled by city’s love of donuts.', a: { coins: 60000 }, b: { cap: 60 } },
  { name: 'Megacity', pop: 40000, head: 'MEGACITY. The Pocket Post runs out of exclamation marks!!!', a: { gems: 40 }, b: { coins: 200000 } },
];
export const milestone = () => { let k = 0; MILESTONES.forEach((m, i) => { if (pop() >= m.pop) k = i; }); return k; };
function checkMilestone() {
  const s = W.s; if (s.ms == null) s.ms = milestone();
  const k = milestone();
  if (k > s.ms && $('#modal').hidden) {
    s.ms++; save();
    const m = MILESTONES[s.ms];
    news(m.head, '🎉', true);
    confetti(); fireworks(14); sfx('fanfare'); haptic(30);
    UI.modalHTML(`<div class="paper"><div class="mast">THE POCKET POST</div><h2>${m.name.toUpperCase()}!</h2><p>${m.head}</p></div>
      <h3 class="center">Pick a reward</h3><div class="pick"><button class="btn big" data-a="mspick" data-v="a">${rewardHTML(m.a)}</button><button class="btn big" data-a="mspick" data-v="b">${rewardHTML(m.b)}</button></div>`, 'stay');
    UI.ACT.mspick = v => { give(m[v]); save(); UI.closeModal(); sfx('collect'); UI.toast(`${UI.ic('🎁', 16)} ${rewardHTML(m[v])}`); };
  }
}

/* ---------- daily tasks and the daily gift ---------- */
const dayKey = (t = now()) => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const POOL = [
  { k: 'taxN', text: n => `Collect taxes ${n} times`, n: [3, 5], icon: '🏛️' },
  { k: 'upgrades', text: n => `Upgrade ${n} homes`, n: [2, 4], icon: '⬆️' },
  { k: 'orders', text: n => `Deliver ${n} truck orders`, n: [2, 3], icon: '🚚' },
  { k: 'made', text: n => `Collect ${n} goods`, n: [10, 20], icon: '🏭' },
  { k: 'built', text: n => `Build ${n} things`, n: [2, 4], icon: '🏗️' },
  { k: 'sold', text: n => `Sell ${n} times at the Trade Depot`, n: [1, 2], icon: '💰', lvl: 5 },
  { k: 'helped', text: n => `Help ${n} homes in trouble`, n: [1, 2], icon: '🚨', lvl: 4 },
  { k: 'people', text: n => `Chat with ${n} citizens`, n: [2, 3], icon: '💬' },
];
export function dailies() {
  const s = W.s, d = dayKey();
  if (!s.daily || s.daily.day !== d) {
    let seed = d; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pool = POOL.filter(p => !p.lvl || s.level >= p.lvl).sort(() => r() - 0.5).slice(0, 3);
    s.daily = { day: d, tasks: pool.map(p => { const n = p.n[0] + Math.floor(r() * (p.n[1] - p.n[0] + 1)); return { k: p.k, n, base: st(p.k), got: false }; }) };
    save();
  }
  return s.daily.tasks.map(t => { const p = POOL.find(x => x.k === t.k); return { ...t, text: p.text(t.n), icon: p.icon, cur: Math.min(t.n, st(t.k) - t.base), r: { coins: 150 + W.s.level * 40, xp: 10 + W.s.level * 2 } }; });
}
export function claimDaily(i) {
  const t = dailies()[i]; if (!t || t.got || t.cur < t.n) return false;
  W.s.daily.tasks[i].got = true; give(t.r);
  if (W.s.daily.tasks.every(x => x.got)) { W.s.gems += 2; UI.toast(`${UI.ic('💎', 16)} All three done! +2 gems`); }
  save(); return t.r;
}
const GIFTS = [{ coins: 300 }, { coins: 500 }, { gems: 1 }, { coins: 900 }, { gems: 2 }, { coins: 1500 }, { gems: 5 }];
export function gift() {
  const s = W.s, d = dayKey(), y = dayKey(now() - 86400000);
  const streak = s.gift && (s.gift.day === y || s.gift.day === d) ? s.gift.streak : 0;
  return { ready: !s.gift || s.gift.day !== d, streak: s.gift && s.gift.day === d ? s.gift.streak : streak, next: s.gift && s.gift.day === d ? null : streak % 7 };
}
export function claimGift() {
  const g = gift(); if (!g.ready) return false;
  const r = GIFTS[g.next]; give(r); W.s.gift = { day: dayKey(), streak: g.streak + 1 }; save(); return r;
}

/* ---------- achievements ---------- */
const ACH = [
  ['pop1', '👥', 'First Hundred', 'Reach 100 residents', () => pop() >= 100, 1], ['pop2', '👥', 'Busy Streets', 'Reach 1,000 residents', () => pop() >= 1000, 2], ['pop3', '🏙️', 'Big Smoke', 'Reach 10,000 residents', () => pop() >= 10000, 5],
  ['up1', '⬆️', 'Handy', 'Upgrade 10 homes', () => st('upgrades') >= 10, 1], ['up2', '⬆️', 'Renovator', 'Upgrade 50 homes', () => st('upgrades') >= 50, 3], ['up3', '🏗️', 'Master Builder', 'Upgrade 200 homes', () => st('upgrades') >= 200, 5],
  ['ord1', '🚚', 'Delivery!', 'Deliver 10 orders', () => st('orders') >= 10, 1], ['ord2', '🚚', 'Logistics', 'Deliver 50 orders', () => st('orders') >= 50, 3], ['ord3', '🚛', 'Freight King', 'Deliver 200 orders', () => st('orders') >= 200, 5],
  ['made1', '🏭', 'Production Line', 'Collect 50 goods', () => st('made') >= 50, 1], ['made2', '🏭', 'Industrious', 'Collect 500 goods', () => st('made') >= 500, 3], ['made3', '⚙️', 'Powerhouse', 'Collect 2,000 goods', () => st('made') >= 2000, 5],
  ['earn1', '🪙', 'Pocket Money', 'Earn 10,000 coins', () => st('earned') >= 10000, 1], ['earn2', '💰', 'Well Off', 'Earn 100,000 coins', () => st('earned') >= 100000, 3], ['earn3', '🏦', 'City Bank', 'Earn 1,000,000 coins', () => st('earned') >= 1e6, 5],
  ['land1', '🏷️', 'Room to Grow', 'Buy a block of land', () => W.s.landBought >= 1, 1], ['land2', '🗺️', 'Expansion', 'Buy 6 blocks of land', () => W.s.landBought >= 6, 3],
  ['help1', '🚨', 'First Responder', 'Help 5 homes in trouble', () => st('helped') >= 5, 1], ['help2', '🚒', 'Hero of the Town', 'Help 25 homes in trouble', () => st('helped') >= 25, 3],
  ['lvl10', '⭐', 'Rising Star', 'Reach level 10', () => W.s.level >= 10, 2], ['lvl20', '🌟', 'Legend', 'Reach level 20', () => W.s.level >= 20, 5],
  ['sky', '🌆', 'Skyline', 'Grow a Skyscraper', () => maxHome() >= HOME_MAX, 3], ['arena', '🏀', 'Home Court', 'Build the Pocket Arena', () => has('arena'), 3],
  ['happy', '😄', 'Happy Place', 'Reach 85% happiness with 500+ residents', () => pop() >= 500 && W.derived.happy >= 85, 3],
  ['people', '💬', 'Good Listener', 'Chat with 20 citizens', () => st('people') >= 20, 1],
];
export function achievements() { return ACH.map(([id, icon, name, text, test, gems]) => ({ id, icon, name, text, gems, got: !!W.s.ach[id], ready: !W.s.ach[id] && test() })); }
function checkAch() {
  for (const a of achievements()) if (a.ready && !W.s.ach[a.id + '_n']) { W.s.ach[a.id + '_n'] = 1; UI.toast(`${UI.ic('🏆', 18)} Achievement: <b>${a.name}</b>! Claim it in Goals.`); sfx('bell'); save(); }
}
export function claimAch(id) { const a = achievements().find(x => x.id === id); if (!a || !a.ready) return false; W.s.ach[id] = now(); W.s.gems += a.gems; save(); return a.gems; }

/* ---------- the Pocket Post ---------- */
export function news(text, icon = '📰', quiet = false) {
  const s = W.s; s.news = s.news || [];
  s.news.unshift({ t: now(), text, icon }); if (s.news.length > 30) s.news.length = 30;
  s.newsUnread = (s.newsUnread || 0) + 1;
  save(); goalCard();
  if (!quiet && $('#modal').hidden) UI.toast(`${UI.ic('📰', 16)}<span><b>Pocket Post:</b> ${text}</span>`, 'news');
}
const FLAVOR = [
  () => pop() > 50 && 'Survey: residents rate the morning commute “basically fine”.',
  () => W.s.b.some(b => b.t === 'court') && 'Pickup game at the court goes to triple overtime. Nobody remembers the score.',
  () => W.s.b.some(b => b.t === 'park') && 'Bench in the park voted “best place to eat a sandwich”.',
  () => W.s.b.some(b => b.t === 'factory') && 'Factory workers say metal “never goes out of style”.',
  () => W.s.b.some(b => b.t === 'donut') && 'Donut shop line reaches record length. Again.',
  () => W.derived && W.derived.happy >= 70 && 'Happiness poll: city smiling more than ever.',
  () => W.derived && W.derived.happy < 40 && pop() > 30 && 'Grumbling on Main Street: residents want parks and services.',
  () => W.derived && W.derived.issues.power && 'Lights flicker across town. Residents ask for more power.',
  () => W.s.b.some(b => b.t === 'arena') && 'Pocket Arena sells out again. Hot dogs “mostly gone by halftime”.',
  () => W.s.b.some(b => b.t === 'cinema') && 'Tonight at the cinema: a double feature about a very determined pigeon.',
  () => W.s.b.some(b => b.t === 'lighthouse') && 'Lighthouse keeper reports zero shipwrecks and one confused seagull.',
  () => W.s.b.some(b => b.t === 'library') && 'Library’s most borrowed book: “How to Build a City in Your Pocket”.',
  () => 'Weather: mostly pixels, with a chance of sunshine.',
  () => W.s.b.some(b => b.t === 'beachhut') && 'Beach day! Lifeguard reports “lots of sunscreen, very little drama”.',
];
let flavorT = 0;

/* ---------- what happened while you were away ---------- */
export function welcomeBack(away) {
  const s = W.s, D = W.derived;
  const ready = s.b.reduce((a, b) => a + readyOf(b).length, 0);
  const tax = Math.floor(s.tax);
  if (away < 5 * 60000 || (!ready && tax < 20)) return;
  const h = Math.floor(away / 3600000), m = Math.round(away % 3600000 / 60000);
  UI.modalHTML(`<div class="wb">${UI.ic('☀️', 48)}<h2>Welcome back, Mayor!</h2><p>You were away ${h ? h + 'h ' : ''}${m}m. While you were gone:</p>
    <div class="list">${tax ? `<div class="li">${UI.ic('🏛️', 16)}<span>Taxes waiting at City Hall</span><b>${UI.ic('🪙', 14)}${UI.fmt(tax)}</b></div>` : ''}${ready ? `<div class="li">${UI.ic('📦', 16)}<span>Goods ready to collect</span><b>${ready}</b></div>` : ''}<div class="li">${UI.ic('👥', 16)}<span>Residents</span><b>${UI.fmt(D.pop)}</b></div></div>
    <button class="btn green big" data-a="wbgo">${UI.ic('✨', 16)} Collect everything</button></div>`);
  UI.ACT.wbgo = () => {
    let c = collectTax(), n = 0;
    for (const b of s.b) if (readyOf(b).length) n += collect(b);
    UI.closeModal(); sfx('collect'); haptic(20);
    const hall = s.b.find(b => b.t === 'cityhall');
    if (c) H.celebrate(hall, '+' + UI.fmt(c), null, ['🪙', 'coins', 8]);
    if (n) setTimeout(() => H.celebrate(s.b.find(b => b.t === 'storage'), '+' + n, null, ['📦', 'item', Math.min(8, n)]), 300);
    if (stored() >= s.cap) UI.toast('Storage is full! Some goods are still waiting.', 'bad');
  };
}

/* ---------- the goal card (left, under the counters) and the Goals sheet ---------- */
export function goalCard() {
  const el = $('#goal'); if (!el || !W.s) return;
  if (!tutDone()) { el.hidden = true; return; }
  const c = quest(), d = dailies(), dn = d.filter(t => t.cur >= t.n && !t.got).length, an = achievements().filter(a => a.ready).length, g = gift().ready;
  const badge = (c && c.done ? 1 : 0) + dn + an + (g ? 1 : 0);
  const line = c ? (c.wait ? `${UI.ic('🔒', 14)} Next goal at level ${c.wait}` : `${UI.ic(c.q.icon, 16)}<span>${c.q.text}</span><b>${c.done ? '✓' : `${UI.fmt(c.a)}/${UI.fmt(c.b)}`}</b>`) : `${UI.ic('🏆', 16)}<span>All goals done!</span>`;
  const html = `<i class="gi">${UI.ic('🎯', 18)}${badge ? `<em>${badge}</em>` : ''}</i><div class="gl ${c && c.done ? 'done' : ''}">${line}</div>${W.s.newsUnread ? `<i class="np">${UI.ic('📰', 16)}<em>${W.s.newsUnread}</em></i>` : ''}`;
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  el.hidden = false;
}
export function openGoals(tab = 'goals') {
  UI.openSheet('goals', () => {
    const c = quest(), d = dailies(), g = gift(), ach = achievements();
    const tabs = [['goals', '🎯', 'Goals'], ['daily', '📅', 'Daily'], ['ach', '🏆', 'Awards'], ['news', '📰', 'News']].map(([k, e, n]) => `<button class="tab ${tab === k ? 'on' : ''}" data-a="gtab" data-v="${k}">${UI.ic(e, 18)}<span>${n}</span>${k === 'news' && W.s.newsUnread ? '<em></em>' : ''}</button>`).join('');
    let body = '';
    if (tab === 'goals') {
      const m = milestone(), M = MILESTONES[m], N = MILESTONES[m + 1];
      body = c ? `<div class="quest ${c.done ? 'done' : ''}">${UI.ic(c.q.icon, 40)}<div><b>${c.q.text}</b><div class="bar"><u style="width:${Math.min(100, c.a / c.b * 100)}%"></u></div><small>${UI.fmt(c.a)} / ${UI.fmt(c.b)} · Reward ${rewardHTML(c.q.r)}</small></div></div>
        <div class="row">${c.done ? `<button class="btn green big" data-a="qclaim">${UI.ic('🎁', 16)} Claim</button>` : c.wait ? `<p class="hint">${UI.ic('🔒', 14)} Unlocks at level ${c.wait}.</p>` : `<button class="btn" data-a="qshow">${UI.ic('👉', 16)} Show me</button>`}</div>
        <p class="hint">Goal ${W.s.q + 1} of ${QUESTS.length}</p>` : `<p class="hint good">${UI.ic('🏆', 16)} Every goal done. You’re a legend, Mayor.</p>`;
      body += `<h3>${UI.ic('🏙️', 16)} ${M.name}${N ? ` → ${N.name}` : ''}</h3>${N ? `<div class="bar"><u style="width:${Math.min(100, (pop() - M.pop) / (N.pop - M.pop) * 100)}%"></u></div><small>${UI.fmt(pop())} / ${UI.fmt(N.pop)} residents</small>` : '<small>The biggest there is.</small>'}`;
    } else if (tab === 'daily') {
      body = `<div class="gift ${g.ready ? 'ready' : ''}">${GIFTS.map((r, k) => `<div class="gd ${k < (g.ready ? g.next : g.streak % 7 || (g.streak ? 7 : 0)) ? 'got' : ''} ${g.ready && k === g.next ? 'now' : ''}">${UI.ic(r.gems ? '💎' : '🪙', 18)}<small>${r.gems || UI.fmt(r.coins)}</small><i>Day ${k + 1}</i></div>`).join('')}</div>
        ${g.ready ? `<button class="btn green big" data-a="gift">${UI.ic('🎁', 16)} Open today’s gift</button>` : `<p class="hint">${UI.ic('✅', 14)} Gift opened. Come back tomorrow to keep your streak (${g.streak} day${g.streak === 1 ? '' : 's'}).</p>`}
        <h3>Today’s tasks <small>finish all three for ${UI.ic('💎', 12)}2</small></h3>
        ${d.map((t, i) => `<div class="task ${t.got ? 'got' : ''}">${UI.ic(t.icon, 24)}<div><b>${t.text}</b><div class="bar"><u style="width:${t.cur / t.n * 100}%"></u></div><small>${t.cur}/${t.n} · ${rewardHTML(t.r)}</small></div>${t.got ? UI.ic('✅', 20) : t.cur >= t.n ? `<button class="btn green" data-a="dclaim" data-v="${i}">Claim</button>` : ''}</div>`).join('')}`;
    } else if (tab === 'ach') {
      body = `<div class="achs">${ach.sort((a, b) => (b.ready - a.ready) || (a.got - b.got)).map(a => `<div class="ach ${a.got ? 'got' : ''} ${a.ready ? 'ready' : ''}">${UI.ic(a.icon, 26)}<div><b>${a.name}</b><small>${a.text}</small></div>${a.ready ? `<button class="btn green" data-a="aclaim" data-v="${a.id}">${UI.ic('💎', 12)}${a.gems}</button>` : a.got ? UI.ic('🏆', 20) : `<small class="g">${UI.ic('💎', 12)}${a.gems}</small>`}</div>`).join('')}</div>`;
    } else {
      W.s.newsUnread = 0; goalCard();
      const list = W.s.news || [];
      body = `<div class="paper"><div class="mast">THE POCKET POST</div>${list.length ? list.map(n => `<div class="nw">${UI.ic(n.icon, 18)}<p>${n.text}<small>${ago(n.t)}</small></p></div>`).join('') : '<p class="hint">No news yet. Build something newsworthy!</p>'}</div>`;
    }
    return `<div class="bh"><div><h2>${UI.ic('🎯', 22)} Goals</h2></div></div><div class="tabs">${tabs}</div><div class="body">${body}</div>`;
  }, { cls: 'goals' });
  UI.ACT.gtab = v => openGoals(v);
  UI.ACT.qclaim = () => { const r = claimQuest(); if (r) { sfx('upgrade'); haptic(15); confetti(60); UI.toast(`${UI.ic('🎯', 16)} Goal complete! ${rewardHTML(r)}`); goalCard(); } };
  UI.ACT.qshow = () => { const c = quest(); if (c) showMe(c.q.show); };
  UI.ACT.gift = () => { const r = claimGift(); if (r) { sfx('fanfare'); haptic(20); confetti(80); UI.toast(`${UI.ic('🎁', 16)} ${rewardHTML(r)}`); goalCard(); } };
  UI.ACT.dclaim = v => { const r = claimDaily(+v); if (r) { sfx('collect'); UI.toast(`${UI.ic('📅', 16)} ${rewardHTML(r)}`); goalCard(); } };
  UI.ACT.aclaim = v => { const g = claimAch(v); if (g) { sfx('fanfare'); confetti(60); UI.toast(`${UI.ic('🏆', 16)} +${g} gems`); goalCard(); } };
}
const ago = t => { const m = Math.round((now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
/* point the player at the thing to do */
function showMe(sh) {
  UI.closeSheet();
  if (sh.build) { UI.openBuild(BUILD[sh.build].cat, sh.build); return; }
  if (sh.orders) { UI.openOrders(); return; }
  if (sh.lens) { UI.openLens(sh.lens); return; }
  if (sh.land) { const b = W.s.b.find(x => x.t === 'cityhall'); H.focus(b.i - 6, b.j - 6); UI.toast(`${UI.ic('🏷️', 16)} Tap a 🏷️ tag on the land around your city.`); return; }
  if (sh.find) {
    const list = W.s.b.filter(b => b.t === sh.find);
    if (!list.length) { UI.openBuild(BUILD[sh.find].cat, sh.find); return; }
    const b = sh.find === 'home' ? list.sort((a, b) => b.lvl - a.lvl)[0] : list[0];
    H.focus(b.i + 1, b.j + 1); setTimeout(() => UI.openBuilding(b), 520);
  }
}

/* ---------- wiring ---------- */
export function initGoals(handlers) {
  H = handlers;
  const s = W.s; s.stats = s.stats || {};
  $('#goal').addEventListener('click', e => { sfx('tap'); openGoals(e.target.closest('.np') ? 'news' : 'goals'); });
  W.listeners.add((type, d) => {
    if (type === 'built' && BUILD[d.t].lvl >= 5 && BUILD[d.t].cat !== 'home') news(`New in town: ${BUILD[d.t].name}! ${BUILD[d.t].desc}`, '🏗️');
    if (type === 'levelup') news(`Mayor reaches level ${d.level}. New buildings on the way!`, '⭐');
    if (type === 'resolved') news('Help arrived in time. Residents are back home and grateful.', '🚨');
    if (type === 'upgraded' && d.b.lvl === HOME_MAX) news('A new skyscraper tops out over the city!', '🌆');
  });
  setInterval(() => {
    checkMilestone(); checkAch(); goalCard();
    if (now() - flavorT > 240000) { flavorT = now(); const opts = FLAVOR.map(f => f()).filter(Boolean); if (opts.length && Math.random() < 0.7) news(opts[Math.floor(Math.random() * opts.length)]); }
  }, 1000);
  flavorT = now();
  goalCard();
}
