/**
 * Un trait : une suite de points sur la feuille, `x0, y0, x1, y1…`, chacun de 0 à 1.
 * La feuille a les mêmes proportions sur tous les écrans, le dessin est donc le même partout.
 * La page et le salon mesurent le trait avec les mêmes fonctions.
 */

/** Largeur sur hauteur. Un peu plus haute que large : elle remplit un téléphone et tient sur un PC. */
export const RATIO_FEUILLE = 7 / 8;
/** Nombre de points d'un trait. */
export const POINTS_MAX = 1000;
/** Plus court, c'est un doigt qui a glissé, pas une ligne. En largeurs de feuille. */
export const LONGUEUR_MIN = 0.04;
/** Écart minimal entre deux points gardés. */
export const PAS_MIN = 0.006;

export type Encre = 'libre' | 'moyenne' | 'courte';
/** La longueur permise, en largeurs de feuille. « Libre » a quand même un bout, très loin. */
export const LONGUEUR_ENCRE: Record<Encre, number> = { libre: 14, moyenne: 2.4, courte: 1.1 };

export const distance = (x0: number, y0: number, x1: number, y1: number): number =>
  Math.hypot(x1 - x0, (y1 - y0) / RATIO_FEUILLE);

export function longueur(points: readonly number[]): number {
  let l = 0;
  for (let i = 2; i + 1 < points.length; i += 2) l += distance(points[i - 2]!, points[i - 1]!, points[i]!, points[i + 1]!);
  return l;
}

/** Le crayon s'arrête un peu avant le bord : un trait n'est jamais rogné, ni à l'écran ni sur l'image. */
export const MARGE = 0.015;
const borner = (v: number): number => Math.round(Math.min(1 - MARGE, Math.max(MARGE, v)) * 10_000) / 10_000;

/** Un trait qui s'écrit point par point, et s'arrête tout seul au bout de l'encre. */
export class Plume {
  readonly points: number[] = [];
  parcouru = 0;
  constructor(private readonly max: number) {}

  /** Ajoute un point ; faux quand il n'y a plus d'encre ou de place. */
  aller(x: number, y: number): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    let nx = borner(x);
    let ny = borner(y);
    const n = this.points.length;
    if (n === 0) {
      this.points.push(nx, ny);
      return true;
    }
    if (this.fini) return false;
    const ax = this.points[n - 2]!;
    const ay = this.points[n - 1]!;
    let d = distance(ax, ay, nx, ny);
    if (d < PAS_MIN) return true;
    const reste = this.max - this.parcouru;
    if (d > reste) {
      nx = borner(ax + ((nx - ax) * reste) / d);
      ny = borner(ay + ((ny - ay) * reste) / d);
      d = reste;
    }
    this.points.push(nx, ny);
    this.parcouru += d;
    return true;
  }
  /** Plus d'encre, ou trop de points. */
  get fini(): boolean {
    return this.parcouru >= this.max - 1e-6 || this.points.length >= POINTS_MAX * 2;
  }
  /** Ce qui reste, de 1 à 0. */
  get reste(): number {
    return Math.max(0, 1 - Math.max(this.parcouru / this.max, this.points.length / (POINTS_MAX * 2)));
  }
  get valable(): boolean {
    return this.parcouru >= LONGUEUR_MIN;
  }
}

/** Relit un trait venu d'ailleurs : bornes, longueur, nombre de points. `null` s'il ne vaut rien. */
export function relireTrait(points: unknown, encre: Encre): number[] | null {
  if (!Array.isArray(points) || points.length > POINTS_MAX * 2 || points.length % 2 !== 0) return null;
  const p = new Plume(LONGUEUR_ENCRE[encre]);
  for (let i = 0; i < points.length; i += 2) {
    const [x, y] = [points[i], points[i + 1]];
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    p.aller(x, y);
  }
  return p.valable ? p.points : null;
}
