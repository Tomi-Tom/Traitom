/**
 * La table, la même sur un seul appareil et en ligne : la feuille au milieu, les convives
 * autour, l'addition et le crayon sous la main. Chaque phase change ce qu'on fait, jamais
 * l'endroit où on le fait.
 */
import { BoutonSon } from '@tombp/arcade';
import { TENTATIVE_MAX, combienDesigner, type Action, type Scrutin, type VuePartie } from '@traitom/engine';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent, type ReactNode } from 'react';

import { useCourt, useClavier, useEcranAllume, useForme, vibrer } from '../lib/ecran.js';
import { enregistrerDessin } from '../lib/image.js';
import { useRaccourcis } from '../lib/raccourcis.js';
import { useDepouillement } from '../lib/scene.js';
import { sons } from '../lib/sons.js';
import { ampleur, liste, morceau, nomDe, nomsDe, pluriel, typo } from '../lib/textes.js';
import type { TraitVif } from '../lib/vif.js';
import { garderDessin } from '../lib/galerie.js';
import { Addition } from './Addition.js';
import { Bouton } from './Bouton.js';
import { Convives, type Place } from './Convives.js';
import { Crayon } from './Crayon.js';
import { Decor } from './Decor.js';
import { Feuille } from './Feuille.js';
import { Feuillet } from './Feuillet.js';
import { Signe } from './Signe.js';

export type ActionTable = Exclude<Action, { t: 'poser' }>;

export interface TableProps {
  vue: VuePartie;
  /** On se passe un seul appareil. */
  partage: boolean;
  vif: TraitVif;
  decale: boolean;
  jouer: (a: ActionTable) => void;
  /** La ligne en cours est bonne : elle reste. */
  poser: () => void;
  effacer: () => void;
  surTrace?: ((p: number[], debut: boolean) => void) | undefined;
  /** Mène la table : c'est lui qui lance la suite. */
  hote: boolean;
  nomHote?: string;
  surSuite: () => void;
  surFinir: () => void;
  absents?: readonly number[];
  /** L'instant où le temps s'arrête (en ligne). */
  echeance?: number | null;
  /** Le temps est écoulé (un seul appareil). */
  surTemps?: () => void;
  surPasser?: (() => void) | null;
  bandeau?: ReactNode;
  erreur?: ReactNode;
  bloque?: boolean;
  surMenu: () => void;
}

