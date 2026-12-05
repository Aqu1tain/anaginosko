# Audit de la morphologie de la Septante

5 décembre 2026. Les analyses de `public/lxx/<livre>/<chapitre>.json` viennent de la
morphologie automatique CCAT (dépôt `eliranwong/LXX-Rahlfs-1935`). L'audit porte sur les
586 975 mots, après la relecture d'Isaïe 1 qui avait trouvé 28 erreurs.

## Résumé

- 2 232 analyses corrigées dans 782 chapitres de 54 livres, soit 0,38 % des mots. Avec les
  28 d'Isaïe 1, `data/lxx-morph-overrides.json` compte 2 260 règles.
- Taux d'erreur mesuré par relecture complète de cinq chapitres : de 1,4 % à 7,0 % selon le
  genre du texte, 2,6 % sur l'ensemble des cinq.
- Les passes mécaniques rattrapent au mieux un quart à un tiers des erreurs qu'une relecture
  trouve. Le reste (neutres sujet ou complément, genre des pronoms, accords à distance)
  demande de lire la phrase.
- Relire toute la Septante par agents coûterait environ 40 à 45 millions de tokens.

## Taux d'erreur mesuré

Chaque mot fléchi a été lu dans son verset par un agent, sans autre source que le chapitre.
Une erreur « sûre » est établie par la forme ou par la syntaxe ; un cas « douteux » admet une
autre lecture et n'a pas été corrigé.

| Chapitre | Mots | Erreurs sûres | Taux | Douteux | Dont vues par les passes mécaniques |
| --- | ---: | ---: | ---: | ---: | ---: |
| Genèse 22 | 543 | 8 | 1,5 % | 1 | 2 |
| 4 Règnes 5 | 778 | 18 | 2,3 % | 2 | 6 |
| Psaume 103 | 440 | 31 | 7,0 % | 2 | 7 |
| Ézéchiel 37 | 691 | 10 | 1,4 % | 2 | 5 |
| Sagesse 7 | 436 | 8 | 1,8 % | 0 | 2 |
| Total | 2 888 | 75 | 2,6 % | 7 | 22 |
| Isaïe 1, état d'origine (contrôle) | 582 | 31 | 5,3 % | 2 | |

Contrôle du relecteur : sur Isaïe 1 dans son état d'origine, l'agent a retrouvé les 28 erreurs
déjà connues, plus 3 articles (τὰ σάββατα, τὸ στόμα, τὸ ἀργύριον) restés au mauvais cas.

Par type, sur les 75 erreurs des cinq chapitres :

| Type | Nombre | Part |
| --- | ---: | ---: |
| Genre : adjectif ou participe (14), pronom (11), nom (4), article (3) | 32 | 43 % |
| Cas : neutre nominatif ou accusatif (22), autre (2) | 24 | 32 % |
| Verbe : mode (5), temps (4), personne (2), voix (1) | 12 | 16 % |
| Nombre | 4 | 5 % |
| Lemme faux qui fausse l'analyse | 3 | 4 % |

La prose narrative et la prose grecque tournent autour de 1,5 à 2,3 %. La poésie (psaume,
Isaïe 1) monte à 5 à 7 % : sujets neutres étiquetés accusatif, pronoms au mauvais genre.
En appliquant ces deux fourchettes aux livres (32 % du texte est poétique ou prophétique),
la Septante contiendrait 15 000 à 22 000 analyses fausses. Six chapitres ne donnent qu'un
ordre de grandeur.

## Passes mécaniques

| Passe | Corrections |
| --- | ---: |
| Verbes : terminaison rare pour l'analyse donnée, même forme analysée autrement ailleurs, combinaisons impossibles | 858 |
| μέσος après préposition (ἐν μέσῳ, ἀνὰ μέσον, ἐκ μέσου) : neutre | 405 |
| Accord du mot qui suit l'article (genre, cas, nombre) | 227 |
| Noms dont le genre s'écarte de celui du lemme | 181 |
| Article ambigu (τῶν, τοῦ, τῷ, τοῖς) aligné sur son nom | 156 |
| ἀνθ᾿ ὧν : relatif neutre | 95 |
| Nominatif après une préposition | 54 |
| Article de l'infinitif substantivé : neutre | 49 |
| Pronoms : analyse impossible pour la forme (αὐτόν neutre, τί féminin, οὗ féminin) | 39 |
| Article étiqueté contre sa forme (τὸν neutre, τὰ singulier) | 32 |
| Neutres pluriels en -α étiquetés singulier (ὕδατα, τέρατα), πάντα | 48 |
| Adjectif entre l'article et son nom | 13 |
| Relecture des cinq chapitres et d'Isaïe 1 (dont 22 que les passes ci-dessus trouvaient aussi) | 75 |

