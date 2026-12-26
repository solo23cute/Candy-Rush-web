/* Candy Rush — Web Edition engine.
   A fresh HTML/JS runner in the Puffle Rush web-engine pattern (single-page
   screens + canvas pseudo-3D road), with Candy Rush's own identity and its
   real catalog data (src/data.js, converted from the Android Kotlin catalog).
   Progress rules mirror the Android runners' high-score safety: finishing a
   level always records the score and unlocks the next level; a crash still
   banks the coins and best score you earned. Nothing ever re-locks. */
'use strict';
const D = window.CANDY_DATA;
const $ = s => document.querySelector(s);

/* ---------------- save ---------------- */
const SAVE_KEY = 'candyRushWebSaveV1';
const firstSkin = D.skins[0].id;
let save;
function loadSave() {
  try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || null; } catch (e) { save = null; }
  if (!save || typeof save.coins !== 'number') {
    save = { coins: 0, unlocked: 0, completed: {}, best: {},
             petsOwned: ['pet_puffle'], pet: 'pet_puffle',
             trailsOwned: ['none'], trail: 'none',
             skinsOwned: [firstSkin], skin: firstSkin };
  }
  return save;
}
function storeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
loadSave();

const petById = id => D.pets.find(p => p.id === id) || D.pets[0];
const trailById = id => D.trails.find(t => t.id === id) || D.trails[0];
const skinById = id => D.skins.find(s => s.id === id) || D.skins[0];

/* ---------------- navigation ---------------- */
function show(name) {
  document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
  $('#screen-' + name).classList.add('active');
  if (name === 'title') $('#title-coins').textContent = save.coins;
  if (name === 'levels') { $('#levels-coins').textContent = save.coins; renderLevels(); }
  if (name === 'shop') { $('#shop-coins').textContent = save.coins; renderShop(); }
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', () => show(b.dataset.nav)));
$('#btn-play').addEventListener('click', () => show('levels'));
$('#btn-collection').addEventListener('click', () => show('shop'));
$('#btn-how').addEventListener('click', () => show('how'));

/* ---------------- brick-drop title ---------------- */
(function buildTitle() {
  const palette = ['#ff5c8a', '#ffb02e', '#38bdf8', '#8b5cf6', '#5ce07a', '#ff7ac2', '#ffd93d'];
  const host = $('#brick-title');
  ['CANDY', 'RUSH'].forEach((word, wi) => {
    const w = document.createElement('span'); w.className = 'word';
    [...word].forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'brick'; s.textContent = ch;
      const n = wi * 5 + i;
      s.style.setProperty('--c', palette[n % palette.length]);
      s.style.setProperty('--r', ((n * 37) % 9 - 4) + 'deg');
      s.style.animationDelay = (n * 0.09) + 's';
      w.appendChild(s);
    });
    host.appendChild(w);
  });
})();

/* ---------------- level select ---------------- */
const FAM_NAMES = { classic: 'Candy Classics', picture: 'Picture Worlds', rainbow: 'Rainbow Levels',
  bonus: 'Bonus Stages', newsets: 'New Sets', halloween: 'Halloween', christmas: 'Christmas',
  festival: 'Festivals', exploration: 'Exploration', weather: 'Weather Worlds', expansion: 'Expansion',
  design: 'Design Worlds', food: 'Food Worlds', crystal: 'Crystal Worlds', space: 'Space Candy',
  kingdom: 'Candy Kingdom Routes', puffle: 'Puffle Worlds', alien: 'Alien Stages' };
const PAGE_SIZE = 48;
let levelPage = 0;
(function initLevelFilters() {
  const famSel = $('#level-family');
  [...new Set(D.levels.map(l => l.fam))].sort().forEach(f => {
    const o = document.createElement('option'); o.value = f; o.textContent = FAM_NAMES[f] || f; famSel.appendChild(o);
  });
  const thSel = $('#level-theme');
  D.themes.forEach((t, i) => {
    const o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '. ' + t.name; thSel.appendChild(o);
  });
  ['level-search', 'level-family', 'level-theme'].forEach(id =>
    $('#' + id).addEventListener('input', () => { levelPage = 0; renderLevels(); }));
  $('#page-prev').addEventListener('click', () => { levelPage--; renderLevels(); });
  $('#page-next').addEventListener('click', () => { levelPage++; renderLevels(); });
})();
function filteredLevels() {
  const q = $('#level-search').value.trim().toLowerCase();
  const fam = $('#level-family').value, th = $('#level-theme').value;
  return D.levels.map((l, i) => ({ l, i })).filter(({ l }) => {
    if (fam && l.fam !== fam) return false;
    if (th !== '' && l.theme !== +th) return false;
    if (q && !(l.name.toLowerCase().includes(q) || D.themes[l.theme].name.toLowerCase().includes(q))) return false;
    return true;
  });
}
function chips(theme) {
  return '<span class="chips">' + [theme.grass, theme.sponge, theme.hurdle, theme.rail]
    .map(c => `<i style="background:${c}"></i>`).join('') + '</span>';
}
function renderLevels() {
  const all = filteredLevels();
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  levelPage = Math.min(Math.max(0, levelPage), pages - 1);
  const slice = all.slice(levelPage * PAGE_SIZE, (levelPage + 1) * PAGE_SIZE);
  const grid = $('#level-grid');
  grid.innerHTML = '';
  slice.forEach(({ l, i }) => {
    const t = D.themes[l.theme];
    const locked = i > save.unlocked;
    const stars = save.completed[i] || 0;
    const b = document.createElement('button');
    b.className = 'level-card'; b.disabled = locked;
    b.innerHTML = `<div class="lv-num">LEVEL ${i + 1}${l.rainbow ? ' · 🌈' : ''}</div>
      <div class="lv-name">${locked ? '🔒 ' : ''}${l.name}</div>
      <div class="lv-theme">${chips(t)} ${t.name}</div>
      <div class="lv-meta">${stars ? '⭐'.repeat(stars) : (locked ? 'Complete the level before to unlock' : 'Not completed yet')}${save.best[i] ? ' · Best ' + save.best[i].toLocaleString() : ''}</div>`;
    b.addEventListener('click', () => startLevel(i));
    grid.appendChild(b);
  });
  if (!slice.length) grid.innerHTML = '<p style="font-weight:700;padding:12px">No levels match that search.</p>';
  $('#page-info').textContent = `Page ${levelPage + 1} of ${pages} · ${all.length} levels`;
  $('#page-prev').disabled = levelPage <= 0;
  $('#page-next').disabled = levelPage >= pages - 1;
}

