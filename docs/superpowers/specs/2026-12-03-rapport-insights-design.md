# Rapport « insights » — document de conception

> Après validation, ce document sera copié dans
> `docs/superpowers/specs/2026-12-03-rapport-insights-design.md` (commité), puis on passe au plan
> d'implémentation (skill writing-plans). Aucun code avant.

## 1. Intention et pourquoi

Gabriel veut un **rapport de conclusions** tiré des données du MVP Guichet-Emplois, de la qualité de
ce qu'un grand cabinet de conseil en tirerait : court, direct, compréhensible par un non-technicien.
Il **évite au lecteur de tirer les conclusions lui-même** : il lui dit clairement ce que montrent les
données.

- **Deux lecteurs à égalité** : un **recruteur** et un **consultant**. « Recruteur » au double sens
  (choix de Gabriel) : un professionnel du recrutement qui doit le trouver utile, et donc aussi la
  personne qui évalue Gabriel (portfolio, entrevue) et qui doit en sortir convaincue.
- **Pourquoi** : c'est une pièce de portfolio. Les recrutements visés sont à court terme (6 mois au
  plus).
- **Règle de ton (Gabriel)** : le rapport donne l'information, clairement et explicitement, avec des
  clés utiles pour le métier du lecteur, **sans jamais lui dire quoi faire ni conclure pour son
  métier**. Pas de « faites… », pas de « nous recommandons… ».
- **Le tableau de bord ne change pas.**

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Lu en 5 minutes (environ 3 pages A4) ; l'essentiel en 30 secondes.
- Chaque chiffre vient d'une requête SQL, figé dans un fichier d'édition, et chaque affirmation du
  texte est vérifiée par un test.
- Lisible à l'écran (page de l'app) et imprimable proprement en PDF.

**Non-objectifs**
- Pas de mise à jour automatique en direct : c'est une **édition datée et figée** (« Édition de
  décembre 2026, données jusqu'à octobre 2026 »). La 2ᵉ édition se fait en relançant le script et en
  relisant le texte.
- Pas de nouvelle analyse statistique : on réutilise les résultats déjà calculés et vérifiés
  (étapes 5, 11a et 11b), plus quelques agrégats par famille pour les Repères.
- Pas de texte rédigé par une IA.

