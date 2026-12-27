/** Des fils de jeu factices, à brancher sur le vrai salon du serveur. */
import { act } from '@testing-library/react';

import type { MessageServeur } from '@traitom/server/protocole';

import { Salon } from '../../../server/src/salon.js';

export class FauxWS {
  static readonly OPEN = 1;
  static tous: FauxWS[] = [];
  static surOuverture: ((ws: FauxWS) => void) | null = null;
  readyState = 0;
  envoyes: Record<string, unknown>[] = [];
  recus: string[] = [];
  surEnvoi: ((m: Record<string, unknown>) => void) | null = null;
  onperdu: (() => void) | null = null;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) {
    FauxWS.tous.push(this);
    FauxWS.surOuverture?.(this);
  }
  send(d: string) {
    const m = JSON.parse(d) as Record<string, unknown>;
    this.envoyes.push(m);
    this.surEnvoi?.(m);
  }
  close() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onperdu?.();
    this.onclose?.();
  }
  ouvrir() {
    this.readyState = 1;
    this.onopen?.();
  }
  recevoir(m: MessageServeur) {
    const data = JSON.stringify(m);
    this.recus.push(data);
    this.onmessage?.({ data });
  }
}
export const dernier = () => FauxWS.tous.at(-1) as FauxWS;

/** Branche les faux fils sur le vrai salon du serveur. */
export const brancher = () => {
  const salon = new Salon('KZQB', { graine: () => 5 });
  let cx = 0;
  FauxWS.surOuverture = (ws) => {
    const id = `c${++cx}`;
    // Comme sur le réseau : la réponse n'arrive jamais pendant l'envoi.
    ws.surEnvoi = (m) => void window.setTimeout(() => salon.recevoir(id, m), 5);
    ws.onperdu = () => salon.deconnecter(id);
    queueMicrotask(() => {
      salon.connecter(id, (m) => act(() => ws.recevoir(m)));
      act(() => ws.ouvrir());
    });
  };
  return salon;
};
