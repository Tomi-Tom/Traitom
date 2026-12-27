/**
 * Les raccourcis du clavier, sur grand écran. Ils se taisent dans un champ, sous
 * une feuille ouverte, et juste après un changement d'écran : en ligne, on peut
 * être en train d'écrire quand l'autre joue, et la touche suivante ne doit pas
 * répondre à sa place.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';

import type { Maintien } from './maintien.js';

export const REPIT_MS = 450;

const dansUnChamp = (e: EventTarget | null): boolean =>
  e instanceof HTMLElement && (e.isContentEditable || e.matches('input, textarea, select'));

const occupe = (e: KeyboardEvent): boolean =>
  e.defaultPrevented ||
  e.repeat ||
  e.isComposing ||
  e.ctrlKey ||
  e.altKey ||
  e.metaKey ||
  dansUnChamp(e.target) ||
  dansUnChamp(document.activeElement) ||
  document.querySelector('[role="dialog"]') !== null;

/** Une touche (« Enter », « z »…) et ce qu'elle fait. */
export type Raccourcis = Record<string, (() => void) | false | null | undefined>;

const touche = (e: KeyboardEvent): string => (e.key.length === 1 ? e.key.toLowerCase() : e.key);

/** Parcourt-on l'écran au clavier ? Après un clic, Entrée valide l'étape, pas le bouton cliqué. */
let auClavier = false;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => e.key === 'Tab' && (auClavier = true), true);
  window.addEventListener('pointerdown', () => (auClavier = false), true);
}

/** `cle` change quand l'écran change de question : le répit repart. */
export function useRaccourcis(actif: boolean, raccourcis: Raccourcis, cle: string): void {
  const ref = useRef(raccourcis);
  ref.current = raccourcis;
  const depuis = useRef(0);
  useLayoutEffect(() => {
    depuis.current = Date.now();
  }, [cle]);
  useEffect(() => {
    if (!actif) return;
    const sur = (e: KeyboardEvent) => {
      if (occupe(e) || Date.now() - depuis.current < REPIT_MS) return;
      // Entrée sur un bouton choisi au clavier appuie sur ce bouton, et rien d'autre.
      if (auClavier && e.key === 'Enter' && e.target instanceof HTMLElement && e.target.closest('button, a, summary')) return;
      const action = ref.current[touche(e)];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', sur);
    return () => window.removeEventListener('keydown', sur);
  }, [actif]);
}

/** M maintenue ouvre, M lâchée ferme : le même secret que sous le doigt. */
export function useToucheMaintenue(maintien: Maintien, actif: boolean): void {
  const ref = useRef(maintien);
  ref.current = maintien;
  useEffect(() => {
    if (!actif) return;
    const bas = (e: KeyboardEvent) => {
      if (touche(e) !== 'm' || occupe(e)) return;
      e.preventDefault();
      ref.current.ouvrir();
    };
    const haut = (e: KeyboardEvent) => {
      if (touche(e) === 'm') ref.current.fermer();
    };
    window.addEventListener('keydown', bas);
    window.addEventListener('keyup', haut);
    return () => {
      window.removeEventListener('keydown', bas);
      window.removeEventListener('keyup', haut);
      ref.current.fermer();
    };
  }, [actif]);
}
