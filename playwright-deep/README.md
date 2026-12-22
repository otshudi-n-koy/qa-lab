# Playwright en profondeur — banc d'entraînement

Neuf tests, sept secondes, un serveur démarré automatiquement. L'objectif n'est pas la
couverture : c'est de pouvoir **expliquer chaque choix** en entretien et de le montrer.

## Lancer

```bash
npm ci                          # le lockfile fait foi, pas le registre
npx playwright install --with-deps   # les trois moteurs des trois projets
npx playwright test              # chromium, firefox et webkit
```

Rien d'exotique : le projet tourne avec le Playwright standard, et le serveur de test
est démarré automatiquement par `webServer`.

**Le serveur de test est en Node, pas en Python** (`scripts/serve.mjs`). C'est
volontaire : `python3` n'existe pas sur Windows — le raccourci du Microsoft Store
s'appelle `python` — et un banc qui ne démarre pas chez celui qui le clone ne vaut
rien.

## La reproductibilité, concrètement

| Levier | Où |
|---|---|
| Versions exactes des paquets | `package.json` (version épinglée) + `package-lock.json` commité |
| Installation déterministe | `npm ci`, jamais `npm install` en CI |
| Version de Node | `.nvmrc` + champ `engines` |
| Navigateurs | installés à la version imposée par Playwright, mis en cache par la CI |
| Serveur de test | `webServer`, URL fixe, script Node sans dépendance |
| Ce qui reste à prouver | artefacts d'échec : trace, capture, vidéo, conservés 7 jours |

Ce que ce tableau ne couvre **pas**, et qui compte plus que l'outillage : la
**reproductibilité du système testé** (version applicative, jeu de données, horloge,
réseau). Un banc parfaitement reproductible sur une application qui change sans
version ni jeu de données stable ne prouve rien.

## Les douze notions, et où elles sont

| # | Notion | Où | La question d'entretien |
|---|---|---|---|
| 1 | **Fixtures composables** — dépendances déclaratives, teardown automatique | `src/fixtures.ts` | « Comment évitez-vous les helpers en spaghetti ? » |
| 2 | **Page Object Model** | `src/pages/` | « Où mettez-vous les sélecteurs, et pourquoi ? » |
| 3 | **Sélecteurs par rôle** (`getByRole`, `getByLabel`) plutôt que CSS | partout | « Comment résistez-vous aux changements de DOM ? » |
| 4 | **Authentification réutilisable** (`storageState`) | `tests/auth.setup.ts` + projet `setup` | « Vous reconnectez-vous à chaque test ? » |
| 5 | **Projets multi-navigateurs** | `playwright.config.ts` | « Comment testez-vous trois moteurs sans tripler le temps ? » |
| 6 | **Mock réseau** (`page.route`) | `tests/mock.spec.ts` | « Comment testez-vous une erreur serveur ? » |
| 7 | **Tests d'API** via `request` | `src/api/client.ts` | « Vous testez l'API avec l'UI ou séparément ? » |
| 8 | **Assertions web-first** — elles attendent, on ne dort pas | partout | « Pourquoi pas de `waitForTimeout` ? » |
| 9 | **Trace, capture, vidéo à l'échec** | `playwright.config.ts` | « Comment diagnostiquez-vous un test instable ? » |
| 10 | **Parallélisme et `forbidOnly`** | `playwright.config.ts` | « Que faites-vous d'un `test.only` oublié en CI ? » |
| 11 | **Serveur de test géré** (`webServer`) | `playwright.config.ts` | « Comment garantissez-vous un environnement reproductible ? » |
| 12 | **Isolation** — état vide pour les tests anonymes | `tests/e2e.spec.ts` | « Comment testez-vous le parcours non connecté quand la session est préchargée ? » |

## Les réponses courtes, à savoir par cœur

- **Fixtures plutôt que helpers** : composition, paresse, teardown garanti même en cas
  d'échec.
- **Sélecteurs par rôle** : le test ne casse pas quand on change une classe, et il
  vérifie au passage l'accessibilité.
- **Pas de `sleep`** : les assertions web-first réessaient jusqu'au timeout ; un
  `waitForTimeout` masque une course et allonge la suite.
- **`storageState`** : on se connecte une fois, on rejoue les tests avec la session
  enregistrée. Une seule chose à surveiller : la fixture ne doit pas rejouer le login,
  sinon elle cherche un formulaire déjà masqué.
