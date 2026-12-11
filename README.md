# Focale

Focale configure un profil [Nuvio](https://nuvio.tv) prêt à l'emploi en français (VF et VOSTFR). Le site réunit un guide pas à pas, un configurateur en 4 étapes et une fenêtre de mise à jour rapide pour les profils déjà configurés. À la sortie, votre accueil Nuvio dispose de 18 grandes catégories (783 rubriques, 3 595 rangées), de sous-titres et pistes audio réglés en français, et d'addons pré-vérifiés avant envoi.

Tout se passe dans le navigateur, sans ligne de commande et sans compte Focale.

Le site tourne sur [focale-nuvio.vercel.app](https://focale-nuvio.vercel.app).

![Accueil de Nuvio : barre latérale, rangées Services de streaming, En vedette, Découvrir et Genres.](public/images/Nuvio-capture1-800.webp)

*L'accueil : Services de streaming, En vedette, Découvrir et Genres.*

![Collections Nuvio : rangées Humeurs et ambiances, Basé sur et Collections de films.](public/images/Nuvio-capture2-800.webp)

*Des rayons classés par envie : Humeurs et ambiances, Basé sur, Collections de films.*

## Ce que l'assistant met en place

Il crée un profil Nuvio (par défaut « FOCALE ») ou met à jour un profil existant de votre compte en reprenant automatiquement vos clés et liens déjà installés, puis y dépose :

- les 18 catégories et 783 rubriques francophones (avec Top 10 France des plateformes et versionnage automatique des visuels « En vedette ») ;
- une configuration AIO Metadata créée automatiquement avec vos clés TMDB, TheTVDB et MDBList ;
- Cinemeta, OpenSubtitles v3 et SubSense (sous-titres français prioritaires, liste courte) ;
- Torrentio et Comet (flux en cache uniquement et accès aux torrents de votre débrideur), réglés avec TorBox, AllDebrid, Real-Debrid ou Premiumize ;
- les addons francophones Loostream et UwU-FR ;
- vos liens personnels Lumio, StreamFusion et Bingecat (qui génère dynamiquement le dossier « Pour vous ») ;
- les réglages français par défaut sur téléviseur, mobile et ordinateur : métadonnées TMDB FR, piste audio française prioritaire, sous-titres forcés et notes MDBList.

Chaque manifest est vérifié côté serveur avant écriture afin de ne jamais installer un addon hors ligne, et une sauvegarde des anciens addons avec bouton d'annulation en un clic est proposée en fin d'envoi.

## Les quatre étapes du configurateur

1. **Compte Nuvio.** Connexion ou création du compte, puis sélection d'un profil existant (chargé automatiquement) ou création d'un nouveau profil.
2. **Clés API.** Choix de votre débrideur (un seul suffit, avec test direct pour AllDebrid et Premiumize) et clés de métadonnées (TMDB v3 ou jeton v4 acceptés, TheTVDB et MDBList optionnels), avec tutoriel intégré à chaque champ.
3. **Addons.** Création en un clic d'AIO Metadata, saisie vérifiée de vos liens Lumio, Bingecat ou StreamFusion, et cases Loostream / UwU-FR.
4. **Envoi.** Récapitulatif exact de ce qui part vers `api.nuvio.tv`, puis écriture et vérification dans votre profil.

## Mise à jour d'un profil déjà configuré

Le bouton « Mettre à jour » (barre de navigation et accueil) actualise un profil existant sans tout refaire :

- remplacement des 18 catégories et 783 rubriques par la dernière version (en conservant automatiquement votre dossier Bingecat « Pour vous ») ;
- retrait automatique des anciens addons hors ligne et mise à jour sur place de Comet en conservant vos clés ;
- remplacement en un clic d'un lien personnel Lumio, StreamFusion ou Bingecat ;
- ajout d'addons manquants du pack en réutilisant les clés déjà présentes dans le profil (y compris AllDebrid).

## Les pages du site

- **Accueil (`/`)** : présentation claire du rôle de Nuvio, du débrideur et de Focale, comparatif avant/après, sélecteur de débrideurs et FAQ.
- **Collections (`/collections`)** : exploration et recherche parmi les 18 catégories et 783 rubriques incluses, plus export JSON brut.
- **Tutoriels (`/tutoriel`)** : 13 guides classés par priorité (compte Nuvio, débrideurs TorBox / AllDebrid / Real-Debrid / Premiumize, clés TMDB / TheTVDB / MDBList, nouveau Lumio, VF + VOSTFR, StreamFusion, suivi Trakt et recommandations Bingecat).

## Vos clés et votre vie privée

Focale n'a ni compte utilisateur ni base de données. Vos identifiants Nuvio partent directement de votre navigateur vers `api.nuvio.tv`. Les routes serveur `/api/aiometadata` (création de la configuration AIO Metadata) et `/api/manifest-check` (pré-vol anti-SSRF des manifests) ne stockent et ne journalisent aucune clé, et leurs réponses ne sont jamais mises en cache.

## Stack et développement local

Next.js 16 (App Router), TypeScript strict, Tailwind CSS 4.3 (`@theme` dans `app/globals.css`), Vitest et pnpm, sous Node 24+.

Commandes utiles après `pnpm install` : `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm build` et `pnpm start`. Le déploiement Vercel ne demande aucune variable d'environnement (pas d'export statique, les routes `/api/aiometadata` et `/api/manifest-check` étant dynamiques).

## Crédits et licence

La disposition du catalogue s'inspire de Kaptain Collection. Les collections et les addons cités appartiennent à leurs auteurs respectifs (communauté StremioFR, ElfHosted, Torrentio, Comet, AIO Metadata, SubSense, Bingecat et Lumio).

Distribué sous licence MIT ([LICENSE](LICENSE)).
