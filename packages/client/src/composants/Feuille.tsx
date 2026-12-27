/**
 * La feuille : le dessin posé, le trait en cours, et la main qui trace.
 *
 * Deux toiles superposées. Celle du dessous porte les traits posés et ne bouge presque
 * jamais ; celle du dessus porte le trait en cours, qui s'allonge image par image. Les points
 * vont de 0 à 1 sur une feuille de mêmes proportions partout : le dessin est le même
 * sur un téléphone et sur un grand écran.
 */
import { RATIO_FEUILLE, type Encre, type Trait } from '@traitom/engine';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';

import { peindre, poserTrait, type Avance } from '../lib/crayon.js';
import { mouvementReduit } from '../lib/ecran.js';
import { signe } from '../lib/signes.js';
import { sons } from '../lib/sons.js';
import type { TraitVif } from '../lib/vif.js';
import { Crayon } from './Crayon.js';

/** Au doigt, la mine est là-haut, au bout du crayon qu'on tient. */
const DECALAGE_DOIGT = 42;
/** En bas de la feuille, la mine redescend peu à peu jusqu'au doigt : tout reste atteignable. */
const ZONE_BASSE = 130;
const DUREE_REJEU = 620;

export interface Main {
  id: number;
  signe: number;
  encre: Encre;
  /** Au doigt, la mine dépasse au-dessus de la main. */
  decale: boolean;
  surTrace?: ((p: number[], debut: boolean) => void) | undefined;
}

export interface FeuilleProps {
  traits: readonly Trait[];
  /** Le signe (donc la couleur) d'un joueur. */
  signeDe: (id: number) => number;
  nomDe?: (id: number) => string;
  vif: TraitVif;
  /** Celui qui peut tracer sur cet appareil. `null` : on regarde. */
  main?: Main | null;
  /** Ne laisse bien visibles que les lignes de cette personne. */
  enAvant?: number | null;
  /** Change pour rejouer le dessin trait par trait. 0 : rien à rejouer. */
  rejeu?: number;
  /** Le trait qui se rejoue, puis `null` à la fin. */
  surRejeu?: (i: number | null) => void;
  /** Millisecondes par trait rejoué, au plus. */
  cadence?: number;
  className?: string;
  children?: ReactNode;
  legende: string;
}

