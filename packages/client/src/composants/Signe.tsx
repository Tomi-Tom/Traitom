import { useMemo } from 'react';

import { imageSigne, signe } from '../lib/signes.js';

/** Le signe d'un convive, au crayon. Décoratif : le prénom est toujours écrit à côté, ou lu. */
export function Signe({ s, className = '' }: { s: number; className?: string }) {
  const url = useMemo(() => imageSigne(s), [s]);
  return url ? <img className={`signe ${className}`} src={url} alt="" draggable={false} /> : <span className={`signe ${className}`} data-signe={signe(s).nom} />;
}
