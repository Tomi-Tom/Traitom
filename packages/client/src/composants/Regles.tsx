import { Bouton } from './Bouton.js';
import { Feuillet } from './Feuillet.js';

export function Regles({ surFermer }: { surFermer: () => void }) {
  return (
    <Feuillet
      titre="Comment on joue"
      surFermer={surFermer}
      pied={
        <Bouton s={0} onClick={surFermer}>
          Compris
        </Bouton>
      }
    >
      <div className="regles">
        <p>
          Tout le monde reçoit le même mot, écrit sur son addition. <strong>Sauf le traître : sur la sienne, pas de mot.</strong>
        </p>
        <ol>
          <li>
            <strong>On dessine le mot ensemble.</strong> Chacun son tour, une seule ligne, sans lever le crayon. Assez juste pour montrer qu’on sait, assez floue pour ne rien apprendre au traître.
          </li>
          <li>
            <strong>On vote.</strong> Après deux lignes chacun, on pose sa salière devant la personne qu’on soupçonne.
          </li>
          <li>
            <strong>On découvre.</strong> Démasqué, le traître a une dernière chance : deviner le mot.
          </li>
        </ol>
        <h3>Les points</h3>
        <ul>
          <li>1 point pour chaque traître que tu as désigné.</li>
          <li>1 point de plus pour toute la table si aucun traître ne s’en sort.</li>
          <li>3 points pour un traître que personne n’attrape.</li>
          <li>2 points pour un traître démasqué qui trouve le mot.</li>
        </ul>
        <h3>À savoir</h3>
        <ul>
          <li>Le traître ne trace jamais la première ligne, sauf si vous le décidez.</li>
          <li>On peut refaire sa ligne tant qu’on ne l’a pas posée.</li>
          <li>On joue de 3 à 12, sur un seul appareil ou chacun le sien.</li>
        </ul>
      </div>
    </Feuillet>
  );
}
