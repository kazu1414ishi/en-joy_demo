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
  // 7-C. enLAB（3階層：親タイムラインIndex / LINE風トーク / 本格5タブ開発ルーム＋PID行動ログ）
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

  function normalizeDevRoom(raw) {
    const stepIdx = Math.max(0, Math.min(4, Number(raw?.stepIdx ?? 0)));
    const st = ENLAB_STEPS[stepIdx] || ENLAB_STEPS[0];
    return {
      id: raw?.id ? String(raw.id) : "dev-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      title: SEC.sanitizePlainText(raw?.title || "新しい商品企画", 80),
      publicPreview: raw?.publicPreview !== false,
      stepIdx,
      stepShort: st.short,
      stepLabel: raw?.stepLabel || st.label,
      progressPct: typeof raw?.progressPct === "number" ? raw.progressPct : st.pct,
      nextAction: SEC.sanitizePlainText(raw?.nextAction || "アイディアメモを整理する", 80),
      updatedAt: raw?.updatedAt || todayYmd(),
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
    return {
      id: raw?.id ? String(raw.id) : "thr-" + Date.now(),
      type,
      title: SEC.sanitizePlainText(raw?.title || "トークルーム", 60),
      subtitle: SEC.sanitizePlainText(raw?.subtitle || "", 60),
      partnerId: raw?.partnerId ? String(raw.partnerId) : "",
      members: Array.isArray(raw?.members) ? raw.members : [],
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

  // PID収束型・専属AIのための行動ログの器（Phase 1：TEAM_ONLY機密は含めず行動傾向のみ記録）
  function recordUserSignal(eventType, meta = {}) {
    const cleanType = SEC.sanitizePlainText(eventType || "", 40);
    if (!cleanType) return { ok: false };
    const entry = {
      id: "sig-" + Date.now(),
      type: cleanType,
      tab: SEC.sanitizePlainText(meta?.tab || "", 20),
      tag: SEC.sanitizePlainText(meta?.tag || "", 40),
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
    return {
      currentUserId: _sessionUser?.id || "me",
      diagType: _currentProfile?.diag_type || "",
      signalCount: Array.isArray(draft.ai_behavior_signals) ? draft.ai_behavior_signals.length : 0,
      threads,
      allRooms: flattenAllDevRooms(threads),
      makers: cloud.makers,
      likedMakerIds: Array.isArray(draft.liked_maker_ids) ? draft.liked_maker_ids : []
    };
  }

  function startDirectThread(maker) {
    if (!maker || !maker.id) return { ok: false, error: "相手が見つかりません" };
    recordUserSignal("enlab_start_dm", { tab: "enlab", tag: maker.role || "" });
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
        { id: myId, name: _currentProfile?.display_name || "あなた", roleLabel: "自分" },
        { id: maker.id, name: maker.name, roleLabel: maker.roleLabel || "つくり手" }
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

  function createDevRoomInThread(threadId, payload) {
    const cleanTitle = SEC.sanitizePlainText(payload?.title || "", 80);
    if (!cleanTitle) return { ok: false, error: "企画タイトルを入力してください" };
    recordUserSignal("enlab_create_room", { tab: "enlab", tag: threadId ? "team" : "solo" });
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
          members: [{ id: myId, name: _currentProfile?.display_name || "あなた", roleLabel: "自分" }],
          messages: [],
          dmViewerUserIds: [myId],
          devRooms: []
        });
        draft.enlab_threads.unshift(solo);
        targetIdx = 0;
      }
    }

    const cur = normalizeChatThread(draft.enlab_threads[targetIdx]);
    const myName = _currentProfile?.display_name || "あなた";
    const newRoom = normalizeDevRoom({
      id: "dev-" + Date.now(),
      title: cleanTitle,
      stepIdx: 0,
      nextAction: payload?.nextAction || "材料・ターゲット・想定価格をメモする",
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

  function promoteRoomToGroup(sourceThreadId, roomId, newMember, groupName) {
    if (!newMember || !newMember.id) return { ok: false, error: "追加するメンバーを選んでください" };
    recordUserSignal("enlab_promote_group", { tab: "enlab", tag: newMember.role || "" });
    if (ENV.isDemoMode() && window.ENJOY_DEMO_DB?.promoteRoomToGroup) {
      return window.ENJOY_DEMO_DB.promoteRoomToGroup(sourceThreadId, roomId, newMember, groupName);
    }

    const draft = loadDraftStore();
    const srcIdx = (draft.enlab_threads || []).findIndex((t) => t.id === sourceThreadId);
    if (srcIdx < 0) return { ok: false, error: "元のトークルームが見つかりません" };

    const src = normalizeChatThread(draft.enlab_threads[srcIdx]);
    const room = src.devRooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, error: "対象の開発ルームが見つかりません" };

    if (src.type === "group") {
      if (!src.members.some((m) => m.id === newMember.id)) {
        src.members.push({ id: newMember.id, name: newMember.name, roleLabel: newMember.roleLabel || "つくり手" });
        src.messages.push({
          id: "msg-" + Date.now(),
          author: "システム",
          body: `🤝 ${newMember.name}さんがグループに参加しました！`,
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
      : [{ id: myId, name: _currentProfile?.display_name || "あなた", roleLabel: "自分" }];
    if (!baseMembers.some((m) => m.id === newMember.id)) {
      baseMembers.push({ id: newMember.id, name: newMember.name, roleLabel: newMember.roleLabel || "つくり手" });
    }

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

  function applyDevRoomPatch(cur, patch, authorName) {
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
        cur.calendarEvents.push({
          id: "ev-" + Date.now(),
          date: evDate,
          title: evTitle
        });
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
          options: [
            { key: "A", label: optA, votes: 0 },
            { key: "B", label: optB, votes: 0 }
          ],
          myVote: ""
        });
      }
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
          totalMembers: Number(cur.agreement.totalMembers || 2),
          agreed: false
        };
      }
    }
    if (patch?.confirmAgreement) {
      cur.agreement.agreed = true;
      cur.agreement.agreedCount = Math.min(
        Number(cur.agreement.totalMembers || 2),
        Number(cur.agreement.agreedCount || 0) + 1
      );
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
    recordUserSignal("enlab_update_room", { tab: "enlab", tag: Object.keys(patch || {})[0] || "" });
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
    const updated = applyDevRoomPatch(normalizeDevRoom(thread.devRooms[rIdx]), patch, myName);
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

  window.ENJOY_STORE = Object.freeze({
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