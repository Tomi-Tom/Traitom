import { describe, expect, it } from 'vitest';

import {
  OPTIONS_DEPART,
  aQui,
  attendus,
  combienDesigner,
  enJeu,
  forcer,
  imposteursMax,
  jouer,
  mancheSuivante,
  nouvellePartie,
  quitter,
  relireOptions,
  terminer,
  vuePour,
  type Options,
  type Partie,
} from './partie.js';
import { Hasard } from './rng.js';

const LIGNE = [0.1, 0.1, 0.3, 0.3, 0.5, 0.2];
const SECRET = { mot: 'Parapluie', theme: 'Dans la rue' };
const table = (n: number) => Array.from({ length: n }, (_, id) => ({ id, nom: `J${id}`, signe: id }));
const ouvrir = (n = 5, o: Partial<Options> = {}, graine = 7) => nouvellePartie(table(n), { ...OPTIONS_DEPART, ...o }, SECRET, graine);
const lire = (p: Partie) => attendus(p).reduce((q, id) => jouer(q, id, { t: 'lu' }), p);
const dessiner = (p: Partie) => {
  while (p.phase === 'dessin') p = jouer(p, aQui(p)!, { t: 'poser', points: LIGNE });
  return p;
};
const auVote = (n = 5, o: Partial<Options> = {}, graine = 7) => dessiner(lire(ouvrir(n, o, graine)));
/** Chacun désigne d'abord `cibles`, puis complète avec les premiers venus. */
const voter = (p: Partie, cibles: number[]) => {
  for (const id of attendus(p)) {
    const n = combienDesigner(p.manche.aDesigner, p.manche.candidats, id);
    const l = [...cibles, ...p.manche.candidats].filter((c, i, t) => c !== id && p.manche.candidats.includes(c) && t.indexOf(c) === i);
    p = jouer(p, id, { t: 'voter', pour: l.slice(0, n) });
  }
  return p;
};
const innocents = (p: Partie) => p.manche.participants.filter((i) => !p.manche.imposteurs.includes(i));