**Anti-objectifs** (le rapport échoue même s'il fonctionne techniquement si…)
- Il affirme une cause (« à cause de l'IA ») ou une pénurie : les données mesurent la **part des
  offres**, pas les candidats ni les causes. On écrit « associé à », jamais « causé par ».
- Il donne une consigne au lecteur.
- Un chiffre du texte contredit le fichier d'édition, ou une affirmation (« 8 familles sur 8 »)
  n'est plus vraie.
- Il est long, jargonneux, ou il ressemble à une page Méthode.

## 3. Contraintes (du projet)

- Règle d'architecture : les pages ne lisent que via `src/lib/data` ; aucun calcul de KPI dans
  `src/app` ni `src/components`.
- Pas de nouvelle dépendance (Next.js 16, React 19, Tailwind 4, Recharts déjà là ; Python + DuckDB
  seulement).
- Mode MVP : la page n'existe qu'avec `NEXT_PUBLIC_MVP_MODE=1` (404 sinon, comme `/occupations`).
- Mise en page des pages du MVP : `PageHeader`, `CardTitle`, cartes `rounded-[24px] p-6`, `gap-2`.
- CI sans secret ni données : les tests Python utilisent une petite base de test (comme
  `pipeline/tests/test_families.py`), les tests JS lisent le fichier d'édition commité.
- Le fichier d'édition ne contient que des agrégats (déjà publics dans Supabase ou du même niveau) :
  il peut être commité, contrairement à `data/`.
- Code et commentaires en français, PR de moins de 400 lignes, Gabriel doit pouvoir expliquer chaque
  étape en entrevue.

## 4. Approches envisagées

| | Approche | Pour | Contre |
|---|---|---|---|
| **A (choisie)** | Page `/rapport` de l'app ; chiffres produits par un script Python (DuckDB) dans un fichier d'édition ; texte rédigé qui lit ces chiffres ; tests qui vérifient chaque affirmation ; mise en forme pour l'impression | Chaque chiffre traçable jusqu'au SQL ; le texte ne peut pas mentir ; 2ᵉ édition = relancer le script | La plus longue (2 PR) |
| B | Même page, chiffres écrits à la main | Rapide, 1 PR | Une faute de frappe passe ; rien ne relie le texte aux données |
| C | Document hors app (Claude Doc, Canva comme `Rapport_example.pdf`) | Aucun code, très soigné | Séparé de l'app, recopié à la main, ne montre pas le pipeline |

Écartées d'emblée : un rapport rédigé par une IA (risque d'affirmer trop ou de conseiller) et des
chiffres lus en direct dans Supabase (Gabriel a choisi une édition figée : la tendance d'ensemble est
une pente régulière depuis novembre 2025 et ne s'inversera pas en quelques mois).

**Gabriel a choisi A.**

## 5. Ce qui est décidé

### 5.1 Contenu (validé par Gabriel : « version courte »)

```
TITRE        Les employeurs canadiens recrutent moins pour les tâches
             de bureau automatisables
             Édition déc. 2026 · offres du Guichet-Emplois, janv. 2023 → oct. 2026

L'ESSENTIEL  5 lignes, un chiffre chacune.

5 INSIGHTS   Chacun : titre-phrase · chiffre clé · « Concrètement » (le chiffre
             traduit en mots, ex. « pour 10 offres de ces métiers en 2025,
             7 aujourd'hui ») · 1 petit graphique si utile · « Limite » en 1 ligne.

REPÈRES      Infos factuelles utiles au métier du lecteur, sans consigne.

CE QUE CES DONNÉES NE DISENT PAS   4 lignes + lien vers /methodology.
```

**Les 5 insights** (brouillon de fond ; la rédaction exacte sera validée par Gabriel pendant la
construction, comme le gabarit des familles). Chiffres de l'édition d'octobre 2026 :

1. **Le recul est réel** : la part des offres des métiers de bureau automatisables passe de 16,1 % à
   14,2 % (janvier à octobre, 2023 → 2026 ; −11,7 %), pendant que celle du groupe témoin passe de
   43,5 % à 46,6 % (+7,2 %). « Concrètement » : environ 1 offre sur 6 en 2023, 1 sur 7 en 2026.
   Source : `control_group_shares` / `mi_group_shares_yearly` (variante principale).
2. **Il s'accélère depuis fin 2025** *(reformulé après relecture des données ; décision de Claude)* :
   dans l'ensemble des offres, la part recule presque chaque mois depuis le point haut de
   novembre 2025 (17,9 % → 12,9 % en septembre 2026). Elle est plus basse dans les 2 flux qu'au début
   de 2025 : offres directes de 12,9 % à 7,7 % (en dents de scie), sites partenaires de 20,5 % à
   16,3 % (baisse régulière depuis novembre 2025). On n'écrit **pas** « une pente régulière dans les
   2 flux », ce que les offres directes ne montrent pas. « Limite » : une partie de la baisse du total
   est mécanique (la part des sites partenaires, où ces métiers pèsent 2 fois plus, est passée de
   73 % à 61 %) ; octobre 2026 est signalé (lot « inside sales representative »). Le test compare des
   **niveaux** (moyenne des 3 derniers mois sans octobre 2026 < moyenne des 3 premiers mois de 2025,
   dans chaque flux ; et point haut du total en novembre 2025 ou avant), jamais une baisse stricte
   mois par mois. Source : `control_group_monthly` (commence en janvier 2025).
3. **Il est large** : 8 familles sur 8 reculent (de −14 % à −32 %), 40 métiers sur 48 classés ; le
   soutien administratif pèse le quart des offres de la vitrine. Source : `task_families`,
   `occupation_scores`.
4. **Quelques métiers résistent** : 8 sur 48 sont en hausse ; *Software developers and programmers*
   (+18 %, 2 000 offres) est le seul de gros volume. Les autres hausses reposent sur de petits
   volumes (à dire). Source : `occupation_scores`.
5. **Le lien avec l'automatisabilité est réel mais modeste** : +10 points de centile ≈ −1,6 % sur le
   ratio de Dynamique (t = −2,21) ; hors catégorie 1 (affaires, finance, administration), −0,5 %
   (non significatif). Il peut aussi refléter un ralentissement propre à ces secteurs. Source :
   `dose_effect`.

Les salaires affichés (médiane de la variation dans la vitrine : +3,3 %) vont dans les **Repères**,
avec la limite « inséparable de l'inflation, ne pas lire comme une pénurie ».

**Groupes nommés** *(décision de Claude)* : les insights ne portent pas tous sur le même groupe
(1-2 : les 88 métiers du groupe automatisable et le groupe témoin ; 3-4 et Repères : les 50 métiers
de la vitrine, dont 48 classés ; 5 : les 296 métiers notés). On ne recalcule rien : chaque ligne
nomme son groupe en mots simples (« les métiers de bureau les plus automatisables », « les 50 métiers
suivis », « l'ensemble des métiers notés »), et une note en bas renvoie à /methodology pour leur
définition.

**Repères** : un tableau compact par famille (8 lignes) : offres sur 12 mois, évolution sur 1 an,
les 3 provinces qui concentrent le plus d'offres, les intitulés de poste les plus fréquents,
le salaire horaire médian affiché. Utile au recruteur (où, sous quel nom, à quel salaire) comme au
consultant (quelles familles de tâches, quel poids).

**Ce que ces données ne disent pas** : la cause (aucune période avant ChatGPT) ; le nombre de
candidats ni une pénurie ; l'effet de l'inflation sur les salaires ; la taille ou le nom des
employeurs. Plus le biais lié aux travailleurs étrangers temporaires (règles modifiées en 2024).

**Cas documentés** : signalés par un astérisque là où ils apparaissent (Financial advisors −63 % et
Pharmacy technicians −53 %, pics d'octobre 2025 ; Survey interviewers, Recensement 2026), d'après
`src/lib/data/notes.ts`. Pas de page « Pièges » séparée.

**Retirés** (pour rester court et sans consigne) : « À surveiller dans 6 mois », les blocs
« Pour le recruteur / Pour le consultant » et toute recommandation.

### 5.2 Fabrication (approche A)

1. **Script d'édition** `pipeline/report.py` + `pipeline/sql/report_edition.sql` (après `scores.py`
   et `families.py`, sur `data/market.duckdb`). Il calcule tous les chiffres du rapport, y compris
   les agrégats par famille des Repères (provinces, intitulés, salaire médian), et écrit un fichier
   d'édition JSON daté (mois de données et date d'édition), commité. Tests pytest sur une petite base
   de test.
2. **Texte** : un fichier dans `src/lib/data/` (comme `families-text.ts`) qui rédige les phrases à
   partir des chiffres du fichier d'édition. Chaque affirmation qualitative (« 8 sur 8 », « le
   quart », « le seul de gros volume », « une pente ») est accompagnée d'une vérification, et un test
   `node --test` échoue si l'édition ne la soutient plus.
3. **Page** `/rapport` (mode MVP seulement), avec `PageHeader` et les cartes du MVP, et un bouton
   « Télécharger en PDF » (`window.print()`, comme `PrintButton`). Une mise en forme d'impression
   (A4) masque la navigation.
4. **Accès (choix de Gabriel)** : une entrée « Rapport » dans le menu (`onlyInMvp`, comme
   « Familles », dans `src/components/Navigation.tsx`). Le contenu du tableau de bord ne change pas ;
   seul le menu gagne une ligne.
5. **PDF (choix de Gabriel)** : la page s'imprime proprement, et c'est tout ; aucun fichier PDF
   généré ni commité.
6. **Langue (choix de Gabriel)** : français seulement (noms des métiers en anglais, comme dans l'app).
7. **Découpage** : PR 1 = script + fichier d'édition + pytest ; PR 2 = texte + page + tests JS +
   impression. Chacune sous 400 lignes.

## 6. Décisions de Claude à vérifier en lisant

- L'insight 2 reformulé (« s'accélère depuis fin 2025 », pas « une pente régulière dans les 2 flux »)
  et son test par niveaux plutôt que par baisse stricte.
- Chaque ligne nomme son groupe de métiers en mots simples, sans recalcul.
- Les salaires dans les Repères plutôt qu'en insight.
- Le seuil de « gros volume » proposé à 1 000 offres sur 12 mois (insight 4).

## 7. Laissé au constructeur

- Le nom exact des fichiers, la structure du JSON, la façon de formater les nombres (réutiliser les
  fonctions de `families-text.ts` et `src/components/occupations/display.ts`).
- Le choix des 1 à 3 petits graphiques (Recharts existant ou barres en CSS, selon ce qui s'imprime
  le mieux), dans les couleurs de l'app (`UP`, `DOWN`).
- Le seuil de « gros volume » pour l'insight 4 (proposition : au moins 1 000 offres sur 12 mois),
  à dire dans le texte.

## 8. Vérification (fin de construction)

- `pytest pipeline` (script d'édition), `npm test` (affirmations du texte), `npm run lint` et
  `npm run build` sans erreur ni avertissement.
- Relancer `python pipeline/report.py` : le fichier d'édition est identique (idempotent), et ses
  chiffres égalent ceux des pages Méthode et Familles (−11,7 %, +7,2 %, 8 familles, 40 sur 48).
- Captures Playwright 1440×900 de `/rapport`, et un aperçu d'impression en PDF (A4, environ 3 pages,
  sans la navigation).
- `/rapport` répond 404 sans le flag ; le contenu du tableau de bord est identique pixel pour pixel
  (seul le menu gagne l'entrée « Rapport »).
- Relecture du texte par Gabriel : aucune consigne, aucune cause, chaque chiffre a sa limite.
