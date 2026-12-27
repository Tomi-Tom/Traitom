/**
 * Les règles de Traitom, sans réseau ni horloge : `jouer(partie, joueur, action)` rend une
 * nouvelle partie, ou lève une `ErreurTraitom` avec un message prêt à afficher.
 *
 * Le déroulé : `distribution` (chacun lit son addition), `dessin` (une ligne chacun son tour),
 * `vote`, parfois `chance` (le traître démasqué tente le mot), `bilan`, et `fin`.
 *
 * Tout ce qui part vers un joueur passe par `vuePour` : c'est le seul filtre des secrets.
 */
import { Hasard } from './rng.js';
import { NOM_MAX, TENTATIVE_MAX, cleNom, memeMot, nettoyer } from './texte.js';
import { relireTrait, type Encre } from './trait.js';

// Partout où le moteur tourne (navigateur, Node, Cloudflare), sans demander les types du DOM.
declare function structuredClone<T>(valeur: T): T;

export const JOUEURS_MIN = 3;
export const JOUEURS_MAX = 12;

export type Niveau = 1 | 2 | 3;
export type Phase = 'distribution' | 'dessin' | 'vote' | 'chance' | 'bilan' | 'fin';

export interface Options {
  /** Lignes de chacun avant le vote, de 1 à 5. */
  lignes: number;
  imposteurs: number | 'surprise';
  /** Secondes par ligne ; 0 : sans limite. */
  temps: 0 | 15 | 30 | 60;
  encre: Encre;
  /** Le traître connaît le thème du mot. */
  theme: boolean;
  /** Le traître peut tracer la toute première ligne. */
  imposteurCommence: boolean;
  /** À plusieurs, les traîtres se connaissent. */
  complices: boolean;
  /** Démasqué, le traître tente de deviner le mot. */
  derniereChance: boolean;
  vote: 'secret' | 'ouvert';
  /** Si un traître court toujours après le vote. */
  apresVote: 'fin' | 'tour';
  egalite: 'revote' | 'personne';
  ordre: 'fixe' | 'tire';
  niveaux: Niveau[];
  /** Thèmes cochés ; vide : ceux du quotidien. */
  themes: string[];
  /** Nombre de manches ; 0 : tant qu'on veut. */
  manches: number;
}

export const OPTIONS_DEPART: Options = {
  lignes: 2,
  imposteurs: 1,
  temps: 0,
  encre: 'libre',
  theme: false,
  imposteurCommence: false,
  complices: false,
  derniereChance: true,
  vote: 'secret',
  apresVote: 'fin',
  egalite: 'revote',
  ordre: 'fixe',
  niveaux: [1, 2],
  themes: [],
  manches: 3,
};
export const MANCHES_POSSIBLES = [1, 3, 5, 8, 0] as const;

export interface Joueur {
  id: number;
  nom: string;
  /** De 0 à 11 : sa couleur et son signe. */
  signe: number;
  points: number;
  /** A quitté la table. */
  parti: boolean;
}
export interface Trait {
  joueur: number;
  /** Le tour de lignes, à partir de 1. */
  tour: number;
  points: number[];
}
export interface MotTire {
  mot: string;
  theme: string;
}
export interface Scrutin {
  /** Qui a désigné qui. */
  votes: { de: number; pour: number[] }[];
  /** Les désignés de ce scrutin, dans l'ordre des voix. */
  accuses: number[];
  /** Parmi eux, les vrais traîtres. */
  coupables: number[];
  /** Ceux que l'égalité a sauvés, ou renvoyés à un second vote. */
  egalite: number[];
  suite: 'revote' | 'tour' | 'chance' | 'bilan';
}
export interface Chance {
  joueur: number;
  texte: string | null;
  juste: boolean;
}
export interface Bilan {
  mot: string;
  theme: string;
  imposteurs: number[];
  /** `table` : tous démasqués, aucun n'a trouvé le mot. */
  gagnant: 'table' | 'traitres' | 'personne';
  points: { joueur: number; gain: number }[];
}
export interface Manche {
  numero: number;
  secret: MotTire;
  imposteurs: number[];
  participants: number[];
  lu: number[];
  ordre: number[];
  tour: number;
  rang: number;
  toursPrevus: number;
  traits: Trait[];
  scrutins: Scrutin[];
  bulletins: { de: number; pour: number[] }[];
  candidats: number[];
  aDesigner: number;
  /** Désignés avant un revote, déjà acquis. */
  acquis: number[];
  revote: boolean;
  demasques: number[];
  chances: Chance[];
  bilan: Bilan | null;
}
export interface Partie {
  version: 1;
  joueurs: Joueur[];
  options: Options;
  phase: Phase;
  manche: Manche;
  /** Les mots déjà sortis ce soir. */
  sortis: string[];
  rng: number;
}

