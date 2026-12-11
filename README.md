# Maplenou · ƒle nú

Marketplace pédagogique de produits locaux togolais. **Le goût d’ici. La fierté de chez nous.**

[Ouvrir la démonstration sur GitHub Pages](https://pascalchirac.github.io/MAPLENOU/)

## Lancer le site

Depuis le répertoire contenant `index.html`, lancer `python -m http.server 8000`, puis ouvrir <http://localhost:8000/> dans un navigateur moderne. Aucun paquet à installer ni étape de compilation. Les modules JavaScript et Web Crypto nécessitent un serveur local ou un hébergement HTTPS.

## Accès aux espaces personnels

Depuis **Mon compte**, ouvrez **Connexion** ou **Créer un compte**. La connexion par e-mail ou par téléphone ouvre directement le tableau de bord correspondant. Si deux profils utilisent les mêmes identifiants et le même mot de passe, choisissez l’espace à ouvrir. Une seule session acheteur ou vendeur est active à la fois. Les anciennes données sont conservées dans ce navigateur.

Pour essayer la maquette, ouvrez **Essayer avec un compte de démonstration**. Le profil acheteur dispose d’un ticket et d’un échange. La boutique de démonstration possède une annonce à examiner, comptée dans le quota de sa première journée. Les exemples sont créés à la première utilisation de chaque profil. Les profils sans mot de passe des premières versions disposent d’un lien d’activation locale.

- [Espace acheteur](https://pascalchirac.github.io/MAPLENOU/#compte/acheteur/apercu) · Tickets, discussions et profil.
- [Espace vendeur](https://pascalchirac.github.io/MAPLENOU/#compte/vendeur/apercu) · Articles, stock, statistiques, messages, certification et abonnement.

## Parcours de démonstration

| Parcours | Vérification |
| --- | --- |
| Marché | Rechercher un produit, filtrer par catégorie, région et localité, puis trier par prix. Ouvrir la fiche pour compter une vue et le nom du vendeur pour voir ses articles disponibles. |
| Panier invité | Ajouter les deux formats de miel de **Ferme Démo Kovié**. Modifier une quantité et tenter d’ajouter le savon de l’**Atelier Démo Afi**. Tester les deux choix de changement de boutique. |
| Discussion et commande | Dans le panier, échanger un message. Choisir le retrait ou la livraison et un paiement simulé. Contrôler la boutique, les lignes, le total et l’heure sur le ticket. Retrouver la discussion depuis le ticket. |
| Contact après commande | Sur un ticket de la ferme de Kovié, ouvrir **Autre moyen de contact**. Cocher puis décocher le consentement pour activer puis désactiver le lien WhatsApp. Le ticket du savon illustre une boutique sans numéro. |
| Comptes | Créer un acheteur ou un vendeur depuis **Mon compte**. Vérifier l’identité dans l’en-tête, se déconnecter et revenir avec l’e-mail ou le numéro enregistré. |
| Espace vendeur | Soumettre trois annonces, vérifier le quota du jour, demander la certification, puis l’abonnement après approbation. Suivre les consultations, ajouts et messages, corriger les stocks et consulter les motifs de rejet. |
| Administration | Dans le pied de page, ouvrir **Administration** avec `admin` / `admin`. Valider le vendeur avant de publier son article, rejeter une autre fiche avec un motif et traiter un signalement. Vérifier les changements dans le catalogue et le tableau vendeur. |
| Plusieurs onglets | Ouvrir la vitrine dans un second onglet du même profil. Mettre le stock d’un article publié à zéro depuis le tableau vendeur. La vitrine retire l’article et le panier ajuste sa quantité. |

## Organisation du code

| Fichiers | Responsabilité |
| --- | --- |
| `index.html`, `maplenou.css`, `responsive.css`, `comptes.css` | Structure, identité visuelle, fenêtres de dialogue et mise en page mobile. |
| `data.js`, `state.js` | Exemples et accès centralisé au stockage, notification des changements, traitement des erreurs et synchronisation des onglets. |
| `ui.js`, `app.js` | Échappement HTML, images, hachage et formatage, navigation, session, mise à jour des vues et réinitialisation. |
| `catalog.js`, `commerce-ui.js` | Catalogue, filtres, boutiques, panier, discussions et tickets. |
| `account-access.js`, `account-examples.js`, `workspace.js` | Connexion, inscription, données d’essai et navigation par rôle. |
| `buyer-account.js`, `seller.js`, `moderation.js` | Accès acheteur, tableau vendeur et décisions du modérateur. |

## Périmètre universitaire

Les comptes, discussions, commandes et décisions de modération sont conservés dans le LocalStorage de ce navigateur. Des onglets de même origine et du même profil retrouvent les mêmes données. Les autres visiteurs disposent de leur propre démonstration. **Mode démonstration · Réinitialiser** restaure les exemples et efface les données locales Maplenou.

Les mots de passe de démo utilisent SHA-256 avec un sel aléatoire par compte. Les badges sont simulés, sans vérification officielle CFE, OTR ou ATN. Les options Mixx by Yas, Flooz et paiement à la livraison n’entraînent aucun débit. L’appel et WhatsApp sont des actions externes facultatives du ticket. La ferme de Kovié utilise le numéro de test fourni pour le projet.

Une mise en production nécessitera notamment Supabase Auth, une base PostgreSQL partagée, des politiques d’accès vérifiées côté serveur et une passerelle de paiement opérationnelle.

Contact : [contact@maplenou.tg](mailto:contact@maplenou.tg)

