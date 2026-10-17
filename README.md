# 🏛️ Sanctuaire de Souveraineté

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

## 📖 Description

Le **Sanctuaire de Souveraineté** est un site web dédié à la promotion et la préservation de la souveraineté individuelle et collective. C'est un espace où chaque personne peut explorer les concepts de liberté, d'autonomie et de responsabilité personnelle.

## ✨ Fonctionnalités

- 🎨 Design moderne et responsive
- 📱 Compatible mobile, tablette et desktop
- 🌈 Animations fluides et interface intuitive
- 📝 Formulaire de contact fonctionnel
- 🚀 Performance optimisée
- ♿ Accessibilité améliorée
- 🗂️ [Plaquettes pédagogiques](plaquettes/) trilingues FR · PT-BR · EN à imprimer (A4 paysage)

## 🛠️ Technologies Utilisées

- **HTML5** - Structure sémantique
- **CSS3** - Styles modernes avec animations
- **JavaScript Vanilla** - Interactivité sans dépendances
- **Git** - Contrôle de version

## 📁 Structure du Projet

```
sanctuaire-souverainete/
├── index.html              # Page principale
├── assets/
│   ├── css/
│   │   └── style.css      # Feuille de styles
│   ├── js/
│   │   └── main.js        # Scripts JavaScript
│   └── images/            # Images et icônes
├── README.md              # Documentation
├── LICENSE                # Licence MIT
└── .gitignore            # Fichiers à ignorer par Git
```

## 🚀 Installation et Déploiement

### Installation Locale

1. **Cloner le dépôt**
```bash
git clone https://github.com/votre-username/sanctuaire-souverainete.git
cd sanctuaire-souverainete
```

2. **Ouvrir le projet**
- Double-cliquez sur `index.html` dans votre navigateur
- Ou utilisez un serveur local :
```bash
# Avec Python
python -m http.server 8000

# Avec Node.js (npx)
npx serve

# Avec PHP
php -S localhost:8000
```

3. **Accéder au site**
- Ouvrez votre navigateur à `http://localhost:8000`

### 🌐 Déploiement sur GitHub Pages

1. **Créer un dépôt sur GitHub**
- Allez sur [GitHub](https://github.com)
- Créez un nouveau dépôt nommé `sanctuaire-souverainete`

2. **Pousser le code**
```bash
git init
git add .
git commit -m "Initial commit - Sanctuaire de Souveraineté"
git branch -M main
git remote add origin https://github.com/votre-username/sanctuaire-souverainete.git
git push -u origin main
```

3. **Activer GitHub Pages**
- Allez dans Settings → Pages
- Source : Branch `main` → Folder `/root`
- Cliquez sur Save
- Votre site sera disponible à : `https://votre-username.github.io/sanctuaire-souverainete/`

### 🚀 Autres Options de Déploiement

#### Netlify
```bash
# Installer Netlify CLI
npm install -g netlify-cli

# Déployer
netlify deploy --prod
```

#### Vercel
```bash
# Installer Vercel CLI
npm install -g vercel

# Déployer
vercel --prod
```

## 🎨 Personnalisation

### Modifier les Couleurs
Ouvrez `assets/css/style.css` et modifiez les variables CSS :

```css
:root {
    --primary-color: #2c3e50;      /* Couleur principale */
    --secondary-color: #3498db;    /* Couleur secondaire */
    --accent-color: #e74c3c;       /* Couleur d'accentuation */
}
```

### Ajouter du Contenu
- Éditez `index.html` pour modifier le contenu
- Ajoutez vos images dans `assets/images/`
- Personnalisez les sections selon vos besoins

## 📝 Sections du Site

1. **Accueil** - Page d'accueil avec hero banner
2. **Notre Mission** - Présentation de la mission et des valeurs
3. **Principes** - Les 6 principes fondamentaux
4. **Ressources** - Bibliothèque, formations et communauté
5. **Contact** - Formulaire de contact et informations

## 🤝 Contribution

Les contributions sont les bienvenues ! Pour contribuer :

1. Forkez le projet
2. Créez une branche (`git checkout -b feature/amelioration`)
3. Committez vos changements (`git commit -m 'Ajout d'une fonctionnalité'`)
4. Poussez vers la branche (`git push origin feature/amelioration`)
5. Ouvrez une Pull Request

## 📄 Licence

Ce projet est sous licence MIT. Voir le fichier [LICENSE](LICENSE) pour plus de détails.

## 👤 Auteur

**Sanctuaire de Souveraineté**

- GitHub: [@votre-username](https://github.com/votre-username)
- Email: contact@sanctuaire-souverainete.fr

## 🙏 Remerciements

Merci à tous ceux qui contribuent à promouvoir la souveraineté individuelle et collective.

## 📞 Support

Pour toute question ou suggestion :
- Ouvrez une [issue](https://github.com/votre-username/sanctuaire-souverainete/issues)
- Contactez-nous via le formulaire du site

---

⭐ N'oubliez pas de mettre une étoile si ce projet vous plaît !

**Liberté • Responsabilité • Autonomie**