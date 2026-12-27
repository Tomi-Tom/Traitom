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
 * Le tri est fait à la main dans `mots-niveaux.mjs` : seuls les mots de ses trois listes
 * entrent dans le jeu. Undertom donne les thèmes de chaque mot. Le résultat est enregistré
 * dans le dépôt, le jeu n'a donc jamais besoin d'Undertom pour tourner.
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

import { DIFFICILES, FACILES, MOYENS } from './mots-niveaux.mjs';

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

/** Un thème plus maigre que ça ne tient pas une soirée : on ne le propose pas. */
const THEME_MIN = 15;

const niveaux = new Map();
[FACILES, MOYENS, DIFFICILES].forEach((l, i) => {
  // Un mot écrit deux fois garde le niveau le plus facile.
  for (const m of l.split(/[|\n]/).map(cle)) if (m && !niveaux.has(m)) niveaux.set(m, i + 1);
});
const inconnus = [...niveaux.keys()].filter((c) => !mots.has(c));
if (inconnus.length) console.warn('Dans les listes, mais pas chez Undertom :', inconnus.join(' | '));

const gardes = new Map([...mots].filter(([c]) => niveaux.has(c)));
const taille = new Map();
for (const m of gardes.values()) for (const t of m.themes) taille.set(t, (taille.get(t) ?? 0) + 1);
/** Des thèmes au nom de marque : leurs mots restent, rangés ailleurs. */
const MARQUES = new Set(['minecraft', 'animal-crossing', 'clash-royale-clash-of-clans']);
const tient = (t) => !MARQUES.has(t) && (taille.get(t) ?? 0) >= THEME_MIN;
/** Les mots dont le seul thème d'Undertom est trop maigre pour ce jeu. */
const RATTACHES = { cuisine: 'Camembert|Beurre|Gruyère|Fromage râpé|Fromage|Brique de lait|Bouteille de lait|Plateau de fromages|Planche de charcuterie', jeux: 'Quilles', 'moyen-age': 'Arc|Catapulte', sciences: 'Panneau solaire' };
for (const [theme, l] of Object.entries(RATTACHES)) for (const m of l.split('|')) mots.get(cle(m)).themes.add(theme);

// Chaque mot est écrit une fois, dans son premier thème ; les autres thèmes y renvoient.
const blocs = new Map(u.CATEGORIES.map((c) => [c.id, [[], [], []]]));
const renvois = new Map();
const compte = [0, 0, 0];
for (const [c, m] of gardes) {
  const n = niveaux.get(c);
  const [premier, ...autres] = [...m.themes].filter(tient).sort((a, b) => Number(generales.has(b)) - Number(generales.has(a)));
  if (!premier) {
    console.warn('Aucun thème assez fourni pour :', m.mot);
    continue;
  }
  if (/[|(]/.test(m.mot)) throw new Error(`Barre ou parenthèse interdite : ${m.mot}`);
  blocs.get(premier)[n - 1].push(m.mot);
  compte[n - 1] += 1;
  for (const a of autres) renvois.set(a, [...(renvois.get(a) ?? []), m.mot]);
}

const familles = u.FAMILLES.map((f) => ({ id: f.id, nom: f.nom, general: true, themes: f.categories.filter(tient).map((id) => ({ id, nom: u.CATEGORIES.find((c) => c.id === id).nom })) }));
const rayons = u.RAYONS.map((x) => ({ id: `rayon-${x.id}`, nom: x.nom, general: false, themes: x.themes.filter((t) => tient(t.id)).map((t) => ({ id: t.id, nom: t.nom })) })).filter((x) => x.themes.length);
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
console.log(`Gardés pour le dessin : ${compte[0]} faciles, ${compte[1]} moyens, ${compte[2]} difficiles.`);
