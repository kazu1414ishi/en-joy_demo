/* =========================================================
   EN•joy Base Common Config (js/base_common_config.js)
   ・本番接続先（Supabase / R2）とアプリ定数を一元管理
   ・localStorage 許可ホワイトリスト定義（残留データ防止＋sb-*保護）
   ========================================================= */

(function () {
  "use strict";

  const CONFIG = Object.freeze({
    APP_NAME: "EN•joy",
    APP_VERSION: "v4.0.0",
    SCHEMA_VERSION: 4,

    // 本番クラウド接続先
    SUPABASE_URL: "https://ybsawtzshbzehziyzqiy.supabase.co",
    SUPABASE_ANON_KEY: "sb_publishable_oLC5mxGNBoUKt4ueiPdgoA_oO2Wh5xf",
    R2_PUBLIC_BASE_URL: "https://pub-de1dbf8262fb4d0089a1215294646e2a.r2.dev",

    // Supabase 稼働済みテーブル名（本番実名に統一）
    TABLES: Object.freeze({
      PROFILES: "users_profiles",
      PRIVATE: "users_private",
      TWEETS: "tweets",
      USER_RECIPES: "user_recipes",
      SEASON_PHOTOS: "season_photos",
      SEASON_PHOTO_VOTES: "season_photo_votes",
      RESEARCH_VOTES: "research_votes",
      CONTENT_REPORTS: "content_reports"
    }),

    STORAGE_BUCKET: "enjoy-media",

    // Layer 3: IndexedDB 3ストア構成
    IDB: Object.freeze({
      NAME: "enjoy_cache_db",
      VERSION: 1,
      STORES: Object.freeze({
        STATIC: "static_json",
        OFFLINE: "offline_user",
        PASS: "temp_passes"
      })
    }),

    // 許可された localStorage キー（これ以外は残留掃除の対象）
    PREF_KEYS: Object.freeze({
      FONT: "enjoy_pref_font",             // 'normal' | 'large'
      ENCHAN: "enjoy_pref_enchan",         // 'lively' | 'nest_only' | 'simple'（初期: lively）
      TAB_DOTS: "enjoy_pref_tab_dots",     // 下5タブのテラコッタドット状態
      AREA: "enjoy_pref_area",             // 地域フィルタ設定
      AI_QUOTA: "enjoy_ai_quota_v1",       // AI 1日上限カウンター
      DRAFT_STORE: "enjoy_draft_store_v1", SEASON_LOCAL_PROFILE: "enjoy_season_local_profile_v27"  // A案：未実装テーブル用の仮保存箱
    }),

    // 下5タブ固定定義（英語タブ名統一）
    TABS: Object.freeze([
      { id: "home",      label: "ホーム",     allowDot: false },
      { id: "community", label: "みんな",     allowDot: true },
      { id: "enlab",     label: "enLAB",      allowDot: true },
      { id: "season",    label: "食の知恵袋", allowDot: true },
      { id: "marche",    label: "マルシェ",   allowDot: true }
    ]),

    // 運用リミット
    LIMITS: Object.freeze({
      AI_DAILY_MAX: 20,
      AI_COOLDOWN_MS: 3000,
      IMAGE_MAX_WIDTH: 800,
      IMAGE_WEBP_QUALITY: 0.8,
      TEMP_PASS_TTL_MS: 24 * 60 * 60 * 1000,
      REPORT_AUTO_HIDE_THRESHOLD: 3
    })
  });

  // Supabase 認証キー（sb-*）は通常掃除で絶対に消さない
  function isProtectedAuthKey(key) {
    return typeof key === "string" && /^sb-.*-auth-token/i.test(key);
  }

  function isAllowedPrefKey(key) {
    return Object.values(CONFIG.PREF_KEYS).includes(key) || ["enjoy_v6_static_base_v1","enjoy_v6_shared_basket_v1","enjoy_v6_lens_registry_v1","enjoy_v6_ai_prompt_dna_v1","enjoy_v6_talk_seed_pins_v1","enjoy_v6_market_experiments_v1","enjoy_v6_qc_pipelines_v1","enjoy_ui_build_ver"].includes(String(key || ""));
  }

  // デモモード判定（demo/demo.html または ?demo=1 で demo_db.js が読まれている時のみ true）
  function isDemoMode() {
    const hasDemoDb = Boolean(window.ENJOY_DEMO_DB);
    if (!hasDemoDb) return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("demo") === "1" || window.__ENJOY_DEMO_ENTRY__ === true;
  }

  window.ENJOY_CONFIG = CONFIG;
  window.ENJOY_ENV = Object.freeze({
    isProtectedAuthKey,
    isAllowedPrefKey,
    isDemoMode
  });
})();

