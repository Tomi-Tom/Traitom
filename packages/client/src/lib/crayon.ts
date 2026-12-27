/**
 * Le crayon gras. Un trait n'est pas une ligne de couleur unie : la cire accroche les bosses
 * du papier et saute les creux. On fabrique une fois le relief du papier (le grain), puis,
 * pour chaque couleur, trois encrages qui en laissent voir plus ou moins : le bord du trait,
 * où la mine effleure, le corps, et le cœur, où elle appuie.
 *
 * Les encrages sont posés en motif fixe sur la feuille : redessiner un bout de trait par-dessus
 * lui-même ne change rien, on peut donc le tracer au fur et à mesure.
 */
import { RATIO_FEUILLE, distance } from '@traitom/engine';

const COTE = 256;

/** Un bruit doux qui se raccorde à ses bords, de maille `pas`. */
function bruit(pas: number, graine: number): Float32Array {
  const n = Math.max(2, Math.round(COTE / pas));
  const v = new Float32Array(n * n);
  let s = graine >>> 0;
  for (let i = 0; i < v.length; i++) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    v[i] = ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  }
  const r = new Float32Array(COTE * COTE);
  for (let y = 0; y < COTE; y++) {
    const fy = (y / COTE) * n;
    const y0 = Math.floor(fy);
    const ty = fy - y0;
    for (let x = 0; x < COTE; x++) {
      const fx = (x / COTE) * n;
      const x0 = Math.floor(fx);
      const tx = fx - x0;
      const a = v[(y0 % n) * n + (x0 % n)]!;
      const b = v[(y0 % n) * n + ((x0 + 1) % n)]!;
      const c = v[((y0 + 1) % n) * n + (x0 % n)]!;
      const d = v[((y0 + 1) % n) * n + ((x0 + 1) % n)]!;
      const ex = tx * tx * (3 - 2 * tx);
      const ey = ty * ty * (3 - 2 * ty);
      r[y * COTE + x] = (a + (b - a) * ex) * (1 - ey) + (c + (d - c) * ex) * ey;
    }
  }
  return r;
}

/** Le relief du papier, étalé pour que « 0,3 » veuille bien dire « trois dixièmes de la surface ». */
function relief(echelle: number): Float32Array {
  const fin = bruit(1.7 * echelle, 11);
  const moyen = bruit(3.4 * echelle, 23);
  const large = bruit(9 * echelle, 47);
  const h = new Float32Array(COTE * COTE);
  for (let i = 0; i < h.length; i++) h[i] = fin[i]! * 0.5 + moyen[i]! * 0.36 + large[i]! * 0.14;
  const tri = Float32Array.from(h).sort();
  for (let i = 0; i < h.length; i++) {
    let [bas, haut] = [0, tri.length];
    while (bas < haut) {
      const m = (bas + haut) >> 1;
      if (tri[m]! < h[i]!) bas = m + 1;
      else haut = m;
    }
    h[i] = bas / tri.length;
  }
  return h;
}

const reliefs = new Map<number, Float32Array>();
const teintes = new Map<number, Float32Array>();

function rvb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

type Encrage = [CanvasPattern, CanvasPattern, CanvasPattern];
const encrages = new WeakMap<CanvasRenderingContext2D, Map<string, Encrage>>();
/** Part de la surface couverte : au bord, dans le corps, au cœur du trait. */
const COUVERTURE = [0.34, 0.72, 0.93] as const;

function encrage(ctx: CanvasRenderingContext2D, couleur: string, echelle: number): Encrage | null {
  let parCouleur = encrages.get(ctx);
  if (!parCouleur) encrages.set(ctx, (parCouleur = new Map()));
  const cle = `${couleur} ${echelle}`;
  const deja = parCouleur.get(cle);
  if (deja) return deja;
  let h = reliefs.get(echelle);
  if (!h) reliefs.set(echelle, (h = relief(echelle)));
  let t = teintes.get(echelle);
  if (!t) teintes.set(echelle, (t = bruit(14 * echelle, 91)));
  const [r, v, b] = rvb(couleur);
  const motifs: CanvasPattern[] = [];
  for (const part of COUVERTURE) {
    const toile = document.createElement('canvas');
    toile.width = toile.height = COTE;
    const c = toile.getContext('2d');
    if (!c) return null;
    const image = c.createImageData(COTE, COTE);
    for (let i = 0; i < h.length; i++) {
      const a = Math.min(1, Math.max(0, (part - h[i]!) / 0.07 + 0.5));
      // La cire est un peu plus claire là où elle est mince.
      const clair = (t[i]! - 0.5) * 26 + (h[i]! - 0.35) * 20;
      image.data[i * 4] = r + clair;
      image.data[i * 4 + 1] = v + clair;
      image.data[i * 4 + 2] = b + clair;
      image.data[i * 4 + 3] = a * 255;
    }
    c.putImageData(image, 0, 0);
    const motif = ctx.createPattern(toile, 'repeat');
    if (!motif) return null;
    motifs.push(motif);
  }
  const e = motifs as Encrage;
  parCouleur.set(cle, e);
  return e;
}

/** L'épaisseur d'un trait, en largeurs de feuille. */
export const EPAISSEUR = 0.0165;

/** Où en est un trait qu'on dessine petit à petit. */
export interface Avance {
  /** Nombre de points déjà peints. */
  fait: number;
  parcouru: number;
}

/**
 * Peint un trait, ou sa suite : `avance` retient où on en était. `fin` : on peint aussi
 * le dernier bout, sinon on attend le point suivant pour bien arrondir.
 */
