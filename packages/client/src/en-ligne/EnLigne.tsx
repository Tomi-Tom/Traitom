/**
 * Chacun son appareil. La page ne tient aucune partie : elle montre la vue que le salon lui
 * envoie, déjà filtrée, et envoie des intentions. Les traits passent à part, en direct.
 */
import { relireOptions } from '@traitom/engine';
import { MORCEAU_MAX, normaliserCode, type MessageClient } from '@traitom/server/protocole';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { Bouton } from '../composants/Bouton.js';
import { Cadre } from '../composants/Cadre.js';
import { Menu } from '../composants/Menu.js';
import { Porte, type Entree } from '../composants/Porte.js';
import { Regles } from '../composants/Regles.js';
import { Table, type ActionTable } from '../composants/Table.js';
import { Fin } from '../ecrans/Fin.js';
import { lireDecale, lireOptions } from '../lib/memoire.js';
import { useRetour } from '../lib/retour.js';
import { typo } from '../lib/textes.js';
import { TraitVif } from '../lib/vif.js';
import { adresseCanal, codeInvite, oublierInvitation } from './adresse.js';
import { CanalSalon, type Demande, type EtatCanal } from './canal.js';
import { lirePlace } from './memoire.js';
import { Assis, Invitation, Salle, nomHoteDe } from './Salle.js';

export interface EnLigneProps {
  entree?: Entree | null;
  surAccueil: () => void;
  surLocal: () => void;
  /** `undefined` : l'adresse habituelle. Les tests en posent une autre. */
  adresse?: string | null;
}

