# Gatling et test de charge — questions d'entretien

Dix questions, réponse courte et réponse longue. Le rapport du run
([`RAPPORT.md`](RAPPORT.md)) sert d'illustration à plusieurs d'entre elles.

---

## 1. Qu'est-ce qu'un test de charge ?

**Court** : mesurer comment un service se comporte sous une charge donnée — et où il
commence à se dégrader.

**Long** : il répond à quatre questions distinctes : **combien** d'utilisateurs le
service supporte, **jusqu'où** la latence reste acceptable, **comment** il se comporte
dans la durée, et **quand** il casse. Il ne se confond pas avec le test de performance au
sens large, qui inclut aussi l'usage des ressources, la montée en charge et la stabilité
sous conditions variées.

---

## 2. Charge, stress, endurance, pic : les quatre tests

| Test | Question | Forme |
|---|---|---|
| **Charge** | le service tient-il le trafic nominal ? | charge constante ou progressive réaliste |
| **Stress** | où est la rupture ? | montée jusqu'à l'échec |
| **Endurance (soak)** | tient-il dans le temps ? | charge nominale plusieurs heures |
| **Pic (spike)** | résiste-t-il à un pic brutal ? | montée instantanée, puis retour |

Chacun a son usage : le soak révèle les fuites mémoire, le stress la limite, le spike la
capacité à absorber un événement — promotion, mailing, ouverture de campagne.

---

## 3. Comment construit-on un scénario réaliste ?

**Court** : un parcours d'utilisateur, avec des pauses, des données variées et des
corrélations.

**Long** : trois choses qu'on oublie souvent. Le **pense-temps** : sans pause, on génère
un trafic qu'aucun humain ne produit. La **corrélation** : un jeton, un identifiant de
session, un nonce — ce qui est renvoyé par une réponse et renvoyé à la suivante. Et les
**données** : des jeux distincts par utilisateur, sinon on teste un seul compte (et on
rafraîchit le cache). Un scénario qui ne fait que des GET sans paramètre ne teste pas
grand-chose.

---

## 4. Modèle ouvert ou fermé ?

**Court** : ouvert = les arrivées sont indépendantes des temps de réponse ; fermé = un
nombre fixe d'utilisateurs qui bouclent.

**Long** : c'est le choix le plus important, et le moins compris.

| Modèle | Injection | Ce qu'il dit |
|---|---|---|
| **Ouvert** | `constantUsersPerSec(50)` | 50 nouveaux utilisateurs arrivent par seconde, que le service réponde vite ou non |
| **Fermé** | `constantConcurrentUsers(50)` | 50 utilisateurs sont connectés et enchaînent des requêtes |

Si le service ralentit en modèle ouvert, la charge reste la même et la latence grimpe
jusqu'à l'effondrement. En fermé, le service qui ralentit réduit le débit — la surcharge
se régule toute seule. Le modèle **décide de ce que tu observes** : un test fermé peut
passer sous le stress alors que le service ne tiendrait pas une vraie arrivée de trafic.

---

## 5. Pourquoi les percentiles plutôt que la moyenne ?

**Court** : la moyenne lisse les extrêmes ; le percentile dit ce que l'utilisateur
ressent.

**Long** : 100 requêtes à 100 ms et une requête à 10 secondes donnent une moyenne de
198 ms — qui ne décrit personne. Le p95 à 100 ms dit que 95 % sont bien servis ; le p99
à 10 secondes dit que 1 % souffre. Les deux se lisent ensemble : **p95 pour le vécu
courant, p99 pour la queue**. Et attention au petit échantillon : un p99 sur 220 requêtes,
c'est le 3ᵉ résultat le plus lent.

---

## 6. Comment lit-on un rapport Gatling ?

**Court** : global → stats → percentiles dans le temps → débit → débit contre latence.

**Long** : l'ordre de lecture compte. D'abord **Global** (volume, OK/KO, durée). Ensuite
les **stats** : p50, p95, p99, max, écart-type. Le graphique des **percentiles dans le
temps** est le plus utile : une courbe plate signale un service qui tient, une pente une
saturation. Le **débit** dit ce que le scénario a imposé — pas la capacité. Enfin
**temps de réponse contre débit** : on y cherche le **genou**, le point où la latence
décolle. Le [rapport commenté](RAPPORT.md) détaille chacun de ces écrans.

---

## 7. Qu'est-ce que la loi de Little, et pourquoi elle surprend ?

**Court** : `concurrence = débit × temps passé`. D'où des utilisateurs simultanés bien
moins nombreux qu'on ne croit.

**Long** : si on injecte 10 utilisateurs par seconde et que chacun passe 0,3 seconde dans
le scénario, il y a en moyenne **3 utilisateurs simultanés** — pas 10. C'est ce que
montre le rapport : plateau d'injection à ~10/s, simultanés à 4 (les 300 ms de
pense-temps plus la durée de la requête). Confondre les deux conduit à sous-worker les
tests ou à mal dimensionner une charge.

---

## 8. Comment arrête-t-on un test de charge ?

**Court** : quand le genou apparaît, ou quand une erreur ou une latence dépasse le seuil.

**Long** : on fixe l'objectif **avant** le run : p95 < 300 ms, 0 % d'erreur, 1 000 req/s
— peu importe les chiffres, ils doivent être écrits. Le test s'arrête au premier seuil
franchi, ou au **genou** de la courbe débit-latence. On monte par paliers : 10, 50, 100,
200 utilisateurs, avec un pallier de tenue à chaque fois. Sans seuil, un test de charge
ne peut pas échouer — donc il ne prouve rien.

---

## 9. Gatling ou JMeter, ou NeoLoad ?

**Court** : le même métier sous trois formalismes. Gatling : le scénario est du code ;
JMeter : une interface et des fichiers ; NeoLoad : un outil commercial.

**Long** : les concepts sont identiques — scene/simulation, injection, corrélation,
extraction, assertions, rapports. Ce qui change : Gatling se versionne en Git et s'intègre
en CI sans interface, ce qui plaît aux équipes techniques ; JMeter s'utilise sans écrire
de code ; NeoLoad apporte un report et une gestion de campagnes. La question d'entretien
n'est pas « lequel est le meilleur » mais **« lequel l'équipe peut-elle maintenir »**.

---

## 10. Comment intègre-t-on un test de charge en CI ?

**Long** — les quatre règles :

1. **Seuils dans le build** : `gatling.sh` avec des assertions sur p95 et le taux
   d'erreur — un test rouge bloque la fusion, comme les tests fonctionnels.
2. **Environnement dédié** : jamais la production, jamais la pré-production partagée
   sans prévenir — un test de charge modifie le cache, les connexions, les disques.
3. **Rapports en artefacts** : le rapport HTML et les logs sont conservés, sinon un échec
   nocturne n'est pas diagnosticable le matin.
4. **Pas à chaque commit** : le test de charge tourne la nuit ou sur déclenchement. Un
   scénario de charge sur chaque commit coûte plus qu'il ne rapporte et transforme la
   CI en machine à flaky.

## La phrase à retenir

> « Un test de charge ne dit pas si le service est bon : il dit à partir de quand il ne
> l'est plus. »
