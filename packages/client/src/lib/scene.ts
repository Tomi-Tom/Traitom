/** Le dépouillement, en trois temps : les salières une à une, l'accusation, puis la vérité. */
import type { Scrutin } from '@traitom/engine';
import { useEffect, useState } from 'react';

import { mouvementReduit, vibrer } from './ecran.js';
import { sons } from './sons.js';

export interface Scene {
  /** Combien de salières sont posées. */
  voix: number;
  accuse: boolean;
  fini: boolean;
}
const DEBUT: Scene = { voix: 0, accuse: false, fini: false };

export function useDepouillement(scrutin: Scrutin | null): Scene {
  const [scene, setScene] = useState<{ de: string; s: Scene }>({ de: '', s: DEBUT });
  const cle = scrutin ? JSON.stringify([scrutin.votes, scrutin.accuses, scrutin.suite]) : '';
  useEffect(() => {
    if (!scrutin) return;
    const total = scrutin.votes.reduce((n, v) => n + v.pour.length, 0);
    const pas = mouvementReduit() ? 0 : Math.min(380, 2600 / Math.max(1, total));
    const minuteurs: number[] = [];
    const a = (ms: number, f: () => void) => minuteurs.push(window.setTimeout(f, ms));
    setScene({ de: cle, s: DEBUT });
    for (let i = 1; i <= total; i++)
      a(350 + pas * i, () => {
        sons.saliere();
        setScene({ de: cle, s: { voix: i, accuse: false, fini: false } });
      });
    const compte = 350 + pas * total + 500;
    a(compte, () => setScene({ de: cle, s: { voix: total, accuse: true, fini: false } }));
    const verdict = scrutin.suite === 'revote' || scrutin.accuses.length === 0 ? 0 : 1500;
    a(compte + verdict, () => {
      if (scrutin.coupables.length) {
        sons.verre();
        vibrer([60, 40, 120]);
      } else if (verdict) sons.innocent();
      setScene({ de: cle, s: { voix: total, accuse: true, fini: true } });
    });
    return () => minuteurs.forEach((m) => window.clearTimeout(m));
  }, [cle]);
  // Tant que l'effet n'a pas tourné, `scene` parle encore du vote d'avant.
  return scrutin && scene.de === cle ? scene.s : DEBUT;
}
