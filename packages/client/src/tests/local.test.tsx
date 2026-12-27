/** Un seul appareil : le mot ne se voit que sous le doigt de la bonne personne. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MARGE, OPTIONS_DEPART, attendus, type Partie } from '@traitom/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from '../App.js';
import { EPAISSEUR } from '../lib/crayon.js';

const partie = () => JSON.parse(localStorage.getItem('traitom.partie')!) as Partie;
const nom = (p: Partie, id: number) => p.joueurs.find((j) => j.id === id)!.nom;
const prise = () => document.querySelector<HTMLElement>('.addition-prise')!;
const secrets = (p: Partie) => new RegExp(`(?<!\\p{L})${p.manche.secret.mot}(?!\\p{L})|es le traître`, 'u');

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  sessionStorage.setItem('traitom.ecran', '"local"');
  localStorage.setItem('traitom.convives', JSON.stringify([{ nom: 'Léa', signe: 0 }, { nom: 'Karim', signe: 1 }, { nom: 'Jeanne', signe: 2 }]));
  localStorage.setItem('traitom.options', JSON.stringify({ ...OPTIONS_DEPART, lignes: 1 }));
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 700, bottom: 800, width: 700, height: 800, x: 0, y: 0, toJSON: () => null });
});
afterEach(() => vi.restoreAllMocks());

const distribuer = async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Distribuer les additions' }));
  await waitFor(() => expect(prise()).toBeTruthy(), { timeout: 20_000 });
};
const lire = () => {
  fireEvent.pointerDown(prise(), { button: 0 });
  const texte = document.querySelector('.addition-dedans')!.textContent;
  fireEvent.pointerUp(window);
  return texte;
};

describe('un seul appareil', () => {
  // Rejoué : l'ordre, le traître et le moment de l'appui changent à chaque fois.
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('le secret n’est dans la page que pendant qu’on maintient, et l’addition du traître a la même allure (partie %i)', async () => {
    await distribuer();
    const fermees = new Set<string>();
    for (let i = 0; i < 3; i++) {
      const p = partie();
      const moi = attendus(p)[0]!;
      const traitre = p.manche.imposteurs.includes(moi);
      // L'écran de passage : rien de la personne d'avant, rien de celle qui arrive.
      expect(document.body.textContent).not.toMatch(secrets(p));
      expect(document.querySelector('.addition-dedans')).toBeNull();
      fermees.add(prise().textContent!.replace(nom(p, moi), '…'));
      expect(lire()).toContain(traitre ? 'Tu es le traître' : p.manche.secret.mot);
      if (traitre) expect(document.body.textContent).not.toContain(p.manche.secret.mot);
      expect(document.body.textContent).not.toMatch(secrets(p));
      fireEvent.click(document.querySelector('.mains .bouton.crayon')!);
      // La dernière à lire peut être la première à tracer : on regarde aussi la phase.
      await waitFor(() => expect(`${partie().phase} ${attendus(partie())[0]}`).not.toBe(`distribution ${moi}`));
    }
    expect(fermees.size).toBe(1);
  }, 30_000);

  it.each(['blur', 'resize', 'orientationchange', 'pagehide'])('l’addition se referme sur « %s »', async (evt) => {
    await distribuer();
    fireEvent.pointerDown(prise(), { button: 0 });
    expect(document.querySelector('.addition-dedans')).not.toBeNull();
    act(() => void window.dispatchEvent(new Event(evt)));
    expect(document.querySelector('.addition-dedans')).toBeNull();
  }, 30_000);

  it('page rechargée pendant la lecture : la partie revient, le secret non', async () => {
    await distribuer();
    fireEvent.pointerDown(prise(), { button: 0 });
    const avant = partie();
    cleanup();
    render(<App />);
    expect(prise()).toBeTruthy();
    expect(document.body.textContent).not.toMatch(secrets(avant));
    expect(partie().manche.secret.mot).toBe(avant.manche.secret.mot);
  }, 30_000);

  it('on trace, on refait, on pose ; le vote se passe de main en main sans montrer celui d’avant', async () => {
    await distribuer();
    for (let i = 0; i < 3; i++) {
      lire();
      fireEvent.click(document.querySelector('.mains .bouton.crayon')!);
    }
    const tracer = () => {
      const f = document.querySelector('.feuille-prise')!;
      fireEvent.pointerDown(f, { button: 0, clientX: 100, clientY: 100 });
      fireEvent.pointerMove(f, { clientX: 300, clientY: 300 });
      fireEvent.pointerMove(f, { clientX: 900, clientY: 300 });
      fireEvent.pointerUp(f);
    };
    tracer();
    fireEvent.click(screen.getByRole('button', { name: /Refaire/ }));
    expect(partie().manche.traits).toHaveLength(0);
    for (let i = 0; i < 3; i++) {
      tracer();
      fireEvent.click(screen.getByRole('button', { name: /Poser/ }));
      expect(partie().manche.traits).toHaveLength(i + 1);
    }
    // Sorti de la feuille, le crayon s'arrête avant le bord.
    expect(Math.max(...partie().manche.traits[0]!.points)).toBeCloseTo(1 - MARGE, 3);
    expect(partie().phase).toBe('vote');
    const premier = nom(partie(), attendus(partie())[0]!);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`C’est moi, ${premier}`) }));
    fireEvent.click(screen.getAllByRole('button', { name: /^Désigner/ })[0]!);
    expect(document.querySelectorAll('.saliere')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Valider mon vote/ }));
    // Passage : plus une salière sur la table, plus un choix entouré, plus d'addition.
    expect(screen.getByRole('button', { name: /C’est moi/ })).toBeInTheDocument();
    expect(document.querySelectorAll('.saliere, .choisi, .addition')).toHaveLength(0);
  }, 30_000);
});

it('un trait posé tout au bord garde toute son épaisseur', () => {
  expect(MARGE).toBeGreaterThan((EPAISSEUR * 1.22 * 1.21) / 2);
});
