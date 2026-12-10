import { TORBOX_REFERRAL_LINK } from "./site";

/**
 * Tutoriels pas à pas affichés dans le configurateur et sur la page Tutoriels.
 * Source unique : toute correction de libellé se fait ici.
 */

interface GuideStep {
  title: string;
  detail: string;
  bullets?: string[];
}

export interface ProviderGuide {
  question: string;
  steps: GuideStep[];
  signupUrl: string;
  signupLabel: string;
  keyUrl: string;
  keyLabel: string;
  note: string;
}


/** Tutoriels affichés dès que l'utilisateur n'a pas encore de compte ou de clé. */
export const PROVIDER_GUIDES: Record<
  | "tmdb"
  | "tvdb"
  | "mdblist"
  | "torbox"
  | "alldebrid"
  | "realdebrid"
  | "premiumize"
  | "lumio"
  | "streamfusion",
  ProviderGuide
> = {
  tmdb: {
    question: "Avez-vous déjà un compte TMDB ?",
    steps: [
      {
        title: "Créer un compte TMDB",
        detail: "Ouvrez themoviedb.org et cliquez sur « S'inscrire ». C'est gratuit, et l'inscription se fait bien plus facilement depuis un ordinateur.",
      },
      {
        title: "Ouvrir vos paramètres",
        detail: "Une fois connecté, cliquez sur votre avatar en haut à droite, puis sur « Paramètres ».",
      },
      {
        title: "Demander une clé API",
        detail: "Dans le menu de gauche, cliquez sur « API », puis sur « Créer » et choisissez « Développeur ».",
      },
      {
        title: "Remplir le formulaire",
        detail: "Indiquez un usage personnel (par exemple « Nuvio, usage personnel »), acceptez les conditions puis validez le formulaire.",
      },
      {
        title: "Copier la clé",
        detail:
          "Copiez la valeur affichée à côté de « Clé API (v3 auth) », ou le « Jeton d'accès en lecture » (v4) affiché plus bas : les deux sont acceptés, l'assistant y retrouve la même clé.",
      },
    ],
    signupUrl: "https://www.themoviedb.org/signup",
    signupLabel: "Créer mon compte TMDB",
    keyUrl: "https://www.themoviedb.org/settings/api",
    keyLabel: "Ouvrir la page des clés",
    note: "Fortement recommandée : sans clé TMDB, les affiches et les fiches de films peuvent être incomplètes dans Nuvio. La clé est validée immédiatement après la demande.",
  },
  tvdb: {
    question: "Avez-vous déjà un compte TheTVDB ?",
    steps: [
      {
        title: "Créer un compte TheTVDB",
        detail: "Sur thetvdb.com, cliquez sur « Register » en haut à droite. L'inscription est gratuite.",
      },
      {
        title: "Ouvrir le Dashboard",
        detail: "Dans le menu de votre profil (en haut à droite), cliquez sur « Dashboard ».",
      },
      {
        title: "Aller dans API Keys",
        detail: "Dans le menu de gauche, section « Account », cliquez sur « API Keys ».",
      },
      {
        title: "Créer une clé v4",
        detail: "Dans l'encadré « Developers », cliquez sur « Create a v4 API Key », puis renseignez le nom du projet (par exemple « Nuvio perso »), une description et vos coordonnées.",
      },
      {
        title: "Copier la clé",
        detail: "La clé v4 s'affiche dans votre dashboard : copiez-la pour la coller dans le champ TheTVDB de l'assistant.",
      },
    ],
    signupUrl: "https://thetvdb.com/auth/register",
    signupLabel: "Créer mon compte TheTVDB",
    keyUrl: "https://thetvdb.com/dashboard/account/apikeys",
    keyLabel: "Ouvrir mes clés API",
    note: "Une clé TheTVDB fraîchement créée peut rester « inactive » quelques heures avant validation. Vous pouvez continuer : en attendant, AIO Metadata utilise les données publiques, puis basculera sur votre clé dès son activation.",
  },
  mdblist: {
    question: "Avez-vous déjà un compte MDBList ?",
    steps: [
      {
        title: "Créer un compte MDBList",
        detail: "Sur mdblist.com, créez un compte gratuit (email, Google, GitHub ou Apple).",
      },
      {
        title: "Ouvrir vos préférences",
        detail: "Passez par le menu du site puis « Preferences », ou ouvrez directement mdblist.com/preferences/.",
      },
      {
        title: "Trouver la clé API",
        detail: "Descendez en bas de la page, à la rubrique « API Access » : votre clé s'y trouve. Si le champ est vide, cliquez sur le bouton pour la générer.",
      },
      {
        title: "Copier la clé",
        detail: "Copiez la clé pour la coller dans le champ MDBList de l'assistant.",
      },
    ],
    signupUrl: "https://mdblist.com/",
    signupLabel: "Créer mon compte MDBList",
    keyUrl: "https://mdblist.com/preferences/#api_key_uid",
    keyLabel: "Ouvrir mes préférences",
    note: "Clé facultative : vous pouvez créer votre configuration AIO Metadata sans elle, les notes TMDB resteront disponibles.",
  },
  torbox: {
    question: "Avez-vous déjà un compte TorBox ?",
    steps: [
      {
        title: "Créer un compte TorBox",
        detail: "Inscrivez-vous sur torbox.app via le lien de parrainage ci-dessous pour bénéficier des bonus de parrainage. Une formule payante est nécessaire : c'est elle qui donne accès à la clé API.",
      },
      {
        title: "Confirmer votre email",
        detail: "Validez l'email de confirmation, puis connectez-vous à votre compte TorBox.",
      },
      {
        title: "Ouvrir les réglages",
        detail: "Dans votre compte, ouvrez la page « Settings », puis la section « API ».",
      },
      {
        title: "Créer la clé API",
        detail: "Générez ou copiez votre clé API, puis collez-la dans le champ TorBox de l'assistant. Gardez-la privée : elle donne accès à votre quota.",
      },
      {
        title: "Lire vos fichiers personnels dans Nuvio",
        detail: "Une fois votre clé TorBox déposée par l'assistant, Nuvio active votre Bibliothèque cloud : ouvrez « Bibliothèque », puis l'onglet « Cloud ». Tous vos fichiers TorBox (y compris ceux que vous avez ajoutés vous-même) s'y lisent directement, même quand aucun addon ne les trouve sur la fiche d'un épisode ou d'un film.",
      },
    ],
    signupUrl: TORBOX_REFERRAL_LINK,
    signupLabel: "Créer mon compte TorBox (jours offerts)",
    keyUrl: "https://torbox.app/settings",
    keyLabel: "Ouvrir mes réglages TorBox",
    note: "Nuvio intègre TorBox nativement (Services connectés) et le parrainage offre jusqu'à 84 jours. Votre clé TorBox débride vos flux (Torrentio, Comet, UwU-FR et votre profil Lumio) et active dans Nuvio « Bibliothèque », onglet « Cloud », pour lire directement vos fichiers TorBox personnels.",
  },
  alldebrid: {
    question: "Avez-vous déjà un compte AllDebrid ?",
    steps: [
      {
        title: "Créer un compte AllDebrid",
        detail: "Inscrivez-vous sur alldebrid.fr : le débrideur est français, les tarifs sont en euros, et un essai gratuit de 7 jours est proposé sur vérification SMS (gratuite). Ensuite, comptez 2,99 € par tranche de 30 jours, ou un achat unique de 300 jours à 24,99 €.",
      },
      {
        title: "Ouvrir la page des clés API",
        detail: "Une fois connecté, ouvrez alldebrid.fr/apikeys : c'est la page des clés qui donnent accès à votre compte.",
      },
      {
        title: "Créer la clé",
        detail: "Saisissez le nom que vous voulez pour reconnaître la clé (par exemple « Nuvio »), puis validez avec le bouton vert « Créer ». La clé s'affiche juste en dessous.",
      },
      {
        title: "Copier la clé",
        detail: "AllDebrid envoie généralement un email de sécurité pour autoriser cette nouvelle connexion : ouvrez-le si vous le recevez, puis collez la clé dans le champ AllDebrid de l'assistant. Gardez-la privée : comme un mot de passe, elle donne accès à votre compte.",
      },
    ],
    signupUrl: "https://alldebrid.fr/register/",
    signupLabel: "Créer mon compte AllDebrid",
    keyUrl: "https://alldebrid.fr/apikeys/",
    keyLabel: "Ouvrir mes clés API",
    note: "AllDebrid n'est pas affiché dans les services connectés de Nuvio : les clients n'y montrent que TorBox et Premiumize. Ici, ce sont Torrentio, Comet et UwU-FR qui débrident avec votre clé : l'assistant les configure pour vous, et le résultat est le même à l'écran.",
  },
  realdebrid: {
    question: "Avez-vous déjà un compte Real-Debrid ?",
    steps: [
      {
        title: "Créer un compte Real-Debrid",
        detail: "Inscrivez-vous sur real-debrid.com : le service est payant, il n'a pas d'offre gratuite. Créez le compte depuis un ordinateur, c'est plus simple.",
      },
      {
        title: "Confirmer votre email",
        detail: "Ouvrez l'email de confirmation envoyé par Real-Debrid, puis connectez-vous.",
      },
      {
        title: "Rejoindre une offre",
        detail: "Real-Debrid ne débride rien avec un compte gratuit : choisissez une formule (points ou abonnement) dans l'onglet « Premium ».",
      },
      {
        title: "Ouvrir la page du jeton API",
        detail: "Une fois connecté, ouvrez real-debrid.com/apitoken : c'est la page qui liste vos jetons privés.",
      },
      {
        title: "Copier le jeton privé",
        detail: "Cliquez sur « Afficher » à côté de « Jeton privé », puis copiez la longue suite de caractères pour la coller dans le champ Real-Debrid de l'assistant. Gardez-la privée : elle donne accès à votre compte.",
      },
    ],
    signupUrl: "https://real-debrid.com/",
    signupLabel: "Créer mon compte Real-Debrid",
    keyUrl: "https://real-debrid.com/apitoken",
    keyLabel: "Ouvrir mes jetons API",
    note: "Real-Debrid n'apparaît pas dans les services connectés de Nuvio, qui n'y montre que TorBox et Premiumize. Sa clé est tout de même déposée dans votre profil Nuvio, et elle alimente Torrentio et Comet. La clé ne peut pas être testée depuis le navigateur, contrairement à celles d'AllDebrid et de Premiumize : l'API de Real-Debrid n'autorise pas les appels du navigateur. L'assistant l'utilise donc telle quelle à l'installation.",
  },
  premiumize: {
    question: "Avez-vous déjà un compte Premiumize ?",
    steps: [
      {
        title: "Créer un compte Premiumize",
        detail: "Inscrivez-vous sur premiumize.me. Le service est payant (abonnement mensuel ou points).",
      },
      {
        title: "Confirmer votre email",
        detail: "Validez l'email de confirmation, puis connectez-vous à votre compte.",
      },
      {
        title: "Ouvrir la page du compte",
        detail: "Rendez-vous sur premiumize.me/account : c'est là que se trouvent votre offre et votre clé.",
      },
      {
        title: "Rejoindre une offre",
        detail: "Sans abonnement actif, Premiumize ne débride pas vos flux : activez une formule dans la section « Premium ».",
      },
      {
        title: "Copier la clé API",
        detail: "Dans la section « API », cliquez sur « Show API Key », copiez la clé et collez-la dans le champ Premiumize de l'assistant. Gardez-la privée : elle donne accès à votre compte.",
      },
    ],
    signupUrl: "https://www.premiumize.me/register",
    signupLabel: "Créer mon compte Premiumize",
    keyUrl: "https://www.premiumize.me/account",
    keyLabel: "Ouvrir mon compte Premiumize",
    note: "Nuvio intègre Premiumize nativement (Services connectés) : sa clé est déposée dans votre profil et alimente aussi Torrentio et Comet. UwU-FR ne sait pas débrider avec Premiumize : il sera installé sans débrideur si c'est votre seule clé.",
  },
  lumio: {
    question: "Avez-vous déjà un profil Lumio et son lien d'installation ?",
    steps: [
      {
        title: "Créer un profil (Nom)",
        detail:
          "Ouvrez mylumio.tv/configure : Lumio démarre sur « Un nouvel écran. » (ou sur « Qui regarde ? » si vous avez déjà un profil). L'assistant suit 5 étapes : Nom, Comptes, Lecture, Accueil et Installer. Saisissez un nom (ex. Salon, Chambre, Téléphone, Enfants) et réglez si besoin la « Limite d'âge » (Aucune, 10, 12 ou 16 ans). Le bouton « Se connecter » (Google, Discord ou e-mail, sans mot de passe) permet de retrouver vos profils sur tous vos appareils.",
      },
      {
        title: "Relier votre débrideur (Comptes)",
        detail:
          "À l'étape « Comptes », cliquez sur « Connecter un débrideur », puis choisissez AllDebrid, TorBox ou Debrid-Link (si un compte est déjà relié sur un autre profil Lumio, il est partagé automatiquement) :",
        bullets: [
          "Par code PIN (TorBox et AllDebrid) : cliquez sur « Ouvrir la page TorBox » ou « Ouvrir la page AllDebrid », vérifiez le code puis validez.",
          "Par clé API (TorBox, AllDebrid ou Debrid-Link) : cliquez sur « Saisir la clé API à la place », collez votre clé puis cliquez sur « Vérifier la clé ».",
        ],
      },
      {
        title: "Choisir votre style de lecture (Lecture)",
        detail:
          "À l'étape « Lecture », choisissez le style qui correspond à vos habitudes (vous pourrez ensuite choisir l'affichage Direct, Netflix, Compact ou Détaillé depuis l'onglet « Lecture ») :",
        bullets: [
          "L'Essentiel (Recommandé) : les meilleures versions de chaque film, dans votre langue.",
          "Zen : vous choisissez la qualité, Lumio lance le bon fichier.",
          "Cinéphile : la plus belle image et le meilleur son en premier (4K, HDR, REMUX, Atmos).",
          "Nomade : des fichiers légers qui démarrent vite partout (téléphone, train).",
        ],
      },
      {
        title: "Choisir votre accueil (Accueil)",
        detail:
          "À l'étape « Accueil », cliquez sur « Pas de catalogue pour l'instant » si vous préférez garder uniquement l'écran d'accueil Focale sans doublons, ou choisissez un modèle Lumio (Grand écran, Ciné-club ou En famille) et activez ou non « Recherche Lumio ».",
      },
      {
        title: "Ajuster les réglages utiles dans le menu (conseillé)",
        detail:
          "Une fois le profil créé, ouvrez le menu (en haut à gauche) puis la section « Lecture » (ou la barre « Rechercher un réglage »). Chaque changement est enregistré automatiquement :",
        bullets: [
          "Général : activez « Ce que vous avez déjà » pour voir vos fichiers personnels TorBox ou AllDebrid, et activez « Mode discret » pour masquer les messages « aucune source trouvée » dans Nuvio.",
          "Filtres : décochez « Masquer ce qui n'est pas encore sorti » si vous regardez des avant-premières.",
          "Son et langues : ajoutez « + VOSTFR » si vous regardez aussi en version originale sous-titrée.",
        ],
      },
      {
        title: "Copier le lien d'installation Nuvio (Installer)",
        detail:
          "À l'étape « Installer » puis dans l'onglet « Installation », sélectionnez l'application « Nuvio » et copiez le « Lien d'installation » (de la forme https://mylumio.tv/…/manifest.json), ou cliquez sur « Copier le lien » depuis la « Vue d'ensemble ». N'utilisez pas « Relier mon compte » dans Lumio si vous souhaitez garder l'écran d'accueil Focale intact.",
      },
    ],
    signupUrl: "https://mylumio.tv/configure",
    signupLabel: "Ouvrir Lumio",
    keyUrl: "https://mylumio.tv/configure",
    keyLabel: "Configurer mon profil Lumio",
    note: "Votre lien d'installation est personnel : c'est lui qui relie votre débrideur et vos préférences de langues dans Nuvio. Dans le nouveau Lumio, chaque modification dans le menu (langues, style, affichage, mode discret) s'applique aussitôt sans avoir à recopier le lien.",
  },
  streamfusion: {
    question: "Avez-vous déjà un lien de manifest StreamFusion ?",
    steps: [
      {
        title: "Ouvrir la configuration StreamFusion",
        detail: "Rendez-vous sur streamfusion.stremio-epsilon.ca/configure : la configuration se fait en sept étapes, toutes en français (Débridage, Indexeurs, Services & Contenu, Filtres & Scoring, Résultats & Cache, Identité et Installation).",
      },
      {
        title: "Choisir votre service de débridage",
        detail: "À l'étape « Débridage » (Service de Débridage), activez TorBox, AllDebrid ou l'un des autres services proposés, puis renseignez votre clé API ou lancez l'authentification. Attention : StreamFusion cesse le support de Real-Debrid et le déconseille (cache francophone très restreint), préférez TorBox ou AllDebrid.",
      },
      {
        title: "Choisir vos indexeurs (facultatif)",
        detail: "À l'étape « Indexeurs », le cache StreamFusion est déjà actif. Les indexeurs privés (C411, YggReborn, V3X, Generation Free, ABN, TheOldSchool, Nostradamus) demandent une clé API ou une passkey propre à chacun : laissez-les désactivés si vous n'en avez pas.",
      },
      {
        title: "Régler les langues et les filtres",
        detail: "Aux étapes « Services & Contenu » et « Filtres & Scoring », cochez « Français » (et « MULTi » si vous le souhaitez) pour faire remonter les versions françaises en premier, puis ajustez les exclusions, les limites de filtrage et le tri.",
      },
      {
        title: "Activer la lecture instantanée uniquement (indispensable)",
        detail: "À l'étape « Résultats & Cache », dans la carte « Cache », cochez « Lecture instantanée uniquement » (« N'affichez que les résultats disponibles sur le débrideur »). Sans cette case, StreamFusion propose des torrents absents du cache de votre débrideur et Nuvio charge sans fin.",
      },
      {
        title: "Créer votre compte StreamFusion",
        detail: "À l'étape « Identité », choisissez un pseudo et un mot de passe : votre configuration est enregistrée sur leur serveur, et c'est ce couple qui permet de la retrouver ou de la modifier plus tard. Notez l'identifiant (UUID) et le mot de passe affichés à la création.",
      },
      {
        title: "Générer puis copier le lien de manifest",
        detail: "À l'étape « Installation », cliquez sur « Générer le manifest » : le lien apparaît sous « Lien manifest » avec un bouton « Copier » (de la forme https://streamfusion.stremio-epsilon.ca/xxxxxx/manifest.json). Collez-le ensuite dans le champ StreamFusion de l'assistant.",
      },
    ],
    signupUrl: "https://streamfusion.stremio-epsilon.ca/configure",
    signupLabel: "Ouvrir la configuration StreamFusion",
    keyUrl: "https://streamfusion.stremio-epsilon.ca/configure",
    keyLabel: "Ouvrir la configuration StreamFusion",
    note: "Facultatif : StreamFusion couvre les mêmes familles de sources que Torrentio, Comet, Loostream et UwU-FR, déjà installés par l'assistant. Contrairement à eux, sa configuration vit chez StreamFusion (compte + mot de passe) : l'assistant ne peut pas la créer à votre place, il recopie le lien que vous lui donnez. Sans ce lien, StreamFusion n'est pas installé ; les autres addons, si.",
  },

};