export type Action =
  | { t: 'lu' }
  | { t: 'poser'; points: number[] }
  | { t: 'voter'; pour: number[] }
  | { t: 'deviner'; texte: string }
  | { t: 'renoncer' }
  /** La table accepte la réponse d'un traître que le jeu a refusée. */
  | { t: 'accorder'; joueur: number };

/** Une faute que le joueur peut lire. */
export class ErreurTraitom extends Error {}
const refuser = (message: string): never => {
  throw new ErreurTraitom(message);
};

/** Le plus de traîtres qu'une table supporte : toujours strictement moins que les innocents. */
export const imposteursMax = (joueurs: number): number => Math.max(1, Math.ceil(joueurs / 2) - 1);

const dans = <T>(liste: readonly T[], v: unknown, defaut: T): T => (liste.includes(v as T) ? (v as T) : defaut);
const oui = (v: unknown, defaut: boolean): boolean => (typeof v === 'boolean' ? v : defaut);

/** Relit des réglages venus du stockage ou du réseau : tout ce qui est étrange reprend sa valeur de départ. */
export function relireOptions(brut: unknown, estTheme: (id: string) => boolean = () => true): Options {
  const o = (typeof brut === 'object' && brut !== null ? brut : {}) as Record<string, unknown>;
  const d = OPTIONS_DEPART;
  const niveaux = Array.isArray(o.niveaux) ? ([1, 2, 3] as const).filter((n) => (o.niveaux as unknown[]).includes(n)) : [];
  const themes = Array.isArray(o.themes) ? [...new Set(o.themes.filter((t): t is string => typeof t === 'string' && t.length < 60 && estTheme(t)))] : [];
  return {
    lignes: dans([1, 2, 3, 4, 5], o.lignes, d.lignes),
    imposteurs: dans<number | 'surprise'>([1, 2, 3, 4, 5, 'surprise'], o.imposteurs, d.imposteurs),
    temps: dans([0, 15, 30, 60] as const, o.temps, d.temps),
    encre: dans(['libre', 'moyenne', 'courte'] as const, o.encre, d.encre),
    theme: oui(o.theme, d.theme),
    imposteurCommence: oui(o.imposteurCommence, d.imposteurCommence),
    complices: oui(o.complices, d.complices),
    derniereChance: oui(o.derniereChance, d.derniereChance),
    vote: dans(['secret', 'ouvert'] as const, o.vote, d.vote),
    apresVote: dans(['fin', 'tour'] as const, o.apresVote, d.apresVote),
    egalite: dans(['revote', 'personne'] as const, o.egalite, d.egalite),
    ordre: dans(['fixe', 'tire'] as const, o.ordre, d.ordre),
    niveaux: niveaux.length ? [...niveaux] : [...d.niveaux],
    themes: themes.slice(0, 700),
    manches: dans(MANCHES_POSSIBLES as readonly number[], o.manches, d.manches),
  };
}