/* === v5.0 全サイト統一 線画SVGエンジン (window.ENJOY_SVG) === */
(function () {
  "use strict";
  const PATHS = Object.freeze({
    arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    spark: '<path d="m12 3 1.9 5.8L20 10.7l-6.1 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9L12 3z"/>',
    bolt: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L21 7H6"/>',
    skillet: '<circle cx="10" cy="12" r="6"/><path d="M16 12h6"/><path d="M8 9c1-1 3-1 4 0"/>',
    pot: '<path d="M5 11h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-6Z"/><path d="M3 11h18"/><path d="M9 7V5M15 7V5"/><path d="M10 3h4"/>',
    bowl: '<path d="M4 11h16a8 8 0 0 1-16 0Z"/><path d="M9 20h6"/><path d="M9 7c0-1.5 1.5-2 1.5-3.5M14 7c0-1.5 1.5-2 1.5-3.5"/>',
    fish: '<path d="M6.5 12c3-4.5 9-5 13.5 0-4.5 5-10.5 4.5-13.5 0Z"/><path d="M3 9l3.5 3L3 15"/><circle cx="15.5" cy="11.5" r="0.8"/>',
    sprout: '<path d="M12 21V11"/><path d="M12 13C8 13 6 10 6 7c3 0 6 2 6 6Z"/><path d="M12 11c4 0 6-3 6-6-3 0-6 2-6 6Z"/>',
    knife: '<path d="M6 3v18"/><path d="M6 3c4 2 6 6 6 11H6"/><path d="M16 3v8a3 3 0 0 0 3 3v7"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    refresh: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
    lab: '<path d="M9 3h6"/><path d="M10 3v5.4L4.8 17.6A2 2 0 0 0 6.5 20.5h11a2 2 0 0 0 1.7-2.9L14 8.4V3"/>',
    compass: '<circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    mapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    type: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>'
  });

  function icon(name, size = 16, cls = "") {
    const body = PATHS[name] || PATHS.spark;
    const c = cls ? `en-svg ${cls}` : "en-svg";
    return `<svg class="${c}" width="${Number(size) || 16}" height="${Number(size) || 16}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  window.ENJOY_SVG = Object.freeze({ icon, PATHS });
})();

/* === [v5.4-FILE-PROTOCOL-TURBO-AND-SANITIZER] === */
(function () {
  "use strict";
  const VER = "v6.9.2";
  const isFile = window.location.protocol === "file:";

  // 1) file:/// 直開き時のローカル相対 fetch 失敗待ちを即時短絡し、外部通信には安全なタイムアウトを付与
  if (typeof window.fetch === "function" && !window.__v54FetchGuarded) {
    window.__v54FetchGuarded = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const urlStr = typeof input === "string" ? input : (input?.url || "");
      if (isFile && (urlStr.startsWith("./") || urlStr.startsWith("../") || (!/^[a-z]+:/i.test(urlStr)))) {
        return Promise.resolve(new Response("{}", { status: 404, headers: { "Content-Type": "application/json" } }));
      }
      if (isFile && /^https?:/i.test(urlStr) && !init?.signal) {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 1400);
        return origFetch(input, { ...(init || {}), signal: ctrl.signal }).finally(() => clearTimeout(tid));
      }
      return origFetch(input, init);
    };
  }

  // 2) SWキャッシュ更新（http/https時のみ）
  try {
    if (localStorage.getItem("enjoy_ui_build_ver") !== VER) {
      localStorage.setItem("enjoy_ui_build_ver", VER);
      if (!isFile && "caches" in window) {
        caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.includes("6-9-2")).map((k) => caches.delete(k)))).catch(() => {});
      }
      if (!isFile && "serviceWorker" in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.update())).catch(() => {});
      }
    }
  } catch (_e) {}

  // 3) イベントリスナーや法務文言を一切壊さず、R2 JSON等から混入する装飾絵文字・矢印だけを洗浄する TreeWalker
  const EMOJI_CLEAN_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}➔♪⬜☑️]/gu;
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE", "SVG", "PATH"]);
  let _cleaning = false;

  function sanitizeTextNodes(root) {
    if (!root || _cleaning) return;
    _cleaning = true;
    try {
      if (root.querySelectorAll) {
        root.querySelectorAll("button").forEach((btn) => {
          const t = (btn.textContent || "").trim();
          if (t === "✕") {
            btn.setAttribute("aria-label", btn.getAttribute("aria-label") || "閉じる");
            if (window.ENJOY_SVG?.icon) btn.innerHTML = window.ENJOY_SVG.icon("close", 15);
          }
        });
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let node;
      while ((node = walker.nextNode())) {
        const pTag = node.parentElement?.tagName || "";
        if (SKIP_TAGS.has(pTag)) continue;
        const val = node.nodeValue || "";
        if (EMOJI_CLEAN_RE.test(val)) {
          EMOJI_CLEAN_RE.lastIndex = 0;
          node.nodeValue = val.replace(EMOJI_CLEAN_RE, "");
        }
      }
    } finally {
      _cleaning = false;
    }
  }
  window.__enjoySanitizeTextNodes = sanitizeTextNodes;

  document.addEventListener("DOMContentLoaded", () => {
    sanitizeTextNodes(document.body);
    const obs = new MutationObserver((muts) => {
      if (_cleaning) return;
      for (const m of muts) {
        if (m.type === "childList" && m.addedNodes.length) {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === 1) sanitizeTextNodes(n);
            else if (n.nodeType === 3 && n.parentElement) sanitizeTextNodes(n.parentElement);
          });
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
})();
