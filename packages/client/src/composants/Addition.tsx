/**
 * L'addition pliée en deux : on la maintient pour lire son mot, elle se referme dès qu'on
 * lâche. Fermée, le mot n'est nulle part dans la page. Celle du traître a exactement la même
 * allure : même papier, même quantité d'encre, rien qui se remarque du coin de l'œil.
 */
import type { VuePartie } from '@traitom/engine';

import type { CSSProperties } from 'react';

import { useClavier } from '../lib/ecran.js';
import { useMaintien } from '../lib/maintien.js';
import { useToucheMaintenue } from '../lib/raccourcis.js';
import { sons } from '../lib/sons.js';
import { ampleur, morceau, nomsDe, typo } from '../lib/textes.js';
import { Signe } from './Signe.js';

export interface AdditionProps {
  vue: VuePartie;
  /** En grand sur la feuille, au moment de la distribution. */
  grande?: boolean;
  surLu?: () => void;
}

export function Addition({ vue, grande = false, surLu }: AdditionProps) {
  const maintien = useMaintien(() => {
    sons.papier();
    surLu?.();
  });
  const clavier = useClavier();
  useToucheMaintenue(maintien, clavier);
  const { moi } = vue;
  if (!moi) return null;
  const j = vue.joueurs.find((x) => x.id === moi.id)!;
  return (
    <div className={`addition ${grande ? 'grande' : ''} ${maintien.ouvert ? 'ouverte' : ''}`}>
      {maintien.ouvert && (
        <div className="addition-dedans" role="status">
          <p className="addition-tete">Pour {j.nom}</p>
          {moi.traitre ? (
            <>
              <p className="addition-mot">Tu es le traître</p>
              <p className="addition-note">
                {moi.theme ? typo(`Thème : ${moi.theme}. Pas de mot pour toi.`) : 'Pas de mot pour toi. Fais comme si.'}
                {moi.complices.length > 0 && ` Avec toi : ${nomsDe(vue, moi.complices)}.`}
              </p>
            </>
          ) : (
            <>
              <p className="addition-mot" data-ampleur={ampleur(moi.mot ?? '')} style={{ '--l': morceau(moi.mot ?? '') } as CSSProperties}>
                {moi.mot}
              </p>
              <p className="addition-note">{typo(`Thème : ${moi.theme ?? ''}. Reste discret.`)}</p>
            </>
          )}
        </div>
      )}
      <button type="button" className="addition-prise" {...maintien.prise}>
        <Signe s={j.signe} />
        <span className="addition-pour">{j.nom}</span>
        <span className="addition-geste">
          <span>Maintiens</span> <span>pour lire</span>
          {clavier && <kbd>M</kbd>}
        </span>
      </button>
    </div>
  );
}
