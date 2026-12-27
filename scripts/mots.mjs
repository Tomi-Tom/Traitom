/**
 * Fabrique `packages/engine/src/mots-donnees.ts` à partir de la réserve d'Undertom.
 *
 *   npm run mots                         (Undertom rangé à côté de Traitom)
 *   npm run mots -- ../autre/Undertom
 *
 * Undertom range ses mots par paires ; ici on dessine un mot à la fois. Le script lit
 * toutes les paires, garde chaque mot une seule fois avec tous ses thèmes, et lui donne
 * une difficulté DE DESSIN, qui n'a rien à voir avec celle d'Undertom : « Solitude » est
 * un mot facile à dire et presque impossible à dessiner.
 *
 * Rien n'est jeté : ce qui se dessine mal passe en difficile. Le résultat est enregistré
 * dans le dépôt, le jeu n'a donc jamais besoin d'Undertom pour tourner.
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

import { DURS, FACILES, MOYENS, NIVEAUX } from './mots-niveaux.mjs';

const undertom = path.resolve(process.argv[2] ?? '../Undertom');
const sortie = path.resolve('packages/engine/src/mots-donnees.ts');

const r = await build({ entryPoints: [path.join(undertom, 'packages/engine/src/mots.ts')], bundle: true, format: 'esm', write: false, logLevel: 'error' });
const u = await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);

const cle = (m) => m.normalize('NFC').toLowerCase().replace(/[’']/g, '’').replace(/[\s\u00a0-]+/g, ' ').trim();
const sansPrecision = (m) => m.replace(/\s*\([^)]*\)\s*$/, '').trim() || m;
const generales = new Set(u.IDS_GENERALES);

/** clé → { mot, themes, d } ; `d` : la plus petite difficulté d'Undertom. */
const mots = new Map();
let lus = 0;
function ajouter(brut, theme, d) {
  lus += 1;
  // « Crocodile (One Piece) » n'est pas un mot de plus quand « Crocodile » est déjà dans One Piece.
  const nu = mots.get(cle(sansPrecision(brut)));
  const c = nu?.themes.has(theme) ? cle(sansPrecision(brut)) : cle(brut);
  const deja = mots.get(c);
  if (deja) {
    deja.themes.add(theme);
    deja.d = Math.min(deja.d, d);
  } else mots.set(c, { mot: brut.replace(/'/g, '’'), themes: new Set([theme]), d });
}
for (const p of u.PAIRES) if (!p.lien) for (const m of p.mots) ajouter(m, p.categorie, p.difficulte);
for (const p of u.PAIRES) if (p.lien) p.mots.forEach((m, i) => ajouter(m, p.lien[i], p.difficulte));

const listes = [FACILES, MOYENS, DURS].map((l) => new Set(l.split('|').map(cle)));
const inconnus = listes.flatMap((l) => [...l]).filter((c) => !mots.has(c));
if (inconnus.length) console.warn('Dans les listes, mais pas chez Undertom :', inconnus.join(' | '));

function niveau(c, m) {
  if (listes[2].has(c)) return 3;
  if (listes[1].has(c)) return 2;
  if (listes[0].has(c)) return 1;
  const g = [...m.themes].find((t) => generales.has(t));
  if (g) return m.mot.length > 24 ? 3 : NIVEAUX[g][m.d - 1];
  // Un thème précis se coche exprès : ses vedettes sont moyennes, le reste est difficile.
  return m.d === 1 && m.mot.length <= 22 ? 2 : 3;
}

// Chaque mot est écrit une fois, dans son premier thème ; les autres thèmes y renvoient.
const blocs = new Map(u.CATEGORIES.map((c) => [c.id, [[], [], []]]));
const renvois = new Map();
const compte = [0, 0, 0];
const parDefaut = [0, 0, 0];
for (const [c, m] of mots) {
  const n = niveau(c, m);
  const [premier, ...autres] = [...m.themes].sort((a, b) => Number(generales.has(b)) - Number(generales.has(a)));
  if (m.mot.includes('|')) throw new Error(`Barre interdite : ${m.mot}`);
  blocs.get(premier)[n - 1].push(m.mot);
  compte[n - 1] += 1;
  if (generales.has(premier)) parDefaut[n - 1] += 1;
  for (const a of autres) renvois.set(a, [...(renvois.get(a) ?? []), m.mot]);
}

const familles = u.FAMILLES.map((f) => ({ id: f.id, nom: f.nom, general: true, themes: f.categories.map((id) => ({ id, nom: u.CATEGORIES.find((c) => c.id === id).nom })) }));
const rayons = u.RAYONS.map((x) => ({ id: `rayon-${x.id}`, nom: x.nom, general: false, themes: x.themes.map((t) => ({ id: t.id, nom: t.nom })) }));
const s = (x) => `'${x.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
let t = `/* Fabriqué par scripts/mots.mjs à partir des mots d'Undertom. Ne pas modifier à la main. */

/** [thème, nom, faciles, moyens, difficiles, mots déjà écrits dans un autre thème] */
export type ThemeBrut = readonly [string, string, string, string, string, string];

export interface RayonBrut {
  id: string;
  nom: string;
  /** Coché d'office. */
  general: boolean;
  themes: readonly ThemeBrut[];
}

export const RAYONS_BRUTS: readonly RayonBrut[] = [
`;
for (const f of [...familles, ...rayons]) {
  t += `  {\n    id: ${s(f.id)},\n    nom: ${s(f.nom)},\n    general: ${f.general},\n    themes: [\n`;
  for (const th of f.themes) {
    const b = blocs.get(th.id);
    t += `      [\n        ${s(th.id)},\n        ${s(th.nom)},\n${[...b, renvois.get(th.id) ?? []].map((l) => `        ${s(l.join('|'))},\n`).join('')}      ],\n`;
  }
  t += '    ],\n  },\n';
}
fs.writeFileSync(sortie, `${t}];\n`);
console.log(`${u.PAIRES.length} paires, ${lus} mots lus, ${mots.size} mots différents.`);
console.log(`Dessin : ${compte[0]} faciles, ${compte[1]} moyens, ${compte[2]} difficiles. Cochés d'office : ${parDefaut.join(' / ')}.`);
