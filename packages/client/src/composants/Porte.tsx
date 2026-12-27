/** Entrer en ligne : son prénom, puis ouvrir une table ou en rejoindre une avec son code. */
import { NOM_MAX } from '@traitom/engine';
import { normaliserCode } from '@traitom/server/protocole';
import { useState, type FormEvent } from 'react';

import { ecrireNom, lireNom } from '../en-ligne/memoire.js';
import { typo } from '../lib/textes.js';
import { Bouton } from './Bouton.js';

/** `code` à `null` : ouvrir une table. */
export interface Entree {
  nom: string;
  code: string | null;
}

export function Porte({ invite = null, occupe = false, message = null, surEntrer }: { invite?: string | null; occupe?: boolean; message?: string | null; surEntrer: (e: Entree) => void }) {
  const [nom, setNom] = useState(lireNom);
  const [code, setCode] = useState(invite ?? '');
  const [manque, setManque] = useState<string | null>(null);
  const entrer = (avecCode: boolean) => {
    const c = normaliserCode(code);
    if (nom.trim() === '') setManque('Écris d’abord ton prénom.');
    else if (avecCode && c === null) setManque('Le code fait quatre lettres, comme KZQB.');
    else {
      setManque(null);
      ecrireNom(nom.trim());
      surEntrer({ nom, code: avecCode ? c : null });
    }
  };
  const valider = (e: FormEvent) => {
    e.preventDefault();
    entrer(code.trim() !== '');
  };
  const dit = manque ?? message;
  return (
    <form className="porte" onSubmit={valider}>
      <label className="champ">
        <span>Ton prénom</span>
        <input name="prenom" value={nom} maxLength={NOM_MAX} onChange={(e) => setNom(e.target.value)} autoComplete="off" autoCapitalize="words" spellCheck={false} />
      </label>
      {invite === null && (
        <Bouton s={1} disabled={occupe} onClick={() => entrer(false)}>
          Ouvrir une table
        </Bouton>
      )}
      <div className="rejoindre">
        <label className="champ">
          <span>{invite ? 'Le code de la table' : 'Ou le code d’une table'}</span>
          <input name="code" value={code} maxLength={8} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="KZQB" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go" />
        </label>
        <Bouton genre={invite ? 'crayon' : 'papier'} s={1} type="submit" disabled={occupe} onClick={(e) => { e.preventDefault(); entrer(true); }}>
          Rejoindre
        </Bouton>
      </div>
      {dit && (
        <p className="erreur" role="alert">
          {typo(dit)}
        </p>
      )}
      {occupe && (
        <p className="aide" role="status">
          On t’ouvre…
        </p>
      )}
    </form>
  );
}
