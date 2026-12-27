/**
 * Le fil entre le téléphone et le salon : un WebSocket qui se rouvre tout
 * seul (coupure, veille, rechargement) et reprend la place avec le jeton.
 *
 * Le téléphone ne décide de rien : il envoie des intentions, le salon
 * répond par une vue complète. Si la ligne est coupée, on ne garde pas les
 * demandes en attente : l'écran grise ses boutons jusqu'au retour.
 */

import type { Trait } from '@traitom/engine';
import { VERSION_PROTOCOLE, type CodeErreurSalon, type MessageClient, type MessageServeur, type VueSalon } from '@traitom/server/protocole';

import type { TraitVif } from '../lib/vif.js';
import { ecrirePlace } from './memoire.js';

export type Demande = { creer: true; nom: string } | { creer: false; code: string; nom?: string; jeton?: string };

export type Liaison = 'connexion' | 'ouverte' | 'coupee' | 'fermee';

export interface EtatCanal {
  liaison: Liaison;
  vue: VueSalon | null;
  /** Le dessin posé : il arrive à part, trait par trait. */
  traits: Trait[];
  /** L'instant, à l'horloge d'ici, où le temps de tracer s'arrête. */
  echeance: number | null;
  /** La dernière erreur, numérotée pour qu'un même message puisse revenir. */
  erreur: { message: string; code: CodeErreurSalon | null; n: number } | null;
  /** Fin de la ligne : pourquoi (expulsé, parti, salon inconnu…). */
  fin: { raison: 'expulse' | 'parti' | 'remplace' | 'ferme' | 'refuse'; message: string } | null;
}

const ATTENTE_MIN = 500;
const ATTENTE_MAX = 8000;
const PING_MS = 25_000;
/** Sans réponse au bout de ce délai, la ligne est morte même si elle se dit ouverte. */
const PONG_MS = 6000;

/** Erreurs qui mettent fin à la tentative d'entrer (inutile de réessayer). */
const FATALES: CodeErreurSalon[] = ['salon-inconnu', 'jeton-inconnu', 'nom', 'salon-plein', 'version'];

export class CanalSalon {
  private ws: WebSocket | null = null;
  private attente = ATTENTE_MIN;
  private relance: number | null = null;
  private ping: number | null = null;
  private pong: number | null = null;
  private arrete = false;
  private demande: Demande;
  private nErreur = 0;
  /** Assis au moins une fois : une erreur « nom » ne peut plus arriver. */
  private assis = false;
  etat: EtatCanal = { liaison: 'connexion', vue: null, traits: [], echeance: null, erreur: null, fin: null };

  constructor(
    private readonly adresse: string,
    demande: Demande,
    private readonly surEtat: (e: EtatCanal) => void,
    /** Le trait en cours, écrit directement : il va trop vite pour passer par l'état. */
    private readonly vif: TraitVif,
    private readonly fabrique: (url: string) => WebSocket = (url) => new WebSocket(url),
  ) {
    this.demande = demande;
    this.ouvrir();
    document.addEventListener('visibilitychange', this.surVisibilite);
    window.addEventListener('online', this.surVisibilite);
  }

  private maj(p: Partial<EtatCanal>): void {
    this.etat = { ...this.etat, ...p };
    this.surEtat(this.etat);
  }

  private url(): string {
    const d = this.demande;
    return d.creer ? `${this.adresse}?creer=1` : `${this.adresse}?code=${encodeURIComponent(d.code)}`;
  }

  private ouvrir(): void {
    if (this.arrete) return;
    this.maj({ liaison: this.etat.vue ? 'coupee' : 'connexion' });
    let ws: WebSocket;
    try {
      ws = this.fabrique(this.url());
    } catch {
      this.programmer();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      const d = this.demande;
      const m: MessageClient = d.creer
        ? { t: 'entrer', nom: d.nom, v: VERSION_PROTOCOLE }
        : { t: 'entrer', v: VERSION_PROTOCOLE, ...(d.jeton ? { jeton: d.jeton } : {}), ...(d.nom ? { nom: d.nom } : {}) };
      ws.send(JSON.stringify(m));
      this.ping = window.setInterval(() => this.sonder(), PING_MS);
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      this.oublierPong();
      let m: MessageServeur;
      try {
        m = JSON.parse(String(e.data)) as MessageServeur;
      } catch {
        return;
      }
      this.recevoir(m);
    };
    ws.onclose = () => {
      if (this.ws === ws) this.perdre();
    };
    ws.onerror = () => undefined;
  }