/* ---------------- shop / collection ---------------- */
let shopTab = 'pets', shopPage = 0;
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  shopTab = t.dataset.tab; shopPage = 0;
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
  renderShop();
}));
['pet-search', 'pet-family', 'pet-tier'].forEach(id =>
  $('#' + id).addEventListener('input', () => { shopPage = 0; renderShop(); }));
$('#shop-prev').addEventListener('click', () => { shopPage--; renderShop(); });
$('#shop-next').addEventListener('click', () => { shopPage++; renderShop(); });
(function initPetFilters() {
  const fam = $('#pet-family'), tier = $('#pet-tier');
  [...new Set(D.pets.map(p => p.family).filter(Boolean))].sort().forEach(f => {
    const o = document.createElement('option'); o.value = f; o.textContent = f; fam.appendChild(o);
  });
  const order = ['Common', 'Uncommon', 'Rare', 'Super Rare', 'Epic', 'Legendary', 'Mythical', 'Celestial', 'Divine', 'Secret', 'Ultimate', 'Transcendent'];
  [...new Set(D.pets.map(p => p.tier).filter(Boolean))]
    .sort((a, b) => order.indexOf(a) - order.indexOf(b)).forEach(t => {
      const o = document.createElement('option'); o.value = t; o.textContent = t; tier.appendChild(o);
    });
  $('#pet-count').textContent = D.pets.length;
  $('#trail-count').textContent = D.trails.length;
  $('#skin-count').textContent = D.skins.length;
})();
function drawCritter(cv, color, accent, body) {
  const g = cv.getContext('2d'); const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2 + 6, r = W * 0.3;
  g.clearRect(0, 0, W, H);
  // ears / tufts by body kind (simplified silhouettes)
  g.fillStyle = accent;
  if (body === 'DRAGON' || body === 'GOLEM' || body === 'CRYSTAL') {
    g.beginPath(); g.moveTo(cx - r * .6, cy - r * .7); g.lineTo(cx - r * .25, cy - r * 1.35); g.lineTo(cx, cy - r * .7);
    g.moveTo(cx + r * .6, cy - r * .7); g.lineTo(cx + r * .25, cy - r * 1.35); g.lineTo(cx, cy - r * .7); g.fill();
  } else if (body === 'UNICORN' || body === 'ALIEN') {
    g.beginPath(); g.moveTo(cx - 4, cy - r * .8); g.lineTo(cx, cy - r * 1.5); g.lineTo(cx + 4, cy - r * .8); g.fill();
    if (body === 'ALIEN') { g.beginPath(); g.arc(cx, cy - r * 1.5, 5, 0, 7); g.fill(); }
  } else if (body === 'BEE' || body === 'BUTTERFLY' || body === 'PHOENIX' || body === 'JELLYFISH') {
    g.globalAlpha = .75;
    g.beginPath(); g.ellipse(cx - r * .95, cy - r * .45, r * .45, r * .26, -.6, 0, 7); g.fill();
    g.beginPath(); g.ellipse(cx + r * .95, cy - r * .45, r * .45, r * .26, .6, 0, 7); g.fill();
    g.globalAlpha = 1;
  } else {
    g.beginPath(); g.arc(cx - r * .68, cy - r * .62, r * .3, 0, 7); g.fill();
    g.beginPath(); g.arc(cx + r * .68, cy - r * .62, r * .3, 0, 7); g.fill();
  }
  const grad = g.createRadialGradient(cx - r * .35, cy - r * .4, r * .2, cx, cy, r * 1.15);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(.25, color); grad.addColorStop(1, color);
  g.fillStyle = grad;
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.beginPath(); g.ellipse(cx, cy + r * .38, r * .52, r * .36, 0, 0, 7); g.fill();
  g.fillStyle = '#38222e';
  g.beginPath(); g.arc(cx - r * .34, cy - r * .08, r * .11, 0, 7); g.fill();
  g.beginPath(); g.arc(cx + r * .34, cy - r * .08, r * .11, 0, 7); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(cx - r * .3, cy - r * .13, r * .045, 0, 7); g.fill();
  g.beginPath(); g.arc(cx + r * .38, cy - r * .13, r * .045, 0, 7); g.fill();
  g.strokeStyle = '#38222e'; g.lineWidth = 2; g.beginPath();
  g.arc(cx, cy + r * .18, r * .22, .15 * Math.PI, .85 * Math.PI); g.stroke();
  g.fillStyle = 'rgba(255,120,160,.5)';
  g.beginPath(); g.arc(cx - r * .58, cy + r * .18, r * .14, 0, 7); g.fill();
  g.beginPath(); g.arc(cx + r * .58, cy + r * .18, r * .14, 0, 7); g.fill();
}
function buyEquip(kind, id, price, ownedList, equipKey) {
  if (!save[ownedList].includes(id)) {
    if (save.coins < price) return;
    save.coins -= price; save[ownedList].push(id);
  }
  save[equipKey] = id;
  storeSave(); $('#shop-coins').textContent = save.coins;
  renderShop();
}
function shopButton(kind, item, ownedList, equipKey) {
  const owned = save[ownedList].includes(item.id);
  const equipped = save[equipKey] === item.id;
  const b = document.createElement('button');
  b.className = 'btn btn-small ' + (equipped ? 'btn-gold' : owned ? 'btn-purple' : 'btn-pink');
  b.textContent = equipped ? '✔ Equipped' : owned ? 'Equip' : `Buy · 🪙 ${item.price}`;
  b.disabled = equipped || (!owned && save.coins < item.price);
  b.addEventListener('click', () => buyEquip(kind, item.id, item.price, ownedList, equipKey));
  return b;
}
function renderShop() {
  const grid = $('#shop-grid');
  grid.innerHTML = '';
  $('#pet-filters').style.display = shopTab === 'pets' ? 'flex' : 'none';
  let items = [], pagerNeeded = false;
  if (shopTab === 'pets') {
    const q = $('#pet-search').value.trim().toLowerCase();
    const fam = $('#pet-family').value, tier = $('#pet-tier').value;
    items = D.pets.filter(p =>
      (!fam || p.family === fam) && (!tier || p.tier === tier) &&
      (!q || p.name.toLowerCase().includes(q)));
    pagerNeeded = true;
  } else if (shopTab === 'trails') items = D.trails;
  else items = D.skins;
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  shopPage = Math.min(Math.max(0, shopPage), pages - 1);
  const slice = pagerNeeded ? items.slice(shopPage * PAGE_SIZE, (shopPage + 1) * PAGE_SIZE) : items;
  slice.forEach(item => {
    const card = document.createElement('div');
    card.className = 'shop-card';
    if (shopTab === 'pets') {
      if (save.pet === item.id) card.classList.add('equipped');
      card.innerHTML = `<div class="sc-name">${item.name}</div>
        <div class="sc-sub">${[item.family, item.tier].filter(Boolean).join(' · ') || 'Candy native'}</div>`;
      const cv = document.createElement('canvas'); cv.width = cv.height = 96;
      card.appendChild(cv); drawCritter(cv, item.color, item.accent, item.body);
      const ab = document.createElement('div'); ab.className = 'sc-ability'; ab.textContent = item.abilityLabel;
      card.appendChild(ab);
      card.appendChild(shopButton('pet', item, 'petsOwned', 'pet'));
    } else if (shopTab === 'trails') {
      if (save.trail === item.id) card.classList.add('equipped');
      const sw = item.colors.length
        ? `background: linear-gradient(90deg, ${item.colors.join(',')})` : 'background:#eee';
      card.innerHTML = `<div class="sc-name">${item.name}</div>
        <div class="sc-sub">${item.kind === 'NONE' ? 'No trail' : item.kind.replace('_', ' ').toLowerCase() + ' trail'}</div>
        <div class="trail-swatch" style="${sw}"></div>`;
      card.appendChild(shopButton('trail', item, 'trailsOwned', 'trail'));
    } else {
      if (save.skin === item.id) card.classList.add('equipped');
      card.innerHTML = `<div class="sc-name">${item.name}</div>
        <div class="sc-sub">Runner skin</div>
        <div class="skin-swatch" style="background:${item.color}"></div>`;
      card.appendChild(shopButton('skin', item, 'skinsOwned', 'skin'));
    }
    grid.appendChild(card);
  });
  if (!slice.length) grid.innerHTML = '<p style="font-weight:700;padding:12px">Nothing matches that search.</p>';
  $('#shop-pager').style.display = pagerNeeded ? 'flex' : 'none';
  $('#shop-page-info').textContent = `Page ${shopPage + 1} of ${pages} · ${items.length} pets`;
  $('#shop-prev').disabled = shopPage <= 0;
  $('#shop-next').disabled = shopPage >= pages - 1;
}

