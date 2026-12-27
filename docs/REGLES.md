# Les règles de Traitom, telles que codées

De 3 à 12 joueurs. Tout est dans `packages/engine/src/partie.ts`.

1. **L'addition.** Chacun reçoit le même mot, avec son thème. Le traître lit « Tu es le traître » : il sait
   qu'il n'a pas le mot. Il y a toujours strictement moins de traîtres que d'innocents.
2. **Le dessin.** Chacun son tour, une seule ligne, sans lever le crayon. On peut la refaire tant qu'on ne l'a
   pas posée ; posée, elle reste, à la couleur de son auteur. Le traître ne trace jamais la première ligne.
3. **Le vote.** Après deux lignes chacun, on désigne autant de personnes qu'il y a de traîtres, jamais soi-même.
4. **L'égalité.** On revote une fois, entre les personnes à égalité seulement. Encore égalité : elles sont sauvées.
   Avant ce second vote, on ne dit pas si les premiers désignés étaient coupables.
5. **La dernière chance.** Un traître démasqué tente de deviner le mot, un seul essai. Articles, accents, pluriels
   et petites fautes passent. Celui qui mène la table peut compter juste une réponse refusée.
6. **Le bilan.** Le mot, les traîtres, les points, et le dessin qui se rejoue trait par trait avec les prénoms.

| Points | Pour qui |
| --- | --- |
| 1 par traître désigné | chaque innocent, selon son vote |
| 1 de plus | chaque innocent, si aucun traître ne s'en sort |
| 3 | un traître pas démasqué |
| 2 | un traître démasqué qui trouve le mot |

## Les réglages

En ligne, celui qui tient la table les choisit. Le salon relit chaque valeur : l'inconnu redevient la valeur de départ.

| Réglage | Valeurs (en gras, celle de départ) |
| --- | --- |
| Lignes avant le vote | 1, **2**, 3, 4, 5 |
| Traîtres | **1** à 5, ou surprise : le nombre s'apprend au moment de voter |
| Temps par ligne | **libre**, 15, 30 ou 60 s |
| Difficulté | **faciles**, moyens, difficiles, au moins une |
| Thèmes | **ceux du quotidien**, ou ceux qu'on coche |
| Longueur d'une ligne | **libre**, moyenne, courte : le crayon s'use |
| Ordre de passage | **celui de la table**, ou tiré à chaque tour |
| Le traître connaît le thème | **non**, oui |
| Il peut tracer la première ligne | **non**, oui |
| Démasqué, il peut deviner le mot | **oui**, non |
| Les traîtres se connaissent | **non**, oui |
| Vote | **secret**, ou à main levée |
| Si un traître court toujours | **il a gagné**, ou une ligne de plus, une seule fois |
| En cas d'égalité | **on revote**, ou personne |
| Manches | 1, **3**, 5, 8, ou sans fin |

## Les cas à part

- **Le temps est écoulé** : la ligne commencée est posée. Rien de tracé : la personne passe son tour.
- **Quelqu'un part.** On joue sans lui. Si c'est un traître pas encore démasqué, ou s'il reste moins de trois
  personnes, la manche s'arrête sans points.
- **Les mots.** Un mot sorti ne revient pas pendant douze heures. Quand tout est sorti à cette difficulté, on
  pioche dans les autres avant de reprendre.

Longueurs : 14 caractères pour un prénom.
