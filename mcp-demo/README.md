# MCP en 90 minutes — démonstration qui tourne

```bash
python3 client_demo.py
```

Sortie vérifiée : `initialize` → `tools/list` → deux `tools/call`. Quatre échanges
JSON-RPC, aucun framework, soixante lignes de serveur.

## Questions d'entretien

[`QUESTIONS.md`](QUESTIONS.md) — dix questions, réponse courte et longue : protocole,
sécurité, test d'un serveur, limites, MCP contre function calling.

## Ce qu'est MCP, en trois phrases

Un **protocole** qui permet à un agent de découvrir et d'appeler des outils exposés par
un serveur. Le serveur déclare ses outils et leurs schémas ; l'agent les appelle. Ni
l'un ni l'autre ne connaît l'implémentation de l'autre.

Ce n'est pas un produit, pas un modèle, pas un framework : c'est un **contrat**.

## Les trois messages qui comptent

| Message | Rôle |
|---|---|
| `initialize` | négocie la version du protocole et les capacités |
| `tools/list` | l'agent découvre les outils, **avec leur schéma d'entrée** |
| `tools/call` | l'agent exécute un outil et reçoit un contenu typé |

Le reste (`notifications/initialized`, `resources/*`, `prompts/*`) est du confort.

## Pourquoi ça change quelque chose au test

Parce qu'on peut exposer **les gestes du métier** plutôt que des scripts :

- `run_playwright_test(project, grep)` — lancer une suite et récupérer le statut ;
- `read_failure(trace_id)` — lire la trace d'un échec ;
- `create_ticket(title, severity)` — ouvrir un ticket avec les bons champs ;
- `get_requirements(issue_key)` — lire les critères d'acceptation dans Jira.

Un agent qui enchaîne ces quatre outils ferme la boucle **exigence → test → échec →
ticket → preuve**. C'est exactement ce que fait un testeur, et c'est là que l'IA
devient utile : pas pour écrire des tests au hasard, mais pour exécuter la boucle.

## Les cinq réponses à savoir donner

1. **« MCP, c'est quoi ? »** — un protocole client/serveur en JSON-RPC qui expose des
   outils à un agent, avec des schémas d'entrée typés.
2. **« Quel intérêt pour des tests ? »** — rendre les gestes de test appelables par un
   agent : lancer, lire l'échec, ouvrir un ticket, vérifier l'exigence.
3. **« Et la sécurité ? »** — un outil qui écrit est un outil qui peut nuire : il faut
   des permissions par outil, de l'idempotence, un journal d'appels, et un environnement
   isolé. Un agent qui crée un ticket par erreur est gênant ; un agent qui déploie, non.
4. **« Comment vérifiez-vous ce que produit l'agent ? »** — les tests qu'il génère sont
   du code : revue, exécution, mutation testing. Un test généré qui ne peut pas échouer
   ne vaut rien.
5. **« Où est la limite ? »** — l'agent exécute, il ne décide pas de la stratégie. Ce
   qui est testé reste une décision humaine, tracée.

## Ce que cette démo ne fait pas

Elle simule l'exécution de Playwright et la création de ticket : pas de Jira réel, pas
de réseau. C'est volontaire — l'objet de la démo est le **protocole**, pas
l'intégration. Le jour où l'un de ces outils est branché pour de vrai, il faut y
ajouter l'authentification, les droits, et un journal.