/* ---------------- runner engine ---------------- */
const cv = $('#game-canvas'), ctx = cv.getContext('2d');
const W = 960, H = 540, HORIZON = 218, VIS = 210; // visible depth (m)
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
let G = null; // active run state
function courseLength(idx) { return 460 + (idx % 45) * 14; }
function genCourse(idx) {
  const rnd = mulberry32((idx + 1) * 2654435761);
  const len = courseLength(idx);
  const ents = [];
  let z = 55;
  while (z < len - 30) {
    const roll = rnd();
    if (roll < 0.34) {            // hurdle row: 1–2 lanes blocked, always a way through
      const lanes = [-1, 0, 1].filter(() => rnd() < 0.55);
      if (!lanes.length) lanes.push([-1, 0, 1][Math.floor(rnd() * 3)]);
      if (lanes.length === 3) lanes.splice(Math.floor(rnd() * 3), 1);
      lanes.forEach(l => ents.push({ z, lane: l, type: 'hurdle' }));
      if (rnd() < 0.5) {          // spark arc over a blocked lane — grab it mid-jump
        const l = lanes[Math.floor(rnd() * lanes.length)];
        for (let k = 0; k < 3; k++) ents.push({ z: z - 3 + k * 3, lane: l, type: 'spark' });
      }
      z += 13 + rnd() * 9;
    } else if (roll < 0.62) {     // candy line
      const l = [-1, 0, 1][Math.floor(rnd() * 3)];
      const n = 4 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) ents.push({ z: z + k * 3.2, lane: l, type: 'candy' });
      z += n * 3.2 + 7 + rnd() * 7;
    } else if (roll < 0.78) {     // candy zigzag across lanes
      let l = [-1, 0, 1][Math.floor(rnd() * 3)];
      for (let k = 0; k < 6; k++) {
        ents.push({ z: z + k * 3.4, lane: l, type: 'candy' });
        if (rnd() < 0.6) l = Math.max(-1, Math.min(1, l + (rnd() < 0.5 ? -1 : 1)));
      }
      z += 27 + rnd() * 6;
    } else if (roll < 0.86) {     // ground sparks
      const l = [-1, 0, 1][Math.floor(rnd() * 3)];
      for (let k = 0; k < 3; k++) ents.push({ z: z + k * 3.4, lane: l, type: 'spark', ground: true });
      z += 16 + rnd() * 6;
    } else {                      // breather with a couple of candies
      const l = [-1, 0, 1][Math.floor(rnd() * 3)];
      ents.push({ z, lane: l, type: 'candy' }, { z: z + 3.4, lane: l, type: 'candy' });
      z += 12 + rnd() * 8;
    }
    if (rnd() < 0.055 && z < len - 60) {  // power-up pickup
      const kinds = ['magnet', 'shield', 'boost', 'sugar'];
      ents.push({ z: z + 4, lane: [-1, 0, 1][Math.floor(rnd() * 3)], type: 'power',
                  power: kinds[Math.floor(rnd() * kinds.length)] });
      z += 8;
    }
  }
  return { len, ents, totalCandy: ents.filter(e => e.type === 'candy').length };
}
function startLevel(idx) {
  const level = D.levels[idx], theme = D.themes[level.theme];
  const pet = petById(save.pet), skin = skinById(save.skin), trail = trailById(save.trail);
  const course = genCourse(idx);
  G = {
    idx, level, theme, pet, skin, trail, course,
    state: 'countdown', countT: 3.2, dist: 0, speed: 0,
    baseSpeed: 23 + Math.min(13, idx * 0.012),
    laneX: 0, targetLane: 0, jumpH: 0, vy: 0,
    score: 0, candies: 0, sparks: 0, coinsRun: 0,
    magnetT: 0, sugarT: 0, boostT: 0, shield: pet.ability === 'SHIELD_CHANCE' && Math.random() < 0.25,
    trailAcc: 0, parts: [], stamps: [], lastTs: 0, hudT: 0, finished: false,
  };
  $('#hud-level').textContent = `Level ${idx + 1} · ${level.name}`;
  $('#hud-theme').textContent = theme.name + (pet ? ` · 🐾 ${pet.name}` : '');
  $('#hud-coins').textContent = '🪙 0';
  $('#hud-score').textContent = '0';
  $('#power-banner').style.opacity = 0;
  show('game');
  requestAnimationFrame(loop);
}
function endRun(completedRun) {
  if (!G || G.finished) return;
  G.finished = true;
  const i = G.idx;
  const coinValue = G.pet.ability === 'COIN_BONUS' ? 2 : 1;
  const coinsEarned = G.candies * coinValue + Math.floor(G.sparks / 2);
  let finalScore = Math.round(G.score * (G.pet.ability === 'SCORE_BONUS' ? 1.1 : 1));
  save.coins += coinsEarned;
  save.best[i] = Math.max(save.best[i] || 0, finalScore);
  let stars = 0;
  if (completedRun) {
    const ratio = G.course.totalCandy ? G.candies / G.course.totalCandy : 1;
    stars = ratio >= 0.7 ? 3 : ratio >= 0.4 ? 2 : 1;
    save.completed[i] = Math.max(save.completed[i] || 0, stars);
    if (i + 1 < D.levels.length) save.unlocked = Math.max(save.unlocked, i + 1);
  }
  storeSave();
  $('#result-title').textContent = completedRun ? '🏁 Level Complete!' : '💥 Wipeout!';
  $('#result-stars').textContent = completedRun ? '⭐'.repeat(stars) + '☆'.repeat(3 - stars) : 'Keep rolling — your coins and best score were saved!';
  $('#result-score').textContent = finalScore.toLocaleString();
  $('#result-best').textContent = save.best[i].toLocaleString();
  $('#result-candies').textContent = G.candies;
  $('#result-coins').textContent = coinsEarned;
  $('#result-dist').textContent = Math.floor(Math.min(G.dist, G.course.len)) + ' m';
  $('#btn-next-level').style.display = completedRun && i + 1 < D.levels.length ? '' : 'none';
  show('results');
  G = null;
}
$('#btn-replay').addEventListener('click', () => startLevel(lastIdx));
$('#btn-to-levels').addEventListener('click', () => show('levels'));
let lastIdx = 0;
const _startLevel = startLevel;
startLevel = function (i) { lastIdx = i; _startLevel(i); };
$('#btn-next-level').addEventListener('click', () => startLevel(Math.min(lastIdx + 1, D.levels.length - 1)));
$('#btn-pause').addEventListener('click', () => { if (G && G.state === 'run') G.state = 'pause'; else if (G && G.state === 'pause') { G.state = 'run'; requestAnimationFrame(loop); } });
$('#btn-quit').addEventListener('click', () => {
  if (G) { // bank what you earned, keep it friendly — no progress is ever lost
    const coinValue = G.pet.ability === 'COIN_BONUS' ? 2 : 1;
    save.coins += G.candies * coinValue + Math.floor(G.sparks / 2);
    save.best[G.idx] = Math.max(save.best[G.idx] || 0, Math.round(G.score));
    storeSave(); G = null;
  }
  show('levels');
});

