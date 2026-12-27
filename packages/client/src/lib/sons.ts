/** Les bruits de la table, fabriqués sur place : aucun fichier à charger. */
import { bus, contexte, lireVolume } from '@tombp/arcade';

let bruitBlanc: AudioBuffer | null = null;

interface Souffle {
  f: number;
  q: number;
  duree: number;
  gain: number;
  retard?: number;
}

function souffle(ctx: AudioContext, sortie: AudioNode, s: Souffle): void {
  if (!bruitBlanc) {
    bruitBlanc = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = bruitBlanc.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + (s.retard ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = bruitBlanc;
  const filtre = ctx.createBiquadFilter();
  filtre.type = 'bandpass';
  filtre.frequency.value = s.f;
  filtre.Q.value = s.q;
  const env = ctx.createGain();
  env.gain.setValueAtTime(s.gain, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + s.duree);
  src.connect(filtre).connect(env).connect(sortie);
  src.start(t);
  src.stop(t + s.duree + 0.02);
}

function note(ctx: AudioContext, sortie: AudioNode, f: number, vers: number, duree: number, gain: number, retard = 0, type: OscillatorType = 'triangle'): void {
  const t = ctx.currentTime + retard;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(vers, t + duree);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(env).connect(sortie);
  o.start(t);
  o.stop(t + duree + 0.03);
}

function jouer(son: (ctx: AudioContext, sortie: AudioNode) => void): void {
  const ctx = contexte();
  const sortie = bus();
  if (!ctx || !sortie || lireVolume() <= 0) return;
  try {
    son(ctx, sortie);
  } catch {
    // Un son raté ne doit jamais arrêter la partie.
  }
}

/**
 * Le frottement du crayon : un souffle qui dure tant que la mine avance, plus fort et plus
 * clair quand la main va vite.
 */
let frottement: { gain: GainNode; filtre: BiquadFilterNode; src: AudioBufferSourceNode } | null = null;

export const sons = {
  /** La mine avance : `vitesse` de 0 à 1. */
  frotter: (vitesse: number) =>
    jouer((ctx, sortie) => {
      if (!frottement) {
        souffle(ctx, sortie, { f: 1200, q: 1, duree: 0.02, gain: 0.0002 });
        const src = ctx.createBufferSource();
        src.buffer = bruitBlanc;
        src.loop = true;
        const filtre = ctx.createBiquadFilter();
        filtre.type = 'bandpass';
        filtre.Q.value = 0.8;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(filtre).connect(gain).connect(sortie);
        src.start();
        frottement = { gain, filtre, src };
      }
      const t = ctx.currentTime;
      frottement.gain.gain.cancelScheduledValues(t);
      frottement.gain.gain.setTargetAtTime(0.03 + vitesse * 0.13, t, 0.02);
      frottement.gain.gain.setTargetAtTime(0, t + 0.07, 0.05);
      frottement.filtre.frequency.setTargetAtTime(1300 + vitesse * 1900, t, 0.03);
    }),
  lever: () => {
    const f = frottement;
    frottement = null;
    if (!f) return;
    try {
      f.gain.gain.cancelScheduledValues(0);
      f.gain.gain.setTargetAtTime(0, f.gain.context.currentTime, 0.03);
      f.src.stop(f.gain.context.currentTime + 0.25);
    } catch {
      // Déjà arrêté.
    }
  },
  /** L'addition qu'on déplie. */
  papier: () =>
    jouer((c, s) => {
      souffle(c, s, { f: 3600, q: 0.7, duree: 0.09, gain: 0.32 });
      souffle(c, s, { f: 2300, q: 0.9, duree: 0.13, gain: 0.26, retard: 0.06 });
    }),
  /** Le crayon qu'on repose. */
  poser: () =>
    jouer((c, s) => {
      note(c, s, 420, 250, 0.05, 0.26, 0, 'sine');
      souffle(c, s, { f: 1900, q: 2, duree: 0.03, gain: 0.3 });
      note(c, s, 370, 230, 0.05, 0.14, 0.08, 'sine');
    }),
  /** Le fond de la salière sur la table. */
  saliere: () =>
    jouer((c, s) => {
      note(c, s, 260, 150, 0.07, 0.36, 0, 'sine');
      note(c, s, 2350, 2300, 0.16, 0.07, 0.004, 'sine');
      souffle(c, s, { f: 5200, q: 2, duree: 0.05, gain: 0.12, retard: 0.02 });
    }),
  /** Le verre se renverse. */
  verre: () =>
    jouer((c, s) => {
      note(c, s, 1870, 1840, 0.5, 0.16, 0, 'sine');
      note(c, s, 2790, 2760, 0.36, 0.09, 0.01, 'sine');
      souffle(c, s, { f: 700, q: 0.8, duree: 0.5, gain: 0.5, retard: 0.13 });
      souffle(c, s, { f: 420, q: 1.2, duree: 0.7, gain: 0.4, retard: 0.24 });
    }),
  /** Fausse piste. */
  innocent: () =>
    jouer((c, s) => {
      note(c, s, 392, 390, 0.16, 0.24, 0, 'triangle');
      note(c, s, 311, 309, 0.28, 0.24, 0.15, 'triangle');
    }),
  /** C'est à toi. */
  toi: () =>
    jouer((c, s) => {
      note(c, s, 659, 657, 0.13, 0.17, 0, 'triangle');
      note(c, s, 880, 878, 0.22, 0.17, 0.1, 'triangle');
    }),
  tic: () => jouer((c, s) => note(c, s, 1100, 900, 0.03, 0.13, 0, 'square')),
};
