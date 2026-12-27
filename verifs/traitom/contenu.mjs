// Tout ce qui se lit hors de la partie, et chaque réglage touché une fois : contenu.mjs <taille>
import { NOMS, album, appareil, bilan, ko, ligne, lire, ouvrir, planche, tracer } from './outils.mjs';

const T = process.argv[2];
const b = await ouvrir();
const p = await appareil(b, T, { calme: true });
const vue = album(p, `contenu-${T}`);
const bas = (sel) => p.locator(sel).evaluate((e) => { e.scrollTop = e.scrollHeight; });
await p.waitForTimeout(600);
await vue('accueil', { contraste: true });
// Gribouiller sur l'accueil.
await tracer(p, ligne(3));
await p.waitForTimeout(200);
ko((await p.locator('.accueil .feuille-prise[data-peut]').count()) === 1, 'on gribouille sur l’accueil, et le crayon suivant est prêt');
await p.tape(p.but('Comment on joue'));
await vue('regles', { contraste: true });
await bas('.feuillet-corps');
await vue('regles-bas', { contraste: true });
await p.keyboard.press('Escape');
ko(!(await p.locator('[role=dialog]').count()), 'Échap ferme les règles');
await p.tape(p.but('Les mots'));
await p.waitForSelector('.rayonnage .rayon', { timeout: 20000 });
await vue('mots', { contraste: true });
await p.tape(p.locator('.rayon summary').first());
await vue('mots-rayon', { contraste: true });
await p.tape(p.locator('.rayon .voir').first());
await vue('mots-extrait');
const avant = await p.locator('.total').innerText();
await p.locator('.recherche input').fill('dino');
await vue('mots-recherche', { contraste: true });
await p.tape(p.locator('.rayon .case').first());
ko((await p.locator('.total').innerText()) !== avant, `cocher un thème change le compte (${(await p.locator('.total').innerText()).slice(0, 60)})`);
await p.tape(p.but('Garder ces mots'));
ko((await p.evaluate(() => JSON.parse(localStorage.getItem('traitom.options')).themes.length)) > 0, 'les thèmes choisis sont gardés');
if (await p.locator('.menu-accueil .porte').count()) { await p.tape(p.but('Rejoindre')); await vue('porte-erreur', { contraste: true }); } else { await p.tape(p.but('Chacun le sien')); await p.waitForSelector('.porte'); await vue('porte', { contraste: true }); await p.tape(p.but('Rejoindre')); await vue('porte-erreur', { contraste: true }); await p.tape('.retour'); }

// ─── La carte, un réglage après l'autre ───
await p.tape(p.but(/Mettre la table|Sur un seul/));
await p.waitForSelector('.carte');
await vue('preparer-vide', { contraste: true });
await p.tape(p.but('Distribuer les additions'));
await vue('preparer-erreur');
for (let i = 0; i < 7; i++) {
  if ((await p.locator('.registre input').count()) <= i) await p.tape(p.but('Ajouter une chaise'));
  await p.locator('.registre input').nth(i).fill(NOMS[i]);
}
const lues = () => p.evaluate(() => JSON.parse(localStorage.getItem('traitom.options')));
const groupes = ['', 'Les mots', 'Le crayon', 'Le traître', 'Le vote', 'La partie'];
const bouge = new Set();
let av = await lues();
for (const g of groupes) {
  const zone = g ? p.locator('.groupe', { has: p.locator('summary strong', { hasText: new RegExp(`^${g}$`) }) }) : p.locator('.carte-dedans > .choix');
  if (g) await p.tape(zone.locator('summary'));
  const l = zone.locator('label');
  const c = await l.count();
  for (let i = 0; i < c; i++) {
    if (await l.nth(i).evaluate((e) => e.classList.contains('pris') || e.querySelector('input').type === 'radio' && e.querySelector('input').checked)) continue;
    await p.tape(l.nth(i));
    const ap = await lues();
    for (const k of Object.keys(ap)) if (JSON.stringify(ap[k]) !== JSON.stringify(av[k])) bouge.add(k);
    av = ap;
  }
  // Ce qui est choisi doit se voir : un rond, et un seul, par réglage (les cases à cocher ont leur coche).
  const ronds = await zone.locator(g ? '.choix' : ':scope').evaluateAll((l) => l.map((f) => { const l = [...f.querySelectorAll('label:not(.case)')]; return !l.length || l.filter((e) => e.querySelector('input').checked).length === 1 && l.every((e) => (getComputedStyle(e.querySelector('path')).visibility === 'visible') === e.querySelector('input').checked); }));
  ko(ronds.every(Boolean), `${g || 'en haut'} : le choix en cours est entouré (${ronds.length} réglages)`);
  await vue(`carte-${g ? g.toLowerCase().replace(/[^a-z]/g, '') : 'haut'}`, { contraste: true, attente: 200 });
  if (g) await p.tape(zone.locator('summary'));
}
const attendus = ['lignes', 'imposteurs', 'temps', 'encre', 'theme', 'imposteurCommence', 'complices', 'derniereChance', 'vote', 'apresVote', 'egalite', 'ordre', 'niveaux', 'manches'];
ko(attendus.every((k) => bouge.has(k)), `chaque réglage se change et se garde${attendus.filter((k) => !bouge.has(k)).map((k) => ` (pas ${k})`).join('')}`);

