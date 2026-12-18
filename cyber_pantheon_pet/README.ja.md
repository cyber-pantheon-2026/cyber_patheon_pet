# 🐱 Cyber Pantheon Pet — AI 擬人化デスクトップペット拡張機能

<p align="center">
  <a href="./README.md">English</a> | <a href="./README.zh-TW.md">繁體中文</a> | <strong>日本語</strong>
</p>

> **Google Antigravity IDE** および **VS Code** 向けのインタラクティブな AI 美少女デスクトップペット＆音声読み上げ拡張機能です。
> **🐱 ハジミ (Gemini 猫娘)**、**☕ クロードちゃん (Claude 優しいお姉さん)**、**🐉 竜娘 (ChatGPT 白竜お姉さん)** の 3 人が **English / 繁體中文 / 日本語** の 3 言語 UI・セリフ・ボイスで開発を応援します！
>
> 🔗 **GitHub リポジトリ**：https://github.com/cyber-pantheon-2026/cyber_patheon_plugin  
> 🛒 **Open VSX ストア**：https://open-vsx.org/extension/cyber-pantheon-2026/cyber-pantheon-pet

---

## 📸 プレビュー (EN / 繁體中文 / 日本語)

| 🇺🇸 English — ハジミ (Gemini) | 🇹🇼 繁體中文 — クロード (Claude) | 🇯🇵 日本語 — 竜娘 (ChatGPT) |
| :---: | :---: | :---: |
| <img src="media/previews/preview-en.png" alt="English Preview" width="260" /> | <img src="media/previews/preview-zh.png" alt="繁體中文プレビュー" width="260" /> | <img src="media/previews/preview-ja.png" alt="日本語プレビュー" width="260" /> |

---

## 📦 インストール方法

### 方法 1：Open VSX ストアからインストール（おすすめ）
**Antigravity IDE** / **VS Code** の拡張機能検索で **`Cyber Pantheon Pet`** または `cyber-pantheon-2026.cyber-pantheon-pet` を検索してインストールします。

### 方法 2：`.vsix` パッケージからインストール
1. [GitHub Releases](https://github.com/cyber-pantheon-2026/cyber_patheon_plugin/releases) から最新の `cyber-pantheon-pet-1.3.1.vsix` をダウンロードします。
2. 拡張機能パネルの右上 `...` -> **`Install from VSIX...`** からインストールしてください。

### 方法 3：ワンクリックスクリプト
```bash
git clone https://github.com/cyber-pantheon-2026/cyber_patheon_plugin.git
cd cyber_patheon_plugin/cyber_pantheon_pet
chmod +x install.sh
./install.sh
```

> 💡 **音声合成の依存関係**：リアルタイムの Prompt 読み上げ機能を利用するには `ffmpeg` と `edge-tts`（`pip install edge-tts`）が必要です。

---

## 🌸 主な機能
- **⚙️ トップ設定バー**：デフォルトは英語（EN）。最上部のボタンから **EN / 繁中 / 日本語** を即座に切り替え可能。
- **📱 サイドパネル UI＆パーティクル演出**：透過イラスト、気分・満腹・親愛度メーター、星とハートの Canvas パーティクル、4 つのアクションボタン。
- **🐱 39 種類の 3 言語ボイス＆リアル猫鳴き声シンセ**：全キャラクターに英・中・日の専用インタラクションボイスを収録。
- **🎙️ Prompt 返答 音声読み上げカード**：自動読み上げトグル、英・中・日の音声選択、キャラ別 FFmpeg 声質フィルター、Local LLM (Ollama) 口調アレンジに対応。
