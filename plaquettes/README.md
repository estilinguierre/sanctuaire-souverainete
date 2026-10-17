# 🗂️ Plaquettes pédagogiques — FR · PT-BR · EN

Plateforme de cartes pédagogiques trilingues (français, português do Brasil, english) à imprimer en **A4 paysage**.

## Ouvrir
- En ligne (GitHub Pages) : `…/plaquettes/`
- En local : double-cliquer sur `plaquettes/index.html` (aucune installation, fonctionne hors-ligne)
- Lien direct vers des séries : `index.html#ferme,savane,couleurs`

## Contenu
6 familles · 31 matières · 49 séries · 375 cartes

| Famille | Matières |
|---|---|
| 1 · Découvrir le monde | Animaux & monde vivant (7 séries animales), Plantes & jardin, Corps humain & santé, Temps, saisons & météo |
| 2 · Vie quotidienne | Objets & mobilier, Matériel, atelier & outils, Alimentation & cuisine, Transports & mobilité |
| 3 · Société & citoyenneté | Métiers & orientation, Émotions & compétences sociales, Ville & services, Histoire & patrimoine, Économie |
| 4 · Territoires | Pays & géographie, Terre & géologie, Espace & astronomie, Écologie & environnement |
| 5 · Fondations | Couleurs & nuances, Formes & repères spatiaux, Mathématiques & logique, Lecture & écriture, Langues & communication |
| 6 · Sciences & techniques | Sciences & expériences, Physique-chimie, Tableau périodique, Matières & matériaux, Numérique & informatique, Architecture & construction, Arts visuels, Musique & sons, Sport & motricité |

## Gabarit d'impression
- Feuille A4 paysage 297 × 210 mm, marges 8,5 / 7 mm
- **8 cartes de 70 × 98 mm** en **4 bandes verticales continues de 2 cartes**
- **Un seul trait pointillé** entre deux cartes voisines (découpe : ✂1 bandes, puis ✂2 cartes)
- **Repère de perçage** : centre à **8 mm du haut** et **15 mm du bord** (gauche, droite ou les deux ; Ø 4/5/6 mm) pour réunir les cartes sur un anneau
- Carte **couverture** trilingue avant chaque série
- Hiérarchie : **FRANÇAIS EN MAJUSCULES** › portugais du Brésil dessous › anglais en italique (option)

## Guides
- [`guide-impression.html`](guide-impression.html) — réglages imprimante, découpe, perçage, assemblage
- [`guide-contenu.html`](guide-contenu.html) — lecture des cartes, activités, ajout d'une série

## Fichiers
```
plaquettes/
├── index.html              # plateforme
├── guide-impression.html   # guide 1
├── guide-contenu.html      # guide 2
├── assets/
│   ├── data.js             # TOUT le contenu trilingue (à éditer)
│   ├── icons-map.js        # généré : emoji → icône
│   ├── plaquettes.js       # moteur de rendu / pagination
│   ├── plaquettes.css      # interface + gabarit mm
│   └── guide.css
├── icons/                  # SVG OpenMoji utilisés (CC BY-SA 4.0)
└── tools/build-icons.js    # copie les icônes nécessaires
```

## Crédits
Icônes : [OpenMoji](https://openmoji.org) — licence [CC BY-SA 4.0](icons/LICENSE-OpenMoji.txt).
