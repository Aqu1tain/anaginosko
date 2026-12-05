# Gloses d'interlinéaire : consigne

Tu écris, pour chaque lemme grec d'un lot, la glose française courte qui sera
affichée sous chaque occurrence du mot dans un interlinéaire de la Bible. La même
glose sert dans le Nouveau Testament et dans la Septante. Le lecteur apprend le
grec : la glose doit lui donner le sens du mot d'un coup d'œil, sans le tromper.

## Le lot

Un fichier TSV, une ligne par lemme :

`n` · `lemme` · `nature` · `sens` · `traductions` · `exemple`

- `sens` : début de la notice du dictionnaire Bailly, parfois vide. Il donne
  d'abord les sens du grec classique, qui ne sont pas toujours ceux de la Bible.
- `traductions` : les mots français les plus liés à ce lemme dans les versets où
  il apparaît, chacun suivi de la part de ces versets qui le contiennent, en %.
  C'est la meilleure preuve de l'usage biblique. Elle mêle les deux corpus : un
  mot à 45 % devant un autre à 17 % dit quel sens domine. Les formes sont
  conjuguées ou au pluriel (« dit », « mains ») : ramène-les à la forme de base.
  Quelques mots n'y sont que des voisins fréquents (« dans », « tout ») : écarte-les.
- `exemple` : un verset où le mot apparaît, pour les mots rares seulement.

Pour un mot fréquent, `traductions` l'emporte sur `sens` quand ils se
contredisent. Pour un mot rare (celui qui a un `exemple`), c'est l'inverse : ses
`traductions` reposent sur un ou deux versets et peuvent venir d'un mot voisin.
Appuie-toi alors sur `sens` et vérifie dans l'exemple.

## La glose

1. En français, sans point final, sans grec, sans guillemets. En minuscules,
   sauf « Dieu » et « Seigneur ».
2. Un sens, deux au plus séparés par une virgule. Le sens le plus courant dans
   la Bible d'abord. Vingt-quatre caractères au plus.
3. Le second sens n'est là que s'il ajoute quelque chose : un autre emploi
   fréquent du mot (« puissance, armée », « ou, que »), jamais un synonyme du
   premier (« quand, lorsque »).
4. Verbe : à l'infinitif (« dire », « être », « venir »).
5. Nom : au singulier, sans article (« parole », « commencement »).
6. Adjectif : au masculin singulier (« saint », « grand »).
7. Article, pronom, préposition, conjonction, adverbe : l'équivalent français le
   plus simple, avec l'emploi secondaire quand il est fréquent (« et, aussi »,
   « personne, rien »).
8. Deux mots grecs voisins reçoivent des gloses distinctes. Ne donne pas à un
   mot le sens propre d'un autre : « enfant » pour τέκνον et « fils » pour υἱός,
   « de nouveau » pour πάλιν et « encore » pour ἔτι.
9. Parenthèses : seulement pour une particule sans équivalent français, dont on
   donne le rôle en deux mots au plus, par exemple `(éventuel)`. Dès qu'un
   équivalent existe, on le donne sans parenthèses (« ne … pas »).
10. La virgule ne sépare que deux sens. Une expression reste entière :
    « ne … pas », « soi-même », « grand prêtre », « les uns les autres ».
11. Un mot passé tel quel en français se glose par ce mot : « amen », « sabbat ».
12. Un mot ne prend pas le sens d'une locution où il figure : πρόσωπον est
    « face », pas « devant » (πρὸ προσώπου).
13. Glose le sens du mot, pas une traduction vieillie ou interprétative des
    Bibles françaises : σπέρμα « descendance, semence », pas « race » ; ᾅδης
    « séjour des morts », pas « enfer ». Évite aussi un mot français devenu
    ambigu (« embrasser », « violer »).
14. Verbe surtout intransitif ou moyen : forme pronominale (καθίζω
    « s’asseoir », κραταιόομαι « se fortifier »).
15. Un composé ou un dérivé a son sens propre, pas celui de son simple :
    ἐπιγινώσκω « reconnaître », χιλιάς « millier ».
16. Une forme figée ou substantivée très fréquente donne son sens au lemme :
    ἱερός « temple, sacré » (τὸ ἱερόν).
17. Un sens du Nouveau Testament ne doit pas manquer, même rare, quand la
    Septante en a un autre : ὄρνις « oiseau, poule ».
18. Dans la Septante, un mot grec qui rend un terme hébreu technique prend le
    sens de ce terme : προσήλυτος « étranger, prosélyte », σκῆπτρον « sceptre,
    tribu ». Une translittération de l'hébreu au sens établi reçoit ce sens :
    ἐλωΐ « mon Dieu », θααλα « rigole ».
19. Verbe surtout passif : le sens du passif (αἰσχύνω « avoir honte », ἐξίστημι
    « être stupéfait »). Dans une glose verbale à deux sens, chacun est un
    infinitif complet (« être malade, être faible »), et l'actif et le
    pronominal d'un même verbe ne font pas deux sens.
20. Un mot français ambigu seul reçoit un complément : « siège d’une ville »,
    « aire de battage », « sonner de la trompette ». Une mesure ou un objet du
    culte prend son terme français usuel : « empan », « épha », « métrète ».
21. Le composé, le doublet ou le synonyme rare d'un mot courant reçoit une glose
    un peu différente de la sienne : δακρύω « verser des larmes » face à κλαίω
    « pleurer ». Mais la variante graphique, attique ou poétique d'un mot connu
    reçoit exactement sa glose : νεώς « temple », γαῖα « terre ».
22. Un mot de valeur neutre garde une glose neutre : ἀνταπόδομα « rétribution »,
    pas « récompense ».
23. Si l'exemple montre un autre mot que le lemme (lemmatisation fautive),
    glose le lemme d'après `sens` et mets le doute à 1.
24. Jamais de sens rare hors de la Bible, jamais d'explication, jamais de renvoi.

## Le lexique déjà validé

Quand on te fournit `lexique-valide.tsv` (lemme, glose des mots les plus
fréquents), sers-t'en pour deux choses : ne donne pas à un mot du lot le premier
sens déjà porté par un mot fréquent d'une autre famille, et garde la même racine
française à l'intérieur d'une famille (οἰκτείρω « avoir compassion » comme
οἰκτιρμός « compassion »).

## Les noms propres

Leurs lots ont d'autres colonnes : `n` · `lemme` · `translittération` ·
`candidats` · `occurrences`. Les candidats sont les noms français les plus liés
aux versets du lemme, le plus probable d'abord.

- La glose est la forme française du nom, avec sa majuscule : celle des
  candidats quand l'un d'eux désigne bien cette personne, ce lieu ou ce peuple,
  sinon la forme française usuelle.
- Un nom de peuple est au singulier : « Lévite », « Égyptien », « Grec ».
- Un seul nom, sans second sens, sauf quand le lemme désigne deux réalités
  courantes : « Judas, Juda ».
- `doute` vaut `1` quand aucun candidat ne convient et que tu ne connais pas la
  forme française.

## Le doute

`doute` vaut `1` quand ni `sens` ni `traductions` ne confirment ta glose, ou
quand tu hésites entre deux sens très différents. Sinon `0`.

## La sortie

Un fichier TSV, même ordre et même nombre de lignes que le lot, sans en-tête :

`n` · `lemme` · `glose` · `doute`

Recopie `n` et `lemme` tels quels. Rien d'autre dans le fichier.
