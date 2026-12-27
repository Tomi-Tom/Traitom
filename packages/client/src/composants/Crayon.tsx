/** Le crayon gras : la mine, le corps en papier, deux bagues. Sa longueur dit l'encre qui reste. */
import { signe } from '../lib/signes.js';

/** Couché, la pointe à gauche. `reste` de 1 à 0 : il s'use. */
export function Crayon({ s, reste = 1, className = '' }: { s: number; reste?: number; className?: string }) {
  const c = signe(s);
  const l = 40 + 220 * Math.max(0, Math.min(1, reste));
  return (
    <svg className={`crayon ${className}`} viewBox="0 0 270 44" aria-hidden="true" preserveAspectRatio="xMinYMid meet">
      <path className="crayon-ombre" d={`M6 26 L40 12 H${l} V44 H40 Z`} />
      <path d="M2 21 L13 15.5 V26.5 Z" fill={c.couleur} />
      <path d="M11 16.6 L38 4 V38 L11 25.4 Z" fill={c.couleur} />
      <path d="M11 16.6 L38 4 V15 L11 19.5 Z" fill="#fff" opacity=".28" />
      <path d={`M36 3 H${l - 4} q4 0 4 4 V35 q0 4 -4 4 H36 Z`} fill={c.couleur} />
      <path d={`M36 7 H${l} V14 H36 Z`} fill="#fff" opacity=".3" />
      <path d={`M36 30 H${l} V35 q0 4 -4 4 H36 Z`} fill="#000" opacity=".2" />
      <path d="M44 3 V39 M50 3 V39" stroke={c.fonce} strokeWidth="2.6" />
      {l > 78 && <path d={`M${l - 9} 3 V39 M${l - 15} 3 V39`} stroke={c.fonce} strokeWidth="2.6" />}
    </svg>
  );
}
