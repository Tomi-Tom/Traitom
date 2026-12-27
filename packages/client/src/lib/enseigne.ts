/**
 * L'enseigne : le nom du jeu écrit comme on y joue, une ligne par personne. Il manque le
 * point du i : on ne peut pas le faire sans lever le crayon, c'est une goutte de vin.
 * Dessous, un vélo à six mains, et quelqu'un qui n'avait pas le mot a dessiné un sourire.
 */
import { RATIO_FEUILLE, type Trait } from '@traitom/engine';

import { aplatirChemin } from './crayon.js';

const LETTRES: [number, string][] = [
  [0, 'M46 126 C93 106 148 102 200 110 C174 92 130 96 122 124 C116 164 118 219 112 268'],
  [1, 'M170 176 C178 204 178 236 176 266 C176 219 190 182 230 184'],
  [2, 'M316 194 C286 164 242 190 244 230 C246 270 294 274 310 230 C316 210 318 196 318 184 C314 216 316 254 336 264'],
  [9, 'M370 186 C366 212 366 242 376 264'],
  [4, 'M392 182 C414 174 442 170 460 172 C452 144 430 116 422 126 C414 169 408 219 416 250 C424 270 448 266 460 248'],
  [3, 'M522 182 C482 180 470 260 516 268 C564 270 568 186 520 182 C514 182 510 186 508 192'],
  [5, 'M586 184 C590 214 590 240 588 266 C590 218 604 184 620 188 C636 192 632 234 632 264 C634 218 646 184 662 190 C678 196 672 238 682 264'],
];
const VELO: [number, string][] = [
  [1, 'M322 590 C322 536 284 505 236 505 C186 505 150 544 150 592 C150 642 190 676 236 676 C286 676 322 642 322 590 C322 584 320 576 318 570'],
  [11, 'M566 588 C566 536 528 505 480 505 C430 505 394 544 394 592 C394 642 434 676 480 676 C530 676 566 642 566 588 C566 580 564 572 560 566'],
  [6, 'M262 716 C310 752 410 754 458 712'],
  [0, 'M236 592 L304 466 L442 462 L356 594 L304 466 M356 594 L236 592'],
  [3, 'M480 590 C468 540 452 490 440 440 C436 424 470 414 500 428'],
  [4, 'M272 456 C290 444 318 446 338 454'],
];
const trait = ([joueur, d]: [number, string]): Trait => ({ joueur, tour: 1, points: aplatirChemin(d.replace('M356 594', 'L356 594'), 700, 700 / RATIO_FEUILLE) });

/** `joueur` est ici directement le numéro du crayon. */
export const enseigne = (): Trait[] => LETTRES.map(trait);
export const velo = (): Trait[] => VELO.map(trait);
/** Où tombe la goutte de vin, sur la feuille. */
export const POINT_DU_I = { x: 370 / 700, y: 143 / 800 };
