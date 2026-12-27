/**
 * Les convives. Sur grand écran, ils sont assis autour de la feuille, dans le sens des
 * aiguilles d'une montre ; sur téléphone, une rangée de couverts, ou une grille quand il
 * faut choisir quelqu'un. Désigner, c'est toucher l'assiette : la table EST l'interface.
 */
import type { CSSProperties } from 'react';

import { signe } from '../lib/signes.js';
import { Couverts, Saliere, Tache } from './Objets.js';
import { Signe } from './Signe.js';

export interface Place {
  id: number;
  nom: string;
  signe: number;
  /** Petit mot sous le prénom. */
  note?: string | undefined;
  /** C'est à cette personne. */
  tour?: boolean;
  /** A fini ce qu'on lui demandait. */
  fait?: boolean;
  absent?: boolean;
  /** Les salières posées devant elle : le signe de chaque votant, ou `null`. */
  voix?: (number | null)[];
  coupable?: boolean;
  innocent?: boolean;
  points?: number;
  gain?: number;
  /** On ne peut pas la choisir. */
  hors?: boolean;
  moi?: boolean;
}

/** Au-delà, une salière et un nombre : on compte sans plisser les yeux. */
const SALIERES_MAX = 3;

const RANGS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0.5, 0.4]],
  2: [[0.4, 0.22], [0.6, 0.7]],
  3: [[0.36, 0.14], [0.66, 0.46], [0.36, 0.74]],
  4: [[0.3, 0.12], [0.7, 0.34], [0.3, 0.58], [0.7, 0.78]],
  5: [[0.29, 0.1], [0.73, 0.27], [0.29, 0.47], [0.73, 0.63], [0.29, 0.79]],
  6: [[0.29, 0.085], [0.73, 0.14], [0.29, 0.4], [0.73, 0.47], [0.29, 0.74], [0.73, 0.81]],
};

/** La place d'un convive : le côté, puis la position dans ce côté, de 0 à 1. */
function asseoir(i: number, n: number): { cote: 'g' | 'd'; x: number; y: number } {
  const gauche = Math.ceil(n / 2);
  if (i < gauche) {
    const [x, y] = RANGS[gauche]![gauche - 1 - i]!;
    return { cote: 'g', x, y };
  }
  const [x, y] = RANGS[n - gauche]![i - gauche]!;
  return { cote: 'd', x: 1 - x, y };
}

export interface ConvivesProps {
  places: readonly Place[];
  /** Choisir quelqu'un (vote), ou regarder ses lignes. */
  surChoix?: ((id: number) => void) | undefined;
  choisis?: readonly number[];
  /** Ce que fait le bouton, pour qui écoute l'écran. */
  geste?: string;
  surSurvol?: ((id: number | null) => void) | undefined;
  /** `rangee` : le téléphone pendant qu'on dessine. `ronde` : assis autour, sur grand écran. */
  genre?: 'rangee' | 'grille' | 'ronde';
}

export function Convives({ places, surChoix, choisis = [], geste = '', surSurvol, genre = 'grille' }: ConvivesProps) {
  return (
    <ul className={`convives ${genre}`} data-n={places.length} data-serre={places.length > 6 || undefined}>
      {places.map((p, i) => {
        const { cote, x, y } = asseoir(i, places.length);
        const c = signe(p.signe);
        const choisi = choisis.includes(p.id);
        const style = { '--x': x, '--y': y, '--cire': c.couleur, '--cire-fonce': c.fonce } as CSSProperties;
        const classes = ['convive', cote, p.tour && 'tour', p.fait && 'fait', p.absent && 'absent', p.coupable && 'coupable', p.innocent && 'innocent', choisi && 'choisi', p.hors && 'hors', p.moi && 'moi'].filter(Boolean).join(' ');
        const dedans = (
          <>
            <Couverts />
            <span className="assiette">
              <Signe s={p.signe} />
              {p.coupable && <Tache />}
              {p.tour && <Cercle />}
            </span>
            <span className="nom" style={{ '--l': p.nom.length } as CSSProperties}>
              <span>{p.nom}</span>
              {p.note && <small>{p.note}</small>}
            </span>
            {p.points !== undefined && (
              <span className="points">
                {p.gain ? <b>+{p.gain}</b> : null}
                <span>
                  {p.points}
                  <span className="sr-only"> points</span>
                </span>
              </span>
            )}
            {(p.voix?.length ?? 0) > 0 && (
              <span className="voix">
                {p.voix!.length > SALIERES_MAX ? (
                  <>
                    <Saliere s={null} />
                    <b aria-hidden="true">{p.voix!.length}</b>
                  </>
                ) : (
                  p.voix!.map((s, k) => <Saliere key={k} s={s} />)
                )}
                <span className="sr-only">{p.voix!.length} voix</span>
              </span>
            )}
          </>
        );
        return (
          <li key={p.id} className={classes} style={style} data-joueur={p.nom}>
            {surChoix && !p.hors ? (
              <button
                type="button"
                className="place"
                aria-pressed={choisi}
                aria-label={`${geste} ${p.nom}`.trim()}
                onClick={() => surChoix(p.id)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && surSurvol?.(p.id)}
                onPointerLeave={(e) => e.pointerType === 'mouse' && surSurvol?.(null)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && surSurvol?.(p.id)}
                onBlur={() => surSurvol?.(null)}
              >
                {dedans}
              </button>
            ) : (
              <span className="place">{dedans}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Un tour de crayon autour de l'assiette de celui qui joue. */
export function Cercle() {
  return (
    <svg className="cercle" viewBox="0 0 120 120" aria-hidden="true">
      <path pathLength="1" d="M30 18 C62 2 104 18 112 56 C118 92 84 116 52 112 C20 108 4 78 10 50 C16 24 44 8 78 14" />
    </svg>
  );
}
