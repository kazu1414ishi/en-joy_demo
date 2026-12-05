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
        dailyFeed: await idbGet(IDB_STORES.STATIC, "enjoy_daily_feed")
      };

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

        const hasCore = Boolean(currentData.seasonal || currentData.dailyFeed);
        if (!force && localVer && localVer.version === remoteVer.version && hasCore) {
          _memStaticResult = { data: currentData, updated: false, offline: false };
          return _memStaticResult;
        }

        const targets = [
          { keys: ["enjoy_seasonal_master"], storeKey: "enjoy_seasonal_master", prop: "seasonal" },
          { keys: ["recipes_index", "enjoy_recipes_db"], storeKey: "recipes_index", prop: "recipesIndex" },
          { keys: ["enjoy_daily_feed"], storeKey: "enjoy_daily_feed", prop: "dailyFeed" }
        ];

        await Promise.all(
          targets.map(async ({ keys, storeKey, prop }) => {
            const matchedKey = keys.find((k) => remoteVer.files?.[k]);
            if (!matchedKey) return;
            const fileMeta = remoteVer.files[matchedKey];
            const prevHash = localVer?.files?.[matchedKey]?.hash;
            if (!force && prevHash === fileMeta.hash && currentData[prop]) return;

            const fileUrl = fileMeta.url || `${base}/${fileMeta.path}`;
            const fRes = await fetch(
              `${fileUrl}?h=${encodeURIComponent(fileMeta.hash || Date.now())}`,
              { cache: "no-store" }
            );
            if (!fRes.ok) throw new Error(`${matchedKey} HTTP ${fRes.status}`);
            const json = await fRes.json();
            await idbSet(IDB_STORES.STATIC, storeKey, json);
            currentData[prop] = json;
          })
        );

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
    const rawPoll =
      feed?.today_poll ||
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
      en.moodText = en.sleeping ? "すやすや... いい夢みてるよ" : "おはよう！今日もいっしょに進めよ♪";
    } else if (action === "set_accessory") {
      const valid = ["none", "leaf", "tomato", "flower"];
      en.accessory = valid.includes(payload) ? payload : "none";
      en.moodText = "小物がお似合いでうれしいな♪";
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

  async function fetchCloudTweetsAndMakers() {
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

      return { tweets, makers };
    } catch (err) {
      console.warn("[EN•joy] みんなクラウド取得スキップ:", err.message);
      return { tweets: [], makers: [] };
    }
  }

  async function getCommunityData() {
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.getCommunityData) {
      return window.ENJOY_DEMO_DB.getCommunityData();
    }
    const draft = loadDraftStore();
    const cloud = await fetchCloudTweetsAndMakers();

    // クラウドとローカル仮保存をつぶやきID重複なしで統合
    const seen = new Set();
    const tweets = [];
    [...(draft.community_tweets || []), ...cloud.tweets].forEach((t) => {
      if (!t || seen.has(t.id)) return;
      seen.add(t.id);
      tweets.push(t);
    });

