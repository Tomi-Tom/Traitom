import type { Partie } from '@traitom/engine';
import { Rideau } from '@tombp/arcade';
import { useState } from 'react';

import { Mots } from './composants/Mots.js';
import type { Entree } from './composants/Porte.js';
import { Regles } from './composants/Regles.js';
import { Accueil, type Reprise } from './ecrans/Accueil.js';
import { JeuLocal } from './ecrans/JeuLocal.js';
import { codeInvite } from './en-ligne/adresse.js';
import { EnLigne } from './en-ligne/EnLigne.js';
import { lirePlace } from './en-ligne/memoire.js';
import { useForme, useHauteurVisible } from './lib/ecran.js';
import { ecrireEcran, ecrireOptions, lireEcran, lireOptions, lirePartie, type Ecran } from './lib/memoire.js';
import { liste } from './lib/textes.js';

function depart(): { ecran: Ecran; reprise: Partie | null } {
  if (codeInvite() !== null) {
    // Le code quitte l'adresse une fois entré : un rechargement doit quand même ramener ici.
    ecrireEcran('en-ligne');
    return { ecran: 'en-ligne', reprise: null };
  }
  return { ecran: lireEcran(), reprise: lirePartie() };
}

export function App() {
  useHauteurVisible();
  useForme();
  const [{ ecran, reprise }, setOu] = useState(depart);
  const [entree, setEntree] = useState<Entree | null>(null);
  const [feuillet, setFeuillet] = useState<'regles' | 'mots' | null>(null);
  const [options, setOptions] = useState(lireOptions);

  const aller = (e: Ecran, p: Partie | null = null, vers: Entree | null = null) => {
    setEntree(vers);
    setFeuillet(null);
    ecrireEcran(e);
    setOptions(lireOptions());
    setOu({ ecran: e, reprise: p });
  };

  let contenu;
  if (ecran === 'local') contenu = <JeuLocal reprise={reprise} surAccueil={() => aller('accueil')} />;
  else if (ecran === 'en-ligne') contenu = <EnLigne entree={entree} surAccueil={() => aller('accueil')} surLocal={() => aller('local')} />;
  else {
    const partie = lirePartie();
    const place = lirePlace();
    const reprises: Reprise[] = [];
    if (partie) reprises.push({ titre: 'Reprendre la partie', detail: `${liste(partie.joueurs.map((j) => j.nom))}, manche ${partie.manche.numero}`, reprendre: () => aller('local', partie) });
    if (place) reprises.push({ titre: `Revenir à la table ${place.code}`, detail: 'Ta place est peut-être encore gardée.', reprendre: () => aller('en-ligne') });
    contenu = <Accueil reprises={reprises} surLocal={() => aller('local')} surEnLigne={(e) => aller('en-ligne', null, e)} surRegles={() => setFeuillet('regles')} surMots={() => setFeuillet('mots')} />;
  }
  return (
    <>
      <Rideau sens="ouverture" />
      {contenu}
      {feuillet === 'regles' && <Regles surFermer={() => setFeuillet(null)} />}
      {feuillet === 'mots' && (
        <Mots
          options={options}
          surOptions={(o) => {
            setOptions(o);
            ecrireOptions(o);
          }}
          surFermer={() => setFeuillet(null)}
        />
      )}
    </>
  );
}
