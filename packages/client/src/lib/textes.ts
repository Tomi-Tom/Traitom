/** Les phrases du jeu qui dépendent de la partie. */
import type { VuePartie } from '@traitom/engine';

/** Les espaces insécables du français : jamais un « ? » seul en début de ligne. */
export const typo = (t: string): string => t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

/** « de Tom », « d’Alice ». */
export const de = (nom: string): string => (/^[aeiouhy]/i.test(nom.normalize('NFD')) ? `d’${nom}` : `de ${nom}`);

export const liste = (noms: readonly string[], mot = 'et'): string =>
  noms.length <= 1 ? (noms[0] ?? '') : `${noms.slice(0, -1).join(', ')} ${mot} ${noms.at(-1)!}`;

/** Le plus long morceau d'un mot, en lettres : c'est lui qui décide de la taille. */
export const morceau = (mot: string): number => Math.max(...mot.split(/[ -]/).map((m) => m.length));

/** Un mot ne se coupe jamais au milieu : plus son plus long morceau est long, plus il est écrit petit. */
export const ampleur = (mot: string): 'court' | 'moyen' | 'long' => {
  const bout = morceau(mot);
  return bout > 11 ? 'long' : bout > 8 || mot.length > 13 ? 'moyen' : 'court';
};

export const pluriel = (n: number, mot: string): string => `${n} ${mot}${n > 1 ? 's' : ''}`;

export const nomDe = (v: VuePartie, id: number): string => v.joueurs.find((j) => j.id === id)?.nom ?? '…';
export const nomsDe = (v: VuePartie, ids: readonly number[]): string => liste(ids.map((i) => nomDe(v, i)));

export async function copier(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    return false;
  }
}

/** Partage du téléphone, sinon copie, sinon on montre le texte. */
export async function partager(texte: string, url: string): Promise<'partage' | 'copie' | 'rien'> {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Traitom', text: texte, url });
      return 'partage';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'partage';
    }
  }
  return (await copier(url)) ? 'copie' : 'rien';
}
