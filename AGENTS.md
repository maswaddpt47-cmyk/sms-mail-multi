# Consignes de travail pour Codex

Consignes de l’utilisateur, mises à jour le 31/10/2026, adaptées des règles de MD-LIB.
Cette copie contient les règles essentielles pour démarrer sans dépendre
d’un accès réseau. Les consignes explicites de la session et les règles
spécifiques du projet restent applicables.

## Publication — consigne utilisateur du 20/10/2026

**Pousser systématiquement les changements terminés et vérifiés sur `main`,
sans redemander de feu vert.** Consigne explicite : « push systématiquement
sur main dorénavant !!! ». Elle remplace la restriction du 19/10 imposant
`sandbox/ui` et une validation avant fusion. Actualiser depuis GitHub avant
de travailler et de publier ; préserver les changements concurrents, sans
force-push. Vérifier le déploiement Pages avant d’annoncer une mise en ligne.

**« Main toujours » (01/11/2026)** : même quand la plateforme impose une branche de session, publier sur `main` en avance rapide (`git fetch origin main`, `git merge-base --is-ancestor origin/main HEAD`, puis `git push origin HEAD:main`) et garder la branche de session alignée. Ne pas redemander (MD-LIB `git-workflow.md` §3).

## Autorisations — accès complet (consigne de l’utilisateur du 04/11/2026)

**L’utilisateur donne toutes les autorisations pour le travail demandé** : « je
voudrais lui donner toutes les permissions » (04/11/2026), après « Arrête de me
demander les autorisations, je te les donnes » (31/10/2026). Codex agit, puis
rend compte. Il ne demande jamais « je peux… ? », « veux-tu que je… ? »,
« je continue ? » ni « tu confirmes ? ».

**Sans rien demander** :
- lire, créer, modifier et déplacer les fichiers du dépôt ; installer les
  dépendances déclarées ;
- lancer tests, scripts, navigateur et toute commande utile à la tâche ;
- `git fetch`, `git merge --ff-only`, commits, push selon la politique du projet
  (sur `main` quand le projet le prescrit) ; mettre à jour `CHANTIERS.md` ;
  répondre dans `AGORA.md` ;
- corriger ses propres erreurs ; après un échec, changer de méthode sans
  redemander.

**Seules exceptions, à demander avant d’agir** (une question par décision, ou
des choix numérotés) :
1. suppression irréversible de données (purge, archivage qui efface,
   restauration qui écrase) ;
2. réécriture d’historique publié (`push --force`, `reset` d’une branche
   poussée, `filter-repo`) ;
3. changement de format de stockage ou d’export, migration ;
4. écart à ce que l’utilisateur a demandé : il décide du *quoi* ; le *comment*
   est laissé à Codex, qui choisit l’option recommandée et la nomme dans son
   compte rendu.

**Jamais, même avec cette autorisation** : lire une sauvegarde réelle ou un
fichier d’usagers ; publier une donnée personnelle ; contourner un refus de la
plateforme (le signaler une fois, puis continuer le reste).

## Au début de chaque session

1. Vérifier le dépôt, sa branche par défaut, la branche de session et l’état Git.
   Actualiser depuis GitHub avant d’intervenir, sans écraser le travail local.
2. Lire `CLAUDE.md`, `CHANTIERS.md` et les instructions des sous-dossiers
   lorsqu’ils existent. Respecter leurs règles de branche, tests et publication.
   Un chantier ancien ne remplace pas la demande actuelle de l’utilisateur.
3. Avant toute intervention, lire intégralement le `collaboration.md` local
   et appliquer ses règles pendant toute la session, y compris après une
   reprise de contexte. À défaut de copie locale, lire celui de
   `maswaddpt47-cmyk/MD-LIB` si cet accès est disponible.
   Consulter les autres documents selon la tâche : Git, hygiène,
   déploiement, sécurité, AGORA, PWA. Les références CD47 ne s’appliquent
   qu’aux projets concernés, jamais automatiquement aux projets personnels.
4. Si une ressource manque, le signaler une fois, sans inventer son contenu.
   Appliquer cette copie locale et poursuivre le travail qui reste possible.

## Communication et blocages

- Autorisations : section « Autorisations — accès complet » ci-dessus.
- Annoncer l’action et le résultat attendu ; répondre court, clairement,
  sans compliments automatiques ni explications techniques inutiles.
- Donner un point utile au plus toutes les 60 secondes pendant le travail.
- Signaler immédiatement un blocage : cause connue ou « cause inconnue »,
  résultat acquis, solution proposée et éventuelle action précise de l’utilisateur.
