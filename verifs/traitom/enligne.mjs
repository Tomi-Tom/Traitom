// Une partie en ligne, plusieurs appareils mélangés : enligne.mjs <tailles, séparées par des virgules> <joueurs> [option=valeur …]
// Chacun joue sur sa page. Une personne recharge, une autre disparaît puis revient. Tout ce que reçoit chaque page est relu à la fin.
import { ADRESSE, NOMS, album, appareil, bilan, exige, ko, ligne, lire, ouvrir, planche, tracer } from './outils.mjs';

const [T, N, ...regles] = process.argv.slice(2);
const n = Number(N);
const tailles = T.split(',');
const o = Object.fromEntries(regles.map((r) => { const [k, v] = r.split('='); return [k, /^-?\d+$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v]; }));
const b = await ouvrir();
const T0 = Date.now();
const dit = (x) => console.log(`   ${((Date.now() - T0) / 1000).toFixed(0)} s, ${x}`);

const pages = [];
const vues = [];
const etat = (p) => { for (let i = p.trames.length - 1; i >= 0; i--) if (p.trames[i].startsWith('{"t":"etat"')) return JSON.parse(p.trames[i]).vue; return null; };
const suite = async (p) => { await p.waitForSelector('.mains .bouton.crayon:not(:disabled)', { timeout: 20000 }); await p.tape('.mains .bouton.crayon:not(:disabled)'); };
const entrer = async (i, code) => {
  const t = tailles[i % tailles.length];
  // Une personne sur deux passe par le lien d'invitation, les autres tapent le code.
  const p = await appareil(b, t, { options: i === 0 ? { manches: 3, ...o } : null, depart: code && i % 2 ? `?salon=${code}` : '' });
  p.nom = NOMS[i];
  if (!(await p.locator('.porte').count())) await p.tape(p.but('Chacun le sien'));
  await p.locator('[name=prenom]').fill(p.nom);
  if (i === 0) await vue0(p, 'ouvrir');
  if (code === null) await p.tape(p.but('Ouvrir une table'));
  else {
    if (!(i % 2)) await p.locator('[name=code]').fill(code.toLowerCase());
    await p.tape(p.but('Rejoindre'));
  }
  await p.waitForSelector('.salle.en-ligne', { timeout: 15000 });
  pages.push(p);
  return p;
};
const vue0 = async (p, nom) => { const v = album(p, `enligne-${p.taille}-${n}-${p.nom}`); p.vue = v; await v(nom); };

const hote = await entrer(0, null);
const code = etat(hote).code;
await hote.vue('salle-seul');
for (let i = 1; i < n; i++) { const p = await entrer(i, code); p.vue = album(p, `enligne-${p.taille}-${n}-${p.nom}`); }
await hote.waitForFunction((k) => document.querySelectorAll('.assis li:not(.vide)').length === k, n);
// On photographie au plus un appareil de chaque taille, en plus de l'hôte.
const photos = tailles.map((t) => pages.find((p) => p.taille === t)).filter((p, i, l) => p && l.indexOf(p) === i);
const partout = async (nom, opt) => { for (const p of photos) await p.vue(nom, opt); };
await partout('salle', { contraste: false });
await hote.tape(hote.but('Distribuer les additions'));

