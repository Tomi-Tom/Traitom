/**
 * La carte : les réglages d'une partie, imprimés comme un menu. Les trois qui comptent sont
 * toujours visibles ; les autres se déplient, et leur résumé dit déjà ce qui est choisi.
 */
import { MANCHES_POSSIBLES, imposteursMax, type Options } from '@traitom/engine';
import { useEffect, useState, type ReactNode } from 'react';

import { liste, typo } from '../lib/textes.js';
import { Case, Choix } from './Choix.js';

const ENCRES = { libre: 'libre', moyenne: 'moyenne', courte: 'courte' } as const;
const NIVEAUX = ['faciles', 'moyens', 'difficiles'] as const;

export interface CarteProps {
  options: Options;
  surOptions: (o: Options) => void;
  joueurs: number;
  surMots: () => void;
  /** On regarde les réglages d'un autre. */
  lecture?: boolean;
}

/** La réserve de mots pèse son poids : elle n'arrive que lorsqu'on en a besoin. */
export function useCompteMots(o: Options): number | null {
  const [n, setN] = useState<number | null>(null);
  const cle = JSON.stringify([o.themes, o.niveaux]);
  useEffect(() => {
    let la = true;
    void import('@traitom/engine/mots').then((m) => la && setN(m.compterMots(o.themes, o.niveaux)));
    return () => {
      la = false;
    };
  }, [cle]);
  return n;
}

export function resumeOptions(o: Options): string {
  const l = [`${o.lignes} ligne${o.lignes > 1 ? 's' : ''} chacun`, o.imposteurs === 'surprise' ? 'traîtres surprise' : `${o.imposteurs} traître${o.imposteurs > 1 ? 's' : ''}`];
  if (o.temps) l.push(`${o.temps} s par ligne`);
  return l.join(', ');
}

