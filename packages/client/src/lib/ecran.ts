/** Ce que le jeu demande à l'écran : sa forme, sa hauteur vraiment visible, et de rester allumé. */
import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Pose `--vue-h` d'après la partie de la page réellement visible : iOS glisse la page sous
 * le clavier sans rien dire, seul `visualViewport` le sait.
 */
export function useHauteurVisible(): void {
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const mesurer = () => {
      // Page agrandie avec deux doigts : ce n'est pas un clavier.
      if (Math.abs(v.scale - 1) > 0.01) return;
      document.documentElement.style.setProperty('--vue-h', `${Math.round(v.height)}px`);
    };
    mesurer();
    v.addEventListener('resize', mesurer);
    return () => v.removeEventListener('resize', mesurer);
  }, []);
}

/** Garde l'écran allumé. Le verrou tombe à chaque passage en arrière-plan : on le reprend. */
export function useEcranAllume(): void {
  useEffect(() => {
    let verrou: WakeLockSentinel | null = null;
    let fini = false;
    const prendre = async () => {
      if (document.hidden || !navigator.wakeLock) return;
      try {
        const v = await navigator.wakeLock.request('screen');
        if (fini) void v.release();
        else verrou = v;
      } catch {
        // Batterie faible ou refus : on joue quand même.
      }
    };
    const revenir = () => void prendre();
    void prendre();
    document.addEventListener('visibilitychange', revenir);
    return () => {
      fini = true;
      document.removeEventListener('visibilitychange', revenir);
      void verrou?.release().catch(() => undefined);
    };
  }, []);
}

export function useMedia(requete: string): boolean {
  const [oui, setOui] = useState(() => window.matchMedia(requete).matches);
  useEffect(() => {
    const m = window.matchMedia(requete);
    const suivre = () => setOui(m.matches);
    suivre();
    m.addEventListener('change', suivre);
    return () => m.removeEventListener('change', suivre);
  }, [requete]);
  return oui;
}

/**
 * Trois formes : `poche` (debout, téléphone ou tablette), `couche` (téléphone couché) et
 * `table` (ordinateur, tablette couchée), où l'on voit toute la table.
 */
export type Forme = 'poche' | 'couche' | 'table';
let forme: Forme = 'poche';
let largeur = 0;
const abonnes = new Set<() => void>();

function mesurer(): void {
  const large = window.matchMedia('(min-width: 1000px)').matches;
  const haut = window.matchMedia('(min-height: 560px)').matches;
  const couche = window.matchMedia('(orientation: landscape) and (max-height: 559px) and (min-width: 560px)').matches;
  // Le clavier d'une tablette réduit la page : la composition ne change pas sous celui qui écrit.
  if (window.innerWidth === largeur && document.activeElement instanceof HTMLInputElement) return;
  largeur = window.innerWidth;
  forme = large && haut ? 'table' : couche ? 'couche' : 'poche';
  document.documentElement.dataset.forme = forme;
}
function surTaille(): void {
  const avant = forme;
  mesurer();
  if (avant !== forme) for (const f of abonnes) f();
}
export const useForme = (): Forme =>
  useSyncExternalStore(
    (f) => {
      if (abonnes.size === 0) window.addEventListener('resize', surTaille);
      abonnes.add(f);
      return () => {
        abonnes.delete(f);
        if (abonnes.size === 0) window.removeEventListener('resize', surTaille);
      };
    },
    () => {
      if (abonnes.size === 0) mesurer();
      return forme;
    },
  );

/** Un petit téléphone debout : la même limite que dans `table.css`. */
export const useCourt = (): boolean => useMedia('(max-height: 700px) and (orientation: portrait)');

/** Une vraie souris, donc sans doute un clavier : les raccourcis s'écrivent sur les boutons. */
export function useClavier(): boolean {
  const souris = useMedia('(hover: hover) and (pointer: fine)');
  return useForme() === 'table' && souris;
}

export const mouvementReduit = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function vibrer(motif: number | number[]): void {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate?.(motif);
  } catch {
    // Jamais indispensable.
  }
}