const de = (id) => pages.find((p) => etat(p).moi === id);
let k = 0, recharge = false, disparu = false, direct = 0;
for (let garde = 0; garde < 500; garde++) {
  await hote.waitForTimeout(80);
  const v = etat(hote);
  const partie = v.partie;
  if (!partie) continue;
  if (partie.phase === 'fin') break;
  if (partie.phase === 'distribution') {
    if (partie.attendus.length === n) await partout('distribution');
    await Promise.all(pages.map(async (p) => {
      if (!etat(p).partie.attendus.includes(etat(p).moi)) return;
      await p.waitForSelector('.addition.grande');
      const l = await lire(p, photos.includes(p) ? () => p.vue('mot') : null);
      ko(l.traitre === etat(p).partie.moi.traitre, `manche ${partie.manche} : ${p.nom} lit ${l.traitre ? 'qu’il est le traître' : `« ${l.mot} »`}`);
      await suite(p);
    }));
    k = 0;
    await hote.waitForFunction(() => document.querySelector('.table')?.dataset.phase !== 'distribution', null, { timeout: 15000 });
    continue;
  }
  if (partie.phase === 'dessin') {
    const a = de(partie.aQui);
    await a.waitForFunction(() => document.querySelector('.feuille-prise[data-peut]'), null, { timeout: 15000 });
    const autres = pages.filter((p) => p !== a);
    if (k === 1 && !recharge) {
      // Quelqu'un recharge sa page pendant que l'autre trace.
      recharge = true;
      const r = autres.at(-1);
      await tracer(a, ligne(k), { milieu: async () => { await r.reload(); await r.waitForSelector('.table', { timeout: 15000 }); await r.waitForTimeout(500); } });
      ko(!(await r.locator('.addition-dedans').count()) && etat(r).moi === etat(r).membres.find((m) => m.nom === r.nom).id, `${r.nom} recharge et retrouve sa place, sans secret affiché`);
    } else if (k === 2 && !disparu && n > 3) {
      // Celui qui doit tracer coupe au milieu de sa ligne, puis revient et la refait.
      disparu = true;
      await tracer(a, ligne(k), { lacher: false, pas: 4 });
      await a.goto('about:blank');
      await hote.waitForTimeout(700);
      const temoin = autres.find((p) => photos.includes(p)) ?? autres[0];
      ko(etat(temoin).membres.find((m) => m.nom === a.nom).connecte === false, `les autres voient que ${a.nom} a disparu`);
      await temoin.vue('absent');
      await a.goto(ADRESSE);
      a.cdp = await a.context().newCDPSession(a);
      await a.waitForSelector('.table', { timeout: 15000 });
      await a.waitForFunction(() => document.querySelector('.feuille-prise[data-peut]'), null, { timeout: 15000 });
      await tracer(a, ligne(k));
    } else {
      const avant = autres.map((p) => p.trames.length);
      await tracer(a, ligne(k), {
        pas: 8,
        milieu: async () => {
          await a.waitForTimeout(180);
          const vus = autres.filter((p, i) => p.trames.slice(avant[i]).some((m) => m.startsWith('{"t":"vif"'))).length;
          if (vus === autres.length) direct++;
          else ko(false, `ligne ${k + 1} : ${autres.length - vus} appareil(s) ne la voient pas se tracer`);
          if (k >= n) for (const p of photos) await p.vue(p === a ? 'je-trace' : 'il-trace', { attente: 60 });
        },
      });
    }
    if (!(await a.waitForSelector('.mains .deux', { timeout: 8000 }).catch(() => null))) { console.log(a.nom, a.taille, k, await a.constat(`${a.taille}-${n}`)); exige(false, `la ligne ${k + 1}, de ${a.nom}, n’est pas prise`); }
    if (photos.includes(a)) await a.vue('valider');
    const lignes = partie.rang;
    await suite(a);
    await hote.waitForFunction(() => true);
    for (let i = 0; i < 100; i++) { const q = etat(hote).partie; if (q.phase !== 'dessin' || q.rang !== lignes) break; await hote.waitForTimeout(60); }
    k++;
    continue;
  }
  if (partie.phase === 'vote') {
    dit(`manche ${partie.manche}, on vote`);
    const votants = pages.filter((p) => etat(p).partie.attendus.includes(etat(p).moi));
    const traitres = pages.filter((p) => etat(p).partie.moi?.traitre).map((p) => p.nom);
    for (const p of votants) {
      const libres = await p.locator('.convives button.place').evaluateAll((l) => l.map((e) => e.closest('.convive').dataset.joueur));
      const combien = Number((await p.locator('.mains .bouton.crayon').innerText()).match(/\d+/)?.[0] ?? 1);
      const cible = (x) => (partie.manche === 1 ? traitres.includes(x) : !traitres.includes(x));
      for (const q of [...libres].sort((x, y) => cible(y) - cible(x)).slice(0, combien)) await p.tape(`.convive[data-joueur="${q}"] button.place`);
      if (photos.includes(p)) await p.vue('vote');
      await suite(p);
      if (photos.includes(p)) await p.vue('a-vote');
    }
    await hote.waitForTimeout(300);
    continue;
  }
  // Le dépouillement se regarde sur chaque écran, même si la partie a déjà avancé.
  const enScene = [];
  for (const p of pages) if ((await p.phase()) === 'depouillement') enScene.push(p);
  if (enScene.length) {
    for (const p of enScene) await p.waitForSelector('.mains .bouton.crayon:not(:disabled)', { timeout: 20000 });
    await partout(`verdict-${partie.manche}`);
    for (const p of enScene) await suite(p);
    continue;
  }
  if (partie.phase === 'chance') {
    const a = de(partie.aQui);
    await partout('chance');
    await a.locator('#tentative').fill('Aspirateur');
    await a.tape(a.but('C’est ça'));
    await hote.waitForTimeout(250);
    continue;
  }
  if (partie.phase === 'bilan') {
    await hote.waitForTimeout(300);
    await partout(`bilan-${partie.manche}`, { attente: 9800 });
    // Le même dessin partout : on compare ce que chaque page a reçu.
    const dessins = pages.map((p) => { let l = []; for (const m of p.trames) if (m.startsWith('{"t":"dessin"')) l = JSON.parse(m).traits; else if (m.startsWith('{"t":"pose"')) l.push(JSON.parse(m).trait); return JSON.stringify(l); });
    ko(new Set(dessins).size === 1 && dessins[0].length > 50, `manche ${partie.manche} : ${JSON.parse(dessins[0]).length} lignes, le même dessin sur les ${n} écrans`);
    const avant = partie.manche;
    // Plusieurs mots refusés : l'hôte peut en compter un juste, et les points suivent partout.
    const recompter = hote.getByRole('button', { name: 'Compter un mot juste' });
    if (await recompter.count()) {
      const points = JSON.stringify(partie.joueurs.map((j) => j.points));
      await recompter.click();
      await hote.getByRole('dialog').waitFor();
      await hote.vue('recompter');
      await hote.getByRole('dialog').getByRole('button', { name: /«/ }).first().click();
      for (let i = 0; i < 60 && etat(hote).partie.chances.every((c) => !c.juste); i++) await hote.waitForTimeout(50);
      const apres = etat(hote).partie;
      ko(apres.chances.some((c) => c.juste) && JSON.stringify(apres.joueurs.map((j) => j.points)) !== points, 'un mot recompté juste change les points');
    }
    await suite(hote);
    for (let i = 0; i < 100; i++) { const q = etat(hote).partie; if (q.manche !== avant || q.phase === 'fin') break; await hote.waitForTimeout(60); }
    continue;
  }
}
exige(etat(hote).partie.phase === 'fin', 'la partie n’est pas allée au bout');
await partout('fin');
ko(direct > 0, `${direct} lignes vues en direct par tous les autres pendant qu’elles se traçaient`);

