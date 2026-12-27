/**
 * Ce qui passe sur le fil entre un appareil et le salon. L'appareil envoie des intentions,
 * le salon répond par une vue déjà filtrée. Les traits voyagent à part : posés, une seule
 * fois chacun ; en cours, par petits bouts, pour qu'on les voie se dessiner en direct.
 */
import type { Action, Options, Trait, VuePartie } from '@traitom/engine';

export const VERSION_PROTOCOLE = 1;
export const CHEMIN_CANAL = '/ws';
/** La liste complète des thèmes cochés est le plus gros message honnête. */
export const TAILLE_MESSAGE_MAX = 14_000;
/** Nombres (x, y, x, y…) par envoi de trait. */
export const MORCEAU_MAX = 80;

/** 24 lettres : ni I ni O, qu'on confond avec 1 et 0 à voix haute. */
const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const LONGUEUR_CODE = 4;

export function genererCode(aleatoire: () => number = Math.random): string {
  let c = '';
  for (let i = 0; i < LONGUEUR_CODE; i++) c += LETTRES[Math.floor(aleatoire() * LETTRES.length)];
  return c;
}

/** Tolère les minuscules, espaces et tirets ; `null` si ce n'est pas un code. */
export function normaliserCode(brut: string): string | null {
  const c = brut.toUpperCase().replace(/[\s-]+/g, '');
  return c.length === LONGUEUR_CODE && [...c].every((l) => LETTRES.includes(l)) ? c : null;
}

export type MessageClient =
  | { t: 'entrer'; nom?: string; jeton?: string; v?: number }
  /** Celui qui tient la table : réglages, départ de la manche, fin de partie. */
  | { t: 'options'; options: Options }
  | { t: 'commencer' }
  | { t: 'terminer' }
  /** Ne plus attendre ceux qu'on attend. */
  | { t: 'passer' }
  | { t: 'expulser'; id: number }
  | { t: 'signe'; signe: number }
  | { t: 'jouer'; action: Exclude<Action, { t: 'poser' }> }
  /** Un bout du trait en cours. `debut` : on repart d'une ligne neuve. */
  | { t: 'trace'; p: number[]; debut?: boolean }
  | { t: 'effacer' }
  /** `n` : le nombre de points tracés, pour vérifier que rien ne s'est perdu. */
  | { t: 'poser'; n: number }
  | { t: 'partir' }
  | { t: 'ping' };

export interface MembreVue {
  id: number;
  nom: string;
  signe: number;
  connecte: boolean;
}

export interface VueSalon {
  code: string;
  moi: number;
  hote: number;
  membres: MembreVue[];
  options: Options;
  /** Ses `traits` sont vides : ils arrivent par `dessin` et `pose`. */
  partie: VuePartie | null;
  /** Millisecondes qui restent pour tracer. */
  reste: number | null;
  /** Ça fait longtemps qu'on attend quelqu'un : on peut passer. */
  peutPasser: boolean;
}

export type CodeErreurSalon = 'salon-inconnu' | 'salon-plein' | 'jeton-inconnu' | 'nom' | 'pas-assis' | 'message' | 'debit' | 'version' | 'trait' | 'moteur';

export type MessageServeur =
  | { t: 'bienvenue'; code: string; jeton: string }
  | { t: 'etat'; vue: VueSalon }
  /** Tout le dessin : à l'arrivée, et au début de chaque manche. */
  | { t: 'dessin'; traits: Trait[] }
  | { t: 'pose'; trait: Trait }
  | { t: 'vif'; de: number; p: number[]; debut?: boolean }
  | { t: 'vif-efface' }
  | { t: 'erreur'; message: string; code?: CodeErreurSalon }
  | { t: 'adieu'; raison: 'expulse' | 'parti' | 'remplace' | 'ferme' }
  | { t: 'pong' };
