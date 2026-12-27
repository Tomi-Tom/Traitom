/**
 * Les douze crayons de la table. Une couleur ne suffit pas (on peut les confondre, ou ne pas
 * les voir) : chaque crayon porte aussi un signe, une chose qu'on trouve dans une assiette.
 */
import { aplatirChemin, peindre } from './crayon.js';

export interface Signe {
  nom: string;
  /** La cire, sur le papier blanc. */
  couleur: string;
  /** Assez sombre pour écrire dessus en blanc, ou avec sur du papier. */
  fonce: string;
  /** Un dessin en quelques traits, dans un carré de 100. */
  dessin: string[];
}

export const SIGNES: readonly Signe[] = [
  { nom: 'tomate', couleur: '#dc2f1f', fonce: '#a81c10', dessin: ['M50 32 C24 22 10 42 14 62 C18 84 38 92 52 90 C74 90 90 72 86 52 C84 34 68 24 50 32', 'M32 24 C40 32 46 32 50 32 C54 26 56 18 62 12 M50 32 C58 32 66 30 72 24'] },
  { nom: 'sardine', couleur: '#1f5fc4', fonce: '#174a9c', dessin: ['M10 50 C28 26 58 26 74 48 C80 54 86 60 92 66 M10 50 C28 74 58 74 74 52 C80 46 86 40 92 32 C88 44 88 54 92 66', 'M26 46 C27 45 28 46 27 47'] },
  { nom: 'olive', couleur: '#6b8415', fonce: '#4d6010', dessin: ['M20 62 C16 38 44 18 66 26 C86 34 86 62 66 76 C48 90 24 84 20 62', 'M52 44 C62 40 68 50 60 56 C52 60 46 50 52 44', 'M70 28 C74 20 82 14 90 12'] },
  { nom: 'aubergine', couleur: '#6d2f96', fonce: '#58237b', dessin: ['M62 30 C52 44 30 46 20 64 C12 82 34 96 54 86 C76 76 84 54 78 36', 'M56 28 C62 38 72 40 84 36 C78 32 74 28 72 22 C74 16 78 12 84 8 M72 22 C66 22 60 24 56 28'] },
  { nom: 'carotte', couleur: '#ee7410', fonce: '#a94a04', dessin: ['M60 34 C44 50 28 70 14 90 C36 80 56 64 70 46 C74 36 68 30 60 34', 'M66 34 C66 24 68 14 74 8 M68 34 C74 26 82 20 92 18', 'M46 54 L54 62'] },
  { nom: 'menthe', couleur: '#0c9488', fonce: '#0a6b62', dessin: ['M18 84 C14 48 36 20 82 14 C86 56 62 84 26 78', 'M16 90 C32 66 48 48 68 30', 'M40 58 C38 50 38 46 40 42 M40 58 C48 60 54 60 60 58'] },
  { nom: 'radis', couleur: '#dd2a80', fonce: '#ad1660', dessin: ['M48 38 C28 36 20 56 32 70 C40 78 44 84 46 94 C50 84 56 78 64 70 C76 56 68 36 48 38', 'M48 38 C40 26 34 16 22 12 M48 38 C48 24 50 14 54 6 M48 38 C58 28 66 22 78 20'] },
  { nom: 'café', couleur: '#84512a', fonce: '#643a1b', dessin: ['M18 42 C18 70 24 86 44 86 C66 86 70 70 70 42 C54 46 34 46 18 42', 'M70 50 C90 44 94 68 68 70', 'M36 30 C30 22 42 18 36 8 M52 30 C46 22 58 18 52 8'] },
  { nom: 'citron', couleur: '#d6a400', fonce: '#7a5c00', dessin: ['M10 56 C16 54 20 48 24 40 C36 22 64 22 76 40 C80 46 86 48 92 46 C88 52 86 58 80 64 C68 82 38 84 26 68 C20 62 16 58 10 56', 'M40 42 C44 38 48 36 54 36'] },
  { nom: 'moule', couleur: '#262a3d', fonce: '#1b1e2e', dessin: ['M50 10 C22 28 14 62 30 84 C40 94 60 94 70 84 C86 62 78 28 50 10', 'M50 18 C36 40 32 62 40 82 M50 18 C64 40 68 62 60 82'] },
  { nom: 'glaçon', couleur: '#39a0e2', fonce: '#14649b', dessin: ['M16 34 L50 18 L86 32 L84 72 L50 90 L18 74 L16 34 L52 48 L86 32', 'M52 48 L50 90'] },
  { nom: 'petit pois', couleur: '#38a63e', fonce: '#1f7026', dessin: ['M8 38 C24 76 70 84 94 42 C70 58 36 56 8 38', 'M36 58 C32 50 44 46 46 54 C46 62 38 64 36 58 M56 60 C52 52 64 48 66 56 C66 64 58 66 56 60', 'M8 38 C6 32 8 26 12 22'] },
];

export const signe = (i: number): Signe => SIGNES[((i % SIGNES.length) + SIGNES.length) % SIGNES.length]!;

const images = new Map<number, string>();
/** Le signe, dessiné avec le même crayon que sur la feuille. */
export function imageSigne(i: number): string | null {
  const deja = images.get(i);
  if (deja) return deja;
  const cote = 160;
  const toile = document.createElement('canvas');
  toile.width = toile.height = cote;
  const ctx = toile.getContext('2d');
  if (!ctx) return null;
  const s = signe(i);
  // Le crayon raisonne en feuille (7 sur 8) : on lui donne un carré.
  for (const d of s.dessin)
    for (const morceau of d.split(/(?=M)/)) peindre(ctx, aplatirChemin(morceau, 100, 100 / (7 / 8)), s.couleur, cote, { epaisseur: 0.075 });
  const url = toile.toDataURL();
  images.set(i, url);
  return url;
}
