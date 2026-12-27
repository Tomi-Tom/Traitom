/** Pendant la partie : les règles, la main, partir. */
import { BoutonSon } from '@tombp/arcade';
import { useState, type ReactNode } from 'react';

import { ecrireDecale, lireDecale } from '../lib/memoire.js';
import { Bouton } from './Bouton.js';
import { Case } from './Choix.js';
import { Feuillet } from './Feuillet.js';

export function Menu({
  surFermer,
  surRegles,
  surDecale,
  sorties,
  children,
}: {
  surFermer: () => void;
  surRegles: () => void;
  surDecale: (v: boolean) => void;
  /** Partir : chaque sortie dit ce qu'elle fait, et la dangereuse demande une seconde fois. */
  sorties: { nom: string; aide: string; confirmer?: string; faire: () => void }[];
  children?: ReactNode;
}) {
  const [decale, setDecale] = useState(lireDecale);
  const [sur, setSur] = useState<string | null>(null);
  return (
    <Feuillet titre="Pause" surFermer={surFermer}>
      {children}
      <div className="reglage-son">
        <span>Le son</span>
        <BoutonSon />
      </div>
      <Case
        titre="Au doigt, la mine dépasse"
        aide="Le crayon écrit un peu au-dessus de ton doigt, pour que ta main ne cache pas la ligne."
        valeur={decale}
        surChoix={(v) => {
          setDecale(v);
          ecrireDecale(v);
          surDecale(v);
        }}
      />
      <div className="sorties">
        <Bouton genre="papier" onClick={surRegles}>
          Comment on joue
        </Bouton>
        {sorties.map((s) => (
          <div key={s.nom}>
            <Bouton genre="papier" onClick={() => (s.confirmer && sur !== s.nom ? setSur(s.nom) : s.faire())}>
              {s.confirmer && sur === s.nom ? s.confirmer : s.nom}
            </Bouton>
            <small>{s.aide}</small>
          </div>
        ))}
      </div>
    </Feuillet>
  );
}