- **Mock réseau** : on ne teste plus « le serveur répond bien » mais « l'écran se
  comporte bien quand le serveur répond ceci » — y compris 500 et JSON invalide.

## Tests instables — la politique du projet

Un test est instable quand il **change de résultat sans que rien ne change** : même
commit, même environnement, même données. Un test qui échoue au premier essai et passe
au second **est instable**, même si la CI finit au vert.

```
retries: process.env.CI ? 2 : 0
```

Les reprises servent à **ne pas bloquer la pipeline**, pas à guérir. D'où trois règles :

1. **Mesurer.** Le rapport distingue `flaky` de `passed` : un test qui passe au second
   essai est compté comme instable, pas comme réussi.
2. **Quarantaine avec échéance.** Un test instable est isolé, ticketé, et corrigé ou
   supprimé sous cinq jours ouvrés. Il n'y a pas de troisième option.
3. **Chercher la cause, pas le symptôme.** Ordre d'inspection : données partagées,
   attente fixe, dépendance d'ordre, horloge et fuseau, réseau, puis le code applicatif.
   Le code de test est le dernier suspect — et souvent, l'instabilité révèle une course
   dans le produit.

```bash
npx playwright test --repeat-each=10 --project=chromium   # révéler l'instabilité
```

## Réponses longues

Les réponses courtes ci-dessus suffisent à un échange rapide. Celles-ci sont la version
qu'on attend d'un senior : le mécanisme, l'échec qu'il évite, et le garde-fou.

### 1. Comment évitez-vous les helpers en spaghetti ?

**Le symptôme.** Une fonction `login()` qui appelle `createUser()` qui écrit dans un
fichier partagé, un `utils.ts` de huit cents lignes, des paramètres qui s'empilent
(`login(page, user, env, retry, debug)`), et des tests qui ne passent qu'après un autre.
Le signe qui ne trompe pas : personne n'ose lancer un test seul.

**La cause n'est pas le désordre, c'est le modèle mental.** Un helper est une fonction
qu'on *appelle* — l'ordre et les effets de bord sont implicites. Une fixture est une
dépendance qu'on *déclare* — l'ordre et le nettoyage sont portés par le framework.

```ts
// Helper : l'ordre est dans la tête de celui qui écrit le test.
async function prepareLoggedPage(page) {
  const user = await createUser();        // effet de bord invisible
  await login(page, user, 'staging');     // dépend d'un état global
}

// Fixture : l'ordre est déclaré, le nettoyage est garanti.
export const test = base.extend<{ loggedInPage: Page }>({
  loggedInPage: async ({ page, loginPage }, use) => {
    await loginPage.open();
    await loginPage.expectLoggedIn();
    await use(page);                      // teardown automatique, même en échec
  },
});
```

**La règle de structure**, en quatre couches qui ne remontent jamais :

| Couche | Rôle | Interdit |
|---|---|---|
| fixtures | orchestration : qui dépend de quoi | logique métier |
| page objects | intentions d'interface | assertions sur les données |
| clients d'API | contrat du serveur | manipulation du DOM |
| constructeurs de données | fabriquer un jeu précis | état partagé entre tests |

**Trois garde-fous concrets :**

1. **Aucun état mutable au niveau du module.** Pas de `let token` global : c'est ce qui
   crée les dépendances d'ordre et casse le parallélisme.
2. **Une fixture ne dépend que d'autres fixtures**, jamais d'un helper qui touche à
   l'extérieur. Si elle a besoin de six paramètres, c'est un page object ou une
   donnée — pas une fixture.
3. **Le test de l'isolement** : chaque test doit passer seul, dans n'importe quel ordre,
   avec `--workers=8`. S'il échoue, le problème est dans la structure, pas dans le test.

**La phrase à retenir** : « une fixture transforme un ordre implicite en dépendance
déclarée — et c'est ce qui rend une suite parallélisable. »

### 2. Où mettez-vous les sélecteurs, et pourquoi ?

**Où : dans les page objects — et nulle part ailleurs.** Un sélecteur est un **fait sur
l'interface**, pas une intention de test. Il appartient à la couche qui décrit
l'interface, pas à celle qui décrit le scénario.

