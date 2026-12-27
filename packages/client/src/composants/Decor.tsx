/** Le bistrot en plein midi : la nappe à carreaux, l'ombre du platane, un verre de rouge. */
import { Verre } from './Objets.js';

export function Decor({ verre = true }: { verre?: boolean }) {
  return (
    <div className="decor" aria-hidden="true">
      <svg className="feuillage" viewBox="0 0 900 700" preserveAspectRatio="xMinYMin slice">
        <defs>
          <filter id="flou" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <path id="platane" d="M0 0 C-14 -22 -44 -20 -52 -44 C-34 -46 -30 -54 -32 -74 C-14 -70 -6 -82 0 -104 C6 -82 14 -70 32 -74 C30 -54 34 -46 52 -44 C44 -20 14 -22 0 0 Z" />
        </defs>
        <g filter="url(#flou)" fill="#a86200">
          {[
            [60, 90, 1.6, 130], [190, 40, 1.4, 170], [330, 70, 1.5, 200], [120, 220, 1.5, 95], [20, 330, 1.3, 70], [250, 170, 1.2, 150], [470, 20, 1.3, 190],
            [400, 160, 1, 215], [80, 450, 1.1, 60], [600, 50, 1.1, 175], [210, 310, 0.9, 120], [700, 10, 1.2, 200],
          ].map(([x, y, k, r], i) => (
            <use key={i} href="#platane" transform={`translate(${x} ${y}) rotate(${r}) scale(${k})`} />
          ))}
          <path d="M-20 -20 Q220 60 520 -10 L520 -30 L-20 -30 Z M-20 0 Q60 200 -10 470 L-30 470 L-30 0 Z" />
        </g>
      </svg>
      {verre && <Verre />}
    </div>
  );
}