/** Ouvre une partie et distribue la première manche. */
export function nouvellePartie(
  joueurs: readonly { id: number; nom: string; signe: number }[],
  options: Options,
  secret: MotTire,
  graine: number,
  sortis: readonly string[] = [],
): Partie {
  const noms = joueurs.map((j) => nettoyer(j.nom, NOM_MAX));
  if (joueurs.length < JOUEURS_MIN) refuser(`Il faut être au moins ${JOUEURS_MIN}.`);
  if (joueurs.length > JOUEURS_MAX) refuser(`La table a ${JOUEURS_MAX} places.`);
  if (noms.some((n) => n === '')) refuser('Il manque un prénom.');
  const cles = noms.map(cleNom);
  const double = cles.findIndex((c, i) => cles.indexOf(c) !== i);
  if (double >= 0) refuser(`Deux « ${noms[double]} » à la table : change un des deux prénoms.`);
  const p: Partie = {
    version: 1,
    joueurs: joueurs.map((j, i) => ({ id: j.id, nom: noms[i]!, signe: j.signe, points: 0, parti: false })),
    options,
    phase: 'distribution',
    manche: null as unknown as Manche,
    sortis: [...sortis],
    rng: graine >>> 0,
  };
  return distribuer(p, secret, 1);
}

/** La manche suivante, avec un nouveau mot. `arrivants` : ceux qui se sont assis entre-temps. */
export function mancheSuivante(
  avant: Partie,
  secret: MotTire,
  options: Options = avant.options,
  arrivants: readonly { id: number; nom: string; signe: number }[] = [],
): Partie {
  if (avant.phase !== 'bilan') refuser('La manche n’est pas finie.');
  const p = structuredClone(avant);
  p.joueurs = [...p.joueurs.filter((j) => !j.parti), ...arrivants.map((j) => ({ ...j, points: 0, parti: false }))].slice(0, JOUEURS_MAX);
  p.options = options;
  if (p.joueurs.length < JOUEURS_MIN) refuser(`Il faut être au moins ${JOUEURS_MIN}.`);
  return distribuer(p, secret, p.manche.numero + 1);
}

function distribuer(p: Partie, secret: MotTire, numero: number): Partie {
  const h = new Hasard(p.rng);
  const ids = p.joueurs.map((j) => j.id);
  const max = imposteursMax(ids.length);
  const voulu = p.options.imposteurs;
  const n = voulu === 'surprise' ? 1 + h.entier(max) : Math.min(voulu, max);
  const imposteurs = h.melanger(ids).slice(0, n);
  p.phase = 'distribution';
  p.sortis.push(secret.mot);
  p.manche = {
    numero,
    secret,
    imposteurs,
    participants: ids,
    lu: [],
    ordre: premierOrdre(p.options, ids, imposteurs, h),
    tour: 1,
    rang: 0,
    toursPrevus: p.options.lignes,
    traits: [],
    scrutins: [],
    bulletins: [],
    candidats: [],
    aDesigner: 0,
    acquis: [],
    revote: false,
    demasques: [],
    chances: [],
    bilan: null,
  };
  p.rng = h.etat();
  return p;
}

/** Fixe : l'ordre de la table, à partir de quelqu'un au hasard. Le traître n'ouvre pas, sauf réglage. */
function premierOrdre(o: Options, ids: number[], imposteurs: number[], h: Hasard): number[] {
  const premier = h.choisir(o.imposteurCommence ? ids : ids.filter((i) => !imposteurs.includes(i)));
  if (o.ordre === 'tire') return [premier, ...h.melanger(ids.filter((i) => i !== premier))];
  const k = ids.indexOf(premier);
  return [...ids.slice(k), ...ids.slice(0, k)];
}

const joueur = (p: Partie, id: number): Joueur => p.joueurs.find((j) => j.id === id) ?? refuser('Tu n’es pas à cette table.');
const present = (p: Partie, id: number): boolean => p.joueurs.some((j) => j.id === id && !j.parti);