export function Table(props: TableProps) {
  const { vue, partage, vif, jouer, bloque = false } = props;
  const moi = vue.moi?.id ?? null;
  const forme = useForme();
  const clavier = useClavier();
  useEcranAllume();
  const signeDe = useCallback((id: number) => vue.joueurs.find((j) => j.id === id)?.signe ?? 0, [vue.joueurs]);
  const nommer = useCallback((id: number) => nomDe(vue, id), [vue]);

  // ─── Le dépouillement se joue ici, une fois, même si la partie a déjà avancé ───
  const [vus, setVus] = useState(vue.scrutins.length);
  const scrutin: Scrutin | null = vue.scrutins[vus] ?? null;
  const scene = useDepouillement(scrutin);
  const phase = scrutin ? 'depouillement' : vue.phase;
  useEffect(() => {
    if (vue.scrutins.length < vus) setVus(vue.scrutins.length);
  }, [vue.scrutins.length, vus]);

  const etape = `${vue.manche}|${phase}|${vue.tour}|${vue.rang}|${vue.scrutins.length}|${partage ? moi : ''}`;

  // ─── On se passe l'appareil : rien ne démarre avant que la bonne personne l'ait ───
  const [pris, setPris] = useState('');
  const aGarder = partage && ((phase === 'vote' && vue.options.vote === 'secret') || (phase === 'dessin' && vue.options.temps > 0));
  const garde = aGarder && pris !== etape;

  const [choix, setChoix] = useState<number[]>([]);
  // « J'ai lu » ne vaut que pour l'étape où on l'a dit : rien à remettre à zéro après coup.
  const [luA, setLuA] = useState('');
  const lu = luA === etape;
  const [regarde, setRegarde] = useState<number | null>(null);
  const [survole, setSurvole] = useState<number | null>(null);
  const [rejeu, setRejeu] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [recompte, setRecompte] = useState(false);
  useEffect(() => {
    setChoix([]);
    setRegarde(null);
    setSurvole(null);
    setNote(null);
    setRecompte(false);
    if (phase !== 'dessin' || vif.de !== vue.aQui) vif.effacer();
  }, [etape]);

  const aMoi = vue.aQui !== null && vue.aQui === moi;
  const dessine = phase === 'dessin' && aMoi && !garde;
  const etatVif = useSyncExternalStore(vif.abonner, vif.etat);
  const leve = dessine && etatVif.split('|')[2] === '1';

  // Un petit signe quand mon tour arrive, sur mon propre appareil.
  const annonce = useRef('');
  useEffect(() => {
    if (partage || !dessine || annonce.current === etape) return;
    annonce.current = etape;
    sons.toi();
    vibrer([30, 50, 30]);
  }, [dessine, etape, partage]);
  useEffect(() => {
    if (phase !== 'bilan') return;
    garderDessin(vue);
    const t = window.setTimeout(() => setRejeu((r) => r + 1), 900);
    return () => window.clearTimeout(t);
  }, [phase, vue.manche]);

  // ─── Le temps ───
  const [depart, setDepart] = useState<number | null>(null);
  const fin = phase !== 'dessin' ? null : partage ? (garde || depart === null || vue.options.temps === 0 ? null : depart + vue.options.temps * 1000) : (props.echeance ?? null);
  const surTemps = useRef(props.surTemps);
  surTemps.current = props.surTemps;
  useEffect(() => {
    if (!partage || fin === null) return;
    const t = window.setTimeout(() => surTemps.current?.(), Math.max(0, fin - Date.now()));
    return () => window.clearTimeout(t);
  }, [partage, fin]);
  const prendre = () => {
    setPris(etape);
    setDepart(Date.now());
  };

  // ─── Les gestes ───
  const aDesigner = moi === null ? 0 : combienDesigner(vue.aDesigner, vue.candidats, moi);
  const peutVoter = phase === 'vote' && moi !== null && vue.attendus.includes(moi) && !garde;
  const designer = (id: number) => {
    sons.saliere();
    setChoix((c) => (c.includes(id) ? c.filter((x) => x !== id) : aDesigner === 1 ? [id] : c.length < aDesigner ? [...c, id] : [...c.slice(1), id]));
  };
  const voter = () => {
    if (choix.length === aDesigner) jouer({ t: 'voter', pour: choix });
  };
  const poser = () => {
    sons.poser();
    props.poser();
  };
  const refaire = () => {
    sons.papier();
    props.effacer();
  };
  const continuer = () => setVus((v) => v + 1);
  const lire = () => {
    sons.papier();
    jouer({ t: 'lu' });
  };
  const dejaLu = moi !== null && phase === 'distribution' && !vue.attendus.includes(moi);
  const enregistrer = async () => setNote(await enregistrerDessin(vue));

  let entree: (() => void) | null = null;
  if (garde) entree = prendre;
  else if (phase === 'depouillement') entree = scene.fini ? continuer : null;
  else if (phase === 'distribution') entree = lu && !dejaLu ? lire : null;
  else if (leve) entree = poser;
  else if (peutVoter && choix.length === aDesigner) entree = voter;
  else if (phase === 'bilan' && props.hote) entree = props.surSuite;
  useRaccourcis(clavier && !bloque && !recompte, { Enter: entree, z: leve ? refaire : null }, etape + String(leve) + String(garde) + String(scene.fini));

  // ─── Les places ───
  const enAvant = phase === 'dessin' && vue.aQui === moi ? null : (survole ?? regarde);
  const montrePoints = phase === 'bilan' || vue.manche > 1;
  const places: Place[] = vue.joueurs
    .filter((j) => !j.parti || vue.participants.includes(j.id))
    .map((j) => {
      const p: Place = { id: j.id, nom: j.nom, signe: j.signe, moi: !partage && j.id === moi, absent: j.parti || (props.absents ?? []).includes(j.id) };
      if (montrePoints && phase !== 'depouillement') p.points = j.points;
      if (p.absent) p.note = j.parti ? 'parti de table' : 'absent';
      else if (p.moi) p.note = 'toi';
      if (!vue.participants.includes(j.id)) p.note = 'à la prochaine';
      if (phase === 'distribution') p.fait = !vue.attendus.includes(j.id);
      if (phase === 'dessin') {
        p.tour = j.id === vue.aQui;
        p.fait = vue.ordre.indexOf(j.id) < vue.rang;
      }
      if (phase === 'vote') {
        p.hors = peutVoter && (j.id === moi || !vue.candidats.includes(j.id));
        p.fait = !vue.attendus.includes(j.id);
        const voix = vue.bulletins.filter((b) => b.pour.includes(j.id)).map((b) => signeDe(b.de) as number | null);
        if (choix.includes(j.id) && moi !== null) voix.push(signeDe(moi));
        p.voix = voix;
        if (p.fait && !partage && !p.absent) p.note = 'a voté';
      }
      if (scrutin) {
        p.voix = scrutin.votes
          .flatMap((v) => v.pour.map((pour) => ({ de: v.de, pour })))
          .slice(0, scene.voix)
          .filter((v) => v.pour === j.id)
          .map((v) => (v.de < 0 ? null : signeDe(v.de)));
        p.coupable = scene.fini && scrutin.coupables.includes(j.id);
        p.innocent = scene.fini && scrutin.accuses.includes(j.id) && !p.coupable;
        p.tour = scene.accuse && (scrutin.accuses.length ? scrutin.accuses : scrutin.egalite).includes(j.id);
      } else if (vue.demasques.includes(j.id)) p.coupable = true;
      if (phase === 'chance') p.tour = j.id === vue.aQui;
      if (phase === 'bilan' && vue.bilan) {
        p.coupable = vue.bilan.imposteurs.includes(j.id);
        const g = vue.bilan.points.find((x) => x.joueur === j.id);
        if (g) p.gain = g.gain;
        p.note = p.coupable ? 'traître' : p.absent ? p.note : undefined;
      }
      return p;
    });

  const dit = consigne(props, phase, { garde, leve, peutVoter, aDesigner, scrutin, scene, dejaLu, lu });
  const regarder = (phase === 'dessin' || phase === 'chance') && aMoi ? undefined : phase === 'distribution' || phase === 'depouillement' ? undefined : (id: number) => setRegarde((r) => (r === id ? null : id));
  const main = useMemo(
    () => (dessine && moi !== null && !bloque ? { id: moi, signe: signeDe(moi), encre: vue.options.encre, decale: props.decale, surTrace: props.surTrace } : null),
    [dessine, moi, bloque, signeDe, vue.options.encre, props.decale, props.surTrace],
  );
  const attendu = vue.aQui ?? moi;
  const rates = phase === 'bilan' ? vue.chances.filter((c) => c.texte && !c.juste) : [];
  const court = useCourt();
  const enTrois = forme !== 'table' && (court || places.length > 6 || phase === 'bilan');
  // Une étape neuve se lit depuis le haut : le dessin d'abord.
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (page.current) page.current.scrollTop = 0;
  }, [phase, vue.manche]);
  const dits = phase === 'bilan' ? essais(vue) : [];
  const propose = dits.length > 0 && <p className="essai">{typo(dits.join(' '))}</p>;
  const souvenirs = (
    <>
      <Bouton genre="papier" onClick={() => setRejeu((r) => r + 1)}>
        Revoir
      </Bouton>
      <Bouton genre="papier" onClick={() => void enregistrer()}>
        Garder l’image
      </Bouton>
    </>
  );

  return (
    <div className={`table ${enTrois ? 'trois' : ''}`} ref={page} data-phase={phase} data-garde={garde || undefined} data-leve={leve || undefined} data-forme={forme} data-gens={places.length > 6 ? 'beaucoup' : 'peu'} style={{ '--par-deux': Math.ceil(places.length / 2), '--par-trois': Math.ceil(places.length / 3), '--file': Math.max(4, Math.ceil(places.length / 2)) } as CSSProperties}>
      <Decor />
      <header className="barre">
        <button type="button" className="rond" onClick={props.surMenu} aria-label="Menu">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7 C9 6 15 8 20 6.6 M4 12.4 C9 11.4 15 13 20 12 M4 17.6 C9 16.8 15 18.4 20 17.2" />
          </svg>
        </button>
        <div className="consigne" role="status" aria-live="polite">
          {dit.signe !== undefined && <Signe s={dit.signe} />}
          <h1>{typo(dit.titre)}</h1>
          <p>{typo(dit.detail)}</p>
        </div>
        <div className="barre-fin">
          {fin !== null && <Chrono fin={fin} />}
          {forme === 'table' && <BoutonSon />}
        </div>
      </header>
      {props.bandeau}

      <Convives
        places={places}
        genre={forme === 'table' ? 'ronde' : phase === 'dessin' || phase === 'distribution' || phase === 'chance' ? 'rangee' : 'grille'}
        surChoix={peutVoter ? designer : regarder}
        choisis={peutVoter ? choix : regarde !== null ? [regarde] : []}
        geste={peutVoter ? 'Désigner' : 'Voir les lignes de'}
        surSurvol={peutVoter || regarder ? setSurvole : undefined}
      />

      <div className="centre">
        <Feuille
          traits={vue.traits}
          signeDe={signeDe}
          nomDe={nommer}
          vif={vif}
          main={main}
          enAvant={enAvant}
          rejeu={rejeu}
          legende={vue.traits.length ? `Le dessin : ${pluriel(vue.traits.length, 'ligne')}` : 'La feuille est vide'}
        >
          {phase === 'distribution' && moi !== null && !dejaLu && <Addition key={`${vue.manche}-${moi}`} vue={vue} grande surLu={() => setLuA(etape)} />}
          {phase === 'chance' && aMoi && <Tentative key={moi} surDire={(texte) => jouer({ t: 'deviner', texte })} surRenoncer={() => jouer({ t: 'renoncer' })} bloque={bloque} />}
          {enAvant !== null && phase !== 'depouillement' && <span className="feuille-legende">{typo(`Les lignes de ${nomDe(vue, enAvant)}`)}</span>}
        </Feuille>
      </div>

      <div className="cote-addition">
        {phase === 'bilan' && vue.bilan ? (
          <>
            <div className="mot-revele">
              <p>Le mot</p>
              <strong data-ampleur={ampleur(vue.bilan.mot)} style={{ '--l': morceau(vue.bilan.mot), '--n': vue.bilan.mot.length } as CSSProperties}>{vue.bilan.mot}</strong>
              {forme === 'table' && propose}
            </div>
            {forme !== 'table' && <div className="souvenirs">{souvenirs}</div>}
            {forme !== 'table' && propose}
          </>
        ) : (
          (phase === 'dessin' || phase === 'vote') && moi !== null && !garde && <Addition key={`${vue.manche}-${moi}`} vue={vue} />
        )}
      </div>

      <div className="mains">
        {typeof props.erreur === 'string' ? (
          <p className="erreur" role="alert">
            {typo(props.erreur)}
          </p>
        ) : (
          props.erreur
        )}
        {garde && (
          <Bouton s={attendu === null ? 0 : signeDe(partage ? moi! : attendu)} onClick={prendre} touche="Entrée">
            {phase === 'dessin' ? 'Je prends le crayon' : `C’est moi, ${nommer(moi!)}`}
          </Bouton>
        )}
        {phase === 'distribution' && !garde && moi !== null && !dejaLu && (
          <Bouton s={signeDe(moi)} disabled={!lu || bloque} onClick={lire} touche="Entrée">
            {suiteLecture(vue, partage)}
          </Bouton>
        )}
        {phase === 'dessin' && !garde && (
          <Etui vue={vue} vif={vif} leve={leve} aMoi={aMoi} signe={signeDe(vue.aQui ?? 0)} poser={poser} refaire={refaire} bloque={bloque} clavier={clavier} />
        )}
        {peutVoter && (
          <Bouton s={signeDe(moi)} disabled={choix.length !== aDesigner || bloque} onClick={voter} touche="Entrée">
            {aDesigner > 1 ? `Valider mes ${aDesigner} salières` : 'Valider mon vote'}
          </Bouton>
        )}
        {phase === 'depouillement' && (
          <Bouton s={0} onClick={continuer} touche="Entrée" className={scene.fini ? '' : 'attente'} disabled={!scene.fini}>
            Continuer
          </Bouton>
        )}
        {phase === 'bilan' && (
          <>
            {props.hote ? (
              <Bouton s={0} onClick={props.surSuite} touche="Entrée" disabled={bloque}>
                {vue.derniere ? 'Voir l’addition' : 'Manche suivante'}
              </Bouton>
            ) : (
              <p className="attente-hote">{typo(`On attend ${props.nomHote ?? '…'} pour la suite.`)}</p>
            )}
            <div className="petits">
              {forme === 'table' && souvenirs}
              {props.hote && rates.length === 1 && (
                <Bouton genre="papier" onClick={() => jouer({ t: 'accorder', joueur: rates[0]!.joueur })}>
                  {typo(`Compter « ${rates[0]!.texte} » juste`)}
                </Bouton>
              )}
              {props.hote && rates.length > 1 && (
                <Bouton genre="papier" onClick={() => setRecompte(true)}>
                  Compter un mot juste
                </Bouton>
              )}
              {props.hote && vue.options.manches === 0 && (
                <Bouton genre="papier" onClick={props.surFinir}>
                  Finir la partie
                </Bouton>
              )}
            </div>
            {note && (
              <p className="aide" role="status">
                {typo(note)}
              </p>
            )}
          </>
        )}
        {props.surPasser && (
          <Bouton genre="papier" onClick={props.surPasser}>
            {typo(`Ne plus attendre ${nomsDe(vue, vue.attendus)}`)}
          </Bouton>
        )}
      </div>
      {recompte && rates.length > 0 && (
        <Feuillet titre="Quel mot compter juste ?" surFermer={() => setRecompte(false)}>
          <p>{typo(`Le mot était « ${vue.bilan?.mot ?? ''} ».`)}</p>
          <div className="recompte">
            {rates.map((c) => (
              <Bouton key={c.joueur} genre="papier" onClick={() => {
                  jouer({ t: 'accorder', joueur: c.joueur });
                  setRecompte(false);
                }}>
                {typo(`${nommer(c.joueur)} : « ${c.texte} »`)}
              </Bouton>
            ))}
          </div>
        </Feuillet>
      )}
    </div>
  );
}

