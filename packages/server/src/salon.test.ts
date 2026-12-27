import { describe, expect, it, vi } from 'vitest';

import { OPTIONS_DEPART, aQui, attendus, type Options, type Trait } from '@traitom/engine';

import { Garde, RAFALE_MAX } from './garde.js';
import { MORCEAU_MAX, TAILLE_MESSAGE_MAX, genererCode, normaliserCode, type MessageServeur, type VueSalon } from './protocole.js';
import { ABSENCE_MS, PATIENCE_MS, Salon } from './salon.js';

let t = 1_000;
const neuf = (graine = 5) => new Salon('KZQB', { maintenant: () => t, graine: () => graine });
const NOMS = ['Léa', 'Karim', 'Jeanne', 'Marius', 'Inès', 'Théo', 'Nadia', 'Paul', 'Zoé', 'Hugo', 'Salomé', 'Émile'];
const LIGNE = [0.1, 0.1, 0.3, 0.3, 0.5, 0.2];

let n = 0;
class Tel {
  recus: MessageServeur[] = [];
  bruts: string[] = [];
  cx = `t${++n}`;
  constructor(readonly s: Salon) {
    s.connecter(this.cx, (m) => {
      const brut = JSON.stringify(m);
      this.bruts.push(brut);
      this.recus.push(JSON.parse(brut) as MessageServeur);
    });
  }
  dire(m: unknown) {
    this.s.recevoir(this.cx, m);
    return this;
  }
  jouer(action: unknown) {
    return this.dire({ t: 'jouer', action });
  }
  tracer(points = LIGNE) {
    return this.dire({ t: 'trace', p: points, debut: true }).dire({ t: 'poser', n: points.length / 2 });
  }
  couper() {
    this.s.deconnecter(this.cx);
  }
  get vue(): VueSalon {
    const e = this.recus.filter((m) => m.t === 'etat').at(-1);
    if (e?.t !== 'etat') throw new Error('pas de vue');
    return e.vue;
  }
  get jeton() {
    const b = this.recus.find((m) => m.t === 'bienvenue');
    return b?.t === 'bienvenue' ? b.jeton : '';
  }
  get erreur() {
    const e = this.recus.filter((m) => m.t === 'erreur').at(-1);
    return e?.t === 'erreur' ? e.code : null;
  }
  /** Le dessin reconstruit comme le fait la page. */
  get traits(): Trait[] {
    let l: Trait[] = [];
    for (const m of this.recus) if (m.t === 'dessin') l = m.traits; else if (m.t === 'pose') l = [...l, m.trait];
    return l;
  }
}
const asseoir = (combien: number, o: Partial<Options> = {}, s = neuf()) => {
  const tels = NOMS.slice(0, combien).map((nom) => new Tel(s).dire({ t: 'entrer', nom }));
  tels[0]!.dire({ t: 'options', options: { ...OPTIONS_DEPART, ...o } });
  return { s, tels, hote: tels[0]!, de: (id: number) => tels.find((x) => x.vue.moi === id)! };
};
const lancer = (combien: number, o: Partial<Options> = {}, graine = 5) => {
  const r = asseoir(combien, o, neuf(graine));
  r.hote.dire({ t: 'commencer' });
  for (const x of r.tels) x.jouer({ t: 'lu' });
  return { ...r, qui: () => r.de(aQui(r.s.partie!)!) };
};

describe('s’asseoir', () => {
  it('le premier tient la table, chacun a son crayon, et il faut être trois', () => {
    const { tels, hote } = asseoir(2);
    expect(hote.vue).toMatchObject({ code: 'KZQB', hote: hote.vue.moi });
    expect(new Set(hote.vue.membres.map((m) => m.signe)).size).toBe(2);
    hote.dire({ t: 'commencer' });
    expect(hote.erreur).toBe('message');
    expect(tels[1]!.dire({ t: 'commencer' }).vue.partie).toBeNull();
  });

  it('refuse un prénom vide, déjà pris, et la treizième personne', () => {
    const { s } = asseoir(12);
    expect(new Tel(s).dire({ t: 'entrer', nom: 'Zed' }).erreur).toBe('salon-plein');
    const { s: autre } = asseoir(3);
    expect(new Tel(autre).dire({ t: 'entrer', nom: '  ' }).erreur).toBe('nom');
    expect(new Tel(autre).dire({ t: 'entrer', nom: 'LEA' }).erreur).toBe('nom');
    expect(new Tel(autre).dire({ t: 'entrer', nom: 'Zed', v: 99 }).erreur).toBe('version');
  });

  it('on change de crayon, sauf pour celui d’un autre', () => {
    const { tels } = asseoir(3);
    tels[1]!.dire({ t: 'signe', signe: 9 });
    expect(tels[0]!.vue.membres[1]!.signe).toBe(9);
    expect(tels[2]!.dire({ t: 'signe', signe: 9 }).erreur).toBe('message');
  });

  it('seul celui qui tient la table règle, lance et retire', () => {
    const { tels } = asseoir(4);
    for (const m of [{ t: 'options', options: { lignes: 5 } }, { t: 'commencer' }, { t: 'expulser', id: 1 }]) {
      tels[1]!.recus = tels[1]!.recus.filter((x) => x.t !== 'erreur');
      expect(tels[1]!.dire(m).erreur).toBe('message');
    }
    expect(tels[0]!.vue.options.lignes).toBe(2);
    tels[0]!.dire({ t: 'expulser', id: tels[3]!.vue.moi });
    expect(tels[3]!.recus.at(-1)).toEqual({ t: 'adieu', raison: 'expulse' });
    expect(tels[0]!.vue.membres).toHaveLength(3);
  });
});