```ts
// Le test lit une intention.
await inventoryPage.filterBy('capteur');
await expect(inventoryPage.items).toHaveCount(2);

// Le page object porte le sélecteur, une seule fois.
readonly filter = this.page.getByLabel('Filtrer');
readonly items = this.page.getByRole('list', { name: 'articles' })
                             .getByRole('listitem');
```

**Pourquoi :**

1. **Un seul point de réparation.** L'interface change : on corrige un fichier, pas
   quarante tests. Le test qui casse pour un changement de classe est un test qui coûte
   plus qu'il ne rapporte.
2. **Les tests décrivent un comportement, pas une structure.** `filterBy('capteur')`
   se lit ; `page.locator('#app > section > ul > li:nth-child(2) span')` se déchiffre.
3. **La stratégie de sélection s'applique au même endroit**, donc reste cohérente dans
   toute la suite.
4. **En revue, un sélecteur dans un test est un signal** : soit il manque une
   abstraction, soit le test parle de choses qu'il ne devrait pas connaître.

**La stratégie, dans cet ordre — et cet ordre est la réponse à la moitié de la
question :**

| Rang | Sélecteur | Pourquoi |
|---|---|---|
| 1 | `getByRole` | stable face au DOM, et vérifie l'accessibilité au passage |
| 2 | `getByLabel` | idem pour les champs de formulaire |
| 3 | `getByPlaceholder`, `getByText` | acceptable, plus fragile en i18n |
| 4 | `getByTestId` | stable mais aveugle : ne dit rien de l'accessibilité |
| 5 | CSS, XPath | dernier recours, et jamais dans un test |

**Les cas limites, qui montrent qu'on a réfléchi :**

- **Un composant réutilisé** (tableau, modale, fil d'ariane) ne va pas dans chaque page
  object : il a son propre *component object*, que les pages composent.
- **Un locator relatif dans le test** est légitime quand il exprime une relation sur un
  locator déjà abstrait : `inventoryPage.items.filter({ hasText: 'Capteur A' })`.
  Ce n'est pas un sélecteur, c'est une requête.
- **`data-testid` partout** est un aveu : on a renoncé à décrire l'interface, et on
  perd le bénéfice accessibilité.

**La phrase à retenir** : « le sélecteur décrit l'interface, le test décrit le
comportement — les mélanger, c'est payer deux fois à chaque changement. »

### 3. Comment résistez-vous aux changements de DOM ?

**D'abord en distinguant deux changements**, parce que la question n'a de sens qu'une
fois cette distinction faite :

| Changement | Le test doit… |
|---|---|
| refonte visuelle, renommage de classes, composant remplacé, **même comportement** | **passer** |
| un champ disparaît, une action exige une confirmation, une règle change | **échouer** |

Un test qui résiste à tout ne teste rien. L'objectif n'est pas la solidité, c'est la
**sensibilité au comportement** — et une suite qui ne casse jamais est aussi suspecte
qu'une suite qui casse pour un `<div>` renommé.

**Les leviers, du plus fort au plus faible :**

1. **Le contrat, pas le DOM.** `getByRole('button', { name: 'Se connecter' })` décrit ce
   que l'utilisateur perçoit. Un refactor CSS ne le touche pas ; la suppression du
   bouton le casse — ce qu'on veut. Bonus : ça force l'accessibilité.
2. **Une couche d'abstraction.** Le page object concentre la réparation. Un changement
   d'interface coûte un fichier, pas quarante tests.
3. **Pas de sélecteurs positionnels.** `nth-child`, `nth(2)`, chaînes de CSS : ils
   cassent pour des raisons qui n'ont rien à voir avec le comportement.
4. **Des identifiants de test stables** quand l'interface ne peut pas exposer de rôle
   (canvas, widget tiers) — posés à la main, jamais générés.
5. **Des assertions sur des résultats visibles**, pas sur la forme du DOM :
   `toHaveCount(2)` plutôt qu'un décompte de nœuds par un script injecté.

**Et la confusion qu'il faut lever**, parce qu'elle est fréquente : un test qui échoue
*parfois* n'est pas un problème de DOM, c'est un problème de **temps** — attente fixe,
animation, requête non attendue. Un test qui échoue *à chaque fois après un déploiement*
est un problème de DOM. Confondre les deux, c'est réparer les mauvais tests.

**La mesure qui compte** : le nombre de tests cassés par version **pour une raison non
comportementale**. Si ce chiffre monte, la stratégie de sélection est mauvaise — pas les
tests.

**Le garde-fou final** : casser volontairement l'application (retirer un champ, changer
une règle) et vérifier que la suite échoue. Un test qui ne peut pas échouer ne prouve
rien.

