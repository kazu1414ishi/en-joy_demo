/* =========================================================
   EN•joy 役立ち Main JS (js/base_season_main.js) v2.6
   ・上タブ3つ：旬のもの ｜ レシピ・献立 ｜ ニュース・マルシェ
     ├ ① 旬のもの：マーキー背景＋横スクロール月ダイヤル＋3列(PC4列)正方形図鑑
     │    ＋非出荷%＆規格外が多い順＋八訂カルテ(保存3枠＆【形状×加熱】調理法マトリックス)＋旬写真投票
     ├ ② レシピ・献立：
     │    ・1週間＆栄養（リアルタイムPFC・月〜日×朝昼夜×5スロット・相性ピッカー）
     │    ・親レシピ統合（基本のからあげ方式・初代→定番昇格・3段表記ゆれ吸収・洗い物オートタグ）
     │    ・味こさ自動メーター＆構造系固定の1タップ濃度変換（マイ味覚オートフィット）
     │    ・🎯 2ヶ月先WANTED ＆ 📸 写真ポイ投げ × 🕵️ 特定班ボード
     │    ・🧩 並び替え工程ブロック投稿（4骨組み型・1枠自動分解・安全加熱警告・突合Lint・類似重複ガード）
     │    ・🍳 クッキングモード（Wake Lock自動再取得・ズレないタイマー・途中分岐）＆ ⚡ 5秒つくったレポ
     │    ・売り場別自動合算買物＆ご近所チラシ＆楽天/Amazon
     └ ③ ニュース・マルシェ：農食ニュース・関西マルシェ日程・包装＆法規しらべ
   ========================================================= */

(function () {
  "use strict";

  const SEC = window.ENJOY_SECURITY;
  const STORE = window.ENJOY_STORE;
  const SHELL = window.ENJOY_SHELL;

  if (!SEC || !STORE || !SHELL) return;

  // ---------------------------------------------------------
  // 1. 画面状態 ＆ 共通定数・マスター定義
  // ---------------------------------------------------------
  let mainSubTab = "seasonal";        // 'seasonal' | 'recipe' | 'news'
  let selectedMonth = new Date().getMonth() + 1;
  let shunCat = "all";                // 'all' | 'veg' | 'fruit' | 'fish'
  let shunSortWaste = false;

  let recipeSubMode = "weekly";       // 'weekly' | 'recipes' | 'discover' | 'shopping'
  let recipeCatFilter = "all";        // 'all' | 'main' | 'side' | 'soup' | 'staple' | 'prep' | 'branch'
  let recipeEquipFilter = "all";      // 'all' | 'microwave' | 'onepan' | 'noknife' | 'nofire'
  let recipeSortMode = "score";       // 'score' | 'pioneer' | 'quick'
  let recipePantryOnly = false;
  let recipeSearchQ = "";
  let selectedVariantByGroup = {};    // parentKey -> recipeId

  let selectedDayIdx = 0;             // 0=月 〜 6=日
  let selectedMealKey = "dinner";     // 'breakfast' | 'lunch' | 'dinner'
  let nutScope = "day";               // 'day' | 'week'
  let weeklyViewMode = "my";          // 'my' | 'shared'
  let lastImportedPlanTitle = "";     // 取り込んだ献立のクレジット自動引き継ぎ用
  let ftaSelectedIng = "大根";        // 🌳 料理FTAツリー選択食材
  let ftaNutFocus = "all";            // 'all' | 'calc' | 'iron' | 'vitD' | 'vitC' | 'p'

  const COOK_STYLE_DEFS = Object.freeze({
    repeat:  { id: "repeat",  label: "🔁 忙しい固定ローテ", desc: "平日2パターン＆流用で最速" },
    variety: { id: "variety", label: "🌈 毎日変えたい派",   desc: "連続被りなしで7日満喫" },
    branch:  { id: "branch",  label: "🔀 派生・展開派",     desc: "同じ仕込み・食材を連続活用" }
  });

  const FTA_HEAT_META = Object.freeze({
    steam: { label: "♨️ 蒸す・レンチン", sci: "VitC残存約85%◎・油控えめ" },
    boil:  { label: "🍲 煮る・汁物・鍋", sci: "汁ごと摂れば水溶性栄養流出ゼロ" },
    stir:  { label: "🍳 焼く・炒める",   sci: "油で脂溶性ビタミンの吸収率アップ" },
    fry:   { label: "🍤 揚げる・揚げ焼", sci: "エネルギー補給◎・成長期ボリューム枠" },
    raw:   { label: "🥗 生・和える",     sci: "VitC・酵素そのまま残存100%" }
  });

  const FTA_SHAPE_META = Object.freeze({
    bite:  "🔪 ひと口大・乱切り",
    slice: "🔪 薄切り・いちょう・千切り",
    mince: "🔪 みじん切り（苦手食材隠し◎）",
    grate: "🥣 すりおろし・ペースト",
    rough: "✋ 手ちぎり・丸ごと（包丁いらず）"
  });

  const FTA_STYLE_META = Object.freeze({
    jp:   "🇯🇵 和食",
    west: "🥖 洋食",
    any:  "🌏 中華・多国籍・万能"
  });


  const ALLERGEN_DEFS = Object.freeze([
    { id: "卵",     kw: /卵|たまご|玉子|マヨネーズ|オムレツ|だし巻き/ },
    { id: "乳",     kw: /牛乳|チーズ|バター|ヨーグルト|クリーム|ミルク|生クリーム/ },
    { id: "小麦",   kw: /小麦|パン|トースト|うどん|パスタ|麺|薄力粉|パン粉|グラタン/ },
    { id: "えび",   kw: /えび|エビ|海老/ },
    { id: "かに",   kw: /かに|カニ|蟹/ },
    { id: "そば",   kw: /そば|蕎麦/ },
    { id: "落花生", kw: /落花生|ピーナッツ/ },
    { id: "くるみ", kw: /くるみ|クルミ|胡桃/ }
  ]);

  const GOAL_PRESETS = Object.freeze({
    standard: { label: "標準（1850kcal）", kcal: 1850 },
    light:    { label: "軽め（1550kcal）", kcal: 1550 },
    active:   { label: "しっかり（2250kcal）", kcal: 2250 },
    child:    { label: "子ども目安（1400kcal）", kcal: 1400 }
  });

  const QUICK_MEAL_SPECS = Object.freeze({
    eatout: { label: "🍱 外食・社食", kcal: 650, p: 24, f: 22, c: 82, saltG: 3.0, vitD: 15, vitC: 15, iron: 15, fiber: 15, calc: 15 },
    light:  { label: "☕ 軽食",       kcal: 320, p: 11, f: 10, c: 44, saltG: 1.4, vitD: 8,  vitC: 10, iron: 8,  fiber: 10, calc: 12 },
    skip:   { label: "⏭️ 食べない",   kcal: 0,   p: 0,  f: 0,  c: 0,  saltG: 0,   vitD: 0,  vitC: 0,  iron: 0,  fiber: 0,  calc: 0 }
  });

  // 買物リスト単位統一テーブル（g と 本/玉/束/株 の混在を1行へ自動合算）
  const UNIT_CANONICAL_RULES = Object.freeze([
    { kw: /大根(?!の葉)/, unit: "本", grams: 1000 },
    { kw: /白菜/,         unit: "玉", grams: 2000 },
    { kw: /ほうれん草/,   unit: "束", grams: 200 },
    { kw: /春菊|菊菜/,    unit: "束", grams: 150 },
    { kw: /ブロッコリー/, unit: "株", grams: 250 },
    { kw: /長ねぎ/,       unit: "本", grams: 100 }
  ]);

  function getSafeFamilyProfile(data) {
    const fp = data?.familyProfile || {};
    return {
      servings: Math.max(0.5, Math.min(8, Math.round(Number(fp.servings || 2) * 2) / 2)),
      goalPreset: GOAL_PRESETS[fp.goalPreset] ? fp.goalPreset : "standard",
      kcalGoal: Number(fp.kcalGoal || GOAL_PRESETS[fp.goalPreset]?.kcal || 1850),
      cookStyle: COOK_STYLE_DEFS[fp.cookStyle] ? fp.cookStyle : "variety",
      allergens: Array.isArray(fp.allergens) ? fp.allergens : [],
      ngIngredients: Array.isArray(fp.ngIngredients) ? fp.ngIngredients : [],
      stapleItems: Array.isArray(fp.stapleItems) && fp.stapleItems.length ? fp.stapleItems : ["牛乳", "卵", "納豆", "食パン", "バナナ"],
      members: Array.isArray(fp.members) ? fp.members : [],
      portionOverrides: fp.portionOverrides && typeof fp.portionOverrides === "object" ? fp.portionOverrides : null,
      localPrefWeights: fp.localPrefWeights && typeof fp.localPrefWeights === "object" ? fp.localPrefWeights : {}
    };
  }

  function getEffectiveTasteMult(r, myTastePref) {
    if (typeof STORE.getEffectiveTasteMult === "function") {
      return STORE.getEffectiveTasteMult(r, myTastePref);
    }
    const pref = ["thin", "normal", "thick"].includes(myTastePref) ? myTastePref : "normal";
    const s = Number(r?.saltG || 0);
    const baseCode = s <= 1.1 ? "thin" : s <= 1.8 ? "normal" : "thick";
    if (pref === "thick" && baseCode === "thin") return 1.25;
    if (pref === "thin" && baseCode === "thick") return 0.8;
    return 1.0;
  }

  function detectRecipeAllergensDetailed(r, familyProfile) {
    if (typeof STORE.detectAllergensDetailed === "function") {
      return STORE.detectAllergensDetailed(r, familyProfile);
    }
    if (!r || !familyProfile) return { direct: [], hidden: [] };
    const blob = [
      r.title || "",
      ...(r.ingredients || []).map((i) => i.name || ""),
      ...(r.seasonings || []).map((s) => s.name || "")
    ].join(" ");
    const direct = [];
    (familyProfile.allergens || []).forEach((al) => {
      const def = ALLERGEN_DEFS.find((x) => x.id === al);
      if (def && def.kw.test(blob)) direct.push(al);
    });
    (familyProfile.ngIngredients || []).forEach((ng) => {
      const clean = String(ng || "").trim();
      if (clean && blob.includes(clean) && !direct.includes(clean)) direct.push(clean);
    });
    return { direct, hidden: [] };
  }

  // 自動編成・1タップ補完からのハード除外は「直接アレルゲン（direct）」のみ対象にする
  function detectRecipeAllergens(r, familyProfile) {
    return detectRecipeAllergensDetailed(r, familyProfile).direct;
  }

  function matchFridgeForRecipe(r, fridgeItems) {
    if (!r || !Array.isArray(fridgeItems) || !fridgeItems.length) {
      return { urgentHits: [], stockHits: [] };
    }
    const ingBlob = (r.ingredients || []).map((i) => i.name || "").join(" ") + " " + (r.title || "");
    const urgentHits = [];
    const stockHits = [];
    fridgeItems.forEach((fr) => {
      const raw = String(fr.name || "").trim();
      if (!raw) return;
      const short = raw.replace(/冬|霜降り|ちぢみ|新|香り|完熟|無添加|薄切り|切り身/g, "").slice(0, 4);
      if (ingBlob.includes(raw) || (short.length >= 2 && ingBlob.includes(short))) {
        stockHits.push(raw);
        if (fr.urgent) urgentHits.push(raw);
      }
    });
    return { urgentHits, stockHits };
  }

  function isItemInFridge(itemName, fridgeItems) {
    const target = String(itemName || "").trim();
    if (!target || !Array.isArray(fridgeItems)) return null;
    const shortT = target.replace(/冬|霜降り|ちぢみ|新|香り|完熟|無添加|薄切り|切り身/g, "");
    return (
      fridgeItems.find((fr) => {
        const fn = String(fr.name || "").trim();
        const shortF = fn.replace(/冬|霜降り|ちぢみ|新|香り|完熟|無添加|薄切り|切り身/g, "");
        return fn && (target.includes(fn) || fn.includes(target) || (shortF.length >= 2 && shortT.includes(shortF)));
      }) || null
    );
  }


  let newsSubMode = "news";
  let scienceGenreFilter = "all";
  let weekPanelOpen = false;
  let strategyOpen = false;
  let strategyMix = { chicken: 2, pork: 3, fish: 0, noodle: 0 };
  let strategyPillars = ["大根", "白菜"];
  let weekBoardPane = "timeline";
  let cookedPlanKeys = [];
  let nutPersonIdx = -1;
  let householdTab = "pantry";
  let timelineDetailDay = -1;
  let strategyStyle = "full";
  let makeListGroupBy = "prep";
  let builderMode = "";
  let builderPickedIngs = [];
  let builderPickedFavs = [];
  let builderAutoMood = "fav";
  let builderAnchorRecId = "";
  let builderSecondRecId = "";
  let builderBudgetMode = "budget";
  let builderIngFilter = "all";
  let builderSortBy = "season";
  let builderStep = 1;
  let builderCat = "";
  let builderPair = "";
  let builderCookDays = 5;
  let builderDerived = null;
  let expandedScienceId = "";           // 'news' | 'marche' | 'guide'
  let v4HubMode = "current";            // 'current' | 'my_lists' | 'public_lists'
  let v4CurrentPane = "set";            // 'set' | 'prep'
  let v4BuilderOpen = false;
  let v4ShowDayAssignFor = "";
  let _v4WorkingDraft = null;
  let marcheAreaFilter = "all";

  // クッキングモード用ランタイム（モーダル終了時に必ず掃除）
  let cookTimerInterval = null;
  let cookWakeLock = null;
  let cookVisHandler = null;

  const MONTH_EN = Object.freeze([
    "", "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
    "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
  ]);
  const DAYS_JP = Object.freeze(["月", "火", "水", "木", "金", "土", "日"]);
  const MEAL_DEFS = Object.freeze([
    { key: "breakfast", label: "朝" },
    { key: "lunch",     label: "昼" },
    { key: "dinner",    label: "夜" }
  ]);
  const SLOT_DEFS = Object.freeze([
    { key: "main",   label: "主菜",   accept: ["main"] },
    { key: "side",   label: "副菜",   accept: ["side", "prep"] },
    { key: "soup",   label: "みそ汁", accept: ["soup"] },
    { key: "staple", label: "ご飯",   accept: ["staple"] }
  ]);
  const AISLE_ORDER = Object.freeze(["青果", "肉・魚", "日配・乳製品", "調味料", "その他"]);
  const MARCHE_AREAS = Object.freeze([
    { id: "all", label: "すべて" },
    { id: "枚方", label: "枚方" },
    { id: "寝屋川", label: "寝屋川" },
    { id: "大阪", label: "大阪" },
    { id: "京都", label: "京都" }
  ]);

  // 食材カルテ：【形状×加熱】調理法マトリックス定義
  const COOK_MATRIX_DEFS = Object.freeze([
    { key: "stir",   label: "🍳 焼く・炒める", kw: /焼|炒|ソテー|グリル|きんぴら|ふりかけ/ },
    { key: "simmer", label: "🍲 煮る・鍋・汁", kw: /煮|鍋|みそ汁|スープ|とろみ汁|みぞれ/ },
    { key: "steam",  label: "♨️ 蒸す・レンチン", kw: /蒸|レンジ|チン|グラタン/ },
    { key: "fry",    label: "🍤 揚げる・揚げ焼", kw: /揚|からあげ|唐揚|フリット|チップス/ },
    { key: "raw",    label: "🥗 生・和える",   kw: /和え|サラダ|コールスロー|おひたし|浅漬|そのまま/ },
    { key: "shape",  label: "🥣 おろす・乾燥・加工", kw: /おろし|すり|ミンチ|ペースト|ジャム|乾燥|干し/ }
  ]);

  // 3大工程マスター（下準備・調理タイマー・黄金比味付け）
  const PREP_PRESETS = Object.freeze([
    { label: "ひと口大に切る", text: "食べやすいひと口大に切る" },
    { label: "いちょう切り", text: "火が通りやすいよう薄めのいちょう切りにする" },
    { label: "ざく切り", text: "大きめのざく切りにする" },
    { label: "キッチンバサミで切る", text: "ポリ袋の上からキッチンバサミで切る（まな板不要）" },
    { label: "手でちぎる", text: "包丁を使わず手で食べやすくちぎる" },
    { label: "すりおろす", text: "皮ごとよく洗ってすりおろす" },
    { label: "塩もみ・水切り", text: "塩少々で揉んで5分置き、水気を絞る" },
    { label: "霜降り・湯通し", text: "熱湯を回しかけて臭みとアクを落とす" }
  ]);

  const COOK_PRESETS = Object.freeze([
    { label: "中火で炒める(5分)", text: "フライパンで中火5分、焼き色がつくまで炒める", sec: 300 },
    { label: "蓋して蒸し焼き(8分)", text: "蓋をして弱〜中火で8分蒸し焼きにする", sec: 480 },
    { label: "鍋で煮込む(12分)", text: "鍋に材料と煮汁を入れ、中弱火で12分煮込む", sec: 720 },
    { label: "レンジ600W加熱(3分)", text: "耐熱容器にふんわりラップをし600Wで3分加熱", sec: 180 },
    { label: "揚げる・揚げ焼き(4分)", text: "170℃の油（または多めの油）で4分カリッと揚げる", sec: 240 },
    { label: "トースターで焼く(6分)", text: "トースターでこんがり焼き目がつくまで6分焼く", sec: 360 },
    { label: "余熱で保温(10分)", text: "火を止めて蓋をしたまま10分置き、味を染み込ませる", sec: 600 },
    { label: "和えるだけ(火不使用)", text: "ボウルで全体をサッと和えて完成", sec: 0 }
  ]);

  const GOLDEN_SEASONINGS = Object.freeze([
    {
      id: "wafukara", label: "和風甘辛", saltG: 1.6,
      text: "しょうゆ大1・本みりん大1・料理酒大1を加えて煮絡める",
      items: [
        { name: "しょうゆ", qtyText: "大さじ1", role: "taste" },
        { name: "本みりん", qtyText: "大さじ1", role: "taste" },
        { name: "料理酒", qtyText: "大さじ1", role: "taste" }
      ]
    },
    {
      id: "teriyaki", label: "照り焼き", saltG: 2.0,
      text: "しょうゆ大1.5・本みりん大1.5・砂糖小1で照りよく絡める",
      items: [
        { name: "しょうゆ", qtyText: "大さじ1.5", role: "taste" },
        { name: "本みりん", qtyText: "大さじ1.5", role: "taste" },
        { name: "きび砂糖", qtyText: "小さじ1", role: "taste" }
      ]
    },
    {
      id: "shiokoji", label: "塩麹うま味", saltG: 1.4,
      text: "塩麹大1・ごま油小1を揉み込み（または絡め）て旨みアップ",
      items: [
        { name: "塩麹", qtyText: "大さじ1", role: "taste" },
        { name: "純正ごま油", qtyText: "小さじ1", role: "structure" }
      ]
    },
    {
      id: "yuzupon", label: "ゆずポンさっぱり", saltG: 1.5,
      text: "ポン酢大2とゆず皮（またはおろし生姜）でさっぱり仕上げる",
      items: [
        { name: "無添加ポン酢", qtyText: "大さじ2", role: "taste" }
      ]
    },
    {
      id: "shirodashi", label: "白だしあっさり", saltG: 1.2,
      text: "白だし大1.5と水150mlで素材の味を引き立てる",
      items: [
        { name: "白だし", qtyText: "大さじ1.5", role: "taste" },
        { name: "水", qtyText: "150ml", role: "structure" }
      ]
    },
    {
      id: "mentsuyubutter", label: "めんつゆバター", saltG: 1.8,
      text: "めんつゆ(3倍)大1.5とバター10gを絡めてコク旨に仕上げる",
      items: [
        { name: "めんつゆ(3倍濃縮)", qtyText: "大さじ1.5", role: "taste" },
        { name: "有塩バター", qtyText: "10g", role: "taste" }
      ]
    },
    {
      id: "gomamiso", label: "ごま味噌コク旨", saltG: 1.9,
      text: "合わせみそ大1・本みりん大1・すりごま大1を混ぜて絡める",
      items: [
        { name: "熟成合わせみそ", qtyText: "大さじ1", role: "taste" },
        { name: "本みりん", qtyText: "大さじ1", role: "taste" },
        { name: "いりごま", qtyText: "大さじ1（直前にすると香り3倍）", role: "structure" }
      ]
    },
    {
      id: "pirikara", label: "コチュジャン旨辛", saltG: 2.1,
      text: "コチュジャン大1・しょうゆ小1・ごま油小1でパンチのある味付けに",
      items: [
        { name: "コチュジャン", qtyText: "大さじ1", role: "taste" },
        { name: "しょうゆ", qtyText: "小さじ1", role: "taste" },
        { name: "純正ごま油", qtyText: "小さじ1", role: "structure" }
      ]
    }
  ]);

  // 構造系キーワード（濃度変換時に倍率をかけない安全リスト）
  const STRUCTURE_SEASONING_RE = /片栗粉|米粉|小麦粉|薄力粉|パン粉|揚げ油|サラダ油|米油|ごま油|オリーブ油|油|水|豆乳|牛乳|いりごま|白ごま|黒ごま|ごま/;
  // 要中心加熱食材キーワード（安全加熱チェック用）
  const HEAT_CORE_ING_RE = /鶏|とり|豚|ぶた|牛|挽肉|ひき肉|ミンチ|牡蠣|かき|二枚貝|あさり|しじみ|レバー/;

  function cleanupCookingRuntime() {
    if (cookTimerInterval) {
      clearInterval(cookTimerInterval);
      cookTimerInterval = null;
    }
    if (cookVisHandler) {
      document.removeEventListener("visibilitychange", cookVisHandler);
      cookVisHandler = null;
    }
    if (cookWakeLock) {
      try { cookWakeLock.release(); } catch {}
      cookWakeLock = null;
    }
  }

  function safeImgSrc(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^data:image\/(webp|png|jpeg|svg\+xml);/i.test(raw)) return raw;
    return SEC.sanitizeUrl(raw);
  }

  function openSafeModal(title, html, onMount) {
    cleanupCookingRuntime();
    const bd = document.getElementById("commonModalBackdrop");
    if (bd) bd.style.zIndex = "220";
    const toast = document.getElementById("commonToast");
    if (toast) toast.style.zIndex = "260";
    SHELL.openModal(title, html, onMount);
  }

  function getAreaShort(myArea) {
    const raw = String(myArea || "大阪府 枚方市・寝屋川市");
    return raw.split(/[・,、]/)[0].trim() || "大阪府 寝屋川市";
  }

  function normalizeAisle(raw) {
    const s = String(raw || "");
    if (/野菜|果物|青果/.test(s)) return "青果";
    if (/魚|肉/.test(s)) return "肉・魚";
    if (/乳|大豆|卵|日配/.test(s)) return "日配・乳製品";
    if (/調味/.test(s)) return "調味料";
    return AISLE_ORDER.includes(s) ? s : "その他";
  }

  function buildOpsAffUrls(keyword) {
    const q = encodeURIComponent(keyword);
    return {
      rakuten: `https://search.rakuten.co.jp/search/mall/${q}/`,
      amazon: `https://www.amazon.co.jp/s?k=${q}`
    };
  }

  // ---------------------------------------------------------
  // 2. 表記ゆれ3段吸収・親レシピ統合・評価スコア・味こさ＆濃度変換エンジン
  // ---------------------------------------------------------
  const DISH_SYNONYMS = Object.freeze([
    [/唐揚|から揚|カラアゲ|からあげ|ザンギ/g, "からあげ"],
    [/油淋鶏|ユーリンチー|ゆーりんちー/g, "ゆーりんちー"],
    [/ぶり大根|ブリ大根|鰤大根/g, "ぶりだいこん"],
    [/肉じゃが|肉ジャガ/g, "にくじゃが"],
    [/きんぴら|キンピラ|金平/g, "きんぴら"],
    [/おひたし|お浸し/g, "おひたし"],
    [/味噌汁|みそ汁|お味噌汁|おみそ汁/g, "みそしる"],
    [/しょう油|醤油/g, "しょうゆ"],
    [/ザラメ|ざらめ/g, "ざらめ"]
  ]);

  function normalizeDishKey(rawTitle) {
    let s = String(rawTitle || "").trim().toLowerCase();
    // 全角英数・空白正規化
    s = s.replace(/[！!？?♪★☆・（）()「」『』【】\s ]/g, "");
    // カタカナ→ひらがな
    s = s.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    // 飾り語除去
    s = s.replace(/基本の|絶品|簡単|かんたん|時短|わが家の|我が家の|究極の|やみつき|ポリ袋で洗い物ゼロ|冷めてもザクザク/g, "");
    DISH_SYNONYMS.forEach(([re, rep]) => {
      s = s.replace(re, rep);
    });
    return s.slice(0, 24) || "dish";
  }

  function getRecipeParentKey(r) {
    if (r.parentDishId) return r.parentDishId;
    const norm = normalizeDishKey(r.parentTitle || r.title);
    if (norm.includes("からあげ")) return "dish-karaage";
    return "dish-" + norm;
  }

  function getTasteLevelInfo(saltG) {
    const s = Number(saltG || 0);
    if (s <= 1.1) return { code: "thin",   cls: "is-thin",   label: "🍃 あっさり薄味" };
    if (s <= 1.8) return { code: "normal", cls: "is-normal", label: "👌 ちょうど標準" };
    if (s <= 2.4) return { code: "thick",  cls: "is-thick",  label: "🍚 ごはんが進む濃いめ" };
    return { code: "rich", cls: "is-rich", label: "🍺 ガツンと濃厚" };
  }

  function isStructureSeasoning(sg) {
    if (sg?.role === "structure") return true;
    if (sg?.role === "taste") return false;
    return STRUCTURE_SEASONING_RE.test(String(sg?.name || ""));
  }

  function scaleQtyText(qtyText, mult) {
    if (Math.abs(mult - 1) < 0.01) return String(qtyText || "");
    return String(qtyText || "").replace(/(\d+(?:\.\d+)?)/g, (m) => {
      const val = Math.round(parseFloat(m) * mult * 10) / 10;
      return String(val);
    });
  }

  function getRecipeBlocks(r) {
    if (Array.isArray(r.blocks) && r.blocks.length) return r.blocks;
    const out = [];
    if (Array.isArray(r.sharedSteps)) {
      r.sharedSteps.forEach((s) => out.push({ type: "prep", label: "共通仕込み", text: s, timerSec: extractSecFromText(s) }));
    }
    if (r.branchPoint) {
      out.push({ type: "branch", label: "途中分岐", text: r.branchPoint, timerSec: 0 });
    }
    (r.steps || []).forEach((s, idx) => {
      const sec = extractSecFromText(s);
      const isSeason = /しょうゆ|醤油|みそ|味噌|塩麹|ポン酢|みりん|タレ|味付け|絡め/.test(s);
      const isPrep = idx === 0 && /切|ちぎ|おろし|洗|塩もみ|下茹|霜降り/.test(s);
      out.push({
        type: isPrep ? "prep" : isSeason && sec === 0 ? "season" : "cook",
        label: isPrep ? "下準備" : isSeason && sec === 0 ? "味付け" : "調理",
        text: s,
        timerSec: sec
      });
    });
    return out;
  }

  function extractSecFromText(text) {
    const s = String(text || "");
    const mMin = s.match(/(\d+(?:\.\d+)?)\s*分/);
    const mSec = s.match(/(\d+)\s*秒/);
    let total = 0;
    if (mMin) total += Math.round(parseFloat(mMin[1]) * 60);
    if (mSec) total += parseInt(mSec[1], 10);
    return total;
  }

  function detectAutoEquipTags(r) {
    const blocks = getRecipeBlocks(r);
    const blob = blocks.map((b) => `${b.label || ""} ${b.text || ""}`).join(" ") + " " + (r.title || "") + " " + ((r.equipList || []).join(" "));
    const tags = [];
    if (/レンジ|600W|500W|チン/.test(blob) && !/フライパン|鍋|揚|グリル|トースター/.test(blob)) {
      tags.push({ id: "microwave", label: "⚡ レンチン完結" });
    }
    if (/フライパン/.test(blob) && !/鍋|トースター|グリル/.test(blob)) {
      tags.push({ id: "onepan", label: "🍳 フライパン1つ" });
    }
    if (/ハサミ|ちぎ|包丁いらず|まな板不要|そのまま/.test(blob) || !/切|千切り|みじん|いちょう/.test(blob)) {
      tags.push({ id: "noknife", label: "✂️ 包丁いらず" });
    }
    if (/和え|そのまま|かけるだけ/.test(blob) && !/炒|煮|焼|揚|蒸|茹|レンジ|トースター|グリル/.test(blob)) {
      tags.push({ id: "nofire", label: "🥗 火を使わない" });
    }
    return tags;
  }

  function computeRecipeStats(recipeId, allReports) {
    const list = (allReports || []).filter((x) => x.recipeId === recipeId);
    const count = list.length;
    const againCnt = list.filter((x) => x.repeat === "again").length;
    const perfectCnt = list.filter((x) => x.accuracy === "perfect").length;
    const thinCnt = list.filter((x) => x.accuracy === "thin").length;
    const thickCnt = list.filter((x) => x.accuracy === "thick").length;
    const easyCnt = list.filter((x) => x.effort === "easy").length;
    // 母数が少なくても正当評価される補正スコア（Prior: 1.5件分の標準値）
    const qualityScore = Math.round((((againCnt + perfectCnt) + 1.5) / (count * 2 + 2.5)) * 100);
    const myLastMemo = list.find((x) => x.isMine && x.memo)?.memo || "";
    let tasteVoice = "";
    if (count > 0) {
      if (thinCnt > perfectCnt && thinCnt >= thickCnt) tasteVoice = "やや薄めと感じる声多め";
      else if (thickCnt > perfectCnt && thickCnt > thinCnt) tasteVoice = "しっかり濃いめとの声多め";
      else tasteVoice = `再現度◎ ${Math.round((perfectCnt / count) * 100)}%`;
    }
    return {
      count,
      againRate: count ? Math.round((againCnt / count) * 100) : 0,
      perfectRate: count ? Math.round((perfectCnt / count) * 100) : 0,
      easyRate: count ? Math.round((easyCnt / count) * 100) : 0,
      qualityScore,
      tasteVoice,
      myLastMemo,
      reports: list
    };
  }

  function groupRecipesByParent(recipes, allReports) {
    const map = new Map();
    (recipes || []).forEach((r) => {
      const pKey = getRecipeParentKey(r);
      if (!map.has(pKey)) {
        map.set(pKey, {
          parentKey: pKey,
          parentTitle: r.parentTitle || r.title,
          variants: []
        });
      }
      const g = map.get(pKey);
      if (r.parentTitle) g.parentTitle = r.parentTitle;
      g.variants.push({
        recipe: r,
        stats: computeRecipeStats(r.id, allReports),
        equipTags: detectAutoEquipTags(r)
      });
    });

    // 各グループ内で「リピ×再現度スコア」が最高の1品を自動で代表（みんなの定番）へ昇格
    const groups = [];
    map.forEach((g) => {
      g.variants.sort((a, b) => {
        if (b.stats.count > 0 || a.stats.count > 0) {
          if (b.stats.qualityScore !== a.stats.qualityScore) return b.stats.qualityScore - a.stats.qualityScore;
        }
        return (b.recipe.isOfficial ? 1 : 0) - (a.recipe.isOfficial ? 1 : 0);
      });
      g.bestScore = g.variants[0]?.stats.qualityScore || 60;
      g.totalReports = g.variants.reduce((s, v) => s + v.stats.count, 0);
      g.minTime = Math.min(...g.variants.map((v) => Number(v.recipe.timeMin || 15)));
      groups.push(g);
    });
    return groups;
  }

  // ---------------------------------------------------------
  // 3. リアルタイムPFC・栄養計算 ＆ 7日献立プリセット・自動合算エンジン（v2.7）
  // ---------------------------------------------------------
  function createEmptyMeal() {
    return { main: "", side: "", soup: "", staple: "", extras: [], quickMode: "", isLeftover: false };
  }

  function buildPresetWeekMeals(goal) {
    const bfJp = () => ({ main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"], quickMode: "", isLeftover: false });
    const bfWest = () => ({ main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-3"], quickMode: "", isLeftover: false });

    if (goal === "protein") {
      return [
        { breakfast: bfJp(),   lunch: { main: "rec-4", side: "rec-side-4", soup: "", staple: "stp-zakkoku", extras: [], quickMode: "", isLeftover: false }, dinner: { main: "rec-2", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-2"], quickMode: "", isLeftover: false } },
        { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-1", side: "rec-side-3", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [], quickMode: "", isLeftover: false } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-7", side: "rec-side-4", soup: "rec-soup-tomato", staple: "stp-rice", extras: [], quickMode: "", isLeftover: false } },
        { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-base-a", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"], quickMode: "", isLeftover: false } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-3", side: "rec-side-1", soup: "rec-base-b", staple: "stp-toast", extras: [], quickMode: "", isLeftover: false } },
        { breakfast: bfWest(), lunch: { main: "rec-6", side: "", soup: "rec-5", staple: "stp-udon", extras: [], quickMode: "", isLeftover: false }, dinner: { main: "rec-karaage-shiokoji", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-rice", extras: [], quickMode: "", isLeftover: false } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-2", side: "rec-side-3", soup: "rec-5", staple: "stp-zakkoku", extras: ["rec-prep-2"], quickMode: "", isLeftover: false } }
      ];
    }
    if (goal === "rescue") {
      return [
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-base-a", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"], quickMode: "", isLeftover: false } },
        { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-4", side: "rec-side-2", soup: "rec-base-b", staple: "stp-rice", extras: ["rec-prep-2"], quickMode: "", isLeftover: false } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-6", side: "rec-side-3", soup: "rec-soup-tomato", staple: "stp-zakkoku", extras: [], quickMode: "", isLeftover: false } },
        { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-1", side: "rec-side-1", soup: "rec-5", staple: "stp-rice", extras: ["rec-prep-1"], quickMode: "", isLeftover: false } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-2", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-2"], quickMode: "", isLeftover: false } },
        { breakfast: bfWest(), lunch: { main: "rec-base-a", side: "", soup: "rec-base-b", staple: "stp-udon", extras: [], quickMode: "", isLeftover: false }, dinner: { main: "rec-7", side: "rec-side-1", soup: "rec-soup-tomato", staple: "stp-rice", extras: [], quickMode: "", isLeftover: false } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-6", side: "rec-side-4", soup: "rec-5", staple: "stp-zakkoku", extras: ["rec-prep-2"], quickMode: "", isLeftover: false } }
      ];
    }
    return [
      { breakfast: bfJp(),   lunch: { main: "rec-m-morning-egg", side: "rec-side-1", soup: "rec-soup-tomato", staple: "stp-toast", extras: [], quickMode: "", isLeftover: false }, dinner: { main: "rec-1", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-2"], quickMode: "", isLeftover: false } },
      { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-base-a", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-1"], quickMode: "", isLeftover: false } },
      { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-7", side: "rec-side-4", soup: "rec-base-b", staple: "stp-zakkoku", extras: [], quickMode: "", isLeftover: false } },
      { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-3", side: "rec-side-1", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-2"], quickMode: "", isLeftover: false } },
      { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-2", side: "rec-side-3", soup: "rec-5", staple: "stp-rice", extras: [], quickMode: "", isLeftover: false } },
      { breakfast: bfWest(), lunch: { main: "rec-4", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [], quickMode: "", isLeftover: false }, dinner: { main: "rec-6", side: "rec-side-2", soup: "rec-5", staple: "stp-rice", extras: ["rec-prep-2"], quickMode: "", isLeftover: false } },
      { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-1", side: "rec-side-4", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [], quickMode: "", isLeftover: false } }
    ];
  }

  function sanitizeWeekMealsForAllergens(weekMeals, recipes, familyProfile) {
    const safePool = (recipes || []).filter((r) => detectRecipeAllergens(r, familyProfile).length === 0);
    let replacedCount = 0;
    const findSafeSub = (slotKey) => {
      const def = SLOT_DEFS.find((s) => s.key === slotKey);
      const accept = def ? def.accept : ["prep", "side"];
      return safePool.find((r) => accept.includes(r.dishType))?.id || "";
    };
    const cleaned = (weekMeals || []).map((dayObj) => {
      const nextDay = {};
      ["breakfast", "lunch", "dinner"].forEach((mk) => {
        const m = { ...(dayObj?.[mk] || createEmptyMeal()), extras: [...(dayObj?.[mk]?.extras || [])] };
        ["main", "side", "soup", "staple"].forEach((sk) => {
          if (m[sk]) {
            const rec = (recipes || []).find((x) => x.id === m[sk]);
            if (rec && detectRecipeAllergens(rec, familyProfile).length > 0) {
              m[sk] = findSafeSub(sk);
              replacedCount += 1;
            }
          }
        });
        m.extras = m.extras.filter((eid) => {
          const rec = (recipes || []).find((x) => x.id === eid);
          if (rec && detectRecipeAllergens(rec, familyProfile).length > 0) {
            replacedCount += 1;
            return false;
          }
          return true;
        });
        nextDay[mk] = m;
      });
      return nextDay;
    });
    return { weekMeals: cleaned, replacedCount };
  }

  function scoreRecipeForOptimizer(r, ctx) {
    if (!r) return -9999;
    // ハード制約：直接アレルゲンを含むレシピは絶対除外
    if (detectRecipeAllergens(r, ctx.familyProfile).length > 0) return -9999;

    const axes = r.ftaAxes || (typeof STORE.inferFtaAxesFromRecipe === "function" ? STORE.inferFtaAxesFromRecipe(r) : { primaryIngName: "", heat: "stir" });
    const fr = matchFridgeForRecipe(r, ctx.fridgeItems);
    const tMult = getEffectiveTasteMult(r, ctx.myTastePref);
    const effSalt = Number(r.saltG || 0) * tMult;
    const ingBlob = `${r.title || ""} ${(r.ingredients || []).map((i) => i.name).join(" ")}`;
    const weights = ctx.familyProfile.localPrefWeights || {};

    let sc = 20;
    // 栄養目標スコア
    if (ctx.goal === "protein") {
      sc += Number(r.p || 0) * 1.9 + Number(r.iron || 0) * 0.25;
    } else if (ctx.goal === "rescue") {
      sc += (r.hasBranch || r.baseGroupId ? 28 : 0) + ((r.shunIds || []).length ? 12 : 0) + Number(r.fiber || 0) * 0.2;
    } else {
      sc += Number(r.vitD || 0) * 0.45 + Number(r.vitC || 0) * 0.4 + Number(r.calc || 0) * 0.25;
    }

    // 成長期メンバーがいればカルシウム・鉄分を自動ブースト
    if (ctx.hasGrowthMember) {
      sc += Number(r.calc || 0) * 0.45 + Number(r.iron || 0) * 0.35;
    }

    // 冷蔵庫「🔥急ぎ使い切り」優先消化
    sc += fr.urgentHits.length * 34 + fr.stockHits.length * 8;

    // 複数家族の好き・苦手反映
    (ctx.allLikes || []).forEach((lk) => {
      if (lk && ingBlob.includes(lk)) sc += 14;
    });
    (ctx.allDislikes || []).forEach((dk) => {
      if (dk && ingBlob.includes(dk)) sc -= 24;
    });

    // ローカル好み学習（バンディット重み）
    sc += Number(weights[`rec:${r.id}`] || 0) * 9;
    if (axes.primaryIngName) sc += Number(weights[`ing:${axes.primaryIngName}`] || 0) * 5;
    if (axes.heat) sc += Number(weights[`heat:${axes.heat}`] || 0) * 4;

    // 時間帯・和洋相性
    if ((r.mealFit || []).includes(ctx.mealKey)) sc += 10;
    if (ctx.mealStyle && ctx.mealStyle !== "any" && (r.style === ctx.mealStyle || r.style === "any")) sc += 7;

    // 塩分過多ペナルティ
    if (effSalt > 2.4) sc -= (effSalt - 2.4) * 10;

    // 3調理スタイル別ロジック
    if (ctx.cookStyle === "variety") {
      if (ctx.recentIds.has(r.id)) sc -= 42;
      if (axes.primaryIngName && ctx.prevPrimaryIng && axes.primaryIngName === ctx.prevPrimaryIng) sc -= 14;
      if (axes.heat && ctx.prevHeat && axes.heat === ctx.prevHeat) sc -= 10;
    } else if (ctx.cookStyle === "branch") {
      if (r.hasBranch || r.baseGroupId) sc += 18;
      if (ctx.prevBaseGroupId && r.baseGroupId && r.baseGroupId === ctx.prevBaseGroupId) sc += 32;
      if (axes.primaryIngName && ctx.prevPrimaryIng && axes.primaryIngName === ctx.prevPrimaryIng && !ctx.recentIds.has(r.id)) {
        sc += 24; // 同じ食材を連続日で別料理へ展開！
      }
      if (ctx.recentIds.has(r.id)) sc -= 28;
    } else if (ctx.cookStyle === "repeat") {
      if (Number(r.keepDays ?? 2) >= 2) sc += 12;
      if (Number(r.timeMin || 15) <= 15) sc += 10;
    }

    return sc;
  }

  function generateDynamicWeekMeals(goal, cookStyle, recipes, familyProfile, fridgeItems, myTastePref) {
    const style = COOK_STYLE_DEFS[cookStyle] ? cookStyle : "variety";
    const members = familyProfile?.members || [];
    const driMap = STORE.SEASON_DRI_STANDARDS || {};
    const hasGrowthMember = members.some((m) => driMap[m.ageGroup]?.isGrowth);
    const allLikes = members.flatMap((m) => m.likes || []);
    const allDislikes = members.flatMap((m) => m.dislikes || []);

    const safePool = (recipes || []).filter((r) => detectRecipeAllergens(r, familyProfile).length === 0);
    const pickBest = (acceptTypes, ctx) => {
      const cands = safePool
        .filter((r) => acceptTypes.includes(r.dishType))
        .map((r) => ({ r, sc: scoreRecipeForOptimizer(r, ctx) }))
        .sort((a, b) => b.sc - a.sc);
      return cands[0]?.r || null;
    };

    const week = [];
    const recentMainQueue = [];
    let prevPrimaryIng = "";
    let prevHeat = "";
    let prevBaseGroupId = "";

    // 🔁 忙しい固定ローテ派：最強2パターンを作って平日を回転＋安全残り物流用
    if (style === "repeat") {
      const baseCtx = { goal, cookStyle: style, familyProfile, fridgeItems, myTastePref, hasGrowthMember, allLikes, allDislikes, recentIds: new Set(), mealKey: "dinner", mealStyle: "any" };
      const bfMain = pickBest(["main"], { ...baseCtx, mealKey: "breakfast" });
      const bfSoup = pickBest(["soup"], { ...baseCtx, mealKey: "breakfast", mealStyle: bfMain?.style || "any" });
      const bfStaple = pickBest(["staple"], { ...baseCtx, mealKey: "breakfast", mealStyle: bfMain?.style || "any" });

      const mainA = pickBest(["main"], baseCtx);
      const sideA = pickBest(["side", "prep"], { ...baseCtx, mealStyle: mainA?.style || "any" });
      const soupA = pickBest(["soup"], { ...baseCtx, mealStyle: mainA?.style || "any" });
      const stapleA = pickBest(["staple"], { ...baseCtx, mealStyle: mainA?.style || "any" });

      const usedA = new Set([mainA?.id, sideA?.id].filter(Boolean));
      const mainB = pickBest(["main"], { ...baseCtx, recentIds: usedA, cookStyle: "variety" }) || mainA;
      const sideB = pickBest(["side", "prep"], { ...baseCtx, recentIds: usedA, mealStyle: mainB?.style || "any" }) || sideA;

      const makeBf = () => ({ main: bfMain?.id || "", side: "", soup: bfSoup?.id || "", staple: bfStaple?.id || "", extras: [], quickMode: "", isLeftover: false });
      const makeDinA = () => ({ main: mainA?.id || "", side: sideA?.id || "", soup: soupA?.id || "", staple: stapleA?.id || "", extras: [], quickMode: "", isLeftover: false });
      const makeDinB = () => ({ main: mainB?.id || "", side: sideB?.id || "", soup: soupA?.id || "", staple: stapleA?.id || "", extras: [], quickMode: "", isLeftover: false });

      for (let d = 0; d < 7; d++) {
        const din = d % 2 === 0 ? makeDinA() : makeDinB();
        const prevDin = d > 0 ? week[d - 1].dinner : null;
        const prevMainRec = prevDin ? safePool.find((x) => x.id === prevDin.main) : null;
        const canLeftover = Boolean(prevDin && prevMainRec && Number(prevMainRec.keepDays ?? 2) >= 2 && d >= 1 && d <= 4);
        const lunch = canLeftover
          ? { main: prevDin.main, side: prevDin.side, soup: "", staple: prevDin.staple, extras: [], quickMode: "", isLeftover: true }
          : { main: "", side: "", soup: "", staple: "", extras: [], quickMode: d < 5 ? "eatout" : "light", isLeftover: false };
        week.push({ breakfast: makeBf(), lunch, dinner: din });
      }
      return { weekMeals: week, replacedCount: 0, styleLabel: COOK_STYLE_DEFS[style].label };
    }

    // 🌈 毎日変化派 ／ 🔀 派生・展開派：7日間を動的に多目的最適化
    for (let d = 0; d < 7; d++) {
      const recentIds = new Set(recentMainQueue.slice(-3));
      const bfCtx = { goal, cookStyle: style, familyProfile, fridgeItems, myTastePref, hasGrowthMember, allLikes, allDislikes, recentIds: new Set(), mealKey: "breakfast", mealStyle: "any" };
      const bfMain = pickBest(["main"], { ...bfCtx, recentIds: d % 2 === 1 && week[0]?.breakfast?.main ? new Set([week[0].breakfast.main]) : new Set() });
      const bfStyle = bfMain?.style || "jp";
      const bfSoup = pickBest(["soup"], { ...bfCtx, mealStyle: bfStyle });
      const bfStaple = pickBest(["staple"], { ...bfCtx, mealStyle: bfStyle });
      const bfExtra = pickBest(["prep"], { ...bfCtx, mealStyle: bfStyle });

      const dinCtx = {
        goal, cookStyle: style, familyProfile, fridgeItems, myTastePref, hasGrowthMember, allLikes, allDislikes,
        recentIds, prevPrimaryIng, prevHeat, prevBaseGroupId, mealKey: "dinner", mealStyle: "any"
      };
      const dinMain = pickBest(["main"], dinCtx);
      const dinStyle = dinMain?.style || "any";
      const dinSide = pickBest(["side", "prep"], { ...dinCtx, mealStyle: dinStyle, recentIds: new Set([...recentIds, dinMain?.id].filter(Boolean)) });
      const dinSoup = pickBest(["soup"], { ...dinCtx, mealStyle: dinStyle });
      const dinStaple = pickBest(["staple"], { ...dinCtx, mealStyle: dinStyle });
      const dinExtra = d % 2 === 0 ? pickBest(["prep"], { ...dinCtx, mealStyle: dinStyle, recentIds: new Set([bfExtra?.id, dinSide?.id].filter(Boolean)) }) : null;

      if (dinMain) {
        recentMainQueue.push(dinMain.id);
        const ax = dinMain.ftaAxes || (typeof STORE.inferFtaAxesFromRecipe === "function" ? STORE.inferFtaAxesFromRecipe(dinMain) : {});
        prevPrimaryIng = ax.primaryIngName || "";
        prevHeat = ax.heat || "";
        prevBaseGroupId = dinMain.baseGroupId || "";
      }

      // 昼：休日は自炊、平日は軽食／外食または派生流用
      let lunch = createEmptyMeal();
      if (d === 5 || d === 6) {
        const lMain = pickBest(["main"], { ...dinCtx, mealKey: "lunch", recentIds: new Set([...recentIds, dinMain?.id].filter(Boolean)) });
        const lStaple = pickBest(["staple"], { ...dinCtx, mealKey: "lunch", mealStyle: lMain?.style || "any" });
        lunch = { main: lMain?.id || "", side: "", soup: "", staple: lStaple?.id || "", extras: [], quickMode: "", isLeftover: false };
      } else if (style === "branch" && d % 2 === 1 && week[d - 1]?.dinner?.main) {
        const prevDin = week[d - 1].dinner;
        const prevRec = safePool.find((x) => x.id === prevDin.main);
        if (prevRec && Number(prevRec.keepDays ?? 2) >= 2) {
          lunch = { main: prevDin.main, side: prevDin.side, soup: "", staple: prevDin.staple, extras: [], quickMode: "", isLeftover: true };
        } else {
          lunch.quickMode = "light";
        }
      } else {
        lunch.quickMode = d % 2 === 0 ? "eatout" : "light";
      }

      week.push({
        breakfast: { main: bfMain?.id || "", side: "", soup: bfSoup?.id || "", staple: bfStaple?.id || "", extras: bfExtra ? [bfExtra.id] : [], quickMode: "", isLeftover: false },
        lunch,
        dinner: { main: dinMain?.id || "", side: dinSide?.id || "", soup: dinSoup?.id || "", staple: dinStaple?.id || "", extras: dinExtra ? [dinExtra.id] : [], quickMode: "", isLeftover: false }
      });
    }

    return { weekMeals: week, replacedCount: 0, styleLabel: COOK_STYLE_DEFS[style].label };
  }

  function buildPresetWeekMealsSafe(goal, recipes, familyProfile) {
    return sanitizeWeekMealsForAllergens(buildPresetWeekMeals(goal), recipes, familyProfile);
  }

  function getMealRecipeIds(mealObj) {
    if (!mealObj || mealObj.quickMode) return [];
    return [mealObj.main, mealObj.side, mealObj.soup, mealObj.staple, ...(mealObj.extras || [])].filter(Boolean);
  }

  function getDayRecipeIds(dayObj) {
    if (!dayObj) return [];
    return [
      ...getMealRecipeIds(dayObj.breakfast),
      ...getMealRecipeIds(dayObj.lunch),
      ...getMealRecipeIds(dayObj.dinner)
    ];
  }

  function getMealNutrition(mealObj, recipes, myTastePref = "normal") {
    const out = { kcal: 0, p: 0, f: 0, c: 0, saltG: 0, vitD: 0, vitC: 0, iron: 0, fiber: 0, calc: 0, entered: false };
    if (!mealObj) return out;
    if (mealObj.quickMode && QUICK_MEAL_SPECS[mealObj.quickMode]) {
      const q = QUICK_MEAL_SPECS[mealObj.quickMode];
      return {
        kcal: q.kcal, p: q.p, f: q.f, c: q.c, saltG: q.saltG,
        vitD: q.vitD, vitC: q.vitC, iron: q.iron, fiber: q.fiber, calc: q.calc,
        entered: mealObj.quickMode !== "skip"
      };
    }
    const ids = getMealRecipeIds(mealObj);
    if (!ids.length) return out;
    out.entered = true;
    ids.forEach((id) => {
      const r = (recipes || []).find((x) => x.id === id);
      if (!r) return;
      const tMult = getEffectiveTasteMult(r, myTastePref);
      out.kcal  += Number(r.kcal || 0);
      out.p     += Number(r.p || 0);
      out.f     += Number(r.f || 0);
      out.c     += Number(r.c || 0);
      out.saltG += Number(r.saltG || 0) * tMult;
      out.vitD  += Number(r.vitD || 0);
      out.vitC  += Number(r.vitC || 0);
      out.iron  += Number(r.iron || 0);
      out.fiber += Number(r.fiber || 0);
      out.calc  += Number(r.calc || 0);
    });
    return out;
  }

  function getMealKcal(mealObj, recipes) {
    return Math.round(getMealNutrition(mealObj, recipes, "normal").kcal);
  }

  function sumDayNutrition(dayObj, recipes, myTastePref = "normal") {
    const out = { kcal: 0, p: 0, f: 0, c: 0, saltG: 0, vitD: 0, vitC: 0, iron: 0, fiber: 0, calc: 0, enteredMeals: 0 };
    if (!dayObj) return out;
    ["breakfast", "lunch", "dinner"].forEach((mk) => {
      const mn = getMealNutrition(dayObj[mk], recipes, myTastePref);
      out.kcal  += mn.kcal;
      out.p     += mn.p;
      out.f     += mn.f;
      out.c     += mn.c;
      out.saltG += mn.saltG;
      out.vitD  += mn.vitD;
      out.vitC  += mn.vitC;
      out.iron  += mn.iron;
      out.fiber += mn.fiber;
      out.calc  += mn.calc;
      if (mn.entered) out.enteredMeals += 1;
    });
    return out;
  }

  function pickBoostCandidate(targetKey, recipes, familyProfile, usedIds) {
    const safePool = (recipes || []).filter(
      (r) =>
        ["prep", "side", "soup"].includes(r.dishType) &&
        detectRecipeAllergens(r, familyProfile).length === 0 &&
        !usedIds.has(r.id)
    );
    const pool = safePool.length
      ? safePool
      : (recipes || []).filter((r) => detectRecipeAllergens(r, familyProfile).length === 0 && !usedIds.has(r.id));
    if (!pool.length) return null;
    const sorted = [...pool].sort((a, b) => Number(b[targetKey] || 0) - Number(a[targetKey] || 0));
    const best = sorted[0];
    if (!best || Number(best[targetKey] || 0) <= 0) return null;
    const labelMap = { vitD: `VitD +${best.vitD}%`, vitC: `VitC +${best.vitC}%`, iron: `鉄分 +${best.iron}%`, p: `たんぱく +${best.p}g` };
    return { recipe: best, metricLabel: labelMap[targetKey] || "" };
  }

  function computeNutritionSummary(weekMeals, recipes, scope, dayIdx, familyProfile, myTastePref = "normal") {
    let acc;
    let enteredMeals = 0;
    const usedIds = new Set(getDayRecipeIds(weekMeals[dayIdx]));

    if (scope === "day") {
      acc = sumDayNutrition(weekMeals[dayIdx], recipes, myTastePref);
      enteredMeals = acc.enteredMeals;
    } else {
      const daySums = (weekMeals || []).map((d) => sumDayNutrition(d, recipes, myTastePref)).filter((x) => x.enteredMeals > 0);
      const denom = Math.max(1, daySums.length);
      acc = daySums.reduce(
        (s, x) => ({
          kcal: s.kcal + x.kcal / denom,
          p: s.p + x.p / denom,
          f: s.f + x.f / denom,
          c: s.c + x.c / denom,
          saltG: s.saltG + x.saltG / denom,
          vitD: s.vitD + x.vitD / denom,
          vitC: s.vitC + x.vitC / denom,
          iron: s.iron + x.iron / denom,
          fiber: s.fiber + x.fiber / denom,
          calc: s.calc + x.calc / denom
        }),
        { kcal: 0, p: 0, f: 0, c: 0, saltG: 0, vitD: 0, vitC: 0, iron: 0, fiber: 0, calc: 0 }
      );
      enteredMeals = 3;
    }

    const pCal = acc.p * 4;
    const fCal = acc.f * 9;
    const cCal = acc.c * 4;
    const tot = pCal + fCal + cCal || 1;
    const pPct = Math.round((pCal / tot) * 100);
    const fPct = Math.round((fCal / tot) * 100);
    const cPct = Math.max(0, 100 - pPct - fPct);
    const clamp = (v) => Math.min(100, Math.round(v));
    const vitD = clamp(acc.vitD);
    const vitC = clamp(acc.vitC);
    const iron = clamp(acc.iron);
    const fiber = clamp(acc.fiber);
    const calc = clamp(acc.calc);

    let advice = "PFCバランス良好！旬の食材でしっかり栄養が摂れています。";
    let boostCandidate = null;

    if (scope === "day" && enteredMeals <= 1) {
      advice = `現在 ${enteredMeals}食分のみ入力中。昼や朝に「🍱外食」「☕軽食」を押すと1日全体のバランスが見えます！`;
    } else if (vitD < 60) {
      advice = "冬に意識したいビタミンDが少なめ。下の1タップ補完で手軽にチャージできます！";
      boostCandidate = pickBoostCandidate("vitD", recipes, familyProfile, usedIds);
    } else if (vitC < 65) {
      advice = "ビタミンCをプラスしたいところ。旬の果物や副菜を1品足すと理想的です！";
      boostCandidate = pickBoostCandidate("vitC", recipes, familyProfile, usedIds);
    } else if (iron < 60) {
      advice = "鉄分がやや不足ぎみ。ほうれん草や魚介の1品を足してみましょう！";
      boostCandidate = pickBoostCandidate("iron", recipes, familyProfile, usedIds);
    } else if (acc.saltG > 7.5) {
      advice = `塩分がやや高め（約${acc.saltG.toFixed(1)}g・マイ味覚反映済）。※汁・煮汁を残すと実摂取塩分は3〜5割減らせます。`;
    }

    return {
      kcal: Math.round(acc.kcal), p: Math.round(acc.p), f: Math.round(acc.f), c: Math.round(acc.c),
      saltG: Number(acc.saltG.toFixed(1)),
      pPct, fPct, cPct, vitD, vitC, iron, fiber, calc, advice,
      enteredMeals,
      boostCandidate
    };
  }

  function buildAggregatedShopping(weekMeals, recipes, servings = 1, fridgeItems = [], myTastePref = "normal") {
    const scale = Math.max(0.5, Number(servings || 1));
    const ingMap = new Map();
    const seasMap = new Map();
    let totalDishes = 0;
    let skippedLeftoverMeals = 0;

    (weekMeals || []).forEach((dayObj) => {
      ["breakfast", "lunch", "dinner"].forEach((mk) => {
        const mealObj = dayObj?.[mk];
        if (!mealObj || mealObj.quickMode) return;
        if (mealObj.isLeftover) {
          skippedLeftoverMeals += 1;
          return;
        }
        getMealRecipeIds(mealObj).forEach((rid) => {
          const rec = (recipes || []).find((x) => x.id === rid);
          if (!rec) return;
          totalDishes += 1;
          const tMult = getEffectiveTasteMult(rec, myTastePref);
          (rec.ingredients || []).forEach((ig) => {
            const aisle = normalizeAisle(ig.aisle);
            let unit = ig.unit || "";
            let qty = (Number(ig.qty) || 0) * scale;
            let canonicalGrams = 0;

            const rule = UNIT_CANONICAL_RULES.find((rl) => rl.kw.test(ig.name || ""));
            if (rule) {
              canonicalGrams = rule.grams;
              if (unit === "g" && rule.grams > 1) {
                qty = qty / rule.grams;
                unit = rule.unit;
              }
            }

            const key = `${aisle}__${ig.name}__${unit}`;
            const prev = ingMap.get(key) || {
              name: ig.name,
              qty: 0,
              unit,
              aisle,
              priority: ig.priority || "low",
              canonicalGrams
            };
            prev.qty = Math.round((prev.qty + qty) * 100) / 100;
            ingMap.set(key, prev);
          });
          (rec.seasonings || []).forEach((sg) => {
            const isStruct = isStructureSeasoning(sg);
            const useWeight = isStruct ? 1.0 : tMult;
            const prev = seasMap.get(sg.name) || { name: sg.name, uses: 0, scaledUses: 0, isStructure: isStruct };
            prev.uses += 1;
            prev.scaledUses = Math.round((prev.scaledUses + useWeight) * 10) / 10;
            seasMap.set(sg.name, prev);
          });
        });
      });
    });

    const ingredients = Array.from(ingMap.values()).map((ig) => {
      const frHit = isItemInFridge(ig.name, fridgeItems);
      const approxG = ig.canonicalGrams >= 100 ? `（約${Math.round(ig.qty * ig.canonicalGrams)}g）` : "";
      return {
        ...ig,
        displayAmount: `${ig.qty}${ig.unit}${approxG}`,
        inFridge: Boolean(frHit),
        urgentInFridge: Boolean(frHit?.urgent)
      };
    });

    return {
      ingredients,
      seasonings: Array.from(seasMap.values()),
      totalDishes,
      skippedLeftoverMeals
    };
  }

  // ---------------------------------------------------------
  // 4. ① 旬のもの（マーキー背景＋横スクロール月ダイヤル＋3列正方形図鑑＋カルテ＆調理法マトリックス＋旬写真）
  // ---------------------------------------------------------
  function buildScrollableMonthBannerHtml(selMonth, nowMonth, monthItems, allItems, monthPhotos) {
    const officialPhotos = (monthPhotos || []).filter((p) => p.isOfficial && p.url).map((p) => safeImgSrc(p.url)).filter(Boolean);
    const itemImgs = (monthItems.length >= 4 ? monthItems : allItems).slice(0, 12).map((s) => safeImgSrc(s.img)).filter(Boolean);
    const mergedImgs = [...officialPhotos, ...itemImgs];
    const marqueeHtml = mergedImgs.map((u) => `<img src="${SEC.escapeHtml(u)}" alt="" />`).join("");

    return `
      <div class="season-banner" id="snBannerBox">
        <div class="season-marquee">${marqueeHtml}${marqueeHtml}</div>
        ${selMonth !== nowMonth ? `<button type="button" class="season-today-chip" id="snBackNowBtn">今月(${nowMonth}月)へ</button>` : ""}
        <div class="season-overlay">
          <div class="season-en" id="snEnLabel">${MONTH_EN[selMonth] || "SEASONAL"} • EN•JOY CRAFT</div>
          <div class="season-dial-wrap">
            <div class="season-dial" id="snMonthDial" aria-label="横スクロールで月を切り替え">
              ${Array.from({ length: 12 }, (_, i) => i + 1)
                .map(
                  (mo) =>
                    `<button type="button" class="season-dial-item ${mo === selMonth ? "active" : ""}" data-dialmo="${mo}">${mo}月</button>`
                )
                .join("")}
            </div>
          </div>
          <div class="season-dial-hint">‹ 左右にスクロールして月を切替 ›</div>
          <div class="season-sub">${selMonth}月の旬図鑑（${monthItems.length}品）</div>
        </div>
      </div>
    `;
  }

  function bindMonthDialEvents(container, nowMonth) {
    const dial = container.querySelector("#snMonthDial");
    const banner = container.querySelector("#snBannerBox");
    if (!dial) return;

    const ITEM_W = 96;
    const scrollToMo = (mo, smooth = false) => {
      dial.scrollTo({ left: (mo - 1) * ITEM_W, behavior: smooth ? "smooth" : "auto" });
    };

    requestAnimationFrame(() => scrollToMo(selectedMonth, false));

    let snapTimer = null;
    dial.addEventListener(
      "scroll",
      () => {
        const idx = Math.max(0, Math.min(11, Math.round(dial.scrollLeft / ITEM_W)));
        const mo = idx + 1;
        dial.querySelectorAll(".season-dial-item").forEach((btn, i) => btn.classList.toggle("active", i === idx));
        const enLbl = container.querySelector("#snEnLabel");
        if (enLbl) enLbl.textContent = `${MONTH_EN[mo]} • EN•JOY CRAFT`;

        clearTimeout(snapTimer);
        snapTimer = setTimeout(() => {
          if (mo !== selectedMonth) {
            selectedMonth = mo;
            shunCat = "all";
            renderSeason();
          }
        }, 140);
      },
      { passive: true }
    );

    dial.querySelectorAll("[data-dialmo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mo = Number(btn.getAttribute("data-dialmo"));
        scrollToMo(mo, true);
      });
    });

    banner?.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaY) > 4 || Math.abs(e.deltaX) > 4) {
          e.preventDefault();
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          const nextMo = Math.max(1, Math.min(12, selectedMonth + (delta > 0 ? 1 : -1)));
          if (nextMo !== selectedMonth) scrollToMo(nextMo, true);
        }
      },
      { passive: false }
    );

    container.querySelector("#snBackNowBtn")?.addEventListener("click", () => {
      selectedMonth = nowMonth;
      shunCat = "all";
      renderSeason();
    });
  }

  function buildSeasonalTabHtml(data) {
    const nowMonth = Number(data.currentMonth || new Date().getMonth() + 1);
    const allItems = data.seasonalItems || [];
    const monthItems = allItems.filter((s) => Array.isArray(s.months) && s.months.includes(selectedMonth));
    const monthPhotos = (data.seasonPhotos || []).filter((p) => Number(p.month) === selectedMonth);
    const votedSet = new Set(data.votedPhotoIds || []);

    let list = monthItems.filter((s) => shunCat === "all" || s.cat === shunCat);
    if (shunSortWaste) {
      list = [...list].sort((a, b) => Number(b.wastePct || 0) - Number(a.wastePct || 0));
    }

    const cats = [
      ["all", `すべて (${monthItems.length})`],
      ["veg", "野菜"],
      ["fruit", "果物"],
      ["fish", "魚介"]
    ];

    const gridHtml = list.length
      ? `
        <div class="season-shun-grid">
          ${list
            .map((s) => {
              const src = safeImgSrc(s.img);
              return `
                <button type="button" class="season-shun-card" data-open-shun="${SEC.escapeHtml(s.id)}">
                  <div class="season-shun-thumb">
                    ${src ? `<img src="${SEC.escapeHtml(src)}" alt="${SEC.escapeHtml(s.name)}" loading="lazy" />` : ""}
                    <span class="season-shun-cat">${SEC.escapeHtml(s.catLabel || "旬")}</span>
                    <span class="season-shun-waste">非出荷 ${Number(s.wastePct || 0)}%</span>
                  </div>
                  <div class="season-shun-info">
                    <div class="season-shun-name">${SEC.escapeHtml(s.name)}</div>
                    <div class="season-shun-nutri">${SEC.escapeHtml(s.topNutri || "")}</div>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
      `
      : `<div class="home-empty-card"><p style="margin:0;font-weight:800;">${selectedMonth}月の該当カテゴリ食材は準備中です</p><button type="button" class="btn btn-soft btn-sm" data-shun-cat="all">すべて表示</button></div>`;

    const photosHtml = monthPhotos.length
      ? `
        <div class="season-photo-grid">
          ${monthPhotos
            .map((ph) => {
              const src = safeImgSrc(ph.url);
              const voted = votedSet.has(ph.id);
              return `
                <article class="season-photo-card">
                  <div class="season-photo-media">
                    ${src ? `<img src="${SEC.escapeHtml(src)}" alt="${SEC.escapeHtml(ph.title)}" loading="lazy" />` : `<div style="width:100%;height:100%;display:grid;place-items:center;font-size:28px;">📷</div>`}
                    ${ph.isOfficial ? `<span class="season-photo-official">👑 公式採用</span>` : ""}
                  </div>
                  <div class="season-photo-body">
                    <strong style="font-size:12.5px;line-height:1.35;">${SEC.escapeHtml(ph.title)}</strong>
                    <div class="muted-text" style="font-size:10.5px;">📍 ${SEC.escapeHtml(ph.area || "")} ・ ${SEC.escapeHtml(ph.author || "")}</div>
                    <button type="button" class="season-vote-btn ${voted ? "is-voted" : ""}" data-vote-photo="${SEC.escapeHtml(ph.id)}">
                      ${voted ? "♥" : "♡"} いい旬ね！（${Number(ph.votes || 0)}）
                    </button>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      `
      : `<div class="season-card"><div class="muted-text" style="text-align:center;padding:8px;">${selectedMonth}月の旬写真はまだありません。「＋ 旬写真を応募」でバナー背景の公式採用を目指せます！</div></div>`;

    return `
      ${buildScrollableMonthBannerHtml(selectedMonth, nowMonth, monthItems, allItems, monthPhotos)}

      <div class="season-chip-rail" role="tablist" aria-label="カテゴリ絞り込み">
        ${cats
          .map(
            ([k, l]) =>
              `<button type="button" class="season-chip ${shunCat === k ? "active" : ""}" data-shun-cat="${k}">${SEC.escapeHtml(l)}</button>`
          )
          .join("")}
        <button type="button" class="season-chip is-sort ${shunSortWaste ? "active" : ""}" id="snToggleWasteSort">♻️ 規格外が多い順</button>
      </div>

      ${gridHtml}

      <div class="season-sec-head" style="margin-top:4px;">
        <span class="season-sec-title">📸 みんなの旬写真＆投票（${selectedMonth}月）</span>
        <button type="button" class="season-action-btn" id="snSubmitPhotoBtn">＋ 旬写真を応募</button>
      </div>
      ${photosHtml}

      <div class="season-notice-box">
        ※栄養価は日本食品標準成分表（八訂）に基づく目安値、非出荷率は農水省作物統計ベースの参考目安です（${SEC.escapeHtml(data.syncNote || "12ヶ月図鑑")}）。
      </div>
    `;
  }

  function normalizeMainIngredientName(rawName) {
    const s = String(rawName || "").replace(/[（(][^）)]*[）)]/g, "").trim();
    if (!s) return "";
    const ignoreRe = /^(水|湯|お湯|塩|粗塩|しょうゆ|醤油|薄口しょうゆ|濃口しょうゆ|みりん|本みりん|酒|料理酒|砂糖|きび砂糖|酢|米酢|油|サラダ油|米油|オリーブ油|ごま油|だし|だしの素|和風だし|顆粒だし|昆布だし|かつおだし|こしょう|胡椒|黒こしょう|片栗粉|小麦粉|薄力粉|塩麹|ポン酢|ゆずポン酢|みそ|味噌|オイスターソース|カレー粉|バター|マヨネーズ|ケチャップ|白ごま|黒ごま|いりごま|すりごま|ごま|にんにく|しょうが|生姜|おろししょうが|おろしにんにく|七味|一味|めんつゆ|鶏がらスープの素|コンソメ)$/;
    if (ignoreRe.test(s)) return "";
    const aliasRules = [
      [/大根|だいこん/, "大根"],
      [/白菜/, "白菜"],
      [/ほうれん草/, "ほうれん草"],
      [/ブロッコリー/, "ブロッコリー"],
      [/キャベツ/, "キャベツ"],
      [/玉ねぎ|たまねぎ/, "玉ねぎ"],
      [/にんじん|人参/, "にんじん"],
      [/しめじ|えのき|まいたけ|しいたけ|エリンギ|きのこ/, "きのこ類"],
      [/鶏むね|むね肉|ささみ/, "鶏むね肉"],
      [/鶏もも|もも肉|鶏肉/, "鶏もも肉"],
      [/豚バラ|豚こま|豚ロース|豚肉|豚ひき/, "豚肉"],
      [/ぶり|ブリ|寒ぶり/, "ぶり"],
      [/鮭|さけ|サーモン/, "鮭"],
      [/さば|サバ/, "さば"],
      [/豆腐|木綿豆腐|絹ごし豆腐/, "豆腐"],
      [/油揚げ|あぶらあげ/, "油揚げ"],
      [/卵|たまご|ゆで卵/, "卵"],
      [/れんこん|蓮根/, "れんこん"],
      [/じゃがいも/, "じゃがいも"],
      [/小松菜/, "小松菜"],
      [/トマト|ミニトマト/, "トマト"],
      [/長ねぎ|白ねぎ|青ねぎ|ねぎ/, "ねぎ"]
    ];
    for (const [re, canon] of aliasRules) {
      if (re.test(s)) return canon;
    }
    return s.length > 10 ? s.slice(0, 10) : s;
  }

  function buildIngredientGroups(cookItems, prepItems) {
    const map = new Map();
    (cookItems || []).forEach((item) => {
      const ings = Array.isArray(item.rec?.ingredients) ? item.rec.ingredients : [];
      const seenInRec = new Set();
      ings.forEach((ing) => {
        const key = normalizeMainIngredientName(ing?.name);
        if (!key || seenInRec.has(key)) return;
        seenInRec.add(key);
        const cur = map.get(key) || { name: key, items: [], prep: null };
        cur.items.push(item);
        map.set(key, cur);
      });
    });

    (prepItems || []).forEach((pi) => {
      map.forEach((grp) => {
        if (!grp.prep && (pi.ingredient.includes(grp.name) || grp.name.includes(pi.ingredient.replace(/・.*/, "")))) {
          grp.prep = pi;
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => {
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      if (Boolean(b.prep) !== Boolean(a.prep)) return b.prep ? 1 : -1;
      return a.name.localeCompare(b.name, "ja");
    });
  }

  function getIngredientHygieneRank(canonName) {
    const n = String(canonName || "");
    if (/鶏|豚|牛|肉|ぶり|鮭|さば|魚|えび|いか|ひき肉|ささみ|ベーコン|ハム/.test(n)) {
      return { rank: 3, zone: "肉・魚（最後）" };
    }
    if (/きのこ|豆腐|油揚げ|卵|厚揚げ|こんにゃく|ちくわ|納豆/.test(n)) {
      return { rank: 2, zone: "きのこ・豆腐・他" };
    }
    return { rank: 1, zone: "野菜（最初）" };
  }

  function parseIngredientAmount(ing, mult) {
    const scale = Math.max(0.25, Number(mult) || 1);
    const rawNum = ing?.amount ?? ing?.qty ?? ing?.g ?? ing?.gram;
    const rawUnit = String(ing?.unit || "").trim();
    if (typeof rawNum === "number" && Number.isFinite(rawNum) && rawNum > 0) {
      return { num: rawNum * scale, unit: rawUnit || (ing?.g || ing?.gram ? "g" : "") };
    }
    const text = String(rawNum ?? "").trim();
    if (!text) return { num: 0, unit: "", raw: "" };
    const frac = text.match(/^(\d+)\s*\/\s*(\d+)\s*(.*)$/);
    if (frac && Number(frac[2]) > 0) {
      return { num: (Number(frac[1]) / Number(frac[2])) * scale, unit: (frac[3] || rawUnit).trim() };
    }
    const m = text.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
    if (m) {
      return { num: Number(m[1]) * scale, unit: (m[2] || rawUnit).trim() };
    }
    return { num: 0, unit: "", raw: text };
  }

  function formatCombinedAmounts(amountList) {
    const unitTotals = new Map();
    const rawExtras = [];
    (amountList || []).forEach((a) => {
      if (a && a.num > 0) {
        const u = a.unit || "個";
        unitTotals.set(u, (unitTotals.get(u) || 0) + a.num);
      } else if (a && a.raw) {
        if (!rawExtras.includes(a.raw)) rawExtras.push(a.raw);
      }
    });
    const parts = [];
    unitTotals.forEach((val, u) => {
      const rounded = Math.round(val * 100) / 100;
      const disp = Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(/\.?0+$/, "");
      parts.push(`${disp}${u}`);
    });
    return [...parts, ...rawExtras.slice(0, 2)].join(" + ");
  }

  function extractPrepSpecFromText(rawText) {
    const txt = String(rawText || "").replace(/\s+/g, " ").trim();
    if (!txt) return null;

    // 調理・計量・調味料投入など「下ごしらえではない文節」を先に除外
    const nonPrepRe = /(鍋に|フライパンに|沸騰|中火|弱火|強火|煮る|煮込|焼く|炒め|仕上げ|盛り付|器に盛|火を止め|余熱|だしパック|顆粒だし|大さじ|小さじ|\d+\s*ml|\d+\s*cc|水\s*\d+|お湯を沸|完成)/;
    const cutPatterns = [
      "半月切り", "いちょう切り", "乱切り", "ざく切り", "千切り", "せん切り", "細切り",
      "薄切り", "輪切り", "みじん切り", "くし切り", "そぎ切り", "斜め切り", "短冊切り",
      "角切り", "さいの目切り", "小口切り", "一口大", "ひと口大", "食べやすく切", "食べやすい大きさに切",
      "小房に分け", "半分に切", "4等分", "3等分", "棒状"
    ];
    const actionPatterns = [
      "下茹で", "下ゆで", "塩茹で", "塩ゆで", "レンチン", "レンジで", "電子レンジ",
      "塩麹漬け", "塩麹", "下味", "霜降り", "湯通し", "アク抜き", "あく抜き",
      "水切り", "石づきを取", "ほぐす", "皮をむ", "すりおろ", "塩揉み", "塩もみ", "水気を拭"
    ];

    const sizeMatch = txt.match(/(\d+(?:\.\d+)?\s*(?:cm|mm|センチ|ミリ)(?:厚|幅|角|長さ)?)/i);
    const normSize = sizeMatch
      ? sizeMatch[1].replace(/\s+/g, "").replace("センチ", "cm").replace("ミリ", "mm")
      : "";

    let cut = "";
    for (const cp of cutPatterns) {
      if (txt.includes(cp)) {
        cut = cp
          .replace("せん切り", "千切り")
          .replace("ひと口大", "一口大")
          .replace("食べやすく切", "食べやすくカット")
          .replace("食べやすい大きさに切", "食べやすくカット")
          .replace("小房に分け", "小房に分ける")
          .replace("半分に切", "半分にカット");
        break;
      }
    }

    const actions = [];
    for (const ap of actionPatterns) {
      if (txt.includes(ap)) {
        const canonA = ap
          .replace("下ゆで", "下茹で")
          .replace("塩ゆで", "塩茹で")
          .replace("レンジで", "レンジ加熱")
          .replace("電子レンジ", "レンジ加熱")
          .replace("レンチン", "レンジ加熱")
          .replace("あく抜き", "アク抜き")
          .replace("石づきを取", "石づき取り")
          .replace("皮をむ", "皮むき")
          .replace("すりおろ", "すりおろし")
          .replace("塩もみ", "塩揉み")
          .replace("水気を拭", "水気拭き");
        if (!actions.includes(canonA)) actions.push(canonA);
      }
    }

    // 切る・下処理ワードが1つも無い文節（例：「鍋に水400ml」「大根」「しょうゆ大さじ2」）は下ごしらえに載せない
    if (!cut && !actions.length) return null;
    if (nonPrepRe.test(txt) && !cut && actions.every((a) => a === "塩麹")) return null;

    const head = cut ? (normSize ? `${cut}（${normSize}）` : cut) : (normSize ? `${normSize}カット` : "");
    const tail = actions.join("・");
    const label = [head, tail].filter(Boolean).join(" ／ ");
    return label ? { key: label, label, cut, size: normSize, actions } : null;
  }

  function buildPrepBatchGroups(cookItems, prepItems, servings) {
    const mult = Math.max(0.5, Number(servings) || 1);
    const ingMap = new Map();

    const addTask = (canonIng, spec, item, parsedAmt, rawDetail) => {
      if (!canonIng || !spec?.key) return;
      const hyg = getIngredientHygieneRank(canonIng);
      const grp = ingMap.get(canonIng) || {
        name: canonIng,
        rank: hyg.rank,
        zone: hyg.zone,
        prep: null,
        taskMap: new Map()
      };
      const tCur = grp.taskMap.get(spec.key) || {
        key: spec.key,
        label: spec.label,
        cookKey: `prepbatch::${canonIng}::${spec.key}`,
        amounts: [],
        days: [],
        usages: [],
        rawNotes: []
      };
      if (parsedAmt) tCur.amounts.push(parsedAmt);
      if (!tCur.days.includes(item.dayIdx)) tCur.days.push(item.dayIdx);
      const uKey = `${item.itemId || item.dayIdx}::${item.rec.id}`;
      if (!tCur.usages.some((u) => u.uKey === uKey)) {
        tCur.usages.push({
          uKey,
          dayLabel: item.dayLabel,
          title: item.rec.title,
          recipeId: item.rec.id
        });
      }
      if (rawDetail && !tCur.rawNotes.includes(rawDetail)) tCur.rawNotes.push(rawDetail);
      grp.taskMap.set(spec.key, tCur);
      ingMap.set(canonIng, grp);
    };

    (cookItems || []).forEach((item) => {
      const rec = item.rec;
      const ings = Array.isArray(rec?.ingredients) ? rec.ingredients : [];
      const recIngIndex = [];
      ings.forEach((ing) => {
        const canon = normalizeMainIngredientName(ing?.name);
        if (!canon) return;
        recIngIndex.push({
          canon,
          rawName: String(ing?.name || ""),
          amt: parseIngredientAmount(ing, mult)
        });
      });

      // 1) 将来の投稿用構造化データ（rec.prepTasks）があれば最優先で採用
      if (Array.isArray(rec?.prepTasks) && rec.prepTasks.length) {
        rec.prepTasks.forEach((pt) => {
          const canon = normalizeMainIngredientName(pt?.ingredient);
          if (!canon) return;
          const head = [pt?.cut, pt?.size ? `（${pt.size}）` : ""].join("");
          const label = [head, pt?.action].filter(Boolean).join(" ／ ") || "下ごしらえ";
          const matched = recIngIndex.find((x) => x.canon === canon);
          addTask(canon, { key: label, label }, item, matched?.amt || null, label);
        });
        return;
      }

      // 2) 既存レシピは blocks の「下準備」ステップを文節ごとに自動解析して食材へ紐付け
      const blocks = typeof getRecipeBlocks === "function" ? getRecipeBlocks(rec) : [];
      const prepBlocks = blocks.filter((b) => b?.type === "prep" || String(b?.label || "").includes("下準備"));
      prepBlocks.forEach((pb) => {
        const fullText = String(pb?.text || "").trim();
        if (!fullText) return;
        const clauses = fullText.split(/[。・\n]+/).map((c) => c.trim()).filter(Boolean);
        clauses.forEach((clause) => {
          const spec = extractPrepSpecFromText(clause);
          if (!spec) return;
          const hits = recIngIndex.filter((ri) => {
            const shortRaw = ri.rawName.replace(/[（(][^）)]*[）)]/g, "").trim();
            return clause.includes(ri.canon) || (shortRaw && clause.includes(shortRaw)) || (ri.canon === "きのこ類" && /しめじ|えのき|まいたけ|しいたけ|エリンギ|きのこ/.test(clause));
          });
          const targets = hits.length ? hits : (recIngIndex.length ? [recIngIndex[0]] : []);
          const seenCanon = new Set();
          targets.forEach((tg) => {
            if (seenCanon.has(tg.canon)) return;
            seenCanon.add(tg.canon);
            addTask(tg.canon, spec, item, tg.amt, clause);
          });
        });
      });
    });

    // 仕込み判定（冷凍・冷蔵・直前カット）を食材グループへ紐付け
    (prepItems || []).forEach((pi) => {
      ingMap.forEach((grp) => {
        if (!grp.prep && (pi.ingredient.includes(grp.name) || grp.name.includes(pi.ingredient.replace(/・.*/, "")))) {
          grp.prep = pi;
        }
      });
    });

    return Array.from(ingMap.values())
      .map((grp) => {
        const tasks = Array.from(grp.taskMap.values())
          .map((t) => ({
            ...t,
            days: t.days.sort((a, b) => a - b),
            totalQtyText: formatCombinedAmounts(t.amounts)
          }))
          .sort((a, b) => b.usages.length - a.usages.length);
        return {
          name: grp.name,
          rank: grp.rank,
          zone: grp.zone,
          prep: grp.prep,
          tasks
        };
      })
      .sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        const aCnt = a.tasks.reduce((s, t) => s + t.usages.length, 0);
        const bCnt = b.tasks.reduce((s, t) => s + t.usages.length, 0);
        if (bCnt !== aCnt) return bCnt - aCnt;
        return a.name.localeCompare(b.name, "ja");
      });
  }

  function buildPrepJudgeItems(weekMeals, allRecipes, prepMaster) {
    const rules = Array.isArray(prepMaster?.rules) && prepMaster.rules.length ? prepMaster.rules : [
      { ingredient: "きのこ類", aliases: ["しめじ", "えのき", "まいたけ", "しいたけ"], bestPrep: "freeze", reason: "冷凍で細胞壁が壊れ、加熱時の旨みが爆増します。" },
      { ingredient: "鶏むね肉", aliases: ["鶏むね", "むね肉", "鶏もも"], bestPrep: "freeze_seasoned", reason: "木〜金用は塩麹や酒で下味冷凍するとしっとり柔らかくなります。" },
      { ingredient: "豚肉", aliases: ["豚こま", "豚バラ", "豚ロース"], bestPrep: "freeze_seasoned", reason: "木〜金用は下味冷凍しておくと平日焼くだけ5分で味しみ抜群！" },
      { ingredient: "大根", aliases: ["冬大根", "だいこん"], bestPrep: "fridge_prep", reason: "月〜火用は半月切り冷蔵、木〜金用は冷凍で10分味しみ。" },
      { ingredient: "ブロッコリー", aliases: ["ぶろっこりー"], bestPrep: "fridge_prep", reason: "レンジ2分蒸し→冷蔵でVitC約85%キープ＆弁当に即投入。" },
      { ingredient: "ほうれん草・葉物", aliases: ["ほうれん草", "白菜", "キャベツ", "小松菜"], bestPrep: "just_before", reason: "生カット放置はVitCと水気が抜けるため当日直前カットが基本。" }
    ];
    const usedMap = new Map();
    for (let d = 0; d < 7; d++) {
      const mObj = weekMeals?.[d]?.dinner;
      const ids = getMealRecipeIds(mObj);
      ids.forEach((rid) => {
        const rec = allRecipes.find((r) => r.id === rid);
        if (!rec) return;
        const blob = `${rec.title} ${(rec.ingredients || []).map((i) => i.name).join(" ")}`;
        rules.forEach((rule) => {
          const hit = [rule.ingredient, ...(rule.aliases || [])].some((kw) => kw && blob.includes(kw));
          if (hit) {
            const cur = usedMap.get(rule.ingredient) || { rule, days: [], recipes: [] };
            if (!cur.days.includes(d)) cur.days.push(d);
            if (!cur.recipes.includes(rec.title)) cur.recipes.push(rec.title);
            usedMap.set(rule.ingredient, cur);
          }
        });
      });
    }
    const items = [];
    usedMap.forEach(({ rule, days, recipes }) => {
      const maxDay = Math.max(...days);
      let kind = "fridge";
      let badge = "🧊 冷蔵仕込み（月〜火用）";
      if (rule.bestPrep === "just_before") {
        kind = "just_before";
        badge = "⚡ 当日直前カット（鮮度重視）";
      } else if (rule.bestPrep === "freeze" || (rule.bestPrep === "freeze_seasoned" && maxDay >= 2)) {
        kind = "freeze";
        badge = `❄️ 下味・旨み冷凍（${DAYS_JP[maxDay]}曜用）`;
      }
      items.push({
        kind,
        badge,
        ingredient: rule.ingredient,
        daysLabel: days.map((x) => `${DAYS_JP[x]}曜`).join("・"),
        recipes: recipes.slice(0, 3),
        reason: rule.reason || ""
      });
    });
    const order = { freeze: 0, fridge: 1, just_before: 2 };
    return items.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9));
  }

  function runWeeklyStrategySolver(allRecipes, familyProfile, householdSettings, mix, pillars, style) {
    const mealStyle = style || strategyStyle || "full";
    const ngWords = [...(familyProfile?.allergens || []), ...(familyProfile?.ngIngredients || [])].filter(Boolean);
    const safeRecipes = (allRecipes || []).filter((r) => {
      const blob = `${r.title} ${(r.ingredients || []).map((i) => i.name).join(" ")}`;
      return !ngWords.some((ng) => blob.includes(ng));
    });
    const slots = [];
    for (let i = 0; i < (mix.chicken || 0); i++) slots.push("鶏");
    for (let i = 0; i < (mix.pork || 0); i++) slots.push("豚");
    for (let i = 0; i < (mix.fish || 0); i++) slots.push("魚");
    for (let i = 0; i < (mix.noodle || 0); i++) slots.push("丼・麺");
    const targetDays = slots.slice(0, 7);

    const isBento = householdSettings?.routinePreset === "bento_weekday" || householdSettings?.staples?.lunch === "bento";
    const isNoBreakfast = householdSettings?.routinePreset === "bento_weekday" || householdSettings?.staples?.breakfast === "none";
    const usedMain = new Set();
    const usedSide = new Set();
    const usedSoup = new Set();

    const pickByType = (types, usedSet, catRe) => {
      const pool = safeRecipes.filter((r) => types.includes(r.dishType || "main"));
      const fresh = pool.filter((r) => !usedSet.has(r.id));
      const base = fresh.length ? fresh : pool;
      if (!base.length) return null;
      const scored = base
        .map((r) => {
          const blob = `${r.title} ${(r.ingredients || []).map((i) => i.name).join(" ")}`;
          let sc = catRe ? (catRe.test(blob) ? 10 : 1) : 2;
          (pillars || []).forEach((pl) => {
            if (pl && blob.includes(pl)) sc += 6;
          });
          return { r, sc };
        })
        .sort((a, b) => b.sc - a.sc);
      const hit = scored[0]?.r || null;
      if (hit) usedSet.add(hit.id);
      return hit;
    };

    const nextWeek = Array.from({ length: 7 }, (_, d) => {
      const cat = targetDays[d];
      const baseDay = {
        breakfast: isNoBreakfast ? { ...createEmptyMeal(), quickMode: "skip" } : createEmptyMeal(),
        lunch: isBento && d >= 1 && d <= 4 ? { ...createEmptyMeal(), isLeftover: true, quickMode: "" } : { ...createEmptyMeal(), quickMode: "eatout" },
        dinner: createEmptyMeal()
      };
      if (!cat) {
        baseDay.dinner = { ...createEmptyMeal(), quickMode: "eatout" };
        return baseDay;
      }
      const catRe = cat === "鶏" ? /鶏|とり|チキン/ : cat === "豚" ? /豚|ぶた|ポーク/ : cat === "魚" ? /鮭|さけ|ぶり|さば|魚|じゃこ/ : /丼|麺|うどん|パスタ|カレー/;
      const mainRec = pickByType(["main"], usedMain, catRe) || safeRecipes[d % Math.max(1, safeRecipes.length)];
      if (mainRec) baseDay.dinner.main = mainRec.id;

      if (mealStyle === "full") {
        const sideRec = pickByType(["side", "prep"], usedSide, null);
        if (sideRec) baseDay.dinner.side = sideRec.id;
      }
      if (mealStyle === "one_soup" || mealStyle === "full") {
        const soupRec = pickByType(["soup"], usedSoup, null);
        if (soupRec) baseDay.dinner.soup = soupRec.id;
      }
      return baseDay;
    });

    if (isBento) {
      for (let d = 1; d < 5; d++) {
        if (nextWeek[d - 1]?.dinner?.main) {
          nextWeek[d].lunch.main = nextWeek[d - 1].dinner.main;
          if (nextWeek[d - 1]?.dinner?.side) nextWeek[d].lunch.side = nextWeek[d - 1].dinner.side;
          nextWeek[d].lunch.isLeftover = true;
          nextWeek[d].lunch.quickMode = "";
        }
      }
    }
    return nextWeek;
  }

  // =========================================================
  // v3.1 線画SVGアイコン集（絵文字廃止・統一トーン）
  // =========================================================
  const UI_SVG = Object.freeze({
    calendar: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    book: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    cart: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
    gear: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    sliders: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
    list: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
    swap: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
    info: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    chart: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
    chef: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"/><line x1="6" y1="17" x2="18" y2="17"/></svg>`,
    ext: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    plus: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    trash: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
    star: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    edit: `<svg class="v3-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`
  });

  const PREP_STORAGE_GUIDES = Object.freeze({
    "大根": {
      period: "冷蔵 4〜5日 ／ 冷凍 約1ヶ月",
      cut: "煮物用は皮を厚めにむいて2cm厚の半月切り、汁物用はいちょう切りに。",
      wrap: "水気をキッチンペーパーで拭き、重ならないよう平らにして保存袋へ（空気を抜く）。",
      thaw: "冷凍した大根は解凍せず凍ったまま煮汁へ。繊維が壊れて10分で中まで味が染みます。"
    },
    "きのこ類": {
      period: "冷蔵 3日 ／ 冷凍 約1ヶ月",
      cut: "洗わずに石づきを切り落とし、食べやすく手でほぐす（しいたけは薄切り）。",
      wrap: "数種類をミックスして保存袋へ入れ、平らにして冷凍すると使いやすい。",
      thaw: "凍ったままフライパンや鍋へ投入。加熱時に旨み（グアニル酸）がアップします。"
    },
    "鶏むね肉": {
      period: "冷蔵 2日 ／ 下味冷凍 約3週間",
      cut: "繊維を断つようにそぎ切り、または一口大にカットしてフォークで数ヶ所刺す。",
      wrap: "酒・塩麹・しょうゆ等の下味を揉み込み、空気を抜いて薄く平らに冷凍。",
      thaw: "使う日の朝に冷蔵室へ移して自然解凍、または流水半解凍でそのまま焼く。"
    },
    "豚肉": {
      period: "冷蔵 2日 ／ 下味冷凍 約3週間",
      cut: "豚こまはそのまま、豚バラ・ロースは食べやすい長さにカット。",
      wrap: "しょうが焼きダレや塩麹を揉み込み、1回分ずつ薄く平らにして冷凍。",
      thaw: "使う朝に冷蔵室へ移すか、凍ったまま少量の酒を加えて蒸し焼きにする。"
    },
    "ブロッコリー": {
      period: "冷蔵 3〜4日 ／ 冷凍 約1ヶ月",
      cut: "小房に分け、茎も硬い外皮をむいて薄切りにする。",
      wrap: "レンジ600Wで2分硬めに蒸し、粗熱を取って水気を拭いてから保存。",
      thaw: "冷蔵はそのまま、冷凍は凍ったままスープや炒め物へ投入。"
    },
    "ほうれん草": {
      period: "冷蔵 3〜4日 ／ 冷凍 約1ヶ月",
      cut: "すぐ使う分は当日直前にざく切り。冷凍する分は硬めに下茹でorレンチンして4cm幅に。",
      wrap: "生冷蔵は濡れたキッチンペーパーで根元を包み、立てて保存。冷凍は水気を固く絞って小分けラップ。",
      thaw: "冷凍は自然解凍して和え物に、または凍ったまま汁物・炒め物へ。"
    },
    "白菜": {
      period: "冷蔵 5〜7日 ／ 冷凍 約1ヶ月",
      cut: "芯は繊維を断つようにそぎ切り、葉はざく切りに分けておく。",
      wrap: "カット後は水気を拭き、保存袋で冷蔵または生のまま冷凍。",
      thaw: "冷凍白菜は凍ったまま鍋・重ね蒸し・スープへ入れるとすぐトロトロに。"
    },
    "れんこん": {
      period: "冷蔵 4〜5日 ／ 冷凍 約3週間",
      cut: "皮をむいて薄切り・半月切りにし、酢水に5分さらしてアク抜き。",
      wrap: "水気をしっかり拭いて保存袋へ。すりおろしは1回分ずつ平らに冷凍。",
      thaw: "凍ったまま炒め物・煮物・汁物へ投入するとシャキッと仕上がります。"
    }
  });

  function openStorageGuideModal(ingName, prepInfo) {
    const key = Object.keys(PREP_STORAGE_GUIDES).find((k) => String(ingName || "").includes(k) || k.includes(String(ingName || "").replace(/・.*/, "")));
    const g = key ? PREP_STORAGE_GUIDES[key] : {
      period: prepInfo?.kind === "freeze" ? "冷凍 約3週間〜1ヶ月" : "冷蔵 3〜4日",
      cut: "使う料理に合わせて食べやすくカットし、水気をしっかり拭いておく。",
      wrap: "空気を抜いて保存袋に入れ、冷凍する場合は薄く平らにして急速冷凍。",
      thaw: prepInfo?.reason || "冷凍した食材は凍ったまま加熱調理するとドリップが出にくく美味しく仕上がります。"
    };
    const badgeText = prepInfo?.kind === "freeze" ? "下味・旨み冷凍" : prepInfo?.kind === "just_before" ? "当日直前カット" : "冷蔵仕込み";
    openSafeModal(
      `${ingName}の保存＆切り方ガイド`,
      `
        <div style="display:grid;gap:10px;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="v3-prep-pill is-${prepInfo?.kind || "fridge"}">${SEC.escapeHtml(badgeText)}</span>
            <strong style="font-size:12.5px;">${SEC.escapeHtml(g.period)}</strong>
          </div>
          <div class="v3-guide-row"><strong>切り方のコツ</strong><div>${SEC.escapeHtml(g.cut)}</div></div>
          <div class="v3-guide-row"><strong>保存・包み方</strong><div>${SEC.escapeHtml(g.wrap)}</div></div>
          <div class="v3-guide-row"><strong>使うとき（解凍）</strong><div>${SEC.escapeHtml(g.thaw)}</div></div>
        </div>
      `
    );
  }

  function openInfoHint(title, body) {
    openSafeModal(
      title || "解説",
      `<p style="margin:0;font-size:13px;line-height:1.65;color:#3f3a34;">${SEC.escapeHtml(body || "")}</p>`
    );
  }

  function makePrUrl(keyword, customUrl) {
    if (typeof STORE.buildPrPurchaseUrl === "function") return STORE.buildPrPurchaseUrl(keyword, customUrl);
    const u = String(customUrl || "").trim();
    if (/^https?:\/\//i.test(u)) return u;
    return `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(String(keyword || "無添加 調味料"))}/`;
  }

  // =========================================================
  // v3.1 「メニューを組む」専用シート（見る画面から完全分離）
  // =========================================================
  function getSafeWeekFromData(data) {
    const wk = [data?.weeklyMenu, data?.weekMeals, data?.weekly].find((a) => Array.isArray(a) && a.length === 7);
    if (wk) {
      return wk.map((d) => ({
        breakfast: { ...(d?.breakfast || createEmptyMeal()) },
        lunch: { ...(d?.lunch || createEmptyMeal()) },
        dinner: { ...(d?.dinner || createEmptyMeal()) }
      }));
    }
    return Array.from({ length: 7 }, () => ({
      breakfast: createEmptyMeal(),
      lunch: createEmptyMeal(),
      dinner: createEmptyMeal()
    }));
  }

  function openV4RecipePickerModal(opts, data) {
    const allRecipes = Array.isArray(data?.recipes) ? data.recipes : [];
    const slotType = ["main", "side", "soup"].includes(opts?.slotType) ? opts.slotType : "main";
    const slotMeta = {
      main: { label: "主菜", accept: ["main"] },
      side: { label: "副菜", accept: ["side", "prep"] },
      soup: { label: "汁物", accept: ["soup"] }
    }[slotType];
    const curId = String(opts?.currentId || "");
    const favIds = Array.isArray(data?.householdSettings?.favoriteRecipeIds) ? data.householdSettings.favoriteRecipeIds : [];
    const sm = getCurrentSeasonMeta();
    const typeMatchCount = allRecipes.filter((r) => slotMeta.accept.includes(r.dishType || "main")).length;

    let query = "";
    let filterTab = typeMatchCount <= 2 ? "all" : "match"; // match / all / fav / light_prep / low_cost
    let sortBy = "season"; // season / prep / quick

    openSafeModal(opts?.title || `${slotMeta.label}を写真から選ぶ`, `<div id="v4PickerRoot"></div>`, () => {
      const root = document.getElementById("v4PickerRoot");
      if (!root) return;

      const draw = () => {
        const q = query.trim().toLowerCase();
        const scored = allRecipes
          .filter((r) => {
            if (r.dishType === "staple" && filterTab !== "all") return false;
            if (filterTab === "match" && !slotMeta.accept.includes(r.dishType || "main")) return false;
            if (filterTab === "fav" && !favIds.includes(r.id)) return false;
            if (filterTab === "low_cost" && getRecipeCostTier(r).tier === "high") return false;
            if (filterTab === "light_prep" && computeRecipePrepCost(r).level === "heavy") return false;
            if (!q) return true;
            const blob = `${r.title} ${(r.ingredients || []).map((i) => i.name).join(" ")}`.toLowerCase();
            return blob.includes(q);
          })
          .map((r) => {
            let sc = slotMeta.accept.includes(r.dishType || "main") ? 18 : 0;
            sc += scoreRecipeBySeason(r, sm).score;
            if (favIds.includes(r.id)) sc += 8;
            const prep = computeRecipePrepCost(r);
            const mins = Number(r.timeMin || r.cookTime || 20);
            return { r, sc, prep, mins };
          })
          .sort((a, b) => {
            if (sortBy === "prep") return a.prep.prepMin - b.prep.prepMin || b.sc - a.sc;
            if (sortBy === "quick") return a.mins - b.mins || b.sc - a.sc;
            return b.sc - a.sc;
          });

        root.innerHTML = `
          <div style="display:grid;gap:10px;">
            <div style="display:flex;gap:6px;align-items:center;">
              <input type="search" id="v4PickSearch" class="v3-input-yl" value="${SEC.escapeHtml(query)}" placeholder="食材・料理名で検索" style="flex:1;" />
              ${opts?.allowClear && curId ? `<button type="button" class="season-btn-sm" id="v4PickClearBtn" style="color:#b91c1c;border-color:#fecaca;white-space:nowrap;">外す</button>` : ""}
            </div>

            <div class="v3-filter-bar">
              <div class="v3-filter-pills">
                <button type="button" class="v3-filter-pill ${filterTab === "match" ? "active" : ""}" data-v4pk-tab="match">${slotMeta.label} (${typeMatchCount})</button>
                <button type="button" class="v3-filter-pill ${filterTab === "light_prep" ? "active" : ""}" data-v4pk-tab="light_prep">下準備ラク</button>
                <button type="button" class="v3-filter-pill ${filterTab === "fav" ? "active" : ""}" data-v4pk-tab="fav">定番 (${favIds.length})</button>
                <button type="button" class="v3-filter-pill ${filterTab === "low_cost" ? "active" : ""}" data-v4pk-tab="low_cost">節約</button>
                <button type="button" class="v3-filter-pill ${filterTab === "all" ? "active" : ""}" data-v4pk-tab="all">すべて</button>
              </div>
              <button type="button" class="v3-sort-pill" id="v4PickSortBtn">${sortBy === "prep" ? "仕込み短順" : sortBy === "quick" ? "時短順" : `${sm.badge}順`}</button>
            </div>

            <div class="v3-picker-scroll">
              ${scored.length ? `
                <div class="v3-photo-grid-3">
                  ${scored.slice(0, 54).map(({ r, prep }) => renderVisualRecipeCard3Col(r, {
                    isFav: favIds.includes(r.id),
                    isSelected: r.id === curId,
                    trBadge: r.id === curId ? "選択中" : "",
                    blText: `仕込${prep.prepMin}分·${Number(r.timeMin || 15)}分`,
                    dataAttr: `data-v4pick-rid="${SEC.escapeHtml(r.id)}"`
                  })).join("")}
                </div>
              ` : `<div class="muted-text" style="text-align:center;padding:18px;font-size:12px;">該当する料理がありません。「すべて」を押してみてください。</div>`}
            </div>
          </div>
        `;

        const inp = root.querySelector("#v4PickSearch");
        inp?.addEventListener("input", (e) => {
          query = e.target.value || "";
          draw();
          const ni = root.querySelector("#v4PickSearch");
          if (ni) { ni.focus(); ni.setSelectionRange(query.length, query.length); }
        });
        root.querySelectorAll("[data-v4pk-tab]").forEach((btn) => {
          btn.addEventListener("click", () => { filterTab = btn.getAttribute("data-v4pk-tab") || "all"; draw(); });
        });
        root.querySelector("#v4PickSortBtn")?.addEventListener("click", () => {
          sortBy = sortBy === "season" ? "prep" : sortBy === "prep" ? "quick" : "season";
          draw();
        });
        root.querySelector("#v4PickClearBtn")?.addEventListener("click", () => {
          SHELL.closeModal();
          if (typeof opts?.onClear === "function") opts.onClear();
        });
        root.querySelectorAll("[data-v4pick-rid]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const rid = btn.getAttribute("data-v4pick-rid") || "";
            if (!rid) return;
            const picked = allRecipes.find((x) => x.id === rid);
            SHELL.closeModal();
            if (picked && typeof opts?.onPick === "function") opts.onPick(picked);
          });
        });
      };

      draw();
    });
  }

  function openSlotPickerModal(dayIdx, slotType, data) {
    openV4RecipePickerModal({
      title: `${DAYS_JP[dayIdx] || ""}曜・メニューを選ぶ`,
      slotType,
      onPick: (rec) => {
        const next = getSafeWeekFromData(data);
        if (!next[dayIdx].dinner) next[dayIdx].dinner = createEmptyMeal();
        next[dayIdx].dinner.quickMode = "";
        next[dayIdx].dinner[slotType] = rec.id;
        STORE.saveWeeklyMenu(next, data.weekGoal || "strategy");
        renderSeason();
      }
    }, data);
  }

  function extractRecipeCanonIngredients(rec) {
    const out = [];
    (rec?.ingredients || []).forEach((ing) => {
      const c = typeof normalizeMainIngredientName === "function" ? normalizeMainIngredientName(ing?.name) : String(ing?.name || "").trim();
      if (c && !out.includes(c)) out.push(c);
    });
    return out;
  }

  function findIngredientVisualMeta(ingName, data, allRecipes) {
    const key = String(ingName || "").trim();
    const hyg = typeof getIngredientHygieneRank === "function" ? getIngredientHygieneRank(key) : { rank: 1 };
    const cat = hyg.rank === 3 ? "meat_fish" : hyg.rank === 2 ? "other" : "veg";
    const catLabel = cat === "meat_fish" ? "肉・魚" : cat === "other" ? "きのこ・他" : "野菜";

    // 1) data内の旬のもの配列から一致する食材写真＆メモを最優先で取得
    const arrayPools = [];
    if (data && typeof data === "object") {
      Object.values(data).forEach((val) => {
        if (Array.isArray(val) && val.length && val[0] && typeof val[0] === "object" && "name" in val[0] && "img" in val[0]) {
          arrayPools.push(val);
        }
      });
    }
    for (const pool of arrayPools) {
      const hit = pool.find((x) => {
        const xn = String(x?.name || "");
        return xn && (xn === key || xn.includes(key) || key.includes(xn.replace(/^(冬|春|夏|秋|新|寒|霜降り|ちぢみ|完熟)/, "")));
      });
      if (hit && hit.img) {
        return {
          img: safeImgSrc(hit.img),
          cat,
          catLabel,
          sub: String(hit.nutrients || hit.nutritionSummary || hit.benefit || hit.tag || "").slice(0, 18)
        };
      }
    }

    // 2) 旬マスタに無い食材（肉類など）はその食材を使う代表レシピ写真をフォールバック
    const recHit = (allRecipes || []).find((r) => {
      if (!r?.img) return false;
      const blob = `${r.title || ""} ${(r.ingredients || []).map((i) => i.name).join(" ")}`;
      return blob.includes(key);
    });
    return {
      img: recHit ? safeImgSrc(recHit.img) : "",
      cat,
      catLabel,
      sub: recHit ? recHit.title.slice(0, 14) : ""
    };
  }

  function renderVisualRecipeCard3Col(rec, opts = {}) {
    const src = safeImgSrc(rec?.img);
    const kcal = Number(rec?.nutrition?.kcal || rec?.kcal || 0);
    const mins = Number(rec?.timeMin || rec?.cookTime || 0);
    const cost = typeof getRecipeCostTier === "function" ? getRecipeCostTier(rec) : { tier: "mid", label: "普段使い" };
    const isFav = Boolean(opts.isFav);
    const isSelected = Boolean(opts.isSelected);
    const tlText = opts.tlBadge || (isFav ? "定番" : cost.label);
    const tlCls = opts.tlCls || (isFav ? "is-fav" : cost.tier === "high" ? "is-high" : cost.tier === "low" ? "is-low" : "");
    const trText = opts.trBadge || (isSelected ? "選択中" : "");
    const blText = opts.blText || [mins ? `${mins}分` : "", kcal ? `${kcal}kcal` : ""].filter(Boolean).join("·");
    const subText = opts.subText !== undefined
      ? opts.subText
      : (typeof extractRecipeCanonIngredients === "function" ? extractRecipeCanonIngredients(rec).slice(0, 2).join("・") : "");
    const attrStr = opts.dataAttr || "";

    return `
      <button type="button" class="v3-photo-card ${isSelected ? "is-selected" : ""}" ${attrStr}>
        <div class="v3-photo-wrap">
          ${src ? `<img src="${SEC.escapeHtml(src)}" alt="${SEC.escapeHtml(rec?.title || "")}" loading="lazy" />` : `<div class="v3-photo-empty">${UI_SVG.chef}</div>`}
          ${tlText ? `<span class="v3-photo-badge is-tl ${tlCls}">${SEC.escapeHtml(tlText)}</span>` : ""}
          ${trText ? `<span class="v3-photo-badge is-tr is-accent">${SEC.escapeHtml(trText)}</span>` : ""}
          ${blText ? `<span class="v3-photo-badge is-bl">${SEC.escapeHtml(blText)}</span>` : ""}
        </div>
        <div class="v3-photo-body">
          <div class="v3-photo-title">${SEC.escapeHtml(rec?.title || "")}</div>
          ${subText ? `<div class="v3-photo-sub">${SEC.escapeHtml(subText)}</div>` : ""}
        </div>
      </button>
    `;
  }

  function getCurrentSeasonMeta() {
    const m = new Date().getMonth() + 1;
    if (m === 12 || m <= 2) {
      return {
        id: "winter",
        label: "冬",
        badge: "冬旬",
        keywords: ["大根", "白菜", "ほうれん草", "ぶり", "寒ぶり", "れんこん", "みかん", "ゆず", "ねぎ", "ブロッコリー", "鍋", "煮", "みそ", "生姜", "スープ", "蒸し", "あんかけ"]
      };
    }
    if (m >= 3 && m <= 5) {
      return {
        id: "spring",
        label: "春",
        badge: "春旬",
        keywords: ["新玉ねぎ", "キャベツ", "春キャベツ", "たけのこ", "菜の花", "アスパラ", "あさり", "さやえんどう", "いちご", "わかめ", "さっぱり", "炒め"]
      };
    }
    if (m >= 6 && m <= 8) {
      return {
        id: "summer",
        label: "夏",
        badge: "夏旬",
        keywords: ["トマト", "なす", "きゅうり", "ピーマン", "オクラ", "ゴーヤ", "とうもろこし", "ズッキーニ", "梅", "大葉", "冷", "そうめん", "ポン酢", "南蛮", "サラダ"]
      };
    }
    return {
      id: "autumn",
      label: "秋",
      badge: "秋旬",
      keywords: ["きのこ", "しめじ", "まいたけ", "えのき", "さつまいも", "かぼちゃ", "鮭", "さんま", "さば", "れんこん", "なす", "ごぼう", "栗", "照り焼き", "甘辛"]
    };
  }

  function getRecipeCostTier(rec) {
    const blob = `${rec?.title || ""} ${(rec?.ingredients || []).map((i) => i.name).join(" ")}`;
    const highRe = /寒ぶり|ぶり|ブリ|真鱈|たら|タラ|鮭|さけ|サーモン|牛肉|牛こま|牛バラ|ステーキ|うなぎ|カニ|蟹|えび|海老|ホタテ|ほたて|豆乳鍋|すき焼き|しゃぶしゃぶ|みかん/;
    const lowRe = /鶏むね|鶏もも|鶏肉|とり|チキン|豚こま|豚バラ|豚肉|ひき肉|豆腐|油揚げ|卵|もやし|大根|白菜|キャベツ|ほうれん草|ブロッコリー|きのこ|れんこん|うどん|丼|からあげ/;
    if (highRe.test(blob)) return { tier: "high", label: "ごちそう", rank: 3 };
    if (lowRe.test(blob)) return { tier: "low", label: "節約", rank: 1 };
    return { tier: "mid", label: "普段使い", rank: 2 };
  }

  function scoreRecipeBySeason(rec, seasonMeta) {
    const sm = seasonMeta || getCurrentSeasonMeta();
    const blob = `${rec?.title || ""} ${(rec?.tags || []).join(" ")} ${(rec?.ingredients || []).map((i) => i.name).join(" ")}`;
    let score = 0;
    const hitWords = [];
    sm.keywords.forEach((kw) => {
      if (blob.includes(kw)) {
        score += 4;
        if (hitWords.length < 2) hitWords.push(kw);
      }
    });
    if (rec?.season === sm.id || rec?.season === sm.label) score += 8;
    return { score, isInSeason: score >= 4, hitWords };
  }

  function getSeasonSortedFavorites(allRecipes, favIds) {
    const sm = getCurrentSeasonMeta();
    const favSet = new Set(Array.isArray(favIds) ? favIds : []);
    const list = (allRecipes || [])
      .filter((r) => favSet.has(r.id))
      .map((r) => ({ rec: r, ...scoreRecipeBySeason(r, sm) }))
      .sort((a, b) => b.score - a.score || (a.rec.title || "").localeCompare(b.rec.title || "", "ja"));
    return { season: sm, items: list };
  }

  const V4_PROTEIN_DEFS = Object.freeze([
    { id: "鶏", label: "鶏肉", re: /鶏|とり|チキン|ささみ/ },
    { id: "豚", label: "豚肉", re: /豚|ぶた|ポーク|ベーコン|ハム/ },
    { id: "魚", label: "魚介", re: /鮭|さけ|ぶり|さば|たら|真鱈|牡蠣|魚|じゃこ|かつお/ },
    { id: "ひき肉", label: "ひき肉", re: /ひき肉|挽肉|ミンチ|そぼろ/ },
    { id: "豆腐", label: "豆腐・大豆", re: /豆腐|油揚げ|厚揚げ|豆乳|納豆/ },
    { id: "卵", label: "卵", re: /卵|たまご|玉子/ }
  ]);

  function computeRecipePrepCost(rec) {
    if (!rec) return { prepMin: 4, cutCount: 0, actionCount: 0, level: "light", shortLabel: "仕込3分・ラク" };
    const blocks = typeof getRecipeBlocks === "function" ? getRecipeBlocks(rec) : [];
    const prepBlocks = blocks.filter((b) => b?.type === "prep" || String(b?.label || "").includes("下準備"));
    const fullBlob = `${rec.title || ""} ${blocks.map((b) => `${b.label || ""} ${b.text || ""}`).join(" ")}`;

    const isNoKnife = /キッチンバサミ|手でちぎ|包丁いらず|まな板不要|そのまま/.test(fullBlob);
    let cutCount = 0;
    const heavyActions = [];

    if (Array.isArray(rec.prepTasks) && rec.prepTasks.length) {
      rec.prepTasks.forEach((pt) => {
        if (pt?.cut) cutCount += 1;
        if (pt?.action && !heavyActions.includes(pt.action)) heavyActions.push(pt.action);
      });
    } else {
      prepBlocks.forEach((pb) => {
        const clauses = String(pb?.text || "").split(/[。・\n]+/).map((c) => c.trim()).filter(Boolean);
        clauses.forEach((cl) => {
          const sp = extractPrepSpecFromText(cl);
          if (!sp) return;
          if (sp.cut && !isNoKnife) cutCount += 1;
          (sp.actions || []).forEach((ac) => {
            if (!heavyActions.includes(ac)) heavyActions.push(ac);
          });
        });
      });
    }

    const extraHeavyRe = /下茹で|下ゆで|霜降り|アク抜き|あく抜き|すりおろ|塩もみ|水切り|衣づけ|片栗粉をまぶ/;
    if (!heavyActions.length && extraHeavyRe.test(fullBlob)) {
      const m = fullBlob.match(extraHeavyRe);
      if (m) heavyActions.push(m[0].replace("片栗粉をまぶ", "衣づけ").replace("すりおろ", "すりおろし"));
    }

    let prepMin = isNoKnife ? 2 : Math.max(3, cutCount * 2 + heavyActions.length * 4);
    const totalTime = Number(rec.timeMin || 15);
    if (totalTime <= 8) prepMin = Math.min(prepMin, 3);
    else if (totalTime >= 24 && heavyActions.length) prepMin = Math.max(prepMin, 11);
    prepMin = Math.min(18, prepMin);

    let level = "normal";
    let shortLabel = `下準備${prepMin}分・切るだけ`;
    if (prepMin <= 4 && !heavyActions.length) {
      level = "light";
      shortLabel = isNoKnife ? `下準備${prepMin}分・包丁不要` : `下準備${prepMin}分・ラク`;
    } else if (prepMin >= 9 || heavyActions.length >= 1) {
      level = "heavy";
      shortLabel = `下準備${prepMin}分・${heavyActions[0] || "しっかり"}`;
    }
    return { prepMin, cutCount, actionCount: heavyActions.length, actions: heavyActions, level, shortLabel };
  }

  function mealSetItemsToCookItems(setItems, allRecipes) {
    const slotMap = { main: "主菜", side: "副菜", soup: "汁物" };
    const out = [];
    (setItems || []).forEach((it, idx) => {
      const rec = (allRecipes || []).find((r) => r.id === it.recipeId);
      if (!rec) return;
      const dIdx = Number.isInteger(it.assignedDay) && it.assignedDay >= 0 && it.assignedDay <= 6 ? it.assignedDay : -1;
      out.push({
        itemId: it.itemId || `msi-${idx}`,
        dayIdx: dIdx,
        dayLabel: dIdx >= 0 ? `${DAYS_JP[dIdx]}曜` : "",
        slotKey: it.slotType || "main",
        slotLabel: slotMap[it.slotType] || "主菜",
        rec,
        done: Boolean(it.done),
        reason: it.reason || "",
        cookKey: `v4item::${it.itemId || idx}`
      });
    });
    return out;
  }

  function buildPrepJudgeForSetItems(cookItems, prepMaster) {
    const rules = Array.isArray(prepMaster?.rules) && prepMaster.rules.length ? prepMaster.rules : [
      { ingredient: "きのこ類", aliases: ["しめじ", "えのき", "まいたけ", "しいたけ"], bestPrep: "freeze", reason: "冷凍で細胞壁が壊れ、加熱時の旨みがグッと増えます。" },
      { ingredient: "鶏むね肉", aliases: ["鶏むね", "むね肉", "鶏もも"], bestPrep: "freeze_seasoned", reason: "後半に使う分は塩麹や酒で下味冷凍するとしっとり柔らかくなります。" },
      { ingredient: "豚肉", aliases: ["豚こま", "豚バラ", "豚ロース"], bestPrep: "freeze_seasoned", reason: "下味冷凍しておくと忙しい日は焼くだけ5分で味しみ抜群！" },
      { ingredient: "大根", aliases: ["冬大根", "だいこん"], bestPrep: "fridge_prep", reason: "前半用は半月・いちょう切りで冷蔵、後半用は冷凍すると10分で味しみ。" },
      { ingredient: "ブロッコリー", aliases: ["ぶろっこりー"], bestPrep: "fridge_prep", reason: "レンジ2分硬め蒸し→冷蔵でVitC約85%キープ＆すぐ使えます。" },
      { ingredient: "ほうれん草・葉物", aliases: ["ほうれん草", "白菜", "キャベツ", "小松菜"], bestPrep: "just_before", reason: "生カット放置はVitCが抜けやすいため、濡れペーパー冷蔵または下茹で冷凍へ。" }
    ];
    const usedMap = new Map();
    (cookItems || []).forEach((ci, idx) => {
      const rec = ci.rec;
      const blob = `${rec.title} ${(rec.ingredients || []).map((i) => i.name).join(" ")}`;
      rules.forEach((rule) => {
        const hit = [rule.ingredient, ...(rule.aliases || [])].some((kw) => kw && blob.includes(kw));
        if (hit) {
          const cur = usedMap.get(rule.ingredient) || { rule, count: 0, maxOrder: 0 };
          cur.count += 1;
          cur.maxOrder = Math.max(cur.maxOrder, ci.dayIdx >= 0 ? ci.dayIdx : idx);
          usedMap.set(rule.ingredient, cur);
        }
      });
    });
    const out = [];
    usedMap.forEach(({ rule, maxOrder }) => {
      let kind = "fridge";
      if (rule.bestPrep === "just_before") kind = "just_before";
      else if (rule.bestPrep === "freeze" || (rule.bestPrep === "freeze_seasoned" && maxOrder >= 2)) kind = "freeze";
      out.push({ kind, ingredient: rule.ingredient, reason: rule.reason || "" });
    });
    return out;
  }

  function computeSetPrepSummary(setItems, allRecipes, servings, prepMaster) {
    const cookItems = mealSetItemsToCookItems(setItems, allRecipes);
    const prepItems = buildPrepJudgeForSetItems(cookItems, prepMaster);
    const prepBatches = buildPrepBatchGroups(cookItems, prepItems, servings || 2);

    let rawPrepMin = 0;
    let heavyCount = 0;
    cookItems.forEach((ci) => {
      const pc = computeRecipePrepCost(ci.rec);
      rawPrepMin += pc.prepMin;
      if (pc.level === "heavy") heavyCount += 1;
    });

    let taskCount = 0;
    let mergedCount = 0;
    const mergedLabels = [];
    prepBatches.forEach((grp) => {
      grp.tasks.forEach((t) => {
        taskCount += 1;
        if (t.usages.length >= 2) {
          mergedCount += 1;
          mergedLabels.push(`${grp.name}（${t.label.split(" ／ ")[0]}×${t.usages.length}品）`);
        }
      });
    });

    const savedMin = mergedCount * 3;
    const totalPrepMin = Math.max(3, rawPrepMin - savedMin);
    const avgPerDish = cookItems.length ? totalPrepMin / cookItems.length : 0;

    let loadLevel = "normal";
    let loadLabel = "ふつう";
    if (avgPerDish <= 4.2 && heavyCount === 0) {
      loadLevel = "light";
      loadLabel = "ラク（時短向き）";
    } else if (heavyCount >= 2 || totalPrepMin >= 36) {
      loadLevel = "heavy";
      loadLabel = "しっかり（忙しい週は『来週へ』推奨）";
    }

    return {
      totalPrepMin,
      savedMin,
      taskCount,
      mergedCount,
      mergedLabels: mergedLabels.slice(0, 3),
      heavyCount,
      loadLevel,
      loadLabel,
      prepBatches,
      prepItems,
      cookItems
    };
  }

  function evaluateSetNutritionAndFix(setItems, allRecipes, familyProfile, myTastePref = "normal", budgetMode = "budget") {
    const cookItems = mealSetItemsToCookItems(setItems, allRecipes);
    const mains = cookItems.filter((x) => x.slotKey === "main");
    const mealDenom = Math.max(1, mains.length || Math.ceil(cookItems.length / 2) || 1);
    const usedIds = new Set(cookItems.map((x) => x.rec.id));

    const sum = { kcal: 0, p: 0, f: 0, c: 0, saltG: 0, vitD: 0, vitC: 0, iron: 0, fiber: 0, calc: 0 };
    cookItems.forEach((ci) => {
      const r = ci.rec;
      const tm = getEffectiveTasteMult(r, myTastePref);
      sum.kcal += Number(r.kcal || 0);
      sum.p += Number(r.p || 0);
      sum.f += Number(r.f || 0);
      sum.c += Number(r.c || 0);
      sum.saltG += Number(r.saltG || 0) * tm;
      sum.vitD += Number(r.vitD || 0);
      sum.vitC += Number(r.vitC || 0);
      sum.iron += Number(r.iron || 0);
      sum.fiber += Number(r.fiber || 0);
      sum.calc += Number(r.calc || 0);
    });

    // 1食平均（ご飯1杯 234kcal / P3.8g / C55.6g を加えた食卓基準）
    const perMeal = {
      kcal: Math.round(sum.kcal / mealDenom + 234),
      p: Math.round(sum.p / mealDenom + 4),
      f: Math.round(sum.f / mealDenom + 1),
      c: Math.round(sum.c / mealDenom + 55),
      saltG: Math.round((sum.saltG / mealDenom) * 10) / 10,
      vitD: Math.min(100, Math.round((sum.vitD / mealDenom) * 1.8)),
      vitC: Math.min(100, Math.round((sum.vitC / mealDenom) * 1.8)),
      iron: Math.min(100, Math.round((sum.iron / mealDenom) * 1.8)),
      fiber: Math.min(100, Math.round((sum.fiber / mealDenom + 6) * 1.7)),
      calc: Math.min(100, Math.round((sum.calc / mealDenom) * 1.9))
    };

    const estDayNut = {
      kcal: Math.round(perMeal.kcal * 2.55),
      p: Math.round(perMeal.p * 2.4),
      saltG: Math.round(perMeal.saltG * 2.4 * 10) / 10,
      vitD: perMeal.vitD,
      vitC: perMeal.vitC,
      iron: perMeal.iron,
      fiber: perMeal.fiber,
      calc: perMeal.calc
    };

    const members = Array.isArray(familyProfile?.members) ? familyProfile.members : [];
    const servingPlan = typeof STORE.computeFamilyServingPlan === "function"
      ? STORE.computeFamilyServingPlan(members, estDayNut)
      : { plans: [], recommendedServings: familyProfile?.servings || 2 };

    const hasGrowth = members.some((m) => (STORE.SEASON_DRI_STANDARDS?.[m.ageGroup])?.isGrowth);
    const gaps = [];
    if (perMeal.iron < (hasGrowth ? 66 : 56)) gaps.push({ key: "iron", label: "鉄分", deficit: 75 - perMeal.iron });
    if (perMeal.vitC < 60) gaps.push({ key: "vitC", label: "ビタミンC", deficit: 75 - perMeal.vitC });
    if (perMeal.calc < (hasGrowth ? 68 : 52)) gaps.push({ key: "calc", label: "カルシウム", deficit: 75 - perMeal.calc });
    if (perMeal.vitD < 52) gaps.push({ key: "vitD", label: "ビタミンD", deficit: 68 - perMeal.vitD });
    if (perMeal.fiber < 55) gaps.push({ key: "fiber", label: "食物繊維", deficit: 70 - perMeal.fiber });
    if (perMeal.p < 22) gaps.push({ key: "p", label: "たんぱく質", deficit: (26 - perMeal.p) * 3 });
    gaps.sort((a, b) => b.deficit - a.deficit);

    const memberChecks = members.length
      ? servingPlan.plans.map((pl) => {
          const mIssues = [];
          if (pl.isGrowth && perMeal.calc < 68) mIssues.push("Ca");
          if (pl.isGrowth && perMeal.iron < 66) mIssues.push("鉄");
          if (!pl.isGrowth && gaps[0] && gaps[0].deficit > 18) mIssues.push(gaps[0].label.replace("ビタミン", "Vit"));
          if (perMeal.saltG * 2.3 > pl.targetSaltMax + 0.6) mIssues.push("塩分注意");
          return {
            label: pl.label,
            isGrowth: pl.isGrowth,
            ok: mIssues.length === 0,
            statusText: mIssues.length ? `${mIssues.join("・")}あと少し` : "栄養◎",
            portionHint: `主食×${pl.stapleMult}・主菜×${pl.mainMult}（汁物×1.0）`,
            addons: (pl.addons || []).map((a) => a.label)
          };
        })
      : [{
          label: "わが家基準",
          isGrowth: false,
          ok: gaps.length === 0,
          statusText: gaps.length ? `${gaps[0].label}を少し足すと完璧` : "PFC・ビタミン良好◎",
          portionHint: `${familyProfile?.servings || 2}人前基準`,
          addons: []
        }];

    // 行動できる1タップ栄養補正（副菜追加 × 主菜入替）
    let fix = null;
    if (gaps.length > 0 && cookItems.length > 0) {
      const topGap = gaps[0];
      const gk = topGap.key;
      const safePool = (allRecipes || []).filter((r) => {
        if (usedIds.has(r.id)) return false;
        if (detectRecipeAllergens(r, familyProfile).length > 0) return false;
        if (budgetMode === "budget" && getRecipeCostTier(r).tier === "high") return false;
        return true;
      });

      const addSideCands = safePool
        .filter((r) => ["side", "prep", "soup"].includes(r.dishType))
        .sort((a, b) => Number(b[gk] || 0) - Number(a[gk] || 0));
      const bestAdd = addSideCands[0] && Number(addSideCands[0][gk] || 0) >= 18 ? addSideCands[0] : null;

      let bestSwap = null;
      if (mains.length > 0) {
        const weakestMain = [...mains].sort((a, b) => Number(a.rec[gk] || 0) - Number(b.rec[gk] || 0))[0];
        const mainCands = safePool
          .filter((r) => (r.dishType || "main") === "main")
          .sort((a, b) => Number(b[gk] || 0) - Number(a[gk] || 0));
        const candMain = mainCands[0];
        if (weakestMain && candMain && Number(candMain[gk] || 0) - Number(weakestMain.rec[gk] || 0) >= 12) {
          bestSwap = { itemId: weakestMain.itemId, oldRec: weakestMain.rec, newRec: candMain };
        }
      }

      if (bestAdd || bestSwap) {
        const parts = [];
        if (bestAdd) parts.push(`${bestAdd.dishType === "soup" ? "汁物" : "副菜"}に「${bestAdd.title}」を追加`);
        if (bestSwap) parts.push(`主菜「${bestSwap.oldRec.title.slice(0, 11)}…」を「${bestSwap.newRec.title}」に変更`);
        fix = {
          nutrientLabel: topGap.label,
          headline: `${topGap.label}を補強すると家族全員バッチリ！`,
          description: `${parts.join("し、")}すると${topGap.label}がしっかり整います。`,
          addRec: bestAdd,
          swapMain: bestSwap
        };
      }
    }

    return { perMeal, estDayNut, memberChecks, servingPlan, gaps, fix };
  }

  function generateV4ProposalItems(draft, data) {
    const allRecipes = Array.isArray(data?.recipes) ? data.recipes : [];
    const familyProfile = getSafeFamilyProfile(data);
    const favIds = new Set(data?.householdSettings?.favoriteRecipeIds || []);
    const fridgeItems = Array.isArray(data?.fridgeItems) ? data.fridgeItems : [];
    const weights = familyProfile.localPrefWeights || {};
    const sm = getCurrentSeasonMeta();

    const safePool = allRecipes.filter((r) => detectRecipeAllergens(r, familyProfile).length === 0 && r.dishType !== "staple");
    const usedIds = new Set();
    const outItems = [];
    let treatUsed = 0;

    const selectedProteins = Array.isArray(draft?.proteins) ? draft.proteins : [];
    const selectedIngs = Array.isArray(draft?.seasonalIngs) ? draft.seasonalIngs : [];
    const keepRecIds = Array.isArray(draft?.keepRecipeIds) ? draft.keepRecipeIds : [];
    const stapleNames = draft?.useStaples
      ? (data?.householdSettings?.weeklyStapleItems || []).filter((x) => x.enabled).map((x) => x.name)
      : [];

    const scoreCandidate = (r, slotType, targetProteinId) => {
      const blob = `${r.title} ${(r.ingredients || []).map((i) => i.name).join(" ")}`;
      const cost = getRecipeCostTier(r);
      const prep = computeRecipePrepCost(r);
      const fr = matchFridgeForRecipe(r, fridgeItems);

      if (draft.budgetMode === "budget" && cost.tier === "high") return { sc: -999, reason: "" };
      if (draft.budgetMode === "treat" && cost.tier === "high" && (treatUsed >= 1 || slotType !== "main")) return { sc: -999, reason: "" };

      let sc = scoreRecipeBySeason(r, sm).score;
      let reason = "";

      // 余裕度（下準備コスト連動）
      if (draft.effortLevel === "busy") {
        if (prep.level === "light") sc += 22;
        else if (prep.level === "heavy") sc -= 35;
        if (Number(r.timeMin || 20) <= 15) sc += 12;
      } else if (draft.effortLevel === "relaxed") {
        if (prep.level === "heavy") sc += 8;
        if (cost.tier === "high" && draft.budgetMode === "treat" && treatUsed === 0) sc += 16;
      } else {
        if (prep.level !== "heavy") sc += 8;
      }

      // 旬食材・急ぎ在庫・タンパク源・定番・ML学習重み
      const hitSeasonal = selectedIngs.find((ing) => blob.includes(ing));
      if (hitSeasonal) { sc += 28; reason = `${hitSeasonal}を活用`; }
      if (fr.urgentHits.length) { sc += 24; if (!reason) reason = `急ぎ:${fr.urgentHits[0]}`; }

      if (slotType === "main" && targetProteinId) {
        const pDef = V4_PROTEIN_DEFS.find((p) => p.id === targetProteinId);
        if (pDef && pDef.re.test(blob)) {
          sc += 24;
          if (!reason) reason = `${pDef.label}メイン`;
        }
      } else if (slotType === "main" && selectedProteins.length) {
        const anyP = V4_PROTEIN_DEFS.find((p) => selectedProteins.includes(p.id) && p.re.test(blob));
        if (anyP) { sc += 15; if (!reason) reason = `${anyP.label}メイン`; }
      }

      const hitStaple = stapleNames.find((st) => st && blob.includes(st.replace(/\(.*\)/, "")));
      if (hitStaple) { sc += 8; if (!reason) reason = `定番${hitStaple}活用`; }

      if (favIds.has(r.id)) { sc += 11; if (!reason) reason = "わが家の定番"; }
      sc += Number(weights[`rec:${r.id}`] || 0) * 8;

      if (!reason) {
        if (cost.tier === "high") reason = "ごちそう枠";
        else if (prep.level === "light") reason = "仕込みラク";
        else if (scoreRecipeBySeason(r, sm).isInSeason) reason = `${sm.badge}おすすめ`;
        else reason = "栄養バランス";
      }
      return { sc: sc + Math.random() * 1.2, reason };
    };

    // 1) キープ箱で「今回入れる」に選ばれたレシピを最優先採用
    keepRecIds.forEach((krid) => {
      const rec = safePool.find((r) => r.id === krid);
      if (!rec || usedIds.has(rec.id)) return;
      const st = rec.dishType === "soup" ? "soup" : rec.dishType === "side" || rec.dishType === "prep" ? "side" : "main";
      usedIds.add(rec.id);
      if (getRecipeCostTier(rec).tier === "high") treatUsed += 1;
      outItems.push({
        itemId: `msi-p-${Date.now()}-${outItems.length}`,
        recipeId: rec.id,
        slotType: st,
        done: false,
        assignedDay: -1,
        reason: "キープ箱から採用"
      });
    });

    // 2) 主菜・副菜・汁物を指定品数まで補充（タンパク源はローテーション配分）
    const fillSlot = (slotType, acceptTypes, targetCount) => {
      let curCnt = outItems.filter((x) => x.slotType === slotType).length;
      let pIdx = 0;
      while (curCnt < targetCount) {
        const targetProt = slotType === "main" && selectedProteins.length
          ? selectedProteins[pIdx % selectedProteins.length]
          : "";
        pIdx += 1;
        const cands = safePool
          .filter((r) => acceptTypes.includes(r.dishType || "main") && !usedIds.has(r.id))
          .map((r) => ({ r, ...scoreCandidate(r, slotType, targetProt) }))
          .filter((x) => x.sc > -500)
          .sort((a, b) => b.sc - a.sc);
        const top = cands[0];
        if (!top) break;
        usedIds.add(top.r.id);
        if (getRecipeCostTier(top.r).tier === "high") treatUsed += 1;
        outItems.push({
          itemId: `msi-p-${Date.now()}-${outItems.length}`,
          recipeId: top.r.id,
          slotType,
          done: false,
          assignedDay: -1,
          reason: top.reason
        });
        curCnt += 1;
      }
    };

    fillSlot("main", ["main"], Number(draft?.counts?.main ?? 3));
    fillSlot("side", ["side", "prep"], Number(draft?.counts?.side ?? 2));
    fillSlot("soup", ["soup"], Number(draft?.counts?.soup ?? 1));

    // 主菜に採用された食材を副菜・汁でも使い回すためソート整列
    const orderRank = { main: 1, side: 2, soup: 3 };
    return outItems.sort((a, b) => (orderRank[a.slotType] || 9) - (orderRank[b.slotType] || 9));
  }

  function findLightPrepReplacement(excludeIds, slotType, data, budgetMode = "budget") {
    const allRecipes = Array.isArray(data?.recipes) ? data.recipes : [];
    const familyProfile = getSafeFamilyProfile(data);
    const accept = slotType === "soup" ? ["soup"] : slotType === "side" ? ["side", "prep"] : ["main"];
    const cands = allRecipes
      .filter((r) => {
        if (excludeIds.has(r.id)) return false;
        if (!accept.includes(r.dishType || "main")) return false;
        if (detectRecipeAllergens(r, familyProfile).length > 0) return false;
        if (budgetMode === "budget" && getRecipeCostTier(r).tier === "high") return false;
        return true;
      })
      .map((r) => ({ r, prep: computeRecipePrepCost(r) }))
      .sort((a, b) => a.prep.prepMin - b.prep.prepMin || Number(a.r.timeMin || 15) - Number(b.r.timeMin || 15));
    return cands[0]?.r || null;
  }

  // 道②：いい買い物リストの保存・振り返り・メニュー改良モーダル
  function openGoodListEditorModal(baseList, data, isNewSave = false) {
    const allRecipes = Array.isArray(data?.recipes) ? data.recipes : [];
    const sm = getCurrentSeasonMeta();
    const state = {
      id: isNewSave ? "" : (baseList?.id || ""),
      title: baseList?.title || `${sm.label}の買い出し成功セット（${(baseList?.items || []).length}品）`,
      rating: Number(baseList?.rating || 5),
      reflectionMemo: baseList?.reflectionMemo || "",
      effortLevel: baseList?.effortLevel || "normal",
      budgetMode: baseList?.budgetMode || "budget",
      publishAlso: Boolean(baseList?.isPublic),
      items: (baseList?.items || []).map((it, idx) => ({
        itemId: it.itemId || `gli-${Date.now()}-${idx}`,
        recipeId: it.recipeId,
        slotType: it.slotType || "main",
        done: false,
        assignedDay: -1,
        reason: it.reason || ""
      }))
    };

    const quickReflections = [
      "野菜をムダなく使い切れて食費◎",
      "次回は副菜を1品減らしても十分回る",
      "下ごしらえまとめ切りで平日が超ラクだった",
      "お弁当用にメインのお肉を＋100g増やすと完璧"
    ];

    openSafeModal(
      isNewSave ? "「いい買い物リスト」に保存・振り返り" : "いい買い物リストの振り返り・改良",
      `<div id="v4GoodListModalRoot"></div>`,
      () => {
        const root = document.getElementById("v4GoodListModalRoot");
        if (!root) return;

        const syncText = () => {
          const ti = root.querySelector("#v4GlTitleIn");
          const mm = root.querySelector("#v4GlMemoIn");
          const pb = root.querySelector("#v4GlPubChk");
          if (ti) state.title = ti.value;
          if (mm) state.reflectionMemo = mm.value;
          if (pb) state.publishAlso = pb.checked;
        };

        const draw = () => {
          const slotLabelMap = { main: "主菜", side: "副菜", soup: "汁物" };
          root.innerHTML = `
            <div style="display:grid;gap:12px;">
              <div>
                <label style="display:block;font-size:12px;font-weight:800;margin-bottom:4px;">リストの名前</label>
                <input id="v4GlTitleIn" class="v3-input-yl" maxlength="70" value="${SEC.escapeHtml(state.title)}" placeholder="例：冬大根と鶏・豚の平日15分セット" />
              </div>

              <div>
                <label style="display:block;font-size:12px;font-weight:800;margin-bottom:4px;">今回の買い出し・うまくいった度</label>
                <div style="display:flex;gap:6px;">
                  ${[1, 2, 3, 4, 5].map((n) => `
                    <button type="button" class="v3-filter-pill ${state.rating >= n ? "active" : ""}" data-v4gl-rate="${n}">★${n}</button>
                  `).join("")}
                </div>
              </div>

              <div>
                <label style="display:block;font-size:12px;font-weight:800;margin-bottom:4px;">振り返り・次回の改良メモ（ここをこうすれば良かった！）</label>
                <textarea id="v4GlMemoIn" class="v3-input-yl" rows="3" maxlength="240" placeholder="例：大根1本は少し多かったので次は1/2本にする。木曜は疲れるから副菜あと1品減らしてOK！">${SEC.escapeHtml(state.reflectionMemo)}</textarea>
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
                  ${quickReflections.map((qr) => `<button type="button" class="season-chip" style="height:26px;font-size:10.5px;" data-v4gl-qmemo="${SEC.escapeHtml(qr)}">＋ ${SEC.escapeHtml(qr)}</button>`).join("")}
                </div>
              </div>

              <div style="display:grid;gap:6px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:12px;">セット内のメニュー（${state.items.length}品・その場で改良OK）</strong>
                  <div style="display:flex;gap:4px;">
                    <button type="button" class="season-btn-sm" data-v4gl-add="main">${UI_SVG.plus} 主菜</button>
                    <button type="button" class="season-btn-sm" data-v4gl-add="side">${UI_SVG.plus} 副菜</button>
                    <button type="button" class="season-btn-sm" data-v4gl-add="soup">${UI_SVG.plus} 汁物</button>
                  </div>
                </div>
                <div style="display:grid;gap:5px;max-height:28vh;overflow-y:auto;">
                  ${state.items.map((it, idx) => {
                    const rec = allRecipes.find((r) => r.id === it.recipeId);
                    if (!rec) return "";
                    return `
                      <div class="v3-plate-item" style="padding:5px 8px;">
                        <div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;">
                          <span class="v3-slot-pill is-${it.slotType}">${slotLabelMap[it.slotType] || "主菜"}</span>
                          <strong style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${SEC.escapeHtml(rec.title)}</strong>
                        </div>
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="v3-icon-btn" data-v4gl-swap="${idx}" title="別の料理へ入替">${UI_SVG.swap}</button>
                          <button type="button" class="v3-icon-del" data-v4gl-del="${idx}" title="外す">${UI_SVG.trash}</button>
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>

              <label style="display:flex;align-items:center;gap:7px;font-size:12px;font-weight:800;cursor:pointer;padding:8px 10px;border-radius:10px;background:#faf8f4;border:1px solid #e7e1d6;">
                <input type="checkbox" id="v4GlPubChk" ${state.publishAlso ? "checked" : ""} />
                <span>「みんなのいい買い物リスト」にも公開して知恵をシェアする</span>
              </label>

              <button type="button" class="btn btn-primary btn-full" id="v4GlSaveBtn">${isNewSave ? "いい買い物リストに保存する" : "改良した内容で上書き保存する"}</button>
            </div>
          `;

          root.querySelectorAll("[data-v4gl-rate]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncText();
              state.rating = Number(btn.getAttribute("data-v4gl-rate") || 5);
              draw();
            });
          });
          root.querySelectorAll("[data-v4gl-qmemo]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncText();
              const add = btn.getAttribute("data-v4gl-qmemo") || "";
              state.reflectionMemo = state.reflectionMemo ? `${state.reflectionMemo}／${add}` : add;
              draw();
            });
          });
          root.querySelectorAll("[data-v4gl-del]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncText();
              state.items.splice(Number(btn.getAttribute("data-v4gl-del")), 1);
              draw();
            });
          });
          root.querySelectorAll("[data-v4gl-swap]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncText();
              const idx = Number(btn.getAttribute("data-v4gl-swap"));
              const target = state.items[idx];
              if (!target) return;
              openV4RecipePickerModal({
                title: "改良：別の料理へ入れ替える",
                slotType: target.slotType,
                currentId: target.recipeId,
                onPick: (picked) => {
                  state.items[idx].recipeId = picked.id;
                  openGoodListEditorModal({ ...state, isPublic: state.publishAlso }, data, isNewSave);
                }
              }, data);
            });
          });
          root.querySelectorAll("[data-v4gl-add]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncText();
              const st = btn.getAttribute("data-v4gl-add") || "main";
              openV4RecipePickerModal({
                title: "リストへ料理を追加",
                slotType: st,
                onPick: (picked) => {
                  state.items.push({ itemId: `gli-${Date.now()}`, recipeId: picked.id, slotType: st, done: false, assignedDay: -1, reason: "改良追加" });
                  openGoodListEditorModal({ ...state, isPublic: state.publishAlso }, data, isNewSave);
                }
              }, data);
            });
          });
          root.querySelector("#v4GlSaveBtn")?.addEventListener("click", () => {
            syncText();
            const res = STORE.saveMyGoodList({
              id: state.id,
              title: state.title,
              rating: state.rating,
              reflectionMemo: state.reflectionMemo,
              effortLevel: state.effortLevel,
              budgetMode: state.budgetMode,
              isPublic: state.publishAlso,
              items: state.items
            });
            if (!res?.ok) {
              SHELL.showToast(res?.error || "保存できませんでした");
              return;
            }
            if (state.publishAlso && res.goodList?.id) {
              STORE.publishGoodListToPublic(res.goodList.id);
            }
            SHELL.closeModal();
            v4HubMode = "my_lists";
            SHELL.showToast(state.publishAlso ? "いい買い物リストに保存＆みんなへ公開しました！" : "わが家のいい買い物リストに保存しました！");
            renderSeason();
          });
        };

        draw();
      }
    );
  }

  // =========================================================
  // v4.7 献立デッキ構築エンジン（3段階難易度 × 6枚正直カード × 軸＋相棒進化スロット × 本気度採点）
  // =========================================================
  const V47_TIER_META = Object.freeze({
    easy: {
      id: "easy",
      icon: "🌱",
      label: "やさしい",
      sub: "15秒・主菜3枚",
      maxScore: 35,
      clearScore: 20,
      defaultMainCount: 3
    },
    normal: {
      id: "normal",
      icon: "🌿",
      label: "ふつう",
      sub: "使い切り＋休む日",
      maxScore: 75,
      clearScore: 50,
      defaultMainCount: 5
    },
    hard: {
      id: "hard",
      icon: "🔥",
      label: "むずかしい",
      sub: "仕込み合算＆栄養S",
      maxScore: 100,
      clearScore: 70,
      masterScore: 80,
      defaultMainCount: 5
    }
  });

  const V47_HONEST_CARDS = Object.freeze([
    { id: "quick3", icon: "⚡", title: "15秒・主菜3枚だけ", desc: "疲れた夜に時短メイン3品を即編成" },
    { id: "rescue", icon: "🥬", title: "旬と急ぎ在庫を救済", desc: "冷蔵庫の急ぎ食材と今月の旬を完食" },
    { id: "budget", icon: "💰", title: "平日ガチ節約コンボ", desc: "鶏・豚・豆腐×野菜使い回しで食費圧縮" },
    { id: "prep",   icon: "❄️", title: "まとめ仕込みで平日5分", desc: "切り方合算＆下味冷凍コンボを優先" },
    { id: "nutri",  icon: "💪", title: "家族の栄養ランクS充填", desc: "鉄・Ca・VitD/Cを逃さず黄金比編成" },
    { id: "auto",   icon: "🎲", title: "今の難易度でおまかせ", desc: "選択中のモード基準で一発フル編成" }
  ]);

  function isTierUnlocked(tierId, lic) {
    if (tierId === "easy") return true;
    if (lic?.unlockedAll) return true;
    if (tierId === "normal") return Boolean(lic?.clearedEasy || lic?.unlockedTier === "normal" || lic?.unlockedTier === "hard");
    if (tierId === "hard") return Boolean(lic?.clearedNormal || lic?.unlockedTier === "hard");
    return false;
  }

  function computeMealDeckScore(items, tierId, restDays, data) {
    const tier = V47_TIER_META[tierId] || V47_TIER_META.easy;
    const allRecipes = Array.isArray(data?.recipes) ? data.recipes : [];
    const familyProfile = getSafeFamilyProfile(data);
    const myTastePref = data?.myTastePref || "normal";
    const fridgeItems = Array.isArray(data?.fridgeItems) ? data.fridgeItems : [];
    const validItems = (items || []).filter((it) => allRecipes.some((r) => r.id === it.recipeId));

    const prepSum = computeSetPrepSummary(validItems, allRecipes, familyProfile.servings, data?.v3Masters?.prepScience);
    const nutEval = evaluateSetNutritionAndFix(validItems, allRecipes, familyProfile, myTastePref, "budget");
    const pm = nutEval.perMeal;

    // 栄養ランク S / A / B / C 判定（八訂＆家族DRIベース）
    const avgMicro = Math.round((pm.vitD + pm.vitC + pm.iron + pm.calc + pm.fiber) / 5);
    const saltSafe = pm.saltG <= 2.6;
    const proteinOk = pm.p >= 21;
    let nutRank = "-";
    if (validItems.length >= 2) {
      if (validItems.length >= 3 && avgMicro >= 70 && proteinOk && saltSafe && nutEval.gaps.length === 0) nutRank = "S";
      else if (validItems.length >= 3 && avgMicro >= 52 && saltSafe) nutRank = "A";
      else if (avgMicro >= 35) nutRank = "B";
      else nutRank = "C";
    }

    // 横断使い切りコンボ集計（同じ正規化食材を2品以上で使用）
    const ingUseMap = new Map();
    let urgentRescued = 0;
    let pantryOkCount = 0;
    let highCostCount = 0;
    const urgentTriggered = new Set();

    validItems.forEach((it) => {
      const rec = allRecipes.find((r) => r.id === it.recipeId);
      if (!rec) return;
      if (getRecipeCostTier(rec).tier === "high") highCostCount += 1;
      if (analyzeRecipePantryFit(rec, data?.householdSettings).allHave) pantryOkCount += 1;
      const fm = matchFridgeForRecipe(rec, fridgeItems);
      fm.urgentHits.forEach((u) => urgentTriggered.add(u));
      extractRecipeCanonIngredients(rec).forEach((c) => {
        if (!/^(鶏もも肉|鶏むね肉|豚肉|ご飯|卵)$/.test(c)) {
          ingUseMap.set(c, (ingUseMap.get(c) || 0) + 1);
        }
      });
    });
    urgentRescued = urgentTriggered.size;

    const sharedIngs = Array.from(ingUseMap.entries())
      .filter(([, cnt]) => cnt >= 2)
      .map(([name, cnt]) => ({ name, cnt }))
      .sort((a, b) => b.cnt - a.cnt);

    const mainsCnt = validItems.filter((x) => x.slotType === "main").length;
    const subCnt = validItems.filter((x) => x.slotType !== "main").length;
    const cookDaysTarget = tierId === "easy" ? 3 : Math.max(2, 7 - (Array.isArray(restDays) ? restDays.length : 2));

    // 頑張った分だけ上がる傾斜採点（適当押しでは満点にならない設計）
    const breakdown = [];
    let score = 0;

    if (tierId === "easy") {
      const basePt = Math.min(16, mainsCnt * 5 + (mainsCnt >= 3 ? 1 : 0));
      const rescuePt = Math.min(8, sharedIngs.length * 4 + urgentRescued * 4 + (validItems.length >= 3 ? 2 : 0));
      const pantryPt = validItems.length ? Math.round((pantryOkCount / validItems.length) * 5) : 0;
      const nutPt = nutRank === "S" ? 6 : nutRank === "A" ? 5 : nutRank === "B" ? 3 : 0;
      score = Math.min(35, basePt + rescuePt + pantryPt + nutPt);
      if (basePt) breakdown.push(`主菜デッキ +${basePt}`);
      if (rescuePt) breakdown.push(`旬・使い回し +${rescuePt}`);
      if (pantryPt) breakdown.push(`家調味料 +${pantryPt}`);
      if (nutPt) breakdown.push(`栄養${nutRank} +${nutPt}`);
    } else if (tierId === "normal") {
      const mainFit = Math.min(14, Math.round((Math.min(mainsCnt, cookDaysTarget) / cookDaysTarget) * 14));
      const pairFit = Math.min(8, subCnt * 3);
      const comboPt = Math.min(24, sharedIngs.reduce((s, x) => s + (x.cnt >= 3 ? 12 : 9), 0) + urgentRescued * 5);
      const costPt = highCostCount === 0 ? 11 : highCostCount === 1 ? 8 : 2;
      const nutPt = nutRank === "S" ? 18 : nutRank === "A" ? 14 : nutRank === "B" ? 7 : 0;
      score = validItems.length ? Math.min(75, mainFit + pairFit + comboPt + costPt + nutPt) : 0;
      if (mainFit + pairFit) breakdown.push(`編成 +${mainFit + pairFit}`);
      if (comboPt) breakdown.push(`🔗完食コンボ +${comboPt}`);
      if (costPt && validItems.length >= 3) breakdown.push(`💰予算規律 +${costPt}`);
      if (nutPt) breakdown.push(`🥗栄養${nutRank} +${nutPt}`);
    } else {
      // 🔥 むずかしい（100点満点・80pt以上で👑マスター認定）
      const mainFit = Math.min(12, Math.round((Math.min(mainsCnt, cookDaysTarget) / cookDaysTarget) * 12));
      const pairFit = Math.min(8, subCnt * 2);
      const comboPt = Math.min(20, sharedIngs.reduce((s, x) => s + (x.cnt >= 3 ? 11 : 8), 0));
      const prepPt = Math.min(20, prepSum.mergedCount * 8 + (prepSum.loadLevel !== "heavy" && validItems.length >= 5 ? 4 : 0));
      const rescueCostPt = Math.min(12, urgentRescued * 5 + (highCostCount <= 1 && validItems.length >= 4 ? 6 : 0) + (pantryOkCount === validItems.length && validItems.length >= 4 ? 3 : 0));
      const nutPt = nutRank === "S" ? 28 : nutRank === "A" ? 17 : nutRank === "B" ? 7 : 0;
      score = validItems.length ? Math.min(100, mainFit + pairFit + comboPt + prepPt + rescueCostPt + nutPt) : 0;
      if (mainFit + pairFit) breakdown.push(`一汁二菜編成 +${mainFit + pairFit}`);
      if (comboPt) breakdown.push(`🔗完食コンボ +${comboPt}`);
      if (prepPt) breakdown.push(`🔪仕込み合算 +${prepPt}`);
      if (rescueCostPt) breakdown.push(`♻️救済・予算 +${rescueCostPt}`);
      if (nutPt) breakdown.push(`👑栄養${nutRank} +${nutPt}`);
    }

    const combos = [];
    if (sharedIngs.length) combos.push({ hot: true, text: `🔗 完食コンボ：${sharedIngs.slice(0, 2).map((x) => `${x.name}×${x.cnt}品`).join("・")}` });
    if (prepSum.mergedCount > 0) combos.push({ hot: true, text: `🔪 まとめ切り短縮 −${prepSum.savedMin}分` });
    if (urgentRescued > 0) combos.push({ hot: true, text: `🔥 急ぎ在庫救済 ×${urgentRescued}` });
    if (validItems.length >= 3 && pantryOkCount === validItems.length) combos.push({ hot: false, text: "🧂 買い足し調味料ゼロ" });

    return {
      tier,
      score,
      maxScore: tier.maxScore,
      clearTarget: tier.clearScore,
      masterTarget: tier.masterScore || tier.clearScore,
      isCleared: score >= tier.clearScore,
      isMaster: tierId === "hard" && score >= (tier.masterScore || 80),
      nutRank,
      nutEval,
      prepSum,
      sharedIngs,
      urgentRescued,
      cookDaysTarget,
      combos,
      breakdown
    };
  }

  function buildPresetDeckByHonestCard(cardId, draft, data) {
    const tierId = draft.deckTier || "easy";
    const restDays = Array.isArray(draft.restDays) ? draft.restDays : [5, 6];
    const cookDays = tierId === "easy" ? 3 : Math.max(2, 7 - restDays.length);
    const allRecipes = Array.isArray(data?.recipes) ? data.recipes : [];
    const fridgeItems = Array.isArray(data?.fridgeItems) ? data.fridgeItems : [];
    const urgentIngs = fridgeItems.filter((x) => x.urgent).map((x) => normalizeMainIngredientName(x.name) || x.name);
    const monthItems = (data?.seasonalItems || []).filter((s) => Array.isArray(s.months) && s.months.includes(Number(data?.currentMonth || new Date().getMonth() + 1)));
    const topSeasonals = monthItems.slice(0, 3).map((s) => normalizeMainIngredientName(s.name) || s.name);

    const baseCounts = tierId === "easy"
      ? { main: 3, side: cardId === "nutri" ? 1 : 0, soup: cardId === "nutri" ? 1 : 0 }
      : tierId === "normal"
        ? { main: cookDays, side: Math.min(3, Math.max(2, cookDays - 2)), soup: 1 }
        : { main: cookDays, side: Math.min(4, Math.max(2, cookDays - 1)), soup: 2 };

    const tempDraft = {
      ...draft,
      counts: baseCounts,
      effortLevel: cardId === "quick3" ? "busy" : cardId === "prep" ? "normal" : draft.effortLevel || "normal",
      budgetMode: cardId === "budget" ? "budget" : draft.budgetMode || "budget",
      proteins: cardId === "budget" ? ["鶏", "豚", "豆腐"] : cardId === "nutri" ? ["鶏", "魚", "豚"] : (draft.proteins?.length ? draft.proteins : ["鶏", "豚"]),
      seasonalIngs: cardId === "rescue" || cardId === "prep" || cardId === "budget"
        ? Array.from(new Set([...urgentIngs, ...topSeasonals.slice(0, 2)])).slice(0, 4)
        : draft.seasonalIngs || []
    };

    if (cardId === "quick3") {
      tempDraft.counts = { main: 3, side: 0, soup: 0 };
    }

    let items = generateV4ProposalItems(tempDraft, data);

    // 栄養S充填またはむずかしいモード時は不足栄養の自動コンボ補正も1段適用
    if ((cardId === "nutri" || (cardId === "auto" && tierId === "hard")) && items.length) {
      const ev = evaluateSetNutritionAndFix(items, allRecipes, getSafeFamilyProfile(data), data?.myTastePref || "normal", tempDraft.budgetMode);
      if (ev.fix?.swapMain) {
        items = items.map((it) => it.itemId === ev.fix.swapMain.itemId ? { ...it, recipeId: ev.fix.swapMain.newRec.id, reason: `${ev.fix.nutrientLabel}コンボ` } : it);
      }
      if (ev.fix?.addRec && !items.some((x) => x.recipeId === ev.fix.addRec.id)) {
        items.push({
          itemId: `msi-auto-${Date.now()}`,
          recipeId: ev.fix.addRec.id,
          slotType: ev.fix.addRec.dishType === "soup" ? "soup" : "side",
          done: false,
          assignedDay: -1,
          reason: `${ev.fix.nutrientLabel}ランクUP`
        });
      }
    }
    return { items, counts: baseCounts, effortLevel: tempDraft.effortLevel, budgetMode: tempDraft.budgetMode, seasonalIngs: tempDraft.seasonalIngs };
  }

  function getWorkingV4Draft(data) {
    const lic = data?.mealDeckLicense || (STORE.getMealDeckLicense ? STORE.getMealDeckLicense() : { unlockedTier: "easy", unlockedAll: false });
    if (!_v4WorkingDraft) {
      const saved = STORE.getMealBuilderDraft ? STORE.getMealBuilderDraft() : {};
      const defTier = lic.unlockedAll ? "hard" : isTierUnlocked("normal", lic) ? "normal" : "easy";
      _v4WorkingDraft = {
        active: Boolean(saved.active),
        savedAt: saved.savedAt || "",
        step: 1,
        deckTier: isTierUnlocked(saved.deckTier, lic) ? saved.deckTier : defTier,
        restDays: Array.isArray(saved.restDays) ? saved.restDays : [5, 6],
        axisKey: saved.axisKey || (Array.isArray(saved.seasonalIngs) && saved.seasonalIngs[0]) || "",
        partnerKey: saved.partnerKey || "",
        autoPairCombo: saved.autoPairCombo !== false,
        counts: saved.counts || { main: 3, side: 2, soup: 1 },
        effortLevel: saved.effortLevel || "normal",
        budgetMode: saved.budgetMode || "budget",
        proteins: Array.isArray(saved.proteins) && saved.proteins.length ? saved.proteins : ["鶏", "豚"],
        seasonalIngs: Array.isArray(saved.seasonalIngs) ? saved.seasonalIngs : [],
        keepRecipeIds: Array.isArray(saved.keepRecipeIds) ? saved.keepRecipeIds : [],
        useStaples: saved.useStaples !== false,
        proposalItems: Array.isArray(saved.proposalItems) ? saved.proposalItems : []
      };
    }
    // 旬詳細モーダル等から seasonalIngs 付きで飛んできた場合は自動で軸カードに装填
    if (Array.isArray(_v4WorkingDraft.seasonalIngs) && _v4WorkingDraft.seasonalIngs.length && !_v4WorkingDraft.axisKey) {
      _v4WorkingDraft.axisKey = _v4WorkingDraft.seasonalIngs[0];
    }
    _v4WorkingDraft.step = 1; // 1タップ「← 戻る」で常に一覧へ気持ちよく戻れるよう1画面統合
    if (!isTierUnlocked(_v4WorkingDraft.deckTier, lic)) {
      _v4WorkingDraft.deckTier = "easy";
    }
    return _v4WorkingDraft;
  }

  function persistWorkingV4Draft(activeFlag = true) {
    if (!_v4WorkingDraft) return;
    _v4WorkingDraft.active = activeFlag;
    _v4WorkingDraft.step = 1;
    const res = STORE.saveMealBuilderDraft?.(_v4WorkingDraft);
    if (res?.draft) {
      _v4WorkingDraft = { ..._v4WorkingDraft, ...res.draft, step: 1 };
    }
  }

  function buildV4FullBuilderHtml(data) {
    const draft = getWorkingV4Draft(data);
    const lic = data?.mealDeckLicense || (STORE.getMealDeckLicense ? STORE.getMealDeckLicense() : {});
    const allRecipes = Array.isArray(data?.recipes) ? data.recipes : [];
    const familyProfile = getSafeFamilyProfile(data);
    const favIds = Array.isArray(data?.householdSettings?.favoriteRecipeIds) ? data.householdSettings.favoriteRecipeIds : [];
    const fridgeItems = Array.isArray(data?.fridgeItems) ? data.fridgeItems : [];
    const keepBox = STORE.getKeepBox ? STORE.getKeepBox() : [];
    const sm = getCurrentSeasonMeta();

    const pItems = Array.isArray(draft.proposalItems) ? draft.proposalItems : [];
    const deckEval = computeMealDeckScore(pItems, draft.deckTier, draft.restDays, data);
    const nutEval = deckEval.nutEval;
    const slotLabelMap = { main: "主菜", side: "副菜", soup: "汁物" };

    // 軸カード候補（急ぎ在庫 ➔ キープ箱食材 ➔ 今月の旬食材 ➔ 主力タンパク源）
    const axisCards = [];
    const seenAxis = new Set();
    const pushAxis = (key, label, tag, img, isUrgent = false) => {
      const k = String(key || "").trim();
      if (!k || seenAxis.has(k)) return;
      seenAxis.add(k);
      axisCards.push({ key: k, label: label || k, tag, img: safeImgSrc(img), isUrgent });
    };

    fridgeItems.filter((x) => x.urgent).forEach((fr) => {
      const c = normalizeMainIngredientName(fr.name) || fr.name;
      const vm = findIngredientVisualMeta(c, data, allRecipes);
      pushAxis(c, c, "🔥急ぎ", vm.img, true);
    });
    keepBox.filter((k) => k.kind === "ingredient").forEach((kb) => {
      pushAxis(kb.targetId, kb.name, "📌キープ", kb.img, false);
    });
    const monthItems = (data?.seasonalItems || []).filter((s) => Array.isArray(s.months) && s.months.includes(Number(data?.currentMonth || new Date().getMonth() + 1)));
    monthItems.slice(0, 8).forEach((s) => {
      const c = normalizeMainIngredientName(s.name) || s.name;
      pushAxis(c, c, "旬", s.img, false);
    });
    [
      { key: "鶏もも肉", label: "鶏もも肉", tag: "主菜軸" },
      { key: "豚肉", label: "豚バラ・豚こま", tag: "主菜軸" },
      { key: "鮭", label: "鮭", tag: "VitD" },
      { key: "ぶり", label: "寒ぶり", tag: "冬ごちそう" },
      { key: "豆腐", label: "豆腐・油揚げ", tag: "節約" }
    ].forEach((p) => {
      const vm = findIngredientVisualMeta(p.key, data, allRecipes);
      pushAxis(p.key, p.label, p.tag, vm.img, false);
    });

    if (!draft.axisKey && axisCards.length) {
      draft.axisKey = axisCards[0].key;
    }

    // 選択中の軸カードに噛み合う「相棒カード」と「進化レシピ」をリアルタイム抽出
    const matchesAxis = (rec, key) => {
      if (!key) return true;
      const canons = extractRecipeCanonIngredients(rec);
      const blob = `${rec.title} ${(rec.ingredients || []).map((i) => i.name).join(" ")}`;
      return canons.includes(key) || blob.includes(key);
    };

    const axisRecipes = allRecipes.filter((r) => r.dishType !== "staple" && detectRecipeAllergens(r, familyProfile).length === 0 && matchesAxis(r, draft.axisKey));
    const partnerMap = new Map();
    axisRecipes.forEach((r) => {
      extractRecipeCanonIngredients(r).forEach((c) => {
        if (!c || c === draft.axisKey) return;
        const cur = partnerMap.get(c) || { key: c, count: 0, hasSub: false };
        cur.count += 1;
        if (r.dishType !== "main") cur.hasSub = true;
        partnerMap.set(c, cur);
      });
    });
    const partnerCards = Array.from(partnerMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    if (draft.partnerKey && !partnerCards.some((p) => p.key === draft.partnerKey)) {
      draft.partnerKey = "";
    }

    const deckIdSet = new Set(pItems.map((x) => x.recipeId));
    const deckIngSet = new Set();
    pItems.forEach((it) => {
      const rec = allRecipes.find((r) => r.id === it.recipeId);
      if (rec) extractRecipeCanonIngredients(rec).forEach((c) => deckIngSet.add(c));
    });

    const evolvedRecipes = axisRecipes
      .filter((r) => !draft.partnerKey || matchesAxis(r, draft.partnerKey))
      .map((r) => {
        const canons = extractRecipeCanonIngredients(r);
        const comboHit = canons.find((c) => deckIngSet.has(c) && !/^(鶏もも肉|豚肉|卵)$/.test(c));
        const prep = computeRecipePrepCost(r);
        let sc = scoreRecipeBySeason(r, sm).score + (favIds.includes(r.id) ? 8 : 0) + (comboHit ? 14 : 0);
        if (draft.deckTier === "easy" && r.dishType === "main") sc += 10;
        return { r, prep, comboHit, sc };
      })
      .sort((a, b) => b.sc - a.sc);

    const pctBar = Math.min(100, Math.round((deckEval.score / Math.max(1, deckEval.maxScore)) * 100));

    return `
      <div class="v4-fs-stage">
        <header class="v4-fs-header">
          <button type="button" class="nav-back-pill" id="v4FsBackBtn">← 戻る</button>
          <strong style="font-size:13.5px;font-weight:900;">🃏 献立デッキ編成</strong>
          <button type="button" class="season-btn-sm" id="v4FsSaveExitBtn">一時保存</button>
        </header>

        <div class="v4-fs-body">
          <!-- 1) 難易度3段階（やさしい / ふつう / むずかしい） -->
          <div class="v47-tier-bar" role="tablist" aria-label="デッキ難易度">
            ${["easy", "normal", "hard"].map((tid) => {
              const tm = V47_TIER_META[tid];
              const unlocked = isTierUnlocked(tid, lic);
              const cleared = tid === "easy" ? lic.clearedEasy : tid === "normal" ? lic.clearedNormal : lic.clearedHard;
              const isAct = draft.deckTier === tid;
              return `
                <button type="button" class="v47-tier-btn ${isAct ? "active" : ""} ${unlocked ? "" : "is-locked"}" data-v47-tier="${tid}">
                  <strong>${tm.icon} ${tm.label} ${!unlocked ? "🔒" : cleared ? "✓" : ""}</strong>
                  <small>${SEC.escapeHtml(tm.sub)}</small>
                </button>
              `;
            }).join("")}
          </div>

          <!-- 2) ライブ栄養ランク ＆ 本気度スコアHUD -->
          <section class="v47-cockpit-card">
            <div class="v47-cockpit-top">
              <div class="v47-rank-orb is-${deckEval.nutRank}">
                <small>栄養RANK</small>
                <strong>${SEC.escapeHtml(deckEval.nutRank)}</strong>
              </div>
              <div style="flex:1;min-width:0;display:grid;gap:5px;">
                <div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px;flex-wrap:wrap;">
                  <strong style="font-size:14.5px;">デッキスコア <span style="color:#C85A17;font-size:18px;">${deckEval.score}</span> / ${deckEval.maxScore} pt</strong>
                  <span class="muted-text" style="font-size:11px;font-weight:800;">
                    ${deckEval.isMaster ? "👑 マスター基準達成！" : deckEval.isCleared ? "🎉 クリア基準達成！" : `クリアまであと ${Math.max(0, deckEval.clearTarget - deckEval.score)} pt`}
                  </span>
                </div>
                <div class="season-cook-progress"><i style="width:${pctBar}%;"></i></div>
                <div class="muted-text" style="font-size:10.5px;font-weight:800;">
                  ${deckEval.breakdown.length ? SEC.escapeHtml(deckEval.breakdown.join(" ／ ")) : "下のスタートカードまたは進化スロットから料理カードを追加しよう"}
                </div>
              </div>
            </div>
            ${deckEval.combos.length ? `
              <div class="v47-combo-strip">
                ${deckEval.combos.map((c) => `<span class="v47-combo-pill ${c.hot ? "is-hot" : ""}">${SEC.escapeHtml(c.text)}</span>`).join("")}
              </div>
            ` : ""}
          </section>

          <!-- 3) ふつう・むずかしい専用：休む日（作らない日）1タップブロック -->
          ${draft.deckTier !== "easy" ? `
            <section class="v47-rest-box">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:12.5px;">📅 休む日（外食・お休み）を先にブロック</strong>
                <span class="season-badge is-green">自炊メイン目安 ${deckEval.cookDaysTarget}枚</span>
              </div>
              <div class="v47-rest-days">
                ${DAYS_JP.map((d, di) => {
                  const isRest = (draft.restDays || []).includes(di);
                  return `
                    <button type="button" class="v47-rest-pill ${isRest ? "is-rest" : ""}" data-v47-rest="${di}">
                      <span>${d}</span>
                      <small>${isRest ? "☕休み" : "🍳作る"}</small>
                    </button>
                  `;
                }).join("")}
              </div>
            </section>
          ` : ""}

          <!-- 4) 6枚の正直スタートカード（1タップで初期デッキを即生成） -->
          <section style="display:grid;gap:6px;">
            <strong style="font-size:12.5px;padding-left:2px;">⚡ 6枚のスタートカード（1タップでベース編成）</strong>
            <div class="v47-honest-grid">
              ${V47_HONEST_CARDS.map((hc) => `
                <button type="button" class="v47-honest-card" data-v47-honest="${hc.id}">
                  <strong>${hc.icon} ${SEC.escapeHtml(hc.title)}</strong>
                  <span>${SEC.escapeHtml(hc.desc)}</span>
                </button>
              `).join("")}
            </div>
          </section>

          <!-- 5) [軸カード] ➕ [相棒カード] 進化スロット -->
          <section class="v47-evo-stage">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13px;">🃏 カード掛け合わせ進化スロット</strong>
              <span class="muted-text" style="font-size:11px;">タップでデッキに追加・解除</span>
            </div>

            <div class="v47-evo-slots">
              <button type="button" class="v47-evo-slot ${draft.axisKey ? "is-filled" : ""}" id="v47ClearAxisBtn">
                <small>① 軸カード</small>
                <strong>${draft.axisKey ? `🥬 ${SEC.escapeHtml(draft.axisKey)}` : "下から選ぶ"}</strong>
              </button>
              <div class="v47-evo-plus">＋</div>
              <button type="button" class="v47-evo-slot ${draft.partnerKey ? "is-filled" : ""}" id="v47ClearPartnerBtn">
                <small>② 相棒カード</small>
                <strong>${draft.partnerKey ? `✨ ${SEC.escapeHtml(draft.partnerKey)}` : "すべて（自由）"}</strong>
              </button>
            </div>

            <div>
              <div class="muted-text" style="font-size:10.5px;font-weight:800;margin-bottom:3px;">① 軸カードを選ぶ（旬・急ぎ在庫・主菜肉）</div>
              <div class="v47-card-rail">
                ${axisCards.map((ac) => `
                  <button type="button" class="v47-ing-card ${draft.axisKey === ac.key ? "active" : ""} ${ac.isUrgent ? "is-urgent" : ""}" data-v47-axis="${SEC.escapeHtml(ac.key)}">
                    ${ac.img ? `<img src="${SEC.escapeHtml(ac.img)}" alt="" loading="lazy" />` : ""}
                    <span>${SEC.escapeHtml(ac.label)}</span>
                    <span class="v47-mini-tag">${SEC.escapeHtml(ac.tag)}</span>
                  </button>
                `).join("")}
              </div>
            </div>

            ${partnerCards.length ? `
              <div>
                <div class="muted-text" style="font-size:10.5px;font-weight:800;margin-bottom:3px;">② 「${SEC.escapeHtml(draft.axisKey)}」と相性抜群の相棒カード</div>
                <div class="v47-card-rail">
                  <button type="button" class="v47-ing-card ${!draft.partnerKey ? "active" : ""}" data-v47-partner="">すべて (${axisRecipes.length})</button>
                  ${partnerCards.map((pc) => `
                    <button type="button" class="v47-ing-card ${draft.partnerKey === pc.key ? "active" : ""}" data-v47-partner="${SEC.escapeHtml(pc.key)}">
                      <span>＋ ${SEC.escapeHtml(pc.key)}</span>
                      <span class="v47-mini-tag">${pc.hasSub ? "🔗副・汁あり" : `${pc.count}品`}</span>
                    </button>
                  `).join("")}
                </div>
              </div>
            ` : ""}

            <div style="display:grid;gap:6px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:12px;color:#7C2D12;">⚡ 進化レシピ候補（${evolvedRecipes.length}枚・タップでデッキ投入）</strong>
              </div>
              ${evolvedRecipes.length ? `
                <div class="v3-photo-grid-3">
                  ${evolvedRecipes.slice(0, 9).map(({ r, prep, comboHit }) => {
                    const inDeck = deckIdSet.has(r.id);
                    const roleTxt = r.dishType === "soup" ? "汁物" : (r.dishType === "side" || r.dishType === "prep") ? "副菜" : "主菜";
                    return renderVisualRecipeCard3Col(r, {
                      isFav: favIds.includes(r.id),
                      isSelected: inDeck,
                      tlBadge: comboHit && !inDeck ? `🔗${comboHit}コンボ` : roleTxt,
                      tlCls: comboHit && !inDeck ? "is-season" : "",
                      trBadge: inDeck ? "✓ 投入済" : "＋ 追加",
                      blText: `仕込${prep.prepMin}分·${Number(r.timeMin || 15)}分`,
                      dataAttr: `data-v47-toggle-rec="${SEC.escapeHtml(r.id)}"`
                    });
                  }).join("")}
                </div>
              ` : `<div class="muted-text" style="font-size:12px;padding:10px;text-align:center;">該当する進化カードがありません。別の軸・相棒を選んでみてください。</div>`}
            </div>
          </section>

          <!-- 6) 現在のデッキトレイ ＆ 1タップ栄養コンボ補正 -->
          <section class="v4-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">🍽️ 編成中のデッキ（${pItems.length}枚・仕込み計 約${deckEval.prepSum.totalPrepMin}分）</strong>
              <div style="display:flex;gap:4px;">
                <button type="button" class="season-btn-sm" data-v4-prop-add="main">${UI_SVG.plus} 主菜</button>
                <button type="button" class="season-btn-sm" data-v4-prop-add="side">${UI_SVG.plus} 副菜</button>
                <button type="button" class="season-btn-sm" data-v4-prop-add="soup">${UI_SVG.plus} 汁物</button>
              </div>
            </div>

            ${nutEval.fix && pItems.length ? `
              <div class="v4-fix-banner">
                <strong style="font-size:12.5px;color:#7C2D12;">💡 栄養ランク＆スコアUPチャンス：${SEC.escapeHtml(nutEval.fix.headline)}</strong>
                <div style="font-size:11.5px;">${SEC.escapeHtml(nutEval.fix.description)}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm" data-v4-fix="${nutEval.fix.addRec && nutEval.fix.swapMain ? "combo" : nutEval.fix.addRec ? "add" : "swap"}">
                    ✨ 1タップで栄養コンボ補正する
                  </button>
                </div>
              </div>
            ` : ""}

            ${pItems.length ? `
              <div style="display:grid;gap:7px;">
                ${pItems.map((it) => {
                  const rec = allRecipes.find((r) => r.id === it.recipeId);
                  if (!rec) return "";
                  const src = safeImgSrc(rec.img);
                  const prep = computeRecipePrepCost(rec);
                  const isFav = favIds.includes(rec.id);
                  return `
                    <div class="v4-prop-card">
                      <div style="display:flex;gap:9px;align-items:center;">
                        <button type="button" class="v3-plate-mainbtn" data-open-recipe="${SEC.escapeHtml(rec.id)}">
                          ${src ? `<img class="v3-plate-thumb" src="${SEC.escapeHtml(src)}" alt="" loading="lazy" />` : `<div class="v3-plate-thumb v3-thumb-empty">${UI_SVG.chef}</div>`}
                          <div class="v3-plate-info">
                            <div class="v3-plate-tags" style="flex-wrap:wrap;">
                              <span class="v3-slot-pill is-${it.slotType}">${slotLabelMap[it.slotType] || "主菜"}</span>
                              ${it.reason ? `<span class="v3-derive-tag">${SEC.escapeHtml(it.reason)}</span>` : ""}
                              <span class="v4-prep-tag is-${prep.level}">${SEC.escapeHtml(prep.shortLabel)}</span>
                            </div>
                            <div class="v3-plate-title">${SEC.escapeHtml(rec.title)}</div>
                          </div>
                        </button>
                        <div style="display:flex;gap:4px;flex-shrink:0;">
                          <button type="button" class="v3-icon-btn" data-v4-prop-swap="${SEC.escapeHtml(it.itemId)}" title="別カードへ変更">${UI_SVG.swap}</button>
                          <button type="button" class="season-btn-sm" data-v4-prop-nextwk="${SEC.escapeHtml(it.itemId)}" style="min-height:28px;padding:2px 7px;" title="来週へ送って軽い料理に差替">⏭️来週</button>
                          <button type="button" class="v3-icon-btn ${isFav ? "is-fav" : ""}" data-v3-fav-rec="${SEC.escapeHtml(rec.id)}" title="定番">${UI_SVG.star}</button>
                          <button type="button" class="v3-icon-del" data-v4-prop-del="${SEC.escapeHtml(it.itemId)}" title="外す">${UI_SVG.trash}</button>
                        </div>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            ` : `
              <div class="muted-text" style="text-align:center;padding:16px 10px;font-size:12px;">
                上の「6枚のスタートカード」か「進化レシピ候補」をタップしてデッキを組んでみましょう！
              </div>
            `}
          </section>
        </div>

        <footer class="v4-fs-footer">
          <div style="min-width:0;">
            <div style="font-size:12.5px;font-weight:900;color:#1C1915;">栄養ランク ${SEC.escapeHtml(deckEval.nutRank)} ・ ${deckEval.score} pt</div>
            <div class="muted-text" style="font-size:10.5px;">${pItems.length}枚編成（${familyProfile.servings}人前買物リストへ自動合算）</div>
          </div>
          <button type="button" class="btn btn-primary" id="v4ConfirmMealSetBtn" ${pItems.length ? "" : "disabled"}>🃏 このデッキで決定！</button>
        </footer>
      </div>
    `;
  }

  function buildV4WeeklyScreenHtml(data, toolbar, totalOpenShop) {
    if (v4BuilderOpen) {
      return buildV4FullBuilderHtml(data);
    }

    const allRecipes = Array.isArray(data?.recipes) ? data.recipes : [];
    const familyProfile = getSafeFamilyProfile(data);
    const favIds = Array.isArray(data?.householdSettings?.favoriteRecipeIds) ? data.householdSettings.favoriteRecipeIds : [];
    const hub = data?.v4MealHub || {};
    const curSet = hub.currentMealSet || { title: "今週の献立デッキ", items: [] };
    const bDraft = hub.builderDraft || { active: false };
    const myGoodLists = Array.isArray(hub.myGoodLists) ? hub.myGoodLists : [];
    const publicGoodLists = Array.isArray(hub.publicGoodLists) ? hub.publicGoodLists : [];
    const lic = data?.mealDeckLicense || (STORE.getMealDeckLicense ? STORE.getMealDeckLicense() : {});

    const setItems = Array.isArray(curSet.items) ? curSet.items : [];
    const doneCnt = setItems.filter((x) => x.done).length;
    const activeTierForEval = lic.unlockedAll || lic.clearedNormal ? "hard" : lic.clearedEasy ? "normal" : "easy";
    const deckEval = computeMealDeckScore(setItems, activeTierForEval, [5, 6], data);
    const nutEval = deckEval.nutEval;
    const prepSum = deckEval.prepSum;

    const activeViewKey = v4HubMode === "my_lists"
      ? "my_lists"
      : v4HubMode === "public_lists"
        ? "public_lists"
        : v4CurrentPane === "prep"
          ? "prep"
          : "deck";

    const resumeBanner = bDraft.active ? `
      <div class="v4-resume-banner">
        <div>
          <strong>⏸ 編成途中の献立デッキがあります</strong>
          <div class="muted-text" style="font-size:11px;">保存 ${SEC.escapeHtml(bDraft.savedAt || "")}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-primary btn-sm" id="v4ResumeDraftBtn">続きから再開</button>
          <button type="button" class="season-btn-sm" id="v4DiscardDraftBtn">破棄</button>
        </div>
      </div>
    ` : "";

    const cockpitHeroHtml = `
      <section class="v47-cockpit-card">
        <div class="v47-cockpit-top">
          <div class="v47-rank-orb is-${deckEval.nutRank}">
            <small>週間栄養</small>
            <strong>${SEC.escapeHtml(deckEval.nutRank)}</strong>
          </div>
          <div style="flex:1;min-width:0;display:grid;gap:4px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:14.5px;">今週の献立デッキ（${doneCnt}/${setItems.length}品消化）</strong>
              <span class="season-badge ${lic.unlockedAll ? "is-orange" : "is-green"}">
                ${lic.unlockedAll ? "👑 マスター全解放" : lic.clearedNormal ? "🔥 むずかしい解放中" : lic.clearedEasy ? "🌿 ふつう解放中" : "🌱 やさしい挑戦中"}
              </span>
            </div>
            <div class="muted-text" style="font-size:11.5px;font-weight:800;">
              デッキ評価 <strong>${deckEval.score}pt</strong>（最高 ${Number(lic.bestScore || 0)}pt） · ${familyProfile.servings}人前 · 下ごしらえ約${prepSum.totalPrepMin}分
            </div>
            ${deckEval.combos.length ? `
              <div class="v47-combo-strip">
                ${deckEval.combos.map((c) => `<span class="v47-combo-pill ${c.hot ? "is-hot" : ""}">${SEC.escapeHtml(c.text)}</span>`).join("")}
              </div>
            ` : ""}
          </div>
        </div>

        <button type="button" class="v47-open-deck-btn" id="v4StartPath1Btn">
          <span>🃏 献立デッキを組む（軸×相棒カード編成）</span>
          <span>編成へ ➔</span>
        </button>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;padding-top:2px;">
          <div style="display:flex;align-items:center;gap:5px;">
            <span class="muted-text" style="font-size:11.5px;font-weight:800;">人数 <strong>${familyProfile.servings}人前</strong></span>
            <button type="button" class="season-servings-btn" data-serv-delta="-0.5">−</button>
            <button type="button" class="season-servings-btn" data-serv-delta="0.5">＋</button>
          </div>
          <div style="display:flex;align-items:center;gap:5px;">
            <button type="button" class="season-btn-sm ${weekPanelOpen ? "is-primary" : ""}" data-wk-panel-toggle="1" style="min-height:28px;padding:2px 9px;">
              👨‍👩‍👧 家族よそい分け (${nutEval.memberChecks.filter((m) => m.ok).length}/${nutEval.memberChecks.length}◎)
            </button>
            <button type="button" class="v3-icon-btn" data-open-household-settings="1" aria-label="基本設定">${UI_SVG.gear}</button>
          </div>
        </div>

        <div class="season-wk-drawer" style="${weekPanelOpen ? "" : "display:none;"}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="font-size:12px;">👨‍👩‍👧 家族別栄養 ＆ よそい分け比率（1食平均 ${nutEval.perMeal.kcal}kcal・塩分${nutEval.perMeal.saltG}g）</strong>
            <button type="button" class="season-btn-sm" id="wkOpenFamilyBtn">家族カルテ編集 (${familyProfile.members.length}人)</button>
          </div>
          <div style="display:grid;gap:6px;">
            ${nutEval.memberChecks.map((mc) => `
              <div class="v4-member-chip ${mc.ok ? "is-ok" : "is-warn"}">
                <strong>${mc.isGrowth ? "🌱 " : ""}${SEC.escapeHtml(mc.label)}：${SEC.escapeHtml(mc.statusText)}</strong>
                <span>${SEC.escapeHtml(mc.portionHint)}${mc.addons.length ? ` ／ 10秒足し：${SEC.escapeHtml(mc.addons.join("・"))}` : ""}</span>
              </div>
            `).join("")}
          </div>
        </div>
      </section>

      <!-- 1本に統合した4切替バー -->
      <div class="v47-nav4" role="tablist">
        <button type="button" class="v47-nav4-btn ${activeViewKey === "deck" ? "active" : ""}" data-v47-view="deck">🍽️ デッキ (${doneCnt}/${setItems.length})</button>
        <button type="button" class="v47-nav4-btn ${activeViewKey === "prep" ? "active" : ""}" data-v47-view="prep">🔪 仕込み (${prepSum.totalPrepMin}分)</button>
        <button type="button" class="v47-nav4-btn ${activeViewKey === "my_lists" ? "active" : ""}" data-v47-view="my_lists">📒 わが家 (${myGoodLists.length})</button>
        <button type="button" class="v47-nav4-btn ${activeViewKey === "public_lists" ? "active" : ""}" data-v47-view="public_lists">🌐 みんな</button>
      </div>
    `;

    // ---------------- わが家の保存デッキリスト ----------------
    if (activeViewKey === "my_lists") {
      return `
        ${toolbar}
        ${resumeBanner}
        ${cockpitHeroHtml}
        <section class="v4-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:13.5px;">📒 わが家のいい買い物・デッキ履歴</strong>
            ${setItems.length ? `<button type="button" class="btn btn-primary btn-sm" id="v4SaveCurToGoodBtn">＋ 今のデッキを保存</button>` : ""}
          </div>
          ${myGoodLists.length ? `
            <div style="display:grid;gap:10px;">
              ${myGoodLists.map((gl) => {
                const glRecs = (gl.items || []).map((it) => allRecipes.find((r) => r.id === it.recipeId)).filter(Boolean);
                return `
                  <article class="v4-goodlist-card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                      <span class="v3-fav-badge">${"★".repeat(gl.rating || 5)}</span>
                      <span class="muted-text" style="font-size:11px;">${SEC.escapeHtml(gl.updatedAt || "")} ${gl.isPublic ? "・🌐公開中" : ""}</span>
                    </div>
                    <strong style="font-size:14px;">${SEC.escapeHtml(gl.title)}（${glRecs.length}品）</strong>
                    ${gl.reflectionMemo ? `<div class="v4-reflection-note">📝 ${SEC.escapeHtml(gl.reflectionMemo)}</div>` : ""}
                    <div style="display:flex;gap:5px;flex-wrap:wrap;">
                      ${glRecs.map((r) => `<span class="v3-mini-chip">${SEC.escapeHtml(r.title.slice(0, 13))}</span>`).join("")}
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;padding-top:4px;">
                      <button type="button" class="btn btn-primary btn-sm" data-v4-gl-use="${SEC.escapeHtml(gl.id)}">🃏 デッキ編成で開く</button>
                      <button type="button" class="btn btn-soft btn-sm" data-v4-gl-direct="${SEC.escapeHtml(gl.id)}">⚡ 即セット</button>
                      <button type="button" class="season-btn-sm" data-v4-gl-edit="${SEC.escapeHtml(gl.id)}">${UI_SVG.edit} 改良</button>
                      <button type="button" class="v3-icon-del" data-v4-gl-del="${SEC.escapeHtml(gl.id)}" title="削除">${UI_SVG.trash}</button>
                    </div>
                  </article>
                `;
              }).join("")}
            </div>
          ` : `
            <div class="home-empty-card" style="padding:18px 12px;">
              <strong style="font-size:13px;">保存されたデッキがまだありません</strong>
              ${setItems.length ? `<button type="button" class="btn btn-primary btn-sm" id="v4SaveCurToGoodEmptyBtn">今のデッキを保存する</button>` : ""}
            </div>
          `}
        </section>
      `;
    }

    // ---------------- みんなの共有デッキリスト ----------------
    if (activeViewKey === "public_lists") {
      return `
        ${toolbar}
        ${resumeBanner}
        ${cockpitHeroHtml}
        <div style="display:flex;justify-content:flex-end;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="v4OpenPostRecipeBtn">＋ レシピを投稿</button>
          ${setItems.length ? `<button type="button" class="season-btn-sm" id="v4ShareMySetBtn">📤 今のデッキを共有</button>` : ""}
        </div>
        <div style="display:grid;gap:10px;">
          ${publicGoodLists.map((pl) => {
            const plRecs = (pl.items || []).map((it) => ({ it, rec: allRecipes.find((r) => r.id === it.recipeId) })).filter((x) => x.rec);
            return `
              <article class="v4-goodlist-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="season-badge is-orange">👤 ${SEC.escapeHtml(pl.author || "メンバー")}（${SEC.escapeHtml(pl.area || "関西")}）</span>
                  <span class="muted-text" style="font-size:11px;">参考 ${Number(pl.usedCount || 0)}人 ・ ${"★".repeat(pl.rating || 5)}</span>
                </div>
                <strong style="font-size:14px;">${SEC.escapeHtml(pl.title)}（${plRecs.length}品）</strong>
                ${pl.reflectionMemo ? `<div class="v4-reflection-note">💡 ${SEC.escapeHtml(pl.reflectionMemo)}</div>` : ""}
                <div style="display:grid;gap:4px;">
                  ${plRecs.map(({ it, rec }) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12px;padding:4px 7px;background:#faf8f4;border-radius:8px;">
                      <button type="button" style="border:0;background:transparent;padding:0;text-align:left;cursor:pointer;font-weight:700;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" data-open-recipe="${SEC.escapeHtml(rec.id)}">
                        <span class="v3-slot-pill is-${it.slotType}" style="margin-right:4px;">${it.slotType === "soup" ? "汁" : it.slotType === "side" ? "副" : "主"}</span>${SEC.escapeHtml(rec.title)}
                      </button>
                      <button type="button" class="v3-mini-act" data-v4-keep-rec="${SEC.escapeHtml(rec.id)}">📌キープ</button>
                    </div>
                  `).join("")}
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-v4-pub-use="${SEC.escapeHtml(pl.id)}">🃏 わが家向けにデッキ調整して使う</button>
              </article>
            `;
          }).join("")}
        </div>
      `;
    }

    // ---------------- 下ごしらえ・まとめ切りバッチ ----------------
    if (activeViewKey === "prep") {
      const renderBatchRow = (t) => {
        const done = cookedPlanKeys.includes(t.cookKey);
        const usageSummary = t.usages
          .map((u) => (u.dayLabel ? `${u.dayLabel.replace("曜", "")}:${u.title.slice(0, 10)}` : u.title.slice(0, 12)))
          .join(" ／ ");
        const isMerged = t.usages.length >= 2;
        return `
          <div class="v3-batch-row ${done ? "is-done" : ""} ${isMerged ? "is-merged" : ""}">
            <label class="v3-batch-main">
              <input type="checkbox" data-v3-cooked="${SEC.escapeHtml(t.cookKey)}" ${done ? "checked" : ""} />
              <div class="v3-batch-body">
                <div class="v3-batch-head">
                  <span class="v3-batch-label">${SEC.escapeHtml(t.label)}</span>
                  ${t.totalQtyText ? `<span class="v3-qty-pill">${SEC.escapeHtml(t.totalQtyText)}</span>` : ""}
                  ${isMerged ? `<span class="v3-merge-badge">${t.usages.length}品まとめコンボ</span>` : ""}
                </div>
                <div class="v3-batch-usages">${SEC.escapeHtml(usageSummary)}</div>
              </div>
            </label>
          </div>
        `;
      };

      const batchByIng = new Map(prepSum.prepBatches.map((g) => [g.name, g]));
      let groupedHtml = "";
      if (!prepSum.cookItems.length) {
        groupedHtml = `<div class="muted-text" style="text-align:center;padding:18px;">デッキを組むと、野菜→肉・魚の衛生順でまとめ切りリストが自動生成されます。</div>`;
      } else if (makeListGroupBy === "prep") {
        let lastZone = "";
        groupedHtml = prepSum.prepBatches.length ? prepSum.prepBatches.map((grp) => {
          const zHead = grp.zone !== lastZone ? `<div class="v3-zone-divider">${SEC.escapeHtml(grp.zone)}</div>` : "";
          lastZone = grp.zone;
          const prepShort = grp.prep ? (grp.prep.kind === "freeze" ? "下味冷凍" : grp.prep.kind === "just_before" ? "直前カット" : "冷蔵仕込み") : "";
          return `
            ${zHead}
            <section class="v3-group-card">
              <div class="v3-group-head">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="font-size:13px;">${SEC.escapeHtml(grp.name)}</strong>
                  ${grp.prep ? `<button type="button" class="v3-prep-pill is-${grp.prep.kind} is-clickable" data-v3-guide-ing="${SEC.escapeHtml(grp.name)}" data-v3-guide-kind="${SEC.escapeHtml(grp.prep.kind)}" data-v3-guide-reason="${SEC.escapeHtml(grp.prep.reason || "")}">${prepShort}・保存と切り方</button>` : ""}
                </div>
              </div>
              <div style="display:grid;gap:5px;">${grp.tasks.map(renderBatchRow).join("")}</div>
            </section>
          `;
        }).join("") : `<div class="muted-text" style="text-align:center;padding:14px;font-size:12px;">包丁・下処理が必要な工程はありません（そのまま調理OK！）</div>`;
      } else {
        const ingGroups = buildIngredientGroups(prepSum.cookItems, prepSum.prepItems);
        groupedHtml = ingGroups.map((grp) => {
          const prepShort = grp.prep ? (grp.prep.kind === "freeze" ? "下味冷凍" : grp.prep.kind === "just_before" ? "直前カット" : "冷蔵仕込み") : "";
          const bGrp = batchByIng.get(grp.name);
          return `
            <section class="v3-group-card">
              <div class="v3-group-head">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="font-size:13px;">${SEC.escapeHtml(grp.name)}</strong>
                  <span class="v3-mini-chip">${grp.items.length}品で使用</span>
                  ${grp.prep ? `<button type="button" class="v3-prep-pill is-${grp.prep.kind} is-clickable" data-v3-guide-ing="${SEC.escapeHtml(grp.name)}" data-v3-guide-kind="${SEC.escapeHtml(grp.prep.kind)}" data-v3-guide-reason="${SEC.escapeHtml(grp.prep.reason || "")}">${prepShort}・コツ</button>` : ""}
                </div>
              </div>
              ${bGrp?.tasks?.length ? `<div style="display:grid;gap:4px;">${bGrp.tasks.map(renderBatchRow).join("")}</div>` : ""}
              <div style="font-size:11.5px;color:#575047;">料理：${grp.items.map((x) => SEC.escapeHtml(x.rec.title)).join(" ／ ")}</div>
            </section>
          `;
        }).join("");
      }

      return `
        ${toolbar}
        ${resumeBanner}
        ${cockpitHeroHtml}
        <div style="display:grid;gap:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <div style="display:flex;gap:5px;">
              <button type="button" class="season-chip ${makeListGroupBy === "prep" ? "active" : ""}" data-v3-groupby="prep">下ごしらえ合算（衛生順）</button>
              <button type="button" class="season-chip ${makeListGroupBy === "ingredient" ? "active" : ""}" data-v3-groupby="ingredient">使う材料別</button>
            </div>
            <span class="muted-text" style="font-size:11px;">目安 約${prepSum.totalPrepMin}分（${familyProfile.servings}人前）</span>
          </div>
          ${groupedHtml}
        </div>
      `;
    }

    // ---------------- デフォルト：今週のデッキ一覧 ----------------
    const slotLabelMap = { main: "主菜", side: "副菜", soup: "汁物" };
    const sortedSetItems = [...setItems].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (a.assignedDay >= 0 && b.assignedDay >= 0 && a.assignedDay !== b.assignedDay) return a.assignedDay - b.assignedDay;
      if ((a.assignedDay >= 0) !== (b.assignedDay >= 0)) return a.assignedDay >= 0 ? -1 : 1;
      const rk = { main: 1, side: 2, soup: 3 };
      return (rk[a.slotType] || 9) - (rk[b.slotType] || 9);
    });

    const favData = getSeasonSortedFavorites(allRecipes, favIds);
    const smMeta = favData.season;
    const shelfItems = favData.items.length
      ? favData.items.slice(0, 6)
      : allRecipes.filter((r) => r.dishType !== "staple").map((r) => ({ rec: r, ...scoreRecipeBySeason(r, smMeta) })).sort((a, b) => b.score - a.score).slice(0, 6);

    return `
      ${toolbar}
      ${resumeBanner}
      ${cockpitHeroHtml}

      <div style="display:grid;gap:9px;">
        ${nutEval.fix && setItems.length ? `
          <div class="v4-fix-banner">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:12px;color:#7C2D12;">💡 ${SEC.escapeHtml(nutEval.fix.headline)}</strong>
              <button type="button" class="season-btn-sm is-primary" data-v4-curfix="apply">✨ 1タップ補正</button>
            </div>
            <div style="font-size:11.5px;">${SEC.escapeHtml(nutEval.fix.description)}</div>
          </div>
        ` : ""}

        ${sortedSetItems.length ? sortedSetItems.map((it) => {
          const rec = allRecipes.find((r) => r.id === it.recipeId);
          if (!rec) return "";
          const src = safeImgSrc(rec.img);
          const prep = computeRecipePrepCost(rec);
          const isFav = favIds.includes(rec.id);
          const dayOpen = v4ShowDayAssignFor === it.itemId;
          const dayText = it.assignedDay >= 0 && DAYS_JP[it.assignedDay] ? `${DAYS_JP[it.assignedDay]}曜` : "曜日メモ";

          return `
            <article class="v4-set-card ${it.done ? "is-done" : ""}">
              <div style="display:flex;align-items:center;gap:8px;">
                <label class="v3-task-chk" title="作ったらチェック">
                  <input type="checkbox" data-v4-set-done="${SEC.escapeHtml(it.itemId)}" ${it.done ? "checked" : ""} />
                </label>
                <button type="button" class="v3-plate-mainbtn" data-open-recipe="${SEC.escapeHtml(rec.id)}">
                  ${src ? `<img class="v3-plate-thumb" src="${SEC.escapeHtml(src)}" alt="" loading="lazy" />` : `<div class="v3-plate-thumb v3-thumb-empty">${UI_SVG.chef}</div>`}
                  <div class="v3-plate-info">
                    <div class="v3-plate-tags" style="flex-wrap:wrap;">
                      <span class="v3-slot-pill is-${it.slotType}">${slotLabelMap[it.slotType] || "主菜"}</span>
                      <span class="v4-prep-tag is-${prep.level}">${SEC.escapeHtml(prep.shortLabel)}</span>
                      <span class="muted-text">${Number(rec.kcal || 0)}kcal</span>
                    </div>
                    <div class="v3-plate-title">${SEC.escapeHtml(rec.title)}</div>
                  </div>
                </button>
              </div>

              <div class="v4-set-foot">
                <button type="button" class="v4-day-chip ${it.assignedDay >= 0 ? "is-assigned" : ""}" data-v4-day-toggle="${SEC.escapeHtml(it.itemId)}">
                  📅 ${dayText} ▾
                </button>
                <div style="display:flex;align-items:center;gap:4px;">
                  <button type="button" class="season-btn-sm" data-today-cook="${SEC.escapeHtml(rec.id)}" style="min-height:26px;padding:2px 8px;">${UI_SVG.chef} 調理</button>
                  <button type="button" class="v3-icon-btn ${isFav ? "is-fav" : ""}" data-v3-fav-rec="${SEC.escapeHtml(rec.id)}" title="定番">${UI_SVG.star}</button>
                  <button type="button" class="v3-icon-btn" data-v4-set-swap="${SEC.escapeHtml(it.itemId)}" data-v4-set-slot="${it.slotType}" title="入替">${UI_SVG.swap}</button>
                  <button type="button" class="season-btn-sm" data-v4-set-nextwk="${SEC.escapeHtml(it.itemId)}" style="min-height:26px;padding:2px 7px;" title="来週候補へ送る">⏭️来週</button>
                </div>
              </div>

              ${dayOpen ? `
                <div class="v4-day-picker-inline">
                  <button type="button" class="season-chip ${it.assignedDay < 0 ? "active" : ""}" data-v4-day-set="${SEC.escapeHtml(it.itemId)}::-1">指定なし</button>
                  ${DAYS_JP.map((d, di) => `<button type="button" class="season-chip ${it.assignedDay === di ? "active" : ""}" data-v4-day-set="${SEC.escapeHtml(it.itemId)}::${di}">${d}</button>`).join("")}
                </div>
              ` : ""}
            </article>
          `;
        }).join("") : `
          <div class="home-empty-card" style="padding:18px 12px;">
            <strong style="font-size:13px;">今週の献立デッキがまだ空です</strong>
            <button type="button" class="btn btn-primary btn-sm" style="margin-top:6px;" id="v4EmptyStartBtn">🃏 献立デッキを組む</button>
          </div>
        `}

        ${setItems.length ? `
          <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;">
            <button type="button" class="v3-add-chip" data-v4-set-add="main">${UI_SVG.plus} 主菜</button>
            <button type="button" class="v3-add-chip" data-v4-set-add="side">${UI_SVG.plus} 副菜</button>
            <button type="button" class="v3-add-chip" data-v4-set-add="soup">${UI_SVG.plus} 汁物</button>
          </div>

          <div class="v4-after-actions">
            <button type="button" class="btn btn-primary btn-sm" id="wkGoShopBtn">🛒 ${familyProfile.servings}人前の買物リストへ（要購入 ${totalOpenShop}品）</button>
            <button type="button" class="btn btn-soft btn-sm" id="v4SaveCurToGoodBtn">📒 このデッキを保存・振り返り</button>
          </div>
        ` : ""}
      </div>

      <section class="v3-fav-shelf">
        <div class="v3-fav-shelf-head">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="font-size:13px;">${favData.items.length ? "★ わが家の定番カード" : "季節の定番カード"}</strong>
            <span class="v3-season-badge">${smMeta.badge}優先</span>
          </div>
          <span class="muted-text" style="font-size:11px;">＋でデッキへ即追加</span>
        </div>
        <div class="v3-photo-grid-3">
          ${shelfItems.map(({ rec, isInSeason }) => {
            const src = safeImgSrc(rec.img);
            const isFav = favIds.includes(rec.id);
            const prep = computeRecipePrepCost(rec);
            return `
              <div class="v3-photo-card is-shelf">
                <button type="button" class="v3-photo-clickarea" data-open-recipe="${SEC.escapeHtml(rec.id)}">
                  <div class="v3-photo-wrap">
                    ${src ? `<img src="${SEC.escapeHtml(src)}" alt="${SEC.escapeHtml(rec.title)}" loading="lazy" />` : `<div class="v3-photo-empty">${UI_SVG.chef}</div>`}
                    ${isInSeason ? `<span class="v3-photo-badge is-tl is-season">${smMeta.badge}</span>` : ""}
                    <span class="v3-photo-badge is-bl">仕込${prep.prepMin}分</span>
                  </div>
                  <div class="v3-photo-body">
                    <div class="v3-photo-title">${SEC.escapeHtml(rec.title)}</div>
                  </div>
                </button>
                <div class="v3-shelf-actions">
                  <button type="button" class="v3-mini-act ${isFav ? "is-fav" : ""}" data-v3-fav-rec="${SEC.escapeHtml(rec.id)}">${UI_SVG.star}</button>
                  <button type="button" class="v3-mini-act is-add" data-v4-shelf-add="${SEC.escapeHtml(rec.id)}">${UI_SVG.plus} 追加</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </section>
    `;
  }

  function bindV4WeeklyEvents(container, data) {
    const allRecipes = Array.isArray(data?.recipes) ? data.recipes : [];
    const familyProfile = getSafeFamilyProfile(data);
    const myTastePref = data?.myTastePref || "normal";
    const hub = data?.v4MealHub || {};
    const curSet = hub.currentMealSet || { items: [] };
    const lic = data?.mealDeckLicense || (STORE.getMealDeckLicense ? STORE.getMealDeckLicense() : {});

    // 共通イベント
    container.querySelectorAll("[data-open-recipe]").forEach((el) => {
      el.addEventListener("click", () => {
        const hit = allRecipes.find((r) => r.id === el.getAttribute("data-open-recipe"));
        if (hit) openRecipeDetailModal(hit, data);
      });
    });
    container.querySelectorAll("[data-today-cook]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const hit = allRecipes.find((r) => r.id === btn.getAttribute("data-today-cook"));
        if (hit) openCookingModeModal(hit, data, getEffectiveTasteMult(hit, myTastePref));
      });
    });
    container.querySelectorAll("[data-v3-fav-rec]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const res = STORE.toggleFavoriteRecipe?.(btn.getAttribute("data-v3-fav-rec") || "");
        SHELL.showToast(res?.isFav ? "★ 定番カードに登録しました" : "定番から外しました");
        renderSeason();
      });
    });
    container.querySelectorAll("[data-v4-keep-rec]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const rec = allRecipes.find((r) => r.id === btn.getAttribute("data-v4-keep-rec"));
        if (!rec) return;
        const res = STORE.toggleKeepItem?.({ kind: "recipe", targetId: rec.id, name: rec.title, img: rec.img, note: `${rec.timeMin || 15}分` });
        SHELL.showToast(res?.kept ? `📌 「${rec.title.slice(0, 14)}」をキープ箱に保存しました` : "キープ箱から外しました");
        renderSeason();
      });
    });
    container.querySelectorAll("[data-v3-guide-ing]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openStorageGuideModal(btn.getAttribute("data-v3-guide-ing") || "", {
          kind: btn.getAttribute("data-v3-guide-kind") || "fridge",
          reason: btn.getAttribute("data-v3-guide-reason") || ""
        });
      });
    });
    container.querySelectorAll("[data-open-household-settings]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = btn.getAttribute("data-open-household-settings");
        openHouseholdSettingsModal(data, t && t !== "1" ? t : undefined);
      });
    });

    // -------- デッキ編成ボードが開いている時 --------
    if (v4BuilderOpen) {
      const draft = getWorkingV4Draft(data);

      container.querySelector("#v4FsBackBtn")?.addEventListener("click", () => {
        v4BuilderOpen = false;
        renderSeason();
        window.scrollTo({ top: 0, behavior: "auto" });
      });

      container.querySelector("#v4FsSaveExitBtn")?.addEventListener("click", () => {
        persistWorkingV4Draft(true);
        v4BuilderOpen = false;
        SHELL.showToast("💾 デッキを一時保存しました！");
        renderSeason();
      });

      // 難易度切替（ロック中は解放条件を案内）
      container.querySelectorAll("[data-v47-tier]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextTier = btn.getAttribute("data-v47-tier") || "easy";
          if (!isTierUnlocked(nextTier, lic)) {
            const needMsg = nextTier === "normal"
              ? "🔒 先に「🌱 やさしい」を20pt以上で1回クリアすると解放されます！（約15秒）"
              : "🔒 先に「🌿 ふつう」を50pt以上でクリアすると解放されます！（達成後はホームに保存され次回から全解放）";
            SHELL.showToast(needMsg);
            return;
          }
          draft.deckTier = nextTier;
          persistWorkingV4Draft(true);
          renderSeason();
        });
      });

      // 休む日ブロック切替
      container.querySelectorAll("[data-v47-rest]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const di = Number(btn.getAttribute("data-v47-rest"));
          const cur = Array.isArray(draft.restDays) ? [...draft.restDays] : [];
          if (cur.includes(di)) {
            draft.restDays = cur.filter((x) => x !== di);
          } else if (cur.length < 5) {
            draft.restDays = [...cur, di].sort((a, b) => a - b);
          } else {
            SHELL.showToast("自炊日は最低2日残してください");
            return;
          }
          persistWorkingV4Draft(true);
          renderSeason();
        });
      });

      // 6枚の正直スタートカード
      container.querySelectorAll("[data-v47-honest]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.getAttribute("data-v47-honest") || "auto";
          const built = buildPresetDeckByHonestCard(cid, draft, data);
          draft.proposalItems = built.items;
          draft.counts = built.counts;
          draft.effortLevel = built.effortLevel;
          draft.budgetMode = built.budgetMode;
          if (built.seasonalIngs?.length) draft.axisKey = built.seasonalIngs[0];
          persistWorkingV4Draft(true);
          const cardMeta = V47_HONEST_CARDS.find((c) => c.id === cid);
          SHELL.showToast(`${cardMeta?.icon || "🃏"} 「${cardMeta?.title || "おまかせ"}」でベースデッキ（${built.items.length}枚）を組んだよ！`);
          renderSeason();
        });
      });

      // [軸カード] ➕ [相棒カード] 選択＆進化レシピ投入
      container.querySelector("#v47ClearAxisBtn")?.addEventListener("click", () => {
        draft.partnerKey = "";
        persistWorkingV4Draft(true);
        renderSeason();
      });
      container.querySelector("#v47ClearPartnerBtn")?.addEventListener("click", () => {
        draft.partnerKey = "";
        persistWorkingV4Draft(true);
        renderSeason();
      });
      container.querySelectorAll("[data-v47-axis]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const k = btn.getAttribute("data-v47-axis") || "";
          draft.axisKey = k;
          draft.partnerKey = "";
          persistWorkingV4Draft(true);
          renderSeason();
        });
      });
      container.querySelectorAll("[data-v47-partner]").forEach((btn) => {
        btn.addEventListener("click", () => {
          draft.partnerKey = btn.getAttribute("data-v47-partner") || "";
          persistWorkingV4Draft(true);
          renderSeason();
        });
      });
      container.querySelectorAll("[data-v47-toggle-rec]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const rid = btn.getAttribute("data-v47-toggle-rec") || "";
          const rec = allRecipes.find((r) => r.id === rid);
          if (!rec) return;
          const exists = (draft.proposalItems || []).some((x) => x.recipeId === rid);
          if (exists) {
            draft.proposalItems = draft.proposalItems.filter((x) => x.recipeId !== rid);
            SHELL.showToast(`「${rec.title.slice(0, 13)}」をデッキから外しました`);
          } else {
            const st = rec.dishType === "soup" ? "soup" : (rec.dishType === "side" || rec.dishType === "prep") ? "side" : "main";
            const reason = draft.partnerKey ? `${draft.axisKey}×${draft.partnerKey}` : draft.axisKey ? `${draft.axisKey}進化` : "カード選択";
            draft.proposalItems = [
              ...(draft.proposalItems || []),
              { itemId: `msi-dk-${Date.now()}`, recipeId: rec.id, slotType: st, done: false, assignedDay: -1, reason }
            ];
            STORE.recordLocalPreferenceSignal?.(`rec:${rec.id}`, 0.35);
            SHELL.showToast(`🃏 「${rec.title.slice(0, 14)}」をデッキに追加！`);
          }
          persistWorkingV4Draft(true);
          renderSeason();
        });
      });

      // 1タップ栄養コンボ補正
      container.querySelectorAll("[data-v4-fix]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.getAttribute("data-v4-fix");
          const ev = evaluateSetNutritionAndFix(draft.proposalItems, allRecipes, familyProfile, myTastePref, draft.budgetMode);
          if (!ev.fix) return;
          if ((mode === "combo" || mode === "swap") && ev.fix.swapMain) {
            draft.proposalItems = draft.proposalItems.map((it) =>
              it.itemId === ev.fix.swapMain.itemId ? { ...it, recipeId: ev.fix.swapMain.newRec.id, reason: `${ev.fix.nutrientLabel}コンボ` } : it
            );
          }
          if ((mode === "combo" || mode === "add") && ev.fix.addRec) {
            const ar = ev.fix.addRec;
            draft.proposalItems.push({
              itemId: `msi-fix-${Date.now()}`,
              recipeId: ar.id,
              slotType: ar.dishType === "soup" ? "soup" : "side",
              done: false,
              assignedDay: -1,
              reason: `${ev.fix.nutrientLabel}補強`
            });
          }
          persistWorkingV4Draft(true);
          SHELL.showToast(`✨ ${ev.fix.nutrientLabel}コンボ補正完了！栄養ランク＆スコアが伸びました`);
          renderSeason();
        });
      });

      // デッキトレイ内の入替・来週送り・削除・手動追加
      container.querySelectorAll("[data-v4-prop-swap]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const iid = btn.getAttribute("data-v4-prop-swap");
          const target = (draft.proposalItems || []).find((x) => x.itemId === iid);
          if (!target) return;
          openV4RecipePickerModal({
            title: "別の料理カードへ入れ替える",
            slotType: target.slotType,
            currentId: target.recipeId,
            onPick: (picked) => {
              const oldId = target.recipeId;
              if (oldId && oldId !== picked.id) {
                STORE.recordUserSignal?.("meal_proposal_swap", { tab: "season", targetId: picked.id, tag: target.slotType, payload: { rejectedId: oldId, acceptedId: picked.id } });
                STORE.recordLocalPreferenceSignal?.(`rec:${oldId}`, -0.45);
                STORE.recordLocalPreferenceSignal?.(`rec:${picked.id}`, 0.55);
              }
              target.recipeId = picked.id;
              target.reason = "カード入替";
              persistWorkingV4Draft(true);
              renderSeason();
            }
          }, data);
        });
      });

      container.querySelectorAll("[data-v4-prop-nextwk]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const iid = btn.getAttribute("data-v4-prop-nextwk");
          const target = (draft.proposalItems || []).find((x) => x.itemId === iid);
          if (!target) return;
          const oldRec = allRecipes.find((r) => r.id === target.recipeId);
          if (oldRec) {
            STORE.sendRecipeToNextWeek?.(oldRec, "時間に余裕がある来週へ");
            STORE.recordUserSignal?.("meal_defer_prep_load", { tab: "season", targetId: oldRec.id, tag: draft.deckTier });
          }
          const used = new Set(draft.proposalItems.map((x) => x.recipeId));
          const alt = findLightPrepReplacement(used, target.slotType, data, draft.budgetMode);
          if (alt) {
            target.recipeId = alt.id;
            target.reason = "仕込みラク代替";
            SHELL.showToast(`⏭️ 来週へ送り、仕込みが軽い「${alt.title.slice(0, 12)}」へ差替えました！`);
          } else {
            draft.proposalItems = draft.proposalItems.filter((x) => x.itemId !== iid);
            SHELL.showToast("⏭️ 来週候補（キープ箱）へ移動しました");
          }
          persistWorkingV4Draft(true);
          renderSeason();
        });
      });

      container.querySelectorAll("[data-v4-prop-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const iid = btn.getAttribute("data-v4-prop-del");
          draft.proposalItems = (draft.proposalItems || []).filter((x) => x.itemId !== iid);
          persistWorkingV4Draft(true);
          renderSeason();
        });
      });

      container.querySelectorAll("[data-v4-prop-add]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const st = btn.getAttribute("data-v4-prop-add") || "main";
          openV4RecipePickerModal({
            title: "デッキにカードを1枚追加",
            slotType: st,
            onPick: (picked) => {
              draft.proposalItems.push({
                itemId: `msi-add-${Date.now()}`,
                recipeId: picked.id,
                slotType: st,
                done: false,
                assignedDay: -1,
                reason: "手動追加"
              });
              persistWorkingV4Draft(true);
              renderSeason();
            }
          }, data);
        });
      });

      // デッキ確定 ＆ スコア評価・ホームライセンス刻印！
      container.querySelector("#v4ConfirmMealSetBtn")?.addEventListener("click", () => {
        if (!draft.proposalItems?.length) return;
        const ev = computeMealDeckScore(draft.proposalItems, draft.deckTier, draft.restDays, data);
        const smNow = getCurrentSeasonMeta();
        STORE.saveCurrentMealSet?.({
          title: `${smNow.label}の献立デッキ（${draft.proposalItems.length}品・栄養${ev.nutRank}）`,
          effortLevel: draft.effortLevel,
          budgetMode: draft.budgetMode,
          counts: {
            main: draft.proposalItems.filter((x) => x.slotType === "main").length,
            side: draft.proposalItems.filter((x) => x.slotType === "side").length,
            soup: draft.proposalItems.filter((x) => x.slotType === "soup").length
          },
          items: draft.proposalItems
        });

        const licRes = STORE.recordMealDeckClear?.({
          tier: draft.deckTier,
          score: ev.score,
          isCleared: ev.isCleared,
          isMaster: ev.isMaster,
          nutRank: ev.nutRank,
          savedMin: ev.prepSum.savedMin || 0,
          rescuedCount: ev.urgentRescued + ev.sharedIngs.length
        });

        STORE.clearMealBuilderDraft?.(true);
        _v4WorkingDraft = null;
        cookedPlanKeys = [];
        v4BuilderOpen = false;
        v4HubMode = "current";
        v4CurrentPane = "set";

        let msg = `🃏 デッキ決定！（栄養ランク ${ev.nutRank} ・ スコア ${ev.score}pt）`;
        if (licRes?.newlyMastered) {
          msg = `👑 祝・献立デッキマスター認定（${ev.score}pt）！ホームに刻印され、次回から全難易度が最初からフル解放されます！`;
        } else if (licRes?.newlyUnlockedTier === "normal") {
          msg = `🎉 やさしいクリア（${ev.score}pt）！次の「🌿 ふつう（使い切り＋休む日）」が解放されました！`;
        } else if (licRes?.newlyUnlockedTier === "hard") {
          msg = `🔥 ふつうクリア（${ev.score}pt）！最高難度「🔥 むずかしい（仕込み合算＆栄養S）」が解放されました！`;
        }
        SHELL.showToast(msg);
        renderSeason();
        window.scrollTo({ top: 0, behavior: "auto" });
      });
      return;
    }

    // -------- コックピット ＆ 4切替ビューのイベント --------
    const openDeckBuilderNow = () => {
      const base = STORE.getMealBuilderDraft ? STORE.getMealBuilderDraft() : {};
      _v4WorkingDraft = null;
      const d = getWorkingV4Draft(data);
      if (!d.proposalItems.length && curSet.items?.length) {
        d.proposalItems = curSet.items.map((it, i) => ({ ...it, itemId: it.itemId || `msi-c-${i}` }));
      }
      d.active = true;
      if (base.axisKey) d.axisKey = base.axisKey;
      persistWorkingV4Draft(true);
      v4BuilderOpen = true;
      renderSeason();
      window.scrollTo({ top: 0, behavior: "auto" });
    };

    container.querySelector("#v4StartPath1Btn")?.addEventListener("click", openDeckBuilderNow);
    container.querySelector("#v4EmptyStartBtn")?.addEventListener("click", openDeckBuilderNow);
    container.querySelector("#v4ResumeDraftBtn")?.addEventListener("click", () => {
      _v4WorkingDraft = null;
      getWorkingV4Draft(data);
      v4BuilderOpen = true;
      renderSeason();
      window.scrollTo({ top: 0, behavior: "auto" });
    });
    container.querySelector("#v4DiscardDraftBtn")?.addEventListener("click", () => {
      STORE.clearMealBuilderDraft?.(true);
      _v4WorkingDraft = null;
      SHELL.showToast("一時保存デッキを破棄しました");
      renderSeason();
    });

    container.querySelectorAll("[data-v47-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const vk = btn.getAttribute("data-v47-view") || "deck";
        if (vk === "my_lists") {
          v4HubMode = "my_lists";
        } else if (vk === "public_lists") {
          v4HubMode = "public_lists";
        } else if (vk === "prep") {
          v4HubMode = "current";
          v4CurrentPane = "prep";
        } else {
          v4HubMode = "current";
          v4CurrentPane = "set";
        }
        renderSeason();
      });
    });

    container.querySelectorAll("[data-wk-panel-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => { weekPanelOpen = !weekPanelOpen; renderSeason(); });
    });
    container.querySelector("#wkOpenFamilyBtn")?.addEventListener("click", () => openFamilyProfileModal(data));
    container.querySelectorAll("[data-serv-delta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const delta = parseFloat(btn.getAttribute("data-serv-delta") || "0");
        const nextServ = Math.max(0.5, Math.min(8, Math.round((familyProfile.servings + delta) * 2) / 2));
        STORE.saveFamilyProfile({ ...familyProfile, servings: nextServ });
        SHELL.showToast(`買物・下ごしらえ人数を ${nextServ}人前 に更新しました`);
        renderSeason();
      });
    });

    // 今週のデッキカード操作
    container.querySelectorAll("[data-v4-set-done]").forEach((chk) => {
      chk.addEventListener("change", () => {
        STORE.toggleMealSetItemDone?.(chk.getAttribute("data-v4-set-done") || "");
        renderSeason();
      });
    });
    container.querySelectorAll("[data-v4-day-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const iid = btn.getAttribute("data-v4-day-toggle") || "";
        v4ShowDayAssignFor = v4ShowDayAssignFor === iid ? "" : iid;
        renderSeason();
      });
    });
    container.querySelectorAll("[data-v4-day-set]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [iid, dStr] = String(btn.getAttribute("data-v4-day-set") || "").split("::");
        STORE.assignMealSetItemDay?.(iid, Number(dStr));
        v4ShowDayAssignFor = "";
        renderSeason();
      });
    });
    container.querySelectorAll("[data-v4-set-swap]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const iid = btn.getAttribute("data-v4-set-swap") || "";
        const st = btn.getAttribute("data-v4-set-slot") || "main";
        const curItem = (curSet.items || []).find((x) => x.itemId === iid);
        openV4RecipePickerModal({
          title: "別のメニューカードへ入れ替える",
          slotType: st,
          currentId: curItem?.recipeId || "",
          allowClear: true,
          onClear: () => {
            STORE.removeMealSetItem?.(iid);
            SHELL.showToast("デッキから外しました");
            renderSeason();
          },
          onPick: (picked) => {
            const oldId = curItem?.recipeId || "";
            if (oldId && oldId !== picked.id) {
              STORE.recordUserSignal?.("meal_set_swap", { tab: "season", targetId: picked.id, tag: st, payload: { rejectedId: oldId, acceptedId: picked.id } });
              STORE.recordLocalPreferenceSignal?.(`rec:${oldId}`, -0.45);
              STORE.recordLocalPreferenceSignal?.(`rec:${picked.id}`, 0.55);
            }
            STORE.replaceMealSetItemRecipe?.(iid, picked.id, "入替");
            SHELL.showToast(`「${picked.title.slice(0, 14)}」へ変更しました`);
            renderSeason();
          }
        }, data);
      });
    });
    container.querySelectorAll("[data-v4-set-nextwk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const iid = btn.getAttribute("data-v4-set-nextwk") || "";
        const curItem = (curSet.items || []).find((x) => x.itemId === iid);
        if (!curItem) return;
        const oldRec = allRecipes.find((r) => r.id === curItem.recipeId);
        if (oldRec) STORE.sendRecipeToNextWeek?.(oldRec, "来週の余裕ある時に作る");
        const used = new Set((curSet.items || []).map((x) => x.recipeId));
        const alt = findLightPrepReplacement(used, curItem.slotType, data, curSet.budgetMode || "budget");
        if (alt) {
          STORE.replaceMealSetItemRecipe?.(iid, alt.id, "仕込みラク代替");
          SHELL.showToast(`⏭️ 来週候補へキープし、「${alt.title.slice(0, 12)}」に差し替えました！`);
        } else {
          STORE.removeMealSetItem?.(iid);
          SHELL.showToast("⏭️ 来週候補（キープ箱）へ移動しました");
        }
        renderSeason();
      });
    });
    container.querySelectorAll("[data-v4-set-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const st = btn.getAttribute("data-v4-set-add") || "main";
        openV4RecipePickerModal({
          title: "今週のデッキへ追加",
          slotType: st,
          onPick: (picked) => {
            const nextItems = [...(curSet.items || []), { itemId: `msi-${Date.now()}`, recipeId: picked.id, slotType: st, done: false, assignedDay: -1, reason: "追加" }];
            STORE.saveCurrentMealSet?.({ ...curSet, items: nextItems });
            SHELL.showToast(`「${picked.title.slice(0, 14)}」を追加しました`);
            renderSeason();
          }
        }, data);
      });
    });
    container.querySelectorAll("[data-v4-shelf-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rec = allRecipes.find((r) => r.id === btn.getAttribute("data-v4-shelf-add"));
        if (!rec) return;
        const st = rec.dishType === "soup" ? "soup" : rec.dishType === "side" || rec.dishType === "prep" ? "side" : "main";
        const nextItems = [...(curSet.items || []), { itemId: `msi-${Date.now()}`, recipeId: rec.id, slotType: st, done: false, assignedDay: -1, reason: "定番棚" }];
        STORE.saveCurrentMealSet?.({ ...curSet, items: nextItems });
        SHELL.showToast(`「${rec.title.slice(0, 14)}」をデッキへ追加しました`);
        renderSeason();
      });
    });
    container.querySelectorAll("[data-v4-curfix]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ev = evaluateSetNutritionAndFix(curSet.items, allRecipes, familyProfile, myTastePref, curSet.budgetMode || "budget");
        if (!ev.fix) return;
        let nextItems = [...(curSet.items || [])];
        if (ev.fix.swapMain) {
          nextItems = nextItems.map((it) =>
            it.itemId === ev.fix.swapMain.itemId ? { ...it, recipeId: ev.fix.swapMain.newRec.id, reason: "栄養補正" } : it
          );
        }
        if (ev.fix.addRec) {
          const ar = ev.fix.addRec;
          nextItems.push({ itemId: `msi-fix-${Date.now()}`, recipeId: ar.id, slotType: ar.dishType === "soup" ? "soup" : "side", done: false, assignedDay: -1, reason: "栄養補強" });
        }
        STORE.saveCurrentMealSet?.({ ...curSet, items: nextItems });
        SHELL.showToast(`✨ ${ev.fix.nutrientLabel}を補正し、栄養ランクがUPしました！`);
        renderSeason();
      });
    });

    // 下ごしらえリスト操作
    container.querySelectorAll("[data-v3-groupby]").forEach((btn) => {
      btn.addEventListener("click", () => { makeListGroupBy = btn.getAttribute("data-v3-groupby") || "prep"; renderSeason(); });
    });
    container.querySelectorAll("[data-v3-cooked]").forEach((chk) => {
      chk.addEventListener("change", () => {
        const k = chk.getAttribute("data-v3-cooked") || "";
        if (!k) return;
        if (chk.checked) { if (!cookedPlanKeys.includes(k)) cookedPlanKeys.push(k); }
        else { cookedPlanKeys = cookedPlanKeys.filter((x) => x !== k); }
        renderSeason();
      });
    });
    container.querySelector("#wkGoShopBtn")?.addEventListener("click", () => {
      recipeSubMode = "shopping";
      renderSeason();
    });

    // 保存リスト・共有リスト連携
    const openSaveCurModal = () => openGoodListEditorModal(curSet, data, true);
    container.querySelector("#v4SaveCurToGoodBtn")?.addEventListener("click", openSaveCurModal);
    container.querySelector("#v4SaveCurToGoodEmptyBtn")?.addEventListener("click", openSaveCurModal);
    container.querySelector("#v4ShareMySetBtn")?.addEventListener("click", () => {
      openGoodListEditorModal({ ...curSet, isPublic: true }, data, true);
    });
    container.querySelector("#v4OpenPostRecipeBtn")?.addEventListener("click", () => openPostRecipeModal({}, data));

    const loadListIntoDeckBuilder = (listObj) => {
      if (!listObj?.items?.length) return;
      const safePool = allRecipes.filter((r) => detectRecipeAllergens(r, familyProfile).length === 0);
      const adaptedItems = listObj.items.map((it, idx) => {
        const rec = allRecipes.find((r) => r.id === it.recipeId);
        if (rec && detectRecipeAllergens(rec, familyProfile).length === 0) {
          return { ...it, itemId: `msi-imp-${Date.now()}-${idx}`, done: false, assignedDay: -1 };
        }
        const sub = safePool.find((r) => (r.dishType || "main") === (it.slotType || "main")) || safePool[0];
        return sub ? { itemId: `msi-imp-${Date.now()}-${idx}`, recipeId: sub.id, slotType: it.slotType || "main", done: false, assignedDay: -1, reason: "NG安全差替" } : null;
      }).filter(Boolean);

      _v4WorkingDraft = null;
      const d = getWorkingV4Draft(data);
      d.active = true;
      d.effortLevel = listObj.effortLevel || "normal";
      d.budgetMode = listObj.budgetMode || "budget";
      d.proposalItems = adaptedItems;
      persistWorkingV4Draft(true);
      v4BuilderOpen = true;
      renderSeason();
      window.scrollTo({ top: 0, behavior: "auto" });
    };

    container.querySelectorAll("[data-v4-gl-use]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const hit = (hub.myGoodLists || []).find((x) => x.id === btn.getAttribute("data-v4-gl-use"));
        if (hit) loadListIntoDeckBuilder(hit);
      });
    });
    container.querySelectorAll("[data-v4-gl-direct]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const hit = (hub.myGoodLists || []).find((x) => x.id === btn.getAttribute("data-v4-gl-direct"));
        if (!hit) return;
        STORE.saveCurrentMealSet?.({
          title: hit.title,
          effortLevel: hit.effortLevel,
          budgetMode: hit.budgetMode,
          counts: hit.counts,
          items: hit.items.map((it, i) => ({ ...it, itemId: `msi-d-${Date.now()}-${i}`, done: false, assignedDay: -1 }))
        });
        v4HubMode = "current";
        v4CurrentPane = "set";
        SHELL.showToast(`⚡ 「${hit.title}」を今週のデッキへセットしました！`);
        renderSeason();
      });
    });
    container.querySelectorAll("[data-v4-gl-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const hit = (hub.myGoodLists || []).find((x) => x.id === btn.getAttribute("data-v4-gl-edit"));
        if (hit) openGoodListEditorModal(hit, data, false);
      });
    });
    container.querySelectorAll("[data-v4-gl-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-v4-gl-del") || "";
        if (!window.confirm("この保存デッキを削除しますか？")) return;
        STORE.deleteMyGoodList?.(id);
        SHELL.showToast("削除しました");
        renderSeason();
      });
    });
    container.querySelectorAll("[data-v4-pub-use]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-v4-pub-use") || "";
        const hit = (hub.publicGoodLists || []).find((x) => x.id === pid);
        if (!hit) return;
        STORE.markPublicGoodListUsed?.(pid);
        loadListIntoDeckBuilder(hit);
        SHELL.showToast("わが家の家族カルテに合わせてデッキ編成ボードへ展開しました！");
      });
    });
  }

  // =========================================================
  // v3.1 「わが家の基本設定」4タブ詳細管理モーダル
  // =========================================================
  function openHouseholdSettingsModal(data, initialTab) {
    const hs = STORE.getHouseholdSettings ? STORE.getHouseholdSettings() : {
      routinePreset: "bento_weekday",
      staples: { breakfast: "none", lunch: "bento", dinner: "rice" },
      tastePref: "rich",
      pantryItems: [],
      weeklyStapleItems: []
    };
    let activeTab = initialTab || householdTab || "pantry";
    let draft = {
      routinePreset: hs.routinePreset,
      staples: { ...(hs.staples || { breakfast: "none", lunch: "bento", dinner: "rice" }) },
      tastePref: hs.tastePref || "rich",
      pantryItems: (hs.pantryItems || []).map((x) => ({ ...x })),
      weeklyStapleItems: (hs.weeklyStapleItems || []).map((x) => ({ ...x }))
    };

    const STATUS_LABEL = { ok: "あり", low: "残り少", out: "切れた" };
    const STATUS_NEXT = { ok: "low", low: "out", out: "ok" };
    const QUICK_CATEGORIES = ["醤油", "みりん", "料理酒", "みそ", "砂糖", "塩", "酢", "油", "ごま油", "だし", "塩麹", "ポン酢", "オイスター", "カレー粉", "めんつゆ"];

    openSafeModal("わが家の基本設定", `<div id="v3HsRoot"></div>`, (modalEl) => {
      const root = modalEl.querySelector("#v3HsRoot");
      if (!root) return;

      const syncInputsFromDom = () => {
        const rSel = root.querySelector("#hsRoutineSelect");
        if (rSel) draft.routinePreset = rSel.value;
        const sb = root.querySelector("#hsStapleB");
        if (sb) draft.staples.breakfast = sb.value;
        const sl = root.querySelector("#hsStapleL");
        if (sl) draft.staples.lunch = sl.value;
        const sd = root.querySelector("#hsStapleD");
        if (sd) draft.staples.dinner = sd.value;
        const ts = root.querySelector("#hsTasteSelect");
        if (ts) draft.tastePref = ts.value;

        root.querySelectorAll("[data-pi-idx]").forEach((row) => {
          const i = Number(row.getAttribute("data-pi-idx"));
          if (!draft.pantryItems[i]) return;
          draft.pantryItems[i].category = row.querySelector(".pi-cat")?.value || draft.pantryItems[i].category;
          draft.pantryItems[i].product = row.querySelector(".pi-prod")?.value || "";
          draft.pantryItems[i].volume = row.querySelector(".pi-vol")?.value || "";
          draft.pantryItems[i].url = row.querySelector(".pi-url")?.value || "";
        });

        root.querySelectorAll("[data-si-idx]").forEach((row) => {
          const i = Number(row.getAttribute("data-si-idx"));
          if (!draft.weeklyStapleItems[i]) return;
          draft.weeklyStapleItems[i].name = row.querySelector(".si-name")?.value || draft.weeklyStapleItems[i].name;
          draft.weeklyStapleItems[i].qty = row.querySelector(".si-qty")?.value || "";
          draft.weeklyStapleItems[i].url = row.querySelector(".si-url")?.value || "";
        });
      };

      const draw = () => {
        householdTab = activeTab;
        const fp = data?.familyProfile || { servings: 2, kcalGoal: 1850, members: [], allergens: [], ngIngredients: [] };

        let tabContent = "";
        if (activeTab === "family") {
          tabContent = `
            <div style="display:grid;gap:12px;">
              <div class="v3-hs-section">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:12.5px;">味の好み</strong>
                  <button type="button" class="v3-info-btn" data-hs-info="taste" aria-label="解説">${UI_SVG.info}</button>
                </div>
                <select id="hsTasteSelect" class="v3-input-yl">
                  <option value="rich" ${draft.tastePref === "rich" ? "selected" : ""}>しっかり味（ご飯がすすむ・薄味除外）</option>
                  <option value="normal" ${draft.tastePref === "normal" ? "selected" : ""}>標準バランス</option>
                  <option value="light" ${draft.tastePref === "light" ? "selected" : ""}>うす味・減塩重視</option>
                </select>
              </div>

              <div class="v3-hs-section">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:12.5px;">家族カルテ（${(fp.members || []).length}人登録中）</strong>
                  <span class="muted-text" style="font-size:11px;">基準 ${fp.servings}人前 / ${fp.kcalGoal}kcal</span>
                </div>
                ${(fp.members || []).length ? `
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${fp.members.map((m) => `<span class="season-badge">${SEC.escapeHtml(m.label || m.ageGroup || "家族")}</span>`).join("")}
                  </div>
                ` : `<div class="muted-text" style="font-size:11.5px;">未登録（標準1人前基準で計算中）</div>`}
                <button type="button" class="btn btn-soft btn-sm" id="hsJumpFamilyProfile">年代・アレルゲン・成長期カルテを編集</button>
              </div>
            </div>
          `;
        } else if (activeTab === "routine") {
          tabContent = `
            <div style="display:grid;gap:12px;">
              <div class="v3-hs-section">
                <strong style="font-size:12.5px;">定番ルーティーン</strong>
                <select id="hsRoutineSelect" class="v3-input-yl">
                  <option value="bento_weekday" ${draft.routinePreset === "bento_weekday" ? "selected" : ""}>平日お弁当あり・朝なし・土日未定</option>
                  <option value="weekend_flex" ${draft.routinePreset === "weekend_flex" ? "selected" : ""}>朝あり・昼外食・夜平日のみ・土日未定</option>
                  <option value="three_meals" ${draft.routinePreset === "three_meals" ? "selected" : ""}>3食自炊（在宅・長期休み）</option>
                </select>
              </div>

              <div class="v3-hs-section">
                <strong style="font-size:12.5px;">時間帯別の主食</strong>
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
                  <label style="font-size:11px;display:grid;gap:4px;">朝
                    <select id="hsStapleB" class="v3-input-yl">
                      <option value="none" ${draft.staples.breakfast === "none" ? "selected" : ""}>なし</option>
                      <option value="rice" ${draft.staples.breakfast === "rice" ? "selected" : ""}>白米</option>
                      <option value="bread" ${draft.staples.breakfast === "bread" ? "selected" : ""}>パン</option>
                    </select>
                  </label>
                  <label style="font-size:11px;display:grid;gap:4px;">昼
                    <select id="hsStapleL" class="v3-input-yl">
                      <option value="bento" ${draft.staples.lunch === "bento" ? "selected" : ""}>お弁当</option>
                      <option value="rice" ${draft.staples.lunch === "rice" ? "selected" : ""}>白米</option>
                      <option value="bread" ${draft.staples.lunch === "bread" ? "selected" : ""}>パン</option>
                      <option value="noodle" ${draft.staples.lunch === "noodle" ? "selected" : ""}>麺</option>
                      <option value="eatout" ${draft.staples.lunch === "eatout" ? "selected" : ""}>外食</option>
                    </select>
                  </label>
                  <label style="font-size:11px;display:grid;gap:4px;">夜
                    <select id="hsStapleD" class="v3-input-yl">
                      <option value="rice" ${draft.staples.dinner === "rice" ? "selected" : ""}>白米</option>
                      <option value="bread" ${draft.staples.dinner === "bread" ? "selected" : ""}>パン</option>
                      <option value="grain" ${draft.staples.dinner === "grain" ? "selected" : ""}>雑穀</option>
                      <option value="light" ${draft.staples.dinner === "light" ? "selected" : ""}>軽め</option>
                    </select>
                  </label>
                </div>
              </div>
            </div>
          `;
        } else if (activeTab === "pantry") {
          const existingCats = new Set(draft.pantryItems.map((x) => x.category));
          const addableCats = QUICK_CATEGORIES.filter((c) => !existingCats.has(c));
          tabContent = `
            <div style="display:grid;gap:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:12.5px;">調味料ストック（${draft.pantryItems.length}件）</strong>
                <div style="display:flex;gap:6px;align-items:center;">
                  <button type="button" class="v3-info-btn" data-hs-info="pantry" aria-label="解説">${UI_SVG.info}</button>
                  <button type="button" class="season-btn-sm" id="hsAddPantryBtn">${UI_SVG.plus} 行を追加</button>
                </div>
              </div>

              ${addableCats.length ? `
                <div style="display:flex;gap:5px;flex-wrap:wrap;">
                  ${addableCats.slice(0, 6).map((c) => `<button type="button" class="season-chip" data-hs-quick-cat="${SEC.escapeHtml(c)}">+ ${SEC.escapeHtml(c)}</button>`).join("")}
                </div>
              ` : ""}

              <div style="display:grid;gap:8px;max-height:46vh;overflow-y:auto;padding-right:2px;">
                ${draft.pantryItems.map((it, idx) => {
                  const linkUrl = makePrUrl(`${it.product || it.category} ${it.volume || ""}`, it.url);
                  return `
                    <div class="v3-stock-row" data-pi-idx="${idx}">
                      <div class="v3-stock-top">
                        <input type="text" class="v3-input-yl pi-cat" value="${SEC.escapeHtml(it.category)}" placeholder="区分(例:醤油)" style="width:74px;font-weight:800;" />
                        <input type="text" class="v3-input-yl pi-prod" value="${SEC.escapeHtml(it.product)}" placeholder="製品名メモ(例:サトウの醤油)" style="flex:1;min-width:110px;" />
                        <input type="text" class="v3-input-yl pi-vol" value="${SEC.escapeHtml(it.volume)}" placeholder="容量(1L)" style="width:62px;" />
                      </div>
                      <div class="v3-stock-bottom">
                        <input type="url" class="v3-input-yl pi-url" value="${SEC.escapeHtml(it.url || "")}" placeholder="商品URL（空なら銘柄で自動検索）" style="flex:1;min-width:100px;font-size:11px;" />
                        <button type="button" class="v3-status-btn is-${it.status}" data-pi-status="${idx}">${STATUS_LABEL[it.status] || "あり"}</button>
                        <a href="${SEC.escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer" class="season-btn-sm" title="購入リンク(PR)">${UI_SVG.cart} PR</a>
                        <button type="button" class="v3-icon-del" data-pi-del="${idx}" aria-label="削除">${UI_SVG.trash}</button>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          `;
        } else {
          tabContent = `
            <div style="display:grid;gap:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:12.5px;">毎週の定番買い</strong>
                <div style="display:flex;gap:6px;align-items:center;">
                  <button type="button" class="v3-info-btn" data-hs-info="staples" aria-label="解説">${UI_SVG.info}</button>
                  <button type="button" class="season-btn-sm" id="hsAddStapleBtn">${UI_SVG.plus} 定番を追加</button>
                </div>
              </div>

              <div style="display:grid;gap:8px;max-height:46vh;overflow-y:auto;padding-right:2px;">
                ${draft.weeklyStapleItems.map((st, idx) => {
                  const linkUrl = makePrUrl(st.name, st.url);
                  return `
                    <div class="v3-stock-row" data-si-idx="${idx}">
                      <div class="v3-stock-top">
                        <input type="checkbox" data-si-en="${idx}" ${st.enabled ? "checked" : ""} />
                        <input type="text" class="v3-input-yl si-name" value="${SEC.escapeHtml(st.name)}" placeholder="品名(例:卵)" style="flex:1;" />
                        <input type="text" class="v3-input-yl si-qty" value="${SEC.escapeHtml(st.qty)}" placeholder="量(1パック)" style="width:92px;" />
                        <a href="${SEC.escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer" class="season-btn-sm">${UI_SVG.ext}</a>
                        <button type="button" class="v3-icon-del" data-si-del="${idx}" aria-label="削除">${UI_SVG.trash}</button>
                      </div>
                      <input type="url" class="v3-input-yl si-url" value="${SEC.escapeHtml(st.url || "")}" placeholder="任意：いつもの商品URL（空なら自動検索）" style="font-size:11px;" />
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          `;
        }

        root.innerHTML = `
          <div style="display:grid;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <div class="v3-hs-tabs" role="tablist">
                <button type="button" class="v3-hs-tab ${activeTab === "family" ? "active" : ""}" data-hs-tab="family">家族・好み</button>
                <button type="button" class="v3-hs-tab ${activeTab === "routine" ? "active" : ""}" data-hs-tab="routine">生活・主食</button>
                <button type="button" class="v3-hs-tab ${activeTab === "pantry" ? "active" : ""}" data-hs-tab="pantry">調味料ストック</button>
                <button type="button" class="v3-hs-tab ${activeTab === "staples" ? "active" : ""}" data-hs-tab="staples">定番買い</button>
              </div>
              <button type="button" class="v3-info-btn" data-hs-info="privacy" aria-label="保存方式">${UI_SVG.info}</button>
            </div>

            ${tabContent}

            <button type="button" class="btn btn-primary" id="hsSaveBtn">設定を保存する</button>
          </div>
        `;

        root.querySelectorAll("[data-hs-tab]").forEach((btn) => {
          btn.addEventListener("click", () => {
            syncInputsFromDom();
            activeTab = btn.getAttribute("data-hs-tab") || "pantry";
            draw();
          });
        });

        root.querySelectorAll("[data-hs-info]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const k = btn.getAttribute("data-hs-info");
            if (k === "privacy") openInfoHint("端末内保存", "設定した家族情報・調味料メモ・定番買いはすべて端末内ローカルにのみ保存されます。");
            else if (k === "pantry") openInfoHint("調味料ストックと補充連動", "区分・製品名・容量を記録でき、在庫を「残り少」または「切れた」にすると買物リストの補充枠へ自動表示されます。PRリンクからの購入はEN•joyの運営費およびマルシェ送料無料還元の原資になります。");
            else if (k === "staples") openInfoHint("毎週の定番買い", "チェックONの品は毎週の買物リストへ自動で並びます。");
            else openInfoHint("味の好み", "しっかり味派の場合、薄味レシピを抑制しご飯に合う味付けを優先提案します。");
          });
        });

        root.querySelector("#hsJumpFamilyProfile")?.addEventListener("click", () => {
          syncInputsFromDom();
          STORE.saveHouseholdSettings?.(draft);
          SHELL.closeModal();
          openFamilyProfileModal(data);
        });

        root.querySelector("#hsAddPantryBtn")?.addEventListener("click", () => {
          syncInputsFromDom();
          draft.pantryItems.unshift({ id: `p-${Date.now()}`, category: "", product: "", volume: "", status: "ok", url: "" });
          draw();
        });
        root.querySelectorAll("[data-hs-quick-cat]").forEach((btn) => {
          btn.addEventListener("click", () => {
            syncInputsFromDom();
            const c = btn.getAttribute("data-hs-quick-cat") || "調味料";
            draft.pantryItems.unshift({ id: `p-${Date.now()}`, category: c, product: "", volume: "", status: "ok", url: "" });
            draw();
          });
        });
        root.querySelectorAll("[data-pi-status]").forEach((btn) => {
          btn.addEventListener("click", () => {
            syncInputsFromDom();
            const i = Number(btn.getAttribute("data-pi-status"));
            if (draft.pantryItems[i]) {
              draft.pantryItems[i].status = STATUS_NEXT[draft.pantryItems[i].status] || "ok";
              draw();
            }
          });
        });
        root.querySelectorAll("[data-pi-del]").forEach((btn) => {
          btn.addEventListener("click", () => {
            syncInputsFromDom();
            const i = Number(btn.getAttribute("data-pi-del"));
            draft.pantryItems.splice(i, 1);
            draw();
          });
        });

        root.querySelector("#hsAddStapleBtn")?.addEventListener("click", () => {
          syncInputsFromDom();
          draft.weeklyStapleItems.unshift({ id: `st-${Date.now()}`, name: "", qty: "", enabled: true, url: "" });
          draw();
        });
        root.querySelectorAll("[data-si-en]").forEach((chk) => {
          chk.addEventListener("change", () => {
            syncInputsFromDom();
            const i = Number(chk.getAttribute("data-si-en"));
            if (draft.weeklyStapleItems[i]) draft.weeklyStapleItems[i].enabled = chk.checked;
          });
        });
        root.querySelectorAll("[data-si-del]").forEach((btn) => {
          btn.addEventListener("click", () => {
            syncInputsFromDom();
            const i = Number(btn.getAttribute("data-si-del"));
            draft.weeklyStapleItems.splice(i, 1);
            draw();
          });
        });

        root.querySelector("#hsSaveBtn")?.addEventListener("click", () => {
          syncInputsFromDom();
          STORE.saveHouseholdSettings?.(draft);
          SHELL.closeModal();
          SHELL.showToast("基本設定を保存しました");
          renderSeason();
        });
      };

      draw();
    });
  }


  function openShunDetailModal(item, recipes, data) {
    const ret = _openShunDetailModalOrig(item, recipes, data);
    try {
      const name = String(item?.name || "").trim();
      const bodyEl = document.getElementById("commonModalBody");
      if (!name || !bodyEl || bodyEl.querySelector("[data-v4-shun-bar]")) return ret;

      const canon = normalizeMainIngredientName(name) || name;
      const isKept = (STORE.getKeepBox?.() || []).some((k) => k.kind === "ingredient" && (k.targetId === canon || k.name === name));

      const bar = document.createElement("div");
      bar.setAttribute("data-v4-shun-bar", "1");
      bar.style.cssText = "margin-top:10px;padding-top:10px;border-top:1.5px solid #e7e1d6;display:grid;grid-template-columns:1fr 1.35fr;gap:8px;";
      bar.innerHTML = `
        <button type="button" class="btn ${isKept ? "btn-primary" : "btn-soft"} btn-sm" id="v4ShunKeepBtn">
          ${isKept ? "📌 キープ中（外す）" : "📌 キープ箱に保存"}
        </button>
        <button type="button" class="btn btn-primary btn-sm" id="v4ShunBuildBtn">
          🛒 「${SEC.escapeHtml(canon)}」で買い出しを組む
        </button>
      `;
      const prBox = document.createElement("a");
      const prUrl = `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(canon + " 訳あり 産地直送")}/`;
      prBox.id = "v4ShunFurusatoPr";
      prBox.href = prUrl;
      prBox.target = "_blank";
      prBox.rel = "noopener noreferrer sponsored";
      prBox.style.cssText = "margin-top:7px;padding:9px 11px;border-radius:11px;border:1.5px solid #E5D2C0;background:#FFFDF9;display:flex;justify-content:space-between;align-items:center;gap:8px;text-decoration:none;color:var(--ink);font-size:12px;";
      prBox.innerHTML = `<span>📦 <strong>旬の「${SEC.escapeHtml(canon)}」訳あり産直・ふるさと納税箱を探す</strong> <small class="muted-text">（PR・献立デッキで箱買いでも完食！）</small></span><span style="font-weight:900;color:#7C2D12;white-space:nowrap;">見る ↗</span>`;
      prBox.addEventListener("click", () => STORE.recordAffiliateClick?.("furusato_rescue_box", "season_shun"));
      bodyEl.appendChild(bar);
      bodyEl.appendChild(prBox);

      bar.querySelector("#v4ShunKeepBtn")?.addEventListener("click", (e) => {
        const res = STORE.toggleKeepItem?.({
          kind: "ingredient",
          targetId: canon,
          name,
          img: item?.img || "",
          note: item?.topNutri || ""
        });
        const btn = e.currentTarget;
        btn.textContent = res?.kept ? "📌 キープ中（外す）" : "📌 キープ箱に保存";
        btn.className = `btn ${res?.kept ? "btn-primary" : "btn-soft"} btn-sm`;
        SHELL.showToast(res?.kept ? `「${name}」を気になるキープ箱に保存しました` : `「${name}」をキープ箱から外しました`);
      });

      bar.querySelector("#v4ShunBuildBtn")?.addEventListener("click", () => {
        const curDraft = STORE.getMealBuilderDraft ? STORE.getMealBuilderDraft() : {};
        const nextIngs = Array.from(new Set([canon, ...(curDraft.seasonalIngs || [])])).slice(0, 6);
        const saved = STORE.saveMealBuilderDraft?.({
          ...curDraft,
          seasonalIngs: nextIngs,
          step: 2,
          active: true
        });
        _v4WorkingDraft = saved?.draft || null;
        SHELL.closeModal();
        mainSubTab = "recipe";
        recipeSubMode = "weekly";
        v4BuilderOpen = true;
        renderSeason();
        window.scrollTo({ top: 0, behavior: "auto" });
        SHELL.showToast(`「${name}」を選択して買い出し作成（STEP 2）を開きました`);
      });
    } catch (_err) {}
    return ret;
  }

  function _openShunDetailModalOrig(item, recipes, data) {
    if (!item) return;
    const src = safeImgSrc(item.img);
    const shortName = String(item.name || "").replace(/冬|霜降り|ちぢみ|新|香り|完熟|蜜入り|冬至|寒|真|熟成|春|朝掘り|泉州|初|戻り/g, "").split("（")[0];
    const relRecipes = (recipes || []).filter((r) => {
      if ((r.shunIds || []).includes(item.id)) return true;
      const ingBlob = (r.ingredients || []).map((i) => i.name).join(" ") + " " + r.title;
      return shortName && ingBlob.includes(shortName);
    });
    const nutris = Array.isArray(item.nutrients) ? item.nutrients : [];

    // 調理法マトリックス（該当レシピがあるマス／未開拓マスを自動集計）
    const matrixCells = COOK_MATRIX_DEFS.map((m) => {
      const hits = relRecipes.filter((r) => {
        const blob = `${r.title} ${(r.steps || []).join(" ")} ${(r.blocks || []).map((b) => `${b.label} ${b.text}`).join(" ")}`;
        return m.kw.test(blob);
      });
      return { ...m, hits };
    });

    openSafeModal(
      `${item.name}（${(item.months || []).join("・")}月・${item.catLabel}）`,
      `
        ${src ? `<img src="${SEC.escapeHtml(src)}" alt="" style="width:100%;max-height:185px;object-fit:cover;border-radius:14px;display:block;border:1px solid var(--line);" />` : ""}
        <div class="muted-text" style="font-size:12px;font-weight:800;">📍 主産地：${SEC.escapeHtml(item.area || "")} ／ ${SEC.escapeHtml(item.topNutri || "")}</div>
        <p style="margin:0;font-size:13px;line-height:1.6;">${SEC.escapeHtml(item.desc || "")}</p>

        ${(() => {
          const matchedSci = (data?.scienceColumns || []).find((c) =>
            Array.isArray(c.shunNames) && c.shunNames.some((sn) => String(item.name || "").includes(sn) || sn.includes(String(item.name || "")))
          );
          if (!matchedSci) return "";
          return `<div class="shun-science-link-box" style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:10px;margin:8px 0;display:grid;gap:4px;">
            <strong style="font-size:12px;color:#166534;">🧪 この旬の科学 ＆ 最強食べ合わせ</strong>
            <div style="font-size:12px;">💡 ${SEC.escapeHtml(matchedSci.catchLine || matchedSci.title)}</div>
            ${Array.isArray(matchedSci.pairings) && matchedSci.pairings.length ? `<div style="font-size:11.5px;color:#15803d;">🤝 ${SEC.escapeHtml(matchedSci.pairings.join(" ／ "))}</div>` : ""}
          </div>`;
        })()}
        <div class="season-matrix-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <strong style="font-size:12.5px;">🔪 調理法バリエーション図鑑（タップでレシピ／未開拓開拓）</strong>
          </div>
          <div class="season-matrix-grid">
            ${matrixCells
              .map(
                (mc) => `
                <button type="button" class="season-matrix-cell ${mc.hits.length ? "is-hit" : "is-open"}" data-matrix-key="${mc.key}" data-matrix-hit="${mc.hits[0] ? SEC.escapeHtml(mc.hits[0].id) : ""}">
                  <span>${SEC.escapeHtml(mc.label)}</span>
                  <small>${mc.hits.length ? `${mc.hits.length}品あり ➔` : "🎯 未開拓・初投稿！"}</small>
                </button>
              `
              )
              .join("")}
          </div>
        </div>

        ${
          nutris.length
            ? `
          <div class="card" style="padding:10px 12px;background:#FAF7F2;">
            <strong style="font-size:12px;display:block;margin-bottom:6px;">日本食品標準成分表（八訂）注目栄養素</strong>
            <div class="season-nutri-grid">
              ${nutris
                .map(
                  (nt, i) => `
                  <div class="season-nutri-item">
                    <div style="display:flex;justify-content:space-between;"><span>${SEC.escapeHtml(nt.n)}</span><span>${Number(nt.v || 0)}%</span></div>
                    <div class="season-nutri-track"><div class="season-nutri-fill ${i % 2 === 0 ? "is-orange" : ""}" style="width:${Math.min(100, Number(nt.v || 0))}%;"></div></div>
                  </div>
                `
                )
                .join("")}
            </div>
          </div>
        `
            : ""
        }

        <div class="season-offspec-box">
          <strong>♻️ 規格外・非出荷目安：約${Number(item.wastePct || 0)}%</strong>
          <div>${SEC.escapeHtml(item.wasteReason || "")}</div>
          ${item.wastePart ? `<div><strong>捨てがちな部位の活用：</strong>${SEC.escapeHtml(item.wastePart)}</div>` : ""}
          ${item.offspecTip ? `<div><strong>🧪 商品化ヒント：</strong>${SEC.escapeHtml(item.offspecTip)}</div>` : ""}
        </div>

        <div class="season-storage-grid">
          <div class="season-storage-box"><strong>常温保存</strong>${SEC.escapeHtml(item.storage?.room || "-")}</div>
          <div class="season-storage-box"><strong>冷蔵保存</strong>${SEC.escapeHtml(item.storage?.fridge || "-")}</div>
          <div class="season-storage-box"><strong>保温・コツ</strong>${SEC.escapeHtml(item.storage?.warm || "-")}</div>
        </div>

        ${
          relRecipes.length
            ? `
          <div style="display:flex;flex-direction:column;gap:6px;">
            <strong style="font-size:12.5px;">🍳 ${SEC.escapeHtml(item.name)}を使った旬レシピ（${relRecipes.length}品）</strong>
            ${relRecipes
              .map(
                (r) => `
                <button type="button" class="btn btn-soft btn-full" style="justify-content:space-between;text-align:left;" data-shun-open-rec="${SEC.escapeHtml(r.id)}">
                  <span><strong>${SEC.escapeHtml(r.title)}</strong><br/><small class="muted-text">${SEC.escapeHtml(r.dishLabel)} ・ ${Number(r.timeMin || 15)}分 ・ ${Number(r.kcal || 0)}kcal</small></span>
                  <span>➔</span>
                </button>
              `
              )
              .join("")}
          </div>
        `
            : ""
        }

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn btn-soft btn-sm" id="snModalFindRecBtn">🍳 レシピタブで探す</button>
          <button type="button" class="btn btn-primary btn-sm" id="snModalSeedBtn">🧪 enLAB開発タネ化</button>
        </div>
      `,
      (b) => {
        b.querySelectorAll("[data-matrix-key]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const hitId = btn.getAttribute("data-matrix-hit");
            const mKey = btn.getAttribute("data-matrix-key");
            if (hitId) {
              const hit = (recipes || []).find((r) => r.id === hitId);
              if (hit) openRecipeDetailModal(hit, data);
            } else {
              const mDef = COOK_MATRIX_DEFS.find((x) => x.key === mKey);
              openPostRecipeModal(
                {
                  shunName: item.name,
                  cookMethodLabel: mDef?.label || "",
                  title: `${item.name}の${(mDef?.label || "").replace(/^[^\s]+\s/, "")}アレンジ`
                },
                data
              );
            }
          });
        });
        b.querySelectorAll("[data-shun-open-rec]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const hit = (recipes || []).find((r) => r.id === btn.getAttribute("data-shun-open-rec"));
            if (hit) openRecipeDetailModal(hit, data);
          });
        });
        b.querySelector("#snModalFindRecBtn")?.addEventListener("click", () => {
          SHELL.closeModal();
          mainSubTab = "recipe";
          recipeSubMode = "recipes";
          recipeCatFilter = "all";
          recipeSearchQ = shortName.slice(0, 10);
          renderSeason();
        });
        b.querySelector("#snModalSeedBtn")?.addEventListener("click", () => {
          SHELL.closeModal();
          openCreateSeedToEnlabModal(
            `${selectedMonth}月の旬「${item.name}」の規格外アップサイクル`,
            item.offspecTip || item.wastePart || item.desc || ""
          );
        });
      }
    );
  }

  function openSubmitSeasonPhotoModal(myArea) {
    openSafeModal(
      "📸 みんなの旬写真を応募（EXIF自動除去）",
      `
        <p class="muted-text" style="margin:0;font-size:12px;">畑の収穫や旬の食卓写真を応募できます。投票が多い写真は月バナー背景＆ホーム公式採用候補になります（EXIF位置情報は自動削除）。</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div>
            <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">対象月</label>
            <select id="spMonthSel" class="field-select">
              ${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${i + 1 === selectedMonth ? "selected" : ""}>${i + 1}月</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">エリア</label>
            <input id="spAreaIn" class="field-input" maxlength="30" value="${SEC.escapeHtml(myArea || "大阪府枚方市")}" />
          </div>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">写真タイトル</label>
          <input id="spTitleIn" class="field-input" maxlength="60" placeholder="例：朝採れの完熟みかん、今シーズン初収穫！" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">写真ファイル（任意）</label>
          <input id="spFileIn" class="field-input" type="file" accept="image/*" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="spSubmitBtn">📸 旬写真を応募する</button>
      `,
      (b) => {
        b.querySelector("#spSubmitBtn")?.addEventListener("click", async () => {
          const title = b.querySelector("#spTitleIn")?.value || "";
          if (!title.trim()) return SHELL.showToast("タイトルを入力してください");
          const file = b.querySelector("#spFileIn")?.files?.[0] || null;
          const mo = Number(b.querySelector("#spMonthSel")?.value || selectedMonth);
          const res = await STORE.submitSeasonPhoto({
            month: mo,
            area: b.querySelector("#spAreaIn")?.value || "",
            title,
            file
          });
          if (res.ok) {
            selectedMonth = mo;
            SHELL.closeModal();
            SHELL.showToast("📸 旬写真を応募しました！（EXIF除去済）");
            await renderSeason();
          } else {
            SHELL.showToast(res.error || "応募できませんでした");
          }
        });
      }
    );
  }
  // === PART 1 / 3 END（このすぐ下に Part 2 / 3 を貼り付け） ===

  // ---------------------------------------------------------
  // 5. ② レシピ・献立（1週間＆栄養 ｜ 親統合レシピ ｜ 🎯WANTED＆特定班 ｜ 自動合算買物）
  // ---------------------------------------------------------
  function cloneWeekMeals(weekMeals) {
    const cp = (m) => ({
      main: m?.main || "",
      side: m?.side || "",
      soup: m?.soup || "",
      staple: m?.staple || "",
      extras: [...(m?.extras || [])],
      quickMode: ["eatout", "light", "skip"].includes(m?.quickMode) ? m.quickMode : "",
      isLeftover: Boolean(m?.isLeftover)
    });
    return (weekMeals || []).map((d) => ({
      breakfast: cp(d?.breakfast),
      lunch: cp(d?.lunch),
      dinner: cp(d?.dinner)
    }));
  }

  const CANON_SEASONING_RULES = Object.freeze([
    [/塩麹|生塩麹/, "塩麹"],
    [/ポン酢|ゆずポン/, "ポン酢"],
    [/白だし/, "白だし"],
    [/めんつゆ/, "めんつゆ"],
    [/オイスター/, "オイスターソース"],
    [/コチュジャン|豆板醤/, "コチュジャン"],
    [/コンソメ|鶏ガラ|鶏がら/, "コンソメ"],
    [/カレー粉|カレールウ/, "カレー粉"],
    [/マヨネーズ/, "マヨネーズ"],
    [/ケチャップ/, "ケチャップ"],
    [/バター/, "バター"],
    [/オリーブ油|オリーブオイル/, "オリーブ油"],
    [/ごま油|純正ごま油/, "ごま油"],
    [/しょうゆ|醤油/, "醤油"],
    [/みりん|本みりん/, "みりん"],
    [/料理酒|清酒|^酒$/, "料理酒"],
    [/みそ|味噌/, "みそ"],
    [/砂糖|きび砂糖|ざらめ|ザラメ/, "砂糖"],
    [/純米酢|米酢|穀物酢|^酢$/, "酢"],
    [/米油|サラダ油|揚げ油|なたね油|^油$/, "油"],
    [/だしパック|和風だし|顆粒だし|かつおだし|昆布だし|^だし$/, "だし"],
    [/片栗粉/, "片栗粉"],
    [/米粉/, "米粉"],
    [/小麦粉|薄力粉/, "小麦粉"],
    [/いりごま|すりごま|白ごま|黒ごま|^ごま$/, "ごま"],
    [/はちみつ|蜂蜜/, "はちみつ"],
    [/塩|粗塩|天然塩/, "塩"]
  ]);

  function normalizeSeasoningCategory(rawName) {
    const s = String(rawName || "").replace(/[（(][^）)]*[）)]/g, "").trim();
    if (!s) return "";
    // 水・薬味野菜などボトル調味料でないものは欠品扱いしない
    if (/^(水|お湯|湯|おろし生姜|しょうが|生姜|おろしにんにく|にんにく|ゆず皮|黒胡椒|こしょう|胡椒|七味|一味)$/.test(s)) {
      return "";
    }
    for (const [re, canon] of CANON_SEASONING_RULES) {
      if (re.test(s)) return canon;
    }
    return s;
  }

  function getActivePantryMap(householdSettings) {
    const map = new Map();
    const items = Array.isArray(householdSettings?.pantryItems) ? householdSettings.pantryItems : [];
    items.forEach((it) => {
      if (it.status === "out") return;
      const c1 = normalizeSeasoningCategory(it.category);
      const c2 = normalizeSeasoningCategory(it.product);
      if (c1) map.set(c1, it);
      if (c2 && !map.has(c2)) map.set(c2, it);
    });
    return map;
  }

  function analyzeRecipePantryFit(rec, householdSettings) {
    const pantryMap = getActivePantryMap(householdSettings);
    const missing = [];
    const matched = [];
    (rec?.seasonings || []).forEach((sg) => {
      // 粉類・ごま等の汎用副材は調味料欠品ロックから除外（味の決め手調味料で判定）
      const canon = normalizeSeasoningCategory(sg?.name);
      if (!canon || /^(粉類|片栗粉|米粉|小麦粉|ごま)$/.test(canon)) return;
      if (pantryMap.has(canon)) {
        if (!matched.includes(canon)) matched.push(canon);
      } else {
        if (!missing.includes(canon)) missing.push(canon);
      }
    });
    return {
      allHave: missing.length === 0,
      missing,
      matched,
      pantryMap
    };
  }

  function computePantryUnlockSuggestions(allRecipes, householdSettings) {
    const unlockMap = new Map();
    (allRecipes || []).forEach((r) => {
      if (r.dishType === "staple") return;
      const fit = analyzeRecipePantryFit(r, householdSettings);
      if (fit.missing.length === 1) {
        const key = fit.missing[0];
        const cur = unlockMap.get(key) || { name: key, recipes: [] };
        cur.recipes.push(r);
        unlockMap.set(key, cur);
      }
    });
    return Array.from(unlockMap.values())
      .sort((a, b) => b.recipes.length - a.recipes.length)
      .slice(0, 2)
      .map((u) => ({
        name: u.name,
        count: u.recipes.length,
        sampleTitles: u.recipes.slice(0, 2).map((r) => r.title),
        prUrl: makePrUrl(`無添加 ${u.name}`, "")
      }));
  }

  function buildPantryUnlockBannerHtml(allRecipes, householdSettings) {
    const unlocks = computePantryUnlockSuggestions(allRecipes, householdSettings);
    if (!unlocks.length) return "";
    return `
      <section class="v41-unlock-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong style="font-size:12.5px;">🧂 わが家の調味料ストック連動：あと1本で広がるメニュー</strong>
          <button type="button" class="season-btn-sm" data-open-household-settings="pantry" style="min-height:25px;padding:2px 8px;">${UI_SVG.gear} ストック管理</button>
        </div>
        <div style="display:grid;gap:7px;">
          ${unlocks.map((u) => `
            <div class="v41-unlock-row">
              <div style="min-width:0;flex:1;">
                <div style="font-size:12.5px;font-weight:900;">
                  ＋「${SEC.escapeHtml(u.name)}」があれば、<span style="color:#7c2d12;text-decoration:underline;">あと${u.count}品</span>すぐ作れます！
                </div>
                <div class="muted-text" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  例：${SEC.escapeHtml(u.sampleTitles.join(" ／ "))}
                </div>
              </div>
              <div style="display:flex;gap:5px;align-items:center;flex-shrink:0;">
                <button type="button" class="season-btn-sm" data-v41-filter-unlock="${SEC.escapeHtml(u.name)}" style="min-height:27px;padding:3px 8px;">料理を見る</button>
                <button type="button" class="season-btn-sm" data-v41-add-pantry="${SEC.escapeHtml(u.name)}" style="min-height:27px;padding:3px 8px;">＋家にある</button>
                <a href="${SEC.escapeHtml(u.prUrl)}" target="_blank" rel="noopener noreferrer" class="v41-pr-btn">${UI_SVG.cart} 楽天PR</a>
              </div>
            </div>
          `).join("")}
        </div>
      </section>
    `;
  }

  function filterRecipeGroups(groups, familyProfile, fridgeItems, householdSettings) {
    const q = recipeSearchQ.trim().toLowerCase();
    const qNorm = q ? normalizeDishKey(q) : "";
    const out = [];

    (groups || []).forEach((g) => {
      const matchedVariants = g.variants
        .map((v) => ({
          ...v,
          allergenDetail: detectRecipeAllergensDetailed(v.recipe, familyProfile),
          allergenHits: detectRecipeAllergensDetailed(v.recipe, familyProfile).direct,
          fridgeMatch: matchFridgeForRecipe(v.recipe, fridgeItems),
          pantryFit: analyzeRecipePantryFit(v.recipe, householdSettings)
        }))
        .filter((v) => {
          const r = v.recipe;
          if (recipePantryOnly && !v.pantryFit.allHave) return false;
          if (recipeCatFilter !== "all") {
            if (recipeCatFilter === "branch") {
              if (!r.hasBranch && !r.baseGroupId) return false;
            } else if (r.dishType !== recipeCatFilter) {
              return false;
            }
          }
          if (recipeEquipFilter !== "all") {
            if (!v.equipTags.some((t) => t.id === recipeEquipFilter)) return false;
          }
          if (q) {
            const ingText = (r.ingredients || []).map((i) => i.name).join(" ");
            const seasText = (r.seasonings || []).map((s) => `${s.name} ${s.brandNote || ""}`).join(" ");
            const blob = `${g.parentTitle} ${r.title} ${r.variantLabel || ""} ${r.dishLabel || ""} ${ingText} ${seasText} ${r.author || ""}`.toLowerCase();
            const blobNorm = normalizeDishKey(blob);
            if (!blob.includes(q) && (!qNorm || !blobNorm.includes(qNorm))) return false;
          }
          return true;
        });

      if (matchedVariants.length) {
        const maxUrgent = Math.max(...matchedVariants.map((v) => v.fridgeMatch.urgentHits.length), 0);
        out.push({
          ...g,
          matchedVariants,
          maxUrgent,
          hasUnreported: matchedVariants.some((v) => v.stats.count === 0)
        });
      }
    });

    if (recipeSortMode === "pioneer") {
      out.sort((a, b) => a.totalReports - b.totalReports || b.bestScore - a.bestScore);
    } else if (recipeSortMode === "quick") {
      out.sort((a, b) => a.minTime - b.minTime || b.bestScore - a.bestScore);
    } else {
      out.sort((a, b) => b.maxUrgent - a.maxUrgent || b.bestScore - a.bestScore);
    }
    return out;
  }

  function playGentleChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.16 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.16);
        osc.stop(ctx.currentTime + i * 0.16 + 0.38);
      });
    } catch {}
    try {
      if (navigator.vibrate) navigator.vibrate([180, 90, 180]);
    } catch {}
  }

  function formatMmSs(totalSec) {
    const s = Math.max(0, Math.ceil(Number(totalSec || 0)));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function buildFtaTabHtml(data, allRecipes, familyProfile, toolbar) {
    // レシピ群から実在する主食材リストを動的抽出
    const ingCountMap = new Map();
    const coreDefaults = ["大根", "白菜", "鶏もも肉", "ぶり", "ほうれん草", "豚バラ", "鮭", "たら"];
    coreDefaults.forEach((nm) => ingCountMap.set(nm, 0));

    allRecipes.forEach((r) => {
      const ax = r.ftaAxes || (typeof STORE.inferFtaAxesFromRecipe === "function" ? STORE.inferFtaAxesFromRecipe(r) : null);
      const pName = ax?.primaryIngName || r.ingredients?.[0]?.name || "";
      if (pName && pName !== "その他") {
        ingCountMap.set(pName, (ingCountMap.get(pName) || 0) + 1);
      }
      (r.ingredients || []).forEach((ig) => {
        coreDefaults.forEach((cd) => {
          if (String(ig.name || "").includes(cd)) {
            ingCountMap.set(cd, (ingCountMap.get(cd) || 0) + 1);
          }
        });
      });
    });

    const ingList = Array.from(ingCountMap.entries())
      .filter(([, cnt]) => cnt > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);

    if (!ingList.some(([nm]) => nm === ftaSelectedIng) && ingList.length) {
      ftaSelectedIng = ingList[0][0];
    }

    // 選択中食材を含むレシピ群を抽出
    const matched = allRecipes.filter((r) => {
      const ax = r.ftaAxes || (typeof STORE.inferFtaAxesFromRecipe === "function" ? STORE.inferFtaAxesFromRecipe(r) : {});
      const ingBlob = `${ax.primaryIngName || ""} ${r.title || ""} ${(r.ingredients || []).map((i) => i.name).join(" ")}`;
      return ingBlob.includes(ftaSelectedIng);
    });

    // 加熱 → 形状 → 和洋中 で実在する枝だけを動的構築
    const treeMap = new Map();
    const presentHeats = new Set();
    matched.forEach((r) => {
      const ax = r.ftaAxes || (typeof STORE.inferFtaAxesFromRecipe === "function" ? STORE.inferFtaAxesFromRecipe(r) : { heat: "stir", shape: "bite", style: "any" });
      const heat = FTA_HEAT_META[ax.heat] ? ax.heat : "stir";
      const shape = FTA_SHAPE_META[ax.shape] ? ax.shape : "bite";
      const style = FTA_STYLE_META[ax.style] ? ax.style : "any";
      presentHeats.add(heat);

      if (!treeMap.has(heat)) treeMap.set(heat, new Map());
      const shapeMap = treeMap.get(heat);
      if (!shapeMap.has(shape)) shapeMap.set(shape, new Map());
      const styleMap = shapeMap.get(shape);
      if (!styleMap.has(style)) styleMap.set(style, []);
      styleMap.get(style).push(r);
    });

    const nutChips = [
      ["all",  "すべて"],
      ["calc", "🦴 成長期Ca"],
      ["iron", "🩸 鉄分"],
      ["vitD", "☀️ VitD"],
      ["vitC", "🍊 VitC"],
      ["p",    "💪 たんぱく"]
    ];

    const isNutHighlighted = (r) => {
      if (ftaNutFocus === "all") return false;
      if (ftaNutFocus === "p") return Number(r.p || 0) >= 20;
      return Number(r[ftaNutFocus] || 0) >= 25;
    };

    const getNutBadgeText = (r) => {
      if (ftaNutFocus === "calc") return `🦴 Ca ${Number(r.calc || 0)}%`;
      if (ftaNutFocus === "iron") return `🩸 鉄 ${Number(r.iron || 0)}%`;
      if (ftaNutFocus === "vitD") return `☀️ VitD ${Number(r.vitD || 0)}%`;
      if (ftaNutFocus === "vitC") return `🍊 VitC ${Number(r.vitC || 0)}%`;
      if (ftaNutFocus === "p") return `💪 P ${Number(r.p || 0)}g`;
      return `🔥 ${Number(r.kcal || 0)}kcal`;
    };

    const missingHeats = Object.keys(FTA_HEAT_META).filter((hk) => !presentHeats.has(hk)).slice(0, 2);
    const curDay = DAYS_JP[selectedDayIdx];
    const curMealLabel = (MEAL_DEFS.find((m) => m.key === selectedMealKey) || MEAL_DEFS[2]).label;

    return `
      ${toolbar}

      <section class="season-fta-wrap">
        <div class="season-fta-filter-bar">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
            <strong style="font-size:13.5px;">🌳 料理FTAツリー（食材→加熱→形状→和洋中 逆算抽出）</strong>
            <span class="season-badge is-green">実在する枝のみ表示</span>
          </div>
          <div class="season-chip-rail" style="padding-bottom:2px;">
            ${ingList
              .map(
                ([nm, cnt]) =>
                  `<button type="button" class="season-chip ${nm === ftaSelectedIng ? "active" : ""}" data-fta-ing="${SEC.escapeHtml(nm)}">🥬 ${SEC.escapeHtml(nm)} (${cnt})</button>`
              )
              .join("")}
          </div>
          <div class="season-chip-rail" style="padding-bottom:0;">
            <span class="muted-text" style="font-size:10.5px;font-weight:800;white-space:nowrap;">栄養逆算ハイライト：</span>
            ${nutChips
              .map(
                ([k, l]) =>
                  `<button type="button" class="season-chip is-sort ${ftaNutFocus === k ? "active" : ""}" data-fta-nut="${k}">${l}</button>`
              )
              .join("")}
          </div>
        </div>

        <div class="season-fta-tree">
          <div class="season-fta-root">🥬 食材：${SEC.escapeHtml(ftaSelectedIng)}（該当 ${matched.length}品）</div>

          <div class="season-fta-level">
            ${
              Array.from(treeMap.entries())
                .map(([heatKey, shapeMap]) => {
                  const hMeta = FTA_HEAT_META[heatKey] || FTA_HEAT_META.stir;
                  return `
                    <div class="season-fta-heat-node">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span class="season-fta-node-pill">${SEC.escapeHtml(hMeta.label)}</span>
                        <span class="muted-text" style="font-size:10.5px;font-weight:800;">🧪 ${SEC.escapeHtml(hMeta.sci)}</span>
                      </div>
                      <div class="season-fta-level">
                        ${Array.from(shapeMap.entries())
                          .map(
                            ([shapeKey, styleMap]) => `
                            <div style="display:flex;flex-direction:column;gap:5px;">
                              <span class="season-fta-shape-pill">${SEC.escapeHtml(FTA_SHAPE_META[shapeKey] || shapeKey)}</span>
                              <div class="season-fta-level">
                                ${Array.from(styleMap.entries())
                                  .map(
                                    ([styleKey, recs]) => `
                                    <div style="display:flex;flex-direction:column;gap:5px;">
                                      <span class="muted-text" style="font-size:11px;font-weight:900;">${SEC.escapeHtml(FTA_STYLE_META[styleKey] || styleKey)}</span>
                                      ${recs
                                        .map((r) => {
                                          const hi = isNutHighlighted(r);
                                          const al = detectRecipeAllergensDetailed(r, familyProfile);
                                          return `
                                            <div class="season-fta-leaf ${hi ? "is-highlight" : ""}">
                                              <div style="min-width:0;flex:1;cursor:pointer;" data-open-recipe="${SEC.escapeHtml(r.id)}">
                                                <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
                                                  <span class="season-dish-badge ${SEC.escapeHtml(r.dishType || "main")}">${SEC.escapeHtml(r.dishLabel || "主菜")}</span>
                                                  <span class="season-badge ${hi ? "is-orange" : ""}">${SEC.escapeHtml(getNutBadgeText(r))}</span>
                                                  ${al.direct.length ? `<span class="season-allergen-pill">⚠️ ${SEC.escapeHtml(al.direct.join("・"))}</span>` : ""}
                                                </div>
                                                <strong style="font-size:12.5px;display:block;margin-top:2px;">${SEC.escapeHtml(r.title)}</strong>
                                                <span class="muted-text" style="font-size:10.5px;">⏱ ${Number(r.timeMin || 15)}分 ・ 塩分${Number(r.saltG || 0)}g</span>
                                              </div>
                                              <div style="display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
                                                <button type="button" class="btn btn-primary btn-sm" style="padding:3px 8px;min-height:26px;font-size:10.5px;" data-fta-add-slot="${SEC.escapeHtml(r.id)}">＋ ${curDay}${curMealLabel}</button>
                                                <button type="button" class="btn btn-soft btn-sm" style="padding:2px 8px;min-height:24px;font-size:10px;" data-fta-seed="${SEC.escapeHtml(r.title)}::${SEC.escapeHtml(ftaSelectedIng + "×" + hMeta.label)}">🧪 タネ</button>
                                              </div>
                                            </div>
                                          `;
                                        })
                                        .join("")}
                                    </div>
                                  `
                                  )
                                  .join("")}
                              </div>
                            </div>
                          `
                          )
                          .join("")}
                      </div>
                    </div>
                  `;
                })
                .join("") || `<div class="muted-text" style="font-size:12px;">この食材のレシピはまだありません。下の未開拓ブランチから初代レシピを作れます！</div>`
            }

            ${missingHeats
              .map((hk) => {
                const hMeta = FTA_HEAT_META[hk];
                return `
                  <div class="season-fta-unexplored">
                    <span>🎯 未開拓ブランチ：<strong>${SEC.escapeHtml(ftaSelectedIng)} × ${SEC.escapeHtml(hMeta.label)}</strong>（レシピ0件）</span>
                    <div style="display:flex;gap:5px;">
                      <button type="button" class="btn btn-primary btn-sm" style="min-height:26px;padding:3px 9px;font-size:10.5px;" data-fta-open-post="${SEC.escapeHtml(ftaSelectedIng)}::${SEC.escapeHtml(hMeta.label)}">⚡ 初代を投稿</button>
                      <button type="button" class="btn btn-soft btn-sm" style="min-height:26px;padding:3px 9px;font-size:10.5px;" data-fta-seed="${SEC.escapeHtml(ftaSelectedIng + "×" + hMeta.label + "の新商品タネ")}::${SEC.escapeHtml("FTA未開拓ブランチからの着想（" + hMeta.sci + "）")}">🧪 enLABタネ化</button>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>

        <div class="season-notice-box">
          ※調理法ごとの栄養残存目安（八訂調理変化）を加味しています。未開拓ブランチからの投稿やenLABタネ化で図鑑と商品開発が同時に育ちます。
        </div>
      </section>
    `;
  }

  function buildRecipeTabHtml(data) {
    const allRecipes = data.recipes || [];
    const allReports = data.recipeReports || [];
    const wantedTopics = data.wantedTopics || [];
    const photoRequests = data.photoRequests || [];
    const sharedPlans = data.sharedPlans || [];
    const fridgeItems = data.fridgeItems || [];
    const familyProfile = getSafeFamilyProfile(data);
    const myTastePref = data.myTastePref || "normal";

    const weekMeals = Array.isArray(data.weeklyMenu) && data.weeklyMenu.length === 7
      ? data.weeklyMenu
      : buildPresetWeekMeals("immune");
    const weekGoal = data.weekGoal || "immune";
    const manualList = data.shoppingList || [];
    const boughtChecks = data.boughtChecks || {};
    const shopAgg = buildAggregatedShopping(weekMeals, allRecipes, familyProfile.servings, fridgeItems, myTastePref);

    const openAutoCnt = shopAgg.ingredients.filter((ig) => !ig.inFridge && !boughtChecks[`ing-${ig.name}-${ig.unit}`]).length;
    const openManualCnt = manualList.filter((m) => !m.done).length;
    const totalOpenShop = openAutoCnt + openManualCnt;
    const allGroups = groupRecipesByParent(allRecipes, allReports);
    const openReqCnt = photoRequests.filter((x) => x.status !== "approved").length;

    const toolbar = `
      <div class="season-toolbar">
        <div class="season-seg" role="tablist" aria-label="レシピ・献立切替">
          <button type="button" class="season-seg-btn ${recipeSubMode === "weekly" ? "active" : ""}" data-rc-sub="weekly">${UI_SVG.calendar} 買い出し・献立</button>
          <button type="button" class="season-seg-btn ${["recipes", "fta", "discover"].includes(recipeSubMode) ? "active" : ""}" data-rc-sub="recipes">${UI_SVG.book} レシピ図鑑</button>
          <button type="button" class="season-seg-btn ${recipeSubMode === "shopping" ? "active" : ""}" data-rc-sub="shopping">${UI_SVG.cart} 買物リスト</button>
        </div>
        ${
          recipeSubMode === "shopping"
            ? `<button type="button" class="season-action-btn" id="shCopyBtn">📋 コピー</button>`
            : recipeSubMode === "discover"
              ? `<button type="button" class="season-action-btn" id="rcPhotoThrowBtn">📸 写真ポイ投げ</button>`
              : recipeSubMode === "weekly"
                ? `<button type="button" class="season-action-btn" id="rcPostBtn">＋ レシピ追加</button>`
                : `<button type="button" class="season-action-btn" id="rcPostBtn">＋ 30秒投稿</button>`
        }
      </div>
    `;

    // 🌳 料理FTAツリー
    if (recipeSubMode === "fta") {
      return buildFtaTabHtml(data, allRecipes, familyProfile, toolbar);
    }

    if (recipeSubMode === "weekly") {
      return buildV4WeeklyScreenHtml(data, toolbar, totalOpenShop);
    }

    // ② レシピ図鑑（親レシピ統合・味こさ自動メーター・洗い物オートタグ・急ぎ在庫＆2段階アレルゲン）
    if (recipeSubMode === "recipes") {
      const visibleGroups = filterRecipeGroups(allGroups, familyProfile, fridgeItems, data.householdSettings);
      const pioneerCount = allRecipes.filter((r) => computeRecipeStats(r.id, allReports).count === 0).length;

      const cats = [
        ["all", "すべて"],
        ["main", "主菜"],
        ["side", "副菜"],
        ["soup", "汁物"],
        ["staple", "主食"],
        ["prep", "作り置き"],
        ["branch", "🔀 途中分岐"]
      ];
      const equips = [
        ["all", "器具すべて"],
        ["onepan", "🍳 フライパン1つ"],
        ["microwave", "⚡ レンチン完結"],
        ["noknife", "✂️ 包丁いらず"],
        ["nofire", "🥗 火を使わない"]
      ];

      return `
        ${toolbar}

        <div class="season-taste-pref-bar">
          <span style="font-size:11.5px;font-weight:900;">🎚️ マイ味覚（詳細・1週間塩分・買物へ連動）</span>
          <div class="season-taste-pills" role="tablist">
            <button type="button" class="season-taste-pill ${myTastePref === "thin" ? "active" : ""}" data-taste-pref="thin">🍃 薄め派</button>
            <button type="button" class="season-taste-pill ${myTastePref === "normal" ? "active" : ""}" data-taste-pref="normal">👌 標準</button>
            <button type="button" class="season-taste-pill ${myTastePref === "thick" ? "active" : ""}" data-taste-pref="thick">🍚 濃いめ派</button>
          </div>
        </div>

        <div style="display:flex;gap:6px;">
          <input id="rcSearchIn" class="field-input" type="search" value="${SEC.escapeHtml(recipeSearchQ)}" placeholder="料理名・食材・推し調味料で検索（例：からあげ、唐揚げ、塩麹）" />
          ${recipeSearchQ ? `<button type="button" class="btn btn-soft btn-sm" id="rcSearchClearBtn">✕</button>` : ""}
        </div>

        <div class="season-chip-rail" role="tablist" aria-label="レシピ分類">
          ${cats
            .map(([k, l]) => `<button type="button" class="season-chip ${recipeCatFilter === k ? "active" : ""}" data-rc-cat="${k}">${SEC.escapeHtml(l)}</button>`)
            .join("")}
        </div>

        <div class="season-chip-rail" role="tablist" aria-label="洗い物・調理器具オートフィルター">
          ${equips
            .map(([k, l]) => `<button type="button" class="season-chip ${recipeEquipFilter === k ? "active" : ""}" data-rc-equip="${k}">${SEC.escapeHtml(l)}</button>`)
            .join("")}
          <button type="button" class="season-chip is-sort ${recipeSortMode === "score" ? "active" : ""}" data-rc-sort="score">🏆 急ぎ×リピ順</button>
          <button type="button" class="season-chip is-sort ${recipeSortMode === "pioneer" ? "active" : ""}" data-rc-sort="pioneer">🌱 初レポ待ち</button>
          <button type="button" class="season-chip ${recipePantryOnly ? "active" : ""}" id="rcTogglePantryOnly">🧂 家の調味料OK</button>
          <button type="button" class="season-chip is-sort ${recipeSortMode === "quick" ? "active" : ""}" data-rc-sort="quick">⚡ 時短順</button>
        </div>

        ${buildPantryUnlockBannerHtml(allRecipes, data.householdSettings)}

        ${
          pioneerCount > 0 && recipeSortMode !== "pioneer"
            ? `
          <div class="season-pioneer-banner">
            <span>🌱 まだレポ0件の隠れた名レシピが <strong>${pioneerCount}品</strong> あります！（初レポで👑開拓者バッジ）</span>
            <button type="button" class="btn btn-soft btn-sm" data-rc-sort="pioneer" style="white-space:nowrap;">発掘する</button>
          </div>
        `
            : ""
        }

        ${
          visibleGroups.length
            ? visibleGroups
                .map((g) => {
                  const variants = g.matchedVariants;
                  const savedId = selectedVariantByGroup[g.parentKey];
                  const activeVar = variants.find((v) => v.recipe.id === savedId) || variants[0];
                  const r = activeVar.recipe;
                  const st = activeVar.stats;
                  const taste = getTasteLevelInfo(r.saltG);
                  const src = safeImgSrc(r.img);
                  const hasBr = Boolean(r.hasBranch || r.baseGroupId);
                  const isMulti = variants.length > 1;
                  const isPioneer = st.count === 0;
                  const urgentHits = activeVar.fridgeMatch?.urgentHits || [];
                  const alHits = activeVar.allergenHits || [];
                  const hiddenAlHits = activeVar.allergenDetail?.hidden || [];

                  return `
                    <article class="season-parent-card">
                      ${
                        isMulti
                          ? `
                        <div class="season-parent-head">
                          <strong style="font-size:13px;">🍽️ ${SEC.escapeHtml(g.parentTitle)}（${variants.length}アレンジ統合）</strong>
                          <span class="season-badge is-orange">👑 リピ率トップが代表表示</span>
                        </div>
                        <div class="season-variant-rail" role="tablist">
                          ${variants
                            .map((v, idx) => {
                              const lbl = v.recipe.variantLabel || (idx === 0 ? "👑 定番" : `アレンジ${idx + 1}`);
                              const isAct = v.recipe.id === r.id;
                              return `<button type="button" class="season-variant-chip ${isAct ? "active" : ""}" data-pick-variant="${SEC.escapeHtml(g.parentKey)}::${SEC.escapeHtml(v.recipe.id)}">${SEC.escapeHtml(lbl)}${v.stats.count ? ` (${v.stats.qualityScore})` : " 🌱"}</button>`;
                            })
                            .join("")}
                        </div>
                      `
                          : ""
                      }

                      <div class="season-rec-top" data-open-recipe="${SEC.escapeHtml(r.id)}">
                        ${src ? `<img class="season-rec-img" src="${SEC.escapeHtml(src)}" alt="" loading="lazy" />` : ""}
                        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap;">
                            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
                              <span class="season-dish-badge ${SEC.escapeHtml(r.dishType || "main")}">${SEC.escapeHtml(r.dishLabel || "主菜")}</span>
                              <span class="season-taste-tag ${taste.cls}">${taste.label}</span>
                              ${activeVar.pantryFit?.allHave ? `<span class="v41-pantry-ok">🧂家の調味料OK</span>` : activeVar.pantryFit?.missing?.length === 1 ? `<span class="v41-pantry-plus">＋${SEC.escapeHtml(activeVar.pantryFit.missing[0])}で可</span>` : ""}
                              ${urgentHits.length ? `<span class="season-urgent-badge">🔥 急ぎ消費：${SEC.escapeHtml(urgentHits.join("・"))}</span>` : ""}
                              ${alHits.length ? `<span class="season-allergen-pill">⚠️ ${SEC.escapeHtml(alHits.join("・"))}</span>` : ""}
                              ${hiddenAlHits.length ? `<span class="season-allergen-pill is-hidden">🔍 調味料由来:${SEC.escapeHtml(hiddenAlHits.join("・"))}</span>` : ""}
                              ${isPioneer ? `<span class="season-badge is-green">🌱 初レポ待ち</span>` : `<span class="season-score-pill">🔥 リピ${st.againRate}% (${st.count}件)</span>`}
                            </div>
                            <div style="display:flex;align-items:center;gap:5px;"><span class="muted-text" style="font-size:11px;">⏱ ${Number(r.timeMin || 15)}分</span><button type="button" class="v3-mini-act" data-v4-keep-rec="${SEC.escapeHtml(r.id)}">📌キープ</button></div>
                          </div>
                          <strong style="font-size:14px;line-height:1.35;">${SEC.escapeHtml(r.title)}</strong>
                          <div class="muted-text" style="font-size:11px;">
                            🔥 ${Number(r.kcal || 0)}kcal ・ 🧂 塩分${Number(r.saltG || 0)}g ・ ${SEC.escapeHtml(r.author || "EN•joy")}
                            ${st.tasteVoice ? ` ・ 👥 ${SEC.escapeHtml(st.tasteVoice)}` : ""}
                          </div>
                          ${
                            activeVar.equipTags.length
                              ? `<div class="season-auto-tags">${activeVar.equipTags.map((t) => `<span class="season-auto-chip">${SEC.escapeHtml(t.label)}</span>`).join("")}</div>`
                              : ""
                          }
                        </div>
                      </div>

                      ${
                        hasBr
                          ? `<div class="season-branch-banner" data-open-recipe="${SEC.escapeHtml(r.id)}"><span>🔀 ${SEC.escapeHtml(r.branchTitle || "途中分岐アレンジ対応")}</span><span>詳細・調理へ ➔</span></div>`
                          : ""
                      }
                    </article>
                  `;
                })
                .join("")
            : `<div class="home-empty-card"><p style="margin:0;font-weight:800;">条件に合うレシピが見つかりません</p><button type="button" class="btn btn-soft btn-sm" id="rcResetFilterBtn">条件をリセット</button></div>`
        }

        <div class="season-notice-box">
          ※冷蔵庫の「🔥急ぎ使い切り」食材に一致するレシピが自動で上位に浮上します。
        </div>
      `;
    }

    // ③ 発掘・特定班（🎯 2ヶ月先・旬レシピWANTED ＋ 📸 写真ポイ投げ × 🕵️ 特定班ボード）
    if (recipeSubMode === "discover") {
      const targetMo = wantedTopics[0]?.targetMonth || (((Number(data.currentMonth || 12) + 1) % 12) + 1);

      return `
        ${toolbar}

        <section class="season-wanted-wrap">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
            <strong style="font-size:14px;color:var(--accent);">🎯 ${targetMo}月の旬レシピ WANTED（2ヶ月先・先行発掘）</strong>
            <span class="season-badge is-orange">採用で本番月に公式デビュー</span>
          </div>
          <p class="muted-text" style="margin:0;font-size:11.5px;line-height:1.5;">
            2ヶ月前から先回りして発掘→みんなの味見レポで検証→本番月に「失敗しない公式レシピ」としてデビューします！
          </p>
          <div class="season-wanted-rail">
            ${wantedTopics
              .map((w) => {
                const src = safeImgSrc(w.img);
                return `
                  <div class="season-wanted-card">
                    <div class="season-wanted-top">
                      ${src ? `<img class="season-wanted-thumb" src="${SEC.escapeHtml(src)}" alt="" />` : ""}
                      <div style="min-width:0;">
                        <span class="season-badge is-orange" style="font-size:9.5px;">非出荷 ${Number(w.wastePct || 0)}%</span>
                        <div style="font-size:12px;font-weight:900;line-height:1.3;margin-top:2px;">${SEC.escapeHtml(w.theme)}</div>
                      </div>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" style="width:100%;" data-wanted-post="${SEC.escapeHtml(w.id)}::${SEC.escapeHtml(w.shunName)}::${SEC.escapeHtml(w.theme)}">⚡ 30秒ブロック応募</button>
                  </div>
                `;
              })
              .join("")}
          </div>
        </section>

        <div class="season-sec-head" style="margin-top:4px;">
          <span class="season-sec-title">🕵️ 写真ポイ投げ × レシピ特定班ボード</span>
          <span class="muted-text" style="font-size:11px;">写真主の承認まで非公開ロック</span>
        </div>

        ${
          photoRequests.length
            ? photoRequests
                .map((req) => {
                  const src = safeImgSrc(req.photoUrl);
                  const isApproved = req.status === "approved";
                  const drafts = Array.isArray(req.drafts) ? req.drafts : [];
                  return `
                    <article class="season-detective-card">
                      <div style="display:flex;gap:10px;align-items:flex-start;">
                        ${src ? `<img src="${SEC.escapeHtml(src)}" alt="" style="width:76px;height:76px;border-radius:12px;object-fit:cover;flex-shrink:0;" />` : ""}
                        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap;">
                            <span class="season-badge ${isApproved ? "is-green" : "is-purple"}">${isApproved ? "✅ 承認済・レシピ化完了" : `🕵️ 特定班募集中（案 ${drafts.length}件）`}</span>
                            <span class="muted-text" style="font-size:10.5px;">${SEC.escapeHtml(req.createdAt || "")}</span>
                          </div>
                          <strong style="font-size:13.5px;line-height:1.35;">${SEC.escapeHtml(req.title)}</strong>
                          <div class="muted-text" style="font-size:11.5px;line-height:1.45;">${SEC.escapeHtml(req.memo || "")}</div>
                          <div class="muted-text" style="font-size:10.5px;">📸 ${SEC.escapeHtml(req.author || "")}（${SEC.escapeHtml(req.area || "")}）</div>
                        </div>
                      </div>

                      ${
                        drafts.length
                          ? drafts
                              .map(
                                (dr) => `
                              <div class="season-detective-draft">
                                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                                  <strong>🕵️ ${SEC.escapeHtml(dr.author)} の特定案：「${SEC.escapeHtml(dr.title)}」</strong>
                                  <span class="muted-text" style="font-size:10.5px;">⏱ ${Number(dr.timeMin || 15)}分 ・ 塩分${Number(dr.saltG || 1.6)}g</span>
                                </div>
                                <div class="muted-text" style="font-size:11.5px;">
                                  材料：${(dr.ingredients || []).map((i) => `${i.name} ${i.qty}${i.unit}`).join(" / ") || "-"}
                                </div>
                                ${dr.note ? `<div>💡 ${SEC.escapeHtml(dr.note)}</div>` : ""}
                                ${
                                  !isApproved
                                    ? `<button type="button" class="btn btn-primary btn-sm" style="align-self:flex-end;" data-approve-draft="${SEC.escapeHtml(req.id)}::${SEC.escapeHtml(dr.id)}">👌 合ってる！ダブルクレジットで公開OK</button>`
                                    : ""
                                }
                              </div>
                            `
                              )
                              .join("")
                          : ""
                      }

                      ${
                        !isApproved
                          ? `<div style="display:flex;justify-content:flex-end;"><button type="button" class="btn btn-soft btn-sm" data-open-detective="${SEC.escapeHtml(req.id)}">🕵️ 特定班としてレシピ化する</button></div>`
                          : ""
                      }
                    </article>
                  `;
                })
                .join("")
            : `<div class="home-empty-card"><p style="margin:0;font-weight:800;">レシピ化待ちの写真はありません</p></div>`
        }

        <div class="season-notice-box">
          ※ご自身で調理した料理写真のみ投稿できます（EXIF自動除去）。特定班が書き起こしたレシピ案は、写真主が「公開OK」を押すまで外部公開されません。
        </div>
      `;
    }

    // ④ スーパー買物リスト（店内進捗バー・冷蔵庫在庫除外＆🔥急ぎ・単位統一・定番バー・購入済み自動折りたたみ）
    const areaShort = getAreaShort(data.myArea);
    const areaQ = encodeURIComponent(areaShort);

    const activeAisleMap = new Map();
    AISLE_ORDER.forEach((a) => activeAisleMap.set(a, []));
    const doneRows = [];
    const fridgeSkippedRows = [];

    shopAgg.ingredients.forEach((ig) => {
      const key = `ing-${ig.name}-${ig.unit}`;
      const row = {
        isManual: false,
        key,
        name: ig.name,
        amount: ig.displayAmount || `${ig.qty}${ig.unit}`,
        aisle: normalizeAisle(ig.aisle),
        done: Boolean(boughtChecks[key]),
        priority: ig.priority || "low",
        inFridge: ig.inFridge
      };
      if (row.inFridge) fridgeSkippedRows.push(row);
      else if (row.done) doneRows.push(row);
      else activeAisleMap.get(row.aisle).push(row);
    });

    manualList.forEach((m) => {
      const row = {
        isManual: true,
        id: m.id,
        name: m.name,
        amount: m.amount || "",
        aisle: normalizeAisle(m.aisle),
        done: Boolean(m.done),
        priority: "low",
        inFridge: false
      };
      if (row.done) doneRows.push(row);
      else activeAisleMap.get(row.aisle).push(row);
    });

    const totalBuyTarget = totalOpenShop + doneRows.length;
    const shopDonePct = totalBuyTarget > 0 ? Math.round((doneRows.length / totalBuyTarget) * 100) : 100;

    const renderBuyRow = (row) => {
      const urls = buildOpsAffUrls(row.priority === "high" ? `${row.name} 訳あり` : row.name);
      const toggleAttr = row.isManual
        ? `data-toggle-manual="${SEC.escapeHtml(row.id)}"`
        : `data-toggle-auto="${SEC.escapeHtml(row.key)}"`;
      return `
        <div class="season-buy-row ${row.done ? "is-done" : ""}">
          <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer;" ${toggleAttr}>
            <span>${row.done ? "✅" : "⬜"}</span>
            <strong class="buy-name" style="font-size:13px;">${SEC.escapeHtml(row.name)}</strong>
            ${row.amount ? `<span class="muted-text" style="font-size:11px;">${SEC.escapeHtml(row.amount)}</span>` : ""}
          </div>
          <div class="season-aff-btns">
            ${!row.done && !row.isManual ? `<button type="button" class="season-in-fridge-btn" data-move-fridge="${SEC.escapeHtml(row.name)}">🏠家にある</button>` : ""}
            <a class="season-aff-mini rakuten" href="${SEC.escapeHtml(urls.rakuten)}" target="_blank" rel="noopener noreferrer">楽天</a>
            <a class="season-aff-mini amazon" href="${SEC.escapeHtml(urls.amazon)}" target="_blank" rel="noopener noreferrer">Amazon</a>
            ${row.isManual ? `<button type="button" class="season-del-x" style="width:22px;height:22px;font-size:10px;" data-del-manual="${SEC.escapeHtml(row.id)}" aria-label="削除">✕</button>` : ""}
          </div>
        </div>
      `;
    };

    const aisleHtml = Array.from(activeAisleMap.entries())
      .filter(([, rows]) => rows.length > 0)
      .map(
        ([aisle, rows]) => `
        <section class="season-aisle-card">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <strong style="font-size:13px;color:var(--green);">🏷️ ${SEC.escapeHtml(aisle)}（あと ${rows.length}品）</strong>
          </div>
          ${rows.map(renderBuyRow).join("")}
        </section>
      `
      )
      .join("");

    const seasHtml = shopAgg.seasonings.length
      ? `
        <section class="season-aisle-card">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <strong style="font-size:13px;color:var(--ink);">🧂 調味料・ストック確認（${shopAgg.seasonings.length}品）</strong>
            <span class="muted-text" style="font-size:11px;">家にあればチェック</span>
          </div>
          ${shopAgg.seasonings
            .map((sg) => {
              const key = `seas-${sg.name}`;
              const done = Boolean(boughtChecks[key]);
              const urls = buildOpsAffUrls(sg.name);
              return `
                <div class="season-buy-row ${done ? "is-done" : ""}">
                  <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer;" data-toggle-auto="${SEC.escapeHtml(key)}">
                    <span>${done ? "✅" : "⬜"}</span>
                    <strong class="buy-name" style="font-size:12.5px;">${SEC.escapeHtml(sg.name)}</strong>
                    <span class="muted-text" style="font-size:11px;">(${sg.uses}品${!sg.isStructure && Math.abs((sg.scaledUses || sg.uses) - sg.uses) > 0.15 ? `・味覚補正 ${sg.scaledUses}回分目安` : "で使用"})</span>
                  </div>
                  <div class="season-aff-btns">
                    <a class="season-aff-mini rakuten" href="${SEC.escapeHtml(urls.rakuten)}" target="_blank" rel="noopener noreferrer">楽天</a>
                    <a class="season-aff-mini amazon" href="${SEC.escapeHtml(urls.amazon)}" target="_blank" rel="noopener noreferrer">Amazon</a>
                  </div>
                </div>
              `;
            })
            .join("")}
        </section>
      `
      : "";

    return `
      ${toolbar}

      <section class="season-shop-progress">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:12px;font-weight:900;">
          <span>🛒 ${familyProfile.servings}人前・${totalOpenShop === 0 ? "買い出し完了！🎉" : `残りあと ${totalOpenShop}品！`}</span>
          <span style="color:var(--accent);">${shopDonePct}% 完了</span>
        </div>
        <div class="season-shop-prog-track"><i style="width:${shopDonePct}%;"></i></div>
        <div class="muted-text" style="font-size:10.5px;">
          朝昼夜計${shopAgg.totalDishes}品から単位統一合算${shopAgg.skippedLeftoverMeals ? `（残り物流用${shopAgg.skippedLeftoverMeals}食は重複除外済）` : ""}
        </div>
      </section>

      <section class="season-fridge-box">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <strong style="font-size:12.5px;">🧊 冷蔵庫在庫＆🔥急ぎ使い切り（タップで急ぎ切替）</strong>
          <span class="muted-text" style="font-size:10.5px;">登録品は買物から自動除外</span>
        </div>
        <div class="season-fridge-chips">
          ${fridgeItems
            .map(
              (fr) => `
              <span class="season-fridge-chip ${fr.urgent ? "is-urgent" : ""}">
                <button type="button" class="season-fridge-btn" data-fr-toggle="${SEC.escapeHtml(fr.id)}">${fr.urgent ? "🔥急ぎ" : "📦在庫"} ${SEC.escapeHtml(fr.name)}</button>
                <button type="button" class="season-fridge-btn" data-fr-del="${SEC.escapeHtml(fr.id)}" aria-label="削除">✕</button>
              </span>
            `
            )
            .join("") || `<span class="muted-text" style="font-size:11px;">在庫登録なし（下の「🏠家にある」でも追加できます）</span>`}
        </div>
        <div class="season-shop-add-bar">
          <input id="frAddNameIn" class="field-input" maxlength="32" placeholder="家にある食材を登録（例：使いかけ白菜、豚こま）" />
          <button type="button" class="btn btn-soft btn-sm" id="frAddUrgentBtn" style="white-space:nowrap;">🔥 急ぎ登録</button>
        </div>
      </section>

      <section class="season-card" style="padding:11px 12px;">
        <div class="season-staple-bar">
          <span class="muted-text" style="font-size:10.5px;font-weight:800;white-space:nowrap;">⭐ 定番1タップ：</span>
          ${familyProfile.stapleItems
            .map((st) => `<button type="button" class="season-staple-chip" data-staple-add="${SEC.escapeHtml(st)}">＋ ${SEC.escapeHtml(st)}</button>`)
            .join("")}
        </div>
        <div class="season-shop-add-bar">
          <input id="shAddNameIn" class="field-input" maxlength="48" placeholder="メモ追加（例：キッチンペーパー、豆腐）" />
          <select id="shAddAisleSel" class="field-select" style="width:104px;">
            ${AISLE_ORDER.map((a) => `<option value="${SEC.escapeHtml(a)}">${SEC.escapeHtml(a)}</option>`).join("")}
          </select>
          <button type="button" class="btn btn-primary btn-sm" id="shAddBtn">追加</button>
        </div>
      </section>

      ${aisleHtml || `<div class="home-empty-card"><p style="margin:0;font-weight:800;">買うべき食材はすべて完了または在庫ありです！🎉</p></div>`}

      ${
        fridgeSkippedRows.length
          ? `
        <details class="season-done-drawer">
          <summary><span>🏠 家にあるため買物から除外済（${fridgeSkippedRows.length}品）</span><span>開く ▾</span></summary>
          <div class="season-done-drawer-body">
            ${fridgeSkippedRows.map((r) => `<div class="season-buy-row is-done"><span>📦 ${SEC.escapeHtml(r.name)} (${SEC.escapeHtml(r.amount)})</span><span class="muted-text" style="font-size:10.5px;">冷蔵庫在庫あり</span></div>`).join("")}
          </div>
        </details>
      `
          : ""
      }

      ${
        doneRows.length
          ? `
        <details class="season-done-drawer">
          <summary><span>✅ 購入済み（${doneRows.length}品・自動折りたたみ）</span><span>開く ▾</span></summary>
          <div class="season-done-drawer-body">
            ${doneRows.map(renderBuyRow).join("")}
            <button type="button" class="btn btn-soft btn-sm" id="shResetChecksBtn" style="align-self:flex-end;">チェックをすべて戻す</button>
          </div>
        </details>
      `
          : ""
      }

      ${seasHtml}

      <section class="season-flyer-bar">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <strong style="font-size:12.5px;">📍 近所のスーパー特売チラシ確認</strong>
          <span class="season-badge is-orange">${SEC.escapeHtml(areaShort)}</span>
        </div>
        <div class="season-flyer-links">
          <a class="season-flyer-btn" href="https://tokubai.co.jp/search?keyword=${areaQ}" target="_blank" rel="noopener noreferrer">📰 トクバイ ↗</a>
          <a class="season-flyer-btn" href="https://www.shufoo.net/pntweb/search/freeword/?freeword=${areaQ}" target="_blank" rel="noopener noreferrer">📰 Shufoo! ↗</a>
          <a class="season-flyer-btn" href="https://www.google.com/maps/search/${encodeURIComponent(areaShort + " スーパー")}" target="_blank" rel="noopener noreferrer">🗺️ 近所マップ ↗</a>
        </div>
      </section>

      <div class="season-notice-box">
        ※買い物リスト内の楽天・AmazonリンクはPR／アフィリエイトリンクを含みます（確定利益の一部は翌月のマルシェ送料無料枠・サーバー運営費へ還元されます）。
      </div>
    `;
  }

  function openLegacyDaySlotPickerModal(dayIdx, mealKey, slotKey, isExtraAdd, data) {
    const recipes = data.recipes || [];
    const familyProfile = getSafeFamilyProfile(data);
    const fridgeItems = data.fridgeItems || [];
    const weekMeals = cloneWeekMeals(data.weeklyMenu || buildPresetWeekMeals("immune"));
    const mealDef = MEAL_DEFS.find((m) => m.key === mealKey) || MEAL_DEFS[2];
    const mealObj = weekMeals[dayIdx][mealKey];
    const currentMain = recipes.find((r) => r.id === mealObj.main);
    const mealStyle = currentMain?.style || "any";
    const usedInDay = new Set(getDayRecipeIds(weekMeals[dayIdx]));

    const acceptTypes = isExtraAdd ? ["prep", "side"] : (SLOT_DEFS.find((s) => s.key === slotKey)?.accept || ["main"]);
    const slotLabel = isExtraAdd ? "もう1品（作り置き・小鉢）" : (SLOT_DEFS.find((s) => s.key === slotKey)?.label || "");
    const curRec = !isExtraAdd && mealObj[slotKey] ? recipes.find((r) => r.id === mealObj[slotKey]) : null;

    const candidates = recipes
      .filter((r) => acceptTypes.includes(r.dishType))
      .map((r) => {
        const fitsMeal = (r.mealFit || []).includes(mealKey);
        const fitsStyle = mealStyle === "any" || r.style === "any" || r.style === mealStyle;
        const alreadyUsed = usedInDay.has(r.id);
        const st = computeRecipeStats(r.id, data.recipeReports || []);
        const alHits = detectRecipeAllergens(r, familyProfile);
        const frMatch = matchFridgeForRecipe(r, fridgeItems);
        const score =
          (frMatch.urgentHits.length * 14) +
          (fitsMeal ? 10 : 0) +
          (fitsStyle ? 6 : 0) +
          (st.qualityScore / 20) -
          (alreadyUsed ? 4 : 0) -
          (alHits.length ? 40 : 0);
        return { r, fitsMeal, fitsStyle, alreadyUsed, st, alHits, frMatch, score };
      })
      .sort((a, b) => b.score - a.score);

    openSafeModal(
      `${DAYS_JP[dayIdx]}曜・${mealDef.label}の「${slotLabel}」を選ぶ`,
      `
        <p class="muted-text" style="margin:0;font-size:12px;">
          🔥急ぎ使い切り食材・時間帯・和洋相性を優先表示しています（アレルギー該当品は下位＆警告表示）。
        </p>
        ${
          curRec
            ? `<button type="button" class="btn btn-soft btn-full" id="spViewCurrentBtn">🍳 現在セット中「${SEC.escapeHtml(curRec.title)}」の詳細・クッキングへ</button>`
            : ""
        }
        ${
          !isExtraAdd
            ? `<button type="button" class="btn btn-soft btn-full" id="spClearSlotBtn" style="justify-content:space-between;"><span>なし（この枠をスキップ）</span><span>外す</span></button>`
            : ""
        }
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${candidates
            .map(({ r, fitsMeal, fitsStyle, alreadyUsed, st, alHits, frMatch }) => {
              const src = safeImgSrc(r.img);
              const taste = getTasteLevelInfo(r.saltG);
              return `
                <button type="button" class="season-slot-row" style="width:100%;text-align:left;${alHits.length ? "border-color:#EF4444;background:#FEF2F2;" : ""}" data-pick-rec="${SEC.escapeHtml(r.id)}">
                  ${src ? `<img class="season-slot-thumb" src="${SEC.escapeHtml(src)}" alt="" />` : ""}
                  <div class="season-slot-info">
                    <div class="season-slot-title">${SEC.escapeHtml(r.title)}</div>
                    <div class="season-slot-meta">${Number(r.kcal || 0)}kcal ・ 塩分${Number(r.saltG || 0)}g ・ P${Number(r.p || 0)}g</div>
                    <div style="display:flex;gap:4px;margin-top:3px;flex-wrap:wrap;">
                      <span class="season-taste-tag ${taste.cls}">${taste.label}</span>
                      ${frMatch.urgentHits.length ? `<span class="season-urgent-badge">🔥 急ぎ:${SEC.escapeHtml(frMatch.urgentHits.join("・"))}</span>` : ""}
                      ${alHits.length ? `<span class="season-allergen-pill">⚠️ ${SEC.escapeHtml(alHits.join("・"))}</span>` : ""}
                      ${fitsMeal && fitsStyle && !alHits.length ? `<span class="season-badge is-orange">相性◎</span>` : ""}
                      ${st.count > 0 ? `<span class="season-score-pill">リピ${st.againRate}%</span>` : ""}
                      ${alreadyUsed ? `<span class="season-badge">この日選択済</span>` : ""}
                    </div>
                  </div>
                  <span style="font-size:12px;font-weight:900;color:var(--accent);white-space:nowrap;">選ぶ</span>
                </button>
              `;
            })
            .join("")}
        </div>
      `,
      (b) => {
        b.querySelector("#spViewCurrentBtn")?.addEventListener("click", () => {
          if (curRec) openRecipeDetailModal(curRec, data);
        });
        b.querySelector("#spClearSlotBtn")?.addEventListener("click", async () => {
          weekMeals[dayIdx][mealKey][slotKey] = "";
          STORE.saveWeeklyMenu(weekMeals, data.weekGoal);
          SHELL.closeModal();
          SHELL.showToast(`${DAYS_JP[dayIdx]}曜・${mealDef.label}の${slotLabel}を外しました`);
          await renderSeason();
        });
        b.querySelectorAll("[data-pick-rec]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const rid = btn.getAttribute("data-pick-rec");
            weekMeals[dayIdx][mealKey].quickMode = "";
            if (isExtraAdd) {
              weekMeals[dayIdx][mealKey].extras.push(rid);
            } else {
              weekMeals[dayIdx][mealKey][slotKey] = rid;
            }
            STORE.saveWeeklyMenu(weekMeals, data.weekGoal);
            if (typeof STORE.recordLocalPreferenceSignal === "function") STORE.recordLocalPreferenceSignal(`rec:${rid}`, 0.4);
            SHELL.closeModal();
            SHELL.showToast("✨ 献立を更新しました（PFC・買物・ローカル好みへ自動反映）");
            await renderSeason();
          });
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 6. レシピ詳細（1タップ濃度変換・構造系固定・推し銘柄・🍳クッキング・⚡5秒レポ・🔀差分アレンジ）
  // ---------------------------------------------------------
  function buildRecipe4PhaseDiagramHtml(r, data, concMult, blocks, autoTags) {
    const hs = data?.householdSettings || {};
    const fit = analyzeRecipePantryFit(r, hs);
    const equipNames = Array.from(new Set([
      ...(Array.isArray(r.equipList) ? r.equipList : []),
      ...(autoTags || []).map((t) => t.label.replace(/^[^\s]+\s/, ""))
    ]));
    if (!equipNames.length) equipNames.push("フライパンまたは鍋", "ボウル");

    // 下ごしらえ行（構造化 prepTasks 優先、なければ blocks の下準備から抽出）
    const prepMap = new Map();
    if (Array.isArray(r.prepTasks) && r.prepTasks.length) {
      r.prepTasks.forEach((pt) => {
        if (!pt?.ingredient) return;
        const desc = [pt.cut, pt.size ? `(${pt.size})` : "", pt.action].filter(Boolean).join("・");
        if (desc) prepMap.set(pt.ingredient, desc);
      });
    } else {
      (blocks || []).filter((b) => b.type === "prep").forEach((b) => {
        const sp = extractPrepSpecFromText(b.text);
        if (sp) {
          (r.ingredients || []).forEach((ig) => {
            const short = String(ig.name || "").replace(/^(冬|春|夏|秋|新|寒|霜降り|ちぢみ|完熟)/, "");
            if (short && String(b.text || "").includes(short) && !prepMap.has(ig.name)) {
              prepMap.set(ig.name, sp.label);
            }
          });
        }
      });
    }

    const cookBlocks = (blocks || []).filter((b) => b.type !== "prep");
    const activeCookBlocks = cookBlocks.length ? cookBlocks : (blocks || []);

    return `
      <div class="v41-diagram-box">
        <div class="v41-phase-card">
          <div class="v41-phase-head"><span class="v41-phase-num">1</span><strong>器具・準備するもの</strong></div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${equipNames.map((eq) => `<span class="v3-mini-chip" style="font-size:11px;padding:3px 8px;">🍳 ${SEC.escapeHtml(eq)}</span>`).join("")}
          </div>
        </div>

        <div class="v41-phase-card">
          <div class="v41-phase-head">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="v41-phase-num">2</span>
              <strong>調味料を計る${Math.abs(concMult - 1) > 0.01 ? `（味覚補正 ×${concMult}）` : ""}</strong>
            </div>
            ${fit.allHave ? `<span class="v41-pantry-ok">🧂 家のストックでOK</span>` : ""}
          </div>
          ${(r.seasonings || []).length ? `
            <div style="display:grid;gap:5px;">
              ${r.seasonings.map((s) => {
                const isStruct = isStructureSeasoning(s);
                const dispQty = isStruct ? (s.qtyText || "") : scaleQtyText(s.qtyText || "", concMult);
                const canon = normalizeSeasoningCategory(s.name);
                const stockedItem = canon ? fit.pantryMap.get(canon) : null;
                const isMissing = canon && !/^(粉類|片栗粉|米粉|小麦粉|ごま)$/.test(canon) && !stockedItem;
                const myBrand = stockedItem?.product || "";
                return `
                  <div class="v41-seas-line">
                    <div style="min-width:0;flex:1;">
                      <strong>${SEC.escapeHtml(s.name)}</strong>
                      <span style="margin-left:6px;font-weight:900;color:#7c2d12;">${SEC.escapeHtml(dispQty)}</span>
                      ${isStruct && Math.abs(concMult - 1) > 0.01 ? `<span class="season-struct-tag">構造固定</span>` : ""}
                      ${s.brandNote ? `<span class="season-brand-pill">✨ 投稿者推し：${SEC.escapeHtml(s.brandNote)}</span>` : myBrand ? `<span class="muted-text" style="font-size:10.5px;margin-left:4px;">（わが家：${SEC.escapeHtml(myBrand)}）</span>` : ""}
                    </div>
                    ${isMissing ? `
                      <div style="display:flex;gap:4px;align-items:center;flex-shrink:0;">
                        <button type="button" class="v3-mini-act" data-v41-detail-addpantry="${SEC.escapeHtml(canon)}">＋家にある</button>
                        <a href="${SEC.escapeHtml(makePrUrl(`無添加 ${s.brandNote || s.name}`, ""))}" target="_blank" rel="noopener noreferrer" class="v41-pr-btn">楽天PR</a>
                      </div>
                    ` : `<span class="v41-have-dot">在庫◎</span>`}
                  </div>
                `;
              }).join("")}
            </div>
          ` : `<div class="muted-text" style="font-size:12px;">調味料なし（素材の塩味・旨みで調理）</div>`}
        </div>

        <div class="v41-phase-card">
          <div class="v41-phase-head"><span class="v41-phase-num">3</span><strong>材料を切る（下ごしらえ・1人前）</strong></div>
          <div style="display:grid;gap:5px;">
            ${(r.ingredients || []).map((i) => {
              const prepDesc = prepMap.get(i.name) || "";
              return `
                <div class="v41-ing-line">
                  <div style="min-width:0;flex:1;">
                    <strong>${SEC.escapeHtml(i.name)}</strong>
                    <span class="muted-text" style="margin-left:5px;font-weight:700;">${i.qty ?? ""}${SEC.escapeHtml(i.unit || "")}</span>
                    ${prepDesc ? `<span class="v41-cut-badge">🔪 ${SEC.escapeHtml(prepDesc)}</span>` : ""}
                  </div>
                  <button type="button" class="v3-mini-act" data-detail-keep-ing="${SEC.escapeHtml(i.name)}" title="この食材をキープ箱に保存">📌キープ</button>
                </div>
              `;
            }).join("") || "<div>-</div>"}
          </div>
        </div>

        <div class="v41-phase-card">
          <div class="v41-phase-head"><span class="v41-phase-num">4</span><strong>調理する（計${activeCookBlocks.length}ステップ）</strong></div>
          <div style="display:grid;gap:6px;">
            ${activeCookBlocks.map((bl, idx) => `
              <div class="v41-step-line ${bl.type === "branch" ? "is-branch" : ""}">
                <span class="v41-step-idx">${idx + 1}</span>
                <div style="flex:1;font-size:12.5px;line-height:1.5;">
                  ${bl.type === "branch" ? `<strong style="color:#6d28d9;">[途中分岐] </strong>` : ""}
                  ${SEC.escapeHtml(bl.text)}
                  ${bl.timerSec > 0 ? `<strong style="color:#7c2d12;margin-left:4px;">[⏱ ${formatMmSs(bl.timerSec)}]</strong>` : ""}
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }

  function openRecipeDetailModal(r, data, forcedMult = null) {
    if (!r) return;
    const recipes = data.recipes || [];
    const st = computeRecipeStats(r.id, data.recipeReports || []);
    const myTastePref = data.myTastePref || "normal";
    const baseTaste = getTasteLevelInfo(r.saltG);
    const autoTags = detectAutoEquipTags(r);
    const blocks = getRecipeBlocks(r);

    // マイ味覚に自動フィット（例：濃いめ派が薄味レシピを開いたら自動で1.25倍提案）
    let concMult = forcedMult;
    let autoFitNotice = "";
    if (concMult === null) {
      concMult = getEffectiveTasteMult(r, myTastePref);
      if (concMult > 1.01) autoFitNotice = "✨ あなたの「🍚濃いめ派」に合わせて味つけ調味料＋25%で表示中（1週間塩分・買物へ連動）";
      else if (concMult < 0.99) autoFitNotice = "✨ あなたの「🍃薄め派」に合わせて味つけ調味料−20%で表示中（1週間塩分・買物へ連動）";
    }

    const adjSalt = Math.round(Number(r.saltG || 0) * concMult * 10) / 10;
    const adjTaste = getTasteLevelInfo(adjSalt);
    const src = safeImgSrc(r.img);
    const pCal = Number(r.p || 0) * 4;
    const fCal = Number(r.f || 0) * 9;
    const cCal = Number(r.c || 0) * 4;
    const tot = pCal + fCal + cCal || 1;
    const pPct = Math.round((pCal / tot) * 100);
    const fPct = Math.round((fCal / tot) * 100);
    const cPct = Math.max(0, 100 - pPct - fPct);
    const linked = (r.arrangeLinks || []).map((id) => recipes.find((x) => x.id === id)).filter(Boolean);
    const curDay = DAYS_JP[selectedDayIdx];
    const curMealLabel = (MEAL_DEFS.find((m) => m.key === selectedMealKey) || MEAL_DEFS[2]).label;

    const blockTypeLabel = { prep: "🔪 下準備", cook: "🔥 調理", season: "🧂 味付け", branch: "🔀 途中分岐" };

    openSafeModal(
      `🍳 ${r.title}`,
      `
        ${src ? `
          <div style="position:relative;">
            <img src="${SEC.escapeHtml(src)}" alt="" style="width:100%;max-height:185px;object-fit:cover;border-radius:14px;display:block;border:1px solid var(--line);" />
            <span class="season-photo-official" style="background:rgba(15,23,42,0.78);">${r.photoType === "real" ? "📷 つくった実写" : "🖼️ 仕上がりイメージ"}</span>
          </div>
        ` : ""}

        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span class="season-taste-tag ${adjTaste.cls}">${adjTaste.label}（塩分${adjSalt}g）</span>
            ${st.count > 0 ? `<span class="season-score-pill">🔥 リピ${st.againRate}%・再現◎${st.perfectRate}% (${st.count}件)</span>` : `<span class="season-badge is-green">🌱 初レポ待ち</span>`}
          </div>
          <span class="muted-text" style="font-size:11px;">投稿：${SEC.escapeHtml(r.author || "EN•joy")}</span>
        </div>

        ${autoTags.length ? `<div class="season-auto-tags">${autoTags.map((t) => `<span class="season-auto-chip">${SEC.escapeHtml(t.label)}</span>`).join("")}</div>` : ""}

        ${st.myLastMemo ? `<div class="season-my-memo-banner">📝 前回の自分メモ：${SEC.escapeHtml(st.myLastMemo)}</div>` : ""}
        ${(() => {
          const det = detectRecipeAllergensDetailed(r, getSafeFamilyProfile(data));
          let out = "";
          if (det.direct.length) out += `<div class="season-allergen-warn">⚠️ 家族設定のNG/直接アレルゲンを含みます：${SEC.escapeHtml(det.direct.join("・"))}<br/><small>※自動判定は参考目安です。必ず原材料表示をご確認ください。</small></div>`;
          if (det.hidden.length) out += `<div class="season-allergen-caution">🔍 加工調味料由来のアレルゲン注意：${SEC.escapeHtml(det.hidden.join("・"))}（醤油・めんつゆ等）<br/><small>※グルテンフリー調味料等への置換え・原材料表示をご確認ください。</small></div>`;
          return out;
        })()}
        ${(() => { const fm = matchFridgeForRecipe(r, data.fridgeItems || []); return fm.urgentHits.length ? `<div class="season-leftover-banner"><span>🔥 冷蔵庫の急ぎ使い切り食材（${SEC.escapeHtml(fm.urgentHits.join("・"))}）を消費できます！</span></div>` : ""; })()}

        <div class="season-conc-bar">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <strong style="font-size:12px;color:var(--accent);">🎚️ 1タップ味の濃さ変換（粉・油・水は固定で失敗防止！）</strong>
          </div>
          ${autoFitNotice ? `<div style="font-size:11px;font-weight:800;color:#9A3412;">${SEC.escapeHtml(autoFitNotice)}</div>` : ""}
          <div class="season-conc-btns">
            <button type="button" class="season-conc-btn ${Math.abs(concMult - 0.8) < 0.05 ? "active" : ""}" data-conc-mult="0.8">🍃 薄め (0.8倍)</button>
            <button type="button" class="season-conc-btn ${Math.abs(concMult - 1.0) < 0.05 ? "active" : ""}" data-conc-mult="1.0">👌 標準 (元レシピ)</button>
            <button type="button" class="season-conc-btn ${Math.abs(concMult - 1.25) < 0.05 ? "active" : ""}" data-conc-mult="1.25">🍚 濃いめ (1.25倍)</button>
          </div>
        </div>

        <div class="card" style="padding:10px 12px;background:#FAF7F2;">
          <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:900;margin-bottom:5px;">
            <span>🔥 ${Number(r.kcal || 0)}kcal ／ 塩分${adjSalt}g ／ ⏱ ${Number(r.timeMin || 15)}分</span>
            <span>P:${Number(r.p || 0)}g / F:${Number(r.f || 0)}g / C:${Number(r.c || 0)}g</span>
          </div>
          <div class="season-pfc-bar">
            <div class="season-pfc-p" style="width:${pPct}%;"></div>
            <div class="season-pfc-f" style="width:${fPct}%;"></div>
            <div class="season-pfc-c" style="width:${cPct}%;"></div>
          </div>
          <div class="season-pfc-legend">
            <span style="color:#EA580C;">P ${pPct}%</span>
            <span style="color:#CA8A04;">F ${fPct}%</span>
            <span style="color:#2563EB;">C ${cPct}%</span>
          </div>
        </div>

        ${
          r.hasBranch || r.baseGroupId
            ? `
          <div class="season-offspec-box">
            <strong>🔀 ${SEC.escapeHtml(r.branchTitle || "途中分岐ポイント")}</strong>
            ${r.branchPoint ? `<div style="font-weight:900;">${SEC.escapeHtml(r.branchPoint)}</div>` : ""}
            ${linked
              .map(
                (lk) =>
                  `<button type="button" class="btn btn-soft btn-sm" style="align-self:flex-start;margin-top:4px;" data-open-lk="${SEC.escapeHtml(lk.id)}">分岐アレンジを見る：${SEC.escapeHtml(lk.title)} ➔</button>`
              )
              .join("")}
          </div>
        `
            : ""
        }

        ${buildRecipe4PhaseDiagramHtml(r, data, concMult, blocks, autoTags)}

        ${
          st.reports.length
            ? `
          <div class="season-rep-list">
            <strong style="font-size:12px;">👥 みんなの5秒つくったレポ（${st.reports.length}件）</strong>
            ${st.reports
              .slice(0, 3)
              .map((rep) => {
                const accTxt = rep.accuracy === "perfect" ? "👌レシピ通り完璧" : rep.accuracy === "thin" ? "🍃やや薄め" : "🍚やや濃いめ";
                const effTxt = rep.effort === "easy" ? "⚡ほんとにラク" : rep.effort === "hard" ? "少し手間" : "ちょうど良い";
                return `
                  <div class="season-rep-row">
                    <div style="display:flex;justify-content:space-between;font-size:10.5px;font-weight:800;">
                      <span>${accTxt} ・ ${effTxt}</span>
                      <span class="muted-text">${SEC.escapeHtml(rep.author || "")}</span>
                    </div>
                    ${rep.memo ? `<div style="margin-top:2px;">${SEC.escapeHtml(rep.memo)}</div>` : ""}
                  </div>
                `;
              })
              .join("")}
          </div>
        `
            : ""
        }

        <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:8px;">
          <button type="button" class="btn btn-primary btn-full" id="rcStartCookBtn">🍳 クッキングモード開始</button>
          <button type="button" class="btn btn-soft btn-full" id="rcQuickRepBtn">⚡ 5秒つくったレポ</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1.2fr;gap:8px;">
          <button type="button" class="btn btn-soft btn-sm" id="rcDetailKeepRecBtn">📌 キープ箱に保存</button>
          <button type="button" class="btn btn-primary btn-sm" id="rcDetailAddV4SetBtn">＋ 今回の買い出しセットへ追加</button>
        </div>
        <button type="button" class="btn btn-soft btn-sm" id="rcForkVariantBtn">🔀 差分アレンジ投稿 (10秒)</button>
      `,
      (b) => {
        b.querySelectorAll("[data-conc-mult]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const m = parseFloat(btn.getAttribute("data-conc-mult") || "1");
            openRecipeDetailModal(r, data, m);
          });
        });
        b.querySelectorAll("[data-open-lk]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const target = recipes.find((x) => x.id === btn.getAttribute("data-open-lk"));
            if (target) openRecipeDetailModal(target, data);
          });
        });
        b.querySelector("#rcStartCookBtn")?.addEventListener("click", () => {
          openCookingModeModal(r, data, concMult);
        });
        b.querySelector("#rcQuickRepBtn")?.addEventListener("click", () => {
          openRecipeReportModal(r, data);
        });
        b.querySelector("#rcForkVariantBtn")?.addEventListener("click", () => {
          openPostRecipeModal(
            {
              forkFrom: r,
              parentDishId: getRecipeParentKey(r),
              parentTitle: r.parentTitle || r.title
            },
            data
          );
        });
        b.querySelectorAll("[data-v41-detail-addpantry]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const cat = btn.getAttribute("data-v41-detail-addpantry") || "";
            if (!cat) return;
            const curHs = STORE.getHouseholdSettings ? STORE.getHouseholdSettings() : {};
            const nextP = [{ id: `p-${Date.now()}`, category: cat, product: "", volume: "", status: "ok", url: "" }, ...(curHs.pantryItems || [])];
            const saved = STORE.saveHouseholdSettings?.({ pantryItems: nextP });
            if (saved?.settings) data.householdSettings = saved.settings;
            SHELL.showToast(`🧂 「${cat}」をわが家の調味料ストックに追加しました！`);
            openRecipeDetailModal(r, data, concMult);
          });
        });
        b.querySelectorAll("[data-detail-keep-ing]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const rawNm = btn.getAttribute("data-detail-keep-ing") || "";
            const canon = normalizeMainIngredientName(rawNm) || rawNm;
            const res = STORE.toggleKeepItem?.({ kind: "ingredient", targetId: canon, name: canon, img: r.img || "", note: r.title.slice(0, 14) });
            SHELL.showToast(res?.kept ? `📌 食材「${canon}」をキープ箱に保存しました` : `「${canon}」をキープ箱から外しました`);
          });
        });
        b.querySelector("#rcDetailKeepRecBtn")?.addEventListener("click", () => {
          const res = STORE.toggleKeepItem?.({ kind: "recipe", targetId: r.id, name: r.title, img: r.img || "", note: `${r.timeMin || 15}分・${r.kcal || 0}kcal` });
          SHELL.showToast(res?.kept ? `📌 「${r.title.slice(0, 14)}」をキープ箱に保存しました` : "キープ箱から外しました");
        });
        b.querySelector("#rcDetailAddV4SetBtn")?.addEventListener("click", async () => {
          const curSet = STORE.getCurrentMealSet ? STORE.getCurrentMealSet() : { items: [] };
          const st = r.dishType === "soup" ? "soup" : r.dishType === "side" || r.dishType === "prep" ? "side" : "main";
          const nextItems = [...(curSet.items || []), { itemId: `msi-${Date.now()}`, recipeId: r.id, slotType: st, done: false, assignedDay: -1, reason: "図鑑から追加" }];
          STORE.saveCurrentMealSet?.({ ...curSet, items: nextItems });
          SHELL.closeModal();
          mainSubTab = "recipe";
          recipeSubMode = "weekly";
          v4BuilderOpen = false;
          v4HubMode = "current";
          v4CurrentPane = "set";
          SHELL.showToast(`「${r.title.slice(0, 14)}」を今回の買い出しセットへ追加しました！`);
          await renderSeason();
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 7. 🍳 クッキングモード（Wake Lock自動再取得・ズレないタイマー・途中分岐）
  // ---------------------------------------------------------
  function openCookingModeModal(r, data, concMult = 1.0) {
    const blocks = getRecipeBlocks(r);
    if (!blocks.length) {
      blocks.push({ type: "cook", label: "調理", text: "材料を合わせて仕上げる", timerSec: 0 });
    }
    let stepIdx = 0;
    let timerEndAt = 0;
    let timerRemaining = blocks[0]?.timerSec || 0;
    let timerRunning = false;
    let wakeStatus = "画面スリープ防止: 待機中";

    const requestWakeLockSafe = async (statusEl) => {
      try {
        if ("wakeLock" in navigator) {
          cookWakeLock = await navigator.wakeLock.request("screen");
          wakeStatus = "🔆 画面スリープ防止 ON";
          if (statusEl) statusEl.textContent = wakeStatus;
        } else {
          wakeStatus = "📱 標準モード";
          if (statusEl) statusEl.textContent = wakeStatus;
        }
      } catch {
        wakeStatus = "📱 省電力モード中";
        if (statusEl) statusEl.textContent = wakeStatus;
      }
    };

    const blockTypeLabel = { prep: "🔪 下準備", cook: "🔥 調理", season: "🧂 味付け", branch: "🔀 途中分岐ポイント！" };

    const renderStep = (bodyEl) => {
      if (cookTimerInterval) {
        clearInterval(cookTimerInterval);
        cookTimerInterval = null;
      }
      timerRunning = false;
      const bl = blocks[stepIdx];
      timerRemaining = Number(bl.timerSec || 0);
      const pct = Math.round(((stepIdx + 1) / blocks.length) * 100);
      const isLast = stepIdx === blocks.length - 1;

      const ingSummary = (r.ingredients || []).map((i) => `${i.name} ${i.qty ?? ""}${i.unit || ""}`).join(" ／ ");
      const seasSummary = (r.seasonings || [])
        .map((s) => `${s.name} ${isStructureSeasoning(s) ? (s.qtyText || "") : scaleQtyText(s.qtyText || "", concMult)}`)
        .join(" ／ ");

      bodyEl.innerHTML = `
        <div class="season-cook-stage" id="snCookStage">
          <div class="season-cook-head">
            <span>STEP ${stepIdx + 1} / ${blocks.length}</span>
            <span id="snWakeLabel" style="color:var(--green);">${SEC.escapeHtml(wakeStatus)}</span>
          </div>
          <div class="season-cook-progress"><i style="width:${pct}%;"></i></div>

          <div class="season-cook-card ${bl.type === "branch" ? "is-branch" : ""}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span class="season-block-tag is-${SEC.escapeHtml(bl.type || "cook")}">${blockTypeLabel[bl.type] || "調理"}</span>
              ${bl.label ? `<span class="muted-text" style="font-size:11.5px;font-weight:800;">${SEC.escapeHtml(bl.label)}</span>` : ""}
            </div>
            <div class="season-cook-step-text">${SEC.escapeHtml(bl.text)}</div>
            <div class="season-cook-sub-ing">
              ${ingSummary ? `<div><strong>材料：</strong>${SEC.escapeHtml(ingSummary)}</div>` : ""}
              ${seasSummary ? `<div><strong>調味${Math.abs(concMult - 1) > 0.01 ? `(×${concMult})` : ""}：</strong>${SEC.escapeHtml(seasSummary)}</div>` : ""}
            </div>
          </div>

          ${
            timerRemaining > 0
              ? `
            <div class="season-timer-panel">
              <div>
                <div style="font-size:10.5px;opacity:0.78;font-weight:800;">⏱ 工程連動タイマー（バックグラウンドズレ防止）</div>
                <div class="season-timer-clock" id="snTimerClock">${formatMmSs(timerRemaining)}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-primary btn-sm" id="snTimerToggleBtn">▶ 開始</button>
                <button type="button" class="btn btn-soft btn-sm" id="snTimerResetBtn">↺</button>
              </div>
            </div>
          `
              : ""
          }

          <div class="season-cook-footer">
            <button type="button" class="btn btn-soft btn-full" id="snCookPrevBtn" ${stepIdx === 0 ? "disabled" : ""}>← 前へ</button>
            <button type="button" class="btn btn-primary btn-full" id="snCookNextBtn">${isLast ? "🎉 完成！5秒レポへ" : "次のステップ →"}</button>
          </div>
        </div>
      `;

      const stageEl = bodyEl.querySelector("#snCookStage");
      const clockEl = bodyEl.querySelector("#snTimerClock");
      const toggleBtn = bodyEl.querySelector("#snTimerToggleBtn");
      const resetBtn = bodyEl.querySelector("#snTimerResetBtn");

      toggleBtn?.addEventListener("click", () => {
        if (!timerRunning) {
          if (timerRemaining <= 0) timerRemaining = Number(bl.timerSec || 0);
          timerEndAt = Date.now() + timerRemaining * 1000;
          timerRunning = true;
          toggleBtn.textContent = "⏸ 一時停止";
          cookTimerInterval = setInterval(() => {
            if (!document.body.contains(stageEl)) {
              cleanupCookingRuntime();
              return;
            }
            const left = (timerEndAt - Date.now()) / 1000;
            if (left <= 0) {
              timerRemaining = 0;
              timerRunning = false;
              clearInterval(cookTimerInterval);
              cookTimerInterval = null;
              if (clockEl) clockEl.textContent = "00:00";
              toggleBtn.textContent = "🔔 完了！";
              playGentleChime();
              SHELL.showToast(`⏱ 「${bl.label || "調理"}」のタイマーが終了しました！`);
            } else {
              timerRemaining = left;
              if (clockEl) clockEl.textContent = formatMmSs(left);
            }
          }, 250);
        } else {
          timerRunning = false;
          clearInterval(cookTimerInterval);
          cookTimerInterval = null;
          toggleBtn.textContent = "▶ 再開";
        }
      });

      resetBtn?.addEventListener("click", () => {
        timerRunning = false;
        if (cookTimerInterval) {
          clearInterval(cookTimerInterval);
          cookTimerInterval = null;
        }
        timerRemaining = Number(bl.timerSec || 0);
        if (clockEl) clockEl.textContent = formatMmSs(timerRemaining);
        if (toggleBtn) toggleBtn.textContent = "▶ 開始";
      });

      bodyEl.querySelector("#snCookPrevBtn")?.addEventListener("click", () => {
        if (stepIdx > 0) {
          stepIdx -= 1;
          renderStep(bodyEl);
        }
      });
      bodyEl.querySelector("#snCookNextBtn")?.addEventListener("click", () => {
        if (isLast) {
          cleanupCookingRuntime();
          openRecipeReportModal(r, data);
        } else {
          stepIdx += 1;
          renderStep(bodyEl);
        }
      });
    };

    openSafeModal(`🍳 クッキング：${r.title}`, `<div id="snCookHost"></div>`, (b) => {
      const host = b.querySelector("#snCookHost");
      renderStep(host);
      requestWakeLockSafe(b.querySelector("#snWakeLabel"));
      cookVisHandler = () => {
        if (document.visibilityState === "visible" && document.body.contains(host)) {
          requestWakeLockSafe(b.querySelector("#snWakeLabel"));
        }
      };
      document.addEventListener("visibilitychange", cookVisHandler);
    });
  }

  // ---------------------------------------------------------
  // 8. ⚡ 5秒つくったレポ（3タップ正確レビュー ＋ 自分用次回メモ）
  // ---------------------------------------------------------
  function openRecipeReportModal(r, data) {
    const prevCount = computeRecipeStats(r.id, data.recipeReports || []).count;
    const fridgeItems = data.fridgeItems || [];
    const frMatch = matchFridgeForRecipe(r, fridgeItems);
    const consumedNames = Array.from(new Set([...frMatch.urgentHits, ...frMatch.stockHits]));
    let accuracy = "perfect";
    let effort = "easy";
    let repeat = "again";

    openSafeModal(
      `⚡ 5秒つくったレポ：${r.title}`,
      `
        ${
          prevCount === 0
            ? `<div class="season-pioneer-banner"><span>👑 あなたが最初のレポ開拓者です！正確な評価がみんなの助けになります</span></div>`
            : `<p class="muted-text" style="margin:0;font-size:12px;">3タップで完了！評価は端末ローカルの好み学習（エイドLv）へも自動反映されます。</p>`
        }

        <div class="season-rep-group">
          <strong style="font-size:12px;">① 味の濃さ・再現度</strong>
          <div class="season-rep-opts">
            <button type="button" class="season-rep-opt active" data-rep-acc="perfect">👌 レシピ通り完璧</button>
            <button type="button" class="season-rep-opt" data-rep-acc="thin">🍃 少し薄め</button>
            <button type="button" class="season-rep-opt" data-rep-acc="thick">🍚 少し濃いめ</button>
          </div>
        </div>

        <div class="season-rep-group">
          <strong style="font-size:12px;">② 手間のリアル感</strong>
          <div class="season-rep-opts">
            <button type="button" class="season-rep-opt active" data-rep-eff="easy">⚡ ほんとにラク</button>
            <button type="button" class="season-rep-opt" data-rep-eff="normal">👍 ちょうど良い</button>
            <button type="button" class="season-rep-opt" data-rep-eff="hard">💦 ちょっと手間</button>
          </div>
        </div>

        <div class="season-rep-group">
          <strong style="font-size:12px;">③ リピート判定</strong>
          <div class="season-rep-opts">
            <button type="button" class="season-rep-opt active" data-rep-rpt="again">🔥 また作る！</button>
            <button type="button" class="season-rep-opt" data-rep-rpt="arrange">✨ アレンジして作る</button>
            <button type="button" class="season-rep-opt" data-rep-rpt="once">👌 1回でOK</button>
          </div>
        </div>

        ${
          consumedNames.length
            ? `
          <label class="season-leftover-banner" style="cursor:pointer;">
            <span><input type="checkbox" id="repConsumeFridgeChk" checked /> 🧊 使った冷蔵庫在庫（${SEC.escapeHtml(consumedNames.join("・"))}）を消費済みにする</span>
          </label>
        `
            : ""
        }

        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">自分用次回メモ・ひとこと（任意）</label>
          <input id="repMemoIn" class="field-input" maxlength="120" placeholder="例：うちは醤油＋小さじ1足すと丁度よかった！子どもが完食！" />
        </div>

        <button type="button" class="btn btn-primary btn-full" id="repSubmitBtn">⚡ つくったレポを送信する</button>
      `,
      (b) => {
        b.querySelectorAll("[data-rep-acc]").forEach((btn) => {
          btn.addEventListener("click", () => {
            accuracy = btn.getAttribute("data-rep-acc");
            b.querySelectorAll("[data-rep-acc]").forEach((x) => x.classList.toggle("active", x === btn));
          });
        });
        b.querySelectorAll("[data-rep-eff]").forEach((btn) => {
          btn.addEventListener("click", () => {
            effort = btn.getAttribute("data-rep-eff");
            b.querySelectorAll("[data-rep-eff]").forEach((x) => x.classList.toggle("active", x === btn));
          });
        });
        b.querySelectorAll("[data-rep-rpt]").forEach((btn) => {
          btn.addEventListener("click", () => {
            repeat = btn.getAttribute("data-rep-rpt");
            b.querySelectorAll("[data-rep-rpt]").forEach((x) => x.classList.toggle("active", x === btn));
          });
        });
        b.querySelector("#repSubmitBtn")?.addEventListener("click", async () => {
          const memo = b.querySelector("#repMemoIn")?.value || "";
          const res = STORE.submitRecipeReport({ recipeId: r.id, accuracy, effort, repeat, memo });
          if (res.ok) {
            // ローカル好み学習（バンディット重み更新）
            if (typeof STORE.recordLocalPreferenceSignal === "function") {
              const delta = repeat === "again" ? 0.9 : repeat === "arrange" ? 0.4 : -0.3;
              STORE.recordLocalPreferenceSignal(`rec:${r.id}`, delta);
              const ax = r.ftaAxes || (typeof STORE.inferFtaAxesFromRecipe === "function" ? STORE.inferFtaAxesFromRecipe(r) : {});
              if (ax.primaryIngName) STORE.recordLocalPreferenceSignal(`ing:${ax.primaryIngName}`, delta * 0.5);
              if (ax.heat) STORE.recordLocalPreferenceSignal(`heat:${ax.heat}`, delta * 0.4);
            }
            // 使った冷蔵庫在庫の自動消化
            let consumedMsg = "";
            if (consumedNames.length && b.querySelector("#repConsumeFridgeChk")?.checked) {
              const nextFr = fridgeItems.filter((fr) => !consumedNames.includes(fr.name));
              STORE.saveFridgeItems(nextFr);
              consumedMsg = `（冷蔵庫在庫 ${consumedNames.join("・")} を消化済）`;
            }
            SHELL.closeModal();
            SHELL.showToast(
              prevCount === 0
                ? `👑 初レポ開拓者バッジ獲得！${consumedMsg}`
                : `⚡ 5秒レポ保存＆ローカル学習を更新しました！${consumedMsg}`
            );
            await renderSeason();
          } else {
            SHELL.showToast(res.error || "送信できませんでした");
          }
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 9. 🧩 並び替え工程ブロック投稿（4骨組み型・1枠自動分解・安全加熱警告・突合Lint・類似重複ガード）
  // ---------------------------------------------------------
  function guessAisleByName(name) {
    const n = String(name || "");
    if (/肉|豚|鶏|牛|鮭|魚|ぶり|たら|牡蠣|じゃこ|ベーコン|ひき肉|ミンチ/.test(n)) return "肉・魚";
    if (/牛乳|チーズ|豆腐|豆乳|卵|ヨーグルト|油揚げ|バター/.test(n)) return "日配・乳製品";
    if (/しょうゆ|醤油|みそ|味噌|塩|砂糖|ザラメ|油|だし|胡椒|ポン酢|みりん|酒|酢|コチュジャン|めんつゆ|ごま/.test(n)) return "調味料";
    return "青果";
  }

  function parseIngredientsLines(rawText) {
    return String(rawText || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/[\s ]+/);
        const name = parts[0] || "";
        const num = parseFloat(parts[1]);
        const qty = isNaN(num) ? 1 : num;
        const unit = isNaN(num) ? (parts.slice(1).join("") || "適量") : (parts.slice(2).join("") || "個");
        return { name, qty, unit, aisle: guessAisleByName(name) };
      })
      .filter((x) => x.name);
  }

  function parseSeasoningsLines(rawText) {
    return String(rawText || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [mainPart, brandPart] = line.split(/｜|\|/);
        const parts = String(mainPart || "").trim().split(/[\s ]+/);
        const name = parts[0] || "";
        const qtyText = parts.slice(1).join(" ") || "適量";
        return {
          name,
          qtyText,
          role: STRUCTURE_SEASONING_RE.test(name) ? "structure" : "taste",
          brandNote: brandPart ? brandPart.trim() : ""
        };
      })
      .filter((x) => x.name);
  }

  function formatIngredientsToLines(arr) {
    return (arr || []).map((i) => `${i.name} ${i.qty ?? 1} ${i.unit || "個"}`).join("\n");
  }

  function formatSeasoningsToLines(arr) {
    return (arr || [])
      .map((s) => `${s.name} ${s.qtyText || "適量"}${s.brandNote ? `｜${s.brandNote}` : ""}`)
      .join("\n");
  }

  // メモ1枠ポン投げパーサー（LINEメモ感覚の1文 → 材料・調味料・工程ブロック・タイマーへ自動分解）
  function parseQuickMemoToRecipe(memoText) {
    const raw = String(memoText || "").trim();
    const tokens = raw.split(/[、,\n。]+/).map((s) => s.trim()).filter(Boolean);
    const ings = [];
    const seas = [];
    const blocks = [];

    const seasKw = /しょうゆ|醤油|みりん|酒|味噌|みそ|塩麹|ポン酢|めんつゆ|バター|ごま油|オリーブ油|コチュジャン|砂糖|ザラメ|酢|片栗粉|米粉|白だし|コンソメ|にんにく|生姜/;

    tokens.forEach((tk) => {
      const sec = extractSecFromText(tk);
      if (/切|ちぎ|おろし|塩もみ|霜降り|洗|薄切り|いちょう|ざく切り/.test(tk)) {
        blocks.push({ type: "prep", label: "下準備", text: tk, timerSec: 0 });
      } else if (/炒め|焼き|煮|蒸|揚げ|レンジ|チン|加熱|トースター|グリル|茹で/.test(tk)) {
        blocks.push({ type: "cook", label: "調理", text: tk, timerSec: sec || 300 });
      } else if (/絡め|味付け|和え|混ぜ|揉み|かける/.test(tk) || seasKw.test(tk)) {
        blocks.push({ type: "season", label: "味付け", text: tk, timerSec: sec });
      }

      // 定番食材・調味料の簡易抽出
      const mIng = tk.match(/(冬大根|大根|白菜|ほうれん草|ブロッコリー|れんこん|春菊|みかん|りんご|ゆず|ぶり|たら|牡蠣|鶏もも肉|鶏むね肉|鶏肉|豚バラ|豚こま|豚肉|長ねぎ|玉ねぎ|卵|豆腐)\s*(\d+(?:\.\d+)?(?:\/\d+)?)?\s*(本|玉|個|束|株|枚|切れ|g|ml)?/);
      if (mIng && !ings.some((x) => x.name === mIng[1])) {
        let qNum = 1;
        if (mIng[2]) {
          if (mIng[2].includes("/")) {
            const [a, b] = mIng[2].split("/").map(Number);
            qNum = b ? Math.round((a / b) * 100) / 100 : 1;
          } else {
            qNum = parseFloat(mIng[2]) || 1;
          }
        }
        ings.push({ name: mIng[1], qty: qNum, unit: mIng[3] || "適量", aisle: guessAisleByName(mIng[1]) });
      }

      const mSeas = tk.match(/(しょうゆ|醤油|本みりん|みりん|料理酒|酒|合わせみそ|味噌|みそ|塩麹|ポン酢|めんつゆ|バター|ごま油|オリーブ油|コチュジャン|砂糖|ザラメ|酢|片栗粉|米粉|白だし)\s*(大さじ?\d+(?:\.\d+)?|小さじ?\d+(?:\.\d+)?|大\d+(?:\.\d+)?|小\d+(?:\.\d+)?|\d+g)?/g);
      if (mSeas) {
        mSeas.forEach((seg) => {
          const sm = seg.match(/^([^\d大小]+)\s*(.*)$/);
          const sName = (sm?.[1] || seg).trim();
          const sQty = (sm?.[2] || "適量").trim().replace(/^大(\d)/, "大さじ$1").replace(/^小(\d)/, "小さじ$1");
          if (sName && !seas.some((x) => x.name === sName)) {
            seas.push({ name: sName, qtyText: sQty, role: STRUCTURE_SEASONING_RE.test(sName) ? "structure" : "taste", brandNote: "" });
          }
        });
      }
    });

    if (!blocks.length && raw) {
      blocks.push({ type: "cook", label: "調理", text: raw, timerSec: extractSecFromText(raw) });
    }
    return { ings, seas, blocks };
  }

  const V41_CUT_OPTIONS = Object.freeze([
    "切らない", "ひと口大", "いちょう切り", "半月切り", "ざく切り",
    "薄切り", "千切り", "乱切り", "みじん切り", "くし切り",
    "そぎ切り", "角切り", "小房に分ける", "すりおろし", "手でちぎる・ハサミ"
  ]);

  const V41_ACTION_OPTIONS = Object.freeze([
    "なし", "下茹で", "レンジ加熱", "塩麹・下味漬け",
    "霜降り・湯通し", "塩もみ・水切り", "アク抜き", "水気拭き"
  ]);

  const V41_UNIT_OPTIONS = Object.freeze([
    "g", "個", "本", "束", "玉", "株", "枚", "切れ", "パック", "丁", "ml", "適量"
  ]);

  const V41_EQUIP_OPTIONS = Object.freeze([
    "フライパン", "鍋", "電子レンジ", "ボウル",
    "ポリ袋（洗い物ゼロ）", "トースター", "包丁・まな板不要"
  ]);

  function runRecipeChecks(state, existingRecipes) {
    const ings = (state.ingRows || []).filter((r) => String(r.name || "").trim());
    const seas = (state.seasRows || []).filter((s) => String(s.name || "").trim());
    const cooks = (state.cookRows || []).filter((c) => String(c.text || "").trim());
    const cookBlob = cooks.map((c) => c.text).join(" ");

    const needHeatIngs = ings.filter((ig) => HEAT_CORE_ING_RE.test(ig.name)).map((i) => i.name);
    const hasHeatWord = /炒|焼|煮|蒸|揚|レンジ|600W|500W|チン|グリル|トースター|加熱|茹|沸/.test(cookBlob);
    let safetyWarn = "";
    if (needHeatIngs.length && cooks.length && !hasHeatWord) {
      safetyWarn = `食中毒予防チェック：「${needHeatIngs.join("・")}」は中心まで加熱が必要です。STEP 4に加熱工程を入れてください。`;
    }

    const listedBlob = [...ings.map((i) => i.name), ...seas.map((s) => s.name)].join(" ");
    const watchWords = ["しょうゆ", "醤油", "みりん", "塩麹", "ポン酢", "みそ", "バター", "ごま油", "片栗粉", "めんつゆ"];
    const missingInSeas = watchWords.filter((w) => cookBlob.includes(w) && !listedBlob.includes(w) && !listedBlob.includes(normalizeSeasoningCategory(w)));

    let similarHit = null;
    if (!state.parentDishId && String(state.title || "").trim()) {
      const normNew = normalizeDishKey(state.title);
      for (const ex of existingRecipes || []) {
        const normEx = normalizeDishKey(ex.parentTitle || ex.title);
        if (normNew.length >= 2 && (normEx === normNew || normEx.includes(normNew) || normNew.includes(normEx))) {
          similarHit = { recipe: ex, reason: "料理名が既存レシピと類似" };
          break;
        }
      }
    }
    return { safetyWarn, missingInSeas, similarHit };
  }

  function openPostRecipeModal(presetOpts, data) {
    const opts = presetOpts || {};
    const existingRecipes = data?.recipes || [];
    const hs = data?.householdSettings || (STORE.getHouseholdSettings ? STORE.getHouseholdSettings() : {});
    const pantryItems = Array.isArray(hs.pantryItems) ? hs.pantryItems : [];
    const stapleItems = Array.isArray(hs.weeklyStapleItems) ? hs.weeklyStapleItems : [];
    const fork = opts.forkFrom || null;
    const savedDraft = !fork && !opts.wantedId && !opts.shunName && STORE.getRecipePostDraft ? STORE.getRecipePostDraft() : null;

    // 既存レシピからのフォーク時は構造化行へ自動変換
    const buildInitialIngRows = () => {
      if (fork && Array.isArray(fork.ingredients) && fork.ingredients.length) {
        const ptMap = new Map((fork.prepTasks || []).map((p) => [p.ingredient, p]));
        return fork.ingredients.map((ig) => {
          const pt = ptMap.get(ig.name) || {};
          return {
            name: ig.name || "",
            qty: ig.qty ?? 1,
            unit: V41_UNIT_OPTIONS.includes(ig.unit) ? ig.unit : (ig.unit || "g"),
            cut: V41_CUT_OPTIONS.includes(pt.cut) ? pt.cut : "ひと口大",
            size: pt.size || "",
            action: V41_ACTION_OPTIONS.includes(pt.action) ? pt.action : "なし"
          };
        });
      }
      if (opts.shunName) {
        return [
          { name: opts.shunName, qty: 150, unit: "g", cut: "ひと口大", size: "", action: "なし" },
          { name: "鶏もも肉", qty: 150, unit: "g", cut: "ひと口大", size: "", action: "なし" }
        ];
      }
      return [
        { name: "冬大根", qty: 0.25, unit: "本", cut: "いちょう切り", size: "", action: "なし" },
        { name: "鶏もも肉", qty: 150, unit: "g", cut: "ひと口大", size: "", action: "なし" }
      ];
    };

    const buildInitialSeasRows = () => {
      if (fork && Array.isArray(fork.seasonings) && fork.seasonings.length) {
        return fork.seasonings.map((s) => ({
          name: s.name || "",
          qtyText: s.qtyText || "大さじ1",
          brandNote: s.brandNote || ""
        }));
      }
      const shoyu = pantryItems.find((p) => p.category.includes("醤油"));
      const mirin = pantryItems.find((p) => p.category.includes("みりん"));
      return [
        { name: "醤油", qtyText: "大さじ1", brandNote: shoyu?.product || "" },
        { name: "みりん", qtyText: "大さじ1", brandNote: mirin?.product || "" }
      ];
    };

    const buildInitialCookRows = () => {
      if (fork) {
        const cks = getRecipeBlocks(fork).filter((b) => b.type !== "prep");
        if (cks.length) return cks.map((b) => ({ type: b.type || "cook", text: b.text || "", timerMin: Math.round((Number(b.timerSec || 0) / 60) * 10) / 10 }));
      }
      return [
        { type: "cook", text: "フライパンに具材を入れ、中火で焼き色がつくまで炒める", timerMin: 5 },
        { type: "season", text: "計っておいた調味料を加え、全体に照りよく絡めて完成", timerMin: 1 }
      ];
    };

    let state = {
      quickMemo: "",
      title: fork ? `${fork.title}（マイアレンジ）` : (opts.title || ""),
      dishType: fork?.dishType || "main",
      style: fork?.style || "jp",
      timeMin: fork?.timeMin || 15,
      parentDishId: opts.parentDishId || (fork ? getRecipeParentKey(fork) : ""),
      parentTitle: opts.parentTitle || (fork ? (fork.parentTitle || fork.title) : ""),
      variantLabel: fork ? "わが家のアレンジ" : "",
      wantedId: opts.wantedId || "",
      photoUrl: "",
      attachBrandDefault: false,
      equipList: fork?.equipList?.length ? [...fork.equipList] : ["フライパン"],
      ingRows: buildInitialIngRows(),
      seasRows: buildInitialSeasRows(),
      cookRows: buildInitialCookRows()
    };

    const monthItems = (data?.seasonalItems || [])
      .filter((s) => Array.isArray(s.months) && s.months.includes(Number(data?.currentMonth || new Date().getMonth() + 1)))
      .slice(0, 8);
    const quickProteins = ["鶏もも肉", "鶏むね肉", "豚バラ", "豚こま", "ひき肉", "鮭", "豆腐", "卵"];
    const extraSeasonings = ["塩麹", "ポン酢", "白だし", "めんつゆ", "片栗粉", "バター", "コンソメ", "マヨネーズ", "コチュジャン", "白ごま"];
    const parentGroups = groupRecipesByParent(existingRecipes, data?.recipeReports || []);

    openSafeModal(
      fork
        ? `差分アレンジ投稿（親：${state.parentTitle}）`
        : opts.wantedId
          ? "WANTED応募：図解4フェーズ投稿"
          : "レシピを追加（調味料ストック＆下ごしらえ連動）",
      `<div id="v41PostHost"></div>`,
      (modalBody) => {
        const host = modalBody.querySelector("#v41PostHost");
        if (!host) return;

        const syncFromDom = () => {
          const qm = host.querySelector("#v41QuickMemo");
          const ti = host.querySelector("#v41Title");
          const vl = host.querySelector("#v41VarLabel");
          const ds = host.querySelector("#v41DishType");
          const st = host.querySelector("#v41Style");
          const tm = host.querySelector("#v41TimeMin");
          const bd = host.querySelector("#v41AttachBrandChk");
          if (qm) state.quickMemo = qm.value;
          if (ti) state.title = ti.value;
          if (vl) state.variantLabel = vl.value;
          if (ds) state.dishType = ds.value;
          if (st) state.style = st.value;
          if (tm) state.timeMin = Math.max(1, Number(tm.value || 15));
          if (bd) state.attachBrandDefault = bd.checked;

          host.querySelectorAll("[data-ing-row]").forEach((row) => {
            const idx = Number(row.getAttribute("data-ing-row"));
            if (!state.ingRows[idx]) return;
            state.ingRows[idx].name = row.querySelector(".ir-name")?.value || "";
            const qVal = parseFloat(row.querySelector(".ir-qty")?.value || "1");
            state.ingRows[idx].qty = isNaN(qVal) ? 1 : qVal;
            state.ingRows[idx].unit = row.querySelector(".ir-unit")?.value || "g";
            state.ingRows[idx].cut = row.querySelector(".ir-cut")?.value || "切らない";
            state.ingRows[idx].size = row.querySelector(".ir-size")?.value || "";
            state.ingRows[idx].action = row.querySelector(".ir-act")?.value || "なし";
          });

          host.querySelectorAll("[data-seas-row]").forEach((row) => {
            const idx = Number(row.getAttribute("data-seas-row"));
            if (!state.seasRows[idx]) return;
            state.seasRows[idx].name = row.querySelector(".sr-name")?.value || "";
            state.seasRows[idx].qtyText = row.querySelector(".sr-qty")?.value || "適量";
            state.seasRows[idx].brandNote = row.querySelector(".sr-brand")?.value || "";
          });

          host.querySelectorAll("[data-cook-row]").forEach((row) => {
            const idx = Number(row.getAttribute("data-cook-row"));
            if (!state.cookRows[idx]) return;
            state.cookRows[idx].text = row.querySelector(".cr-text")?.value || "";
            const mVal = parseFloat(row.querySelector(".cr-min")?.value || "0");
            state.cookRows[idx].timerMin = isNaN(mVal) ? 0 : Math.max(0, mVal);
          });
        };

        const buildPayloadPreview = () => {
          const ingredients = state.ingRows
            .filter((r) => String(r.name || "").trim())
            .map((r) => ({
              name: r.name.trim(),
              qty: Number(r.qty || 1),
              unit: r.unit || "適量",
              aisle: guessAisleByName(r.name)
            }));
          const prepTasks = state.ingRows
            .filter((r) => String(r.name || "").trim() && (r.cut !== "切らない" || r.action !== "なし" || String(r.size || "").trim()))
            .map((r) => ({
              ingredient: r.name.trim(),
              cut: r.cut === "切らない" ? "" : r.cut,
              size: String(r.size || "").trim(),
              action: r.action === "なし" ? "" : r.action
            }));
          const seasonings = state.seasRows
            .filter((s) => String(s.name || "").trim())
            .map((s) => ({
              name: s.name.trim(),
              qtyText: String(s.qtyText || "適量").trim(),
              role: STRUCTURE_SEASONING_RE.test(s.name) ? "structure" : "taste",
              brandNote: String(s.brandNote || "").trim()
            }));

          const blocks = [];
          if (prepTasks.length) {
            const prepSummary = prepTasks
              .map((pt) => `${pt.ingredient}：${[pt.cut, pt.size ? `(${pt.size})` : "", pt.action].filter(Boolean).join("・")}`)
              .join(" ／ ");
            blocks.push({ type: "prep", label: "材料を切る（下ごしらえ）", text: prepSummary, timerSec: 0 });
          }
          state.cookRows
            .filter((c) => String(c.text || "").trim())
            .forEach((c) => {
              blocks.push({
                type: c.type || "cook",
                label: c.type === "branch" ? "途中分岐" : c.type === "season" ? "味付け" : "調理",
                text: c.text.trim(),
                timerSec: Math.round(Number(c.timerMin || 0) * 60)
              });
            });

          const autoNut = typeof STORE.calculateRecipeNutrition === "function"
            ? STORE.calculateRecipeNutrition(ingredients, seasonings, blocks, state.dishType, state.title)
            : null;
          return { ingredients, prepTasks, seasonings, blocks, autoNut };
        };

        const renderForm = () => {
          const checks = runRecipeChecks(state, existingRecipes);
          const preview = buildPayloadPreview();
          const nut = preview.autoNut;
          const kcalDisp = nut && nut.kcal > 0 ? nut.kcal : 320;
          const saltDisp = nut && nut.matchedCount > 0 ? nut.saltG : 1.5;
          const pDisp = nut && nut.matchedCount > 0 ? nut.p : 18;
          const tasteInfo = getTasteLevelInfo(saltDisp);

          const liveNorm = normalizeDishKey(state.title);
          const parentHints = !state.parentDishId && liveNorm.length >= 2
            ? parentGroups.filter((g) => normalizeDishKey(g.parentTitle).includes(liveNorm) || liveNorm.includes(normalizeDishKey(g.parentTitle))).slice(0, 3)
            : [];

          host.innerHTML = `
            <div style="display:grid;gap:12px;">
              ${savedDraft ? `
                <div class="v4-resume-banner" style="padding:8px 10px;">
                  <span style="font-size:12px;font-weight:800;">⏸ 前回の一時保存データ（${SEC.escapeHtml(savedDraft.title || "無題")}）があります</span>
                  <div style="display:flex;gap:5px;">
                    <button type="button" class="season-btn-sm is-primary" id="v41LoadDraftBtn">復元する</button>
                    <button type="button" class="season-btn-sm" id="v41ClearDraftBtn">破棄</button>
                  </div>
                </div>
              ` : ""}

              ${state.parentDishId ? `
                <div class="season-dup-alert">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <strong>親レシピ「${SEC.escapeHtml(state.parentTitle)}」のアレンジとして投稿</strong>
                    <button type="button" class="season-btn-sm" id="v41UnlinkParentBtn">独立レシピにする</button>
                  </div>
                  <input id="v41VarLabel" class="v3-input-yl" maxlength="36" value="${SEC.escapeHtml(state.variantLabel)}" placeholder="アレンジ名（例：塩麹×ポリ袋、子ども甘口）" />
                </div>
              ` : ""}

              <!-- 任意：1行メモ自動分解ショートカット -->
              <details class="v41-memo-details">
                <summary>⚡ メモ1文から自動振り分け（音声入力・時短用）</summary>
                <div style="display:flex;gap:6px;margin-top:7px;">
                  <input id="v41QuickMemo" class="v3-input-yl" value="${SEC.escapeHtml(state.quickMemo)}" placeholder="例：大根1/4いちょう切り、鶏もも150g炒めて醤油大1みりん大1で5分煮る" />
                  <button type="button" class="btn btn-soft btn-sm" id="v41ParseMemoBtn" style="white-space:nowrap;">自動セット</button>
                </div>
              </details>

              <!-- 基本情報 ＆ 写真 -->
              <section class="v41-sec">
                <div style="display:grid;gap:8px;">
                  <div>
                    <label style="font-size:12px;font-weight:800;display:block;margin-bottom:3px;">料理名</label>
                    <input id="v41Title" class="v3-input-yl" style="font-size:14px;font-weight:800;" maxlength="70" value="${SEC.escapeHtml(state.title)}" placeholder="例：冬大根と鶏のこっくり照り煮" />
                    ${parentHints.length ? `
                      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
                        <span class="muted-text" style="font-size:10.5px;align-self:center;">親レシピへ統合：</span>
                        ${parentHints.map((g) => `<button type="button" class="season-chip" style="height:24px;font-size:10.5px;" data-v41-linkp="${SEC.escapeHtml(g.parentKey)}::${SEC.escapeHtml(g.parentTitle)}">🍽️ ${SEC.escapeHtml(g.parentTitle)}</button>`).join("")}
                      </div>
                    ` : ""}
                  </div>

                  ${checks.similarHit ? `
                    <div class="season-dup-alert">
                      <strong>類似レシピ「${SEC.escapeHtml(checks.similarHit.recipe.parentTitle || checks.similarHit.recipe.title)}」が見つかりました</strong>
                      <button type="button" class="season-btn-sm" id="v41AcceptDupBtn" style="width:fit-content;">親レシピの差分アレンジにまとめる</button>
                    </div>
                  ` : ""}

                  <div style="display:grid;grid-template-columns:1fr 1fr 86px;gap:6px;">
                    <div>
                      <label style="font-size:11px;font-weight:800;">区分</label>
                      <select id="v41DishType" class="v3-input-yl">
                        <option value="main" ${state.dishType === "main" ? "selected" : ""}>主菜</option>
                        <option value="side" ${state.dishType === "side" ? "selected" : ""}>副菜</option>
                        <option value="soup" ${state.dishType === "soup" ? "selected" : ""}>汁物</option>
                        <option value="prep" ${state.dishType === "prep" ? "selected" : ""}>作り置き</option>
                      </select>
                    </div>
                    <div>
                      <label style="font-size:11px;font-weight:800;">テイスト</label>
                      <select id="v41Style" class="v3-input-yl">
                        <option value="jp" ${state.style === "jp" ? "selected" : ""}>和食</option>
                        <option value="west" ${state.style === "west" ? "selected" : ""}>洋風</option>
                        <option value="any" ${state.style === "any" ? "selected" : ""}>中華・万能</option>
                      </select>
                    </div>
                    <div>
                      <label style="font-size:11px;font-weight:800;">合計時間(分)</label>
                      <input id="v41TimeMin" type="number" min="1" max="180" class="v3-input-yl" value="${state.timeMin}" />
                    </div>
                  </div>

                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <label style="font-size:11.5px;font-weight:800;">📷 完成写真（任意・自動でWebP軽量化＆位置情報除去）</label>
                    ${state.photoUrl ? `<span class="v41-pantry-ok">写真セット済 ✓</span>` : ""}
                  </div>
                  <input id="v41PhotoFile" type="file" accept="image/*" class="v3-input-yl" style="padding:4px;" />
                </div>
              </section>

              <!-- Phase 1：使う器具 -->
              <section class="v41-sec">
                <div class="v41-phase-head"><span class="v41-phase-num">1</span><strong>器具・お皿の準備（タップで選択）</strong></div>
                <div style="display:flex;gap:5px;flex-wrap:wrap;">
                  ${V41_EQUIP_OPTIONS.map((eq) => {
                    const on = state.equipList.includes(eq);
                    return `<button type="button" class="season-chip ${on ? "active" : ""}" style="height:28px;" data-v41-equip="${SEC.escapeHtml(eq)}">${on ? "✓ " : ""}${SEC.escapeHtml(eq)}</button>`;
                  }).join("")}
                </div>
              </section>

              <!-- Phase 2：材料 ＆ 下ごしらえ（切る・下処理直結） -->
              <section class="v41-sec">
                <div class="v41-phase-head">
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span class="v41-phase-num">2</span>
                    <strong>材料を切る・下ごしらえ（1人前）</strong>
                  </div>
                  <span class="muted-text" style="font-size:10.5px;">作るリストへ自動合算されます</span>
                </div>

                <div style="display:grid;gap:4px;">
                  <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                    <span class="muted-text" style="font-size:10.5px;font-weight:800;">定番・主材：</span>
                    ${[...stapleItems.filter((s) => s.enabled).map((s) => s.name.replace(/\(.*\)/, "")), ...quickProteins].slice(0, 10).map((nm) => `
                      <button type="button" class="v3-mini-act" data-v41-adding="${SEC.escapeHtml(nm)}">＋${SEC.escapeHtml(nm)}</button>
                    `).join("")}
                  </div>
                  ${monthItems.length ? `
                    <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                      <span class="muted-text" style="font-size:10.5px;font-weight:800;">今月の旬：</span>
                      ${monthItems.map((s) => `<button type="button" class="v3-mini-act" data-v41-adding="${SEC.escapeHtml(s.name)}">＋${SEC.escapeHtml(s.name)}</button>`).join("")}
                    </div>
                  ` : ""}
                </div>

                <div style="display:grid;gap:7px;">
                  ${state.ingRows.map((row, idx) => `
                    <div class="v41-edit-card" data-ing-row="${idx}">
                      <div style="display:grid;grid-template-columns:1fr 64px 74px 28px;gap:5px;align-items:center;">
                        <input type="text" class="v3-input-yl ir-name" value="${SEC.escapeHtml(row.name)}" placeholder="食材名（例:冬大根）" style="font-weight:800;" />
                        <input type="number" step="0.05" min="0" class="v3-input-yl ir-qty" value="${row.qty}" placeholder="量" />
                        <select class="v3-input-yl ir-unit">
                          ${V41_UNIT_OPTIONS.map((u) => `<option value="${SEC.escapeHtml(u)}" ${row.unit === u ? "selected" : ""}>${SEC.escapeHtml(u)}</option>`).join("")}
                        </select>
                        <button type="button" class="v3-icon-del" data-v41-deling="${idx}" title="削除">✕</button>
                      </div>
                      <div style="display:grid;grid-template-columns:1.2fr 78px 1.1fr;gap:5px;align-items:center;">
                        <select class="v3-input-yl ir-cut" title="切り方">
                          ${V41_CUT_OPTIONS.map((c) => `<option value="${SEC.escapeHtml(c)}" ${row.cut === c ? "selected" : ""}>🔪 ${SEC.escapeHtml(c)}</option>`).join("")}
                        </select>
                        <input type="text" class="v3-input-yl ir-size" value="${SEC.escapeHtml(row.size)}" placeholder="例:2cm厚" maxlength="12" />
                        <select class="v3-input-yl ir-act" title="下処理">
                          ${V41_ACTION_OPTIONS.map((a) => `<option value="${SEC.escapeHtml(a)}" ${row.action === a ? "selected" : ""}>下処理:${SEC.escapeHtml(a)}</option>`).join("")}
                        </select>
                      </div>
                    </div>
                  `).join("")}
                </div>
                <button type="button" class="season-btn-sm" id="v41AddEmptyIngBtn" style="justify-self:start;">${UI_SVG.plus} 材料行を追加</button>
              </section>

              <!-- Phase 3：わが家の調味料ストックから選ぶ＆計る -->
              <section class="v41-sec">
                <div class="v41-phase-head">
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span class="v41-phase-num">3</span>
                    <strong>調味料を計る（わが家のストックから1タップ）</strong>
                  </div>
                  <label style="font-size:10.5px;font-weight:800;display:flex;align-items:center;gap:4px;cursor:pointer;">
                    <input type="checkbox" id="v41AttachBrandChk" ${state.attachBrandDefault ? "checked" : ""} /> 登録銘柄も載せる
                  </label>
                </div>

                <div class="v41-pantry-picker">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span style="font-size:11px;font-weight:900;color:#3d5245;">🧂 わが家の調味料ストック（タップで追加）</span>
                    <button type="button" class="v3-mini-act" id="v41JumpPantrySetBtn">${UI_SVG.gear} ストック編集</button>
                  </div>
                  <div style="display:flex;gap:5px;flex-wrap:wrap;">
                    ${pantryItems.map((pi, pIdx) => {
                      const added = state.seasRows.some((s) => normalizeSeasoningCategory(s.name) === normalizeSeasoningCategory(pi.category));
                      return `
                        <button type="button" class="season-chip ${added ? "active" : ""}" style="height:28px;font-size:11px;" data-v41-pick-pantry="${pIdx}">
                          ${added ? "✓ " : "＋ "}${SEC.escapeHtml(pi.category)}${pi.product ? `（${SEC.escapeHtml(pi.product.slice(0, 8))}）` : ""}
                        </button>
                      `;
                    }).join("")}
                  </div>
                  <div style="display:flex;gap:4px;flex-wrap:wrap;padding-top:3px;border-top:1px dashed #e2ddd3;">
                    <span class="muted-text" style="font-size:10px;font-weight:800;align-self:center;">黄金比セット：</span>
                    ${GOLDEN_SEASONINGS.map((g) => `<button type="button" class="v3-mini-act" data-v41-golden="${g.id}">✨${SEC.escapeHtml(g.label)}</button>`).join("")}
                  </div>
                  <div style="display:flex;gap:4px;flex-wrap:wrap;">
                    <span class="muted-text" style="font-size:10px;font-weight:800;align-self:center;">その他：</span>
                    ${extraSeasonings.map((es) => `<button type="button" class="v3-mini-act" data-v41-addseas="${SEC.escapeHtml(es)}">＋${SEC.escapeHtml(es)}</button>`).join("")}
                  </div>
                </div>

                <div style="display:grid;gap:6px;">
                  ${state.seasRows.map((sr, idx) => `
                    <div class="v41-edit-card" data-seas-row="${idx}">
                      <div style="display:grid;grid-template-columns:1fr 1fr 28px;gap:5px;align-items:center;">
                        <input type="text" class="v3-input-yl sr-name" value="${SEC.escapeHtml(sr.name)}" placeholder="調味料名" style="font-weight:800;" />
                        <input type="text" class="v3-input-yl sr-qty" value="${SEC.escapeHtml(sr.qtyText)}" placeholder="分量（例:大さじ1）" />
                        <button type="button" class="v3-icon-del" data-v41-delseas="${idx}" title="削除">✕</button>
                      </div>
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:5px;flex-wrap:wrap;">
                        <div style="display:flex;gap:3px;flex-wrap:wrap;">
                          ${["小さじ1", "大さじ1", "大さじ1.5", "大さじ2", "少々"].map((q) => `
                            <button type="button" class="v3-mini-act ${sr.qtyText === q ? "is-fav" : ""}" style="height:22px;font-size:9.5px;" data-v41-setq="${idx}::${q}">${q.replace("小さじ", "小").replace("大さじ", "大")}</button>
                          `).join("")}
                        </div>
                        <input type="text" class="v3-input-yl sr-brand" value="${SEC.escapeHtml(sr.brandNote)}" placeholder="任意：推し銘柄メモ" style="width:140px;font-size:11px;padding:3px 6px;" />
                      </div>
                    </div>
                  `).join("")}
                </div>
                <button type="button" class="season-btn-sm" id="v41AddEmptySeasBtn" style="justify-self:start;">${UI_SVG.plus} 調味料行を追加</button>
              </section>

              <!-- Phase 4：調理する（火入れ・和える・タイマー） -->
              <section class="v41-sec">
                <div class="v41-phase-head">
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span class="v41-phase-num">4</span>
                    <strong>調理する（加熱・仕上げ・タイマー）</strong>
                  </div>
                  <span class="muted-text" style="font-size:10.5px;">切る・計る以外の工程だけ</span>
                </div>

                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  ${COOK_PRESETS.slice(0, 6).map((cp, ci) => `<button type="button" class="v3-mini-act" data-v41-cookpre="${ci}">＋${SEC.escapeHtml(cp.label)}</button>`).join("")}
                  <button type="button" class="v3-mini-act" id="v41AddMixSeasStepBtn">＋合わせた調味料を絡める</button>
                  <button type="button" class="v3-mini-act" id="v41AddBranchStepBtn">＋🔀途中分岐</button>
                </div>

                <div style="display:grid;gap:7px;">
                  ${state.cookRows.map((cr, idx) => `
                    <div class="v41-edit-card" data-cook-row="${idx}">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                        <span style="font-size:11.5px;font-weight:900;color:${cr.type === "branch" ? "#6d28d9" : "#3d5245"};">
                          STEP ${idx + 1}${cr.type === "branch" ? "（🔀 途中分岐）" : ""}
                        </span>
                        <div style="display:flex;align-items:center;gap:4px;">
                          <span class="muted-text" style="font-size:10.5px;">⏱タイマー(分)</span>
                          <input type="number" step="0.5" min="0" max="120" class="v3-input-yl cr-min" value="${cr.timerMin}" style="width:58px;padding:3px 6px;" />
                          <button type="button" class="season-block-mini-btn" data-v41-ckup="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
                          <button type="button" class="season-block-mini-btn" data-v41-ckdn="${idx}" ${idx === state.cookRows.length - 1 ? "disabled" : ""}>↓</button>
                          <button type="button" class="v3-icon-del" style="width:24px;height:24px;" data-v41-ckdel="${idx}">✕</button>
                        </div>
                      </div>
                      <input type="text" class="v3-input-yl cr-text" value="${SEC.escapeHtml(cr.text)}" placeholder="加熱や仕上げの動きを入力" />
                    </div>
                  `).join("")}
                </div>
                <button type="button" class="season-btn-sm" id="v41AddEmptyCookBtn" style="justify-self:start;">${UI_SVG.plus} 調理ステップを追加</button>
              </section>

              <!-- 八訂リアルタイム栄養計算 ＆ 抜け漏れチェック -->
              <section class="v41-nut-preview">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="font-size:12.5px;">📊 八訂リアルタイム栄養計算（1人前）</strong>
                  <span class="season-taste-tag ${tasteInfo.cls}">${tasteInfo.label}</span>
                </div>
                <div style="font-size:12.5px;font-weight:800;">
                  約 <strong>${kcalDisp}</strong> kcal ／ たんぱく質 <strong>${pDisp}</strong>g ／ 食塩相当量 <strong>${saltDisp}</strong>g
                </div>
                <div class="muted-text" style="font-size:11px;">
                  下ごしらえ構造化：${preview.prepTasks.length}件（作るリストへ自動連携）
                </div>
              </section>

              ${checks.safetyWarn ? `<div class="season-safety-alert">${SEC.escapeHtml(checks.safetyWarn)}</div>` : ""}
              ${checks.missingInSeas.length ? `
                <div class="season-lint-alert">
                  <div>手順文にある「<strong>${SEC.escapeHtml(checks.missingInSeas.join("・"))}</strong>」がSTEP 3（調味料）に未登録です。</div>
                  <button type="button" class="season-btn-sm" id="v41FixMissingSeasBtn" style="width:fit-content;">＋ ワンタップでSTEP 3へ追加</button>
                </div>
              ` : ""}

              <div style="display:grid;grid-template-columns:1fr 1.8fr;gap:8px;">
                <button type="button" class="btn btn-soft" id="v41SaveDraftBtn">💾 一時保存</button>
                <button type="button" class="btn btn-primary" id="v41SubmitRecipeBtn">🍳 レシピを公開・登録する</button>
              </div>
            </div>
          `;

          // --- イベント結線 ---
          host.querySelector("#v41LoadDraftBtn")?.addEventListener("click", () => {
            if (savedDraft) state = { ...state, ...savedDraft };
            renderForm();
          });
          host.querySelector("#v41ClearDraftBtn")?.addEventListener("click", () => {
            STORE.clearRecipePostDraft?.();
            SHELL.showToast("一時保存を破棄しました");
            openPostRecipeModal(presetOpts, data);
          });

          host.querySelector("#v41Title")?.addEventListener("change", () => { syncFromDom(); renderForm(); });
          host.querySelectorAll(".ir-name, .ir-qty, .ir-unit, .ir-cut, .ir-act, .sr-name, .sr-qty").forEach((el) => {
            el.addEventListener("change", () => { syncFromDom(); renderForm(); });
          });

          host.querySelector("#v41PhotoFile")?.addEventListener("change", async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            syncFromDom();
            try {
              const { blob } = await SEC.convertImageToSafeWebP(file);
              const dataUrl = await new Promise((resolve) => {
                const fr = new FileReader();
                fr.onload = () => resolve(String(fr.result || ""));
                fr.onerror = () => resolve("");
                fr.readAsDataURL(blob);
              });
              if (dataUrl) {
                state.photoUrl = dataUrl;
                SHELL.showToast("📷 写真を軽量WebP化＆EXIF除去でセットしました");
                renderForm();
              }
            } catch {
              SHELL.showToast("画像の読み込みに失敗しました");
            }
          });

          host.querySelector("#v41ParseMemoBtn")?.addEventListener("click", () => {
            syncFromDom();
            if (!state.quickMemo.trim()) return SHELL.showToast("メモを入力してください");
            const parsed = parseQuickMemoToRecipe(state.quickMemo);
            if (parsed.ings.length) {
              state.ingRows = parsed.ings.map((ig) => ({
                name: ig.name, qty: ig.qty || 1, unit: V41_UNIT_OPTIONS.includes(ig.unit) ? ig.unit : "適量",
                cut: "ひと口大", size: "", action: "なし"
              }));
            }
            if (parsed.seas.length) {
              state.seasRows = parsed.seas.map((sg) => {
                const hitP = pantryItems.find((p) => normalizeSeasoningCategory(p.category) === normalizeSeasoningCategory(sg.name));
                return { name: sg.name, qtyText: sg.qtyText || "大さじ1", brandNote: state.attachBrandDefault ? (hitP?.product || "") : "" };
              });
            }
            const cookBlks = parsed.blocks.filter((b) => b.type !== "prep");
            if (cookBlks.length) {
              state.cookRows = cookBlks.map((b) => ({ type: b.type || "cook", text: b.text, timerMin: Math.round((Number(b.timerSec || 0) / 60) * 10) / 10 }));
            }
            if (!state.title.trim()) state.title = state.quickMemo.slice(0, 22);
            SHELL.showToast("⚡ メモから4フェーズへ自動振り分けしました！");
            renderForm();
          });

          host.querySelector("#v41UnlinkParentBtn")?.addEventListener("click", () => {
            syncFromDom(); state.parentDishId = ""; state.parentTitle = ""; renderForm();
          });
          host.querySelectorAll("[data-v41-linkp]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const [pk, pt] = String(btn.getAttribute("data-v41-linkp") || "").split("::");
              state.parentDishId = pk; state.parentTitle = pt;
              if (!state.variantLabel) state.variantLabel = "わが家のアレンジ";
              renderForm();
            });
          });
          host.querySelector("#v41AcceptDupBtn")?.addEventListener("click", () => {
            syncFromDom();
            if (checks.similarHit?.recipe) {
              const ex = checks.similarHit.recipe;
              state.parentDishId = getRecipeParentKey(ex);
              state.parentTitle = ex.parentTitle || ex.title;
              if (!state.variantLabel) state.variantLabel = "わが家のアレンジ";
              renderForm();
            }
          });

          // Phase 1 器具
          host.querySelectorAll("[data-v41-equip]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const eq = btn.getAttribute("data-v41-equip") || "";
              if (state.equipList.includes(eq)) state.equipList = state.equipList.filter((x) => x !== eq);
              else state.equipList.push(eq);
              renderForm();
            });
          });

          // Phase 2 材料＆下ごしらえ
          host.querySelectorAll("[data-v41-adding]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const nm = btn.getAttribute("data-v41-adding") || "";
              if (!nm) return;
              const isMeat = /肉|鶏|豚|牛|ひき肉/.test(nm);
              const isNoCut = /卵|納豆|牛乳|ヨーグルト/.test(nm);
              state.ingRows.push({
                name: nm,
                qty: isMeat ? 150 : 1,
                unit: isMeat ? "g" : /卵/.test(nm) ? "個" : /納豆/.test(nm) ? "パック" : /豆腐/.test(nm) ? "丁" : "適量",
                cut: isNoCut ? "切らない" : "ひと口大",
                size: "",
                action: "なし"
              });
              renderForm();
            });
          });
          host.querySelector("#v41AddEmptyIngBtn")?.addEventListener("click", () => {
            syncFromDom();
            state.ingRows.push({ name: "", qty: 100, unit: "g", cut: "ひと口大", size: "", action: "なし" });
            renderForm();
          });
          host.querySelectorAll("[data-v41-deling]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              state.ingRows.splice(Number(btn.getAttribute("data-v41-deling")), 1);
              renderForm();
            });
          });

          // Phase 3 調味料ストック選択
          host.querySelector("#v41JumpPantrySetBtn")?.addEventListener("click", () => {
            syncFromDom();
            STORE.saveRecipePostDraft?.(state);
            SHELL.closeModal();
            openHouseholdSettingsModal(data, "pantry");
            SHELL.showToast("入力内容は一時保存しました。調味料ストック編集後に再開できます");
          });
          host.querySelectorAll("[data-v41-pick-pantry]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const pi = pantryItems[Number(btn.getAttribute("data-v41-pick-pantry"))];
              if (!pi) return;
              const canon = normalizeSeasoningCategory(pi.category);
              const exIdx = state.seasRows.findIndex((s) => normalizeSeasoningCategory(s.name) === canon);
              if (exIdx >= 0) {
                state.seasRows.splice(exIdx, 1);
              } else {
                state.seasRows.push({
                  name: pi.category,
                  qtyText: /塩|だし/.test(pi.category) ? "小さじ1" : "大さじ1",
                  brandNote: state.attachBrandDefault ? (pi.product || "") : ""
                });
              }
              renderForm();
            });
          });
          host.querySelectorAll("[data-v41-golden]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const g = GOLDEN_SEASONINGS.find((x) => x.id === btn.getAttribute("data-v41-golden"));
              if (!g) return;
              g.items.forEach((it) => {
                const canon = normalizeSeasoningCategory(it.name);
                if (!state.seasRows.some((s) => normalizeSeasoningCategory(s.name) === canon)) {
                  const hitP = pantryItems.find((p) => normalizeSeasoningCategory(p.category) === canon);
                  state.seasRows.push({ name: it.name, qtyText: it.qtyText, brandNote: state.attachBrandDefault ? (hitP?.product || "") : "" });
                }
              });
              if (!state.cookRows.some((c) => c.text.includes(g.label))) {
                state.cookRows.push({ type: "season", text: g.text, timerMin: 1 });
              }
              SHELL.showToast(`✨ 黄金比「${g.label}」をセットしました`);
              renderForm();
            });
          });
          host.querySelectorAll("[data-v41-addseas]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const nm = btn.getAttribute("data-v41-addseas") || "";
              if (nm && !state.seasRows.some((s) => s.name === nm)) {
                state.seasRows.push({ name: nm, qtyText: "大さじ1", brandNote: "" });
                renderForm();
              }
            });
          });
          host.querySelectorAll("[data-v41-setq]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const [iStr, qTxt] = String(btn.getAttribute("data-v41-setq") || "").split("::");
              const idx = Number(iStr);
              if (state.seasRows[idx]) {
                state.seasRows[idx].qtyText = qTxt;
                renderForm();
              }
            });
          });
          host.querySelector("#v41AddEmptySeasBtn")?.addEventListener("click", () => {
            syncFromDom();
            state.seasRows.push({ name: "", qtyText: "大さじ1", brandNote: "" });
            renderForm();
          });
          host.querySelectorAll("[data-v41-delseas]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              state.seasRows.splice(Number(btn.getAttribute("data-v41-delseas")), 1);
              renderForm();
            });
          });

          // Phase 4 調理する
          host.querySelectorAll("[data-v41-cookpre]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const cp = COOK_PRESETS[Number(btn.getAttribute("data-v41-cookpre"))];
              if (cp) {
                state.cookRows.push({ type: "cook", text: cp.text, timerMin: Math.round((cp.sec / 60) * 10) / 10 });
                renderForm();
              }
            });
          });
          host.querySelector("#v41AddMixSeasStepBtn")?.addEventListener("click", () => {
            syncFromDom();
            const names = state.seasRows.map((s) => s.name).filter(Boolean).slice(0, 3).join("・");
            state.cookRows.push({ type: "season", text: `計っておいた調味料${names ? `（${names}）` : ""}を加えて全体に絡める`, timerMin: 1 });
            renderForm();
          });
          host.querySelector("#v41AddBranchStepBtn")?.addEventListener("click", () => {
            syncFromDom();
            state.cookRows.push({ type: "branch", text: "【途中分岐】ここで子ども用を取り分け、大人用に薬味・辛味を足す", timerMin: 0 });
            renderForm();
          });
          host.querySelector("#v41AddEmptyCookBtn")?.addEventListener("click", () => {
            syncFromDom();
            state.cookRows.push({ type: "cook", text: "", timerMin: 3 });
            renderForm();
          });
          host.querySelectorAll("[data-v41-ckup]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const i = Number(btn.getAttribute("data-v41-ckup"));
              if (i > 0) { const t = state.cookRows[i - 1]; state.cookRows[i - 1] = state.cookRows[i]; state.cookRows[i] = t; renderForm(); }
            });
          });
          host.querySelectorAll("[data-v41-ckdn]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              const i = Number(btn.getAttribute("data-v41-ckdn"));
              if (i < state.cookRows.length - 1) { const t = state.cookRows[i + 1]; state.cookRows[i + 1] = state.cookRows[i]; state.cookRows[i] = t; renderForm(); }
            });
          });
          host.querySelectorAll("[data-v41-ckdel]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncFromDom();
              state.cookRows.splice(Number(btn.getAttribute("data-v41-ckdel")), 1);
              renderForm();
            });
          });

          host.querySelector("#v41FixMissingSeasBtn")?.addEventListener("click", () => {
            syncFromDom();
            checks.missingInSeas.forEach((w) => {
              const canon = normalizeSeasoningCategory(w) || w;
              if (!state.seasRows.some((s) => normalizeSeasoningCategory(s.name) === canon)) {
                const hitP = pantryItems.find((p) => normalizeSeasoningCategory(p.category) === canon);
                state.seasRows.push({ name: canon, qtyText: "大さじ1", brandNote: state.attachBrandDefault ? (hitP?.product || "") : "" });
              }
            });
            renderForm();
          });

          // 一時保存 ＆ 公開登録
          host.querySelector("#v41SaveDraftBtn")?.addEventListener("click", () => {
            syncFromDom();
            STORE.saveRecipePostDraft?.(state);
            SHELL.closeModal();
            SHELL.showToast("💾 レシピ下書きを一時保存しました（次回『＋レシピ追加』から再開できます）");
          });

          host.querySelector("#v41SubmitRecipeBtn")?.addEventListener("click", async () => {
            syncFromDom();
            if (!state.title.trim()) return SHELL.showToast("料理名を入力してください");
            const pv = buildPayloadPreview();
            if (!pv.ingredients.length) return SHELL.showToast("STEP 2に材料を1つ以上入力してください");

            const branchBlk = pv.blocks.find((b) => b.type === "branch");
            const useAuto = Boolean(pv.autoNut && pv.autoNut.matchedCount > 0 && pv.autoNut.kcal > 0);
            const res = STORE.submitUserRecipe({
              title: state.title.trim(),
              dishType: state.dishType,
              style: state.style,
              timeMin: state.timeMin,
              photoUrl: state.photoUrl,
              equipList: state.equipList,
              nutritionMode: useAuto ? "auto" : "manual",
              kcal: useAuto ? pv.autoNut.kcal : 320,
              p: useAuto ? pv.autoNut.p : 18,
              f: useAuto ? pv.autoNut.f : 12,
              c: useAuto ? pv.autoNut.c : 24,
              saltG: useAuto ? pv.autoNut.saltG : 1.5,
              parentDishId: state.parentDishId,
              parentTitle: state.parentTitle || state.title.trim(),
              variantLabel: state.variantLabel || (state.parentDishId ? "わが家のアレンジ" : "初代レシピ"),
              wantedId: state.wantedId,
              photoType: "real",
              hasBranch: Boolean(branchBlk),
              branchA: branchBlk ? branchBlk.text : "",
              branchB: "",
              ingredients: pv.ingredients,
              prepTasks: pv.prepTasks,
              seasonings: pv.seasonings,
              blocks: pv.blocks,
              steps: pv.blocks.map((b) => b.text)
            });

            if (res?.ok) {
              STORE.clearRecipePostDraft?.();
              SHELL.closeModal();
              mainSubTab = "recipe";
              recipeSubMode = "recipes";
              if (state.parentDishId && res.recipe?.id) {
                selectedVariantByGroup[state.parentDishId] = res.recipe.id;
              }
              SHELL.showToast("🎉 図解4フェーズレシピを登録しました！（下ごしらえ＆調味料ストック自動連動）");
              await renderSeason();
            } else {
              SHELL.showToast(res?.error || "投稿できませんでした");
            }
          });
        };

        renderForm();
      }
    );
  }

  // ---------------------------------------------------------
  // 10. 📸 写真ポイ投げ ＆ 🕵️ 特定班レシピ化モーダル
  // ---------------------------------------------------------
  function openPhotoThrowModal() {
    openSafeModal(
      "📸 写真ポイ投げ（10秒で特定班へ依頼）",
      `
        <p class="muted-text" style="margin:0;font-size:12px;">
          「レシピを書くのは面倒だけど美味しかった！」を写真＋雑メモだけで投げてOK。料理特定班がレシピ案を作ってくれます（あなたが「公開OK」を押すまで非公開）。
        </p>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">ひとことタイトル</label>
          <input id="ptTitleIn" class="season-block-input-yl" maxlength="70" placeholder="例：白菜とツナのレンチンごまポン、3分で絶品だった！" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">使ったもの・味の雑メモ（分量適当でOK）</label>
          <textarea id="ptMemoIn" class="season-block-input-yl" rows="3" maxlength="220" placeholder="例：白菜2〜3枚ちぎってツナ缶とレンチンして、ポン酢とごま油かけただけ"></textarea>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">出来上がり写真（EXIF自動除去・任意）</label>
          <input id="ptFileIn" class="field-input" type="file" accept="image/*" />
        </div>
        <label style="display:flex;align-items:center;gap:7px;font-size:12px;font-weight:800;cursor:pointer;">
          <input type="checkbox" id="ptSelfChk" checked /> 自分で作った料理の写真です（お店や料理本の無断転載ではありません）
        </label>
        <button type="button" class="btn btn-primary btn-full" id="ptSubmitBtn">📸 特定班ボードへポイ投げする</button>
      `,
      (b) => {
        b.querySelector("#ptSubmitBtn")?.addEventListener("click", async () => {
          const title = b.querySelector("#ptTitleIn")?.value || "";
          const memo = b.querySelector("#ptMemoIn")?.value || "";
          const selfMadeConfirmed = Boolean(b.querySelector("#ptSelfChk")?.checked);
          if (!title.trim()) return SHELL.showToast("ひとことタイトルを入力してください");
          if (!selfMadeConfirmed) return SHELL.showToast("ご自身で作った料理の確認チェックが必要です");

          let photoUrl = "";
          const file = b.querySelector("#ptFileIn")?.files?.[0] || null;
          if (file && typeof SEC.convertImageToSafeWebP === "function") {
            try {
              const { blob } = await SEC.convertImageToSafeWebP(file);
              photoUrl = await new Promise((resolve) => {
                const fr = new FileReader();
                fr.onload = () => resolve(String(fr.result || ""));
                fr.onerror = () => resolve("");
                fr.readAsDataURL(blob);
              });
            } catch {}
          }

          const res = STORE.submitPhotoRequest({ title, memo, photoUrl, selfMadeConfirmed });
          if (res.ok) {
            SHELL.closeModal();
            recipeSubMode = "discover";
            SHELL.showToast("📸 特定班ボードへポイ投げしました！レシピ案が届くのをお楽しみに");
            await renderSeason();
          } else {
            SHELL.showToast(res.error || "投稿できませんでした");
          }
        });
      }
    );
  }

  function openDetectiveDraftModal(req) {
    if (!req) return;
    const parsed = parseQuickMemoToRecipe(`${req.title}。${req.memo || ""}`);
    const defaultIng = parsed.ings.length ? formatIngredientsToLines(parsed.ings) : "旬野菜 150 g";
    const defaultSeas = parsed.seas.length ? formatSeasoningsToLines(parsed.seas) : "しょうゆ 大さじ1\nごま油 小さじ1";
    const defaultSteps = parsed.blocks.length ? parsed.blocks.map((b) => b.text).join("\n") : "食べやすく切って加熱し、調味料を絡める";

    openSafeModal(
      `🕵️ 特定班としてレシピ化：${req.author}さんの写真`,
      `
        <div class="season-item-tips">
          <strong>📸 写真主のメモ：</strong>${SEC.escapeHtml(req.title)}<br/>
          <span class="muted-text">${SEC.escapeHtml(req.memo || "")}</span>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">提案レシピ名</label>
          <input id="dtTitleIn" class="season-block-input-yl" maxlength="70" value="${SEC.escapeHtml(req.title.slice(0, 40))}" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
          <div>
            <label style="font-weight:800;font-size:11px;">スロット</label>
            <select id="dtDishSel" class="field-select">
              <option value="main">主菜</option>
              <option value="side">副菜</option>
              <option value="soup">汁物</option>
              <option value="prep">作り置き</option>
            </select>
          </div>
          <div><label style="font-weight:800;font-size:11px;">時間(分)</label><input id="dtTimeIn" class="field-input" type="number" min="2" value="12" /></div>
          <div><label style="font-weight:800;font-size:11px;">塩分目安(g)</label><input id="dtSaltIn" class="field-input" type="number" step="0.1" value="1.6" /></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <div><label style="font-weight:800;font-size:11px;">推定材料（1人前）</label><textarea id="dtIngIn" class="season-block-input-yl" rows="3">${SEC.escapeHtml(defaultIng)}</textarea></div>
          <div><label style="font-weight:800;font-size:11px;">推定調味料</label><textarea id="dtSeasIn" class="season-block-input-yl" rows="3">${SEC.escapeHtml(defaultSeas)}</textarea></div>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">手順（改行区切り・タイマー自動抽出）</label>
          <textarea id="dtStepsIn" class="season-block-input-yl" rows="3">${SEC.escapeHtml(defaultSteps)}</textarea>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">写真主へのひとこと（確認ポイント）</label>
          <input id="dtNoteIn" class="field-input" maxlength="140" placeholder="例：この分量で合ってますか？公開OKならタップしてね！" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="dtSubmitBtn">🕵️ 「これかな？レシピ案」を送る</button>
      `,
      (b) => {
        b.querySelector("#dtSubmitBtn")?.addEventListener("click", async () => {
          const title = b.querySelector("#dtTitleIn")?.value || "";
          if (!title.trim()) return SHELL.showToast("提案レシピ名を入力してください");
          const stepLines = String(b.querySelector("#dtStepsIn")?.value || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
          const blocks = stepLines.map((line, i) => ({
            type: i === 0 ? "prep" : "cook",
            label: i === 0 ? "下準備" : "調理",
            text: line,
            timerSec: extractSecFromText(line)
          }));
          const res = STORE.submitDetectiveDraft(req.id, {
            title,
            dishType: b.querySelector("#dtDishSel")?.value || "main",
            timeMin: Number(b.querySelector("#dtTimeIn")?.value || 12),
            kcal: 340,
            saltG: Number(b.querySelector("#dtSaltIn")?.value || 1.6),
            ingredients: parseIngredientsLines(b.querySelector("#dtIngIn")?.value || ""),
            seasonings: parseSeasoningsLines(b.querySelector("#dtSeasIn")?.value || ""),
            blocks,
            note: b.querySelector("#dtNoteIn")?.value || ""
          });
          if (res.ok) {
            SHELL.closeModal();
            SHELL.showToast("🕵️ レシピ案を送りました！写真主が承認するとダブルクレジットで公開されます");
            await renderSeason();
          } else {
            SHELL.showToast(res.error || "送信できませんでした");
          }
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 11. ③ ニュース・マルシェ・食の科学（ニュース ｜ 関西マルシェ日程 ｜ 🧪食の科学 ｜ 調べもの）
  // ---------------------------------------------------------
  function buildNewsTabHtml(data) {
    if (newsSubMode === "marche") newsSubMode = "news";
    const newsList = data.newsList || [];
    const allMarches = data.marcheEvents || [];
    const scienceColumns = data.scienceColumns || [];
    const guides = data.guides || [];

    const toolbar = `
      <div class="season-toolbar">
        <div class="season-seg" role="tablist" aria-label="ニュース・マルシェ・食の科学切替">
          <button type="button" class="season-seg-btn ${newsSubMode === "news" ? "active" : ""}" data-nw-sub="news">📰 ニュース (${newsList.length})</button>
          <button type="button" class="season-seg-btn ${newsSubMode === "science" ? "active" : ""}" data-nw-sub="science">🧪 食の科学 (${scienceColumns.length})</button>
          <button type="button" class="season-seg-btn ${newsSubMode === "guide" ? "active" : ""}" data-nw-sub="guide">📦 調べもの</button>
        </div>
      </div>
    `;

    if (newsSubMode === "science") {
      const cols = Array.isArray(scienceColumns) ? scienceColumns : [];
      const sState = data.scienceState || { pins: [], quizAnswers: {}, reactions: {} };
      const pins = Array.isArray(sState.pins) ? sState.pins : [];
      const genreList = [
        { id: "all", label: `すべて (${cols.length})` },
        { id: "pinned", label: `📌 ピン留め (${pins.length})` },
        { id: "cook", label: "🍳 調理科学" },
        { id: "synergy", label: "🤝 食べ合わせ" },
        { id: "taste", label: "🧂 味覚・減塩" },
        { id: "storage", label: "🧊 保存・冷凍" },
        { id: "craft", label: "🧪 発酵・加工" },
        { id: "safety", label: "🛡️ 衛生・表示" }
      ];
      const filteredCols = cols.filter((c) => {
        if (scienceGenreFilter === "all") return true;
        if (scienceGenreFilter === "pinned") return pins.includes(c.id);
        return (c.genre || "cook") === scienceGenreFilter;
      });
      return `
        ${toolbar}
        <section class="season-card" style="background:linear-gradient(135deg,#f0fdf4,#ffffff);border:1px solid #bbf7d0;">
          <strong style="font-size:14px;">🧪 食の科学 2.0（10秒クイズ ＆ 保存版チートシート）</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            ${genreList.map((g) => `
              <button type="button" class="season-chip ${scienceGenreFilter === g.id ? "active" : ""}" data-sci-genre="${g.id}">
                ${g.label}
              </button>
            `).join("")}
          </div>
        </section>
        <div style="display:grid;gap:10px;">
          ${filteredCols.length ? filteredCols.map((col) => {
            const isOpen = expandedScienceId === col.id;
            const isPinned = pins.includes(col.id);
            const qAns = sState.quizAnswers?.[col.id] || null;
            const reacts = Array.isArray(sState.reactions?.[col.id]) ? sState.reactions[col.id] : [];
            return `
              <article class="season-card" style="display:grid;gap:8px;border:${isPinned ? "1.5px solid var(--accent)" : ""};">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="season-badge is-green">${SEC.escapeHtml(col.genreLabel || col.tag || "食の科学")}</span>
                  <div style="display:flex;gap:6px;align-items:center;">
                    <button type="button" class="season-btn-sm ${isPinned ? "is-primary" : ""}" data-sci-pin="${SEC.escapeHtml(col.id)}" data-sci-g="${SEC.escapeHtml(col.genre || "cook")}">
                      ${isPinned ? "📌 保存済" : "📌 ピン留め"}
                    </button>
                    <button type="button" class="season-btn-sm" data-sci-toggle="${SEC.escapeHtml(col.id)}">
                      ${isOpen ? "閉じる ▲" : "開く・クイズ ▼"}
                    </button>
                  </div>
                </div>
                <strong style="font-size:14px;line-height:1.45;cursor:pointer;" data-sci-toggle="${SEC.escapeHtml(col.id)}">${SEC.escapeHtml(col.title)}</strong>
                <div class="muted-text" style="font-size:12px;">💡 ${SEC.escapeHtml(col.catchLine || col.keyFact || "")}</div>

                ${isOpen ? `
                  <div style="display:grid;gap:10px;padding-top:8px;border-top:1px dashed var(--line);">
                    ${col.quiz && col.quiz.options?.length ? `
                      <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:10px;display:grid;gap:6px;">
                        <strong style="font-size:12.5px;color:#9a3412;">❓ 10秒クイズ：${SEC.escapeHtml(col.quiz.question)}</strong>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          ${col.quiz.options.map((opt) => {
                            const picked = qAns && qAns.choice === opt.key;
                            const isAns = opt.key === col.quiz.answerKey;
                            return `
                              <button type="button" class="season-btn-sm ${picked ? (isAns ? "is-primary" : "") : ""}"
                                data-sci-quiz="${SEC.escapeHtml(col.id)}" data-sci-choice="${SEC.escapeHtml(opt.key)}"
                                data-sci-ans="${SEC.escapeHtml(col.quiz.answerKey)}" data-sci-g="${SEC.escapeHtml(col.genre || "cook")}">
                                ${SEC.escapeHtml(opt.key)}. ${SEC.escapeHtml(opt.label)}
                              </button>
                            `;
                          }).join("")}
                        </div>
                        ${qAns ? `
                          <div style="font-size:12px;font-weight:700;color:${qAns.correct ? "#15803d" : "#b45309"};">
                            ${qAns.correct ? "🎉 正解！" : "😲 実はこっち！"} ${SEC.escapeHtml(col.quiz.answerNote || "")}
                          </div>
                        ` : ""}
                      </div>
                    ` : ""}

                    <div style="font-size:12.5px;line-height:1.65;">${SEC.escapeHtml(col.summary || "")}</div>

                    ${Array.isArray(col.cheatSheet) && col.cheatSheet.length ? `
                      <div style="background:#f8fafc;border:1px solid var(--line);border-radius:10px;padding:10px;display:grid;gap:4px;">
                        <strong style="font-size:12px;">📋 保存版チートシート</strong>
                        ${col.cheatSheet.map((row) => `
                          <div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:3px 0;border-bottom:1px dotted #e2e8f0;">
                            <span style="font-weight:700;">${SEC.escapeHtml(row.label)}</span>
                            <span>${SEC.escapeHtml(row.val)}</span>
                          </div>
                        `).join("")}
                      </div>
                    ` : ""}

                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="season-btn-sm ${reacts.includes("wow") ? "is-primary" : ""}" data-sci-react="${SEC.escapeHtml(col.id)}" data-sci-rtype="wow" data-sci-g="${SEC.escapeHtml(col.genre || "cook")}">😲 知らなかった</button>
                      <button type="button" class="season-btn-sm ${reacts.includes("try") ? "is-primary" : ""}" data-sci-react="${SEC.escapeHtml(col.id)}" data-sci-rtype="try" data-sci-g="${SEC.escapeHtml(col.genre || "cook")}">🍳 今週試したい</button>
                      <button type="button" class="season-btn-sm ${reacts.includes("buy") ? "is-primary" : ""}" data-sci-react="${SEC.escapeHtml(col.id)}" data-sci-rtype="buy" data-sci-g="${SEC.escapeHtml(col.genre || "cook")}">🛍️ こういう商品あったら買う</button>
                    </div>

                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${col.searchKw ? `<button type="button" class="season-btn-sm" data-sci-search="${SEC.escapeHtml(col.searchKw)}">🍳 「${SEC.escapeHtml(col.searchKw)}」レシピ</button>` : ""}
                      </div>
                      <span class="muted-text" style="font-size:10.5px;">${SEC.escapeHtml(col.source || "")}</span>
                    </div>
                  </div>
                ` : ""}
              </article>
            `;
          }).join("") : `<div class="season-card muted-text" style="text-align:center;padding:20px;">該当する食の科学カードはありません。</div>`}
        </div>
        <div class="season-notice-box">
          ※本コラムは文科省「日本食品標準成分表（八訂）」および厚労省「日本人の食事摂取基準」をもとに調理科学・栄養の基礎を解説する参考情報です（医療・診断・効能断定を目的とするものではありません）。
        </div>
      `;
    }

    if (newsSubMode === "news") {
      return `
        ${toolbar}
        <div class="season-sec-head">
          <span class="season-sec-title">📰 食と農のトレンド・お知らせ</span>
          <span class="muted-text" style="font-size:11px;">毎朝自動収集</span>
        </div>
        ${
          newsList.length
            ? newsList
                .map((nw) => {
                  const safeUrl = nw.url ? SEC.sanitizeUrl(nw.url) : "";
                  return `
                    <article class="season-card">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                        <span class="season-badge is-orange">${SEC.escapeHtml(nw.tag || "ニュース")}</span>
                        <span class="muted-text" style="font-size:11px;">${SEC.escapeHtml(nw.date || "")} ・ ${SEC.escapeHtml(nw.source || "")}</span>
                      </div>
                      <strong style="font-size:14.5px;line-height:1.4;">${SEC.escapeHtml(nw.title)}</strong>
                      <p style="margin:0;font-size:12.5px;line-height:1.6;color:var(--ink-sub);">${SEC.escapeHtml(nw.summary || "")}</p>
                      <div class="season-card-actions">
                        ${safeUrl ? `<a href="${SEC.escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm" style="text-decoration:none;">記事を開く ↗</a>` : ""}
                        <button type="button" class="btn btn-primary btn-sm" data-nw-to-enlab="${SEC.escapeHtml(nw.title)}::${SEC.escapeHtml(nw.summary || "")}">🧪 enLABのタネにする</button>
                        <button type="button" class="btn btn-soft btn-sm" data-nw-to-comm="${SEC.escapeHtml(nw.title)}">💬 みんなへシェア</button>
                      </div>
                    </article>
                  `;
                })
                .join("")
            : `<div class="home-empty-card"><p style="margin:0;font-weight:800;">まだニュースが届いていません</p></div>`
        }
      `;
    }

    if (newsSubMode === "marche") {
      const filtered = allMarches.filter((m) => {
        if (marcheAreaFilter === "all") return true;
        return `${m.area || ""} ${m.place || ""}`.includes(marcheAreaFilter);
      });

      return `
        ${toolbar}
        <div class="season-chip-rail" role="tablist" aria-label="マルシェエリア絞込">
          ${MARCHE_AREAS.map(
            (a) => `<button type="button" class="season-chip ${marcheAreaFilter === a.id ? "active" : ""}" data-mc-area="${SEC.escapeHtml(a.id)}">${SEC.escapeHtml(a.label)}</button>`
          ).join("")}
        </div>
        ${
          filtered.length
            ? filtered
                .map(
                  (mc) => `
                  <article class="season-card">
                    <div class="season-marche-meta">
                      <span class="season-badge is-orange">📅 ${SEC.escapeHtml(mc.date || "")}</span>
                      <span class="season-badge is-green">📍 ${SEC.escapeHtml(mc.area || "")}</span>
                      ${mc.time ? `<span class="muted-text">⏰ ${SEC.escapeHtml(mc.time)}</span>` : ""}
                    </div>
                    <strong style="font-size:14.5px;line-height:1.35;">${SEC.escapeHtml(mc.place || "")}</strong>
                    ${mc.note ? `<p style="margin:0;font-size:12.5px;line-height:1.55;color:var(--ink-sub);">${SEC.escapeHtml(mc.note)}</p>` : ""}
                  </article>
                `
                )
                .join("")
            : `<div class="home-empty-card"><p style="margin:0;font-weight:800;">該当エリアのマルシェ予定がありません</p><button type="button" class="btn btn-soft btn-sm" data-mc-area="all">すべて表示</button></div>`
        }
        <div class="season-notice-box">
          ※開催日時・雨天中止・出店募集要項は変更される場合があります。お出かけ・応募前に各主催者の公式案内をご確認ください。
        </div>
      `;
    }

    return `
      ${toolbar}
      <div class="season-sec-head">
        <span class="season-sec-title">📦 食品表示・小ロット包材・営業許可ガイド</span>
      </div>
      ${guides
        .map((gd) => {
          const safePr = gd.prLink ? SEC.sanitizeUrl(gd.prLink) : "";
          return `
            <article class="season-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span class="season-badge is-green">${SEC.escapeHtml(gd.tag || "ガイド")}</span>
                ${safePr ? `<span class="season-badge is-orange">PR・資材リンクあり</span>` : ""}
              </div>
              <strong style="font-size:14.5px;line-height:1.4;">${SEC.escapeHtml(gd.title)}</strong>
              <p style="margin:0;font-size:12.5px;line-height:1.6;color:var(--ink-sub);">${SEC.escapeHtml(gd.summary || "")}</p>
              ${
                Array.isArray(gd.tips) && gd.tips.length
                  ? `<div class="season-item-tips">${gd.tips.map((t) => `<div>・${SEC.escapeHtml(t)}</div>`).join("")}</div>`
                  : ""
              }
              ${
                safePr
                  ? `<div><a href="${SEC.escapeHtml(safePr)}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm" style="text-decoration:none;">🛍️ 小ロット包材を探す（PR）</a></div>`
                  : ""
              }
            </article>
          `;
        })
        .join("")}
      <section class="season-card season-credits-card">
        <strong style="font-size:13px;">📜 公的オープンデータ出典・法定クレジット</strong>
        <div class="muted-text" style="font-size:11px;line-height:1.6;">
          ${Array.isArray(data.dataCredits) && data.dataCredits.length
            ? data.dataCredits.map((c) => `<div>・${SEC.escapeHtml(c.creditText || c.name || "")}</div>`).join("")
            : `<div>・出典：文部科学省「日本食品標準成分表（八訂）増補2023年」を加工して作成</div>
               <div>・出典：厚生労働省「日本人の食事摂取基準（2025年版）」</div>
               <div>・出典：気象庁ホームページ ／ 農林水産省「食品価格動向調査（野菜）」 ／ 厚生労働省「食品衛生申請等システム」</div>
               <div>・このサービスは、政府統計総合窓口(e-Stat)のAPI機能を使用していますが、サービスの内容は国によって保証されたものではありません。</div>`}
        </div>
      </section>
      <div class="season-notice-box">
        ※食品表示・法規確認の補助情報です（最終判断は所轄保健所・専門家へご確認ください）。<br/>
        ※資材紹介にはPR／アフィリエイトリンクを含みます（確定利益の一部は翌月のマルシェ送料無料枠へ還元されます）。
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 12. enLABタネ連携モーダル
  // ---------------------------------------------------------
  function openCreateSeedToEnlabModal(seedTitle, seedMemo) {
    const defaultTitle = SEC.sanitizePlainText(seedTitle, 76);
    openSafeModal(
      "🧪 enLABに「1人で開発ルーム」を作る",
      `
        <p class="muted-text" style="margin:0;font-size:12px;">見つけた旬食材・ニュースをそのまま enLAB の開発ルームへタネ登録できます（初期状態は完全非公開）。</p>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">開発企画タイトル</label>
          <input id="snSeedTitleIn" class="field-input" maxlength="80" value="${SEC.escapeHtml(defaultTitle)}" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">最初のアイディアメモ</label>
          <textarea id="snSeedMemoIn" class="field-textarea" rows="3" maxlength="160">${SEC.escapeHtml(seedMemo || "")}</textarea>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="snSeedCreateBtn">🧪 開発ルームを作成する</button>
      `,
      (b) => {
        b.querySelector("#snSeedCreateBtn")?.addEventListener("click", () => {
          const title = b.querySelector("#snSeedTitleIn")?.value || "";
          const firstMemo = b.querySelector("#snSeedMemoIn")?.value || "";
          const res = STORE.createDevRoomInThread("", {
            title,
            genre: "加工食品",
            firstMemo,
            processShare: true
          });
          if (res.ok) {
            SHELL.closeModal();
            SHELL.showToast("🧪 enLABの開発ルームへタネを登録しました！（enLABタブで確認できます）");
          } else {
            SHELL.showToast(res.error || "作成できませんでした");
          }
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 12-B. v2.7 専用モーダル（家族設定LOCAL_ONLY・みんなの1週間シェア・曜日別取り込み）
  // ---------------------------------------------------------
  function openFamilyProfileModal(data) {
    const fp = getSafeFamilyProfile(data);
    const driMap = STORE.SEASON_DRI_STANDARDS || {};
    const driEntries = Object.values(driMap);
    const goalLabels = { growth: "🌱 体づくり・成長期", muscle: "💪 筋力・たんぱく重視", maintain: "👌 体重維持・バランス", diet: "🍃 軽め調整（18歳〜）" };

    const state = {
      servings: fp.servings,
      goalPreset: fp.goalPreset,
      cookStyle: fp.cookStyle,
      allergens: new Set(fp.allergens),
      ngText: fp.ngIngredients.join("、"),
      stapleText: fp.stapleItems.join("、"),
      members: (fp.members || []).map((m) => ({ ...m, likes: [...(m.likes || [])], dislikes: [...(m.dislikes || [])] }))
    };

    openSafeModal("👨‍👩‍👧 家族カルテ＆NG設定（LOCAL_ONLY・入力ゼロでもOK）", `<div id="fpModalHost"></div>`, (modalBody) => {
      const host = modalBody.querySelector("#fpModalHost");

      const syncTopFields = () => {
        const sv = host.querySelector("#fpServIn");
        const gs = host.querySelector("#fpGoalSel");
        const cs = host.querySelector("#fpCookStyleSel");
        const ng = host.querySelector("#fpNgIn");
        const st = host.querySelector("#fpStapleIn");
        if (sv) state.servings = Math.max(0.5, Math.min(8, Math.round(Number(sv.value || 2) * 2) / 2));
        if (gs) state.goalPreset = gs.value;
        if (cs) state.cookStyle = cs.value;
        if (ng) state.ngText = ng.value;
        if (st) state.stapleText = st.value;
      };

      const renderForm = () => {
        const previewProfile = {
          ...fp,
          servings: state.servings,
          goalPreset: state.goalPreset,
          cookStyle: state.cookStyle,
          allergens: Array.from(state.allergens),
          ngIngredients: state.ngText.split(/[、,\s ]+/).map((s) => s.trim()).filter(Boolean),
          members: state.members
        };
        const aid = typeof STORE.computeAidLevel === "function"
          ? STORE.computeAidLevel(previewProfile)
          : { level: 1, score: 25, label: "Lv.1 ゼロ入力標準", nextHint: "" };

        host.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div class="season-aid-box">
              <span class="season-aid-pill ${aid.level >= 3 ? "is-lv3" : ""}">📈 現在のエイド：${SEC.escapeHtml(aid.label)} (${aid.score}%)</span>
              <span class="muted-text" style="font-size:10.5px;">未入力でも動作・入れるほど精度UP（端末ローカルのみ保存）</span>
            </div>

            <div style="display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <strong style="font-size:12.5px;">🌱 家族メンバー登録（名前不要・成長期Ca/鉄対応）</strong>
                <button type="button" class="btn btn-soft btn-sm" id="fpAddMemberToggleBtn">＋ メンバー追加</button>
              </div>
              <div class="season-member-list">
                ${
                  state.members.length
                    ? state.members
                        .map((m, idx) => {
                          const dri = typeof STORE.computeMemberDri === "function" ? STORE.computeMemberDri(m) : { targetKcal: 1850, targetCalc: 650, targetIron: 7.5, isGrowth: false };
                          return `
                            <div class="season-member-card">
                              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                                <strong style="font-size:12.5px;">${dri.isGrowth ? "🌱" : "👤"} ${SEC.escapeHtml(m.label)}</strong>
                                <button type="button" class="season-block-mini-btn" data-fp-del-mem="${idx}">削除</button>
                              </div>
                              <div class="muted-text" style="font-size:11px;">
                                ${SEC.escapeHtml(driMap[m.ageGroup]?.label || "")} ／ ${SEC.escapeHtml(goalLabels[m.goal] || "")} ／ 目安 ${dri.targetKcal}kcal・Ca ${dri.targetCalc}mg・鉄 ${dri.targetIron}mg
                              </div>
                              ${
                                m.heightCm || m.weightKg || (m.likes || []).length || (m.dislikes || []).length
                                  ? `<div class="muted-text" style="font-size:10.5px;">${m.heightCm ? `${m.heightCm}cm ` : ""}${m.weightKg ? `${m.weightKg}kg ` : ""}${(m.likes || []).length ? `❤️好:${SEC.escapeHtml(m.likes.join("・"))} ` : ""}${(m.dislikes || []).length ? `🙅苦:${SEC.escapeHtml(m.dislikes.join("・"))}` : ""}</div>`
                                  : ""
                              }
                            </div>
                          `;
                        })
                        .join("")
                    : `<div class="muted-text" style="font-size:11.5px;padding:6px 8px;background:#FAF7F2;border-radius:10px;">未登録（標準1人前モードで動作中）。例：「中1男子（体づくり）」「母（体重維持）」などを追加できます。</div>`
                }
              </div>

              <div id="fpNewMemberBox" class="season-backup-box" style="display:none;">
                <strong style="font-size:12px;">＋ 新しい家族メンバー（名前不要・身長体重は任意）</strong>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <input id="nmLabelIn" class="season-block-input-yl" maxlength="24" placeholder="呼び名（例：中1男子、母）" />
                  <select id="nmAgeSel" class="field-select">
                    ${driEntries.map((d) => `<option value="${SEC.escapeHtml(d.id)}" ${d.id === "jr_m" ? "selected" : ""}>${SEC.escapeHtml(d.label)}</option>`).join("")}
                  </select>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <select id="nmGoalSel" class="field-select">
                    <option value="growth">🌱 体づくり・成長期</option>
                    <option value="muscle">💪 筋力・たんぱく重視</option>
                    <option value="maintain">👌 体重維持・バランス</option>
                    <option value="diet">🍃 軽め調整（18歳以上のみ）</option>
                  </select>
                  <select id="nmActSel" class="field-select">
                    <option value="normal">活動量：ふつう</option>
                    <option value="high">活動量：部活・高め</option>
                    <option value="low">活動量：少なめ</option>
                  </select>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <input id="nmHeightIn" class="field-input" type="number" min="70" max="220" placeholder="身長cm（任意）" />
                  <input id="nmWeightIn" class="field-input" type="number" step="0.5" min="10" max="180" placeholder="体重kg（任意）" />
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <input id="nmLikesIn" class="field-input" maxlength="60" placeholder="好きな食材（例：鶏肉、みかん）" />
                  <input id="nmDislikesIn" class="field-input" maxlength="60" placeholder="苦手な食材（例：春菊、ねぎ）" />
                </div>
                <div class="muted-text" style="font-size:10px;">※18歳未満は安全ガードにより減量モードは自動無効化されます。</div>
                <button type="button" class="btn btn-primary btn-sm" id="nmAddConfirmBtn">＋ このメンバーをリストへ追加</button>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
              <div>
                <label style="display:block;font-weight:800;font-size:11.5px;margin-bottom:3px;">🛒 買物人数（0.5刻み）</label>
                <input id="fpServIn" class="season-block-input-yl" type="number" step="0.5" min="0.5" max="8" value="${state.servings}" />
              </div>
              <div>
                <label style="display:block;font-weight:800;font-size:11.5px;margin-bottom:3px;">🔁 調理スタイル</label>
                <select id="fpCookStyleSel" class="field-select">
                  ${Object.values(COOK_STYLE_DEFS).map((c) => `<option value="${c.id}" ${c.id === state.cookStyle ? "selected" : ""}>${SEC.escapeHtml(c.label)}</option>`).join("")}
                </select>
              </div>
            </div>

            <div>
              <label style="display:block;font-weight:800;font-size:11.5px;margin-bottom:3px;">🎯 1日の標準目安（メンバー未登録時）</label>
              <select id="fpGoalSel" class="field-select">
                ${Object.entries(GOAL_PRESETS).map(([k, v]) => `<option value="${k}" ${k === state.goalPreset ? "selected" : ""}>${SEC.escapeHtml(v.label)}</option>`).join("")}
              </select>
            </div>

            <div>
              <label style="display:block;font-weight:800;font-size:11.5px;margin-bottom:4px;">🚫 アレルギー特定原材料8品目（直接は赤除外／調味料由来は黄注意）</label>
              <div class="season-allergen-grid">
                ${ALLERGEN_DEFS.map((a) => `<button type="button" class="season-allergen-chk ${state.allergens.has(a.id) ? "active" : ""}" data-fp-al="${SEC.escapeHtml(a.id)}">${SEC.escapeHtml(a.id)}</button>`).join("")}
              </div>
            </div>

            <div>
              <label style="display:block;font-weight:800;font-size:11.5px;margin-bottom:3px;">🙅 その他のNG食材（読点区切り）</label>
              <input id="fpNgIn" class="season-block-input-yl" maxlength="120" value="${SEC.escapeHtml(state.ngText)}" placeholder="例：牡蠣、セロリ、パクチー" />
            </div>

            <div>
              <label style="display:block;font-weight:800;font-size:11.5px;margin-bottom:3px;">⭐ 買物リストの「定番1タップ」登録品</label>
              <input id="fpStapleIn" class="season-block-input-yl" maxlength="160" value="${SEC.escapeHtml(state.stapleText)}" placeholder="例：牛乳、卵、納豆、食パン、バナナ" />
            </div>

            <button type="button" class="btn btn-primary btn-full" id="fpSaveBtn">💾 この家族カルテを端末に保存する</button>

            <div class="season-backup-box">
              <strong style="font-size:12px;">📦 機種変更・ブラウザ掃除用 バックアップ／復元（LOCAL_ONLY）</strong>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                <button type="button" class="btn btn-soft btn-sm" id="fpExportBackupBtn">📋 設定JSONをコピー</button>
                <button type="button" class="btn btn-soft btn-sm" id="fpImportBackupBtn">📥 下のJSONから復元</button>
              </div>
              <textarea id="fpBackupJsonIn" class="field-textarea" rows="2" placeholder="復元時はここにバックアップJSONを貼り付けて「復元」を押します"></textarea>
            </div>
          </div>
        `;

        host.querySelector("#fpAddMemberToggleBtn")?.addEventListener("click", () => {
          const box = host.querySelector("#fpNewMemberBox");
          if (box) box.style.display = box.style.display === "none" ? "flex" : "none";
        });

        host.querySelector("#nmAddConfirmBtn")?.addEventListener("click", () => {
          syncTopFields();
          const ageGroup = host.querySelector("#nmAgeSel")?.value || "jr_m";
          const driDef = driMap[ageGroup];
          let goal = host.querySelector("#nmGoalSel")?.value || "growth";
          if (driDef?.isMinor && goal === "diet") {
            goal = "growth";
            SHELL.showToast("🛡️ 成長期安全ガード：18歳未満は「体づくり・成長期」へ自動調整しました");
          }
          const label = (host.querySelector("#nmLabelIn")?.value || "").trim() || (driDef?.label || "メンバー");
          const activity = host.querySelector("#nmActSel")?.value || "normal";
          const heightCm = Number(host.querySelector("#nmHeightIn")?.value || 0);
          const weightKg = Number(host.querySelector("#nmWeightIn")?.value || 0);
          const likes = String(host.querySelector("#nmLikesIn")?.value || "").split(/[、,\s ]+/).map((s) => s.trim()).filter(Boolean);
          const dislikes = String(host.querySelector("#nmDislikesIn")?.value || "").split(/[、,\s ]+/).map((s) => s.trim()).filter(Boolean);
          state.members.push({ id: "mem-" + Date.now(), label, ageGroup, goal, activity, heightCm, weightKg, likes, dislikes });
          renderForm();
        });

        host.querySelectorAll("[data-fp-del-mem]").forEach((btn) => {
          btn.addEventListener("click", () => {
            syncTopFields();
            state.members.splice(Number(btn.getAttribute("data-fp-del-mem")), 1);
            renderForm();
          });
        });

        host.querySelectorAll("[data-fp-al]").forEach((btn) => {
          btn.addEventListener("click", () => {
            syncTopFields();
            const id = btn.getAttribute("data-fp-al");
            if (state.allergens.has(id)) state.allergens.delete(id);
            else state.allergens.add(id);
            renderForm();
          });
        });

        host.querySelector("#fpExportBackupBtn")?.addEventListener("click", async () => {
          const jsonStr = typeof STORE.exportLocalSeasonBackup === "function" ? STORE.exportLocalSeasonBackup() : "";
          const box = host.querySelector("#fpBackupJsonIn");
          if (box) box.value = jsonStr;
          try {
            await navigator.clipboard.writeText(jsonStr);
            SHELL.showToast("📋 LOCAL_ONLY設定のバックアップJSONをコピーしました！");
          } catch {
            SHELL.showToast("下の枠へバックアップJSONを出力しました（手動でコピーできます）");
          }
        });

        host.querySelector("#fpImportBackupBtn")?.addEventListener("click", async () => {
          const raw = host.querySelector("#fpBackupJsonIn")?.value || "";
          if (!raw.trim()) return SHELL.showToast("復元するバックアップJSONを枠へ貼り付けてください");
          const res = typeof STORE.importLocalSeasonBackup === "function" ? STORE.importLocalSeasonBackup(raw) : { ok: false, error: "復元機能未対応" };
          if (res.ok) {
            SHELL.closeModal();
            SHELL.showToast("📥 バックアップから家族カルテ・在庫・味覚設定を安全に復元しました！");
            await renderSeason();
          } else {
            SHELL.showToast(res.error || "復元できませんでした");
          }
        });

        host.querySelector("#fpSaveBtn")?.addEventListener("click", async () => {
          syncTopFields();
          const kcalGoal = GOAL_PRESETS[state.goalPreset]?.kcal || 1850;
          const ngIngredients = state.ngText.split(/[、,\s ]+/).map((s) => s.trim()).filter(Boolean);
          const stapleItems = state.stapleText.split(/[、,\s ]+/).map((s) => s.trim()).filter(Boolean);

          STORE.saveFamilyProfile({
            ...fp,
            servings: state.servings,
            goalPreset: state.goalPreset,
            kcalGoal,
            cookStyle: state.cookStyle,
            allergens: Array.from(state.allergens),
            ngIngredients,
            stapleItems,
            members: state.members
          });
          SHELL.closeModal();
          SHELL.showToast("🔒 家族カルテを端末へ保存しました（エイドLv＆盛り付け比率へ即反映）");
          await renderSeason();
        });
      };

      renderForm();
    });
  }

  function openShareWeeklyPlanModal(data) {
    const weekMeals = data.weeklyMenu || buildPresetWeekMeals("immune");
    const pShop = buildAggregatedShopping(weekMeals, data.recipes || [], 1, []);
    const tagOptions = ["冬野菜使い切り", "時短15分", "途中分岐", "高たんぱく", "節約", "食品ロスゼロ"];
    const pickedTags = new Set(["冬野菜使い切り"]);

    openSafeModal(
      "📤 あなたの1週間献立をみんなへシェア",
      `
        <div class="season-notice-box">
          🔒 個人の手入力買物メモ・冷蔵庫在庫・外食メモは自動除外され、<strong>1人前基準のレシピ構成（全${pShop.ingredients.length}食材）</strong>だけが安全に共有されます。
        </div>
        ${lastImportedPlanTitle ? `<div class="season-credit-line">🤝 参考元クレジット自動付与：${SEC.escapeHtml(lastImportedPlanTitle)}</div>` : ""}
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">1週間献立のタイトル</label>
          <input id="swTitleIn" class="season-block-input-yl" maxlength="70" placeholder="例：冬大根と白菜をムダなく使い切る平日ラク献立7日間" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:5px;">特徴タグ（タップで選択）</label>
          <div style="display:flex;flex-wrap:wrap;gap:5px;">
            ${tagOptions.map((t) => `<button type="button" class="season-chip ${pickedTags.has(t) ? "active" : ""}" data-sw-tag="${SEC.escapeHtml(t)}">#${SEC.escapeHtml(t)}</button>`).join("")}
          </div>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">うまく回せたコツ・ひとこと</label>
          <textarea id="swNoteIn" class="season-block-input-yl" rows="3" maxlength="180" placeholder="例：火曜の煮物を水曜の昼に流用して洗い物ゼロにできました！"></textarea>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="swSubmitBtn">📤 みんなの1週間献立へ公開する</button>
      `,
      (b) => {
        b.querySelectorAll("[data-sw-tag]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const t = btn.getAttribute("data-sw-tag");
            if (pickedTags.has(t)) pickedTags.delete(t);
            else pickedTags.add(t);
            btn.classList.toggle("active", pickedTags.has(t));
          });
        });
        b.querySelector("#swSubmitBtn")?.addEventListener("click", async () => {
          const title = b.querySelector("#swTitleIn")?.value || "";
          if (!title.trim()) return SHELL.showToast("タイトルを入力してください");
          const res = STORE.shareWeeklyPlan({
            title,
            tags: Array.from(pickedTags),
            note: b.querySelector("#swNoteIn")?.value || "",
            basedOnTitle: lastImportedPlanTitle,
            weekMeals
          });
          if (res.ok) {
            SHELL.closeModal();
            weeklyViewMode = "shared";
            SHELL.showToast("🎉 みんなの1週間献立へ公開しました！");
            await renderSeason();
          } else {
            SHELL.showToast(res.error || "公開できませんでした");
          }
        });
      }
    );
  }

  function openSharedPlanDayImportModal(plan, startSrcIdx, data) {
    if (!plan) return;
    const allRecipes = data.recipes || [];
    const familyProfile = getSafeFamilyProfile(data);
    let srcIdx = Math.max(0, Math.min(6, Number(startSrcIdx || 0)));
    let dstIdx = selectedDayIdx;

    openSafeModal(`📅 曜日を選んで取り込む：${plan.title}`, `<div id="spDayImportHost"></div>`, (modalBody) => {
      const host = modalBody.querySelector("#spDayImportHost");

      const renderInner = () => {
        const srcDay = plan.weekMeals?.[srcIdx] || {};
        const mealLines = MEAL_DEFS.map((m) => {
          const ids = getMealRecipeIds(srcDay[m.key]);
          const names = ids.map((id) => allRecipes.find((r) => r.id === id)?.title || "").filter(Boolean);
          return `<div><strong>${m.label}：</strong>${names.length ? SEC.escapeHtml(names.join(" ／ ")) : "<span class=\"muted-text\">設定なし</span>"}</div>`;
        }).join("");

        host.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div>
              <strong style="font-size:12px;display:block;margin-bottom:4px;">① 相手のどの曜日を取り込む？</strong>
              <div class="season-day-strip">
                ${DAYS_JP.map((d, i) => `<button type="button" class="season-day-pill ${i === srcIdx ? "active" : ""}" data-imp-src="${i}"><strong>${d}</strong></button>`).join("")}
              </div>
            </div>

            <div class="season-item-tips">
              <strong>${DAYS_JP[srcIdx]}曜の献立内容（${SEC.escapeHtml(plan.author)}）</strong>
              ${mealLines}
            </div>

            <div>
              <strong style="font-size:12px;display:block;margin-bottom:4px;">② 自分のどの曜日へコピーする？</strong>
              <div class="season-day-strip">
                ${DAYS_JP.map((d, i) => `<button type="button" class="season-day-pill ${i === dstIdx ? "active" : ""}" data-imp-dst="${i}"><strong>${d}</strong></button>`).join("")}
              </div>
            </div>

            <button type="button" class="btn btn-primary btn-full" id="impDayExecBtn">
              📥 相手の「${DAYS_JP[srcIdx]}曜」を自分の「${DAYS_JP[dstIdx]}曜」へ取り込む
            </button>
          </div>
        `;

        host.querySelectorAll("[data-imp-src]").forEach((btn) => {
          btn.addEventListener("click", () => {
            srcIdx = Number(btn.getAttribute("data-imp-src"));
            renderInner();
          });
        });
        host.querySelectorAll("[data-imp-dst]").forEach((btn) => {
          btn.addEventListener("click", () => {
            dstIdx = Number(btn.getAttribute("data-imp-dst"));
            renderInner();
          });
        });
        host.querySelector("#impDayExecBtn")?.addEventListener("click", async () => {
          const { weekMeals: safeSrc, replacedCount } = sanitizeWeekMealsForAllergens(plan.weekMeals, allRecipes, familyProfile);
          const next = cloneWeekMeals(data.weeklyMenu || buildPresetWeekMeals("immune"));
          next[dstIdx] = cloneWeekMeals([safeSrc[srcIdx]])[0];
          STORE.saveWeeklyMenu(next, data.weekGoal);
          STORE.markSharedPlanImported(plan.id);
          lastImportedPlanTitle = plan.title;
          selectedDayIdx = dstIdx;
          weeklyViewMode = "my";
          SHELL.closeModal();
          SHELL.showToast(
            replacedCount > 0
              ? `📥 ${DAYS_JP[dstIdx]}曜へ取り込みました（NG食材${replacedCount}枠を安全レシピへ自動差替済）`
              : `📥 ${DAYS_JP[dstIdx]}曜へ取り込みました！自由に足し引きできます`
          );
          await renderSeason();
        });
      };

      renderInner();
    });
  }

  // ---------------------------------------------------------
  // 13. メイン描画 ＆ 全イベント配線
  // ---------------------------------------------------------
  async function renderSeason() {
    const container = document.getElementById("view-season");
    if (!container) return;
    const isBuilderFs = Boolean(mainSubTab === "recipe" && recipeSubMode === "weekly" && v4BuilderOpen);
    document.body.classList.toggle("is-immersive-work", isBuilderFs);
    if (isBuilderFs) SHELL.armBackSentinel?.();

    const data = await STORE.getSeasonData();
    if (typeof STORE.enrichRecipeWithMaster === "function" && Array.isArray(data.recipes)) {
      data.recipes = data.recipes.map((r) => STORE.enrichRecipeWithMaster(r, r.nutritionMode === "auto" || String(r.id || "").startsWith("ur-")));
    }
    const nowMonth = Number(data.currentMonth || new Date().getMonth() + 1);

    let bodyHtml = "";
    if (mainSubTab === "seasonal") bodyHtml = buildSeasonalTabHtml(data);
    else if (mainSubTab === "recipe") bodyHtml = buildRecipeTabHtml(data);
    else bodyHtml = buildNewsTabHtml(data);

    container.innerHTML = `
      <div class="season-wrap">
        <div class="season-tabs" role="tablist" aria-label="役立ちタブ" style="${mainSubTab === "recipe" && recipeSubMode === "weekly" && v4BuilderOpen ? "display:none;" : ""}">
          <button type="button" role="tab" class="season-tab ${mainSubTab === "seasonal" ? "active" : ""}" data-sn-tab="seasonal" aria-selected="${mainSubTab === "seasonal" ? "true" : "false"}">旬のもの</button>
          <button type="button" role="tab" class="season-tab ${mainSubTab === "recipe" ? "active" : ""}" data-sn-tab="recipe" aria-selected="${mainSubTab === "recipe" ? "true" : "false"}">レシピ・献立</button>
          <button type="button" role="tab" class="season-tab ${mainSubTab === "news" ? "active" : ""}" data-sn-tab="news" aria-selected="${mainSubTab === "news" ? "true" : "false"}">ニュース・食の科学</button>
        </div>
        ${bodyHtml}
      </div>
    `;

    // 上タブ切替
    container.querySelectorAll("[data-sn-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-sn-tab");
        if (["seasonal", "recipe", "news"].includes(next)) {
          mainSubTab = next;
          renderSeason();
        }
      });
    });

    // ① 旬のものイベント
    if (mainSubTab === "seasonal") {
      bindMonthDialEvents(container, nowMonth);

      container.querySelectorAll("[data-shun-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          shunCat = btn.getAttribute("data-shun-cat") || "all";
          renderSeason();
        });
      });
      container.querySelector("#snToggleWasteSort")?.addEventListener("click", () => {
        shunSortWaste = !shunSortWaste;
        renderSeason();
      });
      container.querySelectorAll("[data-open-shun]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const hit = (data.seasonalItems || []).find((x) => x.id === btn.getAttribute("data-open-shun"));
          if (hit) openShunDetailModal(hit, data.recipes || [], data);
        });
      });
      container.querySelectorAll("[data-vote-photo]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const res = STORE.voteSeasonPhoto(btn.getAttribute("data-vote-photo"));
          if (res.ok) {
            SHELL.showToast(res.active ? "♥ 旬写真に投票しました！" : "投票を取り消しました");
            await renderSeason();
          }
        });
      });
      container.querySelector("#snSubmitPhotoBtn")?.addEventListener("click", () => openSubmitSeasonPhotoModal(data.myArea));
    }

    // ② レシピ・献立・FTA・発掘・買物イベント（v2.8完全版）
    if (mainSubTab === "recipe") {
      const familyProfile = getSafeFamilyProfile(data);
      const fridgeItems = data.fridgeItems || [];
      const myTastePref = data.myTastePref || "normal";

      container.querySelectorAll("[data-rc-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = btn.getAttribute("data-rc-sub");
          if (["weekly", "recipes", "fta", "discover", "shopping"].includes(m)) {
            recipeSubMode = m;
            renderSeason();
          }
        });
      });

      container.querySelector("#rcPostBtn")?.addEventListener("click", () => openPostRecipeModal({}, data));
      container.querySelector("#rcPhotoThrowBtn")?.addEventListener("click", openPhotoThrowModal);
      container.querySelector("#wkOpenShareBtn")?.addEventListener("click", () => openShareWeeklyPlanModal(data));

      // 🌳 料理FTAツリーイベント
      if (recipeSubMode === "fta") {
        container.querySelectorAll("[data-fta-ing]").forEach((btn) => {
          btn.addEventListener("click", () => {
            ftaSelectedIng = btn.getAttribute("data-fta-ing") || "大根";
            if (typeof STORE.recordLocalPreferenceSignal === "function") {
              STORE.recordLocalPreferenceSignal(`ing:${ftaSelectedIng}`, 0.2);
            }
            renderSeason();
          });
        });
        container.querySelectorAll("[data-fta-nut]").forEach((btn) => {
          btn.addEventListener("click", () => {
            ftaNutFocus = btn.getAttribute("data-fta-nut") || "all";
            renderSeason();
          });
        });
        container.querySelectorAll("[data-open-recipe]").forEach((el) => {
          el.addEventListener("click", () => {
            const hit = (data.recipes || []).find((r) => r.id === el.getAttribute("data-open-recipe"));
            if (hit) openRecipeDetailModal(hit, data);
          });
        });
        container.querySelectorAll("[data-fta-add-slot]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const rid = btn.getAttribute("data-fta-add-slot");
            const rec = (data.recipes || []).find((x) => x.id === rid);
            if (!rec) return;
            const next = cloneWeekMeals(data.weeklyMenu || buildPresetWeekMeals("immune"));
            const target = next[selectedDayIdx][selectedMealKey];
            target.quickMode = "";
            if (rec.dishType === "prep") target.extras.push(rec.id);
            else if (["main", "side", "soup", "staple"].includes(rec.dishType)) target[rec.dishType] = rec.id;
            else target.main = rec.id;
            STORE.saveWeeklyMenu(next, data.weekGoal);
            if (typeof STORE.recordLocalPreferenceSignal === "function") {
              STORE.recordLocalPreferenceSignal(`rec:${rec.id}`, 0.5);
            }
            SHELL.showToast(`🌳 「${rec.title}」を${DAYS_JP[selectedDayIdx]}曜・${(MEAL_DEFS.find((m) => m.key === selectedMealKey) || MEAL_DEFS[2]).label}へ追加しました！`);
            recipeSubMode = "weekly";
            weeklyViewMode = "my";
            await renderSeason();
          });
        });
        container.querySelectorAll("[data-fta-open-post]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const [ingNm, heatLbl] = String(btn.getAttribute("data-fta-open-post") || "").split("::");
            openPostRecipeModal(
              { shunName: ingNm, title: `${ingNm}の${String(heatLbl || "").replace(/^[^\s]+\s/, "")}アレンジ` },
              data
            );
          });
        });
        container.querySelectorAll("[data-fta-seed]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const [t, memo] = String(btn.getAttribute("data-fta-seed") || "").split("::");
            openCreateSeedToEnlabModal(t || "料理FTAツリーからの商品タネ", memo || "");
          });
        });
      }

      if (recipeSubMode === "weekly") {
        bindV4WeeklyEvents(container, data);
      }

      if (recipeSubMode === "recipes") {
        container.querySelectorAll("[data-v4-keep-rec]").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const rec = (data.recipes || []).find((r) => r.id === btn.getAttribute("data-v4-keep-rec"));
            if (!rec) return;
            const res = STORE.toggleKeepItem?.({ kind: "recipe", targetId: rec.id, name: rec.title, img: rec.img || "", note: `${rec.timeMin || 15}分` });
            SHELL.showToast(res?.kept ? `📌 「${rec.title.slice(0, 14)}」をキープ箱に保存しました` : "キープ箱から外しました");
          });
        });
        container.querySelectorAll("[data-taste-pref]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const pref = btn.getAttribute("data-taste-pref") || "normal";
            STORE.setMyTastePref(pref);
            const labelMap = { thin: "🍃 薄め派", normal: "👌 標準", thick: "🍚 濃いめ派" };
            SHELL.showToast(`🎚️ マイ味覚を「${labelMap[pref]}」に設定しました（詳細・1週間塩分・買物へ自動反映）`);
            await renderSeason();
          });
        });
        const searchIn = container.querySelector("#rcSearchIn");
        const applyRecSearch = (val) => {
          recipeSearchQ = String(val || "");
          const qClean = recipeSearchQ.trim();
          if (qClean) {
            const hits = filterRecipeGroups(groupRecipesByParent(data.recipes || [], data.recipeReports || []), familyProfile, fridgeItems, data.householdSettings);
            if (hits.length === 0) STORE.recordUserSignal?.("season_zero_hit_search", { tab: "season", tag: qClean.slice(0, 40) });
          }
          renderSeason();
        };
        searchIn?.addEventListener("keydown", (e) => {
          if (e.key === "Enter") applyRecSearch(searchIn.value);
        });
        searchIn?.addEventListener("change", () => applyRecSearch(searchIn.value));
        container.querySelector("#rcSearchClearBtn")?.addEventListener("click", () => {
          recipeSearchQ = "";
          renderSeason();
        });
        container.querySelector("#rcTogglePantryOnly")?.addEventListener("click", () => {
          recipePantryOnly = !recipePantryOnly;
          renderSeason();
        });
        container.querySelectorAll("[data-open-household-settings]").forEach((btn) => {
          btn.addEventListener("click", () => {
            openHouseholdSettingsModal(data, btn.getAttribute("data-open-household-settings") || "pantry");
          });
        });
        container.querySelectorAll("[data-v41-filter-unlock]").forEach((btn) => {
          btn.addEventListener("click", () => {
            recipePantryOnly = false;
            recipeSearchQ = btn.getAttribute("data-v41-filter-unlock") || "";
            renderSeason();
          });
        });
        container.querySelectorAll("[data-v41-add-pantry]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const cat = btn.getAttribute("data-v41-add-pantry") || "";
            if (!cat) return;
            const curHs = STORE.getHouseholdSettings ? STORE.getHouseholdSettings() : {};
            const nextP = [{ id: `p-${Date.now()}`, category: cat, product: "", volume: "", status: "ok", url: "" }, ...(curHs.pantryItems || [])];
            STORE.saveHouseholdSettings?.({ pantryItems: nextP });
            SHELL.showToast(`🧂 「${cat}」をわが家の調味料ストックに登録しました！`);
            renderSeason();
          });
        });
        container.querySelector("#rcResetFilterBtn")?.addEventListener("click", () => {
          recipeSearchQ = "";
          recipeCatFilter = "all";
          recipeEquipFilter = "all";
          recipePantryOnly = false;
          renderSeason();
        });
        container.querySelectorAll("[data-rc-cat]").forEach((btn) => {
          btn.addEventListener("click", () => {
            recipeCatFilter = btn.getAttribute("data-rc-cat") || "all";
            renderSeason();
          });
        });
        container.querySelectorAll("[data-rc-equip]").forEach((btn) => {
          btn.addEventListener("click", () => {
            recipeEquipFilter = btn.getAttribute("data-rc-equip") || "all";
            renderSeason();
          });
        });
        container.querySelectorAll("[data-rc-sort]").forEach((btn) => {
          btn.addEventListener("click", () => {
            recipeSortMode = btn.getAttribute("data-rc-sort") || "score";
            renderSeason();
          });
        });
        container.querySelectorAll("[data-pick-variant]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const [pk, rid] = String(btn.getAttribute("data-pick-variant") || "").split("::");
            if (pk && rid) {
              selectedVariantByGroup[pk] = rid;
              renderSeason();
            }
          });
        });
        container.querySelectorAll("[data-open-recipe]").forEach((el) => {
          el.addEventListener("click", () => {
            const hit = (data.recipes || []).find((r) => r.id === el.getAttribute("data-open-recipe"));
            if (hit) openRecipeDetailModal(hit, data);
          });
        });
      }

      if (recipeSubMode === "discover") {
        container.querySelectorAll("[data-wanted-post]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const [wid, shunName, theme] = String(btn.getAttribute("data-wanted-post") || "").split("::");
            openPostRecipeModal({ wantedId: wid, shunName, title: theme || `${shunName}のお手軽レシピ` }, data);
          });
        });
        container.querySelectorAll("[data-open-detective]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const req = (data.photoRequests || []).find((x) => x.id === btn.getAttribute("data-open-detective"));
            if (req) openDetectiveDraftModal(req);
          });
        });
        container.querySelectorAll("[data-approve-draft]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const [reqId, draftId] = String(btn.getAttribute("data-approve-draft") || "").split("::");
            const res = STORE.approveDetectiveDraft(reqId, draftId);
            if (res.ok) {
              SHELL.showToast("🎉 ダブルクレジットでレシピ公開しました！（レシピ図鑑に追加済）");
              recipeSubMode = "recipes";
              await renderSeason();
            } else {
              SHELL.showToast(res.error || "承認できませんでした");
            }
          });
        });
      }

      if (recipeSubMode === "shopping") {
        container.querySelectorAll("[data-v3-info-body]").forEach((b) => b.addEventListener("click", () => openInfoHint(b.getAttribute("data-v3-info-title"), b.getAttribute("data-v3-info-body"))));
        container.querySelectorAll("[data-open-household-settings]").forEach((b) => b.addEventListener("click", () => { const t = b.getAttribute("data-open-household-settings"); openHouseholdSettingsModal(data, t && t !== "1" ? t : undefined); }));
        const weekMeals = Array.isArray(data.weeklyMenu) && data.weeklyMenu.length === 7
          ? data.weeklyMenu
          : buildPresetWeekMeals("immune");
        const shopAgg = buildAggregatedShopping(weekMeals, data.recipes || [], familyProfile.servings, fridgeItems, myTastePref);

        container.querySelector("#shCopyBtn")?.addEventListener("click", async () => {
          const lines = [`【EN•joy 1週間買物リスト（${familyProfile.servings}人前）】`];
          shopAgg.ingredients.filter((ig) => !ig.inFridge).forEach((ig) => lines.push(`□ ${ig.name} ${ig.displayAmount}`));
          (data.shoppingList || []).forEach((m) => lines.push(`□ ${m.name}${m.amount ? ` ${m.amount}` : ""}`));
          if (shopAgg.seasonings.length) {
            lines.push("", "【調味料ストック確認】");
            shopAgg.seasonings.forEach((s) => lines.push(`□ ${s.name}`));
          }
          try {
            await navigator.clipboard.writeText(lines.join("\n"));
            SHELL.showToast("📋 買物リストをコピーしました！");
          } catch {
            SHELL.showToast("クリップボードへのコピーに対応していません");
          }
        });

        const addFridgeItem = async () => {
          const inp = container.querySelector("#frAddNameIn");
          const name = (inp?.value || "").trim();
          if (!name) return;
          const next = [{ id: "fr-" + Date.now(), name, urgent: true }, ...fridgeItems.filter((x) => x.name !== name)];
          STORE.saveFridgeItems(next);
          SHELL.showToast(`🔥 「${name}」を急ぎ使い切りに登録しました（買物から除外＆動的最適化優先）`);
          await renderSeason();
        };
        container.querySelector("#frAddUrgentBtn")?.addEventListener("click", addFridgeItem);
        container.querySelector("#frAddNameIn")?.addEventListener("keydown", (e) => {
          if (e.key === "Enter") addFridgeItem();
        });
        container.querySelectorAll("[data-fr-toggle]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const id = btn.getAttribute("data-fr-toggle");
            const next = fridgeItems.map((x) => (x.id === id ? { ...x, urgent: !x.urgent } : x));
            STORE.saveFridgeItems(next);
            await renderSeason();
          });
        });
        container.querySelectorAll("[data-fr-del]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const id = btn.getAttribute("data-fr-del");
            const next = fridgeItems.filter((x) => x.id !== id);
            STORE.saveFridgeItems(next);
            SHELL.showToast("冷蔵庫在庫から削除しました");
            await renderSeason();
          });
        });
        container.querySelectorAll("[data-move-fridge]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const nm = btn.getAttribute("data-move-fridge");
            if (!nm) return;
            const next = [{ id: "fr-" + Date.now(), name: nm, urgent: false }, ...fridgeItems.filter((x) => x.name !== nm)];
            STORE.saveFridgeItems(next);
            SHELL.showToast(`🏠 「${nm}」を家にある在庫へ移動しました（買物から除外済）`);
            await renderSeason();
          });
        });

        container.querySelectorAll("[data-staple-add]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const nm = btn.getAttribute("data-staple-add");
            if (!nm) return;
            const next = [
              ...(data.shoppingList || []),
              { id: "sh-" + Date.now(), name: nm, amount: "", aisle: guessAisleByName(nm), done: false }
            ];
            await STORE.saveShoppingList(next, data.boughtChecks || {});
            SHELL.showToast(`⭐ 定番「${nm}」を買物リストへ追加しました`);
            await renderSeason();
          });
        });

        const addManualItem = async () => {
          const nameIn = container.querySelector("#shAddNameIn");
          const aisleSel = container.querySelector("#shAddAisleSel");
          const name = (nameIn?.value || "").trim();
          if (!name) return;
          const next = [
            ...(data.shoppingList || []),
            { id: "sh-" + Date.now(), name, amount: "", aisle: aisleSel?.value || "その他", done: false }
          ];
          await STORE.saveShoppingList(next, data.boughtChecks || {});
          SHELL.showToast(`🛒 「${name}」を追加しました`);
          await renderSeason();
        };
        container.querySelector("#shAddBtn")?.addEventListener("click", addManualItem);
        container.querySelector("#shAddNameIn")?.addEventListener("keydown", (e) => {
          if (e.key === "Enter") addManualItem();
        });

        container.querySelectorAll("[data-toggle-auto]").forEach((el) => {
          el.addEventListener("click", async () => {
            const key = el.getAttribute("data-toggle-auto");
            const nextChecks = { ...(data.boughtChecks || {}) };
            nextChecks[key] = !nextChecks[key];
            await STORE.saveShoppingList(data.shoppingList || [], nextChecks);
            await renderSeason();
          });
        });

        container.querySelectorAll("[data-toggle-manual]").forEach((el) => {
          el.addEventListener("click", async () => {
            const id = el.getAttribute("data-toggle-manual");
            const next = (data.shoppingList || []).map((x) => (x.id === id ? { ...x, done: !x.done } : x));
            await STORE.saveShoppingList(next, data.boughtChecks || {});
            await renderSeason();
          });
        });

        container.querySelectorAll("[data-del-manual]").forEach((btn) => {
          btn.addEventListener("click", async (e) => {
            e.stopPropagation();
            const id = btn.getAttribute("data-del-manual");
            const next = (data.shoppingList || []).filter((x) => x.id !== id);
            await STORE.saveShoppingList(next, data.boughtChecks || {});
            await renderSeason();
          });
        });

        container.querySelector("#shResetChecksBtn")?.addEventListener("click", async () => {
          const next = (data.shoppingList || []).map((x) => ({ ...x, done: false }));
          await STORE.saveShoppingList(next, {});
          SHELL.showToast("すべてのチェックを外しました");
          await renderSeason();
        });
      }
    }

    // ③ ニュース・マルシェ・調べものイベント
    if (mainSubTab === "news") {
      container.querySelectorAll("[data-nw-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = btn.getAttribute("data-nw-sub");
          if (["news", "marche", "science", "guide"].includes(m)) {
            newsSubMode = m;
            renderSeason();
          }
        });
      });
      container.querySelectorAll("[data-sci-genre]").forEach((btn) => {
        btn.addEventListener("click", () => {
          scienceGenreFilter = btn.getAttribute("data-sci-genre") || "all";
          renderSeason();
        });
      });
      container.querySelectorAll("[data-sci-toggle]").forEach((el) => {
        el.addEventListener("click", () => {
          const cid = el.getAttribute("data-sci-toggle") || "";
          expandedScienceId = expandedScienceId === cid ? "" : cid;
          renderSeason();
        });
      });
      container.querySelectorAll("[data-sci-pin]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = STORE.toggleSciencePin?.(btn.getAttribute("data-sci-pin") || "", btn.getAttribute("data-sci-g") || "");
          SHELL.showToast(res?.pinned ? "📌 ピン留め保存しました" : "ピン留めを外しました");
          renderSeason();
        });
      });
      container.querySelectorAll("[data-sci-quiz]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.getAttribute("data-sci-quiz") || "";
          const choice = btn.getAttribute("data-sci-choice") || "";
          const ans = btn.getAttribute("data-sci-ans") || "";
          STORE.recordScienceAction?.(cid, "quiz", { choice, correct: choice === ans, genre: btn.getAttribute("data-sci-g") || "" });
          renderSeason();
        });
      });
      container.querySelectorAll("[data-sci-react]").forEach((btn) => {
        btn.addEventListener("click", () => {
          STORE.recordScienceAction?.(btn.getAttribute("data-sci-react") || "", btn.getAttribute("data-sci-rtype") || "wow", { genre: btn.getAttribute("data-sci-g") || "" });
          renderSeason();
        });
      });
      container.querySelectorAll("[data-sci-search]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const kw = btn.getAttribute("data-sci-search") || "";
          mainSubTab = "recipe";
          recipeSubMode = "recipes";
          recipeCatFilter = "all";
          recipeSearchQ = kw;
          renderSeason();
        });
      });
      container.querySelectorAll("[data-mc-area]").forEach((btn) => {
        btn.addEventListener("click", () => {
          marcheAreaFilter = btn.getAttribute("data-mc-area") || "all";
          renderSeason();
        });
      });
      container.querySelectorAll("[data-nw-to-enlab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const [t, s] = String(btn.getAttribute("data-nw-to-enlab") || "").split("::");
          openCreateSeedToEnlabModal(t || "食と農ニュース", s || "");
        });
      });
      container.querySelectorAll("[data-nw-to-comm]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const t = btn.getAttribute("data-nw-to-comm") || "";
          const res = await STORE.postCommunityTweet({
            category: "tip",
            body: `📰 気になるニュース：「${t}」 #ENjoy役立ち #食と農`
          });
          SHELL.showToast(res.ok ? "💬 『みんな』へニュースをシェアしました！" : res.error || "シェアできませんでした");
        });
      });
    }
  }

  // A案再タップ：旬のもの → レシピ・献立 → ニュース・マルシェ を循環切替
  if (typeof SHELL.registerSubTabCycler === "function") {
    SHELL.registerSubTabCycler("season", () => {
      mainSubTab = mainSubTab === "seasonal" ? "recipe" : mainSubTab === "recipe" ? "news" : "seasonal";
      renderSeason();
    });
  }

  window.addEventListener("enjoy:deeplink", async (e) => {
    if (e.detail?.tab !== "season" || !e.detail?.open) return;
    const data = await STORE.getSeasonData();
    const targetId = String(e.detail.open);
    const hitRec = (data.recipes || []).find((r) => r.id === targetId);
    if (hitRec) {
      mainSubTab = "recipe";
      recipeSubMode = "recipes";
      await renderSeason();
      openRecipeDetailModal(hitRec, data);
      return;
    }
    const hitShun = (data.seasonalItems || []).find((s) => s.id === targetId);
    if (hitShun) {
      mainSubTab = "seasonal";
      await renderSeason();
      openShunDetailModal(hitShun, data.recipes || [], data);
    }
  });

  SHELL.registerBackHandler?.(
    "season",
    () => {
      if (mainSubTab === "recipe" && recipeSubMode === "weekly" && v4BuilderOpen) {
        const dr = getWorkingV4Draft({});
        if (dr.step > 1) {
          dr.step -= 1;
          persistWorkingV4Draft(true);
        } else {
          v4BuilderOpen = false;
        }
        renderSeason();
        window.scrollTo({ top: 0, behavior: "auto" });
        return true;
      }
      return false;
    },
    () => Boolean(mainSubTab === "recipe" && recipeSubMode === "weekly" && v4BuilderOpen)
  );

  window.addEventListener("enjoy:navigate", async (e) => {
    if (e.detail?.tab !== "season") return;
    v4BuilderOpen = false;
    if (e.detail.mainSubTab) mainSubTab = e.detail.mainSubTab;
    if (e.detail.recipeSubMode) recipeSubMode = e.detail.recipeSubMode;
    if (e.detail.newsSubMode) newsSubMode = e.detail.newsSubMode;
    if (e.detail.v4CurrentPane) v4CurrentPane = e.detail.v4CurrentPane;
    if (e.detail.action === "startBuilder") {
      mainSubTab = "recipe";
      recipeSubMode = "weekly";
      const base = STORE.getMealBuilderDraft ? STORE.getMealBuilderDraft() : {};
      _v4WorkingDraft = { ...base, step: 1, active: true };
      persistWorkingV4Draft(true);
      v4BuilderOpen = true;
    }
    await renderSeason();
    if (e.detail.action === "openPantrySettings") {
      const d = await STORE.getSeasonData();
      openHouseholdSettingsModal(d, "pantry");
    } else if (e.detail.action === "openFamilyModal") {
      const d = await STORE.getSeasonData();
      openFamilyProfileModal(d);
    }
  });

  SHELL.registerViewRenderer("season", renderSeason);
})();