/** Le bistrot en plein midi : la nappe à carreaux, et parfois un verre de rouge. */
import { Verre } from './Objets.js';

export function Decor({ verre = false }: { verre?: boolean }) {
  return (
    <div className="decor" aria-hidden="true">
      {verre && <Verre />}
    </div>
  );
}