/** Ce que les traîtres ont proposé, une phrase par mot. Le mot trouvé est déjà dans la barre. */
function essais(vue: VuePartie): string[] {
  const parMot = new Map<string, number[]>();
  const trouve = vue.chances.find((c) => c.juste);
  for (const c of vue.chances) {
    if (c.texte === null || c === trouve) continue;
    parMot.set(c.texte, [...(parMot.get(c.texte) ?? []), c.joueur]);
  }
  return [...parMot].map(([texte, qui]) => (texte ? `${nomsDe(vue, qui)} ${qui.length > 1 ? 'ont' : 'a'} dit « ${texte} ».` : `${nomsDe(vue, qui)} ${qui.length > 1 ? 'n’ont' : 'n’a'} rien proposé.`));
}

function suiteLecture(vue: VuePartie, partage: boolean): string {
  if (!partage) return 'J’ai lu mon addition';
  const reste = vue.attendus.filter((id) => id !== vue.moi?.id);
  return reste.length ? `J’ai lu, à ${nomDe(vue, reste[0]!)}` : 'J’ai lu, on dessine';
}

interface Contexte {
  garde: boolean;
  leve: boolean;
  peutVoter: boolean;
  aDesigner: number;
  scrutin: Scrutin | null;
  scene: { voix: number; accuse: boolean; fini: boolean };
  dejaLu: boolean;
  lu: boolean;
}

