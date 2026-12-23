# MCP — questions d'entretien

Dix questions, la réponse courte et la réponse longue. Le même principe que
`playwright-deep` : ce qu'on dit en dix secondes, et ce qu'on développe si on te pousse.

---

## 1. MCP, c'est quoi ?

**Court** : un protocole client/serveur en JSON-RPC qui expose des outils à un agent — le
serveur déclare, l'agent découvre et appelle.

**Long** : MCP (Model Context Protocol) standardise une chose très concrète : comment un
agent apprend l'existence d'un outil, le découvre avec son schéma d'entrée, et l'appelle.
Le serveur annonce ses capacités, le client négocie la version, puis chaque appel est un
`tools/call` dont le résultat revient dans le contexte du modèle. Ce n'est ni un modèle ni
un framework : c'est un **contrat** — et c'est pour ça qu'un même serveur peut être utilisé
par n'importe quel client compatible.

---

## 2. Quel est le cycle de vie d'une session ?

**Court** : `initialize` → `tools/list` → `tools/call`, sur stdio ou HTTP.

**Long** : `initialize` négocie la version du protocole et les capacités ; le client envoie
ensuite `notifications/initialized` ; `tools/list` retourne les outils avec leur
`inputSchema` (JSON Schema) ; `tools/call` exécute et renvoie des blocs de contenu typés.
À côté des outils existent les **resources** (lire un document, une URL) et les
**prompts** (gabarits réutilisables). Le transport stdio (une ligne JSON par message) est
le plus simple ; HTTP/SSE sert au distant.

---

## 3. MCP ou une API REST ?

**Court** : REST est fait pour une application ; MCP est fait pour un agent.

**Long** : une API REST expose des ressources et des opérations à un programme qui sait
déjà quoi appeler. MCP expose des **outils** à un modèle qui doit **décider** quoi appeler :
d'où l'importance des noms, des descriptions et des schémas — c'est de la documentation
destinée à la machine. Un serveur MCP enveloppe très souvent une API REST existante : il
ne la remplace pas, il la rend utilisable par un agent.

---

## 4. Comment un agent choisit-il un outil ?

**Court** : il lit les noms, descriptions et schémas, propose un appel, et le client
l'exécute.

**Long** : le modèle ne voit pas ton code, il voit la liste des outils sérialisée. Une
description ambiguë — deux outils qui se ressemblent, un schéma qui accepte tout — produit
un mauvais choix. C'est un sujet de test à part entière : on teste que l'agent choisit le
bon outil, pas seulement que l'outil fonctionne. Règle pratique : un outil = un verbe, un
nom explicite, un schéma strict, un retour lisible.

---

## 5. Quels sont les risques de sécurité ?

**Court** : un outil qui écrit est un outil qui peut nuire — permissions, idempotence,
journal, isolation.

**Long** : quatre familles de risque. **Privilèges** : un serveur qui peut tout faire pour
un agent qui comprend mal une demande. **Arguments non validés** : JSON Schema vérifie la
forme, pas le sens. **Injection** : un contenu retourné (un ticket, une page web) peut
contenir des instructions parasites. **Traçabilité** : sans journal des appels, impossible
de dire qui a fait quoi. Les parades : moindre privilège par outil, confirmation humaine
sur les actions destructrices, sandbox, journal, quotas.

---

## 6. Comment testez-vous un serveur MCP ?

**Court** : par contrat et par scénario — schema, outil inconnu, arguments invalides,
timeout, permissions.

**Long** : trois niveaux. **Contrat** : les schémas déclarés correspondent à ce que le
serveur accepte vraiment. **Scénario** : un client scripté joue la boucle complète — ici
`client_demo.py` fait `initialize`, `tools/list`, deux `tools/call`. **Cas limites** :
outil inexistant, argument manquant, mauvais type, timeout, réponse trop grosse, erreur
interne. Et on teste **la description** : un humain doit comprendre le schéma en dix
secondes, sinon le modèle non plus.

---

## 7. Et dans la démarche de test au quotidien ?

**Court** : rendre les gestes du métier appelables — lancer, lire l'échec, ouvrir le
ticket, vérifier l'exigence.

**Long** : quatre outils suffisent à fermer la boucle : `run_playwright_test`,
`read_failure`, `create_ticket`, `get_requirements`. L'agent enchaîne, le testeur garde la
décision. Ce qui se teste là : le test généré est-il relu, est-il exécutable, échoue-t-il
quand il doit ? Un test généré qui ne peut pas échouer ne vaut rien — même principe que
le mutation testing.

---

## 8. Les limites ?

**Court** : non-déterminisme, coût, latence, dépendance aux descriptions, confiance.

**Long** : le modèle peut appeler le mauvais outil, avec les mauvais arguments, ou
inventer un appel. Chaque aller-retour coûte des tokens et du temps. Les descriptions
vieillissent mal. Et un serveur MCP mal nommé ou mal documenté est inutilisable par
l'agent — comme une API sans documentation l'est par un dev.

---

## 9. MCP ou function calling ?

**Court** : complémentaires — function calling est le mécanisme du modèle, MCP est le
protocole d'accès.

**Long** : le function calling (ou tool use) est la façon dont un modèle produit un appel
structuré à une fonction déclarée dans son contexte. MCP définit comment ces outils sont
**découverts et servis** par une source externe, indépendante du modèle. On peut faire du
function calling sans MCP, et MCP sans function calling (un client non-LLM). Ensemble :
le client MCP expose les outils au modèle, le modèle les appelle, le client exécute.

---

## 10. Quelles questions poser à une équipe qui utilise MCP ?

**Long** — la liste courte :

1. **Qui possède chaque serveur MCP**, et comment il est versionné ?
2. **Quels outils sont en écriture** — et qui les autorise ?
3. **Y a-t-il un journal des appels**, consultable et corrélé aux tickets ?
4. **Comment mesure-t-on l'utilité** — combien d'appels, combien de résultats acceptés ?
5. **Comment gère-t-on les données personnelles** dans les prompts et les retours ?
6. **Comment teste-t-on un serveur** avant de l'exposer : contrat, cas limites, injection ?

## La phrase à retenir

> « MCP ne remplace pas les tests : il rend les gestes du test appelables par un agent.
> Ce qui reste à l'humain, c'est de décider ce qu'il faut tester — et de refuser un test
> qui ne peut pas échouer. »
