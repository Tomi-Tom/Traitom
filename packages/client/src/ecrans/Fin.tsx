/** La fin du repas : l'addition, la vraie. Le classement est écrit dessus, et le dernier paie. */
import { BoutonSon, LienArcade } from '@tombp/arcade';
import type { VuePartie } from '@traitom/engine';
import type { ReactNode } from 'react';

import { Bouton } from '../composants/Bouton.js';
import { Decor } from '../composants/Decor.js';
import { lireDessins } from '../lib/galerie.js';
import { Signe } from '../composants/Signe.js';
import { Vignette } from '../composants/Vignette.js';
import { liste, typo } from '../lib/textes.js';

export function Fin({ vue, moi, surRejouer, surSalle, surSortir, attente, bandeau }: { vue: VuePartie; moi: number | null; surRejouer: (() => void) | null; surSalle: (() => void) | null; surSortir: () => void; attente?: string; bandeau?: ReactNode }) {
  const dessins = lireDessins();
  const rang = [...vue.joueurs].sort((a, b) => b.points - a.points);
  const [haut, bas] = [rang[0]?.points ?? 0, rang.at(-1)?.points ?? 0];
  const gagnants = rang.filter((j) => j.points === haut);
  const paient = haut === bas ? [] : rang.filter((j) => j.points === bas);
  const tuGagnes = gagnants.length === 1 && gagnants[0]!.id === moi;
  return (
    <div className="ecran fin">
      <Decor verre />
      <header className="barre-simple">
        <LienArcade id="TBP-015" />
        <BoutonSon />
      </header>
      {bandeau}
      <main>
        <section className="grande-addition papier" data-long={rang.length > 8 || undefined}>
          <h1>{typo(haut === bas ? 'Tout le monde à égalité !' : tuGagnes ? 'Tu gagnes !' : gagnants.length > 3 ? `${gagnants.length} gagnants !` : `${liste(gagnants.map((j) => j.nom))} ${gagnants.length > 1 ? 'gagnent' : 'gagne'} !`)}</h1>
          <p className="aide">
            {vue.manche} manche{vue.manche > 1 ? 's' : ''}, {vue.joueurs.length} convives
          </p>
          <ol>
            {rang.map((j) => (
              <li key={j.id} className={j.points === haut && haut !== bas ? 'premier' : ''}>
                <Signe s={j.signe} />
                <span className="nom">{j.nom}</span>
                <span className="points-fin" aria-hidden="true" />
                <strong>
                  {j.points} <span className="unite">point{j.points > 1 ? 's' : ''}</span>
                </strong>
              </li>
            ))}
          </ol>
          <p className="paie">{typo(paient.length === 0 ? 'On partage l’addition.' : paient.length > 3 ? `Les ${paient.length} derniers paient l’addition.` : `${liste(paient.map((j) => j.nom))} ${paient.length > 1 ? 'paient' : 'paie'} l’addition.`)}</p>
        </section>
        {dessins.length > 0 && (
          <section className="galerie" data-n={dessins.length} aria-label="Les dessins de la partie">
            {dessins.map((s) => (
              <Vignette key={s.manche} s={s} />
            ))}
          </section>
        )}
        <div className="depart">
          {surRejouer ? (
            <Bouton s={0} onClick={surRejouer}>
              Rejouer avec la même table
            </Bouton>
          ) : (
            <p className="attente-hote">{typo(attente ?? '')}</p>
          )}
          {surSalle && (
            <Bouton genre="papier" onClick={surSalle}>
              Changer la carte
            </Bouton>
          )}
          <Bouton genre="papier" onClick={surSortir}>
            Quitter la table
          </Bouton>
        </div>
      </main>
    </div>
  );
}