**La phrase à retenir** : « je ne cherche pas des tests qui ne cassent jamais, je
cherche des tests qui ne cassent que pour la bonne raison. »

### 4. Vous reconnectez-vous à chaque test ?

**Non : une fois, et on réutilise.** Le projet `setup` se connecte une fois, enregistre
l'état de session, et tous les tests repartent de cet état.

```ts
// tests/auth.setup.ts — joué une fois avant les projets de test
await page.context().storageState({ path: '.auth/user.json' });
```

```ts
// playwright.config.ts — réutilisé par tous les tests
projects: [
  { name: 'setup', testMatch: /auth\.setup\.ts/ },
  { name: 'chromium', use: { ...devices['Desktop Chrome'], storageState: '.auth/user.json' },
    dependencies: ['setup'] },
]
```

**Pourquoi ce n'est pas de la paresse :** une connexion par l'interface, c'est 2 à 4
secondes × 300 tests, soit quinze minutes de bruit — et surtout **un mode de panne
partagé par toute la suite** : le jour où le formulaire change, tout tombe en rouge pour
une raison qui n'a rien à voir avec ce que les tests vérifient.

**Ce que ça implique, et qu'il faut dire dans la même réponse :**

| Point | Réponse |
|---|---|
| Et la connexion elle-même, elle est testée ? | Oui, **une fois**, dans un test dédié qui ne réutilise pas l'état (`storageState: { cookies: [], origins: [] }`). |
| Plusieurs rôles ? | Un fichier d'état par rôle, choisi par projet ou par `describe`. |
| Et si la session expire pendant la suite ? | L'état est régénéré à chaque exécution (projet `setup`) ; sinon, une fixture qui se reconnecte sur un 401. |
| Le fichier est-il versionné ? | **Jamais.** C'est un identifiant : `.gitignore`, utilisateur de test dédié, jamais la production. |

**L'alternative à connaître**, parce qu'elle est parfois meilleure : **se connecter par
l'API** dans une fixture, puis injecter le jeton dans le contexte. Plus rapide encore,
indépendant de l'interface de connexion, et paramétrable par rôle.

**Ce qu'il ne faut pas faire** : désactiver l'authentification en environnement de test.
Ça accélère, mais ça retire du périmètre la seule chose que l'utilisateur fait en
premier — et ça masque les vrais problèmes de session.

**La phrase à retenir** : « on se connecte une fois, on teste la connexion une fois, on
réutilise la session partout ailleurs — la connexion n'est pas le sujet de 300 tests. »

### 5. Comment testez-vous trois moteurs sans tripler le temps ?

**La réponse courte : on ne rejoue pas tout, partout.** Trois leviers, dans cet ordre.

**1. Le parallélisme, d'abord.** Les projets s'exécutent en parallèle, pas en séquence :

```ts
fullyParallel: true,
workers: process.env.CI ? 4 : undefined,
```

Neuf tests sur trois moteurs, ce n'est pas 27 fois la durée d'un test : c'est
`max(chromium, firefox, webkit)` si la machine suit. Le parallélisme n'est réel que si
les tests sont **isolés** — état de session, données, aucun ordre implicite. Sinon on
parallélise du hasard.

**2. Les niveaux de couverture, ensuite — et c'est là que se joue la vraie réponse :**

| Niveau | Moteurs | Quand | Pourquoi |
|---|---|---|---|
| **API et contrat** | aucun | chaque commit | pas de navigateur, donc pas de coût par moteur |
| **Smoke parcours** | 3 | chaque commit | ce qui dépend du rendu : login, navigation, un formulaire |
| **Suite complète** | 1 (chromium) | chaque commit | le comportement métier ne dépend pas du moteur |
| **Suite complète** | 3 | nuit | on paie trois fois, mais hors du chemin critique |

La justification : **la plupart des tests ne dépendent pas du moteur**. Ce qui dépend du
moteur, c'est le rendu, les événements, le focus, les téléchargements. Ces tests-là sont
minoritaires — et ce sont eux qui doivent tourner partout, pas les autres.

