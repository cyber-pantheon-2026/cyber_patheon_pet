# 🐱 Cyber Pantheon Pet — AI Anime Companion Extension

<p align="center">
  <strong>English</strong> | <a href="./README.zh-TW.md">繁體中文</a> | <a href="./README.ja.md">日本語</a>
</p>

> An interactive anime AI desktop pet extension, voice reader, and cosmic theme for **Google Antigravity IDE** & **VS Code**.
> Meet the **Cyber Pantheon** trio: **🐱 Hajimi (Gemini Catgirl)**, **☕ Claude-chan (Gentle Big Sister)**, and **🐉 Dragon-chan (ChatGPT White Dragon)** — with full **English / 繁體中文 / 日本語** UI, dialogues, and voices!
>
> 🔗 **GitHub Repository**: https://github.com/cyber-pantheon-2026/cyber_patheon_plugin  
> 🛒 **Open VSX Registry**: https://open-vsx.org/extension/cyber-pantheon-2026/cyber-pantheon-pet

---

## 📸 Preview (EN / 繁體中文 / 日本語)

| 🇺🇸 English — Hajimi (Gemini) | 🇹🇼 繁體中文 — Claude-chan | 🇯🇵 日本語 — Dragon-chan (ChatGPT) |
| :---: | :---: | :---: |
| <img src="media/previews/preview-en.png" alt="Cyber Pantheon Pet English Preview" width="260" /> | <img src="media/previews/preview-zh.png" alt="Cyber Pantheon Pet Traditional Chinese Preview" width="260" /> | <img src="media/previews/preview-ja.png" alt="Cyber Pantheon Pet Japanese Preview" width="260" /> |

---

## 📦 Quick Installation

### Option 1: Install from Open VSX (Recommended)
Search **`Cyber Pantheon Pet`** or `cyber-pantheon-2026.cyber-pantheon-pet` directly in the **Antigravity IDE** / **VS Code** Extensions view and click **Install**.

### Option 2: Install `.vsix` Package
1. Download the latest `cyber-pantheon-pet-1.3.1.vsix` from [GitHub Releases](https://github.com/cyber-pantheon-2026/cyber_patheon_plugin/releases).
2. Open the Extensions panel -> click `...` -> **`Install from VSIX...`** and select the file.

### Option 3: One-Click Script (Extension + Global AI Persona Rules)
```bash
git clone https://github.com/cyber-pantheon-2026/cyber_patheon_plugin.git
cd cyber_patheon_plugin/cyber_pantheon_pet
chmod +x install.sh
./install.sh
```
Then press `Ctrl+Shift+P` and run **`Developer: Reload Window`**.

> 💡 **Voice Synthesis Dependencies**: To enable live Prompt Reply TTS & FFmpeg character timbres, make sure `ffmpeg` and `edge-tts` (`pip install edge-tts`) are installed.

---

## 🌸 Key Features

### 1. ⚙️ Top Settings Bar & Instant Tri-Lingual Switching
- Switch seamlessly between **English (`EN`)**, **Traditional Chinese (`繁中`)**, and **Japanese (`日本語`)** right from the top bar — no reload required, with automatic state persistence.
- Defaults to **English (`EN`)** out of the box.

### 2. 📱 Interactive SidePanel + Transparent Anime Sprites + Particle Canvas
- **Status Bar**: Character badge, live online status, character switcher (`Hajimi` / `Claude` / `Dragon`), and real-time **Mood**, **Satiety**, and **Bond** meters.
- **Character Stage**: Crisp transparent anime character artwork with breathing animation, interactive bounce/wiggle/shake reactions, floating speech bubbles, and an **HTML5 Canvas particle system** (twinkling stars, hearts, and click bursts).
- **4 Action Buttons**:
  - 🐾 **Headpat / Stroke Hair / Touch Horns**: Boosts Mood & Bond with heart bursts and voiced reactions.
  - 🐟 **Dried Fish / Black Tea / Sweet Treat**: Restores Satiety with character-specific snacks & voices.
  - 🪄 **Cat Wand / Chat / Cloud Buddy**: Playful interactions & animations.
  - 💬 **Poke / Hiss**: Triggers Hajimi's iconic Bilibili **"Hiss!"** reaction and playful teasing lines.
- **39 Pre-baked Tri-Lingual Voice Clips + Formant Meow Synth**: Built-in Web Audio dual-formant meow synthesizer plus 39 curated EN / ZH-TW / JA voice clips.

### 3. 🎙️ Prompt Reply Voice Reader Card (Local LLM + Edge-TTS + FFmpeg Timbres)
- **Auto-Read Toggle**: Automatically detects new Antigravity AI prompt replies and reads them aloud in character!
- **Independent Base Voice Selector**: Choose from English (`Ana`, `Ava`, `Emma`, `Jenny`, `Hollie`), Chinese (`HsiaoChen`, `HsiaoYu`, `Xiaoyi`, `Xiaoxiao`, `HiuGaai`), and Japanese (`Nanami`, `Ava/Emma Multilingual`).
- **Character-Specific FFmpeg Timbre Filters**:
  - **🐱 Hajimi**: `+16%` bright energetic catgirl timbre.
  - **☕ Claude-chan**: `+4%` warm, smooth, gentle big-sister timbre.
  - **🐉 Dragon-chan**: `+7%` bright, brisk, cheerful big-sister timbre.
- **Local LLM Style Rewrite (`http://127.0.0.1:11434`)**: Optionally connects to local Ollama (`qwen2.5:1.5b`) to rewrite long technical replies into short, natural in-character summaries (with automatic built-in fallback if Ollama isn't running).

### 4. 🎨 Cosmic Theme Included
Includes **`Cyber Pantheon Cosmic (Hajimi / Gemini)`** (`themes/bilibili-hajimi-theme.json`) — a dark anime-cosmic theme blending Bilibili Pink (`#FB7299`), Gemini Cyan (`#00F2FE`), and Aurora Violet (`#8B5CF6`).

---

## 📜 License
MIT License © [cyber-pantheon-2026](https://github.com/cyber-pantheon-2026/cyber_patheon_plugin)
