/** La réserve de mots : thèmes, difficultés, et le tirage. Les données viennent de `scripts/mots.mjs`. */
import { RAYONS_BRUTS } from './mots-donnees.js';
import type { MotTire, Niveau } from './partie.js';
import { Hasard } from './rng.js';
import { aplatir } from './texte.js';

export interface Theme {
  id: string;
  nom: string;
  /** Combien de mots, par difficulté : faciles, moyens, difficiles. */
  compte: readonly [number, number, number];
}
export interface Rayon {
  id: string;
  nom: string;
  /** Les rayons du quotidien, cochés d'office. */
  general: boolean;
  themes: readonly Theme[];
}
interface Mot {
  mot: string;
  niveau: Niveau;
}

const PAR_THEME = new Map<string, Mot[]>();
const NOMS = new Map<string, string>();
const GENERAUX = new Set<string>();
{
  const niveauDe = new Map<string, Niveau>();
  for (const r of RAYONS_BRUTS)
    for (const [id, nom, ...listes] of r.themes) {
      NOMS.set(id, nom);
      if (r.general) GENERAUX.add(id);
      const mots: Mot[] = [];
      ([1, 2, 3] as const).forEach((niveau) => {
        for (const mot of listes[niveau - 1]!.split('|'))
          if (mot) {
            mots.push({ mot, niveau });
            niveauDe.set(mot, niveau);
          }
      });
      PAR_THEME.set(id, mots);
    }
  // Les mots partagés sont écrits une seule fois : on les remet dans leurs autres thèmes.
  for (const r of RAYONS_BRUTS)
    for (const [id, , , , , renvois] of r.themes)
      for (const mot of renvois.split('|')) if (mot) PAR_THEME.get(id)!.push({ mot, niveau: niveauDe.get(mot)! });
}

export const RAYONS: readonly Rayon[] = RAYONS_BRUTS.map((r) => ({
  id: r.id,
  nom: r.nom,
  general: r.general,
  themes: r.themes.map(([id, nom]) => {
    const compte: [number, number, number] = [0, 0, 0];
    for (const m of PAR_THEME.get(id)!) compte[m.niveau - 1]! += 1;
    return { id, nom, compte };
  }),
}));

/** Tous les thèmes, dans un ordre stable. */
export const IDS_THEMES: readonly string[] = RAYONS.flatMap((r) => r.themes.map((t) => t.id));
export const THEMES_DEPART: readonly string[] = RAYONS.filter((r) => r.general).flatMap((r) => r.themes.map((t) => t.id));

export const estTheme = (id: string): boolean => PAR_THEME.has(id);
export const estGeneral = (id: string): boolean => GENERAUX.has(id);
export const nomTheme = (id: string): string => NOMS.get(id) ?? '';

/** `[]` veut dire « les thèmes du quotidien » : c'est le réglage de départ, et il ne pèse rien sur le fil. */
export const themesChoisis = (themes: readonly string[]): readonly string[] => {
  const connus = themes.filter(estTheme);
  return connus.length ? connus : THEMES_DEPART;
};

/** Les mots d'un thème, pour l'écran « Les mots ». */
export const motsDuTheme = (id: string): readonly { mot: string; niveau: Niveau }[] => PAR_THEME.get(id) ?? [];

/** Deux mots de même clé ne reviennent pas dans la même soirée. */
export const cleMot = (mot: string): string => aplatir(mot).replace(/ /g, '') || mot;

export function compterMots(themes: readonly string[], niveaux: readonly Niveau[]): number {
  const vus = new Set<string>();
  for (const t of themesChoisis(themes)) for (const m of PAR_THEME.get(t)!) if (niveaux.includes(m.niveau)) vus.add(m.mot);
  return vus.size;
}

/**
 * Tire un mot. D'abord un thème au hasard, puis un mot dedans : un gros thème n'écrase pas
 * les petits. `sortis` : les mots déjà joués ; quand tout est sorti, on reprend au début.
 */
export function tirerMot(
  choix: { themes: readonly string[]; niveaux: readonly Niveau[] },
  sortis: readonly string[],
  graine: number,
): MotTire {
  const h = new Hasard(graine);
  const deja = new Set(sortis.map(cleMot));
  const niveaux = choix.niveaux.length ? choix.niveaux : ([1] as const);
  const reserve = (n: readonly Niveau[], neufs: boolean) =>
    themesChoisis(choix.themes)
      .map((id) => ({ id, mots: PAR_THEME.get(id)!.filter((m) => n.includes(m.niveau) && !(neufs && deja.has(cleMot(m.mot)))) }))
      .filter((t) => t.mots.length > 0);
  let l = reserve(niveaux, true);
  // Tout est sorti : un mot d'une autre difficulté vaut mieux qu'un mot déjà vu.
  if (l.length === 0) l = reserve([1, 2, 3], true);
  if (l.length === 0) l = reserve(niveaux, false);
  // Un thème coché n'a peut-être rien à cette difficulté : mieux vaut un mot difficile que pas de manche.
  if (l.length === 0) l = reserve([1, 2, 3], false);
  const t = h.choisir(l);
  return { mot: h.choisir(t.mots).mot, theme: nomTheme(t.id) };
}
