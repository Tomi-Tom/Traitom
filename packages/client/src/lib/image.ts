/** Le dessin à garder : la feuille, le mot, et qui a tracé quoi. */
import { RATIO_FEUILLE, aplatir, type VuePartie } from '@traitom/engine';

import { poserTrait } from './crayon.js';
import { imageSigne, signe } from './signes.js';

const L = 1400;

const charger = (url: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = url;
  });

export async function dessinEnImage(vue: VuePartie): Promise<Blob | null> {
  const haut = Math.round(L / RATIO_FEUILLE);
  const joueurs = vue.joueurs.filter((j) => vue.traits.some((t) => t.joueur === j.id));
  const parLigne = 3;
  const pied = 190 + Math.ceil(joueurs.length / parLigne) * 78;
  const toile = document.createElement('canvas');
  toile.width = L;
  toile.height = haut + pied;
  const ctx = toile.getContext('2d');
  const passage = document.createElement('canvas');
  passage.width = L;
  passage.height = haut;
  const pc = passage.getContext('2d');
  if (!ctx || !pc) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, toile.width, toile.height);
  for (const t of vue.traits) poserTrait(ctx, pc, t.points, signe(vue.joueurs.find((j) => j.id === t.joueur)?.signe ?? 0).couleur, L);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(0, haut, L, pied);
  await document.fonts?.load('700 80px "Shantell Sans Variable"').catch(() => undefined);
  ctx.fillStyle = '#1c2340';
  ctx.textBaseline = 'middle';
  let taille = 84;
  do ctx.font = `700 ${(taille -= 4)}px "Shantell Sans Variable", sans-serif`;
  while (ctx.measureText(vue.bilan?.mot ?? '').width > L - 420 && taille > 30);
  ctx.fillText(vue.bilan?.mot ?? 'Traitom', 60, haut + 86);
  ctx.font = '600 38px "Shantell Sans Variable", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Traitom', L - 60, haut + 88);
  ctx.textAlign = 'left';
  for (const [i, j] of joueurs.entries()) {
    const x = 60 + (i % parLigne) * ((L - 120) / parLigne);
    const y = haut + 200 + Math.floor(i / parLigne) * 78;
    const url = imageSigne(j.signe);
    const im = url && (await charger(url));
    if (im) ctx.drawImage(im, x, y - 34, 68, 68);
    ctx.fillStyle = '#1c2340';
    const traitre = vue.bilan?.imposteurs.includes(j.id);
    ctx.fillText(traitre ? `${j.nom}, traître` : j.nom, x + 82, y + 2, (L - 120) / parLigne - 96);
  }
  return new Promise((ok) => toile.toBlob(ok, 'image/png'));
}

/** Partage sur téléphone, téléchargement ailleurs. Rend la phrase à afficher. */
export async function enregistrerDessin(vue: VuePartie): Promise<string> {
  const blob = await dessinEnImage(vue);
  if (!blob) return 'Ce navigateur ne sait pas fabriquer l’image.';
  const nom = `traitom-${aplatir(vue.bilan?.mot ?? 'dessin').replace(/ /g, '-')}.png`;
  const fichier = new File([blob], nom, { type: 'image/png' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: 'Traitom' });
      return 'Image partagée.';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return '';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'Image enregistrée dans tes téléchargements.';
}