export function EnLigne({ entree = null, surAccueil, surLocal, adresse = adresseCanal() }: EnLigneProps) {
  const [etat, setEtat] = useState<EtatCanal | null>(null);
  const canal = useRef<CanalSalon | null>(null);
  const vif = useMemo(() => new TraitVif(), []);
  const [invite] = useState(() => normaliserCode(codeInvite() ?? ''));
  const [menu, setMenu] = useState<'menu' | 'regles' | null>(null);
  const [salle, setSalle] = useState(false);
  const [decale, setDecale] = useState(lireDecale);
  /** Une action partie, pas encore de réponse : un double appui ne joue pas deux fois. */
  const envoiJusqua = useRef(0);

  const quitterEcran = () => {
    oublierInvitation();
    surAccueil();
  };

  const optionsPosees = useRef(false);
  const brancher = (d: Demande) => {
    if (adresse === null) return;
    canal.current?.arreter();
    optionsPosees.current = !d.creer;
    canal.current = new CanalSalon(
      adresse,
      d,
      (e) => {
        envoiJusqua.current = 0;
        // Parti de soi-même : on rentre à l'accueil, il n'y a rien à expliquer.
        if (e.fin?.raison === 'parti') quitterEcran();
        else setEtat(e);
      },
      vif,
    );
  };
  const entrer = ({ nom, code: c }: Entree) => {
    if (c === null) {
      brancher({ creer: true, nom });
      return;
    }
    const place = lirePlace();
    brancher({ creer: false, code: c, nom, ...(place?.code === c ? { jeton: place.jeton } : {}) });
  };

  useEffect(() => {
    if (entree) entrer(entree);
    else {
      // Une place gardée se reprend toute seule, sauf invitation vers une autre table.
      const place = lirePlace();
      if (place && (invite === null || invite === place.code)) brancher({ creer: false, ...place });
    }
    return () => canal.current?.arreter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const vue = etat?.fin ? null : (etat?.vue ?? null);
  const partie = vue?.partie ?? null;
  const code = vue?.code ?? null;
  const enTable = partie !== null && partie.phase !== 'fin';
  useRetour(() => (enTable ? setMenu('menu') : quitterEcran()));
  useEffect(() => {
    if (code) oublierInvitation();
  }, [code]);
  useEffect(() => {
    if (enTable) setSalle(false);
    else setMenu(null);
  }, [enTable]);

  const envoyer = useCallback((m: MessageClient) => canal.current?.envoyer(m) ?? false, []);
  // Celui qui ouvre la table apporte ses réglages habituels.
  useEffect(() => {
    if (!vue || optionsPosees.current) return;
    optionsPosees.current = true;
    const miennes = lireOptions();
    if (JSON.stringify(miennes) !== JSON.stringify(relireOptions(vue.options))) envoyer({ t: 'options', options: miennes });
  }, [vue, envoyer]);

  const surTrace = useCallback(
    (p: number[], debut: boolean) => {
      if (p.length === 0) envoyer({ t: 'effacer' });
      else envoyer({ t: 'trace', p, ...(debut ? { debut: true } : {}) });
    },
    [envoyer],
  );
  // La ligne a coupé pendant qu'on traçait : le salon a perdu le trait, on le lui redonne.
  const liaison = etat?.liaison;
  const etaitCoupee = useRef(false);
  useEffect(() => {
    if (liaison === 'coupee') etaitCoupee.current = true;
    if (liaison !== 'ouverte' || !etaitCoupee.current) return;
    etaitCoupee.current = false;
    if (vif.de === null || vif.de !== vue?.moi) return;
    for (let i = 0; i < vif.points.length; i += MORCEAU_MAX) surTrace(vif.points.slice(i, i + MORCEAU_MAX), i === 0);
  }, [liaison, vif, vue?.moi, surTrace]);

  const vuePartie = useMemo(() => partie && { ...partie, traits: etat?.traits ?? [] }, [partie, etat?.traits]);

  if (adresse === null) {
    return (
      <Cadre className="seuil" surRetour={quitterEcran}>
        <main>
          <section className="papier">
            <h1>Bientôt</h1>
            <p>Le jeu en ligne arrive bientôt. En attendant, un seul appareil suffit : on se le passe.</p>
            <Bouton
              s={0}
              onClick={() => {
                oublierInvitation();
                surLocal();
              }}
            >
              Jouer sur un seul appareil
            </Bouton>
          </section>
        </main>
      </Cadre>
    );
  }

  if (!vue) {
    return (
      <Cadre className="seuil" surRetour={quitterEcran}>
        <main>
          <section className="papier">
            <h1>{typo(invite ? 'On t’attend à table !' : 'Chacun le sien')}</h1>
            <p>{invite ? 'Écris ton prénom et assieds-toi.' : 'Ouvre une table et envoie le code, ou rejoins celle des autres.'}</p>
            <Porte invite={invite} occupe={etat !== null && !etat.fin} message={etat?.fin?.message ?? etat?.erreur?.message ?? null} surEntrer={entrer} />
          </section>
        </main>
      </Cadre>
    );
  }

  const partir = () => {
    if (!envoyer({ t: 'partir' })) quitterEcran();
  };
  const coupee = liaison !== 'ouverte';
  const hote = vue.moi === vue.hote;
  const absents = vue.membres.filter((m) => !m.connecte);
  let bandeau: ReactNode = null;
  if (coupee)
    bandeau = (
      <p className="bandeau" role="status">
        Connexion perdue. On rappelle, ta place est gardée.
      </p>
    );

  const erreur = etat?.erreur?.message ?? null;
  if (!vuePartie || (vuePartie.phase === 'fin' && salle)) return <Salle vue={vue} envoyer={envoyer} erreur={erreur} bandeau={bandeau} surPartir={partir} />;
  if (vuePartie.phase === 'fin')
    return (
      <Fin
        vue={vuePartie}
        moi={vue.moi}
        bandeau={bandeau}
        surRejouer={hote ? () => envoyer({ t: 'commencer' }) : null}
        surSalle={() => setSalle(true)}
        surSortir={partir}
        attente={`On attend ${nomHoteDe(vue)} pour rejouer.`}
      />
    );

  const agir = (m: MessageClient) => {
    if (Date.now() < envoiJusqua.current) return;
    if (envoyer(m)) envoiJusqua.current = Date.now() + 1500;
  };
  return (
    <>
      <Table
        vue={vuePartie}
        partage={false}
        vif={vif}
        decale={decale}
        jouer={(action: ActionTable) => agir({ t: 'jouer', action })}
        poser={() => agir({ t: 'poser', n: vif.points.length / 2 })}
        effacer={() => {
          vif.effacer();
          envoyer({ t: 'effacer' });
        }}
        surTrace={surTrace}
        hote={hote}
        nomHote={nomHoteDe(vue)}
        surSuite={() => agir({ t: vuePartie.derniere ? 'terminer' : 'commencer' })}
        surFinir={() => agir({ t: 'terminer' })}
        absents={absents.map((m) => m.id)}
        echeance={etat?.echeance ?? null}
        surPasser={vue.peutPasser ? () => agir({ t: 'passer' }) : null}
        bandeau={bandeau}
        erreur={erreur && etat?.erreur?.code !== 'debit' ? <ErreurPassagere key={etat!.erreur!.n} texte={erreur} /> : null}
        bloque={coupee}
        surMenu={() => setMenu('menu')}
      />
      {menu === 'menu' && (
        <Menu
          surFermer={() => setMenu(null)}
          surRegles={() => setMenu('regles')}
          surDecale={setDecale}
          sorties={[{ nom: 'Quitter la table', confirmer: 'Oui, je m’en vais', aide: 'Les autres continuent sans toi, si vous êtes assez nombreux.', faire: partir }]}
        >
          <Invitation code={vue.code} />
          <Assis vue={vue} envoyer={envoyer} />
        </Menu>
      )}
      {menu === 'regles' && <Regles surFermer={() => setMenu('menu')} />}
    </>
  );
}

/** Une erreur se lit, puis s'en va. */
function ErreurPassagere({ texte }: { texte: string }) {
  const [la, setLa] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setLa(false), 5000);
    return () => window.clearTimeout(t);
  }, []);
  return la ? (
    <p className="erreur" role="alert">
      {typo(texte)}
    </p>
  ) : null;
}
