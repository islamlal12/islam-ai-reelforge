<p align="center">
  <img src="assets/banner.svg" alt="AI Video Forge Banner" width="100%">
</p>

<p align="center">
  <strong>Autonomous Agent-Native Video Production &amp; Motion Suite — Code-Driven, Multi-Style &amp; Auto-Personalized.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License"></a>
  <img src="https://img.shields.io/badge/python-3.10%2B-blue.svg" alt="Python 3.10+">
  <img src="https://img.shields.io/badge/Agent-Claude%20Code%20%7C%20Antigravity%20%7C%20Cursor-purple.svg" alt="Agents">
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-green.svg" alt="Platform">
  <img src="https://img.shields.io/badge/Version-6.8.0-orange.svg" alt="Version">
</p>

<p align="center">
  <a href="README.md"><b>🇸🇦 العربية (الرئيسية)</b></a> •
  <a href="README_en.md"><b>🇬🇧 English</b></a> •
  <a href="README_fr.md"><b>🇫🇷 Français</b></a>
</p>

<p align="center">
  <a href="#-quick-start-one-prompt-setup">⚡ Quick Start</a> •
  <a href="#-results--visual-showcase-before--after">📸 Visual Showcase</a> •
  <a href="#-5-core-skills-suite">📦 5 Core Skills</a> •
  <a href="#-agent-led-onboarding--personalization">🎨 Personalization</a> •
  <a href="#-pro-timeline-exports-davinci--capcut">🎬 DaVinci &amp; CapCut</a> •
  <a href="#-table-of-contents">📖 Table of Contents</a>
</p>

---

## 📖 Table of Contents

