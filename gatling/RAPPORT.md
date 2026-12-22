# Lire un rapport Gatling — le tableau de bord en détail

Ce document commente le rapport du run du **22 décembre 2026** sur le banc local
(`InventorySimulation`). Il explique chaque écran, ce qu'on y cherche, et ce que ce run
précis dit — et ne dit pas.

![Vue globale](docs/screenshots/01-global.png)

## 1. Ce que le run a fait

| Élément | Valeur |
|---|---|
| Gatling | **3.17.0** |
| Date | 22 décembre 2026, 22:20:56 UTC |
| Durée | **30 s** |
| Cible | `http://127.0.0.1:4321/api/items.json` — serveur statique local |
| Injection | montée de 20 utilisateurs en 10 s, puis 10 utilisateurs/s pendant 20 s |
| Pense-temps | 300 ms entre deux requêtes |

Le scénario est minimal : une requête GET, une vérification de statut 200 et de la
présence de `items`. **Ce n'est pas un test de charge réaliste** — c'est la preuve que le
scénario tourne et que le rapport se lit.

## 2. Les chiffres du tableau de bord

![Statistiques détaillées](docs/screenshots/02-stats.png)

| Colonne | Ce qu'elle dit | Valeur de ce run |
|---|---|---|
| **Total** | nombre de requêtes exécutées | **220** |
| **OK / KO** | requêtes réussies / en échec | 220 / **0** |
| **% KO** | taux d'erreur | 0 % |
| **Cnt/s** | débit moyen, requêtes par seconde | 7,1 |
| **Min** | la plus rapide | 2 ms |
| **p50** | médiane : la moitié des requêtes sont plus rapides | **4 ms** |
| **p75 / p95 / p99** | 75 / 95 / 99 % des requêtes sont plus rapides | 5 / **11** / 31 ms |
| **Max** | la plus lente | 71 ms |
| **Mean** | moyenne arithmétique | 5 ms |
| **Std Dev** | dispersion autour de la moyenne | 6 ms |

**Pourquoi on lit les percentiles et pas la moyenne** : ici la moyenne (5 ms) et la
médiane (4 ms) sont proches, donc tout va bien. Mais une moyenne de 200 ms peut cacher
5 % de requêtes à 4 secondes — et c'est ce que l'utilisateur subit. **Le p95 est la
première ligne qu'on regarde ; le p99 la seconde.**

**Le piège du petit échantillon** : p99 sur 220 requêtes, c'est le 3ᵉ résultat le plus
lent. Un p99 ne veut rien dire sous quelques centaines de requêtes. Ici, le max (71 ms)
est un seul appel — probablement une pause du serveur ou du système, pas une tendance.

## 3. Répartition des temps de réponse

![Répartition et percentiles](docs/screenshots/06-distribution.png)

L'histogramme montre **où se massent les requêtes** : l'essentiel entre 4 et 10 ms, avec
une queue à droite. Les seuils affichés (< 800 ms, 800-1200, ≥ 1200) sont les **bornes
par défaut de Gatling**, pas un objectif métier : ils se règlent dans `gatling.conf`.
Un rapport avec 100 % sous 800 ms ne dit rien si votre SLA est à 200 ms.

## 4. Les utilisateurs : injectés, actifs, simultanés

![Utilisateurs](docs/screenshots/03-utilisateurs.png)

Trois notions distinctes, souvent confondues :

- **utilisateurs démarrés par seconde** : le rythme d'ouverture de sessions (ici la rampe
  de 20 en 10 s, puis un plateau à ~9-10/s) ;
- **utilisateurs simultanés** : ceux qui sont dans le scénario à un instant donné ;
- la **durée du scénario** : requête + pense-temps de 300 ms.

Le plateau de simultanés est à **4**, alors qu'on injecte 10 utilisateurs par seconde.
Ce n'est pas une anomalie : c'est la **loi de Little** — `concurrence = débit × temps
passé dans le scénario` ≈ 10 × (0,3 s) ≈ 3. Une injection par seconde n'est pas un
nombre d'utilisateurs simultanés.

## 5. Le débit

![Débit](docs/screenshots/04-debit.png)

Requêtes par seconde et réponses par seconde se superposent — **aucune requête en attente
sans réponse**. Le plateau à ~10/s correspond à l'injection ; la descente finale, à la
fin des 30 secondes. C'est le débit **imposé** par le scénario, pas la capacité du
serveur : on ne saurait pas dire s'il tenait 100 ou 1 000 req/s.

## 6. L'évolution dans le temps

![Percentiles dans le temps](docs/screenshots/05-percentiles-temps.png)

C'est le graphique le plus révélateur, et le seul qui raconte une histoire. La courbe
des percentiles est **plate** pendant tout le plateau de charge : le service ne se
dégrade pas quand la charge monte. Un pic isolé vers 23:21:14 fait monter le max à
71 ms et le p99 à 31 ms — puis tout revient à la normale.

**Pic isolé ≠ saturation.** Une saturation, ça se voit comme une **pente** : les
percentiles montent avec la charge et ne redescendent plus. Un pic ponctuel, c'est une
pause (garbage collector, ordonnanceur, autre processus) — à documenter, pas à ignorer.

## 7. Temps de réponse contre débit

![Débit contre latence](docs/screenshots/07-debit-latence.png)

Chaque point est une requête : en abscisse le débit global de l'instant, en ordonnée sa
latence. On cherche une **corrélation** : si la latence grimpe à mesure que le débit
monte, le service approche de sa limite. Ici, le nuage est plat entre 2 et 11 req/s, avec
un point isolé très haut — **pas de saturation**.

C'est **le point de la courbe qui dit où se trouve le genou** de la capacité. Un test de
charge jouable s'arrête quand ce genou apparaît, ou quand le taux d'erreur décolle.

## 8. Ce que ce run prouve, et ce qu'il ne prouve pas

**Ce qu'il prouve** : le scénario est valide, le rapport est lisible, 220 requêtes sans
erreur, une latence stable sous 10 req/s, une queue à 71 ms à investiguer si le sujet
importe.

**Ce qu'il ne prouve pas** : rien sur la capacité réelle du service. La cible est un
serveur statique local, sans base ni réseau. Un vrai test de charge demande :

- une **cible réaliste** (base de données, authentification, calculs) ;
- un **objectif chiffré** — p95 < 300 ms et 0 % d'erreur, par exemple — écrit **avant**
  le run ;
- un **modèle fermé** (utilisateurs qui réfléchissent) ou **ouvert** (arrivées
  indépendantes), choisi selon l'usage réel ;
- des **paliers** jusqu'à trouver le genou, et un **soak test** (plusieurs heures) pour
  détecter les fuites ;
- un **environnement isolé** : un test de charge sur la production, ça se planifie.

## 9. La phrase à retenir

> « À charge constante, si les percentiles restent plats, le service tient. S'ils
> montent, il sature. À 220 requêtes, on ne prouve qu'une chose : le scénario fonctionne. »
