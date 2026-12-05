# Règles tirées des relectures

Chaque relecture laisse ici ce qu'elle a appris, pour que la même erreur ne soit
pas rejugée au lot suivant. Une règle va à l'un de trois endroits :

- **consigne** : ce que le rédacteur doit savoir, reporté dans `consigne.md` ;
- **contrôle** : ce qui se vérifie sans modèle, dans `check-glosses.mjs` ou à la
  fusion ;
- **lexique** : un choix de vocabulaire tranché une fois, plus bas.

## Pilote (200 lemmes les plus fréquents du NT)

Rédaction Haiku, 28 corrections d'Opus, 8 du lecteur final.

| Règle | Exemple | Où |
| --- | --- | --- |
| La Septante compte autant que le NT : un sens fréquent là-bas ne doit pas manquer | δύναμις « puissance, armée », ἐκκλησία « assemblée, église » | consigne (préambule), preuves (`traductions` mêle les deux corpus) |
| Deux mots voisins ont des gloses distinctes | τέκνον « enfant », pas « fils » ; πολύς « nombreux », pas « grand » | consigne 8 |
| Le second sens ajoute un emploi, pas un synonyme | ὅταν « quand, chaque fois que » | consigne 3 |
| Un mot-outil garde son emploi secondaire fréquent | καί « et, aussi », οὐδείς « personne, rien » | consigne 7 |
| L'ordre suit la fréquence biblique | καλός « bon, beau », πληρόω « remplir, accomplir » | consigne 2, preuves (les % donnent l'ordre) |
| Majuscule à « Dieu » et « Seigneur », nulle part ailleurs | θεός « Dieu », πνεῦμα « esprit, souffle » | consigne 1, contrôle |
| Parenthèses réservées aux particules sans équivalent | μή « ne … pas », pas « (négation) » | consigne 9, contrôle |
| Une preuve fausse est pire que pas de preuve : pas de notice de renvoi ni de préfixe | τέ recevait la notice de σύ, ἄν celle du préfixe privatif | preuves (`sense`) |
| Le verset le plus court ne montre pas le mot : préférer la statistique sur tous ses versets | λόγος illustré par un verset sans « parole » | preuves (`traductions`) |
| Un verbe conjugué ne contient pas son infinitif : ne chercher la glose dans les preuves que pour les noms et les adjectifs | « être » absent de « était » : 20 fausses alertes sur 25 | contrôle |
| Apostrophe typographique partout | « quelqu’un », « jusqu’à » | contrôle (à la fusion) |

## Pilotes comparatifs (mêmes 200 lemmes, preuves statistiques)

Six passes Haiku : un lot de 200, le même mélangé, quatre lots de 50.

| Constat | Mesure | Conséquence |
| --- | --- | --- |
| La taille du lot ne change pas la justesse | premier sens juste : 83 %, 85 % et 84 % | lots de 400 |
| Le coût est surtout fixe par agent | 74 000 tokens pour 50 lemmes, 100 000 pour 200 | le moins d'agents possible |
| La statistique corrige seule les erreurs de corpus | δύναμις « armée », ἐκκλησία « assemblée », βασιλεία « règne » retrouvés sans Opus | preuves (`traductions`) |
| Elle ne distingue pas deux mots voisins et suit une traduction libre | ἀνήρ « mari, homme », ἀμήν « en vérité » | relecture Opus maintenue sur les mots fréquents |
| Deux passes indépendantes divergent sur 31 % des lemmes, qui contiennent 57 % des écarts | 46 écarts sur 81 | bon signal pour choisir quoi relire, insuffisant seul |
| Une expression coupée par une virgule devient deux faux sens | « soi, même », « ne, pas » | consigne 10 |
| Un mot translittéré garde sa forme française | ἀμήν « amen » | consigne 11 |

## Lot 01 (400 lemmes fréquents) et échantillon de 200 mots rares

Rédaction Haiku, relecture Opus de toutes les gloses.

| | Fréquents | Rares |
| --- | --- | --- |
| Gloses corrigées | 79 sur 400 | 40 sur 200 |
| Premier sens faux ou trompeur | 9 (2 %) | 18 (9 %) |
| Corrections signalées d'avance (doute ou contrôle) | 7 sur 79 | 16 sur 40 |

Les mots rares sont plus souvent faux que les fréquents : leurs preuves tiennent
à un ou deux versets. Le doute déclaré et le contrôle ne prédisent pas les
corrections : on ne peut pas choisir d'avance quoi relire.

