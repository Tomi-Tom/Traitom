/** Une feuille de papier posée par-dessus la table : règles, réglages, question. Échap ou retour la ferme. */
import { useEffect, useId, useRef, type ReactNode } from 'react';

import { useRetour } from '../lib/retour.js';

export function Feuillet({ titre, surFermer, children, className = '', pied }: { titre: string; surFermer: () => void; children: ReactNode; className?: string; pied?: ReactNode }) {
  const id = useId();
  const boite = useRef<HTMLDivElement>(null);
  useRetour(surFermer);
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    boite.current?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') surFermerRef.current();
      if (e.key !== 'Tab' || !boite.current) return;
      const l = [...boite.current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),summary')].filter((x) => x.offsetParent !== null);
      const [premier, dernier] = [l[0], l.at(-1)];
      if (!premier || !dernier) return;
      if (e.shiftKey && (document.activeElement === premier || document.activeElement === boite.current)) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && document.activeElement === dernier) {
        e.preventDefault();
        premier.focus();
      }
    };
    window.addEventListener('keydown', touche);
    return () => {
      window.removeEventListener('keydown', touche);
      avant?.focus?.();
    };
  }, []);
  const surFermerRef = useRef(surFermer);
  surFermerRef.current = surFermer;
  return (
    <div className="voile" onPointerDown={(e) => e.target === e.currentTarget && surFermer()}>
      <div className={`feuillet ${className}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={boite}>
        <header>
          <h2 id={id}>{titre}</h2>
          <button type="button" className="fermer" onClick={surFermer}>
            Fermer
          </button>
        </header>
        <div className="feuillet-corps">{children}</div>
        {pied && <footer>{pied}</footer>}
      </div>
    </div>
  );
}
