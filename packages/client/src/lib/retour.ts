/**
 * Le bouton « retour » du téléphone ferme ce qui est ouvert au lieu de quitter
 * le jeu. Une seule entrée d'historique sert de butée, quel que soit le nombre
 * de choses ouvertes : la dernière ouverte se ferme la première.
 */
import { useEffect, useRef } from 'react';

const pile: (() => void)[] = [];
let butee = false;
let onRepart = false;

function poser(): void {
  if (butee) return;
  butee = true;
  window.history.pushState({ traitom: true }, '');
}

function surRetour(): void {
  butee = false;
  if (onRepart) onRepart = false;
  else pile.at(-1)?.();
  // Laisse React fermer ce qui se ferme, puis repose la butée s'il reste quelque chose.
  window.setTimeout(() => {
    if (pile.length > 0) poser();
  }, 0);
}

if (typeof window !== 'undefined') {
  butee = (window.history.state as { traitom?: boolean } | null)?.traitom === true;
  window.addEventListener('popstate', surRetour);
}

export function useRetour(fermer: () => void): void {
  const ref = useRef(fermer);
  ref.current = fermer;
  useEffect(() => {
    const f = () => ref.current();
    pile.push(f);
    poser();
    return () => {
      pile.splice(pile.indexOf(f), 1);
      window.setTimeout(() => {
        if (pile.length > 0 || !butee || onRepart) return;
        onRepart = true;
        window.history.back();
      }, 0);
    };
  }, []);
}
