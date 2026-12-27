// Une partie entière sur un seul appareil : local.mjs <taille> <joueurs> [option=valeur …]
// Les secrets sont lus comme un vrai joueur : en maintenant l'addition.
import { NOMS, album, appareil, bilan, exige, ko, ligne, lire, ouvrir, planche, tracer } from './outils.mjs';

const [T, N, ...regles] = process.argv.slice(2);
const n = Number(N);
const o = Object.fromEntries(regles.map((r) => { const [k, v] = r.split('='); return [k, /^-?\d+$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v]; }));
const votes = String(o.votes ?? 'juste,faux,egal').split(','); delete o.votes;
const clavier = o.clavier; delete o.clavier;
const b = await ouvrir();
const p = await appareil(b, T, { options: { manches: 3, ...o } });
const vue = album(p, `local-${T}-${n}`);
const marque = () => p.evaluate(() => { const t = document.querySelector('.table'); return `${t?.dataset.phase} ${t?.dataset.garde} ${localStorage.getItem('traitom.partie')?.length} ${document.querySelector('.consigne h1')?.innerText}`; });
const suite = async () => {
  await p.waitForSelector('.mains .bouton.crayon:not(:disabled)', { timeout: 15000 });
  const avant = await marque();
  await p.waitForTimeout(clavier ? 500 : 30);
  if (clavier) await p.keyboard.press('Enter');
  else await p.tape('.mains .bouton.crayon:not(:disabled)');
  for (let i = 0; i < 50 && (await marque()) === avant; i++) await p.waitForTimeout(50);
  if (!clavier && (await marque()) === avant && (await p.evaluate(() => !window.__ev.at(-1)?.includes('click')))) {
    p.perdus++;
    console.log(`   appui sans effet (${avant.split(' ')[0]}) : ${JSON.stringify(await p.evaluate(() => window.__ev))}`);
    await p.tape('.mains .bouton.crayon:not(:disabled)');
    for (let i = 0; i < 60 && (await marque()) === avant; i++) await p.waitForTimeout(50);
  }
  if ((await marque()) === avant) {
    console.log(await p.constat(`${T}-${n}`));
    exige(false, `le bouton principal n’a rien fait (${avant} ; ${await p.locator('.erreur').allInnerTexts()} ; actif : ${await p.evaluate(() => document.activeElement?.className)})`);
  }
  await p.waitForTimeout(40);
};
await vue('accueil', { attente: 3600, contraste: true });
await p.tape(p.but(/Mettre la table|Sur un seul/));
await p.waitForSelector('.registre');
for (let i = 0; i < n; i++) {
  if ((await p.locator('.registre input').count()) <= i) await p.tape(p.but('Ajouter une chaise'));
  await p.locator('.registre input').nth(i).fill(NOMS[i]);
}
await vue('preparer');
const max = Math.ceil(n / 2) - 1;
await p.tape(p.but('Distribuer les additions'));
await p.waitForSelector('.table');