**3. Le découpage, quand la suite grossit.** `--shard=1/3` répartit sur trois machines
de CI. Ce n'est plus du parallélisme, c'est de la distribution.

**Le piège à éviter** : tout faire tourner partout en attendant. Une pipeline de
quarante minutes que personne ne lance avant de pousser ne protège plus rien.

**Ce qu'il faut mesurer et annoncer** : « smoke trois moteurs, 90 secondes ; suite
complète un moteur, 6 minutes ; nuit trois moteurs, 15 minutes ». Un temps annoncé est
un temps tenu.

**La phrase à retenir** : « je ne teste pas trois moteurs, je teste trois moteurs sur ce
qui dépend du moteur — le reste tourne une fois. »

### 6. Comment testez-vous une erreur serveur ?

**En décorrélant le test du serveur.** On ne casse pas un backend pour vérifier un
message d'erreur : on intercepte la réponse et on impose ce qu'on veut.

```ts
await page.route('**/api/items.json', route =>
  route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"boom"}' }),
);

await inventoryPage.loadDetails();
await expect(inventoryPage.detail).toHaveText('Erreur de chargement');
```

**Ce qu'il faut couvrir, et personne ne couvre jamais tout :**

| Cas | Ce qu'on vérifie |
|---|---|
| **500** avec corps JSON | message compréhensible, pas de trace technique à l'écran |
| **500** avec page HTML (proxy) | le parseur ne s'effondre pas sur du non-JSON |
| **503 / 429** | le comportement de reprise : bouton réessayer, délai, file d'attente |
| **401 / 403** | renvoi vers la connexion, sans perdre la saisie en cours |
| **Timeout** (jamais de réponse) | l'utilisateur n'attend pas indéfiniment |
| **JSON invalide ou vide** | dégradation propre, pas un écran blanc |
| **Hors ligne** (`context.setOffline(true)`) | c'est une erreur réseau, pas serveur — et le message doit différer |

**Les trois assertions qui font la différence** — et qui ne sont presque jamais écrites :

1. **Que fait l'utilisateur ensuite ?** Un message d'erreur sans issue est une impasse.
   On vérifie qu'il peut réessayer, et que sa saisie est conservée.
2. **Rien n'a été perdu ni dupliqué.** Sur une action qui écrit — paiement, souscription —
   un réessai après timeout peut passer deux fois. Le test doit prouver l'idempotence.
3. **L'erreur est tracée.** Un 500 silencieux côté supervision est un incident qui
   n'existera jamais dans les statistiques.

**Le piège** : tout mocker. Un test qui mocke chaque appel finit par vérifier que le
mock fonctionne. On mocke **aux frontières** (le réseau), jamais l'application
elle-même.

**La phrase à retenir** : « une erreur serveur, ce n'est pas un message à vérifier, c'est
un parcours à vérifier — le message n'est que la première seconde. »

### 7. Vous testez l'API avec l'UI ou séparément ?

**Séparément, et on ne paie jamais deux fois la même assertion.** Trois niveaux, chacun
avec un rôle distinct :

| Niveau | Ce qu'il prouve | Coût | Où il vit |
|---|---|---|---|
| **API seule** (`request`) | la règle métier, le contrat, les cas limites | millisecondes | suite de contrat, chaque commit |
| **UI seule** (mock réseau) | que l'écran réagit bien aux réponses | secondes | quelques parcours critiques |
| **UI + vraie API** | que le parcours complet tient | dizaines de secondes | smoke, chaque commit ; complet la nuit |

**Pourquoi séparer :** un test d'API ne dépend ni du navigateur ni du DOM — il est
**plus rapide, plus stable, et son échec désigne directement la règle en cause**. Un
test d'UI qui échoue te dit qu'il y a un problème quelque part entre le formulaire et la
base ; un test d'API qui échoue te dit quelle règle est cassée.

**Pourquoi en garder quand même ensemble :** parce que le point de couture est le vrai
risque. L'écran appelle-t-il le bon point d'entrée, avec le bon corps de requête, et
réagit-il au bon code de retour ? Ça, seule la jointure le prouve.

```ts
// L'hybride le plus utile : les données par l'API, le comportement par l'UI.
const created = await request.post('/api/items', { data: { label: 'Capteur A' } });
expect(created.ok()).toBeTruthy();

await page.goto('/');
await expect(inventoryPage.items).toHaveCount(1);
```

