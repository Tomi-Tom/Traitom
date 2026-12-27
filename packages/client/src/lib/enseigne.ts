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
  [1, 'M319 520 C319 460 276 425 222 425 C166 425 126 468 126 522 C126 578 171 616 222 616 C278 616 319 578 319 520 C319 513 316 504 314 498'],
  [11, 'M592 518 C592 460 549 425 496 425 C440 425 399 468 399 522 C399 578 444 616 496 616 C552 616 592 578 592 518 C592 509 590 500 585 493'],
  [6, 'M251 661 C305 701 417 704 471 657'],
  [0, 'M222 522 L298 381 L453 377 L357 524 L298 381 L357 524 L222 522'],
  [3, 'M496 520 C482 464 464 408 451 352 C446 334 484 323 518 339'],
  [4, 'M263 370 C283 356 314 359 337 368'],
];
const trait = ([joueur, d]: [number, string]): Trait => ({ joueur, tour: 1, points: aplatirChemin(d, 700, 700 / RATIO_FEUILLE) });

/** `joueur` est ici directement le numéro du crayon. */
export const enseigne = (): Trait[] => LETTRES.map(trait);
export const velo = (): Trait[] => VELO.map(trait);
/** Où tombe la goutte de vin, sur la feuille. */
export const POINT_DU_I = { x: 370 / 700, y: 143 / 800 };