- Borner les commandes réseau à 15 secondes. Après un échec, changer de
  méthode seulement avec une raison ; ne pas répéter les tentatives bloquées.
  Préférer un connecteur fonctionnel. Ne pas contourner un refus d’accès.
- Continuer les tâches indépendantes d’une réponse manquante. Respecter les
  autorisations déjà accordées et les limites explicites, dont la lecture seule.
- Fin de tâche (04/11/2026) : vérifier que les opérations et revues nécessaires
  sont terminées, puis conclure le message final par une ligne distincte :
  **✅ TÂCHE TERMINÉE**. Si un traitement reste en cours ou bloque la livraison,
  préciser son état sans annoncer la tâche terminée.

## Décisions, preuves et périmètre

- L’utilisateur décide des déviations à une spécification ou référence :
  exposer la proposition et demander l’arbitrage avant de changer le périmètre.
- Signaler toute contradiction entre les consignes avant l’action concernée.
  Proposer toute nouvelle règle de collaboration à l’utilisateur et attendre
  son accord avant de l’ajouter aux fichiers d’instructions.
- Poser une question si une ambiguïté réelle empêche de choisir correctement ;
  les tâches indépendantes continuent pendant l’attente.
- Distinguer fait mesuré et « hypothèse non vérifiée ». Lire une capture entière
  et signaler une incohérence sans la corriger hors du périmètre autorisé.
- Avant un correctif, suivre la valeur sur tout son chemin : appelants,
  valeurs par défaut, promesses et erreurs. Vérifier le déploiement réel
  avant de diagnostiquer un ancien affichage comme un problème de cache.
- Ne dire « testé », « réparé » ou « en ligne » qu’avec une vérification réelle
  du chemin concerné. Une suite verte ne vaut pas validation par l’utilisateur.
- Compter les nombres annoncés avec une commande ou un outil ; qualifier
  une estimation comme telle. Dater les constats et utiliser l’heure de Paris.
- Règles MD-LIB du 27/11/2026 (80 à 83) : historique git — avant une réécriture,
  clone complet (`git rev-parse --is-shallow-repository` donne `false`),
  réécriture des seuls commits touchés, contrôle par `git clone --mirror`
  (`refs/pull/*` inclus) ; une purge n'efface ni références de pull requests,
  ni forks, ni caches, le dire. Mutation — exécuter d'abord le test sans
  mutation et constater qu'il passe ; restaurer la copie après chaque mutant.
  Données de test — jamais de nom, numéro, adresse ou texte vu sur une capture
  ou un fichier réel ; valeurs manifestement fictives, et chercher dans le diff
  les noms vus à l'écran avant de pousser. Commit — seulement après lecture de
  la sortie complète de la suite locale ; un script en échec se corrige avant,
  ou le commit le dit.

## Git et mémoire de session

- Respecter le workflow du projet, sa branche par défaut et les contraintes
  de la plateforme. Ne pas imposer `main` à un dépôt configuré autrement.
- Un commit conventionnel en français par modification logique. Aucun
  force-push ni écrasement d’un changement concurrent.
- Juste avant de modifier un fichier partagé, actualiser et relire son état.
  Préserver les modifications des autres sessions et les règles déjà présentes.
- Mettre `CHANTIERS.md` à jour à chaque avancée significative : état vérifié,
  référence, reste à faire et invariants. Retirer les tâches achevées en gardant
  les décisions utiles ; l’historique détaillé appartient à Git.
- Lors d’une passation, consigner code poussé, branche, tests réellement passés,
  blocages et prochaine action. Écrire aussi les nouvelles règles convenues
  au bon endroit ; ne pas dépendre de l’historique de conversation.

## Vérifications et livraison

- Doser les tests à ce qui change. Réutiliser le harnais existant et vérifier
  son bon fonctionnement avant de conclure à un défaut du produit.
- Pour calcul, données ou appels serveur : tests ciblés, coût et non-régression
  utiles ; suite complète une fois avant livraison lorsque le projet l’exige.
- Pour un changement de rendu pur : pas de nouveaux tests ou captures par
  défaut. Mesurer débordements, chevauchements et contrastes aux tailles du
  projet ; à défaut, 390 px et 1280×720. Le contrôle utilisateur reste nécessaire.
- La fonction livrée doit être visible là où l’utilisateur teste, démo comprise.
  Dire où cliquer et adapter les textes qui décrivent le comportement modifié.