  private perdre(): void {
    this.ws = null;
    if (this.ping !== null) window.clearInterval(this.ping);
    this.ping = null;
    this.oublierPong();
    if (this.arrete) return;
    this.maj({ liaison: this.etat.vue ? 'coupee' : 'connexion' });
    this.programmer();
  }

  /** Un téléphone qui sort de veille croit souvent sa ligne ouverte : on vérifie. */
  private sonder(): void {
    if (!this.envoyer({ t: 'ping' }) || this.pong !== null) return;
    this.pong = window.setTimeout(() => {
      this.pong = null;
      const ws = this.ws;
      this.attente = ATTENTE_MIN;
      this.perdre();
      ws?.close();
    }, PONG_MS);
  }

  private oublierPong(): void {
    if (this.pong !== null) window.clearTimeout(this.pong);
    this.pong = null;
  }

  private programmer(): void {
    if (this.arrete || this.relance !== null) return;
    this.relance = window.setTimeout(() => {
      this.relance = null;
      this.ouvrir();
    }, this.attente);
    this.attente = Math.min(ATTENTE_MAX, this.attente * 2);
  }

  /** Retour au premier plan : on n'attend pas la prochaine tentative. */
  private surVisibilite = (): void => {
    if (document.hidden || this.arrete) return;
    if (this.ws) {
      this.sonder();
      return;
    }
    if (this.relance !== null) window.clearTimeout(this.relance);
    this.relance = null;
    this.attente = ATTENTE_MIN;
    this.ouvrir();
  };

  private recevoir(m: MessageServeur): void {
    switch (m.t) {
      case 'bienvenue':
        this.assis = true;
        this.attente = ATTENTE_MIN;
        // Désormais, on revient toujours avec le jeton.
        this.demande = { creer: false, code: m.code, jeton: m.jeton };
        ecrirePlace({ code: m.code, jeton: m.jeton });
        return;
      case 'etat':
        {
          const { reste } = m.vue;
          const calcule = reste === null ? null : Date.now() + reste;
          const avant = this.etat.echeance;
          // Deux vues d'affilée ne tombent pas à la même milliseconde : le compteur ne doit pas trembler.
          const echeance = calcule !== null && avant !== null && Math.abs(calcule - avant) < 700 ? avant : calcule;
          this.maj({ liaison: 'ouverte', vue: m.vue, echeance });
        }
        return;
      case 'dessin':
        // Ma propre ligne, commencée avant une coupure, reste à l'écran : on va la renvoyer.
        if (this.vif.de !== this.etat.vue?.moi) this.vif.effacer();
        this.maj({ traits: m.traits });
        return;
      case 'pose':
        // Une ligne plus courte que ce que je voyais (temps écoulé) remplace la mienne.
        if (this.vif.de === m.trait.joueur) this.vif.lever();
        this.maj({ traits: [...this.etat.traits, m.trait] });
        this.vif.effacer();
        return;
      case 'vif':
        this.vif.recevoir(m.de, m.p, m.debut === true);
        return;
      case 'vif-efface':
        this.vif.effacer();
        return;
      case 'erreur': {
        this.nErreur += 1;
        const erreur = { message: m.message, code: m.code ?? null, n: this.nErreur };
        if (m.code && FATALES.includes(m.code) && !(this.assis && m.code === 'nom')) {
          if (m.code === 'salon-inconnu' || m.code === 'jeton-inconnu') ecrirePlace(null);
          this.arreter();
          this.maj({ erreur, fin: { raison: 'refuse', message: m.message }, liaison: 'fermee' });
          return;
        }
        this.maj({ erreur });
        return;
      }
      case 'adieu': {
        if (m.raison !== 'remplace') ecrirePlace(null);
        const messages = {
          expulse: 'On t’a retiré de la table.',
          parti: 'Tu as quitté la table.',
          remplace: 'Ta partie est ouverte sur un autre onglet ou un autre téléphone.',
          ferme: 'Cette table est débarrassée.',
        } as const;
        this.arreter();
        this.maj({ fin: { raison: m.raison, message: messages[m.raison] }, liaison: 'fermee' });
        return;
      }
      case 'pong':
        return;
    }
  }

  envoyer(m: MessageClient): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(m));
    return true;
  }

  arreter(): void {
    this.arrete = true;
    if (this.relance !== null) window.clearTimeout(this.relance);
    if (this.ping !== null) window.clearInterval(this.ping);
    this.oublierPong();
    this.relance = null;
    this.ping = null;
    document.removeEventListener('visibilitychange', this.surVisibilite);
    window.removeEventListener('online', this.surVisibilite);
    const ws = this.ws;
    this.ws = null;
    try {
      ws?.close();
    } catch {
      // Déjà fermé.
    }
  }
}
