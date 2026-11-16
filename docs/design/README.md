# Design de l'application

Ce document explique le design général de l'**Atelier sous-marin animé** : le but, les écrans (wireframes et maquette), les choix ergonomiques et le test avec des utilisateurs.

## 1. But et public

Permettre à n'importe quel visiteur, sans compte ni explication, de **dessiner une créature marine** et de la **voir nager** dans un aquarium partagé. Public visé : tout le monde, y compris sur téléphone.

L'application est **mono-fonction et en deux pages** :

| Page | Adresse | But |
|---|---|---|
| Dessiner | `/` | Réaliser un dessin et l'envoyer |
| Aquarium | `/aquarium` | Voir tous les dessins acceptés nager |

La cohérence entre les deux pages est assurée par des **composants réutilisés** : même barre de navigation, mêmes boutons, mêmes couleurs de message.

## 2. Parcours de l'utilisateur

1. J'arrive sur la page **Dessiner**.
2. Je choisis une couleur et un outil, je dessine.
3. Je clique sur **Envoyer mon dessin**.
4. Un message m'indique : analyse en cours, puis dessin accepté ou refusé.
5. Si accepté, un lien me propose de **voir l'aquarium** où ma créature nage.

## 3. Wireframes (structure)


| Écran | Image |
|---|---|
| Dessiner | ![wireframe dessiner](wireframe-dessiner.png) |
| Aquarium | ![wireframe aquarium](wireframe-aquarium.png) |



## 4. Maquette (apparence)


| Écran | Image |
|---|---|
| Dessiner, | ![](maquette-dessiner.png) |
| Aquarium  | ![](maquette-aquarium.png) |

## 5. Design général

### Couleurs

| Rôle | Couleur | Utilisation |
|---|---|---|
| Bleu principal | `#0b3d91` | Barre de navigation, bouton principal, bordure du canevas |
| Bleu clair | `#bfe9ff` | Fond de l'aquarium, bouton secondaire |
| Texte | `#12263a` | Tout le texte |
| Succès | `#1b7f4b` | Message « dessin validé » |
| Erreur | `#b3261e` | Messages de refus et d'erreur |

Les couleurs du pinceau (8 pastilles) sont : noir, bleu foncé, bleu, vert, jaune, orange, rouge, violet.

### Police, espacements, ton

- Police : police système (`system-ui`), lisible sur tous les appareils.
- Espacements réguliers (multiples de 4 px), coins arrondis sur tous les blocs.
- Ton marin et bienveillant : on ne dit jamais « tu as fait une erreur », mais « tu peux en dessiner un autre ».

### Composants (correspondance avec le code)

| Composant de la maquette | Composant React |
|---|---|
| Barre de navigation | `NavBar.jsx` |
| Canevas | `DrawingCanvas.jsx` |
| Couleurs | `ColorPalette.jsx` |
| Outils | `ToolPanel.jsx` |
| Aquarium | `Aquarium.jsx` |
| Page Dessiner / Page Aquarium | `DrawPage.jsx` / `AquariumPage.jsx` |

## 6. Choix ergonomiques et leur raison

| Choix | Raison |
|---|---|
| Le canevas occupe la plus grande place, à gauche | C'est l'action principale de la page |
| Les outils sont groupés dans une colonne à droite | Tout est visible sans défiler ; les outils ne cachent pas le dessin |
| Un seul gros bouton plein pour « Envoyer mon dessin » | L'action principale doit être évidente ; les autres boutons sont discrets (contour) |
| Message d'état juste sous le bouton d'envoi | Le retour apparaît là où l'utilisateur regarde déjà |
| Message de refus qui propose de recommencer | Rassurer au lieu d'accuser |
| État vide de l'aquarium avec un lien vers le dessin | Éviter une page vide sans issue |
| Sur mobile, la colonne d'outils passe sous le canevas | Le canevas garde toute la largeur de l'écran |

### Messages affichés

| Situation | Texte |
|---|---|
| Envoi en cours | « Analyse de ton dessin en cours... » |
| Dessin accepté | « Dessin validé ! Il nage maintenant dans l'aquarium. » |
| Dessin refusé | « Ce dessin n'a pas été accepté par la modération. Tu peux en dessiner un autre. » |
| Erreur | « Une erreur est survenue, réessaie dans un instant. » |
| Aquarium vide | « L'aquarium est vide. Dessine la première créature ! » |