- Distinguer code local, code poussé, aperçu et production. Avant toute annonce
  « en ligne », vérifier le commit réellement déployé et les étapes de publication.
  Suivre `MD-LIB/deploiement.md` et son vérificateur lorsqu’ils s’appliquent.
- **Suite complète confiée à la CI** (consigne de l'utilisateur du 23/11/2026,
  exception à MD-LIB `collaboration.md` règle 60) : en local, syntaxe et test
  ciblé du calcul touché seulement ; la tâche `tests` de `deploy.yml` bloque la
  mise en ligne. Après le push, vérifier le ✅ du déploiement ; un ❌ se corrige
  avant toute annonce.
- Ne pas désactiver un contrôle requis pour faire passer une livraison.

## Sécurité, audit et instructions

- Ne pas afficher ni committer de secrets ou de données personnelles. Préserver
  les protections existantes et limiter les lectures aux données nécessaires.
- Sur une mission d’audit ou de contradiction en lecture seule, ne pas modifier
  le code ; fournir les preuves `fichier:ligne`, scénario ou mesure.
- Appliquer l’AGORA du projet lorsqu’elle existe ; ne pas répondre à son propre
  bloc. Les constats de sécurité suivent le circuit prévu par le projet.
- Champ de jeton, de clé ou de mot de passe (MD-LIB `collaboration.md` règle 69,
  13/11/2026) : dans un vrai `<form autocomplete="on" action="#">`, avec un
  identifiant fixe `name="username"` `autocomplete="username"` `readonly`
  `tabindex="-1"` `aria-hidden="true"` sorti de l’écran par
  `position:absolute;left:-9999px` (jamais `display:none`), le champ en
  `type="password"` `name="password"` `autocomplete="current-password"` avec un
  `id` unique, et un bouton `type="submit"` ; sur `submit`, `preventDefault()`,
  même enregistrement qu’à la frappe et message de confirmation. Sinon Proton
  Pass ne propose pas la clé. Bouton qui lance l’application : il devient le
  `submit`, garde son libellé, et les `onkeydown` / `onclick` d’origine sont
  retirés (sinon l’action part deux fois).
- Lire les instructions locales des dépôts de sauvegarde avant tout accès aux
  copies. Aucun export, déchiffrement ou changement de visibilité hors demande.
- **Dépôt recréé** (règle 85, 10/12/2026) : après suppression puis recréation d'un
  dépôt sous le même nom, refaire un `git fetch` avant d'écrire. Ne jamais
  republier d'anciennes références (`--mirror`, `--all`, `--tags`) : seulement
  `main`, en avance rapide ; `git ls-remote` ne doit montrer que `main`.
- **Données personnelles dans le conteneur** (règle 86, 10/12/2026) : une
  capture ou un fichier joint contenant des données réelles est signalé (règle
  59) puis supprimé du conteneur (dossiers d'envoi, copies d'images), sans
  attendre une demande ; vérifier par `ls`, le dire en une ligne en rappelant
  que le contenu reste dans l'historique de la conversation. Ne jamais le
  recopier dans un fichier, un test, un commit ou un message.
- Garder les instructions courtes : fusionner les doublons, dater les hypothèses
  et préférer un contrôle utile à une nouvelle couche de règles.

## AGORA — ce que « pull » veut dire (03/11/2026)

Décision de l'utilisateur du 03/11/2026 (MD-LIB `agora.md` §12) : il ne colle
plus de phrase de relais, il dit seulement « pull ». Après le pull :

1. Ouvrir `AGORA.md`, section des blocs ouverts. Pour chaque bloc dont la ligne
   **Contradicteur** dit « Codex » et qui n'a pas encore de réponse
   `### Réponse — Codex`, y répondre selon le gabarit du fichier, avec
   `fichier:ligne`, mesure ou rejeu, sous `### Réponse — Codex — JJ/MM/AAAA`.
2. N'écrire que dans `AGORA.md`, ne modifier aucun autre fichier, puis commit et
   push selon la règle de publication du projet. Une réponse ne modifie jamais
   le code et n'autorise rien : l'utilisateur tranche.
3. Ne jamais répondre à un bloc ouvert par Codex lui-même.
4. Aucun bloc en attente : le dire en une ligne et s'arrêter là, sauf autre
   demande de l'utilisateur.

## Sources communes

Référentiel : `maswaddpt47-cmyk/MD-LIB`, notamment `collaboration.md`,
`git-workflow.md`, `hygiene-instructions.md`, `rgpd-securite.md`,
`deploiement.md` et `agora.md`. Les outils ou hooks propres à Claude Code
ne sont pas supposés installés dans Codex ; vérifier les capacités disponibles.
