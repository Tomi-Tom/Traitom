// Ce que partagent les vérifications : ouvrir un appareil, tracer une vraie ligne, mesurer, assembler les captures.
import fs from 'fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { lisible } from '../lisible.mjs';

export const ADRESSE = process.env.URL_JEU ?? 'http://localhost:5198/';
export const ouvrir = () => chromium.launch({ channel: 'chrome' });
export const taille = (t) => t.replace('t', '').split('x').map(Number);
export const auDoigt = (t) => t.endsWith('t');
const VUES = 'traitom/vues/';
fs.mkdirSync(VUES, { recursive: true });

export const NOMS = ['Léa', 'Karim', 'Jeanne', 'Marius', 'Inès', 'Théo', 'Nadia', 'Paul', 'Bastien-Louis', 'Zoé', 'Salomé', 'Hugo'];
let mauvais = 0;
export const ko = (vrai, quoi) => {
  if (!vrai) mauvais++;
  console.log(`${vrai ? 'OK' : 'KO'} ${quoi}`);
};
/** Une chose qui doit être vraie, sinon la vérification échoue. */
export const exige = (vrai, quoi) => {
  if (vrai) return;
  console.log(`KO EXC ${quoi}`);
  throw new Error(quoi);
};
/** Un seul point à revoir suffit à faire échouer la vérification. */
export const bilan = () => {
  console.log(`fini, ${mauvais} point(s) à revoir`);
  if (mauvais) process.exitCode = 1;
};

export async function appareil(b, t, { options = null, depart = '', garde = null, calme = false } = {}) {
  const [width, height] = taille(t);
  const doigt = auDoigt(t);
  const c = garde ?? (await b.newContext({ viewport: { width, height }, deviceScaleFactor: doigt ? 2 : 1, hasTouch: doigt, isMobile: doigt, reducedMotion: calme ? 'reduce' : 'no-preference' }));
  if (options) await c.addInitScript((o) => { if (location.protocol !== 'about:' && !sessionStorage.getItem('pose')) { localStorage.setItem('traitom.options', JSON.stringify(o)); sessionStorage.setItem('pose', '1'); } }, options);
  const p = await c.newPage();
  Object.assign(p, { taille: t, doigt, err: [], trames: [], envois: [] });
  p.on('pageerror', (e) => p.err.push('EXC ' + e.message));
  p.on('console', (m) => m.type() === 'error' && !/WebSocket|ERR_INTERNET|favicon/.test(m.text()) && p.err.push('console ' + m.text()));
  p.on('websocket', (w) => {
    w.on('framereceived', (f) => p.trames.push(String(f.payload)));
    w.on('framesent', (f) => p.envois.push(String(f.payload)));
  });
  p.cdp = await c.newCDPSession(p);
  p.bas = async (x, y) => (doigt ? p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }) : (await p.mouse.move(x, y), await p.mouse.down()));
  p.va = (x, y) => (doigt ? p.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }) : p.mouse.move(x, y));
  p.haut = () => (doigt ? p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : p.mouse.up());
  p.tape = async (sel, ms = 30) => {
    const l = typeof sel === 'string' ? p.locator(sel).first() : sel.first();
    await l.waitFor({ state: 'visible', timeout: 12000 });
    await l.evaluate((e) => { if (e.closest('.ecran,.feuillet-corps,.convives')) e.scrollIntoView({ block: 'center' }); });
    const r = await l.boundingBox();
    await p.bas(r.x + r.width / 2, r.y + r.height / 2);
    await p.waitForTimeout(ms);
    await p.haut();
    await p.waitForTimeout(30);
  };
  /** Appuyé, relâché, mais aucun clic : on rappuie pour finir la partie, et c'est compté comme une faute. */
  p.perdus = 0;
  p.but = (nom) => p.getByRole('button', { name: nom });
  p.phase = () => p.evaluate(() => { const t = document.querySelector('.table'); return t ? (t.dataset.garde ? 'garde' : t.dataset.phase) : document.querySelector('.fin') ? 'fin' : 'ailleurs'; });
  await p.addInitScript(() => { window.__ev = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'touchcancel', 'contextmenu']) window.addEventListener(t, (e) => { window.__ev.push(`${Math.round(performance.now())} ${t} ${e.target.className?.baseVal ?? e.target.className ?? ''}`.slice(0, 60)); window.__ev = window.__ev.slice(-9); }, true); });
  p.constat = async (nom) => { await p.screenshot({ path: `${VUES}echec-${nom}.png` }); return JSON.stringify(await p.evaluate(() => ({ ev: window.__ev, maintenant: Math.round(performance.now()), titre: document.querySelector('.consigne h1')?.innerText, erreur: document.querySelector('.erreur')?.innerText, mains: document.querySelector('.mains')?.innerText }))); };
  await p.goto(ADRESSE + depart);
  await p.waitForSelector('.ecran,.table');
  await p.evaluate(() => document.fonts.ready);
  return p;
}