/** Ceux qui jouent encore : ni partis, ni déjà démasqués. */
export const enJeu = (p: Partie): number[] => p.manche.participants.filter((id) => present(p, id) && !p.manche.demasques.includes(id));

/** Celui dont on attend un geste, s'il n'y en a qu'un. */
export function aQui(p: Partie): number | null {
  if (p.phase === 'dessin') return p.manche.ordre[p.manche.rang] ?? null;
  if (p.phase === 'chance') return p.manche.chances.find((c) => c.texte === null)?.joueur ?? null;
  return null;
}
/** Ceux qui n'ont pas encore lu, ou pas encore voté. */
export function attendus(p: Partie): number[] {
  if (p.phase === 'distribution') return enJeu(p).filter((id) => !p.manche.lu.includes(id));
  if (p.phase === 'vote') return enJeu(p).filter((id) => !p.manche.bulletins.some((b) => b.de === id));
  const q = aQui(p);
  return q === null ? [] : [q];
}

/** Combien de personnes ce joueur doit désigner : jamais lui-même, donc parfois une de moins. */
export const combienDesigner = (aDesigner: number, candidats: readonly number[], de: number): number =>
  Math.min(aDesigner, candidats.filter((c) => c !== de).length);

export function jouer(avant: Partie, id: number, action: Action): Partie {
  const p = structuredClone(avant);
  const m = p.manche;
  joueur(p, id);
  switch (action.t) {
    case 'lu':
      if (p.phase !== 'distribution') return p;
      if (!m.lu.includes(id)) m.lu.push(id);
      if (attendus(p).length === 0) commencerDessin(p);
      return p;
    case 'poser': {
      if (p.phase !== 'dessin' || aQui(p) !== id) refuser('Ce n’est pas ton tour.');
      const points = relireTrait(action.points, p.options.encre) ?? refuser('Ta ligne est trop courte. Trace-la d’un seul geste.');
      m.traits.push({ joueur: id, tour: m.tour, points });
      avancer(p);
      return p;
    }
    case 'voter': {
      if (p.phase !== 'vote' || !enJeu(p).includes(id)) refuser('Ce n’est pas le moment de voter.');
      if (m.bulletins.some((b) => b.de === id)) refuser('Tu as déjà voté.');
      const pour = [...new Set(action.pour)];
      const n = combienDesigner(m.aDesigner, m.candidats, id);
      if (pour.includes(id)) refuser('Pas toi-même !');
      if (pour.some((c) => !m.candidats.includes(c))) refuser('Cette personne n’est pas en cause.');
      if (pour.length !== n) refuser(n === 1 ? 'Désigne une personne.' : `Désigne ${n} personnes.`);
      m.bulletins.push({ de: id, pour });
      if (attendus(p).length === 0) depouiller(p);
      return p;
    }
    case 'deviner':
    case 'renoncer': {
      if (p.phase !== 'chance' || aQui(p) !== id) refuser('Ce n’est pas à toi de deviner.');
      const c = m.chances.find((x) => x.joueur === id)!;
      c.texte = action.t === 'deviner' ? nettoyer(action.texte, TENTATIVE_MAX) : '';
      if (action.t === 'deviner' && c.texte === '') refuser('Écris un mot.');
      c.juste = c.texte !== '' && memeMot(c.texte, m.secret.mot);
      // Un seul bon mot suffit : les autres traîtres n'ont plus rien à prouver.
      if (c.juste) m.chances = m.chances.filter((x) => x.texte !== null);
      if (aQui(p) === null) conclure(p);
      return p;
    }
    case 'accorder': {
      const c = m.chances.find((x) => x.joueur === action.joueur);
      if (p.phase !== 'bilan' || !c || !c.texte || c.juste) return refuser('Il n’y a rien à accorder.');
      c.juste = true;
      for (const g of m.bilan!.points) joueur(p, g.joueur).points -= g.gain;
      conclure(p);
      return p;
    }
  }
}

