/** Un dessin fini, en petit, punaisé avec son mot. */
import { RATIO_FEUILLE } from '@traitom/engine';
import { useEffect, useRef } from 'react';

import { poserTrait } from '../lib/crayon.js';
import type { Souvenir } from '../lib/galerie.js';
import { signe } from '../lib/signes.js';

const L = 480;

export function Vignette({ s }: { s: Souvenir }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = toile.current?.getContext('2d');
    const passage = document.createElement('canvas');
    passage.width = L;
    passage.height = Math.round(L / RATIO_FEUILLE);
    const pc = passage.getContext('2d');
    if (!ctx || !pc) return;
    ctx.clearRect(0, 0, L, passage.height);
    for (const t of s.traits) poserTrait(ctx, pc, t.points, signe(t.signe).couleur, L);
  }, [s]);
  return (
    <figure className="vignette">
      <canvas ref={toile} width={L} height={Math.round(L / RATIO_FEUILLE)} role="img" aria-label={`Le dessin de la manche ${s.manche}`} />
      <figcaption>{s.mot}</figcaption>
    </figure>
  );
}
