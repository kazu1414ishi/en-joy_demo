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
    return Object.values(CONFIG.PREF_KEYS).includes(key);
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