**Le piège du doublon** : tester la même règle au niveau API et au niveau UI. Si la
règle change, deux tests tombent pour une seule cause, et tu ne sais plus lequel
protège quoi. **L'API prouve la règle, l'UI prouve le parcours.**

**Et la couche qu'on oublie** : le **contrat** — schéma OpenAPI validé, ou test de
contrat (Pact). C'est ce qui empêche l'API de changer sous les pieds du front, sans que
personne n'ait rien vu.

**La phrase à retenir** : « je teste l'API séparément pour la règle, et l'ensemble pour
la couture — le reste, c'est de la couverture redondante. »

### 8. Pourquoi pas de `waitForTimeout` ?

**Parce qu'un délai fixe n'attend pas une condition, il attend un espoir.**

```ts
// Ce que ça dit : « espérons que l'écran soit prêt dans 2 secondes ».
await page.waitForTimeout(2000);
await page.getByRole('button', { name: 'Enregistrer' }).click();
```

**Les deux façons de se tromper, et il n'y en a pas de troisième :**

| Si 2 000 ms est… | Conséquence |
|---|---|
| **trop court** | le test échoue de temps en temps — et on ne comprend pas pourquoi |
| **trop long** | le test passe, et la suite devient lente sans raison |

Le temps réel d'une opération ne dépend pas d'une constante écrite dans le test : il
dépend du réseau, de la charge, de la machine. Un `waitForTimeout` ne peut donc pas
être *juste* — au mieux, il est assez long aujourd'hui.

**Ce qu'on utilise à la place.** Les assertions *web-first* réessaient jusqu'à ce que la
condition soit vraie, ou jusqu'à ce que le budget soit dépassé :

```ts
// L'assertion attend la condition, pas une durée.
await expect(page.getByRole('region', { name: 'inventaire' })).toBeVisible();
await expect(inventoryPage.items).toHaveCount(3);
await expect(inventoryPage.detail).toHaveText('Source : mock — 1 article(s)');

// L'événement réseau, quand c'est lui qu'on attend.
await page.waitForResponse(r => r.url().endsWith('/api/items.json') && r.ok());
```

**La distinction qui compte** : un timeout Playwright est un **budget** appliqué à une
condition qui est réévaluée en boucle — pas une pause. `expect` sur un locator, `click`
qui attend que l'élément soit actionnable, `waitForResponse` qui attend la réponse :
tous *attendent quelque chose* et échouent avec un message utile quand ce quelque chose
n'arrive pas.

**Quand un délai fixe se justifie, et c'est rare :** quand il n'existe **aucun signal
observable** — une animation tierce, un debounce d'interface sans changement d'état.
Dans ce cas on le commente, on en fait un paramètre, et on ne le laisse jamais passer en
revue sans justification.

**Ce qu'on fait à la place en cas de doute** : `--repeat-each=10` sur le test suspect.
S'il est instable, c'est qu'il attend quelque chose qu'il n'a pas déclaré — et le plus
souvent, c'est une requête ou une animation oubliée.

**La phrase à retenir** : « un `sleep` ne dit pas "attends que ce soit prêt", il dit
"espère que ce le sera" — et un test ne marche pas à l'espoir. »

### 9. Comment diagnostiquez-vous un test instable ?

**On ne le répare pas au hasard : on le reproduit d'abord.** La fréquence est le premier
symptôme, et elle oriente tout le reste.

```bash
npx playwright test path/to/spec.ts --repeat-each=20 --project=chromium
npx playwright test path/to/spec.ts --workers=1        # l'ordre ou le parallélisme ?
npx playwright test --grep "le test" --trace on        # trace complète pour ce run
```

**La grille de lecture — on élimine dans cet ordre :**

| Symptôme | Cause probable | Vérification |
|---|---|---|
| Échoue seul, rarement | attente manquante, animation, réseau | trace : sur quoi il attend |
| Passe seul, échoue en suite | **état partagé, ordre, parallélisme** | `--workers=1`, puis suite complète |
| Échoue au 2e worker seulement | données non isolées (même compte, même enregistrement) | un jeu de données par worker |
| Échoue après 22 h | horloge, fuseau, date limite | fixer TZ et l'horloge |
| Échoue en CI seulement | charge, lenteur, fuseau du runner | trace du run CI, comparer les durées |
| Échoue sur un seul moteur | rendu, événements, focus | rejouer sur le moteur concerné |

