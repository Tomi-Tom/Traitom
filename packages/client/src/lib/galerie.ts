/** Les dessins de la partie, gardés le temps de la montrer à la fin. Rien n'est enregistré. */
import type { Trait, VuePartie } from '@traitom/engine';

export interface Souvenir {
  manche: number;
  mot: string;
  traits: { signe: number; points: Trait['points'] }[];
}
let souvenirs: Souvenir[] = [];

export function garderDessin(v: VuePartie): void {
  if (!v.bilan) return;
  if (v.manche === 1) souvenirs = [];
  souvenirs = [
    ...souvenirs.filter((s) => s.manche < v.manche),
    { manche: v.manche, mot: v.bilan.mot, traits: v.traits.map((t) => ({ signe: v.joueurs.find((j) => j.id === t.joueur)?.signe ?? 0, points: t.points })) },
  ].slice(-6);
}
export const lireDessins = (): readonly Souvenir[] => souvenirs.filter((s) => s.traits.length > 0);
