# Gatling — premier scénario

Le test de charge n'est pas là pour écraser un serveur : il est là pour **répondre à une
question** — à partir de combien d'utilisateurs le service dégrade, et comment.

## Prérequis

**Java 17 ou plus** (`java -version`). Le wrapper Maven télécharge le reste.

## Lancer

```bash
# 1. le banc (le même que playwright-deep)
node ../playwright-deep/scripts/serve.mjs 4321 &

# 2. le scénario — POUR ALLER VITE : d'abord un serveur statique, ce n'est pas un test
#    de charge réaliste, c'est un premier scénario qui tourne.
./mvnw gatling:test -Dgatling.simulationClass=simulations.InventorySimulation
```

Le rapport HTML est dans `target/gatling/`.

## Ce que le premier run a donné (22/12/2026)

| Mesure | Valeur |
|---|---|
| Requêtes | **220**, 0 erreur |
| Débit | 7,1 req/s |
| p50 / p95 / p99 | **6 / 14 / 21 ms** |
| Min / max | 2 / 22 ms |
| Durée de la simulation | ~30 s |

Ce n'est pas un résultat de production — le serveur cible est un serveur statique local.
C'est la **preuve que le scénario tourne** et que le rapport est lisible : les cinq
notions ci-dessous, on les lit sur ces chiffres-là.

## Questions d'entretien

[`QUESTIONS.md`](QUESTIONS.md) — dix questions, réponse courte et longue : modèle
ouvert/fermé, loi de Little, percentiles, arrêt du test, comparaison NeoLoad/JMeter.

## Les cinq notions

| Notion | Ce qu'elle dit | Où la lire |
|---|---|---|
| **Utilisateur virtuel** | un scenario rejoué en boucle par un utilisateur simulé | le nombre d'actifs |
| **Injection** | combien d'utilisateurs, et à quel rythme | la courbe |
| **Think time** | la pause entre deux actions — sans elle, un humain n'est pas simulé | `.pause(...)` |
| **Percentile** | p95 = 95 % des requêtes plus rapides que cette valeur | le rapport, jamais la moyenne |
| **Erreur** | taux, cause : timeout, 500, 503 | le tableau des erreurs |

## Ce qu'il faut savoir dire

- **Pourquoi pas la moyenne** : une moyenne de 200 ms cache 5 % de requêtes à 4 secondes.
  Le percentile raconte ce que l'utilisateur ressent.
- **Pourquoi le think time** : sans pause, un scénario génère un trafic qu'aucun humain
  ne produit — on teste la machine, pas l'usage.
- **Pourquoi déclarer les seuils** : un test de charge sans seuil ne peut pas échouer,
  donc il ne prouve rien. `slo` ou assertions sur p95 et taux d'erreur.

## Le rapport en détail

[`RAPPORT.md`](RAPPORT.md) explique chaque écran (huit captures) : les colonnes du
tableau, les percentiles dans le temps, la loi de Little entre débit et concurrence, le
piège du petit échantillon, et ce que ce run ne prouve pas.

## Correspondance avec l'expérience réelle

| Outil | Ce que tu connais |
|---|---|
| **NeoLoad** | scénario, injecteurs, corrélation — Gatling dit « simulation », « injection », « extraction » |
| **JMeter** | sampler HTTP, thread group, assertions |
| **Gatling** | le scénario est du code versionné, avec le DSL de la version ; pas d'interface graphique |

Les concepts sont les mêmes ; seul le contenant change. Ce qu'on te demande, c'est de
savoir lire un rapport, pas de réciter une syntaxe.
