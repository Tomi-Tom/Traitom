/** Les objets de la table : salière, tache de vin, couverts, verre. */
import { signe } from '../lib/signes.js';

/** La salière de celui qui vote : son bouchon a sa couleur. `s` à `null` : vote secret. */
export function Saliere({ s, className = '' }: { s: number | null; className?: string }) {
  const c = s === null ? '#8b93a6' : signe(s).couleur;
  const f = s === null ? '#5e6679' : signe(s).fonce;
  return (
    <svg className={`saliere ${className}`} viewBox="0 0 44 64" aria-hidden="true">
      <path d="M12 60 L50 60 L44 70 H18 Z" fill="none" />
      <path d="M8 28 L4 56 Q4 62 10 62 H34 Q40 62 40 56 L36 28 Z" fill="#fff" stroke="#1c2340" strokeWidth="2.4" />
      <path d="M6.6 40 L5 56 Q5 61 10 61 H34 Q39 61 39 56 L37.4 40 Q22 45 6.6 40 Z" fill="#dfe6f0" />
      <path d="M14 32 L12 54" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="M7 28 V22 Q7 4 22 4 Q37 4 37 22 V28 Z" fill={c} stroke="#1c2340" strokeWidth="2.4" />
      <path d="M7 23 H37 V28 H7 Z" fill={f} />
      <circle cx="16" cy="13" r="1.9" fill="#1c2340" />
      <circle cx="22" cy="10" r="1.9" fill="#1c2340" />
      <circle cx="28" cy="13" r="1.9" fill="#1c2340" />
      <circle cx="22" cy="16.5" r="1.9" fill="#1c2340" />
    </svg>
  );
}

/** La tache de vin : un rond qui bave, une auréole, trois gouttes. */
export function Tache({ className = '' }: { className?: string }) {
  return (
    <svg className={`tache ${className}`} viewBox="0 0 200 200" aria-hidden="true">
      <path
        d="M96 18 C126 10 156 28 166 52 C174 72 192 84 184 112 C178 134 164 138 156 158 C146 184 116 186 96 180 C74 174 58 186 40 166 C24 148 32 132 20 112 C8 90 22 66 40 54 C58 42 66 26 96 18 Z"
        fill="#8c1c3f"
        opacity=".8"
      />
      <path
        d="M96 30 C122 24 148 38 156 60 C164 78 178 90 172 110 C166 130 154 134 146 152 C136 172 114 174 96 168 C76 162 62 172 48 156 C34 142 42 128 32 110 C22 92 34 72 50 62 C66 52 72 36 96 30 Z"
        fill="#a42a50"
        opacity=".75"
      />
      <circle cx="186" cy="40" r="7" fill="#8c1c3f" opacity=".85" />
      <circle cx="196" cy="62" r="3.4" fill="#8c1c3f" opacity=".85" />
      <circle cx="16" cy="170" r="5" fill="#8c1c3f" opacity=".85" />
    </svg>
  );
}

export function Couverts() {
  return (
    <svg className="couverts" viewBox="0 0 240 130" aria-hidden="true">
      <g fill="none" stroke="#b0791a" strokeOpacity=".4" strokeWidth="7" strokeLinecap="round" transform="translate(5 6)">
        <path d="M22 62 V116 M218 16 V116" />
      </g>
      <g fill="none" stroke="#eef1f6" strokeLinecap="round">
        <path d="M22 60 V116" strokeWidth="8" />
        <path d="M11 14 V38 Q11 58 22 58 Q33 58 33 38 V14 M22 14 V54" strokeWidth="4.4" />
        <path d="M218 72 V116" strokeWidth="8" />
        <path d="M218 14 Q232 30 228 70 H215 V14 Z" fill="#eef1f6" strokeWidth="2.5" strokeLinejoin="round" />
      </g>
      <g fill="none" stroke="#9aa4b8" strokeWidth="1.6" strokeLinecap="round">
        <path d="M25.5 62 V116 M221.5 74 V116" />
      </g>
    </svg>
  );
}

/** Un verre de rouge vu d'en haut, et son reflet de vin sur la nappe. */
export function Verre({ className = '' }: { className?: string }) {
  return (
    <svg className={`verre ${className}`} viewBox="0 0 240 240" aria-hidden="true">
      <ellipse cx="134" cy="136" rx="92" ry="88" fill="#b26b00" opacity=".2" />
      <ellipse cx="156" cy="162" rx="46" ry="38" fill="#c8224f" opacity=".28" />
      <circle cx="110" cy="108" r="86" fill="#fff" opacity=".42" />
      <circle cx="110" cy="108" r="86" fill="none" stroke="#fff" strokeWidth="4" />
      <circle cx="110" cy="108" r="82" fill="none" stroke="#8f9bb2" strokeWidth="1.4" />
      <circle cx="110" cy="108" r="64" fill="#7d1535" />
      <circle cx="110" cy="108" r="64" fill="none" stroke="#5c0d26" strokeWidth="4" />
      <path d="M64 92 A50 50 0 0 1 104 58" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".75" />
      <path d="M150 146 A56 56 0 0 1 128 160" fill="none" stroke="#e58aa4" strokeWidth="5" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}