**Les outils, dans l'ordre où on les ouvre :**

1. **La trace** (`trace: 'on-first-retry'`) : timeline, réseau, console, DOM avant/après
   l'action. Neuf fois sur dix, l'onglet réseau montre la requête en cours au moment du
   clic.
2. **Capture et vidéo** au moment de l'échec : ce que voit l'utilisateur, pas ce que dit
   la stack.
3. **`--repeat-each` et `--workers`** : le taux avant/après est la seule preuve que le
   correctif a marché.
4. **Les logs applicatifs** — côté serveur, l'erreur réelle n'est pas toujours celle
   que le test affiche.

**La méthode** : une hypothèse à la fois, un taux mesuré avant, un taux mesuré après.
Changer trois choses à la fois, c'est ne rien savoir.

**Et la question qu'on pose systématiquement** : est-ce que l'instabilité est dans le
test ou dans le produit ? Un clic qui envoie deux requêtes parce que l'application ne
désactive pas le bouton pendant le traitement est un **bug**, pas un test fragile.

**La phrase à retenir** : « je commence par le taux de reproduction, pas par le code —
c'est lui qui me dit si je cherche un problème de temps, de données ou d'ordre. »

### 10. Que faites-vous d'un `test.only` oublié en CI ?

**On fait en sorte qu'il ne puisse pas passer.** C'est la réponse en une ligne — et
elle se code, pas elle ne se recommande :

```ts
export default defineConfig({
  forbidOnly: !!process.env.CI,   // un .only oublié fait échouer le run
});
```

**Pourquoi c'est le pire des oublis** : `.only` ne casse rien, ne prévient pas, et
**désélectionne tous les autres tests en silence**. Un pipeline vert qui a exécuté un
test sur trois cents est plus dangereux qu'un pipeline rouge : il fabrique une fausse
confiance, et on livre.

**La prévention, en trois couches :**

| Couche | Moyen | Quand ça attrape |
|---|---|---|
| **Exécution** | `forbidOnly: !!process.env.CI` | au run, avant tout résultat |
| **Éditeur / commit** | règle de lint (`no-focused-test`), hook pre-commit | avant le push |
| **Revue** | un `.only` dans un diff est bloquant | à la lecture |

Les trois se justifient : la première protège, les deux autres évitent d'arriver jusqu'à
elle.

**Et la variante qui échappe à `forbidOnly`** : un `grep`, un `testMatch` ou un
`testIgnore` dans la configuration, qui filtre lui aussi en silence. La parade est
différente : **compter les tests**. `npx playwright test --list` donne l'inventaire ;
un contrôle en CI qui compare ce nombre à une référence détecte une sélection involontaire
que `forbidOnly` ne voit pas.

**Si ça a quand même fui :**

1. **Mesurer l'impact** — les derniers runs ont validé quoi ? Un run « vert » qui n'a
   exécuté qu'un test n'a validé qu'un test. On relance la suite complète avant toute
   conclusion.
2. **Corriger la cause**, pas le symptôme : pourquoi le `.only` a-t-il fleuri ? Une
   session de débogage laissée ouverte. D'où la règle de lint plutôt que la vigilance.
3. **Le dire si une livraison a été validée sur ce run** — c'est le seul point vraiment
   coûteux, et il ne se rattrape pas par du silence.

**La phrase à retenir** : « un `.only` qui passe, ce n'est pas un test qui réussit,
c'est un pipeline qui n'a pas posé la question. »

### 11. Comment garantissez-vous un environnement reproductible ?

**À trois niveaux, dans cet ordre — et le troisième est celui qu'on oublie.**

**1. L'outillage.** Versions exactes, pas de plage : `@playwright/test` épinglé,
`package-lock.json` commité, `npm ci` (et non `npm install`) en CI, Node fixé par
`.nvmrc` + `engines`, navigateurs installés à la version imposée par Playwright et
**mis en cache par la clé de cette version**. Le conteneur, s'il y en a un, est épinglé
par digest et pas par tag.

**2. Le système testé — et c'est là que tout se joue.** Une version applicative
identifiée (commit ou image), un **jeu de données seedé et stable**, une **horloge et
un fuseau fixés**, des services tiers simulés ou versionnés. Un banc parfaitement
reproductible sur une application dont les données changent tous les jours ne prouve
rien. Et chez un assureur, où les données ne se suppriment pas, ce n'est pas un détail :
il faut savoir **ce qui a été créé par le test** et **ce qui préexistait**.

