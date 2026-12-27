/**
 * L'accueil : la nappe. Le nom du jeu s'y écrit une ligne par personne, un vélo aussi, et
 * l'on peut gribouiller dessus tout de suite, comme en attendant le plat.
 */
import { LienArcade } from '@tombp/arcade';
import type { Trait } from '@traitom/engine';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { Bouton } from '../composants/Bouton.js';
import { Cadre } from '../composants/Cadre.js';
import { Feuille } from '../composants/Feuille.js';
import { Porte, type Entree } from '../composants/Porte.js';
import { useForme } from '../lib/ecran.js';
import { POINT_DU_I, enseigne, velo } from '../lib/enseigne.js';
import { lireDecale } from '../lib/memoire.js';
import { typo } from '../lib/textes.js';
import { TraitVif } from '../lib/vif.js';

export interface Reprise {
  titre: string;
  detail: string;
  reprendre: () => void;
}

const identite = (i: number) => i;
const GRIBOUILLIS_MAX = 24;

export function Accueil({ reprises, surLocal, surEnLigne, surRegles, surMots }: { reprises: Reprise[]; surLocal: () => void; surEnLigne: (e: Entree | null) => void; surRegles: () => void; surMots: () => void }) {
  const table = useForme() === 'table';
  const depart = useMemo(() => [...enseigne(), ...velo()], []);
  const [ajoutes, setAjoutes] = useState<Trait[]>([]);
  const traits = useMemo(() => [...depart, ...ajoutes], [depart, ajoutes]);
  const vif = useMemo(() => new TraitVif(), []);
  /** La question n'arrive qu'une fois le dessin fini : le crayon ne passe jamais dessus. */
  const [fini, setFini] = useState(false);
  const crayon = useRef(6);
  const [main, setMain] = useState(7);
  const etat = useSyncExternalStore(vif.abonner, vif.etat);
  useEffect(() => {
    if (!vif.leve || vif.de === null) return;
    const t: Trait = { joueur: vif.de, tour: 1, points: [...vif.points] };
    setAjoutes((l) => [...l.slice(-GRIBOUILLIS_MAX), t]);
    crayon.current = (crayon.current + 1) % 12;
    setMain((crayon.current + 1) % 12);
  }, [etat, vif]);
  const prise = useMemo(() => ({ id: main, signe: main, encre: 'moyenne' as const, decale: lireDecale() }), [main]);
  return (
    <Cadre className="accueil" verre gauche={<LienArcade id="TBP-015" />}>
      <main>
        <h1 className="sr-only">Traitom</h1>
        <div className="centre">
          <Feuille traits={traits} signeDe={identite} vif={vif} main={prise} rejeu={1} cadence={300} surRejeu={(i) => setFini(i === null)} legende="Traitom, écrit au crayon, une couleur par lettre. Dessous, un vélo dessiné à plusieurs, et un sourire qui n’a rien à y faire.">
            <Goutte />
            <p className="question" data-la={fini || undefined}>{typo('Et qui n’avait pas le mot ?')}</p>
          </Feuille>
        </div>
        <div className="menu-accueil">
          <p className="pitch">{typo('Tout le monde dessine le même mot, une ligne chacun. Sauf quelqu’un, qui n’a pas le mot.')}</p>
          {reprises.map((r) => (
            <button key={r.titre} type="button" className="reprise" onClick={r.reprendre}>
              <strong>{r.titre}</strong>
              <span>{r.detail}</span>
            </button>
          ))}
          {table ? (
            <>
              <section>
                <h2>Autour de cet écran</h2>
                <p>On se passe la souris, de 3 à 12.</p>
                <Bouton s={0} onClick={surLocal}>
                  Mettre la table
                </Bouton>
              </section>
              <section>
                <h2>Chacun le sien</h2>
                <p>Ordinateurs et téléphones ensemble.</p>
                <Porte surEntrer={surEnLigne} />
              </section>
            </>
          ) : (
            <div className="deux-voies">
              <Bouton s={0} onClick={surLocal}>
                Sur un seul téléphone
              </Bouton>
              <Bouton s={1} onClick={() => surEnLigne(null)}>
                Chacun le sien
              </Bouton>
            </div>
          )}
          <nav>
            <button type="button" className="lien" onClick={surRegles}>
              Comment on joue
            </button>
            <button type="button" className="lien" onClick={surMots}>
              Les mots
            </button>
          </nav>
        </div>
      </main>
    </Cadre>
  );
}

/** Le point du i. */
const Goutte = () => (
  <svg className="goutte" viewBox="0 0 40 40" aria-hidden="true" style={{ left: `${POINT_DU_I.x * 100}%`, top: `${POINT_DU_I.y * 100}%` }}>
    <path d="M20 5 C28 4 35 12 34 21 C34 30 27 35 19 34 C10 34 5 27 6 19 C7 11 12 6 20 5 Z" fill="#8c1c3f" opacity=".88" />
    <path d="M20 10 C26 10 30 15 29 21 C28 27 24 30 19 29" fill="none" stroke="#c65a7c" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
