# Consigne des propositions IA de la page Tâches

Version 1 (5 décembre 2026). Changer cette consigne veut dire changer `PROMPT_VERSION` dans `src/lib/data/proposals.ts` : toutes les propositions sont alors à refaire.

## À quoi elle sert

La page Tâches classe les tâches répétitives encore demandées. Pour les métiers qui ressortent dans une tâche (les 5 qui pèsent le plus, et ceux dont la part des offres monte), une IA rédige une proposition : quel type de solution, pour quelle application métier, et ce qui reste humain.

Les propositions sont rédigées dans une session Claude Code, sans API. Personne ne les retouche à la main : une proposition refusée est supprimée de `src/lib/data/task-proposals.json`, et on la fait rédiger à nouveau.

## Comment la lancer

1. Après chaque publication (`python pipeline/publish.py --dry-run`, puis `python pipeline/publish.py`), `npm run propositions -- a-faire` classe les tâches d'après la publication (`data/publish`, comme la page Tâches d'après Supabase) et liste les couples tâche × métier retenus qui n'ont pas de proposition, ou dont les tâches OaSIS ont changé. Pour chacun, il imprime un bloc d'entrée.
2. On donne à Claude cette consigne et les blocs. Il rend un fichier JSON : `{ "type:code": { approach, application, proposal, automatable, human } }`.
3. `npm run propositions -- ajouter <fichier.json>` contrôle ces propositions et, si tout passe, les ajoute avec l'empreinte des tâches, la version de la consigne et la date ; sinon, le fichier ne change pas.
4. `npm run propositions -- verifier` doit finir sans erreur, et `npm test` doit passer.

## La consigne (à donner telle quelle)

Tu es consultant en automatisation des tâches de bureau. Pour chaque bloc ci-dessous (un métier et un type de tâche), propose une piste concrète pour automatiser ces tâches.

Entrée, pour chaque bloc :

- la clé (`type:code`) ;
- le métier (nom anglais de la CNP 2021, code) et son domaine ;
- le type de tâche ;
- les tâches de ce type dans la description officielle du métier (OaSIS 2025, en français), citées telles quelles.

Sortie : un seul objet JSON, une entrée par clé, avec exactement ces 5 champs.

- `approach` : le type de solution.
  - `"outil"` : une fonction d'un logiciel que l'employeur a probablement déjà, ou d'un logiciel courant du métier (logiciel comptable, logiciel de paie, gestion des stocks, dossier patient électronique…).
  - `"processus"` : relier des logiciels pour qu'un flux se fasse seul (un formulaire en ligne qui alimente une base, puis envoie une confirmation…).
  - `"assistant"` : un modèle d'IA qui lit, trie, résume ou rédige, et qu'une personne valide.
- `application` : l'application métier visée. C'est une catégorie de 2 à 5 mots, sans marque (par exemple « Logiciel comptable », « Agenda de prise de rendez-vous », « Gestion électronique des documents »). 40 caractères au plus.
- `proposal` : une phrase de 200 caractères au plus. Elle commence par un verbe à l'infinitif et dit ce que la solution ferait, à partir des tâches données et seulement d'elles.
- `automatable` : `"grande_partie"` si l'essentiel du volume peut se faire sans intervention une fois la solution en place ; `"partie"` si une part importante demande un jugement, un contact humain ou un contrôle.
- `human` : ce qui reste humain, en 120 caractères au plus.

Règles :

1. Ne t'appuie que sur les tâches données et sur le métier. N'invente aucun chiffre (volume, gain de temps, coût).
2. Aucune marque ni nom de produit : une catégorie d'outil suffit.
3. C'est une piste à explorer, pas une recommandation : jamais « recommandé », « il faut », « devrait », ni de cause (« à cause de »).
4. Pas de deux-points dans les textes. Des phrases simples, qu'un consultant comprend en 10 secondes.
5. Préfère `"outil"` quand une fonction d'un logiciel courant du métier suffit. Garde `"assistant"` pour les textes à lire ou à rédiger.
6. Si les tâches demandent surtout du contact humain ou du jugement, dis-le avec `"partie"` et un `human` précis.
