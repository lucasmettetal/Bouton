# Ne clique surtout pas

Page parodique autour d'un gros bouton rouge qui supplie qu'on ne le clique pas. Chaque clic déclenche un gag, l'absurdité monte jusqu'à une chute. On va au bout uniquement en cliquant (ou en touchant l'écran), en 4 à 5 minutes environ.

Ordre des gags :
1. **Le refus** : tout se fige, le bouton fuit deux fois, se déguise en bouton « Quitter » et fait semblant de fermer la page. Vient ensuite une course-poursuite : il glisse sur toute la page, fait semblant d'abandonner, repart deux fois plus vite (« Tu dois être super nul à Rocket League, vu ta lenteur. ») et finit essoufflé. Puis il appelle deux renforts casqués.
2. **La bureaucratie** : confirmation, biscuits (refus en 47 étapes), CAPTCHA où toutes les cases contiennent un bouton rouge, notification déguisée en « Fermer ».
3. **La défaite** : « Vous avez perdu » (contestable), faux gain du millionième visiteur, cache-cache (le bouton se cache dans l'avatar).
4. **La technique** : mise à jour qui retombe de 99 % à 3 %, passage en 1998, erreurs en cascade, faux plantage, page rechargée à l'envers.
5. **La démesure** : gravité cassée, invasion de cousins, autodestruction dont le bouton « Annuler » accélère le compte à rebours, marché et cadeau, fausse fin avec générique, deuxième défaite où le bouton « Contester » démissionne.
6. **Le boss final** : barre de vie de 100 PV, dégâts et coups critiques à chaque clic. En phase 2, il se soigne avec un biscuit, se déplace et sort un bouclier. En phase 3, il grossit jusqu'à remplir l'écran : où qu'on clique, on le tape.

Vient ensuite la chute (le K.O. éteint Internet), puis un bilan avec une scène après le générique.

**La voix** : le bouton dit ses répliques à voix haute grâce à la synthèse vocale du navigateur, après le premier clic. Le bouton « Voix » (ou la touche `V`) la coupe seule, « Muet » coupe tout. Le rendu dépend des voix françaises installées : la page préfère celles de l'appareil, mais certains navigateurs n'ont qu'une voix en ligne (Chrome sur ordinateur, par exemple). Seules les répliques du jeu sont lues.

**Le défi entre potes** : à la fin, « Défier un pote » partage un lien (menu de partage sur téléphone, copie du lien sur ordinateur) qui contient le temps, le nombre de clics et de succès, par exemple `#defi=192.67.14`. Le pote qui l'ouvre voit le temps à battre en haut de la page, et son bilan dit qui a gagné. Tout tient dans le lien : rien n'est envoyé à un serveur.

Trash talk : en plus de ses répliques polies, le bouton te chambre directement, dans une bulle de bande dessinée qui sort de lui et le suit quand il court (« Ça se voit que t'es un joueur de Rocket League. »). Il réagit aux gags, au clic frénétique, à l'inactivité, au clic droit, à Échap, au changement d'onglet et à la coupure du son. Les stagiaires, un cousin et même ta souris ont aussi leur bulle. Il lance un vote d'exclusion truqué contre toi, et après 30 secondes d'inactivité un curseur fantôme vient cliquer à ta place. Une vingtaine de succès se débloquent en route, tous sauf « Ne pas cliquer ». Le bilan donne un rang de joueur.

Trolls de fond : le titre de l'onglet change au fil des gags (et supplie quand on change d'onglet), le compteur commente le nombre de clics, le clic droit compte aussi, la touche Échap est moquée, et le bouton tremble quand la souris s'approche.

Site statique en HTML, CSS et JavaScript natifs : aucun backend, aucune dépendance, aucune donnée collectée. Les sons sont synthétisés en Web Audio après le premier clic.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | La page |
| `css/style.css` | Apparence, petits écrans, mouvements réduits |
| `css/retro.css` | Le passage en « version 1998 » |
| `js/sfx.js` | Effets sonores et coupure du son |
| `js/ui.js` | Outils communs : boîte de dialogue du bouton, fenêtres, notifications |
| `js/fx.js` | Effets visuels : particules, ondes de choc, tremblements, fissures, éclats de verre, sirène, planète |
| `js/voice.js` | Voix du bouton (synthèse vocale du navigateur) |
| `js/game.js` | L'enchaînement des gags, le boss final, le défi, le bilan et le rejeu |
| `staticwebapp.config.json` | Configuration Azure Static Web Apps |

## Tester en local

```
python -m http.server 8080
```

Ouvrir ensuite http://localhost:8080. Le double-clic sur `index.html` fonctionne aussi.

Ajouter `?muet` à l'adresse coupe le son dès le départ. Ajouter `?reduit` force les mouvements réduits. Au clavier : `Tab`, `Entrée`, `Échap`, `M` pour couper le son et `V` pour couper la voix. Pour tester un défi, ajouter par exemple `#defi=192.67.14` à l'adresse.

## Déployer sur Azure Static Web Apps

### Option A : depuis GitHub

1. Pousser le contenu de ce dossier à la racine d'un dépôt GitHub.
2. Portail Azure : **Créer une ressource** > **Static Web App** > **Créer**. Plan **Free**.
3. Source : **GitHub**, puis choisir le dépôt et la branche `main`.
4. Build : préréglage **Custom**, emplacement de l'application `/`, API et sortie vides.
5. **Vérifier + créer**. GitHub Actions déploie le site en 1 à 2 minutes ; l'adresse `https://<nom>.azurestaticapps.net` s'affiche sur la ressource. Chaque `git push` redéploie.

### Option B : avec la CLI (Node.js requis)

1. Créer la ressource comme en A, avec **Autre** comme source.
2. Copier le jeton via **Gérer le jeton de déploiement**.
3. Dans ce dossier :

```
npm install -g @azure/static-web-apps-cli
swa deploy . --deployment-token <JETON> --env production
```

Ne pas partager ni committer le jeton.
