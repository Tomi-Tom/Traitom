/** Ce que le paquet offre au Worker : le salon, sans rien de Node. */
export * from './protocole.js';
export { Salon, type EtatSalon, type OptionsSalon, type Siege, ABSENCE_MS, PATIENCE_MS } from './salon.js';
export { Garde } from './garde.js';