// ─── La pause, en pleine partie ───
await p.evaluate(() => localStorage.setItem('traitom.options', JSON.stringify({ lignes: 1, temps: 0 })));
await p.reload();
await p.waitForSelector('.registre');
for (let i = 0; i < 3; i++) await p.locator('.registre input').nth(i).fill(NOMS[i]);
await p.tape(p.but('Distribuer les additions'));
await p.waitForSelector('.table');
await p.tape(p.but('Menu'));
await vue('pause', { contraste: true });
await p.tape(p.but('Débarrasser la table'));
await vue('pause-confirmer');
await p.keyboard.press('Escape');
// Le retour du téléphone ouvre la pause, il ne quitte pas la partie.
await p.goBack().catch(() => null);
await p.waitForTimeout(200);
ko((await p.locator('.table').count()) === 1 && (await p.locator('[role=dialog]').count()) === 1, 'le bouton retour ouvre la pause et garde la partie');
await p.keyboard.press('Escape');
// L'appareil est retourné ou mis de côté pendant qu'on lit : l'addition se referme.
const r = await p.locator('.addition-prise').boundingBox();
await p.bas(r.x + r.width / 2, r.y + r.height / 2);
await p.waitForSelector('.addition-dedans');
await p.evaluate(() => window.dispatchEvent(new Event('blur')));
await p.waitForTimeout(80);
ko(!(await p.locator('.addition-dedans').count()), 'l’addition se referme quand on quitte la page');
await p.haut();
await lire(p);
const [w, h] = [p.viewportSize().width, p.viewportSize().height];
await p.bas(r.x + r.width / 2, r.y + r.height / 2);
await p.waitForSelector('.addition-dedans');
await p.setViewportSize({ width: h, height: w });
await p.waitForTimeout(150);
ko(!(await p.locator('.addition-dedans').count()), 'l’addition se referme quand on tourne l’appareil');
await p.haut();
await p.setViewportSize({ width: w, height: h });
// Dix gestes de zoom ou de défilement sur la feuille ne bougent pas la page.
ko((await p.evaluate(() => scrollY === 0 && (visualViewport?.scale ?? 1) === 1)), 'la page n’a ni défilé ni zoomé');
await p.reload();
await p.waitForSelector('.table');
await p.tape(p.but('Menu'));
await p.tape(p.but('Revenir à l’accueil'));
await vue('accueil-reprise', { contraste: true });
await p.tape(p.but(/Reprendre la partie/));
ko((await p.locator('.table').count()) === 1, 'la partie se reprend depuis l’accueil');
vue.erreurs();
await planche(vue.fichiers, `planche-contenu-${T}`, T.endsWith('t') && !T.startsWith('844') ? 844 : 560, T.endsWith('t') && !T.startsWith('844') ? 9 : 4);
bilan();
await b.close();
