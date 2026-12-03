/* =========================================================
   EN•joy Demo Virtual Memory DB (demo/demo_db.js)
   ・光沢3面名刺（お散歩エンちゃん）＋完全版「マイ・エンちゃんの巣」
   ・ダッシュボード（今日の2択＆スタンプ ＋ 2列×3行マイデータ ＋ 開発者マイラボ進捗）
   ・メモリ上だけで動作し、リロードで綺麗な初期デモへ復帰
   ========================================================= */

(function () {
  "use strict";

  function makeSvgPhoto(bgTop, bgBottom, accent, title, sub) {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${bgTop}"/>
            <stop offset="100%" stop-color="${bgBottom}"/>
          </linearGradient>
        </defs>
        <rect width="600" height="600" fill="url(#g)"/>
        <circle cx="470" cy="130" r="140" fill="${accent}" opacity="0.28"/>
        <circle cx="130" cy="480" r="160" fill="#FFFFFF" opacity="0.16"/>
        <rect x="44" y="420" width="512" height="128" rx="24" fill="rgba(31,28,24,0.46)"/>
        <text x="72" y="476" font-family="sans-serif" font-size="34" font-weight="800" fill="#FFFFFF">${title}</text>
        <text x="72" y="518" font-family="sans-serif" font-size="22" font-weight="600" fill="#F6F3EE">${sub}</text>
      </svg>
    `.trim();
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function todayYmd() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  const mem = {
    prefs: {
      font: "normal",
      enchan: "lively"
    },
    userMode: "maker",
    user: {
      id: "demo-user-001",
      email: "demo@enjoy-marche-lab.com"
    },
    profile: {
      user_id: "demo-user-001",
      display_name: "ねやがわ農園 佐藤",
      public_area: "大阪府 枚方市・寝屋川市",
      bio: "北河内で旬の果実と野菜を栽培中。規格外素材を活かした小ロット試作や、週末マルシェのコラボ仲間をゆるく募集中です！",
      map_visible: true,
      is_admin: true,
      diag_type: "コツコツ計画派",
      avatar_url: makeSvgPhoto("#D97706", "#78350F", "#FDE047", "SATO", "農園")
    },
    stats: {
      connections: 12,
      cheers: 48,
      activeLabs: 2
    },
    favPhotos: [
      {
        id: "demo-fav-1",
        caption: "朝採れ完熟トマト",
        url: makeSvgPhoto("#DC2626", "#7F1D1D", "#FDBA74", "朝採れトマト", "糖度9度の完熟")
      },
      {
        id: "demo-fav-2",
        caption: "試作ドライトマト",
        url: makeSvgPhoto("#E06D1F", "#7C2D12", "#FDE047", "低温乾燥テスト", "旨みぎゅっと凝縮")
      },
      {
        id: "demo-fav-3",
        caption: "枚方マルシェ出店",
        url: makeSvgPhoto("#3D5245", "#1F2E25", "#86EFAC", "週末マルシェ", "お客さんと試食会")
      }
    ],
    // 前のスクショ準拠のマイ・エンちゃん状態
    enchan: {
      name: "マイ・エンちゃん",
      bondLv: 2,
      bondExpPct: 75,
      affectionRank: 1,
      affectionPct: 66,
      walksDone: 1,
      walksMax: 3,
      sleeping: true,
      accessory: "none",
      nestLabel: "Lv1〜2：あたたかい小枝の巣",
      moodText: "すやすや居眠り中",
      visitors: [
        { id: "vis-1", name: "田中 誠", accessory: "leaf" },
        { id: "vis-2", name: "山田農園のエンちゃん", accessory: "tomato" },
        { id: "vis-3", name: "アトリエ木漏れ日", accessory: "flower" }
      ]
    },
    // 開発者マイラボ進捗（たまご棚とも連動）
    aiSignals: [
      { id: "sig-1", type: "diag_init", tab: "auth", tag: "コツコツ計画派", at: "2026-12-01T09:00:00Z" },
      { id: "sig-2", type: "poll_vote", tab: "home", tag: "無添加・小ロット", at: "2026-12-02T10:15:00Z" },
      { id: "sig-3", type: "tweet_seed", tab: "community", tag: "低温乾燥", at: "2026-12-03T08:30:00Z" }
    ],
    enlabThreads: [
      {
        id: "demo-thr-grp-1",
        type: "group",
        title: "無添加ドライトマト開発チーム",
        subtitle: "ねやがわ農園 佐藤・カワチ乾燥加工所・アトリエ木漏れ日",
        members: [
          { id: "demo-user-001", name: "ねやがわ農園 佐藤", roleLabel: "トマト農家" },
          { id: "demo-mk-3", name: "カワチ乾燥加工所", roleLabel: "乾燥・加工工房" },
          { id: "demo-mk-4", name: "アトリエ木漏れ日", roleLabel: "デザイン・印刷" }
        ],
        messages: [
          {
            id: "gm-1",
            author: "システム",
            body: "🎉 開発ルーム「無添加・濃厚ドライトマトおつまみ開発」にアトリエ木漏れ日さんが加わり、グループトークがスタートしました！",
            time: "昨日 10:00",
            isSystem: true
          },
          {
            id: "gm-2",
            author: "アトリエ木漏れ日",
            body: "みなさんよろしくお願いします！まずは週末マルシェの30袋テスト販売に向けて進めましょう。",
            time: "昨日 14:15",
            isMine: false
          },
          {
            id: "gm-3",
            author: "ねやがわ農園 佐藤",
            body: "心強いです！右上の ☰ から開発ルームを開いてラベル案の投票を進めましょう。",
            time: "今日 08:45",
            isMine: true
          }
        ],
        parentDmId: "demo-thr-dm-1",
        dmViewerUserIds: ["demo-user-001", "demo-mk-3"],
        devRooms: [
          {
            id: "demo-dev-1",
            title: "無添加・濃厚ドライトマトおつまみ開発",
            publicPreview: true,
            stepIdx: 1,
            stepShort: "企画原価",
            stepLabel: "STEP 2：企画・原価設計",
            progressPct: 35,
            nextAction: "クラフト袋ラベル案の多数決を確定",
            updatedAt: "2026-12-04",
            calendarEvents: [
              { id: "ev-1", date: "2026-12-05", title: "低温乾燥テスト 30kg 持ち込み" },
              { id: "ev-2", date: "2026-12-12", title: "ラベル耐水テスト＆試食レビュー" },
              { id: "ev-3", date: "2026-12-20", title: "枚方マルシェ 30袋テスト販売" }
            ],
            messages: [
              {
                id: "rm-1",
                author: "山田農園（佐藤）",
                body: "試作トマト30kg、明日の午前中に冷蔵便で送れます！",
                time: "昨日 16:10",
                isMine: false
              },
              {
                id: "rm-2",
                author: "ねやがわ農園 佐藤",
                body: "ありがとうございます！届き次第、低温乾燥テスト入ります🔥",
                time: "昨日 17:05",
                isMine: true
              },
              {
                id: "rm-3",
                author: "アトリエ木漏れ日",
                body: "クラフト袋のラベル案2パターン作りました！進行タブの多数決に入れておきますね。",
                time: "今日 09:10",
                isMine: false
              }
            ],
            polls: [
              {
                id: "pl-1",
                title: "パッケージデザイン最終決定",
                deadlineLabel: "あと2日",
                options: [
                  { key: "A", label: "案A：クラフト紙＋1色スタンプ風", votes: 3 },
                  { key: "B", label: "案B：中身が見える透明窓付き袋", votes: 2 }
                ],
                myVote: ""
              }
            ],
            todos: [
              { id: "td-1", text: "賞味期限テスト用の保存サンプル3袋を確保", assignee: "カワチ乾燥加工所", done: false },
              { id: "td-2", text: "栄養成分表示（八訂）の数値を確定", assignee: "ねやがわ農園 佐藤", done: false },
              { id: "td-3", text: "小ロット50枚の耐水シール見積もり取得", assignee: "アトリエ木漏れ日", done: true }
            ],
            decisionMemos: [
              { id: "dm-1", text: "原材料は「完熟トマト（大阪府産）・天日塩」のみの完全無添加で統一する", date: "2026-12-01" },
              { id: "dm-2", text: "初回テスト販売は40g入り・550円（税込）で枚方マルシェ30袋から実施", date: "2026-12-02" }
            ],
            marketPos: {
              target: "週末マルシェを訪れる30〜50代・ワイン＆クラフトビール好き層",
              competitors: "輸入ドライフルーツ・市販のオイル漬けドライトマト",
              reason: "大阪北河内の朝採れ完熟トマトを低温10時間乾燥した圧倒的な旨みと無添加安心感",
              priceRange: "500円〜650円（食べきり40g）"
            },
            treeGoals: [
              { id: "tg-1", goal: "マルシェ初日で30袋完売", action: "試食カップ50個＋ワインペアリングPOPを店頭設置" },
              { id: "tg-2", goal: "原価率45%以下をキープ", action: "窓付きクラフト袋を100枚ロットで共同購入" },
              { id: "tg-3", goal: "リピート購入導線を作る", action: "袋裏面にEN•joyマルシェの50:50応援QRを印字" }
            ],
            posPoints: [
              { id: "pp-1", name: "本企画（無添加ドライトマト）", x: 82, y: 78, isSelf: true },
              { id: "pp-2", name: "スーパー市販おつまみ", x: 25, y: 30, isSelf: false },
              { id: "pp-3", name: "輸入高級オイル漬け", x: 75, y: 22, isSelf: false },
              { id: "pp-4", name: "道の駅ドライ野菜", x: 48, y: 65, isSelf: false }
            ],
            boardNotes: [
              { id: "bn-1", tone: "orange", text: "ターゲット：週末マルシェでワイン・クラフトビール好き層へ" },
              { id: "bn-2", tone: "green", text: "原材料は「完熟トマト（大阪府産）・天日塩」のみの無添加" },
              { id: "bn-3", tone: "cream", text: "内容量40g／窓付きクラフト袋で中身の色を見せる" },
              { id: "bn-4", tone: "orange", text: "写真赤入れ：パッケージ右上に「大阪・北河内産」スタンプ" }
            ],
            whyList: [
              {
                id: "wy-1",
                problem: "初回試作で表面が少し硬くなりすぎた",
                whys: ["乾燥温度70℃がやや高かった", "スライス厚みが5mmで薄すぎた"],
                countermeasure: "60℃・厚み8mm・10時間低温乾燥へ変更しセミドライ食感にする"
              },
              {
                id: "wy-2",
                problem: "小ロット印刷でラベル単価が割高になる",
                whys: ["フルカラー印刷を50枚単位で発注しようとした"],
                countermeasure: "クラフト袋＋1色耐水シールまたは消しゴムはんこ併用で1枚12円へ圧縮"
              }
            ],
            protoAB: [
              { id: "ab-1", label: "試作A案（70℃・8h）", recipe: "5mm薄切り・塩0.5%", costYen: 265, rating: "少し硬め・味は濃い", adopted: false },
              { id: "ab-2", label: "試作B案（60℃・10h）", recipe: "8mm厚切り・天日塩0.8%", costYen: 253, rating: "◎ ジューシーで甘み抜群", adopted: true }
            ],
            aiIdeas: [
              {
                id: "ai-1",
                title: "ハーブソルト別添え・2度おいしい味変セット",
                summary: "行動ログから『試食会重視・コツコツ計画派』傾向を検出。基本は無添加プレーンにしつつ、別添え小袋で客単価+120円を狙う案。",
                createdAt: "2026-12-03"
              }
            ],
            cost: { materialYen: 130, packageYen: 48, processYen: 75, priceYen: 550 },
            checks: [
              { id: "chk_name", label: "名称（乾燥トマト加工品）の決定", done: true },
              { id: "chk_ingred", label: "原材料名（重量順）＆アレルゲン確認", done: true },
              { id: "chk_weight", label: "内容量（40g）の記載", done: true },
              { id: "chk_expiry", label: "賞味期限（製造日から90日目安）＆保存方法", done: false },
              { id: "chk_maker", label: "製造者・販売者表記の確定", done: true },
              { id: "chk_nutrition", label: "栄養成分表示（八訂計算）", done: false },
              { id: "chk_license", label: "乾燥加工施設の営業許可確認", done: true }
            ],
            agreement: {
              rev: 1,
              text: "・初回テスト30袋の売上から資材・加工実費を精算し残りを3者で均等分配\n・レシピ配合と原価シートは参加メンバー限定の秘密情報とする",
              agreedCount: 1,
              totalMembers: 3,
              agreed: true
            }
          }
        ],
        updatedAt: "2026-12-04"
      },
      {
        id: "demo-thr-dm-1",
        type: "dm",
        title: "カワチ乾燥加工所",
        subtitle: "大阪府 東大阪市 ・ 乾燥・加工工房",
        partnerId: "demo-mk-3",
        members: [
          { id: "demo-user-001", name: "ねやがわ農園 佐藤", roleLabel: "トマト農家" },
          { id: "demo-mk-3", name: "カワチ乾燥加工所", roleLabel: "乾燥・加工工房" }
        ],
        messages: [
          {
            id: "dm-1",
            author: "ねやがわ農園 佐藤",
            body: "はじめまして！つぶやきで低温乾燥機の空きを見てご連絡しました。割れやすい大玉トマトの活用を相談させてください。",
            time: "3日前",
            isMine: true
          },
          {
            id: "dm-2",
            author: "カワチ乾燥加工所",
            body: "ご連絡ありがとうございます！まずは30kgからテスト乾燥できますよ。他にもトマトパウダー企画も面白そうですね。",
            time: "3日前",
            isMine: false
          }
        ],
        parentDmId: "",
        dmViewerUserIds: ["demo-user-001", "demo-mk-3"],
        devRooms: [
          {
            id: "demo-dev-2",
            title: "完熟トマトの無添加スープパウダー企画",
            publicPreview: false,
            stepIdx: 0,
            stepShort: "タネ",
            stepLabel: "STEP 1：タネ",
            progressPct: 15,
            nextAction: "乾燥トマトの粉末化歩留まりテスト",
            updatedAt: "2026-12-03",
            calendarEvents: [
              { id: "ev-21", date: "2026-12-10", title: "微粉砕テスト（10kg試作）" }
            ],
            messages: [
              {
                id: "rm-21",
                author: "カワチ乾燥加工所",
                body: "ドライトマトの端材も丸ごと粉末にすればロスゼロになりますね！",
                time: "昨日 11:20",
                isMine: false
              },
              {
                id: "rm-22",
                author: "ねやがわ農園 佐藤",
                body: "それ最高です！お湯を注ぐだけのスープの素として小袋試作してみます。",
                time: "昨日 12:05",
                isMine: true
              }
            ],
            polls: [],
            todos: [
              { id: "td-21", text: "粉末の吸湿テスト（乾燥剤サイズ選定）", assignee: "カワチ乾燥加工所", done: false }
            ],
            decisionMemos: [
              { id: "dm-21", text: "端材アップサイクル枠としてコストを抑え、1杯あたり100円台を狙う", date: "2026-12-02" }
            ],
            marketPos: { target: "忙しい朝に無添加スープを飲みたい子育て世帯", competitors: "市販粉末スープ", reason: "完熟トマトそのままの自然な甘み", priceRange: "380円〜450円" },
            treeGoals: [],
            posPoints: [],
            boardNotes: [
              { id: "bn-21", tone: "green", text: "お湯を注ぐだけで飲める無添加トマトスープの素" }
            ],
            whyList: [],
            protoAB: [],
            aiIdeas: [],
            cost: { materialYen: 95, packageYen: 35, processYen: 65, priceYen: 420 },
            checks: [
              { id: "chk_name", label: "名称（乾燥スープの素）の決定", done: true },
              { id: "chk_ingred", label: "原材料名（重量順）＆アレルゲン確認", done: false },
              { id: "chk_weight", label: "内容量の記載", done: false },
              { id: "chk_expiry", label: "賞味期限＆保存方法", done: false },
              { id: "chk_maker", label: "製造者・販売者表記", done: false },
              { id: "chk_nutrition", label: "栄養成分表示", done: false },
              { id: "chk_license", label: "加工施設の営業許可確認", done: true }
            ],
            agreement: {
              rev: 1,
              text: "・試作サンプルの乾燥加工費は初回テスト特別枠で相談",
              agreedCount: 0,
              totalMembers: 2,
              agreed: false
            }
          }
        ],
        updatedAt: "2026-12-03"
      },
      {
        id: "demo-thr-dm-2",
        type: "dm",
        title: "枚方フルーツラボ（さちこ）",
        subtitle: "大阪府 枚方市 ・ 農家・一次加工",
        partnerId: "demo-mk-1",
        members: [
          { id: "demo-user-001", name: "ねやがわ農園 佐藤", roleLabel: "トマト農家" },
          { id: "demo-mk-1", name: "枚方フルーツラボ（さちこ）", roleLabel: "農家・一次加工" }
        ],
        messages: [
          {
            id: "dm-31",
            author: "枚方フルーツラボ（さちこ）",
            body: "応援ありがとうございます！今度の週末マルシェ、ブースがお隣になりそうですね。ぜひ情報交換しましょう♪",
            time: "昨日",
            isMine: false
          }
        ],
        parentDmId: "",
        dmViewerUserIds: ["demo-user-001", "demo-mk-1"],
        devRooms: [],
        updatedAt: "2026-12-02"
      },
      {
        id: "demo-thr-solo-me",
        type: "solo",
        title: "1人開発ルーム",
        subtitle: "まずは1人で企画・試作準備",
        members: [
          { id: "demo-user-001", name: "ねやがわ農園 佐藤", roleLabel: "自分" }
        ],
        messages: [],
        parentDmId: "",
        dmViewerUserIds: ["demo-user-001"],
        devRooms: [
          {
            id: "demo-dev-solo-1",
            title: "地域柑橘の皮ごとクラフトシロップ（1人試作）",
            publicPreview: false,
            stepIdx: 1,
            stepShort: "企画原価",
            stepLabel: "STEP 2：企画・原価設計",
            progressPct: 35,
            nextAction: "糖度と皮の苦みバランスA/B比較",
            updatedAt: "2026-12-02",
            calendarEvents: [
              { id: "ev-s1", date: "2026-12-08", title: "配合B案の試飲メモ作成" }
            ],
            messages: [
              {
                id: "rm-s1",
                author: "ねやがわ農園 佐藤",
                body: "白いワタを少し残す配合B案の方が香りが立つ。瓶詰工房さんを「さがす」で探して相談してみたい。",
                time: "2日前",
                isMine: true
              }
            ],
            polls: [],
            todos: [
              { id: "td-s1", text: "200mlスイングボトルの小ロット単価を確認", assignee: "ねやがわ農園 佐藤", done: false }
            ],
            decisionMemos: [],
            marketPos: { target: "カフェ好き・無添加ドリンク派", competitors: "市販シロップ", reason: "皮ごと炊いた自然なほろ苦さ", priceRange: "1,100円〜1,280円" },
            treeGoals: [],
            posPoints: [],
            boardNotes: [
              { id: "bn-s1", tone: "orange", text: "炭酸4倍希釈・お湯割り両対応の200ml瓶" }
            ],
            whyList: [],
            protoAB: [],
            aiIdeas: [],
            cost: { materialYen: 210, packageYen: 115, processYen: 140, priceYen: 1180 },
            checks: [
              { id: "chk_name", label: "名称（清涼飲料水・希釈用）の確認", done: true },
              { id: "chk_ingred", label: "原材料名（重量順）＆アレルゲン確認", done: true },
              { id: "chk_weight", label: "内容量（200ml）の記載", done: false },
              { id: "chk_expiry", label: "賞味期限＆開栓後要冷蔵表記", done: false },
              { id: "chk_maker", label: "製造所・販売者表記", done: false },
              { id: "chk_nutrition", label: "栄養成分表示（八訂計算）", done: false },
              { id: "chk_license", label: "清涼飲料水製造業の委託先選定", done: false }
            ],
            agreement: { rev: 1, text: "・1人準備メモ（パートナー招待時に条件をすり合わせ）", agreedCount: 0, totalMembers: 1, agreed: false }
          }
        ],
        updatedAt: "2026-12-02"
      }
    ],
    // 今週の波（7日間グラフ用）
    weeklyWave: [
      { label: "木", count: 2 },
      { label: "金", count: 4 },
      { label: "土", count: 5 },
      { label: "日", count: 3 },
      { label: "月", count: 1 },
      { label: "火", count: 4 },
      { label: "今日", count: 3 }
    ],
    tabDots: {
      home: false,
      community: true,
      enlab: true,
      season: false,
      marche: true
    },
    notifications: [
      {
        id: "demo-n-1",
        category: "マルシェ・レスキュー",
        text: "枚方市から「キズあり完熟みかん 3kg」のご近所レスキュー便が届きました",
        time: "10分前",
        unread: true,
        targetTab: "marche"
      },
      {
        id: "demo-n-2",
        category: "enLAB",
        text: "『無添加・濃厚ドライトマトおつまみ開発』にラベル案2パターンが届きました",
        time: "42分前",
        unread: true,
        targetTab: "enlab"
      },
      {
        id: "demo-n-3",
        category: "みんな",
        text: "あなたのつぶやきに「応援」が4件つきました",
        time: "2時間前",
        unread: true,
        targetTab: "community"
      }
    ],
    myActivities: [
      {
        id: "demo-my-1",
        kind: "tweet",
        kindLabel: "つぶやき",
        title: "規格外トマト30kg、乾燥テストに回します！",
        body: "割れやすい大玉トマトを低温で10時間乾燥させてみました。ワインに合うおつまみになりそう。",
        time: "1時間前",
        likes: 14,
        comments: 3,
        targetTab: "community"
      },
      {
        id: "demo-my-2",
        kind: "enlab",
        kindLabel: "enLAB",
        title: "無添加・濃厚ドライトマトおつまみ開発",
        body: "原価・販路別粗利シートを更新しました（マルシェ手残り率 58%）。次は試作B案へ進みます。",
        time: "昨日",
        likes: 6,
        comments: 5,
        targetTab: "enlab"
      },
      {
        id: "demo-my-3",
        kind: "recipe",
        kindLabel: "レシピ・献立",
        title: "皮ごと炊く冬みかんのほろ苦コンポート",
        body: "白いワタを残して食物繊維アップ。ヨーグルトにもトーストにも合う10分レシピを投稿しました。",
        time: "3日前",
        likes: 19,
        comments: 4,
        targetTab: "season"
      },
      {
        id: "demo-my-4",
        kind: "marche",
        kindLabel: "マルシェ",
        title: "週末の枚方マルシェ出店メモを登録",
        body: "試食カップ50個用意済み。50:50応援シェア用URLも紐づけ完了！",
        time: "5日前",
        likes: 9,
        comments: 1,
        targetTab: "marche"
      }
    ],
    otherActivities: [
      {
        id: "demo-oth-1",
        kind: "enlab",
        kindLabel: "enLAB 更新",
        actor: "アトリエ木漏れ日",
        text: "『無添加・濃厚ドライトマトおつまみ開発』にクラフト袋のラベル案2パターンを投稿しました",
        time: "18分前",
        unread: true,
        targetTab: "enlab"
      },
      {
        id: "demo-oth-2",
        kind: "comment",
        kindLabel: "コメント",
        actor: "菓子工房ハレ",
        text: "「規格外トマト30kg」に返信：低温乾燥すごく気になります！来週サンプル見せてもらえますか？",
        time: "45分前",
        unread: true,
        targetTab: "community"
      },
      {
        id: "demo-oth-3",
        kind: "like",
        kindLabel: "応援・いいね",
        actor: "高槻みかん農園 ほか3人",
        text: "あなたのレシピ「皮ごと炊く冬みかんのほろ苦コンポート」を応援しました",
        time: "3時間前",
        unread: false,
        targetTab: "season"
      },
      {
        id: "demo-oth-4",
        kind: "marche",
        kindLabel: "50:50 応援",
        actor: "応援シェア経由",
        text: "あなたの紹介リンクからマルシェ商品ページが6回閲覧されました",
        time: "昨日",
        unread: false,
        targetTab: "marche"
      }
    ],
    poll: {
      id: "demo-poll-today",
      question: "冬のマルシェで手土産にするなら、どちらが気になりますか？",
      options: [
        { key: "A", label: "皮ごと炊いた無添加みかんジャム", count: 18 },
        { key: "B", label: "完熟トマトのサクサク乾燥チップス", count: 14 }
      ],
      myChoice: null
    },
    pollAnswersCount: 13,
    pollHistory: [
      { id: "12/1 冬の定番鍋具材", choice: "春菊たっぷり派" },
      { id: "11/30 試食で嬉しいサイズ", choice: "ひと口カップ" },
      { id: "11/29 ラベルの雰囲気", choice: "クラフト紙×手書き風" }
    ],
    stamp: {
      current: 6,
      goal: 7,
      totalCount: 13,
      lastStampDate: "",
      rewards: [
        {
          id: "demo-rw-1",
          title: "7スタンプ達成特典（枚方マルシェ試食チケット）",
          date: "2026-11-24",
          status: "利用可能"
        }
      ]
    },
    affiliate50: {
      rakutenId: "demo-rakuten-001",
      amazonTag: "enjoy-demo-22",
      totalClicks: 28,
      totalEarnedYen: 1420
    },
    drafts: [
      {
        id: "demo-dr-1",
        kind: "tweet",
        kindLabel: "つぶやき",
        title: "春菊の根元まで美味しい食べ方メモ",
        body: "明日の朝市に出す春菊、茎を斜め薄切りにしてごま油で和えると最高なので写真撮ってから投稿する。",
        updatedAt: "2026-12-02"
      },
      {
        id: "demo-dr-2",
        kind: "recipe",
        kindLabel: "レシピ・献立",
        title: "冬大根の皮きんぴら（八訂栄養メモ待ち）",
        body: "材料：大根の皮100g、ごま油小さじ1、みりん大さじ1。仕上げの白ごま量を測ってから公開。",
        updatedAt: "2026-12-01"
      },
      {
        id: "demo-dr-3",
        kind: "marche",
        kindLabel: "マルシェ出品",
        title: "お試しドライトマト小袋（40g）",
        body: "予定価格480円。食品表示の賞味期限テスト結果が出たらそのまま出品へ切り替え。",
        updatedAt: "2026-11-30"
      }
    ],
    // みんな（community）デモデータ（リロードで初期化・座標は小数第3位丸め）
    composerAutosave: null,
    likedTweetIds: ["demo-tw-2"],
    seededTweetIds: [],
    likedMakerIds: ["demo-mk-1"],
    communityBlogs: [
      {
        id: "demo-blg-1",
        authorName: "枚方フルーツラボ（さちこ）",
        authorArea: "大阪府 枚方市",
        authorAvatar: makeSvgPhoto("#F59E0B", "#B45309", "#FEF08A", "LAB", "枚方"),
        category: "開発レポ",
        title: "規格外みかん50kgが「皮ごとクラフトシロップ」になるまで",
        body: "## きっかけは強風でキズがついた完熟みかん\n味も香りも一級品なのに、皮に小さな枝キズがあるだけで出荷できない冬みかん。もったいない気持ちから試作がスタートしました。\n\n## 白いワタを活かした3回目の試作\n最初は苦みが強すぎたため、皮を薄くスライスしてきび砂糖と国産レモンでじっくり煮詰める配合に変更。炭酸割りもお湯割りも評判の1本になりました。\n\n## 次の週末マルシェで試飲会します\n感想をもらえたら嬉しいです！ #冬みかん #小ロット #北河内",
        tags: ["冬みかん", "小ロット", "北河内"],
        coverUrl: makeSvgPhoto("#EA580C", "#7C2D12", "#FDE047", "クラフトシロップ", "規格外みかんの挑戦"),
        time: "2026-12-02",
        likes: 18
      },
      {
        id: "demo-blg-2",
        authorName: "古民家カフェ en.茶寮",
        authorArea: "京都府 宇治市",
        authorAvatar: makeSvgPhoto("#3D5245", "#1F2E25", "#BBF7D0", "en.", "茶寮"),
        category: "マルシェ日記",
        title: "宇治の週末マルシェで喜ばれた「ひと口試食」の工夫",
        body: "## 立ち止まってもらう一番のコツ\n商品説明のPOPを長く書くより、香りの立つ温かな試食をひと口お渡しする方が会話が弾みました。\n\n## お客さんの声はそのまま次の試作ヒントに\n「甘さ控えめで手土産にほしい」という声が多かったので、次回の小瓶ラベルに反映します！ #マルシェ #京都 #試食",
        tags: ["マルシェ", "京都", "試食"],
        coverUrl: makeSvgPhoto("#3D5245", "#1E293B", "#FDBA74", "古民家マルシェ", "宇治・試食レポート"),
        time: "2026-11-30",
        likes: 12
      }
    ],
    communityAffItems: [
      {
        id: "demo-aff-1",
        authorName: "カワチ乾燥加工所",
        authorArea: "大阪府 東大阪市",
        category: "小ロット包材",
        platform: "楽天",
        title: "窓付きクラフトスタンド袋（チャック付・50枚小ロット）",
        body: "ドライフルーツや焼き菓子のマルシェテスト販売に愛用中。シーラーで熱圧着もでき、中身が見えるので試食後の購入率が上がりました。 #クラフト袋 #小ロット #マルシェ",
        productUrl: "https://search.rakuten.co.jp/search/mall/%E7%AA%93%E4%BB%98%E3%81%8D+%E3%82%AF%E3%83%A9%E3%83%95%E3%83%88+%E3%82%B9%E3%82%BF%E3%83%B3%E3%83%89%E8%A2%8B/",
        tags: ["クラフト袋", "小ロット", "マルシェ"],
        time: "2026-12-01"
      },
      {
        id: "demo-aff-2",
        authorName: "枚方フルーツラボ（さちこ）",
        authorArea: "大阪府 枚方市",
        category: "調味料・瓶資材",
        platform: "Amazon",
        title: "耐熱ガラス スイングボトル 200ml（シロップ・ドレッシング用）",
        body: "クラフトシロップの試作ロットで使用。煮沸消毒しやすく、手書きラベルを貼るだけでギフト感が出ます。 #シロップ #パッケージ #試作",
        productUrl: "https://www.amazon.co.jp/s?k=%E8%80%90%E7%86%B1%E3%82%AC%E3%83%A9%E3%82%B9+%E3%82%B7%E3%83%AD%E3%83%83%E3%83%97+%E7%93%B6+200ml",
        tags: ["シロップ", "パッケージ", "試作"],
        time: "2026-11-29"
      },
      {
        id: "demo-aff-3",
        authorName: "寝屋川ベジ農園（けんじ）",
        authorArea: "大阪府 寝屋川市",
        category: "計測・品質管理",
        platform: "Amazon",
        title: "デジタル糖度計（Brix 0〜55%・自動温度補正）",
        body: "朝採れトマトや冬みかんの糖度を数値で共有するために導入。加工工房さんへ原料の甘さを正確に伝えられるので重宝しています。 #糖度計 #完熟トマト #北河内",
        productUrl: "https://www.amazon.co.jp/s?k=%E3%83%87%E3%82%B8%E3%82%BF%E3%83%AB%E7%B3%96%E5%BA%A6%E8%A8%88",
        tags: ["糖度計", "完熟トマト", "北河内"],
        time: "2026-11-27"
      }
    ],
    communityTweets: [
      {
        id: "demo-tw-1",
        authorName: "カワチ乾燥加工所",
        authorArea: "大阪府 東大阪市",
        authorAvatar: makeSvgPhoto("#EA580C", "#7C2D12", "#FED7AA", "加工", "東大阪"),
        category: "idea",
        categoryLabel: "ひらめき",
        body: "来週の火・水、低温乾燥機（1回50kg対応）に空きが出ました！果物や野菜のチップスを試作してみたい農家さん、小ロットから一緒に試しませんか？ #低温乾燥 #小ロット #北河内",
        tags: ["低温乾燥", "小ロット", "北河内"],
        photoUrl: makeSvgPhoto("#B45309", "#451A03", "#FDE68A", "低温乾燥テスト", "小ロット試作OK"),
        time: "1時間前",
        likes: 11,
        seeds: 4,
        comments: [
          { id: "c-1", author: "ねやがわ農園 佐藤", body: "割れやすい大玉トマト30kgで相談したいです！", time: "30分前" }
        ],
        linkedBlogId: "",
        linkedBlogTitle: "",
        linkedBlogThumb: ""
      },
      {
        id: "demo-tw-2",
        authorName: "枚方フルーツラボ（さちこ）",
        authorArea: "大阪府 枚方市",
        authorAvatar: makeSvgPhoto("#F59E0B", "#B45309", "#FEF08A", "LAB", "枚方"),
        category: "blog",
        categoryLabel: "ブログ",
        body: "ブログを更新しました！試作3回目までの失敗談もまとめています #冬みかん #小ロット #北河内",
        tags: ["冬みかん", "小ロット", "北河内"],
        photoUrl: "",
        time: "3時間前",
        likes: 16,
        seeds: 3,
        comments: [],
        linkedBlogId: "demo-blg-1",
        linkedBlogTitle: "規格外みかん50kgが「皮ごとクラフトシロップ」になるまで",
        linkedBlogThumb: makeSvgPhoto("#EA580C", "#7C2D12", "#FDE047", "シロップ", "開発レポ")
      },
      {
        id: "demo-tw-3",
        authorName: "アトリエ木漏れ日",
        authorArea: "京都府 京田辺市",
        authorAvatar: makeSvgPhoto("#9333EA", "#581C87", "#E9D5FF", "木漏れ", "デザイン"),
        category: "none",
        categoryLabel: "",
        body: "クラフト袋に押す消しゴムはんこを彫ってみました。小ロット50袋なら印刷より温かみが出てコストも抑えられますね。 #クラフト袋 #マルシェ #パッケージ",
        tags: ["クラフト袋", "マルシェ", "パッケージ"],
        photoUrl: "",
        time: "昨日",
        likes: 9,
        seeds: 2,
        comments: [],
        linkedBlogId: "",
        linkedBlogTitle: "",
        linkedBlogThumb: ""
      },
      {
        id: "demo-tw-4",
        authorName: "寝屋川ベジ農園（けんじ）",
        authorArea: "大阪府 寝屋川市",
        authorAvatar: makeSvgPhoto("#16A34A", "#14532D", "#BBF7D0", "ベジ", "寝屋川"),
        category: "trouble",
        categoryLabel: "困りごと",
        body: "霜にあたって甘くなった冬大根が豊作すぎています…！ピクルスや切り干し大根に加工できる工房さんご存知ないでしょうか？ #冬大根 #規格外 #北河内",
        tags: ["冬大根", "規格外", "北河内"],
        photoUrl: "",
        time: "2日前",
        likes: 14,
        seeds: 6,
        comments: [],
        linkedBlogId: "",
        linkedBlogTitle: "",
        linkedBlogThumb: ""
      }
    ],
    communityMakers: [
      {
        id: "demo-mk-1",
        name: "枚方フルーツラボ（さちこ）",
        area: "大阪府 枚方市",
        role: "farm",
        roleLabel: "農家・一次加工",
        tags: ["小ロット試作", "規格外OK", "シロップ"],
        bio: "完熟みかん・いちごの規格外を活かした無添加シロップを研究中。デザインや販路で組める仲間募集中です！",
        lookingFor: "パッケージ印刷・マルシェ共同出店",
        avatarUrl: makeSvgPhoto("#F59E0B", "#B45309", "#FEF08A", "LAB", "枚方"),
        coverUrl: makeSvgPhoto("#EA580C", "#9A3412", "#FDE047", "完熟みかん", "枚方フルーツラボ"),
        mapVisible: true,
        lat: 34.814,
        lng: 135.650
      },
      {
        id: "demo-mk-2",
        name: "寝屋川ベジ農園（けんじ）",
        area: "大阪府 寝屋川市",
        role: "farm",
        roleLabel: "露地野菜農家",
        tags: ["冬大根", "規格外OK", "朝採れ"],
        bio: "冬大根・春菊・れんこんを露地栽培。規格外野菜を活かした漬物や乾燥チップスに挑戦したいです。",
        lookingFor: "乾燥加工・共同出荷",
        avatarUrl: makeSvgPhoto("#16A34A", "#14532D", "#BBF7D0", "ベジ", "寝屋川"),
        coverUrl: makeSvgPhoto("#15803D", "#14532D", "#86EFAC", "冬大根・春菊", "寝屋川ベジ農園"),
        mapVisible: true,
        lat: 34.766,
        lng: 135.628
      },
      {
        id: "demo-mk-3",
        name: "カワチ乾燥加工所",
        area: "大阪府 東大阪市",
        role: "factory",
        roleLabel: "乾燥・加工工房",
        tags: ["低温乾燥", "小ロット試作", "OEM"],
        bio: "1回30kg〜50kgの小ロット低温乾燥・粉末加工に対応。農家さんの規格外素材を日持ちする商品へ変えます。",
        lookingFor: "果物・野菜の持ち込み試作",
        avatarUrl: makeSvgPhoto("#EA580C", "#7C2D12", "#FED7AA", "加工", "東大阪"),
        coverUrl: makeSvgPhoto("#C2410C", "#7C2D12", "#FDBA74", "低温乾燥工房", "小ロット50kg〜"),
        mapVisible: true,
        lat: 34.679,
        lng: 135.601
      },
      {
        id: "demo-mk-4",
        name: "アトリエ木漏れ日",
        area: "京都府 京田辺市",
        role: "design",
        roleLabel: "デザイン・印刷",
        tags: ["ラベル制作", "クラフト袋", "小ロット印刷"],
        bio: "50枚からの耐水シール印刷と手描き風パッケージ設計が得意。食品表示レイアウトの整理もお手伝いします。",
        lookingFor: "初回の小ロット商品づくり",
        avatarUrl: makeSvgPhoto("#9333EA", "#581C87", "#E9D5FF", "木漏れ", "京田辺"),
        coverUrl: makeSvgPhoto("#7E22CE", "#3B0764", "#D8B4FE", "パッケージ設計", "小ロット50枚〜"),
        mapVisible: true,
        lat: 34.815,
        lng: 135.768
      },
      {
        id: "demo-mk-5",
        name: "古民家カフェ en.茶寮",
        area: "京都府 宇治市",
        role: "shop",
        roleLabel: "カフェ・マルシェ",
        tags: ["試食会", "テスト販売棚", "古民家"],
        bio: "週末の店頭テスト販売棚と試食モニター会を開催中。作りたての試作品をお客さんの声に繋げます。",
        lookingFor: "週末マルシェ出店者",
        avatarUrl: makeSvgPhoto("#3D5245", "#1F2E25", "#BBF7D0", "en.", "宇治"),
        coverUrl: makeSvgPhoto("#2D4A3A", "#14261C", "#A7F3D0", "古民家カフェ", "テスト販売＆試食"),
        mapVisible: true,
        lat: 34.884,
        lng: 135.800
      },
      {
        id: "demo-mk-6",
        name: "交野こめこ菓子工房（非公開拠点）",
        area: "大阪府 交野市",
        role: "factory",
        roleLabel: "焼き菓子・米粉",
        tags: ["グルテンフリー", "小ロット試作", "地図非掲載"],
        bio: "自宅併設の小さな菓子製造許可キッチンで米粉焼き菓子を製造中。（※プライバシー保護のため地図非掲載設定）",
        lookingFor: "地元フルーツの仕入れコラボ",
        avatarUrl: makeSvgPhoto("#B45309", "#78350F", "#FDE68A", "米粉", "交野"),
        coverUrl: makeSvgPhoto("#A16207", "#451A03", "#FEF08A", "米粉焼き菓子", "地図非掲載・リストのみ"),
        mapVisible: false,
        lat: 34.788,
        lng: 135.680
      }
    ]
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function buildEventSnapshot() {
    return {
      poll: clone(mem.poll),
      stamp: {
        current: mem.stamp.current,
        goal: mem.stamp.goal,
        totalCount: mem.stamp.totalCount,
        stampedToday: mem.stamp.lastStampDate === todayYmd(),
        rewards: clone(mem.stamp.rewards)
      }
    };
  }

  function buildEnchanSnapshot() {
    return {
      ...clone(mem.enchan),
      labEggs: mem.enlabThreads.flatMap((t) => t.devRooms || []).map((l) => ({
        id: l.id,
        title: l.title,
        progressPct: l.progressPct
      }))
    };
  }

  window.ENJOY_DEMO_DB = Object.freeze({
    getPreferences() {
      return clone(mem.prefs);
    },
    setFontSize(size) {
      mem.prefs.font = size === "large" ? "large" : "normal";
      return mem.prefs.font;
    },
    setEnchanMode(mode) {
      mem.prefs.enchan = ["lively", "nest_only", "simple"].includes(mode) ? mode : "lively";
      return mem.prefs.enchan;
    },
    getTabDots() {
      return { ...clone(mem.tabDots), home: false };
    },
    clearTabDot(tabId) {
      if (tabId && tabId !== "home" && Object.prototype.hasOwnProperty.call(mem.tabDots, tabId)) {
        mem.tabDots[tabId] = false;
      }
      return { ...clone(mem.tabDots), home: false };
    },
    getSessionUser() {
      return clone(mem.user);
    },
    getProfile() {
      return clone(mem.profile);
    },
    getUserMode() {
      return mem.userMode;
    },
    updateProfile(patch) {
      if (patch && typeof patch === "object") {
        if (typeof patch.map_visible === "boolean") mem.profile.map_visible = patch.map_visible;
        if (typeof patch.display_name === "string") mem.profile.display_name = patch.display_name;
        if (typeof patch.public_area === "string") mem.profile.public_area = patch.public_area;
        if (typeof patch.bio === "string") mem.profile.bio = patch.bio;
        if (patch.user_mode === "buyer" || patch.user_mode === "maker") mem.userMode = patch.user_mode;
      }
      return clone(mem.profile);
    },
    getEnchanState() {
      return buildEnchanSnapshot();
    },
    updateEnchanAction(action, payload) {
      let walkLimitReached = false;
      const addBond = (delta) => {
        mem.enchan.bondExpPct += delta;
        while (mem.enchan.bondExpPct >= 100) {
          mem.enchan.bondExpPct -= 100;
          mem.enchan.bondLv += 1;
        }
        mem.enchan.nestLabel =
          mem.enchan.bondLv >= 3 ? `Lv.${mem.enchan.bondLv}：木漏れ日の丸太の巣` : "Lv1〜2：あたたかい小枝の巣";
      };
      const addAffection = (delta) => {
        mem.enchan.affectionPct += delta;
        while (mem.enchan.affectionPct >= 100) {
          mem.enchan.affectionPct -= 100;
          mem.enchan.affectionRank += 1;
        }
      };

      if (action === "pet") {
        mem.enchan.sleeping = false;
        addAffection(8);
        addBond(4);
        mem.enchan.moodText = "なでてもらってごきげん！";
      } else if (action === "walk") {
        if (mem.enchan.walksDone >= mem.enchan.walksMax) {
          walkLimitReached = true;
        } else {
          mem.enchan.sleeping = false;
          mem.enchan.walksDone += 1;
          addAffection(15);
          addBond(10);
          mem.enchan.moodText = `お散歩で新しいご縁を見つけたよ！（${mem.enchan.walksDone}/${mem.enchan.walksMax}）`;
        }
      } else if (action === "toggle_sleep") {
        mem.enchan.sleeping = !mem.enchan.sleeping;
        mem.enchan.moodText = mem.enchan.sleeping ? "すやすや居眠り中" : "おはよう！今日もいっしょに進めよ♪";
      } else if (action === "set_accessory") {
        const valid = ["none", "leaf", "tomato", "flower"];
        mem.enchan.accessory = valid.includes(payload) ? payload : "none";
        mem.enchan.moodText = "小物がお似合いでうれしいな♪";
      }
      return { ...buildEnchanSnapshot(), walkLimitReached };
    },
    async getHomeData() {
      const isMakerMode = mem.userMode !== "buyer";
      const postBreakdown = {
        tweet: mem.myActivities.filter((a) => a.kind === "tweet").length,
        enlab: mem.myActivities.filter((a) => a.kind === "enlab").length,
        recipe: mem.myActivities.filter((a) => a.kind === "recipe").length,
        marche: mem.myActivities.filter((a) => a.kind === "marche").length
      };
      return {
        event: buildEventSnapshot(),
        hero: {
          displayName: mem.profile.display_name,
          diagType: mem.profile.diag_type,
          publicArea: mem.profile.public_area,
          roleLabel: isMakerMode ? "つくり手" : "買い手・応援",
          avatarUrl: mem.profile.avatar_url,
          stats: clone(mem.stats),
          bio: mem.profile.bio,
          favPhotos: clone(mem.favPhotos),
          enchan: buildEnchanSnapshot()
        },
        myActivities: clone(mem.myActivities),
        otherActivities: clone(mem.otherActivities),
        dashboard: {
          isMakerMode,
          weeklyWave: clone(mem.weeklyWave),
          pollAnswersCount: mem.pollAnswersCount,
          pollHistory: clone(mem.pollHistory),
          totalPostsCount: mem.myActivities.length,
          postBreakdown,
          totalCheersReceived: mem.stats.cheers,
          weeklyCheersDelta: 11,
          aff50Clicks: mem.affiliate50.totalClicks,
          aff50EarnedYen: mem.affiliate50.totalEarnedYen,
          aff50Configured: Boolean(mem.affiliate50.rakutenId || mem.affiliate50.amazonTag),
          labProgress: clone(mem.enlabThreads.flatMap((t) => (t.devRooms || []).map((r) => ({ ...r, threadId: t.id, threadTitle: t.title }))))
        },
        drafts: clone(mem.drafts)
      };
    },
    async voteDailyPoll(pollId, choiceKey) {
      if (mem.poll.id === pollId && !mem.poll.myChoice) {
        mem.poll.myChoice = choiceKey;
        const opt = mem.poll.options.find((o) => o.key === choiceKey);
        if (opt) {
          opt.count += 1;
          mem.pollHistory.unshift({ id: "今日の手土産アンケート", choice: opt.label });
        }
        mem.pollAnswersCount += 1;
        mem.weeklyWave[mem.weeklyWave.length - 1].count += 1;
        mem.enchan.bondExpPct = Math.min(99, mem.enchan.bondExpPct + 5);
      }

      const today = todayYmd();
      let rewardedNow = false;
      if (mem.stamp.lastStampDate !== today) {
        mem.stamp.lastStampDate = today;
        mem.stamp.totalCount += 1;
        mem.stamp.current += 1;
        if (mem.stamp.current >= mem.stamp.goal) {
          mem.stamp.current = 0;
          mem.stamp.rewards.unshift({
            id: "demo-rw-" + Date.now(),
            title: "7スタンプ達成特典（新商品・優先試食枠）",
            date: today,
            status: "たった今獲得"
          });
          rewardedNow = true;
        }
      }
      return { ok: true, rewardedNow, event: buildEventSnapshot() };
    },
    addFavPhoto(url, caption) {
      if (mem.favPhotos.length >= 5) {
        return { ok: false, error: "好きな写真は最大5枚まで登録できます" };
      }
      mem.favPhotos.push({ id: "demo-fav-" + Date.now(), url, caption });
      return { ok: true, favPhotos: clone(mem.favPhotos) };
    },
    removeFavPhoto(photoId) {
      mem.favPhotos = mem.favPhotos.filter((p) => p.id !== photoId);
      return { ok: true, favPhotos: clone(mem.favPhotos) };
    },
    markOtherActivityRead(id) {
      const t = mem.otherActivities.find((a) => a.id === id);
      if (t) t.unread = false;
      return clone(mem.otherActivities);
    },
    saveDraft(clean) {
      const idx = mem.drafts.findIndex((d) => d.id === clean.id);
      if (idx >= 0) mem.drafts[idx] = clean;
      else mem.drafts.unshift(clean);
      return { ok: true, draft: clone(clean) };
    },
    deleteDraft(id) {
      mem.drafts = mem.drafts.filter((d) => d.id !== id);
      return { ok: true };
    },
    async publishDraft(id) {
      const target = mem.drafts.find((d) => d.id === id);
      if (!target) return { ok: false, error: "下書きが見つかりません" };

      if (target.kind === "blog") {
        const blogId = "demo-blg-" + Date.now();
        const tags = (String(`${target.title} ${target.body}`).match(/#([^\s#、。,.!！?？]+)/g) || []).map((s) => s.slice(1));
        const newBlog = {
          id: blogId,
          authorName: mem.profile.display_name,
          authorArea: mem.profile.public_area,
          authorAvatar: mem.profile.avatar_url,
          category: target.category || "ブログ",
          title: target.title || "無題のブログ",
          body: target.body || "",
          tags,
          coverUrl: target.photoUrl || "",
          time: todayYmd(),
          likes: 0
        };
        const linkedTweet = {
          id: "demo-tw-" + Date.now(),
          authorName: mem.profile.display_name,
          authorArea: mem.profile.public_area,
          authorAvatar: mem.profile.avatar_url,
          category: "blog",
          categoryLabel: "ブログ",
          body: `ブログを更新しました！${tags.length ? " " + tags.slice(0, 3).map((t) => `#${t}`).join(" ") : ""}`,
          tags,
          photoUrl: "",
          time: "たった今",
          likes: 0,
          seeds: 0,
          comments: [],
          linkedBlogId: blogId,
          linkedBlogTitle: newBlog.title,
          linkedBlogThumb: newBlog.coverUrl
        };
        mem.communityBlogs.unshift(newBlog);
        mem.communityTweets.unshift(linkedTweet);
      } else if (target.kind === "tweet") {
        const bodyText = target.title ? `${target.title}\n${target.body}` : target.body;
        const tags = (String(bodyText).match(/#([^\s#、。,.!！?？]+)/g) || []).map((s) => s.slice(1));
        mem.communityTweets.unshift({
          id: "demo-tw-" + Date.now(),
          authorName: mem.profile.display_name,
          authorArea: mem.profile.public_area,
          authorAvatar: mem.profile.avatar_url,
          category: target.category || "none",
          categoryLabel: "",
          body: bodyText,
          tags,
          photoUrl: target.photoUrl || "",
          time: "たった今",
          likes: 0,
          seeds: 0,
          comments: [],
          linkedBlogId: "",
          linkedBlogTitle: "",
          linkedBlogThumb: ""
        });
      }

      const tabMap = { tweet: "community", blog: "community", recipe: "season", enlab: "enlab", marche: "marche" };
      const posted = {
        id: "demo-my-" + Date.now(),
        kind: target.kind === "blog" ? "tweet" : target.kind,
        kindLabel: target.kindLabel,
        title: target.title,
        body: target.body,
        time: "たった今",
        likes: 0,
        comments: 0,
        targetTab: tabMap[target.kind] || "home"
      };
      mem.myActivities.unshift(posted);
      mem.weeklyWave[mem.weeklyWave.length - 1].count += 1;
      mem.drafts = mem.drafts.filter((d) => d.id !== id);
      return { ok: true, posted };
    },
    getNotifications() {
      return clone(mem.notifications);
    },
    markNotificationRead(id) {
      const t = mem.notifications.find((n) => n.id === id);
      if (t) t.unread = false;
      return clone(mem.notifications);
    },
    markAllNotificationsRead() {
      mem.notifications.forEach((n) => {
        n.unread = false;
      });
      return clone(mem.notifications);
    },
    getAffiliate50() {
      return clone(mem.affiliate50);
    },
    saveAffiliate50(clean) {
      mem.affiliate50.rakutenId = clean.rakutenId || "";
      mem.affiliate50.amazonTag = clean.amazonTag || "";
      return clone(mem.affiliate50);
    },
    saveComposerBackup(data) {
      mem.composerAutosave = data ? clone(data) : null;
      return clone(mem.composerAutosave);
    },
    getComposerBackup() {
      return clone(mem.composerAutosave);
    },
    async getCommunityData() {
      return {
        tweets: clone(mem.communityTweets),
        blogs: clone(mem.communityBlogs),
        affItems: clone(mem.communityAffItems),
        makers: clone(mem.communityMakers),
        likedTweetIds: clone(mem.likedTweetIds),
        seededTweetIds: clone(mem.seededTweetIds),
        likedMakerIds: clone(mem.likedMakerIds)
      };
    },
    async postCommunityTweet(newTweet) {
      const item = {
        ...clone(newTweet),
        authorName: mem.profile.display_name,
        authorArea: mem.profile.public_area,
        authorAvatar: mem.profile.avatar_url
      };
      mem.communityTweets.unshift(item);
      mem.myActivities.unshift({
        id: "demo-my-" + Date.now(),
        kind: "tweet",
        kindLabel: item.categoryLabel ? `つぶやき・${item.categoryLabel}` : "つぶやき",
        title: item.linkedBlogTitle || "",
        body: item.body,
        time: "たった今",
        likes: 0,
        comments: 0,
        targetTab: "community"
      });
      mem.weeklyWave[mem.weeklyWave.length - 1].count += 1;
      return { ok: true, tweet: clone(item) };
    },
    async postCommunityBlog(newBlog, linkedTweet) {
      const b = {
        ...clone(newBlog),
        authorName: mem.profile.display_name,
        authorArea: mem.profile.public_area,
        authorAvatar: mem.profile.avatar_url
      };
      const t = {
        ...clone(linkedTweet),
        authorName: mem.profile.display_name,
        authorArea: mem.profile.public_area,
        authorAvatar: mem.profile.avatar_url
      };
      mem.communityBlogs.unshift(b);
      mem.communityTweets.unshift(t);
      mem.myActivities.unshift({
        id: "demo-my-" + Date.now(),
        kind: "tweet",
        kindLabel: "ブログ",
        title: b.title,
        body: b.body.slice(0, 120),
        time: "たった今",
        likes: 0,
        comments: 0,
        targetTab: "community"
      });
      mem.weeklyWave[mem.weeklyWave.length - 1].count += 1;
      return { ok: true, blog: clone(b), tweet: clone(t) };
    },
    async postCommunityAffItem(newItem) {
      const item = {
        ...clone(newItem),
        authorName: mem.profile.display_name,
        authorArea: mem.profile.public_area
      };
      mem.communityAffItems.unshift(item);
      mem.myActivities.unshift({
        id: "demo-my-" + Date.now(),
        kind: "tweet",
        kindLabel: "50:50紹介",
        title: item.title,
        body: item.body.slice(0, 120),
        time: "たった今",
        likes: 0,
        comments: 0,
        targetTab: "community"
      });
      mem.weeklyWave[mem.weeklyWave.length - 1].count += 1;
      return { ok: true, item: clone(item) };
    },
    toggleTweetReaction(tweetId, type) {
      const list = type === "seed" ? mem.seededTweetIds : mem.likedTweetIds;
      const idx = list.indexOf(tweetId);
      const active = idx < 0;
      if (active) list.push(tweetId);
      else list.splice(idx, 1);
      const target = mem.communityTweets.find((t) => t.id === tweetId);
      if (target) {
        const field = type === "seed" ? "seeds" : "likes";
        target[field] = Math.max(0, Number(target[field] || 0) + (active ? 1 : -1));
      }
      return { ok: true, active };
    },
    addTweetComment(tweetId, text) {
      const target = mem.communityTweets.find((t) => t.id === tweetId);
      if (target) {
        if (!Array.isArray(target.comments)) target.comments = [];
        target.comments.push({
          id: "demo-cm-" + Date.now(),
          author: mem.profile.display_name,
          body: text,
          time: "たった今"
        });
      }
      return { ok: true };
    },
    toggleMakerLike(makerId) {
      const idx = mem.likedMakerIds.indexOf(makerId);
      const active = idx < 0;
      if (active) mem.likedMakerIds.push(makerId);
      else mem.likedMakerIds.splice(idx, 1);
      return { ok: true, active };
    },
    recordUserSignal(entry) {
      if (!Array.isArray(mem.aiSignals)) mem.aiSignals = [];
      mem.aiSignals.unshift(clone(entry));
      return { ok: true, count: mem.aiSignals.length };
    },
    async getEnlabData() {
      const threads = clone(mem.enlabThreads);
      const allRooms = threads.flatMap((t) =>
        (t.devRooms || []).map((r) => ({
          ...r,
          threadId: t.id,
          threadTitle: t.title,
          threadType: t.type,
          memberCount: (t.members || []).length || 1
        }))
      );
      return {
        currentUserId: mem.profile.user_id,
        diagType: mem.profile.diag_type || "",
        signalCount: Array.isArray(mem.aiSignals) ? mem.aiSignals.length : 0,
        threads,
        allRooms,
        makers: clone(mem.communityMakers),
        likedMakerIds: clone(mem.likedMakerIds)
      };
    },
    startDirectThread(maker) {
      const existing = mem.enlabThreads.find((t) => t.type === "dm" && t.partnerId === maker.id);
      if (existing) return { ok: true, thread: clone(existing), isNew: false };
      const created = {
        id: "demo-thr-dm-" + Date.now(),
        type: "dm",
        title: maker.name,
        subtitle: `${maker.area || ""} ・ ${maker.roleLabel || ""}`.trim(),
        partnerId: maker.id,
        members: [
          { id: mem.profile.user_id, name: mem.profile.display_name, roleLabel: "自分" },
          { id: maker.id, name: maker.name, roleLabel: maker.roleLabel || "つくり手" }
        ],
        messages: [
          {
            id: "dm-" + Date.now(),
            author: "システム",
            body: `${maker.name}さんと繋がりました！まずは気軽に雑談・相談から始めてみましょう。`,
            time: "たった今",
            isSystem: true
          }
        ],
        parentDmId: "",
        dmViewerUserIds: [mem.profile.user_id, maker.id],
        devRooms: [],
        updatedAt: todayYmd()
      };
      mem.enlabThreads.unshift(created);
      return { ok: true, thread: clone(created), isNew: true };
    },
    sendThreadMessage(threadId, text) {
      const target = mem.enlabThreads.find((t) => t.id === threadId);
      if (!target) return { ok: false, error: "トークルームが見つかりません" };
      target.messages.push({
        id: "dm-" + Date.now(),
        author: mem.profile.display_name,
        body: text,
        time: "たった今",
        isMine: true
      });
      target.updatedAt = todayYmd();
      return { ok: true, thread: clone(target) };
    },
    createDevRoomInThread(threadId, payload) {
      let target = mem.enlabThreads.find((t) => t.id === threadId);
      if (!target) {
        target = mem.enlabThreads.find((t) => t.type === "solo");
      }
      if (!target) {
        target = {
          id: "demo-thr-solo-me",
          type: "solo",
          title: "1人開発ルーム",
          subtitle: "まずは1人で企画・試作準備",
          members: [{ id: mem.profile.user_id, name: mem.profile.display_name, roleLabel: "自分" }],
          messages: [],
          parentDmId: "",
          dmViewerUserIds: [mem.profile.user_id],
          devRooms: [],
          updatedAt: todayYmd()
        };
        mem.enlabThreads.unshift(target);
      }
      const newRoom = {
        id: "demo-dev-" + Date.now(),
        title: payload.title,
        publicPreview: false,
        stepIdx: 0,
        stepShort: "タネ",
        stepLabel: "STEP 1：タネ",
        progressPct: 15,
        nextAction: payload.nextAction || "材料・試作メモを書き出す",
        updatedAt: todayYmd(),
        calendarEvents: [],
        messages: [
          {
            id: "rm-" + Date.now(),
            author: mem.profile.display_name,
            body: payload.firstMemo || `「${payload.title}」の開発ルームを作成しました！`,
            time: "たった今",
            isMine: true
          }
        ],
        polls: [],
        todos: [],
        decisionMemos: [],
        marketPos: { target: "", competitors: "", reason: "", priceRange: "" },
        treeGoals: [],
        posPoints: [],
        boardNotes: payload.firstMemo
          ? [{ id: "bn-" + Date.now(), tone: "orange", text: payload.firstMemo }]
          : [],
        whyList: [],
        protoAB: [],
        aiIdeas: [],
        cost: { materialYen: 120, packageYen: 45, processYen: 60, priceYen: 580 },
        checks: [
          { id: "chk_name", label: "名称（一般的名称）の決定", done: false },
          { id: "chk_ingred", label: "原材料名（重量順）＆アレルゲン確認", done: false },
          { id: "chk_weight", label: "内容量・固形量の記載", done: false },
          { id: "chk_expiry", label: "賞味期限＆保存方法", done: false },
          { id: "chk_maker", label: "製造者・販売者表記", done: false },
          { id: "chk_nutrition", label: "栄養成分表示", done: false },
          { id: "chk_license", label: "製造施設の営業許可確認", done: false }
        ],
        agreement: {
          rev: 1,
          text: "・試作サンプルの材料費は折半する\n・レシピや原価情報はルーム外へ公開しない",
          agreedCount: 0,
          totalMembers: (target.members || []).length || 1,
          agreed: false
        }
      };
      target.devRooms.unshift(newRoom);
      if (target.type !== "solo") {
        target.messages.push({
          id: "dm-" + Date.now(),
          author: "システム",
          body: `🧪 開発ルーム「${newRoom.title}」を作成しました！`,
          time: "たった今",
          isSystem: true
        });
      }
      mem.stats.activeLabs = mem.enlabThreads.reduce((acc, t) => acc + (t.devRooms?.length || 0), 0);
      return { ok: true, thread: clone(target), room: clone(newRoom) };
    },
    promoteRoomToGroup(sourceThreadId, roomId, newMember, groupName) {
      const src = mem.enlabThreads.find((t) => t.id === sourceThreadId);
      if (!src) return { ok: false, error: "元のトークルームが見つかりません" };
      const room = (src.devRooms || []).find((r) => r.id === roomId);
      if (!room) return { ok: false, error: "対象の開発ルームが見つかりません" };

      if (src.type === "group") {
        if (!src.members.some((m) => m.id === newMember.id)) {
          src.members.push({ id: newMember.id, name: newMember.name, roleLabel: newMember.roleLabel || "つくり手" });
          src.messages.push({
            id: "gm-" + Date.now(),
            author: "システム",
            body: `🤝 ${newMember.name}さんがグループに参加しました！`,
            time: "たった今",
            isSystem: true
          });
        }
        return { ok: true, thread: clone(src), room: clone(room) };
      }

      const members = [...src.members, { id: newMember.id, name: newMember.name, roleLabel: newMember.roleLabel || "つくり手" }];
      const groupThread = {
        id: "demo-thr-grp-" + Date.now(),
        type: "group",
        title: groupName || `${room.title}（${members.length}人チーム）`,
        subtitle: members.map((m) => m.name).join("・"),
        members,
        messages: [
          {
            id: "gm-" + Date.now(),
            author: "システム",
            body: `🎉 開発ルーム「${room.title}」に${newMember.name}さんが加わり、グループトークがスタートしました！`,
            time: "たった今",
            isSystem: true
          }
        ],
        parentDmId: src.type === "dm" ? src.id : "",
        dmViewerUserIds: src.type === "dm" ? [...src.dmViewerUserIds] : [mem.profile.user_id],
        devRooms: [clone(room)],
        updatedAt: todayYmd()
      };
      src.devRooms = src.devRooms.filter((r) => r.id !== roomId);
      if (src.type !== "solo") {
        src.messages.push({
          id: "dm-" + (Date.now() + 1),
          author: "システム",
          body: `➡️ 開発ルーム「${room.title}」は${newMember.name}さんを加えたグループトークへ引き継がれました。`,
          time: "たった今",
          isSystem: true
        });
      }
      mem.enlabThreads.unshift(groupThread);
      return { ok: true, thread: clone(groupThread), room: clone(room) };
    },
    updateDevRoom(threadId, roomId, patch) {
      const thread = mem.enlabThreads.find((t) => t.id === threadId);
      if (!thread) return { ok: false, error: "トークルームが見つかりません" };
      const cur = (thread.devRooms || []).find((r) => r.id === roomId);
      if (!cur) return { ok: false, error: "開発ルームが見つかりません" };

      const steps = [
        { short: "タネ",     label: "STEP 1：タネ",           pct: 15 },
        { short: "企画原価", label: "STEP 2：企画・原価設計", pct: 35 },
        { short: "試作",     label: "STEP 3：試作テスト",     pct: 60 },
        { short: "表示法規", label: "STEP 4：表示・法規確認", pct: 80 },
        { short: "巣立ち",   label: "STEP 5：巣立ち準備",     pct: 100 }
      ];
      if (typeof patch?.stepIdx === "number") {
        const idx = Math.max(0, Math.min(4, patch.stepIdx));
        cur.stepIdx = idx;
        cur.stepShort = steps[idx].short;
        cur.stepLabel = steps[idx].label;
        cur.progressPct = steps[idx].pct;
      }
      if (typeof patch?.publicPreview === "boolean") cur.publicPreview = patch.publicPreview;
      if (typeof patch?.nextAction === "string") cur.nextAction = patch.nextAction || cur.nextAction;
      if (patch?.newRoomMessage) {
        if (!Array.isArray(cur.messages)) cur.messages = [];
        cur.messages.push({
          id: "rm-" + Date.now(),
          author: mem.profile.display_name,
          body: patch.newRoomMessage,
          time: "たった今",
          isMine: true
        });
      }
      if (patch?.addCalendarEvent?.title) {
        if (!Array.isArray(cur.calendarEvents)) cur.calendarEvents = [];
        cur.calendarEvents.push({
          id: "ev-" + Date.now(),
          date: patch.addCalendarEvent.date || todayYmd(),
          title: patch.addCalendarEvent.title
        });
      }
      if (patch?.removeCalendarEventId) {
        cur.calendarEvents = (cur.calendarEvents || []).filter((e) => e.id !== patch.removeCalendarEventId);
      }
      if (patch?.addPoll?.title && patch.addPoll.optA && patch.addPoll.optB) {
        if (!Array.isArray(cur.polls)) cur.polls = [];
        cur.polls.unshift({
          id: "pl-" + Date.now(),
          title: patch.addPoll.title,
          deadlineLabel: "あと3日",
          options: [
            { key: "A", label: patch.addPoll.optA, votes: 0 },
            { key: "B", label: patch.addPoll.optB, votes: 0 }
          ],
          myVote: ""
        });
      }
      if (patch?.votePoll) {
        const pl = (cur.polls || []).find((p) => p.id === patch.votePoll.pollId);
        if (pl) {
          if (pl.myVote) {
            const prev = pl.options.find((o) => o.key === pl.myVote);
            if (prev) prev.votes = Math.max(0, Number(prev.votes || 0) - 1);
          }
          const nxt = pl.options.find((o) => o.key === patch.votePoll.key);
          if (nxt) {
            nxt.votes = Number(nxt.votes || 0) + 1;
            pl.myVote = patch.votePoll.key;
          }
        }
      }
      if (patch?.removePollId) {
        cur.polls = (cur.polls || []).filter((p) => p.id !== patch.removePollId);
      }
      if (patch?.addTodo?.text) {
        if (!Array.isArray(cur.todos)) cur.todos = [];
        cur.todos.unshift({
          id: "td-" + Date.now(),
          text: patch.addTodo.text,
          assignee: patch.addTodo.assignee || mem.profile.display_name,
          done: false
        });
      }
      if (patch?.toggleTodoId) {
        cur.todos = (cur.todos || []).map((t) => (t.id === patch.toggleTodoId ? { ...t, done: !t.done } : t));
      }
      if (patch?.addDecisionMemo) {
        if (!Array.isArray(cur.decisionMemos)) cur.decisionMemos = [];
        cur.decisionMemos.unshift({ id: "dm-" + Date.now(), text: patch.addDecisionMemo, date: todayYmd() });
      }
      if (patch?.removeDecisionMemoId) {
        cur.decisionMemos = (cur.decisionMemos || []).filter((m) => m.id !== patch.removeDecisionMemoId);
      }
      if (patch?.marketPos) {
        cur.marketPos = { ...(cur.marketPos || {}), ...patch.marketPos };
      }
      if (patch?.addTreeGoal?.goal && patch.addTreeGoal.action) {
        if (!Array.isArray(cur.treeGoals)) cur.treeGoals = [];
        cur.treeGoals.unshift({ id: "tg-" + Date.now(), goal: patch.addTreeGoal.goal, action: patch.addTreeGoal.action });
      }
      if (patch?.addWhy?.problem) {
        if (!Array.isArray(cur.whyList)) cur.whyList = [];
        cur.whyList.unshift({
          id: "wy-" + Date.now(),
          problem: patch.addWhy.problem,
          whys: patch.addWhy.whys || [],
          countermeasure: patch.addWhy.countermeasure || ""
        });
      }
      if (patch?.addProtoAB?.recipe) {
        if (!Array.isArray(cur.protoAB)) cur.protoAB = [];
        cur.protoAB.unshift({
          id: "ab-" + Date.now(),
          label: patch.addProtoAB.label || "新案",
          recipe: patch.addProtoAB.recipe,
          costYen: Number(patch.addProtoAB.costYen || 0),
          rating: patch.addProtoAB.rating || "評価待ち",
          adopted: false
        });
      }
      if (patch?.adoptProtoId) {
        cur.protoAB = (cur.protoAB || []).map((p) => ({ ...p, adopted: p.id === patch.adoptProtoId }));
      }
      if (patch?.addNote) {
        if (!Array.isArray(cur.boardNotes)) cur.boardNotes = [];
        cur.boardNotes.unshift({ id: "bn-" + Date.now(), tone: patch.addNote.tone || "cream", text: patch.addNote.text });
      }
      if (patch?.removeNoteId) {
        cur.boardNotes = (cur.boardNotes || []).filter((n) => n.id !== patch.removeNoteId);
      }
      if (patch?.cost) cur.cost = { ...cur.cost, ...patch.cost };
      if (patch?.toggleCheckId) {
        cur.checks = (cur.checks || []).map((c) => (c.id === patch.toggleCheckId ? { ...c, done: !c.done } : c));
      }
      if (typeof patch?.agreementText === "string" && patch.agreementText !== cur.agreement.text) {
        cur.agreement = {
          rev: Number(cur.agreement.rev || 1) + 1,
          text: patch.agreementText,
          agreedCount: 0,
          totalMembers: Number(cur.agreement.totalMembers || 2),
          agreed: false
        };
      }
      if (patch?.confirmAgreement) {
        cur.agreement.agreed = true;
        cur.agreement.agreedCount = Math.min(
          Number(cur.agreement.totalMembers || 2),
          Number(cur.agreement.agreedCount || 0) + 1
        );
      }
      if (patch?.addAiIdea) {
        if (!Array.isArray(cur.aiIdeas)) cur.aiIdeas = [];
        cur.aiIdeas.unshift({ id: "ai-" + Date.now(), ...patch.addAiIdea, createdAt: todayYmd() });
      }
      cur.updatedAt = todayYmd();
      thread.updatedAt = todayYmd();
      return { ok: true, thread: clone(thread), room: clone(cur) };
    }
  });
})();