// ─── Tout ce qui est passé sur le fil ───
const mots = {};
for (const p of pages) for (const m of p.trames) if (m.startsWith('{"t":"etat"')) { const q = JSON.parse(m).vue.partie; if (q?.bilan) mots[q.manche] = q.bilan; }
let lues = 0, fuites = 0;
for (const p of pages)
  for (const m of p.trames) {
    if (!m.startsWith('{"t":"etat"')) { if (/"(imposteurs|secret|traitre)"/.test(m)) fuites++; continue; }
    const q = JSON.parse(m).vue.partie;
    if (!q || q.phase === 'bilan' || q.phase === 'fin') continue;
    lues++;
    const { mot, imposteurs } = mots[q.manche];
    const moi = q.moi;
    if (moi?.traitre !== imposteurs.includes(moi?.id)) fuites++;
    if (moi?.traitre && m.includes(`"${mot}"`)) fuites++;
    if (/"(imposteurs|secret)":[[{]/.test(m) || (!moi?.traitre && moi?.complices.length)) fuites++;
    if (q.options.vote === 'secret' && (q.bulletins.length || q.scrutins.some((s) => s.votes.some((x) => x.de >= 0)))) fuites++;
    // Le nom d'un traître pas encore démasqué ne doit apparaître nulle part comme coupable.
    if (q.scrutins.some((s) => s.suite === 'revote' && (s.coupables.length || s.accuses.length))) fuites++;
  }
exige(fuites === 0, `${fuites} fuite(s) dans les messages reçus`);
ko(true, `${lues} messages relus chez ${n} personnes : aucun secret, aucun vote avant l’heure (mots : ${Object.values(mots).map((x) => x.mot).join(', ')})`);
for (const p of photos) p.vue.stable();
for (const p of pages) p.vue.erreurs();
for (const p of photos) await planche(p.vue.fichiers, `planche-enligne-${p.taille}-${n}-${p.nom}`, p.taille.endsWith('t') && !p.taille.startsWith('844') ? 844 : 560, p.taille.endsWith('t') ? 9 : 4);
bilan();
await b.close();