// ─── Un vrai dessin : un chat au soleil, une ligne à la fois ─────────────────
const CHAT = [
  'M250 300 C250 230 330 190 400 210 C470 220 500 290 480 350 C460 420 330 430 280 390 C255 370 248 335 250 300',
  'M470 380 C560 400 600 480 590 570 C580 650 480 680 390 670 C300 665 270 600 285 520 C290 470 300 430 320 405',
  'M268 250 C262 210 262 175 270 140 C295 160 315 180 330 205 M330 205 L395 205 C420 180 440 160 465 145 C475 180 478 215 474 260',
  'M590 600 C650 600 680 540 650 490 C630 455 660 420 690 440',
  'M310 300 C318 285 335 288 336 304 C334 320 312 318 310 300',
  'M400 305 C410 290 428 294 428 310 C424 326 402 322 400 305',
  'M355 345 C365 340 378 342 384 347 C378 358 366 362 368 365 C366 385 345 390 335 378 M368 365 C372 388 395 390 404 376',
  'M340 668 C335 690 335 710 345 722 C365 728 385 726 392 720 C390 700 390 690 392 672',
  'M250 345 C215 340 180 335 150 325 C180 340 215 352 248 356 C215 362 185 370 158 384',
  'M482 340 C520 330 560 322 590 308 C560 330 520 345 486 352 C520 356 560 362 592 374',
  'M90 130 C60 110 70 60 110 55 C150 52 170 90 150 120 C135 145 105 145 90 130',
  'M40 735 C140 725 260 745 340 732 C440 722 560 742 665 730',
  'M480 668 C478 690 480 712 492 722 C510 728 530 724 536 716 C532 700 530 685 530 664',
  'M190 60 L230 45 M190 60 C205 55 215 50 230 45 C214 62 205 80 215 100 C228 110 240 118 250 125',
  'M110 170 C112 185 114 195 113 210 C108 195 100 190 92 200 C84 215 75 220 62 226',
  'M130 560 C100 540 110 500 145 500 C185 502 195 545 165 566 C150 575 125 570 118 550 C120 520 160 520 160 545',
  'M165 566 C190 590 170 620 200 640 C230 655 245 640 262 655',
  'M330 250 C338 238 345 232 352 246 C360 230 368 232 374 248 C382 236 392 236 398 250',
  'M560 470 C548 480 536 482 522 478 C534 494 548 500 566 498 C552 508 538 512 524 508',
  'M560 130 C545 105 580 90 592 108 C605 85 640 98 630 122 C655 120 660 150 635 152 L560 152 C535 150 538 128 560 130',
  'M60 735 C62 700 66 670 58 640 C75 655 80 640 72 618 C62 600 45 612 50 630 C35 632 38 652 55 648',
  'M620 728 C622 700 628 690 640 676 C636 698 632 712 630 728 C638 710 650 700 664 696',
  'M200 730 C205 716 214 706 226 712 C240 700 252 716 248 730',
  'M300 560 C330 575 360 580 390 574 C360 590 330 592 304 584',
];
/** Le n-ième trait du dessin, en points de 0 à 1 sur la feuille (700 x 800). */
export function ligne(n) {
  const d = CHAT[n % CHAT.length];
  const nb = d.replace(/M(?=[^M]*$)/, (m, i) => (i === 0 ? 'M' : 'L')).match(/[MLC][^MLC]*/g);
  const pts = [];
  let [x, y] = [0, 0];
  for (const c of nb) {
    const v = c.slice(1).trim().split(/[\s,]+/).map(Number);
    if (c[0] !== 'C') for (let i = 0; i < v.length; i += 2) { [x, y] = [v[i], v[i + 1]]; pts.push([x, y]); }
    else for (let i = 0; i < v.length; i += 6) {
      const [a, b, e, f, g, h] = v.slice(i, i + 6);
      for (let k = 1; k <= 9; k++) { const t = k / 9, u = 1 - t; pts.push([u ** 3 * x + 3 * u * u * t * a + 3 * u * t * t * e + t ** 3 * g, u ** 3 * y + 3 * u * u * t * b + 3 * u * t * t * f + t ** 3 * h]); }
      [x, y] = [g, h];
    }
  }
  return pts.map(([a, b]) => [a / 700, b / 800]);
}
/** Là où le doigt doit être pour que la mine tombe au bon endroit. */
const main = (p, r, [x, y]) => {
  const X = r.x + x * r.width, Y = r.y + y * r.height;
  if (!p.doigt || p.sansDecalage) return [X, Y];
  const bas = r.y + r.height;
  return [X, Y + 42 <= bas - 130 ? Y + 42 : (Y + (42 * bas) / 130) / (1 + 42 / 130)];
};
export async function tracer(p, pts, { lacher = true, pas = 0, milieu = null } = {}) {
  const r = await p.locator('.feuille').first().boundingBox();
  await p.bas(...main(p, r, pts[0]));
  for (let i = 1; i < pts.length; i++) {
    await p.va(...main(p, r, pts[i]));
    if (pas) await p.waitForTimeout(pas);
    if (milieu && i === Math.floor(pts.length / 2)) await milieu();
  }
  if (lacher) await p.haut();
  // Personne n'appuie sur un bouton un dixième de seconde après avoir levé le crayon.
  await p.waitForTimeout(lacher && p.doigt ? 350 : 50);
}
/** Maintient l'addition, lit, relâche, et vérifie que rien ne reste dans la page. */
export async function lire(p, avant = null) {
  const r = await p.locator('.addition-prise').first().boundingBox();
  await p.bas(r.x + r.width / 2, r.y + r.height / 2);
  await p.waitForSelector('.addition-dedans', { timeout: 5000 });
  await p.waitForTimeout(180);
  const mot = (await p.locator('.addition-mot').innerText()).trim();
  const note = (await p.locator('.addition-note').innerText()).trim();
  // Ouverte, l'addition se lit en entier : ni sous la barre, ni hors de l'écran.
  const lisible = await p.evaluate(() => [...document.querySelectorAll('.addition-dedans p')].filter((e) => e.checkVisibility()).every((e) => { const b = e.getBoundingClientRect(); return [b.top + 2, b.bottom - 2].every((y) => [b.left + 2, b.right - 2].every((x) => { const q = document.elementFromPoint(x, y); return !!q?.closest('.addition-dedans'); })); }));
  exige(lisible, 'l’addition ouverte est cachée en partie');
  if (avant) await avant();
  await p.haut();
  await p.waitForFunction(() => !document.querySelector('.addition-dedans'), null, { timeout: 5000 });
  const traitre = mot === 'Tu es le traître';
  const page = await p.evaluate(() => document.body.outerHTML);
  exige(!page.includes('addition-mot') && (traitre || !page.includes(`>${mot}<`)), 'le secret reste dans la page une fois l’addition refermée');
  return { traitre, mot: traitre ? null : mot, note };
}