describe('des parties entières, sans fuite', () => {
  for (const [combien, imposteurs] of [[3, 1], [5, 2], [8, 3], [12, 'surprise']] as const)
    it(`${combien} joueurs, ${imposteurs} : le mot n’arrive jamais chez un traître, son nom jamais chez les autres`, () => {
      for (const vote of ['secret', 'ouvert'] as const) {
        const { s, tels, hote, de } = asseoir(combien, { imposteurs, vote, manches: 2, apresVote: vote === 'secret' ? 'tour' : 'fin' }, neuf(combien * 7));
        hote.dire({ t: 'commencer' });
        for (let manche = 1; manche <= 2; manche++) {
          const { secret, imposteurs: traitres } = s.partie!.manche;
          const depuis = tels.map((x) => x.bruts.length);
          // La vue de départ est déjà partie : on la compte aussi.
          depuis.forEach((d, i) => (depuis[i] = d - 1));
          for (let i = 0; i < 400 && s.partie!.phase !== 'bilan'; i++) {
            const p = s.partie!;
            const x = de(attendus(p)[0]!);
            if (p.phase === 'distribution') x.jouer({ t: 'lu' });
            else if (p.phase === 'dessin') x.tracer();
            else if (p.phase === 'chance') x.jouer({ t: 'deviner', texte: 'zzzz' });
            else {
              const { candidats, aDesigner } = x.vue.partie!;
              x.jouer({ t: 'voter', pour: candidats.filter((c) => c !== x.vue.moi).slice(0, aDesigner) });
            }
            for (const [k, tel] of tels.entries()) {
              const traitre = traitres.includes(tel.vue.moi);
              if (s.partie!.manche.bilan) continue;
              const recu = tel.bruts.slice(depuis[k]).join('\n');
              if (traitre) expect(recu).not.toContain(`"${secret.mot}"`);
              expect(recu).not.toMatch(/"(secret|imposteurs)":[[{]/);
              expect(recu).not.toContain('"jeton"');
              if (vote === 'secret') expect(recu).not.toMatch(/"bulletins":\[\{/);
            }
          }
          expect(s.partie!.phase).toBe('bilan');
          for (const x of tels) {
            expect(x.vue.partie!.bilan!.mot).toBe(secret.mot);
            // Tout le monde a exactement le même dessin.
            expect(x.traits).toEqual(s.partie!.manche.traits);
          }
          hote.dire({ t: manche === 2 ? 'terminer' : 'commencer' });
        }
        expect(tels.at(-1)!.vue.partie!.phase).toBe('fin');
      }
    });

  it('messages faux, hors tour ou d’un inconnu : rien ne bouge', () => {
    const { s, tels, qui } = lancer(4);
    const avant = JSON.stringify(s.partie);
    const autre = tels.find((x) => x !== qui())!;
    const faux = [null, 3, [], { t: 'jouer' }, { t: 'jouer', action: { t: 'voter', pour: ['x'] } }, { t: 'jouer', action: { t: 'deviner', texte: 'x' } }, { t: 'poser', n: 3 }, { t: 'trace', p: LIGNE, debut: true }, { t: '???' }, { t: 'signe', signe: 2 }];
    for (const m of faux) autre.dire(m);
    const inconnu = new Tel(s);
    for (const m of faux) inconnu.dire(m);
    expect(inconnu.recus.every((m) => m.t === 'erreur')).toBe(true);
    // Poser sans passer par le trait relayé : l'action n'est pas acceptée telle quelle.
    qui().jouer({ t: 'poser', points: LIGNE });
    expect(JSON.stringify(s.partie)).toBe(avant);
  });
});

describe('le trait en direct', () => {
  it('les autres le voient se dessiner, pas celui qui trace', () => {
    const { tels, qui } = lancer(4);
    const a = qui();
    const b = tels.find((x) => x !== a)!;
    const de = a.vue.moi;
    a.recus = [];
    b.recus = [];
    a.dire({ t: 'trace', p: [0.1, 0.1, 0.2, 0.2], debut: true });
    a.dire({ t: 'trace', p: [0.3, 0.3] });
    expect(b.recus).toEqual([
      { t: 'vif', de, p: [0.1, 0.1, 0.2, 0.2], debut: true },
      { t: 'vif', de, p: [0.3, 0.3] },
    ]);
    expect(a.recus).toEqual([]);
    a.dire({ t: 'effacer' });
    expect(b.recus.at(-1)).toEqual({ t: 'vif-efface' });
  });

  it('le salon borne la ligne : encre, paquets trop gros, points hors feuille', () => {
    const { s, tels, qui } = lancer(4, { encre: 'courte' });
    const a = qui();
    a.dire({ t: 'trace', p: Array.from({ length: MORCEAU_MAX + 2 }, () => 0.5), debut: true });
    expect(a.erreur).toBe('message');
    a.dire({ t: 'trace', p: [0.1, 0.1], debut: true });
    for (let i = 0; i < 50; i++) a.dire({ t: 'trace', p: [i % 2 ? 0 : 40, 0.5] });
    const vus = tels.find((x) => x !== a)!.recus.flatMap((m) => (m.t === 'vif' ? m.p : []));
    expect(Math.max(...vus)).toBeLessThanOrEqual(1);
    expect(vus.length).toBeLessThan(12);
    a.dire({ t: 'poser', n: vus.length / 2 });
    expect(s.partie!.manche.traits).toHaveLength(1);
  });

  it('une ligne incomplète n’est pas posée : on la redemande', () => {
    const { s, qui } = lancer(4);
    qui().dire({ t: 'trace', p: LIGNE, debut: true }).dire({ t: 'poser', n: 12 });
    expect(qui().erreur).toBe('trait');
    expect(s.partie!.manche.traits).toHaveLength(0);
    qui().tracer();
    expect(s.partie!.manche.traits).toHaveLength(1);
  });

  it('qui arrive au milieu d’un trait le voit depuis le début', () => {
    const { s, tels, qui } = lancer(4);
    const a = qui();
    const b = tels.find((x) => x !== a)!;
    a.dire({ t: 'trace', p: LIGNE, debut: true });
    b.couper();
    const retour = new Tel(s).dire({ t: 'entrer', jeton: b.jeton });
    expect(retour.recus.find((m) => m.t === 'vif')).toMatchObject({ p: LIGNE, debut: true });
  });
});

describe('couper, revenir, partir', () => {
  it('le jeton rend la place, le crayon, le secret et le dessin', () => {
    const { s, tels, qui } = lancer(4);
    qui().tracer();
    const b = tels[2]!;
    const avant = b.vue;
    b.couper();
    expect(tels[0]!.vue.membres[2]!.connecte).toBe(false);
    const b2 = new Tel(s).dire({ t: 'entrer', jeton: b.jeton });
    expect(b2.vue.moi).toBe(avant.moi);
    expect(b2.vue.partie!.moi).toEqual(avant.partie!.moi);
    expect(b2.traits).toEqual(s.partie!.manche.traits);
    expect(new Tel(s).dire({ t: 'entrer', jeton: 'faux' }).erreur).toBe('jeton-inconnu');
  });

  it('un absent ne bloque personne : après un moment, on joue sans lui', () => {
    const { s, tels, qui } = lancer(4);
    const a = qui();
    a.couper();
    s.tic();
    expect(aQui(s.partie!)).toBe(a.vue.moi);
    t += ABSENCE_MS;
    s.tic();
    expect(aQui(s.partie!)).not.toBe(a.vue.moi);
    // Il revient : il est toujours de la partie.
    const retour = new Tel(s).dire({ t: 'entrer', jeton: a.jeton });
    expect(retour.vue.partie!.participants).toContain(a.vue.moi);
    expect(tels.length).toBe(4);
  });

  it('celui qui tient la table disparaît : quelqu’un d’autre la reprend', () => {
    const { s, tels } = lancer(4);
    tels[0]!.couper();
    t += ABSENCE_MS;
    s.tic();
    expect(tels[1]!.vue.hote).toBe(tels[1]!.vue.moi);
    tels[1]!.dire({ t: 'partir' });
    expect(tels[2]!.vue.hote).toBe(tels[2]!.vue.moi);
  });

  it('quelqu’un qui traîne : au bout d’un moment, l’hôte peut passer', () => {
    const { s, hote, qui } = lancer(4);
    const a = aQui(s.partie!);
    hote.dire({ t: 'passer' });
    expect(aQui(s.partie!)).toBe(a);
    t += PATIENCE_MS;
    s.tic();
    expect(hote.vue.peutPasser).toBe(true);
    hote.dire({ t: 'passer' });
    expect(aQui(s.partie!)).not.toBe(a);
    expect(qui().vue.partie!.aQui).toBe(aQui(s.partie!));
  });

  it('partir en pleine manche laisse les autres finir ; un nouveau venu attend la suivante', () => {
    const { s, tels, hote } = lancer(6);
    const innocent = tels.slice(1).find((x) => !x.vue.partie!.moi!.traitre)!;
    innocent.dire({ t: 'partir' });
    expect(s.partie!.phase).toBe('dessin');
    const zed = new Tel(s).dire({ t: 'entrer', nom: 'Zed' });
    expect(zed.vue.partie!.moi).toBeNull();
    expect(JSON.stringify(zed.vue)).not.toContain(`"${s.partie!.manche.secret.mot}"`);
    const traitre = tels.find((x) => x.vue.partie!.moi?.traitre)!;
    if (traitre !== hote) {
      traitre.dire({ t: 'partir' });
      expect(s.partie!.manche.bilan!.gagnant).toBe('personne');
      hote.dire({ t: 'commencer' });
      expect(s.partie!.manche.participants).toContain(zed.vue.moi);
    }
  });
});

describe('le temps', () => {
  it('à l’échéance, la ligne commencée est posée ; rien de tracé, on passe', () => {
    const { s, qui } = lancer(4, { temps: 15 });
    expect(qui().vue.reste).toBeGreaterThan(14_000);
    const a = qui();
    a.dire({ t: 'trace', p: LIGNE, debut: true });
    t += 16_000;
    s.tic();
    expect(s.partie!.manche.traits).toEqual([{ joueur: a.vue.moi, tour: 1, points: LIGNE }]);
    t += 16_000;
    s.tic();
    expect(s.partie!.manche.traits).toHaveLength(1);
    expect(s.partie!.manche.rang).toBe(2);
  });
});

describe('le salon se range et se réveille', () => {
  it('la partie reprend là où elle en était, avec les mots déjà sortis', () => {
    const { s, tels, qui } = lancer(4);
    qui().tracer();
    const s2 = new Salon('KZQB', { maintenant: () => t, graine: () => 5 }, JSON.parse(JSON.stringify(s.serialiser())));
    const a = new Tel(s2).dire({ t: 'entrer', jeton: tels[0]!.jeton });
    expect(a.traits).toHaveLength(1);
    expect(s2.serialiser().sortis).toHaveLength(1);
  });

  it('dix manches de suite : jamais deux fois le même mot', () => {
    const { s, hote } = lancer(3, { manches: 0, lignes: 1 }, 11);
    const mots = [s.partie!.manche.secret.mot];
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (let i = 0; i < 9; i++) {
      for (let k = 0; k < 60 && s.partie!.phase !== 'bilan'; k++) {
        t += ABSENCE_MS + PATIENCE_MS;
        s.tic();
        hote.dire({ t: 'passer' });
      }
      hote.dire({ t: 'commencer' });
      mots.push(s.partie!.manche.secret.mot);
    }
    expect(new Set(mots).size).toBe(10);
  });
});

describe('la porte d’entrée', () => {
  it('le débit : un vrai dessin passe, une rafale non', () => {
    let h = 0;
    const g = new Garde(() => h);
    // Vingt-deux bouts de trait par seconde pendant dix secondes.
    for (let i = 0; i < 220; i++) {
      h += 45;
      expect(g.examiner('{"t":"trace"}').ok).toBe(true);
    }
    let refus = 0;
    for (let i = 0; i < RAFALE_MAX * 2; i++) if (!g.examiner('{}').ok) refus++;
    expect(refus).toBeGreaterThan(RAFALE_MAX / 2);
    expect(g.examiner('x'.repeat(TAILLE_MESSAGE_MAX + 1))).toMatchObject({ ok: false, raison: 'taille' });
  });
  it('les codes', () => {
    expect(normaliserCode(' kz-qb ')).toBe('KZQB');
    expect(normaliserCode('KZQ1')).toBeNull();
    for (let i = 0; i < 50; i++) expect(normaliserCode(genererCode())).not.toBeNull();
  });
});
