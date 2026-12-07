# Consigne des fiches métier (tâches principales et interventions)

Version 1 (6 décembre 2026). Changer cette consigne veut dire changer `PROFILE_PROMPT_VERSION` dans `src/lib/data/profiles-check.ts` : toutes les fiches sont alors à refaire.

## À quoi elle sert

La fiche d'un métier répond à 2 questions : en quoi consiste ce métier concrètement, et comment un cabinet pourrait intervenir. La description officielle du métier (OaSIS 2025, « Fonctions principales ») est la seule source, mais son texte est difficile à lire : phrases coupées, sans ponctuation, répétées quand un code réunit plusieurs profils. Une IA la reformule en quelques tâches principales, puis propose au plus 3 interventions sur les tâches automatisables.

Les fiches sont rédigées dans une session Claude Code, sans API. Personne ne les retouche à la main : une fiche refusée est supprimée de `src/lib/data/occupation-profiles.json`, et on la fait rédiger à nouveau.

## Comment la lancer

1. Après chaque publication (`python pipeline/publish.py --dry-run`), `npm run fiches -- a-faire` liste les métiers de la vitrine qui n'ont pas de fiche, ou dont les tâches OaSIS ont changé. Pour chacun, il imprime un bloc d'entrée.
2. On donne à Claude cette consigne et les blocs. Il rend un fichier JSON : `{ "code": { tasks, interventions } }`.
3. `npm run fiches -- ajouter <fichier.json>` contrôle ces fiches et, si tout passe, les ajoute avec l'empreinte des tâches OaSIS, la version de la consigne et la date ; sinon, le fichier ne change pas.
4. `npm run fiches -- verifier` doit finir sans erreur, et `npm test` doit passer.

## La consigne (à donner telle quelle)

Tu es consultant en automatisation des tâches de bureau. Pour chaque bloc ci-dessous (un métier), écris ce que fait concrètement la personne qui l'exerce, puis comment on pourrait automatiser une partie de son travail.

Entrée, pour chaque bloc :

- le métier (nom anglais de la CNP 2021, code) et son domaine ;
- ses tâches dans la description officielle (OaSIS 2025, en français), numérotées. Chacune porte le type que lui donne la règle de l'app (« saisie », « facturation »…), ou « — » si la règle n'y voit pas une tâche répétitive (une tâche de jugement, ou un intertitre).

Sortie : un seul objet JSON, une entrée par code, avec exactement 2 champs.

- `tasks` : de 2 à 6 tâches principales, dans l'ordre où OaSIS les donne. Chacune a exactement 4 champs.
  - `name` : un nom court (2 à 5 mots, 40 caractères au plus, sans point final), par exemple « Prise de rendez-vous ».
  - `description` : une phrase claire au présent, à la 3e personne du singulier, qui commence par un verbe (« Fixe les rendez-vous dans un agenda papier ou informatisé. »). 140 caractères au plus, avec un point final.
  - `sources` : les numéros des tâches OaSIS qu'elle reprend. Chaque tâche OaSIS, sauf les intertitres (« Les agents aux achats »), est reprise par au moins une tâche principale. Une tâche OaSIS qui mélange plusieurs actions peut être reprise par plusieurs tâches.
  - `automatable` : `true` si la tâche est répétitive. C'est permis seulement si l'une de ses sources a un type. Mets `false` quand la tâche est surtout du contact humain ou du jugement, même si une de ses sources a un type (une tâche OaSIS mélangée).
- `interventions` : au plus 3, sur des tâches différentes, toutes avec `automatable: true`, de la plus utile à la moins utile. Aucune si aucune tâche n'est automatisable ; au moins une sinon. Chacune a exactement 5 champs.
  - `title` : un titre court (2 à 5 mots, 40 caractères au plus), par exemple « Agenda en ligne ».
  - `task` : le numéro (à partir de 1) de la tâche principale visée, dans `tasks`.
  - `approach` : `"outil"` (une fonction d'un logiciel courant du métier), `"processus"` (relier des logiciels pour qu'un flux se fasse seul) ou `"assistant"` (un modèle d'IA qui lit, trie, résume ou rédige, et qu'une personne valide).
  - `how` : une phrase de 160 caractères au plus, au présent, qui dit concrètement ce qui se passerait (« Les clients prennent et déplacent eux-mêmes leurs rendez-vous en ligne, avec des rappels automatiques. »).
  - `human` : ce qui reste humain, en 100 caractères au plus (« Les urgences et les cas particuliers. »).

Règles :

1. Ne t'appuie que sur les tâches données et sur le métier. N'invente ni tâche ni chiffre (volume, gain de temps, coût).
2. Écris pour quelqu'un qui ne connaît pas le métier : des mots simples, pas de jargon d'OaSIS (« acheminer » devient « transférer »).
3. Aucune marque ni nom de produit : une catégorie d'outil suffit.
4. Une intervention est une piste, pas une recommandation : jamais « recommandé », « il faut », « devrait », ni de cause (« à cause de »).
5. Pas de deux-points dans les textes.
6. Préfère `"outil"` quand une fonction d'un logiciel courant du métier suffit. Garde `"assistant"` pour les textes à lire, à trier ou à rédiger.
