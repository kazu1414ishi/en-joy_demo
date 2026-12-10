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
    enlabRdLicense: {
      unlockedTier: "hard",
      unlockedAll: false,
      clearedEasy: true,
      clearedNormal: true,
      clearedHard: false,
      bestScore: 58,
      masteredRooms: 0,
      updatedAt: todayYmd()
    },
    mealDeckLicense: {
      unlockedTier: "hard",
      unlockedAll: false,
      clearedEasy: true,
      clearedNormal: true,
      clearedHard: false,
      bestScore: 64,
      bestNutRank: "A",
      totalDecksBuilt: 4,
      totalSavedMin: 24,
      totalRescuedItems: 8,
      updatedAt: todayYmd()
    },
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
            genre: "乾燥野菜・フルーツ",
            targetDate: "2026-12-20",
            parentRoomId: "",
            publicPreview: true,
            optIn: {
              processShare: true,
              processConsents: ["demo-user-001", "demo-mk-3", "demo-mk-4"],
              step5Agreed: false,
              step5Scopes: ["cost_range", "proto_improve"],
              step5NoThirdPartySecret: false,
              step5MemberAgreedIds: []
            },
            imageBoard: {
              displayTitle: "北河内・朝採れ完熟ドライトマト（無添加おつまみ）",
              catchcopy: "噛むほど甘みが溢れる、天日塩だけの濃厚セミドライ。",
              intro: "大阪・北河内で朝採れした完熟トマトを8mm厚切りにし、60℃で10時間じっくり低温乾燥。ワインやクラフトビールに寄り添う無添加おつまみです。",
              album: [
                {
                  id: "alb-demo-1",
                  stage: "STEP 1 素材",
                  caption: "朝採れ完熟トマト（糖度9度・規格外の割れ玉を活用）",
                  url: makeSvgPhoto("#DC2626", "#7F1D1D", "#FDBA74", "STEP 1 素材", "朝採れ完熟トマト糖度9度"),
                  visible: true,
                  date: "2026-11-28"
                },
                {
                  id: "alb-demo-2",
                  stage: "STEP 3 試作B案",
                  caption: "60℃・10時間低温乾燥テスト（ジューシー食感に成功！）",
                  url: makeSvgPhoto("#E06D1F", "#7C2D12", "#FDE047", "STEP 3 試作B", "60℃×10時間 低温乾燥"),
                  visible: true,
                  date: "2026-12-03"
                },
                {
                  id: "alb-demo-3",
                  stage: "試作A案メモ",
                  caption: "70℃で少し硬くなった初回テスト（チーム内参考・外には非表示）",
                  url: makeSvgPhoto("#92400E", "#451A03", "#FCD34D", "試作A（非表示）", "70℃テスト比較用"),
                  visible: false,
                  date: "2026-12-01"
                }
              ],
              cards: [
                { id: "ibc-1", kind: "こだわり素材", title: "原材料はトマトと天日塩だけ", body: "保存料・オイル不使用。規格外の完熟トマトを1袋あたり生トマト約3個分ぎゅっと凝縮しています。", visible: true },
                { id: "ibc-2", kind: "おすすめの食べ方", title: "チーズ＆白ワインのお供に", body: "そのまま噛むのはもちろん、クリームチーズに乗せたりオリーブオイルに浸すだけで前菜に変わります。", visible: true },
                { id: "ibc-3", kind: "チーム開発秘話", title: "農家×乾燥工房×デザインの3者共創", body: "東大阪の低温乾燥工房で10時間テストを重ね、京田辺のデザイナーさんと小ロット窓付き袋を設計中。", visible: true }
              ]
            },
            biteQuests: [
              { id: "bq-init-1", question: "初回マルシェで狙う1番のお客さん像は？", answer: "週末マルシェのワイン・おつまみ好き", param: "appeal", at: "2026-12-03" }
            ],
            voiceCounts: [
              { id: "vc-1", label: "噛むほど甘くてワインに合う", count: 11, tone: "good" },
              { id: "vc-2", label: "もう少し柔らかい方が食べやすい", count: 6, tone: "improve" },
              { id: "vc-3", label: "食べきり40gサイズがちょうど良い", count: 8, tone: "good" },
              { id: "vc-4", label: "ジッパー付き袋だと保存しやすい", count: 4, tone: "improve" }
            ],
            menuBoard: {
              style: "kraft",
              headerNote: "枚方マルシェ限定・すべて無添加＆朝採れ完熟トマト使用",
              items: [
                { id: "mb-d1-1", name: "濃厚セミドライトマト（お試し袋）", spec: "40g・窓付き袋", priceYen: 550, tag: "一番人気", note: "ワイン・チーズにそのまま合う食べきりサイズ", visible: true },
                { id: "mb-d1-2", name: "食べ比べ2袋セット（プレーン＆ハーブ塩）", spec: "40g×2袋", priceYen: 1050, tag: "手土産◎", note: "別添えハーブソルトで2度おいしいギフト仕様", visible: true },
                { id: "mb-d1-3", name: "店頭ひと口試食カップ", spec: "先着50名", priceYen: 0, tag: "マルシェ限定", note: "まずは噛むほど広がる甘みをお試しください", visible: true }
              ]
            },
            publicShare: {
              showRoadmap: false,
              showMedals: false,
              showThoughtLogs: false,
              thoughtLogs: [
                { id: "tl-d1-1", area: "AREA 3 試作の工房", title: "70℃の硬さを突破！60℃×10時間へ進化", body: "初回試作で硬くなりすぎた課題を「モヤモヤ分解」で特定。8mm厚切り×60℃低温乾燥にしたらジューシーな甘みが残りました！", visible: false, date: "2026-12-03" },
                { id: "tl-d1-2", area: "AREA 2 利益の砦", title: "小ロット50袋でも手残りを守るラベル設計", body: "フルカラー印刷を見直し、クラフト袋＋1色耐水シールで温かみとコストを両立。", visible: false, date: "2026-12-02" }
              ]
            },
            publishRequests: [
              {
                id: "preq-demo-1",
                targetType: "thoughtLog",
                targetLabel: "思考の軌跡「60℃×10時間へ進化」を外に見せる",
                targetId: "tl-d1-1",
                proposedBy: "アトリエ木漏れ日",
                approvedIds: ["demo-mk-4"],
                needCount: 2,
                vetoedBy: "",
                status: "pending",
                createdAt: "2026-12-05"
              }
            ],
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
                body: "ありがとうございます！届き次第、低温乾燥テスト入ります",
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
            genre: "粉末・スープ",
            targetDate: "2027-01-18",
            parentRoomId: "",
            publicPreview: false,
            optIn: {
              processShare: true,
              processConsents: ["demo-user-001", "demo-mk-3"],
              step5Agreed: false,
              step5Scopes: [],
              step5NoThirdPartySecret: false,
              step5MemberAgreedIds: []
            },
            imageBoard: {
              displayTitle: "お湯を注ぐだけ・完熟トマトの朝スープ",
              catchcopy: "ドライトマトの端材まで丸ごと、1杯30秒の無添加スープ。",
              intro: "乾燥テストで出る端材を微粉砕し、忙しい朝でもすぐ飲める自然な甘みのトマトスープへアップサイクル。",
              album: [
                {
                  id: "alb-demo-21",
                  stage: "STEP 1 タネ",
                  caption: "端材アップサイクルの微粉砕テスト予定",
                  url: makeSvgPhoto("#B91C1C", "#7C2D12", "#FCA5A5", "STEP 1 タネ", "端材トマトパウダー"),
                  visible: true,
                  date: "2026-12-03"
                }
              ],
              cards: [
                { id: "ibc-21", kind: "ロス削減", title: "端材ゼロの循環プロジェクト", body: "ドライトマト製造時の端材まで美味しく使い切るアップサイクル企画です。", visible: true }
              ]
            },
            biteQuests: [],
            voiceCounts: [],
            menuBoard: {
              style: "washi",
              headerNote: "お湯を注ぐだけ30秒・端材ゼロの朝スープ",
              items: [
                { id: "mb-d2-1", name: "完熟トマトの朝スープパウダー", spec: "3杯分・個包装", priceYen: 420, tag: "準備中", note: "ドライトマト端材を丸ごとアップサイクル", visible: true }
              ]
            },
            publicShare: { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] },
            publishRequests: [],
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
            body: "応援ありがとうございます！今度の週末マルシェ、ブースがお隣になりそうですね。ぜひ情報交換しましょう",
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
            genre: "シロップ・飲料",
            targetDate: "2027-01-10",
            parentRoomId: "",
            publicPreview: false,
            optIn: {
              processShare: true,
              processConsents: ["demo-user-001"],
              step5Agreed: false,
              step5Scopes: [],
              step5NoThirdPartySecret: false,
              step5MemberAgreedIds: []
            },
            imageBoard: {
              displayTitle: "北河内みかんの皮ごとクラフトシロップ",
              catchcopy: "ほろ苦い皮の香りまで楽しむ、炭酸割り4倍シロップ。",
              intro: "強風でキズがついた完熟みかんを皮ごとじっくり炊き上げた、きび砂糖ベースの無添加シロップ。",
              album: [
                {
                  id: "alb-demo-s1",
                  stage: "STEP 2 配合試作",
                  caption: "白いワタを少し残して香りテスト中",
                  url: makeSvgPhoto("#EA580C", "#9A3412", "#FDE047", "STEP 2 試作", "皮ごとクラフトシロップ"),
                  visible: true,
                  date: "2026-12-02"
                }
              ],
              cards: [
                { id: "ibc-s1", kind: "こだわり", title: "炭酸割りもお湯割りも4倍希釈", body: "200mlスイングボトルで手土産にも映えるサイズを検討中。", visible: true }
              ]
            },
            biteQuests: [],
            voiceCounts: [
              { id: "vc-s1", label: "皮のほろ苦さが大人向けで最高", count: 7, tone: "good" },
              { id: "vc-s2", label: "瓶が重くならないか少し心配", count: 3, tone: "improve" }
            ],
            menuBoard: {
              style: "chalk",
              headerNote: "炭酸4倍希釈・お湯割りも美味しい冬みかんシロップ",
              items: [
                { id: "mb-s1-1", name: "皮ごとクラフトシロップ（200ml瓶）", spec: "約6〜8杯分", priceYen: 1180, tag: "1人試作中", note: "白いワタのほろ苦さを活かした大人味", visible: true }
              ]
            },
            publicShare: { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] },
            publishRequests: [],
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
    communityPolls: [
      {
        id: "demo-cpoll-1",
        source: "factory",
        badge: "🗳️ マルシェ本音調査（0秒投票）",
        question: "マルシェで初めてのお店、思わず手に取りやすいのはどっち？",
        relatedIng: "みかん",
        myChoice: "",
        options: [
          { key: "A", label: "350円のひと口お試し小袋", votes: 24 },
          { key: "B", label: "680円の2種食べ比べ平袋", votes: 31 }
        ]
      },
      {
        id: "demo-cpoll-2",
        source: "factory",
        badge: "🥬 食卓の困りごと調査",
        question: "冬の大根1本・白菜1玉、冷蔵庫で何日目から『使い切らな…』と焦り始める？",
        relatedIng: "大根",
        myChoice: "",
        options: [
          { key: "A", label: "3〜4日目でもう焦る！", votes: 19 },
          { key: "B", label: "1週間後にしなびて救済", votes: 22 }
        ]
      }
    ],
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


  // --- 役立ち（season v2.5）デモデータ ---

  const SEASON_MASTER_SEED = [
    { id: "daikon", cat: "veg", catLabel: "野菜", name: "冬大根", months: [11,12,1,2], rescue: true, wastePct: 16, area: "大阪・京都・千葉",
      topNutri: "ビタミンC(葉)・消化酵素ジアスターゼ", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "寒さで甘みが凝縮する冬の主役。割れや二股の規格外ほど甘く、煮物やみぞれ鍋に最高です。",
      wasteReason: "生育中の裂根（割れ）や曲がり・二股による規格外品（農水省作物統計ベース目安）",
      wastePart: "捨てがちな「葉」はほうれん草以上のカルシウム＆ビタミンA！ごま油炒めふりかけに。",
      offspecTip: "切り干し大根・柚子大根ピクルス・大根おろしドレッシングに最適！",
      nutrients: [{ n: "ビタミンC(葉)", v: 92 }, { n: "食物繊維", v: 78 }, { n: "ジアスターゼ", v: 90 }, { n: "カリウム", v: 74 }],
      storage: { room: "新聞紙に包み冷暗所で約1週間（葉は切り離す）", fridge: "カット後はラップ密着で野菜室5〜7日", warm: "煮物は一度冷まして再加熱（保温調理）で味染み2倍" }
    },
    { id: "hakusai", cat: "veg", catLabel: "野菜", name: "霜降り白菜", months: [11,12,1,2], rescue: true, wastePct: 18, area: "茨城・長野・関西",
      topNutri: "カリウム・ビタミンC・葉酸（八訂）", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "霜に当たるとデンプンが糖に変わり激甘に。1玉買いすると余りがちなので重ね蒸し＆鍋で大量消費！",
      wasteReason: "豊作期の価格下落や外葉の虫食いで圃場廃棄が増えやすい冬野菜",
      wastePart: "外葉はスープ・鍋のフタ代わりや細切り炒めにすると旨みたっぷり。",
      offspecTip: "外葉の乾燥スープパウダーや発酵浅漬けの試作に◎",
      nutrients: [{ n: "ビタミンC", v: 82 }, { n: "カリウム", v: 86 }, { n: "葉酸", v: 76 }, { n: "食物繊維", v: 74 }],
      storage: { room: "丸ごとなら新聞紙で包み立てて冷暗所2〜3週間", fridge: "カット品は芯に切れ目を入れポリ袋で野菜室1週間", warm: "スープジャーや土鍋保温でトロトロ甘味アップ" }
    },
    { id: "horenso", cat: "veg", catLabel: "野菜", name: "ちぢみほうれん草", months: [11,12,1,2], rescue: false, wastePct: 12, area: "大阪・京都・埼玉",
      topNutri: "鉄分・葉酸・βカロテン・冬VitC 3倍", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "冬採れは夏採りの約3倍のビタミンC！冷えやすい季節の鉄分・葉酸チャージの最強野菜です。",
      wasteReason: "葉先のわずかな傷みやサイズ過大で市場出荷から外れる品が直売でお得",
      wastePart: "赤い根元が一番甘くマンガン豊富！よく洗って十字に切り込みを入れ丸ごと調理。",
      offspecTip: "米粉のほうれん草マフィンやグリーンスープ粉末に◎",
      nutrients: [{ n: "鉄分", v: 94 }, { n: "ビタミンC", v: 90 }, { n: "葉酸", v: 96 }, { n: "βカロテン", v: 92 }],
      storage: { room: "常温NG（しおれやすいので即冷蔵）", fridge: "湿らせたペーパーで包み立てて冷蔵4〜5日", warm: "下茹では30秒！冷凍ストックなら汁物に凍ったまま投入OK" }
    },
    { id: "broccoli", cat: "veg", catLabel: "野菜", name: "冬ブロッコリー", months: [11,12,1,2,3], rescue: false, wastePct: 13, area: "香川・埼玉・関西",
      topNutri: "VitC・植物たんぱく・葉酸", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "野菜トップクラスのビタミンCとたんぱく質。実は「茎」のほうが甘くて栄養豊富なので丸ごと使おう！",
      wasteReason: "寒さで紫がかった品（アントシアニン増で実は激甘）が敬遠されがち",
      wastePart: "茎は外皮を厚めにむいて薄切りにするとアスパラ風の甘さに！",
      offspecTip: "茎ピクルスや低温乾燥ブロッコリーチップスに。",
      nutrients: [{ n: "ビタミンC", v: 98 }, { n: "たんぱく質", v: 76 }, { n: "葉酸", v: 88 }, { n: "食物繊維", v: 84 }],
      storage: { room: "常温NG（すぐ黄色くなるため冷蔵へ）", fridge: "チルド室（0℃付近）にポリ袋で10日シャキシャキ", warm: "茹でず「少量の水で2分蒸し」でビタミンC流出ゼロ" }
    },
    { id: "renkon", cat: "veg", catLabel: "野菜", name: "新れんこん", months: [10,11,12,1,2], rescue: false, wastePct: 14, area: "大阪門真・茨城・徳島",
      topNutri: "食物繊維・ポリフェノール・VitC", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "冬の粘り気が強いれんこんは免疫サポートに◎。ビタミンCがデンプンに守られ加熱しても壊れにくい！",
      wasteReason: "収穫時の折れ品や小さな節（小節）が規格外として安価に出回る",
      wastePart: "節と皮にポリフェノール集中！よく洗って皮ごとすりおろすと絶品とろみ汁に。",
      offspecTip: "門真れんこんチップスやれんこん生姜シロップがギフトに人気！",
      nutrients: [{ n: "ビタミンC", v: 86 }, { n: "食物繊維", v: 88 }, { n: "カリウム", v: 80 }, { n: "ポリフェノール", v: 82 }],
      storage: { room: "泥付きなら新聞紙で包み冷暗所1週間", fridge: "洗い品は濡れペーパー＋ラップで野菜室5〜7日", warm: "すりおろして汁物に入れるととろみ＆保温効果が長続き" }
    },
    { id: "shungiku", cat: "veg", catLabel: "野菜", name: "香り春菊（菊菜）", months: [11,12,1,2,3], rescue: false, wastePct: 11, area: "大阪泉州・千葉",
      topNutri: "βカロテン・カルシウム・葉酸", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "鍋の必須メンバー。香気成分が胃腸を温め、不足しがちなカルシウムとβカロテンが豊富です。",
      wasteReason: "大阪の「菊菜」は柔らかく生食向きだが日持ち短く見切り品になりやすい",
      wastePart: "茎の下部も細かく刻んでごま和えやみそ汁に入れるとシャキシャキ旨い。",
      offspecTip: "菊菜ジェノベーゼソースやハーブ塩に加工すると高単価に！",
      nutrients: [{ n: "βカロテン", v: 94 }, { n: "カルシウム", v: 82 }, { n: "鉄分", v: 78 }, { n: "葉酸", v: 86 }],
      storage: { room: "常温NG（乾燥に弱い）", fridge: "濡れペーパーで包み袋に入れて立てて野菜室3〜4日", warm: "鍋の最後にサッと10秒くぐらせるだけで香りMAX" }
    },
    { id: "mikan", cat: "fruit", catLabel: "果物", name: "完熟みかん", months: [11,12,1], rescue: true, wastePct: 14, area: "大阪北河内・南河内・和歌山",
      topNutri: "VitC・βクリプトキサンチン", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "豊作＆サイズ不揃いの規格外が大量に出る時期！白い筋とワタごと食べると血管ケア＆食物繊維UP。",
      wasteReason: "サイズ不揃い（S/2L過多）や風傷による非出荷品（作物統計ベース目安）",
      wastePart: "無農薬なら皮ごとレンジ加熱でホットみかん紅茶・マーマレードに！",
      offspecTip: "皮ごとクラフトシロップ・ドライみかん・マーマレードに最適！",
      nutrients: [{ n: "ビタミンC", v: 95 }, { n: "食物繊維(筋)", v: 84 }, { n: "βクリプト", v: 96 }, { n: "クエン酸", v: 85 }],
      storage: { room: "ヘタを下にして風通しの良い涼しい場所で2週間", fridge: "暖かい部屋なら野菜室へ（底から傷むので天地返し）", warm: "焼きみかん・ホットみかんで体を冷やさず甘み倍増" }
    },
    { id: "ringo", cat: "fruit", catLabel: "果物", name: "蜜入りりんご", months: [10,11,12,1], rescue: true, wastePct: 12, area: "長野・青森・山形",
      topNutri: "ペクチン・ポリフェノール", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "皮のすぐ下にポリフェノールが集中。傷あり品は皮ごとコンポートやアップルチップスに最強！",
      wasteReason: "台風・降雹キズやツル割れ品（甘みは贈答品と全く同じ！）",
      wastePart: "皮ごと薄切り乾燥またはレンジ3分のホットりんごで整腸ペクチン活性化。",
      offspecTip: "皮ごとアップルチップス・スパイスりんごバターに◎",
      nutrients: [{ n: "食物繊維", v: 86 }, { n: "ポリフェノール", v: 90 }, { n: "カリウム", v: 78 }, { n: "有機酸", v: 80 }],
      storage: { room: "寒い玄関・廊下で新聞紙包み2週間", fridge: "1個ずつポリ袋で密閉して冷蔵1ヶ月OK", warm: "レンジ3分のホットりんごで芯までぽかぽか" }
    },
    { id: "yuzu", cat: "fruit", catLabel: "果物", name: "冬至ゆず", months: [11,12], rescue: true, wastePct: 15, area: "京都水尾・大阪箕面・高知",
      topNutri: "VitC(皮)・リモネン・クエン酸", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "皮のビタミンCは果汁の約4倍！余ったゆずは千切り冷凍で1年中使えます。",
      wasteReason: "トゲ傷がつきやすい果実のため見た目キズ品が大量に出る",
      wastePart: "搾りかすの皮と種は「ゆず湯」やジャムのとろみ付けに。",
      offspecTip: "ゆず茶・ゆず胡椒・クラフトサイダー原液はギフト単価が高い！",
      nutrients: [{ n: "ビタミンC(皮)", v: 98 }, { n: "クエン酸", v: 90 }, { n: "リモネン", v: 95 }, { n: "食物繊維", v: 76 }],
      storage: { room: "冬場の冷暗所で1〜2週間", fridge: "ポリ袋に入れて野菜室で約3週間", warm: "ゆず湯＆はちみつゆず茶で体の芯までポカポカ保温" }
    },
    { id: "buri", cat: "fish", catLabel: "魚介", name: "寒ぶり", months: [11,12,1,2], rescue: false, wastePct: 8, area: "富山・石川・長崎",
      topNutri: "ビタミンD・EPA/DHA・高たんぱく", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "冬の日照不足で激減する「ビタミンD」の最強補給源！脂がのって旨みも栄養も1年でピークです。",
      wasteReason: "切り落としアラは旨み最強なのに売れ残りやすく超お買い得",
      wastePart: "アラは熱湯で霜降りすれば極上のぶり大根・あら汁に！",
      offspecTip: "ぶりフレーク瓶詰めや燻製おつまみの試作に。",
      nutrients: [{ n: "ビタミンD", v: 98 }, { n: "たんぱく質", v: 94 }, { n: "EPA/DHA", v: 96 }, { n: "鉄分", v: 76 }],
      storage: { room: "常温NG", fridge: "水分を拭き塩少々＋ラップでチルド室2日", warm: "ぶり大根は余熱保温20分で身がふっくら" }
    },
    { id: "tara", cat: "fish", catLabel: "魚介", name: "真鱈（たら）", months: [12,1,2], rescue: false, wastePct: 9, area: "北海道・東北・日本海",
      topNutri: "高たんぱく・VitD・低脂質", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "高たんぱく＆超低脂質でPFCバランスを整える優等生！冬に不足するビタミンDも豊富で鍋に万能。",
      wasteReason: "豊漁時に小型サイズが安く流通しやすい冬の家計の味方",
      wastePart: "皮と骨から極上の白だしが出るため鍋やスープに最適。",
      offspecTip: "乾燥たらフレークや無添加魚だしパックに。",
      nutrients: [{ n: "たんぱく質", v: 92 }, { n: "ビタミンD", v: 88 }, { n: "低脂質度", v: 96 }, { n: "ビタミンB12", v: 84 }],
      storage: { room: "常温NG", fridge: "水気を拭きチルド室1〜2日", warm: "酒と塩を振って10分置くと臭みゼロ＆ふっくら" }
    },
    { id: "kaki", cat: "fish", catLabel: "魚介", name: "冬牡蠣（かき）", months: [11,12,1,2,3], rescue: false, wastePct: 7, area: "広島・岡山・兵庫",
      topNutri: "亜鉛・鉄分・VitB12", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "「海のミルク」と呼ばれる冬のごちそう。免疫と冷え対策に欠かせない亜鉛・鉄分が圧倒的トップクラス！",
      wasteReason: "加熱用むき身は栄養・旨みが濃厚でグラタンや鍋にコスパ抜群",
      wastePart: "旨みが出た煮汁はそのままスープやリゾットへ全量活用！",
      offspecTip: "牡蠣のオイル漬け瓶はギフト需要が非常に高い定番品！",
      nutrients: [{ n: "亜鉛", v: 100 }, { n: "鉄分", v: 92 }, { n: "ビタミンB12", v: 98 }, { n: "たんぱく質", v: 82 }],
      storage: { room: "常温NG", fridge: "塩水ごとチルド室で消費期限内（1〜2日）", warm: "片栗粉を薄くまぶして加熱すると縮まず旨みキープ" }
    },
    { id: "satsumaimo", cat: "veg", catLabel: "野菜", name: "熟成さつまいも", months: [9,10,11], rescue: true, wastePct: 15, area: "徳島・茨城・鹿児島",
      topNutri: "食物繊維・加熱に強いVitC", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "収穫後2〜4週間寝かせるとデンプンが糖に変わり、ねっとり極甘になります。",
      wasteReason: "極細・特大サイズや収穫時の折れ品が干し芋・チップス加工に最適",
      wastePart: "皮と実の境目にヤラピン・食物繊維集中！皮ごと調理が鉄則。",
      offspecTip: "低温干し芋・無添加さつまいもチップス・焼き芋ペーストに！",
      nutrients: [{ n: "食物繊維", v: 90 }, { n: "ビタミンC", v: 86 }, { n: "カリウム", v: 88 }, { n: "ヤラピン", v: 84 }],
      storage: { room: "新聞紙で包み13〜15℃の常温暗所", fridge: "冷蔵庫は低温障害NG！", warm: "65〜70℃でじっくり加熱すると糖度MAX" }
    },
    { id: "ichigo", cat: "fruit", catLabel: "果物", name: "完熟いちご", months: [1,2,3,4,5], rescue: true, wastePct: 11, area: "交野・枚方・奈良・福岡",
      topNutri: "ビタミンC・葉酸・アントシアニン", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "先端ほど甘いためヘタ側から食べると最後まで甘みMAX。小粒の完熟品はジャムや冷凍に最強！",
      wasteReason: "完熟しすぎ・押し傷で市場輸送できない朝採れ品が地元直売で狙い目",
      wastePart: "小粒品はそのまま冷凍してスムージーや無添加クラフトジャムに！",
      offspecTip: "低糖コンフィチュール・いちごミルクの素・米粉マフィンに！",
      nutrients: [{ n: "ビタミンC", v: 98 }, { n: "葉酸", v: 88 }, { n: "ポリフェノール", v: 80 }, { n: "食物繊維", v: 72 }],
      storage: { room: "常温NG", fridge: "洗わずヘタ付きのまま冷蔵2〜3日", warm: "加熱ジャムでペクチン＆香り引き立つ" }
    },
    { id: "cabbage", cat: "veg", catLabel: "野菜", name: "春キャベツ", months: [3,4,5], rescue: true, wastePct: 15, area: "大阪泉州・神奈川・愛知",
      topNutri: "ビタミンC・ビタミンU", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "巻きがふんわりして軽いものが良品。生食やサッと蒸しで春の甘みが弾けます。",
      wasteReason: "気温急上昇による一斉結球や割れ玉で規格外が発生しやすい",
      wastePart: "芯は薄切りにしてみそ汁やスープに入れると一番甘い出汁に！",
      offspecTip: "春キャベツのザワークラウト・乾燥スープの具材に◎",
      nutrients: [{ n: "ビタミンC", v: 88 }, { n: "食物繊維", v: 78 }, { n: "ビタミンK", v: 84 }, { n: "ビタミンU", v: 90 }],
      storage: { room: "常温NG", fridge: "芯をくり抜き濡れペーパーを詰めて野菜室1週間", warm: "強火でサッと蒸し焼きにすると甘み倍増" }
    },
    { id: "takenoko", cat: "veg", catLabel: "野菜", name: "朝掘りたけのこ", months: [3,4,5], rescue: true, wastePct: 19, area: "京都西山・大阪北摂・福岡",
      topNutri: "食物繊維・カリウム・チロシン", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "掘った瞬間からえぐみが増えるため、皮付きのまま米ぬかで即ゆでるのが鉄則。",
      wasteReason: "成長が速く穂先が伸びすぎたものが市場規格外になりやすい",
      wastePart: "硬い根元は薄切りにして炊き込みご飯やメンマ風作り置きに最高！",
      offspecTip: "放置竹林の幼竹メンマ・たけのこ辣油はストーリー性抜群！",
      nutrients: [{ n: "食物繊維", v: 92 }, { n: "カリウム", v: 90 }, { n: "チロシン", v: 85 }, { n: "低脂質", v: 95 }],
      storage: { room: "常温NG（即日アク抜き）", fridge: "ゆで後に水に浸して冷蔵（毎日水替え4〜5日）", warm: "若竹煮は余熱で味を染み込ませる" }
    },
    { id: "tomato", cat: "veg", catLabel: "野菜", name: "完熟露地トマト", months: [6,7,8,9,10], rescue: true, wastePct: 13, area: "大阪枚方・熊本・北海道",
      topNutri: "リコピン・ビタミンC・カリウム", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "お尻の白い放射状の筋（スターマーク）が糖度の証。裂果品ほど完熟で濃厚！",
      wasteReason: "長雨や猛暑による裂果・日焼け果（味は完熟でむしろ最高！）",
      wastePart: "皮にリコピン集中！裂果品は低温乾燥チップスや無水トマトソースに。",
      offspecTip: "低温60℃セミドライトマト＆無添加トマトパウダーが鉄板！",
      nutrients: [{ n: "リコピン", v: 96 }, { n: "ビタミンC", v: 78 }, { n: "カリウム", v: 80 }, { n: "ビタミンA", v: 75 }],
      storage: { room: "追熟前は常温", fridge: "完熟後はヘタを下にして野菜室へ", warm: "油と一緒に加熱するとリコピン吸収率3倍" }
    },
    { id: "nasu", cat: "veg", catLabel: "野菜", name: "泉州水なす・夏なす", months: [6,7,8,9], rescue: true, wastePct: 14, area: "大阪泉州・高知・熊本",
      topNutri: "ナスニン・カリウム・食物繊維", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "泉州水なすはアクが少なく手で裂いて浅漬けにするだけで瑞々しい甘みが弾けます。",
      wasteReason: "風擦れ傷（ボケなす）は見た目だけで中身は同じ品質",
      wastePart: "紫の皮「ナスニン」は強い抗酸化作用。皮ごと調理が基本！",
      offspecTip: "水なすピクルスや焼きなすディップソースの試作に◎",
      nutrients: [{ n: "ナスニン", v: 88 }, { n: "カリウム", v: 76 }, { n: "食物繊維", v: 80 }, { n: "低カロリー", v: 94 }],
      storage: { room: "夏場は冷暗所1〜2日", fridge: "1本ずつラップし野菜室（10℃前後）", warm: "ごま油でサッと焼くと旨み閉じ込め" }
    },
    { id: "katsuo", cat: "fish", catLabel: "魚介", name: "初がつお・戻りがつお", months: [4,5,6,9,10], rescue: false, wastePct: 8, area: "高知・宮崎・気仙沼",
      topNutri: "高たんぱく・鉄分・VitD", img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: "初夏はさっぱり高たんぱく、秋は脂ののったEPA/DHA＆鉄分チャージの定番魚！",
      wasteReason: "血合い部分は鉄分・タウリン豊富なのに敬遠され安く買える",
      wastePart: "血合いは生姜醤油で竜田揚げにすると臭みゼロで絶品おつまみ！",
      offspecTip: "かつお角煮や生姜しぐれ煮の瓶詰めに。",
      nutrients: [{ n: "たんぱく質", v: 96 }, { n: "鉄分", v: 90 }, { n: "ビタミンD", v: 84 }, { n: "ビタミンB12", v: 92 }],
      storage: { room: "常温NG", fridge: "水気を拭きチルド室当日〜翌日", warm: "たたきはにんにく・玉ねぎスライスで吸収UP" }
    }
  ];

  const SEASON_RECIPES_SEED = [
      {
        id: "rec-hamburg-classic",
        parentDishId: "dish-hamburg",
        parentTitle: "ハンバーグ",
        title: "手ごねハンバーグ",
        dishType: "main",
        cat: "meat",
        timeMin: 20,
        keepDays: 3,
        kcal: 465,
        img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%233B1F16%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%236D3724%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23F59E0B%22%20opacity%3D%220.16%22/%3E%3Cellipse%20cx%3D%22240%22%20cy%3D%22172%22%20rx%3D%22135%22%20ry%3D%2262%22%20fill%3D%22%23262322%22%20stroke%3D%22%2378716C%22%20stroke-width%3D%225%22/%3E%3Cellipse%20cx%3D%22240%22%20cy%3D%22166%22%20rx%3D%2292%22%20ry%3D%2242%22%20fill%3D%22%237C3A1D%22/%3E%3Cellipse%20cx%3D%22236%22%20cy%3D%22160%22%20rx%3D%2264%22%20ry%3D%2224%22%20fill%3D%22%23451A03%22%20opacity%3D%220.72%22/%3E%3Ccircle%20cx%3D%22150%22%20cy%3D%22148%22%20r%3D%2214%22%20fill%3D%22%23DC2626%22/%3E%3Ccircle%20cx%3D%22322%22%20cy%3D%22152%22%20r%3D%2216%22%20fill%3D%22%2316A34A%22/%3E%3Ccircle%20cx%3D%22304%22%20cy%3D%22176%22%20r%3D%2212%22%20fill%3D%22%23FACC15%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%89%8B%E3%81%94%E3%81%AD%E3%83%8F%E3%83%B3%E3%83%90%E3%83%BC%E3%82%B0%3C/text%3E%3C/svg%3E",
        tags: ["定番", "洋食", "冷凍可"],
        nutritionReal: { kcal: 465, p: 24.5, f: 28.0, c: 22.0, saltG: 1.8, vitD_ug: 0.6, vitC_mg: 8, iron_mg: 2.1, fiber_g: 1.6, calc_mg: 42 },
        ingredients: [
          { name: "合いびき肉", amount: "250g" },
          { name: "玉ねぎ", amount: "1/2個" },
          { name: "卵", amount: "1個" },
          { name: "パン粉", amount: "大さじ4" },
          { name: "牛乳", amount: "大さじ2" },
          { name: "ケチャップ", amount: "大さじ2" },
          { name: "中濃ソース", amount: "大さじ2" }
        ],
        prepTasks: [{ ing: "玉ねぎ", cut: "みじん切り", qty: 0.5, unit: "個" }],
        steps: [
          "玉ねぎ1/2個をみじん切りにする。",
          "ボウルに合いびき肉・玉ねぎ・卵・パン粉・牛乳を入れて粘りが出るまでこね、2等分に成形する。",
          "フライパンで片面3分焼き、裏返して蓋をし弱めの中火で5分蒸し焼きにする。",
          "ケチャップとソースを煮絡めて完成。"
        ]
      },
      {
        id: "rec-nikujaga-onion",
        parentDishId: "dish-nikujaga",
        parentTitle: "肉じゃが",
        title: "基本の肉じゃが",
        dishType: "main",
        cat: "meat",
        timeMin: 20,
        keepDays: 3,
        kcal: 360,
        img: "",
        tags: ["和食", "定番", "作り置き"],
        nutritionReal: { kcal: 360, p: 15.2, f: 14.5, c: 39.0, saltG: 2.0, vitD_ug: 0.2, vitC_mg: 28, iron_mg: 1.4, fiber_g: 3.4, calc_mg: 32 },
        ingredients: [
          { name: "豚こま切れ肉", amount: "160g" },
          { name: "玉ねぎ", amount: "1/2個" },
          { name: "じゃがいも", amount: "2個" },
          { name: "にんじん", amount: "1/2本" },
          { name: "しょうゆ", amount: "大さじ2" },
          { name: "みりん", amount: "大さじ2" },
          { name: "砂糖", amount: "大さじ1" }
        ],
        prepTasks: [
          { ing: "玉ねぎ", cut: "くし切り", qty: 0.5, unit: "個" },
          { ing: "じゃがいも", cut: "一口大", qty: 2, unit: "個" }
        ],
        steps: [
          "玉ねぎはくし切り、じゃがいも・にんじんは一口大に切る。",
          "鍋で豚肉と野菜を軽く炒め、水150mlと調味料を加えて落とし蓋をし12分煮る。"
        ]
      },
      {
        id: "rec-onion-consomme",
        parentDishId: "dish-onion-soup",
        parentTitle: "オニオンスープ",
        title: "とろとろ玉ねぎスープ",
        dishType: "soup",
        cat: "veg",
        timeMin: 10,
        keepDays: 2,
        kcal: 85,
        img: "",
        tags: ["10分", "汁物", "使い切り"],
        nutritionReal: { kcal: 85, p: 3.8, f: 3.2, c: 10.4, saltG: 1.3, vitD_ug: 0.1, vitC_mg: 9, iron_mg: 0.3, fiber_g: 1.8, calc_mg: 18 },
        ingredients: [
          { name: "玉ねぎ", amount: "1/2個" },
          { name: "ベーコン", amount: "1枚" },
          { name: "コンソメ", amount: "小さじ1.5" },
          { name: "オリーブオイル", amount: "小さじ1" }
        ],
        prepTasks: [{ ing: "玉ねぎ", cut: "薄切り", qty: 0.5, unit: "個" }],
        steps: [
          "玉ねぎ1/2個を薄切りにする。",
          "鍋にオイルを熱し玉ねぎと細切りベーコンを3分じっくり炒め、水400mlとコンソメを加えて4分煮る。"
        ]
      },
      {
        id: "rec-pork-ginger-onion",
        parentDishId: "dish-shogayaki",
        parentTitle: "豚の生姜焼き",
        title: "玉ねぎたっぷり豚生姜焼き",
        dishType: "main",
        cat: "meat",
        timeMin: 12,
        keepDays: 2,
        kcal: 410,
        img: "",
        tags: ["15分", "和食", "弁当可"],
        nutritionReal: { kcal: 410, p: 22.8, f: 25.0, c: 18.5, saltG: 1.9, vitD_ug: 0.4, vitC_mg: 10, iron_mg: 1.2, fiber_g: 1.6, calc_mg: 22 },
        ingredients: [
          { name: "豚ロース薄切り", amount: "200g" },
          { name: "玉ねぎ", amount: "1/2個" },
          { name: "しょうゆ", amount: "大さじ1.5" },
          { name: "みりん", amount: "大さじ1.5" },
          { name: "おろし生姜", amount: "小さじ1.5" }
        ],
        prepTasks: [{ ing: "玉ねぎ", cut: "薄切り", qty: 0.5, unit: "個" }],
        steps: [
          "玉ねぎ1/2個を薄切りにする。",
          "フライパンで豚肉と玉ねぎを炒め、合わせた生姜だれを絡めて強火で照りを出す。"
        ]
      },
    { id: "rec-base-a", title: "大根と鶏のトロトロみぞれ煮", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["lunch", "dinner"], timeMin: 18, keepDays: 3,
      shunIds: ["daikon"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 340, p: 28, f: 14, c: 22, saltG: 1.8, vitD: 15, vitC: 28, iron: 20, fiber: 22, calc: 15,
      hasBranch: true, baseGroupId: "base-daikon-chicken", branchTitle: "大根＆鶏だしの共通仕込み（主菜⇄汁物へ分岐！）",
      sharedSteps: ["大根1/2本をいちょう切り、鶏もも肉300gを一口大に切る", "鍋に水400ml・無添加だしパック・大根・鶏肉を入れ中火で10分煮る"],
      branchPoint: "【ここで半分取り分け！】半分は主菜「みぞれ煮」、残り半分は次の日の汁物「塩麹生姜スープ」へ5分分岐！",
      steps: ["しょうゆ大さじ2・本みりん大さじ2・おろし大根を加え3分絡めて完成"], arrangeLinks: ["rec-base-b"],
      ingredients: [{ name: "冬大根", qty: 0.3, unit: "本", aisle: "青果" }, { name: "鶏もも肉", qty: 150, unit: "g", aisle: "肉・魚" }],
      seasonings: [{ name: "無添加だしパック", qtyText: "1袋" }, { name: "しょうゆ", qtyText: "大さじ1" }, { name: "本みりん", qtyText: "大さじ1" }]
    },
    { id: "rec-1", title: "寒ぶりと冬大根の余熱「ぶり大根」", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["dinner"], timeMin: 25, keepDays: 3,
      shunIds: ["buri", "daikon", "yuzu"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 360, p: 26, f: 18, c: 20, saltG: 2.0, vitD: 75, vitC: 18, iron: 22, fiber: 18, calc: 15,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "寒ぶり切り身", qty: 1, unit: "切れ", aisle: "肉・魚" }, { name: "冬大根", qty: 0.25, unit: "本", aisle: "青果" }, { name: "冬至ゆず", qty: 0.2, unit: "個", aisle: "青果" }],
      seasonings: [{ name: "しょうゆ", qtyText: "大さじ1.5" }, { name: "本みりん", qtyText: "大さじ1.5" }, { name: "おろし生姜", qtyText: "小さじ1" }],
      steps: ["大根は2cm厚の半月切りで下茹で", "ぶりに熱湯をかけて霜降りし臭みオフ", "煮汁で15分煮て余熱保温15分で完成"]
    },
    { id: "rec-2", title: "真鱈と白菜の「ゆず香る白だし豆乳鍋」", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["dinner"], timeMin: 15, keepDays: 1,
      shunIds: ["tara", "hakusai", "shungiku", "yuzu"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 290, p: 28, f: 10, c: 18, saltG: 2.1, vitD: 60, vitC: 32, iron: 28, fiber: 28, calc: 35,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "真鱈切り身", qty: 1, unit: "切れ", aisle: "肉・魚" }, { name: "霜降り白菜", qty: 0.2, unit: "玉", aisle: "青果" }, { name: "香り春菊", qty: 0.3, unit: "束", aisle: "青果" }, { name: "無調整豆乳", qty: 150, unit: "ml", aisle: "日配・乳製品" }],
      seasonings: [{ name: "白だし", qtyText: "大さじ2" }],
      steps: ["白菜の芯から白だしで煮る", "真鱈と豆乳を加え弱火で煮る", "春菊とゆず皮をのせて完成"]
    },
    { id: "rec-3", title: "牡蠣とほうれん草の鉄分グラタン", dishType: "main", dishLabel: "主菜", style: "west", mealFit: ["lunch", "dinner"], timeMin: 20, keepDays: 2,
      shunIds: ["kaki", "horenso"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 380, p: 22, f: 18, c: 30, saltG: 1.7, vitD: 30, vitC: 26, iron: 55, fiber: 22, calc: 42,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冬牡蠣（加熱用）", qty: 80, unit: "g", aisle: "肉・魚" }, { name: "ちぢみほうれん草", qty: 0.3, unit: "束", aisle: "青果" }, { name: "ピザ用チーズ", qty: 30, unit: "g", aisle: "日配・乳製品" }],
      seasonings: [{ name: "製菓用米粉", qtyText: "大さじ1" }, { name: "無塩バター", qtyText: "10g" }],
      steps: ["牡蠣をソテーしほうれん草と米粉ホワイトソースを絡める", "チーズをのせてトースターで焼く"]
    },
    { id: "rec-4", title: "規格外みかんの皮ごと甘酢チキン", dishType: "main", dishLabel: "主菜", style: "any", mealFit: ["lunch", "dinner"], timeMin: 18, keepDays: 3,
      shunIds: ["mikan", "broccoli"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "ひらかた太陽農園", isOfficial: true,
      kcal: 390, p: 29, f: 17, c: 28, saltG: 1.6, vitD: 12, vitC: 55, iron: 20, fiber: 26, calc: 18,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "鶏もも肉", qty: 150, unit: "g", aisle: "肉・魚" }, { name: "完熟みかん", qty: 1, unit: "個", aisle: "青果", priority: "high" }, { name: "冬ブロッコリー", qty: 0.3, unit: "株", aisle: "青果" }],
      seasonings: [{ name: "しょうゆ", qtyText: "大さじ1" }, { name: "純米酢", qtyText: "大さじ1" }, { name: "きび砂糖", qtyText: "大さじ0.5" }],
      steps: ["鶏肉をカリッと焼き蒸しブロッコリーを添える", "みかん果汁＋薄切り皮＋醤油・酢で甘酢ダレを煮絡める"]
    },
    { id: "rec-6", title: "白菜と豚バラのゆずポン重ね蒸し（途中分岐）", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["lunch", "dinner"], timeMin: 15, keepDays: 2,
      shunIds: ["hakusai", "yuzu"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 350, p: 21, f: 22, c: 15, saltG: 1.8, vitD: 10, vitC: 35, iron: 18, fiber: 26, calc: 20,
      hasBranch: true, baseGroupId: "base-hakusai-pork", branchTitle: "子ども用（白だし）⇄ 大人用（ゆず胡椒ポン酢）",
      sharedSteps: ["白菜と豚バラを交互に重ねて5cm幅に切る", "鍋に敷き詰めて酒大さじ2で12分蒸し煮にする"],
      branchPoint: "【ここで半分取り分け！】子ども用は優しい白だし、大人用はゆず胡椒＋ポン酢でピリ辛仕上げ！",
      steps: ["各自のタレをかけていただく"], arrangeLinks: [],
      ingredients: [{ name: "霜降り白菜", qty: 0.2, unit: "玉", aisle: "青果" }, { name: "豚バラ薄切り", qty: 120, unit: "g", aisle: "肉・魚" }, { name: "冬至ゆず", qty: 0.3, unit: "個", aisle: "青果" }],
      seasonings: [{ name: "無添加ポン酢", qtyText: "大さじ2" }, { name: "料理酒", qtyText: "大さじ2" }]
    },
    { id: "rec-7", title: "鮭とブロッコリーのビタミンDクリーム煮", dishType: "main", dishLabel: "主菜", style: "west", mealFit: ["lunch", "dinner"], timeMin: 18, keepDays: 2,
      shunIds: ["broccoli", "horenso"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 370, p: 28, f: 16, c: 24, saltG: 1.5, vitD: 85, vitC: 48, iron: 26, fiber: 24, calc: 35,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "生鮭切り身", qty: 1, unit: "切れ", aisle: "肉・魚" }, { name: "冬ブロッコリー", qty: 0.3, unit: "株", aisle: "青果" }, { name: "無調整豆乳", qty: 120, unit: "ml", aisle: "日配・乳製品" }],
      seasonings: [{ name: "無添加コンソメ", qtyText: "小さじ1" }],
      steps: ["鮭とブロッコリーをソテーし豆乳とコンソメで8分煮込む"]
    },
    { id: "rec-m-morning-salmon", title: "塩鮭とふわふわだし巻き卵（朝定番）", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["breakfast", "lunch"], timeMin: 10, keepDays: 2,
      shunIds: [], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 245, p: 24, f: 13, c: 4, saltG: 1.4, vitD: 70, vitC: 5, iron: 20, fiber: 2, calc: 14,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "甘塩鮭", qty: 1, unit: "切れ", aisle: "肉・魚" }, { name: "卵", qty: 1, unit: "個", aisle: "日配・乳製品" }],
      seasonings: [{ name: "無添加だしパック", qtyText: "少々" }],
      steps: ["鮭をグリルで7分焼き、卵1個でミニだし巻きを焼くだけ"]
    },
    { id: "rec-m-morning-egg", title: "ほうれん草とチーズの巣ごもり卵", dishType: "main", dishLabel: "主菜", style: "west", mealFit: ["breakfast", "lunch"], timeMin: 7, keepDays: 1,
      shunIds: ["horenso"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 220, p: 15, f: 15, c: 5, saltG: 0.9, vitD: 25, vitC: 24, iron: 30, fiber: 14, calc: 26,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "卵", qty: 2, unit: "個", aisle: "日配・乳製品" }, { name: "ちぢみほうれん草", qty: 0.25, unit: "束", aisle: "青果" }, { name: "ピザ用チーズ", qty: 15, unit: "g", aisle: "日配・乳製品" }],
      seasonings: [{ name: "オリーブ油", qtyText: "小さじ1" }],
      steps: ["フライパンでほうれん草を炒めてくぼみに卵とチーズを落とし蓋して3分"]
    },
    { id: "rec-side-1", title: "規格外みかん＆白菜の塩麹コールスロー", dishType: "side", dishLabel: "副菜", style: "any", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 10, keepDays: 3,
      shunIds: ["mikan", "hakusai"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 95, p: 2, f: 5, c: 12, saltG: 0.7, vitD: 0, vitC: 42, iron: 10, fiber: 22, calc: 14,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "完熟みかん", qty: 1, unit: "個", aisle: "青果", priority: "high" }, { name: "霜降り白菜", qty: 0.1, unit: "玉", aisle: "青果" }],
      seasonings: [{ name: "塩麹", qtyText: "小さじ2" }, { name: "オリーブ油", qtyText: "小さじ2" }],
      steps: ["白菜を千切りにして塩麹を揉み込み、白いワタごとみかんとオリーブ油で和える"]
    },
    { id: "rec-side-2", title: "ちぢみほうれん草のごまおひたし", dishType: "side", dishLabel: "副菜", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 6, keepDays: 3,
      shunIds: ["horenso"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 68, p: 4, f: 3, c: 5, saltG: 0.6, vitD: 0, vitC: 35, iron: 36, fiber: 20, calc: 18,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "ちぢみほうれん草", qty: 0.3, unit: "束", aisle: "青果" }],
      seasonings: [{ name: "しょうゆ", qtyText: "小さじ1" }, { name: "白ごま", qtyText: "小さじ2" }],
      steps: ["ほうれん草を30秒サッと茹でて冷水にとり、醤油とすりごまで和える"]
    },
    { id: "rec-side-3", title: "新れんこんのシャキシャキきんぴら", dishType: "side", dishLabel: "副菜", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 10, keepDays: 4,
      shunIds: ["renkon"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 110, p: 2, f: 4, c: 17, saltG: 0.8, vitD: 0, vitC: 30, iron: 12, fiber: 24, calc: 10,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "新れんこん", qty: 80, unit: "g", aisle: "青果" }],
      seasonings: [{ name: "純正ごま油", qtyText: "小さじ1" }, { name: "しょうゆ", qtyText: "小さじ1.5" }, { name: "本みりん", qtyText: "小さじ1.5" }],
      steps: ["薄切りれんこんをごま油で炒め、醤油・みりんを照りよく絡める"]
    },
    { id: "rec-side-4", title: "ブロッコリーとゆで卵の塩麹サラダ", dishType: "side", dishLabel: "副菜", style: "west", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 8, keepDays: 2,
      shunIds: ["broccoli"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 125, p: 9, f: 7, c: 6, saltG: 0.6, vitD: 15, vitC: 58, iron: 18, fiber: 22, calc: 14,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冬ブロッコリー", qty: 0.25, unit: "株", aisle: "青果" }, { name: "卵", qty: 0.5, unit: "個", aisle: "日配・乳製品" }],
      seasonings: [{ name: "塩麹", qtyText: "小さじ1" }, { name: "オリーブ油", qtyText: "小さじ1" }],
      steps: ["2分蒸しブロッコリーとゆで卵を塩麹＋オリーブ油で和える"]
    },
    { id: "rec-soup-1", title: "冬大根と油揚げの定番みそ汁", dishType: "soup", dishLabel: "みそ汁・汁物", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 8, keepDays: 2,
      shunIds: ["daikon"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 78, p: 5, f: 3, c: 8, saltG: 1.2, vitD: 0, vitC: 12, iron: 14, fiber: 15, calc: 16,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冬大根", qty: 0.1, unit: "本", aisle: "青果" }, { name: "油揚げ", qty: 0.5, unit: "枚", aisle: "日配・乳製品" }],
      seasonings: [{ name: "無添加だしパック", qtyText: "1袋" }, { name: "熟成合わせみそ", qtyText: "大さじ1" }],
      steps: ["だし汁でいちょう切り大根と油揚げを5分煮て、火を止め味噌を溶く"]
    },
    { id: "rec-base-b", title: "鶏と冬大根の塩麹生姜スープ", dishType: "soup", dishLabel: "みそ汁・汁物", style: "any", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 10, keepDays: 2,
      shunIds: ["daikon"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 145, p: 13, f: 5, c: 11, saltG: 1.1, vitD: 10, vitC: 20, iron: 14, fiber: 18, calc: 12,
      hasBranch: true, baseGroupId: "base-daikon-chicken", branchTitle: "主菜の共通ベースから5分で完成！",
      sharedSteps: ["大根1/2本と鶏もも肉を無添加だしで10分煮た共通ベースを使用"],
      branchPoint: "取り分けたベースに塩麹と生姜を足すだけで翌日の汁物が完成！",
      steps: ["塩麹大さじ1・おろし生姜小さじ1・刻みネギを加えて一煮立ち"], arrangeLinks: ["rec-base-a"],
      ingredients: [{ name: "冬大根", qty: 0.15, unit: "本", aisle: "青果" }, { name: "鶏もも肉", qty: 60, unit: "g", aisle: "肉・魚" }, { name: "長ねぎ", qty: 0.25, unit: "本", aisle: "青果" }],
      seasonings: [{ name: "塩麹", qtyText: "大さじ1" }, { name: "無添加だしパック", qtyText: "1袋" }]
    },
    { id: "rec-5", title: "新れんこんと豚のすりおろし保温とろみ汁", dishType: "soup", dishLabel: "みそ汁・汁物", style: "jp", mealFit: ["lunch", "dinner"], timeMin: 15, keepDays: 2,
      shunIds: ["renkon", "daikon"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 195, p: 11, f: 9, c: 16, saltG: 1.3, vitD: 8, vitC: 28, iron: 16, fiber: 26, calc: 14,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "豚バラ薄切り", qty: 50, unit: "g", aisle: "肉・魚" }, { name: "新れんこん", qty: 70, unit: "g", aisle: "青果" }],
      seasonings: [{ name: "熟成合わせみそ", qtyText: "大さじ1" }, { name: "無添加だしパック", qtyText: "1袋" }],
      steps: ["豚と薄切りれんこんを煮て味噌を溶き、最後にすりおろしれんこんでとろみ保温"]
    },
    { id: "rec-soup-tomato", title: "完熟トマトと豆腐の洋風コンソメみそ汁", dishType: "soup", dishLabel: "みそ汁・汁物", style: "west", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 8, keepDays: 1,
      shunIds: ["tomato"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 92, p: 6, f: 4, c: 9, saltG: 1.1, vitD: 0, vitC: 22, iron: 16, fiber: 16, calc: 18,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "完熟トマト", qty: 1, unit: "個", aisle: "青果" }, { name: "木綿豆腐", qty: 0.25, unit: "丁", aisle: "日配・乳製品" }],
      seasonings: [{ name: "熟成合わせみそ", qtyText: "大さじ0.8" }, { name: "オリーブ油", qtyText: "小さじ0.5" }],
      steps: ["だし汁でトマトと豆腐を3分煮て味噌を溶きオリーブ油を数滴"]
    },
    { id: "stp-rice", title: "ほかほか白米（茶碗1杯 150g）", dishType: "staple", dishLabel: "ご飯・主食", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 0, keepDays: 2,
      shunIds: [], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 234, p: 3.8, f: 0.5, c: 55.6, saltG: 0, vitD: 0, vitC: 0, iron: 4, fiber: 6, calc: 2,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "お米（白米）", qty: 65, unit: "g", aisle: "その他", priority: "high" }], seasonings: [],
      steps: ["炊きたてまたは冷凍ストックを温めていただく"]
    },
    { id: "stp-zakkoku", title: "十六雑穀ごはん（150g・食物繊維UP）", dishType: "staple", dishLabel: "ご飯・主食", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 0, keepDays: 2,
      shunIds: [], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 242, p: 5.2, f: 1.2, c: 53.5, saltG: 0, vitD: 0, vitC: 0, iron: 14, fiber: 18, calc: 8,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "お米（白米）", qty: 55, unit: "g", aisle: "その他", priority: "high" }, { name: "国産雑穀ブレンド", qty: 10, unit: "g", aisle: "その他", priority: "high" }], seasonings: [],
      steps: ["白米に雑穀を混ぜて通常炊飯するだけ"]
    },
    { id: "stp-toast", title: "全粒粉トースト（6枚切 1枚）", dishType: "staple", dishLabel: "ご飯・主食", style: "west", mealFit: ["breakfast", "lunch"], timeMin: 3, keepDays: 3,
      shunIds: [], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 165, p: 6.2, f: 2.8, c: 29.0, saltG: 0.7, vitD: 0, vitC: 0, iron: 12, fiber: 16, calc: 6,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "全粒粉食パン", qty: 1, unit: "枚", aisle: "その他" }], seasonings: [],
      steps: ["トースターでこんがり焼く"]
    },
    { id: "stp-udon", title: "温かいうどん（1玉・消化◎）", dishType: "staple", dishLabel: "ご飯・主食", style: "jp", mealFit: ["lunch", "dinner"], timeMin: 5, keepDays: 1,
      shunIds: [], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 240, p: 6.5, f: 0.8, c: 51.0, saltG: 0.6, vitD: 0, vitC: 0, iron: 6, fiber: 8, calc: 4,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冷凍さぬきうどん", qty: 1, unit: "玉", aisle: "その他" }], seasonings: [],
      steps: ["レンジまたは熱湯で解凍し、鍋の〆や汁物と合わせる"]
    },
    { id: "rec-prep-1", title: "捨てない大根の葉とじゃこのふりかけ", dishType: "prep", dishLabel: "作り置き", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 8, keepDays: 5,
      shunIds: ["daikon"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 55, p: 4, f: 3, c: 4, saltG: 0.5, vitD: 22, vitC: 25, iron: 20, fiber: 14, calc: 35,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冬大根の葉", qty: 0.3, unit: "本分", aisle: "青果" }, { name: "ちりめんじゃこ", qty: 15, unit: "g", aisle: "肉・魚", priority: "high" }],
      seasonings: [{ name: "純正ごま油", qtyText: "小さじ1" }, { name: "白ごま", qtyText: "小さじ1" }],
      steps: ["刻んだ大根の葉をごま油で炒め、じゃこ・白ごま・醤油で炒り上げる"]
    },
    { id: "rec-prep-2", title: "そのまま完熟みかん（VitC補給）", dishType: "prep", dishLabel: "作り置き", style: "any", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 1, keepDays: 7,
      shunIds: ["mikan"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 45, p: 0.7, f: 0.1, c: 11.5, saltG: 0, vitD: 0, vitC: 35, iron: 2, fiber: 14, calc: 4,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "完熟みかん", qty: 1, unit: "個", aisle: "青果", priority: "high" }], seasonings: [],
      steps: ["白い筋ごと美味しく食べて食物繊維＆ビタミンCチャージ"]
    },
    { id: "rec-prep-3", title: "はちみつゆず＆無糖ヨーグルト", dishType: "prep", dishLabel: "作り置き", style: "west", mealFit: ["breakfast", "lunch"], timeMin: 2, keepDays: 3,
      shunIds: ["yuzu"], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", author: "EN•joy公式", isOfficial: true,
      kcal: 95, p: 4.5, f: 3.0, c: 12.0, saltG: 0.1, vitD: 0, vitC: 20, iron: 2, fiber: 4, calc: 26,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "無糖ヨーグルト", qty: 100, unit: "g", aisle: "日配・乳製品" }, { name: "冬至ゆず", qty: 0.2, unit: "個", aisle: "青果" }],
      seasonings: [{ name: "国産純粋はちみつ", qtyText: "小さじ1" }],
      steps: ["無糖ヨーグルトにゆず皮とはちみつをかけるだけ"]
    }
  ];


  const SEASON_V26_EXTRA_RECIPES = [
    {
      id: "rec-karaage-base", parentDishId: "dish-karaage", parentTitle: "基本のからあげ",
      variantLabel: "👑 王道・醤油にんにく", isOfficial: true, author: "EN•joyシェフAI",
      title: "基本のからあげ（王道・醤油にんにく）", dishType: "main", dishLabel: "主菜",
      style: "jp", mealFit: ["lunch", "dinner"], timeMin: 18, keepDays: 3,
      shunIds: [], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", photoType: "real",
      kcal: 420, p: 28, f: 24, c: 22, saltG: 1.9, vitD: 8, vitC: 6, iron: 14, fiber: 4, calc: 8,
      hasBranch: false, baseGroupId: "", branchTitle: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      cookMethods: ["fry"], shapes: ["bite"],
      ingredients: [{ name: "鶏もも肉", qty: 180, unit: "g", aisle: "肉・魚", safety: "heat_core" }],
      seasonings: [
        { name: "しょうゆ", qtyText: "大さじ1", role: "taste", brandNote: "丸大豆しょうゆだと香りが段違い" },
        { name: "料理酒", qtyText: "大さじ1", role: "taste" },
        { name: "おろしにんにく・生姜", qtyText: "各小さじ0.5", role: "taste" },
        { name: "片栗粉", qtyText: "大さじ2", role: "structure" },
        { name: "揚げ油", qtyText: "適量", role: "structure" }
      ],
      blocks: [
        { type: "prep", label: "ひと口大に切る", text: "鶏もも肉をひと口大（約30g）に切る", timerSec: 0 },
        { type: "season", label: "下味揉み込み", text: "ポリ袋に醤油・酒・にんにく生姜を入れ揉み込み10分置く", timerSec: 600 },
        { type: "prep", label: "衣づけ", text: "片栗粉を全体に薄くまぶす", timerSec: 0 },
        { type: "cook", label: "揚げる（170℃）", text: "170℃の油で4分揚げ、最後30秒だけ強火でカリッと仕上げる", timerSec: 270 }
      ],
      steps: ["鶏もも肉をひと口大に切る", "醤油・酒・にんにく生姜を揉み込み10分置く", "片栗粉をまぶし170℃で4分30秒揚げる"]
    },
    {
      id: "rec-karaage-shiokoji", parentDishId: "dish-karaage", parentTitle: "基本のからあげ",
      variantLabel: "⚡ ポリ袋×塩麹（洗い物ゼロ）", isOfficial: false, author: "ひらかた太陽農園",
      title: "ポリ袋で洗い物ゼロ！塩麹やわらかからあげ", dishType: "main", dishLabel: "主菜",
      style: "jp", mealFit: ["lunch", "dinner"], timeMin: 15, keepDays: 3,
      shunIds: [], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", photoType: "real",
      kcal: 385, p: 29, f: 20, c: 20, saltG: 1.5, vitD: 8, vitC: 6, iron: 14, fiber: 4, calc: 8,
      hasBranch: true, baseGroupId: "br-karaage-koji", branchTitle: "子ども用（そのまま）⇄ 大人用（黒胡椒＆ゆず皮）",
      sharedSteps: ["ポリ袋で鶏肉と塩麹を揉み込み、片栗粉を袋のまま振る"],
      branchPoint: "【揚げ上がり後】大人用だけ粗挽き黒胡椒＋冬至ゆず皮をパラリ！",
      arrangeLinks: [], cookMethods: ["fry", "bake"], shapes: ["bite"],
      ingredients: [{ name: "鶏もも肉", qty: 180, unit: "g", aisle: "肉・魚", safety: "heat_core" }],
      seasonings: [
        { name: "塩麹", qtyText: "大さじ1", role: "taste", brandNote: "生塩麹だと驚くほど柔らかく仕上がる！" },
        { name: "片栗粉", qtyText: "大さじ2", role: "structure" },
        { name: "米油（揚げ焼き用）", qtyText: "大さじ3", role: "structure" }
      ],
      blocks: [
        { type: "prep", label: "キッチンバサミで切る", text: "ポリ袋の上からキッチンバサミで鶏肉をひと口大に切る（まな板不要）", timerSec: 0 },
        { type: "season", label: "塩麹揉み込み", text: "塩麹を加えて10回揉み、5分置く", timerSec: 300 },
        { type: "cook", label: "揚げ焼き（中火）", text: "フライパンに米油大さじ3を熱し、片面3分ずつ揚げ焼き", timerSec: 360 },
        { type: "branch", label: "途中分岐", text: "子ども用を取り分け、大人用には黒胡椒＆ゆず皮を振る", timerSec: 0 }
      ],
      steps: ["キッチンバサミで鶏肉を切る", "ポリ袋で塩麹を揉み込み5分置く", "米油大さじ3で片面3分ずつ揚げ焼き"]
    },
    {
      id: "rec-karaage-komeko", parentDishId: "dish-karaage", parentTitle: "基本のからあげ",
      variantLabel: "🌾 米粉ザクザク（グルテンフリー）", isOfficial: false, author: "寝屋川キッチン",
      title: "冷めてもザクザク！米粉の油淋鶏風からあげ", dishType: "main", dishLabel: "主菜",
      style: "any", mealFit: ["lunch", "dinner"], timeMin: 18, keepDays: 3,
      shunIds: [], img: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E", photoType: "real",
      kcal: 395, p: 27, f: 21, c: 24, saltG: 2.2, vitD: 8, vitC: 10, iron: 14, fiber: 6, calc: 10,
      hasBranch: false, baseGroupId: "", branchTitle: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      cookMethods: ["fry"], shapes: ["bite"],
      ingredients: [{ name: "鶏もも肉", qty: 180, unit: "g", aisle: "肉・魚", safety: "heat_core" }, { name: "長ねぎ", qty: 0.25, unit: "本", aisle: "青果" }],
      seasonings: [
        { name: "しょうゆ", qtyText: "大さじ1.2", role: "taste" },
        { name: "純米酢", qtyText: "大さじ1", role: "taste" },
        { name: "きび砂糖", qtyText: "小さじ1", role: "taste" },
        { name: "製菓用米粉", qtyText: "大さじ2.5", role: "structure" }
      ],
      blocks: [
        { type: "prep", label: "切る・ねぎみじん", text: "鶏肉はひと口大、長ねぎはみじん切りにする", timerSec: 0 },
        { type: "cook", label: "米粉で揚げる", text: "米粉をまぶして170℃で4分ザクザクに揚げる", timerSec: 240 },
        { type: "season", label: "ねぎ甘酢ダレ", text: "醤油・酢・砂糖・みじんねぎを混ぜて熱々にかける", timerSec: 0 }
      ],
      steps: ["鶏肉を切り、長ねぎをみじん切り", "米粉をまぶして4分揚げる", "ねぎ甘酢ダレをかけて完成"]
    }
  ];

  const SEASON_PHOTO_REQUESTS_SEED = [
    {
      id: "preq-1",
      title: "大根と豚バラのめんつゆバター炒め、家族が秒で完食した！",
      memo: "冬大根1/4本を薄切りにして豚バラと炒めて、めんつゆとバター少し入れたら最高だった。分量計ってないけど誰かレシピにして〜！",
      photoUrl: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      author: "枚方ママ（写真ポイ投げ）",
      area: "大阪府枚方市",
      createdAt: "2026-12-04",
      status: "open",
      selfMadeConfirmed: true,
      drafts: [
        {
          id: "dr-1",
          author: "料理特定班・タカシ",
          title: "冬大根と豚バラのコク旨めんつゆバター炒め",
          dishType: "main",
          timeMin: 12,
          kcal: 360,
          saltG: 1.8,
          ingredients: [
            { name: "冬大根", qty: 0.25, unit: "本", aisle: "青果" },
            { name: "豚バラ薄切り", qty: 150, unit: "g", aisle: "肉・魚" }
          ],
          seasonings: [
            { name: "めんつゆ(3倍濃縮)", qtyText: "大さじ1.5", role: "taste" },
            { name: "有塩バター", qtyText: "10g", role: "taste" }
          ],
          blocks: [
            { type: "prep", label: "薄いいちょう切り", text: "大根は3mmの薄いいちょう切り、豚バラは4cm幅に切る", timerSec: 0 },
            { type: "cook", label: "中火で炒める", text: "フライパンで豚バラを炒め、大根を加えて蓋をして4分蒸し焼き", timerSec: 240 },
            { type: "season", label: "めんつゆ＆バター", text: "めんつゆ大1.5とバター10gを絡めて強火で30秒照りを出す", timerSec: 30 }
          ],
          note: "大根を3mm薄切りにすると下茹でなしで4分でトロッと仕上がります！",
          createdAt: "2026-12-05"
        }
      ]
    },
    {
      id: "preq-2",
      title: "規格外みかんを丸ごとトースターで焼いたらスイーツになった",
      memo: "皮ごとトースターで少し焦げ目つくまで焼いて、シナモンとはちみつ少し垂らしただけ！",
      photoUrl: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      author: "交野ベジ好き",
      area: "大阪府交野市",
      createdAt: "2026-12-05",
      status: "open",
      selfMadeConfirmed: true,
      drafts: []
    }
  ];

  const SEASON_RECIPE_REPORTS_SEED = [
    { id: "rep-1", recipeId: "rec-karaage-base", accuracy: "perfect", effort: "normal", repeat: "again", memo: "最後30秒の強火で本当にカリカリ！", author: "寝屋川パパ", createdAt: "2026-12-02" },
    { id: "rep-2", recipeId: "rec-karaage-shiokoji", accuracy: "perfect", effort: "easy", repeat: "again", memo: "ポリ袋だけで洗い物ゼロが神。子どもも爆食い！", author: "枚方ママ", createdAt: "2026-12-03" },
    { id: "rep-3", recipeId: "rec-karaage-shiokoji", accuracy: "perfect", effort: "easy", repeat: "again", memo: "冷めても柔らかくてお弁当に最強でした", author: "北河内OL", createdAt: "2026-12-04" },
    { id: "rep-4", recipeId: "rec-1", accuracy: "perfect", effort: "normal", repeat: "again", memo: "余熱保温15分で大根しみしみ！", author: "京都グルメ", createdAt: "2026-12-01" },
    { id: "rep-5", recipeId: "rec-6", accuracy: "thin", effort: "easy", repeat: "again", memo: "少し薄味に感じたので大人用はポン酢多めが◎", author: "濃いめ派ケンジ", createdAt: "2026-12-03" }
  ];

  function buildWantedTopicsForMonth(currentMonth, seasonalItems) {
    const targetMonth = ((Number(currentMonth || 12) + 1) % 12) + 1;
    const pool = (seasonalItems || [])
      .filter((s) => Array.isArray(s.months) && s.months.includes(targetMonth))
      .sort((a, b) => Number(b.wastePct || 0) - Number(a.wastePct || 0))
      .slice(0, 3);
    const angles = [
      "10分で使い切る！規格外レスキューおかず",
      "子どもも完食！途中分岐アレンジ",
      "フライパン1つ・洗い物最小メイン"
    ];
    return pool.map((s, idx) => ({
      id: `wanted-${targetMonth}-${s.id}`,
      targetMonth,
      shunId: s.id,
      shunName: s.name,
      wastePct: Number(s.wastePct || 12),
      img: s.img,
      theme: `${s.name}：${angles[idx % angles.length]}`,
      reward: "👑 公式採用で本番月の旬カルテにクレジット掲載！"
    }));
  }


  const LOCAL_FAMILY_PROFILE_KEY = "enjoy_season_local_profile_v27";

  // 厚労省「日本人の食事摂取基準」ベースの年代・性別別目安（成長期のCa・鉄・塩分上限を厳密保持）
  const SEASON_DRI_STANDARDS = Object.freeze({
    infant:    { id: "infant",    label: "幼児（3〜5歳）",       kcal: 1300, p_g: 25, saltMax_g: 3.5, vitD_ug: 3.5, vitC_mg: 50,  iron_mg: 5.5,  calc_mg: 600,  fiber_g: 8,  isMinor: true,  isGrowth: true },
    elem_low:  { id: "elem_low",  label: "小学低学年（6〜8歳）", kcal: 1600, p_g: 35, saltMax_g: 4.5, vitD_ug: 5.0, vitC_mg: 65,  iron_mg: 6.5,  calc_mg: 650,  fiber_g: 11, isMinor: true,  isGrowth: true },
    elem_high: { id: "elem_high", label: "小学高学年（9〜11歳）",kcal: 2100, p_g: 50, saltMax_g: 5.5, vitD_ug: 6.5, vitC_mg: 80,  iron_mg: 9.0,  calc_mg: 750,  fiber_g: 13, isMinor: true,  isGrowth: true },
    jr_m:      { id: "jr_m",      label: "中学生・男（12〜14歳）",kcal: 2600, p_g: 65, saltMax_g: 6.5, vitD_ug: 8.0, vitC_mg: 95,  iron_mg: 10.0, calc_mg: 1000, fiber_g: 17, isMinor: true,  isGrowth: true },
    jr_f:      { id: "jr_f",      label: "中学生・女（12〜14歳）",kcal: 2400, p_g: 55, saltMax_g: 6.0, vitD_ug: 8.0, vitC_mg: 95,  iron_mg: 12.0, calc_mg: 800,  fiber_g: 16, isMinor: true,  isGrowth: true },
    hs_m:      { id: "hs_m",      label: "高校生・男（15〜17歳）",kcal: 2800, p_g: 65, saltMax_g: 7.5, vitD_ug: 9.0, vitC_mg: 100, iron_mg: 10.0, calc_mg: 800,  fiber_g: 19, isMinor: true,  isGrowth: true },
    hs_f:      { id: "hs_f",      label: "高校生・女（15〜17歳）",kcal: 2300, p_g: 55, saltMax_g: 6.5, vitD_ug: 8.5, vitC_mg: 100, iron_mg: 10.5, calc_mg: 650,  fiber_g: 18, isMinor: true,  isGrowth: true },
    adult_m:   { id: "adult_m",   label: "成人・男",             kcal: 2250, p_g: 65, saltMax_g: 7.5, vitD_ug: 8.5, vitC_mg: 100, iron_mg: 7.5,  calc_mg: 750,  fiber_g: 21, isMinor: false, isGrowth: false },
    adult_f:   { id: "adult_f",   label: "成人・女",             kcal: 1850, p_g: 50, saltMax_g: 6.5, vitD_ug: 8.5, vitC_mg: 100, iron_mg: 10.5, calc_mg: 650,  fiber_g: 18, isMinor: false, isGrowth: false },
    senior:    { id: "senior",    label: "シニア（65歳〜）",     kcal: 1750, p_g: 60, saltMax_g: 6.5, vitD_ug: 8.5, vitC_mg: 100, iron_mg: 7.0,  calc_mg: 700,  fiber_g: 19, isMinor: false, isGrowth: false }
  });

  const DEFAULT_SEASON_FAMILY_PROFILE = Object.freeze({
    servings: 2.0,
    goalPreset: "standard",
    kcalGoal: 1850,
    cookStyle: "variety",
    allergens: [],
    ngIngredients: [],
    stapleItems: ["牛乳", "卵", "納豆", "食パン", "バナナ"],
    members: [],
    portionOverrides: null,
    localPrefWeights: {}
  });

  function _cleanLocalStr(v, maxLen) {
    return String(v || "").replace(/[<>]/g, "").trim().slice(0, maxLen || 32);
  }

  function sanitizeLocalMember(m, idx) {
    const ageGroup = SEASON_DRI_STANDARDS[m?.ageGroup] ? m.ageGroup : "adult_f";
    const dri = SEASON_DRI_STANDARDS[ageGroup];
    let goal = ["growth", "muscle", "maintain", "diet"].includes(m?.goal) ? m.goal : (dri.isGrowth ? "growth" : "maintain");
    // 成長期安全ガード：18歳未満は減量モードを強制ブロック
    if (dri.isMinor && goal === "diet") goal = "growth";
    const activity = ["low", "normal", "high"].includes(m?.activity) ? m.activity : "normal";
    const hRaw = Number(m?.heightCm || 0);
    const wRaw = Number(m?.weightKg || 0);
    const heightCm = hRaw >= 70 && hRaw <= 220 ? Math.round(hRaw) : 0;
    const weightKg = wRaw >= 10 && wRaw <= 180 ? Math.round(wRaw * 10) / 10 : 0;
    const likes = Array.isArray(m?.likes)
      ? m.likes.map((x) => _cleanLocalStr(x, 20)).filter(Boolean).slice(0, 12)
      : [];
    const dislikes = Array.isArray(m?.dislikes)
      ? m.dislikes.map((x) => _cleanLocalStr(x, 20)).filter(Boolean).slice(0, 12)
      : [];
    return {
      id: _cleanLocalStr(m?.id || `mem-${idx + 1}`, 32),
      label: _cleanLocalStr(m?.label || dri.label, 24) || dri.label,
      ageGroup,
      activity,
      goal,
      heightCm,
      weightKg,
      likes,
      dislikes
    };
  }

  function computeMemberDri(member) {
    const clean = sanitizeLocalMember(member || {}, 0);
    const base = SEASON_DRI_STANDARDS[clean.ageGroup] || SEASON_DRI_STANDARDS.adult_f;
    const actMult = clean.activity === "high" ? 1.12 : clean.activity === "low" ? 0.92 : 1.0;
    let goalMult = 1.0;
    if (clean.goal === "growth" || clean.goal === "muscle") goalMult = 1.07;
    else if (clean.goal === "diet" && !base.isMinor) goalMult = 0.88;

    let bodyAdj = 1.0;
    if (!base.isMinor && clean.heightCm > 0 && clean.weightKg > 0) {
      const refW = ((clean.heightCm / 100) ** 2) * 22;
      bodyAdj = Math.max(0.88, Math.min(1.15, clean.weightKg / Math.max(35, refW)));
    }
    const rawKcal = Math.round((base.kcal * actMult * goalMult * bodyAdj) / 10) * 10;
    // 18歳未満は基準の90%未満に落とさない安全ガード
    const minSafeKcal = base.isMinor ? Math.round(base.kcal * 0.9) : 1200;
    const targetKcal = Math.max(minSafeKcal, Math.min(3400, rawKcal));
    const targetP = Math.round(base.p_g * (clean.goal === "muscle" || clean.goal === "growth" ? 1.1 : 1.0));

    return {
      ...base,
      memberId: clean.id,
      memberLabel: clean.label,
      goal: clean.goal,
      targetKcal,
      targetP,
      targetSaltMax: base.saltMax_g,
      targetCalc: base.calc_mg,
      targetIron: base.iron_mg,
      targetVitD: base.vitD_ug,
      targetVitC: base.vitC_mg,
      targetFiber: base.fiber_g
    };
  }

  function computeAidLevel(profile) {
    const fp = profile || {};
    const members = Array.isArray(fp.members) ? fp.members : [];
    const weights = fp.localPrefWeights && typeof fp.localPrefWeights === "object" ? fp.localPrefWeights : {};
    let score = 20; // ゼロ入力でも標準動作（Lv.1）

    if (members.length > 0) score += 25;
    if (members.some((m) => m.heightCm > 0 || m.weightKg > 0)) score += 15;
    if (members.some((m) => (m.likes || []).length > 0 || (m.dislikes || []).length > 0)) score += 15;
    if ((fp.allergens || []).length > 0 || (fp.ngIngredients || []).length > 0) score += 10;
    if (fp.cookStyle && fp.cookStyle !== "variety") score += 5;
    const learnedCnt = Object.keys(weights).length;
    score += Math.min(15, learnedCnt * 3); // 行動ログ学習でも自動でエイド上昇

    score = Math.min(100, score);
    if (score >= 75) {
      return { level: 3, score, label: "Lv.3 MAXフル適応", nextHint: "家族別盛り付け・成長期DRI・好み学習がフル稼働中！" };
    }
    if (score >= 45) {
      return { level: 2, score, label: "Lv.2 家族カスタム", nextHint: "身長体重や好き嫌いを足すとLv.3 MAXへ進化します" };
    }
    return { level: 1, score, label: "Lv.1 ゼロ入力標準", nextHint: "家族年代を1人入れるだけで成長期DRI・盛り付け提案が解放！" };
  }

  // 塩分罠を防ぐ家族別盛り付け比率＆火不使用10秒ちょい足し算出
  function computeFamilyServingPlan(members, baseDayNut) {
    const list = Array.isArray(members) && members.length ? members : [];
    const baseKcal = Math.max(900, Number(baseDayNut?.kcal || 1750));
    const baseCalcMg = Number(baseDayNut?.calcMg ?? ((Number(baseDayNut?.calc || 55) / 100) * 650));
    const baseIronMg = Number(baseDayNut?.ironMg ?? ((Number(baseDayNut?.iron || 55) / 100) * 7.5));
    const baseP = Number(baseDayNut?.p || 55);

    const plans = list.map((m) => {
      const dri = computeMemberDri(m);
      const ratio = dri.targetKcal / baseKcal;
      const minM = dri.isMinor ? 0.9 : 0.7;
      const stapleMult = Math.max(minM, Math.min(1.6, Math.round(ratio * 10) / 10));
      const mainMult = Math.max(minM, Math.min(1.4, Math.round((1 + (ratio - 1) * 0.7) * 10) / 10));
      // 汁物・濃い味タレは全員1.0倍固定（大盛り塩分オーバーを構造遮断）
      const soupSaltMult = 1.0;

      const addons = [];
      if (dri.targetCalc - baseCalcMg * mainMult >= 150) {
        addons.push({ label: "🥛 牛乳200ml（Ca+220mg）", key: "milk" });
      }
      if (dri.targetIron - baseIronMg * mainMult >= 2.2) {
        addons.push({ label: "🫘 納豆1パック（鉄+1.7mg・P+8g）", key: "natto" });
      }
      if (dri.targetP - baseP * mainMult >= 8 || (dri.isGrowth && ratio >= 1.25)) {
        addons.push({ label: "🥚 ゆで卵1個（P+6.7g・無塩）", key: "egg" });
      }
      if (dri.isGrowth && addons.length < 2) {
        addons.push({ label: "🐟 ちりめんじゃこ大1（Ca+52mg・VitD）", key: "jako" });
      }

      return {
        memberId: dri.memberId,
        label: dri.memberLabel,
        ageLabel: dri.label,
        isGrowth: dri.isGrowth,
        targetKcal: dri.targetKcal,
        targetCalc: dri.targetCalc,
        targetIron: dri.targetIron,
        targetSaltMax: dri.targetSaltMax,
        stapleMult,
        mainMult,
        soupSaltMult,
        addons: addons.slice(0, 2)
      };
    });

    const totalMainMult = plans.reduce((s, p) => s + p.mainMult, 0);
    const recommendedServings = plans.length
      ? Math.max(0.5, Math.min(8, Math.round(totalMainMult * 2) / 2))
      : 2.0;

    return { plans, recommendedServings };
  }

  function loadLocalFamilyProfile() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_FAMILY_PROFILE_KEY) || "null");
      if (raw && typeof raw === "object") {
        const members = Array.isArray(raw.members) ? raw.members.slice(0, 8).map(sanitizeLocalMember) : [];
        const weights = {};
        if (raw.localPrefWeights && typeof raw.localPrefWeights === "object") {
          Object.entries(raw.localPrefWeights).slice(0, 80).forEach(([k, v]) => {
            const num = Number(v);
            if (!isNaN(num)) weights[_cleanLocalStr(k, 40)] = Math.max(-5, Math.min(5, Math.round(num * 10) / 10));
          });
        }
        return {
          servings: Math.max(0.5, Math.min(8, Math.round(Number(raw.servings || 2) * 2) / 2)),
          goalPreset: ["standard", "light", "active", "child"].includes(raw.goalPreset) ? raw.goalPreset : "standard",
          kcalGoal: Math.max(1000, Math.min(3500, Number(raw.kcalGoal || 1850))),
          cookStyle: ["repeat", "variety", "branch"].includes(raw.cookStyle) ? raw.cookStyle : "variety",
          allergens: Array.isArray(raw.allergens) ? raw.allergens.slice(0, 12).map((x) => _cleanLocalStr(x, 20)).filter(Boolean) : [],
          ngIngredients: Array.isArray(raw.ngIngredients) ? raw.ngIngredients.slice(0, 20).map((x) => _cleanLocalStr(x, 24)).filter(Boolean) : [],
          stapleItems: Array.isArray(raw.stapleItems) && raw.stapleItems.length
            ? raw.stapleItems.slice(0, 20).map((x) => _cleanLocalStr(x, 24)).filter(Boolean)
            : [...DEFAULT_SEASON_FAMILY_PROFILE.stapleItems],
          members,
          portionOverrides: raw.portionOverrides && typeof raw.portionOverrides === "object" ? raw.portionOverrides : null,
          localPrefWeights: weights
        };
      }
    } catch {}
    return {
      ...DEFAULT_SEASON_FAMILY_PROFILE,
      allergens: [],
      ngIngredients: [],
      stapleItems: [...DEFAULT_SEASON_FAMILY_PROFILE.stapleItems],
      members: [],
      localPrefWeights: {}
    };
  }

  function persistLocalFamilyProfile(profile) {
    const prev = loadLocalFamilyProfile();
    const members = Array.isArray(profile?.members)
      ? profile.members.slice(0, 8).map(sanitizeLocalMember)
      : prev.members;
    const rawWeights = profile?.localPrefWeights && typeof profile.localPrefWeights === "object"
      ? profile.localPrefWeights
      : prev.localPrefWeights;
    const cleanWeights = {};
    Object.entries(rawWeights || {}).slice(0, 80).forEach(([k, v]) => {
      const num = Number(v);
      if (!isNaN(num)) cleanWeights[_cleanLocalStr(k, 40)] = Math.max(-5, Math.min(5, Math.round(num * 10) / 10));
    });

    const clean = {
      servings: Math.max(0.5, Math.min(8, Math.round(Number(profile?.servings ?? prev.servings ?? 2) * 2) / 2)),
      goalPreset: ["standard", "light", "active", "child"].includes(profile?.goalPreset) ? profile.goalPreset : prev.goalPreset,
      kcalGoal: Math.max(1000, Math.min(3500, Number(profile?.kcalGoal ?? prev.kcalGoal ?? 1850))),
      cookStyle: ["repeat", "variety", "branch"].includes(profile?.cookStyle) ? profile.cookStyle : prev.cookStyle,
      allergens: Array.isArray(profile?.allergens) ? profile.allergens.slice(0, 12).map((x) => _cleanLocalStr(x, 20)).filter(Boolean) : prev.allergens,
      ngIngredients: Array.isArray(profile?.ngIngredients) ? profile.ngIngredients.slice(0, 20).map((x) => _cleanLocalStr(x, 24)).filter(Boolean) : prev.ngIngredients,
      stapleItems: Array.isArray(profile?.stapleItems) && profile.stapleItems.length
        ? profile.stapleItems.slice(0, 20).map((x) => _cleanLocalStr(x, 24)).filter(Boolean)
        : prev.stapleItems,
      members,
      portionOverrides: profile?.portionOverrides !== undefined ? profile.portionOverrides : prev.portionOverrides,
      localPrefWeights: cleanWeights
    };
    try {
      localStorage.setItem(LOCAL_FAMILY_PROFILE_KEY, JSON.stringify(clean));
    } catch {}
    return clean;
  }

  function recordLocalPreferenceSignal(tagKey, delta) {
    const key = _cleanLocalStr(tagKey, 40);
    if (!key) return { ok: false };
    const fp = loadLocalFamilyProfile();
    const cur = Number(fp.localPrefWeights[key] || 0);
    fp.localPrefWeights[key] = Math.max(-5, Math.min(5, Math.round((cur + Number(delta || 0.5)) * 10) / 10));
    const saved = persistLocalFamilyProfile(fp);
    return { ok: true, profile: saved };
  }

  const SEASON_FRIDGE_SEED = [
    { id: "fr-1", name: "霜降り白菜", urgent: true },
    { id: "fr-2", name: "冬大根", urgent: false }
  ];

  const SEASON_SHARED_PLANS_SEED = [
    {
      id: "splan-1",
      title: "冬大根1本＆白菜1/2玉をムダなく使い切る北河内7日間",
      author: "枚方ママ（3人家族）",
      area: "大阪府枚方市",
      tags: ["冬野菜使い切り", "途中分岐", "食品ロスゼロ"],
      note: "火曜の共通仕込み（大根×鶏）から水曜のスープへ分岐。平日の洗い物を減らしながら食材11種で回せました！",
      importedCount: 42,
      basedOnTitle: "",
      createdAt: "2026-12-03",
      weekMeals: [
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "eatout" }, dinner: { main: "rec-base-a", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-1"] } },
        { breakfast: { main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-3"] }, lunch: { main: "rec-base-a", side: "rec-side-1", soup: "", staple: "stp-rice", extras: [], isLeftover: true }, dinner: { main: "rec-6", side: "rec-side-2", soup: "rec-base-b", staple: "stp-zakkoku", extras: [] } },
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "light" }, dinner: { main: "rec-1", side: "rec-side-3", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-2"] } },
        { breakfast: { main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: [] }, lunch: { main: "rec-1", side: "rec-side-3", soup: "", staple: "stp-rice", extras: [], isLeftover: true }, dinner: { main: "rec-karaage-shiokoji", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] } },
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "eatout" }, dinner: { main: "rec-2", side: "rec-side-2", soup: "", staple: "stp-udon", extras: ["rec-prep-2"] } },
        { breakfast: { main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-3"] }, lunch: { main: "rec-4", side: "", soup: "rec-soup-1", staple: "stp-rice", extras: [] }, dinner: { main: "rec-7", side: "rec-side-4", soup: "rec-5", staple: "stp-zakkoku", extras: [] } },
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "light" }, dinner: { main: "rec-6", side: "rec-side-4", soup: "rec-5", staple: "stp-rice", extras: ["rec-prep-2"] } }
      ]
    },
    {
      id: "splan-2",
      title: "洗い物最小＆高たんぱく！15分時短ワーカーの1週間",
      author: "寝屋川エンジニア",
      area: "大阪府寝屋川市",
      tags: ["高たんぱく", "時短15分", "ポリ袋調理"],
      note: "ポリ袋×塩麹からあげと真鱈豆乳鍋が主軸。平日昼は社食前提、夜だけしっかりたんぱく質＆VitDを補給する構成です。",
      importedCount: 29,
      basedOnTitle: "",
      createdAt: "2026-12-04",
      weekMeals: [
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "eatout" }, dinner: { main: "rec-karaage-shiokoji", side: "rec-side-4", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] } },
        { breakfast: { main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-3"] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "eatout" }, dinner: { main: "rec-2", side: "rec-side-2", soup: "", staple: "stp-rice", extras: ["rec-prep-2"] } },
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "eatout" }, dinner: { main: "rec-7", side: "rec-side-4", soup: "rec-base-b", staple: "stp-zakkoku", extras: [] } },
        { breakfast: { main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: [] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "eatout" }, dinner: { main: "rec-4", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-rice", extras: [] } },
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "eatout" }, dinner: { main: "rec-1", side: "rec-side-3", soup: "rec-5", staple: "stp-zakkoku", extras: [] } },
        { breakfast: { main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-3"] }, lunch: { main: "rec-base-a", side: "rec-side-1", soup: "", staple: "stp-udon", extras: [] }, dinner: { main: "rec-karaage-komeko", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-rice", extras: [] } },
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] }, lunch: { main: "rec-3", side: "rec-side-1", soup: "", staple: "stp-toast", extras: [] }, dinner: { main: "rec-2", side: "rec-side-4", soup: "rec-5", staple: "stp-zakkoku", extras: ["rec-prep-2"] } }
      ]
    },
    {
      id: "splan-3",
      title: "規格外みかん＆冬魚でぽかぽか冬の栄養チャージ1週間",
      author: "ひらかた太陽農園",
      area: "大阪府枚方市",
      tags: ["規格外レスキュー", "冬のVitD/C", "節約"],
      note: "みかん1箱と冬大根・白菜をフル活用！子どもも食べやすい甘酢チキン＆重ね蒸しを中心に組んでいます。",
      importedCount: 18,
      basedOnTitle: "冬大根1本＆白菜1/2玉をムダなく使い切る北河内7日間",
      createdAt: "2026-12-05",
      weekMeals: [
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-2"] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "light" }, dinner: { main: "rec-4", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-2"] } },
        { breakfast: { main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-2"] }, lunch: { main: "rec-4", side: "rec-side-1", soup: "", staple: "stp-rice", extras: [], isLeftover: true }, dinner: { main: "rec-1", side: "rec-side-2", soup: "rec-5", staple: "stp-zakkoku", extras: [] } },
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "light" }, dinner: { main: "rec-6", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-2"] } },
        { breakfast: { main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-3"] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "eatout" }, dinner: { main: "rec-base-a", side: "rec-side-3", soup: "rec-base-b", staple: "stp-zakkoku", extras: [] } },
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "light" }, dinner: { main: "rec-2", side: "rec-side-4", soup: "", staple: "stp-rice", extras: ["rec-prep-2"] } },
        { breakfast: { main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: [] }, lunch: { main: "rec-6", side: "", soup: "rec-5", staple: "stp-udon", extras: [] }, dinner: { main: "rec-7", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] } },
        { breakfast: { main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-2"] }, lunch: { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "light" }, dinner: { main: "rec-1", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-2"] } }
      ]
    }
  ];

  function sanitizeSharedWeekMeals(weekMeals) {
    const cleanSlot = (m) => ({
      main: String(m?.main || "").slice(0, 48),
      side: String(m?.side || "").slice(0, 48),
      soup: String(m?.soup || "").slice(0, 48),
      staple: String(m?.staple || "").slice(0, 48),
      extras: Array.isArray(m?.extras) ? m.extras.slice(0, 6).map((x) => String(x).slice(0, 48)).filter(Boolean) : [],
      isLeftover: Boolean(m?.isLeftover)
      // 個人の外食メモ(quickMode)や手入力買物メモは共有時に自動除外
    });
    if (!Array.isArray(weekMeals) || weekMeals.length !== 7) return buildDefaultSeasonWeekMeals();
    return weekMeals.map((d) => ({
      breakfast: cleanSlot(d?.breakfast),
      lunch: cleanSlot(d?.lunch),
      dinner: cleanSlot(d?.dinner)
    }));
  }

  const SEASON_SCIENCE_COLUMNS_SEED = [
    {
      id: "sci-1",
      tag: "調理科学 × 八訂成分表",
      readMin: 1,
      date: "2026-12-06",
      title: "なぜ「茹でる」より「レンチン・蒸し」はビタミンCが約1.5倍残るの？",
      summary: "ほうれん草やブロッコリーのビタミンCは水に溶け出す（水溶性）性質があります。たっぷりのお湯で茹でると約45%が茹で汁へ流出しますが、電子レンジ加熱や蓋つき蒸し焼きなら約85%をキープできます。",
      keyFact: "八訂目安：ほうれん草100gのVitCは「生35mg → 茹で19mg（残存55%）／ 蒸し・レンチン約30mg（残存85%）」。みそ汁など汁ごと飲む調理も流出ゼロで優秀です！",
      searchKw: "ほうれん草",
      source: "日本食品標準成分表（八訂）調理変化ベース"
    },
    {
      id: "sci-2",
      tag: "味こさ・減塩の科学",
      readMin: 1,
      date: "2026-12-06",
      title: "「大さじ1＝15g」はウソ！？醤油18g vs 砂糖9gの重さの罠",
      summary: "大さじ1は「体積15ml」ですが、重さは調味料の比重で2倍も違います。しょうゆ・みりん・みそは18g、油は12g、砂糖や片栗粉は9g。EN•joyでは比重ごとに厳密計算し、さらに「片栗粉・油・水」は構造固定にして味だけ安全に変えられる設計にしています。",
      keyFact: "しょうゆ大さじ1（18g）の食塩相当量は約2.6g。同じ大さじ1でも、塩麹は約1.9g、無添加ポン酢は約1.5gと旨みを活かしつつ減塩できます。",
      searchKw: "塩麹",
      source: "文部科学省 食品成分データベース・調味料比重表"
    },
    {
      id: "sci-3",
      tag: "成長期の栄養学",
      readMin: 1,
      date: "2026-12-06",
      title: "成長期（中学生）のカルシウムは成人の1.5倍！でも「全部大盛り」は塩分罠",
      summary: "厚労省「日本人の食事摂取基準」では、12〜14歳男子のカルシウム推奨量は1,000mg（成人女性650mgの約1.5倍）、女子の鉄分は12.0mgと非常に高水準です。ただし料理全体を1.5倍盛りにすると塩分まで1.5倍になるため、「ご飯＆無塩ちょい足し（牛乳・納豆・卵・じゃこ）を増やし、汁物は1.0倍固定」が理想です。",
      keyFact: "火を使わない10秒ちょい足し例：牛乳200ml（Ca 220mg）＋ちりめんじゃこ大1（Ca 52mg・VitD 6.1μg）＋ゆで卵1個（たんぱく6.7g）。",
      searchKw: "じゃこ",
      source: "厚生労働省「日本人の食事摂取基準」参考"
    }
  ];


  function createEmptySeasonMeal() {
    return { main: "", side: "", soup: "", staple: "", extras: [] };
  }

  function buildDefaultSeasonWeekMeals() {
    const bfJp = () => ({ main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"] });
    const bfWest = () => ({ main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-3"] });
    return [
      { breakfast: bfJp(),   lunch: { main: "rec-m-morning-egg", side: "rec-side-1", soup: "rec-soup-tomato", staple: "stp-toast", extras: [] }, dinner: { main: "rec-1", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-2"] } },
      { breakfast: bfWest(), lunch: createEmptySeasonMeal(), dinner: { main: "rec-base-a", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-1"] } },
      { breakfast: bfJp(),   lunch: createEmptySeasonMeal(), dinner: { main: "rec-7", side: "rec-side-4", soup: "rec-base-b", staple: "stp-zakkoku", extras: [] } },
      { breakfast: bfWest(), lunch: createEmptySeasonMeal(), dinner: { main: "rec-3", side: "rec-side-1", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-2"] } },
      { breakfast: bfJp(),   lunch: createEmptySeasonMeal(), dinner: { main: "rec-2", side: "rec-side-3", soup: "rec-5", staple: "stp-rice", extras: [] } },
      { breakfast: bfWest(), lunch: { main: "rec-4", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] }, dinner: { main: "rec-6", side: "rec-side-2", soup: "rec-5", staple: "stp-rice", extras: ["rec-prep-2"] } },
      { breakfast: bfJp(),   lunch: createEmptySeasonMeal(), dinner: { main: "rec-1", side: "rec-side-4", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] } }
    ];
  }

  function isValidWeekMeals(arr) {
    return Array.isArray(arr) && arr.length === 7 && arr[0] && typeof arr[0].dinner === "object";
  }

  mem.votedSeasonPhotoIds = ["demo-sp-1"];
  mem.seasonItems = SEASON_MASTER_SEED.map((x) => clone(x));
  mem.seasonRecipes = [...SEASON_V26_EXTRA_RECIPES, ...SEASON_RECIPES_SEED].map((x) => clone(x));
  mem.seasonPhotoRequests = SEASON_PHOTO_REQUESTS_SEED.map((x) => clone(x));
  mem.seasonRecipeReports = SEASON_RECIPE_REPORTS_SEED.map((x) => clone(x));
  mem.seasonMyTastePref = "normal";
  mem.seasonFridgeItems = SEASON_FRIDGE_SEED.map((x) => clone(x));
  mem.seasonSharedPlans = SEASON_SHARED_PLANS_SEED.map((x) => clone(x));
  mem.seasonWeeklyMenu = buildDefaultSeasonWeekMeals();
  mem.seasonWeekGoal = "immune";
  mem.seasonBoughtChecks = {};
  mem.seasonShopping = [
    { id: "sh-extra-1", name: "牛乳（特売チェック）", amount: "1本", aisle: "日配・乳製品", done: false }
  ];

  mem.seasonPhotos = [
    {
      id: "demo-sp-1", month: 12, title: "朝霧の枚方・完熟みかん初収穫！",
      area: "大阪府枚方市", author: "ひらかた太陽農園",
      url: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      votes: 34, isOfficial: true, createdAt: "2026-12-01"
    },
    {
      id: "demo-sp-2", month: 12, title: "霜が降りて甘くなった冬白菜",
      area: "大阪府寝屋川市", author: "北河内ベジラボ",
      url: "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      votes: 19, isOfficial: false, createdAt: "2026-12-03"
    }
  ];

  mem.seasonNews = [
    {
      id: "nw-1", date: "2026-12-05", tag: "関西・トレンド",
      title: "北河内の規格外みかん×小ロット加工で「冬ギフト」需要が拡大",
      summary: "枚方・交野エリアの若手農家と個人工房が組む30〜50個単位の限定クラフト飲料が週末マルシェで完売続出。",
      source: "EN•joy 忍者AI収集"
    },
    {
      id: "nw-2", date: "2026-12-04", tag: "法規・表示",
      title: "アレルゲン表示「くるみ」義務化移行後のラベル最終確認ポイント",
      summary: "焼き菓子やグラノーラなど、くるみ使用商品の原材料一括表示を今一度点検しておきましょう。",
      source: "EN•joy 忍者AI収集"
    }
  ];

  mem.seasonMarches = [
    {
      id: "mc-1", date: "2026-12-13（日）", area: "枚方", place: "枚方宿くらわんか五六市（枚方市駅〜枚方公園）",
      time: "10:00〜16:00", note: "北河内最大級の手づくり市。加工食品・焼き菓子・農産物のテスト販売に人気。"
    },
    {
      id: "mc-2", date: "2026-12-19（土）", area: "寝屋川", place: "ねやがわ冬マルシェ（打上川治水緑地）",
      time: "10:00〜15:00", note: "ファミリー層が多く、試食付きのお試しサイズ（400〜600円帯）が好調。"
    },
    {
      id: "mc-3", date: "2026-12-20（日）", area: "京都", place: "上賀茂手づくり市（京都市北区）",
      time: "09:00〜15:00", note: "こだわり素材・無添加ジャムやシロップのファンが多い定番マルシェ。"
    },
    {
      id: "mc-4", date: "2026-12-26（土）", area: "大阪", place: "中之島ファーマーズマルシェ（大阪市北区）",
      time: "11:00〜17:00", note: "手土産・ギフト需要が高く、クラフト袋や瓶入り商品の反応が見やすい。"
    }
  ];

  mem.seasonGuides = [
    {
      id: "gd-label", tag: "食品表示", title: "加工食品の義務表示7項目チェック",
      summary: "名称・原材料名（重量順）・アレルゲン・内容量・賞味期限・保存方法・製造者（または販売者）の7項目が基本です。",
      tips: ["栄養成分表示（熱量・たんぱく質・脂質・炭水化物・食塩相当量）も原則必要", "小規模事業者特例の対象外条件に注意"],
      prLink: ""
    },
    {
      id: "gd-pack", tag: "小ロット包材", title: "初回30〜50個向け・窓付きクラフト袋＆脱酸素剤の選び方",
      summary: "乾燥野菜や焼き菓子は防湿バリア袋（KOP/CPP等）＋乾燥剤（シリカゲル）の組み合わせが失敗しにくい王道です。",
      tips: ["最初は100枚単位の小ロット資材でテスト販売", "耐水シールを使えば冷蔵・結露でも剥がれにくい"],
      prLink: "https://www.rakuten.co.jp/"
    },
    {
      id: "gd-license", tag: "営業許可", title: "菓子製造業・そうざい製造業とシェアキッチン活用",
      summary: "自宅キッチンでの製造販売は原則NG。地域のシェアキッチンや営業許可付き工房を時間借りするのが初期費用を抑える近道です。",
      tips: ["マルシェ出店時は管轄保健所への事前相談が確実", "委託加工（OEM）なら販売者表記でスタート可能"],
      prLink: ""
    }
  ];

  window.ENJOY_DEMO_DB = Object.freeze({
    async voteCommunityPoll(pollId, choiceKey) {
      const hit = (mem.communityPolls || []).find((p) => p.id === pollId);
      if (hit) {
        if (hit.myChoice) {
          const prev = hit.options.find((o) => o.key === hit.myChoice);
          if (prev) prev.votes = Math.max(0, Number(prev.votes || 0) - 1);
        }
        const nxt = hit.options.find((o) => o.key === choiceKey);
        if (nxt) {
          nxt.votes = Number(nxt.votes || 0) + 1;
          hit.myChoice = choiceKey;
        }
      }
      return { ok: true, isGuest: false };
    },

    getEnlabRdLicense() {
      return clone(mem.enlabRdLicense);
    },
    recordEnlabRdProgress(scoreNum) {
      const sc = Math.max(0, Math.min(100, Math.round(Number(scoreNum || 0))));
      const cur = mem.enlabRdLicense;
      let newlyUnlocked = "";
      if (sc >= 16 && !cur.clearedEasy) { cur.clearedEasy = true; cur.unlockedTier = "normal"; newlyUnlocked = "normal"; }
      if (sc >= 45 && !cur.clearedNormal) { cur.clearedEasy = true; cur.clearedNormal = true; cur.unlockedTier = "hard"; newlyUnlocked = "hard"; }
      if (sc >= 75 && !cur.unlockedAll) { cur.clearedEasy = true; cur.clearedNormal = true; cur.clearedHard = true; cur.unlockedTier = "hard"; cur.unlockedAll = true; cur.masteredRooms += 1; newlyUnlocked = "master"; }
      if (sc > cur.bestScore) cur.bestScore = sc;
      return { ok: true, license: clone(cur), newlyUnlocked };
    },
    getMealDeckLicense() {
      return clone(mem.mealDeckLicense);
    },
    recordMealDeckClear(payload = {}) {
      const cur = mem.mealDeckLicense;
      const score = Math.max(0, Math.min(100, Math.round(Number(payload.score || 0))));
      let newlyUnlockedTier = "";
      let newlyMastered = false;
      if (payload.tier === "easy" && payload.isCleared) {
        cur.clearedEasy = true;
        if (cur.unlockedTier === "easy") { cur.unlockedTier = "normal"; newlyUnlockedTier = "normal"; }
      } else if (payload.tier === "normal" && payload.isCleared) {
        cur.clearedEasy = true; cur.clearedNormal = true;
        if (cur.unlockedTier !== "hard") { cur.unlockedTier = "hard"; newlyUnlockedTier = "hard"; }
      } else if (payload.tier === "hard" && payload.isCleared) {
        cur.clearedEasy = true; cur.clearedNormal = true; cur.clearedHard = true; cur.unlockedTier = "hard";
        if (payload.isMaster && !cur.unlockedAll) { cur.unlockedAll = true; newlyMastered = true; }
      }
      if (score >= cur.bestScore) {
        cur.bestScore = score;
        if (payload.nutRank) cur.bestNutRank = payload.nutRank;
      }
      cur.totalDecksBuilt += 1;
      cur.totalSavedMin += Math.max(0, Number(payload.savedMin || 0));
      cur.totalRescuedItems += Math.max(0, Number(payload.rescuedCount || 0));
      cur.updatedAt = todayYmd();
      return { ok: true, license: clone(cur), newlyUnlockedTier, newlyMastered };
    },

    async getSeasonData() {
      return {
        currentMonth: new Date().getMonth() + 1,
        myArea: mem.profile.public_area || "",
        syncNote: "12ヶ月図鑑19品・八訂栄養（デモ）",
        seasonalItems: clone(mem.seasonItems || []),
        seasonPhotos: clone(mem.seasonPhotos || []),
        votedPhotoIds: clone(mem.votedSeasonPhotoIds || []),
        recipes: clone(mem.seasonRecipes || []),
        weeklyMenu: clone(mem.seasonWeeklyMenu || []),
        weekGoal: mem.seasonWeekGoal || "immune",
        shoppingList: clone(mem.seasonShopping || []),
        boughtChecks: clone(mem.seasonBoughtChecks || {}),
        newsList: clone(mem.seasonNews || []),
        marcheEvents: clone(mem.seasonMarches || []),
        guides: clone(mem.seasonGuides || []),
        wantedTopics: buildWantedTopicsForMonth(new Date().getMonth() + 1, mem.seasonItems || []),
        photoRequests: clone(mem.seasonPhotoRequests || []),
        recipeReports: clone(mem.seasonRecipeReports || []),
        myTastePref: mem.seasonMyTastePref || "normal",
        familyProfile: loadLocalFamilyProfile(),
        fridgeItems: clone(mem.seasonFridgeItems || []),
        sharedPlans: clone(mem.seasonSharedPlans || []),
        mealDeckLicense: clone(mem.mealDeckLicense),
        scienceColumns: SEASON_SCIENCE_COLUMNS_SEED.map((x) => clone(x))
      };
    },
    voteSeasonPhoto(photoId) {
      const exists = (mem.votedSeasonPhotoIds || []).includes(photoId);
      if (exists) mem.votedSeasonPhotoIds = mem.votedSeasonPhotoIds.filter((x) => x !== photoId);
      else mem.votedSeasonPhotoIds.push(photoId);
      mem.seasonPhotos = (mem.seasonPhotos || []).map((p) =>
        p.id === photoId ? { ...p, votes: Math.max(0, Number(p.votes || 0) + (exists ? -1 : 1)) } : p
      );
      return { ok: true, active: !exists };
    },
    async submitSeasonPhoto(item) {
      mem.seasonPhotos.unshift(clone(item));
      return { ok: true, photo: clone(item) };
    },
    submitUserRecipe(recipe) {
      mem.seasonRecipes.unshift(clone(recipe));
      return { ok: true, recipe: clone(recipe) };
    },
    saveWeeklyMenu(list, goal) {
      mem.seasonWeeklyMenu = clone(list);
      if (goal) mem.seasonWeekGoal = goal;
      return { ok: true, weeklyMenu: clone(list) };
    },
    async saveShoppingList(list, boughtChecks) {
      mem.seasonShopping = clone(list);
      if (boughtChecks && typeof boughtChecks === "object") mem.seasonBoughtChecks = clone(boughtChecks);
      return { ok: true, shoppingList: clone(list) };
    },
    submitPhotoRequest(item) {
      mem.seasonPhotoRequests.unshift(clone(item));
      return { ok: true, request: clone(item) };
    },
    submitDetectiveDraft(reqId, draftObj) {
      mem.seasonPhotoRequests = (mem.seasonPhotoRequests || []).map((r) =>
        r.id === reqId ? { ...r, drafts: [clone(draftObj), ...(r.drafts || [])] } : r
      );
      return { ok: true, draft: clone(draftObj) };
    },
    approveDetectiveDraft(reqId, draftId) {
      const req = (mem.seasonPhotoRequests || []).find((x) => x.id === reqId);
      const dr = req?.drafts?.find((d) => d.id === draftId);
      if (!req || !dr) return { ok: false, error: "レシピ案が見つかりません" };
      req.status = "approved";
      const labels = { main: "主菜", side: "副菜", soup: "みそ汁・汁物", staple: "ご飯・主食", prep: "作り置き" };
      const newRecipe = {
        id: "ur-det-" + Date.now(),
        title: dr.title,
        dishType: dr.dishType || "main",
        dishLabel: labels[dr.dishType] || "主菜",
        style: "any",
        mealFit: ["lunch", "dinner"],
        timeMin: Number(dr.timeMin || 15),
        keepDays: 2,
        shunIds: [],
        img: req.photoUrl,
        photoType: "real",
        author: `📸 ${req.author} × 🕵️ ${dr.author}`,
        isOfficial: false,
        kcal: Number(dr.kcal || 340),
        p: 18, f: 12, c: 26,
        saltG: Number(dr.saltG || 1.6),
        vitD: 15, vitC: 25, iron: 18, fiber: 20, calc: 16,
        hasBranch: false, baseGroupId: "", branchTitle: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
        ingredients: clone(dr.ingredients || []),
        seasonings: clone(dr.seasonings || []),
        blocks: clone(dr.blocks || []),
        steps: (dr.blocks || []).map((b) => b.text).filter(Boolean)
      };
      const enriched = window.ENJOY_STORE?.enrichRecipeWithMaster ? window.ENJOY_STORE.enrichRecipeWithMaster(newRecipe, true) : newRecipe;
      mem.seasonRecipes.unshift(enriched);
      return { ok: true, recipe: clone(newRecipe) };
    },
    submitRecipeReport(rep) {
      mem.seasonRecipeReports.unshift(clone(rep));
      return { ok: true, report: clone(rep) };
    },
    setMyTastePref(pref) {
      mem.seasonMyTastePref = pref;
      return { ok: true, pref };
    },
    saveFridgeItems(items) {
      mem.seasonFridgeItems = clone(items);
      return { ok: true, fridgeItems: clone(items) };
    },
    shareWeeklyPlan(plan) {
      mem.seasonSharedPlans.unshift(clone(plan));
      return { ok: true, plan: clone(plan) };
    },
    markSharedPlanImported(planId) {
      mem.seasonSharedPlans = (mem.seasonSharedPlans || []).map((p) =>
        p.id === planId ? { ...p, importedCount: Number(p.importedCount || 0) + 1 } : p
      );
      return { ok: true };
    },
    getLocalSeasonExtras() {
      return { myTastePref: mem.seasonMyTastePref || "normal", fridgeItems: clone(mem.seasonFridgeItems || []) };
    },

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
        mem.enchan.moodText = mem.enchan.sleeping ? "すやすや居眠り中" : "おはよう！今日もいっしょに進めよ";
      } else if (action === "set_accessory") {
        const valid = ["none", "leaf", "tomato", "flower"];
        mem.enchan.accessory = valid.includes(payload) ? payload : "none";
        mem.enchan.moodText = "小物がお似合いでうれしいな";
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
          mealDeckLicense: clone(mem.mealDeckLicense),
          enlabRdLicense: clone(mem.enlabRdLicense),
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
          mealDeckLicense: clone(mem.mealDeckLicense),
          enlabRdLicense: clone(mem.enlabRdLicense),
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
        polls: clone(mem.communityPolls || []),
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
      const likedSet = new Set(mem.likedMakerIds || []);
      const dmMap = new Map();
      threads.forEach((th) => {
        if (th.type === "dm" && th.partnerId) dmMap.set(th.partnerId, th);
      });
      const friends = (mem.communityMakers || [])
        .filter((m) => dmMap.has(m.id) || likedSet.has(m.id))
        .map((m) => {
          const dm = dmMap.get(m.id);
          const isLiked = likedSet.has(m.id);
          return {
            ...clone(m),
            hasTalk: Boolean(dm),
            threadId: dm ? dm.id : "",
            isLiked,
            relationLabel: dm && isLiked ? "トーク中・応援済" : dm ? "トーク中" : "応援済み"
          };
        });
      return {
        currentUserId: mem.profile.user_id,
        myArea: mem.profile.public_area || "",
        diagType: mem.profile.diag_type || "",
        signalCount: Array.isArray(mem.aiSignals) ? mem.aiSignals.length : 0,
        threads,
        allRooms,
        friends,
        makers: clone(mem.communityMakers),
        likedMakerIds: clone(mem.likedMakerIds),
        enlabRdLicense: clone(mem.enlabRdLicense)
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
          { id: mem.profile.user_id, name: mem.profile.display_name, roleLabel: "自分", isWatcher: false },
          { id: maker.id, name: maker.name, roleLabel: maker.roleLabel || "つくり手", isWatcher: false }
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
    toggleThreadMemberWatcher(threadId, memberId) {
      const thread = mem.enlabThreads.find((t) => t.id === threadId);
      if (!thread) return { ok: false, error: "トークルームが見つかりません" };
      const target = (thread.members || []).find((m) => m.id === memberId);
      if (!target) return { ok: false, error: "メンバーが見つかりません" };
      const activeCount = (thread.members || []).filter((m) => !m.isWatcher).length;
      if (!target.isWatcher && activeCount <= 1) {
        return { ok: false, error: "開発メンバーは最低1人必要です" };
      }
      target.isWatcher = !target.isWatcher;
      return { ok: true, thread: clone(thread), isWatcher: target.isWatcher };
    },
    createDevRoomInThread(threadId, payload) {
      let target = mem.enlabThreads.find((t) => t.id === threadId);
      if (!target) target = mem.enlabThreads.find((t) => t.type === "solo");
      if (!target) {
        target = {
          id: "demo-thr-solo-me",
          type: "solo",
          title: "1人開発ルーム",
          subtitle: "まずは1人で企画・試作準備",
          members: [{ id: mem.profile.user_id, name: mem.profile.display_name, roleLabel: "自分", isWatcher: false }],
          messages: [],
          parentDmId: "",
          dmViewerUserIds: [mem.profile.user_id],
          devRooms: [],
          updatedAt: todayYmd()
        };
        mem.enlabThreads.unshift(target);
      }
      const targetDate = payload.targetDate || "";
      const processShare = Boolean(payload.processShare);
      const newRoom = {
        id: "demo-dev-" + Date.now(),
        title: payload.title,
        genre: payload.genre || "加工食品",
        targetDate,
        parentRoomId: payload.parentRoomId || "",
        publicPreview: false,
        stepIdx: 0,
        stepShort: "タネ",
        stepLabel: "STEP 1：タネ",
        progressPct: 15,
        nextAction: payload.nextAction || "材料・試作メモを書き出す",
        updatedAt: todayYmd(),
        optIn: {
          processShare,
          processConsents: processShare ? [mem.profile.user_id] : [],
          step5Agreed: false,
          step5Scopes: [],
          step5NoThirdPartySecret: false,
          step5MemberAgreedIds: []
        },
        imageBoard: {
          displayTitle: payload.title,
          catchcopy: "",
          intro: payload.firstMemo || "",
          album: [],
          cards: payload.firstMemo
            ? [{ id: "ibc-" + Date.now(), kind: "開発のきっかけ", title: "スタートメモ", body: payload.firstMemo, visible: true }]
            : []
        },
        menuBoard: { style: "kraft", headerNote: "", items: [] },
        publicShare: { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] },
        publishRequests: [],
        biteQuests: [],
        voiceCounts: [],
        calendarEvents: targetDate ? [{ id: "ev-goal-" + Date.now(), date: targetDate, title: "販売目標日（マルシェ出品）" }] : [],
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
    cloneRoomAsNextGen(threadId, roomId, newTitle) {
      const thread = mem.enlabThreads.find((t) => t.id === threadId);
      if (!thread) return { ok: false, error: "トークルームが見つかりません" };
      const src = (thread.devRooms || []).find((r) => r.id === roomId);
      if (!src) return { ok: false, error: "引き継ぎ元が見つかりません" };
      const cloned = {
        ...clone(src),
        id: "demo-dev-" + Date.now(),
        title: newTitle,
        parentRoomId: src.id,
        publicPreview: false,
        stepIdx: 1,
        stepShort: "企画原価",
        stepLabel: "STEP 2：企画・原価設計",
        progressPct: 35,
        nextAction: "季節アレンジの配合・原価差分を確認する",
        updatedAt: todayYmd(),
        optIn: { ...(src.optIn || {}), step5Agreed: false, step5MemberAgreedIds: [] },
        imageBoard: {
          displayTitle: newTitle,
          catchcopy: src.imageBoard?.catchcopy || "",
          intro: `「${src.title}」の原価・法規ベースを引き継いだ2代目アレンジ企画です。`,
          album: [],
          cards: [{ id: "ibc-" + Date.now(), kind: "2代目引き継ぎ", title: "初代からの進化ポイント", body: `${src.title}のノウハウを引き継ぎ改良中`, visible: true }]
        },
        menuBoard: clone(src.menuBoard || { style: "kraft", headerNote: "", items: [] }),
        publicShare: { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] },
        publishRequests: [],
        messages: [
          {
            id: "rm-" + Date.now(),
            author: mem.profile.display_name,
            body: `🔄 「${src.title}」から2代目企画「${newTitle}」を引き継ぎ作成しました！`,
            time: "たった今",
            isMine: true
          }
        ]
      };
      thread.devRooms.unshift(cloned);
      mem.stats.activeLabs = mem.enlabThreads.reduce((acc, t) => acc + (t.devRooms?.length || 0), 0);
      return { ok: true, thread: clone(thread), room: clone(cloned) };
    },
    promoteRoomToGroup(sourceThreadId, roomId, newMember, groupName) {
      const src = mem.enlabThreads.find((t) => t.id === sourceThreadId);
      if (!src) return { ok: false, error: "元のトークルームが見つかりません" };
      const room = (src.devRooms || []).find((r) => r.id === roomId);
      if (!room) return { ok: false, error: "対象の開発ルームが見つかりません" };

      room.optIn = { ...(room.optIn || {}), processShare: false, step5Agreed: false };

      if (src.type === "group") {
        if (!src.members.some((m) => m.id === newMember.id)) {
          src.members.push({ id: newMember.id, name: newMember.name, roleLabel: newMember.roleLabel || "つくり手", isWatcher: false });
          room.agreement.totalMembers = src.members.length;
          src.messages.push({
            id: "gm-" + Date.now(),
            author: "システム",
            body: `🤝 ${newMember.name}さんがグループに参加しました！（※情報共有設定は新メンバーの確認後にONにできます）`,
            time: "たった今",
            isSystem: true
          });
        }
        return { ok: true, thread: clone(src), room: clone(room) };
      }

      const members = [...src.members, { id: newMember.id, name: newMember.name, roleLabel: newMember.roleLabel || "つくり手", isWatcher: false }];
      room.agreement.totalMembers = members.length;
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

      const activeDevCount = Math.max(1, (thread.members || []).filter((m) => !m.isWatcher).length);
      const needMajority = activeDevCount <= 1 ? 1 : Math.floor(activeDevCount / 2) + 1;
      const uid = mem.profile.user_id;
      const myName = mem.profile.display_name;

      const applyApproved = (tType, tId) => {
        if (!cur.publicShare) cur.publicShare = { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] };
        if (tType === "publicPreview") cur.publicPreview = true;
        else if (tType === "showRoadmap") cur.publicShare.showRoadmap = true;
        else if (tType === "showMedals") cur.publicShare.showMedals = true;
        else if (tType === "showThoughtLogs") cur.publicShare.showThoughtLogs = true;
        else if (tType === "thoughtLog" && tId) {
          cur.publicShare.showThoughtLogs = true;
          cur.publicShare.thoughtLogs = (cur.publicShare.thoughtLogs || []).map((lg) => (lg.id === tId ? { ...lg, visible: true } : lg));
        } else if (tType === "publicPoll" && tId) {
          cur.polls = (cur.polls || []).map((pl) => (pl.id === tId ? { ...pl, isPublicBranch: true } : pl));
        }
      };

      const shiftYmd = (baseYmd, deltaDays) => {
        const m = String(baseYmd || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return todayYmd();
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        d.setDate(d.getDate() + deltaDays);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      };

      const steps = [
        { short: "タネ",     label: "STEP 1：タネ",           pct: 15 },
        { short: "企画原価", label: "STEP 2：企画・原価設計", pct: 35 },
        { short: "試作",     label: "STEP 3：試作テスト",     pct: 60 },
        { short: "表示法規", label: "STEP 4：表示・法規確認", pct: 80 },
        { short: "巣立ち",   label: "STEP 5：巣立ち準備",     pct: 100 }
      ];
      if (typeof patch?.title === "string" && patch.title.trim()) cur.title = patch.title.trim().slice(0, 80);
      if (typeof patch?.genre === "string" && patch.genre.trim()) cur.genre = patch.genre.trim().slice(0, 30);
      if (typeof patch?.targetDate === "string") cur.targetDate = patch.targetDate.slice(0, 16);
      if (patch?.autoReverseSchedule && cur.targetDate) {
        if (!Array.isArray(cur.calendarEvents)) cur.calendarEvents = [];
        [
          { offset: -28, title: "💰 原価・想定売価の仮確定" },
          { offset: -21, title: "🧪 試作A/Bレビュー＆採用案決定" },
          { offset: -14, title: "📋 食品表示・アレルゲン・法規最終確認" },
          { offset: -7,  title: "🏷️ ラベル入稿・包材と試食資材の準備" },
          { offset: 0,   title: "🚀 販売目標日（マルシェ出品・巣立ち）" }
        ].forEach((m, idx) => {
          const d = shiftYmd(cur.targetDate, m.offset);
          if (!cur.calendarEvents.some((ev) => ev.title === m.title)) {
            cur.calendarEvents.push({ id: `ev-rev-${idx}-${Date.now()}`, date: d, title: m.title });
          }
        });
      }
      if (typeof patch?.stepIdx === "number") {
        const idx = Math.max(0, Math.min(4, patch.stepIdx));
        cur.stepIdx = idx;
        cur.stepShort = steps[idx].short;
        cur.stepLabel = steps[idx].label;
        cur.progressPct = steps[idx].pct;
      }
      if (typeof patch?.publicPreview === "boolean") cur.publicPreview = patch.publicPreview;
      if (["easy", "normal", "hard"].includes(patch?.rdTier)) cur.rdTier = patch.rdTier;
      if (patch?.stealthQc && typeof patch.stealthQc === "object") {
        const psq = cur.stealthQc || {};
        cur.stealthQc = { ...psq, ...patch.stealthQc, conceptCore: { ...(psq.conceptCore || {}), ...(patch.stealthQc.conceptCore || {}) }, drawers4: { ...(psq.drawers4 || {}), ...(patch.stealthQc.drawers4 || {}) } };
      }
      if (typeof patch?.nextAction === "string") cur.nextAction = patch.nextAction || cur.nextAction;

      if (patch?.emergencyUnpublish) {
        cur.publicPreview = false;
        if (!cur.publicShare) cur.publicShare = { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] };
        cur.publicShare.showRoadmap = false;
        cur.publicShare.showMedals = false;
        cur.publicShare.showThoughtLogs = false;
        cur.publicShare.thoughtLogs = (cur.publicShare.thoughtLogs || []).map((lg) => ({ ...lg, visible: false }));
        cur.polls = (cur.polls || []).map((pl) => ({ ...pl, isPublicBranch: false }));
        cur.publishRequests = (cur.publishRequests || []).map((rq) =>
          rq.status === "pending" ? { ...rq, status: "vetoed", vetoedBy: myName } : rq
        );
        if (!Array.isArray(cur.messages)) cur.messages = [];
        cur.messages.push({
          id: "rm-emg-" + Date.now(),
          author: "システム",
          body: `✋ ${myName}さんが「緊急非公開」を実行しました（外見え・公開ルート・思考の軌跡をすべて非公開に戻しました）。`,
          time: "たった今",
          isSystem: true
        });
      }
      if (patch?.proposePublish?.targetType) {
        const pr = patch.proposePublish;
        if (!Array.isArray(cur.publishRequests)) cur.publishRequests = [];
        if (needMajority <= 1) {
          applyApproved(pr.targetType, pr.targetId || "");
        } else {
          cur.publishRequests.unshift({
            id: "preq-" + Date.now(),
            targetType: pr.targetType,
            targetLabel: pr.targetLabel || "外見え公開",
            targetId: pr.targetId || "",
            proposedBy: myName,
            approvedIds: [uid],
            needCount: needMajority,
            vetoedBy: "",
            status: "pending",
            createdAt: todayYmd()
          });
          if (!Array.isArray(cur.messages)) cur.messages = [];
          cur.messages.push({
            id: "rm-pub-" + Date.now(),
            author: "システム",
            body: `📣 【公開確認】${myName}さんが「${pr.targetLabel || "外見え"}」の公開を提案しました（過半数 ${needMajority}人のOKで即反映／24h「待った！」なしで公開目安）。`,
            time: "たった今",
            isSystem: true
          });
        }
      }
      if (patch?.approvePublishId) {
        const req = (cur.publishRequests || []).find((r) => r.id === patch.approvePublishId && r.status === "pending");
        if (req) {
          if (!req.approvedIds.includes(uid)) req.approvedIds.push(uid);
          if (req.approvedIds.length >= Math.min(req.needCount, needMajority)) {
            req.status = "approved";
            applyApproved(req.targetType, req.targetId);
            if (!Array.isArray(cur.messages)) cur.messages = [];
            cur.messages.push({
              id: "rm-pubok-" + Date.now(),
              author: "システム",
              body: `✅ 【公開確定】「${req.targetLabel}」が開発メンバーの合意で公開ONになりました！（※いつでも「緊急非公開」で戻せます）`,
              time: "たった今",
              isSystem: true
            });
          }
        }
      }
      if (patch?.vetoPublishId) {
        const req = (cur.publishRequests || []).find((r) => r.id === patch.vetoPublishId && r.status === "pending");
        if (req) {
          req.status = "vetoed";
          req.vetoedBy = myName;
          if (!Array.isArray(cur.messages)) cur.messages = [];
          cur.messages.push({
            id: "rm-pubno-" + Date.now(),
            author: "システム",
            body: `✋ 【公開保留】${myName}さんが「${req.targetLabel}」の公開に「待った！」を入れました（非公開のまま継続）。`,
            time: "たった今",
            isSystem: true
          });
        }
      }

      if (patch?.menuBoard && typeof patch.menuBoard === "object") {
        if (!cur.menuBoard) cur.menuBoard = { style: "kraft", headerNote: "", items: [] };
        const p = patch.menuBoard;
        if (["kraft", "chalk", "washi"].includes(p.style)) cur.menuBoard.style = p.style;
        if (typeof p.headerNote === "string") cur.menuBoard.headerNote = p.headerNote.slice(0, 120);
        if (p.addItem?.name) {
          cur.menuBoard.items.push({
            id: "mb-" + Date.now(),
            name: String(p.addItem.name).slice(0, 60),
            spec: String(p.addItem.spec || "").slice(0, 40),
            priceYen: Math.max(0, Number(p.addItem.priceYen ?? 0)),
            tag: String(p.addItem.tag || "").slice(0, 24),
            note: String(p.addItem.note || "").slice(0, 120),
            visible: true
          });
        }
        if (p.updateItem?.id) {
          cur.menuBoard.items = cur.menuBoard.items.map((it) =>
            it.id === p.updateItem.id
              ? {
                  ...it,
                  name: String(p.updateItem.name ?? it.name).slice(0, 60),
                  spec: String(p.updateItem.spec ?? it.spec).slice(0, 40),
                  priceYen: Math.max(0, Number(p.updateItem.priceYen ?? it.priceYen)),
                  tag: String(p.updateItem.tag ?? it.tag).slice(0, 24),
                  note: String(p.updateItem.note ?? it.note).slice(0, 120)
                }
              : it
          );
        }
        if (p.toggleItemVisibleId) {
          cur.menuBoard.items = cur.menuBoard.items.map((it) => (it.id === p.toggleItemVisibleId ? { ...it, visible: !it.visible } : it));
        }
        if (p.removeItemId) {
          cur.menuBoard.items = cur.menuBoard.items.filter((it) => it.id !== p.removeItemId);
        }
      }
      if (patch?.publicShare && typeof patch.publicShare === "object") {
        if (!cur.publicShare) cur.publicShare = { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] };
        const p = patch.publicShare;
        if (typeof p.showRoadmap === "boolean") cur.publicShare.showRoadmap = p.showRoadmap;
        if (typeof p.showMedals === "boolean") cur.publicShare.showMedals = p.showMedals;
        if (typeof p.showThoughtLogs === "boolean") cur.publicShare.showThoughtLogs = p.showThoughtLogs;
        if (p.addThoughtLog && (p.addThoughtLog.title || p.addThoughtLog.body)) {
          cur.publicShare.thoughtLogs.unshift({
            id: "tl-" + Date.now(),
            area: String(p.addThoughtLog.area || "攻略ログ").slice(0, 24),
            title: String(p.addThoughtLog.title || "思考の記録").slice(0, 70),
            body: String(p.addThoughtLog.body || "").slice(0, 220),
            visible: Boolean(p.addThoughtLog.visible),
            date: todayYmd()
          });
        }
        if (p.toggleThoughtLogVisibleId) {
          cur.publicShare.thoughtLogs = (cur.publicShare.thoughtLogs || []).map((lg) =>
            lg.id === p.toggleThoughtLogVisibleId ? { ...lg, visible: !lg.visible } : lg
          );
        }
        if (p.updateThoughtLog?.id) {
          cur.publicShare.thoughtLogs = (cur.publicShare.thoughtLogs || []).map((lg) =>
            lg.id === p.updateThoughtLog.id
              ? {
                  ...lg,
                  area: String(p.updateThoughtLog.area ?? lg.area).slice(0, 24),
                  title: String(p.updateThoughtLog.title ?? lg.title).slice(0, 70),
                  body: String(p.updateThoughtLog.body ?? lg.body).slice(0, 220)
                }
              : lg
          );
        }
        if (p.removeThoughtLogId) {
          cur.publicShare.thoughtLogs = (cur.publicShare.thoughtLogs || []).filter((lg) => lg.id !== p.removeThoughtLogId);
        }
      }

      if (patch?.optIn && typeof patch.optIn === "object") {
        if (!cur.optIn) {
          cur.optIn = { processShare: false, processConsents: [], step5Agreed: false, step5Scopes: [], step5NoThirdPartySecret: false, step5MemberAgreedIds: [] };
        }
        if (typeof patch.optIn.processShare === "boolean") {
          cur.optIn.processShare = patch.optIn.processShare;
          if (cur.optIn.processShare && !cur.optIn.processConsents.includes(uid)) cur.optIn.processConsents.push(uid);
          if (!cur.optIn.processShare) cur.optIn.processConsents = cur.optIn.processConsents.filter((x) => x !== uid);
        }
        if (patch.optIn.toggleStep5Scope) {
          const sc = patch.optIn.toggleStep5Scope;
          if (cur.optIn.step5Scopes.includes(sc)) cur.optIn.step5Scopes = cur.optIn.step5Scopes.filter((x) => x !== sc);
          else cur.optIn.step5Scopes.push(sc);
          cur.optIn.step5Agreed = false;
        }
        if (typeof patch.optIn.step5NoThirdPartySecret === "boolean") {
          cur.optIn.step5NoThirdPartySecret = patch.optIn.step5NoThirdPartySecret;
          if (!cur.optIn.step5NoThirdPartySecret) cur.optIn.step5Agreed = false;
        }
        if (patch.optIn.confirmStep5 && cur.optIn.step5Scopes.length > 0 && cur.optIn.step5NoThirdPartySecret) {
          if (!cur.optIn.step5MemberAgreedIds.includes(uid)) cur.optIn.step5MemberAgreedIds.push(uid);
          cur.optIn.step5Agreed = cur.optIn.step5MemberAgreedIds.length >= activeDevCount;
        }
        if (patch.optIn.revokeStep5) {
          cur.optIn.step5Agreed = false;
          cur.optIn.step5MemberAgreedIds = cur.optIn.step5MemberAgreedIds.filter((x) => x !== uid);
        }
      }
      if (patch?.imageBoard && typeof patch.imageBoard === "object") {
        if (!cur.imageBoard) cur.imageBoard = { displayTitle: cur.title, catchcopy: "", intro: "", album: [], cards: [] };
        const p = patch.imageBoard;
        if (typeof p.displayTitle === "string") cur.imageBoard.displayTitle = p.displayTitle.slice(0, 80);
        if (typeof p.catchcopy === "string") cur.imageBoard.catchcopy = p.catchcopy.slice(0, 90);
        if (typeof p.intro === "string") cur.imageBoard.intro = p.intro.slice(0, 300);
        if (p.addAlbum?.url) {
          cur.imageBoard.album.push({ id: "alb-" + Date.now(), stage: p.addAlbum.stage || "試作", caption: p.addAlbum.caption || "", url: p.addAlbum.url, visible: true, date: todayYmd() });
        }
        if (p.toggleAlbumVisibleId) {
          cur.imageBoard.album = cur.imageBoard.album.map((a) => (a.id === p.toggleAlbumVisibleId ? { ...a, visible: !a.visible } : a));
        }
        if (p.updateAlbum?.id) {
          cur.imageBoard.album = cur.imageBoard.album.map((a) => (a.id === p.updateAlbum.id ? { ...a, stage: p.updateAlbum.stage ?? a.stage, caption: p.updateAlbum.caption ?? a.caption } : a));
        }
        if (p.removeAlbumId) cur.imageBoard.album = cur.imageBoard.album.filter((a) => a.id !== p.removeAlbumId);
        if (p.addCard && (p.addCard.title || p.addCard.body)) {
          cur.imageBoard.cards.unshift({ id: "ibc-" + Date.now(), kind: p.addCard.kind || "こだわり", title: p.addCard.title || "紹介ポイント", body: p.addCard.body || "", visible: true });
        }
        if (p.updateCard?.id) {
          cur.imageBoard.cards = cur.imageBoard.cards.map((c) => (c.id === p.updateCard.id ? { ...c, kind: p.updateCard.kind ?? c.kind, title: p.updateCard.title ?? c.title, body: p.updateCard.body ?? c.body } : c));
        }
        if (p.toggleCardVisibleId) {
          cur.imageBoard.cards = cur.imageBoard.cards.map((c) => (c.id === p.toggleCardVisibleId ? { ...c, visible: !c.visible } : c));
        }
        if (p.removeCardId) cur.imageBoard.cards = cur.imageBoard.cards.filter((c) => c.id !== p.removeCardId);
      }
      if (patch?.answerBiteQuest?.id) {
        const q = patch.answerBiteQuest;
        cur.biteQuests = (cur.biteQuests || []).filter((x) => x.id !== q.id);
        cur.biteQuests.unshift({ id: q.id, question: q.question || "", answer: q.answer || "", param: q.param || "taste", at: todayYmd() });
        if (q.autoMemo) {
          if (!Array.isArray(cur.decisionMemos)) cur.decisionMemos = [];
          cur.decisionMemos.unshift({ id: "dm-bq-" + Date.now(), text: q.autoMemo, date: todayYmd() });
        }
      }
      if (patch?.addVoiceFeedback?.label) {
        if (!Array.isArray(cur.voiceCounts)) cur.voiceCounts = [];
        const hit = cur.voiceCounts.find((v) => v.label === patch.addVoiceFeedback.label);
        if (hit) hit.count = Number(hit.count || 0) + 1;
        else cur.voiceCounts.push({ id: "vc-" + Date.now(), label: patch.addVoiceFeedback.label, count: 1, tone: patch.addVoiceFeedback.tone || "improve" });
      }
      if (patch?.addPosPoint?.name) {
        if (!Array.isArray(cur.posPoints)) cur.posPoints = [];
        cur.posPoints.push({
          id: "pp-" + Date.now(),
          name: patch.addPosPoint.name,
          x: Math.max(8, Math.min(92, Number(patch.addPosPoint.x ?? 50))),
          y: Math.max(8, Math.min(92, Number(patch.addPosPoint.y ?? 50))),
          isSelf: Boolean(patch.addPosPoint.isSelf)
        });
      }
      if (patch?.removePosPointId) cur.posPoints = (cur.posPoints || []).filter((p) => p.id !== patch.removePosPointId);
      if (patch?.newRoomMessage) {
        if (!Array.isArray(cur.messages)) cur.messages = [];
        cur.messages.push({ id: "rm-" + Date.now(), author: myName, body: patch.newRoomMessage, time: "たった今", isMine: true });
      }
      if (patch?.addCalendarEvent?.title) {
        if (!Array.isArray(cur.calendarEvents)) cur.calendarEvents = [];
        cur.calendarEvents.push({ id: "ev-" + Date.now(), date: patch.addCalendarEvent.date || todayYmd(), title: patch.addCalendarEvent.title });
      }
      if (patch?.removeCalendarEventId) cur.calendarEvents = (cur.calendarEvents || []).filter((e) => e.id !== patch.removeCalendarEventId);
      if (patch?.addPoll?.title && patch.addPoll.optA && patch.addPoll.optB) {
        if (!Array.isArray(cur.polls)) cur.polls = [];
        cur.polls.unshift({
          id: "pl-" + Date.now(),
          title: patch.addPoll.title,
          deadlineLabel: "あと3日",
          isPublicBranch: false,
          options: [
            { key: "A", label: patch.addPoll.optA, votes: 0 },
            { key: "B", label: patch.addPoll.optB, votes: 0 }
          ],
          myVote: ""
        });
      }
      if (patch?.closePollPublicId) {
        cur.polls = (cur.polls || []).map((p) => (p.id === patch.closePollPublicId ? { ...p, isPublicBranch: false } : p));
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
      if (patch?.removePollId) cur.polls = (cur.polls || []).filter((p) => p.id !== patch.removePollId);
      if (patch?.addTodo?.text) {
        if (!Array.isArray(cur.todos)) cur.todos = [];
        cur.todos.unshift({ id: "td-" + Date.now(), text: patch.addTodo.text, assignee: patch.addTodo.assignee || myName, done: false });
      }
      if (patch?.toggleTodoId) cur.todos = (cur.todos || []).map((t) => (t.id === patch.toggleTodoId ? { ...t, done: !t.done } : t));
      if (patch?.removeTodoId) cur.todos = (cur.todos || []).filter((t) => t.id !== patch.removeTodoId);
      if (patch?.addDecisionMemo) {
        if (!Array.isArray(cur.decisionMemos)) cur.decisionMemos = [];
        cur.decisionMemos.unshift({ id: "dm-" + Date.now(), text: patch.addDecisionMemo, date: todayYmd() });
      }
      if (patch?.removeDecisionMemoId) cur.decisionMemos = (cur.decisionMemos || []).filter((m) => m.id !== patch.removeDecisionMemoId);
      if (patch?.marketPos) cur.marketPos = { ...(cur.marketPos || {}), ...patch.marketPos };
      if (patch?.addTreeGoal?.goal && patch.addTreeGoal.action) {
        if (!Array.isArray(cur.treeGoals)) cur.treeGoals = [];
        cur.treeGoals.unshift({ id: "tg-" + Date.now(), goal: patch.addTreeGoal.goal, action: patch.addTreeGoal.action });
      }
      if (patch?.removeTreeGoalId) cur.treeGoals = (cur.treeGoals || []).filter((t) => t.id !== patch.removeTreeGoalId);
      if (patch?.addWhy?.problem) {
        if (!Array.isArray(cur.whyList)) cur.whyList = [];
        cur.whyList.unshift({ id: "wy-" + Date.now(), problem: patch.addWhy.problem, whys: patch.addWhy.whys || [], countermeasure: patch.addWhy.countermeasure || "" });
      }
      if (patch?.removeWhyId) cur.whyList = (cur.whyList || []).filter((w) => w.id !== patch.removeWhyId);
      if (patch?.addProtoAB?.recipe) {
        if (!Array.isArray(cur.protoAB)) cur.protoAB = [];
        cur.protoAB.unshift({ id: "ab-" + Date.now(), label: patch.addProtoAB.label || "新案", recipe: patch.addProtoAB.recipe, costYen: Number(patch.addProtoAB.costYen || 0), rating: patch.addProtoAB.rating || "評価待ち", adopted: false });
      }
      if (patch?.adoptProtoId) cur.protoAB = (cur.protoAB || []).map((p) => ({ ...p, adopted: p.id === patch.adoptProtoId }));
      if (patch?.addNote) {
        if (!Array.isArray(cur.boardNotes)) cur.boardNotes = [];
        cur.boardNotes.unshift({ id: "bn-" + Date.now(), tone: patch.addNote.tone || "cream", text: patch.addNote.text });
      }
      if (patch?.removeNoteId) cur.boardNotes = (cur.boardNotes || []).filter((n) => n.id !== patch.removeNoteId);
      if (patch?.cost) cur.cost = { ...cur.cost, ...patch.cost };
      if (patch?.toggleCheckId) cur.checks = (cur.checks || []).map((c) => (c.id === patch.toggleCheckId ? { ...c, done: !c.done } : c));
      if (typeof patch?.agreementText === "string" && patch.agreementText !== cur.agreement.text) {
        cur.agreement = { rev: Number(cur.agreement.rev || 1) + 1, text: patch.agreementText, agreedCount: 0, totalMembers: activeDevCount, agreed: false };
      }
      if (patch?.confirmAgreement) {
        cur.agreement.agreed = true;
        cur.agreement.agreedCount = Math.min(activeDevCount, Number(cur.agreement.agreedCount || 0) + 1);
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
