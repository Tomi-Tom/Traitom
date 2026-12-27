/** Démarrage du salon local : `PORT` (3015 par défaut, TBP-015). */

import { creerServeur } from './noeud.js';

const PORT = Number(process.env.PORT ?? 3015);
const HOTE = process.env.HOST ?? '0.0.0.0';

const { http } = creerServeur();
http.listen(PORT, HOTE, () => {
  console.log(`Le salon de Traitom écoute sur ws://localhost:${String(PORT)}/ws`);
});