/* input */
const keys = {};
addEventListener('keydown', e => {
  if (!G) return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') G.targetLane = Math.max(-1, G.targetLane - 1);
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') G.targetLane = Math.min(1, G.targetLane + 1);
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') doJump();
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') $('#btn-pause').click();
});
function doJump() {
  if (G && G.state === 'run' && G.jumpH <= 0.001) {
    const bounce = G.pet.ability === 'BOUNCE' ? 1.1 : 1;
    G.vy = 11.8 * G.theme.jump * bounce;
  }
}
function bindHold(id, fn) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
}
bindHold('#tc-left', () => { if (G) G.targetLane = Math.max(-1, G.targetLane - 1); });
bindHold('#tc-right', () => { if (G) G.targetLane = Math.min(1, G.targetLane + 1); });
bindHold('#tc-jump', doJump);
let touchX = null;
cv.addEventListener('pointerdown', e => { touchX = e.clientX; });
cv.addEventListener('pointerup', e => {
  if (touchX === null || !G) return;
  const dx = e.clientX - touchX; touchX = null;
  if (Math.abs(dx) > 34) G.targetLane = Math.min(1, Math.max(-1, G.targetLane + (dx > 0 ? 1 : -1)));
  else doJump();
});

/* projection helpers */
function projY(rel) { const t = Math.min(1, Math.max(0, rel / VIS)); return H - 26 - (H - 26 - HORIZON) * Math.pow(1 - t, 2.1); }
function projScale(rel) { const t = Math.min(1, Math.max(0, rel / VIS)); return Math.pow(1 - t, 2.1); }
function roadHalf(y) { const t = (y - HORIZON) / (H - 26 - HORIZON); return 26 + (452 - 26) * Math.pow(Math.max(0, t), 1.3); }
function laneScreenX(laneFloat, y) {
  return W / 2 + (laneFloat - (G ? G.laneX * 0.45 : 0)) * roadHalf(y) * 0.62;
}