return {
      tweets,
      blogs: Array.isArray(draft.community_blogs) ? draft.community_blogs : [],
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
    const cloud = await fetchCloudTweetsAndMakers();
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
      likedMakerIds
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

    // 許可外キーと仮ストアを掃除（Supabase 認証トークン sb-* は絶対保護）
    SEC.sweepLegacyLocalStorage();
    try {
      localStorage.removeItem(CFG.PREF_KEYS.DRAFT_STORE);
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
      topNutri: "ビタミンC(葉)・消化酵素ジアスターゼ", img: "https://picsum.photos/seed/dec-daikon/360/360",
      desc: "寒さで甘みが凝縮する冬の主役。割れや二股の規格外ほど甘く、煮物やみぞれ鍋に最高です。",
      wasteReason: "生育中の裂根（割れ）や曲がり・二股による規格外品（農水省作物統計ベース目安）",
      wastePart: "捨てがちな「葉」はほうれん草以上のカルシウム＆ビタミンA！ごま油炒めふりかけに。",
      offspecTip: "切り干し大根・柚子大根ピクルス・大根おろしドレッシングに最適！",
      nutrients: [{ n: "ビタミンC(葉)", v: 92 }, { n: "食物繊維", v: 78 }, { n: "ジアスターゼ", v: 90 }, { n: "カリウム", v: 74 }],
      storage: { room: "新聞紙に包み冷暗所で約1週間（葉は切り離す）", fridge: "カット後はラップ密着で野菜室5〜7日", warm: "煮物は一度冷まして再加熱（保温調理）で味染み2倍" }
    },
    { id: "hakusai", cat: "veg", catLabel: "野菜", name: "霜降り白菜", months: [11,12,1,2], rescue: true, wastePct: 18, area: "茨城・長野・関西",
      topNutri: "カリウム・ビタミンC・葉酸（八訂）", img: "https://picsum.photos/seed/dec-hakusai/360/360",
      desc: "霜に当たるとデンプンが糖に変わり激甘に。1玉買いすると余りがちなので重ね蒸し＆鍋で大量消費！",
      wasteReason: "豊作期の価格下落や外葉の虫食いで圃場廃棄が増えやすい冬野菜",
      wastePart: "外葉はスープ・鍋のフタ代わりや細切り炒めにすると旨みたっぷり。",
      offspecTip: "外葉の乾燥スープパウダーや発酵浅漬けの試作に◎",
      nutrients: [{ n: "ビタミンC", v: 82 }, { n: "カリウム", v: 86 }, { n: "葉酸", v: 76 }, { n: "食物繊維", v: 74 }],
      storage: { room: "丸ごとなら新聞紙で包み立てて冷暗所2〜3週間", fridge: "カット品は芯に切れ目を入れポリ袋で野菜室1週間", warm: "スープジャーや土鍋保温でトロトロ甘味アップ" }
    },
    { id: "horenso", cat: "veg", catLabel: "野菜", name: "ちぢみほうれん草", months: [11,12,1,2], rescue: false, wastePct: 12, area: "大阪・京都・埼玉",
      topNutri: "鉄分・葉酸・βカロテン・冬VitC 3倍", img: "https://picsum.photos/seed/dec-spinach/360/360",
      desc: "冬採れは夏採りの約3倍のビタミンC！冷えやすい季節の鉄分・葉酸チャージの最強野菜です。",
      wasteReason: "葉先のわずかな傷みやサイズ過大で市場出荷から外れる品が直売でお得",
      wastePart: "赤い根元が一番甘くマンガン豊富！よく洗って十字に切り込みを入れ丸ごと調理。",
      offspecTip: "米粉のほうれん草マフィンやグリーンスープ粉末に◎",
      nutrients: [{ n: "鉄分", v: 94 }, { n: "ビタミンC", v: 90 }, { n: "葉酸", v: 96 }, { n: "βカロテン", v: 92 }],
      storage: { room: "常温NG（しおれやすいので即冷蔵）", fridge: "湿らせたペーパーで包み立てて冷蔵4〜5日", warm: "下茹では30秒！冷凍ストックなら汁物に凍ったまま投入OK" }
    },
    { id: "broccoli", cat: "veg", catLabel: "野菜", name: "冬ブロッコリー", months: [11,12,1,2,3], rescue: false, wastePct: 13, area: "香川・埼玉・関西",
      topNutri: "VitC・植物たんぱく・葉酸", img: "https://picsum.photos/seed/dec-broccoli/360/360",
      desc: "野菜トップクラスのビタミンCとたんぱく質。実は「茎」のほうが甘くて栄養豊富なので丸ごと使おう！",
      wasteReason: "寒さで紫がかった品（アントシアニン増で実は激甘）が敬遠されがち",
      wastePart: "茎は外皮を厚めにむいて薄切りにするとアスパラ風の甘さに！",
      offspecTip: "茎ピクルスや低温乾燥ブロッコリーチップスに。",
      nutrients: [{ n: "ビタミンC", v: 98 }, { n: "たんぱく質", v: 76 }, { n: "葉酸", v: 88 }, { n: "食物繊維", v: 84 }],
      storage: { room: "常温NG（すぐ黄色くなるため冷蔵へ）", fridge: "チルド室（0℃付近）にポリ袋で10日シャキシャキ", warm: "茹でず「少量の水で2分蒸し」でビタミンC流出ゼロ" }
    },
    { id: "renkon", cat: "veg", catLabel: "野菜", name: "新れんこん", months: [10,11,12,1,2], rescue: false, wastePct: 14, area: "大阪門真・茨城・徳島",
      topNutri: "食物繊維・ポリフェノール・VitC", img: "https://picsum.photos/seed/dec-renkon/360/360",
      desc: "冬の粘り気が強いれんこんは免疫サポートに◎。ビタミンCがデンプンに守られ加熱しても壊れにくい！",
      wasteReason: "収穫時の折れ品や小さな節（小節）が規格外として安価に出回る",
      wastePart: "節と皮にポリフェノール集中！よく洗って皮ごとすりおろすと絶品とろみ汁に。",
      offspecTip: "門真れんこんチップスやれんこん生姜シロップがギフトに人気！",
      nutrients: [{ n: "ビタミンC", v: 86 }, { n: "食物繊維", v: 88 }, { n: "カリウム", v: 80 }, { n: "ポリフェノール", v: 82 }],
      storage: { room: "泥付きなら新聞紙で包み冷暗所1週間", fridge: "洗い品は濡れペーパー＋ラップで野菜室5〜7日", warm: "すりおろして汁物に入れるととろみ＆保温効果が長続き" }
    },
    { id: "shungiku", cat: "veg", catLabel: "野菜", name: "香り春菊（菊菜）", months: [11,12,1,2,3], rescue: false, wastePct: 11, area: "大阪泉州・千葉",
      topNutri: "βカロテン・カルシウム・葉酸", img: "https://picsum.photos/seed/dec-shungiku/360/360",
      desc: "鍋の必須メンバー。香気成分が胃腸を温め、不足しがちなカルシウムとβカロテンが豊富です。",
      wasteReason: "大阪の「菊菜」は柔らかく生食向きだが日持ち短く見切り品になりやすい",
      wastePart: "茎の下部も細かく刻んでごま和えやみそ汁に入れるとシャキシャキ旨い。",
      offspecTip: "菊菜ジェノベーゼソースやハーブ塩に加工すると高単価に！",
      nutrients: [{ n: "βカロテン", v: 94 }, { n: "カルシウム", v: 82 }, { n: "鉄分", v: 78 }, { n: "葉酸", v: 86 }],
      storage: { room: "常温NG（乾燥に弱い）", fridge: "濡れペーパーで包み袋に入れて立てて野菜室3〜4日", warm: "鍋の最後にサッと10秒くぐらせるだけで香りMAX" }
    },
    { id: "mikan", cat: "fruit", catLabel: "果物", name: "完熟みかん", months: [11,12,1], rescue: true, wastePct: 14, area: "大阪北河内・南河内・和歌山",
      topNutri: "VitC・βクリプトキサンチン", img: "https://picsum.photos/seed/dec-mikan/360/360",
      desc: "豊作＆サイズ不揃いの規格外が大量に出る時期！白い筋とワタごと食べると血管ケア＆食物繊維UP。",
      wasteReason: "サイズ不揃い（S/2L過多）や風傷による非出荷品（作物統計ベース目安）",
      wastePart: "無農薬なら皮ごとレンジ加熱でホットみかん紅茶・マーマレードに！",
      offspecTip: "皮ごとクラフトシロップ・ドライみかん・マーマレードに最適！",
      nutrients: [{ n: "ビタミンC", v: 95 }, { n: "食物繊維(筋)", v: 84 }, { n: "βクリプト", v: 96 }, { n: "クエン酸", v: 85 }],
      storage: { room: "ヘタを下にして風通しの良い涼しい場所で2週間", fridge: "暖かい部屋なら野菜室へ（底から傷むので天地返し）", warm: "焼きみかん・ホットみかんで体を冷やさず甘み倍増" }
    },
    { id: "ringo", cat: "fruit", catLabel: "果物", name: "蜜入りりんご", months: [10,11,12,1], rescue: true, wastePct: 12, area: "長野・青森・山形",
      topNutri: "ペクチン・ポリフェノール", img: "https://picsum.photos/seed/dec-apple/360/360",
      desc: "皮のすぐ下にポリフェノールが集中。傷あり品は皮ごとコンポートやアップルチップスに最強！",
      wasteReason: "台風・降雹キズやツル割れ品（甘みは贈答品と全く同じ！）",
      wastePart: "皮ごと薄切り乾燥またはレンジ3分のホットりんごで整腸ペクチン活性化。",
      offspecTip: "皮ごとアップルチップス・スパイスりんごバターに◎",
      nutrients: [{ n: "食物繊維", v: 86 }, { n: "ポリフェノール", v: 90 }, { n: "カリウム", v: 78 }, { n: "有機酸", v: 80 }],
      storage: { room: "寒い玄関・廊下で新聞紙包み2週間", fridge: "1個ずつポリ袋で密閉して冷蔵1ヶ月OK", warm: "レンジ3分のホットりんごで芯までぽかぽか" }
    },
    { id: "yuzu", cat: "fruit", catLabel: "果物", name: "冬至ゆず", months: [11,12], rescue: true, wastePct: 15, area: "京都水尾・大阪箕面・高知",
      topNutri: "VitC(皮)・リモネン・クエン酸", img: "https://picsum.photos/seed/dec-yuzu/360/360",
      desc: "皮のビタミンCは果汁の約4倍！余ったゆずは千切り冷凍で1年中使えます。",
      wasteReason: "トゲ傷がつきやすい果実のため見た目キズ品が大量に出る",
      wastePart: "搾りかすの皮と種は「ゆず湯」やジャムのとろみ付けに。",
      offspecTip: "ゆず茶・ゆず胡椒・クラフトサイダー原液はギフト単価が高い！",
      nutrients: [{ n: "ビタミンC(皮)", v: 98 }, { n: "クエン酸", v: 90 }, { n: "リモネン", v: 95 }, { n: "食物繊維", v: 76 }],
      storage: { room: "冬場の冷暗所で1〜2週間", fridge: "ポリ袋に入れて野菜室で約3週間", warm: "ゆず湯＆はちみつゆず茶で体の芯までポカポカ保温" }
    },
    { id: "buri", cat: "fish", catLabel: "魚介", name: "寒ぶり", months: [11,12,1,2], rescue: false, wastePct: 8, area: "富山・石川・長崎",
      topNutri: "ビタミンD・EPA/DHA・高たんぱく", img: "https://picsum.photos/seed/dec-buri/360/360",
      desc: "冬の日照不足で激減する「ビタミンD」の最強補給源！脂がのって旨みも栄養も1年でピークです。",
      wasteReason: "切り落としアラは旨み最強なのに売れ残りやすく超お買い得",
      wastePart: "アラは熱湯で霜降りすれば極上のぶり大根・あら汁に！",
      offspecTip: "ぶりフレーク瓶詰めや燻製おつまみの試作に。",
      nutrients: [{ n: "ビタミンD", v: 98 }, { n: "たんぱく質", v: 94 }, { n: "EPA/DHA", v: 96 }, { n: "鉄分", v: 76 }],
      storage: { room: "常温NG", fridge: "水分を拭き塩少々＋ラップでチルド室2日", warm: "ぶり大根は余熱保温20分で身がふっくら" }
    },
    { id: "tara", cat: "fish", catLabel: "魚介", name: "真鱈（たら）", months: [12,1,2], rescue: false, wastePct: 9, area: "北海道・東北・日本海",
      topNutri: "高たんぱく・VitD・低脂質", img: "https://picsum.photos/seed/dec-tara/360/360",
      desc: "高たんぱく＆超低脂質でPFCバランスを整える優等生！冬に不足するビタミンDも豊富で鍋に万能。",
      wasteReason: "豊漁時に小型サイズが安く流通しやすい冬の家計の味方",
      wastePart: "皮と骨から極上の白だしが出るため鍋やスープに最適。",
      offspecTip: "乾燥たらフレークや無添加魚だしパックに。",
      nutrients: [{ n: "たんぱく質", v: 92 }, { n: "ビタミンD", v: 88 }, { n: "低脂質度", v: 96 }, { n: "ビタミンB12", v: 84 }],
      storage: { room: "常温NG", fridge: "水気を拭きチルド室1〜2日", warm: "酒と塩を振って10分置くと臭みゼロ＆ふっくら" }
    },
    { id: "kaki", cat: "fish", catLabel: "魚介", name: "冬牡蠣（かき）", months: [11,12,1,2,3], rescue: false, wastePct: 7, area: "広島・岡山・兵庫",
      topNutri: "亜鉛・鉄分・VitB12", img: "https://picsum.photos/seed/dec-oyster/360/360",
      desc: "「海のミルク」と呼ばれる冬のごちそう。免疫と冷え対策に欠かせない亜鉛・鉄分が圧倒的トップクラス！",
      wasteReason: "加熱用むき身は栄養・旨みが濃厚でグラタンや鍋にコスパ抜群",
      wastePart: "旨みが出た煮汁はそのままスープやリゾットへ全量活用！",
      offspecTip: "牡蠣のオイル漬け瓶はギフト需要が非常に高い定番品！",
      nutrients: [{ n: "亜鉛", v: 100 }, { n: "鉄分", v: 92 }, { n: "ビタミンB12", v: 98 }, { n: "たんぱく質", v: 82 }],
      storage: { room: "常温NG", fridge: "塩水ごとチルド室で消費期限内（1〜2日）", warm: "片栗粉を薄くまぶして加熱すると縮まず旨みキープ" }
    },
    { id: "satsumaimo", cat: "veg", catLabel: "野菜", name: "熟成さつまいも", months: [9,10,11], rescue: true, wastePct: 15, area: "徳島・茨城・鹿児島",
      topNutri: "食物繊維・加熱に強いVitC", img: "https://picsum.photos/seed/en-imo/360/360",
      desc: "収穫後2〜4週間寝かせるとデンプンが糖に変わり、ねっとり極甘になります。",
      wasteReason: "極細・特大サイズや収穫時の折れ品が干し芋・チップス加工に最適",
      wastePart: "皮と実の境目にヤラピン・食物繊維集中！皮ごと調理が鉄則。",
      offspecTip: "低温干し芋・無添加さつまいもチップス・焼き芋ペーストに！",
      nutrients: [{ n: "食物繊維", v: 90 }, { n: "ビタミンC", v: 86 }, { n: "カリウム", v: 88 }, { n: "ヤラピン", v: 84 }],
      storage: { room: "新聞紙で包み13〜15℃の常温暗所", fridge: "冷蔵庫は低温障害NG！", warm: "65〜70℃でじっくり加熱すると糖度MAX" }
    },
    { id: "ichigo", cat: "fruit", catLabel: "果物", name: "完熟いちご", months: [1,2,3,4,5], rescue: true, wastePct: 11, area: "交野・枚方・奈良・福岡",
      topNutri: "ビタミンC・葉酸・アントシアニン", img: "https://picsum.photos/seed/en-ichigo/360/360",
      desc: "先端ほど甘いためヘタ側から食べると最後まで甘みMAX。小粒の完熟品はジャムや冷凍に最強！",
      wasteReason: "完熟しすぎ・押し傷で市場輸送できない朝採れ品が地元直売で狙い目",
      wastePart: "小粒品はそのまま冷凍してスムージーや無添加クラフトジャムに！",
      offspecTip: "低糖コンフィチュール・いちごミルクの素・米粉マフィンに！",
      nutrients: [{ n: "ビタミンC", v: 98 }, { n: "葉酸", v: 88 }, { n: "ポリフェノール", v: 80 }, { n: "食物繊維", v: 72 }],
      storage: { room: "常温NG", fridge: "洗わずヘタ付きのまま冷蔵2〜3日", warm: "加熱ジャムでペクチン＆香り引き立つ" }
    },
    { id: "cabbage", cat: "veg", catLabel: "野菜", name: "春キャベツ", months: [3,4,5], rescue: true, wastePct: 15, area: "大阪泉州・神奈川・愛知",
      topNutri: "ビタミンC・ビタミンU", img: "https://picsum.photos/seed/en-cabbage/360/360",
      desc: "巻きがふんわりして軽いものが良品。生食やサッと蒸しで春の甘みが弾けます。",
      wasteReason: "気温急上昇による一斉結球や割れ玉で規格外が発生しやすい",
      wastePart: "芯は薄切りにしてみそ汁やスープに入れると一番甘い出汁に！",
      offspecTip: "春キャベツのザワークラウト・乾燥スープの具材に◎",
      nutrients: [{ n: "ビタミンC", v: 88 }, { n: "食物繊維", v: 78 }, { n: "ビタミンK", v: 84 }, { n: "ビタミンU", v: 90 }],
      storage: { room: "常温NG", fridge: "芯をくり抜き濡れペーパーを詰めて野菜室1週間", warm: "強火でサッと蒸し焼きにすると甘み倍増" }
    },
    { id: "takenoko", cat: "veg", catLabel: "野菜", name: "朝掘りたけのこ", months: [3,4,5], rescue: true, wastePct: 19, area: "京都西山・大阪北摂・福岡",
      topNutri: "食物繊維・カリウム・チロシン", img: "https://picsum.photos/seed/en-bamboo/360/360",
      desc: "掘った瞬間からえぐみが増えるため、皮付きのまま米ぬかで即ゆでるのが鉄則。",
      wasteReason: "成長が速く穂先が伸びすぎたものが市場規格外になりやすい",
      wastePart: "硬い根元は薄切りにして炊き込みご飯やメンマ風作り置きに最高！",
      offspecTip: "放置竹林の幼竹メンマ・たけのこ辣油はストーリー性抜群！",
      nutrients: [{ n: "食物繊維", v: 92 }, { n: "カリウム", v: 90 }, { n: "チロシン", v: 85 }, { n: "低脂質", v: 95 }],
      storage: { room: "常温NG（即日アク抜き）", fridge: "ゆで後に水に浸して冷蔵（毎日水替え4〜5日）", warm: "若竹煮は余熱で味を染み込ませる" }
    },
    { id: "tomato", cat: "veg", catLabel: "野菜", name: "完熟露地トマト", months: [6,7,8,9,10], rescue: true, wastePct: 13, area: "大阪枚方・熊本・北海道",
      topNutri: "リコピン・ビタミンC・カリウム", img: "https://picsum.photos/seed/en-tomato/360/360",
      desc: "お尻の白い放射状の筋（スターマーク）が糖度の証。裂果品ほど完熟で濃厚！",
      wasteReason: "長雨や猛暑による裂果・日焼け果（味は完熟でむしろ最高！）",
      wastePart: "皮にリコピン集中！裂果品は低温乾燥チップスや無水トマトソースに。",
      offspecTip: "低温60℃セミドライトマト＆無添加トマトパウダーが鉄板！",
      nutrients: [{ n: "リコピン", v: 96 }, { n: "ビタミンC", v: 78 }, { n: "カリウム", v: 80 }, { n: "ビタミンA", v: 75 }],
      storage: { room: "追熟前は常温", fridge: "完熟後はヘタを下にして野菜室へ", warm: "油と一緒に加熱するとリコピン吸収率3倍" }
    },
    { id: "nasu", cat: "veg", catLabel: "野菜", name: "泉州水なす・夏なす", months: [6,7,8,9], rescue: true, wastePct: 14, area: "大阪泉州・高知・熊本",
      topNutri: "ナスニン・カリウム・食物繊維", img: "https://picsum.photos/seed/en-nasu/360/360",
      desc: "泉州水なすはアクが少なく手で裂いて浅漬けにするだけで瑞々しい甘みが弾けます。",
      wasteReason: "風擦れ傷（ボケなす）は見た目だけで中身は同じ品質",
      wastePart: "紫の皮「ナスニン」は強い抗酸化作用。皮ごと調理が基本！",
      offspecTip: "水なすピクルスや焼きなすディップソースの試作に◎",
      nutrients: [{ n: "ナスニン", v: 88 }, { n: "カリウム", v: 76 }, { n: "食物繊維", v: 80 }, { n: "低カロリー", v: 94 }],
      storage: { room: "夏場は冷暗所1〜2日", fridge: "1本ずつラップし野菜室（10℃前後）", warm: "ごま油でサッと焼くと旨み閉じ込め" }
    },
    { id: "katsuo", cat: "fish", catLabel: "魚介", name: "初がつお・戻りがつお", months: [4,5,6,9,10], rescue: false, wastePct: 8, area: "高知・宮崎・気仙沼",
      topNutri: "高たんぱく・鉄分・VitD", img: "https://picsum.photos/seed/en-katsuo/360/360",
      desc: "初夏はさっぱり高たんぱく、秋は脂ののったEPA/DHA＆鉄分チャージの定番魚！",
      wasteReason: "血合い部分は鉄分・タウリン豊富なのに敬遠され安く買える",
      wastePart: "血合いは生姜醤油で竜田揚げにすると臭みゼロで絶品おつまみ！",
      offspecTip: "かつお角煮や生姜しぐれ煮の瓶詰めに。",
      nutrients: [{ n: "たんぱく質", v: 96 }, { n: "鉄分", v: 90 }, { n: "ビタミンD", v: 84 }, { n: "ビタミンB12", v: 92 }],
      storage: { room: "常温NG", fridge: "水気を拭きチルド室当日〜翌日", warm: "たたきはにんにく・玉ねぎスライスで吸収UP" }
    }
  ];

  const SEASON_RECIPES_SEED = [
    { id: "rec-base-a", title: "大根と鶏のトロトロみぞれ煮", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["lunch", "dinner"], timeMin: 18, keepDays: 3,
      shunIds: ["daikon"], img: "https://picsum.photos/seed/en-rec1/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 340, p: 28, f: 14, c: 22, saltG: 1.8, vitD: 15, vitC: 28, iron: 20, fiber: 22, calc: 15,
      hasBranch: true, baseGroupId: "base-daikon-chicken", branchTitle: "大根＆鶏だしの共通仕込み（主菜⇄汁物へ分岐！）",
      sharedSteps: ["大根1/2本をいちょう切り、鶏もも肉300gを一口大に切る", "鍋に水400ml・無添加だしパック・大根・鶏肉を入れ中火で10分煮る"],
      branchPoint: "【ここで半分取り分け！】半分は主菜「みぞれ煮」、残り半分は次の日の汁物「塩麹生姜スープ」へ5分分岐！",
      steps: ["しょうゆ大さじ2・本みりん大さじ2・おろし大根を加え3分絡めて完成"], arrangeLinks: ["rec-base-b"],
      ingredients: [{ name: "冬大根", qty: 0.3, unit: "本", aisle: "青果" }, { name: "鶏もも肉", qty: 150, unit: "g", aisle: "肉・魚" }],
      seasonings: [{ name: "無添加だしパック", qtyText: "1袋" }, { name: "しょうゆ", qtyText: "大さじ1" }, { name: "本みりん", qtyText: "大さじ1" }]
    },
    { id: "rec-1", title: "寒ぶりと冬大根の余熱「ぶり大根」", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["dinner"], timeMin: 25, keepDays: 3,
      shunIds: ["buri", "daikon", "yuzu"], img: "https://picsum.photos/seed/rec-buridaikon/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 360, p: 26, f: 18, c: 20, saltG: 2.0, vitD: 75, vitC: 18, iron: 22, fiber: 18, calc: 15,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "寒ぶり切り身", qty: 1, unit: "切れ", aisle: "肉・魚" }, { name: "冬大根", qty: 0.25, unit: "本", aisle: "青果" }, { name: "冬至ゆず", qty: 0.2, unit: "個", aisle: "青果" }],
      seasonings: [{ name: "しょうゆ", qtyText: "大さじ1.5" }, { name: "本みりん", qtyText: "大さじ1.5" }, { name: "おろし生姜", qtyText: "小さじ1" }],
      steps: ["大根は2cm厚の半月切りで下茹で", "ぶりに熱湯をかけて霜降りし臭みオフ", "煮汁で15分煮て余熱保温15分で完成"]
    },
    { id: "rec-2", title: "真鱈と白菜の「ゆず香る白だし豆乳鍋」", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["dinner"], timeMin: 15, keepDays: 1,
      shunIds: ["tara", "hakusai", "shungiku", "yuzu"], img: "https://picsum.photos/seed/rec-taranabe/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 290, p: 28, f: 10, c: 18, saltG: 2.1, vitD: 60, vitC: 32, iron: 28, fiber: 28, calc: 35,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "真鱈切り身", qty: 1, unit: "切れ", aisle: "肉・魚" }, { name: "霜降り白菜", qty: 0.2, unit: "玉", aisle: "青果" }, { name: "香り春菊", qty: 0.3, unit: "束", aisle: "青果" }, { name: "無調整豆乳", qty: 150, unit: "ml", aisle: "日配・乳製品" }],
      seasonings: [{ name: "白だし", qtyText: "大さじ2" }],
      steps: ["白菜の芯から白だしで煮る", "真鱈と豆乳を加え弱火で煮る", "春菊とゆず皮をのせて完成"]
    },
    { id: "rec-3", title: "牡蠣とほうれん草の鉄分グラタン", dishType: "main", dishLabel: "主菜", style: "west", mealFit: ["lunch", "dinner"], timeMin: 20, keepDays: 2,
      shunIds: ["kaki", "horenso"], img: "https://picsum.photos/seed/rec-oystergratin/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 380, p: 22, f: 18, c: 30, saltG: 1.7, vitD: 30, vitC: 26, iron: 55, fiber: 22, calc: 42,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冬牡蠣（加熱用）", qty: 80, unit: "g", aisle: "肉・魚" }, { name: "ちぢみほうれん草", qty: 0.3, unit: "束", aisle: "青果" }, { name: "ピザ用チーズ", qty: 30, unit: "g", aisle: "日配・乳製品" }],
      seasonings: [{ name: "製菓用米粉", qtyText: "大さじ1" }, { name: "無塩バター", qtyText: "10g" }],
      steps: ["牡蠣をソテーしほうれん草と米粉ホワイトソースを絡める", "チーズをのせてトースターで焼く"]
    },
    { id: "rec-4", title: "規格外みかんの皮ごと甘酢チキン", dishType: "main", dishLabel: "主菜", style: "any", mealFit: ["lunch", "dinner"], timeMin: 18, keepDays: 3,
      shunIds: ["mikan", "broccoli"], img: "https://picsum.photos/seed/rec-mikanchicken/480/320", author: "ひらかた太陽農園", isOfficial: true,
      kcal: 390, p: 29, f: 17, c: 28, saltG: 1.6, vitD: 12, vitC: 55, iron: 20, fiber: 26, calc: 18,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "鶏もも肉", qty: 150, unit: "g", aisle: "肉・魚" }, { name: "完熟みかん", qty: 1, unit: "個", aisle: "青果", priority: "high" }, { name: "冬ブロッコリー", qty: 0.3, unit: "株", aisle: "青果" }],
      seasonings: [{ name: "しょうゆ", qtyText: "大さじ1" }, { name: "純米酢", qtyText: "大さじ1" }, { name: "きび砂糖", qtyText: "大さじ0.5" }],
      steps: ["鶏肉をカリッと焼き蒸しブロッコリーを添える", "みかん果汁＋薄切り皮＋醤油・酢で甘酢ダレを煮絡める"]
    },
    { id: "rec-6", title: "白菜と豚バラのゆずポン重ね蒸し（途中分岐）", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["lunch", "dinner"], timeMin: 15, keepDays: 2,
      shunIds: ["hakusai", "yuzu"], img: "https://picsum.photos/seed/rec-millefeuille/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 350, p: 21, f: 22, c: 15, saltG: 1.8, vitD: 10, vitC: 35, iron: 18, fiber: 26, calc: 20,
      hasBranch: true, baseGroupId: "base-hakusai-pork", branchTitle: "子ども用（白だし）⇄ 大人用（ゆず胡椒ポン酢）",
      sharedSteps: ["白菜と豚バラを交互に重ねて5cm幅に切る", "鍋に敷き詰めて酒大さじ2で12分蒸し煮にする"],
      branchPoint: "【ここで半分取り分け！】子ども用は優しい白だし、大人用はゆず胡椒＋ポン酢でピリ辛仕上げ！",
      steps: ["各自のタレをかけていただく"], arrangeLinks: [],
      ingredients: [{ name: "霜降り白菜", qty: 0.2, unit: "玉", aisle: "青果" }, { name: "豚バラ薄切り", qty: 120, unit: "g", aisle: "肉・魚" }, { name: "冬至ゆず", qty: 0.3, unit: "個", aisle: "青果" }],
      seasonings: [{ name: "無添加ポン酢", qtyText: "大さじ2" }, { name: "料理酒", qtyText: "大さじ2" }]
    },
    { id: "rec-7", title: "鮭とブロッコリーのビタミンDクリーム煮", dishType: "main", dishLabel: "主菜", style: "west", mealFit: ["lunch", "dinner"], timeMin: 18, keepDays: 2,
      shunIds: ["broccoli", "horenso"], img: "https://picsum.photos/seed/rec-salmoncream/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 370, p: 28, f: 16, c: 24, saltG: 1.5, vitD: 85, vitC: 48, iron: 26, fiber: 24, calc: 35,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "生鮭切り身", qty: 1, unit: "切れ", aisle: "肉・魚" }, { name: "冬ブロッコリー", qty: 0.3, unit: "株", aisle: "青果" }, { name: "無調整豆乳", qty: 120, unit: "ml", aisle: "日配・乳製品" }],
      seasonings: [{ name: "無添加コンソメ", qtyText: "小さじ1" }],
      steps: ["鮭とブロッコリーをソテーし豆乳とコンソメで8分煮込む"]
    },
    { id: "rec-m-morning-salmon", title: "塩鮭とふわふわだし巻き卵（朝定番）", dishType: "main", dishLabel: "主菜", style: "jp", mealFit: ["breakfast", "lunch"], timeMin: 10, keepDays: 2,
      shunIds: [], img: "https://picsum.photos/seed/en-msalmon/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 245, p: 24, f: 13, c: 4, saltG: 1.4, vitD: 70, vitC: 5, iron: 20, fiber: 2, calc: 14,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "甘塩鮭", qty: 1, unit: "切れ", aisle: "肉・魚" }, { name: "卵", qty: 1, unit: "個", aisle: "日配・乳製品" }],
      seasonings: [{ name: "無添加だしパック", qtyText: "少々" }],
      steps: ["鮭をグリルで7分焼き、卵1個でミニだし巻きを焼くだけ"]
    },
    { id: "rec-m-morning-egg", title: "ほうれん草とチーズの巣ごもり卵", dishType: "main", dishLabel: "主菜", style: "west", mealFit: ["breakfast", "lunch"], timeMin: 7, keepDays: 1,
      shunIds: ["horenso"], img: "https://picsum.photos/seed/en-megg/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 220, p: 15, f: 15, c: 5, saltG: 0.9, vitD: 25, vitC: 24, iron: 30, fiber: 14, calc: 26,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "卵", qty: 2, unit: "個", aisle: "日配・乳製品" }, { name: "ちぢみほうれん草", qty: 0.25, unit: "束", aisle: "青果" }, { name: "ピザ用チーズ", qty: 15, unit: "g", aisle: "日配・乳製品" }],
      seasonings: [{ name: "オリーブ油", qtyText: "小さじ1" }],
      steps: ["フライパンでほうれん草を炒めてくぼみに卵とチーズを落とし蓋して3分"]
    },
    { id: "rec-side-1", title: "規格外みかん＆白菜の塩麹コールスロー", dishType: "side", dishLabel: "副菜", style: "any", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 10, keepDays: 3,
      shunIds: ["mikan", "hakusai"], img: "https://picsum.photos/seed/en-rec4/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 95, p: 2, f: 5, c: 12, saltG: 0.7, vitD: 0, vitC: 42, iron: 10, fiber: 22, calc: 14,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "完熟みかん", qty: 1, unit: "個", aisle: "青果", priority: "high" }, { name: "霜降り白菜", qty: 0.1, unit: "玉", aisle: "青果" }],
      seasonings: [{ name: "塩麹", qtyText: "小さじ2" }, { name: "オリーブ油", qtyText: "小さじ2" }],
      steps: ["白菜を千切りにして塩麹を揉み込み、白いワタごとみかんとオリーブ油で和える"]
    },
    { id: "rec-side-2", title: "ちぢみほうれん草のごまおひたし", dishType: "side", dishLabel: "副菜", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 6, keepDays: 3,
      shunIds: ["horenso"], img: "https://picsum.photos/seed/dec-spinach/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 68, p: 4, f: 3, c: 5, saltG: 0.6, vitD: 0, vitC: 35, iron: 36, fiber: 20, calc: 18,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "ちぢみほうれん草", qty: 0.3, unit: "束", aisle: "青果" }],
      seasonings: [{ name: "しょうゆ", qtyText: "小さじ1" }, { name: "白ごま", qtyText: "小さじ2" }],
      steps: ["ほうれん草を30秒サッと茹でて冷水にとり、醤油とすりごまで和える"]
    },
    { id: "rec-side-3", title: "新れんこんのシャキシャキきんぴら", dishType: "side", dishLabel: "副菜", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 10, keepDays: 4,
      shunIds: ["renkon"], img: "https://picsum.photos/seed/dec-renkon/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 110, p: 2, f: 4, c: 17, saltG: 0.8, vitD: 0, vitC: 30, iron: 12, fiber: 24, calc: 10,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "新れんこん", qty: 80, unit: "g", aisle: "青果" }],
      seasonings: [{ name: "純正ごま油", qtyText: "小さじ1" }, { name: "しょうゆ", qtyText: "小さじ1.5" }, { name: "本みりん", qtyText: "小さじ1.5" }],
      steps: ["薄切りれんこんをごま油で炒め、醤油・みりんを照りよく絡める"]
    },
    { id: "rec-side-4", title: "ブロッコリーとゆで卵の塩麹サラダ", dishType: "side", dishLabel: "副菜", style: "west", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 8, keepDays: 2,
      shunIds: ["broccoli"], img: "https://picsum.photos/seed/dec-broccoli/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 125, p: 9, f: 7, c: 6, saltG: 0.6, vitD: 15, vitC: 58, iron: 18, fiber: 22, calc: 14,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冬ブロッコリー", qty: 0.25, unit: "株", aisle: "青果" }, { name: "卵", qty: 0.5, unit: "個", aisle: "日配・乳製品" }],
      seasonings: [{ name: "塩麹", qtyText: "小さじ1" }, { name: "オリーブ油", qtyText: "小さじ1" }],
      steps: ["2分蒸しブロッコリーとゆで卵を塩麹＋オリーブ油で和える"]
    },
    { id: "rec-soup-1", title: "冬大根と油揚げの定番みそ汁", dishType: "soup", dishLabel: "みそ汁・汁物", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 8, keepDays: 2,
      shunIds: ["daikon"], img: "https://picsum.photos/seed/en-miso1/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 78, p: 5, f: 3, c: 8, saltG: 1.2, vitD: 0, vitC: 12, iron: 14, fiber: 15, calc: 16,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冬大根", qty: 0.1, unit: "本", aisle: "青果" }, { name: "油揚げ", qty: 0.5, unit: "枚", aisle: "日配・乳製品" }],
      seasonings: [{ name: "無添加だしパック", qtyText: "1袋" }, { name: "熟成合わせみそ", qtyText: "大さじ1" }],
      steps: ["だし汁でいちょう切り大根と油揚げを5分煮て、火を止め味噌を溶く"]
    },
    { id: "rec-base-b", title: "鶏と冬大根の塩麹生姜スープ（分岐）", dishType: "soup", dishLabel: "みそ汁・汁物", style: "any", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 10, keepDays: 2,
      shunIds: ["daikon"], img: "https://picsum.photos/seed/en-rec2/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 145, p: 13, f: 5, c: 11, saltG: 1.1, vitD: 10, vitC: 20, iron: 14, fiber: 18, calc: 12,
      hasBranch: true, baseGroupId: "base-daikon-chicken", branchTitle: "主菜の共通ベースから5分で完成！",
      sharedSteps: ["大根1/2本と鶏もも肉を無添加だしで10分煮た共通ベースを使用"],
      branchPoint: "取り分けたベースに塩麹と生姜を足すだけで翌日の汁物が完成！",
      steps: ["塩麹大さじ1・おろし生姜小さじ1・刻みネギを加えて一煮立ち"], arrangeLinks: ["rec-base-a"],
      ingredients: [{ name: "冬大根", qty: 0.15, unit: "本", aisle: "青果" }, { name: "鶏もも肉", qty: 60, unit: "g", aisle: "肉・魚" }, { name: "長ねぎ", qty: 0.25, unit: "本", aisle: "青果" }],
      seasonings: [{ name: "塩麹", qtyText: "大さじ1" }, { name: "無添加だしパック", qtyText: "1袋" }]
    },
    { id: "rec-5", title: "新れんこんと豚のすりおろし保温とろみ汁", dishType: "soup", dishLabel: "みそ汁・汁物", style: "jp", mealFit: ["lunch", "dinner"], timeMin: 15, keepDays: 2,
      shunIds: ["renkon", "daikon"], img: "https://picsum.photos/seed/rec-renkonsoup/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 195, p: 11, f: 9, c: 16, saltG: 1.3, vitD: 8, vitC: 28, iron: 16, fiber: 26, calc: 14,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "豚バラ薄切り", qty: 50, unit: "g", aisle: "肉・魚" }, { name: "新れんこん", qty: 70, unit: "g", aisle: "青果" }],
      seasonings: [{ name: "熟成合わせみそ", qtyText: "大さじ1" }, { name: "無添加だしパック", qtyText: "1袋" }],
      steps: ["豚と薄切りれんこんを煮て味噌を溶き、最後にすりおろしれんこんでとろみ保温"]
    },
    { id: "rec-soup-tomato", title: "完熟トマトと豆腐の洋風コンソメみそ汁", dishType: "soup", dishLabel: "みそ汁・汁物", style: "west", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 8, keepDays: 1,
      shunIds: ["tomato"], img: "https://picsum.photos/seed/en-rec6/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 92, p: 6, f: 4, c: 9, saltG: 1.1, vitD: 0, vitC: 22, iron: 16, fiber: 16, calc: 18,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "完熟トマト", qty: 1, unit: "個", aisle: "青果" }, { name: "木綿豆腐", qty: 0.25, unit: "丁", aisle: "日配・乳製品" }],
      seasonings: [{ name: "熟成合わせみそ", qtyText: "大さじ0.8" }, { name: "オリーブ油", qtyText: "小さじ0.5" }],
      steps: ["だし汁でトマトと豆腐を3分煮て味噌を溶きオリーブ油を数滴"]
    },
    { id: "stp-rice", title: "ほかほか白米（茶碗1杯 150g）", dishType: "staple", dishLabel: "ご飯・主食", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 0, keepDays: 2,
      shunIds: [], img: "https://picsum.photos/seed/en-rice/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 234, p: 3.8, f: 0.5, c: 55.6, saltG: 0, vitD: 0, vitC: 0, iron: 4, fiber: 6, calc: 2,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "お米（白米）", qty: 65, unit: "g", aisle: "その他", priority: "high" }], seasonings: [],
      steps: ["炊きたてまたは冷凍ストックを温めていただく"]
    },
    { id: "stp-zakkoku", title: "十六雑穀ごはん（150g・食物繊維UP）", dishType: "staple", dishLabel: "ご飯・主食", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 0, keepDays: 2,
      shunIds: [], img: "https://picsum.photos/seed/en-zakkoku/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 242, p: 5.2, f: 1.2, c: 53.5, saltG: 0, vitD: 0, vitC: 0, iron: 14, fiber: 18, calc: 8,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "お米（白米）", qty: 55, unit: "g", aisle: "その他", priority: "high" }, { name: "国産雑穀ブレンド", qty: 10, unit: "g", aisle: "その他", priority: "high" }], seasonings: [],
      steps: ["白米に雑穀を混ぜて通常炊飯するだけ"]
    },
    { id: "stp-toast", title: "全粒粉トースト（6枚切 1枚）", dishType: "staple", dishLabel: "ご飯・主食", style: "west", mealFit: ["breakfast", "lunch"], timeMin: 3, keepDays: 3,
      shunIds: [], img: "https://picsum.photos/seed/en-toast/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 165, p: 6.2, f: 2.8, c: 29.0, saltG: 0.7, vitD: 0, vitC: 0, iron: 12, fiber: 16, calc: 6,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "全粒粉食パン", qty: 1, unit: "枚", aisle: "その他" }], seasonings: [],
      steps: ["トースターでこんがり焼く"]
    },
    { id: "stp-udon", title: "温かいうどん（1玉・消化◎）", dishType: "staple", dishLabel: "ご飯・主食", style: "jp", mealFit: ["lunch", "dinner"], timeMin: 5, keepDays: 1,
      shunIds: [], img: "https://picsum.photos/seed/en-udon/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 240, p: 6.5, f: 0.8, c: 51.0, saltG: 0.6, vitD: 0, vitC: 0, iron: 6, fiber: 8, calc: 4,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冷凍さぬきうどん", qty: 1, unit: "玉", aisle: "その他" }], seasonings: [],
      steps: ["レンジまたは熱湯で解凍し、鍋の〆や汁物と合わせる"]
    },
    { id: "rec-prep-1", title: "捨てない大根の葉とじゃこのふりかけ", dishType: "prep", dishLabel: "作り置き", style: "jp", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 8, keepDays: 5,
      shunIds: ["daikon"], img: "https://picsum.photos/seed/en-rec3/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 55, p: 4, f: 3, c: 4, saltG: 0.5, vitD: 22, vitC: 25, iron: 20, fiber: 14, calc: 35,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "冬大根の葉", qty: 0.3, unit: "本分", aisle: "青果" }, { name: "ちりめんじゃこ", qty: 15, unit: "g", aisle: "肉・魚", priority: "high" }],
      seasonings: [{ name: "純正ごま油", qtyText: "小さじ1" }, { name: "白ごま", qtyText: "小さじ1" }],
      steps: ["刻んだ大根の葉をごま油で炒め、じゃこ・白ごま・醤油で炒り上げる"]
    },
    { id: "rec-prep-2", title: "そのまま完熟みかん（VitC補給）", dishType: "prep", dishLabel: "作り置き", style: "any", mealFit: ["breakfast", "lunch", "dinner"], timeMin: 1, keepDays: 7,
      shunIds: ["mikan"], img: "https://picsum.photos/seed/dec-mikan/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 45, p: 0.7, f: 0.1, c: 11.5, saltG: 0, vitD: 0, vitC: 35, iron: 2, fiber: 14, calc: 4,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "完熟みかん", qty: 1, unit: "個", aisle: "青果", priority: "high" }], seasonings: [],
      steps: ["白い筋ごと美味しく食べて食物繊維＆ビタミンCチャージ"]
    },
    { id: "rec-prep-3", title: "はちみつゆず＆無糖ヨーグルト", dishType: "prep", dishLabel: "作り置き", style: "west", mealFit: ["breakfast", "lunch"], timeMin: 2, keepDays: 3,
      shunIds: ["yuzu"], img: "https://picsum.photos/seed/dec-yuzu/480/320", author: "EN•joy公式", isOfficial: true,
      kcal: 95, p: 4.5, f: 3.0, c: 12.0, saltG: 0.1, vitD: 0, vitC: 20, iron: 2, fiber: 4, calc: 26,
      hasBranch: false, baseGroupId: "", sharedSteps: [], branchPoint: "", arrangeLinks: [],
      ingredients: [{ name: "無糖ヨーグルト", qty: 100, unit: "g", aisle: "日配・乳製品" }, { name: "冬至ゆず", qty: 0.2, unit: "個", aisle: "青果" }],
      seasonings: [{ name: "国産純粋はちみつ", qtyText: "小さじ1" }],
      steps: ["無糖ヨーグルトにゆず皮とはちみつをかけるだけ"]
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
      img: SEC.sanitizeUrl(it.image_url || it.photo || it.img || "") || `https://picsum.photos/seed/en-s${i}/360/360`,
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
      img: SEC.sanitizeUrl(r.image_url || r.photo || r.img || "") || `https://picsum.photos/seed/en-r${i}/480/320`,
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
    let recipes = SEASON_RECIPES_SEED.map((x) => ({ ...x }));
    let newsList = Array.isArray(draft.season_news) ? draft.season_news : [];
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
        if (df && Array.isArray(df.news) && df.news.length) {
          newsList = df.news.map((n, idx) => ({
            id: "r2-nw-" + idx,
            date: SEC.sanitizePlainText(n.published || todayYmd(), 20),
            tag: SEC.sanitizePlainText(n.source || "農食ニュース", 24),
            title: SEC.sanitizePlainText(n.title || "", 90),
            summary: SEC.sanitizePlainText(n.summary || "", 240),
            source: "R2自動収集",
            url: SEC.sanitizeUrl(n.url || "")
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
      marcheEvents: Array.isArray(draft.season_marches) ? draft.season_marches : [],
      guides: [...SEASON_FALLBACK_GUIDES]
    };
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
      img: "https://picsum.photos/seed/ur-" + (Date.now() % 999) + "/480/320",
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
      arrangeLinks: [],
      ingredients,
      seasonings: [],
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
      extras: Array.isArray(m?.extras) ? m.extras.slice(0, 6).map((x) => SEC.sanitizePlainText(x, 48)).filter(Boolean) : []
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

  window.ENJOY_STORE = Object.freeze({
    getSeasonData,
    voteSeasonPhoto,
    submitSeasonPhoto,
    submitUserRecipe,
    saveWeeklyMenu,
    saveShoppingList,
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