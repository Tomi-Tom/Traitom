/** « Les mots » : tous les thèmes, combien de mots, et ce qu'on coche. */
import type { Options } from '@traitom/engine';
import { useEffect, useMemo, useState } from 'react';

import { Bouton } from './Bouton.js';
import { Coche } from './Choix.js';
import { Feuillet } from './Feuillet.js';

type Reserve = typeof import('@traitom/engine/mots');

const plat = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function Mots({ options, surOptions, surFermer }: { options: Options; surOptions?: ((o: Options) => void) | undefined; surFermer: () => void }) {
  const [m, setM] = useState<Reserve | null>(null);
  useEffect(() => void import('@traitom/engine/mots').then(setM), []);
  return (
    <Feuillet
      titre="Les mots"
      className="grand"
      surFermer={surFermer}
      pied={
        <Bouton s={5} onClick={surFermer}>
          {surOptions ? 'Garder ces mots' : 'Fermer'}
        </Bouton>
      }
    >
      {m ? <Rayonnage m={m} options={options} surOptions={surOptions} /> : <p className="aide">On va chercher les mots…</p>}
    </Feuillet>
  );
}

function Rayonnage({ m, options, surOptions }: { m: Reserve; options: Options; surOptions?: ((o: Options) => void) | undefined }) {
  const [cherche, setCherche] = useState('');
  const [ouvert, setOuvert] = useState<string | null>(null);
  const coches = useMemo(() => new Set(m.themesChoisis(options.themes)), [m, options.themes]);
  const niveaux = options.niveaux;
  const total = m.compterMots(options.themes, niveaux);
  const combien = (c: readonly number[]) => niveaux.reduce((n, k) => n + c[k - 1]!, 0);
  const cocher = (ids: readonly string[], oui: boolean) => {
    const s = new Set(coches);
    for (const id of ids) if (oui) s.add(id); else s.delete(id);
    const l = m.IDS_THEMES.filter((id) => s.has(id));
    // Tout décocher ne veut rien dire : on revient aux thèmes du quotidien.
    const depart = l.length === 0 || (l.length === m.THEMES_DEPART.length && l.every((id) => m.estGeneral(id)));
    surOptions?.({ ...options, themes: depart ? [] : l });
  };
  const q = plat(cherche.trim());
  const rayons = m.RAYONS.map((r) => ({ ...r, themes: q ? r.themes.filter((t) => plat(t.nom).includes(q)) : r.themes })).filter((r) => r.themes.length > 0);
  return (
    <div className="rayonnage">
      <p className="total">
        <strong>{total.toLocaleString('fr-FR')}</strong> mots dans le chapeau, tirés de {coches.size} thème{coches.size > 1 ? 's' : ''}. Un mot sorti ne revient pas de la soirée.
      </p>
      <label className="recherche">
        <span>Chercher un thème</span>
        <input type="search" value={cherche} onChange={(e) => setCherche(e.target.value)} placeholder="Harry Potter, desserts, football" autoComplete="off" />
      </label>
      {surOptions && options.themes.length > 0 && (
        <button type="button" className="lien" onClick={() => surOptions({ ...options, themes: [] })}>
          Revenir aux thèmes du quotidien
        </button>
      )}
      {rayons.length === 0 && <p className="aide">Aucun thème à ce nom. Essaie un mot plus court.</p>}
      {rayons.map((r) => {
        const pris = r.themes.filter((t) => coches.has(t.id)).length;
        return (
          <details key={r.id} className="rayon" open={q !== '' || undefined}>
            <summary>
              <strong>{r.nom}</strong>
              <span>
                {pris} sur {r.themes.length}
              </span>
            </summary>
            {surOptions && !q && (
              <button type="button" className="lien" onClick={() => cocher(r.themes.map((t) => t.id), pris < r.themes.length)}>
                {pris < r.themes.length ? 'Tout cocher' : 'Tout décocher'}
              </button>
            )}
            <ul>
              {r.themes.map((t) => (
                <li key={t.id}>
                  <label className="case">
                    <input type="checkbox" checked={coches.has(t.id)} disabled={!surOptions} onChange={(e) => cocher([t.id], e.target.checked)} />
                    <Coche />
                    <span>
                      {t.nom}
                      <small>
                        {combien(t.compte)} mots
                        {combien(t.compte) === 0 && ' à cette difficulté'}
                      </small>
                    </span>
                  </label>
                  <button type="button" className="lien voir" aria-expanded={ouvert === t.id} aria-label={`Voir les mots de ${t.nom}`} onClick={() => setOuvert((o) => (o === t.id ? null : t.id))}>
                    {ouvert === t.id ? 'Cacher' : 'Voir'}
                  </button>
                  {ouvert === t.id && (
                    <p className="extrait">
                      {m
                        .motsDuTheme(t.id)
                        .filter((x) => niveaux.includes(x.niveau))
                        .map((x) => x.mot)
                        .join(', ') || 'Rien à cette difficulté : coche « Mots difficiles » dans la carte.'}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
