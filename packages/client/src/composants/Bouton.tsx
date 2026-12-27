/** Le bouton principal est un crayon : on le prend, il écrit. Le bouton discret est un bout de papier. */
import type { ButtonHTMLAttributes, CSSProperties } from 'react';

import { useClavier } from '../lib/ecran.js';
import { signe } from '../lib/signes.js';

export interface BoutonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  genre?: 'crayon' | 'papier';
  /** Le crayon de qui. */
  s?: number;
  /** La touche qui fait la même chose, écrite dessus quand il y a un clavier. */
  touche?: string;
}

export function Bouton({ genre = 'crayon', s = 0, touche, className = '', children, ...reste }: BoutonProps) {
  const clavier = useClavier();
  const c = signe(s);
  return (
    <button type="button" className={`bouton ${genre} ${className}`} style={{ '--cire': c.couleur, '--cire-fonce': c.fonce } as CSSProperties} {...reste}>
      <span className="bouton-corps">
        <span className="bouton-texte">{children}</span>
        {touche && clavier && <kbd>{touche}</kbd>}
      </span>
    </button>
  );
}
