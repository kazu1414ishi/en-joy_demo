/* =========================================================
   EN•joy 役立ち Main JS (js/base_season_main.js) v2.5
   ・上タブ3つ：旬のもの ｜ レシピ・献立 ｜ ニュース・マルシェ
     ├ ① 旬のもの：マーキー背景＋横スクロール月ダイヤル＋3列(PC4列)正方形図鑑
     │    ＋非出荷%＆規格外が多い順＋八訂カルテ(保存3枠)＋みんなの旬写真＆投票
     ├ ② レシピ・献立：リアルタイムPFC(日合計⇄7日平均)＋月〜日×朝昼夜×5スロット
     │    ＋ミスマッチ防止ピッカー＋途中分岐レシピ＆投稿＋売り場別自動合算買物＆チラシ
     └ ③ ニュース・マルシェ：農食ニュース・関西マルシェ日程・包装＆法規しらべ
   ========================================================= */

(function () {
  "use strict";

  const SEC = window.ENJOY_SECURITY;
  const STORE = window.ENJOY_STORE;
  const SHELL = window.ENJOY_SHELL;

  if (!SEC || !STORE || !SHELL) return;

  // ---------------------------------------------------------
  // 1. 画面状態 ＆ 定数定義
  // ---------------------------------------------------------
  let mainSubTab = "seasonal";        // 'seasonal' | 'recipe' | 'news'
  let selectedMonth = new Date().getMonth() + 1;
  let shunCat = "all";                // 'all' | 'veg' | 'fruit' | 'fish'
  let shunSortWaste = false;          // true で規格外（非出荷%）が多い順

  let recipeSubMode = "weekly";       // 'weekly'(初期:1週間&栄養) | 'recipes' | 'shopping'
  let recipeCatFilter = "all";        // 'all' | 'main' | 'side' | 'soup' | 'staple' | 'prep' | 'branch'
  let recipeSearchQ = "";
  let selectedDayIdx = 0;             // 0=月 〜 6=日
  let selectedMealKey = "dinner";     // 'breakfast' | 'lunch' | 'dinner'
  let nutScope = "day";               // 'day' | 'week'

  let newsSubMode = "news";           // 'news' | 'marche' | 'guide'
  let marcheAreaFilter = "all";       // 'all' | '枚方' | '寝屋川' | '大阪' | '京都'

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

  function safeImgSrc(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^data:image\/(webp|png|jpeg|svg\+xml);/i.test(raw)) return raw;
    return SEC.sanitizeUrl(raw);
  }

  function openSafeModal(title, html, onMount) {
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
  // 2. リアルタイムPFC・栄養計算 ＆ 7日献立プリセット・自動合算エンジン
  // ---------------------------------------------------------
  function createEmptyMeal() {
    return { main: "", side: "", soup: "", staple: "", extras: [] };
  }

  function buildPresetWeekMeals(goal) {
    const bfJp = () => ({ main: "rec-m-morning-salmon", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"] });
    const bfWest = () => ({ main: "rec-m-morning-egg", side: "", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-3"] });

    if (goal === "protein") {
      return [
        { breakfast: bfJp(),   lunch: { main: "rec-4", side: "rec-side-4", soup: "", staple: "stp-zakkoku", extras: [] }, dinner: { main: "rec-2", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-2"] } },
        { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-1", side: "rec-side-3", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-7", side: "rec-side-4", soup: "rec-soup-tomato", staple: "stp-rice", extras: [] } },
        { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-base-a", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"] } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-3", side: "rec-side-1", soup: "rec-base-b", staple: "stp-toast", extras: [] } },
        { breakfast: bfWest(), lunch: { main: "rec-6", side: "", soup: "rec-5", staple: "stp-udon", extras: [] }, dinner: { main: "rec-4", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-rice", extras: [] } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-2", side: "rec-side-3", soup: "rec-5", staple: "stp-zakkoku", extras: ["rec-prep-2"] } }
      ];
    }
    if (goal === "rescue") {
      return [
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-base-a", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-1"] } },
        { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-4", side: "rec-side-2", soup: "rec-base-b", staple: "stp-rice", extras: ["rec-prep-2"] } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-6", side: "rec-side-3", soup: "rec-soup-tomato", staple: "stp-zakkoku", extras: [] } },
        { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-1", side: "rec-side-1", soup: "rec-5", staple: "stp-rice", extras: ["rec-prep-1"] } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-2", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-2"] } },
        { breakfast: bfWest(), lunch: { main: "rec-base-a", side: "", soup: "rec-base-b", staple: "stp-udon", extras: [] }, dinner: { main: "rec-7", side: "rec-side-1", soup: "rec-soup-tomato", staple: "stp-rice", extras: [] } },
        { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-6", side: "rec-side-4", soup: "rec-5", staple: "stp-zakkoku", extras: ["rec-prep-2"] } }
      ];
    }
    return [
      { breakfast: bfJp(),   lunch: { main: "rec-m-morning-egg", side: "rec-side-1", soup: "rec-soup-tomato", staple: "stp-toast", extras: [] }, dinner: { main: "rec-1", side: "rec-side-2", soup: "rec-soup-1", staple: "stp-zakkoku", extras: ["rec-prep-2"] } },
      { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-base-a", side: "rec-side-1", soup: "rec-soup-1", staple: "stp-rice", extras: ["rec-prep-1"] } },
      { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-7", side: "rec-side-4", soup: "rec-base-b", staple: "stp-zakkoku", extras: [] } },
      { breakfast: bfWest(), lunch: createEmptyMeal(), dinner: { main: "rec-3", side: "rec-side-1", soup: "rec-soup-tomato", staple: "stp-toast", extras: ["rec-prep-2"] } },
      { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-2", side: "rec-side-3", soup: "rec-5", staple: "stp-rice", extras: [] } },
      { breakfast: bfWest(), lunch: { main: "rec-4", side: "", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] }, dinner: { main: "rec-6", side: "rec-side-2", soup: "rec-5", staple: "stp-rice", extras: ["rec-prep-2"] } },
      { breakfast: bfJp(),   lunch: createEmptyMeal(), dinner: { main: "rec-1", side: "rec-side-4", soup: "rec-soup-1", staple: "stp-zakkoku", extras: [] } }
    ];
  }

  function getMealRecipeIds(mealObj) {
    if (!mealObj) return [];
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

  function getMealKcal(mealObj, recipes) {
    return getMealRecipeIds(mealObj).reduce((sum, id) => {
      const r = recipes.find((x) => x.id === id);
      return sum + Number(r?.kcal || 0);
    }, 0);
  }

  function sumNutritionForIds(ids, recipes) {
    const out = { kcal: 0, p: 0, f: 0, c: 0, saltG: 0, vitD: 0, vitC: 0, iron: 0, fiber: 0, calc: 0 };
    ids.forEach((id) => {
      const r = recipes.find((x) => x.id === id);
      if (!r) return;
      out.kcal  += Number(r.kcal || 0);
      out.p     += Number(r.p || 0);
      out.f     += Number(r.f || 0);
      out.c     += Number(r.c || 0);
      out.saltG += Number(r.saltG || 0);
      out.vitD  += Number(r.vitD || 0);
      out.vitC  += Number(r.vitC || 0);
      out.iron  += Number(r.iron || 0);
      out.fiber += Number(r.fiber || 0);
      out.calc  += Number(r.calc || 0);
    });
    return out;
  }

  function computeNutritionSummary(weekMeals, recipes, scope, dayIdx) {
    let acc;
    if (scope === "day") {
      acc = sumNutritionForIds(getDayRecipeIds(weekMeals[dayIdx]), recipes);
    } else {
      const activeDays = weekMeals.map(getDayRecipeIds).filter((ids) => ids.length > 0);
      const denom = Math.max(1, activeDays.length);
      const raw = sumNutritionForIds(activeDays.flat(), recipes);
      acc = {
        kcal: raw.kcal / denom, p: raw.p / denom, f: raw.f / denom, c: raw.c / denom, saltG: raw.saltG / denom,
        vitD: raw.vitD / denom, vitC: raw.vitC / denom, iron: raw.iron / denom, fiber: raw.fiber / denom, calc: raw.calc / denom
      };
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
    if (acc.kcal < 450) advice = "まだ品数が少なめです。朝や昼の主食・みそ汁も追加すると1日の栄養が見えます！";
    else if (vitD < 60) advice = "冬に不足しがちなビタミンDが少なめ。主菜に「寒ぶり」「鮭」、＋追加に「じゃこふりかけ」がおすすめ！";
    else if (vitC < 65) advice = "ビタミンCをプラスしたいところ。副菜に「みかんコールスロー」や＋追加に「完熟みかん」を足すと◎";
    else if (iron < 60) advice = "冷え対策の鉄分がやや不足ぎみ。「ほうれん草のおひたし」や「牡蠣グラタン」を追加してみて！";
    else if (acc.saltG > 7.5) advice = `塩分がやや高め（約${acc.saltG.toFixed(1)}g）。ゆず皮や生姜など香りを活かして減塩バランスを整えよう！`;

    return {
      kcal: Math.round(acc.kcal), p: Math.round(acc.p), f: Math.round(acc.f), c: Math.round(acc.c),
      saltG: Number(acc.saltG.toFixed(1)),
      pPct, fPct, cPct, vitD, vitC, iron, fiber, calc, advice
    };
  }

  function buildAggregatedShopping(weekMeals, recipes) {
    const ingMap = new Map();
    const seasMap = new Map();
    let totalDishes = 0;

    (weekMeals || []).forEach((dayObj) => {
      getDayRecipeIds(dayObj).forEach((rid) => {
        const rec = recipes.find((x) => x.id === rid);
        if (!rec) return;
        totalDishes += 1;
        (rec.ingredients || []).forEach((ig) => {
          const aisle = normalizeAisle(ig.aisle);
          const unit = ig.unit || "";
          const key = `${aisle}__${ig.name}__${unit}`;
          const prev = ingMap.get(key) || { name: ig.name, qty: 0, unit, aisle, priority: ig.priority || "low" };
          prev.qty = Math.round((prev.qty + (Number(ig.qty) || 0)) * 100) / 100;
          ingMap.set(key, prev);
        });
        (rec.seasonings || []).forEach((sg) => {
          const prev = seasMap.get(sg.name) || { name: sg.name, uses: 0 };
          prev.uses += 1;
          seasMap.set(sg.name, prev);
        });
      });
    });

    return {
      ingredients: Array.from(ingMap.values()),
      seasonings: Array.from(seasMap.values()),
      totalDishes
    };
  }

  // ---------------------------------------------------------
  // 3. ① 旬のもの（マーキー背景＋横スクロール月ダイヤル＋3列正方形図鑑＋カルテ＋旬写真投票）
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
          <div class="season-sub">${selMonth}月の旬の者たち（${monthItems.length}品・タップで八訂栄養＆非出荷目安）</div>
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

  function openShunDetailModal(item, recipes, data) {
    if (!item) return;
    const src = safeImgSrc(item.img);
    const relRecipes = (recipes || []).filter((r) => (r.shunIds || []).includes(item.id));
    const nutris = Array.isArray(item.nutrients) ? item.nutrients : [];

    openSafeModal(
      `${item.name}（${(item.months || []).join("・")}月・${item.catLabel}）`,
      `
        ${src ? `<img src="${SEC.escapeHtml(src)}" alt="" style="width:100%;max-height:190px;object-fit:cover;border-radius:14px;display:block;border:1px solid var(--line);" />` : ""}
        <div class="muted-text" style="font-size:12px;font-weight:800;">📍 主産地：${SEC.escapeHtml(item.area || "")} ／ ${SEC.escapeHtml(item.topNutri || "")}</div>
        <p style="margin:0;font-size:13px;line-height:1.6;">${SEC.escapeHtml(item.desc || "")}</p>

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
          recipeSearchQ = String(item.name || "").replace(/冬|霜降り|ちぢみ|新|香り|完熟|蜜入り|冬至|寒|真|熟成|春|朝掘り|泉州|初|戻り/g, "").split("（")[0].slice(0, 10);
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
  // === PART 1 END（このすぐ下に Part 2 を貼り付け） ===
  // ---------------------------------------------------------
  // 4. ② レシピ・献立（1週間5スロット＆PFC ｜ レシピ図鑑 ｜ 自動合算買物＆チラシ）
  // ---------------------------------------------------------
  function cloneWeekMeals(weekMeals) {
    return (weekMeals || []).map((d) => ({
      breakfast: {
        main: d?.breakfast?.main || "",
        side: d?.breakfast?.side || "",
        soup: d?.breakfast?.soup || "",
        staple: d?.breakfast?.staple || "",
        extras: [...(d?.breakfast?.extras || [])]
      },
      lunch: {
        main: d?.lunch?.main || "",
        side: d?.lunch?.side || "",
        soup: d?.lunch?.soup || "",
        staple: d?.lunch?.staple || "",
        extras: [...(d?.lunch?.extras || [])]
      },
      dinner: {
        main: d?.dinner?.main || "",
        side: d?.dinner?.side || "",
        soup: d?.dinner?.soup || "",
        staple: d?.dinner?.staple || "",
        extras: [...(d?.dinner?.extras || [])]
      }
    }));
  }

  function filterRecipes(list) {
    const q = recipeSearchQ.trim().toLowerCase();
    return (list || []).filter((r) => {
      if (recipeCatFilter !== "all") {
        if (recipeCatFilter === "branch") {
          if (!r.hasBranch && !r.baseGroupId) return false;
        } else if (r.dishType !== recipeCatFilter) {
          return false;
        }
      }
      if (q) {
        const ingText = (r.ingredients || []).map((i) => i.name).join(" ");
        const blob = `${r.title} ${r.dishLabel || ""} ${ingText} ${r.author || ""}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }

  function buildRecipeTabHtml(data) {
    const allRecipes = data.recipes || [];
    const weekMeals = Array.isArray(data.weeklyMenu) && data.weeklyMenu.length === 7
      ? data.weeklyMenu
      : buildPresetWeekMeals("immune");
    const weekGoal = data.weekGoal || "immune";
    const manualList = data.shoppingList || [];
    const boughtChecks = data.boughtChecks || {};
    const shopAgg = buildAggregatedShopping(weekMeals, allRecipes);

    const openAutoCnt = shopAgg.ingredients.filter((ig) => !boughtChecks[`ing-${ig.name}-${ig.unit}`]).length;
    const openManualCnt = manualList.filter((m) => !m.done).length;
    const totalOpenShop = openAutoCnt + openManualCnt;

    const toolbar = `
      <div class="season-toolbar">
        <div class="season-seg" role="tablist" aria-label="レシピ・献立切替">
          <button type="button" class="season-seg-btn ${recipeSubMode === "weekly" ? "active" : ""}" data-rc-sub="weekly">📅 1週間＆栄養</button>
          <button type="button" class="season-seg-btn ${recipeSubMode === "recipes" ? "active" : ""}" data-rc-sub="recipes">🍳 レシピ (${allRecipes.length})</button>
          <button type="button" class="season-seg-btn ${recipeSubMode === "shopping" ? "active" : ""}" data-rc-sub="shopping">🛒 買物 (${totalOpenShop})</button>
        </div>
        ${
          recipeSubMode === "recipes"
            ? `<button type="button" class="season-action-btn" id="rcPostBtn">＋ レシピ投稿</button>`
            : recipeSubMode === "shopping"
              ? `<button type="button" class="season-action-btn" id="shCopyBtn">📋 リストコピー</button>`
              : `<button type="button" class="season-action-btn" id="rcQuickPostBtn">＋ レシピ投稿</button>`
        }
      </div>
    `;

    // ① 1週間＆リアルタイムPFC（月〜日 × 朝・昼・夜 × 5スロット）
    if (recipeSubMode === "weekly") {
      const dayObj = weekMeals[selectedDayIdx] || { breakfast: createEmptyMeal(), lunch: createEmptyMeal(), dinner: createEmptyMeal() };
      const mealObj = dayObj[selectedMealKey] || createEmptyMeal();
      const nut = computeNutritionSummary(weekMeals, allRecipes, nutScope, selectedDayIdx);
      const fiberCalcAvg = Math.round((nut.fiber + nut.calc) / 2);

      return `
        ${toolbar}

        <section class="season-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:14px;">✨ リアルタイム栄養バランス</strong>
            <div class="season-scope-pill" role="tablist">
              <button type="button" class="season-scope-btn ${nutScope === "day" ? "active" : ""}" data-nut-scope="day">${DAYS_JP[selectedDayIdx]}曜合計</button>
              <button type="button" class="season-scope-btn ${nutScope === "week" ? "active" : ""}" data-nut-scope="week">7日平均</button>
            </div>
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:900;margin-bottom:4px;">
              <span>🔥 ${nut.kcal}kcal ／ 🧂 塩分 ${nut.saltG}g</span>
              <span>P:${nut.p}g / F:${nut.f}g / C:${nut.c}g</span>
            </div>
            <div class="season-pfc-bar">
              <div class="season-pfc-p" style="width:${nut.pPct}%;"></div>
              <div class="season-pfc-f" style="width:${nut.fPct}%;"></div>
              <div class="season-pfc-c" style="width:${nut.cPct}%;"></div>
            </div>
            <div class="season-pfc-legend">
              <span style="color:#EA580C;">P(たんぱく) ${nut.pPct}%</span>
              <span style="color:#CA8A04;">F(脂質) ${nut.fPct}%</span>
              <span style="color:#2563EB;">C(炭水化物) ${nut.cPct}%</span>
            </div>
          </div>

          <div class="season-nutri-grid">
            <div class="season-nutri-item">
              <div style="display:flex;justify-content:space-between;"><span>ビタミンD</span><span>${nut.vitD}%</span></div>
              <div class="season-nutri-track"><div class="season-nutri-fill is-orange" style="width:${nut.vitD}%;"></div></div>
            </div>
            <div class="season-nutri-item">
              <div style="display:flex;justify-content:space-between;"><span>ビタミンC</span><span>${nut.vitC}%</span></div>
              <div class="season-nutri-track"><div class="season-nutri-fill" style="width:${nut.vitC}%;"></div></div>
            </div>
            <div class="season-nutri-item">
              <div style="display:flex;justify-content:space-between;"><span>鉄分</span><span>${nut.iron}%</span></div>
              <div class="season-nutri-track"><div class="season-nutri-fill is-orange" style="width:${nut.iron}%;"></div></div>
            </div>
            <div class="season-nutri-item">
              <div style="display:flex;justify-content:space-between;"><span>食物繊維・Ca</span><span>${fiberCalcAvg}%</span></div>
              <div class="season-nutri-track"><div class="season-nutri-fill" style="width:${fiberCalcAvg}%;"></div></div>
            </div>
          </div>

          <div class="season-advice-box">${SEC.escapeHtml(nut.advice)}</div>

          <div class="season-chip-rail" style="padding-bottom:0;">
            <span class="muted-text" style="font-size:11px;font-weight:800;white-space:nowrap;">7日自動編成：</span>
            <button type="button" class="season-chip ${weekGoal === "immune" ? "active" : ""}" data-wk-goal="immune">🛡️ 免疫VitD/C</button>
            <button type="button" class="season-chip ${weekGoal === "protein" ? "active" : ""}" data-wk-goal="protein">💪 高たんぱく</button>
            <button type="button" class="season-chip ${weekGoal === "rescue" ? "active" : ""}" data-wk-goal="rescue">♻️ レスキュー分岐</button>
          </div>
        </section>

        <div class="season-day-strip" role="tablist" aria-label="曜日選択">
          ${DAYS_JP.map((d, idx) => {
            const obj = weekMeals[idx] || {};
            const hasB = getMealRecipeIds(obj.breakfast).length > 0;
            const hasL = getMealRecipeIds(obj.lunch).length > 0;
            const hasD = getMealRecipeIds(obj.dinner).length > 0;
            return `
              <button type="button" class="season-day-pill ${idx === selectedDayIdx ? "active" : ""}" data-wk-day="${idx}">
                <strong>${d}</strong>
                <span class="season-day-dots" title="左から朝・昼・夜">
                  <i class="${hasB ? "on" : ""}"></i><i class="${hasL ? "on" : ""}"></i><i class="${hasD ? "on" : ""}"></i>
                </span>
              </button>
            `;
          }).join("")}
        </div>

        <section class="season-card">
          <div class="season-meal-tabs" role="tablist" aria-label="時間帯選択">
            ${MEAL_DEFS.map((m) => {
              const mkcal = getMealKcal(dayObj[m.key], allRecipes);
              return `
                <button type="button" class="season-meal-tab ${m.key === selectedMealKey ? "active" : ""}" data-wk-meal="${m.key}">
                  <span>${DAYS_JP[selectedDayIdx]}・${m.label}</span>
                  <span class="season-meal-kcal">${mkcal > 0 ? `${mkcal}kcal` : "未設定"}</span>
                </button>
              `;
            }).join("")}
          </div>

          <div class="season-slot-list">
            ${SLOT_DEFS.map((sl) => {
              const rid = mealObj[sl.key];
              const rec = rid ? allRecipes.find((x) => x.id === rid) : null;
              if (!rec) {
                return `
                  <div class="season-slot-row is-empty" data-open-slot="${sl.key}">
                    <span class="season-slot-role ${sl.key}">${sl.label}</span>
                    <div class="season-slot-info"><span class="muted-text" style="font-size:12px;">＋ タップして${sl.label}を選ぶ（相性フィルタ済）</span></div>
                    <span class="season-badge">選ぶ</span>
                  </div>
                `;
              }
              const src = safeImgSrc(rec.img);
              return `
                <div class="season-slot-row" data-open-slot="${sl.key}">
                  <span class="season-slot-role ${sl.key}">${sl.label}</span>
                  ${src ? `<img class="season-slot-thumb" src="${SEC.escapeHtml(src)}" alt="" data-slot-detail="${SEC.escapeHtml(rec.id)}" title="作り方を表示" />` : ""}
                  <div class="season-slot-info">
                    <div class="season-slot-title">${SEC.escapeHtml(rec.title)}</div>
                    <div class="season-slot-meta">${Number(rec.kcal || 0)}kcal ・ P${Number(rec.p || 0)}g / F${Number(rec.f || 0)}g / C${Number(rec.c || 0)}g</div>
                  </div>
                  <button type="button" class="season-del-x" data-clear-slot="${sl.key}" aria-label="${sl.label}を外す">✕</button>
                </div>
              `;
            }).join("")}

            ${(mealObj.extras || [])
              .map((rid, eIdx) => {
                const rec = allRecipes.find((x) => x.id === rid);
                if (!rec) return "";
                const src = safeImgSrc(rec.img);
                return `
                  <div class="season-slot-row" data-open-recipe="${SEC.escapeHtml(rec.id)}">
                    <span class="season-slot-role extra">＋追加</span>
                    ${src ? `<img class="season-slot-thumb" src="${SEC.escapeHtml(src)}" alt="" />` : ""}
                    <div class="season-slot-info">
                      <div class="season-slot-title">${SEC.escapeHtml(rec.title)}</div>
                      <div class="season-slot-meta">${Number(rec.kcal || 0)}kcal ・ P${Number(rec.p || 0)}g / VitC ${Number(rec.vitC || 0)}%</div>
                    </div>
                    <button type="button" class="season-del-x" data-rm-extra="${eIdx}" aria-label="追加品を外す">✕</button>
                  </div>
                `;
              })
              .join("")}

            <button type="button" class="season-slot-add-btn" id="wkAddExtraBtn">＋ もう1品追加（作り置き・小鉢・果物など）</button>
          </div>

          <button type="button" class="btn btn-primary btn-full" id="wkGoShopBtn">🛒 全7日（計${shopAgg.totalDishes}品）の買物リストを見る</button>
        </section>

        <div class="season-notice-box">
          ※栄養価（エネルギー・PFC・ビタミン・塩分）は日本食品標準成分表（八訂）に基づく自動試算の目安値です。
        </div>
      `;
    }

    // ② レシピ図鑑（途中分岐＆カテゴリ絞込＆ユーザー投稿）
    if (recipeSubMode === "recipes") {
      const visible = filterRecipes(allRecipes);
      const cats = [
        ["all", "すべて"],
        ["main", "主菜"],
        ["side", "副菜"],
        ["soup", "みそ汁・汁物"],
        ["staple", "ご飯・主食"],
        ["prep", "作り置き"],
        ["branch", "🔀 途中分岐"]
      ];

      return `
        ${toolbar}
        <div style="display:flex;gap:6px;">
          <input id="rcSearchIn" class="field-input" type="search" value="${SEC.escapeHtml(recipeSearchQ)}" placeholder="食材・料理名で検索（例：大根、みかん、白菜）" />
          ${recipeSearchQ ? `<button type="button" class="btn btn-soft btn-sm" id="rcSearchClearBtn">✕</button>` : ""}
        </div>

        <div class="season-chip-rail" role="tablist" aria-label="レシピ分類">
          ${cats
            .map(
              ([k, l]) =>
                `<button type="button" class="season-chip ${recipeCatFilter === k ? "active" : ""}" data-rc-cat="${k}">${SEC.escapeHtml(l)}</button>`
            )
            .join("")}
        </div>

        ${
          visible.length
            ? visible
                .map((r) => {
                  const src = safeImgSrc(r.img);
                  const hasBr = Boolean(r.hasBranch || r.baseGroupId);
                  return `
                    <article class="season-rec-card">
                      <div class="season-rec-top" data-open-recipe="${SEC.escapeHtml(r.id)}">
                        ${src ? `<img class="season-rec-img" src="${SEC.escapeHtml(src)}" alt="" loading="lazy" />` : ""}
                        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                            <span class="season-dish-badge ${SEC.escapeHtml(r.dishType || "main")}">${SEC.escapeHtml(r.dishLabel || "主菜")}</span>
                            <span class="muted-text" style="font-size:11px;">⏱ ${Number(r.timeMin || 15)}分 ・ 冷蔵${Number(r.keepDays || 2)}日</span>
                          </div>
                          <strong style="font-size:14px;line-height:1.35;">${SEC.escapeHtml(r.title)}</strong>
                          <div class="muted-text" style="font-size:11.5px;">🔥 ${Number(r.kcal || 0)}kcal ・ P${Number(r.p || 0)}g / F${Number(r.f || 0)}g / C${Number(r.c || 0)}g</div>
                        </div>
                      </div>
                      ${
                        hasBr
                          ? `<div class="season-branch-banner" data-open-recipe="${SEC.escapeHtml(r.id)}"><span>🔀 ${SEC.escapeHtml(r.branchTitle || "途中分岐アレンジ対応")}</span><span>分岐を見る ➔</span></div>`
                          : ""
                      }
                    </article>
                  `;
                })
                .join("")
            : `<div class="home-empty-card"><p style="margin:0;font-weight:800;">条件に合うレシピが見つかりません</p><button type="button" class="btn btn-soft btn-sm" id="rcResetFilterBtn">条件をリセット</button></div>`
        }

        <div class="season-notice-box">
          ※栄養価は日本食品標準成分表（八訂）に基づく自動試算の目安値です。
        </div>
      `;
    }

    // ③ スーパー買物リスト（7日献立の自動合算＋手入力＋売り場別＋近所チラシ＋楽天/Amazon）
    const areaShort = getAreaShort(data.myArea);
    const areaQ = encodeURIComponent(areaShort);

    const aisleMap = new Map();
    AISLE_ORDER.forEach((a) => aisleMap.set(a, []));

    shopAgg.ingredients.forEach((ig) => {
      const key = `ing-${ig.name}-${ig.unit}`;
      aisleMap.get(normalizeAisle(ig.aisle)).push({
        isManual: false,
        key,
        name: ig.name,
        amount: `${ig.qty}${ig.unit}`,
        done: Boolean(boughtChecks[key]),
        priority: ig.priority || "low"
      });
    });

    manualList.forEach((m) => {
      aisleMap.get(normalizeAisle(m.aisle)).push({
        isManual: true,
        id: m.id,
        name: m.name,
        amount: m.amount || "",
        done: Boolean(m.done),
        priority: "low"
      });
    });

    const aisleHtml = Array.from(aisleMap.entries())
      .filter(([, rows]) => rows.length > 0)
      .map(
        ([aisle, rows]) => `
        <section class="season-aisle-card">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <strong style="font-size:13px;color:var(--green);">🏷️ ${SEC.escapeHtml(aisle)}（残 ${rows.filter((x) => !x.done).length}/${rows.length}）</strong>
          </div>
          ${rows
            .map((row) => {
              const urls = buildOpsAffUrls(row.priority === "high" ? `${row.name} 訳あり` : row.name);
              const toggleAttr = row.isManual
                ? `data-toggle-manual="${SEC.escapeHtml(row.id)}"`
                : `data-toggle-auto="${SEC.escapeHtml(row.key)}"`;
              return `
                <div class="season-buy-row ${row.done ? "is-done" : ""}">
                  <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer;" ${toggleAttr}>
                    <span>${row.done ? "✅" : "⬜"}</span>
                    <strong class="buy-name" style="font-size:13px;">${SEC.escapeHtml(row.name)}</strong>
                    ${row.amount ? `<span class="muted-text" style="font-size:11.5px;">${SEC.escapeHtml(row.amount)}</span>` : ""}
                  </div>
                  <div class="season-aff-btns">
                    <a class="season-aff-mini rakuten" href="${SEC.escapeHtml(urls.rakuten)}" target="_blank" rel="noopener noreferrer">楽天</a>
                    <a class="season-aff-mini amazon" href="${SEC.escapeHtml(urls.amazon)}" target="_blank" rel="noopener noreferrer">Amazon</a>
                    ${row.isManual ? `<button type="button" class="season-del-x" style="width:22px;height:22px;font-size:10px;" data-del-manual="${SEC.escapeHtml(row.id)}" aria-label="削除">✕</button>` : ""}
                  </div>
                </div>
              `;
            })
            .join("")}
        </section>
      `
      )
      .join("");

    const seasHtml = shopAgg.seasonings.length
      ? `
        <section class="season-aisle-card">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <strong style="font-size:13px;color:var(--ink);">🧂 調味料・ストック確認（${shopAgg.seasonings.length}品）</strong>
            <span class="muted-text" style="font-size:11px;">切らしていなければチェック</span>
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
                    <span class="muted-text" style="font-size:11px;">(${sg.uses}品で使用)</span>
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

    const hasAnyDone = manualList.some((x) => x.done) || Object.values(boughtChecks).some(Boolean);

    return `
      ${toolbar}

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

      <section class="season-card" style="padding:11px 12px;">
        <div class="season-shop-add-bar">
          <input id="shAddNameIn" class="field-input" maxlength="48" placeholder="メモ追加（例：牛乳、卵、キッチンペーパー）" />
          <select id="shAddAisleSel" class="field-select" style="width:104px;">
            ${AISLE_ORDER.map((a) => `<option value="${SEC.escapeHtml(a)}">${SEC.escapeHtml(a)}</option>`).join("")}
          </select>
          <button type="button" class="btn btn-primary btn-sm" id="shAddBtn">追加</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span class="muted-text" style="font-size:11px;">📶 朝昼夜計${shopAgg.totalDishes}品から自動合算・オフライン対応</span>
          ${hasAnyDone ? `<button type="button" class="btn btn-soft btn-sm" style="min-height:26px;padding:2px 9px;font-size:11px;" id="shResetChecksBtn">チェックを戻す</button>` : ""}
        </div>
      </section>

      ${aisleHtml || `<div class="home-empty-card"><p style="margin:0;font-weight:800;">買い物リストは空です</p><p class="muted-text" style="margin:0;">1週間献立に料理を入れると食材が自動合算されます。</p></div>`}
      ${seasHtml}

      <div class="season-notice-box">
        ※買い物リスト内の楽天・AmazonリンクはPR／アフィリエイトリンクを含みます（確定利益の一部は翌月のマルシェ送料無料枠・サーバー運営費へ還元されます）。
      </div>
    `;
  }

  function openSlotPickerModal(dayIdx, mealKey, slotKey, isExtraAdd, data) {
    const recipes = data.recipes || [];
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
        const score = (fitsMeal ? 10 : 0) + (fitsStyle ? 6 : 0) - (alreadyUsed ? 4 : 0);
        return { r, fitsMeal, fitsStyle, alreadyUsed, score };
      })
      .sort((a, b) => b.score - a.score);

    openSafeModal(
      `${DAYS_JP[dayIdx]}曜・${mealDef.label}の「${slotLabel}」を選ぶ`,
      `
        <p class="muted-text" style="margin:0;font-size:12px;">
          ${mealDef.label}の時間帯${mealStyle !== "any" ? `・主菜テイスト（${mealStyle === "jp" ? "和食" : "洋食"}）` : ""}に合う「${SEC.escapeHtml(slotLabel)}」を優先表示しています。選ぶとPFC＆買物リストへ即反映されます。
        </p>
        ${
          curRec
            ? `<button type="button" class="btn btn-soft btn-full" id="spViewCurrentBtn">📖 現在セット中「${SEC.escapeHtml(curRec.title)}」の作り方を見る</button>`
            : ""
        }
        ${
          !isExtraAdd
            ? `<button type="button" class="btn btn-soft btn-full" id="spClearSlotBtn" style="justify-content:space-between;"><span>なし（この枠をスキップ）</span><span>外す</span></button>`
            : ""
        }
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${candidates
            .map(({ r, fitsMeal, fitsStyle, alreadyUsed }) => {
              const src = safeImgSrc(r.img);
              return `
                <button type="button" class="season-slot-row" style="width:100%;text-align:left;" data-pick-rec="${SEC.escapeHtml(r.id)}">
                  ${src ? `<img class="season-slot-thumb" src="${SEC.escapeHtml(src)}" alt="" />` : ""}
                  <div class="season-slot-info">
                    <div class="season-slot-title">${SEC.escapeHtml(r.title)}</div>
                    <div class="season-slot-meta">${Number(r.kcal || 0)}kcal ・ P${Number(r.p || 0)}g / F${Number(r.f || 0)}g / C${Number(r.c || 0)}g ・ VitD ${Number(r.vitD || 0)}%</div>
                    <div style="display:flex;gap:4px;margin-top:3px;">
                      ${fitsMeal && fitsStyle ? `<span class="season-badge is-orange">相性◎おすすめ</span>` : ""}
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
            if (isExtraAdd) {
              weekMeals[dayIdx][mealKey].extras.push(rid);
            } else {
              weekMeals[dayIdx][mealKey][slotKey] = rid;
            }
            STORE.saveWeeklyMenu(weekMeals, data.weekGoal);
            SHELL.closeModal();
            SHELL.showToast("✨ 献立を更新しました（PFC＆買物リスト自動反映）");
            await renderSeason();
          });
        });
      }
    );
  }

  function openRecipeDetailModal(r, data) {
    if (!r) return;
    const recipes = data.recipes || [];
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

    openSafeModal(
      `🍳 ${r.title}`,
      `
        ${src ? `<img src="${SEC.escapeHtml(src)}" alt="" style="width:100%;max-height:180px;object-fit:cover;border-radius:14px;display:block;border:1px solid var(--line);" />` : ""}
        <div class="card" style="padding:10px 12px;background:#FAF7F2;">
          <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:900;margin-bottom:5px;">
            <span>🔥 ${Number(r.kcal || 0)}kcal ／ 塩分${Number(r.saltG || 0)}g ／ ${Number(r.timeMin || 15)}分</span>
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
            ${(r.sharedSteps || []).map((s) => `<div>・${SEC.escapeHtml(s)}</div>`).join("")}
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

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="season-item-tips">
            <strong>食材（合算対象）</strong>
            ${(r.ingredients || []).map((i) => `<div>・${SEC.escapeHtml(i.name)} ${i.qty ?? ""}${SEC.escapeHtml(i.unit || "")}</div>`).join("") || "<div>-</div>"}
          </div>
          <div class="season-item-tips">
            <strong>調味料（ストック確認）</strong>
            ${(r.seasonings || []).map((s) => `<div>・${SEC.escapeHtml(s.name)} ${SEC.escapeHtml(s.qtyText || "")}</div>`).join("") || "<div class=\"muted-text\">なし</div>"}
          </div>
        </div>

        <div class="season-item-tips">
          <strong>作り方</strong>
          ${(r.steps || []).map((s, idx) => `<div><strong>${idx + 1}.</strong> ${SEC.escapeHtml(s)}</div>`).join("")}
        </div>

        <div class="season-notice-box">※日本食品標準成分表（八訂）に基づく自動試算の目安値です。</div>

        <button type="button" class="btn btn-primary btn-full" id="rcDetailSetSlotBtn">
          ＋ ${curDay}曜・${curMealLabel}の「${SEC.escapeHtml(r.dishLabel || "主菜")}」枠へセットする
        </button>
      `,
      (b) => {
        b.querySelectorAll("[data-open-lk]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const target = recipes.find((x) => x.id === btn.getAttribute("data-open-lk"));
            if (target) openRecipeDetailModal(target, data);
          });
        });
        b.querySelector("#rcDetailSetSlotBtn")?.addEventListener("click", async () => {
          const weekMeals = cloneWeekMeals(data.weeklyMenu || buildPresetWeekMeals("immune"));
          const mealObj = weekMeals[selectedDayIdx][selectedMealKey];
          if (r.dishType === "prep") {
            mealObj.extras.push(r.id);
          } else if (["main", "side", "soup", "staple"].includes(r.dishType)) {
            mealObj[r.dishType] = r.id;
          } else {
            mealObj.main = r.id;
          }
          STORE.saveWeeklyMenu(weekMeals, data.weekGoal);
          SHELL.closeModal();
          mainSubTab = "recipe";
          recipeSubMode = "weekly";
          SHELL.showToast(`${curDay}曜・${curMealLabel}へセットしました（PFC＆買物リスト更新）`);
          await renderSeason();
        });
      }
    );
  }

  function openPostRecipeModal() {
    openSafeModal(
      "🍳 レシピを投稿する（途中分岐対応）",
      `
        <div><label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">レシピ名</label><input id="prTitleIn" class="field-input" maxlength="70" placeholder="例：冬大根と豚こまのほっこり甘辛炒め" /></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div>
            <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">料理スロット</label>
            <select id="prDishSel" class="field-select">
              <option value="main">主菜</option>
              <option value="side">副菜</option>
              <option value="soup">みそ汁・汁物</option>
              <option value="staple">ご飯・主食</option>
              <option value="prep">作り置き・小鉢</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">テイスト</label>
            <select id="prStyleSel" class="field-select">
              <option value="jp">和食</option>
              <option value="west">洋食</option>
              <option value="any">どちらでも</option>
            </select>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
          <div><label style="font-weight:800;font-size:11px;">調理時間(分)</label><input id="prTimeIn" class="field-input" type="number" min="1" value="15" /></div>
          <div><label style="font-weight:800;font-size:11px;">カロリー目安</label><input id="prKcalIn" class="field-input" type="number" min="40" value="320" /></div>
          <div><label style="font-weight:800;font-size:11px;">食塩相当量(g)</label><input id="prSaltIn" class="field-input" type="number" step="0.1" value="1.5" /></div>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">材料（1行に「材料名 数量 単位」例：大根 0.3 本）</label>
          <textarea id="prIngIn" class="field-textarea" rows="3" placeholder="冬大根 0.3 本&#10;豚こま肉 150 g"></textarea>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">作り方（改行区切り）</label>
          <textarea id="prStepIn" class="field-textarea" rows="3" placeholder="大根をいちょう切りにする&#10;豚肉と炒めて調味料を絡める"></textarea>
        </div>
        <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:800;cursor:pointer;">
          <input type="checkbox" id="prBranchChk" /> 🔀 途中分岐レシピ（子ども用／大人用など）にする
        </label>
        <div id="prBranchWrap" style="display:none;flex-direction:column;gap:6px;">
          <input id="prBranchA" class="field-input" maxlength="60" placeholder="分岐A（例：子ども用：甘口のまま取り分け）" />
          <input id="prBranchB" class="field-input" maxlength="60" placeholder="分岐B（例：大人用：ゆず胡椒＆七味追加）" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="prSubmitBtn">🍳 レシピを投稿する</button>
      `,
      (b) => {
        const chk = b.querySelector("#prBranchChk");
        const wrap = b.querySelector("#prBranchWrap");
        chk?.addEventListener("change", () => {
          if (wrap) wrap.style.display = chk.checked ? "flex" : "none";
        });
        b.querySelector("#prSubmitBtn")?.addEventListener("click", async () => {
          const title = b.querySelector("#prTitleIn")?.value || "";
          if (!title.trim()) return SHELL.showToast("レシピ名を入力してください");
          const ingLines = String(b.querySelector("#prIngIn")?.value || "").split(/\r?\n/).filter((x) => x.trim());
          const ingredients = ingLines.map((line) => {
            const parts = line.trim().split(/[\s ]+/);
            const name = parts[0] || "";
            const num = parseFloat(parts[1]);
            const qty = isNaN(num) ? 1 : num;
            const unit = isNaN(num) ? (parts.slice(1).join("") || "適量") : (parts.slice(2).join("") || "個");
            const aisle = /肉|豚|鶏|牛|鮭|魚|ぶり|たら|牡蠣/.test(name)
              ? "肉・魚"
              : /牛乳|チーズ|豆腐|豆乳|卵|ヨーグルト|油揚げ/.test(name)
                ? "日配・乳製品"
                : /しょうゆ|みそ|塩|砂糖|油|だし|胡椒/.test(name)
                  ? "調味料"
                  : "青果";
            return { name, qty, unit, aisle };
          });
          const steps = String(b.querySelector("#prStepIn")?.value || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
          const hasBranch = Boolean(chk?.checked);
          const res = STORE.submitUserRecipe({
            title,
            dishType: b.querySelector("#prDishSel")?.value || "main",
            style: b.querySelector("#prStyleSel")?.value || "any",
            timeMin: Number(b.querySelector("#prTimeIn")?.value || 15),
            kcal: Number(b.querySelector("#prKcalIn")?.value || 320),
            p: 16, f: 11, c: 26,
            saltG: Number(b.querySelector("#prSaltIn")?.value || 1.5),
            hasBranch,
            branchA: b.querySelector("#prBranchA")?.value || "",
            branchB: b.querySelector("#prBranchB")?.value || "",
            ingredients,
            steps
          });
          if (res.ok) {
            SHELL.closeModal();
            recipeSubMode = "recipes";
            SHELL.showToast("🍳 レシピを投稿しました！（1週間献立にも選べます）");
            await renderSeason();
          } else {
            SHELL.showToast(res.error || "投稿できませんでした");
          }
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 5. ③ ニュース・マルシェ（ニュース ｜ 関西マルシェ日程 ｜ 包装・法規しらべ）
  // ---------------------------------------------------------
  function buildNewsTabHtml(data) {
    const newsList = data.newsList || [];
    const allMarches = data.marcheEvents || [];
    const guides = data.guides || [];

    const toolbar = `
      <div class="season-toolbar">
        <div class="season-seg" role="tablist" aria-label="ニュース・マルシェ切替">
          <button type="button" class="season-seg-btn ${newsSubMode === "news" ? "active" : ""}" data-nw-sub="news">📰 ニュース (${newsList.length})</button>
          <button type="button" class="season-seg-btn ${newsSubMode === "marche" ? "active" : ""}" data-nw-sub="marche">🎪 マルシェ (${allMarches.length})</button>
          <button type="button" class="season-seg-btn ${newsSubMode === "guide" ? "active" : ""}" data-nw-sub="guide">📦 調べもの</button>
        </div>
      </div>
    `;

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
      <div class="season-notice-box">
        ※食品表示・法規確認の補助情報です（最終判断は所轄保健所・専門家へご確認ください）。<br/>
        ※資材紹介にはPR／アフィリエイトリンクを含みます（確定利益の一部は翌月のマルシェ送料無料枠へ還元されます）。
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 6. enLABタネ連携モーダル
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
  // 7. メイン描画 ＆ 全イベント配線
  // ---------------------------------------------------------
  async function renderSeason() {
    const container = document.getElementById("view-season");
    if (!container) return;

    const data = await STORE.getSeasonData();
    const nowMonth = Number(data.currentMonth || new Date().getMonth() + 1);

    let bodyHtml = "";
    if (mainSubTab === "seasonal") bodyHtml = buildSeasonalTabHtml(data);
    else if (mainSubTab === "recipe") bodyHtml = buildRecipeTabHtml(data);
    else bodyHtml = buildNewsTabHtml(data);

    container.innerHTML = `
      <div class="season-wrap">
        <div class="season-tabs" role="tablist" aria-label="役立ちタブ">
          <button type="button" role="tab" class="season-tab ${mainSubTab === "seasonal" ? "active" : ""}" data-sn-tab="seasonal" aria-selected="${mainSubTab === "seasonal" ? "true" : "false"}">旬のもの</button>
          <button type="button" role="tab" class="season-tab ${mainSubTab === "recipe" ? "active" : ""}" data-sn-tab="recipe" aria-selected="${mainSubTab === "recipe" ? "true" : "false"}">レシピ・献立</button>
          <button type="button" role="tab" class="season-tab ${mainSubTab === "news" ? "active" : ""}" data-sn-tab="news" aria-selected="${mainSubTab === "news" ? "true" : "false"}">ニュース・マルシェ</button>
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

    // ② レシピ・献立・買物リストイベント
    if (mainSubTab === "recipe") {
      container.querySelectorAll("[data-rc-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = btn.getAttribute("data-rc-sub");
          if (["weekly", "recipes", "shopping"].includes(m)) {
            recipeSubMode = m;
            renderSeason();
          }
        });
      });

      container.querySelector("#rcPostBtn")?.addEventListener("click", openPostRecipeModal);
      container.querySelector("#rcQuickPostBtn")?.addEventListener("click", openPostRecipeModal);

      if (recipeSubMode === "weekly") {
        container.querySelectorAll("[data-nut-scope]").forEach((btn) => {
          btn.addEventListener("click", () => {
            nutScope = btn.getAttribute("data-nut-scope") === "week" ? "week" : "day";
            renderSeason();
          });
        });
        container.querySelectorAll("[data-wk-goal]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const g = btn.getAttribute("data-wk-goal") || "immune";
            STORE.saveWeeklyMenu(buildPresetWeekMeals(g), g);
            SHELL.showToast("✨ 目標に合わせて朝・昼・夜の7日間を再編成しました！");
            await renderSeason();
          });
        });
        container.querySelectorAll("[data-wk-day]").forEach((btn) => {
          btn.addEventListener("click", () => {
            selectedDayIdx = Number(btn.getAttribute("data-wk-day") || 0);
            renderSeason();
          });
        });
        container.querySelectorAll("[data-wk-meal]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const mk = btn.getAttribute("data-wk-meal");
            if (["breakfast", "lunch", "dinner"].includes(mk)) {
              selectedMealKey = mk;
              renderSeason();
            }
          });
        });
        container.querySelectorAll("[data-slot-detail]").forEach((img) => {
          img.addEventListener("click", (e) => {
            e.stopPropagation();
            const hit = (data.recipes || []).find((r) => r.id === img.getAttribute("data-slot-detail"));
            if (hit) openRecipeDetailModal(hit, data);
          });
        });
        container.querySelectorAll("[data-open-slot]").forEach((el) => {
          el.addEventListener("click", () => {
            openSlotPickerModal(selectedDayIdx, selectedMealKey, el.getAttribute("data-open-slot"), false, data);
          });
        });
        container.querySelectorAll("[data-clear-slot]").forEach((btn) => {
          btn.addEventListener("click", async (e) => {
            e.stopPropagation();
            const sk = btn.getAttribute("data-clear-slot");
            const next = cloneWeekMeals(data.weeklyMenu || buildPresetWeekMeals("immune"));
            next[selectedDayIdx][selectedMealKey][sk] = "";
            STORE.saveWeeklyMenu(next, data.weekGoal);
            SHELL.showToast("枠を外しました（PFC＆買物リスト再計算済）");
            await renderSeason();
          });
        });
        container.querySelectorAll("[data-rm-extra]").forEach((btn) => {
          btn.addEventListener("click", async (e) => {
            e.stopPropagation();
            const idx = Number(btn.getAttribute("data-rm-extra"));
            const next = cloneWeekMeals(data.weeklyMenu || buildPresetWeekMeals("immune"));
            next[selectedDayIdx][selectedMealKey].extras.splice(idx, 1);
            STORE.saveWeeklyMenu(next, data.weekGoal);
            SHELL.showToast("追加品を外しました（PFC再計算済）");
            await renderSeason();
          });
        });
        container.querySelectorAll("[data-open-recipe]").forEach((el) => {
          el.addEventListener("click", () => {
            const hit = (data.recipes || []).find((r) => r.id === el.getAttribute("data-open-recipe"));
            if (hit) openRecipeDetailModal(hit, data);
          });
        });
        container.querySelector("#wkAddExtraBtn")?.addEventListener("click", () => {
          openSlotPickerModal(selectedDayIdx, selectedMealKey, "extra", true, data);
        });
        container.querySelector("#wkGoShopBtn")?.addEventListener("click", () => {
          recipeSubMode = "shopping";
          renderSeason();
        });
      }

      if (recipeSubMode === "recipes") {
        const searchIn = container.querySelector("#rcSearchIn");
        searchIn?.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            recipeSearchQ = searchIn.value || "";
            renderSeason();
          }
        });
        searchIn?.addEventListener("change", () => {
          recipeSearchQ = searchIn.value || "";
          renderSeason();
        });
        container.querySelector("#rcSearchClearBtn")?.addEventListener("click", () => {
          recipeSearchQ = "";
          renderSeason();
        });
        container.querySelector("#rcResetFilterBtn")?.addEventListener("click", () => {
          recipeSearchQ = "";
          recipeCatFilter = "all";
          renderSeason();
        });
        container.querySelectorAll("[data-rc-cat]").forEach((btn) => {
          btn.addEventListener("click", () => {
            recipeCatFilter = btn.getAttribute("data-rc-cat") || "all";
            renderSeason();
          });
        });
        container.querySelectorAll("[data-open-recipe]").forEach((el) => {
          el.addEventListener("click", () => {
            const hit = (data.recipes || []).find((r) => r.id === el.getAttribute("data-open-recipe"));
            if (hit) openRecipeDetailModal(hit, data);
          });
        });
      }

      if (recipeSubMode === "shopping") {
        const weekMeals = Array.isArray(data.weeklyMenu) && data.weeklyMenu.length === 7
          ? data.weeklyMenu
          : buildPresetWeekMeals("immune");
        const shopAgg = buildAggregatedShopping(weekMeals, data.recipes || []);

        container.querySelector("#shCopyBtn")?.addEventListener("click", async () => {
          const lines = ["【EN•joy 1週間買物リスト】"];
          shopAgg.ingredients.forEach((ig) => lines.push(`□ ${ig.name} ${ig.qty}${ig.unit}`));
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
          if (["news", "marche", "guide"].includes(m)) {
            newsSubMode = m;
            renderSeason();
          }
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

  SHELL.registerViewRenderer("season", renderSeason);
})();