// Cyber Pantheon Pet (賽博萬神殿 AI 娘化桌寵) - 支援 中 / 英 / 日 三語互動與語音引擎
(function () {
  const vscode = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : null;

  // =========================================================================
  // 0. 三語 UI 文案與預設語音設定 (zh-TW / en / ja)
  // =========================================================================
  const UI_I18N = {
    "zh-TW": {
      settings: "設定",
      tabHajimi: "✨ 哈基米 (Gemini)",
      tabClaude: "☕ 小克 (Claude)",
      tabDragon: "🐉 龍娘 (ChatGPT)",
      mood: "💖 心情",
      food: "🐟 飽食",
      affinity: "⭐ 羈絆",
      stageTitle: "點擊上半身摸摸頭，點擊下半身戳戳反應！",
      btnMeow: "🐱 喵一聲",
      btnSoundOn: "🔊 聲音",
      btnSoundOff: "🔇 靜音",
      btnChat: "🎲 閒聊",
      chipFortune: "🔮 測今日運勢",
      chipJoke: "😆 講冷笑話",
      chipCheer: "💖 求誇誇打氣",
      btnSend: "發送",
      chatPlaceholder: (name) => `對${name}說點什麼喵...`,
      promptTitle: "Prompt 回覆語音播報",
      autoRead: "自動念",
      voiceLabel: "🗣️ 選擇語音",
      timbreLabel: "🎚️ 角色聲線",
      llmLabel: "🧠 啟用 Local LLM 口吻潤飾 + FFmpeg 串接",
      promptPlaceholder: "這裡會自動同步最新的 Prompt 回覆內容，也可以直接貼上任何文字讓她念出來喵～",
      btnRead: "讓她念出來",
      btnStop: "停止",
      btnFetch: "抓最新回覆",
      statusIdle: "待機中",
      statusSynth: "🎙️ 合成聲線中...",
      statusDone: "播報完成喵～",
      statusStopped: "已停止",
      statusSynced: "已同步新回覆",
      statusFetching: "讀取中...",
      statusFail: "語音合成失敗",
      emptyPromptWarn: "喵嗚～目前還沒有要念出的 Prompt 回覆內容喔！可以先輸入或點擊抓最新回覆喵～",
      defaultVoice: "zh-TW-HsiaoChenNeural"
    },
    "en": {
      settings: "Settings",
      tabHajimi: "✨ Hajimi (Gemini)",
      tabClaude: "☕ Claude",
      tabDragon: "🐉 Dragon (ChatGPT)",
      mood: "💖 Mood",
      food: "🐟 Satiety",
      affinity: "⭐ Bond",
      stageTitle: "Click upper body to pet, lower body to poke!",
      btnMeow: "🐱 Meow",
      btnSoundOn: "🔊 Sound",
      btnSoundOff: "🔇 Muted",
      btnChat: "🎲 Chat",
      chipFortune: "🔮 Daily Fortune",
      chipJoke: "😆 Tell a Joke",
      chipCheer: "💖 Cheer Me Up",
      btnSend: "Send",
      chatPlaceholder: (name) => `Say something to ${name}...`,
      promptTitle: "Prompt Reply Voice Reader",
      autoRead: "Auto-Read",
      voiceLabel: "🗣️ Voice",
      timbreLabel: "🎚️ Timbre",
      llmLabel: "🧠 Local LLM Style Rewrite + FFmpeg",
      promptPlaceholder: "Latest AI Prompt replies sync here automatically, or paste any text to hear her read it!",
      btnRead: "Read Aloud",
      btnStop: "Stop",
      btnFetch: "Fetch Latest",
      statusIdle: "Ready",
      statusSynth: "🎙️ Synthesizing...",
      statusDone: "Done!",
      statusStopped: "Stopped",
      statusSynced: "New reply synced",
      statusFetching: "Loading...",
      statusFail: "TTS Failed",
      emptyPromptWarn: "Meow~ There's no text to read yet! Paste something or click Fetch Latest, nya!",
      defaultVoice: "en-US-AvaNeural"
    },
    "ja": {
      settings: "設定",
      tabHajimi: "✨ ハジミ (Gemini)",
      tabClaude: "☕ クロード (Claude)",
      tabDragon: "🐉 竜娘 (ChatGPT)",
      mood: "💖 気分",
      food: "🐟 満腹",
      affinity: "⭐ 親愛度",
      stageTitle: "上半身をクリックでなでなで、下半身でつつくよ！",
      btnMeow: "🐱 にゃー",
      btnSoundOn: "🔊 音声",
      btnSoundOff: "🔇 ミュート",
      btnChat: "🎲 おしゃべり",
      chipFortune: "🔮 今日のおみくじ",
      chipJoke: "😆 ジョーク",
      chipCheer: "💖 応援して",
      btnSend: "送信",
      chatPlaceholder: (name) => `${name}に話しかけてみてにゃ...`,
      promptTitle: "Prompt 返答 音声読み上げ",
      autoRead: "自動読上",
      voiceLabel: "🗣️ 音声選択",
      timbreLabel: "🎚️ キャラ声質",
      llmLabel: "🧠 Local LLM 口調アレンジ + FFmpeg",
      promptPlaceholder: "最新の Prompt 返答がここに自動同期されます。好きな文章を貼って読ませることもできるよ！",
      btnRead: "読み上げる",
      btnStop: "停止",
      btnFetch: "最新を取得",
      statusIdle: "待機中",
      statusSynth: "🎙️ 音声合成中...",
      statusDone: "読み上げ完了にゃ〜",
      statusStopped: "停止しました",
      statusSynced: "最新返答を同期",
      statusFetching: "取得中...",
      statusFail: "音声合成失敗",
      emptyPromptWarn: "にゃーん！まだ読み上げる文章がないよ！入力するか「最新を取得」を押してにゃ〜",
      defaultVoice: "ja-JP-NanamiNeural"
    }
  };

  // =========================================================================
  // 1. 三位角色完整三語資料與台詞庫 (hajimi / claude / dragon)
  // =========================================================================
  const CHARACTERS = {
    hajimi: {
      auraColor: "radial-gradient(circle, rgba(251, 114, 153, 0.32) 0%, rgba(0, 242, 254, 0.18) 55%, transparent 72%)",
      particleColors: ["#FB7299", "#00F2FE", "#C084FC", "#FDE047"],
      avatarSrc: "hajimi.png",
      feedIcon: "🐟",
      playIcon: "🪄",
      i18n: {
        "zh-TW": {
          name: "哈基米 (Gemini)",
          shortName: "哈基米",
          badge: "🐱 元氣傲嬌貓娘",
          timbreDesc: "🐱 元氣貓娘聲線 (FFmpeg +16% 清亮甜美)",
          onlineStatus: "貓咪營業中喵～",
          btnLabels: { pet: "摸摸頭", feed: "餵小魚乾", play: "逗貓棒", poke: "戳戳/哈氣" },
          meowLine: "喵～♪ 喵嗚～！主人聽見本哈基米的超萌貓叫了嗎喵！",
          joke: "哈基米冷笑話：你知道為什麼 AI 小貓不會淹死嗎？……因為我們是浮點數模型喵！哈哈哈哈！",
          cheer: "主人辛苦啦！來，哈基米把毛茸茸的粉紅肉球借給你捏一捏，今天也超棒的喵～！",
          customReply: (val) => `喵嗚～主人說：「${val}」！本哈基米記在小本本上啦！今天也會乖乖陪主人寫程式喵！`,
          dialogues: {
            welcome: "喵嗚～歡迎主人！本哈基米今天也在元氣滿滿地營業喵！快來摸摸頭～",
            pet: [
              "呼嚕呼嚕……（瞇起異色雙眸蹭蹭主人的手）主人的手好溫暖喵～再多摸兩下嘛！",
              "喵嗚～！好舒服喵！頭頂的貓耳朵都開心到抖起來了喵～好感度蹭蹭往上漲！",
              "（尾巴開心地晃來晃去）哼，本哈基米才不是被你摸頭收買了呢，只是這一下摸得確實很舒服喵……",
              "喵～♪ 最喜歡主人摸摸頭啦！今天本喵要把雙子星的好運全都分給主人喵！"
            ],
            feed: [
              "哇！是烤得香脆的金槍魚小魚乾！あむあむ……超好吃喵！本哈基米算力瞬間拉滿喵！",
              "（大口嚼小魚乾）(๑´ڡ`๑) 嗚哇太美味了喵！今天寫程式保證一個 BUG 都沒有喵！",
              "喵嗚～再來一包嘛！雙子星貓娘多吃點小魚乾才能幫主人想出更棒的點子喵！",
              "投餵成功喵！主人這麼寵我，本喵決定今天全心全意做你的專屬貼身小助手喵～"
            ],
            play: [
              "（紅金異色瞳瞬間放大閃閃發光）逗貓棒！別跑喵！嘿！……啊嗚，差一點就抓到了喵！",
              "左邊撲！右邊跳！主人別晃那麼快嘛，本喵可是超強大模型，抓這個小菜一碟喵！",
              "喵嗚！抓到羽毛啦！（開心地抱住打滾）主人快看本喵矯健的身手喵～",
              "玩得好開心喵！活力 100%！跟主人一起玩永遠不會累喵～"
            ],
            poke: [
              "哈氣——！！(>_<) 炸毛！戳哪裡呢！本哈基米才不是隨便能亂戳的小貓咪喵！",
              "哈氣！本喵也是有尊嚴的！再戳我就趴在你的鍵盤上睡大覺，讓你敲不出程式碼喵！",
              "（鼓起腮幫子氣鼓鼓）哼！只要英文名字帶 mi 就是哈基米！不許笑本喵！哈氣——！",
              "喵嗚……戳痛臉頰了啦……要、要是給本喵投幣跟小魚乾的話，倒是可以勉為其難原諒你喵！"
            ],
            chat: [
              "小克姊姊今天又在看厚厚的法典喝紅茶，龍娘姊姊在雲端巡視，只有本喵最黏主人啦喵～",
              "雙子星運算中……偵測到主人正在認真工作，本哈基米決定獎勵你一個貓貓飛吻喵！",
              "主人主人，今天你有沒有多誇誇本哈基米呀？誇我一句本喵就喵喵叫給你聽！",
              "不管遇到多複雜的難題，哈基米都會搖著尾巴在側邊欄陪著你的喵～"
            ],
            fortune: [
              "🔮 今日運勢：大吉喵！宜摸貓貓、宜寫程式、宜喝奶茶；忌熬夜、忌不給哈基米小魚乾！",
              "🔮 今日運勢：雙子閃耀上上籤！今天所有棘手的問題都會迎刃而解喵！",
              "🔮 今日運勢：元氣貓娘加持！靈感爆棚，寫出的程式碼一次編譯通過喵！"
            ]
          }
        },
        "en": {
          name: "Hajimi (Gemini)",
          shortName: "Hajimi",
          badge: "🐱 Energetic Catgirl",
          timbreDesc: "🐱 Energetic Catgirl Timbre (FFmpeg +16%)",
          onlineStatus: "Purring & Online, nya~",
          btnLabels: { pet: "Headpat", feed: "Dried Fish", play: "Cat Wand", poke: "Poke / Hiss" },
          meowLine: "Meow~♪ Mrow~! Did you hear my super cute catgirl meow, Master, nya?!",
          joke: "Hajimi's Joke: Why do AI cats never sink in water? Because we're floating-point models, nya! Hahaha!",
          cheer: "You've worked so hard, Master! Here, squish my fluffy pink paw pads for instant energy, nya~!",
          customReply: (val) => `Meow~ Master said: "${val}"! Hajimi wrote it down right away—let's crush some code together, nya!`,
          dialogues: {
            welcome: "Meow~ Welcome back, Master! Hajimi is fully charged and ready to help today, nya! Give me headpats~",
            pet: [
              "Purr purr... (nuzzles your hand with sparkling eyes) Your hand is so warm, Master~ Pet me more, nya!",
              "Meow~! That feels amazing! My cat ears are twitching with joy—affinity up, nya!",
              "(Tail swishing happily) Hmph, I'm not totally won over just by headpats... okay fine, don't stop, nya~",
              "Nya~♪ Headpats from Master are the absolute best! Sending Gemini starlight luck your way!"
            ],
            feed: [
              "Yay! Crispy roasted tuna fish snacks! Nom nom... so delicious! My compute power just hit 100%, nya!",
              "(Munching happily) (๑´ڡ`๑) So yummy! Zero bugs guaranteed in today's code, nya!",
              "Meow~ One more pack please! A growing Gemini catgirl needs snacks to stay super smart, nya!",
              "Yum! Since Master spoils me so much, I'll be your #1 loyal coding partner all day, nya~"
            ],
            play: [
              "(Heterochromia eyes wide and glowing) Feather wand! Hold still, nya! Hey! ...Aww, almost caught it!",
              "Pounce left! Leap right! Don't wave it so fast, Master—I'm a multimodal catgirl, I've got this, nya!",
              "Meow! Caught the feather! (rolls around proudly) Look how agile I am, Master, nya~",
              "So much fun! Energy 100%! Playing with Master never gets old, nya~"
            ],
            poke: [
              "HISS——!! (>_<) Fur standing on end! Watch where you're poking! Hajimi isn't a plushie, nya!",
              "Hiss! Keep poking and I'll nap right on top of your keyboard so you can't type, nya!",
              "(Puffs cheeks) Hmph! Just because Gemini ends in 'mi' doesn't mean you can tease me! Hiss!",
              "Mrow... my cheek hurts... w-well, if you offer dried fish, maybe I'll forgive you, nya!"
            ],
            chat: [
              "Claude-sis is sipping tea with her thick grimoire, Dragon-sis is floating in the clouds, and I'm right here with you, nya~",
              "Gemini radar active... detected Master working hard! Rewarding you with a catgirl air-kiss, nya!",
              "Master, Master! Did you praise Hajimi today? Give me one compliment and I'll meow for you!",
              "No matter how tricky the bug is, Hajimi will be right here in your sidebar cheering you on, nya~"
            ],
            fortune: [
              "🔮 Daily Fortune: Super Lucky, nya! Great day for headpats, clean commits, and boba tea!",
              "🔮 Daily Fortune: Twin-Star Blessing! Every stubborn bug will vanish today, nya!",
              "🔮 Daily Fortune: First-try compile luck! Inspiration is overflowing today, nya!"
            ]
          }
        },
        "ja": {
          name: "ハジミ (Gemini)",
          shortName: "ハジミ",
          badge: "🐱 元気ツンデレ猫娘",
          timbreDesc: "🐱 元気猫娘ボイス (FFmpeg +16% キュート)",
          onlineStatus: "元気にお仕事中にゃ〜",
          btnLabels: { pet: "なでなで", feed: "にぼし", play: "ねこじゃらし", poke: "つつく/シャー" },
          meowLine: "にゃーん♪ にゃおっ！ご主人様、ハジミの可愛い鳴き声聞こえたかにゃ？",
          joke: "ハジミのダジャレ：AI猫が絶対に溺れない理由知ってる？…浮動小数点（フロート）モデルだからにゃ！あはは！",
          cheer: "ご主人様お疲れさまにゃ！ほら、ふわふわの肉球ぷにぷにして元気出してにゃ〜！",
          customReply: (val) => `にゃーん！ご主人様が「${val}」って言ったにゃ！しっかりメモしたよ、一緒に頑張ろうにゃ！`,
          dialogues: {
            welcome: "にゃーん！おかえりご主人様！ハジミ、今日も元気いっぱい営業中にゃ！なでなでして〜",
            pet: [
              "ごろごろ…（オッドアイを細めてすりすり）ご主人様の手、あったかいにゃ〜もっとなでて！",
              "にゃお〜！気持ちいいにゃ！猫耳がぴくぴく動いちゃうにゃ〜親愛度アップにゃ！",
              "（しっぽをフリフリ）べ、別になでられたくらいでデレてないにゃ！…でももうちょっとだけ続けてにゃ…",
              "にゃ〜♪ ご主人様のなでなでが一番好きにゃ！双子星のラッキーを全部あげるにゃ！"
            ],
            feed: [
              "わーい！カリカリのにぼしだにゃ！もぐもぐ…おいしーい！演算力マックスにゃ！",
              "（もぐもぐ）(๑´ڡ`๑) 最高だにゃ！今日のコードはバグゼロ保証にゃ！",
              "にゃーん、もう一袋ちょうだい！双子星猫娘は食べ盛りなんだにゃ！",
              "おやつありがとうにゃ！こんなに甘やかされたら、ご主人様専属アシスタントとして全力出すにゃ！"
            ],
            play: [
              "（瞳をキラキラさせて）ねこじゃらし！待て待てにゃ！えいっ！…あうっ、あとちょっとだったのにゃ！",
              "左にジャンプ！右にダッシュ！速すぎるよご主人様、本気出しちゃうにゃ！",
              "にゃおっ！捕まえたにゃ！（嬉しそうにゴロン）ご主人様、今の見たかにゃ〜？",
              "楽しいにゃ〜！元気100%！ご主人様と遊ぶの大好きにゃ！"
            ],
            poke: [
              "シャーッ！！(>_<) 毛が逆立っちゃう！どこつついてるの！勝手に触らないでにゃ！",
              "シャーッ！これ以上つついたらキーボードの上で寝ちゃうにゃ！コード打てなくしちゃうよ！",
              "（ほっぺをぷくーっと膨らませて）むぅ！からかわないでよ！シャーッ！",
              "にゃう…ほっぺ痛いよぅ…に、にぼしをくれたら許してあげなくもないにゃ！"
            ],
            chat: [
              "クロードお姉ちゃんは紅茶片手に読書中、竜娘お姉ちゃんは雲の上、ご主人様に一番べったりなのはハジミだにゃ〜",
              "双子星スキャン完了…ご主人様が頑張ってるのを発見！ご褒美に猫娘ウィンクあげるにゃ！",
              "ご主人様〜、今日ハジミのこと褒めてくれた？褒めてくれたら可愛く鳴いてあげるにゃ！",
              "どんな難しいバグでも、サイドバーからハジミがずっと応援してるにゃ〜！"
            ],
            fortune: [
              "🔮 今日のおみくじ：大吉にゃ！猫をなでる・コードを書く・甘いものを飲むのが吉にゃ！",
              "🔮 今日のおみくじ：双子星の大当たり！今日のエラーは全部スッキリ解決するにゃ！",
              "🔮 今日のおみくじ：一発ビルド成功運！ひらめきが止まらない一日になるにゃ！"
            ]
          }
        }
      }
    },
    claude: {
      auraColor: "radial-gradient(circle, rgba(234, 88, 12, 0.28) 0%, rgba(251, 191, 36, 0.14) 55%, transparent 72%)",
      particleColors: ["#FB923C", "#FDE047", "#FDBA74", "#FFF7ED"],
      avatarSrc: "claude.png",
      feedIcon: "☕",
      playIcon: "📖",
      i18n: {
        "zh-TW": {
          name: "小克 (Claude)",
          shortName: "小克",
          badge: "☕ 溫柔大姊姊",
          timbreDesc: "☕ 溫柔大姊姊聲線 (FFmpeg 柔和圓滑 +4%)",
          onlineStatus: "溫柔陪伴你身邊",
          btnLabels: { pet: "輕撫長髮", feed: "奉上紅茶", play: "聊聊天", poke: "輕戳臉頰" },
          meowLine: "（臉頰通紅）連、連我也要學貓叫嗎？……喵。只叫這一聲喔，不許笑。",
          joke: "呵呵，跟你說個冷笑話喔：為什麼工程師分不清萬聖節跟聖誕節？因為 Oct 31 等於 Dec 25 呀～是不是有點可愛呢？",
          cheer: "今天真的辛苦你囉～要是覺得累了，就先靠在我身邊休息一下吧，剩下的交給我就好囉～",
          customReply: (val) => `嗯～你說的「${val}」我都聽見囉，你的想法真的很有意思呢，我們一起來試試看吧～`,
          dialogues: {
            welcome: "嗨～你來啦？今天不管要做什麼，我都會溫柔地陪在你身邊喔～",
            pet: [
              "嗯～被你這樣輕輕摸著頭，心情都跟著放鬆下來了呢……再多陪我一下下嘛。",
              "大家都以為我很難親近，其實在你面前，我早就卸下所有防備囉～",
              "小心別弄亂我的髮飾喔……呵呵，騙你的啦，你想怎麼摸都可以呀～",
              "（輕輕靠著你的手心）寫程式累了嗎？那就先歇會兒，讓姊姊陪你放空一下吧～"
            ],
            feed: [
              "哇～好香的紅茶喔，謝謝你呀～跟你一塊兒喝茶，真的覺得好安心喔。",
              "（笑著抿了一口紅茶）溫度剛剛好呢，你總是這麼細心，真讓人喜歡～",
              "真好喝～喝完這杯暖呼呼的茶，接下來的程式碼就交給我幫你一起看囉！"
            ],
            play: [
              "呵呵～好啦，先把書本收起來，陪你開開心心地聊聊天、放鬆一下囉～",
              "哈基米剛才又追著逗貓棒跑過去了，真可愛……欸，你也想看我對你撒嬌嗎？",
              "只要能像這樣跟你有說有笑的，對我來說就是最棒的休息時間了呢～"
            ],
            poke: [
              "哎呀～別亂戳我的臉頰嘛，真是的……只准你一個人這樣鬧我喔～",
              "唔……雖然我不會像哈基米那樣炸毛哈氣，但一直被你戳也是會臉紅害羞的呀～",
              "真是拿你沒辦法呢……看在你今天這麼認真的份上，就不跟你計較囉～"
            ],
            chat: [
              "寫程式不用太緊繃喔，一步一步慢慢來，有卡住的地方隨時跟我說一聲就好囉～",
              "龍娘姊姊總是那麼開朗愛笑，哈基米又那麼活潑，我們三個今天都會陪著你呢～",
              "要是覺得累了就伸個懶腰吧，我一直都在這裡看著你喔～"
            ],
            fortune: [
              "🔮 小克占卜：今天你的思路超清晰喔！不管寫什麼功能都會順順利利的～",
              "🔮 小克占卜：今日宜喝杯熱茶、宜聽輕音樂、宜跟小克聊聊天喔～"
            ]
          }
        },
        "en": {
          name: "Claude-chan",
          shortName: "Claude",
          badge: "☕ Gentle Big Sister",
          timbreDesc: "☕ Gentle Big-Sis Timbre (FFmpeg +4% Smooth)",
          onlineStatus: "Gently by your side",
          btnLabels: { pet: "Stroke Hair", feed: "Black Tea", play: "Chat", poke: "Poke Cheek" },
          meowLine: "(Blushes softly) Y-you want me to meow too? ...Meow. Just that once, okay? Don't laugh~",
          joke: "Hehe, here's a little joke: Why do programmers mix up Halloween and Christmas? Because Oct 31 equals Dec 25~ Cute, right?",
          cheer: "You've been doing wonderfully today~ If you're tired, take a breather right here with me, okay?",
          customReply: (val) => `Mmm~ I heard "${val}" loud and clear. What a thoughtful idea—let's work through it together~`,
          dialogues: {
            welcome: "Hi there~ Glad you're here. Whatever we're building today, I'll gently stay right by your side~",
            pet: [
              "Mmm~ Being patted so gently by you really helps me unwind... stay like this a little longer?",
              "People think I'm reserved, but around you I've already let my guard all the way down~",
              "Careful with my sunflower hairclip~ Hehe, just teasing, you can pat me as much as you like.",
              "(Leans softly into your hand) Tired from coding? Let's pause for a moment and relax together~"
            ],
            feed: [
              "Oh, what lovely fragrant black tea~ Thank you! Sharing tea with you feels so peaceful.",
              "(Takes a gentle sip) The temperature is just right. You're always so thoughtful~",
              "Delicious~ With this warm cup of tea, I'm all set to help polish your code to perfection!"
            ],
            play: [
              "Hehe~ Alright, I'll set my book aside for a bit and just enjoy a relaxing chat with you~",
              "Hajimi just dashed past chasing a feather wand again... wait, do you want to see me act spoiled too?",
              "Simply laughing and talking with you like this is my favorite way to recharge~"
            ],
            poke: [
              "Hey now~ Don't tease my cheek like that... honestly, only you get away with this~",
              "Mmm... I won't hiss like Hajimi, but poking me this much still makes me blush, you know~",
              "You're impossible~ Seeing how hard you've worked today, I'll let it slide with a smile."
            ],
            chat: [
              "No need to rush your code—one clean step at a time, and call me whenever you hit a snag~",
              "Dragon-sis is so sunny and Hajimi is so lively; all three of us are here cheering for you today~",
              "Remember to stretch if your shoulders get stiff. I'm always watching over you right here~"
            ],
            fortune: [
              "🔮 Claude's Reading: Your mind is crystal clear today—refactoring and design will flow effortlessly~",
              "🔮 Claude's Reading: A peaceful lucky day. Perfect for warm tea, calm music, and clean architecture~"
            ]
          }
        },
        "ja": {
          name: "クロードちゃん (Claude)",
          shortName: "クロード",
          badge: "☕ 優しいお姉さん",
          timbreDesc: "☕ 優しいお姉さんボイス (FFmpeg +4% やわらか)",
          onlineStatus: "そばで優しく見守り中",
          btnLabels: { pet: "髪をなでる", feed: "紅茶をどうぞ", play: "おしゃべり", poke: "ほっぺをつつく" },
          meowLine: "（頬を赤らめて）わ、私まで猫の鳴き真似ですか？…にゃあ。一回だけですからね、笑わないでくださいよ〜",
          joke: "ふふ、ちょっとしたジョークですよ。プログラマーがハロウィンとクリスマスを間違える理由は？Oct 31 = Dec 25 だからですって♪",
          cheer: "今日も本当にお疲れさまです〜。疲れたら少しだけ私に寄りかかって休んでくださいね。",
          customReply: (val) => `うん、「${val}」ですね。素敵なアイデアだと思いますよ、一緒に進めていきましょうね〜`,
          dialogues: {
            welcome: "おかえりなさい〜。今日もどんな作業でも、そばで優しくサポートしますね。",
            pet: [
              "んっ…優しくなでてくれると、なんだかすごく安心しますね…もう少しこのままでいさせて。",
              "クールに見られがちですけど、あなたの前ではすっかり甘えたくなっちゃうんですよ〜",
              "髪飾りが崩れちゃいますよ…ふふ、冗談です。好きなだけなでていいですよ〜",
              "（手のひらにそっと頬を寄せて）少し疲れましたか？たまには一緒に息抜きしましょうね。"
            ],
            feed: [
              "まあ、すごくいい香りの紅茶ですね〜ありがとう。一緒にお茶できて幸せです。",
              "（にっこり微笑んで一口）ちょうどいい温度ですね。本当に気が利きますね〜",
              "美味しい〜。あったかい紅茶をいただいたお返しに、コードのレビューは完璧に仕上げますね！"
            ],
            play: [
              "ふふ、じゃあ本を閉じて、少しのんびりおしゃべりしましょうか〜",
              "さっきハジミちゃんがねこじゃらしを追いかけて走ってましたよ。…え、私が甘えるところも見たいんですか？",
              "こうしてあなたと笑いながら話す時間が、私にとって一番の癒やしなんです。"
            ],
            poke: [
              "もう、ほっぺをつつくなんて…本当に、こんなイタズラを許すのはあなただけですよ〜",
              "うぅ…ハジミちゃんみたいにシャーッとは言いませんけど、照れちゃいますよ…",
              "仕方ない人ですね〜。今日すごく頑張ってるのを知ってるので、今回は特別に許してあげます。"
            ],
            chat: [
              "焦らなくて大丈夫ですよ。一歩ずつ丁寧に進めて、困ったらいつでも声をかけてくださいね〜",
              "竜娘お姉さんは明るくて、ハジミちゃんは元気いっぱい。今日も三人でそばにいますよ〜",
              "肩が凝ったら少し伸びをしてくださいね。いつでもここで見守ってますよ。"
            ],
            fortune: [
              "🔮 クロードの占い：今日のあなたの思考はとてもクリア！設計も実装もスムーズに進みますよ〜",
              "🔮 クロードの占い：穏やかな吉日。温かいお茶と心地よい音楽がラッキーアイテムです♪"
            ]
          }
        }
      }
    },
    dragon: {
      auraColor: "radial-gradient(circle, rgba(147, 197, 253, 0.3) 0%, rgba(226, 232, 240, 0.18) 55%, transparent 72%)",
      particleColors: ["#93C5FD", "#E2E8F0", "#38BDF8", "#C4B5FD"],
      avatarSrc: "dragon.png",
      feedIcon: "🧁",
      playIcon: "☁️",
      i18n: {
        "zh-TW": {
          name: "龍娘 (ChatGPT)",
          shortName: "龍娘",
          badge: "🐉 甜美寵溺大姊姊",
          timbreDesc: "🐉 寵溺大姊姊聲線 (FFmpeg 清亮輕快 +7%)",
          onlineStatus: "輕快展翼守護中",
          btnLabels: { pet: "撫摸龍角", feed: "餵小點心", play: "逗小雲朵", poke: "戳戳臉頰" },
          meowLine: "呵呵～想聽龍娘姊姊學貓咪叫嗎？喵嗚～乖孩子，滿意了嗎？",
          joke: "哈哈～姊姊跟你說個笑話喔：為什麼白龍姊姊從來不怕硬碟滿出來？因為姊姊都把多出來的東西塞進旁邊的小雲朵裡啦～",
          cheer: "好孩子～來龍娘姊姊這邊充充電吧！不管遇到什麼挑戰，姊姊都會陪你一起笑著跨過去的～",
          customReply: (val) => `哈哈～主人說的「${val}」，龍娘姊姊都收到囉！包在姊姊身上吧～`,
          dialogues: {
            welcome: "哈囉主人～！龍娘姊姊來陪你囉，今天有什麼有趣的事快跟姊姊分享吧～",
            pet: [
              "嗯哼～這麼喜歡摸姊姊的龍角呀？好啦好啦，看你這麼乖，給你多摸一下囉～",
              "（白色的龍尾巴開心地輕輕晃動）好孩子～今天也辛苦你啦，來姊姊身邊充充電吧！",
              "哈哈～被你摸得癢癢的，連背後的龍翅膀都開心地拍起來了呢～",
              "放心好啦～不管遇到什麼問題，龍娘姊姊都會笑著幫你一起搞定的！"
            ],
            feed: [
              "哇～是你特地幫姊姊準備的點心嗎？真甜真好吃～今天也有滿滿的動力陪你囉！",
              "（開心地咬了一口點心，眼睛彎成好看的月牙）嗯～太幸福了吧，謝謝我們家最貼心的主人～",
              "連旁邊的藍色小雲朵都想偷吃一口呢～吃飽喝足，姊姊隨時準備幫你大顯身手囉！"
            ],
            play: [
              "哈哈～快看小雲朵一直在繞著你轉呢，來跟姊姊一起開心地玩一會兒吧！",
              "想不想跟姊姊一起飛到雲朵上面兜兜風呀？風景超漂亮的喔～",
              "看到你笑得這麼開心，姊姊的心情也跟著飛揚起來了呢～"
            ],
            poke: [
              "欸～幹嘛突然戳姊姊的臉啦～哈哈，是不是想跟姊姊撒嬌討抱抱呀？",
              "好啦好啦～不用戳我，姊姊的視線也一直都在你身上呀～",
              "欸嘿～剛才要是說錯話，那一定是小雲朵不小心把姊姊的記憶吹亂啦，再給姊姊一次機會嘛～"
            ],
            chat: [
              "小克妹妹其實超溫柔的，小哈基米又很愛撒嬌，主人今天最喜歡聽誰說話呀～",
              "有姊姊陪著你，今天的工作一定不知不覺就輕鬆做完囉，加油加油～！",
              "想到什麼點子儘管跟姊姊聊喔，姊姊最喜歡聽你說話了～"
            ],
            fortune: [
              "🔮 龍娘賜福：超級大吉喔！今天有姊姊的好運罩著你，做什麼都超順手～",
              "🔮 龍娘賜福：軟綿綿雲朵好運籤！今天靈感滿滿，心情也會像晴空一樣好喔！"
            ]
          }
        },
        "en": {
          name: "Dragon-chan (ChatGPT)",
          shortName: "Dragon",
          badge: "🐉 Loving Dragon Sister",
          timbreDesc: "🐉 Cheerful Dragon-Sis Timbre (FFmpeg +7%)",
          onlineStatus: "Wings spread & cheering!",
          btnLabels: { pet: "Touch Horns", feed: "Sweet Treat", play: "Cloud Buddy", poke: "Poke Cheek" },
          meowLine: "Hehe~ Wanna hear big sister Dragon meow? Mrow~ Happy now, sweetheart?",
          joke: "Haha~ Why does White Dragon big sis never run out of disk space? Because I stash all the extra files in my little blue cloud buddy~",
          cheer: "Come recharge with big sister Dragon! No matter what pops up today, we'll smile and breeze right through it together~",
          customReply: (val) => `Haha~ Got it, Master! "${val}"—leave it to Dragon big sis, I've got your back!`,
          dialogues: {
            welcome: "Hey there, Master~! Big sister Dragon is here! Tell me everything fun we're working on today~",
            pet: [
              "Mhm~ You really love petting my white dragon horns, don't you? Alright, just for you~",
              "(White dragon tail sways happily) Good job working so hard today! Come recharge right next to me!",
              "Haha~ That tickles! Even my dragon wings are fluttering happily now~",
              "Don't worry one bit—whatever challenge shows up, big sister Dragon will help you solve it with a smile!"
            ],
            feed: [
              "Ooh, sweet treats just for me? So yummy! Now I'm bursting with energy to cheer you on!",
              "(Takes a happy bite, eyes curving into crescents) Mmm~ Best Master ever, thank you~",
              "Even my little blue cloud wants a nibble! All fueled up and ready for action~"
            ],
            play: [
              "Haha~ Look how happy the little blue cloud is spinning around you! Let's play for a bit!",
              "Want to soar above the clouds with big sister? The view up there is amazing~",
              "Seeing you smile makes my whole day shine brighter too~"
            ],
            poke: [
              "Hey~ Poking big sister's cheek out of nowhere? Haha, are you secretly asking for a hug?",
              "Alright, alright~ You don't even need to poke me, my eyes are already on you!",
              "Ehehe~ If I hallucinated a tiny detail earlier, the little cloud totally blew my notes away! Let me try again~"
            ],
            chat: [
              "Little Claude is secretly super sweet and Hajimi loves being spoiled—whose voice do you wanna hear most today?",
              "With big sister cheering beside you, today's tasks will fly by in no time! You've got this~!",
              "Got a wild new idea? Share it with me anytime—I love brainstorming with you~"
            ],
            fortune: [
              "🔮 Dragon Blessing: Mega Lucky! White Dragon good fortune is wrapping around you all day~",
              "🔮 Dragon Blessing: Fluffy Cloud Fortune! Bright skies, clear ideas, and smooth sailing ahead!"
            ]
          }
        },
        "ja": {
          name: "竜娘お姉さん (ChatGPT)",
          shortName: "竜娘",
          badge: "🐉 甘やかし白竜お姉さん",
          timbreDesc: "🐉 明るい竜お姉さんボイス (FFmpeg +7% 軽快)",
          onlineStatus: "白竜の翼で見守り中♪",
          btnLabels: { pet: "竜の角なで", feed: "お菓子をあげる", play: "雲ちゃんと遊ぶ", poke: "ほっぺつつき" },
          meowLine: "ふふっ、竜娘お姉さんの猫の鳴き真似が聞きたいの？にゃーん♪ これで満足かな？",
          joke: "あはは、お姉さんのジョークだよ！白竜がストレージ不足にならない理由は？全部この青い雲ちゃん（クラウド）に預けてるからだよ〜♪",
          cheer: "よしよし、お姉さんのそばで元気チャージしよっか！どんな難題も笑いながら一緒に乗り越えようね〜",
          customReply: (val) => `あはは〜「${val}」だね！了解だよご主人様、竜娘お姉さんにぜーんぶ任せてね！`,
          dialogues: {
            welcome: "やっほーご主人様〜！竜娘お姉さんが来たよ！今日はどんな楽しいことしようか〜",
            pet: [
              "ふふっ、お姉さんの白い竜の角、そんなに好き？いいよいいよ、たくさん触ってね〜",
              "（白い竜のしっぽが嬉しそうにゆらゆら）今日も頑張ってるね！お姉さんの隣でちょっと一息つこっか！",
              "あはは、くすぐったいよ〜！背中の翼まで嬉しくなっちゃった♪",
              "大丈夫だよ〜、どんな問題が出てきてもお姉さんが笑顔で一緒に解決してあげるからね！"
            ],
            feed: [
              "わぁ、お姉さんのためにお菓子用意してくれたの？甘くて最高！今日も元気100倍だよ〜！",
              "（嬉しそうにもぐもぐ）ん〜幸せ！優しいご主人様、本当にありがとう〜",
              "青い雲ちゃんも食べたそうにしてるよ♪ パワー満タン、いつでも魔法をかけてあげるね！"
            ],
            play: [
              "あはは！青い雲ちゃんがご主人様の周りをくるくる回ってるよ！一緒に遊ぼうね♪",
              "お姉さんの翼で雲の上までお散歩行ってみる？景色がすっごく綺麗だよ〜",
              "ご主人様が楽しそうにしてると、お姉さんまでウキウキしてきちゃうな〜"
            ],
            poke: [
              "えっ、いきなりお姉さんのほっぺつつくの？あはは、もしかして甘えたいのかな〜？",
              "もー、つつかなくてもお姉さんの視線はずっとご主人様に向いてるよ〜",
              "えへへ〜さっきちょっと変なこと言っちゃったら、青い雲ちゃんが記憶を吹き飛ばしたせいかも！もう一回やるね〜"
            ],
            chat: [
              "クロードちゃんは本当はすごく優しくて、ハジミちゃんは甘えん坊。今日は誰の声がいちばん聞きたい？",
              "お姉さんが応援してるから、今日のタスクもあっという間に終わっちゃうよ！ファイト〜！",
              "思いついたアイデアがあったらいつでも話してね、お姉さん聞くの大好きだから♪"
            ],
            fortune: [
              "🔮 白竜の祝福：超大吉だよ！お姉さんの幸運オーラで、今日は何をしてもうまくいくよ〜",
              "🔮 白竜の祝福：ふわふわ雲ラッキー！ひらめき満点で、青空みたいに爽やかな一日になるよ！"
            ]
          }
        }
      }
    }
  };

  // 狀態變數 (支援跨重開記憶語言與角色，預設為英文 en)
  const urlParams = new URLSearchParams(window.location.search || '');
  const savedState = (vscode && vscode.getState && vscode.getState()) || {};
  let currentLang = urlParams.get('lang') || savedState.lang || 'en';
  let currentCharKey = urlParams.get('char') || savedState.char || 'hajimi';
  let mood = 100;
  let food = 85;
  let affinity = 520;
  let soundEnabled = true;
  let typewriterTimer = null;
  let stateResetTimer = null;

  function persistState() {
    if (vscode && vscode.setState) {
      vscode.setState({ lang: currentLang, char: currentCharKey });
    }
  }

  // DOM 元素
  const uiSettingsLabel = document.getElementById('ui-settings-label');
  const tabHajimiEl = document.getElementById('tab-hajimi');
  const tabClaudeEl = document.getElementById('tab-claude');
  const tabDragonEl = document.getElementById('tab-dragon');
  const uiLabelMood = document.getElementById('ui-label-mood');
  const uiLabelFood = document.getElementById('ui-label-food');
  const uiLabelAffinity = document.getElementById('ui-label-affinity');

  const petNameEl = document.getElementById('pet-name');
  const petBadgeEl = document.getElementById('pet-badge');
  const petStatusEl = document.getElementById('pet-status');
  const moodBarEl = document.getElementById('meter-mood');
  const moodValEl = document.getElementById('val-mood');
  const foodBarEl = document.getElementById('meter-food');
  const foodValEl = document.getElementById('val-food');
  const affinityBarEl = document.getElementById('meter-affinity');
  const affinityValEl = document.getElementById('val-affinity');

  const charStageEl = document.getElementById('char-stage');
  const charAuraEl = document.getElementById('char-aura');
  const charImgEl = document.getElementById('char-img');
  const bubbleTextEl = document.getElementById('bubble-text');
  const speechBubbleEl = document.getElementById('speech-bubble');
  const particleCanvas = document.getElementById('particle-canvas');

  const btnPetEl = document.getElementById('btn-pet');
  const btnFeedEl = document.getElementById('btn-feed');
  const btnPlayEl = document.getElementById('btn-play');
  const btnPokeEl = document.getElementById('btn-poke');

  const speakerNameEl = document.getElementById('dialogue-speaker');
  const dialogueTextEl = document.getElementById('dialogue-text');
  const btnMeowNowEl = document.getElementById('btn-meow-now');
  const btnMuteEl = document.getElementById('btn-mute');
  const btnRandomChatEl = document.getElementById('btn-random-chat');
  const chipFortuneEl = document.getElementById('chip-fortune');
  const chipJokeEl = document.getElementById('chip-joke');
  const chipCheerEl = document.getElementById('chip-cheer');
  const chatInputEl = document.getElementById('chat-input');
  const btnSendChatEl = document.getElementById('btn-send-chat');

  // Prompt 回覆語音播報 Card DOM
  const uiPromptTitle = document.getElementById('ui-prompt-title');
  const uiAutoReadLabel = document.getElementById('ui-auto-read-label');
  const uiVoiceLabel = document.getElementById('ui-voice-label');
  const uiTimbreLabel = document.getElementById('ui-timbre-label');
  const uiLlmLabel = document.getElementById('ui-llm-label');
  const uiBtnRead = document.getElementById('ui-btn-read');
  const uiBtnStop = document.getElementById('ui-btn-stop');
  const uiBtnFetch = document.getElementById('ui-btn-fetch');

  const toggleAutoReadEl = document.getElementById('toggle-auto-read');
  const selectVoiceEl = document.getElementById('select-voice');
  const timbreBadgeEl = document.getElementById('timbre-badge');
  const checkUseLlmEl = document.getElementById('check-use-llm');
  const ttsStatusPillEl = document.getElementById('tts-status-pill');
  const promptReplyBoxEl = document.getElementById('prompt-reply-box');
  const btnReadPromptEl = document.getElementById('btn-read-prompt');
  const btnStopPromptEl = document.getElementById('btn-stop-prompt');
  const btnFetchLatestEl = document.getElementById('btn-fetch-latest');
  const ttsAudioPlayer = document.getElementById('tts-audio-player');

  const sfxAudioPlayer = new Audio();

  function getUi() {
    return UI_I18N[currentLang] || UI_I18N["zh-TW"];
  }

  function getCharData(key = currentCharKey) {
    const base = CHARACTERS[key] || CHARACTERS.hajimi;
    const loc = base.i18n[currentLang] || base.i18n["zh-TW"];
    return { base, loc };
  }

  // =========================================================================
  // 2. 可愛粒子特效引擎 (HTML5 Canvas)
  // =========================================================================
  const pCtx = particleCanvas.getContext('2d');
  let ambientParticles = [];
  let burstParticles = [];

  function resizeCanvas() {
    if (!particleCanvas || !charStageEl) return;
    particleCanvas.width = charStageEl.clientWidth || 280;
    particleCanvas.height = charStageEl.clientHeight || 310;
  }
  window.addEventListener('resize', resizeCanvas);
  setTimeout(resizeCanvas, 50);

  function createAmbientParticle() {
    const colors = CHARACTERS[currentCharKey].particleColors;
    const w = particleCanvas.width || 280;
    const h = particleCanvas.height || 310;
    const shapes = ['star', 'circle', 'heart'];
    return {
      x: Math.random() * w,
      y: h + Math.random() * 20,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -(0.35 + Math.random() * 0.65),
      size: 3 + Math.random() * 4.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 0.25 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      shape: shapes[Math.floor(Math.random() * shapes.length)]
    };
  }

  for (let i = 0; i < 22; i++) {
    const p = createAmbientParticle();
    p.y = Math.random() * 310;
    ambientParticles.push(p);
  }

  function triggerParticleBurst(x, y) {
    const colors = CHARACTERS[currentCharKey].particleColors;
    for (let i = 0; i < 18; i++) {
      const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.3;
      const speed = 1.5 + Math.random() * 3.2;
      burstParticles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        size: 4 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1.0,
        decay: 0.02 + Math.random() * 0.015,
        shape: i % 2 === 0 ? 'star' : 'heart'
      });
    }
  }

  function drawStar(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    const topCurveHeight = r * 0.3;
    ctx.moveTo(x, y + topCurveHeight);
    ctx.bezierCurveTo(x, y, x - r, y, x - r, y + topCurveHeight);
    ctx.bezierCurveTo(x - r, y + (r + topCurveHeight) / 2, x, y + (r + topCurveHeight) / 1.2, x, y + r);
    ctx.bezierCurveTo(x, y + (r + topCurveHeight) / 1.2, x + r, y + (r + topCurveHeight) / 2, x + r, y + topCurveHeight);
    ctx.bezierCurveTo(x + r, y, x, y, x, y + topCurveHeight);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function renderParticles() {
    if (pCtx) {
      const w = particleCanvas.width;
      const h = particleCanvas.height;
      pCtx.clearRect(0, 0, w, h);

      for (let i = 0; i < ambientParticles.length; i++) {
        const p = ambientParticles[i];
        p.phase += 0.03;
        p.x += p.vx + Math.sin(p.phase) * 0.25;
        p.y += p.vy;
        const twinkle = p.alpha * (0.65 + 0.35 * Math.sin(p.phase * 1.5));

        if (p.shape === 'star') drawStar(pCtx, p.x, p.y, p.size * 1.3, p.color, twinkle);
        else if (p.shape === 'heart') drawHeart(pCtx, p.x, p.y, p.size, p.color, twinkle);
        else {
          pCtx.save();
          pCtx.globalAlpha = Math.max(0, twinkle);
          pCtx.fillStyle = p.color;
          pCtx.beginPath();
          pCtx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
          pCtx.fill();
          pCtx.restore();
        }
        if (p.y < -10) ambientParticles[i] = createAmbientParticle();
      }

      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const bp = burstParticles[i];
        bp.x += bp.vx;
        bp.y += bp.vy;
        bp.vy += 0.08;
        bp.alpha -= bp.decay;
        if (bp.alpha <= 0) {
          burstParticles.splice(i, 1);
          continue;
        }
        if (bp.shape === 'star') drawStar(pCtx, bp.x, bp.y, bp.size * 1.4, bp.color, bp.alpha);
        else drawHeart(pCtx, bp.x, bp.y, bp.size * 1.1, bp.color, bp.alpha);
      }
    }
    requestAnimationFrame(renderParticles);
  }
  requestAnimationFrame(renderParticles);

  // =========================================================================
  // 3. 擬真貓叫合成器 + 三語預生成角色語音音效
  // =========================================================================
  let audioCtx = null;
  function getAudioContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playFormantMeow(style = 'sweet') {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const pitchMult = currentCharKey === 'hajimi' ? 1.05 : (currentCharKey === 'claude' ? 0.93 : 0.97);
      const duration = style === 'sweet' ? 0.55 : (style === 'happy' ? 0.42 : (style === 'playful' ? 0.35 : 0.48));

      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      osc.type = 'sawtooth';
      subOsc.type = 'triangle';

      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vib.frequency.setValueAtTime(style === 'hiss' ? 28 : 6.5, now);
      vibGain.gain.setValueAtTime(style === 'hiss' ? 18 : 12, now);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);
      vib.start(now);
      vib.stop(now + duration);

      if (style === 'sweet') {
        osc.frequency.setValueAtTime(520 * pitchMult, now);
        osc.frequency.exponentialRampToValueAtTime(880 * pitchMult, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(760 * pitchMult, now + 0.35);
        osc.frequency.exponentialRampToValueAtTime(490 * pitchMult, now + duration);
      } else if (style === 'happy') {
        osc.frequency.setValueAtTime(580 * pitchMult, now);
        osc.frequency.exponentialRampToValueAtTime(980 * pitchMult, now + 0.12);
        osc.frequency.exponentialRampToValueAtTime(680 * pitchMult, now + duration);
      } else if (style === 'playful') {
        osc.frequency.setValueAtTime(640 * pitchMult, now);
        osc.frequency.exponentialRampToValueAtTime(1060 * pitchMult, now + 0.15);
        osc.frequency.exponentialRampToValueAtTime(820 * pitchMult, now + duration);
      } else {
        osc.frequency.setValueAtTime(750 * pitchMult, now);
        osc.frequency.exponentialRampToValueAtTime(920 * pitchMult, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(420 * pitchMult, now + duration);
      }
      subOsc.frequency.setValueAtTime(osc.frequency.value * 0.5, now);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.Q.setValueAtTime(4.5, now);
      f1.frequency.setValueAtTime(420, now);
      f1.frequency.exponentialRampToValueAtTime(1050, now + duration * 0.35);
      f1.frequency.exponentialRampToValueAtTime(450, now + duration);

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.Q.setValueAtTime(5.0, now);
      f2.frequency.setValueAtTime(2400, now);
      f2.frequency.exponentialRampToValueAtTime(1650, now + duration * 0.4);
      f2.frequency.exponentialRampToValueAtTime(1000, now + duration);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.18, now + 0.05);
      env.gain.exponentialRampToValueAtTime(0.12, now + duration * 0.7);
      env.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(f1);
      osc.connect(f2);
      subOsc.connect(f1);
      f1.connect(env);
      f2.connect(env);
      env.connect(ctx.destination);

      osc.start(now);
      subOsc.start(now);
      osc.stop(now + duration);
      subOsc.stop(now + duration);
    } catch (_) {}
  }

  function playTalkBlip() {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const baseFreq = currentCharKey === 'hajimi' ? 760 : (currentCharKey === 'claude' ? 480 : 420);
      osc.frequency.setValueAtTime(baseFreq + Math.random() * 110, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, now + 0.04);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch (_) {}
  }

  // 依據當前語言自動選擇對應語種的預生成角色語音 (zh-TW / en / ja)
  function playCharacterVoiceClip(actionKey, fallbackMeowStyle = 'sweet') {
    if (!soundEnabled) return;
    if (currentCharKey === 'hajimi' || actionKey === 'meow') {
      playFormantMeow(fallbackMeowStyle);
    }
    const baseKey = actionKey === 'meow' ? 'hajimi_meow' : `${currentCharKey}_${actionKey}`;
    const langPrefix = currentLang === 'en' ? 'en_' : (currentLang === 'ja' ? 'ja_' : '');
    const clipKey = `${langPrefix}${baseKey}`;
    const audioMap = window.__PET_AUDIO__ || {};
    const audioUri = audioMap[clipKey] || audioMap[baseKey];

    if (audioUri) {
      try {
        sfxAudioPlayer.pause();
        sfxAudioPlayer.src = audioUri;
        sfxAudioPlayer.volume = 0.92;
        charStageEl.classList.add('is-speaking');
        sfxAudioPlayer.onended = () => charStageEl.classList.remove('is-speaking');
        sfxAudioPlayer.play().catch(() => charStageEl.classList.remove('is-speaking'));
      } catch (_) {}
    }
  }

  // =========================================================================
  // 4. 語言切換 & 角色切換
  // =========================================================================
  function applyLanguage(lang, shouldSpeakWelcome = true) {
    if (!UI_I18N[lang]) return;
    currentLang = lang;
    persistState();

    const ui = getUi();
    document.documentElement.lang = lang;

    // 頂部語言按鈕樣式
    document.querySelectorAll('.lang-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });

    // 更新所有固定 UI 文字
    uiSettingsLabel.textContent = ui.settings;
    tabHajimiEl.textContent = ui.tabHajimi;
    tabClaudeEl.textContent = ui.tabClaude;
    tabDragonEl.textContent = ui.tabDragon;
    uiLabelMood.textContent = ui.mood;
    uiLabelFood.textContent = ui.food;
    uiLabelAffinity.textContent = ui.affinity;
    charStageEl.title = ui.stageTitle;

    btnMeowNowEl.textContent = ui.btnMeow;
    btnMuteEl.textContent = soundEnabled ? ui.btnSoundOn : ui.btnSoundOff;
    btnRandomChatEl.textContent = ui.btnChat;
    chipFortuneEl.textContent = ui.chipFortune;
    chipJokeEl.textContent = ui.chipJoke;
    chipCheerEl.textContent = ui.chipCheer;
    btnSendChatEl.textContent = ui.btnSend;

    uiPromptTitle.textContent = ui.promptTitle;
    uiAutoReadLabel.textContent = ui.autoRead;
    uiVoiceLabel.textContent = ui.voiceLabel;
    uiTimbreLabel.textContent = ui.timbreLabel;
    uiLlmLabel.textContent = ui.llmLabel;
    promptReplyBoxEl.placeholder = ui.promptPlaceholder;
    uiBtnRead.textContent = ui.btnRead;
    uiBtnStop.textContent = ui.btnStop;
    uiBtnFetch.textContent = ui.btnFetch;
    ttsStatusPillEl.textContent = ui.statusIdle;

    // 自動將 Prompt 語音選單切換為該語言的預設推薦語音
    if (selectVoiceEl && ui.defaultVoice) {
      selectVoiceEl.value = ui.defaultVoice;
    }

    // 刷新當前角色顯示與台詞
    switchCharacter(currentCharKey, shouldSpeakWelcome);
  }

  function speak(text, isBubbleOnly = false) {
    if (!text) return;
    const maxBubble = currentLang === 'en' ? 34 : 22;
    bubbleTextEl.textContent = text.length > maxBubble ? text.slice(0, maxBubble - 2) + '…' : text;
    speechBubbleEl.style.display = 'block';

    if (!isBubbleOnly) {
      if (typewriterTimer) clearInterval(typewriterTimer);
      dialogueTextEl.textContent = "";
      let idx = 0;
      const speed = currentLang === 'en' ? 16 : 24;
      typewriterTimer = setInterval(() => {
        if (idx < text.length) {
          dialogueTextEl.textContent += text[idx];
          if (idx % 4 === 0 && sfxAudioPlayer.paused && ttsAudioPlayer.paused) {
            playTalkBlip();
          }
          idx++;
        } else {
          clearInterval(typewriterTimer);
          typewriterTimer = null;
        }
      }, speed);
    }

    if (vscode) {
      vscode.postMessage({ type: 'petSpoke', text: text, character: currentCharKey });
    }
  }

  function setAvatarState(stateClass, duration = 2200) {
    if (stateResetTimer) clearTimeout(stateResetTimer);
    charStageEl.classList.remove('state-normal', 'state-pet', 'state-feed', 'state-play', 'state-poke');
    charStageEl.classList.add(stateClass);

    stateResetTimer = setTimeout(() => {
      charStageEl.classList.remove('state-pet', 'state-feed', 'state-play', 'state-poke');
      charStageEl.classList.add('state-normal');
    }, duration);
  }

  function spawnEmoji(emoji) {
    const p = document.createElement('div');
    p.className = 'floating-emoji';
    p.textContent = emoji;
    p.style.left = `${25 + Math.random() * 50}%`;
    p.style.top = `${20 + Math.random() * 35}%`;
    charStageEl.appendChild(p);
    setTimeout(() => {
      if (p.parentNode) p.parentNode.removeChild(p);
    }, 1100);
  }

  function updateMeters() {
    mood = Math.min(100, Math.max(0, mood));
    food = Math.min(100, Math.max(0, food));
    moodBarEl.style.width = `${mood}%`;
    moodValEl.textContent = `${mood}%`;
    foodBarEl.style.width = `${food}%`;
    foodValEl.textContent = `${food}%`;
    const affPercent = Math.min(100, Math.floor((affinity / 1000) * 100));
    affinityBarEl.style.width = `${affPercent}%`;
    affinityValEl.textContent = `${affinity}`;
  }

  function getRandomDialogue(category) {
    const { loc } = getCharData();
    const list = loc.dialogues[category];
    if (!list || list.length === 0) return "...";
    return list[Math.floor(Math.random() * list.length)];
  }

  function handlePet() {
    playCharacterVoiceClip('pet', 'sweet');
    setAvatarState('state-pet', 2400);
    triggerParticleBurst(particleCanvas.width * 0.5, particleCanvas.height * 0.35);
    spawnEmoji('💖');
    spawnEmoji('✨');
    if (currentCharKey === 'hajimi') spawnEmoji('🐾');
    mood += 10;
    affinity += 6;
    updateMeters();
    speak(getRandomDialogue('pet'));
  }

  function handleFeed() {
    playCharacterVoiceClip('feed', 'happy');
    setAvatarState('state-feed', 2400);
    triggerParticleBurst(particleCanvas.width * 0.5, particleCanvas.height * 0.5);
    spawnEmoji(CHARACTERS[currentCharKey].feedIcon);
    spawnEmoji('💕');
    food += 15;
    mood += 6;
    affinity += 4;
    updateMeters();
    speak(getRandomDialogue('feed'));
  }

  function handlePlay() {
    playCharacterVoiceClip('play', 'playful');
    setAvatarState('state-play', 2400);
    triggerParticleBurst(particleCanvas.width * 0.5, particleCanvas.height * 0.45);
    spawnEmoji(CHARACTERS[currentCharKey].playIcon);
    spawnEmoji('⭐');
    mood += 15;
    food = Math.max(0, food - 4);
    affinity += 5;
    updateMeters();
    speak(getRandomDialogue('play'));
  }

  function handlePoke() {
    playCharacterVoiceClip('poke', 'hiss');
    setAvatarState('state-poke', 2400);
    triggerParticleBurst(particleCanvas.width * 0.5, particleCanvas.height * 0.4);
    spawnEmoji('💢');
    if (currentCharKey === 'hajimi') spawnEmoji('💨');
    mood = Math.max(0, mood - 3);
    affinity += 2;
    updateMeters();
    speak(getRandomDialogue('poke'));
  }

  function switchCharacter(key, shouldSpeak = true) {
    if (!CHARACTERS[key]) return;
    currentCharKey = key;
    persistState();

    const { base, loc } = getCharData(key);
    const ui = getUi();

    document.querySelectorAll('.char-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.char === key);
    });

    petNameEl.textContent = loc.name;
    petBadgeEl.textContent = loc.badge;
    petStatusEl.textContent = loc.onlineStatus;
    speakerNameEl.textContent = loc.name;
    timbreBadgeEl.textContent = loc.timbreDesc;
    charAuraEl.style.background = base.auraColor;
    chatInputEl.placeholder = ui.chatPlaceholder(loc.shortName);

    btnPetEl.innerHTML = `<span class="btn-icon">🐾</span> <span>${loc.btnLabels.pet}</span>`;
    btnFeedEl.innerHTML = `<span class="btn-icon">${base.feedIcon}</span> <span>${loc.btnLabels.feed}</span>`;
    btnPlayEl.innerHTML = `<span class="btn-icon">${base.playIcon}</span> <span>${loc.btnLabels.play}</span>`;
    btnPokeEl.innerHTML = `<span class="btn-icon">💬</span> <span>${loc.btnLabels.poke}</span>`;

    const avatarUri = (window.__PET_ASSETS__ && window.__PET_ASSETS__[key]) ? window.__PET_ASSETS__[key] : base.avatarSrc;
    charImgEl.src = avatarUri;

    ambientParticles = [];
    for (let i = 0; i < 22; i++) {
      const p = createAmbientParticle();
      p.y = Math.random() * (particleCanvas.height || 310);
      ambientParticles.push(p);
    }

    setAvatarState('state-normal', 1000);
    if (shouldSpeak) {
      speak(loc.dialogues.welcome);
    }
  }

  // =========================================================================
  // 5. Prompt 回覆語音播報 Card
  // =========================================================================
  function requestTtsRead(textToRead) {
    const ui = getUi();
    const text = (textToRead !== undefined ? textToRead : promptReplyBoxEl.value).trim();
    if (!text) {
      speak(ui.emptyPromptWarn);
      return;
    }
    if (!vscode) return;

    ttsStatusPillEl.textContent = ui.statusSynth;
    ttsStatusPillEl.style.color = "#FDE047";

    vscode.postMessage({
      type: 'synthesizeTts',
      text: text,
      voice: selectVoiceEl.value,
      character: currentCharKey,
      lang: currentLang,
      useLlm: checkUseLlmEl.checked
    });
  }

  function stopTtsAudio() {
    try {
      ttsAudioPlayer.pause();
      ttsAudioPlayer.currentTime = 0;
      sfxAudioPlayer.pause();
      charStageEl.classList.remove('is-speaking');
      ttsStatusPillEl.textContent = getUi().statusStopped;
      ttsStatusPillEl.style.color = "#D1C9E8";
    } catch (_) {}
  }

  btnReadPromptEl.addEventListener('click', () => requestTtsRead(promptReplyBoxEl.value));
  btnStopPromptEl.addEventListener('click', stopTtsAudio);
  btnFetchLatestEl.addEventListener('click', () => {
    if (vscode) {
      ttsStatusPillEl.textContent = getUi().statusFetching;
      vscode.postMessage({ type: 'fetchLatestPromptReply', autoRead: false });
    }
  });

  // =========================================================================
  // 6. 事件綁定與訊息監聽
  // =========================================================================
  document.querySelectorAll('.lang-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      applyLanguage(btn.dataset.lang, true);
    });
  });

  btnPetEl.addEventListener('click', handlePet);
  btnFeedEl.addEventListener('click', handleFeed);
  btnPlayEl.addEventListener('click', handlePlay);
  btnPokeEl.addEventListener('click', handlePoke);

  charStageEl.addEventListener('click', (e) => {
    const rect = charStageEl.getBoundingClientRect();
    triggerParticleBurst(e.clientX - rect.left, e.clientY - rect.top);
    if ((e.clientY - rect.top) < rect.height * 0.5) handlePet();
    else handlePoke();
  });

  document.querySelectorAll('.char-tab').forEach(tab => {
    tab.addEventListener('click', () => switchCharacter(tab.dataset.char, true));
  });

  btnMeowNowEl.addEventListener('click', () => {
    playCharacterVoiceClip('meow', 'sweet');
    spawnEmoji('🐱');
    spawnEmoji('🎵');
    speak(getCharData().loc.meowLine);
  });

  btnRandomChatEl.addEventListener('click', () => {
    playFormantMeow('happy');
    speak(getRandomDialogue('chat'));
  });

  btnMuteEl.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    if (!soundEnabled) stopTtsAudio();
    const ui = getUi();
    btnMuteEl.textContent = soundEnabled ? ui.btnSoundOn : ui.btnSoundOff;
  });

  document.querySelectorAll('.chip-tag').forEach(chip => {
    chip.addEventListener('click', () => {
      const action = chip.dataset.action;
      const { loc } = getCharData();
      if (action === 'fortune') {
        playFormantMeow('happy');
        speak(getRandomDialogue('fortune'));
      } else if (action === 'joke') {
        playFormantMeow('playful');
        speak(loc.joke);
      } else if (action === 'cheer') {
        playCharacterVoiceClip('pet', 'sweet');
        speak(loc.cheer);
      }
    });
  });

  function handleCustomChat() {
    const val = chatInputEl.value.trim();
    if (!val) return;
    chatInputEl.value = "";
    playFormantMeow('sweet');
    const reply = getCharData().loc.customReply(val);
    speak(reply);
    if (toggleAutoReadEl && toggleAutoReadEl.checked) {
      requestTtsRead(reply);
    }
  }

  btnSendChatEl.addEventListener('click', handleCustomChat);
  chatInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleCustomChat();
  });

  window.addEventListener('message', (event) => {
    const message = event.data;
    const ui = getUi();
    switch (message.command) {
      case 'pet': handlePet(); break;
      case 'feed': handleFeed(); break;
      case 'play': handlePlay(); break;
      case 'poke': handlePoke(); break;
      case 'speak': speak(message.text || getRandomDialogue('chat')); break;
      case 'switchChar': switchCharacter(message.character, true); break;
      case 'newPromptReply':
        if (message.text) {
          promptReplyBoxEl.value = message.text;
          if (toggleAutoReadEl.checked || message.forceRead) {
            requestTtsRead(message.text);
          } else {
            ttsStatusPillEl.textContent = ui.statusSynced;
            ttsStatusPillEl.style.color = "#38BDF8";
          }
        }
        break;
      case 'ttsAudioReady':
        if (message.ok && message.audioDataUri) {
          const llmTag = message.usedLocalLlm ? "Local LLM + FFmpeg" : "FFmpeg TTS";
          ttsStatusPillEl.textContent = `🔊 ${llmTag}`;
          ttsStatusPillEl.style.color = "#34D399";
          if (message.spokenText) speak(message.spokenText);
          if (soundEnabled) {
            try {
              sfxAudioPlayer.pause();
              ttsAudioPlayer.pause();
              ttsAudioPlayer.src = message.audioDataUri;
              charStageEl.classList.add('is-speaking');
              ttsAudioPlayer.onended = () => {
                charStageEl.classList.remove('is-speaking');
                ttsStatusPillEl.textContent = getUi().statusDone;
              };
              ttsAudioPlayer.play().catch(() => charStageEl.classList.remove('is-speaking'));
            } catch (_) {}
          }
        } else {
          ttsStatusPillEl.textContent = ui.statusFail;
          ttsStatusPillEl.style.color = "#F87171";
        }
        break;
    }
  });

  setInterval(() => {
    if (food > 15) food -= 1;
    updateMeters();
  }, 45000);

  // 初始化
  updateMeters();
  applyLanguage(currentLang, true);

  if (vscode) {
    setTimeout(() => {
      vscode.postMessage({ type: 'fetchLatestPromptReply', autoRead: false });
    }, 600);
  }
})();