function commencerDessin(p: Partie): void {
  p.phase = 'dessin';
  sauterAbsents(p);
}

/** Passe à la personne suivante ; au bout du tour, on recommence ou on vote. */
function avancer(p: Partie): void {
  p.manche.rang += 1;
  sauterAbsents(p);
}
function sauterAbsents(p: Partie): void {
  const m = p.manche;
  const la = enJeu(p);
  for (;;) {
    while (m.rang < m.ordre.length && !la.includes(m.ordre[m.rang]!)) m.rang += 1;
    if (m.rang < m.ordre.length) return;
    if (m.tour >= m.toursPrevus) return ouvrirVote(p);
    nouveauTour(p);
  }
}
function nouveauTour(p: Partie): void {
  const m = p.manche;
  m.tour += 1;
  m.rang = 0;
  if (p.options.ordre === 'tire') {
    const h = new Hasard(p.rng);
    m.ordre = h.melanger(m.ordre);
    p.rng = h.etat();
  }
}

function ouvrirVote(p: Partie): void {
  const m = p.manche;
  p.phase = 'vote';
  const blanchis = m.scrutins.flatMap((s) => s.accuses);
  m.candidats = enJeu(p).filter((id) => !blanchis.includes(id));
  m.aDesigner = m.imposteurs.length - m.demasques.length;
  m.bulletins = [];
  m.acquis = [];
  m.revote = false;
}

/** Les voix de chacun, du plus désigné au moins désigné. */
export function compter(votes: readonly { pour: readonly number[] }[], candidats: readonly number[]): { joueur: number; voix: number }[] {
  return candidats
    .map((joueur) => ({ joueur, voix: votes.filter((v) => v.pour.includes(joueur)).length }))
    .sort((a, b) => b.voix - a.voix);
}

function depouiller(p: Partie): void {
  const m = p.manche;
  const comptes = compter(m.bulletins, m.candidats).filter((c) => c.voix > 0);
  const nouveaux: number[] = [];
  let egalite: number[] = [];
  let places = m.aDesigner;
  while (places > 0 && comptes.length > 0) {
    const groupe = comptes.filter((c) => c.voix === comptes[0]!.voix).map((c) => c.joueur);
    if (groupe.length > places) {
      egalite = groupe;
      break;
    }
    nouveaux.push(...groupe);
    comptes.splice(0, groupe.length);
    places -= groupe.length;
  }
  const accuses = [...m.acquis, ...nouveaux];
  const scrutin: Scrutin = { votes: m.bulletins, accuses, coupables: [], egalite, suite: 'bilan' };
  m.scrutins.push(scrutin);
  m.bulletins = [];
  if (egalite.length > 0 && !m.revote && p.options.egalite === 'revote') {
    // On ne dit pas encore si les premiers désignés sont coupables : le second vote en dépendrait.
    scrutin.suite = 'revote';
    scrutin.accuses = [];
    m.acquis = accuses;
    m.candidats = egalite;
    m.aDesigner = places;
    m.revote = true;
    return;
  }
  scrutin.coupables = accuses.filter((id) => m.imposteurs.includes(id));
  m.demasques.push(...scrutin.coupables);
  const encore = m.demasques.length < m.imposteurs.length;
  const dejaProlonge = m.toursPrevus > p.options.lignes;
  if (encore && p.options.apresVote === 'tour' && !dejaProlonge && enJeu(p).length >= JOUEURS_MIN) {
    scrutin.suite = 'tour';
    m.toursPrevus += 1;
    p.phase = 'dessin';
    nouveauTour(p);
    sauterAbsents(p);
    return;
  }
  const tentent = p.options.derniereChance ? m.demasques.filter((id) => present(p, id)) : [];
  if (tentent.length > 0) {
    scrutin.suite = 'chance';
    m.chances = tentent.map((j) => ({ joueur: j, texte: null, juste: false }));
    p.phase = 'chance';
    return;
  }
  conclure(p);
}