Verbes : 1 592 formes suspectes sur 95 595, 858 corrigées (mode 278, voix 225, temps 222,
personne ou nombre 104, cas ou genre d'un participe 29). Exemples : parfaits et imparfaits
donnés comme aoristes (ἠρίστα, ᾠκοδομήκατε), aoristes passifs donnés comme actifs (ἐμνήσθη,
ἐρράγησαν), futurs donnés comme impératifs (φάγεσθε, πεσεῖσθε), impératifs donnés comme
subjonctifs (μνήσθητε, εὐφράνθητε), ζῇ κύριος au subjonctif, infinitifs et impératifs moyens
en -σαι confondus malgré l'accent. Les trois εἰμί « à l'aoriste » : ἤμην et ἤτω sont
corrigés, ἦ est la particule (lemme faux, laissé).

Laissé tel quel, parce que la forme ne tranche pas : εἴπατε indicatif ou impératif, -σω futur
ou subjonctif aoriste hors contexte net, moyen ou passif au présent et au parfait, noms de
genre commun (κάμηλος, βοῦς, ὄνος, παῖς), hétéroclites (σῖτα, δεσμά, ζυγός et ζυγόν, ἔλεος),
noms propres indéclinables, ἕως οὗ.

Contrôles : sur 81 formes verbales triées deux fois, 43 décisions identiques sur 44 ; 56
corrections de l'agent relues, 56 justes ; après application, 2 232 analyses ont changé et
aucun autre champ. `node scripts/apply-morph-overrides.mjs` ne change rien au second passage.

## Ce qui reste

- L'essentiel des erreurs : neutres nominatif ou accusatif, genre des pronoms et des adjectifs
  loin de leur nom. Seule une relecture les trouve.
- Lemmes ou natures faux, hors de portée d'une règle d'analyse : ὠσὶ donné comme εἰμί (οὖς,
  3 fois), ἦ particule donnée comme εἰμί (1 S 24,17 ; 26,17), εἴτε donné comme verbe
  (Is 30,21), παιδία sous παιδεία (5 fois), πυρὰς sous πῦρ (Jdt 7,5), ἀρτὰ sous ἄρτος
  (Nb 4,27), βάρεων sous βάρος, ἐκθλιβῇ (Mi 7,2), ἀπήντα sous ἀπατάω (1 M 11,68),
  ἐπεπόθησα sous πείθω (Ps 118,174), ἐπιόντα sous πίνω (Od 2,29), αὐτοῦ adverbe (Gn 22,5),
  ἐγλύφην donné comme nom et εἰκὼν comme participe (Sg 7,1.26), προσθῇ, ἐξελῇ, ἐστέρηνται,
  βοηθήσει, ἴσθι, κατεστεμμένοι.
- Les 7 cas douteux des cinq chapitres.

## Coût d'une relecture complète

Mesuré sur les six relectures : 86 000 à 106 000 tokens par chapitre de 440 à 780 mots, soit
environ 68 000 tokens fixes par agent et 49 par mot. Durée : 45 secondes à 2 minutes 30.
Le tri des 1 342 formes verbales a coûté 257 000 tokens. Total dépensé pour cet audit en
agents : 834 000 tokens.

Pour les 586 975 mots (1 142 chapitres) :

| Découpage | Agents | Tokens |
| --- | ---: | ---: |
| Un chapitre par agent | 1 142 | environ 106 M |
| Lots de 3 000 mots | environ 200 | environ 42 M |
| Lots de 6 000 mots | environ 100 | environ 35 M |
| Poésie et prophètes seuls (185 000 mots), lots de 3 000 mots | environ 60 | environ 13 M |

Ajouter 1 à 2 M pour contrôler et intégrer les résultats. La justesse n'a été mesurée que
sur des lots d'un chapitre : un pilote à 3 000 puis 6 000 mots dirait si elle tient. Les
relectures ont tourné sur le modèle de la session ; un modèle moins cher n'a pas été essayé.
Commencer par la poésie et les prophètes traiterait un tiers du texte pour plus de la moitié
des erreurs attendues.

## Fichiers

- Règles : `data/lxx-morph-overrides.json` (`ref`, `form`, `morph`, `note`, `by`, `occurrence`).
- Application : `node scripts/apply-morph-overrides.mjs`, rejoué à la fin de `scripts/build-lxx.mjs`.
- La production ne reçoit ces chapitres que par « Mettre en prod » avec `sync_lxx_books`.