// ─── Mesurer ce qu'on voit ───────────────────────────────────────────────────
export const mesure = (p) => p.evaluate(() => {
  const W = innerWidth, H = innerHeight, doigt = matchMedia('(pointer: coarse)').matches, mini = W >= 1000 && !doigt ? 16 : 14;
  const vis = (e) => { if (!e.checkVisibility({ contentVisibilityAuto: true })) return false; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.05 || s.clipPath === 'inset(50%)') return false; } return true; };
  const nom = (e) => (e.getAttribute('aria-label') || e.innerText || e.getAttribute('class') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 34);
  const modale = [...document.querySelectorAll('[role=dialog]')].filter(vis).pop();
  const r = { debord: [], petit: [], cible: [], dehors: [], couvert: [], coupe: [] };
  if (document.documentElement.scrollWidth > W) r.debord.push(`largeur +${document.documentElement.scrollWidth - W}`);
  if (document.querySelector('.table,.accueil') && document.documentElement.scrollHeight > H + 1) r.debord.push(`hauteur +${document.documentElement.scrollHeight - H}`);
  const table = document.querySelector('.table'), defile = table && table.scrollHeight > table.clientHeight + 2;
  const w = document.createTreeWalker(document.body, 4);
  while (w.nextNode()) { const e = w.currentNode.parentElement; if (!w.currentNode.data.trim() || e.closest('script,style') || !vis(e)) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < mini - 0.05) r.petit.push(`${w.currentNode.data.trim().slice(0, 24)} ${f.toFixed(1)}`); }
  for (const e of document.querySelectorAll('button,a,input,summary')) {
    if (/radio|checkbox/.test(e.type) ? !vis(e.closest('label')) : !vis(e)) continue;
    if (modale && !modale.contains(e)) continue;
    const z = /radio|checkbox/.test(e.type) ? e.closest('label') : e, b = z.getBoundingClientRect();
    if (b.width < 2) continue;
    // Au bilan d'un petit téléphone, les souvenirs sont en bas de la page : on y descend, puis on juge.
    if (defile && e.closest('.souvenirs')) {
      const avant = table.scrollTop;
      e.scrollIntoView({ block: 'center' });
      const c = z.getBoundingClientRect(), q = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
      if (!q || !z.contains(q)) r.dehors.push(`${nom(e)} (même en descendant)`);
      table.scrollTop = avant;
      continue;
    }
    if (doigt && (b.width < 43.5 || b.height < 43.5)) r.cible.push(`${nom(e)} ${Math.round(b.width)}x${Math.round(b.height)}`);
    if (b.left < -1 || b.right > W + 1) r.dehors.push(nom(e));
    if (e.closest('.table,.accueil') && (b.top < -1 || b.bottom > H + 1) && !(e.closest('.convives') && document.querySelector('[data-phase=bilan],[data-phase=vote],[data-phase=depouillement]'))) r.dehors.push(`${nom(e)} (${Math.round(b.bottom)} sur ${H})`);
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    if (x > 0 && x < W && y > 0 && y < H) { const q = document.elementFromPoint(x, y); if (q && !(defile && e.closest('.convives,.cote-addition') && q.closest('.mains,.barre')) && !z.contains(q) && !q.contains(z) && !q.closest('.depart') && !e.closest('.carte-dedans,.feuillet-corps')) r.couvert.push(`${nom(e)} < ${nom(q)}`); }
  }
  for (const e of document.querySelectorAll('.consigne h1,.consigne p,.bouton-corps,.nom,.nom > span,.etui p,.addition-mot,.mot-revele strong,.code')) {
    if (!vis(e)) continue; const b = e.getBoundingClientRect();
    if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth) r.coupe.push(`${nom(e)} +${e.scrollWidth - e.clientWidth}`);
    if (b.left < -1 || b.right > W + 1) r.coupe.push(`${nom(e)} sort de l’écran`);
  }
  // Aucun mot de la réserve ne se coupe en plein milieu : on essaie les plus larges à la place du vrai.
  const LARGES = ['Hammam', 'Tramway', 'Mammouth', 'Bonhomme de neige', 'Hamburger', 'Embouchure', 'Supermarché', 'Pamplemousse', 'Voiture télécommandée', 'Téléchargement', 'Gâteau d’anniversaire', 'Débroussailleuse', 'Pierre-feuille-ciseaux'];
  for (const e of document.querySelectorAll('.addition-mot[data-ampleur],.mot-revele strong')) {
    if (!vis(e)) continue;
    const t = e.firstChild, vrai = t.data, style = e.getAttribute('style'), taille = e.dataset.ampleur;
    for (const mot of [vrai, ...LARGES]) {
      const bout = Math.max(...mot.split(/[ -]/).map((x) => x.length));
      t.data = mot; e.style.setProperty('--l', bout); e.style.setProperty('--n', mot.length);
      e.dataset.ampleur = bout > 11 ? 'long' : bout > 8 || mot.length > 13 ? 'moyen' : 'court';
      for (const m of mot.matchAll(/[^ -]+/g)) { const g = document.createRange(); g.setStart(t, m.index); g.setEnd(t, m.index + m[0].length); if (new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size > 1) r.coupe.push(`« ${mot} » en plein mot`); }
      if (parseFloat(getComputedStyle(e).fontSize) < mini) r.petit.push(`${mot} ${getComputedStyle(e).fontSize}`);
    }
    t.data = vrai; e.setAttribute('style', style); e.dataset.ampleur = taille;
  }
  // Rien ne doit se poser sur la feuille ni sur un autre convive.
  const f = document.querySelector('.table .feuille')?.getBoundingClientRect();
  if (f) {
    const cote = Math.round(f.width);
    if (f.left < -1 || f.right > W + 1 || (!defile && f.bottom > H + 1)) r.dehors.push('la feuille');
    const pieces = [...document.querySelectorAll('.convive .assiette,.convive .nom,.cote-addition > *,.mains > *,.consigne')].filter((e) => vis(e) && e.getBoundingClientRect().width > 1);
    const rect = (e) => e.getBoundingClientRect();
    const croise = (a, b, m = 3) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
    for (const e of pieces) if (!(defile && e.closest('.mains,.barre')) && croise(rect(e), f)) r.couvert.push(`${nom(e)} sur la feuille`);
    for (let i = 0; i < pieces.length; i++) for (let k = i + 1; k < pieces.length; k++) {
      const [a, b] = [pieces[i], pieces[k]]; if (a.closest('.convive') && a.closest('.convive') === b.closest('.convive')) continue;
      if (defile && (a.closest('.mains') || b.closest('.mains'))) continue;
      if (croise(rect(a), rect(b))) r.couvert.push(`${nom(a)} et ${nom(b)}`);
    }
    r.feuille = [`${cote}x${Math.round(f.height)}`, Math.round(f.top + table.scrollTop)];
  }
  return r;
});