/**
 * Les points. Innocent : 1 par traître désigné, et 1 de plus si la table gagne.
 * Traître : 3 s'il n'est pas démasqué, 2 s'il l'est mais qu'il trouve le mot.
 */
function conclure(p: Partie): void {
  const m = p.manche;
  const trouve = m.chances.some((c) => c.juste);
  const gagnant = m.demasques.length === m.imposteurs.length && !trouve ? 'table' : 'traitres';
  const designes = (id: number) => new Set(m.scrutins.flatMap((s) => s.votes.filter((v) => v.de === id).flatMap((v) => v.pour)));
  const points = m.participants.filter((id) => present(p, id)).map((id) => {
    if (m.imposteurs.includes(id)) {
      const gain = !m.demasques.includes(id) ? 3 : m.chances.some((c) => c.joueur === id && c.juste) ? 2 : 0;
      return { joueur: id, gain };
    }
    const d = designes(id);
    return { joueur: id, gain: m.imposteurs.filter((i) => d.has(i)).length + (gagnant === 'table' ? 1 : 0) };
  });
  for (const g of points) joueur(p, g.joueur).points += g.gain;
  m.bilan = { ...m.secret, imposteurs: m.imposteurs, gagnant, points };
  p.phase = 'bilan';
}

/** Est-ce la dernière manche prévue ? */
export const derniere = (p: { options: Options; manche: { numero: number } }): boolean =>
  p.options.manches > 0 && p.manche.numero >= p.options.manches;

/** Après le dernier bilan, ou quand on décide de s'arrêter. */
export function terminer(avant: Partie): Partie {
  if (avant.phase !== 'bilan') refuser('La manche n’est pas finie.');
  return { ...structuredClone(avant), phase: 'fin' };
}

/**
 * Le geste attendu ne viendra pas (temps écoulé, personne absente) : on fait sans. Au dessin,
 * `points` est le trait en cours : posé s'il vaut quelque chose, sinon la personne passe son tour.
 */
export function forcer(avant: Partie, id: number, points: number[] | null = null): Partie {
  if (!attendus(avant).includes(id)) return avant;
  switch (avant.phase) {
    case 'distribution':
      return jouer(avant, id, { t: 'lu' });
    case 'dessin': {
      const trait = points && relireTrait(points, avant.options.encre);
      if (trait) return jouer(avant, id, { t: 'poser', points: trait });
      const p = structuredClone(avant);
      avancer(p);
      return p;
    }
    case 'vote': {
      const p = structuredClone(avant);
      p.manche.bulletins.push({ de: id, pour: [] });
      if (attendus(p).length === 0) depouiller(p);
      return p;
    }
    case 'chance':
      return jouer(avant, id, { t: 'renoncer' });
    default:
      return avant;
  }
}

/** Quelqu'un quitte la table pour de bon. Sans traître, ou à moins de trois, la manche s'arrête. */
export function quitter(avant: Partie, id: number): Partie {
  const p = structuredClone(avant);
  const j = p.joueurs.find((x) => x.id === id);
  if (!j || j.parti) return avant;
  const m = p.manche;
  const attendu = attendus(p).includes(id);
  j.parti = true;
  if (p.phase === 'bilan' || p.phase === 'fin') return p;
  if (!m.participants.includes(id)) return p;
  if ((m.imposteurs.includes(id) && !m.demasques.includes(id)) || m.participants.filter((x) => present(p, x)).length < JOUEURS_MIN) {
    m.bilan = { ...m.secret, imposteurs: m.imposteurs, gagnant: 'personne', points: [] };
    m.chances = m.chances.filter((c) => c.texte !== null);
    p.phase = 'bilan';
    return p;
  }
  m.candidats = m.candidats.filter((x) => x !== id);
  if (p.phase === 'distribution' && attendus(p).length === 0) commencerDessin(p);
  else if (p.phase === 'dessin' && attendu) sauterAbsents(p);
  else if (p.phase === 'vote') {
    m.bulletins = m.bulletins.map((b) => ({ ...b, pour: b.pour.filter((x) => x !== id) }));
    if (attendus(p).length === 0) depouiller(p);
  } else if (p.phase === 'chance' && attendu) {
    m.chances = m.chances.filter((c) => c.joueur !== id);
    if (aQui(p) === null) conclure(p);
  }
  return p;
}