export function Feuille({ traits, signeDe, nomDe, vif, main = null, enAvant = null, rejeu = 0, surRejeu, cadence = DUREE_REJEU, className = '', children, legende }: FeuilleProps) {
  const cadre = useRef<HTMLDivElement>(null);
  const fond = useRef<HTMLCanvasElement>(null);
  const dessus = useRef<HTMLCanvasElement>(null);
  const pointe = useRef<HTMLDivElement>(null);
  const passage = useRef<HTMLCanvasElement | null>(null);
  /** Ce qui est déjà peint au fond : combien de traits, et dans quelle mise en avant. */
  const peint = useRef({ n: 0, avant: null as number | null, largeur: 0 });
  const props = useRef({ traits, signeDe, enAvant, vif, main });
  props.current = { traits, signeDe, enAvant, vif, main };
  const rejoue = useRef(false);

  const repeindre = (combien = props.current.traits.length) => {
    const ctx = fond.current?.getContext('2d');
    const p = (passage.current ??= document.createElement('canvas'));
    if (!ctx || !fond.current) return;
    const { width, height } = fond.current;
    if (p.width !== width || p.height !== height) {
      p.width = width;
      p.height = height;
    }
    const pc = p.getContext('2d');
    if (!pc) return;
    const { traits: l, signeDe: s, enAvant: a } = props.current;
    const deja = peint.current;
    const suite = deja.avant === a && deja.largeur === width && deja.n <= combien;
    if (!suite) ctx.clearRect(0, 0, width, height);
    for (let i = suite ? deja.n : 0; i < combien; i++) {
      const t = l[i]!;
      poserTrait(ctx, pc, t.points, signe(s(t.joueur)).couleur, width, { voile: a === null || a === t.joueur ? 1 : 0.13 });
    }
    peint.current = { n: combien, avant: a, largeur: width };
  };

  // La taille de la toile suit celle de la feuille, en vrais pixels.
  useLayoutEffect(() => {
    const c = cadre.current;
    if (!c) return;
    const ajuster = () => {
      const l = Math.round(c.clientWidth * Math.min(3, window.devicePixelRatio || 1));
      if (l === 0) return;
      for (const t of [fond.current, dessus.current])
        if (t && t.width !== l) {
          t.width = l;
          t.height = Math.round(l / RATIO_FEUILLE);
          peint.current.largeur = 0;
        }
      if (!rejoue.current) repeindre();
      dessusAFaire.current = true;
    };
    ajuster();
    const o = new ResizeObserver(ajuster);
    o.observe(c);
    return () => o.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (rejoue.current) return;
    if (peint.current.n > traits.length) peint.current.largeur = 0;
    repeindre();
    // Le trait en cours vient d'être posé : il est maintenant au fond.
    const dernier = traits.at(-1);
    if (dernier && vif.de === dernier.joueur && vif.points.length > 0 && dernier.points.length === vif.points.length && (vif.leve || vif.points[0] === dernier.points[0])) vif.effacer();
  }, [traits, enAvant, vif]);

  // ─── Le trait en cours ─────────────────────────────────────────────────────

  const dessusAFaire = useRef(true);
  const montre = useRef(0);
  useEffect(() => {
    let image = 0;
    let serie = -1;
    let avance: Avance = { fait: 0, parcouru: 0 };
    let fini = false;
    const pas = () => {
      image = requestAnimationFrame(pas);
      if (rejoue.current) return;
      const { vif: v, signeDe: s, main: m } = props.current;
      const toile = dessus.current;
      const ctx = toile?.getContext('2d');
      if (!toile || !ctx) return;
      if (serie !== v.serie || dessusAFaire.current) {
        ctx.clearRect(0, 0, toile.width, toile.height);
        if (serie !== v.serie) montre.current = 0;
        serie = v.serie;
        dessusAFaire.current = false;
        avance = { fait: 0, parcouru: 0 };
        fini = false;
      }
      const total = v.points.length / 2;
      const aMoi = m !== null && v.de === m.id;
      // Le trait des autres arrive par petits paquets : on l'étale pour qu'il coule.
      if (montre.current < total) montre.current = aMoi ? total : Math.min(total, montre.current + Math.max(1, Math.ceil((total - montre.current) / 5)));
      if (v.de !== null && montre.current > avance.fait) {
        avance = peindre(ctx, v.points, signe(s(v.de)).couleur, toile.width, { avance, fin: false, jusqua: montre.current });
        fini = false;
      }
      if (v.de !== null && v.leve && !fini && total > 0) {
        fini = true;
        peindre(ctx, v.points, signe(s(v.de)).couleur, toile.width, { avance: { fait: total, parcouru: avance.parcouru }, fin: true });
      }
      const el = pointe.current;
      if (el) {
        const la = v.de !== null && montre.current > 0 && !v.leve;
        el.style.visibility = la ? 'visible' : survol.current ? 'visible' : 'hidden';
        const [x, y] = la ? [v.points[montre.current * 2 - 2]!, v.points[montre.current * 2 - 1]!] : (survol.current ?? [0, 0]);
        const c = cadre.current!;
        el.style.transform = `translate(${x * c.clientWidth}px, ${y * c.clientHeight}px)`;
      }
    };
    pas();
    return () => cancelAnimationFrame(image);
  }, []);

  // ─── La main ───────────────────────────────────────────────────────────────

  const doigt = useRef<number | null>(null);
  const survol = useRef<[number, number] | null>(null);
  const attente = useRef<{ p: number[]; debut: boolean; envoi: number }>({ p: [], debut: false, envoi: 0 });
  const ou = (e: { clientX: number; clientY: number; pointerType?: string }): [number, number] => {
    const r = cadre.current!.getBoundingClientRect();
    const haut = props.current.main?.decale && e.pointerType === 'touch' ? DECALAGE_DOIGT * Math.min(1, Math.max(0, (r.bottom - e.clientY) / ZONE_BASSE)) : 0;
    return [(e.clientX - r.left) / r.width, (e.clientY - haut - r.top) / r.height];
  };
  const envoyer = () => {
    const a = attente.current;
    if (a.envoi) window.clearTimeout(a.envoi);
    a.envoi = 0;
    if (a.p.length === 0) return;
    // Le salon refuse les gros paquets : on coupe.
    for (let i = 0; i < a.p.length; i += 80) props.current.main?.surTrace?.(a.p.slice(i, i + 80), a.debut && i === 0);
    a.p = [];
    a.debut = false;
  };
  const tracer = (evts: readonly { clientX: number; clientY: number; pointerType?: string }[]) => {
    const a = attente.current;
    for (const e of evts) {
      const neufs = vif.aller(...ou(e));
      a.p.push(...neufs);
      if (neufs.length >= 2) sons.frotter(Math.min(1, neufs.length / 6));
    }
    if (!a.envoi && a.p.length) a.envoi = window.setTimeout(envoyer, 45);
  };
  const lacher = () => {
    if (doigt.current === null) return;
    doigt.current = null;
    sons.lever();
    if (vif.valable) {
      vif.lever();
      envoyer();
    } else {
      // Un effleurement n'est pas une ligne : on n'en parle à personne.
      attente.current = { p: [], debut: false, envoi: 0 };
      vif.effacer();
      props.current.main?.surTrace?.([], true);
    }
  };
  const peutTracer = main !== null && !(vif.de === main.id && vif.leve);
  const prise = main && {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (doigt.current !== null || !e.isPrimary || e.button !== 0 || (vif.de === main.id && vif.leve)) return;
      e.preventDefault();
      doigt.current = e.pointerId;
      survol.current = null;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Le trait suit quand même tant que le doigt reste sur la feuille.
      }
      vif.commencer(main.id, main.encre);
      attente.current = { p: [], debut: true, envoi: 0 };
      tracer([e]);
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      if (doigt.current === null && e.pointerType === 'mouse') survol.current = vif.de === null ? ou(e) : null;
      if (e.pointerId !== doigt.current) return;
      const fins = e.nativeEvent.getCoalescedEvents?.() ?? [];
      tracer(fins.length ? fins : [e]);
      // Plus d'encre : la ligne s'arrête là, même si la main continue.
      if (vif.fini) lacher();
    },
    onPointerUp: (e: PointerEvent) => {
      if (e.pointerId === doigt.current) lacher();
    },
    onPointerCancel: (e: PointerEvent) => {
      if (e.pointerId === doigt.current) lacher();
    },
    onPointerLeave: () => {
      survol.current = null;
    },
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  };
  useEffect(() => {
    if (main) return;
    survol.current = null;
    if (doigt.current !== null) {
      doigt.current = null;
      sons.lever();
    }
  }, [main]);

  // Un trait n'est pas un défilement : sans cela, le navigateur garde l'élan du geste et avale
  // parfois l'appui suivant, celui qui pose la ligne. React écoute en passif, d'où l'écoute à la main.
  const zone = useRef<HTMLDivElement>(null);
  const aLaMain = main !== null;
  useEffect(() => {
    const z = zone.current;
    if (!z) return;
    const retenir = (e: TouchEvent) => e.cancelable && e.preventDefault();
    z.addEventListener('touchstart', retenir, { passive: false });
    return () => z.removeEventListener('touchstart', retenir);
  }, [aLaMain]);

  // ─── Le dessin qui se rejoue ───────────────────────────────────────────────

  const [rejeuDe, setRejeuDe] = useState<number | null>(null);
  const surRejeuRef = useRef(surRejeu);
  surRejeuRef.current = surRejeu;
  useEffect(() => {
    if (rejeu === 0 || props.current.traits.length === 0) return;
    rejoue.current = true;
    const calme = mouvementReduit();
    let image = 0;
    let i = -1;
    let debut = 0;
    let avance: Avance = { fait: 0, parcouru: 0 };
    const pas = (t: number) => {
      image = requestAnimationFrame(pas);
      const toile = dessus.current;
      const ctx = toile?.getContext('2d');
      const { traits: l, signeDe: s } = props.current;
      if (!toile || !ctx) return;
      const duree = Math.max(160, Math.min(cadence, 6800 / l.length));
      const el = pointe.current;
      if (i < 0 || t - debut > duree + Math.min(140, duree / 4)) {
        i += 1;
        debut = t;
        avance = { fait: 0, parcouru: 0 };
        ctx.clearRect(0, 0, toile.width, toile.height);
        if (i === 0) peint.current.largeur = 0;
        repeindre(Math.min(i, l.length));
        if (i >= l.length) {
          cancelAnimationFrame(image);
          rejoue.current = false;
          dessusAFaire.current = true;
          if (el) el.style.visibility = 'hidden';
          setRejeuDe(null);
          surRejeuRef.current?.(null);
          return;
        }
        setRejeuDe(l[i]!.joueur);
        surRejeuRef.current?.(i);
      }
      const trait = l[i];
      // La manche suivante a commencé pendant le film : il n'y a plus rien à montrer.
      if (!trait) {
        i = l.length;
        debut = -Infinity;
        return;
      }
      const total = trait.points.length / 2;
      const jusqua = calme ? total : Math.max(1, Math.round(total * Math.min(1, (t - debut) / duree)));
      if (jusqua > avance.fait) avance = peindre(ctx, trait.points, signe(s(trait.joueur)).couleur, toile.width, { avance, jusqua, fin: jusqua === total });
      if (el && cadre.current) {
        el.style.visibility = calme ? 'hidden' : 'visible';
        // Près du bord droit, le prénom passe de l'autre côté de la mine.
        el.dataset.cote = trait.points[jusqua * 2 - 2]! > 0.62 ? 'gauche' : 'droite';
        el.style.transform = `translate(${trait.points[jusqua * 2 - 2]! * cadre.current.clientWidth}px, ${trait.points[jusqua * 2 - 1]! * cadre.current.clientHeight}px)`;
      }
    };
    image = requestAnimationFrame(pas);
    return () => {
      cancelAnimationFrame(image);
      rejoue.current = false;
      dessusAFaire.current = true;
      peint.current.largeur = 0;
      setRejeuDe(null);
      repeindre();
    };
  }, [rejeu]);

  // Ce qui se redessine quand on pose ou lève le crayon.
  useSyncExternalStore(vif.abonner, vif.etat);
  const tient = rejeuDe ?? main?.id ?? vif.de;
  const aNommer = rejeuDe ?? (main === null ? vif.de : null);
  return (
    <div className={`feuille ${className}`} ref={cadre}>
      <div className="feuille-papier" aria-hidden="true" />
      <canvas ref={fond} className="feuille-fond" role="img" aria-label={legende} />
      <canvas ref={dessus} className="feuille-dessus" aria-hidden="true" />
      {children}
      {prise && <div className="feuille-prise" ref={zone} data-peut={peutTracer || undefined} {...prise} />}
      <div className={`pointe ${main?.decale ? 'au-doigt' : ''}`} ref={pointe} style={{ visibility: 'hidden' }} aria-hidden="true">
        {tient !== null && <Crayon s={signeDe(tient)} />}
        {aNommer !== null && nomDe && <span className="pointe-nom">{nomDe(aNommer)}</span>}
      </div>
    </div>
  );
}
