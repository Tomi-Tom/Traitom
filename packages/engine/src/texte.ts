/**
 * Les prénoms, et la comparaison tolérante d'un mot tapé avec le mot secret.
 *
 * Reprise d'Undertom : on juge l'idée, pas l'orthographe. Accents, majuscules, ponctuation,
 * articles de tête et pluriels ne comptent pas. Ici on pardonne en plus une faute de frappe
 * (deux pour un long mot) : le traître tape vite, sur un téléphone, devant tout le monde.
 */
export const NOM_MAX = 14;
export const TENTATIVE_MAX = 60;

const ARTICLES = new Set(['le', 'la', 'les', 'l', 'un', 'une', 'des', 'du', 'de', 'd']);

/** Minuscules, sans accents ni ligatures, ponctuation remplacée par des espaces. */
export function aplatir(texte: string): string {
  return texte
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const singulier = (m: string): string => (m.length > 2 && /[sx]$/.test(m) ? m.slice(0, -1) : m);

function sansArticle(texte: string): string[] {
  const mots = aplatir(texte).split(' ').filter(Boolean);
  while (mots.length > 1 && ARTICLES.has(mots[0]!)) mots.shift();
  return mots;
}

/** Les formes sous lesquelles un mot peut être reconnu. */
function formes(texte: string): string[] {
  const mots = sansArticle(texte);
  const tous = aplatir(texte).split(' ').filter(Boolean);
  const f = [mots.map(singulier).join(''), singulier(mots.join(''))];
  if (tous.length > mots.length) f.push(singulier(tous.join('')));
  return f.filter(Boolean);
}

/** Le nombre de fautes de frappe entre deux mots (deux lettres inversées comptent pour une). */
function ecart(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let avant: number[] = [];
  let ligne = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const suivante = [i];
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(ligne[j]! + 1, suivante[j - 1]! + 1, ligne[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, avant[j - 2]! + 1);
      suivante.push(v);
    }
    avant = ligne;
    ligne = suivante;
  }
  return ligne[b.length]!;
}

/** Comme ça se prononce, à peu près : « éléfant », « carote », « kiosk ». */
const alOreille = (m: string): string =>
  m
    .replace(/ph/g, 'f')
    .replace(/qu?|ck/g, 'k')
    .replace(/c(?=[aourlt])/g, 'k')
    .replace(/eau|au/g, 'o')
    .replace(/y/g, 'i')
    .replace(/(.)\1/g, '$1');

/** Vrai si la proposition désigne le mot secret. */
export function memeMot(proposition: string, mot: string): boolean {
  const nu = mot.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const attendues = new Set([...formes(mot), ...(nu ? formes(nu) : [])]);
  return formes(proposition).some((p) =>
    [...attendues].some((m) => {
      if (p === m || (m.length >= 5 && alOreille(p) === alOreille(m))) return true;
      const permis = m.length >= 9 ? 2 : m.length >= 5 ? 1 : 0;
      // La première lettre doit tenir : « Poire » n'est pas « Foire ».
      return permis > 0 && p[0] === m[0] && ecart(p, m) <= permis;
    }),
  );
}

/** Un texte tapé, nettoyé : ni caractères de contrôle, ni espaces en trop, longueur bornée. */
export function nettoyer(texte: string, max: number): string {
  const propre = texte
    .normalize('NFC')
    .replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return [...propre].slice(0, max).join('').trim();
}

/** Deux prénoms de même clé se confondraient à table (« Léa » et « lea »). */
export const cleNom = (nom: string): string => aplatir(nom).replace(/ /g, '') || nom.toLowerCase();
