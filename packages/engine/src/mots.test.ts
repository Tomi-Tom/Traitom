import { describe, expect, it } from 'vitest';

import { IDS_THEMES, RAYONS, THEMES_DEPART, cleMot, compterMots, motsDuTheme, themesChoisis, tirerMot } from './mots.js';
import { memeMot } from './texte.js';
import { LONGUEUR_ENCRE, POINTS_MAX, Plume, longueur, relireTrait } from './trait.js';

describe('la réserve de mots', () => {
  it('ne garde que des mots qui se dessinent, avec des thèmes du quotidien cochés au départ', () => {
    expect(IDS_THEMES.length).toBeGreaterThan(60);
    const tous = new Set(IDS_THEMES.flatMap((t) => motsDuTheme(t).map((m) => m.mot)));
    expect(tous.size).toBeGreaterThan(2_500);
    expect(compterMots(IDS_THEMES, [1, 2, 3])).toBe(tous.size);
    expect(themesChoisis([])).toEqual(THEMES_DEPART);
    // Une longue soirée avec le réglage de départ : les mots faciles du quotidien.
    expect(compterMots([], [1])).toBeGreaterThan(550);
    for (const t of IDS_THEMES) expect(motsDuTheme(t).length, t).toBeGreaterThanOrEqual(15);
    for (const r of RAYONS) for (const t of r.themes) expect(t.compte.reduce((a, b) => a + b)).toBe(motsDuTheme(t.id).length);
  });

  it('ne montre jamais de parenthèse, et range honnêtement', () => {
    const niveau = new Map(IDS_THEMES.flatMap((t) => motsDuTheme(t).map((m) => [m.mot, m.niveau] as const)));
    for (const m of niveau.keys()) expect(m).not.toMatch(/[()|]/);
    for (const m of ['Chat', 'Parapluie', 'Vélo', 'Échelle', 'Fromage']) expect(niveau.get(m), m).toBe(1);
    for (const m of ['Kiosque', 'Raclette']) expect(niveau.get(m), m).toBe(2);
    for (const m of ['Jean', 'Dalton', 'Gare routière', 'Coca-Cola', 'Liberté', 'France']) expect(niveau.has(m), m).toBe(false);
  });

  it('un mot sorti ne revient pas tant qu’il en reste', () => {
    const theme = IDS_THEMES.find((t) => motsDuTheme(t).filter((m) => m.niveau === 1).length > 8)!;
    const choix = { themes: [theme], niveaux: [1 as const] };
    const n = compterMots(choix.themes, choix.niveaux);
    const sortis: string[] = [];
    for (let i = 0; i < n; i++) sortis.push(tirerMot(choix, sortis, i * 977).mot);
    expect(new Set(sortis.map(cleMot)).size).toBe(new Set(sortis).size);
    // Tout est sorti : on reprend plutôt que de bloquer la soirée.
    expect(tirerMot(choix, sortis, 3).mot).toBeTruthy();
  });

  it('respecte la difficulté et les thèmes demandés', () => {
    for (let g = 0; g < 200; g++) {
      const t = tirerMot({ themes: [], niveaux: [1] }, [], g);
      expect(THEMES_DEPART.some((id) => motsDuTheme(id).some((m) => m.mot === t.mot && m.niveau === 1))).toBe(true);
      expect(t.theme).not.toBe('');
    }
  });
});

describe('deviner le mot', () => {
  it('accepte articles, accents, pluriels et fautes de frappe', () => {
    for (const [p, m] of [['un éléphant', 'Éléphant'], ['elephants', 'Éléphant'], ['éléfant', 'Éléphant'], ['tour eiffel', 'La Tour Eiffel'], ['pomme de tere', 'Pomme de terre'], ['CHAT', 'Chat'], ['une carote', 'Carotte'], ['parachutte', 'Parachute'], ['arc en ciel', 'Arc-en-ciel'], ['chevaux', 'Chevaux'], ['parpaluie', 'Parapluie']] as const) expect(memeMot(p, m), `${p} / ${m}`).toBe(true);
  });
  it('refuse un autre mot, même proche', () => {
    for (const [p, m] of [['chien', 'Chat'], ['chas', 'Char'], ['pot', 'Peau'], ['moule', 'Poule'], ['poire', 'Foire'], ['', 'Chat'], ['rat', 'Chat'], ['pomme', 'Pomme de terre'], ['le', 'Lit']] as const) expect(memeMot(p, m), `${p} / ${m}`).toBe(false);
  });
});

describe('une ligne', () => {
  it('s’arrête au bout de l’encre, pareil sur l’appareil et au salon', () => {
    for (const encre of ['moyenne', 'courte'] as const) {
      const p = new Plume(LONGUEUR_ENCRE[encre]);
      for (let i = 0; i < 4000 && !p.fini; i++) p.aller(0.5 + 0.4 * Math.cos(i / 30), 0.5 + 0.4 * Math.sin(i / 30));
      expect(p.fini).toBe(true);
      expect(longueur(p.points)).toBeLessThanOrEqual(LONGUEUR_ENCRE[encre] + 0.03);
      expect(longueur(p.points)).toBeGreaterThan(LONGUEUR_ENCRE[encre] * 0.95);
      const relu = relireTrait(p.points, encre)!;
      expect(relu).toHaveLength(p.points.length);
      relu.forEach((v, i) => expect(Math.abs(v - p.points[i]!)).toBeLessThan(0.001));
    }
  });
  it('un trait énorme est refusé, un trait trop dense est coupé', () => {
    expect(relireTrait(Array.from({ length: POINTS_MAX * 2 + 2 }, () => 0.5), 'libre')).toBeNull();
    const p = new Plume(LONGUEUR_ENCRE.libre);
    for (let i = 0; i < 20_000; i++) p.aller(0.5 + 0.4 * Math.sin(i / 60), (i % 400) / 400);
    expect(p.fini).toBe(true);
    expect(p.points.length).toBeLessThanOrEqual(POINTS_MAX * 2);
  });
});