/** Qui fait quoi maintenant : la phrase en haut de l'écran. Trois lignes au plus à 320 de large, sinon la barre pousse le dessin. */
function consigne({ vue, partage }: TableProps, phase: string, c: Contexte): { titre: string; detail: string; signe?: number } {
  const moi = vue.moi?.id ?? null;
  const nom = (id: number | null) => (id === null ? '…' : nomDe(vue, id));
  const signe = (id: number | null) => (id === null ? {} : { signe: vue.joueurs.find((j) => j.id === id)?.signe ?? 0 });
  const nb = vue.nbImposteurs;
  const attente = vue.attendus.length > 3 ? `On attend encore ${vue.attendus.length} personnes.` : `On attend ${nomsDe(vue, vue.attendus)}.`;
  const ligne = vue.tour > vue.options.lignes ? 'Une ligne de plus.' : `Ligne ${vue.tour} sur ${vue.options.lignes}.`;
  switch (phase) {
    case 'distribution': {
      if (moi === null) return { titre: 'La manche a commencé', detail: 'Tu joues à la prochaine.' };
      if (c.dejaLu) return { titre: 'Garde ton mot pour toi', detail: attente };
      if (partage) return { titre: `À ${nom(moi)} de lire`, detail: c.lu ? 'Puis passe l’appareil.' : 'Sans montrer aux autres.', ...signe(moi) };
      return { titre: `${nom(moi)}, lis ton addition`, detail: c.lu ? 'À relire quand tu veux.' : 'Cache bien ton écran.', ...signe(moi) };
    }
    case 'dessin': {
      const q = vue.aQui;
      if (c.garde) return { titre: `Passe l’appareil à ${nom(q)}`, detail: `${vue.options.temps} secondes par ligne.`, ...signe(q) };
      if (q === moi) {
        if (c.leve) return { titre: 'On la garde ?', detail: 'Pose-la, ou refais-la.', ...signe(q) };
        return { titre: partage ? `À ${nom(q)} de tracer` : `À toi, ${nom(q)}`, detail: ligne, ...signe(q) };
      }
      return { titre: `${nom(q)} trace sa ligne`, detail: ligne, ...signe(q) };
    }
    case 'vote': {
      if (c.garde) return { titre: `Passe l’appareil à ${nom(moi)}`, detail: 'Son vote est secret.', ...signe(moi) };
      if (c.peutVoter) {
        const pose = c.aDesigner > 1 ? `Pose tes ${c.aDesigner} salières.` : 'Pose ta salière.';
        if (vue.revote) return { titre: partage ? `Égalité ! ${nom(moi)}, revote` : 'Égalité ! On revote', detail: vue.candidats.length > 2 ? pose : `${liste(vue.candidats.map(nom), 'ou')} ?`, ...signe(moi) };
        const qui = nb !== null && nb > 1 ? `qui sont les ${nb} traîtres ?` : 'qui est le traître ?';
        return { titre: partage ? `${nom(moi)}, ${qui}` : `Q${qui.slice(1)}`, detail: pose, ...signe(moi) };
      }
      return { titre: moi === null || !vue.participants.includes(moi) ? 'Ils votent' : 'C’est noté', detail: attente };
    }
    case 'depouillement': {
      const s = c.scrutin!;
      if (!c.scene.accuse) return { titre: 'On compte les salières', detail: '' };
      if (s.suite === 'revote') return { titre: s.egalite.length > 2 ? 'Égalité !' : `Égalité : ${nomsDe(vue, s.egalite)}`, detail: 'On revote entre eux.' };
      if (s.accuses.length === 0) return { titre: 'Personne n’est accusé', detail: s.egalite.length ? (s.egalite.length > 2 ? `Égalité à ${s.egalite.length}.` : `Égalité entre ${nomsDe(vue, s.egalite)}.`) : 'Aucune salière sur la table.' };
      if (!c.scene.fini) return { titre: `La table accuse ${nomsDe(vue, s.accuses)}`, detail: 'Et…' };
      const innocents = s.accuses.filter((id) => !s.coupables.includes(id));
      const k = s.coupables.length;
      const titre = k > 1 ? `${k} traîtres démasqués !` : k > 0 ? `${nomsDe(vue, s.coupables)} n’avait pas le mot !` : innocents.length > 1 ? 'Raté : ils avaient le mot' : `Raté : ${nomsDe(vue, innocents)} avait le mot`;
      const suite = s.suite === 'tour' ? 'Encore une ligne chacun.' : s.suite === 'chance' ? 'Reste à deviner le mot.' : '';
      return { titre, detail: `${k && innocents.length ? (innocents.length > 1 ? 'Pas les autres. ' : `${nom(innocents[0]!)}, si. `) : ''}${suite}` };
    }
    case 'chance':
      return vue.aQui === moi
        ? { titre: partage ? `À ${nom(moi)} de deviner` : `${nom(moi)}, devine le mot`, detail: 'Un seul essai.', ...signe(moi) }
        : { titre: `${nom(vue.aQui)} cherche le mot`, detail: 'Ne soufflez rien.', ...signe(vue.aQui) };
    default: {
      const b = vue.bilan!;
      const traitres = nomsDe(vue, b.imposteurs);
      const plusieurs = b.imposteurs.length > 1;
      if (b.gagnant === 'personne') return { titre: 'Manche arrêtée', detail: `Quelqu’un a quitté la table. ${plusieurs ? 'Les traîtres étaient' : 'Le traître était'} ${traitres}.` };
      const trouve = vue.chances.find((x) => x.juste);
      if (trouve) return { titre: `${nom(trouve.joueur)} a trouvé le mot !`, detail: 'Démasqué, mais pas battu.', ...signe(trouve.joueur) };
      if (b.gagnant === 'table') return { titre: 'La table gagne !', detail: b.imposteurs.length > 2 ? `${b.imposteurs.length} traîtres démasqués.` : `${traitres} ${plusieurs ? 'n’avaient' : 'n’avait'} pas le mot.` };
      const libres = b.imposteurs.filter((id) => !vue.demasques.includes(id));
      return { titre: libres.length > 1 ? `${libres.length} traîtres s’en sortent !` : `${nomsDe(vue, libres)} s’en sort !`, detail: libres.length > 1 ? 'Ils n’avaient pas le mot.' : 'Sans avoir le mot.' };
    }
  }
}

