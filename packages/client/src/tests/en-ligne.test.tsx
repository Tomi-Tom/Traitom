/** Chacun le sien : le fil qui se rouvre, et une page branchée sur un vrai salon. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { OPTIONS_DEPART } from '@traitom/engine';
import type { MessageServeur } from '@traitom/server/protocole';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CanalSalon, type EtatCanal } from '../en-ligne/canal.js';
import { EnLigne } from '../en-ligne/EnLigne.js';
import { lirePlace } from '../en-ligne/memoire.js';
import { TraitVif } from '../lib/vif.js';
import { FauxWS, brancher, dernier } from './faux-salon.js';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  FauxWS.tous = [];
  FauxWS.surOuverture = null;
  vi.stubGlobal('WebSocket', FauxWS);
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('le fil', () => {
  const ouvrir = (demande: ConstructorParameters<typeof CanalSalon>[1]) => {
    const vu: { etat: EtatCanal | null } = { etat: null };
    return { canal: new CanalSalon('ws://salon/ws', demande, (e) => (vu.etat = e), new TraitVif()), vu };
  };

  it('ouvre une table, garde la place, et revient avec le jeton après une coupure', () => {
    const { canal } = ouvrir({ creer: true, nom: 'Léa' });
    expect(dernier().url).toBe('ws://salon/ws?creer=1');
    dernier().ouvrir();
    expect(dernier().envoyes[0]).toMatchObject({ t: 'entrer', nom: 'Léa' });
    dernier().recevoir({ t: 'bienvenue', code: 'KZQB', jeton: 'secret' });
    expect(lirePlace()).toEqual({ code: 'KZQB', jeton: 'secret' });
    dernier().close();
    vi.advanceTimersByTime(600);
    expect(dernier().url).toBe('ws://salon/ws?code=KZQB');
    dernier().ouvrir();
    expect(dernier().envoyes[0]).toMatchObject({ t: 'entrer', jeton: 'secret' });
    canal.arreter();
  });

  it('une ligne morte qui se croit ouverte est rouverte', () => {
    const { canal } = ouvrir({ creer: true, nom: 'Léa' });
    dernier().ouvrir();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(dernier().envoyes.at(-1)).toEqual({ t: 'ping' });
    vi.advanceTimersByTime(7000);
    expect(FauxWS.tous).toHaveLength(2);
    canal.arreter();
  });

  it('une table inconnue arrête les tentatives et oublie la place', () => {
    localStorage.setItem('traitom.salon', JSON.stringify({ code: 'ZZZZ', jeton: 'x' }));
    const { vu } = ouvrir({ creer: false, code: 'ZZZZ', jeton: 'x' });
    dernier().ouvrir();
    dernier().recevoir({ t: 'erreur', code: 'salon-inconnu', message: 'Aucune table.' });
    vi.advanceTimersByTime(20_000);
    expect(FauxWS.tous).toHaveLength(1);
    expect(vu.etat?.fin?.message).toBe('Aucune table.');
    expect(lirePlace()).toBeNull();
  });
});

describe('une page sur un vrai salon', () => {
  const passer = (ms = 100) => act(() => vi.advanceTimersByTimeAsync(ms));

  it('le mot n’est lisible que sous le doigt, et rien de ce qui arrive ne désigne le traître', async () => {
    localStorage.setItem('traitom.options', JSON.stringify({ ...OPTIONS_DEPART, lignes: 1 }));
    const salon = brancher();
    const autres = ['Karim', 'Jeanne'].map((nom, i) => {
      const recus: MessageServeur[] = [];
      return { nom, cx: `autre${i}`, recus };
    });
    render(<EnLigne entree={{ nom: 'Léa', code: null }} surAccueil={() => undefined} surLocal={() => undefined} adresse="ws://salon/ws" />);
    await passer();
    for (const a of autres) {
      salon.connecter(a.cx, (m) => a.recus.push(structuredClone(m)));
      act(() => salon.recevoir(a.cx, { t: 'entrer', nom: a.nom }));
    }
    await passer();
    expect(document.body.textContent).toContain('Karim');
    fireEvent.click(screen.getByRole('button', { name: /Distribuer les additions/ }));
    await passer();

    const vue = (l: MessageServeur[]) => l.filter((m) => m.t === 'etat').at(-1)!.vue.partie!;
    const miens = () => dernier().recus.map((m) => JSON.parse(m) as MessageServeur);
    const tous = [vue(miens()), ...autres.map((a) => vue(a.recus))];
    const traitres = tous.filter((v) => v.moi!.traitre);
    const mot = tous.find((v) => !v.moi!.traitre)!.moi!.mot!;
    expect(traitres).toHaveLength(1);
    // Le traître n'a le mot nulle part ; les autres n'ont de lui aucune trace.
    for (const v of tous) {
      const brut = JSON.stringify(v);
      if (v.moi!.traitre) expect(brut).not.toContain(`"${mot}"`);
      expect(brut).not.toMatch(/"(imposteurs|secret)":[[{]/);
      expect(v.demasques).toEqual([]);
      expect(JSON.stringify(v.joueurs)).not.toMatch(/tra[iî]tre|imposteur/);
    }

    expect(document.body.textContent).not.toMatch(new RegExp(`${mot}|es le traître`));
    const prise = document.querySelector('.addition-prise')!;
    fireEvent.pointerDown(prise, { button: 0 });
    expect(document.querySelector('.addition-dedans')!.textContent).toContain(tous[0]!.moi!.traitre ? 'Tu es le traître' : mot);
    fireEvent.pointerUp(window);
    expect(document.body.textContent).not.toMatch(new RegExp(`${mot}|es le traître`));
    // Rien de secret n'est rangé dans l'appareil.
    expect(JSON.stringify({ ...localStorage })).not.toContain(mot);
  });
});
