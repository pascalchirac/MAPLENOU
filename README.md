# Maplenou - marketplace de produits locaux

Maquette universitaire pour mettre en relation acheteurs et producteurs, artisans et commerçants locaux.

## Fonctionnalités de démonstration

- Recherche, filtres par catégorie, région et ville, tri, favoris et panier sans compte acheteur.
- Fiche vendeur avec références CFE, NIF et ATN, accompagnement vers les démarches officielles, et contrôle simulé par l’administrateur.
- Fiches produits avec origine, producteur / coopérative, région, ville, stock déclaré, demande de devis B2B et parcours WhatsApp.
- Simulation visuelle de paiement Mixx by Yas, Flooz ou paiement à la livraison, avec reçu horodaté sans transaction.
- Modales de CGU / CGV et de confidentialité, ainsi qu’un bouton de réinitialisation de la démonstration.
- Publication automatique GitHub Pages depuis la branche main.

## Limites

Cette maquette ne constitue pas un service de paiement et ne vérifie pas réellement les pièces CFE, NIF ou qualité. Ne saisissez pas de vrais identifiants. Les profils, annonces, commandes, stocks et signalements restent enregistrés dans le navigateur et ne sont pas synchronisés entre visiteurs. L’administration protégée est conservée sur l’hébergement privé. Les textes juridiques sont des brouillons pédagogiques, à faire valider avant toute exploitation réelle.

Le site est republie automatiquement apres chaque mise a jour de la branche main.


## Évolutions du correctif

- Le haut de page signale explicitement les limites pédagogiques de la maquette.
- Les métadonnées de partage et l’URL canonique sont renseignées ; le favicon suit le chemin relatif adapté à GitHub Pages.
- Le panier utilise un seul gestionnaire de validation, refuse un panier vide et conserve l’historique local d’un acheteur connecté.
- L’adresse de contact fictive en `.example` est retirée.

## Avant une mise en production

Brancher l’authentification et les données à un backend (par exemple Supabase), définir des règles RLS, déplacer quotas et modération côté serveur, configurer une adresse de contact réelle, puis faire valider les textes légaux. GitHub Pages héberge uniquement les fichiers statiques et ne fournit pas l’API d’administration.

## Parcours de compte

L’en-tête propose un point d’entrée unique « Mon compte ». L’utilisateur choisit ensuite l’espace acheteur ou vendeur ; l’accès vendeur direct reste disponible dans la section dédiée. L’achat sans compte reste possible.

Les boutons Google et Facebook sont visibles mais désactivés tant que les applications OAuth et les URL de redirection ne sont pas configurées dans Supabase. Les profils et historiques de la maquette restent enregistrés localement dans le navigateur.