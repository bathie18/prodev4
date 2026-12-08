# Mise en production de la plateforme PRODEV4

Objectif : passer de la démonstration (GitHub Pages, données dans le navigateur) à une plateforme opérationnelle pour les équipes de PRODEV4 : vrais comptes, base de données partagée, photos et signalements stockés sur un serveur.

## 1. Décisions à prendre par le bureau de PRODEV4

| Sujet | Décision attendue |
|---|---|
| Responsable de traitement | L'association, ou la mairie pour les volets qu'elle porte (Qsafe en particulier) |
| Nom de domaine | Par exemple `prodev4.sn` (site) et `api.prodev4.sn` (serveur), à réserver auprès d'un bureau d'enregistrement agréé pour le .sn |
| Hébergement | Serveur virtuel au Sénégal ou à l'étranger (impact sur les formalités CDP, voir § 2) |
| Équipe | Un administrateur technique, deux ou trois gestionnaires, des agents de terrain, plus tard des opérateurs Qsafe |
| Partenariat mairie / régies de quartier | Convention : qui reçoit les signalements, sous quel délai, qui fournit les données (voirie, éclairage, assainissement) |
| Charte | Règles de modération des annonces et des signalements, délais de réponse affichés aux habitants |

## 2. Formalités (protection des données)

- **Déclaration à la CDP** des traitements : comptes utilisateurs, signalements (avec coordonnées facultatives), demandes aux programmes, recensement des ménages.
- **Vidéoprotection (Qsafe)** : dispositif à porter avec la mairie ; déclaration auprès de la CDP, autorisation préalable si les images sont hébergées à l'étranger ; panneaux d'information sur le terrain.
- **Pages à publier sur le site** : mentions légales, politique de confidentialité (finalités, durées de conservation, droits d'accès et de rectification), charte des petites annonces.
- **Droit à l'image** : accord des personnes reconnaissables sur les photos, en particulier les mineurs.

## 3. Infrastructure

| Élément | Recommandation |
|---|---|
| Serveur | VPS Linux, 2 vCPU, 4 Go de RAM, 80 Go SSD (ordre de grandeur : quelques dizaines d'euros par mois) |
| Logiciels | Docker et Docker Compose (tout est déjà décrit dans `docker-compose.yml`) |
| HTTPS | Proxy inverse (Caddy ou Nginx + Let's Encrypt) devant le site et l'API |
| Pare-feu | Seuls les ports 80 et 443 ouverts ; PostgreSQL, pg_featureserv et pg_tileserv accessibles uniquement en interne ou par VPN |
| Sauvegardes | `pg_dump` quotidien + copie du volume des photos, avec une copie hors du serveur ; test de restauration mensuel |
| Supervision | Alerte si le site ou l'API ne répond plus ; mises à jour de sécurité régulières |

## 4. Mise en service technique (environ 1 journée)

1. Installer Docker sur le serveur, cloner le dépôt.
2. Copier `.env.exemple` en `.env` et définir des secrets forts (`openssl rand -hex 32`) ; renseigner l'e-mail et le mot de passe du premier administrateur.
3. `docker compose up -d` : la base est créée, peuplée et le compte administrateur ouvert.
4. Configurer le proxy HTTPS et les noms de domaine ; dans `assets/js/config.js`, renseigner `API_URL` (ex. `https://api.prodev4.sn`) et l'adresse de contact ; dans `.env`, `CORS_ORIGINS` avec l'adresse du site.
5. Nettoyer les données de démonstration : annonces, signalements, demandes et comptes d'exemple, événements marqués « exemple » de l'agenda. Le référentiel fictif peut rester jusqu'à la campagne de collecte (il est signalé partout), ou être purgé : `DELETE FROM geo.<table> WHERE donnees_fictives;`
6. Créer les comptes de l'équipe et leur attribuer les profils.
7. Vérifier le parcours complet : inscription, validation, signalement avec photo, modération, annonce, demande, modification d'une fiche.

## 5. Compléments de développement avant l'ouverture au public

| Priorité | Fonction | Pourquoi |
|---|---|---|
| Haute | Limitation du nombre d'envois (signalements, inscriptions, photos) et protection anti-robots | Éviter le spam une fois le site public |
| Haute | Mot de passe oublié (par SMS ou e-mail) | Indispensable pour des habitants qui oublieront leur mot de passe |
| Haute | Pages mentions légales et confidentialité | Obligation légale |
| Haute | Test de bout en bout du site branché sur l'API déployée | La démonstration et l'API ont été testées séparément |
| Moyenne | Édition de l'agenda et des programmes depuis l'espace gestionnaire | Aujourd'hui, ils se modifient dans des fichiers |
| Moyenne | Notification de l'habitant (SMS ou WhatsApp) à chaque changement de statut de son signalement | Confiance et engagement |
| Moyenne | Formulaires QField pour la campagne de collecte | Relevés terrain directement dans la base |
| Plus tard | Raccordement des caméras Qsafe | Après accord avec la mairie et formalités CDP |

## 6. Organisation et lancement

1. **Pilote interne** (2 à 3 semaines) : l'équipe PRODEV4 utilise la plateforme seule, crée de vrais contenus (agenda, photos, programmes) et rode la modération.
2. **Formation** : une demi-journée pour les gestionnaires (modération, demandes, tableau de bord), une demi-journée pour les agents de terrain (modification des fiches, QField).
3. **Lancement public** : affiches avec QR code dans le quartier, relais dans les groupes WhatsApp, annonce lors d'un Sét Séttal ou de la fête des voisins.
4. **Campagne de collecte** avec la mairie et les régies de quartier : remplacer le référentiel fictif, îlot par îlot.
5. **Suivi** : point mensuel sur les indicateurs du tableau de bord (signalements traités, délais, annonces, demandes).
