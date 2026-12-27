/**
 * Regarder un secret : tant qu'on appuie, c'est ouvert ; tout le reste ferme.
 * Doigt levé, focus perdu, téléphone tourné, application quittée : fermé.
 */
import { useCallback, useEffect, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';

const estTouche = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';

export interface Maintien {
  ouvert: boolean;
  ouvrir: () => void;
  fermer: () => void;
  prise: {
    onPointerDown: (e: PointerEvent) => void;
    onKeyDown: (e: KeyboardEvent) => void;
    onKeyUp: (e: KeyboardEvent) => void;
    onBlur: () => void;
    onContextMenu: (e: MouseEvent) => void;
    onMouseDown: (e: MouseEvent) => void;
  };
}

export function useMaintien(surOuverture?: () => void): Maintien {
  const [ouvert, setOuvert] = useState(false);
  const fermer = useCallback(() => setOuvert(false), []);

  useEffect(() => {
    if (!ouvert) return;
    const fenetre = ['pointerup', 'pointercancel', 'blur', 'resize', 'orientationchange', 'pagehide'] as const;
    for (const t of fenetre) window.addEventListener(t, fermer);
    document.addEventListener('visibilitychange', fermer);
    return () => {
      for (const t of fenetre) window.removeEventListener(t, fermer);
      document.removeEventListener('visibilitychange', fermer);
    };
  }, [ouvert, fermer]);

  const ouvrir = () => {
    setOuvert(true);
    surOuverture?.();
  };

  return {
    ouvert,
    ouvrir,
    fermer,
    prise: {
      onPointerDown: (e) => {
        if (e.button === 0 && e.isPrimary !== false) ouvrir();
      },
      onKeyDown: (e) => {
        if (!estTouche(e)) return;
        e.preventDefault();
        if (!e.repeat) ouvrir();
      },
      onKeyUp: (e) => {
        if (estTouche(e)) fermer();
      },
      onBlur: fermer,
      // À la souris, la page garde la main : Entrée passera à la suite au lieu de rouvrir l'addition.
      onMouseDown: (e) => e.preventDefault(),
      // L'appui long ouvrirait le menu du navigateur par-dessus la porte.
      onContextMenu: (e) => e.preventDefault(),
    },
  };
}