**3. La preuve.** Un échec doit être rejouable ailleurs : trace, capture, vidéo,
numéro de commit, versions enregistrées dans le rapport. Le rapport qui ne dit pas sur
quelle version il a tourné est un rapport inutilisable six mois plus tard.

**Le vocabulaire, parce qu'il fait la différence :**

| Mot | Ce qu'il veut dire |
|---|---|
| **Reproductible** | même commit, même environnement → même résultat |
| **Déterministe** | deux exécutions successives donnent la même chose |
| **Hermétique** | aucun appel à l'extérieur : réseau, horloge, service tiers |
| **Idempotent** | rejouer ne change pas l'état |

**Ce que l'outillage ne garantit pas** : un test qui échoue au deuxième essai n'est pas
un problème d'installation, c'est un problème de déterminisme — données partagées,
horloge, réseau. Et un test qui échoue uniquement en CI n'est pas « l'environnement » :
c'est une différence de charge, de version ou de fuseau.

**La phrase à retenir** : « un environnement reproductible, c'est trois choses : un
outillage figé, un jeu de données stable, et un échec qu'on peut rejouer sur une autre
machine. »

### 12. Comment testez-vous le parcours non connecté quand la session est préchargée ?

**En déclarant l'état du test, pas en espérant qu'il soit vide.** Le projet charge un
`storageState` global : par défaut, tous les tests sont connectés. Un test anonyme doit
donc **retirer explicitement** cet état.

```ts
test.describe('parcours non connecté', () => {
  test.use({ storageState: { cookies: [], origins: [] } });  // état vide déclaré

  test('un mot de passe faux affiche une erreur', async ({ page }) => {
    const login = new LoginPage(page);
    await login.open();
    await login.login('nkoy', 'faux');
    await expect(login.error).toBeVisible();
  });
});
```

**Les quatre pièges, et pourquoi c'est presque toujours là que ça casse :**

1. **`test.use` se place au niveau du fichier ou du `describe`**, jamais dans le test —
   l'état est chargé avant l'exécution du corps.
2. **Vider le `localStorage` en cours de test ne suffit pas** : la page a déjà été
   servie avec la session ; il faut que le contexte soit neuf au démarrage.
3. **Une session côté serveur ne se vide pas avec le stockage du navigateur.** Vider le
   cookie espace le navigateur, pas la session serveur — un test de déconnexion doit
   appeler l'action de déconnexion et vérifier que la session est invalidée.
4. **Le cas « session expirée »** est un troisième état, distinct de « anonyme » : un
   jeton périmé dans le `storageState` doit renvoyer vers la connexion **sans perdre la
   saisie en cours**.

**Mais la vraie réponse est structurelle** : un état anonyme n'est pas une exception à
gérer, c'est une variante d'un état global. On pourrait aussi découper un projet
`chromium-anonymous` sans `storageState` — c'est plus explicite, au prix d'un projet de
plus. Ce qui compte, c'est que **chaque test déclare ce qu'il utilise**.

**La phrase à retenir** : « la session est un état comme un autre : elle se déclare par
test, elle ne s'hérite pas par défaut. »

## Les pièges rencontrés en le construisant (et ce qu'ils enseignent)

1. **Une fixture qui rejoue la connexion alors que la session existe déjà** : cinq
   tests tombent d'un coup, avec des timeouts à 30 s. Le symptôme fait croire à un
   problème de sélecteur ; la cause est dans la fixture. C'est exactement le genre de
   diagnostic qu'on te demandera en entretien.
2. **Deux exécutions concurrentes sur le même port** : le serveur de test reste
   attaché, la seconde échoue au démarrage. D'où `reuseExistingServer` en local et
   jamais en CI.
3. **Un test qui dépend de l'ordre** : la session enregistrée fait passer un test
   « connecté » après un test anonyme. L'isolation se déclare, elle ne s'espère pas.
4. **`new URL(...).pathname` renvoie un chemin encodé** : les espaces deviennent `%20`,
   le serveur répond 404 partout. Il faut `fileURLToPath()`. Trouvé en le portant sur
   une machine dont le dossier contient une espace — le genre de bug qu'on ne voit
   jamais chez soi.