- [🌟 Overview](#-overview)
- [📸 Results &amp; Visual Showcase (Before &amp; After)](#-results--visual-showcase-before--after)
- [⚡ Quick Start: One-Prompt Setup for AI Agents](#-quick-start-one-prompt-setup-for-ai-agents)
- [🎨 Agent-Led Onboarding &amp; Personalization](#-agent-led-onboarding--personalization)
- [📦 The 5 Core Skills Suite](#-the-5-core-skills-suite)
- [🎬 Pro Timeline Exports: DaVinci Resolve &amp; CapCut](#-pro-timeline-exports-davinci-resolve--capcut)
- [🛡️ Production Standards &amp; Safety Guardrails](#-production-standards--safety-guardrails)
- [💻 Daily Workflow: How to Command Your Agent](#-daily-workflow-how-to-command-your-agent)
- [⚙️ Manual Installation &amp; Requirements](#-manual-installation--requirements)
- [📄 License &amp; Credits](#-license--credits)

---

## 🌟 Overview

**AI Video Forge** transforms any AI Coding Agent (**Claude Code**, **Antigravity**, **Cursor**, **Codex**, or **Hermes**) into an autonomous, top-tier video editor and motion designer.

Unlike bloated GUI video generators, **AI Video Forge is 100% code-driven**:
- **FFmpeg** executes surgical silence removals, crossfades, and framing cuts.
- **Whisper** (`large-v3-turbo`) transcribes word-by-word with microsecond precision.
- **DeepFilterNet3** cleans voice audio to broadcast standards (-14.0 LUFS) prior to transcription.
- **HTML/Playwright &amp; Chromium** renders 60fps kinetic captions, 3D device mockups, and motion graphics.
- **DaVinci Resolve &amp; CapCut Exporters** deliver open, editable multi-track project timelines.

---

## 📸 Results &amp; Visual Showcase (Before &amp; After)

The visual below illustrates the stark contrast between standard manual footage and the autonomous agent-driven pipeline powered by **AI Video Forge**:

<p align="center">
  <img src="assets/before_after_comparison.svg" alt="Engineering Comparison: Without AI Video Forge vs With AI Video Forge Pipeline" width="100%"/>
</p>

### ⚖️ Side-by-Side Technical Comparison

| Dimension | ❌ Without AI Video Forge (Raw Footage) | ⚡ With AI Video Forge (Agent Pipeline) |
| :--- | :--- | :--- |
| **Pacing &amp; Silences** | Awkward pauses, dead air, and verbal restarts killing retention. | **Surgical silence removal** with 8ms smooth audio crossfades and snappy pacing. |
| **Voice Fidelity** | Room reverb, AC noise, and erratic volume levels (-24 LUFS). | **DeepFilterNet3 studio isolation** and strict broadcast normalization (-14.0 LUFS). |
| **Subtitles &amp; Captions** | Static white text covering face, jumping lines, zero word sync. | **Smart word-timed captions**, kinetic highlights, zero jitter, full BiDi Arabic RTL. |
| **Motion &amp; Visuals** | Static boring frame lacking context, motion, or proof points. | **3D device mockups &amp; background motion canvas** obeying the `R_DOWN` rule. |
| **Safe Zone Layout** | Misaligned text hidden behind TikTok &amp; IG Reels UI buttons. | **Strict 1080×1080 safe-zone compliance** with anchored vertical bands (Y: 1320-1420px). |
| **End Screen &amp; CTA** | Abrupt endings without clear next steps; losing 80% of leads. | **Dynamic branded CTA cards**, DM keyword automation, and persistent account tokens. |

---

## ⚡ Quick Start: One-Prompt Setup for AI Agents

You don't need to manually run dozens of terminal commands. Simply copy the prompt below and paste it directly into your AI Agent (**Claude Code**, **Antigravity**, **Cursor**, etc.):

### 📋 The Copy-Paste Setup &amp; Onboarding Prompt

```markdown
I want to install, configure, and customize the AI Video Forge suite from this repository:
https://github.com/islamlal12/islam-ai-reelforge.git

Please execute the following three stages systematically, pausing at interactive steps for my input:

### Stage 1: Installation & Automated Environment Verification
1. Clone or register the tool into my current workspace/plugin directory.
2. Execute the environment check silently via `bash scripts/00_setup.sh` (or the Windows equivalent `python`).
3. If any core requirement is missing (FFmpeg, Node.js packages) or an optional enhancement is available (e.g., DeepFilterNet3 for studio-grade voice cleanup), ask for my quick confirmation before installing it.

### Stage 2: Architecture & Capabilities Briefing
Once installed, explain to me clearly and concisely:
1. How the tool operates end-to-end (from raw footage to final output, including the mandatory Storyboard Approval Gate before rendering).
2. The 5 core specialized skills available:
   - Talking-head Reels & Ads (`ai-video-forge`)
   - 3D Kinetic Motion & App Demos (`motion-video`)
   - Multicam Podcasts & Interview Cuts (`podcast-video`)
   - Beat-Synced B-Roll Montage (`montage-video`)
   - Profile Covers & YouTube Thumbnails (`thumbnail-video`)
3. The export options available (Final 9:16 MP4, DaVinci Resolve FCPXML multi-track timeline, or CapCut project).
4. Three short, practical prompt examples for my daily video editing requests.

### Stage 3: Deep Personalization & Brand Identity Interview
To ensure my videos have a distinctive, non-generic style, conduct an onboarding interview with me (or launch the interactive onboarding GUI via `python scripts/00_onboard.py --work <dir>` if browser mode is available):
- Brand Colors: Background (`bg`), readable text (`ink`), and accent highlight (`acc`). Alternatively, I can provide my website URL, Instagram handle, or reference screenshots for you to extract a high-contrast palette.
- Typography & Captions: Arabic/Latin font preference and caption layout (`card`, `shadow`, `big`, `underline`, `bar`, or `chunk`).
- Pace & Dynamics: Calm pacing, standard rapid cuts, or hyper-kinetic motion (`slam`, `drop`, `behind-text`).
- Social Handles & CTA Policy: My handles across Instagram, TikTok, and YouTube, plus my default Call-To-Action style (Comment-to-DM keyword automation vs. direct bio link).
- Audio & Output Defaults: My voice preference (original speaker vs. clean edge-tts neural voice), background sound design, and default export format (MP4 vs. DaVinci Resolve timeline).

Save all my preferences permanently into `~/.video-ad-editor/profile.json` and `taste.md` so that every subsequent video automatically follows my brand identity.
```

---

## 🎨 Agent-Led Onboarding &amp; Personalization

Generic AI videos look identical. **AI Video Forge** enforces **persistent brand identity** from day one:

```
~/.video-ad-editor/
├── profile.json       # Permanent brand tokens (colors, font, handles, caption style)
├── logo.png           # Auto-composited brand logo
└── taste.md           # Continuous learning ledger for your personal editing rules
```

### The 5 Dimensions Your Agent Customizes:

| Dimension | Options / Values | How It Impacts Your Videos |
|:---|:---|:---|
| **Palette** | `{bg, ink, acc, clay, mut}` | Auto-computed WCAG contrast ratios. No hardcoded default templates. |
| **Typography** | Readex Pro, Cairo, Tajawal, IBM Plex, etc. | Loaded directly via Chromium font engine with strict RTL BiDi shaping. |
| **Caption Styles** | `card` • `shadow` • `big` • `underline` • `bar` | Word-by-word synced highlights, 0-jitter, fixed Y-axis placement. |
| **Motion &amp; Pacing** | `calm` • `fast` • `hyper` | Dynamic zoom intervals (1.5s–3s), kinetic 3D device rotations. |
| **Export Engines** | `mp4` • `davinci` • `capcut` | Ready-to-publish MP4 or non-destructive timeline projects for manual touch-ups. |

---

## 📦 The 5 Core Skills Suite

| Skill Name | Purpose | Key Capabilities |
|:---|:---|:---|
| **`ai-video-forge`** | Talking-Head Reels &amp; Ads | Silence removal, Whisper word-sync subtitles, face tracking, B-Roll insertion, fact-check &amp; smart remediation, mandatory storyboard approval gate. |
| **`motion-video`** | 3D Kinetic Motion &amp; App Demos | 60fps browser rendering, iPhone 16 Pro &amp; MacBook 3D mockups, interactive UI walkthroughs from raw scripts. |
| **`podcast-video`** | Podcasts &amp; Long-Form Interviews | Multi-cam angle switching, 16:9 full episode mastering, 9:16 short extractions with AI-generated hook titles. |
| **`montage-video`** | Beat-Synced B-Roll Montage | Automatic audio beat detection, cutting B-roll footage on transients, aspect ratios: `9:16`, `1:1`, `16:9`, `4:5`. |
| **`thumbnail-video`** | Covers &amp; YouTube Thumbnails | 1:1 Instagram profile grid-safe reel covers, 16:9 YouTube thumbnails with brand-aligned typography. |

---

## 🎬 Pro Timeline Exports: DaVinci Resolve &amp; CapCut

You are never locked into an automated black box. When you want hands-on control, the agent produces professional timeline project files:

```mermaid
flowchart LR
    A["Raw Video / Audio"] --> B["AI Video Forge Engine"]
    B --> C["Rendered MP4 (Ready to Publish)"]
    B --> D["DaVinci Resolve FCPXML (Universal Timeline)"]
    B --> E["CapCut Project (Draft Folder)"]
    
    D --> D1["V1: Video Cuts & Zoom"]
    D --> D2["A1: Broadcast Clean Audio (-14 LUFS)"]
    D --> D3["A2: Frame-Accurate SFX"]
    D --> D4["Markers: Kinetic Captions & Color Tags"]
```

### 1. DaVinci Resolve Universal Timeline (`timeline.fcpxml`)
Command your agent: *"Export this to DaVinci Resolve"*.
- Generates **FCPXML v1.8/v1.9** for instant import.
- V1 track: Millisecond-accurate video cuts with zoom anchors.
- A1 track: Master voice denoised and normalized to **-14.0 LUFS / -1.5 dBTP**.
- A2 track: Frame-accurate whooshes, risers, and impact SFX.
- Color markers: Highlight keywords and visual cues.

### 2. CapCut Open Project
Command your agent: *"Export this as a CapCut project"*.
- Creates an editable CapCut project folder with pre-cut clips, zoom keyframes, sound layers, and text overlays ready for quick mobile/desktop tweaks.

---

## 🛡️ Production Standards &amp; Safety Guardrails

AI Video Forge incorporates strict production principles built into the core engine:

1. **Pre-Editing Storyboard Approval Gate:**
   The agent MUST generate and present a comprehensive Storyboard table (scene timing, framing, graphics, captions, SFX) and obtain your explicit confirmation before executing cuts or rendering frames.
2. **Fact-Check &amp; Smart Remediation Gate:**
   Integrated into the Pre-Editing Storyboard Gate (after transcription, before cutting or rendering), the agent verifies factual claims (numbers, dates, pricing, tool and model versions) via web search, using Smart Skip for opinion-only videos. For any flagged claim, it proposes 4-tier remediation directly in the Storyboard: Clean Drop (automatic sentence removal with flow check), On-Screen Correction Badge (`MK.correctionBadge`), Micro Re-record Patch for core errors, or a Caption Note—plus cross-video consistency checks for multi-video batches.
3. **Audio Purity &amp; Loudness Compliance:**
   Mandatory noise suppression via DeepFilterNet3 and EBU R128 loudness normalization (-14.0 LUFS) prevents noisy hallucinations in Whisper.
4. **Anti-Face Covering &amp; R_DOWN Protocol:**
   Graphic cards, B-Roll, and mockups never obscure the speaker's face. The engine automatically switches to `R_DOWN` mode, lowering the speaker to the bottom half ($Y \ge 960\text{px}$) while displaying graphics in the top clear zone ($Y = 160-850\text{px}$).
5. **Safe-Zone Preservation (1080×1080):**
   All critical visual components and subtitles reside within the safe zone, avoiding UI obstruction from TikTok/Instagram buttons and overlays.
6. **Zero-Slop Clean Typography:**
   Strict BiDi RTL Arabic rendering, no tofu boxes (`⧄`), and zero emojis in captions for a clean, premium, and authoritative aesthetic.

---

## 💻 Daily Workflow: How to Command Your Agent

Once onboarding is complete, command your agent naturally in your coding agent chat:

```text
# Talking-Head Reel
"Edit this clip into an Instagram reel: ./raw/interview_take1.mov"

# 3D Motion Explainer
"Create a 30-second 3D motion video explaining our app's payment flow based on docs/payment.md"

# Podcast Repurposing
"Extract 3 viral reels with catchy hooks from this 16:9 episode: ./episodes/podcast_04.mp4"

# Beat Montage
"Edit these cafe B-roll clips to match the beat of audio/chill_beat.mp3"

# Reel Cover
"Design a 1:1 Instagram grid-safe cover for my latest reel with the title 'Scale with AI'"

# Adjust Your Personal Style
"Update my taste: make caption highlights yellow (#FCD34D) and use a slightly slower zoom pace"
```

---

## ⚙️ Manual Installation &amp; Requirements

For power users running the scripts directly via CLI:

### Prerequisites
- **Python 3.10+**
- **FFmpeg 6.0+** (added to system `PATH`)
- **Node.js 18+** (for Chromium-based rendering)

### Local Setup
```bash
# Clone the repository
git clone https://github.com/islamlal12/islam-ai-reelforge.git
cd islam-ai-reelforge

# Install Python dependencies
pip install -r requirements.txt

# Install Node dependencies
npm install

# Run automated setup and verification
bash scripts/00_setup.sh
```

---

## 📄 License &amp; Credits

- **License:** Distributed under the [MIT License](LICENSE).
- **Core Engine:** Built with precision by [Islam Laloui](https://github.com/islamlal12) &amp; inspired by modern agentic video production workflows.