const etat = () => p.evaluate(() => JSON.parse(localStorage.getItem('traitom.partie')));
let mot = null, traitres = [], k = 0, lus = 0, manche = 0, coupe = false;
for (let garde = 0; garde < 900; garde++) {
  const phase = await p.phase();
  if (phase === 'fin') break;
  const s = await etat();
  // Qu'on se passe l'appareil ou qu'on dessine, la page ne contient jamais le mot.
  if (mot && !['bilan', 'fin', 'chance', 'depouillement'].includes(phase)) exige(!(await p.evaluate((m) => { const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) if (w.currentNode.data.trim() === m) return true; return false; }, mot)), `« ${mot} » se lit pendant ${phase}`);
  if (phase === 'garde') { await vue('passe'); await suite(); continue; }
  if (phase === 'distribution') {
    if (lus === 0) { mot = null; traitres = []; k = 0; manche++; await vue('distribution', { contraste: true }); }
    const qui = await p.locator('.addition-pour').innerText();
    const l = await lire(p, async () => { const t = await p.locator('.addition-mot').innerText(); await vue(t.startsWith('Tu es') ? 'traitre' : 'mot', { contraste: true }); });
    if (l.traitre) traitres.push(qui); else { exige(mot === null || mot === l.mot, 'deux mots différents dans la même manche'); mot = l.mot; }
    lus++;
    if (lus === 2 && !coupe) {
      // L'appareil se recharge au milieu : la partie revient, le secret non.
      coupe = true;
      await p.reload(); await p.waitForSelector('.table');
      ko(!(await p.locator('.addition-dedans').count()), 'après un rechargement, aucun secret à l’écran');
      await lire(p);
    }
    await suite();
    if (lus === n) {
      lus = 0;
      exige(traitres.length >= 1 && traitres.length <= max, `${traitres.length} traître(s) à ${n}`);
      if (typeof o.imposteurs === 'number') ko(traitres.length === Math.min(o.imposteurs, max), `${traitres.length} traître(s) distribué(s)`);
    }
    continue;
  }
  if (phase === 'dessin') {
    const qui = s.joueurs.find((j) => j.id === s.manche.ordre[s.manche.rang]).nom;
    if (k === 0 && !o.imposteurCommence) ko(!traitres.includes(qui), `manche ${manche} : ${qui} commence, et a le mot`);
    if (k === 0) await vue('feuille-vide', { contraste: true });
    await tracer(p, ligne(k), { milieu: k === n + 1 ? () => vue('trait-en-cours') : null });
    await p.waitForSelector('.mains .deux', { timeout: 4000 }).catch(() => exige(false, `la ligne ${k + 1} n’est pas prise`));
    if (k === 1) {
      await vue('refaire', { contraste: true });
      if (clavier) { await p.waitForTimeout(500); await p.keyboard.press('z'); } else await p.tape(p.but('Refaire'));
      ko(!(await p.locator('.mains .deux').count()), 'refaire efface la ligne');
      await tracer(p, ligne(k));
    } else if (manche === 2 && !clavier) {
      // Toute une manche où chacun hésite : trait, refaire, trait, poser, sans temps mort.
      await p.tape(p.but('Refaire'));
      exige(!(await p.locator('.mains .deux').count()), `refaire n’a rien fait à la ligne ${k + 1}`);
      await tracer(p, ligne(k));
    }
    k++;
    await suite();
    if (k === 2 * n - 1) await vue('dessin-avance', { contraste: true });
    continue;
  }
  if (phase === 'vote') {
    const mode = votes[(manche - 1) % votes.length];
    const moi = s.joueurs.find((j) => j.id === s.joueurs.filter((x) => !x.parti && !s.manche.bulletins.some((v) => v.de === x.id))[0].id).nom;
    const libres = await p.locator('.convives button.place').evaluateAll((l) => l.map((e) => e.closest('.convive').dataset.joueur));
    const combien = Number((await p.locator('.mains .bouton.crayon').innerText()).match(/\d+/)?.[0] ?? 1);
    const ordre = mode === 'juste' ? [...libres].sort((a, z) => traitres.includes(z) - traitres.includes(a)) : mode === 'faux' ? [...libres].sort((a, z) => traitres.includes(a) - traitres.includes(z)) : [...libres.slice((s.manche.bulletins.length + 1) % libres.length), ...libres];
    exige(!libres.includes(moi), 'on peut voter contre soi');
    for (const q of ordre.slice(0, combien)) await p.tape(`.convive[data-joueur="${q}"] button.place`);
    await vue('vote', { contraste: true });
    await suite();
    continue;
  }
  if (phase === 'depouillement') {
    await vue(`compte-${votes[(manche - 1) % votes.length]}`, { attente: 500 });
    await p.waitForSelector('.mains .bouton.crayon:not(:disabled)', { timeout: 15000 });
    await vue(`verdict-${votes[(manche - 1) % votes.length]}`, { contraste: true, attente: 700 });
    await suite();
    continue;
  }
  if (phase === 'chance') {
    await vue('chance', { contraste: true });
    if (manche === 1) await p.locator('#tentative').fill('un ' + mot.toLowerCase()); else await p.locator('#tentative').fill('Aspirateur');
    await p.tape(p.but('C’est ça'));
    await p.waitForTimeout(100);
    continue;
  }
  if (phase === 'bilan') {
    ko((await p.locator('.mot-revele strong').innerText()).trim() === mot, `manche ${manche} : le bilan dit bien « ${mot} », traître(s) ${traitres.join(', ')}`);
    await vue(`rejeu`, { attente: 1700 });
    await p.waitForTimeout(300);
    await vue(`bilan-${manche}`, { attente: 9500, contraste: true });
    await suite();
    continue;
  }
  exige(false, `écran inattendu : ${phase}`);
}
ko(manche === (o.manches ?? 3) || o.manches === 0, `${manche} manches jouées`);
await vue('fin', { contraste: true });
ko(true, 'le mot n’a jamais été dans la page hors de l’addition ouverte');
vue.stable();
if (p.perdus) console.log(`   ${p.perdus} appui(s) avalé(s) par le navigateur, refait(s)`);
ko(p.perdus === 0, 'chaque appui compte, même juste après un trait');
vue.erreurs();
await planche(vue.fichiers, `planche-local-${T}-${n}`, T.endsWith('t') && !T.startsWith('844') ? 844 : 560, T.endsWith('t') && !T.startsWith('844') ? 9 : 4);
bilan();
await b.close();
