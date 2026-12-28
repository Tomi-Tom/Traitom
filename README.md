# Traitom

**TBP-015** · Le trait, et le traître. Tout le monde dessine le même mot, une ligne chacun, sauf quelqu'un
qui ne l'a pas. De 3 à 12 joueurs, sur un seul appareil qu'on se passe, ou chacun le sien.
Téléphone, tablette et ordinateur, et on peut mélanger.

- En ligne : https://traitom.tombp.fr
- Statut : en ligne
- Dépôt : https://github.com/Tomi-Tom/Traitom

## Reprendre en 2 minutes

Prendre **Node 24**. `package.json` annonce « 20 ou plus », mais Vitest et Wrangler, dans les versions
verrouillées, demandent au moins 22.19.

```bash
npm install
npm run build          # d'abord : le salon et les vérifications lisent le moteur compilé
npm run dev            # la page seule, http://localhost:5198 : suffit pour un seul appareil
npm run dev:en-ligne   # la page + le salon local sur le port 3015 : pour jouer chacun sur le sien
```

Avant de livrer :

```bash
npm run typecheck      # les quatre paquets
npm test               # moteur, serveur, worker, page
```

Un envoi sur `mobile` ou `pc` lance tout cela chez GitHub, plus des parties entières dans un vrai navigateur :
une ligne de `verifs/plan.txt` par machine, scripts dans `verifs/traitom/`. `local.mjs` joue sur un seul
appareil, `enligne.mjs` ouvre plusieurs appareils mélangés et relit tout ce qu'ils ont reçu, `contenu.mjs`
touche chaque réglage et chaque texte hors partie.

## Où est quoi

```
packages/
  engine/   les règles, les traits et les mots, en TypeScript pur, hasard rejouable
  server/   le salon en ligne : qui est assis, qui voit quoi. Partagé avec le worker
  worker/   le salon en production (Cloudflare Worker + Durable Object)
  client/   la page (React, Vite)
docs/       les règles
scripts/    la fabrique des mots
vendor/     copie figée du paquet commun @tombp/arcade
```

À ouvrir en premier :

- **Règles** : `packages/engine/src/partie.ts` ; **traits** : `trait.ts` ; **comparer deux mots** : `texte.ts`
- **Mots** : `scripts/mots-niveaux.mjs`, les trois listes triées à la main
- **La table**, la même dans les deux modes : `packages/client/src/composants/Table.tsx`, `Convives.tsx`,
  `Addition.tsx` (le secret qu'on maintient)
- **La feuille** : `composants/Feuille.tsx` (la main, le direct, le film) et `lib/crayon.ts` (le grain du crayon gras)
- **Un seul appareil** : `ecrans/JeuLocal.tsx`, `lib/memoire.ts`
- **En ligne, côté page** : `en-ligne/EnLigne.tsx`, `canal.ts` ; **côté serveur** : `packages/server/src/salon.ts`,
  `protocole.ts` (messages)
- **Styles** : `styles.css` (nappe, boutons, écrans hors partie), `table.css` (la table)

## Comment ça marche

**Le moteur** est le même dans les deux modes : `jouer(partie, joueur, action)` rend une nouvelle partie,
ou lève une `ErreurTraitom` avec un message prêt à afficher. La page affiche selon `partie.phase` :
`distribution`, `dessin`, `vote`, `chance`, `bilan`, `fin`.

**Un trait** est une suite de points de 0 à 1 sur une feuille de 7 sur 8, la même sur tous les écrans.
Le crayon s'arrête un peu avant le bord : aucun trait n'est rogné, à l'écran comme sur l'image gardée.

**Un seul appareil.** Aucun serveur. La partie est rangée dans le navigateur (`traitom.partie`) après chaque
geste et reprend après un rechargement. Le mot n'est dans la page que pendant qu'on **maintient** son
addition (`lib/maintien.ts`) : doigt levé, appareil tourné ou application quittée, elle se referme.

**En ligne.** Un code de quatre lettres, ou un lien `?salon=CODE`.

1. L'appareil envoie une intention par WebSocket, une connexion qui reste ouverte.
2. **Le salon décide**, avec le moteur, et enregistre son état.
3. Chacun reçoit sa propre vue : jamais le mot au traître, jamais le traître aux autres, jamais les votes
   avant la fin. Les traits passent à part, par petits bouts, pour qu'on les voie se tracer.

Un jeton (`traitom.salon`) rend la place au retour. Après 20 s d'absence, l'hôte peut continuer sans la personne.

## L'univers et les écrans

La nappe : midi au bistrot, carreaux jaunes, papier blanc, crayons gras. Un joueur, c'est une couleur **et** un
signe (tomate, sardine, olive). L'addition porte le mot, la salière sert à voter, la tache de vin désigne le
traître. Polices Shantell Sans et Bricolage Grotesque, livrées avec le jeu ; sons fabriqués par la page.

`lib/ecran.ts` pose `data-forme` sur la page : `poche` (téléphone et tablette debout), `couche` (téléphone
couché), `table` (ordinateur, tablette couchée : tout le monde est assis autour de la feuille).

- **La feuille ne bouge pas.** Sur téléphone, sa hauteur est calculée pour l'étape la plus gourmande (le vote)
  et reste la même du premier trait au bilan. S'il manque de la place, c'est le bas qui défile.
- **Le doigt.** La mine dépasse de 42 px au-dessus du doigt, et le rejoint en bas de la feuille. Réglable dans la pause.
- **Le clavier.** Entrée valide, Z refait la ligne, M maintenue lit l'addition, Échap ferme.

## Les mots

`npm run mots` relit la réserve d'Undertom (rangé à côté) et n'en garde que les mots des trois listes de
`scripts/mots-niveaux.mjs` : 2 763 mots, 631 faciles, 1 106 moyens, 1 026 difficiles. Règle du tri : un mot
entre s'il se devine en dix à vingt lignes tracées par plusieurs mains. Ni personne, ni marque, ni idée, ni
mot qui aurait besoin d'une parenthèse. Au départ, seuls les mots faciles du quotidien sont dans le chapeau.

## Mise en ligne

En ligne depuis le 28 décembre 2026 :

- **La page** : projet Vercel `traitom`, publiée à la main avec `vercel deploy --prod` tant que Vercel n'est pas relié au dépôt. `VITE_CHANNEL_URL` est posée dans `vercel.json`.
- **Le serveur** : le Worker `traitom-salon`, à la main, avec `npm run worker:deploy`
  (après `npx wrangler login` une fois).

Variables (noms seulement) : `VITE_CHANNEL_URL` (adresse du serveur), `ORIGINES` (sites admis, dans
`packages/worker/wrangler.jsonc`), `PORT` et `HOST` (salon local).

## Pièges connus

- Un changement du moteur ou de `packages/server` demande de republier **aussi** le worker.
- Si l'adresse du site change, mettre à jour `ORIGINES` et redéployer le worker, sinon il refuse la page.
- **Tout ce qui part vers un joueur passe par `vuePour`** (`packages/engine/src/partie.ts`) : c'est le seul filtre.
- `packages/engine/src/mots-donnees.ts` est fabriqué : corriger les listes, puis relancer `npm run mots`.
- Changer une fiche au hub ne change rien ici tant que l'archive de `vendor/` n'est pas remplacée.

## Documentation

- [docs/REGLES.md](docs/REGLES.md) : les règles telles que codées, et les réglages