/* drawing: critter on the road */
function drawRunner(x, y, s, color, accent, roll, opts) {
  opts = opts || {};
  const r = 34 * s;
  ctx.save(); ctx.translate(x, y - r);
  if (opts.glow) { ctx.shadowColor = opts.glow; ctx.shadowBlur = 22 * s; }
  ctx.fillStyle = accent || '#ffd166';
  ctx.beginPath(); ctx.arc(-r * .62, -r * .6, r * .3, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(r * .62, -r * .6, r * .3, 0, 7); ctx.fill();
  const grad = ctx.createRadialGradient(-r * .35, -r * .45, r * .2, 0, 0, r * 1.2);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(.28, color); grad.addColorStop(1, color);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  // rolling shine marks rotate with the roll
  ctx.save(); ctx.rotate(roll);
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath(); ctx.arc(r * .55, 0, r * .13, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(-r * .55, 0, r * .13, 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.beginPath(); ctx.ellipse(0, r * .4, r * .52, r * .34, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#38222e';
  ctx.beginPath(); ctx.arc(-r * .33, -r * .1, r * .12, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(r * .33, -r * .1, r * .12, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-r * .29, -r * .15, r * .05, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(r * .37, -r * .15, r * .05, 0, 7); ctx.fill();
  ctx.strokeStyle = '#38222e'; ctx.lineWidth = Math.max(1.4, 2.2 * s);
  ctx.beginPath(); ctx.arc(0, r * .16, r * .22, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
  ctx.fillStyle = 'rgba(255,120,160,.55)';
  ctx.beginPath(); ctx.arc(-r * .58, r * .16, r * .15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(r * .58, r * .16, r * .15, 0, 7); ctx.fill();
  ctx.restore();
}

function showPowerBanner(text) {
  const b = $('#power-banner');
  b.textContent = text; b.style.opacity = 1;
  clearTimeout(showPowerBanner._t);
  showPowerBanner._t = setTimeout(() => { b.style.opacity = 0; }, 1600);
}
const POWER_INFO = {
  magnet: ['🧲 MAGNET!', '#8b5cf6'], shield: ['🛡️ SHIELD!', '#38bdf8'],
  boost: ['🚀 BOOST!', '#ffb02e'], sugar: ['🍬 SUGAR RUSH ×2!', '#ff5c8a'],
};
function applyPower(kind) {
  if (kind === 'magnet') G.magnetT = 8;
  if (kind === 'shield') G.shield = true;
  if (kind === 'boost') G.boostT = 3.5;
  if (kind === 'sugar') G.sugarT = 10;
  showPowerBanner(POWER_INFO[kind][0]);
}

/* trail emission (screen-space, behind the runner, tapering like the Android ground trails) */
function emitTrail(px, py, dt) {
  const tr = G.trail;
  if (tr.kind === 'NONE') return;
  G.trailAcc += dt;
  const interval = Math.max(0.008, tr.rate);
  while (G.trailAcc >= interval) {
    G.trailAcc -= interval;
    const colors = tr.colors.length ? tr.colors : ['#ffffff'];
    const c = colors[Math.floor(Math.random() * colors.length)];
    G.parts.push({ x: px + (Math.random() - .5) * 14, y: py, vx: (Math.random() - .5) * 12,
                   vy: 26 + Math.random() * 22, age: 0, life: tr.life * (0.75 + Math.random() * .5),
                   size: tr.size, color: c, kind: tr.kind });
    if (G.parts.length > 340) G.parts.splice(0, G.parts.length - 340);
  }
}
function drawParts(dt) {
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    p.age += dt;
    if (p.age >= p.life) { G.parts.splice(i, 1); continue; }
    const k = 1 - p.age / p.life;               // 1 fresh → 0 faded (Android taper)
    const wMul = 0.25 + 0.75 * k, aMul = Math.min(1, k * 1.35) * (0.35 + 0.65 * k);
    p.x += p.vx * dt + (p.kind === 'GROUND_RIBBON' ? 0 : 0);
    p.y += (p.kind === 'FIRE' ? -p.vy * 1.6 : p.vy) * dt;
    const s = 13 * p.size * wMul + 2;
    ctx.save(); ctx.globalAlpha = aMul;
    ctx.fillStyle = p.color; ctx.strokeStyle = p.color;
    if (p.kind === 'GROUND_RIBBON') {
      ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 1.7, s * .5, 0, 0, 7); ctx.fill();
    } else if (p.kind === 'FIRE') {
      ctx.beginPath(); ctx.arc(p.x, p.y, s * .8, 0, 7); ctx.fill();
      ctx.globalAlpha = aMul * .7; ctx.beginPath(); ctx.arc(p.x, p.y - s * .7, s * .45, 0, 7); ctx.fill();
    } else if (p.kind === 'LIGHTNING') {
      ctx.lineWidth = 2.4 * wMul + .6; ctx.beginPath();
      let lx = p.x - 8, ly = p.y;
      ctx.moveTo(lx, ly);
      for (let sgm = 0; sgm < 4; sgm++) { lx += 4 + Math.random() * 3; ly += (Math.random() - .5) * 9; ctx.lineTo(lx, ly); }
      ctx.stroke();
    } else if (p.kind === 'STAR') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.age * 3);
      ctx.beginPath();
      for (let sgm = 0; sgm < 5; sgm++) {
        const a = sgm * (Math.PI * 4 / 5) - Math.PI / 2;
        ctx[sgm ? 'lineTo' : 'moveTo'](Math.cos(a) * s, Math.sin(a) * s);
      }
      ctx.closePath(); ctx.fill(); ctx.restore();
    } else if (p.kind === 'HEART') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(s / 12, s / 12);
      ctx.beginPath(); ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-9, -3, -5, -10, 0, -4); ctx.bezierCurveTo(5, -10, 9, -3, 0, 4);
      ctx.fill(); ctx.restore();
    } else if (p.kind === 'FIREWORK') {
      for (let sgm = 0; sgm < 5; sgm++) {
        const a = sgm / 5 * Math.PI * 2 + p.age * 2;
        ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * s * (1 - k + .3), p.y + Math.sin(a) * s * (1 - k + .3), 2.2, 0, 7); ctx.fill();
      }
    } else if (p.kind === 'BUBBLE') {
      ctx.globalAlpha = aMul * .6;
      ctx.beginPath(); ctx.arc(p.x, p.y, s * .8, 0, 7); ctx.fill();
      ctx.globalAlpha = aMul; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x - s * .25, p.y - s * .25, s * .2, 0, 7); ctx.fill();
    } else { // DOT / DRIZZLE
      ctx.beginPath(); ctx.ellipse(p.x, p.y, s * .8, s * (p.kind === 'DRIZZLE' ? 1.1 : .8), 0, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
}

/* main loop */
function loop(ts) {
  if (!G) return;
  const dt = Math.min(0.05, (ts - G.lastTs) / 1000 || 0.016);
  G.lastTs = ts;
  if (G.state === 'pause') { drawScene(0); drawPaused(); return; }
  if (G.state === 'countdown') {
    G.countT -= dt;
    const cd = $('#countdown');
    cd.style.display = 'grid';
    cd.textContent = G.countT > 0.6 ? Math.ceil(G.countT - 0.2) : 'GO!';
    if (G.countT <= 0) { G.state = 'run'; cd.style.display = 'none'; }
    drawScene(0);
    requestAnimationFrame(loop);
    return;
  }
  update(dt);
  if (!G) return; // the run ended inside update()
  drawScene(dt);
  if (G && !G.finished) requestAnimationFrame(loop);
}
function drawPaused() {
  ctx.fillStyle = 'rgba(70,10,50,.45)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; ctx.font = '900 54px "Baloo 2", sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('⏸ PAUSED', W / 2, H / 2);
  ctx.font = '700 20px "Baloo 2", sans-serif';
  ctx.fillText('Press P or tap Pause to keep rolling', W / 2, H / 2 + 36);
}
function update(dt) {
  const theme = G.theme;
  let speed = G.baseSpeed * (G.boostT > 0 ? 1.5 : 1);
  G.speed = speed;
  G.dist += speed * dt;
  G.score += speed * dt * (G.sugarT > 0 ? 2 : 1);
  G.magnetT = Math.max(0, G.magnetT - dt);
  G.sugarT = Math.max(0, G.sugarT - dt);
  G.boostT = Math.max(0, G.boostT - dt);
  G.laneX += (G.targetLane - G.laneX) * Math.min(1, dt * 11);
  if (G.jumpH > 0 || G.vy > 0) {
    G.vy -= 30 * theme.grav * dt;
    G.jumpH += G.vy * dt;
    if (G.jumpH <= 0) { G.jumpH = 0; G.vy = 0; }
  }
  const magnetR = G.magnetT > 0 ? 1.6 : (G.pet.ability === 'MAGNET' ? 0.9 : 0.45);
  for (const e of G.course.ents) {
    if (e.done) continue;
    const dz = e.z - G.dist;
    if (dz < -3) { e.done = true; continue; }
    if (dz > 2.5) continue;
    const laneDist = Math.abs(e.lane - G.laneX);
    if (e.type === 'candy') {
      if (dz < 1.3 && dz > -1.3 && G.jumpH < 1.25 && (laneDist < 0.45 || (G.magnetT > 0 && laneDist < magnetR))) {
        e.done = true; G.candies++; G.score += 15 * (G.sugarT > 0 ? 2 : 1);
        burst(e.lane, '#ffd93d');
      }
    } else if (e.type === 'spark') {
      const inAir = e.ground ? G.jumpH < 0.5 : G.jumpH > 0.3;
      if (dz < 1.3 && dz > -1.3 && laneDist < 0.45 && inAir) {
        e.done = true; G.sparks++; G.score += 40 * (G.sugarT > 0 ? 2 : 1);
        burst(e.lane, '#fff3a8');
      }
    } else if (e.type === 'power') {
      if (dz < 1.4 && dz > -1.4 && laneDist < 0.5 && G.jumpH < 1.7) {
        e.done = true; applyPower(e.power);
      }
    } else if (e.type === 'hurdle') {
      if (dz < 1.1 && dz > -0.6 && laneDist < 0.45 && G.jumpH < 0.55) {
        e.done = true;
        if (G.shield) { G.shield = false; showPowerBanner('🛡️ Shield saved you!'); burst(e.lane, '#38bdf8'); }
        else { endRun(false); return; }
      }
    }
  }
  if (G.dist >= G.course.len) { endRun(true); return; }
  G.hudT += dt;
  if (G.hudT > 0.1) {
    G.hudT = 0;
    $('#hud-score').textContent = Math.round(G.score * (G.pet.ability === 'SCORE_BONUS' ? 1.1 : 1)).toLocaleString();
    $('#hud-coins').textContent = '🪙 ' + G.candies;
    $('#hud-progress-fill').style.width = Math.min(100, G.dist / G.course.len * 100) + '%';
  }
}
function burst(lane, color) {
  const y = H - 60, x = laneScreenX(lane, y);
  for (let i = 0; i < 7; i++)
    G.parts.push({ x, y: y - 30, vx: (Math.random() - .5) * 90, vy: -30 - Math.random() * 60,
                   age: 0, life: .45, size: .5, color, kind: 'STAR' });
}

/* scene rendering */
function drawScene(dt) {
  const theme = G.theme, level = G.level;
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  sky.addColorStop(0, theme.sky); sky.addColorStop(1, theme.fog);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HORIZON + 40);
  // distant candy hills
  ctx.fillStyle = theme.fog;
  for (let i = 0; i < 6; i++) {
    const hx = (i * 190 - (G.dist * 2.2) % 190 + 190) % (W + 190) - 95;
    ctx.beginPath(); ctx.arc(hx, HORIZON + 8, 66 - (i % 3) * 13, Math.PI, 0); ctx.fill();
  }
  // ground (grass banks)
  ctx.fillStyle = theme.grass; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // scrolling sprinkles on the banks
  const spr = theme.sprinkles;
  for (let i = 0; i < 46; i++) {
    const seedZ = i * 7.3;
    const rel = ((seedZ - G.dist * 1.0) % 60 + 60) % 60;
    const y = projY(rel * 3.2);
    if (y < HORIZON + 6) continue;
    const side = i % 2 ? 1 : -1;
    const off = (0.72 + (i * 37 % 26) / 100) * roadHalf(y);
    const x = W / 2 + side * off + Math.sin(i * 12.9) * 20;
    if (x < -10 || x > W + 10) continue;
    ctx.fillStyle = spr[i % spr.length];
    ctx.save(); ctx.translate(x, y); ctx.rotate(i);
    ctx.fillRect(-5 * projScale(rel * 3.2) - 1, -1.6, 10 * projScale(rel * 3.2) + 2, 3.2);
    ctx.restore();
  }
  // road
  const bottomHalf = roadHalf(H - 26), topHalf = roadHalf(HORIZON);
  const shiftB = -G.laneX * 0.45 * bottomHalf * 0.62, shiftT = -G.laneX * 0.45 * topHalf * 0.62;
  const roadGrad = ctx.createLinearGradient(0, HORIZON, 0, H);
  roadGrad.addColorStop(0, theme.spongeLight); roadGrad.addColorStop(1, theme.sponge);
  ctx.fillStyle = roadGrad;
  ctx.beginPath();
  ctx.moveTo(W / 2 + shiftT - topHalf, HORIZON); ctx.lineTo(W / 2 + shiftT + topHalf, HORIZON);
  ctx.lineTo(W / 2 + shiftB + bottomHalf, H - 26); ctx.lineTo(W / 2 + shiftB - bottomHalf, H - 26);
  ctx.closePath(); ctx.fill();
  // frosting stripe overlay + water sheen edges
  ctx.fillStyle = theme.stripe;
  ctx.beginPath();
  ctx.moveTo(W / 2 + shiftT - topHalf, HORIZON); ctx.lineTo(W / 2 + shiftT + topHalf, HORIZON);
  ctx.lineTo(W / 2 + shiftB + bottomHalf, H - 26); ctx.lineTo(W / 2 + shiftB - bottomHalf, H - 26);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = theme.water; ctx.lineWidth = 5; ctx.globalAlpha = .5;
  ctx.beginPath(); ctx.moveTo(W / 2 + shiftT - topHalf, HORIZON); ctx.lineTo(W / 2 + shiftB - bottomHalf, H - 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 + shiftT + topHalf, HORIZON); ctx.lineTo(W / 2 + shiftB + bottomHalf, H - 26); ctx.stroke();
  ctx.globalAlpha = 1;
  // lane dashes
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let laneEdge = -0.5; laneEdge <= 0.5; laneEdge += 1) {
    for (let k = 0; k < 14; k++) {
      const rel = ((k * 16 - (G.dist % 16)) + 16) % 224;
      if (rel < 2) continue;
      const y = projY(rel), s = projScale(rel);
      const x = laneScreenX(laneEdge, y);
      ctx.fillRect(x - 3 * s - 1, y, 6 * s + 2, 15 * s + 1);
    }
  }
  // rails (glowing guide lines at road edges)
  ctx.strokeStyle = theme.rail; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W / 2 + shiftT - topHalf, HORIZON); ctx.lineTo(W / 2 + shiftB - bottomHalf, H - 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 + shiftT + topHalf, HORIZON); ctx.lineTo(W / 2 + shiftB + bottomHalf, H - 26); ctx.stroke();
  // lollipop trees
  for (let i = 0; i < 12; i++) {
    const rel = ((i * 41 - (G.dist % 492) + 492) % 492) / 2.4;
    if (rel < 4 || rel > VIS) continue;
    const y = projY(rel), s = projScale(rel);
    const side = i % 2 ? 1 : -1;
    const x = W / 2 + (side * roadHalf(y) * 1.22) - G.laneX * 0.45 * roadHalf(y) * 0.62;
    const c = spr[i % spr.length];
    ctx.strokeStyle = theme.spongeDark; ctx.lineWidth = 5 * s + 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 64 * s); ctx.stroke();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x, y - 84 * s, 30 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3 * s + .6;
    ctx.beginPath(); ctx.arc(x, y - 84 * s, 19 * s, .6, 3.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 84 * s, 9 * s, 3.4, 6.4); ctx.stroke();
  }
  // finish gate
  const finRel = G.course.len - G.dist;
  if (finRel > 0 && finRel < VIS) {
    const y = projY(finRel), s = projScale(finRel);
    const xl = laneScreenX(-1.55, y), xr = laneScreenX(1.55, y);
    ctx.fillStyle = '#5b2144';
    ctx.fillRect(xl - 4 * s, y - 120 * s, 8 * s, 120 * s);
    ctx.fillRect(xr - 4 * s, y - 120 * s, 8 * s, 120 * s);
    for (let rI = 0; rI < 2; rI++) for (let cI = 0; cI < 10; cI++) {
      ctx.fillStyle = (rI + cI) % 2 ? '#fff' : '#38222e';
      ctx.fillRect(xl + (xr - xl) * cI / 10, y - 120 * s + rI * 11 * s, (xr - xl) / 10, 11 * s);
    }
    ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(9, 26 * s)}px "Baloo 2", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('FINISH', (xl + xr) / 2, y - 128 * s);
  }
  // entities far → near
  const vis = G.course.ents.filter(e => !e.done && e.z - G.dist > -2 && e.z - G.dist < VIS)
    .sort((a, b) => b.z - a.z);
  for (const e of vis) drawEntity(e);
  // player + pet
  const py = H - 60, px = laneScreenX(G.laneX, py);
  const jumpPx = G.jumpH * 118;
  ctx.fillStyle = 'rgba(90,20,60,.25)';
  ctx.beginPath(); ctx.ellipse(px, py + 16, 40 - G.jumpH * 7, 10 - G.jumpH * 2, 0, 0, 7); ctx.fill();
  if (G.pet) {
    const petSide = (D.pets.indexOf(G.pet) % 2 ? -1 : 1);
    const bob = Math.sin(performance.now() / 130) * 4;
    drawRunner(px + petSide * 92, py + 8 + bob - jumpPx * .92, .52, G.pet.color, G.pet.accent, G.dist * .7);
  }
  drawRunner(px, py - jumpPx, 1, G.skin.color, level.tint,
             G.dist * .55, { glow: G.skin.emissive || (G.shield ? '#38bdf8' : null) });
  if (G.shield) {
    ctx.strokeStyle = 'rgba(56,189,248,.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py - jumpPx - 34, 52, 0, 7); ctx.stroke();
  }
  if (G.state === 'run') emitTrail(px, py + 14 - jumpPx * .15, dt);
  drawParts(dt);
  // active power chips
  ctx.font = '700 15px "Baloo 2", sans-serif'; ctx.textAlign = 'left';
  let chipY = H - 18;
  const chipsOn = [];
  if (G.magnetT > 0) chipsOn.push(`🧲 ${G.magnetT.toFixed(0)}s`);
  if (G.sugarT > 0) chipsOn.push(`🍬 ×2 ${G.sugarT.toFixed(0)}s`);
  if (G.boostT > 0) chipsOn.push(`🚀 ${G.boostT.toFixed(0)}s`);
  if (G.shield) chipsOn.push('🛡️');
  if (chipsOn.length) { ctx.fillStyle = 'rgba(91,33,68,.75)'; ctx.fillText(chipsOn.join('   '), 14, chipY); }
}
function drawEntity(e) {
  const rel = e.z - G.dist;
  const y = projY(rel), s = projScale(rel);
  const x = laneScreenX(e.lane, y);
  const theme = G.theme;
  if (e.type === 'hurdle') {
    const w = 62 * s + 6, h = 40 * s + 5;
    ctx.fillStyle = 'rgba(90,20,60,.18)';
    ctx.beginPath(); ctx.ellipse(x, y + 3, w * .55, 6 * s + 2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = theme.hurdle;
    roundRect(x - w / 2, y - h, w, h, 7 * s + 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    const n = 5;
    for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(x - w / 2 + (i + .5) * w / n, y - h + 4 * s + 2, 3.4 * s + 1, 0, 7); ctx.fill(); }
    ctx.fillStyle = theme.spongeDark;
    ctx.fillRect(x - w / 2, y - 5 * s - 2, w, 5 * s + 2);
  } else if (e.type === 'candy') {
    const r = 13 * s + 2.5;
    const bobY = y - r - 4 - Math.sin(performance.now() / 240 + e.z) * 2.5 * s;
    ctx.fillStyle = G.level.rainbow ? `hsl(${(e.z * 40) % 360} 90% 62%)` : G.level.tint;
    ctx.beginPath(); ctx.arc(x, bobY, r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(x - r * .3, bobY - r * .3, r * .34, 0, 7); ctx.fill();
    ctx.fillStyle = G.level.rainbow ? '#fff' : G.level.tint;
    ctx.beginPath();
    ctx.moveTo(x - r, bobY); ctx.lineTo(x - r * 1.55, bobY - r * .5); ctx.lineTo(x - r * 1.55, bobY + r * .5);
    ctx.moveTo(x + r, bobY); ctx.lineTo(x + r * 1.55, bobY - r * .5); ctx.lineTo(x + r * 1.55, bobY + r * .5);
    ctx.fill();
  } else if (e.type === 'spark') {
    const r = 11 * s + 2;
    const yy = e.ground ? y - r - 3 : y - 74 * s - r;
    ctx.save(); ctx.translate(x, yy); ctx.rotate(performance.now() / 500 + e.z);
    ctx.fillStyle = '#ffd93d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = i * (Math.PI * 4 / 5) - Math.PI / 2;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  } else if (e.type === 'power') {
    const r = 17 * s + 3;
    const yy = y - r - 8 - Math.sin(performance.now() / 200 + e.z) * 3 * s;
    const [label, color] = POWER_INFO[e.power];
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, yy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = `${Math.max(10, r * 1.05)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label.split(' ')[0], x, yy + 1);
    ctx.textBaseline = 'alphabetic';
  }
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* boot */
show('title');
/* screenshot/smoke-test hook: ?shot=play starts level 1 immediately */
if (new URLSearchParams(location.search).has('shot')) {
  startLevel(0);
  if (G) { G.countT = 0.05; G.dist = 120; }
}
