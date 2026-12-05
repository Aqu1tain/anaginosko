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

Quand `sens` et `traductions` se contredisent, `traductions` l'emporte.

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
12. Jamais de sens rare, jamais d'explication, jamais de renvoi.

## Le doute

`doute` vaut `1` quand ni `sens` ni `traductions` ne confirment ta glose, ou
quand tu hésites entre deux sens très différents. Sinon `0`.

## La sortie

Un fichier TSV, même ordre et même nombre de lignes que le lot, sans en-tête :

`n` · `lemme` · `glose` · `doute`

Recopie `n` et `lemme` tels quels. Rien d'autre dans le fichier.