// ─── Ce que chacun a le droit de voir ────────────────────────────────────────

export interface VuePartie {
  phase: Phase;
  joueurs: Joueur[];
  options: Options;
  manche: number;
  derniere: boolean;
  participants: number[];
  /** Ordre du tour en cours. */
  ordre: number[];
  rang: number;
  tour: number;
  toursPrevus: number;
  traits: Trait[];
  aQui: number | null;
  attendus: number[];
  /** `null` tant que le nombre est une surprise. */
  nbImposteurs: number | null;
  scrutins: Scrutin[];
  candidats: number[];
  aDesigner: number;
  revote: boolean;
  demasques: number[];
  /** Les votes déjà posés, seulement à main levée. */
  bulletins: { de: number; pour: number[] }[];
  chances: Chance[];
  bilan: Bilan | null;
  /** Mon addition. `null` : je regarde sans jouer. */
  moi: { id: number; traitre: boolean; mot: string | null; theme: string | null; complices: number[] } | null;
}

export function vuePour(p: Partie, id: number | null): VuePartie {
  const m = p.manche;
  const fini = p.phase === 'bilan' || p.phase === 'fin';
  const traitre = id !== null && m.imposteurs.includes(id);
  const joue = id !== null && m.participants.includes(id);
  // Avec « surprise », le nombre se découvre au moment de voter.
  const nombreConnu = p.options.imposteurs !== 'surprise' || p.phase === 'vote' || m.scrutins.length > 0 || fini;
  return structuredClone({
    phase: p.phase,
    joueurs: p.joueurs,
    options: p.options,
    manche: m.numero,
    derniere: derniere(p),
    participants: m.participants,
    ordre: m.ordre,
    rang: m.rang,
    tour: m.tour,
    toursPrevus: m.toursPrevus,
    traits: m.traits,
    aQui: aQui(p),
    attendus: attendus(p),
    nbImposteurs: nombreConnu ? m.imposteurs.length : null,
    // Le détail d'un vote secret ne sort qu'à la fin de la manche ; un revote ne dit rien des désignés.
    scrutins: fini || p.options.vote === 'ouvert' ? m.scrutins : m.scrutins.map((s) => ({ ...s, votes: anonymes(s) })),
    candidats: m.candidats,
    aDesigner: m.aDesigner,
    revote: m.revote,
    demasques: m.demasques,
    bulletins: p.options.vote === 'ouvert' ? m.bulletins : [],
    // Une tentative ratée ne se montre qu'à la fin : elle aiderait le traître suivant.
    chances: fini ? m.chances : m.chances.map((c) => (c.joueur === id ? c : { ...c, texte: c.texte === null ? null : '' })),
    bilan: m.bilan,
    moi: joue
      ? {
          id,
          traitre,
          mot: traitre && !fini ? null : m.secret.mot,
          theme: traitre && !fini && !p.options.theme ? null : m.secret.theme,
          complices: traitre && p.options.complices ? m.imposteurs.filter((i) => i !== id) : [],
        }
      : null,
  });
}

/** Les voix d'un vote secret, sans dire de qui : une entrée par voix, `de` à -1. */
const anonymes = (s: Scrutin): Scrutin['votes'] =>
  s.votes
    .flatMap((v) => v.pour)
    .sort((a, b) => a - b)
    .map((c) => ({ de: -1, pour: [c] }));
