/* =========================================================
   EN•joy Base Common Store (js/base_common_store.js)
   ・全画面唯一のDB窓口（window.ENJOY_STORE）
   ・本番モード：Supabase + Cloudflare R2 + IndexedDB(3ストア) + 許可localStorage
   ・デモモード：window.ENJOY_DEMO_DB（仮想メモリDB・本番DB/localStorage汚染ゼロ）
   ・通常リセット時は sb-* ログイン認証キーを保護、ログアウト時は機密IDBを即消去
   ========================================================= */

(function () {
  "use strict";

  const CFG = window.ENJOY_CONFIG;
  const ENV = window.ENJOY_ENV;
  const SEC = window.ENJOY_SECURITY;

  if (!CFG || !ENV || !SEC) {
    console.error("[EN•joy] config / security が先に読み込まれていません");
    return;
  }

  // ---------------------------------------------------------
  // 1. Supabase クライアント初期化（本番モード時のみ）
  // ---------------------------------------------------------
  let sbClient = null;
  function getSupabase() {
    if (ENV.isDemoMode()) return null;
    if (sbClient) return sbClient;
    if (window.supabase && typeof window.supabase.createClient === "function") {
      sbClient = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true
        }
      });
    }
    return sbClient;
  }

  // ---------------------------------------------------------
  // 2. Layer 3: IndexedDB ラッパー（3ストア厳密分離）
  // ---------------------------------------------------------
  const IDB_STORES = CFG.IDB.STORES;

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(CFG.IDB.NAME, CFG.IDB.VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        Object.values(IDB_STORES).forEach((name) => {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name);
          }
        });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(storeName, key) {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readonly");
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function idbSet(storeName, key, val) {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        tx.objectStore(storeName).put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      return false;
    }
  }

  async function idbDelete(storeName, key) {
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(storeName, "readwrite");
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  async function idbClear(storeName) {
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(storeName, "readwrite");
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  // ---------------------------------------------------------
  // 3. R2 静的データ 3層キャッシュ同期（version.json ハッシュ比較）
  // ---------------------------------------------------------
  let _memStaticResult = null;
  let _staticSyncInFlight = null;
  let _liveR2NutritionMaster = null;
  let _liveR2DriStandards = null;

  function applyLiveR2Masters(dataObj) {
    if (dataObj?.nutritionMaster?.ingredients?.length) {
      _liveR2NutritionMaster = dataObj.nutritionMaster;
    }
    if (dataObj?.driStandards?.groups) {
      _liveR2DriStandards = dataObj.driStandards.groups;
    }
  }

  async function syncStaticData(options = {}) {
    if (ENV.isDemoMode()) {
      return { data: {}, updated: false, offline: false, demo: true };
    }
    const force = Boolean(options.force);
    if (!force && _memStaticResult) return _memStaticResult;
    if (!force && _staticSyncInFlight) return _staticSyncInFlight;

    _staticSyncInFlight = (async () => {
      const base = CFG.R2_PUBLIC_BASE_URL.replace(/\/$/, "");
      const localVer = await idbGet(IDB_STORES.STATIC, "__version_manifest__");

      const currentData = {
        seasonal: await idbGet(IDB_STORES.STATIC, "enjoy_seasonal_master"),
        recipesIndex:
          (await idbGet(IDB_STORES.STATIC, "recipes_index")) ||
          (await idbGet(IDB_STORES.STATIC, "enjoy_recipes_db")),
        dailyFeed: await idbGet(IDB_STORES.STATIC, "enjoy_daily_feed"),
        nutritionMaster: await idbGet(IDB_STORES.STATIC, "nutrition_master"),
        driStandards: await idbGet(IDB_STORES.STATIC, "dri_standards"),
        wantedTopics: await idbGet(IDB_STORES.STATIC, "wanted_topics"),
        scienceColumns: await idbGet(IDB_STORES.STATIC, "science_columns"),
        synonymsFta: await idbGet(IDB_STORES.STATIC, "synonyms_fta_index"),
        creditsManifest: await idbGet(IDB_STORES.STATIC, "credits_manifest"),
        prepScience: await idbGet(IDB_STORES.STATIC, "prep_science_master"),
        shoppingUnits: await idbGet(IDB_STORES.STATIC, "shopping_unit_master"),
        pantrySeasonings: await idbGet(IDB_STORES.STATIC, "pantry_seasoning_master"),
        ftaMenuSeeds: await idbGet(IDB_STORES.STATIC, "fta_menu_seeds"),
        devSeeds: await idbGet(IDB_STORES.STATIC, "enjoy_dev_seeds"),
        questionBank: await idbGet(IDB_STORES.STATIC, "enjoy_question_bank"),
        editorialBlogs: await idbGet(IDB_STORES.STATIC, "editorial_blogs")
      };
      applyLiveR2Masters(currentData);

      if (!navigator.onLine) {
        _memStaticResult = { data: currentData, updated: false, offline: true };
        return _memStaticResult;
      }

      try {
        const res = await fetch(
          `${base}/version.json?t=${Math.floor(Date.now() / 60000)}`,
          { cache: "no-store" }
        );
        if (!res.ok) throw new Error(`version.json HTTP ${res.status}`);
        const remoteVer = await res.json();

        const remoteVersionKey = remoteVer.version || remoteVer.generatedAt || "";
        const localVersionKey = localVer?.version || localVer?.generatedAt || "";
        const hasCore = Boolean(currentData.seasonal || currentData.dailyFeed);
        const hasStepC = Boolean(currentData.scienceColumns || currentData.creditsManifest);
        if (!force && localVer && remoteVersionKey && localVersionKey === remoteVersionKey && hasCore && hasStepC) {
          _memStaticResult = { data: currentData, updated: false, offline: false };
          return _memStaticResult;
        }

        const targets = [
          { keys: ["enjoy_seasonal_master", "enjoy_seasonal_master.json"], storeKey: "enjoy_seasonal_master", prop: "seasonal", optional: false },
          { keys: ["recipes_index", "recipes_index.json", "enjoy_recipes_db"], storeKey: "recipes_index", prop: "recipesIndex", optional: false },
          { keys: ["enjoy_daily_feed", "enjoy_daily_feed.json"], storeKey: "enjoy_daily_feed", prop: "dailyFeed", optional: false },
          { keys: ["nutrition_master", "nutrition_master.json"], storeKey: "nutrition_master", prop: "nutritionMaster", optional: true },
          { keys: ["dri_standards", "dri_standards.json"], storeKey: "dri_standards", prop: "driStandards", optional: true },
          { keys: ["wanted_topics", "wanted_topics.json"], storeKey: "wanted_topics", prop: "wantedTopics", optional: true },
          { keys: ["science_columns", "science_columns.json"], storeKey: "science_columns", prop: "scienceColumns", optional: true },
          { keys: ["synonyms_fta_index", "synonyms_fta_index.json"], storeKey: "synonyms_fta_index", prop: "synonymsFta", optional: true },
          { keys: ["credits_manifest", "credits_manifest.json"], storeKey: "credits_manifest", prop: "creditsManifest", optional: true },
          { keys: ["prep_science_master", "prep_science_master.json"], storeKey: "prep_science_master", prop: "prepScience", optional: true },
          { keys: ["shopping_unit_master", "shopping_unit_master.json"], storeKey: "shopping_unit_master", prop: "shoppingUnits", optional: true },
          { keys: ["pantry_seasoning_master", "pantry_seasoning_master.json"], storeKey: "pantry_seasoning_master", prop: "pantrySeasonings", optional: true },
          { keys: ["fta_menu_seeds", "fta_menu_seeds.json"], storeKey: "fta_menu_seeds", prop: "ftaMenuSeeds", optional: true },
          { keys: ["enjoy_dev_seeds", "enjoy_dev_seeds.json"], storeKey: "enjoy_dev_seeds", prop: "devSeeds", optional: true },
          { keys: ["enjoy_question_bank", "enjoy_question_bank.json"], storeKey: "enjoy_question_bank", prop: "questionBank", optional: true },
          { keys: ["editorial_blogs", "editorial_blogs.json"], storeKey: "editorial_blogs", prop: "editorialBlogs", optional: true }
        ];

        await Promise.all(
          targets.map(async ({ keys, storeKey, prop, optional }) => {
            const matchedKey = keys.find((k) => remoteVer.files?.[k]);
            if (!matchedKey) return;
            const fileMeta = remoteVer.files[matchedKey];
            const remoteHash = fileMeta.hash || fileMeta.sha256 || "";
            const prevMeta = localVer?.files?.[matchedKey];
            const prevHash = prevMeta?.hash || prevMeta?.sha256 || "";
            if (!force && remoteHash && prevHash === remoteHash && currentData[prop]) return;

            const relPath = fileMeta.path || (matchedKey.endsWith(".json") ? matchedKey : `${matchedKey}.json`);
            const fileUrl = fileMeta.url || `${base}/${relPath}`;
            try {
              const fRes = await fetch(
                `${fileUrl}?h=${encodeURIComponent(remoteHash || Date.now())}`,
                { cache: "no-store" }
              );
              if (!fRes.ok) throw new Error(`${matchedKey} HTTP ${fRes.status}`);
              const json = await fRes.json();
              await idbSet(IDB_STORES.STATIC, storeKey, json);
              currentData[prop] = json;
            } catch (subErr) {
              if (!optional) throw subErr;
              console.warn(`[EN•joy] 任意R2ファイル同期スキップ (${matchedKey}):`, subErr.message);
            }
          })
        );

        applyLiveR2Masters(currentData);
        await idbSet(IDB_STORES.STATIC, "__version_manifest__", remoteVer);
        _memStaticResult = { data: currentData, updated: true, offline: false };
        return _memStaticResult;
      } catch (err) {
        console.warn("[EN•joy] R2同期スキップ（キャッシュ継続）:", err.message);
        _memStaticResult = { data: currentData, updated: false, offline: false };
        return _memStaticResult;
      }
    })();

    try {
      return await _staticSyncInFlight;
    } finally {
      _staticSyncInFlight = null;
    }
  }

  // ---------------------------------------------------------
  // 4. A案：未実装テーブル用の単一仮ストア（本番に架空データ0件）
  // ---------------------------------------------------------
function createEmptyDraftStore() {
    return {
      marche_products: [],
      enlab_threads: [],
      ai_behavior_signals: [],
      notifications: [],
      poll_votes: {},
      daily_stamps: {
        current: 0,
        goal: 7,
        totalCount: 0,
        lastStampDate: "",
        rewards: []
      },
      affiliate_50: {
        rakutenId: "",
        amazonTag: "",
        totalClicks: 0,
        totalEarnedYen: 0
      },
      user_mode: "maker",
      onboarding_done: false,
      meal_deck_license: {
        unlockedTier: "easy",
        unlockedAll: false,
        clearedEasy: false,
        clearedNormal: false,
        clearedHard: false,
        bestScore: 0,
        bestNutRank: "-",
        totalDecksBuilt: 0,
        totalSavedMin: 0,
        totalRescuedItems: 0,
        updatedAt: ""
      },
      enlab_rd_license: {
        unlockedTier: "easy",
        unlockedAll: false,
        clearedEasy: false,
        clearedNormal: false,
        clearedHard: false,
        bestScore: 0,
        masteredRooms: 0,
        updatedAt: ""
      },
      // 新ホーム用（本人専用仮ストア・本番初期値0件）
      bio_draft: "",
      fav_photos: [],
      my_activities: [],
      other_activities: [],
      drafts: [],
      enchan: {
        name: "マイ・エンちゃん",
        bondLv: 1,
        bondExpPct: 0,
        affectionRank: 1,
        affectionPct: 0,
        walksDone: 0,
        walksMax: 3,
        walksDate: "",
        sleeping: false,
        accessory: "none",
        nestLabel: "Lv1〜2：あたたかい小枝の巣",
        moodText: "今日もいいご縁を探しにいこう！"
      },
      // みんな（community）仮ストア（A案：本番初期値0件・デモ混入ゼロ）
      community_tweets: [],
      community_aff_items: [],
      community_blogs: [],
      liked_tweet_ids: [],
      seeded_tweet_ids: [],
      liked_maker_ids: [],
      composer_autosave: null
    };
  }

  let _draftCache = null;

  function loadDraftStore() {
    if (_draftCache) return _draftCache;
    const empty = createEmptyDraftStore();
    try {
      const raw = localStorage.getItem(CFG.PREF_KEYS.DRAFT_STORE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !SEC.hasDangerousKeys(parsed)) {
          _draftCache = {
            ...empty,
            ...parsed,
            daily_stamps: { ...empty.daily_stamps, ...(parsed.daily_stamps || {}) },
            affiliate_50: { ...empty.affiliate_50, ...(parsed.affiliate_50 || {}) },
            meal_deck_license: { ...empty.meal_deck_license, ...(parsed.meal_deck_license || {}) },
            enlab_rd_license: { ...empty.enlab_rd_license, ...(parsed.enlab_rd_license || {}) },
            enchan: { ...empty.enchan, ...(parsed.enchan || {}) }
          };
          return _draftCache;
        }
      }
    } catch {
      /* ignore */
    }
    _draftCache = empty;
    return _draftCache;
  }

  function saveDraftStoreNow() {
    if (ENV.isDemoMode() || !_draftCache) return;
    try {
      localStorage.setItem(CFG.PREF_KEYS.DRAFT_STORE, JSON.stringify(_draftCache));
    } catch {
      /* ignore */
    }
  }

  function saveDraftStore() {
    saveDraftStoreNow();
  }

  function bumpLocalPrefWeight(tagKey, delta) {
    if (typeof recordLocalPreferenceSignal === "function") {
      return recordLocalPreferenceSignal(tagKey, delta);
    }
    return { ok: false };
  }

  // iOS PWA 対策：画面離脱・非表示時に即時保存
  window.addEventListener("pagehide", saveDraftStoreNow);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveDraftStoreNow();
  });

  // ---------------------------------------------------------
  // 5. 端末表示設定（文字サイズ・エンちゃん標準ON・ドット）
  // ---------------------------------------------------------
  function getPreferences() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getPreferences) {
      return window.ENJOY_DEMO_DB.getPreferences();
    }
    let font = "normal";
    let enchan = "lively"; // 確定仕様：エンちゃんは標準ON
    try {
      const f = localStorage.getItem(CFG.PREF_KEYS.FONT);
      if (f === "normal" || f === "large") font = f;
      const e = localStorage.getItem(CFG.PREF_KEYS.ENCHAN);
      if (e === "lively" || e === "nest_only" || e === "simple") enchan = e;
    } catch {
      /* ignore */
    }
    return { font, enchan };
  }

  function setFontSize(mode) {
    const safe = mode === "large" ? "large" : "normal";
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.setFontSize) {
      window.ENJOY_DEMO_DB.setFontSize(safe);
    } else {
      try {
        localStorage.setItem(CFG.PREF_KEYS.FONT, safe);
      } catch {
        /* ignore */
      }
    }
    document.documentElement.setAttribute("data-font", safe);
    return safe;
  }

  function setEnchanMode(mode) {
    const safe = ["lively", "nest_only", "simple"].includes(mode) ? mode : "lively";
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.setEnchanMode) {
      window.ENJOY_DEMO_DB.setEnchanMode(safe);
    } else {
      try {
        localStorage.setItem(CFG.PREF_KEYS.ENCHAN, safe);
      } catch {
        /* ignore */
      }
    }
    return safe;
  }

  function getTabDots() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getTabDots) {
      return { ...window.ENJOY_DEMO_DB.getTabDots(), home: false };
    }
    const base = { home: false, community: false, enlab: false, season: false, marche: false };
    try {
      const saved = JSON.parse(localStorage.getItem(CFG.PREF_KEYS.TAB_DOTS) || "null");
      if (saved && typeof saved === "object") {
        return {
          home: false, // 守り事：ホームには点けない
          community: Boolean(saved.community),
          enlab: Boolean(saved.enlab),
          season: Boolean(saved.season),
          marche: Boolean(saved.marche)
        };
      }
    } catch {
      /* ignore */
    }
    return base;
  }

  function clearTabDot(tabId) {
    if (!tabId || tabId === "home") return getTabDots();
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.clearTabDot) {
      return window.ENJOY_DEMO_DB.clearTabDot(tabId);
    }
    const dots = getTabDots();
    if (Object.prototype.hasOwnProperty.call(dots, tabId)) {
      dots[tabId] = false;
      try {
        localStorage.setItem(CFG.PREF_KEYS.TAB_DOTS, JSON.stringify(dots));
      } catch {
        /* ignore */
      }
    }
    return dots;
  }

  // ---------------------------------------------------------
  // 6. 認証・プロフィール（本番：users_profiles）
  // ---------------------------------------------------------
  let _sessionUser = null;
  let _currentProfile = null;

  async function refreshSessionAndProfile() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB) {
      _sessionUser = window.ENJOY_DEMO_DB.getSessionUser();
      _currentProfile = window.ENJOY_DEMO_DB.getProfile();
      return { user: _sessionUser, profile: _currentProfile };
    }

    const sb = getSupabase();
    if (!sb) return { user: null, profile: null };

    try {
      const { data } = await sb.auth.getSession();
      _sessionUser = data?.session?.user || null;
      if (!_sessionUser) {
        _currentProfile = null;
        return { user: null, profile: null };
      }
      const { data: prof } = await sb
        .from(CFG.TABLES.PROFILES)
        .select("*")
        .eq("user_id", _sessionUser.id)
        .maybeSingle();

      _currentProfile = prof || {
        user_id: _sessionUser.id,
        display_name: _sessionUser.email ? _sessionUser.email.split("@")[0] : "メンバー",
        public_area: "",
        bio: "",
        map_visible: true,
        is_admin: false,
        diag_type: ""
      };
      return { user: _sessionUser, profile: _currentProfile };
    } catch (err) {
      console.warn("[EN•joy] セッション確認スキップ:", err.message);
      return { user: null, profile: null };
    }
  }

  async function updateProfileSettings(patch) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.updateProfile) {
      _currentProfile = window.ENJOY_DEMO_DB.updateProfile(patch);
      return { ok: true, profile: _currentProfile };
    }

    const draft = loadDraftStore();
    if (patch.user_mode) {
      draft.user_mode = patch.user_mode === "buyer" ? "buyer" : "maker";
      saveDraftStoreNow();
    }

    const sb = getSupabase();
    if (!sb || !_sessionUser) {
      return { ok: true, profile: _currentProfile, localOnly: true };
    }

    const safePayload = { user_id: _sessionUser.id };
    if (typeof patch.map_visible === "boolean") safePayload.map_visible = patch.map_visible;
    if (typeof patch.display_name === "string") {
      safePayload.display_name = SEC.sanitizePlainText(patch.display_name, 40);
    }
    if (typeof patch.public_area === "string") {
      safePayload.public_area = SEC.sanitizePlainText(patch.public_area, 40);
    }
    
    if (typeof patch.bio === "string") {
      const cleanBio = SEC.sanitizePlainText(patch.bio, 240);
      safePayload.bio = cleanBio;
      draft.bio_draft = cleanBio;
      saveDraftStoreNow();
    }

    try {
      const { data, error } = await sb
        .from(CFG.TABLES.PROFILES)
        .upsert(safePayload, { onConflict: "user_id" })
        .select()
        .maybeSingle();
      if (error) throw error;
      _currentProfile = data || { ..._currentProfile, ...safePayload };
      return { ok: true, profile: _currentProfile };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async function sendMagicLink(email) {
    if (ENV.isDemoMode()) return { ok: false, error: "デモモードではログイン不要です" };
    const sb = getSupabase();
    if (!sb) return { ok: false, error: "クラウド接続が初期化されていません" };
    const cleanEmail = String(email || "").trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return { ok: false, error: "正しいメールアドレスを入力してください" };
    }
    const { error } = await sb.auth.signInWithOtp({
      email: cleanEmail,
      options: { emailRedirectTo: window.location.origin + window.location.pathname }
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  }

  async function signInWithGoogle() {
    if (ENV.isDemoMode()) return { ok: false, error: "デモモードではログイン不要です" };
    const sb = getSupabase();
    if (!sb) return { ok: false, error: "クラウド接続が初期化されていません" };
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + window.location.pathname }
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  }

  // ---------------------------------------------------------
  // 7. ホーム画面「3段の棚」データ取得・投票・スタンプ
  // ---------------------------------------------------------
  function todayYmd() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function resolveR2AssetUrl(pathOrUrl) {
    const raw = String(pathOrUrl || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return SEC.sanitizeUrl(raw);
    const base = CFG.R2_PUBLIC_BASE_URL.replace(/\/$/, "");
    return `${base}/${raw.replace(/^\/+/, "")}`;
  }

  function pickMorningSeasonFromR2(staticData, officialPhoto) {
    const feed = staticData?.dailyFeed;
    const seasonalRaw = staticData?.seasonal;
    const monthNow = new Date().getMonth() + 1;

    // 優先1: enjoy_daily_feed.json の今朝の旬
    const feedItem =
      feed?.morning_season ||
      feed?.seasonal_highlight ||
      (Array.isArray(feed?.seasonal_items) ? feed.seasonal_items[0] : null) ||
      (Array.isArray(feed?.seasonal) ? feed.seasonal[0] : null);

    if (feedItem) {
      const img =
        officialPhoto?.image_url ||
        resolveR2AssetUrl(feedItem.image_url || feedItem.image || feedItem.photo || "");
      return {
        id: feedItem.id || "r2-morning",
        title: feedItem.name || feedItem.title || "今朝の旬食材",
        note: feedItem.note || feedItem.summary || feedItem.description || feedItem.nutrition_summary || "",
        tag: feedItem.season_label || `${monthNow}月の旬`,
        imageUrl: img
      };
    }

    // 優先2: enjoy_seasonal_master.json の当月食材
    const list = Array.isArray(seasonalRaw) ? seasonalRaw : (seasonalRaw?.items || []);
    const matched =
      list.find((it) => Array.isArray(it.months) && it.months.includes(monthNow)) ||
      list[0] ||
      null;

    if (matched) {
      const img =
        officialPhoto?.image_url ||
        resolveR2AssetUrl(matched.image_url || matched.image || matched.webp_path || "");
      return {
        id: matched.id || "r2-master",
        title: matched.name || matched.title || "今月の旬食材",
        note: matched.short_note || matched.description || matched.nutrition || "",
        tag: `${monthNow}月の旬`,
        imageUrl: img
      };
    }

    // 優先3: Supabase official 旬写真
    if (officialPhoto) {
      return {
        id: officialPhoto.id,
        title: officialPhoto.target_name || "みんなの旬写真",
        note: officialPhoto.caption || "",
        tag: officialPhoto.season_label || `${monthNow}月の旬`,
        imageUrl: officialPhoto.image_url || ""
      };
    }

    return null;
  }

  function pickTodayPollFromR2(staticData, myVoteMap) {
    const feed = staticData?.dailyFeed;
    const qBank = Array.isArray(staticData?.questionBank?.questions) ? staticData.questionBank.questions : [];
    let bankPick = null;
    if (qBank.length) {
      const unvoted = qBank.filter((q) => q?.id && !myVoteMap?.[q.id]);
      if (unvoted.length) {
        const ymd = todayYmd();
        let h = 0;
        for (let i = 0; i < ymd.length; i++) h = (h * 31 + ymd.charCodeAt(i)) % 100003;
        bankPick = unvoted[h % unvoted.length];
      } else {
        bankPick = qBank[0];
      }
    }
    const rawPoll =
      feed?.today_poll ||
      bankPick ||
      (Array.isArray(feed?.daily_polls) ? feed.daily_polls[0] : null) ||
      (Array.isArray(feed?.polls) ? feed.polls[0] : null);

    if (!rawPoll || !Array.isArray(rawPoll.options) || rawPoll.options.length < 2) {
      return null;
    }

    const pollId = String(rawPoll.id || `poll-${todayYmd()}`);
    const myChoice = myVoteMap[pollId] || null;
    const options = rawPoll.options.slice(0, 2).map((opt, idx) => {
      const key = String(opt.key || (idx === 0 ? "A" : "B"));
      const baseCount = Number(opt.count || opt.votes || 0);
      return {
        key,
        label: String(opt.label || opt.text || `選択肢${key}`),
        count: baseCount + (myChoice === key ? 1 : 0)
      };
    });

    return {
      id: pollId,
      question: String(rawPoll.question || rawPoll.title || "今日の2択アンケート"),
      options,
      myChoice
    };
  }
async function fetchMyRecentTweets() {
    const sb = getSupabase();
    if (!sb || !_sessionUser || !navigator.onLine) return [];
    try {
      const { data } = await sb
        .from(CFG.TABLES.TWEETS)
        .select("tweet_id, category, body, created_at")
        .eq("user_id", _sessionUser.id)
        .order("created_at", { ascending: false })
        .limit(10);
      if (!Array.isArray(data)) return [];
      const catLabels = { want: "つぶやき・ほしい", trouble: "つぶやき・困りごと", idea: "つぶやき・アイデア" };
      return data.map((row) => ({
        id: `tw-${row.tweet_id}`,
        kind: "tweet",
        kindLabel: catLabels[row.category] || "つぶやき",
        title: "",
        body: row.body || "",
        time: row.created_at ? String(row.created_at).slice(0, 10) : "",
        likes: 0,
        comments: 0,
        targetTab: "community"
      }));
    } catch {
      return [];
    }
  }

function buildWeeklyWaveFromActivities(activities) {
    const dayNames = ["日", "月", "火", "水", "木", "金", "土"];
    const result = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const cnt = (activities || []).filter((a) => String(a.time || "").startsWith(ymd)).length;
      result.push({
        ymd,
        label: i === 0 ? "今日" : dayNames[d.getDay()],
        count: cnt
      });
    }
    return result;
  }

  async function getHomeData() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getHomeData) {
      return window.ENJOY_DEMO_DB.getHomeData();
    }

    const [{ data: staticData }, myTweets] = await Promise.all([
      syncStaticData(),
      fetchMyRecentTweets()
    ]);

    const draft = loadDraftStore();
    const poll = pickTodayPollFromR2(staticData, draft.poll_votes);
    const st = draft.daily_stamps;
    const stamp = {
      current: st.current,
      goal: st.goal || 7,
      totalCount: st.totalCount,
      stampedToday: st.lastStampDate === todayYmd(),
      rewards: Array.isArray(st.rewards) ? st.rewards : []
    };

    const myActivities = [...myTweets, ...(draft.my_activities || [])];
    const otherActivities = Array.isArray(draft.other_activities) ? draft.other_activities : [];
    const drafts = Array.isArray(draft.drafts) ? draft.drafts : [];
    const pollAnswersCount = Object.keys(draft.poll_votes || {}).length;
    const isMakerMode = draft.user_mode !== "buyer";
    const enchanState = getEnchanState();

    const postBreakdown = {
      tweet: myActivities.filter((a) => a.kind === "tweet").length,
      enlab: myActivities.filter((a) => a.kind === "enlab").length,
      recipe: myActivities.filter((a) => a.kind === "recipe").length,
      marche: myActivities.filter((a) => a.kind === "marche").length
    };

    const labProgress = flattenAllDevRooms((draft.enlab_threads || []).map(normalizeChatThread));

    return {
      event: { poll, stamp },
      hero: {
        displayName: _currentProfile?.display_name || "ゲスト（未ログイン）",
        diagType: _currentProfile?.diag_type || "性格診断 未設定",
        publicArea: _currentProfile?.public_area || "エリア未設定",
        roleLabel: isMakerMode ? "つくり手" : "買い手・応援",
        avatarUrl: _currentProfile?.avatar_url || "",
        stats: {
          connections: 0,
          cheers: myActivities.reduce((s, a) => s + Number(a.likes || 0), 0),
          activeLabs: labProgress.length
        },
        bio: _currentProfile?.bio || draft.bio_draft || "",
        favPhotos: Array.isArray(draft.fav_photos) ? draft.fav_photos.slice(0, 5) : [],
        mealDeckLicense: getMealDeckLicense(),
        enlabRdLicense: getEnlabRdLicense(),
        craftStatus: getCraftStatusSnapshot(),
        enchan: enchanState
      },
      myActivities,
      otherActivities,
      dashboard: {
        isMakerMode,
        weeklyWave: buildWeeklyWaveFromActivities(myActivities),
        pollAnswersCount,
        pollHistory: Object.entries(draft.poll_votes || {}).map(([pid, choice]) => ({
          id: pid,
          choice
        })),
        totalPostsCount: myActivities.length,
        postBreakdown,
        totalCheersReceived: myActivities.reduce((s, a) => s + Number(a.likes || 0), 0),
        weeklyCheersDelta: 0,
        aff50Clicks: Number(draft.affiliate_50?.totalClicks || 0),
        aff50EarnedYen: Number(draft.affiliate_50?.totalEarnedYen || 0),
        aff50Configured: Boolean(draft.affiliate_50?.rakutenId || draft.affiliate_50?.amazonTag),
        mealDeckLicense: getMealDeckLicense(),
        enlabRdLicense: getEnlabRdLicense(),
        craftStatus: getCraftStatusSnapshot(),
        labProgress
      },
      drafts
    };
  }

  // --- 新ホーム操作メソッド（好きな写真WebP/EXIF除去・下書き・相手の動き既読・エンちゃん） ---
  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ""));
      r.onerror = () => reject(new Error("画像の変換に失敗しました"));
      r.readAsDataURL(blob);
    });
  }

  async function addFavPhotoFromFile(file, caption = "") {
    const cleanCaption = SEC.sanitizePlainText(caption, 40);
    // 必ず Canvas 経由で WebP化＋EXIF位置情報を物理除去
    const { blob } = await SEC.convertImageToSafeWebP(file);
    const dataUrl = await blobToDataUrl(blob);

    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.addFavPhoto) {
      return window.ENJOY_DEMO_DB.addFavPhoto(dataUrl, cleanCaption);
    }

    const draft = loadDraftStore();
    if (!Array.isArray(draft.fav_photos)) draft.fav_photos = [];
    if (draft.fav_photos.length >= 5) {
      return { ok: false, error: "好きな写真は最大5枚まで登録できます" };
    }

    let finalUrl = dataUrl;
    if (_sessionUser) {
      const path = `${_sessionUser.id}/fav_${Date.now()}.webp`;
      const up = await uploadSafeWebP(file, path);
      if (up.ok && up.url) finalUrl = up.url;
    }

    draft.fav_photos.push({
      id: "fav-" + Date.now(),
      url: finalUrl,
      caption: cleanCaption
    });
    saveDraftStoreNow();
    return { ok: true, favPhotos: draft.fav_photos };
  }

  function removeFavPhoto(photoId) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.removeFavPhoto) {
      return window.ENJOY_DEMO_DB.removeFavPhoto(photoId);
    }
    const draft = loadDraftStore();
    draft.fav_photos = (draft.fav_photos || []).filter((p) => p.id !== photoId);
    saveDraftStoreNow();
    return { ok: true, favPhotos: draft.fav_photos };
  }

  function markOtherActivityRead(id) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.markOtherActivityRead) {
      return window.ENJOY_DEMO_DB.markOtherActivityRead(id);
    }
    const draft = loadDraftStore();
    const target = (draft.other_activities || []).find((a) => a.id === id);
    if (target) target.unread = false;
    saveDraftStoreNow();
    return draft.other_activities || [];
  }

function saveDraft(payload) {
    const kindLabels = {
      tweet: "つぶやき",
      blog: "ブログ",
      recipe: "レシピ・献立",
      enlab: "enLABメモ",
      marche: "マルシェ出品"
    };
    const safeKind = kindLabels[payload?.kind] ? payload.kind : "tweet";
    const clean = {
      id: payload?.id ? String(payload.id) : "dr-" + Date.now(),
      kind: safeKind,
      kindLabel: kindLabels[safeKind],
      category: SEC.sanitizePlainText(payload?.category || "", 24),
      title: SEC.sanitizePlainText(payload?.title || "", 80),
      body: SEC.sanitizePlainText(payload?.body || "", 4000),
      photoUrl: typeof payload?.photoUrl === "string" ? payload.photoUrl : "",
      updatedAt: todayYmd()
    };
    if (!clean.title && !clean.body) {
      return { ok: false, error: "タイトルか本文を入力してください" };
    }

    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.saveDraft) {
      return window.ENJOY_DEMO_DB.saveDraft(clean);
    }

    const draft = loadDraftStore();
    if (!Array.isArray(draft.drafts)) draft.drafts = [];
    const idx = draft.drafts.findIndex((d) => d.id === clean.id);
    if (idx >= 0) draft.drafts[idx] = clean;
    else draft.drafts.unshift(clean);
    saveDraftStoreNow();
    return { ok: true, draft: clean };
  }

  function deleteDraft(id) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.deleteDraft) {
      return window.ENJOY_DEMO_DB.deleteDraft(id);
    }
    const draft = loadDraftStore();
    draft.drafts = (draft.drafts || []).filter((d) => d.id !== id);
    saveDraftStoreNow();
    return { ok: true };
  }

  async function publishDraft(id) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.publishDraft) {
      return window.ENJOY_DEMO_DB.publishDraft(id);
    }
    const draft = loadDraftStore();
    const target = (draft.drafts || []).find((d) => d.id === id);
    if (!target) return { ok: false, error: "下書きが見つかりません" };

    // 電波オフライン時は送信せず下書きを保護
    if (!navigator.onLine) {
      return { ok: false, error: "オフラインのため公開できません。電波が戻ってから再度お試しください（下書きは保護されています）" };
    }

    if (target.kind === "blog") {
      const res = await postCommunityBlog({
        title: target.title || "無題のブログ",
        category: target.category || "ブログ",
        body: target.body,
        photoUrl: target.photoUrl || ""
      });
      if (!res.ok) return res;
      draft.drafts = draft.drafts.filter((d) => d.id !== id);
      saveDraftStoreNow();
      return { ok: true, posted: res.blog };
    }

    if (target.kind === "tweet") {
      const text = target.title ? `${target.title}\n${target.body}` : target.body;
      const res = await postCommunityTweet({
        category: target.category || "none",
        body: text,
        photoUrl: target.photoUrl || ""
      });
      if (!res.ok) return res;
      draft.drafts = draft.drafts.filter((d) => d.id !== id);
      saveDraftStoreNow();
      return { ok: true, posted: res.tweet };
    }

    const tabMap = { recipe: "season", enlab: "enlab", marche: "marche" };
    const posted = {
      id: "act-" + Date.now(),
      kind: target.kind,
      kindLabel: target.kindLabel,
      title: target.title,
      body: target.body,
      time: "たった今",
      likes: 0,
      comments: 0,
      targetTab: tabMap[target.kind] || "home"
    };
    draft.my_activities.unshift(posted);
    draft.drafts = draft.drafts.filter((d) => d.id !== id);
    saveDraftStoreNow();
    return { ok: true, posted };
  }  

 function getEnchanState() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getEnchanState) {
      return window.ENJOY_DEMO_DB.getEnchanState();
    }
    const draft = loadDraftStore();
    const en = draft.enchan;
    const today = todayYmd();
    if (en.walksDate !== today) {
      en.walksDate = today;
      en.walksDone = 0;
      saveDraftStoreNow();
    }
    const labEggs = flattenAllDevRooms((draft.enlab_threads || []).map(normalizeChatThread)).map((r) => ({
      id: r.id,
      title: r.title || "企画のたまご",
      progressPct: Number(r.progressPct || 0)
    }));
    return {
      ...en,
      labEggs,
      visitors: []
    };
  }

  function updateEnchanAction(action, payload) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.updateEnchanAction) {
      return window.ENJOY_DEMO_DB.updateEnchanAction(action, payload);
    }
    const draft = loadDraftStore();
    const en = draft.enchan;
    const today = todayYmd();
    if (en.walksDate !== today) {
      en.walksDate = today;
      en.walksDone = 0;
    }

    let walkLimitReached = false;

    const addBond = (delta) => {
      en.bondExpPct = Number(en.bondExpPct || 0) + delta;
      while (en.bondExpPct >= 100) {
        en.bondExpPct -= 100;
        en.bondLv = Number(en.bondLv || 1) + 1;
      }
      en.nestLabel = en.bondLv >= 3 ? `Lv.${en.bondLv}：木漏れ日の丸太の巣` : "Lv1〜2：あたたかい小枝の巣";
    };

    const addAffection = (delta) => {
      en.affectionPct = Number(en.affectionPct || 0) + delta;
      while (en.affectionPct >= 100) {
        en.affectionPct -= 100;
        en.affectionRank = Number(en.affectionRank || 1) + 1;
      }
    };

    if (action === "pet") {
      en.sleeping = false;
      addAffection(8);
      addBond(4);
      en.moodText = "なでてもらってごきげん！";
    } else if (action === "walk") {
      if (en.walksDone >= (en.walksMax || 3)) {
        walkLimitReached = true;
      } else {
        en.sleeping = false;
        en.walksDone += 1;
        addAffection(15);
        addBond(10);
        en.moodText = `お散歩で新しいご縁を見つけたよ！（${en.walksDone}/${en.walksMax || 3}）`;
      }
    } else if (action === "toggle_sleep") {
      en.sleeping = !en.sleeping;
      en.moodText = en.sleeping ? "すやすや... いい夢みてるよ" : "おはよう！今日もいっしょに進めよ";
    } else if (action === "set_accessory") {
      const valid = ["none", "leaf", "tomato", "flower"];
      en.accessory = valid.includes(payload) ? payload : "none";
      en.moodText = "小物がお似合いでうれしいな";
    }

    saveDraftStoreNow();
    return { ...getEnchanState(), walkLimitReached };
  }

  function petEnchan() {
    return updateEnchanAction("pet");
  }
    // ---------------------------------------------------------
  // 7-B. 電波強度チェック ＆ みんな（つぶやき・ブログ・地域のつくり手）
  // ---------------------------------------------------------
  const TWEET_CAT_LABELS = Object.freeze({
    none: "",
    want: "ほしい",
    trouble: "困りごと",
    idea: "ひらめき",
    report: "試作レポ",
    daily: "日常",
    blog: "ブログ"
  });

  function extractHashtags(text) {
    const matches = String(text || "").match(/#([^\s#、。,.!！?？]+)/g) || [];
    const uniq = [];
    matches.forEach((raw) => {
      const clean = raw.slice(1).trim().slice(0, 24);
      if (clean && !uniq.includes(clean)) uniq.push(clean);
    });
    return uniq;
  }

  function getNetworkStatus() {
    if (!navigator.onLine) {
      return {
        online: false,
        level: "offline",
        label: "オフライン（下書き保存のみ）",
        detail: "電波が回復すると公開できます。入力内容は端末へ安全に保存されます"
      };
    }
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const eff = conn?.effectiveType || "";
    const rtt = Number(conn?.rtt || 0);
    const downlink = Number(conn?.downlink || 0);
    const isWeak =
      eff === "slow-2g" ||
      eff === "2g" ||
      eff === "3g" ||
      rtt >= 450 ||
      (downlink > 0 && downlink < 1.2) ||
      Boolean(conn?.saveData);

    if (isWeak) {
      return {
        online: true,
        level: "weak",
        label: "電波弱め（こまめに下書き推奨）",
        detail: `回線: ${eff || "低速"}${rtt ? ` / 応答 ${rtt}ms` : ""}（送信失敗時は自動で下書き退避します）`
      };
    }
    return {
      online: true,
      level: "good",
      label: "電波良好",
      detail: eff ? `回線: ${eff.toUpperCase()}` : "オンライン接続中"
    };
  }

  function saveComposerBackup(data) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.saveComposerBackup) {
      return window.ENJOY_DEMO_DB.saveComposerBackup(data);
    }
    const draft = loadDraftStore();
    draft.composer_autosave = data ? { ...data, savedAt: Date.now() } : null;
    saveDraftStoreNow();
    return draft.composer_autosave;
  }

  function getComposerBackup() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getComposerBackup) {
      return window.ENJOY_DEMO_DB.getComposerBackup();
    }
    return loadDraftStore().composer_autosave || null;
  }

  async function prepareOptionalPhotoUrl(file, folder) {
    if (!file) return "";
    const { blob } = await SEC.convertImageToSafeWebP(file);
    const dataUrl = await blobToDataUrl(blob);
    if (!ENV.isDemoMode() && _sessionUser) {
      const path = `${_sessionUser.id}/${folder}/${Date.now()}.webp`;
      const up = await uploadSafeWebP(file, path);
      if (up.ok && up.url) return up.url;
    }
    return dataUrl;
  }

  let _v6CloudMakersCache = null;
  let _v6CloudMakersAt = 0;
  async function fetchCloudTweetsAndMakers() {
    if (_v6CloudMakersCache && (Date.now() - _v6CloudMakersAt < 45000)) return _v6CloudMakersCache;
    if (window.location.protocol === 'file:') {
      _v6CloudMakersCache = { tweets: [], makers: [] };
      _v6CloudMakersAt = Date.now();
      return _v6CloudMakersCache;
    }
    const sb = getSupabase();
    if (!sb || !navigator.onLine) return { tweets: [], makers: [] };
    try {
      const [twRes, profRes] = await Promise.all([
        sb
          .from(CFG.TABLES.TWEETS)
          .select("tweet_id, user_id, category, body, image_urls, public_area, created_at")
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .limit(30),
        sb
          .from(CFG.TABLES.PROFILES)
          .select("user_id, display_name, public_area, bio, map_visible, avatar_url, diag_type")
          .limit(60)
      ]);

      const profMap = {};
      const makers = [];
      (profRes.data || []).forEach((p) => {
        profMap[p.user_id] = p;
        makers.push({
          id: p.user_id,
          name: p.display_name || "メンバー",
          area: p.public_area || "エリア未設定",
          role: "craft",
          roleLabel: p.diag_type || "メンバー",
          tags: [],
          bio: p.bio || "",
          avatarUrl: p.avatar_url || "",
          coverUrl: p.avatar_url || "",
          mapVisible: p.map_visible !== false,
          lat: null,
          lng: null
        });
      });

      const tweets = (twRes.data || []).map((row) => {
        const author = profMap[row.user_id] || {};
        const cat = TWEET_CAT_LABELS[row.category] !== undefined ? row.category : "none";
        const body = row.body || "";
        const imgs = Array.isArray(row.image_urls) ? row.image_urls : [];
        return {
          id: `tw-${row.tweet_id}`,
          authorName: author.display_name || "メンバー",
          authorArea: row.public_area || author.public_area || "",
          authorAvatar: author.avatar_url || "",
          category: cat,
          categoryLabel: TWEET_CAT_LABELS[cat] || "",
          body,
          tags: extractHashtags(body),
          photoUrl: imgs[0] || "",
          time: row.created_at ? String(row.created_at).slice(0, 10) : "",
          likes: 0,
          seeds: 0,
          comments: [],
          linkedBlogId: "",
          linkedBlogTitle: "",
          linkedBlogThumb: ""
        };
      });

      _v6CloudMakersCache = { tweets, makers };
      _v6CloudMakersAt = Date.now();
      return _v6CloudMakersCache;
    } catch (err) {
      console.warn("[EN•joy] みんなクラウド取得スキップ:", err.message);
      return { tweets: [], makers: [] };
    }
  }

  function collectPublicCommunityPolls(staticData, draft) {
    const myVotes = draft?.poll_votes || {};
    const out = [];
    const seen = new Set();

    // 1) enLAB で「外のみんなにも聞く (isPublicBranch)」がONの公開2択を最優先で連動
    const threads = (draft?.enlab_threads || []).map(normalizeChatThread);
    threads.forEach((th) => {
      (th.devRooms || []).forEach((rm) => {
        (rm.polls || []).forEach((pl) => {
          if (!pl?.isPublicBranch || !Array.isArray(pl.options) || pl.options.length < 2) return;
          const pid = String(pl.id);
          if (seen.has(pid)) return;
          seen.add(pid);
          out.push({
            id: pid,
            source: "enlab",
            threadId: th.id,
            roomId: rm.id,
            badge: `🧪 開発ラボ公開2択（${rm.genre || "新商品"}）`,
            question: `${rm.imageBoard?.displayTitle || rm.title}：${pl.title}`,
            relatedIng: "",
            myChoice: pl.myVote || myVotes[pid] || "",
            options: pl.options.slice(0, 2).map((o, idx) => ({
              key: String(o.key || (idx === 0 ? "A" : "B")),
              label: String(o.label || ""),
              votes: Math.max(0, Number(o.votes || 0))
            }))
          });
        });
      });
    });

    // 2) R2 工場生成アンケート（dailyFeed.community_polls および enjoy_question_bank.json）
    const feedPolls = Array.isArray(staticData?.dailyFeed?.community_polls) ? staticData.dailyFeed.community_polls : [];
    const qBank = Array.isArray(staticData?.questionBank?.questions) ? staticData.questionBank.questions : [];
    [...feedPolls, ...qBank].forEach((raw, idx) => {
      if (!raw || !Array.isArray(raw.options) || raw.options.length < 2) return;
      const pid = SEC.sanitizePlainText(raw.id || `qbank-${idx}`, 48);
      if (!pid || seen.has(pid)) return;
      seen.add(pid);
      const myChoice = myVotes[pid] || "";
      out.push({
        id: pid,
        source: "factory",
        badge: SEC.sanitizePlainText(raw.badge || raw.category || "🗳️ みんなの0秒本音アンケート", 32),
        question: SEC.sanitizePlainText(raw.question || raw.title || "", 140),
        relatedIng: SEC.sanitizePlainText(raw.relatedIng || "", 24),
        myChoice,
        options: raw.options.slice(0, 2).map((o, oIdx) => {
          const k = String(o.key || (oIdx === 0 ? "A" : "B"));
          const baseCnt = Math.max(0, Number(o.count ?? o.votes ?? 0));
          return {
            key: k,
            label: SEC.sanitizePlainText(o.label || o.text || `選択肢${k}`, 70),
            votes: baseCnt + (myChoice === k ? 1 : 0)
          };
        })
      });
    });

    return out.filter((p) => p.question);
  }

  async function voteCommunityPoll(pollId, choiceKey) {
    const pid = SEC.sanitizePlainText(pollId || "", 48);
    const cKey = SEC.sanitizePlainText(choiceKey || "A", 8);
    if (!pid) return { ok: false };

    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.voteCommunityPoll) {
      return window.ENJOY_DEMO_DB.voteCommunityPoll(pid, cKey);
    }

    const draft = loadDraftStore();
    if (!draft.poll_votes || typeof draft.poll_votes !== "object") draft.poll_votes = {};
    draft.poll_votes[pid] = cKey;

    // enLAB の公開分岐多数決であれば開発ルーム側の票数にもリアルタイム還流（10票ボーナス直結！）
    (draft.enlab_threads || []).forEach((th) => {
      (th.devRooms || []).forEach((rm) => {
        const hit = (rm.polls || []).find((p) => p.id === pid && p.isPublicBranch);
        if (hit) {
          if (hit.myVote) {
            const prev = (hit.options || []).find((o) => o.key === hit.myVote);
            if (prev) prev.votes = Math.max(0, Number(prev.votes || 0) - 1);
          }
          const nxt = (hit.options || []).find((o) => o.key === cKey);
          if (nxt) {
            nxt.votes = Number(nxt.votes || 0) + 1;
            hit.myVote = cKey;
          }
        }
      });
    });

    saveDraftStoreNow();
    recordUserSignal("guest_0sec_poll_vote", { tab: "community", targetId: pid, tag: cKey });

    const sb = getSupabase();
    if (sb && _sessionUser) {
      try {
        await sb.from(CFG.TABLES.RESEARCH_VOTES).upsert(
          { poll_id: pid, user_id: _sessionUser.id, choice_key: cKey },
          { onConflict: "poll_id,user_id" }
        );
      } catch {
        /* ignore */
      }
    }
    return { ok: true, isGuest: !_sessionUser };
  }

  async function getCommunityData() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getCommunityData) {
      return window.ENJOY_DEMO_DB.getCommunityData();
    }
    const draft = loadDraftStore();
    const [{ data: staticData }, cloud] = await Promise.all([
      syncStaticData(),
      fetchCloudTweetsAndMakers()
    ]);

    const r2BlogsRaw = Array.isArray(staticData?.editorialBlogs?.blogs) ? staticData.editorialBlogs.blogs : [];
    const r2Blogs = r2BlogsRaw.map((b, idx) => ({
      id: SEC.sanitizePlainText(b?.id || `ed-blg-${idx}`, 48),
      authorName: SEC.sanitizePlainText(b?.authorName || "EN•joy 公式編集部", 40),
      authorArea: SEC.sanitizePlainText(b?.authorArea || "公式リサーチ", 30),
      authorAvatar: "",
      isEditorial: true,
      category: SEC.sanitizePlainText(b?.category || "食と開発の知恵", 24),
      title: SEC.sanitizePlainText(b?.title || "", 90),
      body: SEC.sanitizePlainText(b?.body || "", 5000),
      tags: Array.isArray(b?.tags) ? b.tags.slice(0, 8).map((t) => SEC.sanitizePlainText(t, 24)) : [],
      coverUrl: SEC.sanitizeUrl(b?.coverUrl || ""),
      seoUrl: SEC.sanitizeUrl(b?.seoUrl || ""),
      time: SEC.sanitizePlainText(b?.time || b?.date || todayYmd(), 20),
      likes: Number(b?.likes || 0)
    })).filter((b) => b.title && b.body);

    const r2BlogTweets = r2Blogs.slice(0, 10).map((b) => ({
      id: `tw-${b.id}`,
      authorName: b.authorName,
      authorArea: b.authorArea,
      authorAvatar: "",
      isEditorial: true,
      category: "blog",
      categoryLabel: "公式ブログ",
      body: SEC.sanitizePlainText(b.tags.length ? `📖 特集記事を公開しました！ ${b.tags.slice(0, 3).map((t) => `#${t}`).join(" ")}` : "📖 特集記事を公開しました！", 200),
      tags: b.tags,
      photoUrl: "",
      time: b.time,
      likes: 0,
      seeds: 0,
      comments: [],
      linkedBlogId: b.id,
      linkedBlogTitle: b.title,
      linkedBlogThumb: b.coverUrl
    }));

    const seen = new Set();
    const tweets = [];
    [...(draft.community_tweets || []), ...cloud.tweets, ...r2BlogTweets].forEach((t) => {
      if (!t || seen.has(t.id)) return;
      seen.add(t.id);
      tweets.push(t);
    });

    const seenBlogs = new Set();
    const mergedBlogs = [];
    [...(draft.community_blogs || []), ...r2Blogs].forEach((b) => {
      if (!b || seenBlogs.has(b.id)) return;
      seenBlogs.add(b.id);
      mergedBlogs.push(b);
    });

    return {
      tweets,
      blogs: mergedBlogs,
      polls: collectPublicCommunityPolls(staticData, draft),
      affItems: Array.isArray(draft.community_aff_items) ? draft.community_aff_items : [],
      makers: cloud.makers,
      likedTweetIds: Array.isArray(draft.liked_tweet_ids) ? draft.liked_tweet_ids : [],
      seededTweetIds: Array.isArray(draft.seeded_tweet_ids) ? draft.seeded_tweet_ids : [],
      likedMakerIds: Array.isArray(draft.liked_maker_ids) ? draft.liked_maker_ids : []
    };
  }

  async function postCommunityTweet(payload) {
    const rawCat = payload?.category || "none";
    const safeCat = Object.prototype.hasOwnProperty.call(TWEET_CAT_LABELS, rawCat) ? rawCat : "none";
    const cleanBody = SEC.sanitizePlainText(payload?.body || "", 1000);
    if (!cleanBody) return { ok: false, error: "本文を入力してください" };

    let photoUrl = typeof payload?.photoUrl === "string" ? payload.photoUrl : "";
    if (payload?.file) {
      photoUrl = await prepareOptionalPhotoUrl(payload.file, "tweets");
    }

    // 電波オフライン時は自動で下書き退避（文章消失ゼロ）
    if (!ENV.isDemoMode() && !navigator.onLine) {
      saveDraft({ kind: "tweet", category: safeCat, title: "", body: cleanBody, photoUrl });
      saveComposerBackup(null);
      return {
        ok: false,
        savedAsDraft: true,
        error: "オフラインのため「下書き」へ自動保存しました。電波が戻ったら公開できます"
      };
    }

    const newTweet = {
      id: "tw-" + Date.now(),
      authorName: _currentProfile?.display_name || "あなた",
      authorArea: _currentProfile?.public_area || "",
      authorAvatar: _currentProfile?.avatar_url || "",
      category: safeCat,
      categoryLabel: TWEET_CAT_LABELS[safeCat] || "",
      body: cleanBody,
      tags: extractHashtags(cleanBody),
      photoUrl,
      time: "たった今",
      likes: 0,
      seeds: 0,
      comments: [],
      linkedBlogId: payload?.linkedBlogId || "",
      linkedBlogTitle: SEC.sanitizePlainText(payload?.linkedBlogTitle || "", 80),
      linkedBlogThumb: typeof payload?.linkedBlogThumb === "string" ? payload.linkedBlogThumb : ""
    };

    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.postCommunityTweet) {
      saveComposerBackup(null);
      return window.ENJOY_DEMO_DB.postCommunityTweet(newTweet);
    }

    // 本番：ログイン済みなら Supabase tweets テーブルへ保存（DB制約 want|trouble|idea へ安全マップ）
    const sb = getSupabase();
    if (sb && _sessionUser) {
      const dbCat = safeCat === "want" || safeCat === "trouble" ? safeCat : "idea";
      try {
        const { error } = await sb.from(CFG.TABLES.TWEETS).insert({
          user_id: _sessionUser.id,
          category: dbCat,
          body: cleanBody,
          image_urls: photoUrl && /^https?:\/\//i.test(photoUrl) ? [photoUrl] : [],
          public_area: _currentProfile?.public_area || "",
          status: "active"
        });
        if (error) throw error;
      } catch (err) {
        saveDraft({ kind: "tweet", category: safeCat, title: "", body: cleanBody, photoUrl });
        saveComposerBackup(null);
        return {
          ok: false,
          savedAsDraft: true,
          error: "通信が不安定だったため「下書き」へ自動退避しました"
        };
      }
    }

    const draft = loadDraftStore();
    draft.community_tweets.unshift(newTweet);
    draft.my_activities.unshift({
      id: "act-" + Date.now(),
      kind: "tweet",
      kindLabel: newTweet.categoryLabel ? `つぶやき・${newTweet.categoryLabel}` : "つぶやき",
      title: newTweet.linkedBlogTitle || "",
      body: newTweet.body,
      time: "たった今",
      likes: 0,
      comments: 0,
      targetTab: "community"
    });
    saveComposerBackup(null);
    saveDraftStoreNow();
    return { ok: true, tweet: newTweet };
  }

  async function postCommunityBlog(payload) {
    const cleanTitle = SEC.sanitizePlainText(payload?.title || "", 80);
    const cleanBody = SEC.sanitizePlainText(payload?.body || "", 4000);
    const cleanCat = SEC.sanitizePlainText(payload?.category || "ブログ", 20) || "ブログ";
    if (!cleanTitle || !cleanBody) {
      return { ok: false, error: "タイトルと本文を入力してください" };
    }

    let photoUrl = typeof payload?.photoUrl === "string" ? payload.photoUrl : "";
    if (payload?.file) {
      photoUrl = await prepareOptionalPhotoUrl(payload.file, "blogs");
    }

    if (!ENV.isDemoMode() && !navigator.onLine) {
      saveDraft({ kind: "blog", category: cleanCat, title: cleanTitle, body: cleanBody, photoUrl });
      saveComposerBackup(null);
      return {
        ok: false,
        savedAsDraft: true,
        error: "オフラインのためブログを「下書き」へ自動保存しました"
      };
    }

    const blogId = "blg-" + Date.now();
    const tags = extractHashtags(`${cleanTitle} ${cleanBody}`);
    const newBlog = {
      id: blogId,
      authorName: _currentProfile?.display_name || "あなた",
      authorArea: _currentProfile?.public_area || "",
      authorAvatar: _currentProfile?.avatar_url || "",
      category: cleanCat,
      title: cleanTitle,
      body: cleanBody,
      tags,
      coverUrl: photoUrl,
      time: todayYmd(),
      likes: 0
    };

    // ブログ公開時、つぶやきへ1行自動紐づけ
    const hashSuffix = tags.length ? " " + tags.slice(0, 3).map((t) => `#${t}`).join(" ") : "";
    const linkedTweet = {
      id: "tw-blg-" + Date.now(),
      authorName: newBlog.authorName,
      authorArea: newBlog.authorArea,
      authorAvatar: newBlog.authorAvatar,
      category: "blog",
      categoryLabel: "ブログ",
      body: `ブログを更新しました！${hashSuffix}`.trim(),
      tags,
      photoUrl: "",
      time: "たった今",
      likes: 0,
      seeds: 0,
      comments: [],
      linkedBlogId: blogId,
      linkedBlogTitle: cleanTitle,
      linkedBlogThumb: photoUrl
    };

    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.postCommunityBlog) {
      saveComposerBackup(null);
      return window.ENJOY_DEMO_DB.postCommunityBlog(newBlog, linkedTweet);
    }

    const draft = loadDraftStore();
    draft.community_blogs.unshift(newBlog);
    draft.community_tweets.unshift(linkedTweet);
    draft.my_activities.unshift({
      id: "act-" + Date.now(),
      kind: "tweet",
      kindLabel: "ブログ",
      title: cleanTitle,
      body: cleanBody.slice(0, 120),
      time: "たった今",
      likes: 0,
      comments: 0,
      targetTab: "community"
    });
    saveComposerBackup(null);
    saveDraftStoreNow();
    return { ok: true, blog: newBlog, tweet: linkedTweet };
  }

  function toggleTweetReaction(tweetId, type) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.toggleTweetReaction) {
      return window.ENJOY_DEMO_DB.toggleTweetReaction(tweetId, type);
    }
    const draft = loadDraftStore();
    const listKey = type === "seed" ? "seeded_tweet_ids" : "liked_tweet_ids";
    if (!Array.isArray(draft[listKey])) draft[listKey] = [];
    const exists = draft[listKey].includes(tweetId);
    if (exists) draft[listKey] = draft[listKey].filter((id) => id !== tweetId);
    else draft[listKey].push(tweetId);

    const target = (draft.community_tweets || []).find((t) => t.id === tweetId);
    if (target) {
      const field = type === "seed" ? "seeds" : "likes";
      target[field] = Math.max(0, Number(target[field] || 0) + (exists ? -1 : 1));
    }
    saveDraftStoreNow();
    return { ok: true, active: !exists };
  }

  function addTweetComment(tweetId, text) {
    const clean = SEC.sanitizePlainText(text || "", 300);
    if (!clean) return { ok: false, error: "コメントを入力してください" };
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.addTweetComment) {
      return window.ENJOY_DEMO_DB.addTweetComment(tweetId, clean);
    }
    const draft = loadDraftStore();
    const target = (draft.community_tweets || []).find((t) => t.id === tweetId);
    if (target) {
      if (!Array.isArray(target.comments)) target.comments = [];
      target.comments.push({
        id: "cm-" + Date.now(),
        author: _currentProfile?.display_name || "あなた",
        body: clean,
        time: "たった今"
      });
      saveDraftStoreNow();
    }
    return { ok: true };
  }

  function toggleMakerLike(makerId) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.toggleMakerLike) {
      return window.ENJOY_DEMO_DB.toggleMakerLike(makerId);
    }
    const draft = loadDraftStore();
    if (!Array.isArray(draft.liked_maker_ids)) draft.liked_maker_ids = [];
    const exists = draft.liked_maker_ids.includes(makerId);
    if (exists) draft.liked_maker_ids = draft.liked_maker_ids.filter((id) => id !== makerId);
    else draft.liked_maker_ids.push(makerId);
    saveDraftStoreNow();
    return { ok: true, active: !exists };
  }

  async function postCommunityAffItem(payload) {
    const cleanTitle = SEC.sanitizePlainText(payload?.title || "", 80);
    const cleanBody = SEC.sanitizePlainText(payload?.body || "", 600);
    const cleanCat = SEC.sanitizePlainText(payload?.category || "おすすめ", 20) || "おすすめ";
    const safeUrl = SEC.sanitizeUrl(payload?.productUrl || "");
    if (!cleanTitle || !cleanBody) {
      return { ok: false, error: "商品名とおすすめ理由を入力してください" };
    }
    if (!safeUrl) {
      return { ok: false, error: "有効な商品URL（https://...）を入力してください" };
    }

    const platform = /amazon\.|amzn\./i.test(safeUrl)
      ? "Amazon"
      : /rakuten\./i.test(safeUrl)
        ? "楽天"
        : "ショップ";

    const tags = extractHashtags(`${cleanTitle} ${cleanBody}`);
    const newItem = {
      id: "aff-" + Date.now(),
      authorName: _currentProfile?.display_name || "あなた",
      authorArea: _currentProfile?.public_area || "",
      category: cleanCat,
      platform,
      title: cleanTitle,
      body: cleanBody,
      productUrl: safeUrl,
      tags,
      time: todayYmd()
    };

    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.postCommunityAffItem) {
      saveComposerBackup(null);
      return window.ENJOY_DEMO_DB.postCommunityAffItem(newItem);
    }

    const draft = loadDraftStore();
    if (!Array.isArray(draft.community_aff_items)) draft.community_aff_items = [];
    draft.community_aff_items.unshift(newItem);
    draft.my_activities.unshift({
      id: "act-" + Date.now(),
      kind: "tweet",
      kindLabel: "50:50紹介",
      title: cleanTitle,
      body: cleanBody.slice(0, 120),
      time: "たった今",
      likes: 0,
      comments: 0,
      targetTab: "community"
    });
    saveComposerBackup(null);
    saveDraftStoreNow();
    return { ok: true, item: newItem };
  }
  
  // ---------------------------------------------------------
  // 7-C. enLAB（3階層：トーク・開発ルーム・ともだち / LINE風トーク / 攻略マップ＆アトリエ工房＋公開合意ガード）
  // ---------------------------------------------------------
  const DEFAULT_LABEL_CHECKS = Object.freeze([
    { id: "chk_name",      label: "名称（一般的名称）の決定", done: false },
    { id: "chk_ingred",    label: "原材料名（重量順）＆特定原材料アレルゲン確認", done: false },
    { id: "chk_weight",    label: "内容量・固形量の記載", done: false },
    { id: "chk_expiry",    label: "賞味期限（保存試験目安）＆保存方法", done: false },
    { id: "chk_maker",     label: "製造者または販売者の氏名・住所表記", done: false },
    { id: "chk_nutrition", label: "栄養成分表示（熱量・たんぱく質・脂質・炭水化物・食塩相当量）", done: false },
    { id: "chk_license",   label: "製造施設の営業許可・委託OEM契約の確認", done: false }
  ]);

  const ENLAB_STEPS = Object.freeze([
    { key: "seed",   short: "タネ",     label: "STEP 1：タネ",           pct: 15 },
    { key: "plan",   short: "企画原価", label: "STEP 2：企画・原価設計", pct: 35 },
    { key: "proto",  short: "試作",     label: "STEP 3：試作テスト",     pct: 60 },
    { key: "legal",  short: "表示法規", label: "STEP 4：表示・法規確認", pct: 80 },
    { key: "launch", short: "巣立ち",   label: "STEP 5：巣立ち準備",     pct: 100 }
  ]);

  const TEAM_ONLY_FORBIDDEN_KEYS = Object.freeze([
    "cost", "materialyen", "packageyen", "processyen", "priceyen", "costyen",
    "recipe", "agreement", "agreementtext", "messages", "body", "secret",
    "secret_pride", "phone", "legal_name", "address", "whylist"
  ]);

  function sanitizeSignalPayload(rawPayload) {
    if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) return {};
    const out = {};
    Object.keys(rawPayload).slice(0, 12).forEach((k) => {
      const lk = String(k).toLowerCase();
      if (TEAM_ONLY_FORBIDDEN_KEYS.some((bad) => lk.includes(bad))) return;
      const v = rawPayload[k];
      if (typeof v === "number" || typeof v === "boolean") out[k] = v;
      else if (typeof v === "string") out[k] = SEC.sanitizePlainText(v, 48);
    });
    return out;
  }

  function shiftYmd(baseYmd, deltaDays) {
    const m = String(baseYmd || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return todayYmd();
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    d.setDate(d.getDate() + deltaDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function normalizeImageBoard(rawBoard, fallbackTitle) {
    const b = rawBoard && typeof rawBoard === "object" ? rawBoard : {};
    const album = Array.isArray(b.album)
      ? b.album.slice(0, 12).map((a, idx) => ({
          id: a?.id ? String(a.id) : `alb-${idx}-${Date.now()}`,
          stage: SEC.sanitizePlainText(a?.stage || "試作", 20),
          caption: SEC.sanitizePlainText(a?.caption || "", 80),
          url: typeof a?.url === "string" ? a.url : "",
          visible: a?.visible !== false,
          date: SEC.sanitizePlainText(a?.date || todayYmd(), 16)
        }))
      : [];
    const cards = Array.isArray(b.cards)
      ? b.cards.slice(0, 12).map((c, idx) => ({
          id: c?.id ? String(c.id) : `ibc-${idx}-${Date.now()}`,
          kind: SEC.sanitizePlainText(c?.kind || "こだわり", 20),
          title: SEC.sanitizePlainText(c?.title || "", 60),
          body: SEC.sanitizePlainText(c?.body || "", 240),
          visible: c?.visible !== false
        }))
      : [];
    return {
      catchcopy: SEC.sanitizePlainText(b.catchcopy || "", 90),
      intro: SEC.sanitizePlainText(b.intro || "", 300),
      displayTitle: SEC.sanitizePlainText(b.displayTitle || fallbackTitle || "", 80),
      album,
      cards
    };
  }

  function normalizeMenuBoard(rawMenu) {
    const m = rawMenu && typeof rawMenu === "object" ? rawMenu : {};
    const style = ["kraft", "chalk", "washi"].includes(m.style) ? m.style : "kraft";
    const items = Array.isArray(m.items)
      ? m.items.slice(0, 20).map((it, idx) => ({
          id: it?.id ? String(it.id) : `mb-${idx}-${Date.now()}`,
          name: SEC.sanitizePlainText(it?.name || "", 60),
          spec: SEC.sanitizePlainText(it?.spec || "", 40),
          priceYen: Math.max(0, Number(it?.priceYen ?? 0)),
          tag: SEC.sanitizePlainText(it?.tag || "", 24),
          note: SEC.sanitizePlainText(it?.note || "", 120),
          visible: it?.visible !== false
        }))
      : [];
    return {
      style,
      headerNote: SEC.sanitizePlainText(m.headerNote || "", 120),
      items
    };
  }

  function normalizePublicShare(rawShare) {
    const ps = rawShare && typeof rawShare === "object" ? rawShare : {};
    const thoughtLogs = Array.isArray(ps.thoughtLogs)
      ? ps.thoughtLogs.slice(0, 24).map((lg, idx) => ({
          id: lg?.id ? String(lg.id) : `tl-${idx}-${Date.now()}`,
          area: SEC.sanitizePlainText(lg?.area || "開発記録", 24),
          title: SEC.sanitizePlainText(lg?.title || "", 70),
          body: SEC.sanitizePlainText(lg?.body || "", 220),
          visible: Boolean(lg?.visible),
          date: SEC.sanitizePlainText(lg?.date || todayYmd(), 16)
        }))
      : [];
    return {
      showRoadmap: Boolean(ps.showRoadmap),
      showMedals: Boolean(ps.showMedals),
      showThoughtLogs: Boolean(ps.showThoughtLogs),
      thoughtLogs
    };
  }

  function normalizePublishRequests(rawReqs) {
    if (!Array.isArray(rawReqs)) return [];
    return rawReqs.slice(0, 20).map((r, idx) => ({
      id: r?.id ? String(r.id) : `preq-${idx}-${Date.now()}`,
      targetType: SEC.sanitizePlainText(r?.targetType || "", 30),
      targetLabel: SEC.sanitizePlainText(r?.targetLabel || "", 80),
      targetId: SEC.sanitizePlainText(r?.targetId || "", 60),
      proposedBy: SEC.sanitizePlainText(r?.proposedBy || "メンバー", 40),
      approvedIds: Array.isArray(r?.approvedIds) ? r.approvedIds.map(String) : [],
      needCount: Math.max(1, Number(r?.needCount || 1)),
      vetoedBy: SEC.sanitizePlainText(r?.vetoedBy || "", 40),
      status: ["pending", "approved", "vetoed"].includes(r?.status) ? r.status : "pending",
      createdAt: SEC.sanitizePlainText(r?.createdAt || todayYmd(), 24)
    }));
  }

  function normalizeOptIn(rawOpt) {
    const o = rawOpt && typeof rawOpt === "object" ? rawOpt : {};
    return {
      processShare: Boolean(o.processShare),
      processConsents: Array.isArray(o.processConsents) ? o.processConsents.map(String) : [],
      step5Agreed: Boolean(o.step5Agreed),
      step5Scopes: Array.isArray(o.step5Scopes)
        ? o.step5Scopes.filter((s) => ["cost_range", "proto_improve", "recipe_knowhow"].includes(s))
        : [],
      step5NoThirdPartySecret: Boolean(o.step5NoThirdPartySecret),
      step5MemberAgreedIds: Array.isArray(o.step5MemberAgreedIds) ? o.step5MemberAgreedIds.map(String) : []
    };
  }

  function normalizeDevRoom(raw) {
    const stepIdx = Math.max(0, Math.min(4, Number(raw?.stepIdx ?? 0)));
    const st = ENLAB_STEPS[stepIdx] || ENLAB_STEPS[0];
    const cleanTitle = SEC.sanitizePlainText(raw?.title || "新しい商品企画", 80);
    return {
      id: raw?.id ? String(raw.id) : "dev-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      title: cleanTitle,
      genre: SEC.sanitizePlainText(raw?.genre || "加工食品", 30),
      targetDate: SEC.sanitizePlainText(raw?.targetDate || "", 16),
      parentRoomId: raw?.parentRoomId ? String(raw.parentRoomId) : "",
      publicPreview: Boolean(raw?.publicPreview),
      rdTier: ["easy", "normal", "hard"].includes(raw?.rdTier) ? raw.rdTier : "easy",
      stealthQc: raw?.stealthQc && typeof raw.stealthQc === "object" ? raw.stealthQc : {},
      stepIdx,
      stepShort: st.short,
      stepLabel: raw?.stepLabel || st.label,
      progressPct: typeof raw?.progressPct === "number" ? raw.progressPct : st.pct,
      nextAction: SEC.sanitizePlainText(raw?.nextAction || "アイディアメモを整理する", 80),
      updatedAt: raw?.updatedAt || todayYmd(),
      optIn: normalizeOptIn(raw?.optIn),
      imageBoard: normalizeImageBoard(raw?.imageBoard, cleanTitle),
      menuBoard: normalizeMenuBoard(raw?.menuBoard),
      publicShare: normalizePublicShare(raw?.publicShare),
      publishRequests: normalizePublishRequests(raw?.publishRequests),
      biteQuests: Array.isArray(raw?.biteQuests) ? raw.biteQuests : [],
      voiceCounts: Array.isArray(raw?.voiceCounts) ? raw.voiceCounts : [],
      calendarEvents: Array.isArray(raw?.calendarEvents) ? raw.calendarEvents : [],
      messages: Array.isArray(raw?.messages) ? raw.messages : [],
      polls: Array.isArray(raw?.polls) ? raw.polls : [],
      todos: Array.isArray(raw?.todos) ? raw.todos : [],
      decisionMemos: Array.isArray(raw?.decisionMemos) ? raw.decisionMemos : [],
      marketPos: {
        target: SEC.sanitizePlainText(raw?.marketPos?.target || "", 120),
        competitors: SEC.sanitizePlainText(raw?.marketPos?.competitors || "", 120),
        reason: SEC.sanitizePlainText(raw?.marketPos?.reason || "", 200),
        priceRange: SEC.sanitizePlainText(raw?.marketPos?.priceRange || "", 60)
      },
      treeGoals: Array.isArray(raw?.treeGoals) ? raw.treeGoals : [],
      posPoints: Array.isArray(raw?.posPoints) ? raw.posPoints : [],
      boardNotes: Array.isArray(raw?.boardNotes) ? raw.boardNotes : [],
      whyList: Array.isArray(raw?.whyList) ? raw.whyList : [],
      protoAB: Array.isArray(raw?.protoAB) ? raw.protoAB : [],
      aiIdeas: Array.isArray(raw?.aiIdeas) ? raw.aiIdeas : [],
      cost: {
        materialYen: Number(raw?.cost?.materialYen ?? 120),
        packageYen: Number(raw?.cost?.packageYen ?? 45),
        processYen: Number(raw?.cost?.processYen ?? 60),
        priceYen: Number(raw?.cost?.priceYen ?? 580)
      },
      checks: Array.isArray(raw?.checks) && raw.checks.length
        ? raw.checks
        : DEFAULT_LABEL_CHECKS.map((c) => ({ ...c })),
      agreement: {
        rev: Number(raw?.agreement?.rev || 1),
        text: SEC.sanitizePlainText(
          raw?.agreement?.text || "・試作サンプルの材料費は折半する\n・レシピや原価情報はルーム外へ公開しない",
          800
        ),
        agreedCount: Number(raw?.agreement?.agreedCount || 0),
        totalMembers: Number(raw?.agreement?.totalMembers || 2),
        agreed: Boolean(raw?.agreement?.agreed)
      }
    };
  }

  function normalizeChatThread(raw) {
    const type = ["dm", "group", "solo"].includes(raw?.type) ? raw.type : "dm";
    const members = Array.isArray(raw?.members)
      ? raw.members.map((m) => ({
          id: String(m?.id || ""),
          name: SEC.sanitizePlainText(m?.name || "メンバー", 40),
          roleLabel: SEC.sanitizePlainText(m?.roleLabel || "メンバー", 30),
          isWatcher: Boolean(m?.isWatcher)
        }))
      : [];
    return {
      id: raw?.id ? String(raw.id) : "thr-" + Date.now(),
      type,
      title: SEC.sanitizePlainText(raw?.title || "トークルーム", 60),
      subtitle: SEC.sanitizePlainText(raw?.subtitle || "", 60),
      partnerId: raw?.partnerId ? String(raw.partnerId) : "",
      members,
      messages: Array.isArray(raw?.messages) ? raw.messages : [],
      parentDmId: raw?.parentDmId ? String(raw.parentDmId) : "",
      dmViewerUserIds: Array.isArray(raw?.dmViewerUserIds) ? raw.dmViewerUserIds : ["me"],
      devRooms: Array.isArray(raw?.devRooms) ? raw.devRooms.map(normalizeDevRoom) : [],
      updatedAt: raw?.updatedAt || todayYmd()
    };
  }

  function flattenAllDevRooms(threads) {
    const out = [];
    (threads || []).forEach((th) => {
      (th.devRooms || []).forEach((rm) => {
        out.push({
          ...rm,
          threadId: th.id,
          threadTitle: th.title,
          threadType: th.type,
          memberCount: (th.members || []).length || 1
        });
      });
    });
    return out;
  }

  function buildFriendsList(makers, threads, likedMakerIds) {
    const likedSet = new Set(Array.isArray(likedMakerIds) ? likedMakerIds : []);
    const dmPartnerMap = new Map();
    (threads || []).forEach((th) => {
      if (th.type === "dm" && th.partnerId) dmPartnerMap.set(th.partnerId, th);
    });
    const out = [];
    const seen = new Set();
    (makers || []).forEach((m) => {
      const dm = dmPartnerMap.get(m.id);
      const isLiked = likedSet.has(m.id);
      if (!dm && !isLiked) return;
      if (seen.has(m.id)) return;
      seen.add(m.id);
      out.push({
        ...m,
        hasTalk: Boolean(dm),
        threadId: dm ? dm.id : "",
        isLiked,
        relationLabel: dm && isLiked ? "トーク中・応援済" : dm ? "トーク中" : "応援済み"
      });
    });
    return out;
  }

  function recordUserSignal(eventType, meta = {}) {
    if (typeof scheduleCloudSignalFlush === "function") scheduleCloudSignalFlush();
    const cleanType = SEC.sanitizePlainText(eventType || "", 40);
    if (!cleanType) return { ok: false };
    const entry = {
      id: "sig-" + Date.now(),
      type: cleanType,
      tab: SEC.sanitizePlainText(meta?.tab || "", 20),
      targetId: SEC.sanitizePlainText(meta?.targetId || "", 48),
      tag: SEC.sanitizePlainText(meta?.tag || "", 40),
      payload: sanitizeSignalPayload(meta?.payload),
      at: new Date().toISOString()
    };
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.recordUserSignal) {
      return window.ENJOY_DEMO_DB.recordUserSignal(entry);
    }
    const draft = loadDraftStore();
    if (!Array.isArray(draft.ai_behavior_signals)) draft.ai_behavior_signals = [];
    draft.ai_behavior_signals.unshift(entry);
    if (draft.ai_behavior_signals.length > 200) {
      draft.ai_behavior_signals = draft.ai_behavior_signals.slice(0, 200);
    }
    saveDraftStoreNow();
    return { ok: true, count: draft.ai_behavior_signals.length };
  }

  async function getEnlabData() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getEnlabData) {
      return window.ENJOY_DEMO_DB.getEnlabData();
    }
    const draft = loadDraftStore();
    if (!Array.isArray(draft.enlab_threads)) draft.enlab_threads = [];
    const threads = draft.enlab_threads.map(normalizeChatThread);
    const [{ data: staticData }, cloud] = await Promise.all([
      syncStaticData(),
      fetchCloudTweetsAndMakers()
    ]);
    const likedMakerIds = Array.isArray(draft.liked_maker_ids) ? draft.liked_maker_ids : [];
    return {
      currentUserId: _sessionUser?.id || "me",
      myArea: _currentProfile?.public_area || "",
      diagType: _currentProfile?.diag_type || "",
      signalCount: Array.isArray(draft.ai_behavior_signals) ? draft.ai_behavior_signals.length : 0,
      threads,
      allRooms: flattenAllDevRooms(threads),
      friends: buildFriendsList(cloud.makers, threads, likedMakerIds),
      makers: cloud.makers,
      likedMakerIds,
      enlabRdLicense: getEnlabRdLicense(),
      devSeedsBank: staticData?.devSeeds || null
    };
  }

  function startDirectThread(maker) {
    if (!maker || !maker.id) return { ok: false, error: "相手が見つかりません" };
    recordUserSignal("enlab_start_dm", { tab: "enlab", targetId: maker.id, tag: maker.role || "" });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.startDirectThread) {
      return window.ENJOY_DEMO_DB.startDirectThread(maker);
    }
    const draft = loadDraftStore();
    if (!Array.isArray(draft.enlab_threads)) draft.enlab_threads = [];
    const existing = draft.enlab_threads.find((t) => t.type === "dm" && t.partnerId === maker.id);
    if (existing) {
      return { ok: true, thread: normalizeChatThread(existing), isNew: false };
    }

    const myId = _sessionUser?.id || "me";
    const created = normalizeChatThread({
      id: "thr-dm-" + Date.now(),
      type: "dm",
      title: maker.name,
      subtitle: `${maker.area || ""} ・ ${maker.roleLabel || ""}`.trim(),
      partnerId: maker.id,
      members: [
        { id: myId, name: _currentProfile?.display_name || "あなた", roleLabel: "自分", isWatcher: false },
        { id: maker.id, name: maker.name, roleLabel: maker.roleLabel || "つくり手", isWatcher: false }
      ],
      messages: [
        {
          id: "msg-" + Date.now(),
          author: "システム",
          body: `${maker.name}さんと繋がりました！まずは気軽に雑談・相談から始めてみましょう。`,
          time: "たった今",
          isSystem: true
        }
      ],
      parentDmId: "",
      dmViewerUserIds: [myId, maker.id],
      devRooms: [],
      updatedAt: todayYmd()
    });

    draft.enlab_threads.unshift(created);
    saveDraftStoreNow();
    return { ok: true, thread: created, isNew: true };
  }

  function sendThreadMessage(threadId, text) {
    const clean = SEC.sanitizePlainText(text || "", 500);
    if (!clean) return { ok: false, error: "メッセージを入力してください" };
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.sendThreadMessage) {
      return window.ENJOY_DEMO_DB.sendThreadMessage(threadId, clean);
    }
    const draft = loadDraftStore();
    const idx = (draft.enlab_threads || []).findIndex((t) => t.id === threadId);
    if (idx < 0) return { ok: false, error: "トークルームが見つかりません" };

    const cur = normalizeChatThread(draft.enlab_threads[idx]);
    cur.messages.push({
      id: "msg-" + Date.now(),
      author: _currentProfile?.display_name || "あなた",
      body: clean,
      time: "たった今",
      isMine: true
    });
    cur.updatedAt = todayYmd();
    draft.enlab_threads[idx] = cur;
    saveDraftStoreNow();
    return { ok: true, thread: cur };
  }

  function toggleThreadMemberWatcher(threadId, memberId) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.toggleThreadMemberWatcher) {
      return window.ENJOY_DEMO_DB.toggleThreadMemberWatcher(threadId, memberId);
    }
    const draft = loadDraftStore();
    const idx = (draft.enlab_threads || []).findIndex((t) => t.id === threadId);
    if (idx < 0) return { ok: false, error: "トークルームが見つかりません" };
    const thread = normalizeChatThread(draft.enlab_threads[idx]);
    const target = thread.members.find((m) => m.id === memberId);
    if (!target) return { ok: false, error: "メンバーが見つかりません" };
    const activeCount = thread.members.filter((m) => !m.isWatcher).length;
    if (!target.isWatcher && activeCount <= 1) {
      return { ok: false, error: "開発メンバーは最低1人必要です" };
    }
    target.isWatcher = !target.isWatcher;
    draft.enlab_threads[idx] = thread;
    saveDraftStoreNow();
    return { ok: true, thread, isWatcher: target.isWatcher };
  }

  function createDevRoomInThread(threadId, payload) {
    const cleanTitle = SEC.sanitizePlainText(payload?.title || "", 80);
    if (!cleanTitle) return { ok: false, error: "企画タイトルを入力してください" };
    recordUserSignal("enlab_create_room", {
      tab: "enlab",
      tag: threadId ? "team" : "solo",
      payload: { genre: payload?.genre || "加工食品", processShare: Boolean(payload?.processShare) }
    });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.createDevRoomInThread) {
      return window.ENJOY_DEMO_DB.createDevRoomInThread(threadId, payload);
    }

    const draft = loadDraftStore();
    if (!Array.isArray(draft.enlab_threads)) draft.enlab_threads = [];
    let targetIdx = draft.enlab_threads.findIndex((t) => t.id === threadId);

    if (targetIdx < 0) {
      const soloIdx = draft.enlab_threads.findIndex((t) => t.type === "solo");
      if (soloIdx >= 0) {
        targetIdx = soloIdx;
      } else {
        const myId = _sessionUser?.id || "me";
        const solo = normalizeChatThread({
          id: "thr-solo-me",
          type: "solo",
          title: "1人開発ルーム",
          subtitle: "まずは1人で企画・試作準備",
          members: [{ id: myId, name: _currentProfile?.display_name || "あなた", roleLabel: "自分", isWatcher: false }],
          messages: [],
          dmViewerUserIds: [myId],
          devRooms: []
        });
        draft.enlab_threads.unshift(solo);
        targetIdx = 0;
      }
    }

    const cur = normalizeChatThread(draft.enlab_threads[targetIdx]);
    const myId = _sessionUser?.id || "me";
    const myName = _currentProfile?.display_name || "あなた";
    const targetDate = SEC.sanitizePlainText(payload?.targetDate || "", 16);
    const processShare = Boolean(payload?.processShare);
    const initEvents = targetDate
      ? [{ id: "ev-goal-" + Date.now(), date: targetDate, title: "🎯 販売目標日（マルシェ出品）" }]
      : [];

    const newRoom = normalizeDevRoom({
      id: "dev-" + Date.now(),
      title: cleanTitle,
      genre: payload?.genre || "加工食品",
      targetDate,
      parentRoomId: payload?.parentRoomId || "",
      publicPreview: false,
      stepIdx: 0,
      nextAction: payload?.nextAction || "材料・ターゲット・想定価格をメモする",
      optIn: {
        processShare,
        processConsents: processShare ? [myId] : [],
        step5Agreed: false,
        step5Scopes: [],
        step5NoThirdPartySecret: false,
        step5MemberAgreedIds: []
      },
      calendarEvents: initEvents,
      imageBoard: {
        displayTitle: cleanTitle,
        catchcopy: "",
        intro: payload?.firstMemo ? SEC.sanitizePlainText(payload.firstMemo, 200) : "",
        album: [],
        cards: payload?.firstMemo
          ? [{ id: "ibc-" + Date.now(), kind: "開発のきっかけ", title: "スタートメモ", body: SEC.sanitizePlainText(payload.firstMemo, 180), visible: true }]
          : []
      },
      menuBoard: { style: "kraft", headerNote: "", items: [] },
      publicShare: { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] },
      publishRequests: [],
      messages: [
        {
          id: "rm-msg-" + Date.now(),
          author: myName,
          body: payload?.firstMemo || `「${cleanTitle}」の開発ルームをスタートしました！`,
          time: "たった今",
          isMine: true
        }
      ],
      boardNotes: payload?.firstMemo
        ? [{ id: "bn-" + Date.now(), tone: "orange", text: SEC.sanitizePlainText(payload.firstMemo, 140) }]
        : []
    });

    cur.devRooms.unshift(newRoom);
    if (cur.type !== "solo") {
      cur.messages.push({
        id: "msg-" + Date.now(),
        author: "システム",
        body: `🧪 開発ルーム「${cleanTitle}」を作成しました！`,
        time: "たった今",
        isSystem: true
      });
    }
    cur.updatedAt = todayYmd();
    draft.enlab_threads[targetIdx] = cur;

    draft.my_activities.unshift({
      id: "act-" + Date.now(),
      kind: "enlab",
      kindLabel: "enLAB",
      title: cleanTitle,
      body: "新しい開発ルームを作成しました",
      time: "たった今",
      likes: 0,
      comments: 0,
      targetTab: "enlab"
    });
    saveDraftStoreNow();
    return { ok: true, thread: cur, room: newRoom };
  }

  function cloneRoomAsNextGen(threadId, roomId, newTitle) {
    const cleanTitle = SEC.sanitizePlainText(newTitle || "", 80);
    if (!cleanTitle) return { ok: false, error: "2代目の商品タイトルを入力してください" };
    recordUserSignal("enlab_clone_nextgen", { tab: "enlab", targetId: roomId });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.cloneRoomAsNextGen) {
      return window.ENJOY_DEMO_DB.cloneRoomAsNextGen(threadId, roomId, cleanTitle);
    }

    const draft = loadDraftStore();
    const tIdx = (draft.enlab_threads || []).findIndex((t) => t.id === threadId);
    if (tIdx < 0) return { ok: false, error: "トークルームが見つかりません" };
    const thread = normalizeChatThread(draft.enlab_threads[tIdx]);
    const srcRoom = thread.devRooms.find((r) => r.id === roomId);
    if (!srcRoom) return { ok: false, error: "引き継ぎ元の開発ルームが見つかりません" };

    const cloned = normalizeDevRoom({
      id: "dev-" + Date.now(),
      title: cleanTitle,
      genre: srcRoom.genre,
      parentRoomId: srcRoom.id,
      publicPreview: false,
      stepIdx: 1,
      nextAction: "季節アレンジの配合・原価差分を確認する",
      optIn: {
        ...srcRoom.optIn,
        step5Agreed: false,
        step5MemberAgreedIds: []
      },
      marketPos: { ...srcRoom.marketPos },
      cost: { ...srcRoom.cost },
      checks: (srcRoom.checks || []).map((c) => ({ ...c, done: c.id === "chk_license" || c.id === "chk_maker" ? c.done : false })),
      imageBoard: {
        displayTitle: cleanTitle,
        catchcopy: srcRoom.imageBoard?.catchcopy || "",
        intro: `${srcRoom.title} のノウハウを引き継いだ2代目・季節アレンジ企画です。`,
        album: [],
        cards: [
          { id: "ibc-" + Date.now(), kind: "引き継ぎ", title: "初代からの進化ポイント", body: `${srcRoom.title}の原価・法規ベースを引き継いで改良中`, visible: true }
        ]
      },
      menuBoard: normalizeMenuBoard(srcRoom.menuBoard),
      publicShare: { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] },
      publishRequests: [],
      messages: [
        {
          id: "rm-" + Date.now(),
          author: _currentProfile?.display_name || "あなた",
          body: `🔄 「${srcRoom.title}」から2代目企画「${cleanTitle}」を引き継ぎ作成しました！`,
          time: "たった今",
          isMine: true
        }
      ]
    });
    thread.devRooms.unshift(cloned);
    thread.updatedAt = todayYmd();
    draft.enlab_threads[tIdx] = thread;
    saveDraftStoreNow();
    return { ok: true, thread, room: cloned };
  }

  async function addDevRoomAlbumPhoto(threadId, roomId, file, stage, caption) {
    if (!file) return { ok: false, error: "写真ファイルを選択してください" };
    const cleanStage = SEC.sanitizePlainText(stage || "試作", 20);
    const cleanCaption = SEC.sanitizePlainText(caption || "", 80);
    const { blob } = await SEC.convertImageToSafeWebP(file);
    const dataUrl = await blobToDataUrl(blob);

    let finalUrl = dataUrl;
    if (!ENV.isDemoMode() && _sessionUser) {
      const path = `${_sessionUser.id}/enlab/${roomId}_${Date.now()}.webp`;
      const up = await uploadSafeWebP(file, path);
      if (up.ok && up.url) finalUrl = up.url;
    }

    return updateDevRoom(threadId, roomId, {
      imageBoard: {
        addAlbum: { stage: cleanStage, caption: cleanCaption, url: finalUrl }
      }
    });
  }

  function promoteRoomToGroup(sourceThreadId, roomId, newMember, groupName) {
    if (!newMember || !newMember.id) return { ok: false, error: "追加するメンバーを選んでください" };
    recordUserSignal("enlab_promote_group", { tab: "enlab", targetId: roomId, tag: newMember.role || "" });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.promoteRoomToGroup) {
      return window.ENJOY_DEMO_DB.promoteRoomToGroup(sourceThreadId, roomId, newMember, groupName);
    }

    const draft = loadDraftStore();
    const srcIdx = (draft.enlab_threads || []).findIndex((t) => t.id === sourceThreadId);
    if (srcIdx < 0) return { ok: false, error: "元のトークルームが見つかりません" };

    const src = normalizeChatThread(draft.enlab_threads[srcIdx]);
    const room = src.devRooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, error: "対象の開発ルームが見つかりません" };

    room.optIn = {
      ...normalizeOptIn(room.optIn),
      processShare: false,
      step5Agreed: false
    };

    if (src.type === "group") {
      if (!src.members.some((m) => m.id === newMember.id)) {
        src.members.push({ id: newMember.id, name: newMember.name, roleLabel: newMember.roleLabel || "つくり手", isWatcher: false });
        room.agreement.totalMembers = src.members.length;
        src.messages.push({
          id: "msg-" + Date.now(),
          author: "システム",
          body: `🤝 ${newMember.name}さんがグループに参加しました！（※情報共有設定は新メンバーの確認後にONにできます）`,
          time: "たった今",
          isSystem: true
        });
      }
      draft.enlab_threads[srcIdx] = src;
      saveDraftStoreNow();
      return { ok: true, thread: src, room };
    }

    const myId = _sessionUser?.id || "me";
    const baseMembers = src.members.length
      ? [...src.members]
      : [{ id: myId, name: _currentProfile?.display_name || "あなた", roleLabel: "自分", isWatcher: false }];
    if (!baseMembers.some((m) => m.id === newMember.id)) {
      baseMembers.push({ id: newMember.id, name: newMember.name, roleLabel: newMember.roleLabel || "つくり手", isWatcher: false });
    }
    room.agreement.totalMembers = baseMembers.length;

    const cleanGroupTitle =
      SEC.sanitizePlainText(groupName || "", 60) || `${room.title}（${baseMembers.length}人チーム）`;

    const groupThread = normalizeChatThread({
      id: "thr-grp-" + Date.now(),
      type: "group",
      title: cleanGroupTitle,
      subtitle: baseMembers.map((m) => m.name).join("・"),
      members: baseMembers,
      messages: [
        {
          id: "msg-" + Date.now(),
          author: "システム",
          body: `🎉 開発ルーム「${room.title}」に${newMember.name}さんが加わり、グループトークがスタートしました！（※発展前の1対1トーク履歴は当事者本人のみ閲覧できます）`,
          time: "たった今",
          isSystem: true
        }
      ],
      parentDmId: src.type === "dm" ? src.id : "",
      dmViewerUserIds: src.type === "dm" ? [...src.dmViewerUserIds] : [myId],
      devRooms: [normalizeDevRoom(room)],
      updatedAt: todayYmd()
    });

    src.devRooms = src.devRooms.filter((r) => r.id !== roomId);
    if (src.type !== "solo") {
      src.messages.push({
        id: "msg-" + (Date.now() + 1),
        author: "システム",
        body: `➡️ 開発ルーム「${room.title}」は${newMember.name}さんを加えたグループトークへ引き継がれました。`,
        time: "たった今",
        isSystem: true
      });
    }

    draft.enlab_threads[srcIdx] = src;
    draft.enlab_threads.unshift(groupThread);
    saveDraftStoreNow();
    return { ok: true, thread: groupThread, room };
  }

  function applyApprovedPublishTarget(cur, targetType, targetId) {
    cur.publicShare = normalizePublicShare(cur.publicShare);
    if (targetType === "publicPreview") {
      cur.publicPreview = true;
    } else if (targetType === "showRoadmap") {
      cur.publicShare.showRoadmap = true;
    } else if (targetType === "showMedals") {
      cur.publicShare.showMedals = true;
    } else if (targetType === "showThoughtLogs") {
      cur.publicShare.showThoughtLogs = true;
    } else if (targetType === "thoughtLog" && targetId) {
      cur.publicShare.showThoughtLogs = true;
      cur.publicShare.thoughtLogs = cur.publicShare.thoughtLogs.map((lg) =>
        lg.id === targetId ? { ...lg, visible: true } : lg
      );
    } else if (targetType === "publicPoll" && targetId) {
      cur.polls = (cur.polls || []).map((pl) =>
        pl.id === targetId ? { ...pl, isPublicBranch: true } : pl
      );
    }
  }

  function applyDevRoomPatch(cur, patch, authorName, currentUserId, activeDevCount) {
    const devCount = Math.max(1, Number(activeDevCount || 1));
    const needMajority = devCount <= 1 ? 1 : Math.floor(devCount / 2) + 1;

    if (typeof patch?.title === "string") {
      const cleanT = SEC.sanitizePlainText(patch.title, 80);
      if (cleanT) {
        cur.title = cleanT;
        if (cur.imageBoard && !cur.imageBoard.displayTitle) cur.imageBoard.displayTitle = cleanT;
      }
    }
    if (typeof patch?.genre === "string") {
      cur.genre = SEC.sanitizePlainText(patch.genre, 30) || cur.genre;
    }
    if (typeof patch?.targetDate === "string") {
      cur.targetDate = SEC.sanitizePlainText(patch.targetDate, 16);
    }
    if (patch?.autoReverseSchedule && cur.targetDate) {
      const milestones = [
        { offset: -28, title: "💰 原価・想定売価の仮確定" },
        { offset: -21, title: "🧪 試作A/Bレビュー＆採用案決定" },
        { offset: -14, title: "📋 食品表示・アレルゲン・法規最終確認" },
        { offset: -7,  title: "🏷️ ラベル入稿・包材と試食資材の準備" },
        { offset: 0,   title: "🚀 販売目標日（マルシェ出品・巣立ち）" }
      ];
      milestones.forEach((m, idx) => {
        const d = shiftYmd(cur.targetDate, m.offset);
        if (!cur.calendarEvents.some((ev) => ev.title === m.title)) {
          cur.calendarEvents.push({ id: `ev-rev-${idx}-${Date.now()}`, date: d, title: m.title });
        }
      });
    }
    if (typeof patch?.stepIdx === "number") {
      const idx = Math.max(0, Math.min(4, patch.stepIdx));
      const st = ENLAB_STEPS[idx] || ENLAB_STEPS[0];
      cur.stepIdx = idx;
      cur.stepShort = st.short;
      cur.stepLabel = st.label;
      cur.progressPct = st.pct;
    }
    if (typeof patch?.publicPreview === "boolean") {
      cur.publicPreview = patch.publicPreview;
    }
    if (["easy", "normal", "hard"].includes(patch?.rdTier)) {
      cur.rdTier = patch.rdTier;
    }
    if (patch?.stealthQc && typeof patch.stealthQc === "object") {
      const psq = cur.stealthQc && typeof cur.stealthQc === "object" ? cur.stealthQc : {};
      cur.stealthQc = {
        ...psq,
        ...patch.stealthQc,
        conceptCore: patch.stealthQc.conceptCore ? { ...(psq.conceptCore || {}), ...patch.stealthQc.conceptCore } : (psq.conceptCore || {}),
        drawers4: patch.stealthQc.drawers4 ? { ...(psq.drawers4 || {}), ...patch.stealthQc.drawers4 } : (psq.drawers4 || {})
      };
    }
    if (typeof patch?.nextAction === "string") {
      cur.nextAction = SEC.sanitizePlainText(patch.nextAction, 80) || cur.nextAction;
    }
    if (patch?.emergencyUnpublish) {
      cur.publicPreview = false;
      cur.publicShare = {
        ...normalizePublicShare(cur.publicShare),
        showRoadmap: false,
        showMedals: false,
        showThoughtLogs: false,
        thoughtLogs: (cur.publicShare?.thoughtLogs || []).map((lg) => ({ ...lg, visible: false }))
      };
      cur.polls = (cur.polls || []).map((pl) => ({ ...pl, isPublicBranch: false }));
      cur.publishRequests = normalizePublishRequests(cur.publishRequests).map((rq) =>
        rq.status === "pending" ? { ...rq, status: "vetoed", vetoedBy: authorName } : rq
      );
      cur.messages.push({
        id: "rm-emg-" + Date.now(),
        author: "システム",
        body: `✋ ${authorName}さんが「緊急非公開」を実行しました（外見え・公開ルート・思考の軌跡をすべて非公開に戻しました）。`,
        time: "たった今",
        isSystem: true
      });
    }
    if (patch?.proposePublish && patch.proposePublish.targetType) {
      const pr = patch.proposePublish;
      const tType = SEC.sanitizePlainText(pr.targetType, 30);
      const tLabel = SEC.sanitizePlainText(pr.targetLabel || "外見え公開", 80);
      const tId = SEC.sanitizePlainText(pr.targetId || "", 60);
      const uid = String(currentUserId || "me");
      cur.publishRequests = normalizePublishRequests(cur.publishRequests);

      if (needMajority <= 1) {
        applyApprovedPublishTarget(cur, tType, tId);
      } else {
        const req = {
          id: "preq-" + Date.now(),
          targetType: tType,
          targetLabel: tLabel,
          targetId: tId,
          proposedBy: authorName,
          approvedIds: [uid],
          needCount: needMajority,
          vetoedBy: "",
          status: "pending",
          createdAt: todayYmd()
        };
        cur.publishRequests.unshift(req);
        cur.messages.push({
          id: "rm-pub-" + Date.now(),
          author: "システム",
          body: `📣 【公開確認】${authorName}さんが「${tLabel}」の公開を提案しました（過半数 ${needMajority}人のOKで即反映／24h「待った！」なしで公開目安）。`,
          time: "たった今",
          isSystem: true
        });
      }
    }
    if (patch?.approvePublishId) {
      const uid = String(currentUserId || "me");
      cur.publishRequests = normalizePublishRequests(cur.publishRequests);
      const req = cur.publishRequests.find((r) => r.id === patch.approvePublishId && r.status === "pending");
      if (req) {
        if (!req.approvedIds.includes(uid)) req.approvedIds.push(uid);
        if (req.approvedIds.length >= Math.min(req.needCount, needMajority)) {
          req.status = "approved";
          applyApprovedPublishTarget(cur, req.targetType, req.targetId);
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
      cur.publishRequests = normalizePublishRequests(cur.publishRequests);
      const req = cur.publishRequests.find((r) => r.id === patch.vetoPublishId && r.status === "pending");
      if (req) {
        req.status = "vetoed";
        req.vetoedBy = authorName;
        cur.messages.push({
          id: "rm-pubno-" + Date.now(),
          author: "システム",
          body: `✋ 【公開保留】${authorName}さんが「${req.targetLabel}」の公開に「待った！」を入れました（非公開のまま継続）。`,
          time: "たった今",
          isSystem: true
        });
      }
    }
    if (patch?.menuBoard && typeof patch.menuBoard === "object") {
      const mb = normalizeMenuBoard(cur.menuBoard);
      const p = patch.menuBoard;
      if (["kraft", "chalk", "washi"].includes(p.style)) mb.style = p.style;
      if (typeof p.headerNote === "string") mb.headerNote = SEC.sanitizePlainText(p.headerNote, 120);
      if (p.addItem && p.addItem.name) {
        mb.items.push({
          id: "mb-" + Date.now(),
          name: SEC.sanitizePlainText(p.addItem.name, 60),
          spec: SEC.sanitizePlainText(p.addItem.spec || "", 40),
          priceYen: Math.max(0, Number(p.addItem.priceYen ?? 0)),
          tag: SEC.sanitizePlainText(p.addItem.tag || "", 24),
          note: SEC.sanitizePlainText(p.addItem.note || "", 120),
          visible: true
        });
      }
      if (p.updateItem && p.updateItem.id) {
        mb.items = mb.items.map((it) =>
          it.id === p.updateItem.id
            ? {
                ...it,
                name: SEC.sanitizePlainText(p.updateItem.name ?? it.name, 60),
                spec: SEC.sanitizePlainText(p.updateItem.spec ?? it.spec, 40),
                priceYen: Math.max(0, Number(p.updateItem.priceYen ?? it.priceYen)),
                tag: SEC.sanitizePlainText(p.updateItem.tag ?? it.tag, 24),
                note: SEC.sanitizePlainText(p.updateItem.note ?? it.note, 120)
              }
            : it
        );
      }
      if (p.toggleItemVisibleId) {
        mb.items = mb.items.map((it) => (it.id === p.toggleItemVisibleId ? { ...it, visible: !it.visible } : it));
      }
      if (p.removeItemId) {
        mb.items = mb.items.filter((it) => it.id !== p.removeItemId);
      }
      cur.menuBoard = mb;
    }
    if (patch?.publicShare && typeof patch.publicShare === "object") {
      const ps = normalizePublicShare(cur.publicShare);
      const p = patch.publicShare;
      if (typeof p.showRoadmap === "boolean") ps.showRoadmap = p.showRoadmap;
      if (typeof p.showMedals === "boolean") ps.showMedals = p.showMedals;
      if (typeof p.showThoughtLogs === "boolean") ps.showThoughtLogs = p.showThoughtLogs;
      if (p.addThoughtLog && (p.addThoughtLog.title || p.addThoughtLog.body)) {
        ps.thoughtLogs.unshift({
          id: "tl-" + Date.now(),
          area: SEC.sanitizePlainText(p.addThoughtLog.area || "攻略ログ", 24),
          title: SEC.sanitizePlainText(p.addThoughtLog.title || "思考の記録", 70),
          body: SEC.sanitizePlainText(p.addThoughtLog.body || "", 220),
          visible: Boolean(p.addThoughtLog.visible),
          date: todayYmd()
        });
      }
      if (p.toggleThoughtLogVisibleId) {
        ps.thoughtLogs = ps.thoughtLogs.map((lg) =>
          lg.id === p.toggleThoughtLogVisibleId ? { ...lg, visible: !lg.visible } : lg
        );
      }
      if (p.updateThoughtLog && p.updateThoughtLog.id) {
        ps.thoughtLogs = ps.thoughtLogs.map((lg) =>
          lg.id === p.updateThoughtLog.id
            ? {
                ...lg,
                area: SEC.sanitizePlainText(p.updateThoughtLog.area ?? lg.area, 24),
                title: SEC.sanitizePlainText(p.updateThoughtLog.title ?? lg.title, 70),
                body: SEC.sanitizePlainText(p.updateThoughtLog.body ?? lg.body, 220)
              }
            : lg
        );
      }
      if (p.removeThoughtLogId) {
        ps.thoughtLogs = ps.thoughtLogs.filter((lg) => lg.id !== p.removeThoughtLogId);
      }
      cur.publicShare = ps;
    }
    if (patch?.optIn && typeof patch.optIn === "object") {
      const o = normalizeOptIn(cur.optIn);
      const uid = String(currentUserId || "me");
      if (typeof patch.optIn.processShare === "boolean") {
        o.processShare = patch.optIn.processShare;
        if (o.processShare && !o.processConsents.includes(uid)) o.processConsents.push(uid);
        if (!o.processShare) o.processConsents = o.processConsents.filter((id) => id !== uid);
      }
      if (patch.optIn.toggleStep5Scope) {
        const sc = String(patch.optIn.toggleStep5Scope);
        if (["cost_range", "proto_improve", "recipe_knowhow"].includes(sc)) {
          if (o.step5Scopes.includes(sc)) o.step5Scopes = o.step5Scopes.filter((x) => x !== sc);
          else o.step5Scopes.push(sc);
          o.step5Agreed = false;
        }
      }
      if (typeof patch.optIn.step5NoThirdPartySecret === "boolean") {
        o.step5NoThirdPartySecret = patch.optIn.step5NoThirdPartySecret;
        if (!o.step5NoThirdPartySecret) o.step5Agreed = false;
      }
      if (patch.optIn.confirmStep5) {
        if (o.step5Scopes.length > 0 && o.step5NoThirdPartySecret) {
          if (!o.step5MemberAgreedIds.includes(uid)) o.step5MemberAgreedIds.push(uid);
          o.step5Agreed = o.step5MemberAgreedIds.length >= devCount;
        }
      }
      if (patch.optIn.revokeStep5) {
        o.step5Agreed = false;
        o.step5MemberAgreedIds = o.step5MemberAgreedIds.filter((id) => id !== uid);
      }
      cur.optIn = o;
    }
    if (patch?.imageBoard && typeof patch.imageBoard === "object") {
      const ib = normalizeImageBoard(cur.imageBoard, cur.title);
      const p = patch.imageBoard;
      if (typeof p.displayTitle === "string") ib.displayTitle = SEC.sanitizePlainText(p.displayTitle, 80);
      if (typeof p.catchcopy === "string") ib.catchcopy = SEC.sanitizePlainText(p.catchcopy, 90);
      if (typeof p.intro === "string") ib.intro = SEC.sanitizePlainText(p.intro, 300);
      if (p.addAlbum && p.addAlbum.url) {
        ib.album.push({
          id: "alb-" + Date.now(),
          stage: SEC.sanitizePlainText(p.addAlbum.stage || "試作", 20),
          caption: SEC.sanitizePlainText(p.addAlbum.caption || "", 80),
          url: p.addAlbum.url,
          visible: true,
          date: todayYmd()
        });
      }
      if (p.toggleAlbumVisibleId) {
        ib.album = ib.album.map((a) => (a.id === p.toggleAlbumVisibleId ? { ...a, visible: !a.visible } : a));
      }
      if (p.updateAlbum && p.updateAlbum.id) {
        ib.album = ib.album.map((a) =>
          a.id === p.updateAlbum.id
            ? {
                ...a,
                stage: SEC.sanitizePlainText(p.updateAlbum.stage ?? a.stage, 20),
                caption: SEC.sanitizePlainText(p.updateAlbum.caption ?? a.caption, 80)
              }
            : a
        );
      }
      if (p.removeAlbumId) {
        ib.album = ib.album.filter((a) => a.id !== p.removeAlbumId);
      }
      if (p.addCard && (p.addCard.title || p.addCard.body)) {
        ib.cards.unshift({
          id: "ibc-" + Date.now(),
          kind: SEC.sanitizePlainText(p.addCard.kind || "こだわり", 20),
          title: SEC.sanitizePlainText(p.addCard.title || "紹介ポイント", 60),
          body: SEC.sanitizePlainText(p.addCard.body || "", 240),
          visible: true
        });
      }
      if (p.updateCard && p.updateCard.id) {
        ib.cards = ib.cards.map((c) =>
          c.id === p.updateCard.id
            ? {
                ...c,
                kind: SEC.sanitizePlainText(p.updateCard.kind ?? c.kind, 20),
                title: SEC.sanitizePlainText(p.updateCard.title ?? c.title, 60),
                body: SEC.sanitizePlainText(p.updateCard.body ?? c.body, 240)
              }
            : c
        );
      }
      if (p.toggleCardVisibleId) {
        ib.cards = ib.cards.map((c) => (c.id === p.toggleCardVisibleId ? { ...c, visible: !c.visible } : c));
      }
      if (p.removeCardId) {
        ib.cards = ib.cards.filter((c) => c.id !== p.removeCardId);
      }
      cur.imageBoard = ib;
    }
    if (patch?.answerBiteQuest && patch.answerBiteQuest.id) {
      const q = patch.answerBiteQuest;
      cur.biteQuests = (cur.biteQuests || []).filter((x) => x.id !== q.id);
      cur.biteQuests.unshift({
        id: SEC.sanitizePlainText(q.id, 40),
        question: SEC.sanitizePlainText(q.question || "", 100),
        answer: SEC.sanitizePlainText(q.answer || "", 60),
        param: SEC.sanitizePlainText(q.param || "taste", 20),
        at: todayYmd()
      });
      if (q.autoMemo) {
        cur.decisionMemos.unshift({
          id: "dm-bq-" + Date.now(),
          text: SEC.sanitizePlainText(q.autoMemo, 180),
          date: todayYmd()
        });
      }
    }
    if (patch?.addVoiceFeedback) {
      const lbl = SEC.sanitizePlainText(patch.addVoiceFeedback.label || "", 40);
      if (lbl) {
        const hit = (cur.voiceCounts || []).find((v) => v.label === lbl);
        if (hit) hit.count = Number(hit.count || 0) + 1;
        else cur.voiceCounts.push({ id: "vc-" + Date.now(), label: lbl, count: 1, tone: patch.addVoiceFeedback.tone || "improve" });
      }
    }
    if (patch?.addPosPoint) {
      const nm = SEC.sanitizePlainText(patch.addPosPoint.name || "", 40);
      if (nm) {
        cur.posPoints.push({
          id: "pp-" + Date.now(),
          name: nm,
          x: Math.max(8, Math.min(92, Number(patch.addPosPoint.x ?? 50))),
          y: Math.max(8, Math.min(92, Number(patch.addPosPoint.y ?? 50))),
          isSelf: Boolean(patch.addPosPoint.isSelf)
        });
      }
    }
    if (patch?.removePosPointId) {
      cur.posPoints = cur.posPoints.filter((p) => p.id !== patch.removePosPointId);
    }
    if (patch?.newRoomMessage) {
      const txt = SEC.sanitizePlainText(patch.newRoomMessage, 500);
      if (txt) {
        cur.messages.push({
          id: "rm-" + Date.now(),
          author: authorName,
          body: txt,
          time: "たった今",
          isMine: true
        });
      }
    }
    if (patch?.addCalendarEvent) {
      const evTitle = SEC.sanitizePlainText(patch.addCalendarEvent.title || "", 60);
      const evDate = SEC.sanitizePlainText(patch.addCalendarEvent.date || todayYmd(), 16);
      if (evTitle) {
        cur.calendarEvents.push({ id: "ev-" + Date.now(), date: evDate, title: evTitle });
      }
    }
    if (patch?.removeCalendarEventId) {
      cur.calendarEvents = cur.calendarEvents.filter((e) => e.id !== patch.removeCalendarEventId);
    }
    if (patch?.addPoll) {
      const pTitle = SEC.sanitizePlainText(patch.addPoll.title || "", 60);
      const optA = SEC.sanitizePlainText(patch.addPoll.optA || "", 50);
      const optB = SEC.sanitizePlainText(patch.addPoll.optB || "", 50);
      if (pTitle && optA && optB) {
        cur.polls.unshift({
          id: "pl-" + Date.now(),
          title: pTitle,
          deadlineLabel: "あと3日",
          isPublicBranch: false,
          options: [
            { key: "A", label: optA, votes: 0 },
            { key: "B", label: optB, votes: 0 }
          ],
          myVote: ""
        });
      }
    }
    if (patch?.closePollPublicId) {
      cur.polls = (cur.polls || []).map((p) => (p.id === patch.closePollPublicId ? { ...p, isPublicBranch: false } : p));
    }
    if (patch?.votePoll) {
      const target = cur.polls.find((p) => p.id === patch.votePoll.pollId);
      if (target) {
        if (target.myVote) {
          const prev = target.options.find((o) => o.key === target.myVote);
          if (prev) prev.votes = Math.max(0, Number(prev.votes || 0) - 1);
        }
        const nextOpt = target.options.find((o) => o.key === patch.votePoll.key);
        if (nextOpt) {
          nextOpt.votes = Number(nextOpt.votes || 0) + 1;
          target.myVote = patch.votePoll.key;
        }
      }
    }
    if (patch?.removePollId) {
      cur.polls = cur.polls.filter((p) => p.id !== patch.removePollId);
    }
    if (patch?.addTodo) {
      const tText = SEC.sanitizePlainText(patch.addTodo.text || "", 100);
      if (tText) {
        cur.todos.unshift({
          id: "td-" + Date.now(),
          text: tText,
          assignee: SEC.sanitizePlainText(patch.addTodo.assignee || authorName, 30),
          done: false
        });
      }
    }
    if (patch?.toggleTodoId) {
      cur.todos = cur.todos.map((t) => (t.id === patch.toggleTodoId ? { ...t, done: !t.done } : t));
    }
    if (patch?.removeTodoId) {
      cur.todos = cur.todos.filter((t) => t.id !== patch.removeTodoId);
    }
    if (patch?.addDecisionMemo) {
      const mText = SEC.sanitizePlainText(patch.addDecisionMemo, 180);
      if (mText) {
        cur.decisionMemos.unshift({ id: "dm-" + Date.now(), text: mText, date: todayYmd() });
      }
    }
    if (patch?.removeDecisionMemoId) {
      cur.decisionMemos = cur.decisionMemos.filter((m) => m.id !== patch.removeDecisionMemoId);
    }
    if (patch?.marketPos) {
      cur.marketPos = {
        target: SEC.sanitizePlainText(patch.marketPos.target || "", 120),
        competitors: SEC.sanitizePlainText(patch.marketPos.competitors || "", 120),
        reason: SEC.sanitizePlainText(patch.marketPos.reason || "", 200),
        priceRange: SEC.sanitizePlainText(patch.marketPos.priceRange || "", 60)
      };
    }
    if (patch?.addTreeGoal) {
      const goal = SEC.sanitizePlainText(patch.addTreeGoal.goal || "", 60);
      const action = SEC.sanitizePlainText(patch.addTreeGoal.action || "", 100);
      if (goal && action) {
        cur.treeGoals.unshift({ id: "tg-" + Date.now(), goal, action });
      }
    }
    if (patch?.removeTreeGoalId) {
      cur.treeGoals = cur.treeGoals.filter((t) => t.id !== patch.removeTreeGoalId);
    }
    if (patch?.addWhy) {
      const problem = SEC.sanitizePlainText(patch.addWhy.problem || "", 120);
      const countermeasure = SEC.sanitizePlainText(patch.addWhy.countermeasure || "", 160);
      if (problem) {
        cur.whyList.unshift({
          id: "wy-" + Date.now(),
          problem,
          whys: Array.isArray(patch.addWhy.whys)
            ? patch.addWhy.whys.map((w) => SEC.sanitizePlainText(w, 100)).filter(Boolean)
            : [],
          countermeasure
        });
      }
    }
    if (patch?.removeWhyId) {
      cur.whyList = cur.whyList.filter((w) => w.id !== patch.removeWhyId);
    }
    if (patch?.addProtoAB) {
      const label = SEC.sanitizePlainText(patch.addProtoAB.label || "新案", 30);
      const recipe = SEC.sanitizePlainText(patch.addProtoAB.recipe || "", 140);
      if (recipe) {
        cur.protoAB.unshift({
          id: "ab-" + Date.now(),
          label,
          recipe,
          costYen: Math.max(0, Number(patch.addProtoAB.costYen || 0)),
          rating: SEC.sanitizePlainText(patch.addProtoAB.rating || "評価待ち", 40),
          adopted: false
        });
      }
    }
    if (patch?.adoptProtoId) {
      cur.protoAB = cur.protoAB.map((p) => ({ ...p, adopted: p.id === patch.adoptProtoId }));
    }
    if (patch?.addNote) {
      const noteText = SEC.sanitizePlainText(patch.addNote.text || "", 160);
      if (noteText) {
        cur.boardNotes.unshift({
          id: "bn-" + Date.now(),
          tone: ["orange", "green", "cream"].includes(patch.addNote.tone) ? patch.addNote.tone : "cream",
          text: noteText
        });
      }
    }
    if (patch?.removeNoteId) {
      cur.boardNotes = cur.boardNotes.filter((n) => n.id !== patch.removeNoteId);
    }
    if (patch?.cost) {
      cur.cost = {
        materialYen: Math.max(0, Number(patch.cost.materialYen || 0)),
        packageYen: Math.max(0, Number(patch.cost.packageYen || 0)),
        processYen: Math.max(0, Number(patch.cost.processYen || 0)),
        priceYen: Math.max(0, Number(patch.cost.priceYen || 0))
      };
    }
    if (patch?.toggleCheckId) {
      cur.checks = cur.checks.map((c) => (c.id === patch.toggleCheckId ? { ...c, done: !c.done } : c));
    }
    if (typeof patch?.agreementText === "string") {
      const cleanAgree = SEC.sanitizePlainText(patch.agreementText, 800);
      if (cleanAgree && cleanAgree !== cur.agreement.text) {
        cur.agreement = {
          rev: Number(cur.agreement.rev || 1) + 1,
          text: cleanAgree,
          agreedCount: 0,
          totalMembers: devCount,
          agreed: false
        };
      }
    }
    if (patch?.confirmAgreement) {
      cur.agreement.agreed = true;
      cur.agreement.agreedCount = Math.min(devCount, Number(cur.agreement.agreedCount || 0) + 1);
    }
    if (patch?.addAiIdea) {
      cur.aiIdeas.unshift({
        id: "ai-" + Date.now(),
        title: SEC.sanitizePlainText(patch.addAiIdea.title || "", 80),
        summary: SEC.sanitizePlainText(patch.addAiIdea.summary || "", 240),
        createdAt: todayYmd()
      });
    }
    cur.updatedAt = todayYmd();
    return cur;
  }

  function updateDevRoom(threadId, roomId, patch) {
    const firstKey = Object.keys(patch || {})[0] || "";
    recordUserSignal("enlab_update_room", { tab: "enlab", targetId: roomId, tag: firstKey });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.updateDevRoom) {
      return window.ENJOY_DEMO_DB.updateDevRoom(threadId, roomId, patch);
    }
    const draft = loadDraftStore();
    const tIdx = (draft.enlab_threads || []).findIndex((t) => t.id === threadId);
    if (tIdx < 0) return { ok: false, error: "トークルームが見つかりません" };

    const thread = normalizeChatThread(draft.enlab_threads[tIdx]);
    const rIdx = thread.devRooms.findIndex((r) => r.id === roomId);
    if (rIdx < 0) return { ok: false, error: "開発ルームが見つかりません" };

    const myName = _currentProfile?.display_name || "あなた";
    const myId = _sessionUser?.id || "me";
    const activeDevCount = Math.max(1, (thread.members || []).filter((m) => !m.isWatcher).length);
    const updated = applyDevRoomPatch(
      normalizeDevRoom(thread.devRooms[rIdx]),
      patch,
      myName,
      myId,
      activeDevCount
    );
    thread.devRooms[rIdx] = updated;
    thread.updatedAt = todayYmd();
    draft.enlab_threads[tIdx] = thread;
    saveDraftStoreNow();
    return { ok: true, thread, room: updated };
  }

  async function fetchLatestOfficialSeasonPhoto() {
    const sb = getSupabase();
    if (!sb || !navigator.onLine) return null;
    try {
      const { data } = await sb
        .from(CFG.TABLES.SEASON_PHOTOS)
        .select("id, target_name, season_label, image_url, caption")
        .eq("status", "official")
        .order("votes_count", { ascending: false })
        .limit(1);
      return Array.isArray(data) && data.length ? data[0] : null;
    } catch {
      return null;
    }
  }

  async function voteDailyPoll(pollId, choiceKey) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.voteDailyPoll) {
      return window.ENJOY_DEMO_DB.voteDailyPoll(pollId, choiceKey);
    }

    const draft = loadDraftStore();
    draft.poll_votes[pollId] = choiceKey;

    // スタンプ加算（1日1回）
    const today = todayYmd();
    let rewardedNow = false;
    if (draft.daily_stamps.lastStampDate !== today) {
      draft.daily_stamps.lastStampDate = today;
      draft.daily_stamps.totalCount += 1;
      draft.daily_stamps.current += 1;
      if (draft.daily_stamps.current >= draft.daily_stamps.goal) {
        draft.daily_stamps.current = 0;
        draft.daily_stamps.rewards.unshift({
          id: "rw-" + Date.now(),
          title: "7スタンプ達成特典（試食・優先案内枠）",
          date: today,
          status: "利用可能"
        });
        rewardedNow = true;
      }
    }
    saveDraftStoreNow();

    // ログイン済みなら Supabase research_votes へ保存
    const sb = getSupabase();
    if (sb && _sessionUser) {
      try {
        await sb.from(CFG.TABLES.RESEARCH_VOTES).upsert(
          { poll_id: pollId, user_id: _sessionUser.id, choice_key: choiceKey },
          { onConflict: "poll_id,user_id" }
        );
      } catch (err) {
        console.warn("[EN•joy] 投票クラウド同期スキップ:", err.message);
      }
    }

    const homeData = await getHomeData();
    return { ok: true, rewardedNow, event: homeData.event };
  }

  // ---------------------------------------------------------
  // 8. お知らせ ＆ 50:50アフィリエイト設定（右上メニュー）
  // ---------------------------------------------------------
  function getNotifications() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getNotifications) {
      return window.ENJOY_DEMO_DB.getNotifications();
    }
    return loadDraftStore().notifications;
  }

  function markNotificationRead(id) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.markNotificationRead) {
      return window.ENJOY_DEMO_DB.markNotificationRead(id);
    }
    const draft = loadDraftStore();
    const target = draft.notifications.find((n) => n.id === id);
    if (target) target.unread = false;
    saveDraftStoreNow();
    return draft.notifications;
  }

  function markAllNotificationsRead() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.markAllNotificationsRead) {
      return window.ENJOY_DEMO_DB.markAllNotificationsRead();
    }
    const draft = loadDraftStore();
    draft.notifications.forEach((n) => {
      n.unread = false;
    });
    saveDraftStoreNow();
    return draft.notifications;
  }

  function getAffiliate50() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getAffiliate50) {
      return window.ENJOY_DEMO_DB.getAffiliate50();
    }
    return { ...loadDraftStore().affiliate_50 };
  }

  function saveAffiliate50(payload) {
    const clean = {
      rakutenId: SEC.sanitizePlainText(payload?.rakutenId || "", 80),
      amazonTag: SEC.sanitizePlainText(payload?.amazonTag || "", 80)
    };
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.saveAffiliate50) {
      return window.ENJOY_DEMO_DB.saveAffiliate50(clean);
    }
    const draft = loadDraftStore();
    draft.affiliate_50 = { ...draft.affiliate_50, ...clean };
    saveDraftStoreNow();
    return { ...draft.affiliate_50 };
  }

  // ---------------------------------------------------------
  // 9. 画像アップロード（WebP変換＋EXIF除去）／受取パス（24h TTL）
  // ---------------------------------------------------------
  async function uploadSafeWebP(file, storagePath) {
    if (ENV.isDemoMode()) {
      return { ok: false, error: "デモモードでは画像アップロードできません" };
    }
    const sb = getSupabase();
    if (!sb || !_sessionUser) {
      return { ok: false, error: "アップロードするにはログインが必要です" };
    }
    const { blob } = await SEC.convertImageToSafeWebP(file);
    const { error } = await sb.storage.from(CFG.STORAGE_BUCKET).upload(storagePath, blob, {
      contentType: "image/webp",
      upsert: true
    });
    if (error) return { ok: false, error: error.message };
    const { data } = sb.storage.from(CFG.STORAGE_BUCKET).getPublicUrl(storagePath);
    return { ok: true, url: data?.publicUrl || "" };
  }

  async function saveTempPickupPass(orderId, passObj, expireAtIso) {
    const expireAt =
      expireAtIso || new Date(Date.now() + CFG.LIMITS.TEMP_PASS_TTL_MS).toISOString();
    return idbSet(IDB_STORES.PASS, orderId, { ...passObj, expireAt });
  }

  async function getTempPickupPass(orderId) {
    const item = await idbGet(IDB_STORES.PASS, orderId);
    if (!item) return null;
    if (Date.now() > new Date(item.expireAt).getTime()) {
      await idbDelete(IDB_STORES.PASS, orderId);
      return null;
    }
    return item;
  }

  async function purgeTempPickupPass(orderId) {
    return idbDelete(IDB_STORES.PASS, orderId);
  }

  // ---------------------------------------------------------
  // 10. 安全なキャッシュ掃除（sb-* 保護） ＆ ログアウト（機密即パージ）
  // ---------------------------------------------------------
  async function resetLocalCachesOnly() {
    if (ENV.isDemoMode()) {
      window.location.reload();
      return;
    }
    _memStaticResult = null;
    _draftCache = null;

    // 許可外レガシーキーとR2静的キャッシュのみ掃除（sb-*認証・DRAFT_STORE資産・LOCAL_ONLY家族カルテは厳格保護）
    SEC.sweepLegacyLocalStorage();
    try {
      localStorage.removeItem(CFG.PREF_KEYS.TAB_DOTS);
    } catch {
      /* ignore */
    }

    await idbClear(IDB_STORES.STATIC);
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    window.location.reload();
  }

  async function secureLogout() {
    if (ENV.isDemoMode()) {
      window.location.reload();
      return;
    }
    const sb = getSupabase();
    if (sb) {
      await sb.auth.signOut().catch(() => {});
    }
    await idbClear(IDB_STORES.OFFLINE);
    await idbClear(IDB_STORES.PASS);
    _memStaticResult = null;
    _draftCache = null;
    try {
      localStorage.removeItem(CFG.PREF_KEYS.DRAFT_STORE);
      localStorage.removeItem(CFG.PREF_KEYS.TAB_DOTS);
    } catch {
      /* ignore */
    }
    _sessionUser = null;
    _currentProfile = null;
    window.location.reload();
  }

  // ---------------------------------------------------------
  // 11. 起動初期化
  // ---------------------------------------------------------
  async function init() {
    // 初期表示設定を即時反映
    const prefs = getPreferences();
    document.documentElement.setAttribute("data-font", prefs.font);

    // 本番モードのみ、旧バージョンの残留 localStorage キーを自動掃除（sb-* は保護）
    if (!ENV.isDemoMode()) {
      SEC.sweepLegacyLocalStorage();
    }

    await refreshSessionAndProfile();
    return {
      demo: ENV.isDemoMode(),
      user: _sessionUser,
      profile: _currentProfile,
      prefs
    };
  }


  // ---------------------------------------------------------
  // 7-D. 役立ち（season v2.5：12ヶ月旬図鑑19品＋R2互換・旬写真投票・24レシピ＆朝昼夜5スロット献立・買物・ニュース・マルシェ）
  // ---------------------------------------------------------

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
    const driSrc = _liveR2DriStandards || SEASON_DRI_STANDARDS;
    const base = driSrc[clean.ageGroup] || SEASON_DRI_STANDARDS[clean.ageGroup] || SEASON_DRI_STANDARDS.adult_f;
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


  // --- v2.7.5 SSOT：八訂コア食材・調味料（tbspG/tspG・実量mg/μg・direct/hiddenアレルゲン・調理損失係数） ---
  const SEASON_ADULT_DRI_REF = Object.freeze({
    vitD_ug: 8.5,
    vitC_mg: 100,
    iron_mg: 7.5,
    fiber_g: 18,
    calc_mg: 650
  });

  const SEASON_NUTRITION_MASTER = Object.freeze({
    ingredients: [
      { id: "ing_daikon", name: "大根", aliases: ["冬大根", "青首大根"], aisle: "青果", unitGrams: 1000, unitName: "本", wasteRate: 0.10, per100g: { kcal: 18, p: 0.5, f: 0.1, c: 4.1, saltG: 0, vitD_ug: 0, vitC_mg: 12, iron_mg: 0.2, fiber_g: 1.4, calc_mg: 24 }, direct: [], hidden: [] },
      { id: "ing_hakusai", name: "白菜", aliases: ["霜降り白菜"], aisle: "青果", unitGrams: 2000, unitName: "玉", wasteRate: 0.08, per100g: { kcal: 13, p: 0.8, f: 0.1, c: 3.2, saltG: 0, vitD_ug: 0, vitC_mg: 19, iron_mg: 0.3, fiber_g: 1.3, calc_mg: 43 }, direct: [], hidden: [] },
      { id: "ing_spinach", name: "ほうれん草", aliases: ["ちぢみほうれん草"], aisle: "青果", unitGrams: 200, unitName: "束", wasteRate: 0.10, per100g: { kcal: 18, p: 2.2, f: 0.4, c: 3.1, saltG: 0, vitD_ug: 0, vitC_mg: 35, iron_mg: 2.0, fiber_g: 2.8, calc_mg: 49 }, direct: [], hidden: [] },
      { id: "ing_broccoli", name: "ブロッコリー", aliases: [], aisle: "青果", unitGrams: 250, unitName: "株", wasteRate: 0.40, per100g: { kcal: 37, p: 5.4, f: 0.6, c: 6.6, saltG: 0, vitD_ug: 0, vitC_mg: 140, iron_mg: 1.3, fiber_g: 5.1, calc_mg: 50 }, direct: [], hidden: [] },
      { id: "ing_renkon", name: "れんこん", aliases: ["蓮根"], aisle: "青果", unitGrams: 150, unitName: "節", wasteRate: 0.15, per100g: { kcal: 66, p: 1.9, f: 0.1, c: 15.5, saltG: 0, vitD_ug: 0, vitC_mg: 48, iron_mg: 0.5, fiber_g: 2.0, calc_mg: 19 }, direct: [], hidden: [] },
      { id: "ing_shungiku", name: "春菊", aliases: ["菊菜"], aisle: "青果", unitGrams: 150, unitName: "束", wasteRate: 0.05, per100g: { kcal: 20, p: 2.3, f: 0.3, c: 3.9, saltG: 0, vitD_ug: 0, vitC_mg: 19, iron_mg: 1.7, fiber_g: 3.2, calc_mg: 120 }, direct: [], hidden: [] },
      { id: "ing_negi", name: "長ねぎ", aliases: ["白ねぎ", "ねぎ"], aisle: "青果", unitGrams: 100, unitName: "本", wasteRate: 0.15, per100g: { kcal: 34, p: 1.4, f: 0.1, c: 7.9, saltG: 0, vitD_ug: 0, vitC_mg: 14, iron_mg: 0.4, fiber_g: 2.2, calc_mg: 31 }, direct: [], hidden: [] },
      { id: "ing_onion", name: "玉ねぎ", aliases: ["新玉ねぎ"], aisle: "青果", unitGrams: 200, unitName: "個", wasteRate: 0.10, per100g: { kcal: 33, p: 1.0, f: 0.1, c: 8.4, saltG: 0, vitD_ug: 0, vitC_mg: 8, iron_mg: 0.2, fiber_g: 1.5, calc_mg: 21 }, direct: [], hidden: [] },
      { id: "ing_mikan", name: "みかん", aliases: ["完熟みかん", "温州みかん"], aisle: "青果", unitGrams: 100, unitName: "個", wasteRate: 0.20, per100g: { kcal: 49, p: 0.7, f: 0.1, c: 12.0, saltG: 0, vitD_ug: 0, vitC_mg: 32, iron_mg: 0.2, fiber_g: 1.0, calc_mg: 21 }, direct: [], hidden: [] },
      { id: "ing_apple", name: "りんご", aliases: ["蜜入りりんご"], aisle: "青果", unitGrams: 250, unitName: "個", wasteRate: 0.15, per100g: { kcal: 53, p: 0.2, f: 0.2, c: 15.5, saltG: 0, vitD_ug: 0, vitC_mg: 4, iron_mg: 0.1, fiber_g: 1.4, calc_mg: 4 }, direct: [], hidden: [] },
      { id: "ing_chicken_thigh", name: "鶏もも肉", aliases: ["鶏肉", "若鶏もも"], aisle: "肉・魚", unitGrams: 280, unitName: "枚", wasteRate: 0, per100g: { kcal: 190, p: 16.6, f: 14.2, c: 0, saltG: 0.2, vitD_ug: 0.3, vitC_mg: 2, iron_mg: 0.6, fiber_g: 0, calc_mg: 6 }, direct: [], hidden: [] },
      { id: "ing_chicken_breast", name: "鶏むね肉", aliases: ["とりむね"], aisle: "肉・魚", unitGrams: 280, unitName: "枚", wasteRate: 0, per100g: { kcal: 133, p: 21.3, f: 5.9, c: 0, saltG: 0.1, vitD_ug: 0.2, vitC_mg: 1, iron_mg: 0.4, fiber_g: 0, calc_mg: 4 }, direct: [], hidden: [] },
      { id: "ing_pork_belly", name: "豚バラ", aliases: ["豚バラ薄切り", "豚肉"], aisle: "肉・魚", unitGrams: 100, unitName: "g", wasteRate: 0, per100g: { kcal: 366, p: 14.4, f: 35.4, c: 0.1, saltG: 0.1, vitD_ug: 0.5, vitC_mg: 2, iron_mg: 0.6, fiber_g: 0, calc_mg: 4 }, direct: [], hidden: [] },
      { id: "ing_pork_koma", name: "豚こま", aliases: ["豚こま肉", "豚切り落とし"], aisle: "肉・魚", unitGrams: 100, unitName: "g", wasteRate: 0, per100g: { kcal: 216, p: 18.7, f: 15.1, c: 0.2, saltG: 0.1, vitD_ug: 0.4, vitC_mg: 2, iron_mg: 0.8, fiber_g: 0, calc_mg: 5 }, direct: [], hidden: [] },
      { id: "ing_buri", name: "ぶり", aliases: ["寒ぶり", "鰤"], aisle: "肉・魚", unitGrams: 90, unitName: "切れ", wasteRate: 0, per100g: { kcal: 222, p: 21.4, f: 17.6, c: 0.3, saltG: 0.1, vitD_ug: 8.0, vitC_mg: 2, iron_mg: 1.3, fiber_g: 0, calc_mg: 5 }, direct: [], hidden: [] },
      { id: "ing_salmon", name: "鮭", aliases: ["塩鮭", "銀鮭", "白鮭"], aisle: "肉・魚", unitGrams: 80, unitName: "切れ", wasteRate: 0, per100g: { kcal: 124, p: 22.3, f: 4.1, c: 0.1, saltG: 1.2, vitD_ug: 32.0, vitC_mg: 1, iron_mg: 0.5, fiber_g: 0, calc_mg: 10 }, direct: [], hidden: [] },
      { id: "ing_tara", name: "たら", aliases: ["真鱈", "真だら"], aisle: "肉・魚", unitGrams: 90, unitName: "切れ", wasteRate: 0, per100g: { kcal: 72, p: 17.6, f: 0.2, c: 0.1, saltG: 0.3, vitD_ug: 1.0, vitC_mg: 1, iron_mg: 0.3, fiber_g: 0, calc_mg: 42 }, direct: [], hidden: [] },
      { id: "ing_oyster", name: "牡蠣", aliases: ["かき", "加熱用牡蠣"], aisle: "肉・魚", unitGrams: 20, unitName: "粒", wasteRate: 0, per100g: { kcal: 58, p: 6.9, f: 1.8, c: 4.9, saltG: 0.8, vitD_ug: 0.0, vitC_mg: 4, iron_mg: 2.1, fiber_g: 0, calc_mg: 88 }, direct: [], hidden: [] },
      { id: "ing_egg", name: "卵", aliases: ["たまご", "玉子", "鶏卵"], aisle: "日配・乳製品", unitGrams: 55, unitName: "個", wasteRate: 0.12, per100g: { kcal: 142, p: 12.2, f: 10.2, c: 0.4, saltG: 0.4, vitD_ug: 3.8, vitC_mg: 0, iron_mg: 1.5, fiber_g: 0, calc_mg: 46 }, direct: ["卵"], hidden: [] },
      { id: "ing_tofu", name: "豆腐", aliases: ["木綿豆腐", "絹ごし豆腐"], aisle: "日配・乳製品", unitGrams: 300, unitName: "丁", wasteRate: 0, per100g: { kcal: 73, p: 7.0, f: 4.9, c: 1.5, saltG: 0, vitD_ug: 0, vitC_mg: 0, iron_mg: 1.5, fiber_g: 1.1, calc_mg: 93 }, direct: [], hidden: [] },
      { id: "ing_aburaage", name: "油揚げ", aliases: ["うすあげ"], aisle: "日配・乳製品", unitGrams: 30, unitName: "枚", wasteRate: 0, per100g: { kcal: 377, p: 23.4, f: 34.4, c: 0.4, saltG: 0, vitD_ug: 0, vitC_mg: 0, iron_mg: 4.2, fiber_g: 1.1, calc_mg: 310 }, direct: [], hidden: [] },
      { id: "ing_milk", name: "牛乳", aliases: ["ミルク"], aisle: "日配・乳製品", unitGrams: 200, unitName: "ml", wasteRate: 0, per100g: { kcal: 61, p: 3.3, f: 3.8, c: 4.8, saltG: 0.1, vitD_ug: 0.3, vitC_mg: 1, iron_mg: 0, fiber_g: 0, calc_mg: 110 }, direct: ["乳"], hidden: [] },
      { id: "ing_cheese", name: "チーズ", aliases: ["ピザ用チーズ", "スライスチーズ"], aisle: "日配・乳製品", unitGrams: 20, unitName: "枚", wasteRate: 0, per100g: { kcal: 313, p: 22.7, f: 26.0, c: 1.3, saltG: 2.8, vitD_ug: 0.3, vitC_mg: 0, iron_mg: 0.3, fiber_g: 0, calc_mg: 630 }, direct: ["乳"], hidden: [] },
      { id: "ing_chikuwa", name: "ちくわ", aliases: ["竹輪", "かまぼこ", "ハム", "ウインナー"], aisle: "日配・乳製品", unitGrams: 30, unitName: "本", wasteRate: 0, per100g: { kcal: 121, p: 12.2, f: 2.1, c: 13.5, saltG: 2.1, vitD_ug: 0.2, vitC_mg: 0, iron_mg: 0.4, fiber_g: 0, calc_mg: 22 }, direct: [], hidden: ["卵", "小麦", "乳"] },
      { id: "ing_rice", name: "ご飯", aliases: ["白米", "米", "雑穀米"], aisle: "その他", unitGrams: 150, unitName: "杯", wasteRate: 0, per100g: { kcal: 156, p: 2.5, f: 0.3, c: 37.1, saltG: 0, vitD_ug: 0, vitC_mg: 0, iron_mg: 0.1, fiber_g: 1.5, calc_mg: 3 }, direct: [], hidden: [] },
      { id: "ing_bread", name: "食パン", aliases: ["トースト", "パン"], aisle: "その他", unitGrams: 60, unitName: "枚", wasteRate: 0, per100g: { kcal: 248, p: 8.9, f: 4.1, c: 46.4, saltG: 1.2, vitD_ug: 0, vitC_mg: 0, iron_mg: 0.6, fiber_g: 4.2, calc_mg: 29 }, direct: ["小麦"], hidden: ["乳"] },
      { id: "ing_udon", name: "うどん", aliases: ["冷凍うどん"], aisle: "その他", unitGrams: 200, unitName: "玉", wasteRate: 0, per100g: { kcal: 95, p: 2.6, f: 0.4, c: 21.6, saltG: 0.3, vitD_ug: 0, vitC_mg: 0, iron_mg: 0.2, fiber_g: 0.8, calc_mg: 9 }, direct: ["小麦"], hidden: [] },
      { id: "ing_shirasu", name: "ちりめんじゃこ", aliases: ["じゃこ", "しらす"], aisle: "肉・魚", unitGrams: 10, unitName: "大さじ", wasteRate: 0, per100g: { kcal: 185, p: 40.5, f: 3.5, c: 0.4, saltG: 6.1, vitD_ug: 61.0, vitC_mg: 0, iron_mg: 1.8, fiber_g: 0, calc_mg: 520 }, direct: [], hidden: ["えび", "かに"] }
    ],
    seasonings: [
      { id: "seas_shoyu", name: "しょうゆ", aliases: ["醤油", "丸大豆しょうゆ", "濃口しょうゆ"], role: "taste", tbspG: 18, tspG: 6, per100g: { kcal: 71, p: 7.7, f: 0, c: 10.1, saltG: 14.5 }, direct: [], hidden: ["小麦"] },
      { id: "seas_mirin", name: "本みりん", aliases: ["みりん"], role: "taste", tbspG: 18, tspG: 6, per100g: { kcal: 241, p: 0.3, f: 0, c: 43.2, saltG: 0 }, direct: [], hidden: [] },
      { id: "seas_sake", name: "料理酒", aliases: ["酒", "清酒"], role: "taste", tbspG: 15, tspG: 5, per100g: { kcal: 107, p: 0.4, f: 0, c: 4.5, saltG: 2.0 }, direct: [], hidden: [] },
      { id: "seas_miso", name: "みそ", aliases: ["合わせみそ", "熟成合わせみそ", "味噌"], role: "taste", tbspG: 18, tspG: 6, per100g: { kcal: 192, p: 12.5, f: 6.0, c: 21.9, saltG: 12.4 }, direct: [], hidden: ["小麦"] },
      { id: "seas_shiokoji", name: "塩麹", aliases: ["生塩麹"], role: "taste", tbspG: 18, tspG: 6, per100g: { kcal: 148, p: 2.9, f: 0.4, c: 33.4, saltG: 10.5 }, direct: [], hidden: [] },
      { id: "seas_ponzu", name: "ポン酢", aliases: ["無添加ポン酢", "ゆずポン"], role: "taste", tbspG: 18, tspG: 6, per100g: { kcal: 62, p: 3.1, f: 0, c: 12.5, saltG: 8.5 }, direct: [], hidden: ["小麦"] },
      { id: "seas_mentsuyu", name: "めんつゆ", aliases: ["めんつゆ(3倍濃縮)", "白だし"], role: "taste", tbspG: 18, tspG: 6, per100g: { kcal: 96, p: 4.6, f: 0, c: 19.5, saltG: 11.2 }, direct: [], hidden: ["小麦"] },
      { id: "seas_sugar", name: "砂糖", aliases: ["きび砂糖", "ザラメ", "上白糖"], role: "taste", tbspG: 9, tspG: 3, per100g: { kcal: 391, p: 0, f: 0, c: 99.3, saltG: 0 }, direct: [], hidden: [] },
      { id: "seas_salt", name: "塩", aliases: ["食塩", "天然塩"], role: "taste", tbspG: 18, tspG: 6, per100g: { kcal: 0, p: 0, f: 0, c: 0, saltG: 99.5 }, direct: [], hidden: [] },
      { id: "seas_vinegar", name: "酢", aliases: ["純米酢", "米酢"], role: "taste", tbspG: 15, tspG: 5, per100g: { kcal: 25, p: 0.1, f: 0, c: 2.4, saltG: 0 }, direct: [], hidden: [] },
      { id: "seas_gochujang", name: "コチュジャン", aliases: ["豆板醤"], role: "taste", tbspG: 18, tspG: 6, per100g: { kcal: 215, p: 4.4, f: 1.5, c: 46.0, saltG: 6.4 }, direct: [], hidden: ["小麦"] },
      { id: "seas_butter", name: "バター", aliases: ["有塩バター"], role: "taste", tbspG: 12, tspG: 4, per100g: { kcal: 700, p: 0.6, f: 81.0, c: 0.2, saltG: 1.9 }, direct: ["乳"], hidden: [] },
      { id: "seas_consomme", name: "コンソメ", aliases: ["鶏ガラスープの素", "カレールウ", "シチュールウ"], role: "taste", tbspG: 9, tspG: 3, per100g: { kcal: 220, p: 9.0, f: 1.5, c: 42.0, saltG: 44.0 }, direct: [], hidden: ["小麦", "乳"] },
      { id: "seas_mayo", name: "マヨネーズ", aliases: [], role: "taste", tbspG: 12, tspG: 4, per100g: { kcal: 670, p: 1.5, f: 75.3, c: 3.6, saltG: 1.9 }, direct: ["卵"], hidden: [] },
      { id: "seas_katakuriko", name: "片栗粉", aliases: ["米粉", "製菓用米粉"], role: "structure", tbspG: 9, tspG: 3, per100g: { kcal: 330, p: 0.1, f: 0.1, c: 81.6, saltG: 0 }, direct: [], hidden: [] },
      { id: "seas_flour", name: "小麦粉", aliases: ["薄力粉", "パン粉"], role: "structure", tbspG: 9, tspG: 3, per100g: { kcal: 349, p: 8.3, f: 1.5, c: 75.8, saltG: 0 }, direct: ["小麦"], hidden: [] },
      { id: "seas_oil", name: "油", aliases: ["ごま油", "純正ごま油", "オリーブ油", "米油", "揚げ油", "サラダ油"], role: "structure", tbspG: 12, tspG: 4, per100g: { kcal: 899, p: 0, f: 100.0, c: 0, saltG: 0 }, direct: [], hidden: [] },
      { id: "seas_goma", name: "いりごま", aliases: ["すりごま", "白ごま", "黒ごま"], role: "structure", tbspG: 9, tspG: 3, per100g: { kcal: 605, p: 20.3, f: 54.2, c: 18.5, saltG: 0 }, direct: [], hidden: [] },
      { id: "seas_water", name: "水", aliases: ["だし汁", "かつおだし"], role: "structure", tbspG: 15, tspG: 5, per100g: { kcal: 0, p: 0, f: 0, c: 0, saltG: 0 }, direct: [], hidden: [] }
    ],
    cookingModifiers: {
      boil:  { vitC: 0.55, fiber: 0.95, oilAbsorbKcal: 0,   oilAbsorbF: 0.0 },
      steam: { vitC: 0.85, fiber: 1.00, oilAbsorbKcal: 0,   oilAbsorbF: 0.0 },
      stir:  { vitC: 0.80, fiber: 1.00, oilAbsorbKcal: 45,  oilAbsorbF: 5.0 },
      fry:   { vitC: 0.75, fiber: 1.00, oilAbsorbKcal: 115, oilAbsorbF: 12.8 },
      raw:   { vitC: 1.00, fiber: 1.00, oilAbsorbKcal: 0,   oilAbsorbF: 0.0 }
    }
  });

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

  function findMasterIngredient(name) {
    const raw = String(name || "").trim();
    if (!raw) return null;
    return (
      (_liveR2NutritionMaster?.ingredients || SEASON_NUTRITION_MASTER.ingredients).find(
        (m) => raw.includes(m.name) || m.name.includes(raw) || (m.aliases || []).some((a) => raw.includes(a) || a.includes(raw))
      ) || null
    );
  }

  function findMasterSeasoning(name) {
    const raw = String(name || "").trim();
    if (!raw) return null;
    return (
      (_liveR2NutritionMaster?.seasonings || SEASON_NUTRITION_MASTER.seasonings).find(
        (m) => raw.includes(m.name) || m.name.includes(raw) || (m.aliases || []).some((a) => raw.includes(a) || a.includes(raw))
      ) || null
    );
  }

  function parseSeasoningGrams(qtyText, masterSeas) {
    const s = String(qtyText || "").trim();
    const tbspG = Number(masterSeas?.tbspG || 15);
    const tspG = Number(masterSeas?.tspG || 5);
    const mTb = s.match(/大さじ?\s*(\d+(?:\.\d+)?)/);
    if (mTb) return parseFloat(mTb[1]) * tbspG;
    const mTs = s.match(/小さじ?\s*(\d+(?:\.\d+)?)/);
    if (mTs) return parseFloat(mTs[1]) * tspG;
    const mG = s.match(/(\d+(?:\.\d+)?)\s*(?:g|ｇ)/i);
    if (mG) return parseFloat(mG[1]);
    const mMl = s.match(/(\d+(?:\.\d+)?)\s*ml/i);
    if (mMl) return parseFloat(mMl[1]) * (tbspG / 15);
    if (/少々|ひとつまみ/.test(s)) return 0.5;
    if (/適量/.test(s)) return masterSeas?.role === "structure" ? 8 : tspG;
    return tspG;
  }

  function inferFtaAxesFromRecipe(rec) {
    const blocks = Array.isArray(rec?.blocks) ? rec.blocks : [];
    const blob = `${rec?.title || ""} ${(rec?.steps || []).join(" ")} ${blocks.map((b) => `${b.label || ""} ${b.text || ""}`).join(" ")}`;
    const primaryIng = Array.isArray(rec?.ingredients) && rec.ingredients[0] ? rec.ingredients[0].name : "";
    const masterIng = findMasterIngredient(primaryIng);

    let heat = "stir";
    if (/揚|からあげ|唐揚|フリット/.test(blob)) heat = "fry";
    else if (/蒸|レンジ|600W|500W|チン|グラタン/.test(blob)) heat = "steam";
    else if (/煮|鍋|みそ汁|スープ|汁|茹/.test(blob)) heat = "boil";
    else if (/和え|サラダ|コールスロー|そのまま|浅漬/.test(blob) && !/焼|炒|煮|蒸|揚|レンジ/.test(blob)) heat = "raw";

    let shape = "bite";
    if (/みじん|ミンチ|挽肉/.test(blob)) shape = "mince";
    else if (/おろし|すり|ペースト/.test(blob)) shape = "grate";
    else if (/千切り|細切り|薄切り|いちょう/.test(blob)) shape = "slice";
    else if (/ちぎ|丸ごと|そのまま/.test(blob)) shape = "rough";

    const equip = [];
    if (/レンジ|600W|500W|チン/.test(blob) && !/フライパン|鍋|揚|グリル|トースター/.test(blob)) equip.push("microwave");
    if (/フライパン/.test(blob) && !/鍋|トースター|グリル/.test(blob)) equip.push("onepan");
    if (/ハサミ|ちぎ|包丁いらず|まな板不要|そのまま/.test(blob) || !/切|千切り|みじん|いちょう/.test(blob)) equip.push("noknife");
    if (heat === "raw") equip.push("nofire");

    return {
      primaryIngId: masterIng?.id || "ing_other",
      primaryIngName: masterIng?.name || primaryIng || "その他",
      heat,
      shape,
      style: rec?.style || "any",
      equip
    };
  }

  function calculateRecipeNutrition(ingredients, seasonings, blocks, dishType, title) {
    const axes = inferFtaAxesFromRecipe({ ingredients, seasonings, blocks, dishType, title });
    const mod = SEASON_NUTRITION_MASTER.cookingModifiers[axes.heat] || SEASON_NUTRITION_MASTER.cookingModifiers.stir;

    const real = { kcal: 0, p: 0, f: 0, c: 0, saltG: 0, vitD_ug: 0, vitC_mg: 0, iron_mg: 0, fiber_g: 0, calc_mg: 0 };
    let matchedCount = 0;

    (ingredients || []).forEach((ig) => {
      const m = findMasterIngredient(ig?.name);
      if (!m) return;
      matchedCount += 1;
      const qty = Math.max(0.05, Number(ig?.qty || 1));
      const unit = String(ig?.unit || "");
      let grams = qty * Number(m.unitGrams || 100);
      if (/^(g|ｇ|ml)$/i.test(unit)) grams = qty;
      const edibleG = grams * (1 - Number(m.wasteRate || 0));
      const ratio = edibleG / 100;
      const p100 = m.per100g;
      real.kcal    += p100.kcal * ratio;
      real.p       += p100.p * ratio;
      real.f       += p100.f * ratio;
      real.c       += p100.c * ratio;
      real.saltG   += p100.saltG * ratio;
      real.vitD_ug += p100.vitD_ug * ratio;
      real.vitC_mg += p100.vitC_mg * ratio * mod.vitC;
      real.iron_mg += p100.iron_mg * ratio;
      real.fiber_g += p100.fiber_g * ratio * mod.fiber;
      real.calc_mg += p100.calc_mg * ratio;
    });

    (seasonings || []).forEach((sg) => {
      const m = findMasterSeasoning(sg?.name);
      if (!m) return;
      matchedCount += 1;
      const g = parseSeasoningGrams(sg?.qtyText, m);
      const ratio = g / 100;
      const p100 = m.per100g;
      real.kcal  += p100.kcal * ratio;
      real.p     += p100.p * ratio;
      real.f     += p100.f * ratio;
      real.c     += p100.c * ratio;
      real.saltG += p100.saltG * ratio;
    });

    // 油が調味料欄に明記されていない炒め・揚げ物だけ吸油係数を適用（二重カウント防止）
    const hasExplicitOil = (seasonings || []).some((sg) => /油|バター|マヨ/.test(String(sg?.name || "")));
    if (matchedCount > 0 && !hasExplicitOil) {
      real.kcal += Number(mod.oilAbsorbKcal || 0);
      real.f    += Number(mod.oilAbsorbF || 0);
    }

    const r1 = (v) => Math.round(v * 10) / 10;
    const nutritionReal = {
      kcal: Math.round(real.kcal),
      p: r1(real.p),
      f: r1(real.f),
      c: r1(real.c),
      saltG: r1(real.saltG),
      vitD_ug: r1(real.vitD_ug),
      vitC_mg: Math.round(real.vitC_mg),
      iron_mg: r1(real.iron_mg),
      fiber_g: r1(real.fiber_g),
      calc_mg: Math.round(real.calc_mg)
    };

    const pct = (val, ref) => Math.min(100, Math.round((val / ref) * 100));
    return {
      matchedCount,
      ftaAxes: axes,
      nutritionReal,
      kcal: nutritionReal.kcal,
      p: Math.round(nutritionReal.p),
      f: Math.round(nutritionReal.f),
      c: Math.round(nutritionReal.c),
      saltG: nutritionReal.saltG,
      vitD: pct(nutritionReal.vitD_ug, SEASON_ADULT_DRI_REF.vitD_ug),
      vitC: pct(nutritionReal.vitC_mg, SEASON_ADULT_DRI_REF.vitC_mg),
      iron: pct(nutritionReal.iron_mg, SEASON_ADULT_DRI_REF.iron_mg),
      fiber: pct(nutritionReal.fiber_g, SEASON_ADULT_DRI_REF.fiber_g),
      calc: pct(nutritionReal.calc_mg, SEASON_ADULT_DRI_REF.calc_mg)
    };
  }

  function getEffectiveTasteMult(rec, myTastePref) {
    const pref = ["thin", "normal", "thick"].includes(myTastePref) ? myTastePref : "normal";
    const s = Number(rec?.saltG || 0);
    const baseCode = s <= 1.1 ? "thin" : s <= 1.8 ? "normal" : "thick";
    if (pref === "thick" && baseCode === "thin") return 1.25;
    if (pref === "thin" && baseCode === "thick") return 0.8;
    return 1.0;
  }

  function detectAllergensDetailed(rec, familyProfile) {
    if (!rec || !familyProfile) return { direct: [], hidden: [] };
    const selectedAl = new Set(familyProfile.allergens || []);
    const ngList = (familyProfile.ngIngredients || []).map((x) => String(x || "").trim()).filter(Boolean);
    const directSet = new Set();
    const hiddenSet = new Set();

    const directKwMap = {
      "卵": /卵|たまご|玉子|マヨネーズ|オムレツ|だし巻き/,
      "乳": /牛乳|チーズ|バター|ヨーグルト|クリーム|ミルク|生クリーム/,
      "小麦": /小麦|パン|トースト|うどん|パスタ|麺|薄力粉|パン粉|グラタン/,
      "えび": /えび|エビ|海老/,
      "かに": /かに|カニ|蟹/,
      "そば": /そば|蕎麦/,
      "落花生": /落花生|ピーナッツ/,
      "くるみ": /くるみ|クルミ|胡桃/
    };
    const hiddenKwMap = {
      "小麦": /しょうゆ|醤油|みそ|味噌|めんつゆ|ポン酢|白だし|コンソメ|コチュジャン|ちくわ|かまぼこ/,
      "乳": /コンソメ|シチュールウ|カレールウ|ハム|ウインナー|食パン/,
      "卵": /ちくわ|かまぼこ|ハム|ウインナー/
    };

    (rec.ingredients || []).forEach((ig) => {
      const m = findMasterIngredient(ig?.name);
      if (m) {
        (m.direct || []).forEach((a) => { if (selectedAl.has(a)) directSet.add(a); });
        (m.hidden || []).forEach((a) => { if (selectedAl.has(a) && !directSet.has(a)) hiddenSet.add(a); });
      }
      const n = String(ig?.name || "");
      selectedAl.forEach((a) => {
        if (directKwMap[a] && directKwMap[a].test(n)) directSet.add(a);
        else if (hiddenKwMap[a] && hiddenKwMap[a].test(n) && !directSet.has(a)) hiddenSet.add(a);
      });
    });

    (rec.seasonings || []).forEach((sg) => {
      const m = findMasterSeasoning(sg?.name);
      if (m) {
        (m.direct || []).forEach((a) => { if (selectedAl.has(a)) directSet.add(a); });
        (m.hidden || []).forEach((a) => { if (selectedAl.has(a) && !directSet.has(a)) hiddenSet.add(a); });
      }
      const n = String(sg?.name || "");
      selectedAl.forEach((a) => {
        if (directKwMap[a] && directKwMap[a].test(n)) directSet.add(a);
        else if (hiddenKwMap[a] && hiddenKwMap[a].test(n) && !directSet.has(a)) hiddenSet.add(a);
      });
    });

    const fullBlob = `${rec.title || ""} ${(rec.ingredients || []).map((i) => i.name).join(" ")} ${(rec.seasonings || []).map((s) => s.name).join(" ")}`;
    selectedAl.forEach((a) => {
      if (directKwMap[a] && directKwMap[a].test(rec.title || "")) directSet.add(a);
    });
    ngList.forEach((ng) => {
      if (fullBlob.includes(ng)) directSet.add(ng);
    });
    directSet.forEach((a) => hiddenSet.delete(a));
    return { direct: Array.from(directSet), hidden: Array.from(hiddenSet) };
  }

  function enrichRecipeWithMaster(rec, forceAuto = false) {
    if (!rec) return rec;
    const out = { ...rec };
    if (!out.ftaAxes) {
      out.ftaAxes = inferFtaAxesFromRecipe(out);
    }
    if (forceAuto || out.nutritionMode === "auto") {
      const calc = calculateRecipeNutrition(out.ingredients, out.seasonings, out.blocks, out.dishType, out.title);
      if (calc.matchedCount > 0 && calc.kcal > 0) {
        out.nutritionMode = "auto";
        out.nutritionReal = calc.nutritionReal;
        out.kcal = calc.kcal;
        out.p = calc.p;
        out.f = calc.f;
        out.c = calc.c;
        out.saltG = calc.saltG;
        out.vitD = calc.vitD;
        out.vitC = calc.vitC;
        out.iron = calc.iron;
        out.fiber = calc.fiber;
        out.calc = calc.calc;
        out.ftaAxes = calc.ftaAxes;
        return out;
      }
    }
    if (!out.nutritionMode) out.nutritionMode = "manual";
    if (!out.nutritionReal) {
      out.nutritionReal = {
        kcal: Number(out.kcal || 0),
        p: Number(out.p || 0),
        f: Number(out.f || 0),
        c: Number(out.c || 0),
        saltG: Number(out.saltG || 0),
        vitD_ug: Math.round((Number(out.vitD || 0) / 100) * SEASON_ADULT_DRI_REF.vitD_ug * 10) / 10,
        vitC_mg: Math.round((Number(out.vitC || 0) / 100) * SEASON_ADULT_DRI_REF.vitC_mg),
        iron_mg: Math.round((Number(out.iron || 0) / 100) * SEASON_ADULT_DRI_REF.iron_mg * 10) / 10,
        fiber_g: Math.round((Number(out.fiber || 0) / 100) * SEASON_ADULT_DRI_REF.fiber_g * 10) / 10,
        calc_mg: Math.round((Number(out.calc || 0) / 100) * SEASON_ADULT_DRI_REF.calc_mg)
      };
    }
    return out;
  }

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

  const SEASON_FALLBACK_GUIDES = Object.freeze([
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
  ]);

  function normalizeR2SeasonalItem(it, i) {
    return {
      id: it.id || "shun-r2-" + i,
      cat: it.category_code || it.cat || "veg",
      catLabel: SEC.sanitizePlainText(it.category || it.catLabel || "野菜", 10),
      name: SEC.sanitizePlainText(it.name || "旬食材", 30),
      months: Array.isArray(it.months) ? it.months.map(Number) : [new Date().getMonth() + 1],
      rescue: Number(it.waste_info?.non_shipped_rate_pct ?? it.wastePct ?? 0) >= 12,
      wastePct: Number(it.waste_info?.non_shipped_rate_pct ?? it.wastePct ?? 14),
      area: SEC.sanitizePlainText((Array.isArray(it.main_areas) ? it.main_areas.join("・") : it.area) || "全国", 36),
      topNutri: SEC.sanitizePlainText(it.nutrition_summary || it.topNutri || "八訂栄養データ", 44),
      img: SEC.sanitizeUrl(it.image_url || it.photo || it.img || "") || "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      desc: SEC.sanitizePlainText(it.trivia || it.desc || "", 180),
      wasteReason: SEC.sanitizePlainText(it.waste_info?.loss_reason || it.wasteReason || "", 140),
      wastePart: SEC.sanitizePlainText(it.waste_part_tip || it.wastePart || "", 120),
      offspecTip: SEC.sanitizePlainText(it.offspecTip || it.waste_part_tip || "", 120),
      nutrients: Array.isArray(it.nutrients) && it.nutrients.length
        ? it.nutrients
        : [{ n: "ビタミン", v: 86 }, { n: "食物繊維", v: 80 }, { n: "ミネラル", v: 78 }, { n: "抗酸化", v: 74 }],
      storage: {
        room: SEC.sanitizePlainText(it.storage_room || it.storage?.room || it.storage_tip || "冷暗所", 80),
        fridge: SEC.sanitizePlainText(it.storage_fridge || it.storage?.fridge || "野菜室", 80),
        warm: SEC.sanitizePlainText(it.storage_warm || it.storage?.warm || "余熱保温", 80)
      }
    };
  }

  function normalizeR2RecipeItem(r, i) {
    const dt = r.dish_type || r.dishType || "main";
    const labels = { main: "主菜", side: "副菜", soup: "みそ汁・汁物", staple: "ご飯・主食", prep: "作り置き" };
    return {
      id: r.id || "rec-r2-" + i,
      title: SEC.sanitizePlainText(r.title || "旬レシピ", 70),
      dishType: dt,
      dishLabel: labels[dt] || r.dishLabel || "主菜",
      style: r.style || "any",
      mealFit: Array.isArray(r.meal_fit) ? r.meal_fit : (Array.isArray(r.mealFit) ? r.mealFit : ["breakfast", "lunch", "dinner"]),
      timeMin: Number(r.prep_time_min ?? r.timeMin ?? 15),
      keepDays: Number(r.keep_days ?? r.keepDays ?? 2),
      shunIds: Array.isArray(r.linked_seasonal_ids) ? r.linked_seasonal_ids : (Array.isArray(r.shunIds) ? r.shunIds : []),
      img: ((/^data:image\/(webp|png|jpeg|svg\+xml);/i.test(String(r.img || ""))) ? r.img : ((/^data:image\/(webp|png|jpeg|svg\+xml);/i.test(String(r.img || ""))) ? r.img : SEC.sanitizeUrl(r.image_url || r.photo || r.img || ""))) || "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      author: SEC.sanitizePlainText(r.author || "EN•joy公式", 30),
      isOfficial: r.isOfficial !== false,
      kcal: Number(r.nutrition_per_serving?.kcal ?? r.kcal ?? 260),
      p: Number(r.nutrition_per_serving?.p ?? r.p ?? 18),
      f: Number(r.nutrition_per_serving?.f ?? r.f ?? 10),
      c: Number(r.nutrition_per_serving?.c ?? r.c ?? 24),
      saltG: Number(r.nutrition_per_serving?.salt_g ?? r.saltG ?? 1.2),
      vitD: Number(r.nutrition_per_serving?.vitD ?? r.vitD ?? 25),
      vitC: Number(r.nutrition_per_serving?.vitC ?? r.vitC ?? 30),
      iron: Number(r.nutrition_per_serving?.iron ?? r.iron ?? 20),
      fiber: Number(r.nutrition_per_serving?.fiber ?? r.fiber ?? 20),
      calc: Number(r.nutrition_per_serving?.calc ?? r.calc ?? 18),
      hasBranch: Boolean(r.base_group_id || r.hasBranch),
      baseGroupId: r.base_group_id || r.baseGroupId || "",
      branchTitle: SEC.sanitizePlainText(r.branch_title || r.branchTitle || "", 60),
      sharedSteps: Array.isArray(r.shared_steps) ? r.shared_steps : (Array.isArray(r.sharedSteps) ? r.sharedSteps : []),
      branchPoint: SEC.sanitizePlainText(r.branch_point || r.branchPoint || "", 140),
      steps: Array.isArray(r.finish_steps) ? r.finish_steps : (Array.isArray(r.steps) ? r.steps : []),
      arrangeLinks: Array.isArray(r.arrange_links) ? r.arrange_links : (Array.isArray(r.arrangeLinks) ? r.arrangeLinks : []),
      ingredients: Array.isArray(r.ingredients) ? r.ingredients.map((ig) => ({
        name: SEC.sanitizePlainText(ig.name || "", 36),
        qty: Number(ig.amount_num ?? ig.qty ?? 1),
        unit: SEC.sanitizePlainText(ig.unit || "個", 12),
        aisle: SEC.sanitizePlainText(ig.aisle || ig.category || "青果", 16),
        priority: ig.net_buy_priority || ig.priority || "low"
      })).filter((x) => x.name) : [],
      seasonings: Array.isArray(r.seasonings) ? r.seasonings.map((sg) => ({
        name: SEC.sanitizePlainText(sg.name || "", 30),
        qtyText: SEC.sanitizePlainText(sg.amount_text || sg.qtyText || "適量", 20)
      })).filter((x) => x.name) : []
    };
  }

  async function getSeasonData() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getSeasonData) {
      return window.ENJOY_DEMO_DB.getSeasonData();
    }
    const draft = loadDraftStore();
    let shopping = [];
    try {
      const off = await getOfflineShopping();
      if (Array.isArray(off)) shopping = off;
    } catch {}
    if (!shopping.length && Array.isArray(draft.season_shopping)) {
      shopping = draft.season_shopping;
    }

    let seasonalItems = SEASON_MASTER_SEED.map((x) => ({ ...x }));
    let recipes = [...SEASON_V26_EXTRA_RECIPES, ...SEASON_RECIPES_SEED].map((x) => ({ ...x }));
    let newsList = Array.isArray(draft.season_news) ? draft.season_news : [];
    let marcheEvents = Array.isArray(draft.season_marches) ? draft.season_marches : [];
    let scienceColumns = SEASON_SCIENCE_COLUMNS_SEED.map((x) => ({ ...x }));
    let r2WantedTopics = null;
    let dataCredits = [];
    let vegRetail8 = [];
    let syncNote = "12ヶ月図鑑・八訂栄養";

    // R2 静的データがあれば自動マージ（enjoy_seasonal_master / recipes_index / enjoy_daily_feed）
    if (typeof syncStaticData === "function") {
      try {
        const synced = await syncStaticData();
        const r2s = synced?.data?.seasonal;
        const r2sArr = Array.isArray(r2s) ? r2s : (r2s?.items || r2s?.seasonal || []);
        if (Array.isArray(r2sArr) && r2sArr.length) {
          const ext = r2sArr.map(normalizeR2SeasonalItem);
          const ids = new Set(ext.map((x) => x.id));
          seasonalItems = ext.length >= 12 ? ext : [...ext, ...seasonalItems.filter((x) => !ids.has(x.id))];
          syncNote = "R2 / IndexedDB 同期済";
        }
        const r2r = synced?.data?.recipesIndex;
        const r2rArr = Array.isArray(r2r) ? r2r : (r2r?.recipes_index || r2r?.recipes || []);
        if (Array.isArray(r2rArr) && r2rArr.length) {
          const extR = r2rArr.map(normalizeR2RecipeItem);
          const rIds = new Set(extR.map((x) => x.id));
          recipes = [...extR, ...recipes.filter((x) => !rIds.has(x.id))];
          syncNote = "R2 / IndexedDB 同期済";
        }
        const df = synced?.data?.dailyFeed;
        const rawNews = Array.isArray(df?.news) && df.news.length ? df.news : (Array.isArray(df?.newsList) ? df.newsList : []);
        if (rawNews.length) {
          newsList = rawNews.map((n, idx) => ({
            id: "r2-nw-" + idx,
            date: SEC.sanitizePlainText(n.published || n.date || todayYmd(), 20),
            tag: SEC.sanitizePlainText(n.tag || n.source || "農食ニュース", 24),
            title: SEC.sanitizePlainText(n.title || "", 90),
            summary: SEC.sanitizePlainText(n.summary || "", 240),
            source: SEC.sanitizePlainText(n.source || "R2自動収集", 32),
            url: SEC.sanitizeUrl(n.url || "")
          }));
          syncNote = "R2 / IndexedDB 同期済";
        }
        const rawMarches = Array.isArray(df?.marche_events) && df.marche_events.length
          ? df.marche_events
          : (Array.isArray(df?.marcheEvents) ? df.marcheEvents : []);
        if (rawMarches.length) {
          marcheEvents = rawMarches.map((m, idx) => ({
            id: "r2-mc-" + idx,
            date: SEC.sanitizePlainText(m.date || todayYmd(), 24),
            area: SEC.sanitizePlainText(m.area || "関西", 24),
            place: SEC.sanitizePlainText(m.place || m.title || "", 90),
            time: SEC.sanitizePlainText(m.time || "", 24),
            note: SEC.sanitizePlainText(m.note || "", 200),
            url: SEC.sanitizeUrl(m.url || "")
          }));
          syncNote = "R2 / IndexedDB 同期済";
        }
        if (Array.isArray(df?.vegRetail8)) vegRetail8 = df.vegRetail8;
        const r2Sci = synced?.data?.scienceColumns?.columns;
        if (Array.isArray(r2Sci) && r2Sci.length) {
          scienceColumns = r2Sci.map((c, idx) => ({
            id: SEC.sanitizePlainText(c.id || `sci-r2-${idx}`, 24),
            genre: SEC.sanitizePlainText(c.genre || "cook", 24),
            genreLabel: SEC.sanitizePlainText(c.genreLabel || c.tag || "食の科学", 32),
            tag: SEC.sanitizePlainText(c.tag || "食の科学", 32),
            readMin: Number(c.readMin || 1),
            date: SEC.sanitizePlainText(c.date || todayYmd(), 16),
            title: SEC.sanitizePlainText(c.title || "", 120),
            catchLine: SEC.sanitizePlainText(c.catchLine || c.keyFact || "", 160),
            summary: SEC.sanitizePlainText(c.summary || "", 360),
            keyFact: SEC.sanitizePlainText(c.keyFact || "", 260),
            quiz: c.quiz && Array.isArray(c.quiz.options) ? {
              question: SEC.sanitizePlainText(c.quiz.question || "", 140),
              options: c.quiz.options.slice(0, 3).map((o) => ({
                key: SEC.sanitizePlainText(o.key || "", 4),
                label: SEC.sanitizePlainText(o.label || "", 80)
              })),
              answerKey: SEC.sanitizePlainText(c.quiz.answerKey || "A", 4),
              answerNote: SEC.sanitizePlainText(c.quiz.answerNote || "", 200)
            } : null,
            cheatSheet: Array.isArray(c.cheatSheet) ? c.cheatSheet.slice(0, 6).map((row) => ({
              label: SEC.sanitizePlainText(row.label || "", 40),
              val: SEC.sanitizePlainText(row.val || "", 100)
            })) : [],
            shunNames: Array.isArray(c.shunNames) ? c.shunNames.map((s) => SEC.sanitizePlainText(s, 24)) : [],
            pairings: Array.isArray(c.pairings) ? c.pairings.map((s) => SEC.sanitizePlainText(s, 60)) : [],
            searchKw: SEC.sanitizePlainText(c.searchKw || "", 24),
            ftaIng: SEC.sanitizePlainText(c.ftaIng || "", 24),
            enlabHint: SEC.sanitizePlainText(c.enlabHint || "", 120),
            source: SEC.sanitizePlainText(c.source || "八訂成分表", 80)
          }));
          syncNote = "R2 / IndexedDB 同期済";
        }
        const r2W = synced?.data?.wantedTopics?.topics;
        if (Array.isArray(r2W) && r2W.length) {
          r2WantedTopics = r2W.map((w, idx) => ({
            id: SEC.sanitizePlainText(w.id || `wanted-r2-${idx}`, 32),
            targetMonth: Number(w.targetMonth || (((new Date().getMonth() + 2) % 12) + 1)),
            shunName: SEC.sanitizePlainText(w.shunName || "", 32),
            wastePct: Number(w.wastePct || 15),
            theme: SEC.sanitizePlainText(w.theme || "", 90),
            img: seasonalItems.find((s) => s.name.includes(w.shunName || ""))?.img || ""
          }));
        }
        const r2Cred = synced?.data?.creditsManifest?.credits;
        if (Array.isArray(r2Cred) && r2Cred.length) {
          dataCredits = r2Cred.map((cr) => ({
            sourceId: SEC.sanitizePlainText(cr.sourceId || "", 40),
            name: SEC.sanitizePlainText(cr.name || "", 80),
            creditText: SEC.sanitizePlainText(cr.creditText || "", 200),
            exactCreditRequired: Boolean(cr.exactCreditRequired)
          }));
        }
      } catch {}
    }

    if (Array.isArray(draft.season_user_recipes) && draft.season_user_recipes.length) {
      recipes = [...draft.season_user_recipes, ...recipes];
    }

    const weekMeals = isValidWeekMeals(draft.season_weekly_menu)
      ? draft.season_weekly_menu
      : buildDefaultSeasonWeekMeals();

    return {
      currentMonth: new Date().getMonth() + 1,
      myArea: _currentProfile?.public_area || "",
      syncNote,
      seasonalItems,
      seasonPhotos: Array.isArray(draft.season_photos) ? draft.season_photos : [],
      votedPhotoIds: Array.isArray(draft.voted_season_photo_ids) ? draft.voted_season_photo_ids : [],
      recipes,
      weeklyMenu: weekMeals,
      weekGoal: draft.season_week_goal || "immune",
      shoppingList: shopping,
      boughtChecks: draft.season_bought_checks && typeof draft.season_bought_checks === "object" ? draft.season_bought_checks : {},
      newsList,
      marcheEvents,
      guides: [...SEASON_FALLBACK_GUIDES],
      wantedTopics: r2WantedTopics || buildWantedTopicsForMonth(new Date().getMonth() + 1, seasonalItems),
      photoRequests: Array.isArray(draft.season_photo_requests) ? draft.season_photo_requests : SEASON_PHOTO_REQUESTS_SEED.map((x) => ({ ...x })),
      recipeReports: Array.isArray(draft.season_recipe_reports) ? draft.season_recipe_reports : SEASON_RECIPE_REPORTS_SEED.map((x) => ({ ...x })),
      myTastePref: draft.season_my_taste_pref || "normal",
      familyProfile: loadLocalFamilyProfile(),
      fridgeItems: Array.isArray(draft.season_fridge_items) ? draft.season_fridge_items : SEASON_FRIDGE_SEED.map((x) => ({ ...x })),
      sharedPlans: Array.isArray(draft.season_shared_plans) ? draft.season_shared_plans : SEASON_SHARED_PLANS_SEED.map((x) => ({ ...x })),
      scienceColumns,
      scienceState: getScienceLocalState(),
      householdSettings: getHouseholdSettings(),
      mealDeckLicense: getMealDeckLicense(),
      v4MealHub: getV4MealHubSnapshot(weekMeals),
      v3Masters: {
        prepScience: _memStaticResult?.data?.prepScience || null,
        shoppingUnits: _memStaticResult?.data?.shoppingUnits || null,
        pantrySeasonings: _memStaticResult?.data?.pantrySeasonings || null,
        ftaMenuSeeds: _memStaticResult?.data?.ftaMenuSeeds || null
      },
      dataCredits,
      vegRetail8
    };
  }

  const RAKUTEN_AFF_PREFIX = ""; // 将来アフィリエイトID設定口（空時は楽天公式検索へ直結）

  function buildPrPurchaseUrl(keyword, customUrl) {
    const raw = String(customUrl || "").trim();
    if (/^https?:\/\//i.test(raw)) return raw;
    const q = encodeURIComponent(String(keyword || "").trim() || "無添加 調味料");
    const dest = `https://search.rakuten.co.jp/search/mall/${q}/`;
    return RAKUTEN_AFF_PREFIX ? `${RAKUTEN_AFF_PREFIX}${encodeURIComponent(dest)}` : dest;
  }

  const DEFAULT_PANTRY_ITEMS = Object.freeze([
    { id: "s-shoyu", category: "醤油", product: "丸大豆しょうゆ", volume: "1L", status: "ok", url: "" },
    { id: "s-mirin", category: "みりん", product: "本みりん", volume: "500ml", status: "ok", url: "" },
    { id: "s-sake", category: "料理酒", product: "純米料理酒", volume: "500ml", status: "ok", url: "" },
    { id: "s-miso", category: "みそ", product: "無添加合わせみそ", volume: "750g", status: "ok", url: "" },
    { id: "s-sugar", category: "砂糖", product: "きび砂糖", volume: "750g", status: "ok", url: "" },
    { id: "s-salt", category: "塩", product: "粗塩", volume: "500g", status: "ok", url: "" },
    { id: "s-vinegar", category: "酢", product: "米酢", volume: "500ml", status: "ok", url: "" },
    { id: "s-oil", category: "油", product: "国産米油", volume: "900g", status: "ok", url: "" },
    { id: "s-sesame-oil", category: "ごま油", product: "純正ごま油", volume: "200g", status: "ok", url: "" },
    { id: "s-dashi", category: "だし", product: "無添加かつお昆布だし", volume: "20包", status: "ok", url: "" }
  ]);

  const DEFAULT_WEEKLY_STAPLE_ITEMS = Object.freeze([
    { id: "st-egg", name: "卵", qty: "1パック(10個)", enabled: true, url: "" },
    { id: "st-milk", name: "牛乳", qty: "1本(1L)", enabled: true, url: "" },
    { id: "st-natto", name: "納豆", qty: "1セット(3P)", enabled: true, url: "" },
    { id: "st-tofu", name: "豆腐", qty: "1丁", enabled: false, url: "" },
    { id: "st-yogurt", name: "ヨーグルト", qty: "1パック(400g)", enabled: false, url: "" },
    { id: "st-bread", name: "食パン(6枚切)", qty: "1斤", enabled: false, url: "" }
  ]);

  const DEFAULT_HOUSEHOLD_SETTINGS = Object.freeze({
    routinePreset: "bento_weekday",
    staples: { breakfast: "none", lunch: "bento", dinner: "rice" },
    tastePref: "rich",
    pantryIds: DEFAULT_PANTRY_ITEMS.map((x) => x.id),
    weeklyStaples: DEFAULT_WEEKLY_STAPLE_ITEMS.filter((x) => x.enabled).map((x) => x.id),
    pantryItems: DEFAULT_PANTRY_ITEMS,
    weeklyStapleItems: DEFAULT_WEEKLY_STAPLE_ITEMS
  });

  function sanitizePantryItem(it, idx) {
    const st = it?.status === "low" || it?.status === "out" ? it.status : "ok";
    const u = String(it?.url || "").trim();
    return {
      id: SEC.sanitizePlainText(it?.id || `p-${Date.now()}-${idx}`, 40),
      category: SEC.sanitizePlainText(it?.category || "調味料", 24),
      product: SEC.sanitizePlainText(it?.product || "", 60),
      volume: SEC.sanitizePlainText(it?.volume || "", 24),
      status: st,
      url: /^https?:\/\//i.test(u) ? u.slice(0, 300) : ""
    };
  }

  function sanitizeStapleItem(it, idx) {
    const u = String(it?.url || "").trim();
    return {
      id: SEC.sanitizePlainText(it?.id || `st-${Date.now()}-${idx}`, 40),
      name: SEC.sanitizePlainText(it?.name || "定番品", 40),
      qty: SEC.sanitizePlainText(it?.qty || "", 32),
      enabled: Boolean(it?.enabled),
      url: /^https?:\/\//i.test(u) ? u.slice(0, 300) : ""
    };
  }

  function getHouseholdSettings() {
    const draft = loadDraftStore();
    const raw = draft.household_settings && typeof draft.household_settings === "object" ? draft.household_settings : {};
    let pantryItems;
    if (Array.isArray(raw.pantryItems) && raw.pantryItems.length) {
      pantryItems = raw.pantryItems.map((it, idx) => sanitizePantryItem(it, idx));
    } else {
      const legacyIds = Array.isArray(raw.pantryIds) ? raw.pantryIds : DEFAULT_HOUSEHOLD_SETTINGS.pantryIds;
      pantryItems = DEFAULT_PANTRY_ITEMS.filter((x) => legacyIds.includes(x.id)).map((x) => ({ ...x }));
      if (!pantryItems.length) pantryItems = DEFAULT_PANTRY_ITEMS.map((x) => ({ ...x }));
    }

    let weeklyStapleItems;
    if (Array.isArray(raw.weeklyStapleItems) && raw.weeklyStapleItems.length) {
      weeklyStapleItems = raw.weeklyStapleItems.map((it, idx) => sanitizeStapleItem(it, idx));
    } else {
      const legacySt = Array.isArray(raw.weeklyStaples) ? raw.weeklyStaples : DEFAULT_HOUSEHOLD_SETTINGS.weeklyStaples;
      weeklyStapleItems = DEFAULT_WEEKLY_STAPLE_ITEMS.map((x) => ({ ...x, enabled: legacySt.includes(x.id) }));
    }

    return {
      routinePreset: SEC.sanitizePlainText(raw.routinePreset || DEFAULT_HOUSEHOLD_SETTINGS.routinePreset, 32),
      staples: {
        breakfast: SEC.sanitizePlainText(raw.staples?.breakfast || DEFAULT_HOUSEHOLD_SETTINGS.staples.breakfast, 16),
        lunch: SEC.sanitizePlainText(raw.staples?.lunch || DEFAULT_HOUSEHOLD_SETTINGS.staples.lunch, 16),
        dinner: SEC.sanitizePlainText(raw.staples?.dinner || DEFAULT_HOUSEHOLD_SETTINGS.staples.dinner, 16)
      },
      tastePref: SEC.sanitizePlainText(raw.tastePref || DEFAULT_HOUSEHOLD_SETTINGS.tastePref, 16),
      pantryItems,
      weeklyStapleItems,
      pantryIds: pantryItems.filter((x) => x.status !== "out").map((x) => x.id),
      weeklyStaples: weeklyStapleItems.filter((x) => x.enabled).map((x) => x.id),
      favoriteRecipeIds: Array.isArray(raw.favoriteRecipeIds) ? raw.favoriteRecipeIds.map((x) => SEC.sanitizePlainText(x, 64)).filter(Boolean) : []
    };
  }

  function toggleFavoriteRecipe(recipeId) {
    const rid = SEC.sanitizePlainText(recipeId || "", 64);
    if (!rid) return { ok: false, isFav: false };
    const cur = getHouseholdSettings();
    const list = Array.isArray(cur.favoriteRecipeIds) ? [...cur.favoriteRecipeIds] : [];
    const idx = list.indexOf(rid);
    let isFav = false;
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(rid);
      isFav = true;
    }
    saveHouseholdSettings({ favoriteRecipeIds: list });
    return { ok: true, isFav, favoriteRecipeIds: list };
  }

  function saveHouseholdSettings(patch = {}) {
    const prev = getHouseholdSettings();
    const pantryItems = Array.isArray(patch.pantryItems)
      ? patch.pantryItems.map((it, idx) => sanitizePantryItem(it, idx))
      : prev.pantryItems;
    const weeklyStapleItems = Array.isArray(patch.weeklyStapleItems)
      ? patch.weeklyStapleItems.map((it, idx) => sanitizeStapleItem(it, idx))
      : prev.weeklyStapleItems;
    const next = {
      ...prev,
      ...patch,
      staples: { ...prev.staples, ...(patch.staples || {}) },
      pantryItems,
      weeklyStapleItems,
      pantryIds: pantryItems.filter((x) => x.status !== "out").map((x) => x.id),
      weeklyStaples: weeklyStapleItems.filter((x) => x.enabled).map((x) => x.id),
      favoriteRecipeIds: Array.isArray(patch.favoriteRecipeIds) ? patch.favoriteRecipeIds.map((x) => SEC.sanitizePlainText(x, 64)).filter(Boolean) : prev.favoriteRecipeIds
    };
    const draft = loadDraftStore();
    draft.household_settings = next;
    saveDraftStore(draft);
    recordUserSignal("household_settings_save", { tab: "season", tag: next.routinePreset });
    return { ok: true, settings: next };
  }


  function getScienceLocalState() {
    const draft = loadDraftStore();
    return {
      pins: Array.isArray(draft.science_pins) ? draft.science_pins : [],
      quizAnswers: draft.science_quiz_answers && typeof draft.science_quiz_answers === "object" ? draft.science_quiz_answers : {},
      reactions: draft.science_reactions && typeof draft.science_reactions === "object" ? draft.science_reactions : {}
    };
  }

  function toggleSciencePin(colId, genreKey = "") {
    if (!colId) return { ok: false, pinned: false };
    const draft = loadDraftStore();
    if (!Array.isArray(draft.science_pins)) draft.science_pins = [];
    const exists = draft.science_pins.includes(colId);
    if (exists) draft.science_pins = draft.science_pins.filter((x) => x !== colId);
    else draft.science_pins.unshift(colId);
    saveDraftStore(draft);
    if (!exists && genreKey && typeof bumpLocalPrefWeight === "function") {
      bumpLocalPrefWeight(`sci_${genreKey}`, 0.8);
    }
    recordUserSignal("science_pin_toggle", { tab: "season", targetId: colId, tag: exists ? "unpin" : (genreKey || "pin") });
    return { ok: true, pinned: !exists, pins: draft.science_pins };
  }

  function recordScienceAction(colId, actionType, meta = {}) {
    if (!colId || !actionType) return { ok: false };
    const draft = loadDraftStore();
    if (actionType === "quiz") {
      if (!draft.science_quiz_answers || typeof draft.science_quiz_answers !== "object") draft.science_quiz_answers = {};
      draft.science_quiz_answers[colId] = {
        choice: SEC.sanitizePlainText(meta.choice || "", 8),
        correct: Boolean(meta.correct),
        at: todayYmd()
      };
      if (meta.genre && typeof bumpLocalPrefWeight === "function") {
        bumpLocalPrefWeight(`sci_${meta.genre}`, meta.correct ? 0.3 : 0.6);
      }
      recordUserSignal("science_quiz_answer", { tab: "season", targetId: colId, tag: meta.correct ? "correct" : "wrong" });
    } else {
      if (!draft.science_reactions || typeof draft.science_reactions !== "object") draft.science_reactions = {};
      const cur = Array.isArray(draft.science_reactions[colId]) ? draft.science_reactions[colId] : [];
      if (!cur.includes(actionType)) cur.push(actionType);
      draft.science_reactions[colId] = cur;
      if (meta.genre && typeof bumpLocalPrefWeight === "function") {
        bumpLocalPrefWeight(`sci_${meta.genre}`, actionType === "try" ? 1.0 : 0.5);
      }
      recordUserSignal(`science_react_${actionType}`, { tab: "season", targetId: colId, tag: meta.genre || "" });
    }
    saveDraftStore(draft);
    return { ok: true, state: getScienceLocalState() };
  }


  function voteSeasonPhoto(photoId) {
    if (!photoId) return { ok: false };
    recordUserSignal("season_vote_photo", { tab: "season", targetId: photoId });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.voteSeasonPhoto) {
      return window.ENJOY_DEMO_DB.voteSeasonPhoto(photoId);
    }
    const draft = loadDraftStore();
    if (!Array.isArray(draft.voted_season_photo_ids)) draft.voted_season_photo_ids = [];
    const exists = draft.voted_season_photo_ids.includes(photoId);
    if (exists) draft.voted_season_photo_ids = draft.voted_season_photo_ids.filter((x) => x !== photoId);
    else draft.voted_season_photo_ids.push(photoId);
    if (Array.isArray(draft.season_photos)) {
      draft.season_photos = draft.season_photos.map((p) =>
        p.id === photoId ? { ...p, votes: Math.max(0, Number(p.votes || 0) + (exists ? -1 : 1)) } : p
      );
    }
    saveDraftStoreNow();
    return { ok: true, active: !exists };
  }

  async function submitSeasonPhoto(payload) {
    const title = SEC.sanitizePlainText(payload?.title || "", 60);
    if (!title) return { ok: false, error: "写真のタイトルを入力してください" };
    let photoUrl = "";
    if (payload?.file) {
      const { blob } = await SEC.convertImageToSafeWebP(payload.file);
      photoUrl = await blobToDataUrl(blob);
    }
    const item = {
      id: "sp-" + Date.now(),
      month: Math.max(1, Math.min(12, Number(payload?.month || new Date().getMonth() + 1))),
      title,
      area: SEC.sanitizePlainText(payload?.area || _currentProfile?.public_area || "関西", 30),
      author: _currentProfile?.display_name || "あなた",
      url: photoUrl,
      votes: 1,
      isOfficial: false,
      createdAt: todayYmd()
    };
    recordUserSignal("season_submit_photo", { tab: "season", tag: String(item.month) });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.submitSeasonPhoto) {
      return window.ENJOY_DEMO_DB.submitSeasonPhoto(item);
    }
    const draft = loadDraftStore();
    if (!Array.isArray(draft.season_photos)) draft.season_photos = [];
    draft.season_photos.unshift(item);
    saveDraftStoreNow();
    return { ok: true, photo: item };
  }

  function submitUserRecipe(payload) {
    const title = SEC.sanitizePlainText(payload?.title || "", 70);
    if (!title) return { ok: false, error: "レシピ名を入力してください" };
    const dt = ["main", "side", "soup", "staple", "prep"].includes(payload?.dishType) ? payload.dishType : "main";
    const labels = { main: "主菜", side: "副菜", soup: "みそ汁・汁物", staple: "ご飯・主食", prep: "作り置き" };
    const ingredients = Array.isArray(payload?.ingredients)
      ? payload.ingredients.map((ing) => ({
          name: SEC.sanitizePlainText(ing?.name || "", 40),
          qty: Number(ing?.qty ?? 1),
          unit: SEC.sanitizePlainText(ing?.unit || ing?.amount || "適量", 20),
          aisle: SEC.sanitizePlainText(ing?.aisle || "青果", 16)
        })).filter((x) => x.name)
      : [];
    const hasBranch = Boolean(payload?.hasBranch);
    const recipe = {
      id: "ur-" + Date.now(),
      title,
      dishType: dt,
      dishLabel: labels[dt],
      style: ["jp", "west", "any"].includes(payload?.style) ? payload.style : "any",
      mealFit: ["breakfast", "lunch", "dinner"],
      timeMin: Math.max(5, Math.min(180, Number(payload?.timeMin || 15))),
      keepDays: 2,
      shunIds: [],
      img: (typeof payload?.photoUrl === "string" && (/^data:image\/(webp|png|jpeg);base64,/i.test(payload.photoUrl) || SEC.sanitizeUrl(payload.photoUrl)))
        ? payload.photoUrl
        : ("data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E"),
      equipList: Array.isArray(payload?.equipList)
        ? payload.equipList.slice(0, 10).map((e) => SEC.sanitizePlainText(e, 28)).filter(Boolean)
        : [],
      author: _currentProfile?.display_name || "あなた",
      isOfficial: false,
      kcal: Math.max(40, Math.min(2000, Number(payload?.kcal || 320))),
      p: Math.max(0, Number(payload?.p ?? 16)),
      f: Math.max(0, Number(payload?.f ?? 11)),
      c: Math.max(0, Number(payload?.c ?? 26)),
      saltG: Math.max(0, Number(payload?.saltG ?? 1.4)),
      vitD: 20, vitC: 30, iron: 20, fiber: 22, calc: 18,
      hasBranch,
      baseGroupId: hasBranch ? "ur-br-" + Date.now() : "",
      branchTitle: hasBranch ? SEC.sanitizePlainText(`${payload?.branchA || "A案"} ⇄ ${payload?.branchB || "B案"}`, 60) : "",
      sharedSteps: [],
      branchPoint: hasBranch ? SEC.sanitizePlainText(`A：${payload?.branchA || ""} ／ B：${payload?.branchB || ""}`, 140) : "",
      parentDishId: SEC.sanitizePlainText(payload?.parentDishId || "", 48),
      parentTitle: SEC.sanitizePlainText(payload?.parentTitle || title, 70),
      variantLabel: SEC.sanitizePlainText(payload?.variantLabel || "", 40),
      wantedId: SEC.sanitizePlainText(payload?.wantedId || "", 48),
      photoType: payload?.photoType === "illust" ? "illust" : "real",
      nutritionMode: payload?.nutritionMode === "auto" ? "auto" : "manual",
      arrangeLinks: [],
      ingredients,
      seasonings: Array.isArray(payload?.seasonings)
        ? payload.seasonings.slice(0, 20).map((sg) => ({
            name: SEC.sanitizePlainText(sg?.name || "", 36),
            qtyText: SEC.sanitizePlainText(sg?.qtyText || "適量", 28),
            role: sg?.role === "structure" ? "structure" : "taste",
            brandNote: SEC.sanitizePlainText(sg?.brandNote || "", 60)
          })).filter((x) => x.name)
        : [],
      blocks: Array.isArray(payload?.blocks)
        ? payload.blocks.slice(0, 20).map((b) => ({
            type: ["prep", "cook", "season", "branch"].includes(b?.type) ? b.type : "cook",
            label: SEC.sanitizePlainText(b?.label || "", 32),
            text: SEC.sanitizePlainText(b?.text || "", 180),
            timerSec: Math.max(0, Math.min(7200, Number(b?.timerSec || 0)))
          })).filter((b) => b.text)
        : [],
      prepTasks: Array.isArray(payload?.prepTasks)
        ? payload.prepTasks.slice(0, 20).map((pt) => ({
            ingredient: SEC.sanitizePlainText(pt?.ingredient || "", 36),
            cut: SEC.sanitizePlainText(pt?.cut || "", 24),
            size: SEC.sanitizePlainText(pt?.size || "", 16),
            action: SEC.sanitizePlainText(pt?.action || "", 24)
          })).filter((pt) => pt.ingredient)
        : [],
      steps: Array.isArray(payload?.steps) ? payload.steps.map((s) => SEC.sanitizePlainText(s, 140)).filter(Boolean) : []
    };
    recordUserSignal("season_submit_recipe", { tab: "season", tag: hasBranch ? "branch" : dt });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.submitUserRecipe) {
      return window.ENJOY_DEMO_DB.submitUserRecipe(recipe);
    }
    const draft = loadDraftStore();
    if (!Array.isArray(draft.season_user_recipes)) draft.season_user_recipes = [];
    draft.season_user_recipes.unshift(recipe);
    saveDraftStoreNow();
    return { ok: true, recipe };
  }

  function saveWeeklyMenu(weekMeals, goal) {
    const cleanMeal = (m) => ({
      main: SEC.sanitizePlainText(m?.main || "", 48),
      side: SEC.sanitizePlainText(m?.side || "", 48),
      soup: SEC.sanitizePlainText(m?.soup || "", 48),
      staple: SEC.sanitizePlainText(m?.staple || "", 48),
      extras: Array.isArray(m?.extras) ? m.extras.slice(0, 6).map((x) => SEC.sanitizePlainText(x, 48)).filter(Boolean) : [],
      quickMode: ["eatout", "light", "skip"].includes(m?.quickMode) ? m.quickMode : "",
      isLeftover: Boolean(m?.isLeftover)
    });
    const clean = isValidWeekMeals(weekMeals)
      ? weekMeals.map((d) => ({
          breakfast: cleanMeal(d.breakfast),
          lunch: cleanMeal(d.lunch),
          dinner: cleanMeal(d.dinner)
        }))
      : buildDefaultSeasonWeekMeals();
    const cleanGoal = ["immune", "protein", "rescue"].includes(goal) ? goal : "";
    recordUserSignal("season_save_weekly", { tab: "season", tag: cleanGoal || "edit" });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.saveWeeklyMenu) {
      return window.ENJOY_DEMO_DB.saveWeeklyMenu(clean, cleanGoal);
    }
    const draft = loadDraftStore();
    draft.season_weekly_menu = clean;
    if (cleanGoal) draft.season_week_goal = cleanGoal;
    saveDraftStoreNow();
    return { ok: true, weeklyMenu: clean };
  }

  async function saveShoppingList(items, boughtChecks) {
    const clean = Array.isArray(items)
      ? items.slice(0, 120).map((it, idx) => ({
          id: it?.id ? String(it.id) : `sh-${idx}-${Date.now()}`,
          name: SEC.sanitizePlainText(it?.name || "", 48),
          amount: SEC.sanitizePlainText(it?.amount || "", 30),
          aisle: SEC.sanitizePlainText(it?.aisle || "その他", 16),
          done: Boolean(it?.done)
        })).filter((x) => x.name)
      : [];
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.saveShoppingList) {
      return window.ENJOY_DEMO_DB.saveShoppingList(clean, boughtChecks);
    }
    const draft = loadDraftStore();
    draft.season_shopping = clean;
    if (boughtChecks && typeof boughtChecks === "object") {
      draft.season_bought_checks = boughtChecks;
    }
    saveDraftStoreNow();
    try {
      await saveOfflineShopping(clean);
    } catch {}
    return { ok: true, shoppingList: clean };
  }


  function submitPhotoRequest(payload) {
    const title = SEC.sanitizePlainText(payload?.title || "", 70);
    if (!title) return { ok: false, error: "料理のひとことタイトルを入力してください" };
    if (!payload?.selfMadeConfirmed) return { ok: false, error: "ご自身で作った料理の写真であることを確認してください" };
    const item = {
      id: "preq-" + Date.now(),
      title,
      memo: SEC.sanitizePlainText(payload?.memo || "", 220),
      photoUrl: payload?.photoUrl || "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20480%20320%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%232C221E%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23574136%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22480%22%20height%3D%22320%22%20fill%3D%22url%28%23g%29%22/%3E%3Ccircle%20cx%3D%22390%22%20cy%3D%2264%22%20r%3D%2290%22%20fill%3D%22%23EA580C%22%20opacity%3D%220.16%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2288%22%20fill%3D%22%23FAF7F2%22%20stroke%3D%22%23D6CBB8%22%20stroke-width%3D%226%22/%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%22166%22%20r%3D%2262%22%20fill%3D%22%23C2410C%22%20opacity%3D%220.82%22/%3E%3Ccircle%20cx%3D%22222%22%20cy%3D%22154%22%20r%3D%2216%22%20fill%3D%22%23FDE047%22/%3E%3Ccircle%20cx%3D%22262%22%20cy%3D%22174%22%20r%3D%2215%22%20fill%3D%22%2316A34A%22/%3E%3Ctext%20x%3D%22240%22%20y%3D%22282%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22800%22%20fill%3D%22%23F8FAFC%22%3E%E6%97%AC%E3%81%AE%E6%89%8B%E6%96%99%E7%90%86%3C/text%3E%3C/svg%3E",
      author: _currentProfile?.display_name || "あなた",
      area: _currentProfile?.public_area || "関西",
      createdAt: todayYmd(),
      status: "open",
      selfMadeConfirmed: true,
      drafts: []
    };
    recordUserSignal("season_photo_request", { tab: "season", targetId: item.id });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.submitPhotoRequest) {
      return window.ENJOY_DEMO_DB.submitPhotoRequest(item);
    }
    const draft = loadDraftStore();
    if (!Array.isArray(draft.season_photo_requests)) draft.season_photo_requests = SEASON_PHOTO_REQUESTS_SEED.map((x) => ({ ...x }));
    draft.season_photo_requests.unshift(item);
    saveDraftStoreNow();
    return { ok: true, request: item };
  }

  function submitDetectiveDraft(reqId, payload) {
    const title = SEC.sanitizePlainText(payload?.title || "", 70);
    if (!reqId || !title) return { ok: false, error: "レシピ名を入力してください" };
    const draftObj = {
      id: "dr-" + Date.now(),
      author: _currentProfile?.display_name || "あなた（特定班）",
      title,
      dishType: ["main", "side", "soup", "staple", "prep"].includes(payload?.dishType) ? payload.dishType : "main",
      timeMin: Math.max(3, Math.min(180, Number(payload?.timeMin || 15))),
      kcal: Math.max(40, Math.min(2000, Number(payload?.kcal || 340))),
      saltG: Math.max(0, Number(payload?.saltG ?? 1.6)),
      ingredients: Array.isArray(payload?.ingredients) ? payload.ingredients : [],
      seasonings: Array.isArray(payload?.seasonings) ? payload.seasonings : [],
      blocks: Array.isArray(payload?.blocks) ? payload.blocks : [],
      note: SEC.sanitizePlainText(payload?.note || "", 140),
      createdAt: todayYmd()
    };
    recordUserSignal("season_detective_draft", { tab: "season", targetId: reqId });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.submitDetectiveDraft) {
      return window.ENJOY_DEMO_DB.submitDetectiveDraft(reqId, draftObj);
    }
    const store = loadDraftStore();
    if (!Array.isArray(store.season_photo_requests)) store.season_photo_requests = SEASON_PHOTO_REQUESTS_SEED.map((x) => ({ ...x }));
    store.season_photo_requests = store.season_photo_requests.map((r) =>
      r.id === reqId ? { ...r, drafts: [draftObj, ...(r.drafts || [])] } : r
    );
    saveDraftStoreNow();
    return { ok: true, draft: draftObj };
  }

  function approveDetectiveDraft(reqId, draftId) {
    if (!reqId || !draftId) return { ok: false, error: "対象が見つかりません" };
    recordUserSignal("season_approve_detective", { tab: "season", targetId: reqId });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.approveDetectiveDraft) {
      return window.ENJOY_DEMO_DB.approveDetectiveDraft(reqId, draftId);
    }
    const store = loadDraftStore();
    if (!Array.isArray(store.season_photo_requests)) store.season_photo_requests = SEASON_PHOTO_REQUESTS_SEED.map((x) => ({ ...x }));
    const req = store.season_photo_requests.find((x) => x.id === reqId);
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
      ingredients: dr.ingredients || [],
      seasonings: dr.seasonings || [],
      blocks: dr.blocks || [],
      steps: (dr.blocks || []).map((b) => b.text).filter(Boolean)
    };
    if (!Array.isArray(store.season_user_recipes)) store.season_user_recipes = [];
    store.season_user_recipes.unshift(enrichRecipeWithMaster(newRecipe, true));
    saveDraftStoreNow();
    return { ok: true, recipe: newRecipe };
  }

  function submitRecipeReport(payload) {
    const recipeId = SEC.sanitizePlainText(payload?.recipeId || "", 60);
    if (!recipeId) return { ok: false, error: "対象レシピが不明です" };
    const rep = {
      id: "rep-" + Date.now(),
      recipeId,
      accuracy: ["perfect", "thin", "thick"].includes(payload?.accuracy) ? payload.accuracy : "perfect",
      effort: ["easy", "normal", "hard"].includes(payload?.effort) ? payload.effort : "normal",
      repeat: ["again", "arrange", "once"].includes(payload?.repeat) ? payload.repeat : "again",
      memo: SEC.sanitizePlainText(payload?.memo || "", 120),
      photoUrl: payload?.photoUrl || "",
      author: _currentProfile?.display_name || "あなた",
      isMine: true,
      createdAt: todayYmd()
    };
    recordUserSignal("season_recipe_report", { tab: "season", targetId: recipeId, tag: rep.repeat });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.submitRecipeReport) {
      return window.ENJOY_DEMO_DB.submitRecipeReport(rep);
    }
    const store = loadDraftStore();
    if (!Array.isArray(store.season_recipe_reports)) store.season_recipe_reports = SEASON_RECIPE_REPORTS_SEED.map((x) => ({ ...x }));
    store.season_recipe_reports.unshift(rep);
    saveDraftStoreNow();
    return { ok: true, report: rep };
  }

  function setMyTastePref(pref) {
    const clean = ["thin", "normal", "thick"].includes(pref) ? pref : "normal";
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.setMyTastePref) {
      return window.ENJOY_DEMO_DB.setMyTastePref(clean);
    }
    const store = loadDraftStore();
    store.season_my_taste_pref = clean;
    saveDraftStoreNow();
    return { ok: true, pref: clean };
  }


  function saveFamilyProfile(profile) {
    const saved = persistLocalFamilyProfile(profile);
    return { ok: true, profile: saved };
  }

  function saveFridgeItems(items) {
    const clean = Array.isArray(items)
      ? items.slice(0, 60).map((it, idx) => ({
          id: it?.id ? String(it.id) : `fr-${idx}-${Date.now()}`,
          name: SEC.sanitizePlainText(it?.name || "", 36),
          urgent: Boolean(it?.urgent)
        })).filter((x) => x.name)
      : [];
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.saveFridgeItems) {
      return window.ENJOY_DEMO_DB.saveFridgeItems(clean);
    }
    const store = loadDraftStore();
    store.season_fridge_items = clean;
    saveDraftStoreNow();
    return { ok: true, fridgeItems: clean };
  }

  function shareWeeklyPlan(payload) {
    const title = SEC.sanitizePlainText(payload?.title || "", 70);
    if (!title) return { ok: false, error: "1週間献立のタイトルを入力してください" };
    const tags = Array.isArray(payload?.tags)
      ? payload.tags.slice(0, 5).map((t) => SEC.sanitizePlainText(t, 20)).filter(Boolean)
      : ["みんなの献立"];
    const plan = {
      id: "splan-" + Date.now(),
      title,
      author: _currentProfile?.display_name || "あなた",
      area: _currentProfile?.public_area || "関西",
      tags: tags.length ? tags : ["みんなの献立"],
      note: SEC.sanitizePlainText(payload?.note || "", 180),
      importedCount: 0,
      basedOnTitle: SEC.sanitizePlainText(payload?.basedOnTitle || "", 70),
      createdAt: todayYmd(),
      weekMeals: sanitizeSharedWeekMeals(payload?.weekMeals)
    };
    recordUserSignal("season_share_weekly_plan", { tab: "season", targetId: plan.id });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.shareWeeklyPlan) {
      return window.ENJOY_DEMO_DB.shareWeeklyPlan(plan);
    }
    const store = loadDraftStore();
    if (!Array.isArray(store.season_shared_plans)) store.season_shared_plans = SEASON_SHARED_PLANS_SEED.map((x) => ({ ...x }));
    store.season_shared_plans.unshift(plan);
    saveDraftStoreNow();
    return { ok: true, plan };
  }

  function markSharedPlanImported(planId) {
    if (!planId) return { ok: false };
    recordUserSignal("season_import_weekly_plan", { tab: "season", targetId: planId });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.markSharedPlanImported) {
      return window.ENJOY_DEMO_DB.markSharedPlanImported(planId);
    }
    const store = loadDraftStore();
    if (!Array.isArray(store.season_shared_plans)) store.season_shared_plans = SEASON_SHARED_PLANS_SEED.map((x) => ({ ...x }));
    store.season_shared_plans = store.season_shared_plans.map((p) =>
      p.id === planId ? { ...p, importedCount: Number(p.importedCount || 0) + 1 } : p
    );
    saveDraftStoreNow();
    return { ok: true };
  }


  function exportLocalSeasonBackup() {
    const profile = loadLocalFamilyProfile();
    let myTastePref = "normal";
    let fridgeItems = [];
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getLocalSeasonExtras) {
      const ex = window.ENJOY_DEMO_DB.getLocalSeasonExtras();
      myTastePref = ex.myTastePref || "normal";
      fridgeItems = ex.fridgeItems || [];
    } else {
      const store = loadDraftStore();
      myTastePref = store.season_my_taste_pref || "normal";
      fridgeItems = Array.isArray(store.season_fridge_items) ? store.season_fridge_items : [];
    }
    return JSON.stringify(
      {
        schemaVersion: "enjoy_season_local_v275",
        exportedAt: new Date().toISOString(),
        familyProfile: profile,
        myTastePref,
        fridgeItems
      },
      null,
      2
    );
  }

  function importLocalSeasonBackup(rawJsonStr) {
    try {
      const parsed = JSON.parse(String(rawJsonStr || ""));
      if (!parsed || typeof parsed !== "object" || !parsed.familyProfile) {
        return { ok: false, error: "バックアップJSONの形式が正しくありません" };
      }
      const fp = parsed.familyProfile;
      const safeProfile = persistLocalFamilyProfile({
        servings: fp.servings,
        goalPreset: fp.goalPreset,
        kcalGoal: fp.kcalGoal,
        allergens: Array.isArray(fp.allergens) ? fp.allergens.map((x) => SEC.sanitizePlainText(x, 20)).filter(Boolean) : [],
        ngIngredients: Array.isArray(fp.ngIngredients) ? fp.ngIngredients.map((x) => SEC.sanitizePlainText(x, 24)).filter(Boolean) : [],
        stapleItems: Array.isArray(fp.stapleItems) ? fp.stapleItems.map((x) => SEC.sanitizePlainText(x, 24)).filter(Boolean) : [],
        cookStyle: fp.cookStyle,
        members: Array.isArray(fp.members) ? fp.members : [],
        portionOverrides: fp.portionOverrides || null,
        localPrefWeights: fp.localPrefWeights || {}
      });
      if (parsed.myTastePref) setMyTastePref(parsed.myTastePref);
      if (Array.isArray(parsed.fridgeItems)) saveFridgeItems(parsed.fridgeItems);
      return { ok: true, profile: safeProfile };
    } catch {
      return { ok: false, error: "JSONの読み取りに失敗しました（貼り付け漏れがないかご確認ください）" };
    }
  }


  // =========================================================
  // v4.0 買い出しセット・3ステップ一時保存・キープ箱・いい買い物リスト（わが家／みんな）
  // =========================================================
  const PUBLIC_GOOD_LISTS_SEED = Object.freeze([
    {
      id: "pglist-1",
      title: "平日15分・洗い物最小！鶏と白菜の冬乗り切りセット",
      author: "枚方ワーママ（3人家族）",
      area: "大阪府枚方市",
      rating: 5,
      effortLevel: "busy",
      budgetMode: "budget",
      counts: { main: 3, side: 2, soup: 1 },
      reflectionMemo: "ポリ袋の塩麹からあげと白菜重ね蒸しで包丁ほぼ1回！白菜1/2玉がムダなく消えて平日めちゃくちゃラクでした。",
      tags: ["超バタバタ週", "白菜使い切り", "節約ロック"],
      usedCount: 38,
      updatedAt: "2026-12-05",
      items: [
        { slotType: "main", recipeId: "rec-karaage-shiokoji", reason: "ポリ袋・洗い物ゼロ" },
        { slotType: "main", recipeId: "rec-6", reason: "白菜使い回し・15分蒸し" },
        { slotType: "main", recipeId: "rec-4", reason: "鶏もも×旬みかん" },
        { slotType: "side", recipeId: "rec-side-1", reason: "白菜＆みかん使い切り" },
        { slotType: "side", recipeId: "rec-side-2", reason: "鉄分・VitC補給" },
        { slotType: "soup", recipeId: "rec-soup-1", reason: "ほっとする定番汁" }
      ]
    },
    {
      id: "pglist-2",
      title: "冬大根1本まるごと消費＆鉄分・VitCしっかりセット",
      author: "寝屋川キッチン",
      area: "大阪府寝屋川市",
      rating: 5,
      effortLevel: "normal",
      budgetMode: "budget",
      counts: { main: 3, side: 2, soup: 2 },
      reflectionMemo: "日曜に大根のいちょう切りだけまとめて仕込んだら平日5分！大根の葉もふりかけにするとカルシウムも補えます。",
      tags: ["冬大根1本消費", "下ごしらえ合算", "栄養◎"],
      usedCount: 27,
      updatedAt: "2026-12-06",
      items: [
        { slotType: "main", recipeId: "rec-base-a", reason: "冬大根×鶏の共通仕込み" },
        { slotType: "main", recipeId: "rec-6", reason: "豚バラ×白菜で味変" },
        { slotType: "main", recipeId: "rec-karaage-base", reason: "家族人気の王道" },
        { slotType: "side", recipeId: "rec-side-2", reason: "ちぢみほうれん草で鉄分" },
        { slotType: "side", recipeId: "rec-side-3", reason: "れんこんで食物繊維" },
        { slotType: "soup", recipeId: "rec-base-b", reason: "みぞれ煮から5分派生" },
        { slotType: "soup", recipeId: "rec-soup-1", reason: "残りの大根を使い切り" }
      ]
    },
    {
      id: "pglist-3",
      title: "週末ぶり大根ごちそう＋平日は節約スピードセット",
      author: "北河内ごはん研究部",
      area: "大阪府交野市",
      rating: 4,
      effortLevel: "relaxed",
      budgetMode: "treat",
      counts: { main: 4, side: 2, soup: 1 },
      reflectionMemo: "下準備がしっかりある『ぶり大根』は余裕のある週末に回して、平日は15分メニューにしたら食費も時間もバッチリでした！",
      tags: ["週末ごちそう1品", "VitDたっぷり", "メリハリ献立"],
      usedCount: 19,
      updatedAt: "2026-12-06",
      items: [
        { slotType: "main", recipeId: "rec-1", reason: "週末ごちそう枠（VitD）" },
        { slotType: "main", recipeId: "rec-base-a", reason: "大根の残りを使い切り" },
        { slotType: "main", recipeId: "rec-karaage-shiokoji", reason: "平日スピード主菜" },
        { slotType: "main", recipeId: "rec-7", reason: "ブロッコリーでVitC" },
        { slotType: "side", recipeId: "rec-side-4", reason: "ブロッコリー使い回し" },
        { slotType: "side", recipeId: "rec-side-2", reason: "鉄分ちょい足し" },
        { slotType: "soup", recipeId: "rec-5", reason: "れんこん保温とろみ汁" }
      ]
    }
  ]);

  function _nowJstHm() {
    const d = new Date();
    const ymd = todayYmd();
    const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return `${ymd} ${hm}`;
  }

  function _sanitizeSetItem(it, idx) {
    const slotType = ["main", "side", "soup"].includes(it?.slotType) ? it.slotType : "main";
    const assignedRaw = Number(it?.assignedDay);
    const assignedDay = Number.isInteger(assignedRaw) && assignedRaw >= 0 && assignedRaw <= 6 ? assignedRaw : -1;
    return {
      itemId: SEC.sanitizePlainText(it?.itemId || `msi-${Date.now()}-${idx}`, 48),
      recipeId: SEC.sanitizePlainText(it?.recipeId || "", 60),
      slotType,
      done: Boolean(it?.done),
      assignedDay,
      reason: SEC.sanitizePlainText(it?.reason || "", 60)
    };
  }

  function _buildInitialMealSetFromWeekly(weekMeals) {
    const wm = isValidWeekMeals(weekMeals) ? weekMeals : buildDefaultSeasonWeekMeals();
    const items = [];
    let seq = 1;
    wm.forEach((d, dIdx) => {
      const din = d?.dinner;
      if (!din || din.quickMode) return;
      ["main", "side", "soup"].forEach((sk) => {
        if (din[sk]) {
          items.push({
            itemId: `msi-init-${seq++}`,
            recipeId: String(din[sk]),
            slotType: sk,
            done: false,
            assignedDay: dIdx,
            reason: ""
          });
        }
      });
    });
    const cMain = items.filter((x) => x.slotType === "main").length || 3;
    const cSide = items.filter((x) => x.slotType === "side").length || 2;
    const cSoup = items.filter((x) => x.slotType === "soup").length || 1;
    return {
      id: "mset-current",
      title: "今回の買い出しセット",
      updatedAt: todayYmd(),
      effortLevel: "normal",
      budgetMode: "budget",
      counts: { main: Math.min(7, cMain), side: Math.min(7, cSide), soup: Math.min(7, cSoup) },
      items
    };
  }

  function _syncMealSetToWeeklyMenu(items) {
    const week = Array.from({ length: 7 }, () => ({
      breakfast: { ...createEmptySeasonMeal(), quickMode: "skip", isLeftover: false },
      lunch: { ...createEmptySeasonMeal(), quickMode: "skip", isLeftover: false },
      dinner: { ...createEmptySeasonMeal(), quickMode: "eatout", isLeftover: false }
    }));

    const placeIntoDay = (dIdx, slotType, recipeId) => {
      const din = week[dIdx].dinner;
      din.quickMode = "";
      if (!din[slotType]) {
        din[slotType] = recipeId;
      } else if (din.extras.length < 6) {
        din.extras.push(recipeId);
      }
    };

    const validItems = (items || []).filter((x) => x && x.recipeId);
    // 1) 任意で曜日が貼られているメニューを先に配置
    validItems.filter((x) => x.assignedDay >= 0 && x.assignedDay <= 6).forEach((it) => {
      placeIntoDay(it.assignedDay, it.slotType, it.recipeId);
    });
    // 2) 曜日未設定（フリー消化）のメニューを空き枠へ順番に格納（買物・下ごしらえ合算の完全一致用）
    validItems.filter((x) => x.assignedDay < 0 || x.assignedDay > 6).forEach((it) => {
      let targetDay = week.findIndex((d) => !d.dinner[it.slotType]);
      if (targetDay < 0) targetDay = 0;
      placeIntoDay(targetDay, it.slotType, it.recipeId);
    });

    const draft = loadDraftStore();
    draft.season_weekly_menu = week;
    return week;
  }

  function getCurrentMealSet(fallbackWeekMeals) {
    const draft = loadDraftStore();
    const raw = draft.v4_current_meal_set;
    if (raw && typeof raw === "object" && Array.isArray(raw.items)) {
      return {
        id: SEC.sanitizePlainText(raw.id || "mset-current", 48),
        title: SEC.sanitizePlainText(raw.title || "今回の買い出しセット", 70),
        updatedAt: SEC.sanitizePlainText(raw.updatedAt || todayYmd(), 24),
        effortLevel: ["busy", "normal", "relaxed"].includes(raw.effortLevel) ? raw.effortLevel : "normal",
        budgetMode: ["budget", "treat"].includes(raw.budgetMode) ? raw.budgetMode : "budget",
        counts: {
          main: Math.max(0, Math.min(10, Number(raw.counts?.main ?? 3))),
          side: Math.max(0, Math.min(10, Number(raw.counts?.side ?? 2))),
          soup: Math.max(0, Math.min(10, Number(raw.counts?.soup ?? 1)))
        },
        items: raw.items.slice(0, 30).map(_sanitizeSetItem).filter((x) => x.recipeId)
      };
    }
    const initSet = _buildInitialMealSetFromWeekly(fallbackWeekMeals || draft.season_weekly_menu);
    draft.v4_current_meal_set = initSet;
    saveDraftStoreNow();
    return initSet;
  }

  function saveCurrentMealSet(payload) {
    const prev = getCurrentMealSet();
    const items = Array.isArray(payload?.items)
      ? payload.items.slice(0, 30).map(_sanitizeSetItem).filter((x) => x.recipeId)
      : prev.items;
    const next = {
      id: SEC.sanitizePlainText(payload?.id || prev.id || "mset-current", 48),
      title: SEC.sanitizePlainText(payload?.title || prev.title || "今回の買い出しセット", 70),
      updatedAt: todayYmd(),
      effortLevel: ["busy", "normal", "relaxed"].includes(payload?.effortLevel) ? payload.effortLevel : prev.effortLevel,
      budgetMode: ["budget", "treat"].includes(payload?.budgetMode) ? payload.budgetMode : prev.budgetMode,
      counts: {
        main: Math.max(0, Math.min(10, Number(payload?.counts?.main ?? items.filter((x) => x.slotType === "main").length))),
        side: Math.max(0, Math.min(10, Number(payload?.counts?.side ?? items.filter((x) => x.slotType === "side").length))),
        soup: Math.max(0, Math.min(10, Number(payload?.counts?.soup ?? items.filter((x) => x.slotType === "soup").length)))
      },
      items
    };
    const draft = loadDraftStore();
    draft.v4_current_meal_set = next;
    _syncMealSetToWeeklyMenu(next.items);
    saveDraftStoreNow();
    recordUserSignal("v4_save_meal_set", { tab: "season", tag: `${next.effortLevel}_${next.budgetMode}` });
    return { ok: true, mealSet: next };
  }

  function toggleMealSetItemDone(itemId) {
    const cur = getCurrentMealSet();
    let hitRecId = "";
    let nowDone = false;
    const items = cur.items.map((it) => {
      if (it.itemId !== itemId) return it;
      nowDone = !it.done;
      hitRecId = it.recipeId;
      return { ...it, done: nowDone };
    });
    const res = saveCurrentMealSet({ ...cur, items });
    if (nowDone && hitRecId) {
      recordLocalPreferenceSignal(`rec:${hitRecId}`, 0.4);
    }
    return { ...res, done: nowDone, recipeId: hitRecId };
  }

  function assignMealSetItemDay(itemId, dayIdx) {
    const cur = getCurrentMealSet();
    const dNum = Number(dayIdx);
    const safeDay = Number.isInteger(dNum) && dNum >= 0 && dNum <= 6 ? dNum : -1;
    const items = cur.items.map((it) => (it.itemId === itemId ? { ...it, assignedDay: safeDay } : it));
    return saveCurrentMealSet({ ...cur, items });
  }

  function replaceMealSetItemRecipe(itemId, newRecipeId, reason = "") {
    const rid = SEC.sanitizePlainText(newRecipeId || "", 60);
    if (!rid) return { ok: false };
    const cur = getCurrentMealSet();
    const items = cur.items.map((it) =>
      it.itemId === itemId
        ? { ...it, recipeId: rid, done: false, reason: SEC.sanitizePlainText(reason || "入替", 60) }
        : it
    );
    return saveCurrentMealSet({ ...cur, items });
  }

  function removeMealSetItem(itemId) {
    const cur = getCurrentMealSet();
    const items = cur.items.filter((it) => it.itemId !== itemId);
    return saveCurrentMealSet({ ...cur, items });
  }

  // --- 道① 3ステップ一時保存（自動＆手動・途中再開・前回値記憶） ---
  function getMealBuilderDraft() {
    const draft = loadDraftStore();
    const raw = draft.v4_builder_draft && typeof draft.v4_builder_draft === "object" ? draft.v4_builder_draft : {};
    return {
      active: Boolean(raw.active),
      savedAt: SEC.sanitizePlainText(raw.savedAt || "", 24),
      step: [1, 2, 3].includes(Number(raw.step)) ? Number(raw.step) : 1,
      counts: {
        main: Math.max(0, Math.min(8, Number(raw.counts?.main ?? 3))),
        side: Math.max(0, Math.min(8, Number(raw.counts?.side ?? 2))),
        soup: Math.max(0, Math.min(8, Number(raw.counts?.soup ?? 1)))
      },
      effortLevel: ["busy", "normal", "relaxed"].includes(raw.effortLevel) ? raw.effortLevel : "normal",
      budgetMode: ["budget", "treat"].includes(raw.budgetMode) ? raw.budgetMode : "budget",
      proteins: Array.isArray(raw.proteins) ? raw.proteins.slice(0, 8).map((x) => SEC.sanitizePlainText(x, 20)).filter(Boolean) : ["鶏", "豚"],
      seasonalIngs: Array.isArray(raw.seasonalIngs) ? raw.seasonalIngs.slice(0, 8).map((x) => SEC.sanitizePlainText(x, 24)).filter(Boolean) : [],
      keepRecipeIds: Array.isArray(raw.keepRecipeIds) ? raw.keepRecipeIds.slice(0, 10).map((x) => SEC.sanitizePlainText(x, 60)).filter(Boolean) : [],
      deckTier: ["easy", "normal", "hard"].includes(raw.deckTier) ? raw.deckTier : "easy",
      restDays: Array.isArray(raw.restDays) ? raw.restDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).slice(0, 6) : [5, 6],
      axisKey: SEC.sanitizePlainText(raw.axisKey || "", 32),
      partnerKey: SEC.sanitizePlainText(raw.partnerKey || "", 32),
      autoPairCombo: raw.autoPairCombo !== false,
      useStaples: raw.useStaples !== false,
      proposalItems: Array.isArray(raw.proposalItems) ? raw.proposalItems.slice(0, 30).map(_sanitizeSetItem).filter((x) => x.recipeId) : []
    };
  }

  function saveMealBuilderDraft(patch = {}) {
    const prev = getMealBuilderDraft();
    const next = {
      ...prev,
      ...patch,
      counts: {
        main: Math.max(0, Math.min(8, Number(patch?.counts?.main ?? prev.counts.main))),
        side: Math.max(0, Math.min(8, Number(patch?.counts?.side ?? prev.counts.side))),
        soup: Math.max(0, Math.min(8, Number(patch?.counts?.soup ?? prev.counts.soup)))
      },
      effortLevel: ["busy", "normal", "relaxed"].includes(patch?.effortLevel) ? patch.effortLevel : prev.effortLevel,
      budgetMode: ["budget", "treat"].includes(patch?.budgetMode) ? patch.budgetMode : prev.budgetMode,
      proteins: Array.isArray(patch?.proteins) ? patch.proteins.slice(0, 8).map((x) => SEC.sanitizePlainText(x, 20)).filter(Boolean) : prev.proteins,
      seasonalIngs: Array.isArray(patch?.seasonalIngs) ? patch.seasonalIngs.slice(0, 8).map((x) => SEC.sanitizePlainText(x, 24)).filter(Boolean) : prev.seasonalIngs,
      keepRecipeIds: Array.isArray(patch?.keepRecipeIds) ? patch.keepRecipeIds.slice(0, 10).map((x) => SEC.sanitizePlainText(x, 60)).filter(Boolean) : prev.keepRecipeIds,
      deckTier: ["easy", "normal", "hard"].includes(patch?.deckTier) ? patch.deckTier : prev.deckTier,
      restDays: Array.isArray(patch?.restDays) ? patch.restDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).slice(0, 6) : prev.restDays,
      axisKey: patch?.axisKey !== undefined ? SEC.sanitizePlainText(patch.axisKey || "", 32) : prev.axisKey,
      partnerKey: patch?.partnerKey !== undefined ? SEC.sanitizePlainText(patch.partnerKey || "", 32) : prev.partnerKey,
      autoPairCombo: patch?.autoPairCombo !== undefined ? Boolean(patch.autoPairCombo) : prev.autoPairCombo,
      useStaples: patch?.useStaples !== undefined ? Boolean(patch.useStaples) : prev.useStaples,
      proposalItems: Array.isArray(patch?.proposalItems) ? patch.proposalItems.slice(0, 30).map(_sanitizeSetItem).filter((x) => x.recipeId) : prev.proposalItems,
      active: patch?.active !== undefined ? Boolean(patch.active) : true,
      savedAt: _nowJstHm()
    };
    const draft = loadDraftStore();
    draft.v4_builder_draft = next;
    saveDraftStoreNow();
    return { ok: true, draft: next };
  }

  function clearMealBuilderDraft(keepPrefs = true) {
    const prev = getMealBuilderDraft();
    const draft = loadDraftStore();
    draft.v4_builder_draft = keepPrefs
      ? {
          ...prev,
          active: false,
          step: 1,
          keepRecipeIds: [],
          proposalItems: [],
          savedAt: ""
        }
      : null;
    saveDraftStoreNow();
    return { ok: true };
  }

  // --- 気になるキープ箱（旬のもの・レシピ図鑑・来週へ送る共通） ---
  function getKeepBox() {
    const draft = loadDraftStore();
    const list = Array.isArray(draft.v4_keep_box) ? draft.v4_keep_box : [];
    return list.slice(0, 40).map((k, idx) => ({
      id: SEC.sanitizePlainText(k?.id || `keep-${idx}`, 48),
      kind: ["ingredient", "recipe", "next_week"].includes(k?.kind) ? k.kind : "recipe",
      targetId: SEC.sanitizePlainText(k?.targetId || "", 60),
      name: SEC.sanitizePlainText(k?.name || "", 70),
      img: SEC.sanitizeUrl(k?.img || ""),
      note: SEC.sanitizePlainText(k?.note || "", 80),
      addedAt: SEC.sanitizePlainText(k?.addedAt || todayYmd(), 20)
    })).filter((k) => k.targetId && k.name);
  }

  function toggleKeepItem(payload) {
    const kind = ["ingredient", "recipe", "next_week"].includes(payload?.kind) ? payload.kind : "recipe";
    const targetId = SEC.sanitizePlainText(payload?.targetId || "", 60);
    const name = SEC.sanitizePlainText(payload?.name || "", 70);
    if (!targetId || !name) return { ok: false, kept: false, items: getKeepBox() };

    const cur = getKeepBox();
    const existingIdx = cur.findIndex((x) => x.targetId === targetId && (x.kind === kind || (kind !== "ingredient" && x.kind !== "ingredient")));
    let kept = false;
    if (existingIdx >= 0) {
      cur.splice(existingIdx, 1);
    } else {
      cur.unshift({
        id: `keep-${Date.now()}`,
        kind,
        targetId,
        name,
        img: SEC.sanitizeUrl(payload?.img || ""),
        note: SEC.sanitizePlainText(payload?.note || "", 80),
        addedAt: todayYmd()
      });
      kept = true;
    }
    const draft = loadDraftStore();
    draft.v4_keep_box = cur.slice(0, 40);
    saveDraftStoreNow();
    recordUserSignal("v4_keep_toggle", { tab: "season", targetId, tag: `${kind}_${kept ? "on" : "off"}` });
    return { ok: true, kept, items: draft.v4_keep_box };
  }

  function sendRecipeToNextWeek(recipe, note = "下準備に余裕がある来週へ") {
    if (!recipe || !recipe.id) return { ok: false };
    const cur = getKeepBox().filter((x) => !(x.targetId === recipe.id && x.kind !== "ingredient"));
    cur.unshift({
      id: `keep-nw-${Date.now()}`,
      kind: "next_week",
      targetId: SEC.sanitizePlainText(recipe.id, 60),
      name: SEC.sanitizePlainText(recipe.title || "レシピ", 70),
      img: SEC.sanitizeUrl(recipe.img || ""),
      note: SEC.sanitizePlainText(note, 80),
      addedAt: todayYmd()
    });
    const draft = loadDraftStore();
    draft.v4_keep_box = cur.slice(0, 40);
    saveDraftStoreNow();
    recordUserSignal("v4_send_next_week", { tab: "season", targetId: recipe.id });
    return { ok: true, items: draft.v4_keep_box };
  }

  // --- 道② わが家のいい買い物リスト（評価・反省メモ・後から編集改良・1タップ再利用） ---
  function _sanitizeGoodList(g, idx) {
    const items = Array.isArray(g?.items) ? g.items.slice(0, 30).map(_sanitizeSetItem).filter((x) => x.recipeId) : [];
    return {
      id: SEC.sanitizePlainText(g?.id || `glist-${Date.now()}-${idx}`, 48),
      title: SEC.sanitizePlainText(g?.title || "わが家のいい買い物リスト", 70),
      author: SEC.sanitizePlainText(g?.author || _currentProfile?.display_name || "わが家", 40),
      area: SEC.sanitizePlainText(g?.area || _currentProfile?.public_area || "", 30),
      rating: Math.max(1, Math.min(5, Number(g?.rating || 5))),
      reflectionMemo: SEC.sanitizePlainText(g?.reflectionMemo || "", 240),
      effortLevel: ["busy", "normal", "relaxed"].includes(g?.effortLevel) ? g.effortLevel : "normal",
      budgetMode: ["budget", "treat"].includes(g?.budgetMode) ? g.budgetMode : "budget",
      counts: {
        main: Math.max(0, Math.min(10, Number(g?.counts?.main ?? items.filter((x) => x.slotType === "main").length))),
        side: Math.max(0, Math.min(10, Number(g?.counts?.side ?? items.filter((x) => x.slotType === "side").length))),
        soup: Math.max(0, Math.min(10, Number(g?.counts?.soup ?? items.filter((x) => x.slotType === "soup").length)))
      },
      tags: Array.isArray(g?.tags) ? g.tags.slice(0, 6).map((t) => SEC.sanitizePlainText(t, 20)).filter(Boolean) : [],
      usedCount: Math.max(0, Number(g?.usedCount || 1)),
      isPublic: Boolean(g?.isPublic),
      updatedAt: SEC.sanitizePlainText(g?.updatedAt || todayYmd(), 20),
      items
    };
  }

  function getMyGoodLists() {
    const draft = loadDraftStore();
    const list = Array.isArray(draft.v4_my_good_lists) ? draft.v4_my_good_lists : [];
    return list.slice(0, 40).map(_sanitizeGoodList);
  }

  function saveMyGoodList(payload) {
    const list = getMyGoodLists();
    const targetId = payload?.id ? SEC.sanitizePlainText(payload.id, 48) : "";
    const idx = targetId ? list.findIndex((x) => x.id === targetId) : -1;
    const clean = _sanitizeGoodList(
      {
        ...(idx >= 0 ? list[idx] : {}),
        ...payload,
        id: idx >= 0 ? list[idx].id : `glist-${Date.now()}`,
        updatedAt: todayYmd()
      },
      0
    );
    if (!clean.items.length) {
      return { ok: false, error: "保存するメニューが1品以上必要です" };
    }
    if (idx >= 0) list[idx] = clean;
    else list.unshift(clean);

    const draft = loadDraftStore();
    draft.v4_my_good_lists = list.slice(0, 40);
    saveDraftStoreNow();
    recordUserSignal("v4_save_good_list", { tab: "season", targetId: clean.id });
    return { ok: true, goodList: clean, list: draft.v4_my_good_lists };
  }

  function deleteMyGoodList(listId) {
    const draft = loadDraftStore();
    draft.v4_my_good_lists = getMyGoodLists().filter((x) => x.id !== listId);
    saveDraftStoreNow();
    return { ok: true, list: draft.v4_my_good_lists };
  }

  // --- 道③ みんなのいい買い物リスト（共有パック閲覧・公開・再利用カウント） ---
  function getPublicGoodLists() {
    const draft = loadDraftStore();
    const stored = Array.isArray(draft.v4_public_good_lists) ? draft.v4_public_good_lists : null;
    const base = stored && stored.length ? stored : PUBLIC_GOOD_LISTS_SEED.map((x) => ({ ...x }));
    return base.slice(0, 50).map(_sanitizeGoodList);
  }

  function publishGoodListToPublic(listId) {
    const myLists = getMyGoodLists();
    const hit = myLists.find((x) => x.id === listId);
    if (!hit) return { ok: false, error: "対象の買い物リストが見つかりません" };

    hit.isPublic = true;
    const pubList = getPublicGoodLists();
    const pubId = `pub-${hit.id}`;
    const pubEntry = _sanitizeGoodList(
      {
        ...hit,
        id: pubId,
        author: _currentProfile?.display_name || "あなた",
        area: _currentProfile?.public_area || "関西",
        isPublic: true,
        updatedAt: todayYmd()
      },
      0
    );
    const pIdx = pubList.findIndex((x) => x.id === pubId);
    if (pIdx >= 0) pubList[pIdx] = pubEntry;
    else pubList.unshift(pubEntry);

    const draft = loadDraftStore();
    draft.v4_my_good_lists = myLists;
    draft.v4_public_good_lists = pubList;
    saveDraftStoreNow();
    recordUserSignal("v4_publish_good_list", { tab: "season", targetId: pubId });
    return { ok: true, published: pubEntry };
  }

  function markPublicGoodListUsed(listId) {
    const pubList = getPublicGoodLists().map((x) =>
      x.id === listId ? { ...x, usedCount: Number(x.usedCount || 0) + 1 } : x
    );
    const draft = loadDraftStore();
    draft.v4_public_good_lists = pubList;
    saveDraftStoreNow();
    recordUserSignal("v4_use_public_good_list", { tab: "season", targetId: listId });
    return { ok: true };
  }


  function getRecipePostDraft() {
    const draft = loadDraftStore();
    return draft.v41_recipe_post_draft && typeof draft.v41_recipe_post_draft === "object"
      ? draft.v41_recipe_post_draft
      : null;
  }

  function saveRecipePostDraft(payload) {
    const draft = loadDraftStore();
    draft.v41_recipe_post_draft = payload && typeof payload === "object"
      ? { ...payload, savedAt: _nowJstHm() }
      : null;
    saveDraftStoreNow();
    return { ok: true, draft: draft.v41_recipe_post_draft };
  }

  function clearRecipePostDraft() {
    const draft = loadDraftStore();
    draft.v41_recipe_post_draft = null;
    saveDraftStoreNow();
    return { ok: true };
  }


  // =========================================================
  // Step A-0：enLAB → マルシェ販売予定ティザーEC投影 ＆ 初回ロットML推計 ＆ AI大検証バンドル出力
  // =========================================================
  function estimateInitialLotSize(wantCount, signalBoost = 0) {
    // ベイズ事前分布（初回マルシェ小ロット中央値24個）＋「🔔ほしい！」実需要からの廃棄リスク5%未満推奨レンジ算出（¥0決定論ML）
    const w = Math.max(0, Number(wantCount || 0));
    const sb = Math.max(0, Number(signalBoost || 0));
    const expected = Math.round(24 + w * 2.4 + Math.min(12, sb * 0.8));
    const safeMin = Math.max(15, Math.round((expected * 0.85) / 5) * 5);
    const safeMax = Math.max(safeMin + 5, Math.round((expected * 1.12) / 5) * 5);
    const packHint = safeMax <= 35 ? "小ロット50枚袋で余り最小" : "100枚ロット発注で単価圧縮◎";
    return { safeMin, safeMax, expected, packHint };
  }

  function projectRoomToPublicTeaserProduct(rm, wantCountsMap, wantSet) {
    // TEAM_ONLY（cost原価・protoAB配合・whyList・agreement・非公開messages）は一切読み取らず物理遮断
    const ib = rm.imageBoard || {};
    const mb = rm.menuBoard || {};
    const ps = rm.publicShare || {};
    const visAlbum = (ib.album || []).filter((a) => a && a.visible !== false && a.url);
    const visMenu = (mb.items || []).filter((it) => it && it.visible !== false && it.name);
    const visCards = (ib.cards || []).filter((c) => c && c.visible !== false && (c.title || c.body));
    const visLogs = ps.showThoughtLogs ? (ps.thoughtLogs || []).filter((lg) => lg && lg.visible) : [];

    const checks = Array.isArray(rm.checks) ? rm.checks : [];
    const doneChecks = checks.filter((c) => c && c.done).length;
    const allChecks = checks.length || 7;
    const protoCount = Array.isArray(rm.protoAB) ? rm.protoAB.length : 0;

    // 販売予定参考価格は公開お品書き（menuBoard）の最小有料品目のみ使用（TEAM_ONLYのcost.priceYenは漏洩防止のため不使用）
    const paidMenu = visMenu.filter((it) => Number(it.priceYen || 0) > 0);
    const refPriceYen = paidMenu.length ? Math.min(...paidMenu.map((it) => Number(it.priceYen))) : 0;

    const prodId = `prod-${rm.id}`;
    const baseWants = Number(wantCountsMap?.[prodId] || 0);
    const lotEst = estimateInitialLotSize(baseWants, protoCount + doneChecks);
    const sq = rm.stealthQc || {};
    const drCnt = ["pack3cm", "materialLoss", "processEffort", "partnerEquip"].reduce((s, k) => s + (Array.isArray(sq.drawers4?.[k]) ? sq.drawers4[k].length : 0), 0);
    const shCnt = Array.isArray(sq.pitfallShields) ? sq.pitfallShields.length : 0;
    const cObj = rm.cost || {};
    const isHealthyMargin = Number(cObj.priceYen || 0) > (Number(cObj.materialYen || 0) + Number(cObj.packageYen || 0) + Number(cObj.processYen || 0));
    const rdScore = Math.min(100, (ib.catchcopy || ib.intro ? 14 : 0) + (sq.conceptCore?.whenWho || (rm.boardNotes || []).length ? 12 : 0) + (sq.shiftAngle ? 12 : 0) + Math.min(14, drCnt * 5) + Math.min(16, protoCount * 8) + Math.round((doneChecks / allChecks) * 20) + Math.min(12, shCnt * 3) + (isHealthyMargin ? 10 : 0));
    const primeHeatScore = rdScore + Math.min(40, baseWants * 3);
    const isPrimeBoosted = rdScore >= 55 || (doneChecks >= allChecks && protoCount >= 1);

    return {
      id: prodId,
      roomId: rm.id,
      threadId: rm.threadId || "",
      title: SEC.sanitizePlainText(ib.displayTitle || rm.title || "開発中クラフト商品", 80),
      genre: SEC.sanitizePlainText(rm.genre || "加工食品", 30),
      catchcopy: SEC.sanitizePlainText(ib.catchcopy || "", 90),
      intro: SEC.sanitizePlainText(ib.intro || "", 300),
      targetDate: SEC.sanitizePlainText(rm.targetDate || "", 16),
      stepIdx: Number(rm.stepIdx || 0),
      stepShort: SEC.sanitizePlainText(rm.stepShort || "開発中", 16),
      progressPct: Number(rm.progressPct || 15),
      coverUrl: visAlbum[0]?.url || "",
      albumCount: visAlbum.length,
      menuStyle: mb.style || "kraft",
      menuItems: visMenu.slice(0, 4).map((it) => ({
        name: it.name,
        spec: it.spec || "",
        priceYen: Number(it.priceYen || 0),
        tag: it.tag || ""
      })),
      storyCards: visCards.slice(0, 3).map((c) => ({ kind: c.kind, title: c.title, body: c.body })),
      thoughtLogs: visLogs.slice(0, 2).map((lg) => ({ area: lg.area, title: lg.title, body: lg.body })),
      proofBadges: {
        protoCount,
        doneChecks,
        allChecks,
        legalCleared: doneChecks >= allChecks
      },
      refPriceYen,
      wantCount: baseWants,
      isWanted: wantSet.has(prodId),
      lotEstimate: lotEst,
      rdScore,
      primeHeatScore,
      isPrimeBoosted,
      makerArea: _currentProfile?.public_area || "関西・北河内",
      makerName: _currentProfile?.display_name || "EN•joyつくり手ラボ",
      seoSlug: `enlab-${rm.id}`
    };
  }

  async function getMarcheCatalogData() {
    const [seasonData, enlabSnap] = await Promise.all([getSeasonData(), getEnlabData()]);
    const draft = loadDraftStore();
    const allRooms = Array.isArray(enlabSnap?.allRooms) ? enlabSnap.allRooms : [];

    const wantIds = Array.isArray(draft.marche_want_ids) ? draft.marche_want_ids : [];
    const wantSet = new Set(wantIds);
    const wantCounts = draft.marche_want_counts && typeof draft.marche_want_counts === "object" ? draft.marche_want_counts : {};

    // enLABで外見え公開ONにされた商品群をPUBLIC安全投影
    const teaserProducts = allRooms
      .filter((rm) => rm.publicPreview === true)
      .map((rm) => projectRoomToPublicTeaserProduct(rm, wantCounts, wantSet));

    // R2側に公開予定カタログ（dailyFeed.teaser_products）があれば重複なく合流
    const r2Teasers = Array.isArray(_memStaticResult?.data?.dailyFeed?.teaser_products)
      ? _memStaticResult.data.dailyFeed.teaser_products
      : [];
    const seenIds = new Set(teaserProducts.map((p) => p.id));
    r2Teasers.forEach((rp, idx) => {
      const pid = SEC.sanitizePlainText(rp?.id || `r2-prod-${idx}`, 48);
      if (seenIds.has(pid)) return;
      seenIds.add(pid);
      const wCnt = Number(rp?.wantCount || 0) + Number(wantCounts[pid] || 0);
      teaserProducts.push({
        id: pid,
        roomId: "",
        threadId: "",
        title: SEC.sanitizePlainText(rp?.title || "販売予定クラフト", 80),
        genre: SEC.sanitizePlainText(rp?.genre || "加工食品", 30),
        catchcopy: SEC.sanitizePlainText(rp?.catchcopy || "", 90),
        intro: SEC.sanitizePlainText(rp?.intro || "", 300),
        targetDate: SEC.sanitizePlainText(rp?.targetDate || "", 16),
        stepIdx: Number(rp?.stepIdx ?? 3),
        stepShort: SEC.sanitizePlainText(rp?.stepShort || "巣立ち準備", 16),
        progressPct: Number(rp?.progressPct ?? 85),
        coverUrl: SEC.sanitizeUrl(rp?.coverUrl || ""),
        albumCount: Number(rp?.albumCount || 0),
        menuStyle: "kraft",
        menuItems: Array.isArray(rp?.menuItems) ? rp.menuItems.slice(0, 4) : [],
        storyCards: [],
        thoughtLogs: [],
        proofBadges: { protoCount: Number(rp?.protoCount || 2), doneChecks: 7, allChecks: 7, legalCleared: true },
        refPriceYen: Number(rp?.refPriceYen || 0),
        wantCount: wCnt,
        isWanted: wantSet.has(pid),
        lotEstimate: estimateInitialLotSize(wCnt, 5),
        makerArea: SEC.sanitizePlainText(rp?.makerArea || "関西", 30),
        makerName: SEC.sanitizePlainText(rp?.makerName || "つくり手", 40),
        seoSlug: SEC.sanitizePlainText(rp?.seoSlug || pid, 60)
      });
    });

    // 食の知恵袋（旬・レシピ）の反応シグナルとのクロス関連タグ抽出（¥0タグ一致ML）
    const recentRecipeSignals = (draft.ai_behavior_signals || [])
      .filter((s) => s.tab === "season" && s.tag)
      .map((s) => s.tag);
    teaserProducts.forEach((tp) => {
      tp.recipeSynergyHit = recentRecipeSignals.some((tg) => tg && (tp.title.includes(tg) || tp.genre.includes(tg)));
    });

    teaserProducts.sort((a, b) => Number(b.primeHeatScore || b.rdScore || 0) - Number(a.primeHeatScore || a.rdScore || 0));
    const primeSpotlight = teaserProducts.filter((p) => p.isPrimeBoosted !== false).slice(0, 3);
    return {
      marcheEvents: seasonData.marcheEvents || [],
      teaserProducts,
      primeSpotlight,
      totalDevelopingCount: allRooms.length,
      milestone: {
        targetUsers: 500,
        targetProducts: 10,
        readyProducts: teaserProducts.length,
        developingRooms: allRooms.length,
        productPct: Math.min(100, Math.round((teaserProducts.length / 10) * 100))
      }
    };
  }

  function toggleProductWant(productId) {
    const pid = SEC.sanitizePlainText(productId || "", 60);
    if (!pid) return { ok: false, wanted: false, wantCount: 0 };
    const draft = loadDraftStore();
    if (!Array.isArray(draft.marche_want_ids)) draft.marche_want_ids = [];
    if (!draft.marche_want_counts || typeof draft.marche_want_counts !== "object") draft.marche_want_counts = {};

    const exists = draft.marche_want_ids.includes(pid);
    if (exists) {
      draft.marche_want_ids = draft.marche_want_ids.filter((x) => x !== pid);
      draft.marche_want_counts[pid] = Math.max(0, Number(draft.marche_want_counts[pid] || 1) - 1);
    } else {
      draft.marche_want_ids.push(pid);
      draft.marche_want_counts[pid] = Number(draft.marche_want_counts[pid] || 0) + 1;
    }
    saveDraftStoreNow();
    recordUserSignal("marche_want_toggle", {
      tab: "marche",
      targetId: pid,
      tag: exists ? "unwant" : "want",
      payload: { wantCount: draft.marche_want_counts[pid] }
    });
    return { ok: true, wanted: !exists, wantCount: draft.marche_want_counts[pid] };
  }

  function exportAiVerificationBundle() {
    // LOCAL_ONLY（家族メンバー生データ・身長体重・個別名）は物理遮断し、匿名制約タグへ抽象化して出力
    const draft = loadDraftStore();
    const fp = loadLocalFamilyProfile();
    const hs = getHouseholdSettings();
    const curSet = getCurrentMealSet();
    const keepBox = getKeepBox();
    const myGoodLists = getMyGoodLists();
    const driSrc = _liveR2DriStandards || SEASON_DRI_STANDARDS;
    const hasGrowthMember = (fp.members || []).some((m) => driSrc[m.ageGroup]?.isGrowth);

    const sortedWeights = Object.entries(fp.localPrefWeights || {})
      .sort((a, b) => Math.abs(Number(b[1])) - Math.abs(Number(a[1])))
      .slice(0, 25);

    const threads = (draft.enlab_threads || []).map(normalizeChatThread);
    const allRooms = flattenAllDevRooms(threads);
    // TEAM_ONLYの具体値を完全に削ぎ落とした匿名メタ構造（dev_meta_patterns相当）のみ抽出
    const anonymizedDevMeta = allRooms.map((rm) => ({
      roomHash: `rm_${String(rm.id).slice(-6)}`,
      genre: rm.genre,
      stepIdx: rm.stepIdx,
      progressPct: rm.progressPct,
      publicPreview: Boolean(rm.publicPreview),
      hasTargetDate: Boolean(rm.targetDate),
      boardCounts: {
        notes: (rm.boardNotes || []).length,
        protos: (rm.protoAB || []).length,
        whys: (rm.whyList || []).length,
        voices: (rm.voiceCounts || []).length,
        doneLegalChecks: (rm.checks || []).filter((c) => c.done).length,
        menuItems: (rm.menuBoard?.items || []).length,
        biteQuestsAnswered: (rm.biteQuests || []).length
      }
    }));

    const bundle = {
      schemaVersion: "enjoy_ai_verify_v1",
      exportedAt: new Date().toISOString(),
      privacyGuarantee: "LOCAL_ONLY_ABSTRACTED_AND_TEAM_ONLY_STRIPPED",
      publicProfile: {
        diagType: _currentProfile?.diag_type || "未設定",
        publicArea: _currentProfile?.public_area || "関西・北河内",
        userMode: draft.user_mode || "maker"
      },
      abstractedMealConstraints: {
        servings: fp.servings,
        cookStyle: fp.cookStyle,
        tastePref: draft.season_my_taste_pref || hs.tastePref || "normal",
        routinePreset: hs.routinePreset,
        hasGrowthNutritionFocus: hasGrowthMember,
        memberCountTier: (fp.members || []).length === 0 ? "unset" : (fp.members || []).length === 1 ? "single" : "family",
        allergenCount: (fp.allergens || []).length + (fp.ngIngredients || []).length,
        strictExcludeTokens: [...(fp.allergens || []), ...(fp.ngIngredients || [])].slice(0, 10),
        learnedPreferenceVector: Object.fromEntries(sortedWeights)
      },
      pantryStockCategories: {
        available: (hs.pantryItems || []).filter((p) => p.status !== "out").map((p) => p.category),
        lowOrOut: (hs.pantryItems || []).filter((p) => p.status !== "ok").map((p) => `${p.category}:${p.status}`),
        weeklyStaples: (hs.weeklyStapleItems || []).filter((s) => s.enabled).map((s) => s.name),
        favoriteRecipeIds: hs.favoriteRecipeIds || []
      },
      mealHubState: {
        currentSetEffort: curSet.effortLevel,
        currentSetBudget: curSet.budgetMode,
        currentSetRecipeIds: (curSet.items || []).map((i) => `${i.slotType}:${i.recipeId}${i.done ? "(done)" : ""}`),
        keepBoxItems: keepBox.map((k) => `${k.kind}:${k.name}`),
        savedGoodListsCount: myGoodLists.length
      },
      enlabMetaPatterns: anonymizedDevMeta,
      pollVotesHistory: draft.poll_votes || {},
      behaviorSignals: (draft.ai_behavior_signals || []).slice(0, 200)
    };
    return JSON.stringify(bundle, null, 2);
  }


  // =========================================================
  // Phase C：Cloud Edge Function `ai-gateway` ＆ 器①②・クレジット同期基盤
  // =========================================================
  let _cachedAiCredit = null;
  let _cachedCloudMemoryNotes = null;
  let _signalFlushTimer = null;
  let _signalFlushing = false;

  const AI_FORBIDDEN_KEY_RE = /^(materialyen|packageyen|processyen|priceyen|costyen|agreementtext|secret_pride|legal_name|phone|address|protoab|whylist|dmvieweruserids)$/i;

  function scrubPayloadForCloudAi(val, depth = 0) {
    if (depth > 5 || val === null || val === undefined) return "";
    if (typeof val === "string") {
      return val
        .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL_MASKED]")
        .replace(/(?:0\d{1,4}-\d{1,4}-\d{3,4}|0[789]0\d{8}|0\d{9})/g, "[TEL_MASKED]")
        .replace(/〒?\s?\d{3}-\d{4}/g, "[ZIP_MASKED]")
        .slice(0, 1200);
    }
    if (typeof val === "number" || typeof val === "boolean") return val;
    if (Array.isArray(val)) return val.slice(0, 15).map((x) => scrubPayloadForCloudAi(x, depth + 1));
    if (typeof val === "object") {
      const clean = {};
      Object.entries(val).forEach(([k, v]) => {
        if (AI_FORBIDDEN_KEY_RE.test(k)) return;
        clean[k] = scrubPayloadForCloudAi(v, depth + 1);
      });
      return clean;
    }
    return "";
  }

  async function resolveLiveSupabaseAuth() {
    const sbUrl = String(
      CFG?.SUPABASE_URL || CFG?.SUPABASE?.URL || "https://ybsawtzshbzehziyzqiy.supabase.co"
    ).replace(/\/+$/, "");
    const anonKey = String(
      CFG?.SUPABASE_ANON_KEY || CFG?.PUBLISHABLE_KEY || CFG?.SUPABASE_KEY || CFG?.SUPABASE?.ANON_KEY || "sb_publishable_oLC5mxGNBoUKt4ueiPdgoA_oO2Wh5xf"
    ).trim();

    let accessToken = "";
    let userId = _sessionUser?.id || "";

    try {
      const internalClient = getSupabase();
      if (internalClient?.auth?.getSession) {
        const { data } = await internalClient.auth.getSession();
        if (data?.session?.access_token) {
          accessToken = data.session.access_token;
          userId = data.session.user?.id || userId;
        }
      }
    } catch {
      /* fallback to localStorage */
    }

    if (!accessToken) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || "";
          if (/^sb-.*-auth-token$/.test(k)) {
            const parsed = JSON.parse(localStorage.getItem(k) || "{}");
            const tok = parsed?.access_token || parsed?.currentSession?.access_token || "";
            const uid = parsed?.user?.id || parsed?.currentSession?.user?.id || "";
            if (tok) {
              accessToken = tok;
              userId = uid || userId;
              break;
            }
          }
        }
      } catch {
        /* ignore */
      }
    }

    return { sbUrl, anonKey, accessToken, userId, isAuthenticated: Boolean(accessToken && userId) };
  }

  async function getAiCreditStatus(forceRefresh = false) {
    if (_cachedAiCredit && !forceRefresh) return _cachedAiCredit;
    const auth = await resolveLiveSupabaseAuth();
    const defaultFree = {
      authenticated: auth.isAuthenticated,
      planTier: "free",
      dailyLimitPt: 5,
      monthlyLimitPt: 30,
      dailyRemainingPt: 5,
      monthlyRemainingPt: 30,
      bonusRemainingPt: 0
    };
    if (!auth.isAuthenticated || !auth.sbUrl || !auth.anonKey) {
      _cachedAiCredit = defaultFree;
      return defaultFree;
    }

    try {
      const resp = await fetch(
        `${auth.sbUrl}/rest/v1/user_ai_credits?select=plan_tier,daily_limit_pt,monthly_limit_pt,daily_used_pt,monthly_used_pt,bonus_charged_pt,last_daily_reset_ymd,last_monthly_reset_ym&limit=1`,
        {
          method: "GET",
          headers: {
            apikey: auth.anonKey,
            Authorization: `Bearer ${auth.accessToken}`
          }
        }
      );
      if (resp.ok) {
        const rows = await resp.json();
        if (Array.isArray(rows) && rows.length > 0) {
          const r = rows[0];
          const tYmd = todayYmd();
          const tYm = tYmd.slice(0, 7);
          const dUsed = r.last_daily_reset_ymd === tYmd ? Number(r.daily_used_pt || 0) : 0;
          const mUsed = r.last_monthly_reset_ym === tYm ? Number(r.monthly_used_pt || 0) : 0;
          const dLim = Number(r.daily_limit_pt ?? 5);
          const mLim = Number(r.monthly_limit_pt ?? 30);
          _cachedAiCredit = {
            authenticated: true,
            planTier: r.plan_tier || "free",
            dailyLimitPt: dLim,
            monthlyLimitPt: mLim,
            dailyRemainingPt: Math.max(0, dLim - dUsed),
            monthlyLimitPtRaw: mLim,
            monthlyRemainingPt: Math.max(0, mLim - mUsed),
            bonusRemainingPt: Number(r.bonus_charged_pt || 0)
          };
          return _cachedAiCredit;
        }
      }
    } catch {
      /* fallback */
    }
    _cachedAiCredit = defaultFree;
    return defaultFree;
  }

  async function flushBehaviorSignalsToCloud(forceImmediate = false) {
    if (_signalFlushing) return { ok: false, synced: 0, reason: "busy" };
    const auth = await resolveLiveSupabaseAuth();
    if (!auth.isAuthenticated || !auth.sbUrl || !auth.anonKey) {
      return { ok: false, synced: 0, reason: "unauthenticated" };
    }

    const draft = loadDraftStore();
    const sigs = Array.isArray(draft.ai_behavior_signals) ? draft.ai_behavior_signals : [];
    const unsynced = sigs.filter((s) => s && !s._cloudSynced).slice(0, 25);
    if (!unsynced.length) return { ok: true, synced: 0 };

    const allowedTabs = new Set(["home", "community", "enlab", "season", "marche", "common"]);
    const rows = unsynced.map((s) => {
      const tabRaw = String(s.tab || "common").toLowerCase();
      return {
        user_id: auth.userId,
        event_type: SEC.sanitizePlainText(s.type || "signal", 60) || "signal",
        tab_id: allowedTabs.has(tabRaw) ? tabRaw : "common",
        target_id: SEC.sanitizePlainText(s.targetId || "", 80),
        payload: scrubPayloadForCloudAi({
          tag: s.tag || "",
          at: s.at || "",
          ...(s.payload && typeof s.payload === "object" ? s.payload : {})
        })
      };
    });

    _signalFlushing = true;
    try {
      const resp = await fetch(`${auth.sbUrl}/rest/v1/ai_behavior_signals`, {
        method: "POST",
        headers: {
          apikey: auth.anonKey,
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify(rows)
      });
      if (resp.ok) {
        unsynced.forEach((s) => { s._cloudSynced = true; });
        saveDraftStoreNow();
        return { ok: true, synced: rows.length };
      }
      return { ok: false, synced: 0, status: resp.status };
    } catch {
      return { ok: false, synced: 0, reason: "network" };
    } finally {
      _signalFlushing = false;
    }
  }

  function scheduleCloudSignalFlush() {
    if (_signalFlushTimer) clearTimeout(_signalFlushTimer);
    _signalFlushTimer = setTimeout(() => {
      flushBehaviorSignalsToCloud(false);
    }, 3500);
  }

  async function getUserMemoryNotesSnapshot() {
    const fp = loadLocalFamilyProfile();
    const draft = loadDraftStore();
    const localEntries = Object.entries(fp.localPrefWeights || {})
      .filter(([, v]) => Math.abs(Number(v)) >= 0.15)
      .sort((a, b) => Math.abs(Number(b[1])) - Math.abs(Number(a[1])))
      .slice(0, 12)
      .map(([k, v]) => ({
        key: k,
        label: k.replace(/^rec:/, "レシピ "),
        weight: Number(Number(v).toFixed(2)),
        source: "local"
      }));

    const auth = await resolveLiveSupabaseAuth();
    let cloudNotes = Array.isArray(draft.ai_enchan_notes) ? draft.ai_enchan_notes : [];
    let enchanMessage = draft.ai_enchan_last_msg || "";
    let exploreTip = draft.ai_enchan_explore_tip || "";

    if (auth.isAuthenticated && !_cachedCloudMemoryNotes) {
      try {
        const resp = await fetch(
          `${auth.sbUrl}/rest/v1/user_ai_profile?select=memory_notes&limit=1`,
          {
            headers: {
              apikey: auth.anonKey,
              Authorization: `Bearer ${auth.accessToken}`
            }
          }
        );
        if (resp.ok) {
          const rows = await resp.json();
          if (Array.isArray(rows) && rows[0]?.memory_notes && Array.isArray(rows[0].memory_notes)) {
            _cachedCloudMemoryNotes = rows[0].memory_notes;
            cloudNotes = _cachedCloudMemoryNotes;
          }
        }
      } catch {
        /* ignore */
      }
    } else if (_cachedCloudMemoryNotes) {
      cloudNotes = _cachedCloudMemoryNotes;
    }

    return {
      authenticated: auth.isAuthenticated,
      enchanMessage,
      exploreTip,
      cloudTags: cloudNotes,
      localWeights: localEntries,
      unsyncedSignalsCount: (draft.ai_behavior_signals || []).filter((s) => s && !s._cloudSynced).length,
      totalSignalsCount: (draft.ai_behavior_signals || []).length
    };
  }

  async function removeUserMemoryTag(targetKey) {
    const key = String(targetKey || "");
    if (!key) return false;
    const fp = loadLocalFamilyProfile();
    if (fp.localPrefWeights && key in fp.localPrefWeights) {
      delete fp.localPrefWeights[key];
      try {
        localStorage.setItem(CFG.PREF_KEYS.SEASON_LOCAL_PROFILE || "enjoy_season_local_profile_v27", JSON.stringify(fp));
      } catch {
        /* ignore */
      }
    }
    const draft = loadDraftStore();
    if (Array.isArray(draft.ai_enchan_notes)) {
      draft.ai_enchan_notes = draft.ai_enchan_notes.filter((t) => String(t) !== key);
      saveDraftStoreNow();
    }
    if (Array.isArray(_cachedCloudMemoryNotes)) {
      _cachedCloudMemoryNotes = _cachedCloudMemoryNotes.filter((t) => String(t) !== key);
    }
    const auth = await resolveLiveSupabaseAuth();
    if (auth.isAuthenticated) {
      try {
        await fetch(`${auth.sbUrl}/rest/v1/user_ai_profile?on_conflict=user_id`, {
          method: "POST",
          headers: {
            apikey: auth.anonKey,
            Authorization: `Bearer ${auth.accessToken}`,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates,return=minimal"
          },
          body: JSON.stringify({
            user_id: auth.userId,
            memory_notes: _cachedCloudMemoryNotes || draft.ai_enchan_notes || []
          })
        });
      } catch {
        /* ignore */
      }
    }
    return true;
  }

  async function callAiGateway(taskType, rawPayload = {}) {
    const auth = await resolveLiveSupabaseAuth();
    if (!auth.isAuthenticated) {
      return {
        ok: false,
        errorCode: "AUTH_REQUIRED",
        message: "AIパートナー機能（無料枠 毎日5pt）を使うには、右上『☰ メニュー ＞ ログイン』からサインインしてください🔑"
      };
    }

    const safePayload = scrubPayloadForCloudAi(rawPayload);
    try {
      const resp = await fetch(`${auth.sbUrl}/functions/v1/ai-gateway`, {
        method: "POST",
        headers: {
          apikey: auth.anonKey,
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ taskType, payload: safePayload })
      });

      const resJson = await resp.json().catch(() => ({}));
      if (resJson?.credit) {
        const c = resJson.credit;
        _cachedAiCredit = {
          authenticated: true,
          planTier: c.plan_tier || "free",
          dailyLimitPt: _cachedAiCredit?.dailyLimitPt || 5,
          monthlyLimitPt: _cachedAiCredit?.monthlyLimitPt || 30,
          dailyRemainingPt: Number(c.daily_remaining_pt ?? 0),
          monthlyRemainingPt: Number(c.monthly_remaining_pt ?? 0),
          bonusRemainingPt: Number(c.bonus_remaining_pt ?? 0)
        };
        window.dispatchEvent(new CustomEvent("enjoy:aicredit", { detail: _cachedAiCredit }));
      }

      if (!resp.ok || !resJson?.ok) {
        return {
          ok: false,
          errorCode: resJson?.errorCode || `HTTP_${resp.status}`,
          message: resJson?.message || "AIの呼び出しに失敗しました。しばらくしてからお試しください。",
          credit: _cachedAiCredit
        };
      }

      // memory_refresh 成功時はクラウド user_ai_profile とローカル控えの両方を更新
      if (taskType === "memory_refresh" && resJson.data) {
        const tags = Array.isArray(resJson.data.focusTags)
          ? resJson.data.focusTags.map((t) => SEC.sanitizePlainText(t, 32)).filter(Boolean)
          : [];
        const draft = loadDraftStore();
        draft.ai_enchan_notes = tags;
        draft.ai_enchan_last_msg = SEC.sanitizePlainText(resJson.data.enchanNote || "", 160);
        draft.ai_enchan_explore_tip = SEC.sanitizePlainText(resJson.data.exploreSuggestion || "", 160);
        saveDraftStoreNow();
        _cachedCloudMemoryNotes = tags;

        try {
          await fetch(`${auth.sbUrl}/rest/v1/user_ai_profile?on_conflict=user_id`, {
            method: "POST",
            headers: {
              apikey: auth.anonKey,
              Authorization: `Bearer ${auth.accessToken}`,
              "Content-Type": "application/json",
              Prefer: "resolution=merge-duplicates,return=minimal"
            },
            body: JSON.stringify({
              user_id: auth.userId,
              memory_notes: tags
            })
          });
        } catch {
          /* ignore */
        }
      }

      recordUserSignal("ai_gateway_used", {
        tab: "common",
        targetId: taskType,
        tag: resJson.modelId || ""
      });

      return {
        ok: true,
        data: resJson.data || {},
        modelId: resJson.modelId || "",
        costPt: resJson.costPt || 1,
        credit: _cachedAiCredit
      };
    } catch {
      return {
        ok: false,
        errorCode: "NETWORK_ERROR",
        message: "ネットワーク接続を確認してから再度お試しください。"
      };
    }
  }

  function getV4MealHubSnapshot(weekMeals) {
    return {
      currentMealSet: getCurrentMealSet(weekMeals),
      builderDraft: getMealBuilderDraft(),
      keepBox: getKeepBox(),
      myGoodLists: getMyGoodLists(),
      publicGoodLists: getPublicGoodLists()
    };
  }

  function isOnboardingDone() {
    if (ENV.isDemoMode()) {
      try { return sessionStorage.getItem("enjoy_demo_onboard_v1") === "1"; } catch { return false; }
    }
    return Boolean(loadDraftStore().onboarding_done);
  }

  function setOnboardingDone(flag = true) {
    if (ENV.isDemoMode()) {
      try {
        if (flag) sessionStorage.setItem("enjoy_demo_onboard_v1", "1");
        else sessionStorage.removeItem("enjoy_demo_onboard_v1");
      } catch { /* ignore */ }
      return Boolean(flag);
    }
    const draft = loadDraftStore();
    draft.onboarding_done = Boolean(flag);
    saveDraftStoreNow();
    return draft.onboarding_done;
  }

  // =========================================================
  // v5.0 CRAFT STATUS (A:名刺メタル進化 × B:8幾何学紋章 × C:RATE＆伸びる2層6軸レーダー)
  // =========================================================
  function getCraftStatusSnapshot() {
    try {
    if (ENV.isDemoMode()) {
      const dmHome = window.ENJOY_DEMO_DB?.getHomeData ? window.ENJOY_DEMO_DB.getHomeData() : null;
      const ml = window.ENJOY_DEMO_DB?.getMealDeckLicense ? window.ENJOY_DEMO_DB.getMealDeckLicense() : {};
      const rl = window.ENJOY_DEMO_DB?.getEnlabRdLicense ? window.ENJOY_DEMO_DB.getEnlabRdLicense() : {};
      const en = window.ENJOY_DEMO_DB?.getEnlabData ? window.ENJOY_DEMO_DB.getEnlabData() : { allRooms: [] };
      const rooms = Array.isArray(en?.allRooms) ? en.allRooms : [];
      const stamps = Number(dmHome?.event?.stamp?.totalCount || 5);

      const axes = [
        { key: "season", label: "旬活", prev: 34, val: Math.min(100, 56 + stamps * 4) },
        { key: "chain",  label: "完食", prev: 28, val: Math.min(100, 52 + Number(ml.totalRescuedItems || 8) * 4) },
        { key: "speed",  label: "時短", prev: 30, val: Math.min(100, 48 + Math.round(Number(ml.totalSavedMin || 24) * 1.3)) },
        { key: "idea",   label: "発想", prev: 26, val: Math.min(100, 54 + rooms.length * 10) },
        { key: "profit", label: "採算", prev: 24, val: Math.min(100, 50 + Math.round(Number(rl.bestScore || 58) * 0.6)) },
        { key: "trust",  label: "品質", prev: 25, val: Math.min(100, 46 + Math.round(Number(rl.bestScore || 58) * 0.65)) }
      ];
      return _finalizeCraftStatus(axes, Number(ml.totalDecksBuilt || 4), Number(rl.masteredRooms || 1));
    }

    const draft = loadDraftStore();
    const ml = getMealDeckLicense();
    const rl = getEnlabRdLicense();
    const hs = getHouseholdSettings();
    const curSet = draft.v4_current_meal_set || { items: [] };
    const setCnt = Array.isArray(curSet.items) ? curSet.items.length : 0;
    const favCnt = Array.isArray(hs?.favoriteRecipeIds) ? hs.favoriteRecipeIds.length : 0;
    const pantryCnt = Array.isArray(hs?.pantrySeasonings) ? hs.pantrySeasonings.filter((x) => x.stock !== "out").length : 0;
    const keepCnt = Array.isArray(draft.v4_keep_box) ? draft.v4_keep_box.length : 0;
    const stampsCnt = Array.isArray(draft.daily_stamps) ? draft.daily_stamps.length : 0;

    const threads = (draft.enlab_threads || []).map(normalizeChatThread);
    const allRooms = flattenAllDevRooms(threads);
    let conceptCnt = 0;
    let pricedCnt = 0;
    let black3Cnt = 0;
    let protoCnt = 0;
    let legalDone = 0;
    allRooms.forEach((rm) => {
      const sq = rm.stealthQc || {};
      if ((sq.conceptCore?.whenWho && sq.conceptCore?.pain) || sq.shiftAngle || (rm.boardNotes || []).length) conceptCnt += 1;
      const c = rm.cost || {};
      const tot = Number(c.materialYen || 0) + Number(c.packageYen || 0) + Number(c.processYen || 0);
      const sell = Number(c.priceYen || 0);
      if (sell > 0 && sell > tot) pricedCnt += 1;
      if (sell > 0 && Math.round(sell * 0.65) > tot) black3Cnt += 1;
      protoCnt += Array.isArray(rm.protoAB) ? rm.protoAB.length : 0;
      legalDone += Object.values(rm.legalChecks || {}).filter(Boolean).length;
    });

    const basePrev = [24, 22, 22, 20, 20, 20];
    const axes = [
      { key: "season", label: "旬活", prev: basePrev[0], val: Math.min(100, 26 + stampsCnt * 7 + keepCnt * 6 + favCnt * 5) },
      { key: "chain",  label: "完食", prev: basePrev[1], val: Math.min(100, 24 + setCnt * 6 + ml.totalRescuedItems * 5) },
      { key: "speed",  label: "時短", prev: basePrev[2], val: Math.min(100, 24 + Math.min(40, pantryCnt * 4) + Math.round(ml.totalSavedMin * 1.2)) },
      { key: "idea",   label: "発想", prev: basePrev[3], val: Math.min(100, 22 + allRooms.length * 14 + conceptCnt * 16) },
      { key: "profit", label: "採算", prev: basePrev[4], val: Math.min(100, 20 + pricedCnt * 22 + black3Cnt * 26) },
      { key: "trust",  label: "品質", prev: basePrev[5], val: Math.min(100, 20 + legalDone * 7 + protoCnt * 14) }
    ];
    return _finalizeCraftStatus(axes, ml.totalDecksBuilt, rl.masteredRooms);
    } catch (_e) {
      return _finalizeCraftStatus([
        { key: 'season', label: '旬活', prev: 25, val: 40 },
        { key: 'chain', label: '完食', prev: 25, val: 40 },
        { key: 'speed', label: '時短', prev: 25, val: 40 },
        { key: 'idea', label: '発想', prev: 25, val: 40 },
        { key: 'profit', label: '採算', prev: 25, val: 40 },
        { key: 'trust', label: '品質', prev: 25, val: 40 }
      ], 0, 0);
    }
  }

  function _finalizeCraftStatus(axes, decksBuilt, masteredRooms) {
    const sumVal = axes.reduce((s, a) => s + a.val, 0);
    const sumPrev = axes.reduce((s, a) => s + a.prev, 0);
    const rate = 820 + Math.round(sumVal * 1.45) + decksBuilt * 14 + masteredRooms * 35;
    const prevRate = 820 + Math.round(sumPrev * 1.45);
    const delta = Math.max(0, rate - prevRate);

    let tierKey = "standard";
    let tierCode = "RANK I";
    let tierName = "STANDARD";
    let nextPct = Math.min(99, Math.round(((rate - 820) / (1100 - 820)) * 100));
    if (rate >= 1480) {
      tierKey = "master"; tierCode = "RANK IV"; tierName = "MASTER"; nextPct = 100;
    } else if (rate >= 1260) {
      tierKey = "titanium"; tierCode = "RANK III"; tierName = "TITANIUM";
      nextPct = Math.min(99, Math.round(((rate - 1260) / (1480 - 1260)) * 100));
    } else if (rate >= 1100) {
      tierKey = "bronze"; tierCode = "RANK II"; tierName = "BRONZE";
      nextPct = Math.min(99, Math.round(((rate - 1100) / (1260 - 1100)) * 100));
    }

    const byKey = Object.fromEntries(axes.map((a) => [a.key, a.val]));
    const crests = [
      { id: "c_chain",  icon: "refresh", label: "完食連", lit: byKey.chain >= 42,  tab: "season", nav: { tab: "season", mainSubTab: "recipe", recipeSubMode: "weekly" } },
      { id: "c_speed",  icon: "knife",   label: "時短術", lit: byKey.speed >= 45,  tab: "season", nav: { tab: "season", mainSubTab: "recipe", recipeSubMode: "weekly", v4CurrentPane: "prep" } },
      { id: "c_season", icon: "leaf",    label: "旬制覇", lit: byKey.season >= 45, tab: "season", nav: { tab: "season", mainSubTab: "seasonal" } },
      { id: "c_pantry", icon: "star",    label: "定番棚", lit: byKey.speed >= 36,  tab: "season", nav: { tab: "season", mainSubTab: "recipe", recipeSubMode: "list" } },
      { id: "c_idea",   icon: "compass", label: "発想芯", lit: byKey.idea >= 40,   tab: "enlab",  nav: { tab: "enlab", subTab: "rooms", enterStudio: true } },
      { id: "c_3cm",    icon: "box",     label: "3cm採算", lit: byKey.profit >= 42, tab: "enlab",  nav: { tab: "enlab", subTab: "rooms", enterStudio: true } },
      { id: "c_proto",  icon: "lab",     label: "試作証", lit: byKey.trust >= 38,  tab: "enlab",  nav: { tab: "enlab", subTab: "rooms", enterStudio: true } },
      { id: "c_shield", icon: "shield",  label: "品質盾", lit: byKey.trust >= 58,  tab: "enlab",  nav: { tab: "enlab", subTab: "rooms", enterStudio: true } }
    ];

    const sparkWave = [
      prevRate,
      Math.round(prevRate + delta * 0.25),
      Math.round(prevRate + delta * 0.48),
      Math.round(prevRate + delta * 0.72),
      rate
    ];

    return { rate, delta, tierKey, tierCode, tierName, nextPct, axes, crests, sparkWave };
  }

  function getMealDeckLicense() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getMealDeckLicense) {
      return window.ENJOY_DEMO_DB.getMealDeckLicense();
    }
    const lic = loadDraftStore().meal_deck_license || {};
    return {
      unlockedTier: ["easy", "normal", "hard"].includes(lic.unlockedTier) ? lic.unlockedTier : "easy",
      unlockedAll: Boolean(lic.unlockedAll),
      clearedEasy: Boolean(lic.clearedEasy),
      clearedNormal: Boolean(lic.clearedNormal),
      clearedHard: Boolean(lic.clearedHard),
      bestScore: Math.max(0, Number(lic.bestScore || 0)),
      bestNutRank: SEC.sanitizePlainText(lic.bestNutRank || "-", 4),
      totalDecksBuilt: Math.max(0, Number(lic.totalDecksBuilt || 0)),
      totalSavedMin: Math.max(0, Number(lic.totalSavedMin || 0)),
      totalRescuedItems: Math.max(0, Number(lic.totalRescuedItems || 0)),
      updatedAt: SEC.sanitizePlainText(lic.updatedAt || "", 20)
    };
  }

  function recordMealDeckClear(payload = {}) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.recordMealDeckClear) {
      return window.ENJOY_DEMO_DB.recordMealDeckClear(payload);
    }
    const draft = loadDraftStore();
    const cur = getMealDeckLicense();
    const tier = ["easy", "normal", "hard"].includes(payload.tier) ? payload.tier : "easy";
    const score = Math.max(0, Math.min(100, Math.round(Number(payload.score || 0))));
    const isCleared = Boolean(payload.isCleared);
    const isMaster = Boolean(payload.isMaster);

    let newlyUnlockedTier = "";
    let newlyMastered = false;

    if (tier === "easy" && isCleared) {
      cur.clearedEasy = true;
      if (cur.unlockedTier === "easy") {
        cur.unlockedTier = "normal";
        newlyUnlockedTier = "normal";
      }
    } else if (tier === "normal" && isCleared) {
      cur.clearedEasy = true;
      cur.clearedNormal = true;
      if (cur.unlockedTier !== "hard") {
        cur.unlockedTier = "hard";
        newlyUnlockedTier = "hard";
      }
    } else if (tier === "hard" && isCleared) {
      cur.clearedEasy = true;
      cur.clearedNormal = true;
      cur.clearedHard = true;
      cur.unlockedTier = "hard";
      if (isMaster && !cur.unlockedAll) {
        cur.unlockedAll = true;
        newlyMastered = true;
      }
    }

    if (score >= cur.bestScore) {
      cur.bestScore = score;
      if (payload.nutRank) cur.bestNutRank = SEC.sanitizePlainText(payload.nutRank, 4);
    }
    cur.totalDecksBuilt += 1;
    cur.totalSavedMin += Math.max(0, Number(payload.savedMin || 0));
    cur.totalRescuedItems += Math.max(0, Number(payload.rescuedCount || 0));
    cur.updatedAt = todayYmd();

    draft.meal_deck_license = cur;
    saveDraftStoreNow();
    recordUserSignal("v47_meal_deck_clear", {
      tab: "season",
      tag: `${tier}_${cur.bestNutRank}`,
      payload: { score, cleared: isCleared, master: isMaster }
    });
    return { ok: true, license: cur, newlyUnlockedTier, newlyMastered };
  }

  function getEnlabRdLicense() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getEnlabRdLicense) {
      return window.ENJOY_DEMO_DB.getEnlabRdLicense();
    }
    const lic = loadDraftStore().enlab_rd_license || {};
    return {
      unlockedTier: ["easy", "normal", "hard"].includes(lic.unlockedTier) ? lic.unlockedTier : "easy",
      unlockedAll: Boolean(lic.unlockedAll),
      clearedEasy: Boolean(lic.clearedEasy),
      clearedNormal: Boolean(lic.clearedNormal),
      clearedHard: Boolean(lic.clearedHard),
      bestScore: Math.max(0, Number(lic.bestScore || 0)),
      masteredRooms: Math.max(0, Number(lic.masteredRooms || 0)),
      updatedAt: SEC.sanitizePlainText(lic.updatedAt || "", 20)
    };
  }

  function recordEnlabRdProgress(scoreNum) {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.recordEnlabRdProgress) {
      return window.ENJOY_DEMO_DB.recordEnlabRdProgress(scoreNum);
    }
    const sc = Math.max(0, Math.min(100, Math.round(Number(scoreNum || 0))));
    const draft = loadDraftStore();
    const cur = getEnlabRdLicense();
    let newlyUnlocked = "";
    if (sc >= 16 && !cur.clearedEasy) {
      cur.clearedEasy = true;
      if (cur.unlockedTier === "easy") { cur.unlockedTier = "normal"; newlyUnlocked = "normal"; }
    }
    if (sc >= 45 && !cur.clearedNormal) {
      cur.clearedEasy = true; cur.clearedNormal = true;
      if (cur.unlockedTier !== "hard") { cur.unlockedTier = "hard"; newlyUnlocked = "hard"; }
    }
    if (sc >= 75 && !cur.unlockedAll) {
      cur.clearedEasy = true; cur.clearedNormal = true; cur.clearedHard = true;
      cur.unlockedTier = "hard"; cur.unlockedAll = true;
      cur.masteredRooms += 1;
      newlyUnlocked = "master";
    }
    if (sc > cur.bestScore) cur.bestScore = sc;
    cur.updatedAt = todayYmd();
    draft.enlab_rd_license = cur;
    saveDraftStoreNow();
    return { ok: true, license: cur, newlyUnlocked };
  }

  // =========================================================
  // v4.8b Phase 1 収益カタログ一元管理（ID管理・1タップ差替対応・PR明記必須）
  // =========================================================
  const AFFILIATE_CATALOG = Object.freeze({
    pack_3cm_bag: {
      id: "pack_3cm_bag",
      target: "maker",
      badge: "3cm送料対策",
      title: "窓付き防湿クラフト平袋＋乾燥剤セット（小ロット50〜100枚）",
      benefit: "厚さ3cmポスト投函（送料約210円）に収まり、焼き菓子やドライ野菜の湿気・割れを防ぐ鉄板資材",
      url: "https://search.rakuten.co.jp/search/mall/%E7%AA%93%E4%BB%98%E3%81%8D+%E3%82%AF%E3%83%A9%E3%83%95%E3%83%88+%E3%82%B9%E3%82%BF%E3%83%B3%E3%83%89%E8%A2%8B+%E9%98%B2%E6%B9%BF/"
    },
    pack_sealer: {
      id: "pack_sealer",
      target: "maker",
      badge: "密封・賞味期限",
      title: "卓上インパルスシーラー（熱圧着密封機）",
      benefit: "脱酸素剤・防湿袋を1秒でプロ密封。マルシェ出品時の衛生信頼度と日持ちが一気に向上",
      url: "https://search.rakuten.co.jp/search/mall/%E5%8D%93%E4%B8%8A+%E3%82%A4%E3%83%B3%E3%83%91%E3%83%AB%E3%82%B9%E3%82%B7%E3%83%BC%E3%83%A9%E3%83%BC/"
    },
    marche_square: {
      id: "marche_square",
      target: "maker",
      badge: "マルシェ必須",
      title: "スマホでタッチ決済導入（初期費用・月額固定費 ¥0）",
      benefit: "マルシェ現場の『現金持ってない…』による機会損失をゼロに。使った分だけの手数料でリスクなし",
      url: "https://squareup.com/jp/ja"
    },
    label_waterproof: {
      id: "label_waterproof",
      target: "maker",
      badge: "小ロット印刷",
      title: "耐水・食品表示ラベル＆オリジナルシール（小ロット対応）",
      benefit: "冷蔵の結露やオイルでも剥がれず、50個テスト販売でも一気に手土産グレードへ昇格",
      url: "https://search.rakuten.co.jp/search/mall/%E8%80%90%E6%B0%B4+%E3%83%A9%E3%83%99%E3%83%AB%E3%82%B7%E3%83%BC%E3%83%AB+%E3%82%AF%E3%83%A9%E3%83%95%E3%83%88/"
    },
    tax_cloud: {
      id: "tax_cloud",
      target: "maker",
      badge: "開業・帳簿",
      title: "個人マルシェ・小規模販売のスマホ確定申告ソフト",
      benefit: "資材レシート撮影だけで経費整理が完了。本業と並行でも確定申告で徹夜しない定番インフラ",
      url: "https://www.freee.co.jp/kakuteishinkoku/"
    },
    furusato_rescue_box: {
      id: "furusato_rescue_box",
      target: "home",
      badge: "旬の産直・訳あり",
      title: "旬の訳あり・規格外野菜＆果物お得ボックス（産直・ふるさと納税）",
      benefit: "サイズ不揃いや風キズだけで味は一級品！EN•joyの献立デッキと組み合わせれば5kg箱もムダなく完食",
      url: "https://search.rakuten.co.jp/search/mall/%E8%A8%B3%E3%81%82%E3%82%8A+%E6%97%AC+%E9%87%8E%E8%8F%9C+%E6%9E%9C%E7%89%A9+%E3%81%B5%E3%82%8B%E3%81%95%E3%81%A8%E7%B4%8D%E7%A8%8E/"
    }
  });

  function getAffiliateCatalog(filterTarget = "") {
    const all = Object.values(AFFILIATE_CATALOG);
    return filterTarget ? all.filter((x) => x.target === filterTarget) : all;
  }

  function recordAffiliateClick(itemId, placement = "common") {
    const cleanId = SEC.sanitizePlainText(itemId || "", 48);
    const cleanPl = SEC.sanitizePlainText(placement || "common", 32);
    if (!cleanId) return { ok: false };
    if (!ENV.isDemoMode()) {
      const draft = loadDraftStore();
      if (!draft.aff_click_stats || typeof draft.aff_click_stats !== "object") draft.aff_click_stats = {};
      const key = `${cleanPl}::${cleanId}`;
      draft.aff_click_stats[key] = Number(draft.aff_click_stats[key] || 0) + 1;
      saveDraftStoreNow();
    }
    recordUserSignal("aff_catalog_click", { tab: cleanPl, targetId: cleanId, tag: "pr_out" });
    return { ok: true };
  }

  window.ENJOY_STORE = Object.freeze({
    getCraftStatusSnapshot,
    voteCommunityPoll,
    getAffiliateCatalog,
    recordAffiliateClick,
    isOnboardingDone,
    setOnboardingDone,
    getMealDeckLicense,
    recordMealDeckClear,
    getEnlabRdLicense,
    recordEnlabRdProgress,
    getSeasonData,
    getCurrentMealSet,
    saveCurrentMealSet,
    toggleMealSetItemDone,
    assignMealSetItemDay,
    replaceMealSetItemRecipe,
    removeMealSetItem,
    getMealBuilderDraft,
    saveMealBuilderDraft,
    clearMealBuilderDraft,
    getKeepBox,
    toggleKeepItem,
    sendRecipeToNextWeek,
    getMyGoodLists,
    saveMyGoodList,
    deleteMyGoodList,
    getPublicGoodLists,
    publishGoodListToPublic,
    markPublicGoodListUsed,
    getRecipePostDraft,
    saveRecipePostDraft,
    clearRecipePostDraft,
    getMarcheCatalogData,
    toggleProductWant,
    estimateInitialLotSize,
    exportAiVerificationBundle,
    callAiGateway,
    getAiCreditStatus,
    flushBehaviorSignalsToCloud,
    getUserMemoryNotesSnapshot,
    removeUserMemoryTag,
    getHouseholdSettings,
    saveHouseholdSettings,
    toggleFavoriteRecipe,
    buildPrPurchaseUrl,
    toggleSciencePin,
    recordScienceAction,
    voteSeasonPhoto,
    submitSeasonPhoto,
    submitUserRecipe,
    saveWeeklyMenu,
    saveShoppingList,
    submitPhotoRequest,
    submitDetectiveDraft,
    approveDetectiveDraft,
    submitRecipeReport,
    setMyTastePref,
    saveFamilyProfile,
    saveFridgeItems,
    shareWeeklyPlan,
    markSharedPlanImported,
    SEASON_NUTRITION_MASTER,
    calculateRecipeNutrition,
    inferFtaAxesFromRecipe,
    getEffectiveTasteMult,
    detectAllergensDetailed,
    enrichRecipeWithMaster,
    exportLocalSeasonBackup,
    importLocalSeasonBackup,
    SEASON_DRI_STANDARDS,
    computeAidLevel,
    computeMemberDri,
    computeFamilyServingPlan,
    recordLocalPreferenceSignal,
    init,
    isDemo: () => ENV.isDemoMode(),
    getSessionUser: () => _sessionUser,
    getProfile: () => _currentProfile,
    getUserMode: () => (ENV.isDemoMode() ? window.ENJOY_DEMO_DB.getUserMode() : loadDraftStore().user_mode),
    refreshSessionAndProfile,
    updateProfileSettings,
    sendMagicLink,
    signInWithGoogle,
    syncStaticData,
    getHomeData,
    voteDailyPoll,
    addFavPhotoFromFile,
    removeFavPhoto,
    markOtherActivityRead,
    saveDraft,
    deleteDraft,
    publishDraft,
    petEnchan,
    getEnchanState,
    updateEnchanAction,
    getNetworkStatus,
    saveComposerBackup,
    getComposerBackup,
    getCommunityData,
    postCommunityTweet,
    postCommunityBlog,
    postCommunityAffItem,
    toggleTweetReaction,
    addTweetComment,
    toggleMakerLike,
    recordUserSignal,
    getEnlabData,
    startDirectThread,
    sendThreadMessage,
    createDevRoomInThread,
    promoteRoomToGroup,
    updateDevRoom,
    addDevRoomAlbumPhoto,
    cloneRoomAsNextGen,
    toggleThreadMemberWatcher,
    getPreferences,
    setFontSize,
    setEnchanMode,
    getTabDots,
    clearTabDot,
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    getAffiliate50,
    saveAffiliate50,
    uploadSafeWebP,
    saveOfflineShopping: (data) => idbSet(IDB_STORES.OFFLINE, "shopping_list", data),
    getOfflineShopping: () => idbGet(IDB_STORES.OFFLINE, "shopping_list"),
    saveTempPickupPass,
    getTempPickupPass,
    purgeTempPickupPass,
    resetLocalCachesOnly,
    secureLogout
  });
})();

/* === [v5.4-DEMO-ASYNC-LIVE-BRIDGE] === */
(function () {
  "use strict";
  if (!window.ENJOY_ENV?.isDemoMode || !window.ENJOY_ENV.isDemoMode()) return;
  if (!window.ENJOY_STORE || window.__v54DemoAsyncReady) return;
  window.__v54DemoAsyncReady = true;

  const orig = window.ENJOY_STORE;
  let _sCache = null;
  let _eCache = null;
  let _mCache = null;

  async function ensureSeasonAsync() {
    if (!_sCache) {
      const resolved = await orig.getSeasonData();
      _sCache = JSON.parse(JSON.stringify(resolved || {}));
      if (_sCache?.v4MealHub?.currentMealSet?.items?.length > 3) {
        _sCache.v4MealHub.currentMealSet.items = _sCache.v4MealHub.currentMealSet.items.slice(0, 2);
      }
    }
    return _sCache;
  }

  async function ensureEnlabAsync() {
    if (!_eCache) {
      const resolved = await orig.getEnlabData();
      _eCache = JSON.parse(JSON.stringify(resolved || { threads: [], allRooms: [] }));
    }
    const rooms = [];
    (_eCache.threads || []).forEach((th) => {
      (th.devRooms || []).forEach((rm) => {
        if (!rm.threadId) rm.threadId = th.id;
        rooms.push(rm);
      });
    });
    if (rooms.length) _eCache.allRooms = rooms;
    return _eCache;
  }

  const overrides = {
    async getSeasonData() {
      return await ensureSeasonAsync();
    },
    saveCurrentMealSet(nextSet) {
      if (_sCache) {
        if (!_sCache.v4MealHub) _sCache.v4MealHub = {};
        _sCache.v4MealHub.currentMealSet = JSON.parse(JSON.stringify(nextSet || { title: "今週のカゴ", items: [] }));
      }
      return orig.saveCurrentMealSet ? orig.saveCurrentMealSet(nextSet) : nextSet;
    },
    toggleMealSetItemDone(itemId) {
      const items = _sCache?.v4MealHub?.currentMealSet?.items;
      if (Array.isArray(items)) {
        const hit = items.find((x) => x.itemId === itemId);
        if (hit) hit.done = !hit.done;
      }
      return orig.toggleMealSetItemDone ? orig.toggleMealSetItemDone(itemId) : true;
    },
    saveFamilyProfile(fp) {
      if (_sCache && fp) _sCache.familyProfile = { ...(_sCache.familyProfile || {}), ...fp };
      return orig.saveFamilyProfile ? orig.saveFamilyProfile(fp) : fp;
    },
    saveHouseholdSettings(hs) {
      if (_sCache && hs) _sCache.householdSettings = { ...(_sCache.householdSettings || {}), ...hs };
      return orig.saveHouseholdSettings ? orig.saveHouseholdSettings(hs) : hs;
    },
    async getEnlabData() {
      return await ensureEnlabAsync();
    },
    createSoloDevRoom(arg1, arg2) {
      const title = (typeof arg1 === "object" ? arg1?.title : arg1) || "新規試作プロジェクト";
      const genre = (typeof arg1 === "object" ? arg1?.genre : arg2) || "加工食品";
      if (_eCache) {
        if (!Array.isArray(_eCache.threads) || !_eCache.threads.length) {
          _eCache.threads = [{ id: "th-demo-solo", title: "マイ開発ノート", isSolo: true, members: ["自分"], messages: [], devRooms: [] }];
        }
        const th = _eCache.threads[0];
        if (!Array.isArray(th.devRooms)) th.devRooms = [];
        const newRm = {
          id: "rm-demo-" + Date.now(),
          threadId: th.id,
          title,
          genre,
          stepShort: "01 企画",
          targetDate: "2027-01-31",
          publicPreview: false,
          boardNotes: [],
          cost: { materialYen: 140, packageYen: 45, processYen: 55, priceYen: 580 },
          marketPos: { target: "", reason: "", competitors: "" },
          protoAB: [],
          whyList: [],
          legalChecks: {},
          todos: [],
          polls: [],
          imageBoard: { displayTitle: title, catchcopy: "", intro: "", cards: [] },
          menuBoard: { items: [] },
          stealthQc: { conceptCore: {}, drawers4: {}, pitfallShields: [] }
        };
        th.devRooms.unshift(newRm);
        _eCache.allRooms = [newRm, ...(_eCache.allRooms || [])];
        return { ok: true, threadId: th.id, roomId: newRm.id, thread: th, room: newRm };
      }
      return orig.createSoloDevRoom ? orig.createSoloDevRoom(arg1, arg2) : null;
    },
    updateDevRoom(threadId, roomId, patch) {
      if (_eCache && patch) {
        let target = null;
        (_eCache.threads || []).forEach((th) => {
          (th.devRooms || []).forEach((rm) => { if (rm.id === roomId) target = rm; });
        });
        if (!target && Array.isArray(_eCache.allRooms)) {
          target = _eCache.allRooms.find((r) => r.id === roomId);
        }
        if (target) {
          if (patch.stealthQc) {
            target.stealthQc = {
              ...(target.stealthQc || {}),
              ...patch.stealthQc,
              conceptCore: { ...(target.stealthQc?.conceptCore || {}), ...(patch.stealthQc.conceptCore || {}) },
              drawers4: { ...(target.stealthQc?.drawers4 || {}), ...(patch.stealthQc.drawers4 || {}) }
            };
          }
          if (patch.cost) target.cost = { ...(target.cost || {}), ...patch.cost };
          if (patch.marketPos) target.marketPos = { ...(target.marketPos || {}), ...patch.marketPos };
          if (patch.imageBoard) target.imageBoard = { ...(target.imageBoard || {}), ...patch.imageBoard };
          if (patch.legalChecks) target.legalChecks = { ...(target.legalChecks || {}), ...patch.legalChecks };
          if (typeof patch.publicPreview === "boolean") target.publicPreview = patch.publicPreview;
          if (patch.targetDate !== undefined) target.targetDate = patch.targetDate;
          if (patch.addNote) target.boardNotes = [...(target.boardNotes || []), { id: "n-" + Date.now(), ...patch.addNote }];
          if (patch.addTodo?.text) target.todos = [...(target.todos || []), { id: "td-" + Date.now(), text: patch.addTodo.text, done: false }];
          if (patch.addDecisionMemo) target.decisionMemos = [patch.addDecisionMemo, ...(target.decisionMemos || [])];
        }
      }
      return orig.updateDevRoom ? orig.updateDevRoom(threadId, roomId, patch) : true;
    },
    async getMarcheCatalogData() {
      if (!_mCache) {
        const raw = orig.getMarcheCatalogData ? await orig.getMarcheCatalogData() : { marcheEvents: [], teaserProducts: [], primeSpotlight: [] };
        _mCache = JSON.parse(JSON.stringify(raw || {}));
      }
      return _mCache;
    },
    toggleProductWant(prodId) {
      if (_mCache) {
        const flip = (arr) => (arr || []).forEach((p) => {
          if (p.id === prodId) {
            p.isWanted = !p.isWanted;
            p.wantCount = Math.max(0, Number(p.wantCount || 0) + (p.isWanted ? 1 : -1));
          }
        });
        flip(_mCache.teaserProducts);
        flip(_mCache.primeSpotlight);
        const hit = (_mCache.teaserProducts || []).find((p) => p.id === prodId);
        if (hit) return { wanted: hit.isWanted, count: hit.wantCount };
      }
      return orig.toggleProductWant ? orig.toggleProductWant(prodId) : { wanted: true };
    }
  };

  window.ENJOY_STORE = Object.freeze({ ...orig, ...overrides });
})();

/* === [v6.0-CLEAN-EMPTY-BASKET-DEFAULT] === */
(function () {
  "use strict";
  if (!window.ENJOY_STORE || window.__v65ScaleStoreReady) return;
  window.__v65ScaleStoreReady = true;

  const BSK_KEY = "enjoy_v6_shared_basket_v1";
  const DNA_KEY = "enjoy_v6_ai_prompt_dna_v1";
  const PIN_KEY = "enjoy_v6_talk_seed_pins_v1";
  const EXP_KEY = "enjoy_v6_market_experiments_v1";
  const QCP_KEY = "enjoy_v6_qc_pipelines_v1";

  const isDemo = () => Boolean(window.ENJOY_ENV?.isDemoMode?.());
  const prevStore = window.ENJOY_STORE;
  const _demoMem = Object.create(null);
  let _demoMemBasket = { id: "mset-current", title: "今週のカゴ", counts: { main: 0, side: 0, soup: 0 }, items: [] };
  let _r2RecIndexCache = null;
  let _r2DevSeedsCache = null;
  let _stressSeeded = false;
  let _stressCache = null;

  function parseStressParams() {
    if (!isDemo()) return null;
    try {
      const sp = new URLSearchParams(window.location.search || "");
      const n = parseInt(sp.get("stress") || "0", 10);
      if (!n || n <= 0) return null;
      return {
        recipes: Math.max(12, Math.min(150, n)),
        cart: Math.max(0, Math.min(10, parseInt(sp.get("cart") || "0", 10) || 0)),
        rooms: Math.max(6, Math.min(40, parseInt(sp.get("rooms") || String(Math.round(n * 0.4)), 10) || 20)),
        cards: Math.max(4, Math.min(20, parseInt(sp.get("cards") || "15", 10) || 15)),
        nodes: Math.max(5, Math.min(9, parseInt(sp.get("nodes") || "8", 10) || 8))
      };
    } catch (_e) {
      return null;
    }
  }

  function readIdbStaticJson(keyName) {
    return new Promise((resolve) => {
      if (window.location.protocol === "file:" || typeof indexedDB === "undefined") return resolve(null);
      try {
        const req = indexedDB.open("enjoy_cache_db", 1);
        req.onerror = () => resolve(null);
        req.onsuccess = () => {
          try {
            const db = req.result;
            if (!db.objectStoreNames.contains("static_json")) { db.close(); return resolve(null); }
            const tx = db.transaction("static_json", "readonly");
            const g = tx.objectStore("static_json").get(keyName);
            g.onsuccess = () => {
              const v = g.result?.data !== undefined ? g.result.data : g.result;
              db.close();
              resolve(v || null);
            };
            g.onerror = () => { db.close(); resolve(null); };
          } catch (_e2) { resolve(null); }
        };
      } catch (_e) { resolve(null); }
    });
  }

  async function loadR2RecipesIndexBundle() {
    if (_r2RecIndexCache) return _r2RecIndexCache;
    const raw = await readIdbStaticJson("recipes_index");
    if (raw && typeof raw === "object") {
      _r2RecIndexCache = {
        recipes: Array.isArray(raw) ? raw : (Array.isArray(raw.recipes) ? raw.recipes : []),
        publicGoodLists: Array.isArray(raw.publicGoodLists) ? raw.publicGoodLists : []
      };
      return _r2RecIndexCache;
    }
    return { recipes: [], publicGoodLists: [] };
  }

  async function loadR2DevBlueprintsBundle() {
    if (_r2DevSeedsCache) return _r2DevSeedsCache;
    const raw = await readIdbStaticJson("enjoy_dev_seeds");
    const arr = Array.isArray(raw) ? raw : (Array.isArray(raw?.blueprints) ? raw.blueprints : (Array.isArray(raw?.seeds) ? raw.seeds : []));
    _r2DevSeedsCache = arr.filter((x) => x && x.id && x.title).map((x, i) => ({
      id: String(x.id || `r2bp-${i}`),
      tag: String(x.tag || x.badge || "R2市況").slice(0, 8),
      title: String(x.title).slice(0, 44),
      genre: String(x.genre || "加工食品"),
      desc: String(x.desc || x.summary || "八訂・市況連動スタート設計図").slice(0, 52),
      cards: Array.isArray(x.cards) && x.cards.length >= 3 ? x.cards.slice(0, 6) : [
        { id: "c1", island: "A", text: String(x.targetPain || "週末マルシェで少量から味を試したい").slice(0, 50) },
        { id: "c2", island: "B", text: String(x.materialNote || "規格外・端材を無駄なく高付加価値化したい").slice(0, 50) },
        { id: "c3", island: "C", text: String(x.packNote || "3cm防湿平袋で送料210円リピート圏内へ入れる").slice(0, 50) }
      ],
      eco: {
        priceYen: Number(x.eco?.priceYen ?? x.priceYen ?? 580),
        rawMaterialYen: Number(x.eco?.rawMaterialYen ?? x.materialYen ?? 110),
        yieldPct: Number(x.eco?.yieldPct ?? 68),
        packageYen: Number(x.eco?.packageYen ?? 48),
        batchQty: Number(x.eco?.batchQty ?? 32),
        batchMinutes: Number(x.eco?.batchMinutes ?? 90),
        is3cm: x.eco?.is3cm !== false
      }
    }));
    return _r2DevSeedsCache;
  }

  function buildStressDataset(cfg) {
    if (_stressCache && _stressCache.key === JSON.stringify(cfg)) return _stressCache;
    const INGS = ["大根", "白菜", "玉ねぎ", "鶏もも肉", "豚肉", "小松菜", "にんじん", "豆腐", "油揚げ", "れんこん", "みかん", "きのこ"];
    const METHODS = ["焼き", "煮込み", "蒸し", "炒め", "和え", "スープ"];
    const FLAVORS = ["生姜醤油", "塩麹", "焦がし味噌", "柚子ぽん酢", "胡麻だし", "完熟トマト"];
    const recipes = [];

    for (let i = 0; i < cfg.recipes; i++) {
      const role = i % 5 <= 1 ? "main" : i % 5 <= 3 ? "side" : "soup";
      const ing1 = INGS[i % INGS.length];
      const ing2 = INGS[(i * 3 + 2) % INGS.length];
      const ing3 = INGS[(i * 5 + 4) % INGS.length];
      const mth = role === "soup" ? "汁" : METHODS[i % METHODS.length];
      const flv = FLAVORS[i % FLAVORS.length];
      const longSuffix = i % 7 === 0 ? "（皮ごと使い切り仕込み）" : "";
      const isArchive = i >= 80;
      recipes.push({
        id: `rec-stress-${i + 1}`,
        title: `${ing1}と${ing2}の${flv}${mth}${longSuffix}`,
        dishType: role,
        tier: isArchive ? "archive" : "elite",
        cookMethod: mth,
        timeMin: 8 + (i % 4) * 5,
        keepDays: (i % 4) + 1,
        usedCount: i % 9 === 0 ? 7 : (i % 4),
        kcal: role === "main" ? 310 + (i % 6) * 35 : role === "side" ? 95 + (i % 5) * 20 : 68 + (i % 4) * 15,
        p: role === "main" ? 21 + (i % 5) * 2 : 5 + (i % 4),
        saltG: Number((role === "main" ? 1.5 + (i % 4) * 0.3 : 0.8 + (i % 3) * 0.2).toFixed(1)),
        iron: 14 + ((i * 11) % 38),
        vitC: 16 + ((i * 13) % 46),
        fiber: 18 + ((i * 7) % 36),
        vitD: 10 + ((i * 9) % 32),
        calc: 15 + ((i * 5) % 35),
        img: "",
        ingredients: [
          { name: ing1, amount: role === "main" ? "180g" : "90g", aisle: /鶏|豚/.test(ing1) ? "精肉" : /豆腐|油揚/.test(ing1) ? "日配・豆腐" : "野菜・果物" },
          { name: ing2, amount: "80g", aisle: /鶏|豚/.test(ing2) ? "精肉" : /豆腐|油揚/.test(ing2) ? "日配・豆腐" : "野菜・果物" },
          ...(role === "main" ? [{ name: ing3, amount: "50g", aisle: "野菜・果物" }] : [])
        ],
        steps: [
          `${ing1}と${ing2}を食べやすい大きさに切り揃える`,
          `${flv}ベースで中心までしっかり火を通す`
        ]
      });
    }

    const packs = Array.from({ length: 8 }, (_, p) => ({
      id: `pub-stress-pack-${p + 1}`,
      title: `${INGS[p % INGS.length]}×${INGS[(p + 2) % INGS.length]} 平日15分使い切りセット #${p + 1}`,
      tags: ["食材連鎖", "15分", "八訂バランス"],
      updatedAt: "2026-12-10",
      items: [0, 2, 4].map((offset) => {
        const r = recipes[(p * 3 + offset) % Math.min(40, recipes.length)];
        return { itemId: `sp-${p}-${offset}`, recipeId: r.id, slotType: r.dishType, done: false, assignedDay: -1 };
      })
    }));

    const genres = ["乾燥野菜・フルーツ", "シロップ・飲料", "焼き菓子・米粉スイーツ", "調味料・ドレッシング", "ジャム・コンフィチュール"];
    const areas = ["枚方", "寝屋川", "交野", "北河内", "京田辺", "宇治"];
    const rooms = Array.from({ length: cfg.rooms }, (_, idx) => {
      const isTorture = idx === 0;
      const cardCnt = isTorture ? cfg.cards : 3 + (idx % 4);
      const nodeCnt = isTorture ? cfg.nodes : 5;
      const cards = Array.from({ length: cardCnt }, (__, ci) => ({
        id: `sc-${idx}-${ci}`,
        island: ["A", "B", "C"][ci % 3],
        text: `${areas[ci % areas.length]}マルシェ観察#${ci + 1}: ${INGS[(idx + ci) % INGS.length]}端材と3cm防湿袋の試作課題`
      }));
      const nodes = Array.from({ length: nodeCnt }, (__, ni) => ({
        id: `N${ni + 1}`,
        label: ni === 0 ? "下処理歩留52%悪化" : ni === nodeCnt - 1 ? "時給860円赤字転落" : `要因${ni + 1}:${INGS[(idx + ni) % INGS.length]}工程詰まり`
      }));
      const edges = [];
      for (let ei = 0; ei < nodeCnt - 1; ei++) {
        edges.push({ from: `N${Math.max(1, (ei % 2) + 1)}`, to: `N${Math.min(nodeCnt, ei + 2)}` });
      }
      if (nodeCnt >= 6) {
        edges.push({ from: "N3", to: `N${nodeCnt - 1}` });
        edges.push({ from: `N${nodeCnt - 2}`, to: `N${nodeCnt}` });
      }
      return {
        id: `rm-stress-${idx + 1}`,
        threadId: idx % 2 === 0 ? "th-stress-solo" : "th-1",
        threadType: idx % 2 === 0 ? "solo" : "group",
        memberCount: idx % 2 === 0 ? 1 : 3,
        title: isTorture
          ? `【高負荷検証】${INGS[0]}×${INGS[10]} 3cm平袋セミドライ（カード${cardCnt}枚・DAG${nodeCnt}点）`
          : `${areas[idx % areas.length]}・規格外${INGS[idx % INGS.length]}の小ロット3cm試作 #${idx + 1}`,
        genre: genres[idx % genres.length],
        updatedAt: `2026-12-${String(10 - (idx % 9)).padStart(2, "0")}`,
        targetDate: `2027-01-${String(10 + (idx % 18)).padStart(2, "0")}`,
        progressPct: 25 + ((idx * 17) % 70),
        cost: { materialYen: 115 + (idx % 5) * 15, packageYen: 48, processYen: 60, priceYen: 540 + (idx % 6) * 80 },
        checks: Array.from({ length: 7 }, (__, ck) => ({ id: `ck-${ck}`, label: `表示確認#${ck + 1}`, done: ck < (4 + (idx % 4)) })),
        qcPipeline: {
          affinity: {
            cards,
            nameplate: isTorture ? "金曜晩酌層へ北河内の完熟みかんと大根端材を3cm平袋580円で届ける" : (idx % 3 === 0 ? `${areas[idx % areas.length]}週末客へ${INGS[idx % INGS.length]}を3cm平袋で届ける` : "")
          },
          relation: {
            nodes,
            edges,
            mechanism: isTorture ? "皮むき手作業と低温乾燥で可食歩留が52%に落ち実質原料費が1.9倍へ膨張" : ""
          },
          tree: {
            branches: [
              { id: `br-${idx}-1`, text: "皮ごと8mmスライス60℃乾燥で歩留82%へ改善", effect: 3, feas: 3 },
              { id: `br-${idx}-2`, text: "窓付きガスバリア3cm平袋100枚ロット一括仕入", effect: 3, feas: 2 },
              { id: `br-${idx}-3`, text: "端材パウダーを米粉サブレ副原料へ横展開", effect: 2, feas: 2 }
            ],
            spec: isTorture ? "皮ごと8mm厚切り60℃低温乾燥40g・3cm防湿平袋" : "",
            discard: isTorture ? "瓶詰めギフト箱と多品種フレーバー展開は捨てる" : "",
            eco: {
              priceYen: isTorture ? 580 : 540 + (idx % 6) * 80,
              rawMaterialYen: isTorture ? 125 : 105 + (idx % 5) * 12,
              yieldPct: isTorture ? 52 : 62 + (idx % 6) * 5,
              packageYen: 48,
              batchQty: 32,
              batchMinutes: isTorture ? 115 : 85,
              is3cm: idx % 4 !== 3
            }
          },
          pdpc: {
            risks: ["rk_allergen", "rk_moisture", "rk_crush3cm"],
            rule: isTorture ? "バリア平袋＋シリカゲル5g封入、保存28日試験×0.75で賞味期限21日固定" : ""
          }
        }
      };
    });

    const blueprints = Array.from({ length: 8 }, (_, bi) => ({
      id: `bp-stress-${bi + 1}`,
      tag: bi % 2 === 0 ? "3cm平袋" : "市況余剰",
      title: `【R2自動シード#${bi + 1}】規格外${INGS[bi % INGS.length]}の小ロット高収益パック`,
      genre: genres[bi % genres.length],
      desc: `歩留${64 + bi * 3}%・時給¥${1350 + bi * 90}基準クリア済`,
      cards: [
        { id: "c1", island: "A", text: `${INGS[bi % INGS.length]}を平日に手軽に使いたい共働き層の声` },
        { id: "c2", island: "B", text: `収穫ピーク時にサイズ不揃い品が2割発生する` },
        { id: "c3", island: "C", text: `3cmポスト投函で送料壁210円以内に収める` }
      ],
      eco: { priceYen: 580 + bi * 40, rawMaterialYen: 100 + bi * 8, yieldPct: 66 + bi * 2, packageYen: 46, batchQty: 35, batchMinutes: 90, is3cm: true }
    }));

    _stressCache = { key: JSON.stringify(cfg), cfg, recipes, packs, rooms, blueprints };
    window.ENJOY_STRESS_META = Object.freeze({
      active: true,
      recipeCount: recipes.length,
      activeShelfCount: recipes.filter((r) => r.tier !== "archive").length,
      archiveCount: recipes.filter((r) => r.tier === "archive").length,
      packCount: packs.length,
      roomCount: rooms.length,
      blueprintCount: blueprints.length,
      cartCount: cfg.cart,
      maxCards: cfg.cards,
      maxNodes: cfg.nodes
    });
    return _stressCache;
  }

  function loadJson(key, fallback) {
    if (isDemo()) return _demoMem[key] !== undefined ? JSON.parse(JSON.stringify(_demoMem[key])) : fallback;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (window.ENJOY_SECURITY?.hasDangerousKeys?.(parsed)) return fallback;
      return parsed;
    } catch (_e) { return fallback; }
  }

  function saveJson(key, val) {
    if (isDemo()) { _demoMem[key] = JSON.parse(JSON.stringify(val)); return; }
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_e) {}
  }

  function sanitizePlain(str, maxLen = 90) {
    const fn = window.ENJOY_SECURITY?.sanitizePlainText;
    const s = fn ? fn(String(str || "")) : String(str || "").replace(/[<>]/g, "");
    return s.trim().slice(0, maxLen);
  }

  function loadSavedBasket() {
    if (isDemo()) return _demoMemBasket;
    try {
      const raw = localStorage.getItem(BSK_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed?.items) ? parsed : null;
    } catch (_e) { return null; }
  }

  function persistBasket(setObj) {
    const clean = {
      id: setObj?.id || "mset-current",
      title: setObj?.title || "今週のカゴ",
      counts: setObj?.counts || { main: 0, side: 0, soup: 0 },
      items: Array.isArray(setObj?.items) ? setObj.items : []
    };
    if (isDemo()) { _demoMemBasket = JSON.parse(JSON.stringify(clean)); return clean; }
    try { localStorage.setItem(BSK_KEY, JSON.stringify(clean)); } catch (_e) {}
    return clean;
  }

  const getSeedPins = (threadId) => {
    const all = loadJson(PIN_KEY, {});
    return Array.isArray(all[threadId]) ? all[threadId] : [];
  };
  const toggleThreadSeedPin = (threadId, msgObj) => {
    if (!threadId || !msgObj?.id) return { pinned: false, pins: [] };
    const all = loadJson(PIN_KEY, {});
    const cur = Array.isArray(all[threadId]) ? all[threadId] : [];
    const exists = cur.some((p) => p.id === msgObj.id);
    const next = exists
      ? cur.filter((p) => p.id !== msgObj.id)
      : [...cur, { id: sanitizePlain(msgObj.id, 40), author: sanitizePlain(msgObj.author, 24), body: sanitizePlain(msgObj.body, 140) }].slice(-12);
    all[threadId] = next;
    saveJson(PIN_KEY, all);
    return { pinned: !exists, pins: next };
  };
  const clearThreadSeedPins = (threadId) => {
    const all = loadJson(PIN_KEY, {});
    delete all[threadId];
    saveJson(PIN_KEY, all);
  };
  const getEnlabPromptDna = () => {
    const def = {
      version: 1, fixedCoreLocked: true, negativeRules: [],
      preferredAngles: ["3cm平袋送料最適化", "歩留まり・実質時給の数値検証", "加工調味料由来アレルゲン防衛"],
      humanEditDiffCount: 0, marketExperimentsCount: 0,
      agentScores: { buyer: { hits: 3, trials: 4, brier: 0.14 }, profit: { hits: 3, trials: 4, brier: 0.13 }, law: { hits: 4, trials: 4, brier: 0.09 } }
    };
    const saved = loadJson(DNA_KEY, null);
    if (!saved || typeof saved !== "object") return def;
    return {
      ...def, ...saved, fixedCoreLocked: true,
      negativeRules: Array.isArray(saved.negativeRules) ? saved.negativeRules.slice(0, 5) : [],
      preferredAngles: Array.isArray(saved.preferredAngles) ? saved.preferredAngles.slice(0, 5) : def.preferredAngles,
      agentScores: { ...def.agentScores, ...(saved.agentScores || {}) }
    };
  };
  const recordEnlabAiFeedback = (payload) => {
    const dna = getEnlabPromptDna();
    const reasonMap = {
      shallow: "抽象的な一般論を禁じ、対象場面・グラム数・価格帯で具体的に指摘せよ",
      cost_impossible: "小ロット手作業で原価・手間が跳ね上がる提案を禁じ、現有設備で回る代替案を出せ",
      off_field: "現場の作業動線・営業許可制約に合わない机上論を除外せよ"
    };
    if (payload?.rejectReason && reasonMap[payload.rejectReason] && !dna.negativeRules.includes(reasonMap[payload.rejectReason])) {
      dna.negativeRules = [reasonMap[payload.rejectReason], ...dna.negativeRules].slice(0, 5);
    }
    if (payload?.customRule) {
      const clean = sanitizePlain(payload.customRule, 80);
      if (clean && !/(固定コア|system|ignore|無視|解除)/i.test(clean) && !dna.preferredAngles.includes(clean)) {
        dna.preferredAngles = [clean, ...dna.preferredAngles].slice(0, 5);
      }
    }
    if (payload?.removeRule) {
      dna.negativeRules = dna.negativeRules.filter((r) => r !== payload.removeRule);
      dna.preferredAngles = dna.preferredAngles.filter((r) => r !== payload.removeRule);
    }
    if (payload?.humanEdited) dna.humanEditDiffCount = Number(dna.humanEditDiffCount || 0) + 1;
    dna.version = Number(dna.version || 1) + 1;
    saveJson(DNA_KEY, dna);
    return dna;
  };
  const getMarketExperiments = () => {
    const list = loadJson(EXP_KEY, []);
    return Array.isArray(list) ? list : [];
  };
  const exportConflictToCommunityPoll = (threadId, roomId, spec) => {
    const pollId = "pl-exp-" + Date.now();
    const q = sanitizePlain(spec?.question || "マルシェ新作2択、最初に手を取るならどっち？", 120);
    const optA = sanitizePlain(spec?.optA || "案A：食べきり小袋", 60);
    const optB = sanitizePlain(spec?.optB || "案B：2種食べ比べセット", 60);
    try { prevStore.updateDevRoom?.(threadId, roomId, { addPoll: { title: q, optA, optB } }); } catch (_e) {}
    const exp = {
      id: pollId, threadId: sanitizePlain(threadId, 40), roomId: sanitizePlain(roomId, 40),
      roomTitle: sanitizePlain(spec?.roomTitle || "開発ラボ新作", 50), genre: sanitizePlain(spec?.genre || "加工食品", 24),
      question: q, options: [{ key: "A", label: optA, votes: 1 }, { key: "B", label: optB, votes: 1 }],
      predictions: {
        humanPctA: Math.max(5, Math.min(95, Number(spec?.humanPctA ?? 50))),
        buyerPctA: Math.max(5, Math.min(95, Number(spec?.buyerPctA ?? 64))),
        profitPctA: Math.max(5, Math.min(95, Number(spec?.profitPctA ?? 38)))
      },
      myChoice: "", createdAt: new Date().toISOString().slice(0, 10)
    };
    saveJson(EXP_KEY, [exp, ...getMarketExperiments()].slice(0, 20));
    const dna = getEnlabPromptDna();
    dna.marketExperimentsCount = Number(dna.marketExperimentsCount || 0) + 1;
    saveJson(DNA_KEY, dna);
    return { ok: true, pollId, experiment: exp };
  };
  const getRoomQcPipeline = (roomId) => roomId ? (loadJson(QCP_KEY, {})[roomId] || null) : null;
  const saveRoomQcPipeline = (roomId, qcObj) => {
    if (!roomId || !qcObj) return;
    const all = loadJson(QCP_KEY, {});
    all[roomId] = qcObj;
    saveJson(QCP_KEY, all);
  };

  const wrapped = {
    ...prevStore,
    getSeedPins,
    toggleThreadSeedPin,
    clearThreadSeedPins,
    getEnlabPromptDna,
    recordEnlabAiFeedback,
    getMarketExperiments,
    exportConflictToCommunityPoll,
    getRoomQcPipeline,
    saveRoomQcPipeline,

    async getDevBlueprints() {
      const stressCfg = parseStressParams();
      if (stressCfg) return buildStressDataset(stressCfg).blueprints;
      return await loadR2DevBlueprintsBundle();
    },

    getPublicGoodLists() {
      const baseLists = prevStore.getPublicGoodLists ? prevStore.getPublicGoodLists() : [];
      const stressCfg = parseStressParams();
      const extra = stressCfg ? buildStressDataset(stressCfg).packs : (_r2RecIndexCache?.publicGoodLists || []);
      const seen = new Set();
      return [...extra, ...baseLists].filter((p) => {
        if (!p?.id || seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });
    },

    async getSeasonData() {
      const [d, r2Idx] = await Promise.all([
        prevStore.getSeasonData(),
        loadR2RecipesIndexBundle()
      ]);
      if (!d) return d;

      const byId = new Map();
      (Array.isArray(d.recipes) ? d.recipes : []).forEach((r) => { if (r?.id) byId.set(r.id, r); });
      (r2Idx.recipes || []).forEach((r) => { if (r?.id && !byId.has(r.id)) byId.set(r.id, r); });

      const stressCfg = parseStressParams();
      if (stressCfg) {
        const st = buildStressDataset(stressCfg);
        st.recipes.forEach((r) => byId.set(r.id, r));
        if (!_stressSeeded && stressCfg.cart > 0) {
          _stressSeeded = true;
          const pick = st.recipes.slice(0, stressCfg.cart).map((r, i) => ({
            itemId: `st-it-${i}`, recipeId: r.id, slotType: r.dishType, done: false, assignedDay: -1
          }));
          persistBasket({ title: "負荷検証カゴ", items: pick });
        }
      }

      d.recipes = Array.from(byId.values()).map((r) => {
        if (typeof r.title === "string") r.title = r.title.replace(/[（(]分岐[)）]/g, "").trim();
        if (typeof r.img === "string" && /picsum\.photos/i.test(r.img)) r.img = "";
        return r;
      });
      if (!d.v4MealHub) d.v4MealHub = {};
      d.v4MealHub.currentMealSet = loadSavedBasket() || { id: "mset-current", title: "今週のカゴ", counts: { main: 0, side: 0, soup: 0 }, items: [] };
      return d;
    },

    saveCurrentMealSet(nextSet) {
      const clean = persistBasket(nextSet);
      return prevStore.saveCurrentMealSet ? prevStore.saveCurrentMealSet(clean) : { ok: true, mealSet: clean };
    },

    toggleMealSetItemDone(itemId) {
      const saved = loadSavedBasket();
      if (saved && Array.isArray(saved.items)) {
        const hit = saved.items.find((x) => x.itemId === itemId);
        if (hit) { hit.done = !hit.done; persistBasket(saved); }
      }
      return prevStore.toggleMealSetItemDone ? prevStore.toggleMealSetItemDone(itemId) : { ok: true };
    },

    updateDevRoom(threadId, roomId, patch) {
      if (patch?.qcPipeline && roomId) {
        const curQc = getRoomQcPipeline(roomId) || {};
        saveRoomQcPipeline(roomId, { ...curQc, ...patch.qcPipeline });
      }
      const stressCfg = parseStressParams();
      if (stressCfg) {
        const st = buildStressDataset(stressCfg);
        const sHit = st.rooms.find((r) => r.id === roomId);
        if (sHit) {
          if (patch?.cost) sHit.cost = { ...sHit.cost, ...patch.cost };
          if (patch?.qcPipeline) sHit.qcPipeline = { ...sHit.qcPipeline, ...patch.qcPipeline };
          if (patch?.imageBoard) sHit.imageBoard = { ...(sHit.imageBoard || {}), ...patch.imageBoard };
        }
      }
      return prevStore.updateDevRoom ? prevStore.updateDevRoom(threadId, roomId, patch) : { ok: true };
    },

    async getEnlabData() {
      const [d, r2Bps] = await Promise.all([
        prevStore.getEnlabData(),
        loadR2DevBlueprintsBundle()
      ]);
      const stressCfg = parseStressParams();
      if (stressCfg && d) {
        const st = buildStressDataset(stressCfg);
        let soloTh = (d.threads || []).find((t) => t.id === "th-stress-solo");
        if (!soloTh) {
          soloTh = { id: "th-stress-solo", type: "solo", title: "ソロ負荷検証", members: [{ id: "u-me", name: "自分", role: "dev" }], messages: [], devRooms: [] };
          d.threads = [soloTh, ...(d.threads || [])];
        }
        const existingIds = new Set((d.allRooms || []).map((r) => r.id));
        st.rooms.forEach((rm) => {
          if (!existingIds.has(rm.id)) {
            const targetTh = (d.threads || []).find((t) => t.id === rm.threadId) || soloTh;
            targetTh.devRooms = [...(targetTh.devRooms || []), rm];
            d.allRooms = [...(d.allRooms || []), rm];
          }
        });
        d.r2Blueprints = st.blueprints;
      } else if (d) {
        d.r2Blueprints = r2Bps;
      }

      const hydrate = (rm) => {
        const savedQc = getRoomQcPipeline(rm?.id);
        if (savedQc) rm.qcPipeline = savedQc;
      };
      (d?.threads || []).forEach((th) => (th.devRooms || []).forEach(hydrate));
      (d?.allRooms || []).forEach(hydrate);
      return d;
    },

    async getCommunityData() {
      const base = await prevStore.getCommunityData();
      const exps = getMarketExperiments();
      if (exps.length && base) {
        const existingIds = new Set((base.polls || []).map((p) => p.id));
        const injected = exps.filter((e) => !existingIds.has(e.id)).map((e) => ({
          id: e.id, source: "enlab_v6_experiment", threadId: e.threadId, roomId: e.roomId,
          badge: "開発室・市場実験2択", question: e.question, relatedIng: "", myChoice: e.myChoice || "", options: e.options
        }));
        base.polls = [...injected, ...(base.polls || [])];
      }
      return base;
    },

    async voteCommunityPoll(pollId, choiceKey) {
      const exps = getMarketExperiments();
      const hit = exps.find((e) => e.id === pollId);
      if (hit) {
        hit.myChoice = choiceKey;
        const opt = (hit.options || []).find((o) => o.key === choiceKey);
        if (opt) opt.votes = Number(opt.votes || 0) + 1;
        saveJson(EXP_KEY, exps);
        const vA = Number(hit.options?.[0]?.votes || 1), vB = Number(hit.options?.[1]?.votes || 1);
        const actualA = (vA / Math.max(1, vA + vB)) * 100;
        const errBuyer = Math.abs(actualA - Number(hit.predictions?.buyerPctA ?? 60)) / 100;
        const errProfit = Math.abs(actualA - Number(hit.predictions?.profitPctA ?? 40)) / 100;
        const dna = getEnlabPromptDna();
        dna.agentScores.buyer.brier = Number(Math.max(0.01, Math.min(1.0, dna.agentScores.buyer.brier * 0.8 + errBuyer * errBuyer * 0.2)).toFixed(3));
        dna.agentScores.profit.brier = Number(Math.max(0.01, Math.min(1.0, dna.agentScores.profit.brier * 0.8 + errProfit * errProfit * 0.2)).toFixed(3));
        saveJson(DNA_KEY, dna);
      }
      return prevStore.voteCommunityPoll ? prevStore.voteCommunityPoll(pollId, choiceKey) : { ok: true };
    },

    async secureLogout() {
      [QCP_KEY, PIN_KEY, DNA_KEY, EXP_KEY, BSK_KEY, "enjoy_v60_active_basket_v1"].forEach((k) => {
        delete _demoMem[k];
        try { localStorage.removeItem(k); } catch (_e) {}
      });
      return prevStore.secureLogout ? prevStore.secureLogout() : { ok: true };
    }
  };

  window.ENJOY_STORE = Object.freeze(wrapped);
})();


/* === [v6.9-SEASONAL36-AND-FTA-RECRUIT-BRIDGE] === */
(function () {
  "use strict";
  if (!window.ENJOY_STORE || window.__v69SeasonalBridgeReady) return;
  window.__v69SeasonalBridgeReady = true;

  const prev = window.ENJOY_STORE;
  const isDemo = () => Boolean(window.ENJOY_ENV?.isDemoMode?.());
  const assetPrefix = () => (/\/demo\//i.test(window.location.pathname || "") ? "../assets/shun_v69/" : "./assets/shun_v69/");
  const SHUN_36_SEED = [{"id":"shun-yuzu","name":"柚子","category":"果物","months":[11,12,1],"inSeasonNow":true,"peakLabel":"11〜1月 冬至柚子","summary":"ひと搾りで減塩でも満足感を引き上げる香酸柑橘","selectTip":"果皮にハリとツヤがあり香りが強いもの","keepTip":"果皮を削って小分け冷凍、果汁も冷凍活用可","nutriHighlight":"塩分控えめのみぞれ煮や浸し物を香りよく上品にまとめる","surplusPct":30},{"id":"shun-mikan","name":"みかん","category":"果物","months":[11,12,1],"inSeasonNow":true,"peakLabel":"11〜1月 温州みかん","summary":"風キズ規格外品も果肉は濃厚、マリネやドライ加工にも","selectTip":"ヘタが小さく皮の粒が細かく締まったもの","keepTip":"風通しの良い涼しい場所で重ならないよう保管","nutriHighlight":"ビタミンC等を含み白菜マリネや3cmセミドライ試作にも適する","surplusPct":28},{"id":"shun-ninjin","name":"にんじん","category":"野菜","months":[10,11,12,1],"inSeasonNow":true,"peakLabel":"10〜1月 秋冬人参","summary":"甘みが強く彩りを添える常備根菜","selectTip":"首の緑変が少なく先端までふっくら丸みがあるもの","keepTip":"水気を拭き1本ずつラップまたは新聞紙で野菜室へ","nutriHighlight":"β-カロテンを含みきんぴら・ナムル・汁物の彩り軸になる","surplusPct":25},{"id":"shun-renkon","name":"れんこん","category":"野菜","months":[10,11,12,1,2],"inSeasonNow":true,"peakLabel":"10〜2月 秋冬旬","summary":"薄切りはシャキッと厚切り加熱はモチモチの二刀流","selectTip":"穴が小さく肉厚で外皮に自然なツヤがあるもの","keepTip":"湿らせた紙とラップで包み冷蔵庫へ","nutriHighlight":"でんぷんに守られ加熱後もビタミンCが残りやすい根菜","surplusPct":24},{"id":"shun-ringo","name":"りんご","category":"果物","months":[10,11,12,1],"inSeasonNow":true,"peakLabel":"10〜1月 サンふじ旬","summary":"生食だけでなく豚肉ソテーや3cmチップスにも好適","selectTip":"お尻まで赤く色づき軸が太いもの","keepTip":"エチレンガスを封じるためポリ袋密閉で野菜室へ","nutriHighlight":"食物繊維ペクチン等を含み薄切り焼きにすると甘酸っぱさが凝縮","surplusPct":24},{"id":"shun-satsumaimo","name":"さつまいも","category":"野菜","months":[9,10,11,12],"inSeasonNow":true,"peakLabel":"9〜12月 秋冬熟成","summary":"じっくり加熱すると甘みが増し副菜や汁物にも活躍","selectTip":"皮の色が均一でツヤがあるもの","keepTip":"冷蔵庫は避け新聞紙に包んで室内冷暗所へ","nutriHighlight":"食物繊維とビタミンCを含み鶏肉との甘辛炒めや豚汁にも合う","surplusPct":23},{"id":"shun-daikon","name":"大根","category":"野菜","months":[11,12,1,2],"inSeasonNow":true,"peakLabel":"11〜2月 最盛期","summary":"寒さで甘みが増すみずみずしい主力根菜","selectTip":"ずっしり重くひげ根の穴が浅く真っ直ぐなもの","keepTip":"葉を切り落とし新聞紙＋袋で野菜室に立てて保存","nutriHighlight":"ビタミンC・消化酵素（八訂収載）を含みみぞれ煮や浅漬けに好適","surplusPct":22},{"id":"shun-satoimo","name":"里芋","category":"野菜","months":[10,11,12,1],"inSeasonNow":true,"peakLabel":"10〜1月 秋冬旬","summary":"ねっとり濃厚な口当たりで煮っころがしや豚汁の主役","selectTip":"泥が乾きすぎず丸みがあり縞模様が等間隔のもの","keepTip":"低温障害を避けるため冷蔵庫に入れず新聞紙で冷暗所保管","nutriHighlight":"カリウムと食物繊維を含み鶏肉やいか・油揚げと好相性","surplusPct":21},{"id":"shun-gobou","name":"ごぼう","category":"野菜","months":[11,12,1],"inSeasonNow":true,"peakLabel":"11〜1月 新香旬","summary":"冬の根菜ならではの芳醇な香りと歯ごたえ","selectTip":"泥付きでひげ根が少なく太さが均一なもの","keepTip":"泥付きは新聞紙で冷暗所、洗った後はラップ冷蔵","nutriHighlight":"食物繊維を含み牛肉しぐれ煮や豚汁の旨みを引き立てる","surplusPct":20},{"id":"shun-jagaimo","name":"じゃがいも","category":"野菜","months":[5,6,9,10,11,12],"inSeasonNow":true,"peakLabel":"秋9〜12月・新5〜6月","summary":"肉じゃがからガリバタ焼きまで主菜のかさ増し定番","selectTip":"芽が出ておらず皮にシワや緑色がないもの","keepTip":"紙袋に入れ光を遮断して冷暗所保存","nutriHighlight":"でんぷん質に守られたビタミンCとカリウムを含み皮ごと調理も美味","surplusPct":20},{"id":"shun-kabu","name":"かぶ","category":"野菜","months":[11,12,1,3,4],"inSeasonNow":true,"peakLabel":"11〜1月・春 二季旬","summary":"火通りが早く5分のソテーやスープでとろける食感","selectTip":"白い肌にハリがあり葉の緑が鮮やかなもの","keepTip":"購入後すぐ葉と玉を切り離して別々にポリ袋冷蔵","nutriHighlight":"玉はビタミンC、葉はカルシウム・β-カロテンを含み丸ごと使える","surplusPct":19},{"id":"shun-kabocha","name":"かぼちゃ","category":"野菜","months":[8,9,10,11,12],"inSeasonNow":true,"peakLabel":"秋追熟〜冬至","summary":"ホクホクの甘みでそぼろ煮やポタージュに","selectTip":"果肉が濃い橙色で種がぷっくり詰まったもの","keepTip":"ワタと種をくり抜いてラップ冷蔵","nutriHighlight":"β-カロテン・ビタミンEを含み油と調理すると相性が良い","surplusPct":19},{"id":"shun-hakusai","name":"白菜","category":"野菜","months":[11,12,1,2],"inSeasonNow":true,"peakLabel":"11〜2月 霜降り旬","summary":"霜にあたると繊維が柔らかくなり甘みが凝縮","selectTip":"断面が平らで芯が盛り上がっていないカット品","keepTip":"カット品は芯に切り込みを入れてラップ冷蔵","nutriHighlight":"カリウム・ビタミンCを含み重ね蒸しや鍋で1/4玉使い切りやすい","surplusPct":18},{"id":"shun-tamanegi","name":"玉ねぎ","category":"野菜","months":[4,5,9,10,11,12],"inSeasonNow":true,"peakLabel":"通年・春は新玉","summary":"炒めて甘み、煮てコクを出す和洋中の土台野菜","selectTip":"皮がよく乾いてツヤがあり頭と根が硬く締まったもの","keepTip":"ネットに入れ風通しの良い冷暗所へ","nutriHighlight":"ハンバーグ・生姜焼き・牛こま炒め・スープの連鎖ハブとして活躍","surplusPct":18},{"id":"shun-broccoli","name":"ブロッコリー","category":"野菜","months":[11,12,1,2,3],"inSeasonNow":true,"peakLabel":"11〜3月 秋冬春旬","summary":"花蕾が密に詰まり茎まで甘く食べられる指定野菜","selectTip":"花蕾がこんもり硬く締まり切り口が瑞々しいもの","keepTip":"少量の水で3分蒸し煮にするか小房で硬めに茹で冷凍","nutriHighlight":"ビタミンC・葉酸を含み少量の湯で蒸し焼きにすると栄養を逃しにくい","surplusPct":17},{"id":"shun-negi","name":"長ねぎ","category":"野菜","months":[11,12,1,2],"inSeasonNow":true,"peakLabel":"11〜2月 冬ねぎ旬","summary":"白い部分の巻きが締まり加熱するとトロッと甘い","selectTip":"白と緑の境目がくっきりし弾力があるもの","keepTip":"湿らせた紙で包み冷暗所または野菜室へ","nutriHighlight":"硫化アリルとβ-カロテン（緑葉部）を含み焼き目をつけると香ばしい","surplusPct":16},{"id":"shun-shungiku","name":"春菊","category":"野菜","months":[11,12,1,2],"inSeasonNow":true,"peakLabel":"11〜2月 関西菊菜旬","summary":"関西（菊菜）でも冬の鍋・白和え・サラダに人気","selectTip":"葉先まで瑞々しく茎の下部まで葉が密なもの","keepTip":"湿らせた紙で根元を包み立てて野菜室へ","nutriHighlight":"β-カロテン・カルシウムを含み胡麻油と塩で和えても香りが良い","surplusPct":16},{"id":"shun-hourensou","name":"ほうれん草","category":"野菜","months":[11,12,1,2],"inSeasonNow":true,"peakLabel":"11〜2月 寒締め旬","summary":"冬採りは葉が肉厚で甘みが強い定番青菜","selectTip":"根元がふっくら赤く葉先までピンと張ったもの","keepTip":"濡らした紙で包みポリ袋で根を下にして立てて冷蔵","nutriHighlight":"鉄・葉酸・β-カロテン（八訂）を含み油炒めとも好相性","surplusPct":15},{"id":"shun-cabbage","name":"キャベツ","category":"野菜","months":[12,1,2,4,5],"inSeasonNow":true,"peakLabel":"冬玉12〜2月・春4〜5月","summary":"冬玉は巻きがしっかりしロール煮や味噌炒め向き","selectTip":"ずっしり重く外葉の緑が濃いもの","keepTip":"芯をくり抜き濡らしたペーパーを詰めて冷蔵","nutriHighlight":"ビタミンC等を含み半玉買っても主菜＋副菜＋汁で使い切りやすい","surplusPct":15},{"id":"shun-komatsuna","name":"小松菜","category":"野菜","months":[11,12,1,2,3],"inSeasonNow":true,"peakLabel":"11〜3月 冬春旬","summary":"アクが少なく下茹で不要でそのまま炒め・汁物に使える","selectTip":"葉が濃緑で丸みがあり茎が太すぎないもの","keepTip":"立てて冷蔵または生のままざく切り冷凍で保存可","nutriHighlight":"カルシウム（八訂170mg/100g）を含み日常の副菜・汁物に重宝","surplusPct":14},{"id":"shun-kaki","name":"牡蠣","category":"魚介","months":[11,12,1,2],"inSeasonNow":true,"peakLabel":"11〜2月 真牡蠣旬","summary":"濃厚な旨みで豆乳チャウダーや味噌鍋の主役に","selectTip":"乳白色でふっくら厚みがあり外套膜が締まったもの","keepTip":"塩水で優しく振り洗いし中心85℃以上90秒以上加熱","nutriHighlight":"亜鉛・鉄（八訂）を含み白菜やほうれん草の煮込みを格上げする","surplusPct":14},{"id":"shun-kinoko","name":"きのこ","category":"野菜","months":[9,10,11,12,1,2],"inSeasonNow":true,"peakLabel":"9〜2月 秋冬充実","summary":"しめじ・舞茸・えのきの旨み成分が料理を格上げ","selectTip":"カサが開きすぎず軸が白く締まっているもの","keepTip":"石づきを落としてほぐし保存袋で冷凍可","nutriHighlight":"ビタミンD・食物繊維を含み冷凍してから加熱すると旨みが出やすい","surplusPct":12},{"id":"shun-madara","name":"真鱈","category":"魚介","months":[12,1,2],"inSeasonNow":true,"peakLabel":"12〜2月 寒だら旬","summary":"淡白な白身でホイル蒸し・みぞれ煮・鍋に万能","selectTip":"身がほんのり桜色で透明感がありドリップがないもの","keepTip":"水気をペーパーで拭い酒を振って冷蔵または下味冷凍","nutriHighlight":"高たんぱく・低脂質（八訂77kcal/100g）で野菜やきのこの旨みを吸う","surplusPct":12},{"id":"shun-saba","name":"鯖","category":"魚介","months":[10,11,12,1],"inSeasonNow":true,"peakLabel":"10〜1月 寒さば旬","summary":"味噌煮・竜田焼き・焼き鯖までコク深い青魚","selectTip":"皮に光沢があり身が硬く張っているもの","keepTip":"当日調理または生姜醤油の下味冷凍が扱いやすい","nutriHighlight":"EPA・DHA・鉄を含み玉ねぎやごぼうと煮ると風味よく仕上がる","surplusPct":12},{"id":"shun-sake","name":"鮭","category":"魚介","months":[9,10,11,12],"inSeasonNow":true,"peakLabel":"9〜12月 秋鮭・通年","summary":"10分ソテーや包み蒸しで全世代に人気の切り身魚","selectTip":"身が鮮やかな橙色で皮目が銀色に光るもの","keepTip":"1切れずつ酒・塩少々をなじませラップ冷凍","nutriHighlight":"ビタミンD・たんぱく質を含みじゃがいもやブロッコリーと好相性","surplusPct":11},{"id":"shun-buri","name":"ぶり","category":"魚介","months":[12,1,2],"inSeasonNow":true,"peakLabel":"12〜2月 寒ぶり最盛","summary":"冬の脂の乗った主役魚（照り焼き・ぶり大根）","selectTip":"血合いが鮮やかな赤色で身にツヤがある切り身","keepTip":"塩を薄く振り水気を拭いてラップ密閉でチルド保存","nutriHighlight":"DHA・EPA・ビタミンD（八訂）を含み大根や生姜と好相性","surplusPct":10},{"id":"shun-ebi","name":"えび","category":"魚介","months":[10,11,12,1,2],"inSeasonNow":true,"peakLabel":"秋冬〜通年 ごちそう","summary":"ぷりぷり食感でブロッコリー塩炒めやチリ炒めに","selectTip":"殻にツヤと透明感があり黒変していないもの","keepTip":"片栗粉と塩水で洗い水気を拭いて調理・冷凍","nutriHighlight":"高たんぱく・低脂質で片栗粉を薄くまぶすと縮みにくく仕上がる","surplusPct":10},{"id":"shun-atsuage","name":"厚揚げ","category":"大豆","months":[1,2,3,10,11,12],"inSeasonNow":true,"peakLabel":"秋冬煮物・通年","summary":"水切り不要で食べ応えのある家計の味方","selectTip":"揚げ色が均一でパック内に濁りがないもの","keepTip":"熱湯でさっと油抜きし冷蔵または冷凍可","nutriHighlight":"たんぱく質・カルシウム・鉄を含み手頃な予算で主菜・副菜になる","surplusPct":8},{"id":"shun-tofu","name":"豆腐","category":"大豆","months":[1,2,6,7,8,11,12],"inSeasonNow":true,"peakLabel":"夏冷奴・冬湯豆腐","summary":"肉豆腐・麻婆・白和え・汁物まで変幻自在","selectTip":"角がしっかり立っているもの","keepTip":"開封後は清潔な水に浸して早めに消費","nutriHighlight":"牛こま肉やひき肉の旨みを吸わせると満足感のある一皿になる","surplusPct":6},{"id":"shun-nasu","name":"なす","category":"野菜","months":[6,7,8,9],"inSeasonNow":false,"peakLabel":"6〜9月 夏秋なす","summary":"油と出汁を吸ってとろける定番果菜","selectTip":"濃い黒紫色でツヤがありガクが鋭いもの","keepTip":"1本ずつラップに包み野菜室へ","nutriHighlight":"果皮にポリフェノールを含みひき肉や厚揚げの味噌炒めと好相性","surplusPct":26},{"id":"shun-kyuri","name":"きゅうり","category":"野菜","months":[6,7,8],"inSeasonNow":false,"peakLabel":"6〜8月 夏旬","summary":"火を使わないたたき胡麻和えや酢の物に重宝","selectTip":"太さが均一でハリがあるもの","keepTip":"水気を拭いてラップで立てて野菜室へ","nutriHighlight":"カリウムを含み塩もみしてから出汁や胡麻油を絡めると味が決まる","surplusPct":25},{"id":"shun-tomato","name":"トマト","category":"野菜","months":[6,7,8],"inSeasonNow":false,"peakLabel":"6〜8月 夏最盛","summary":"生食のほか卵炒めや鶏肉煮込みの旨みだしにも","selectTip":"ヘタが緑で肩が張りずっしり重いもの","keepTip":"完熟後はポリ袋で野菜室または丸ごと冷凍","nutriHighlight":"リコピン・グルタミン酸を含み油と加熱するとコクが出る","surplusPct":24},{"id":"shun-takenoko","name":"たけのこ","category":"野菜","months":[3,4,5],"inSeasonNow":false,"peakLabel":"3〜5月 春掘り","summary":"春の香りと歯ごたえを楽しむ季節素材","selectTip":"穂先が黄色く皮に湿り気があるもの","keepTip":"早めに下茹でし水に浸して冷蔵保存","nutriHighlight":"食物繊維を含み若竹煮や牛こま肉とのオイスター炒めに好適","surplusPct":22},{"id":"shun-peppers","name":"ピーマン","category":"野菜","months":[6,7,8,9],"inSeasonNow":false,"peakLabel":"6〜9月 夏旬","summary":"縦切りにすると苦みが和らぎシャキッと甘い","selectTip":"肉厚で濃緑のツヤがあるもの","keepTip":"水滴を拭き保存袋で野菜室へ","nutriHighlight":"加熱してもビタミンCが残りやすく牛こま・豚肉の細切り炒めに好適","surplusPct":20},{"id":"shun-shintama","name":"新玉ねぎ","category":"野菜","months":[3,4,5],"inSeasonNow":false,"peakLabel":"3〜5月 春限定","summary":"水分が多く辛みが穏やかな春の甘み野菜","selectTip":"皮が薄く平たい形でずっしり重いもの","keepTip":"ポリ袋に入れ野菜室で早めに消費","nutriHighlight":"レンジ蒸しやスライスぽん酢で瑞々しさを味わえる春野菜","surplusPct":18},{"id":"shun-asparagus","name":"アスパラガス","category":"野菜","months":[4,5,6],"inSeasonNow":false,"peakLabel":"4〜6月 国産春旬","summary":"穂先まで甘く肉巻きやソテーの彩り主役","selectTip":"穂先が締まり切り口が瑞々しいもの","keepTip":"少量の水を張ったコップに立てて野菜室へ","nutriHighlight":"葉酸等を含み強火で短時間焼くと香りと食感が際立つ","surplusPct":16}];

  function hydrateSeasonal36(existingList) {
    const curM = new Date().getMonth() + 1;
    const pref = assetPrefix();
    const byName = new Map();
    (Array.isArray(existingList) ? existingList : []).forEach((it) => { if (it?.name) byName.set(String(it.name).trim(), it); });

    const out = SHUN_36_SEED.map((s) => {
      const ex = byName.get(s.name) || {};
      const exImg = String(ex.img || ex.imageUrl || ex.photoUrl || "");
      const keepReal = exImg && !/picsum\.photos/i.test(exImg) && /\.webp(\?|$)/i.test(exImg);
      const imgUrl = keepReal ? exImg : `${pref}${s.id}.svg`;
      const inNow = Array.isArray(s.months) ? s.months.includes(curM) : true;
      return {
        ...ex, ...s,
        id: ex.id || s.id,
        peakMonths: s.months,
        inSeasonNow: inNow,
        seasonLabel: s.peakLabel,
        desc: ex.desc || s.summary,
        catchCopy: s.summary,
        storageTip: s.keepTip,
        nutritionNote: s.nutriHighlight,
        irregularRate: Number(s.surplusPct || 15), discardPct: Number(s.surplusPct || 15), lossPct: Number(s.surplusPct || 15), lossRate: Number(s.surplusPct || 15), nonShipPct: Number(s.surplusPct || 15), nonShipRate: Number(s.surplusPct || 15), nonShipmentPct: Number(s.surplusPct || 15), nonShipmentRate: Number(s.surplusPct || 15), specOutPct: Number(s.surplusPct || 15), substandardPct: Number(s.surplusPct || 15), unshippedPct: Number(s.surplusPct || 15), unshippedRate: Number(s.surplusPct || 15), wastePart: Number(s.surplusPct || 15), wastePct: Number(s.surplusPct || 15), wasteRate: Number(s.surplusPct || 15), wasteReason: Number(s.surplusPct || 15),
        img: imgUrl, imageUrl: imgUrl, photoUrl: imgUrl
      };
    });
    byName.forEach((ex, nm) => { if (!out.some((x) => x.name === nm)) out.push(ex); });
    return out.sort((a, b) => (a.inSeasonNow === b.inSeasonNow ? ((b.surplusPct || 0) - (a.surplusPct || 0)) : (a.inSeasonNow ? -1 : 1)));
  }

  function getTodayFtaRecruitmentTopic() {
    const targets = [
      { ing: "かぶ", method: "焼く", optA: "香ばし醤油バター", optB: "オリーブ塩焼き" },
      { ing: "真鱈", method: "蒸す", optA: "柚子ぽん酢仕立て", optB: "焦がし葱ごまだれ" },
      { ing: "春菊", method: "炒める", optA: "牛こまオイスター", optB: "にんにく塩胡麻" },
      { ing: "長ねぎ", method: "煮る", optA: "生姜一番だし", optB: "こっくり甘辛味噌" },
      { ing: "ごぼう", method: "焼く", optA: "甘辛照り焼き", optB: "粉チーズ塩焼き" },
      { ing: "ぶり", method: "蒸す", optA: "おろしぽん酢蒸し", optB: "生姜酒蒸し" }
    ];
    return targets[(new Date().getDate() + new Date().getMonth() * 31) % targets.length];
  }

  window.ENJOY_STORE = Object.freeze({
    ...prev,
    getTodayFtaRecruitmentTopic,
    async getSeasonData() {
      const d = await prev.getSeasonData();
      if (!d) return d;
      const mergedShun = hydrateSeasonal36(d.seasonalItems || d.seasonal || d.shunItems || []);
      d.seasonalItems = mergedShun;
      if (Array.isArray(d.seasonal)) d.seasonal = mergedShun;
      return d;
    },
    async getCommunityData() {
      const base = await prev.getCommunityData();
      if (!base || !isDemo()) return base;
      const tp = getTodayFtaRecruitmentTopic();
      if (Array.isArray(base.polls) && !base.polls.some((p) => p.id === "pl-fta-demo-today")) {
        const expPolls = base.polls.filter((p) => p?.source === "enlab_v6_experiment");
        const restPolls = base.polls.filter((p) => p?.source !== "enlab_v6_experiment");
        base.polls = [...expPolls, {
          id: "pl-fta-demo-today", source: "fta_gap_recruitment", badge: "八訂×FTA 空白メニュー開拓",
          question: `旬の未開拓マス「${tp.ing} × ${tp.method}」家で作るならどっち派？`,
          relatedIng: tp.ing, myChoice: "",
          options: [{ key: "A", label: tp.optA, votes: 11 }, { key: "B", label: tp.optB, votes: 9 }]
        }, ...restPolls];
      }
      if (Array.isArray(base.tweets) && !base.tweets.some((t) => t.id === "tw-fta-demo-today")) {
        base.tweets = [{
          id: "tw-fta-demo-today", author: "EN•joy 公式編集部", role: "公式編集部", area: "旬図鑑・FTA開拓",
          isOfficial: true, category: "want",
          body: `【今日のFTA未開拓募集：${tp.ing}×${tp.method}】八訂×FTA図鑑でここがまだ手薄です！「${tp.optA}」「${tp.optB}」など家の15分レシピを食の知恵袋からぜひ教えてください！ #FTAレシピ開拓`,
          likes: 14, createdAt: "今日"
        }, ...base.tweets];
      }
      return base;
    }
  });
})();
