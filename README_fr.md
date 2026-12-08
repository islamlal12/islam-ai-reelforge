<p align="center">
  <img src="assets/banner.svg" alt="AI Video Forge Banner" width="100%">
</p>

<p align="center">
  <strong>Suite de production vidéo et de motion design native pour agents IA — pilotée par le code, multi-styles et hautement personnalisée.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="Licence"></a>
  <img src="https://img.shields.io/badge/python-3.10%2B-blue.svg" alt="Python 3.10+">
  <img src="https://img.shields.io/badge/Agent-Claude%20Code%20%7C%20Antigravity%20%7C%20Cursor-purple.svg" alt="Agents">
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-green.svg" alt="Plateforme">
  <img src="https://img.shields.io/badge/Version-6.8.0-orange.svg" alt="Version">
</p>

<p align="center">
  <a href="README.md"><b>🇸🇦 العربية (الرئيسية)</b></a> •
  <a href="README_en.md"><b>🇬🇧 English</b></a> •
  <a href="README_fr.md"><b>🇫🇷 Français</b></a>
</p>

<p align="center">
  <a href="#-démarrage-rapide-prompt-unique-pour-votre-agent-ia">⚡ Démarrage Rapide</a> •
  <a href="#-comparaison-technique-avant--après">📸 Comparaison Visuelle</a> •
  <a href="#-la-suite-des-5-compétences-clés">📦 5 Compétences</a> •
  <a href="#-personnalisation-guidée-par-lagent-onboarding">🎨 Personnalisation</a> •
  <a href="#-exports-professionnels-davinci-resolve--capcut">🎬 DaVinci &amp; CapCut</a> •
  <a href="#-table-des-matières">📖 Table des matières</a>
</p>

---

## 📖 Table des matières