describe('distribuer', () => {
  it('il y a toujours moins de traîtres que d’innocents, de 3 à 12', () => {
    expect([3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(imposteursMax)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    for (let n = 3; n <= 12; n++)
      for (const imposteurs of [1, 2, 3, 4, 5, 'surprise'] as const)
        for (let g = 0; g < 20; g++) {
          const p = ouvrir(n, { imposteurs }, g);
          expect(p.manche.imposteurs.length).toBeGreaterThan(0);
          expect(p.manche.imposteurs.length).toBeLessThan(n / 2);
          if (imposteurs !== 'surprise') expect(p.manche.imposteurs.length).toBe(Math.min(imposteurs, imposteursMax(n)));
        }
  });

  it('« surprise » donne vraiment des nombres différents, et le cache jusqu’au vote', () => {
    const vus = new Set(Array.from({ length: 60 }, (_, g) => ouvrir(9, { imposteurs: 'surprise' }, g).manche.imposteurs.length));
    expect([...vus].sort()).toEqual([1, 2, 3, 4]);
    const p = lire(ouvrir(9, { imposteurs: 'surprise' }));
    expect(vuePour(p, 0).nbImposteurs).toBeNull();
    expect(vuePour(dessiner(p), 0).nbImposteurs).toBe(p.manche.imposteurs.length);
  });

  it('le traître n’ouvre pas, sauf si on le permet', () => {
    let ouvert = 0;
    for (let g = 0; g < 200; g++) {
      for (const ordre of ['fixe', 'tire'] as const) {
        const p = ouvrir(4, { ordre }, g);
        expect(p.manche.imposteurs).not.toContain(p.manche.ordre[0]);
      }
      const q = ouvrir(4, { imposteurCommence: true }, g);
      if (q.manche.imposteurs.includes(q.manche.ordre[0]!)) ouvert++;
    }
    expect(ouvert).toBeGreaterThan(20);
  });

  it('l’ordre suit la table, ou se retire à chaque tour', () => {
    const p = ouvrir(6);
    const [a] = p.manche.ordre;
    expect(p.manche.ordre).toEqual(Array.from({ length: 6 }, (_, i) => (a! + i) % 6));
    let differents = 0;
    for (let g = 0; g < 20; g++) {
      let q = lire(ouvrir(6, { ordre: 'tire' }, g));
      const avant = q.manche.ordre.join();
      while (q.manche.tour === 1) q = jouer(q, aQui(q)!, { t: 'poser', points: LIGNE });
      if (q.manche.ordre.join() !== avant) differents++;
      expect([...q.manche.ordre].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    }
    expect(differents).toBeGreaterThan(15);
  });

  it('refuse une table trop petite, trop grande, ou deux prénoms jumeaux', () => {
    expect(() => ouvrir(2)).toThrow('au moins 3');
    expect(() => ouvrir(13)).toThrow('12 places');
    expect(() => nouvellePartie([{ id: 1, nom: 'Léa', signe: 0 }, { id: 2, nom: 'LEA', signe: 1 }, { id: 3, nom: 'Zoé', signe: 2 }], OPTIONS_DEPART, SECRET, 1)).toThrow('Deux');
  });
});

describe('tracer', () => {
  it('une ligne chacun, dans l’ordre, autant de tours que voulu, puis on vote', () => {
    for (const lignes of [1, 2, 3, 4, 5]) {
      const p = auVote(4, { lignes });
      expect(p.phase).toBe('vote');
      expect(p.manche.traits.map((t) => t.joueur)).toEqual(Array.from({ length: lignes }, () => p.manche.ordre).flat());
      expect(p.manche.traits.at(-1)!.tour).toBe(lignes);
    }
  });

  it('refuse hors de son tour, une ligne vide, trop courte ou truquée', () => {
    const p = lire(ouvrir(4));
    const moi = aQui(p)!;
    const autre = p.manche.ordre[1]!;
    expect(() => jouer(p, autre, { t: 'poser', points: LIGNE })).toThrow('pas ton tour');
    for (const points of [[], [0.1], [0.1, 0.1, 0.101, 0.1], [0.1, 0.1, Number.NaN, 0.5], ['a', 'b'] as unknown as number[]]) expect(() => jouer(p, moi, { t: 'poser', points })).toThrow('trop courte');
    // Hors de la feuille : ramené au bord.
    const q = jouer(p, moi, { t: 'poser', points: [-3, 0.5, 0.5, 0.5, 9, 0.5] });
    expect(Math.min(...q.manche.traits[0]!.points)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...q.manche.traits[0]!.points)).toBeLessThanOrEqual(1);
  });

  it('le temps écoulé pose la ligne commencée, ou passe le tour', () => {
    const p = lire(ouvrir(4, { temps: 15 }));
    const moi = aQui(p)!;
    const avec = forcer(p, moi, LIGNE);
    expect(avec.manche.traits).toHaveLength(1);
    const sans = forcer(p, moi, null);
    expect(sans.manche.traits).toHaveLength(0);
    expect(aQui(sans)).toBe(p.manche.ordre[1]);
    expect(forcer(p, p.manche.ordre[2]!, LIGNE)).toBe(p);
  });
});

describe('voter', () => {
  it('le traître trouvé : la table gagne, 1 point pour avoir vu juste et 1 pour la victoire', () => {
    let p = auVote(5, { derniereChance: false });
    const [t] = p.manche.imposteurs;
    p = voter(p, [t!]);
    expect(p.phase).toBe('bilan');
    expect(p.manche.bilan).toMatchObject({ gagnant: 'table', mot: 'Parapluie', imposteurs: [t] });
    for (const j of p.joueurs) expect(j.points).toBe(j.id === t ? 0 : 2);
  });

  it('le traître raté : 3 points pour lui, 1 pour ceux qui l’avaient vu', () => {
    let p = auVote(5);
    const [t] = p.manche.imposteurs;
    const [a, b] = innocents(p);
    for (const id of attendus(p)) p = jouer(p, id, { t: 'voter', pour: [id === a ? t! : id === b ? innocents(p)[2]! : b!] });
    expect(p.manche.bilan!.gagnant).toBe('traitres');
    expect(p.joueurs.find((j) => j.id === t)!.points).toBe(3);
    expect(p.joueurs.find((j) => j.id === a)!.points).toBe(1);
    expect(p.joueurs.find((j) => j.id === b)!.points).toBe(0);
  });

  it('on désigne autant de monde que de traîtres, jamais soi, jamais deux fois', () => {
    const p = auVote(7, { imposteurs: 3 });
    const [a, b, c, d] = p.manche.candidats;
    expect(() => jouer(p, a!, { t: 'voter', pour: [b!, c!] })).toThrow('3 personnes');
    expect(() => jouer(p, a!, { t: 'voter', pour: [a!, b!, c!] })).toThrow('toi-même');
    expect(() => jouer(p, a!, { t: 'voter', pour: [b!, c!, 99] })).toThrow('pas en cause');
    const q = jouer(p, a!, { t: 'voter', pour: [b!, c!, d!] });
    expect(() => jouer(q, a!, { t: 'voter', pour: [b!, c!, d!] })).toThrow('déjà voté');
  });

  it('égalité : on revote entre eux, puis personne si ça recommence', () => {
    let p = auVote(4);
    const [a, b, c, d] = p.manche.candidats as [number, number, number, number];
    const partage = (q: Partie) => {
      q = jouer(q, a, { t: 'voter', pour: [b] });
      q = jouer(q, b, { t: 'voter', pour: [a] });
      q = jouer(q, c, { t: 'voter', pour: [a] });
      return jouer(q, d, { t: 'voter', pour: [b] });
    };
    p = partage(p);
    expect(p.phase).toBe('vote');
    expect(p.manche.revote).toBe(true);
    expect([...p.manche.candidats].sort()).toEqual([a, b].sort());
    expect(p.manche.scrutins[0]).toMatchObject({ suite: 'revote', accuses: [], coupables: [] });
    expect(() => jouer(p, a, { t: 'voter', pour: [c] })).toThrow('pas en cause');
    p = partage(p);
    expect(p.phase).toBe('bilan');
    expect(p.manche.scrutins[1]!.accuses).toEqual([]);
    expect(p.manche.bilan!.gagnant).toBe('traitres');
  });

  it('égalité, réglage « personne » : pas de second vote', () => {
    let p = auVote(4, { egalite: 'personne' });
    const l = p.manche.candidats;
    for (const [i, id] of l.entries()) p = jouer(p, id, { t: 'voter', pour: [l[(i + 1) % 4]!] });
    expect(p.phase).toBe('bilan');
    expect(p.manche.scrutins).toHaveLength(1);
  });

  it('avec plusieurs traîtres, seuls les ex æquo de la dernière place repassent au vote', () => {
    let p = auVote(5, { imposteurs: 2 });
    const [a, b, c, d, e] = p.manche.candidats as [number, number, number, number, number];
    p = jouer(p, a, { t: 'voter', pour: [b, c] });
    p = jouer(p, b, { t: 'voter', pour: [c, d] });
    p = jouer(p, c, { t: 'voter', pour: [b, d] });
    p = jouer(p, d, { t: 'voter', pour: [b, c] });
    p = jouer(p, e, { t: 'voter', pour: [b, d] });
    // b : 4 voix ; c : 3 ; d : 3.
    expect(p.manche.revote).toBe(true);
    expect([...p.manche.candidats].sort()).toEqual([c, d].sort());
    expect(p.manche.aDesigner).toBe(1);
    expect(p.manche.acquis).toEqual([b]);
    p = voter(p, [c]);
    expect([...p.manche.scrutins[1]!.accuses].sort()).toEqual([b, c].sort());
  });

  it('« une ligne de plus » : le traître encore libre retrace, une seule fois, et les innocentés ne sont plus en cause', () => {
    let p = auVote(6, { imposteurs: 2, apresVote: 'tour', derniereChance: false });
    const [t1, t2] = p.manche.imposteurs as [number, number];
    const faux = innocents(p)[0]!;
    p = voter(p, [t1, faux]);
    expect(p.phase).toBe('dessin');
    expect(p.manche.demasques).toEqual([t1]);
    expect(p.manche.scrutins.at(-1)!.suite).toBe('tour');
    const lignes = p.manche.traits.length;
    p = dessiner(p);
    expect(p.manche.traits.length - lignes).toBe(5);
    expect(p.manche.traits.slice(lignes).some((t) => t.joueur === t1)).toBe(false);
    expect(p.manche.candidats).not.toContain(faux);
    expect(p.manche.candidats).not.toContain(t1);
    expect(p.manche.aDesigner).toBe(1);
    p = voter(p, [innocents(p)[1]!]);
    expect(p.phase).toBe('bilan');
    expect(p.joueurs.find((j) => j.id === t2)!.points).toBe(3);
    expect(p.joueurs.find((j) => j.id === t1)!.points).toBe(0);
  });
});

describe('la dernière chance', () => {
  it('le mot trouvé sauve le traître, à une faute de frappe près', () => {
    let p = auVote(5);
    const [t] = p.manche.imposteurs;
    p = voter(p, [t!]);
    expect(p.phase).toBe('chance');
    expect(() => jouer(p, innocents(p)[0]!, { t: 'deviner', texte: 'Parapluie' })).toThrow('pas à toi');
    const q = jouer(p, t!, { t: 'deviner', texte: 'le paraplui' });
    expect(q.manche.bilan!.gagnant).toBe('traitres');
    expect(q.joueurs.find((j) => j.id === t)!.points).toBe(2);
    // L'innocent garde son point pour l'avoir désigné, sans celui de la victoire.
    expect(q.joueurs.find((j) => j.id !== t)!.points).toBe(1);
  });

  it('ratée, la table peut quand même l’accorder : les points sont recomptés, pas doublés', () => {
    let p = auVote(5);
    const [t] = p.manche.imposteurs;
    p = jouer(voter(p, [t!]), t!, { t: 'deviner', texte: 'Ombrelle' });
    expect(p.manche.bilan!.gagnant).toBe('table');
    const q = jouer(p, innocents(p)[0]!, { t: 'accorder', joueur: t! });
    expect(q.manche.bilan!.gagnant).toBe('traitres');
    expect(q.joueurs.map((j) => j.points).sort()).toEqual([1, 1, 1, 1, 2]);
    expect(() => jouer(q, 0, { t: 'accorder', joueur: t! })).toThrow('rien à accorder');
  });

  it('plusieurs démasqués : chacun son tour, et l’essai de l’un ne se montre pas à l’autre', () => {
    let p = auVote(5, { imposteurs: 2 });
    const [t1, t2] = p.manche.imposteurs as [number, number];
    p = voter(p, [t1, t2]);
    if (p.phase === 'vote') p = voter(p, [t1, t2]);
    expect(p.phase).toBe('chance');
    const premier = aQui(p)!;
    const second = premier === t1 ? t2 : t1;
    p = jouer(p, premier, { t: 'deviner', texte: 'Ombrelle' });
    expect(aQui(p)).toBe(second);
    expect(JSON.stringify(vuePour(p, second))).not.toContain('Ombrelle');
    p = jouer(p, second, { t: 'renoncer' });
    expect(p.manche.bilan!.gagnant).toBe('table');
  });
});

describe('partir', () => {
  it('le traître s’en va : la manche s’arrête sans points', () => {
    const p = lire(ouvrir(5));
    const q = quitter(p, p.manche.imposteurs[0]!);
    expect(q.phase).toBe('bilan');
    expect(q.manche.bilan!.gagnant).toBe('personne');
    expect(q.joueurs.every((j) => j.points === 0)).toBe(true);
    const r = mancheSuivante(q, { mot: 'Chat', theme: 'Animaux' });
    expect(r.manche.participants).toHaveLength(4);
  });

  it('un innocent s’en va à n’importe quel moment : la partie continue', () => {
    for (let quand = 0; quand < 16; quand++) {
      let p = ouvrir(5, {}, quand);
      const depart = innocents(p)[quand % 4]!;
      for (let i = 0; i < quand && p.phase !== 'bilan'; i++) {
        const id = attendus(p)[0]!;
        p = p.phase === 'distribution' ? jouer(p, id, { t: 'lu' }) : p.phase === 'dessin' ? jouer(p, id, { t: 'poser', points: LIGNE }) : jouer(p, id, { t: 'voter', pour: [p.manche.candidats.find((c) => c !== id)!] });
      }
      p = quitter(p, depart);
      expect(enJeu(p)).not.toContain(depart);
      for (let i = 0; i < 60 && p.phase !== 'bilan'; i++) p = forcer(p, attendus(p)[0]!, LIGNE);
      expect(p.phase).toBe('bilan');
    }
  });

  it('à moins de trois, la manche s’arrête', () => {
    const p = lire(ouvrir(3));
    expect(quitter(p, innocents(p)[0]!).manche.bilan!.gagnant).toBe('personne');
  });
});

describe('ce que chacun voit', () => {
  it('le mot n’est jamais dans la vue du traître, ni l’identité du traître dans celle des autres, avant la fin', () => {
    for (let g = 0; g < 30; g++) {
      const o = { imposteurs: 2, vote: g % 2 ? ('secret' as const) : ('ouvert' as const), apresVote: g % 3 ? ('fin' as const) : ('tour' as const), complices: g % 5 === 0, theme: g % 4 === 0 };
      let p = ouvrir(6, o, g);
      const traitres = p.manche.imposteurs;
      for (let i = 0; i < 80 && p.phase !== 'bilan'; i++) {
        for (const j of [...p.joueurs.map((x) => x.id), null]) {
          const v = vuePour(p, j);
          const brut = JSON.stringify(v);
          const traitre = j !== null && traitres.includes(j);
          if (traitre || j === null) expect(brut).not.toContain('Parapluie');
          else expect(v.moi!.mot).toBe('Parapluie');
          if (traitre && !o.theme) expect(brut).not.toContain('Dans la rue');
          expect(brut).not.toMatch(/"(secret|imposteurs)":(\{|\[)/);
          if (!traitre) expect(v.moi?.complices ?? []).toEqual([]);
          if (traitre) expect(v.moi!.complices).toEqual(o.complices ? traitres.filter((x) => x !== j) : []);
          if (o.vote === 'secret') {
            expect(v.bulletins).toEqual([]);
            for (const s of v.scrutins) expect(s.votes.every((x) => x.de === -1)).toBe(true);
          }
        }
        const id = attendus(p)[0]!;
        if (p.phase === 'chance') p = jouer(p, id, { t: 'renoncer' });
        else if (p.phase === 'vote') p = voter(p, [traitres[0]!]);
        else p = forcer(p, id, LIGNE);
      }
      expect(vuePour(p, traitres[0]!).bilan!.mot).toBe('Parapluie');
    }
  });
});

describe('des parties entières au hasard', () => {
  it('finissent toujours, avec des points justes, de 3 à 12 joueurs et dans tous les réglages', () => {
    const h = new Hasard(2024);
    for (let partie = 0; partie < 400; partie++) {
      const n = 3 + h.entier(10);
      const o = relireOptions({
        lignes: 1 + h.entier(5),
        imposteurs: h.choisir([1, 2, 3, 4, 5, 'surprise']),
        vote: h.choisir(['secret', 'ouvert']),
        apresVote: h.choisir(['fin', 'tour']),
        egalite: h.choisir(['revote', 'personne']),
        ordre: h.choisir(['fixe', 'tire']),
        derniereChance: h.choisir([true, false]),
        imposteurCommence: h.choisir([true, false]),
        manches: 2,
      });
      let p = nouvellePartie(table(n), o, SECRET, partie);
      let gestes = 0;
      while (p.phase !== 'fin') {
        expect(++gestes).toBeLessThan(400);
        if (p.phase === 'bilan') {
          const { imposteurs, points } = p.manche.bilan!;
          for (const g of points) expect(g.gain).toBeLessThanOrEqual(imposteurs.includes(g.joueur) ? 3 : imposteurs.length + 1);
          p = p.manche.numero >= 2 ? terminer(p) : mancheSuivante(p, { mot: `Mot ${partie}`, theme: 'T' });
          continue;
        }
        const id = h.choisir(attendus(p));
        if (h.entier(60) === 0) p = quitter(p, h.choisir(p.joueurs.filter((j) => !j.parti)).id);
        else if (h.entier(12) === 0) p = forcer(p, id, h.entier(2) ? LIGNE : null);
        else if (p.phase === 'distribution') p = jouer(p, id, { t: 'lu' });
        else if (p.phase === 'dessin') p = jouer(p, id, { t: 'poser', points: LIGNE });
        else if (p.phase === 'chance') p = jouer(p, id, { t: 'deviner', texte: h.choisir(['parapluie', 'autre chose']) });
        else {
          const c = p.manche.candidats.filter((x) => x !== id);
          p = jouer(p, id, { t: 'voter', pour: h.melanger(c).slice(0, combienDesigner(p.manche.aDesigner, p.manche.candidats, id)) });
        }
        // Une vraie manche se range et se relit telle quelle.
        p = JSON.parse(JSON.stringify(p)) as Partie;
        if (p.phase === 'bilan' && p.joueurs.filter((j) => !j.parti).length < 3) break;
      }
    }
  });
});

describe('les réglages', () => {
  it('ce qui est étrange reprend sa valeur de départ', () => {
    expect(relireOptions(null)).toEqual(OPTIONS_DEPART);
    expect(relireOptions({ lignes: 99, imposteurs: 'mille', temps: 7, encre: 'x', niveaux: [], themes: 'non', manches: -1, vote: 3 })).toEqual(OPTIONS_DEPART);
    const o = relireOptions({ lignes: 5, imposteurs: 'surprise', temps: 60, encre: 'courte', niveaux: [3, 1, 1], themes: ['a', 'a', 'b', 4], manches: 0 }, (t) => t !== 'b');
    expect(o).toMatchObject({ lignes: 5, imposteurs: 'surprise', temps: 60, encre: 'courte', niveaux: [1, 3], themes: ['a'], manches: 0 });
  });
});