/** Le crayon de celui qui trace. Il s'use quand l'encre est comptée. */
function Etui({ vue, vif, leve, aMoi, signe: s, poser, refaire, bloque, clavier }: { vue: VuePartie; vif: TraitVif; leve: boolean; aMoi: boolean; signe: number; poser: () => void; refaire: () => void; bloque: boolean; clavier: boolean }) {
  const compte = vue.options.encre !== 'libre';
  const boite = useRef<HTMLDivElement>(null);
  const [reste, setReste] = useState(1);
  useEffect(() => {
    if (!aMoi || !compte) {
      setReste(1);
      return;
    }
    let image = 0;
    const pas = () => {
      image = requestAnimationFrame(pas);
      setReste(vif.points.length ? Math.round(vif.reste * 60) / 60 : 1);
    };
    pas();
    return () => cancelAnimationFrame(image);
  }, [aMoi, compte, vif]);
  if (aMoi && leve)
    return (
      <div className="deux">
        <Bouton genre="papier" onClick={refaire} touche="Z">
          Refaire
        </Bouton>
        <Bouton s={s} onClick={poser} disabled={bloque} touche="Entrée">
          Poser
        </Bouton>
      </div>
    );
  return (
    <div className="etui" ref={boite}>
      <Crayon s={s} reste={reste} />
      <p>
        {aMoi
          ? compte
            ? 'Il s’use en traçant.'
            : clavier
              ? 'Clique et garde appuyé.'
              : 'Trace d’un seul geste.'
          : typo('Regarde bien.')}
      </p>
    </div>
  );
}

