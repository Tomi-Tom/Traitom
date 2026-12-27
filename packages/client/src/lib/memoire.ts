/**
 * Ce que l'appareil garde : l'écran où l'on était, la partie sur un seul appareil, les
 * prénoms, les réglages. La partie contient le mot, mais rien ne l'affiche au retour :
 * il faut toujours maintenir son addition pour le lire.
 */
import { NOM_MAX, nettoyer, relireOptions, type Options, type Partie } from '@traitom/engine';

export type Ecran = 'accueil' | 'local' | 'en-ligne';

function lire<T>(cle: string, ou: 'localStorage' | 'sessionStorage' = 'localStorage'): T | null {
  try {
    const b = window[ou].getItem(`traitom.${cle}`);
    return b === null ? null : (JSON.parse(b) as T);
  } catch {
    return null;
  }
}
function ecrire(cle: string, v: unknown, ou: 'localStorage' | 'sessionStorage' = 'localStorage'): void {
  try {
    if (v === null) window[ou].removeItem(`traitom.${cle}`);
    else window[ou].setItem(`traitom.${cle}`, JSON.stringify(v));
  } catch {
    // On joue sans mémoire.
  }
}

export const lireEcran = (): Ecran => {
  const e = lire<Ecran>('ecran', 'sessionStorage');
  return e === 'local' || e === 'en-ligne' ? e : 'accueil';
};
export const ecrireEcran = (e: Ecran): void => ecrire('ecran', e, 'sessionStorage');

export function lirePartie(): Partie | null {
  const p = lire<Partie>('partie');
  const saine = p?.version === 1 && Array.isArray(p.joueurs) && typeof p.manche === 'object' && Array.isArray(p.manche?.traits);
  return saine && p.phase !== 'fin' ? p : null;
}
export const ecrirePartie = (p: Partie | null): void => ecrire('partie', p);

export interface Convive {
  nom: string;
  signe: number;
}
export function lireConvives(): Convive[] {
  const l = lire<Convive[]>('convives');
  if (!Array.isArray(l)) return [];
  return l
    .filter((c) => typeof c?.nom === 'string' && Number.isInteger(c.signe) && c.signe >= 0 && c.signe < 12)
    .map((c) => ({ nom: nettoyer(c.nom, NOM_MAX), signe: c.signe }))
    .slice(0, 12);
}
export const ecrireConvives = (l: Convive[]): void => ecrire('convives', l);

export const lireOptions = (): Options => relireOptions(lire('options'));
export const ecrireOptions = (o: Options): void => ecrire('options', o);

/** Les mots de la soirée : oubliés le lendemain. */
export function lireSortis(): string[] {
  const s = lire<{ le: number; mots: string[] }>('sortis');
  return s && Array.isArray(s.mots) && Date.now() - s.le < 12 * 3600_000 ? s.mots : [];
}
export const ecrireSortis = (mots: string[]): void => ecrire('sortis', { le: Date.now(), mots: mots.slice(-3000) });

/** Au doigt, la mine dépasse au-dessus de la main : on voit ce qu'on trace. */
export const lireDecale = (): boolean => lire<boolean>('decale') ?? true;
export const ecrireDecale = (v: boolean): void => ecrire('decale', v);