export function Carte({ options: o, surOptions, joueurs, surMots, lecture = false }: CarteProps) {
  const mettre = (p: Partial<Options>) => surOptions({ ...o, ...p });
  const max = imposteursMax(Math.max(3, joueurs));
  const nbs = Array.from({ length: Math.max(max, typeof o.imposteurs === 'number' ? o.imposteurs : 1) }, (_, i) => i + 1);
  const plusieurs = o.imposteurs === 'surprise' || o.imposteurs > 1;
  const mots = useCompteMots(o);
  const c = { bloque: lecture };
  return (
    <div className="carte">
      <div className="carte-dedans">
        <h2>La carte</h2>
        <Choix {...c} titre="Lignes avant le vote" valeur={o.lignes} surChoix={(lignes) => mettre({ lignes })} choix={[1, 2, 3, 4, 5].map((v) => ({ v, nom: String(v), lu: `${v} ligne${v > 1 ? 's' : ''} chacun` }))} />
        <Choix
          {...c}
          titre="Traîtres"
          valeur={o.imposteurs}
          surChoix={(imposteurs) => mettre({ imposteurs })}
          choix={[...nbs.map((v) => ({ v: v as number | 'surprise', nom: String(v), lu: `${v} traître${v > 1 ? 's' : ''}` })), ...(max > 1 || o.imposteurs === 'surprise' ? [{ v: 'surprise' as const, nom: 'surprise' }] : [])]}
          aide={
            max === 1
              ? 'À partir de 5 à table, il peut y en avoir plusieurs.'
              : typeof o.imposteurs === 'number' && o.imposteurs > max
                ? `À ${joueurs}, il n’y en aura que ${max}.`
                : o.imposteurs === 'surprise'
                  ? `De 1 à ${max}. On l’apprend au moment de voter.`
                  : undefined
          }
        />
        <Choix {...c} titre="Temps par ligne" valeur={o.temps} surChoix={(temps) => mettre({ temps })} choix={[{ v: 0 as Options['temps'], nom: 'libre' }, ...([15, 30, 60] as const).map((v) => ({ v: v as Options['temps'], nom: `${v} s`, lu: `${v} secondes` }))]} />

        <Groupe titre="Les mots" resume={`${mots === null ? '' : `${mots.toLocaleString('fr-FR')} mots, `}${liste(o.niveaux.map((n) => NIVEAUX[n - 1]!))}${o.themes.length ? `, ${o.themes.length} thème${o.themes.length > 1 ? 's' : ''}` : ''}`}>
          <fieldset className="choix" disabled={lecture}>
            <legend>À dessiner</legend>
            {([1, 2, 3] as const).map((n) => (
              <Case
                key={n}
                titre={`Mots ${NIVEAUX[n - 1]!}`}
                aide={['Un chat, une échelle, un parapluie.', 'Une raclette, un pirate à trouver au bon détail.', 'Une scène entière, ou un détail qui change tout.'][n - 1]}
                valeur={o.niveaux.includes(n)}
                // Il en reste toujours au moins un de coché.
                surChoix={(v) => mettre({ niveaux: v ? ([1, 2, 3] as const).filter((x) => x === n || o.niveaux.includes(x)) : o.niveaux.length > 1 ? o.niveaux.filter((x) => x !== n) : o.niveaux })}
              />
            ))}
          </fieldset>
          <button type="button" className="lien" onClick={surMots}>
            {lecture ? 'Voir les thèmes' : 'Choisir les thèmes'}
          </button>
        </Groupe>

        <Groupe titre="Le crayon" resume={`ligne ${ENCRES[o.encre]}, ordre ${o.ordre === 'fixe' ? 'de la table' : 'retiré à chaque tour'}`}>
          <Choix
            {...c}
            titre="Longueur d’une ligne"
            valeur={o.encre}
            surChoix={(encre) => mettre({ encre })}
            choix={(['libre', 'moyenne', 'courte'] as const).map((v) => ({ v, nom: v }))}
            aide={o.encre === 'libre' ? 'Aussi longue qu’on veut, d’un seul geste.' : 'Le crayon s’use pendant qu’on trace.'}
          />
          <Choix {...c} titre="Ordre de passage" valeur={o.ordre} surChoix={(ordre) => mettre({ ordre })} choix={[{ v: 'fixe' as Options['ordre'], nom: 'celui de la table' }, { v: 'tire' as const, nom: 'tiré à chaque tour' }]} />
        </Groupe>

        <Groupe
          titre="Le traître"
          resume={[o.theme ? 'connaît le thème' : 'ne sait rien', o.derniereChance ? 'a une dernière chance' : 'pas de dernière chance', o.imposteurCommence ? 'peut commencer' : null, plusieurs && o.complices ? 'connaît ses complices' : null].filter(Boolean).join(', ')}
        >
          <Case titre="Il connaît le thème du mot" aide="Plus facile pour lui." valeur={o.theme} bloque={lecture} surChoix={(theme) => mettre({ theme })} />
          <Case titre="Il peut tracer la toute première ligne" aide="Plus dur pour lui : il n’a rien sur quoi s’appuyer." valeur={o.imposteurCommence} bloque={lecture} surChoix={(imposteurCommence) => mettre({ imposteurCommence })} />
          <Case titre="Démasqué, il peut deviner le mot" aide="S’il trouve, il marque quand même." valeur={o.derniereChance} bloque={lecture} surChoix={(derniereChance) => mettre({ derniereChance })} />
          {plusieurs && <Case titre="Les traîtres se connaissent" valeur={o.complices} bloque={lecture} surChoix={(complices) => mettre({ complices })} />}
        </Groupe>

        <Groupe titre="Le vote" resume={`${o.vote === 'secret' ? 'secret' : 'à main levée'}, ${o.apresVote === 'fin' ? 'un seul' : 'une ligne de plus si on se trompe'}`}>
          <Choix {...c} titre="Comment" valeur={o.vote} surChoix={(vote) => mettre({ vote })} choix={[{ v: 'secret' as Options['vote'], nom: 'secret' }, { v: 'ouvert' as const, nom: 'à main levée' }]} />
          <Choix
            {...c}
            titre="Si un traître court toujours"
            valeur={o.apresVote}
            surChoix={(apresVote) => mettre({ apresVote })}
            choix={[{ v: 'fin' as Options['apresVote'], nom: 'il a gagné' }, { v: 'tour' as const, nom: 'une ligne de plus' }]}
          />
          <Choix {...c} titre="En cas d’égalité" valeur={o.egalite} surChoix={(egalite) => mettre({ egalite })} choix={[{ v: 'revote' as Options['egalite'], nom: 'on revote' }, { v: 'personne' as const, nom: 'personne' }]} />
        </Groupe>

        <Groupe titre="La partie" resume={o.manches === 0 ? 'autant de manches qu’on veut' : `${o.manches} manche${o.manches > 1 ? 's' : ''}`}>
          <Choix {...c} titre="Manches" valeur={o.manches} surChoix={(manches) => mettre({ manches })} choix={MANCHES_POSSIBLES.map((v) => ({ v: v as number, nom: v === 0 ? 'sans fin' : String(v) }))} />
        </Groupe>
      </div>
    </div>
  );
}

function Groupe({ titre, resume, children }: { titre: string; resume: string; children: ReactNode }) {
  return (
    <details className="groupe">
      <summary>
        <strong>{titre}</strong>
        <span>{typo(resume)}</span>
      </summary>
      <div className="groupe-dedans">{children}</div>
    </details>
  );
}