- [🌟 Présentation](#-présentation)
- [📸 Comparaison technique et visuelle (Avant &amp; Après)](#-comparaison-technique-avant--après)
- [⚡ Démarrage rapide: Prompt unique pour votre Agent IA](#-démarrage-rapide-prompt-unique-pour-votre-agent-ia)
- [🎨 Personnalisation guidée par l'agent (Onboarding)](#-personnalisation-guidée-par-lagent-onboarding)
- [📦 La suite des 5 compétences clés](#-la-suite-des-5-compétences-clés)
- [🎬 Exports professionnels: DaVinci Resolve &amp; CapCut](#-exports-professionnels-davinci-resolve--capcut)
- [🛡️ Standards de production et règles de sécurité](#-standards-de-production-et-règles-de-sécurité)
- [💻 Flux de travail quotidien: Comment piloter votre agent](#-flux-de-travail-quotidien-comment-piloter-votre-agent)
- [⚙️ Installation manuelle et prérequis](#-installation-manuelle-et-prérequis)
- [📄 Licence et crédits](#-licence-et-crédits)

---

## 🌟 Présentation

**AI Video Forge** transforme n'importe quel agent de codage IA (**Claude Code**, **Antigravity**, **Cursor**, **Codex**, ou **Hermes**) en un monteur vidéo professionnel et designer motion autonome.

Contrairement aux solutions d'IA vidéo lourdes et figées dans une interface web, **AI Video Forge est 100% piloté par le code** :
- **FFmpeg :** Effectue les découpes chirurgicales des blancs, les zooms et transitions.
- **Whisper (`large-v3-turbo`) :** Transcription mot-à-mot avec synchronisation temporelle ultra-précise.
- **DeepFilterNet3 :** Nettoyage automatique du bruit et calibrage sonore aux normes de diffusion (-14.0 LUFS) avant transcription.
- **Moteur de rendu graphique (HTML/Chromium) :** Rendu à 60 fps pour sous-titres dynamiques, maquettes d'appareils 3D et canvas cinétiques.
- **Exportateurs DaVinci Resolve &amp; CapCut :** Génération de timelines ouvertes et multipistes pour une retouche manuelle sans contrainte.

---

## 📸 Comparaison technique (Avant &amp; Après)

Le schéma ci-dessous met en évidence la différence majeure entre un montage vidéo brut classique et le traitement automatisé par **AI Video Forge** :

<p align="center">
  <img src="assets/before_after_comparison.svg" alt="Comparaison technique : Sans AI Video Forge vs Avec AI Video Forge" width="100%"/>
</p>

### ⚖️ Tableau comparatif des critères techniques

| Critère technique | ❌ Sans AI Video Forge (Vidéo brute manuelle) | ⚡ Avec AI Video Forge (Pipeline de l'Agent) |
| :--- | :--- | :--- |
| **Rythme &amp; Silences** | Silences gênants, hésitations et faux départs détruisant la rétention. | **Découpage chirurgical des blancs** et transitions audio douces (8ms) pour un débit vif. |
| **Qualité vocale** | Bruits de climatisation, réverbération et volume instable (-24 LUFS). | **Isolation vocale studio par DeepFilterNet3** et normalisation broadcast (-14.0 LUFS). |
| **Sous-titres &amp; Texte** | Sous-titres blancs figés masquant le visage et tressautant sans synchronisation. | **Sous-titres dynamiques calés au mot près**, zéro tremblement et support BiDi parfait. |
| **Éléments graphiques** | Écran statique sans illustrations ni maquettes pour soutenir le propos. | **Motion design 3D et canvas cinétique** avec respect strict du protocole `R_DOWN`. |
| **Zone de sécurité** | Textes mal placés recouverts par l'interface TikTok / Instagram. | **Respect absolu du carré sécurisé (1080×1080)** avec sous-titres centrés (Y: 1320-1420px). |
| **Écran de fin &amp; CTA** | Fin abrupte sans appel à l'action clair, perdant 80% des conversions. | **Cartes de fin interactives dédiées à chaque plateforme** et identité de marque persistante. |

---

## ⚡ Démarrage rapide: Prompt unique pour votre Agent IA

Vous n'avez pas besoin d'exécuter manuellement des dizaines de commandes complexes. Copiez simplement le prompt ci-dessous et collez-le directement à votre agent IA (**Claude Code**, **Antigravity**, **Cursor**, etc.) :

### 📋 Le Prompt Complet d'Installation &amp; d'Onboarding (Copier / Coller)

```markdown
Je souhaite installer, configurer et personnaliser la suite AI Video Forge depuis ce dépôt :
https://github.com/islamlal12/islam-ai-reelforge.git

Merci d'exécuter les trois étapes suivantes méthodiquement, en faisant une pause aux étapes interactives pour me demander mon avis :

### Étape 1 : Installation et vérification automatique de l'environnement
1. Clone ou enregistre l'outil dans mon espace de travail / dossier d'extensions actuel.
2. Exécute silencieusement la vérification de l'environnement via `bash scripts/00_setup.sh` (ou l'équivalent Python sous Windows).
3. S'il manque des dépendances de base (FFmpeg, Node.js) ou si des modules optionnels sont disponibles (ex. DeepFilterNet3 pour la réduction studio du bruit vocal), préviens-moi brièvement et demande mon accord avant de les installer.

### Étape 2 : Explication du fonctionnement et des capacités
Une fois l'installation terminée, explique-moi de manière concise :
1. Comment fonctionne l'outil de la vidéo brute au rendu final (notamment la validation obligatoire du Storyboard avant le découpage et le rendu).
2. Les 5 compétences spécialisées incluses :
   - Reels & publicités face caméra (`ai-video-forge`)
   - Motion design 3D et démos d'applications (`motion-video`)
   - Podcasts et interviews multicaméras (`podcast-video`)
   - Montage synchronisé sur le rythme musical (`montage-video`)
   - Vignettes et couvertures de reels (`thumbnail-video`)
3. Les options d'export disponibles (MP4 final 9:16, timeline DaVinci Resolve FCPXML, ou projet CapCut).
4. Trois exemples courts et concrets de prompts à utiliser au quotidien pour monter mes vidéos.

### Étape 3 : Entretien interactif de personnalisation de marque (Onboarding)
Pour que mes vidéos aient un style unique et non générique, mène un entretien avec moi (ou lance la page web interactive via `python scripts/00_onboard.py --work <dir>` si le navigateur est disponible) pour définir :
- Ma palette de marque : Couleur d'arrière-plan (`bg`), couleur du texte lisible (`ink`), et couleur d'accentuation (`acc`). Tu peux aussi me demander l'URL de mon site web ou des captures d'écran de référence pour en extraire une palette à contraste certifié.
- Typographie & Sous-titres : Choix de la police et style des sous-titres (`card`, `shadow`, `big`, `underline`, `bar`, ou `chunk`).
- Rythme et dynamisme : Rythme calme, découpage rapide standard, ou dynamique intensive (Hyper) avec animations clés.
- Réseaux sociaux & Appel à l'action (CTA) : Mes identifiants sur Instagram, TikTok et YouTube, et le type de CTA par défaut (mot-clé automatisé en commentaire vs lien en bio).
- Audio & Rendu par défaut : Voix naturelle ou voix neurale, effets sonores (SFX), et format d'export privilégié (MP4 direct ou timeline DaVinci Resolve).

Enregistre toutes mes réponses de façon permanente dans `~/.video-ad-editor/profile.json` et `taste.md` pour que toutes mes prochaines vidéos respectent automatiquement ma charte graphique.
```

---

## 🎨 Personnalisation guidée par l'agent (Onboarding)

Les vidéos générées par des IA standardisées se ressemblent toutes. **AI Video Forge** garantit une **identité de marque persistante** :

```
~/.video-ad-editor/
├── profile.json       # Vos paramètres de marque (couleurs, polices, réseaux, style de sous-titres)
├── logo.png           # Votre logo pour intégration automatique
└── taste.md           # Registre d'apprentissage continu mémorisant vos retours
```

### Les 5 axes personnalisés :

| Axe | Valeurs possibles | Impact sur vos vidéos |
|:---|:---|:---|
| **Palette** | `{bg, ink, acc, clay, mut}` | Calcul automatique du contraste WCAG pour une lisibilité parfaite. |
| **Typographie** | Readex Pro, Cairo, Tajawal, Inter... | Rendu Chromium avec gestion parfaite du RTL et de la mise en forme. |
| **Sous-titres** | `card` • `shadow` • `big` • `underline` • `bar` | Synchronisation mot par mot, zéro tremblement vertical, ancrage sécurisé. |
| **Rythme** | `calm` • `fast` • `hyper` | Fréquence de zoom intelligente (1,5s à 3s) et rotation 3D des appareils. |
| **Formats d'export** | `mp4` • `davinci` • `capcut` | Fichier prêt à poster ou projet ouvert multipiste pour ajustements manuels. |

---

## 📦 La suite des 5 compétences clés

| Compétence | Cas d'usage | Fonctionnalités clés |
|:---|:---|:---|
| **`ai-video-forge`** | Reels &amp; Publicités face caméra | Suppression automatique des silences, sous-titres Whisper synchronisés, suivi du visage, B-Roll, vérification des faits et remédiation intelligente, validation obligatoire du storyboard. |
| **`motion-video`** | Motion design 3D &amp; Démos produit | Rendu 60 fps, maquettes 3D d'iPhone 16 Pro et MacBook, démonstration d'applications à partir d'un simple script. |
| **`podcast-video`** | Podcasts &amp; Interviews longues | Changement d'angle de caméra, format horizontal 16:9 complet, ou découpe de shorts 9:16 avec titres accrocheurs automatiques. |
| **`montage-video`** | Montage B-Roll sur le rythme | Détection automatique des transitoires musicaux, découpage dynamique des plans, ratios : `9:16`, `1:1`, `16:9`, `4:5`. |
| **`thumbnail-video`** | Couvertures de reels &amp; Vignettes | Couvertures 1:1 optimisées pour la grille Instagram, miniatures YouTube 16:9 aux couleurs de votre identité. |

---

## 🎬 Exports professionnels: DaVinci Resolve &amp; CapCut

Vous gardez le contrôle total sur votre production grâce à des exports de projets ouverts :

```mermaid
flowchart LR
    A["Fichiers bruts (Vidéo / Audio)"] --> B["Moteur AI Video Forge"]
    B --> C["Fichier MP4 Final (Prêt à publier)"]
    B --> D["Timeline DaVinci Resolve (FCPXML)"]
    B --> E["Projet CapCut (Dossier de montage)"]
    
    D --> D1["V1: Découpes vidéo & Zooms"]
    D --> D2["A1: Voix nettoyée aux normes (-14 LUFS)"]
    D --> D3["A2: Effets sonores synchronisés (SFX)"]
    D --> D4["Marqueurs: Textes & Balises de couleur"]
```

### 1. Timeline Universelle DaVinci Resolve (`timeline.fcpxml`)
Demandez à votre agent : *"Exporte cette vidéo pour DaVinci Resolve"*.
- Génère un fichier **FCPXML v1.8/v1.9** importable en un clic.
- Piste V1 : Clips vidéo découpés à la milliseconde avec zooms préconfigurés.
- Piste A1 : Voix principale débruitée et calibrée à **-14.0 LUFS / -1.5 dBTP**.
- Piste A2 : Effets sonores (SFX) parfaitement calés sur les apparitions graphiques.
- Marqueurs & Sous-titres : Repères visuels sur les mots clés et fichier de sous-titres intégré.

### 2. Projet Ouvert CapCut
Demandez à votre agent : *"Exporte ceci en projet CapCut"*.
- Crée un dossier projet directement éditable dans CapCut (mobile ou desktop) avec découpes, zooms, pistes audio et calques de textes.

---

## 🛡️ Standards de production et règles de sécurité

Le moteur intègre des garde-fous stricts appliqués automatiquement :

1. **Validation préalable du Storyboard (Approval Gate) :**
   L'agent a l'interdiction de découper ou de rendre la vidéo avant de vous avoir présenté un tableau de Storyboard détaillé et d'avoir obtenu votre validation explicite.
2. **Vérification des faits et remédiation intelligente (Fact-Check &amp; Smart Remediation Gate) :**
   Intégrée à la validation préalable du Storyboard (après la transcription et avant le découpage ou le rendu), cette étape vérifie les affirmations factuelles (chiffres, dates, tarifs, versions d'outils et de modèles) via recherche web, avec contournement intelligent (Smart Skip) pour les vidéos purement d'opinion. Pour toute erreur détectée, l'agent propose dans le Storyboard une remédiation à 4 niveaux : suppression propre (retrait automatique de la phrase avec vérification de fluidité), badge de correction à l'écran (`MK.correctionBadge`), court réenregistrement ciblé pour les erreurs majeures, ou note en légende — avec contrôle de cohérence inter-vidéos pour les lots multiples.
3. **Pureté audio &amp; Norme de diffusion :**
   Filtrage systématique par DeepFilterNet3 pour éviter les hallucinations de Whisper causées par le bruit, avec normalisation à -14.0 LUFS.
4. **Protection du visage &amp; Protocole R_DOWN :**
   Les éléments graphiques et B-Roll ne masquent jamais le visage du locuteur. En mode `R_DOWN`, l'orateur est repositionné sur la moitié inférieure ($Y \ge 960\text{px}$) et le haut est réservé aux illustrations.
5. **Zone de sécurité (1080×1080) :**
   Les textes et éléments vitaux restent strictement à l'intérieur de la zone sécurisée pour ne pas être masqués par les boutons de TikTok ou Instagram.
6. **Typographie épurée &amp; Zéro émoji :**
   Sous-titres professionnels, lisibles et sans émojis pour garantir une autorité maximale et un rendu haut de gamme.

---

## 💻 Flux de travail quotidien: Comment piloter votre agent

Une fois la configuration initiale effectuée, parlez naturellement à votre agent :

```text
# Montage d'un Reel face caméra
"Monte cette vidéo en reel Instagram avec des sous-titres précis : ./raw/interview_take1.mov"

# Vidéo explicative Motion 3D
"Génère une vidéo motion de 30 secondes expliquant le parcours d'achat de notre application selon docs/payment.md"

# Découpage de podcast
"Extrais 3 reels percutants avec de bonnes accroches depuis cet épisode : ./episodes/podcast_04.mp4"

# Montage rythmique
"Assemble ces plans de voyage sur le rythme musical du fichier audio/chill_beat.mp3"

# Couverture de Reel
"Crée une couverture 1:1 pour la grille Instagram intitulée 'Gagner 10h par semaine avec l'IA'"

# Modification de style
"Mets à jour mes préférences : choisis une mise en valeur jaune (#FCD34D) pour les sous-titres et ralentis légèrement les zooms"
```

---

## ⚙️ Installation manuelle et prérequis

Pour les développeurs souhaitant exécuter les scripts via le terminal (CLI) :

### Prérequis
- **Python 3.10+**
- **FFmpeg 6.0+** (inclus dans le `PATH`)
- **Node.js 18+** (pour le moteur de rendu graphique Chromium)

### Installation
```bash
# Cloner le dépôt
git clone https://github.com/islamlal12/islam-ai-reelforge.git
cd islam-ai-reelforge

# Installer les dépendances Python
pip install -r requirements.txt

# Installer les dépendances Node
npm install

# Lancer la configuration automatique
bash scripts/00_setup.sh
```

---

## 📄 Licence et crédits

- **Licence :** Distribué sous licence [MIT](LICENSE).
- **Moteur :** Conçu et développé par [Islam Laloui](https://github.com/islamlal12), inspiré par les flux de travail les plus avancés de production vidéo par agents IA.
