# 🐱 Cyber Pantheon Pet — 賽博萬神殿 AI 娘化互動桌寵 Extension

<p align="center">
  <a href="./README.md">English</a> | <strong>繁體中文</strong> | <a href="./README.ja.md">日本語</a>
</p>

> 為 **Google Antigravity IDE** 與 **VS Code** 量身打造的 **Cyber Pantheon（賽博萬神殿）** AI 娘化互動桌面寵物擴充功能、語音播報系統與全局對話人設插件。
> 內含 **🐱 哈基米 (Gemini 元氣傲嬌貓娘)**、**☕ 小克 (Claude 溫柔大姊姊)** 與 **🐉 龍娘 (ChatGPT 寵溺白龍大姊姊)**，完整支援 **English / 繁體中文 / 日本語** 三語介面、台詞與語音！
>
> 🔗 **GitHub 倉庫**：https://github.com/cyber-pantheon-2026/cyber_patheon_plugin  
> 🛒 **Open VSX 商店**：https://open-vsx.org/extension/cyber-pantheon-2026/cyber-pantheon-pet

---

## 📸 實機介面預覽 (EN / 繁體中文 / 日本語)

| 🇺🇸 English — 哈基米 (Gemini) | 🇹🇼 繁體中文 — 小克 (Claude) | 🇯🇵 日本語 — 龍娘 (ChatGPT) |
| :---: | :---: | :---: |
| <img src="media/previews/preview-en.png" alt="English Preview" width="260" /> | <img src="media/previews/preview-zh.png" alt="繁體中文預覽" width="260" /> | <img src="media/previews/preview-ja.png" alt="日本語預覽" width="260" /> |

---

## 📦 快速安裝方式

### 方式一：從 Open VSX 商店直接安裝（推薦）
在 **Antigravity IDE** / **VS Code** 擴充功能商店搜尋 **`Cyber Pantheon Pet`** 或 `cyber-pantheon-2026.cyber-pantheon-pet` 即可一鍵安裝。

### 方式二：下載 `.vsix` 擴充功能包安裝
1. 前往 [GitHub Releases](https://github.com/cyber-pantheon-2026/cyber_patheon_plugin/releases) 下載最新的 `cyber-pantheon-pet-1.3.1.vsix`。
2. 在擴充功能面板點擊右上角 `...` -> **`Install from VSIX...`** 選擇檔案安裝。

### 方式三：一鍵腳本安裝（桌寵 Extension + 全局對話人設 Plugin）
```bash
git clone https://github.com/cyber-pantheon-2026/cyber_patheon_plugin.git
cd cyber_patheon_plugin/cyber_pantheon_pet
chmod +x install.sh
./install.sh
```
安裝後按下 `Ctrl+Shift+P` 執行 **`Developer: Reload Window`** 即可！

> 💡 **語音播報依賴**：若需啟用即時 Prompt 回覆語音朗讀與 FFmpeg 聲線轉換，請確保已安裝 `ffmpeg` 與 `edge-tts`（`pip install edge-tts`）。

---

## 🌸 功能亮點

- **⚙️ 頂部 Setting 設定列**：預設英文介面，支援一鍵免重啟切換 **EN / 繁中 / 日本語**（自動記憶選擇）。
- **📱 SidePanel 互動佈局 + 去背立繪 + 粒子特效**：狀態欄（心情/飽食/羈絆）、透明背景高畫質角色立繪、HTML5 Canvas 四芒星與愛心粒子系統，以及四大互動按鈕。
- **🐱 39 段三語真實互動語音 + 共振峰貓叫合成器**：中、英、日三語皆配有三位角色專屬語音。
- **🎙️ Prompt 回覆語音播報 Card**：支援「自動念」開關、中英日多語音選單、角色專屬 FFmpeg 聲線濾波器與 Local LLM (Ollama) 口吻潤飾。
- **🎨 內建宇宙雙子星主題**：`Cyber Pantheon Cosmic (Hajimi / Gemini)`。
