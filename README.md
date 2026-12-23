# qa-lab — bancs d'entraînement

Deux projets écrits pour préparer un entretien de testeur automaticien, et pour
pouvoir **montrer** plutôt que raconter. Les deux tournent, les deux sont documentés,
les deux tiennent en quelques dizaines de lignes.

## `playwright-deep/` — Playwright en profondeur

Neuf tests, un serveur démarré automatiquement, trois navigateurs configurés.

Ce que le projet démontre, et pas seulement utilise :

- **fixtures composables** (composition, paresse, teardown garanti) ;
- **Page Object Model** sans un seul sélecteur CSS dans les tests ;
- **sélecteurs par rôle** — le test ne casse pas quand une classe change ;
- **authentification réutilisable** via `storageState` et un projet `setup` ;
- **mock réseau** : réponse nominale, erreur 500, JSON invalide ;
- **tests d'API** avec le client `request`, contrat vérifié à un seul endroit ;
- **assertions web-first** — aucune attente fixe, nulle part ;
- **trace, capture et vidéo à l'échec** ;
- **serveur de test géré** par la configuration.

```bash
cd playwright-deep
npm install
npx playwright test --project=chromium
```

Le README détaille les douze notions, la question d'entretien correspondante, et les
trois pièges rencontrés en le construisant.

## `mcp-demo/` — MCP en 90 minutes

Un serveur MCP minimal (protocole JSON-RPC sur stdio) et son client. Quatre échanges
vérifiés : `initialize`, `tools/list`, deux `tools/call`.

Le propos n'est pas de brancher un vrai Jira, mais de comprendre le **contrat** : un
serveur déclare des outils et leurs schémas, un agent les découvre et les appelle.
C'est ce qui rend les gestes du métier — lancer une suite, lire un échec, ouvrir un
ticket, vérifier une exigence — appelables par un agent, sans coupler l'agent à
l'implémentation.

```bash
cd mcp-demo
python3 client_demo.py
```

## Pourquoi ces deux-là

Parce qu'ils répondent aux deux questions qui reviennent en entretien technique :
**« comment écrivez-vous des tests qui durent ? »** et **« que faites-vous de l'IA,
concrètement ? »**. Le premier projet répond par du code, le second par un protocole.

## `gatling/` — premier scénario de charge

Un scénario Gatling en Java, un rapport HTML lisible, et cinq notions à savoir lire.

```bash
cd gatling
node ../playwright-deep/scripts/serve.mjs 4321 &
./mvnw gatling:test -Dgatling.simulationClass=simulations.InventorySimulation
```

Premier run (22/12/2026) : **220 requêtes, 0 erreur, p95 = 14 ms** sur le serveur
statique local. Le rapport est commenté écran par écran dans [`gatling/RAPPORT.md`](gatling/RAPPORT.md),
et les questions d'entretien dans [`gatling/QUESTIONS.md`](gatling/QUESTIONS.md).

`mcp-demo/QUESTIONS.md` fait le même travail pour MCP : dix questions, réponse courte et
longue. Ce n'est pas un test de charge réaliste — c'est la preuve que le scénario
tourne et que le rapport se lit.

Les cinq notions — utilisateur virtuel, injection, think time, percentile, erreur — sont
dans `gatling/README.md`, avec la correspondance avec NeoLoad et JMeter.