export function peindre(
  ctx: CanvasRenderingContext2D,
  points: readonly number[],
  couleur: string,
  largeur: number,
  { avance = { fait: 0, parcouru: 0 }, fin = true, epaisseur = EPAISSEUR, jusqua = points.length / 2 }: { avance?: Avance; fin?: boolean; epaisseur?: number; jusqua?: number } = {},
): Avance {
  const hauteur = largeur / RATIO_FEUILLE;
  const motifs = encrage(ctx, couleur, Math.max(1, Math.round(((window.devicePixelRatio || 1) + 0.2) * 2) / 2));
  if (!motifs) return { fait: jusqua, parcouru: 0 };
  const base = Math.max(epaisseur * largeur, 4.2 * (window.devicePixelRatio || 1));
  const X = (i: number) => points[i * 2]! * largeur;
  const Y = (i: number) => points[i * 2 + 1]! * hauteur;
  let { fait, parcouru } = avance;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const bout = (tracer: () => void) => {
    // La main n'appuie jamais pareil : l'épaisseur respire le long du trait.
    const w = base * (1 + 0.13 * Math.sin(parcouru * 19) + 0.08 * Math.sin(parcouru * 47 + 1.3));
    [1.22, 0.96, 0.56].forEach((k, i) => {
      ctx.strokeStyle = motifs[i]!;
      ctx.lineWidth = w * k;
      ctx.beginPath();
      tracer();
      ctx.stroke();
    });
  };
  for (let i = fait; i < jusqua; i++) {
    if (i === 0) {
      bout(() => {
        ctx.moveTo(X(0), Y(0));
        ctx.lineTo(X(0) + 0.01, Y(0));
      });
      continue;
    }
    parcouru += distance(points[i * 2 - 2]!, points[i * 2 - 1]!, points[i * 2]!, points[i * 2 + 1]!);
    const mx = (X(i - 1) + X(i)) / 2;
    const my = (Y(i - 1) + Y(i)) / 2;
    bout(() => {
      if (i === 1) {
        ctx.moveTo(X(0), Y(0));
        ctx.lineTo(mx, my);
      } else {
        ctx.moveTo((X(i - 2) + X(i - 1)) / 2, (Y(i - 2) + Y(i - 1)) / 2);
        ctx.quadraticCurveTo(X(i - 1), Y(i - 1), mx, my);
      }
    });
  }
  fait = Math.max(fait, jusqua);
  if (fin && jusqua > 1)
    bout(() => {
      ctx.moveTo((X(jusqua - 2) + X(jusqua - 1)) / 2, (Y(jusqua - 2) + Y(jusqua - 1)) / 2);
      ctx.lineTo(X(jusqua - 1), Y(jusqua - 1));
    });
  return { fait, parcouru };
}

/** Peint un trait entier sur une toile de passage, puis le pose en laissant voir ceux d'en dessous. */
export function poserTrait(
  ctx: CanvasRenderingContext2D,
  passage: CanvasRenderingContext2D,
  points: readonly number[],
  couleur: string,
  largeur: number,
  { voile = 1, jusqua = points.length / 2, epaisseur = EPAISSEUR }: { voile?: number; jusqua?: number; epaisseur?: number } = {},
): void {
  if (jusqua < 1) return;
  const { width, height } = passage.canvas;
  passage.clearRect(0, 0, width, height);
  peindre(passage, points, couleur, largeur, { jusqua, epaisseur });
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = voile;
  ctx.drawImage(passage.canvas, 0, 0);
  ctx.restore();
}

/** Un chemin SVG (M, L, Q, C, en absolu) devient une suite de points de feuille. */
export function aplatirChemin(d: string, largeur: number, hauteur: number): number[] {
  const n = d.match(/[MLQC]|-?\d+(\.\d+)?/g) ?? [];
  const p: number[] = [];
  let [x, y] = [0, 0];
  let ordre = 'M';
  let i = 0;
  const lire = () => Number(n[i++]);
  const point = (a: number, b: number) => p.push(a / largeur, b / hauteur);
  while (i < n.length) {
    if (/[MLQC]/.test(n[i]!)) ordre = n[i++]!;
    const depart = [x, y] as const;
    const c = ordre === 'C' ? [lire(), lire(), lire(), lire()] : ordre === 'Q' ? [lire(), lire()] : [];
    x = lire();
    y = lire();
    if (ordre === 'M') {
      point(x, y);
      continue;
    }
    const pas = Math.max(2, Math.round(Math.hypot(x - depart[0], y - depart[1], ...(c.length ? [c[0]! - depart[0], c[1]! - depart[1]] : [])) / (largeur * 0.012)));
    for (let k = 1; k <= pas; k++) {
      const t = k / pas;
      const u = 1 - t;
      if (ordre === 'L') point(depart[0] + (x - depart[0]) * t, depart[1] + (y - depart[1]) * t);
      else if (ordre === 'Q') point(u * u * depart[0] + 2 * u * t * c[0]! + t * t * x, u * u * depart[1] + 2 * u * t * c[1]! + t * t * y);
      else
        point(
          u ** 3 * depart[0] + 3 * u * u * t * c[0]! + 3 * u * t * t * c[2]! + t ** 3 * x,
          u ** 3 * depart[1] + 3 * u * u * t * c[1]! + 3 * u * t * t * c[3]! + t ** 3 * y,
        );
    }
  }
  return p;
}