function Tentative({ surDire, surRenoncer, bloque }: { surDire: (t: string) => void; surRenoncer: () => void; bloque: boolean }) {
  const [texte, setTexte] = useState('');
  const dire = (e: FormEvent) => {
    e.preventDefault();
    if (texte.trim()) surDire(texte);
  };
  return (
    <form className="tentative" onSubmit={dire}>
      <label htmlFor="tentative">Le mot était</label>
      <input id="tentative" value={texte} maxLength={TENTATIVE_MAX} onChange={(e) => setTexte(e.target.value)} autoComplete="off" autoCapitalize="sentences" spellCheck={false} enterKeyHint="send" autoFocus />
      <div className="deux">
        <Bouton genre="papier" onClick={surRenoncer} disabled={bloque}>
          Je passe
        </Bouton>
        <Bouton type="submit" s={0} disabled={bloque || texte.trim() === ''}>
          C’est ça
        </Bouton>
      </div>
    </form>
  );
}

function Chrono({ fin }: { fin: number }) {
  const [reste, setReste] = useState(() => Math.max(0, Math.ceil((fin - Date.now()) / 1000)));
  useEffect(() => {
    const t = window.setInterval(() => setReste(Math.max(0, Math.ceil((fin - Date.now()) / 1000))), 200);
    return () => window.clearInterval(t);
  }, [fin]);
  useEffect(() => {
    if (reste <= 5 && reste > 0) sons.tic();
  }, [reste]);
  return (
    <span className="chrono" data-presse={reste <= 5 || undefined} role="timer" aria-label={`${reste} secondes`}>
      {reste}
    </span>
  );
}
