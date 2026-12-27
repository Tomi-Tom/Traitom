/** Un choix sur la carte : on entoure au crayon ce qu'on veut, comme sur un vrai menu. */
import { useId, type ReactNode } from 'react';

export function Choix<T extends string | number>({
  titre,
  aide,
  valeur,
  choix,
  surChoix,
  bloque = false,
}: {
  titre: string;
  aide?: ReactNode;
  valeur: T;
  choix: readonly { v: T; nom: string; lu?: string }[];
  surChoix: (v: T) => void;
  bloque?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="choix" disabled={bloque}>
      <legend>{titre}</legend>
      <div className="choix-ligne">
        {choix.map((c) => (
          <label key={String(c.v)} className={c.v === valeur ? 'pris' : ''}>
            <input type="radio" name={id} checked={c.v === valeur} onChange={() => surChoix(c.v)} aria-label={c.lu ?? c.nom} />
            <svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true">
              <path pathLength="1" d="M22 7 C50 -1 92 4 97 23 C100 43 62 50 34 47 C6 45 -2 28 6 16 C14 5 46 1 72 6" />
            </svg>
            <span>{c.nom}</span>
          </label>
        ))}
      </div>
      {aide && <p className="aide">{aide}</p>}
    </fieldset>
  );
}

export function Case({ titre, aide, valeur, surChoix, bloque = false }: { titre: string; aide?: ReactNode; valeur: boolean; surChoix: (v: boolean) => void; bloque?: boolean }) {
  return (
    <label className="case">
      <input type="checkbox" checked={valeur} disabled={bloque} onChange={(e) => surChoix(e.target.checked)} />
      <Coche />
      <span>
        {titre}
        {aide && <small>{aide}</small>}
      </span>
    </label>
  );
}

export const Coche = () => (
  <svg className="coche" viewBox="0 0 34 34" aria-hidden="true">
    <path className="coche-boite" d="M5 6 L29 5 L30 28 L6 30 Z" />
    <path className="coche-trait" pathLength="1" d="M9 17 L15 25 L31 3" />
  </svg>
);