| Règle | Exemple | Où |
| --- | --- | --- |
| Un mot ne prend pas le sens d'une locution où il figure | πρόσωπον « face », pas « devant » ; μέσος « milieu » | consigne 12 |
| Le sens du mot, pas une traduction vieillie ou interprétative | σπέρμα « descendance, semence » ; ᾅδης « séjour des morts » | consigne 13 |
| Pas de mot français devenu ambigu | ἐναγκαλίζομαι : « embrasser » se lit « donner un baiser » | consigne 13 |
| Verbe intransitif ou moyen : forme pronominale | καθίζω « s’asseoir », ἀφίστημι « s’éloigner » | consigne 14 |
| Un composé a son sens propre | ἐπιγινώσκω « reconnaître », ἀμπελών « vignoble » | consigne 15 |
| Une forme figée très fréquente donne son sens | ἱερός « temple, sacré », χαίρω « se réjouir, salut » | consigne 16 |
| Un sens du NT ne doit pas manquer, même rare | βασκαίνω « envier, ensorceler », ὄρνις « oiseau, poule » | consigne 17 |
| Un nom propre que le mot désigne ne suffit pas seul | ἀλλόφυλος « philistin, d’autre race » | relecture |
| Mot rare : un mot à 100 % dans les preuves peut traduire un voisin | ψίθυρος : « fourbe » rendait δίγλωσσος | consigne (préambule du lot) |
| Deux lemmes avec le même premier sens sont signalés avant livraison | θυμός et ὀργή « colère », ἔτος et ἐνιαυτός « année » | contrôle (à la fusion) |

## Gloses par forme

Quand un lemme regroupe des formes que le français ne peut pas rendre par un
seul mot, la glose dépend de la forme. Ces cas se traitent à la main, ils sont
peu nombreux.

| Lemme | Cas | Glose |
| --- | --- | --- |
| σύ | singulier | tu, toi |
| σύ | pluriel (ὑμεῖς, rangé sous σύ dans le NT) | vous |
| ἐγώ | singulier | je, moi |
| ἐγώ | pluriel (ἡμεῖς, rangé sous ἐγώ dans le NT) | nous |
| δέω | δεῖ, ἔδει, δέον (rangés sous δέω dans le NT) | falloir |

## Lexique

Choix tranchés, à respecter dans toute la famille du mot.

| Lemme | Glose | Raison |
| --- | --- | --- |
| θεός | Dieu | presque toutes les occurrences |
| κύριος | Seigneur, maître | les deux emplois sont courants |
| λόγος | parole, discours | sens biblique avant le sens classique (« raison ») |
| ἐκκλησία | assemblée, église | « assemblée » dans la Septante |
| δύναμις | puissance, armée | « armée » très fréquent dans la Septante |
| πίστις | foi, fidélité | « fidélité » indispensable dans la Septante |
| ἄνθρωπος / ἀνήρ | homme, être humain / homme, mari | à distinguer |
| υἱός / τέκνον | fils / enfant | à distinguer |
| πάλιν / ἔτι | de nouveau / encore | à distinguer |
| ὅτε / ὅταν | quand / quand, chaque fois que | à distinguer |
| οὐδείς, μηδείς | personne, rien | même glose, le neutre compte |
| ἐξουσία | autorité, pouvoir | « pouvoir » d'abord prêterait à confusion avec δύναμαι |
| μέλλω | être sur le point de | « devoir » est trompeur |

## Cas laissés ouverts

- δοῦλος « serviteur, esclave » : l'ordre se discute (esclave dans le NT,
  serviteur du roi dans la Septante). À faire trancher par Biblion.
- νεκρός et θάνατος portent tous deux « mort » : le français distingue l'adjectif
  du nom par le contexte.
- Synonymes sans distinction française nette, laissés avec la même glose :
  ἐνώπιον, ἐναντίον, ἔναντι et ἔμπροσθεν « devant » ; πύλη et θύρα « porte » ;
  κρίσις et κρίμα « jugement » ; βοάω et κράζω « crier » ; βούλομαι et θέλω
  « vouloir » ; προσφέρω et ἀναφέρω « offrir ».
- δεξιός « droit » et εὐθύς « droit, aussitôt » : faut-il « de droite » ?
- πείθω : « persuader » (NT) ou « se fier » (Septante) en premier ?
- ἐπιστρέφω « revenir, se convertir » : « se tourner » serait moins théologique.
- ὑπάρχω « être, avoir » : signaler τὰ ὑπάρχοντα « biens » ?
- Translittérations sans sens établi : ισανα, χεττιιν ; μύλν, peut-être une
  forme corrompue de μύλος.
- σπερματίζω : « monter en graine » (Ex 9, 31) et « concevoir » (Lv 12, 2) ne
  tiennent pas ensemble en 24 caractères.