export function album(p, prefixe) {
  const f = [];
  const vues = new Map();
  const vue = async (n, { attente = 350, contraste = false, une = true } = {}) => {
    if (une && vues.has(n)) return;
    vues.set(n, 1);
    await p.waitForTimeout(attente);
    const x = `${VUES}${prefixe}-${String(f.length + 1).padStart(2, '0')}-${n}.png`;
    await p.screenshot({ path: x });
    f.push(x);
    const { feuille, ...m } = await mesure(p);
    if (feuille) (vue.feuilles[feuille.join(' à ')] ??= []).push(n);
    const l = Object.entries(m).filter(([, v]) => v.length).map(([k, v]) => `${k} : ${[...new Set(v)].join(' | ')}`);
    if (contraste) for (const o of await lisible(p)) if (o.k < 4.45 && !o.inactif) l.push(`pâle : ${o.t} ${o.k}`);
    ko(l.length === 0, `${prefixe} ${n}${feuille ? ` (feuille ${feuille[0]})` : ''}${l.map((y) => '\n    ' + y).join('')}`);
  };
  vue.fichiers = f;
  vue.feuilles = {};
  /** Le dessin garde sa taille et sa place d'un bout à l'autre. */
  vue.stable = () => { const t = Object.entries(vue.feuilles); const k = t.map(([x]) => x.match(/\d+/g).map(Number)); if (k.every((x) => x.every((v, i) => Math.abs(v - k[0][i]) <= 1))) t.length = Math.min(1, t.length); ko(t.length === 1, `la feuille ne bouge pas : ${t.map(([k, v]) => `${k}${t.length > 1 ? ` (${v.slice(0, 4).join(', ')})` : ''}`).join(' ; ')}`); };
  vue.erreurs = () => { for (const e of p.err.splice(0)) console.log(`KO ${e}`); };
  return vue;
}
export async function planche(fichiers, sortie, h = 844, parLigne = 6) {
  const comp = [];
  let y = 0, W = 0;
  for (let i = 0; i < fichiers.length; i += parLigne) {
    let x = 0;
    for (const f of fichiers.slice(i, i + parLigne)) {
      const im = await sharp(f).resize({ height: h }).toBuffer({ resolveWithObject: true });
      comp.push({ input: im.data, left: x, top: y });
      x += im.info.width + 12;
    }
    W = Math.max(W, x);
    y += h + 12;
  }
  if (comp.length) await sharp({ create: { width: W, height: y, channels: 3, background: '#444' } }).composite(comp).jpeg({ quality: 84 }).toFile(`${VUES}${sortie}.jpg`);
}
