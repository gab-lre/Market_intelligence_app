# Consigne des fiches métier (tâches principales et interventions)

Version 2 (6 décembre 2026 ; la version 1 reprenait toutes les tâches, de jugement comprises). Changer cette consigne veut dire changer `PROFILE_PROMPT_VERSION` dans `src/lib/data/profiles-check.ts` : toutes les fiches sont alors à refaire.

## À quoi elle sert

La fiche d'un métier répond à 2 questions : quelles tâches de ce métier sont automatisables, concrètement, et comment un cabinet pourrait intervenir. La description officielle du métier (OaSIS 2025, « Fonctions principales ») est la seule source, mais son texte est difficile à lire : phrases coupées, sans ponctuation, répétées quand un code réunit plusieurs profils. Une IA en tire les seules tâches répétitives, les explique, puis propose au plus 3 interventions sur ces tâches.

Les fiches sont rédigées dans une session Claude Code, sans API. Personne ne les retouche à la main : une fiche refusée est supprimée de `src/lib/data/occupation-profiles.json`, et on la fait rédiger à nouveau.

## Comment la lancer

1. Après chaque publication (`python pipeline/publish.py --dry-run`), `npm run fiches -- a-faire` liste les métiers de la vitrine qui n'ont pas de fiche, ou dont les tâches OaSIS ont changé. Pour chacun, il imprime un bloc d'entrée.
2. On donne à Claude cette consigne et les blocs. Il rend un fichier JSON : `{ "code": { tasks, interventions } }`.
3. `npm run fiches -- ajouter <fichier.json>` contrôle ces fiches et, si tout passe, les ajoute avec l'empreinte des tâches OaSIS, la version de la consigne et la date ; sinon, le fichier ne change pas.
4. `npm run fiches -- verifier` doit finir sans erreur, et `npm test` doit passer.

## La consigne (à donner telle quelle)

Tu es consultant en automatisation des tâches de bureau. Pour chaque bloc ci-dessous (un métier), décris les tâches répétitives de la personne qui l'exerce, puis comment on pourrait en automatiser une partie.

Entrée, pour chaque bloc :

- le métier (nom anglais de la CNP 2021, code) et son domaine ;
- ses tâches dans la description officielle (OaSIS 2025, en français), numérotées. Chacune porte le type que lui donne la règle de l'app (« Saisie et enregistrement », « Facturation, paie et paiements »…), ou « — » si la règle n'y voit pas une tâche répétitive (une tâche de jugement, ou un intertitre).

Sortie : un seul objet JSON, une entrée par code, avec exactement 2 champs.

- `tasks` : de 0 à 5 tâches automatisables, et seulement elles. Pars des tâches OaSIS typées. Laisse de côté une tâche typée qui est surtout du contact humain ou du jugement, et une partie de jugement d'une tâche mélangée. Aucune tâche si aucune tâche OaSIS n'a de type. Chacune a exactement 3 champs.
  - `name` : un nom d'action, toujours sur le même modèle, action + objet, sous forme de nom (« Prise des rendez-vous », « Saisie des commandes », « Préparation des factures »). 45 caractères au plus, sans point final. Le type est ajouté par l'app : ne le répète pas.
  - `description` : 1 ou 2 phrases au présent, à la 3e personne du singulier, qui commencent par un verbe. Elles disent concrètement ce que la personne fait, avec les détails d'OaSIS (quels documents, quels outils, pour qui), et ce qui se répète. 200 caractères au plus, avec un point final.
  - `sources` : les numéros des tâches OaSIS qu'elle reprend, dont au moins une avec un type. Une tâche OaSIS qui mélange plusieurs actions peut être reprise par plusieurs tâches.
- `interventions` : au plus 3, sur des tâches différentes, de la plus utile à la moins utile. Aucune s'il n'y a aucune tâche ; au moins une sinon. Chacune a exactement 5 champs.
  - `title` : un titre court (2 à 5 mots, 40 caractères au plus), par exemple « Agenda en ligne ».
  - `task` : le numéro (à partir de 1) de la tâche visée, dans `tasks`.
  - `approach` : `"outil"` (une fonction d'un logiciel courant du métier), `"processus"` (relier des logiciels pour qu'un flux se fasse seul) ou `"assistant"` (un modèle d'IA qui lit, trie, résume ou rédige, et qu'une personne valide).
  - `how` : une phrase de 160 caractères au plus, au présent, qui dit concrètement ce qui se passerait (« Les clients prennent et déplacent eux-mêmes leurs rendez-vous en ligne, avec des rappels automatiques. »).
  - `human` : ce qui reste humain, en 100 caractères au plus (« Les urgences et les cas particuliers. »).

Règles :

1. Ne t'appuie que sur les tâches données et sur le métier. N'invente ni tâche ni chiffre (volume, gain de temps, coût).
2. Écris pour quelqu'un qui ne connaît pas le métier : des mots simples, pas de jargon d'OaSIS (« acheminer » devient « transférer »).
3. Aucune marque ni nom de produit : une catégorie d'outil suffit.
4. Une intervention est une piste, pas une recommandation : jamais « recommandé », « il faut », « devrait », ni de cause (« à cause de »).
5. Pas de deux-points dans les textes.
6. Préfère `"outil"` quand une fonction d'un logiciel courant du métier suffit. Garde `"assistant"` pour les textes à lire, à trier ou à rédiger, toujours relus par une personne.
7. N'annonce aucun bénéfice qu'OaSIS ne dit pas (« ce qui libère… », « plus rapide »).
