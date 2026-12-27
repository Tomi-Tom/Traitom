/**
 * Un seul appareil qu'on se passe. Aucun serveur : la partie vit ici, rangée après chaque
 * geste. La table montre toujours la vue de la personne qui tient l'appareil, et jamais son
 * secret sans qu'elle maintienne son addition.
 */
import { ErreurTraitom, attendus, forcer, jouer, mancheSuivante, nouvellePartie, terminer, vuePour, type Options, type Partie } from '@traitom/engine';
import { useCallback, useMemo, useState } from 'react';

import { Menu } from '../composants/Menu.js';
import { Regles } from '../composants/Regles.js';
import { Table, type ActionTable } from '../composants/Table.js';
import { ecrirePartie, ecrireSortis, lireDecale, lireSortis, type Convive } from '../lib/memoire.js';
import { useRetour } from '../lib/retour.js';
import { TraitVif } from '../lib/vif.js';
import { Fin } from './Fin.js';
import { Preparer } from './Preparer.js';

const graine = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;
const tirer = async (o: Options) => (await import('@traitom/engine/mots')).tirerMot(o, lireSortis(), graine());

async function ouvrir(l: readonly { nom: string; signe: number }[], o: Options): Promise<Partie> {
  return nouvellePartie(l.map((c, id) => ({ id, nom: c.nom, signe: c.signe })), o, await tirer(o), graine(), lireSortis());
}

export function JeuLocal({ reprise, surAccueil }: { reprise: Partie | null; surAccueil: () => void }) {
  const [partie, setPartie] = useState<Partie | null>(reprise);
  const ranger = (p: Partie | null) => {
    setPartie(p);
    ecrirePartie(p && p.phase !== 'fin' ? p : null);
    if (p) ecrireSortis(p.sortis);
  };
  if (!partie) return <Preparer surRetour={surAccueil} surJouer={async (l: Convive[], o) => ranger(await ouvrir(l, o))} />;
  if (partie.phase === 'fin')
    return (
      <Fin
        vue={vuePour(partie, null)}
        moi={null}
        surRejouer={() => void ouvrir(partie.joueurs, partie.options).then(ranger)}
        surSalle={() => ranger(null)}
        surSortir={() => {
          ranger(null);
          surAccueil();
        }}
      />
    );
  return <EnCours partie={partie} ranger={ranger} surAccueil={surAccueil} />;
}

function EnCours({ partie, ranger, surAccueil }: { partie: Partie; ranger: (p: Partie | null) => void; surAccueil: () => void }) {
  const vif = useMemo(() => new TraitVif(), []);
  const [erreur, setErreur] = useState<string | null>(null);
  const [menu, setMenu] = useState<'menu' | 'regles' | null>(null);
  const [decale, setDecale] = useState(lireDecale);
  useRetour(() => setMenu('menu'));
  /** Celui qui tient l'appareil. */
  const porteur = attendus(partie)[0] ?? partie.joueurs.find((j) => !j.parti)!.id;
  const vue = useMemo(() => vuePour(partie, porteur), [partie, porteur]);
  const essayer = useCallback(
    (f: () => Partie) => {
      try {
        ranger(f());
        setErreur(null);
      } catch (e) {
        if (!(e instanceof ErreurTraitom)) throw e;
        setErreur(e.message);
      }
    },
    [ranger],
  );
  return (
    <>
      <Table
        vue={vue}
        partage
        vif={vif}
        decale={decale}
        jouer={(a: ActionTable) => essayer(() => jouer(partie, porteur, a))}
        poser={() => essayer(() => jouer(partie, porteur, { t: 'poser', points: [...vif.points] }))}
        effacer={() => vif.effacer()}
        hote
        surSuite={() => {
          if (vue.derniere) ranger(terminer(partie));
          else
            void tirer(partie.options)
              .then((secret) => essayer(() => mancheSuivante(partie, secret)))
              .catch(() => setErreur('Les mots ne sont pas arrivés. Vérifie ta connexion et réessaie.'));
        }}
        surFinir={() => ranger(terminer(partie))}
        surTemps={() => {
          const p = forcer(partie, porteur, vif.points.length ? [...vif.points] : null);
          ranger(p);
        }}
        erreur={erreur}
        surMenu={() => setMenu('menu')}
      />
      {menu === 'menu' && (
        <Menu
          surFermer={() => setMenu(null)}
          surRegles={() => setMenu('regles')}
          surDecale={setDecale}
          sorties={[
            { nom: 'Revenir à l’accueil', aide: 'La partie reste ici, tu pourras la reprendre.', faire: surAccueil },
            {
              nom: 'Débarrasser la table',
              confirmer: 'Oui, tout effacer',
              aide: 'La partie est perdue.',
              faire: () => {
                ranger(null);
                surAccueil();
              },
            },
          ]}
        />
      )}
      {menu === 'regles' && <Regles surFermer={() => setMenu('menu')} />}
    </>
  );
}
