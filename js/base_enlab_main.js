/* =========================================================
   EN•joy enLAB Main (js/base_enlab_main.js)
   ・第1階層：上タブ2つ（トークルーム ｜ さがす）
     ├ トークルーム（親Index）：既定は各開発ルームの最新2件コメント表示＋即返信タイムライン
     │   （カードタップで第3階層へ直結／切替で相手・グループ一覧／1人開発は直行）
     └ さがす：性格診断×行動ログの相性提案＋2列リスト⇄国土地理院淡色マップ
   ・第2階層：LINE風トーク画面（2人以上）
     └ 上タブ＆バナー非表示・ヘッダー極簡（名前＋右☰）・会話のみスクロール・下タブ直上固定入力
       右上☰で画面中央に「開発ルーム一覧ポップ＋新規作成（＋発展前1対1履歴※本人限定）」
   ・第3階層：本格フル画面「開発ルーム」（専用5タブ：ホーム/トーク/進行/ボード/詳細）
     └ カレンダー予定・非公開トーク（発言タップ→メモ/やること/なぜなぜ転記）・5ステップ進行・
       多数決・やること・11種ボード（決定メモ/市場/系統図/ポジショニング図/ゆる約束/原価粗利/
       試作A・B/ホワイトボード/なぜなぜ/食品表示/AIディア）・グループ発展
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
  let mainSubTab = "rooms";         // 'rooms' | 'search'
  let roomsViewMode = "timeline";   // 'timeline' | 'threads'
  let activeThreadId = "";          // 第2階層：LINE風トーク画面のID
  let centerPopOpen = false;        // 第2階層：右上☰の中央ポップアップ開閉

  // 第3階層：本格フル画面「開発ルーム」状態
  let activeWs = null;              // { threadId, roomId } | null
  let wsTab = "home";               // 'home' | 'talk' | 'progress' | 'board' | 'detail'
  let wsCalYear = new Date().getFullYear();
  let wsCalMonth = new Date().getMonth() + 1;
  let wsSelectedDate = todayYmd();

  // 「さがす」状態
  let makerMode = "list";           // 'list' | 'map'
  let makerFilterOpen = false;
  let makerQuery = "";
  let makerArea = "all";
  let makerRole = "all";
  let selectedMakerId = "";

  const STEPS_META = Object.freeze([
    {
      short: "タネ",
      icon: "🌱",
      label: "STEP 1：タネ",
      desc: "素材の強みや困りごとをメモに書き出し、方向性をゆるく固めよう。",
      links: [
        { board: "decision", label: "📌 ルーム内決定メモを整理" },
        { board: "aidea",    label: "✨ AIディアで切り口を広げる" }
      ]
    },
    {
      short: "企画原価",
      icon: "💰",
      label: "STEP 2：企画・原価設計",
      desc: "売価と原価率・ターゲットをざっくり固めよう。次の「試作」へ進むと試作A/B比較が活きてきます！",
      links: [
        { board: "cost",   label: "💰 原価・販路別粗利をシミュレーション" },
        { board: "market", label: "📊 市場・ポジショニングで刺さる理由を整理" }
      ]
    },
    {
      short: "試作",
      icon: "🧪",
      label: "STEP 3：試作テスト",
      desc: "小ロットで試作品を作り、配合・食感・コストをA/B比較して採用案を決めよう。",
      links: [
        { board: "proto", label: "🧪 試作A/B比較表で評価を記録" },
        { board: "why",   label: "❓ なぜなぜ分析で課題を根本解決" }
      ]
    },
    {
      short: "表示法規",
      icon: "📋",
      label: "STEP 4：表示・法規確認",
      desc: "食品表示ラベル・営業許可・賞味期限テスト・ゆる約束の合意を最終確認しよう。",
      links: [
        { board: "legal", label: "📋 食品表示・法規チェックリストを確認" },
        { board: "agree", label: "🤝 ゆる約束メモで役割・費用を合意" }
      ]
    },
    {
      short: "巣立ち",
      icon: "🚀",
      label: "STEP 5：巣立ち準備",
      desc: "マルシェのテスト販売・出品準備は万端！お客さんの反応を次の改善へ繋げよう。",
      links: [
        { board: "tree",  label: "🌿 系統図で当日の販売アクションを確認" },
        { board: "cost",  label: "💰 最終の販路別手残りをチェック" }
      ]
    }
  ]);

  const ROLE_META = Object.freeze({
    farm:    { label: "農家・一次産業", color: "#2F855A", mark: "農" },
    factory: { label: "加工・工房",     color: "#E06D1F", mark: "工" },
    design:  { label: "デザイン・印刷", color: "#7C3AED", mark: "デ" },
    shop:    { label: "販売・カフェ",   color: "#C2410C", mark: "店" },
    craft:   { label: "つくり手・特技", color: "#3D5245", mark: "技" }
  });

  const AREA_COORDS = Object.freeze({
    "枚方": [34.814, 135.650],
    "寝屋川": [34.766, 135.628],
    "交野": [34.788, 135.680],
    "高槻": [34.848, 135.617],
    "東大阪": [34.679, 135.601],
    "守口": [34.737, 135.564],
    "門真": [34.739, 135.587],
    "四條畷": [34.739, 135.639],
    "大東": [34.712, 135.623],
    "大阪": [34.694, 135.502],
    "京田辺": [34.815, 135.768],
    "宇治": [34.884, 135.800],
    "八幡": [34.876, 135.708],
    "京都": [35.012, 135.768],
    "神戸": [34.690, 135.196],
    "兵庫": [34.691, 135.183],
    "奈良": [34.685, 135.833],
    "滋賀": [35.004, 135.869]
  });

  const AREA_PRESETS = Object.freeze([
    { id: "all",    label: "すべての地域" },
    { id: "北河内", label: "北河内（枚方・寝屋川・交野）" },
    { id: "大阪",   label: "大阪府" },
    { id: "京都",   label: "京都府" }
  ]);

  function todayYmd() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function safeImgSrc(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^data:image\/(webp|png|jpeg|svg\+xml);/i.test(raw)) return raw;
    return SEC.sanitizeUrl(raw);
  }

  // フル画面開発ルーム(z:120)や中央ポップ(z:140)より必ず手前にモーダル＆トーストを表示
  function ensureModalAboveOverlay() {
    const bd = document.getElementById("commonModalBackdrop");
    if (bd) bd.style.zIndex = "220";
    const toast = document.getElementById("commonToast");
    if (toast) toast.style.zIndex = "260";
  }

  function openSafeModal(title, html, onMount) {
    ensureModalAboveOverlay();
    SHELL.openModal(title, html, onMount);
  }

  function resolveApproxLatLng(maker) {
    if (typeof maker.lat === "number" && typeof maker.lng === "number") {
      return [Math.round(maker.lat * 1000) / 1000, Math.round(maker.lng * 1000) / 1000];
    }
    const text = String(maker.area || "");
    const keys = Object.keys(AREA_COORDS).sort((a, b) => b.length - a.length);
    for (const k of keys) {
      if (text.includes(k)) return AREA_COORDS[k];
    }
    return null;
  }

  function matchesAreaPreset(areaText, preset) {
    if (preset === "all") return true;
    const raw = String(areaText || "");
    if (preset === "北河内") {
      return /枚方|寝屋川|交野|守口|門真|大東|四條畷|北河内/.test(raw);
    }
    return raw.includes(preset);
  }

  // 性格診断 × 行動傾向から相性スコア＆おすすめ理由を算出（Phase 1：ルール＋行動シグナル連動）
  function computeMakerMatch(maker, diagType, signalCount) {
    const baseMap = { factory: 94, design: 91, shop: 89, farm: 86, craft: 85 };
    let score = baseMap[maker.role] || 84;
    if (/枚方|寝屋川|交野|東大阪/.test(maker.area || "")) score += 3;
    if ((maker.tags || []).some((t) => /小ロット|試作|テスト/.test(t))) score += 2;
    score = Math.min(99, score + Math.min(2, Math.floor((signalCount || 0) / 5)));

    let reason = "近隣エリアで小ロット共創しやすい相手です";
    if (maker.role === "factory") reason = `${diagType || "計画派"}と好相性・小ロット加工テストが可能`;
    else if (maker.role === "design") reason = "初回マルシェ向けの小ロット包材・表示相談に強い";
    else if (maker.role === "shop") reason = "試食会・テスト販売棚でお客さんの声を集められる";
    else if (maker.role === "farm") reason = "同じ一次産業同士で共同出店・素材コラボが組みやすい";
    return { score, reason };
  }

  // ---------------------------------------------------------
  // 2. Leaflet 遅延ローダー（マップ初回タップ時のみ読み込み）
  // ---------------------------------------------------------
  let leafletLoadPromise = null;
  let leafletMap = null;
  let mapMarkers = [];

  function destroyMap() {
    if (leafletMap) {
      try { leafletMap.remove(); } catch {}
      leafletMap = null;
    }
    mapMarkers = [];
  }

  function ensureLeafletLoaded() {
    if (typeof window.L !== "undefined") return Promise.resolve(true);
    if (!navigator.onLine) return Promise.resolve(false);
    if (leafletLoadPromise) return leafletLoadPromise;

    leafletLoadPromise = new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        if (!ok) leafletLoadPromise = null;
        resolve(ok);
      };

      if (!document.getElementById("enjoyLeafletCss")) {
        const link = document.createElement("link");
        link.id = "enjoyLeafletCss";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.onload = () => done(typeof window.L !== "undefined");
      script.onerror = () => done(false);
      document.head.appendChild(script);

      setTimeout(() => done(typeof window.L !== "undefined"), 6000);
    });

    return leafletLoadPromise;
  }

  // ---------------------------------------------------------
  // 3. 第1階層①：親トーク（全体タイムライン最新2件＆即返信 / 相手別LINE一覧）
  // ---------------------------------------------------------
  function buildRoomsTier1Html(threads, allRooms) {
    const teamThreads = (threads || []).filter((t) => t.type === "dm" || t.type === "group");
    const sortedRooms = [...(allRooms || [])].sort((a, b) =>
      String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
    );

    const toolbar = `
      <div class="enlab-toolbar">
        <div class="enlab-seg" role="tablist" aria-label="表示切替">
          <button type="button" class="enlab-seg-btn ${roomsViewMode === "timeline" ? "active" : ""}" data-r-mode="timeline">全体タイムライン (${sortedRooms.length})</button>
          <button type="button" class="enlab-seg-btn ${roomsViewMode === "threads" ? "active" : ""}" data-r-mode="threads">相手・グループ (${teamThreads.length})</button>
        </div>

        <button type="button" class="enlab-new-btn" id="enlabSoloCreateBtn">＋ 1人で開発</button>
      </div>
    `;

    if (roomsViewMode === "threads") {
      if (!teamThreads.length) {
        return `
          ${toolbar}
          <div class="home-empty-card">
            <p style="margin:0;font-weight:800;">まだ相手とのトークがありません</p>
            <p class="muted-text" style="margin:0;">まずは「さがす」から気になるつくり手を見つけて、気軽な1対1トークから始めましょう。</p>
            <button type="button" class="btn btn-primary btn-sm" id="enlabGoSearchBtn">「さがす」を見る</button>
          </div>
        `;
      }

      return `
        ${toolbar}
        <div class="enlab-thread-list">
          ${teamThreads
            .map((th) => {
              const lastMsg = th.messages?.[th.messages.length - 1];
              const preview = lastMsg ? lastMsg.body : "まずは気軽に挨拶してみましょう";
              const devCnt = (th.devRooms || []).length;
              const isGroup = th.type === "group";
              const typeLabel = isGroup ? `グループ（${(th.members || []).length}人）` : "1対1トーク";

              return `
                <button type="button" class="enlab-thread-card" data-open-thread="${SEC.escapeHtml(th.id)}">
                  <div class="enlab-thread-ava ${isGroup ? "is-group" : ""}">
                    ${isGroup ? "群" : SEC.escapeHtml((th.title || "友").slice(0, 1))}
                  </div>
                  <div class="enlab-thread-main">
                    <div class="enlab-thread-top">
                      <span class="enlab-thread-name">${SEC.escapeHtml(th.title)}</span>
                      <span class="muted-text" style="font-size:11px;white-space:nowrap;">${SEC.escapeHtml(th.updatedAt || "")}</span>
                    </div>
                    <div class="enlab-thread-preview">${SEC.escapeHtml(preview)}</div>
                    <div class="enlab-tl-badges">
                      <span class="enlab-type-badge ${isGroup ? "is-group" : ""}">${SEC.escapeHtml(typeLabel)}</span>
                      ${devCnt > 0 ? `<span class="enlab-dev-count-badge">🧪 開発ルーム ${devCnt}件</span>` : ""}
                    </div>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
    }

    // 既定：全体タイムライン（各開発ルームの最新2件コメント表示＋即返信＋タップで開発ルーム直結）
    if (!sortedRooms.length) {
      return `
        ${toolbar}
        <div class="home-empty-card">
          <p style="margin:0;font-weight:800;">まだ進行中の開発ルームがありません</p>
          <p class="muted-text" style="margin:0;">右上の「＋ 1人で開発」ですぐ試作準備を始めるか、「さがす」から仲間とトークを始めましょう。</p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" id="enlabEmptySoloBtn">＋ 1人で開発を始める</button>
            <button type="button" class="btn btn-soft btn-sm" id="enlabGoSearchBtn">仲間をさがす</button>
          </div>
        </div>
      `;
    }

    return `
      ${toolbar}
      <div class="enlab-tl-list">
        ${sortedRooms
          .map((rm) => {
            const isSolo = rm.threadType === "solo";
            const isGroup = rm.threadType === "group";
            const typeText = isSolo
              ? "1人開発"
              : isGroup
                ? `グループ（${rm.memberCount || 3}人）`
                : `1対1・${rm.threadTitle || ""}`;
            const latest2 = (rm.messages || []).slice(-2);
            const key = `${rm.threadId}::${rm.id}`;

            return `
              <article class="enlab-tl-card">
                <button type="button" class="enlab-tl-head" data-enter-ws="${SEC.escapeHtml(key)}">
                  <div class="enlab-tl-meta-row">
                    <div class="enlab-tl-badges">
                      <span class="enlab-type-badge ${isGroup ? "is-group" : isSolo ? "is-solo" : ""}">${SEC.escapeHtml(typeText)}</span>
                      <span class="enlab-dev-count-badge">${SEC.escapeHtml(rm.stepShort || "タネ")} ${Number(rm.progressPct || 15)}%</span>
                    </div>
                    <span class="enlab-tl-enter">開発室へ ➔</span>
                  </div>
                  <div class="enlab-tl-title">${SEC.escapeHtml(rm.title)}</div>
                </button>

                <div class="enlab-tl-msgs" data-enter-ws="${SEC.escapeHtml(key)}">
                  ${
                    latest2.length
                      ? latest2
                          .map(
                            (m) => `
                            <div class="enlab-tl-msg-row ${m.isMine ? "is-mine" : ""}">
                              <div class="enlab-tl-msg-author">
                                <span>${SEC.escapeHtml(m.author || "メンバー")}</span>
                                <span>${SEC.escapeHtml(m.time || "")}</span>
                              </div>
                              <div class="enlab-tl-msg-body">${SEC.escapeHtml(m.body || "")}</div>
                            </div>
                          `
                          )
                          .join("")
                      : `<div class="muted-text" style="font-size:12px;padding:4px 2px;">まだコメントがありません。下からひとことメモを送れます。</div>`
                  }
                </div>

                <div class="enlab-tl-reply-bar">
                  <input type="text" class="enlab-tl-reply-in" data-tl-in="${SEC.escapeHtml(key)}" maxlength="400" placeholder="この開発ルームへすぐコメント..." />
                  <button type="button" class="enlab-tl-reply-btn" data-tl-send="${SEC.escapeHtml(key)}">送信</button>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 4. 第2階層：LINE風トーク画面（2人以上）＋ 右上☰中央ポップアップ
  // ---------------------------------------------------------
  function buildLineChatTier2Html(thread, allThreads, currentUserId) {
    const msgs = thread.messages || [];
    const devRooms = thread.devRooms || [];

    const parentDm =
      thread.type === "group" &&
      thread.parentDmId &&
      Array.isArray(thread.dmViewerUserIds) &&
      thread.dmViewerUserIds.includes(currentUserId)
        ? (allThreads || []).find((t) => t.id === thread.parentDmId)
        : null;

    const centerPopHtml = centerPopOpen
      ? `
        <div class="enlab-center-backdrop" id="enlabCenterBackdrop">
          <div class="enlab-center-pop" role="dialog" aria-modal="true" aria-label="開発ルーム一覧">
            <div class="enlab-center-pop-head">
              <strong style="font-size:15px;">🧪 開発ルーム一覧（${devRooms.length}件）</strong>
              <button type="button" class="icon-btn" id="enlabCenterPopClose" aria-label="閉じる">✕</button>
            </div>

            <div class="enlab-center-pop-body">
              ${
                devRooms.length
                  ? devRooms
                      .map(
                        (rm) => `
                        <button type="button" class="enlab-pop-room-item" data-enter-ws="${SEC.escapeHtml(thread.id)}::${SEC.escapeHtml(rm.id)}">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                            <span class="enlab-dev-count-badge">${SEC.escapeHtml(rm.stepLabel || "STEP 1：タネ")}</span>
                            <span class="muted-text" style="font-size:11px;font-weight:800;">${Number(rm.progressPct || 15)}% ➔</span>
                          </div>
                          <strong style="font-size:14px;color:var(--ink);">${SEC.escapeHtml(rm.title)}</strong>
                          <div class="enlab-prog-track"><i style="width:${Math.min(100, Number(rm.progressPct || 15))}%"></i></div>
                          <div class="muted-text" style="font-size:11.5px;">次：${SEC.escapeHtml(rm.nextAction || "")}</div>
                        </button>
                      `
                      )
                      .join("")
                  : `<div class="muted-text" style="text-align:center;padding:18px 8px;">まだこのトークに紐づく開発ルームがありません。<br/>下の「＋ 新規開発ルーム」から何個でも作れます。</div>`
              }
            </div>

            <div class="enlab-center-pop-foot">
              <button type="button" class="btn btn-primary btn-full" id="enlabPopNewDevBtn">＋ 新規開発ルームをつくる</button>
              ${
                parentDm
                  ? `<button type="button" class="btn btn-soft btn-full" id="enlabPopParentDmBtn" style="font-size:12px;">🔒 発展前の1対1トーク履歴を見る（本人限定）</button>`
                  : ""
              }
            </div>
          </div>
        </div>
      `
      : "";

    return `
      <div class="enlab-line-stage" id="enlabLineStage">
        <div class="enlab-line-head">
          <button type="button" class="enlab-pill-back" id="enlabLineBackBtn">← 一覧</button>
          <div class="enlab-line-title">${SEC.escapeHtml(thread.title)}</div>
          <button type="button" class="enlab-line-burger" id="enlabLineBurgerBtn" aria-label="開発ルーム一覧を開く">
            <span>☰</span>
            ${devRooms.length > 0 ? `<span class="enlab-line-burger-cnt">${devRooms.length}</span>` : ""}
          </button>
        </div>

        <div class="enlab-line-scroll" id="enlabLineScroll">
          ${
            msgs.length
              ? msgs
                  .map((m) => {
                    if (m.isSystem) {
                      return `<div class="enlab-bubble-row is-system"><span class="enlab-system-pill">${SEC.escapeHtml(m.body)}</span></div>`;
                    }
                    return `
                      <div class="enlab-bubble-row ${m.isMine ? "is-mine" : ""}">
                        <span class="muted-text" style="font-size:10.5px;padding:0 4px;">${SEC.escapeHtml(m.author)} ・ ${SEC.escapeHtml(m.time || "")}</span>
                        <div class="enlab-bubble">${SEC.escapeHtml(m.body)}</div>
                      </div>
                    `;
                  })
                  .join("")
              : `<div class="muted-text" style="text-align:center;padding:28px 10px;">まずは気軽に挨拶や雑談から始めましょう♪<br/>企画が浮かんだら右上の ☰ から開発ルームを作れます。</div>`
          }
        </div>

        <div class="enlab-line-composer">
          <input id="enlabLineInput" class="enlab-line-input" type="text" maxlength="500" placeholder="トークを送信..." />
          <button type="button" class="enlab-send-circle" id="enlabLineSendBtn">送信</button>
        </div>
      </div>
      ${centerPopHtml}
    `;
  }

  function openParentDmHistoryModal(parentDm) {
    if (!parentDm) return;
    const msgs = parentDm.messages || [];
    openSafeModal(
      `🔒 発展前の1対1トーク履歴（${parentDm.title}）`,
      `
        <p class="muted-text" style="margin:0;">※グループへ発展する前の2人だけの会話履歴です。後から参加したメンバーには表示されません。</p>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:52dvh;overflow-y:auto;padding:10px;border-radius:14px;background:#F4EFE6;border:1px solid var(--line);">
          ${msgs
            .map((m) => {
              if (m.isSystem) {
                return `<div class="enlab-bubble-row is-system"><span class="enlab-system-pill">${SEC.escapeHtml(m.body)}</span></div>`;
              }
              return `
                <div class="enlab-bubble-row ${m.isMine ? "is-mine" : ""}">
                  <span class="muted-text" style="font-size:10.5px;">${SEC.escapeHtml(m.author)} ・ ${SEC.escapeHtml(m.time || "")}</span>
                  <div class="enlab-bubble">${SEC.escapeHtml(m.body)}</div>
                </div>
              `;
            })
            .join("")}
        </div>
      `
    );
  }

  function openCreateDevRoomModal(threadOrNull) {
    const isSolo = !threadOrNull;
    openSafeModal(
      isSolo ? "1人で開発ルームをつくる" : `${threadOrNull.title} の中に開発ルームをつくる`,
      `
        <p class="muted-text" style="margin:0;">
          ${
            isSolo
              ? "トーク画面を挟まず、そのまま本格開発ルームへ入れます。後から仲間を招待してグループへ発展させることもできます。"
              : "このトークルームの中に商品企画ごとの開発ルームを作ります（同じ相手と複数作成OK）。"
          }
        </p>
        <div>
          <label for="enlabNewTitleIn" style="display:block;font-weight:800;margin-bottom:4px;">商品・企画タイトル</label>
          <input id="enlabNewTitleIn" class="field-input" type="text" maxlength="80" placeholder="例：北河内みかんの皮ごとクラフトシロップ" />
        </div>
        <div>
          <label for="enlabNewNextIn" style="display:block;font-weight:800;margin-bottom:4px;">最初の一歩（ネクストアクション）</label>
          <input id="enlabNewNextIn" class="field-input" type="text" maxlength="80" placeholder="例：原価とターゲット層をざっくり整理する" />
        </div>
        <div>
          <label for="enlabNewMemoIn" style="display:block;font-weight:800;margin-bottom:4px;">最初のアイディアメモ（任意）</label>
          <textarea id="enlabNewMemoIn" class="field-textarea" rows="3" maxlength="160" placeholder="活かしたい素材や狙いたい売り場を書き出しておけます"></textarea>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="enlabNewRoomSubmit">🧪 開発ルームを立ち上げる</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#enlabNewRoomSubmit")?.addEventListener("click", async () => {
          const res = STORE.createDevRoomInThread(isSolo ? "" : threadOrNull.id, {
            title: bodyEl.querySelector("#enlabNewTitleIn")?.value,
            nextAction: bodyEl.querySelector("#enlabNewNextIn")?.value,
            firstMemo: bodyEl.querySelector("#enlabNewMemoIn")?.value
          });
          if (res.ok && res.thread && res.room) {
            centerPopOpen = false;
            SHELL.closeModal();
            activeWs = { threadId: res.thread.id, roomId: res.room.id };
            wsTab = "home";
            SHELL.showToast("開発ルームを作成しました！");
            await renderEnlab();
          } else {
            SHELL.showToast(res.error || "作成できませんでした");
          }
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 5. 第3階層：本格フル画面「開発ルーム」（専用5タブ）
  // ---------------------------------------------------------
  function buildWsCalendarHtml(room) {
    const firstDay = new Date(wsCalYear, wsCalMonth - 1, 1);
    const startDow = firstDay.getDay();
    const daysInMonth = new Date(wsCalYear, wsCalMonth, 0).getDate();
    const prevMonthDays = new Date(wsCalYear, wsCalMonth - 1, 0).getDate();
    const todayStr = todayYmd();
    const events = room.calendarEvents || [];

    const cells = [];
    for (let i = startDow - 1; i >= 0; i -= 1) {
      cells.push({ day: prevMonthDays - i, out: true, ymd: "" });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const ymd = `${wsCalYear}-${String(wsCalMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, out: false, ymd });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: cells.length - (startDow + daysInMonth) + 1, out: true, ymd: "" });
    }

    const dayEvents = events.filter((e) => e.date === wsSelectedDate);
    const selLabel = wsSelectedDate ? wsSelectedDate.replace(/^\d{4}-0?(\d+)-0?(\d+)$/, "$1/$2") : "";

    return `
      <div class="enlab-ws-card">
        <div class="enlab-cal-head">
          <strong style="font-size:15px;">📅 ${wsCalYear}年${wsCalMonth}月</strong>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" class="enlab-ws-pill-btn" id="wsCalPrevBtn" aria-label="前の月">▲</button>
            <button type="button" class="enlab-ws-pill-btn" id="wsCalNextBtn" aria-label="次の月">▼</button>
            <button type="button" class="enlab-ws-pill-btn is-accent" id="wsAddCalEventBtn">＋予定</button>
          </div>
        </div>

        <div class="enlab-cal-grid">
          <div class="enlab-cal-dow is-sun">日</div>
          <div class="enlab-cal-dow">月</div>
          <div class="enlab-cal-dow">火</div>
          <div class="enlab-cal-dow">水</div>
          <div class="enlab-cal-dow">木</div>
          <div class="enlab-cal-dow">金</div>
          <div class="enlab-cal-dow is-sat">土</div>
          ${cells
            .map((c, idx) => {
              const dow = idx % 7;
              const hasEv = c.ymd && events.some((e) => e.date === c.ymd);
              const cls = [
                "enlab-cal-day",
                c.out ? "is-out" : "",
                dow === 0 ? "is-sun" : dow === 6 ? "is-sat" : "",
                c.ymd === wsSelectedDate ? "is-selected" : "",
                c.ymd === todayStr ? "is-today" : ""
              ]
                .filter(Boolean)
                .join(" ");
              return `
                <button type="button" class="${cls}" ${c.ymd ? `data-cal-date="${c.ymd}"` : "disabled"}>
                  <span class="cal-num">${c.day}</span>
                  ${hasEv ? `<span class="enlab-cal-dot"></span>` : ""}
                </button>
              `;
            })
            .join("")}
        </div>

        <div class="enlab-cal-bar" id="wsCalBarBtn">
          <span>
            ${
              dayEvents.length
                ? `${SEC.escapeHtml(selLabel)}：${SEC.escapeHtml(dayEvents.map((e) => e.title).join(" ／ "))}`
                : `${SEC.escapeHtml(selLabel)}：予定なし（タップで追加）`
            }
          </span>
          <span style="color:var(--accent);">＋</span>
        </div>
      </div>
    `;
  }

  function buildWsHomeHtml(room) {
    const msgs = room.messages || [];
    const lastMsg = msgs[msgs.length - 1];
    const openTodos = (room.todos || []).filter((t) => !t.done).length;
    const pollsCnt = (room.polls || []).length;

    return `
      ${buildWsCalendarHtml(room)}

      <div class="enlab-quick-grid">
        <button type="button" class="enlab-quick-card" data-ws-go="talk">
          <div class="enlab-quick-top">
            <span class="enlab-quick-icon">💬</span>
            <span class="enlab-quick-badge">🔒 ${msgs.length}件</span>
          </div>
          <strong style="font-size:15px;">トーク</strong>
          <span class="muted-text" style="font-size:12px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
            ${SEC.escapeHtml(lastMsg ? lastMsg.body : "この開発ルーム専用の非公開トーク")}
          </span>
        </button>

        <button type="button" class="enlab-quick-card" data-ws-go="progress">
          <div class="enlab-quick-top">
            <span class="enlab-quick-icon">☑️</span>
            <span class="enlab-quick-badge">${SEC.escapeHtml(room.stepShort || "タネ")}</span>
          </div>
          <strong style="font-size:15px;">進行</strong>
          <span class="muted-text" style="font-size:12px;line-height:1.45;">
            ロードマップ・やること${openTodos}件・多数決${pollsCnt}件
          </span>
        </button>

        <button type="button" class="enlab-quick-card" data-ws-go="board">
          <div class="enlab-quick-top">
            <span class="enlab-quick-icon">📋</span>
            <span class="enlab-quick-badge">11種</span>
          </div>
          <strong style="font-size:15px;">ボード</strong>
          <span class="muted-text" style="font-size:12px;line-height:1.45;">
            原価粗利・試作A/B・決定メモ・ゆる約束・AIディア
          </span>
        </button>

        <button type="button" class="enlab-quick-card" data-ws-go="detail">
          <div class="enlab-quick-top">
            <span class="enlab-quick-icon">⚙️</span>
            <span class="enlab-quick-badge">${room.publicPreview ? "公開ON" : "非公開"}</span>
          </div>
          <strong style="font-size:15px;">ルーム詳細</strong>
          <span class="muted-text" style="font-size:12px;line-height:1.45;">
            メンバー招待・グループ発展・外見え設定
          </span>
        </button>
      </div>
    `;
  }

  function buildWsTalkHtml(room) {
    const msgs = room.messages || [];
    return `
      <div class="enlab-ws-chat-feed" id="wsChatFeed">
        <div class="enlab-bubble-row is-system">
          <span class="enlab-system-pill">🔒 ルーム内限定トーク（外部へ自動公開されることはありません）</span>
        </div>

        ${
          msgs.length
            ? msgs
                .map(
                  (m) => `
                  <div class="enlab-bubble-row ${m.isMine ? "is-mine" : ""}">
                    <span class="muted-text" style="font-size:10.5px;padding:0 4px;">${SEC.escapeHtml(m.author)} ・ ${SEC.escapeHtml(m.time || "")}</span>
                    <div class="enlab-bubble is-tappable" data-pick-msg="${SEC.escapeHtml(m.id)}">${SEC.escapeHtml(m.body)}</div>
                  </div>
                `
                )
                .join("")
            : `<div class="muted-text" style="text-align:center;padding:24px 8px;">この商品の試作相談や連絡をここに集約できます。</div>`
        }

        <div class="muted-text" style="text-align:center;font-size:11.5px;padding:4px 0 8px;">
          💡 発言タップ → ルーム内メモ・やること・なぜなぜへ転記（完全非公開）
        </div>
      </div>

      <div class="enlab-ws-chat-bar">
        <div class="enlab-ws-chat-bar-inner">
          <button type="button" class="enlab-ws-plus-btn" id="wsQuickMemoBtn" title="決定メモ追加">📌</button>
          <button type="button" class="enlab-ws-plus-btn" id="wsQuickTodoBtn" title="やること追加">☑</button>
          <button type="button" class="enlab-ws-plus-btn" id="wsQuickPollBtn" title="多数決追加">⚖</button>
          <input id="wsRoomMsgIn" class="enlab-line-input" type="text" maxlength="500" placeholder="トークを送信..." />
          <button type="button" class="enlab-send-circle" id="wsRoomMsgSend">送信</button>
        </div>
      </div>
    `;
  }

  function buildWsProgressHtml(room) {
    const curIdx = Math.max(0, Math.min(4, Number(room.stepIdx || 0)));
    const st = STEPS_META[curIdx] || STEPS_META[0];
    const polls = room.polls || [];
    const todos = room.todos || [];

    return `
      <div class="enlab-ws-card">
        <div class="enlab-stepper">
          ${STEPS_META.map((s, idx) => {
            const cls = idx < curIdx ? "is-done" : idx === curIdx ? "is-cur" : "";
            return `
              <button type="button" class="enlab-step-node ${cls}" data-set-step="${idx}">
                <span class="enlab-step-circle">${idx < curIdx ? "✓" : s.icon}</span>
                <span class="enlab-step-lb">${SEC.escapeHtml(s.short)}</span>
              </button>
            `;
          }).join("")}
        </div>

        <div class="enlab-step-focus">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="enlab-dev-count-badge">いまここ</span>
            <span class="muted-text" style="font-size:12px;font-weight:800;">${curIdx + 1} / 5 ステップ</span>
          </div>
          <strong style="font-size:16px;">${st.icon} ${SEC.escapeHtml(st.label)}</strong>
          <p class="muted-text" style="margin:0;font-size:12.5px;line-height:1.55;">${SEC.escapeHtml(st.desc)}</p>

          ${st.links
            .map(
              (lk) => `
              <button type="button" class="enlab-step-link-btn" data-open-board="${lk.board}">
                <span>${SEC.escapeHtml(lk.label)}</span>
                <span style="color:var(--accent);">開く →</span>
              </button>
            `
            )
            .join("")}

          <div style="display:grid;grid-template-columns:auto 1fr;gap:8px;margin-top:2px;">
            <button type="button" class="btn btn-soft btn-sm" id="wsStepPrevBtn" ${curIdx === 0 ? "disabled" : ""}>← ${curIdx > 0 ? STEPS_META[curIdx - 1].short + "へ戻す" : "最初"}</button>
            <button type="button" class="btn btn-primary btn-sm" id="wsStepNextBtn" ${curIdx === 4 ? "disabled" : ""}>${curIdx < 4 ? `「${STEPS_META[curIdx + 1].short}」へ進む →` : "🎉 巣立ち準備完了"}</button>
          </div>
        </div>
      </div>

      <div class="enlab-ws-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:14.5px;">⚖️ ルーム内多数決（${polls.length}件）</strong>
          <button type="button" class="enlab-ws-pill-btn" id="wsNewPollBtn">＋ 新規多数決</button>
        </div>

        ${
          polls.length
            ? polls
                .map((p) => {
                  const total = (p.options || []).reduce((s, o) => s + Number(o.votes || 0), 0);
                  return `
                    <div style="display:flex;flex-direction:column;gap:7px;padding-top:4px;">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                        <strong style="font-size:13.5px;">${SEC.escapeHtml(p.title)}</strong>
                        <div style="display:flex;align-items:center;gap:6px;">
                          <span class="muted-text" style="font-size:11px;">${SEC.escapeHtml(p.deadlineLabel || "")}</span>
                          <button type="button" class="icon-btn" style="width:24px;height:24px;font-size:11px;" data-del-poll="${SEC.escapeHtml(p.id)}">✕</button>
                        </div>
                      </div>
                      ${(p.options || [])
                        .map((o) => {
                          const pct = total > 0 ? Math.round((Number(o.votes || 0) / total) * 100) : 0;
                          return `
                            <button type="button" class="enlab-poll-opt ${p.myVote === o.key ? "is-voted" : ""}" data-vote-poll="${SEC.escapeHtml(p.id)}::${SEC.escapeHtml(o.key)}">
                              <div class="enlab-poll-fill" style="width:${pct}%;"></div>
                              <span>${SEC.escapeHtml(o.label)}</span>
                              <span style="white-space:nowrap;">${pct}%（${Number(o.votes || 0)}票）</span>
                            </button>
                          `;
                        })
                        .join("")}
                    </div>
                  `;
                })
                .join("")
            : `<div class="muted-text" style="font-size:12px;">ラベル案や価格帯で迷ったら多数決を作ってすぐ決められます。</div>`
        }
      </div>

      <div class="enlab-ws-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:14.5px;">☑️ やることリスト（残 ${(todos || []).filter((t) => !t.done).length}件）</strong>
          <button type="button" class="enlab-ws-pill-btn" id="wsNewTodoBtn">＋ 追加</button>
        </div>

        ${
          todos.length
            ? `
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${todos
              .map(
                (t) => `
                <button type="button" class="enlab-check-row ${t.done ? "is-done" : ""}" data-toggle-todo="${SEC.escapeHtml(t.id)}">
                  <span style="text-align:left;font-size:13px;font-weight:700;${t.done ? "text-decoration:line-through;opacity:0.65;" : ""}">${t.done ? "✅" : "⬜"} ${SEC.escapeHtml(t.text)}</span>
                  <span class="muted-text" style="font-size:11px;white-space:nowrap;">${SEC.escapeHtml(t.assignee || "")}</span>
                </button>
              `
              )
              .join("")}
          </div>
        `
            : `<div class="muted-text" style="font-size:12px;">まだタスクがありません。トークの発言をタップして登録することもできます。</div>`
        }
      </div>
    `;
  }

  function buildWsBoardHtml(room) {
    const decCnt = (room.decisionMemos || []).length;
    const hasMarket = Boolean(room.marketPos?.target || room.marketPos?.reason);
    const treeCnt = (room.treeGoals || []).length;
    const posCnt = (room.posPoints || []).length;
    const ag = room.agreement || { agreedCount: 0, totalMembers: 2 };
    const abCnt = (room.protoAB || []).length;
    const noteCnt = (room.boardNotes || []).length;
    const whyCnt = (room.whyList || []).length;
    const doneChk = (room.checks || []).filter((c) => c.done).length;
    const allChk = (room.checks || []).length || 7;
    const aiCnt = (room.aiIdeas || []).length;

    return `
      <div class="enlab-board-sec-head">
        <span>💡 コンセプト・企画</span>
        <span class="muted-text" style="font-size:12px;">5個</span>
      </div>
      <div class="enlab-board-cards">
        <button type="button" class="enlab-bcard" data-open-board="decision">
          <div class="enlab-quick-top"><span>📌</span><span class="enlab-quick-badge">${decCnt}件</span></div>
          <div class="enlab-bcard-title">ルーム内決定メモ</div>
          <div class="enlab-bcard-desc">外部非公開・チームで決まった方針の記録</div>
        </button>

        <button type="button" class="enlab-bcard" data-open-board="market">
          <div class="enlab-quick-top"><span>📊</span><span class="enlab-quick-badge">${hasMarket ? "入力済" : "未入力"}</span></div>
          <div class="enlab-bcard-title">市場・ポジショニング</div>
          <div class="enlab-bcard-desc">ターゲット・競合・選ばれる理由・価格帯設計</div>
        </button>

        <button type="button" class="enlab-bcard" data-open-board="tree">
          <div class="enlab-quick-top"><span>🌿</span><span class="enlab-quick-badge">${treeCnt}方針</span></div>
          <div class="enlab-bcard-title">系統図（手段展開）</div>
          <div class="enlab-bcard-desc">目的→大方針→具体アクションを整理し実行へ直結</div>
        </button>

        <button type="button" class="enlab-bcard" data-open-board="posmap">
          <div class="enlab-quick-top"><span>🎯</span><span class="enlab-quick-badge">${posCnt}点配置</span></div>
          <div class="enlab-bcard-title">ポジショニング図</div>
          <div class="enlab-bcard-desc">2軸マップ上で自社商品と競合の勝ち筋を可視化</div>
        </button>

        <button type="button" class="enlab-bcard" data-open-board="agree">
          <div class="enlab-quick-top"><span>🤝</span><span class="enlab-quick-badge">${ag.agreedCount || 0}/${ag.totalMembers || 2}合意</span></div>
          <div class="enlab-bcard-title">ゆる約束メモ</div>
          <div class="enlab-bcard-desc">試作費・利益分配・レシピ権利を揉める前に1枚で合意</div>
        </button>
      </div>

      <div class="enlab-board-sec-head" style="margin-top:4px;">
        <span>💰 原価・試作テスト</span>
        <span class="muted-text" style="font-size:12px;">2個</span>
      </div>
      <div class="enlab-board-cards">
        <button type="button" class="enlab-bcard is-featured" data-open-board="cost">
          <div class="enlab-quick-top"><span>💰</span><span class="enlab-quick-badge">☆おすすめ</span></div>
          <div class="enlab-bcard-title">原価・販路別粗利</div>
          <div class="enlab-bcard-desc">原価率・損益分岐点・マルシェ/EC/卸の手残り比較</div>
        </button>

        <button type="button" class="enlab-bcard" data-open-board="proto">
          <div class="enlab-quick-top"><span>🧪</span><span class="enlab-quick-badge">${abCnt}案</span></div>
          <div class="enlab-bcard-title">試作A/B比較表</div>
          <div class="enlab-bcard-desc">配合・原価・評価・感想メモの比較＆採用管理</div>
        </button>
      </div>

      <div class="enlab-board-sec-head" style="margin-top:4px;">
        <span>🔍 原因分析・法規・専属AI</span>
        <span class="muted-text" style="font-size:12px;">4個</span>
      </div>
      <div class="enlab-board-cards">
        <button type="button" class="enlab-bcard" data-open-board="whiteboard">
          <div class="enlab-quick-top"><span>🎨</span><span class="enlab-quick-badge">付箋${noteCnt}</span></div>
          <div class="enlab-bcard-title">ホワイトボード</div>
          <div class="enlab-bcard-desc">チーム共通のアイデア付箋・デザイン方針ボード</div>
        </button>

        <button type="button" class="enlab-bcard" data-open-board="why">
          <div class="enlab-quick-top"><span>❓</span><span class="enlab-quick-badge">${whyCnt}課題</span></div>
          <div class="enlab-bcard-title">なぜなぜ分析</div>
          <div class="enlab-bcard-desc">試作・コスト課題を掘り下げ根本対策を即タスク化</div>
        </button>

        <button type="button" class="enlab-bcard" data-open-board="legal">
          <div class="enlab-quick-top"><span>📋</span><span class="enlab-quick-badge">${doneChk}/${allChk}</span></div>
          <div class="enlab-bcard-title">食品表示・法規</div>
          <div class="enlab-bcard-desc">原材料・アレルゲン・賞味期限・営業許可チェック</div>
        </button>

        <button type="button" class="enlab-bcard is-featured" data-open-board="aidea">
          <div class="enlab-quick-top"><span>✨</span><span class="enlab-quick-badge">AI ${aiCnt}案</span></div>
          <div class="enlab-bcard-title">AIディア（専属AI）</div>
          <div class="enlab-bcard-desc">行動学習×開発ログから次の一手・企画案を出力</div>
        </button>
      </div>
    `;
  }

  function buildWsDetailHtml(thread, room, allThreads, currentUserId) {
    const members = thread.members || [];
    const parentDm =
      thread.type === "group" &&
      thread.parentDmId &&
      Array.isArray(thread.dmViewerUserIds) &&
      thread.dmViewerUserIds.includes(currentUserId)
        ? (allThreads || []).find((t) => t.id === thread.parentDmId)
        : null;

    return `
      <div class="enlab-ws-card">
        <strong style="font-size:15px;">⚙️ ルーム設定 ＆ 公開範囲</strong>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:var(--surface-soft);">
          <div>
            <strong style="font-size:13px;">外見え（進捗サマリー公開）</strong>
            <div class="muted-text" style="font-size:11.5px;">ONでも原価・配合・非公開トークは外部に出ません</div>
          </div>
          <button type="button" class="enlab-ws-pill-btn ${room.publicPreview ? "is-accent" : ""}" id="wsTogglePublicBtn">
            ${room.publicPreview ? "公開 ON" : "非公開"}
          </button>
        </div>

        <button type="button" class="btn btn-soft btn-full" id="wsOpenPreviewFromDetailBtn">👁 外からどう見えるか確認する</button>
      </div>

      <div class="enlab-ws-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:15px;">👥 参加メンバー（${members.length}人）</strong>
          <button type="button" class="btn btn-primary btn-sm" id="wsInviteMemberBtn">＋ メンバー招待</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;">
          ${members
            .map(
              (m) => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 11px;border-radius:11px;border:1px solid var(--line);background:#FFFDF9;">
                <strong style="font-size:13px;">${SEC.escapeHtml(m.name)}</strong>
                <span class="enlab-type-badge">${SEC.escapeHtml(m.roleLabel || "メンバー")}</span>
              </div>
            `
            )
            .join("")}
        </div>

        <p class="muted-text" style="margin:0;font-size:11.5px;">
          ${
            thread.type === "group"
              ? "さらに新しいつくり手メンバーをこの開発グループへ追加できます。"
              : "新しいメンバーを招待すると、この開発ルームを引き継いだグループトークへ発展します（元の1対1履歴は当事者限定）。"
          }
        </p>

        ${
          parentDm
            ? `<button type="button" class="btn btn-soft btn-full" id="wsOpenParentDmBtn">🔒 発展前の1対1トーク履歴を見る（本人限定）</button>`
            : ""
        }
      </div>

      ${
        thread.type !== "solo"
          ? `<button type="button" class="btn btn-soft btn-full" id="wsBackToLineBtn">💬 親のLINEトーク画面へ移動する</button>`
          : ""
      }
    `;
  }

  function buildWorkspaceTier3Html(thread, room, allThreads, currentUserId) {
    const isHome = wsTab === "home";
    const isTalk = wsTab === "talk";
    const tabTitles = {
      home: room.title,
      talk: "💬 トーク（非公開）",
      progress: "☑️ 進行・ロードマップ",
      board: "📋 開発ボード一覧（11）",
      detail: "⚙️ ルーム詳細"
    };

    let rightBtnHtml = `<button type="button" class="enlab-ws-pill-btn" id="wsCloseOverlayBtn" aria-label="閉じる">✕</button>`;
    if (isHome) {
      rightBtnHtml = `<button type="button" class="enlab-ws-pill-btn" id="wsOuterPreviewBtn">👁 外見え</button>`;
    } else if (wsTab === "board") {
      rightBtnHtml = `<button type="button" class="enlab-ws-pill-btn is-accent" id="wsBoardQuickAddBtn">＋ 追加</button>`;
    }

    let contentHtml = "";
    if (wsTab === "home") contentHtml = `<div class="enlab-ws-inner">${buildWsHomeHtml(room)}</div>`;
    else if (wsTab === "talk") contentHtml = buildWsTalkHtml(room);
    else if (wsTab === "progress") contentHtml = `<div class="enlab-ws-inner">${buildWsProgressHtml(room)}</div>`;
    else if (wsTab === "board") contentHtml = `<div class="enlab-ws-inner">${buildWsBoardHtml(room)}</div>`;
    else contentHtml = `<div class="enlab-ws-inner">${buildWsDetailHtml(thread, room, allThreads, currentUserId)}</div>`;

    return `
      <div class="enlab-ws-overlay" id="enlabWsOverlay">
        <header class="enlab-ws-head">
          <button type="button" class="enlab-ws-pill-btn" id="wsHeadLeftBtn">
            ${isHome ? "← 一覧" : "← ホーム"}
          </button>
          <div class="enlab-ws-title">${SEC.escapeHtml(tabTitles[wsTab] || room.title)}</div>
          ${rightBtnHtml}
        </header>

        <div class="enlab-ws-main ${isTalk ? "is-chat-mode" : ""}">
          ${contentHtml}
        </div>

        <nav class="enlab-ws-nav" aria-label="開発ルームナビ">
          <div class="enlab-ws-nav-inner">
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "home" ? "active" : ""}" data-ws-tab="home"><span class="ws-ic">🏠</span><span class="ws-lb">ホーム</span></button>
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "talk" ? "active" : ""}" data-ws-tab="talk"><span class="ws-ic">💬</span><span class="ws-lb">トーク</span></button>
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "progress" ? "active" : ""}" data-ws-tab="progress"><span class="ws-ic">☑️</span><span class="ws-lb">進行</span></button>
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "board" ? "active" : ""}" data-ws-tab="board"><span class="ws-ic">📋</span><span class="ws-lb">ボード</span></button>
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "detail" ? "active" : ""}" data-ws-tab="detail"><span class="ws-ic">⚙️</span><span class="ws-lb">詳細</span></button>
          </div>
        </nav>
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 6. 開発ルーム内モーダル群（外見え・予定・発言転記・多数決・11種ボード）
  // ---------------------------------------------------------
  function openOuterPreviewModal(room) {
    openSafeModal(
      "👁 外見えプレビュー（一般ユーザー表示）",
      `
        <div class="card" style="background:var(--surface-soft);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span class="enlab-dev-count-badge">${SEC.escapeHtml(room.stepLabel)}</span>
            <span class="muted-text" style="font-size:11.5px;">${room.publicPreview ? "公開ON" : "現在非公開"}</span>
          </div>
          <strong style="font-size:16px;">${SEC.escapeHtml(room.title)}</strong>
          <div class="enlab-prog-track" style="margin:8px 0;"><i style="width:${Math.min(100, Number(room.progressPct || 15))}%"></i></div>
          <p class="muted-text" style="margin:0;font-size:12.5px;">ターゲット：${SEC.escapeHtml(room.marketPos?.target || "準備中")}</p>
        </div>
        <p class="muted-text" style="margin:0;font-size:12px;">🔒 非公開保護（TEAM_ONLY）：原価計算・レシピ配合・ゆる約束メモ・ルーム内トーク・なぜなぜ分析は外部へ一切公開されません。</p>
      `
    );
  }

  function openAddCalEventModal(threadId, room) {
    const existing = (room.calendarEvents || []).filter((e) => e.date === wsSelectedDate);
    openSafeModal(
      `📅 ${wsSelectedDate} の予定`,
      `
        ${
          existing.length
            ? `
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${existing
              .map(
                (ev) => `
                <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:10px;border:1px solid var(--line);">
                  <strong style="font-size:13px;">${SEC.escapeHtml(ev.title)}</strong>
                  <button type="button" class="btn btn-soft btn-sm" style="min-height:26px;padding:2px 8px;font-size:11px;" data-del-ev="${SEC.escapeHtml(ev.id)}">削除</button>
                </div>
              `
              )
              .join("")}
          </div>
        `
            : ""
        }
        <div>
          <label for="wsEvDateIn" style="display:block;font-weight:800;margin-bottom:4px;">日付</label>
          <input id="wsEvDateIn" class="field-input" type="date" value="${SEC.escapeHtml(wsSelectedDate)}" />
        </div>
        <div>
          <label for="wsEvTitleIn" style="display:block;font-weight:800;margin-bottom:4px;">予定タイトル</label>
          <input id="wsEvTitleIn" class="field-input" type="text" maxlength="60" placeholder="例：サンプル試食レビュー・ラベル入稿" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="wsSaveEvBtn">予定を追加する</button>
      `,
      (bodyEl) => {
        bodyEl.querySelectorAll("[data-del-ev]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            STORE.updateDevRoom(threadId, room.id, { removeCalendarEventId: btn.getAttribute("data-del-ev") });
            SHELL.closeModal();
            SHELL.showToast("予定を削除しました");
            await renderEnlab();
          });
        });
        bodyEl.querySelector("#wsSaveEvBtn")?.addEventListener("click", async () => {
          const date = bodyEl.querySelector("#wsEvDateIn")?.value || wsSelectedDate;
          const title = bodyEl.querySelector("#wsEvTitleIn")?.value || "";
          if (!title.trim()) return SHELL.showToast("予定タイトルを入力してください");
          wsSelectedDate = date;
          STORE.updateDevRoom(threadId, room.id, { addCalendarEvent: { date, title } });
          SHELL.closeModal();
          SHELL.showToast("カレンダーに予定を追加しました");
          await renderEnlab();
        });
      }
    );
  }

  function openMessageConvertModal(threadId, roomId, msg) {
    openSafeModal(
      "💡 発言をボード・タスクへ転記（非公開）",
      `
        <div class="card" style="background:var(--surface-soft);padding:10px 12px;">
          <div class="muted-text" style="font-size:11px;margin-bottom:3px;">${SEC.escapeHtml(msg.author)}</div>
          <div style="font-size:13px;">${SEC.escapeHtml(msg.body)}</div>
        </div>
        <button type="button" class="btn btn-soft btn-full" id="wsConvMemo">📌 ルーム内決定メモへ登録</button>
        <button type="button" class="btn btn-soft btn-full" id="wsConvTodo">☑️ やることリストへ登録</button>
        <button type="button" class="btn btn-soft btn-full" id="wsConvWhy">❓ なぜなぜ分析の課題へ登録</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#wsConvMemo")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, { addDecisionMemo: msg.body });
          SHELL.closeModal();
          SHELL.showToast("ルーム内決定メモへ転記しました");
          await renderEnlab();
        });
        bodyEl.querySelector("#wsConvTodo")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, { addTodo: { text: msg.body.slice(0, 90), assignee: msg.author } });
          SHELL.closeModal();
          SHELL.showToast("やることリストへ転記しました");
          await renderEnlab();
        });
        bodyEl.querySelector("#wsConvWhy")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, { addWhy: { problem: msg.body.slice(0, 110), whys: [], countermeasure: "検討中" } });
          SHELL.closeModal();
          SHELL.showToast("なぜなぜ分析へ転記しました");
          await renderEnlab();
        });
      }
    );
  }

  function openAddPollModal(threadId, roomId) {
    openSafeModal(
      "⚖️ 新規多数決をつくる",
      `
        <div>
          <label for="wsPollTitleIn" style="display:block;font-weight:800;margin-bottom:4px;">決めたいテーマ</label>
          <input id="wsPollTitleIn" class="field-input" type="text" maxlength="60" placeholder="例：初回販売の価格設定" />
        </div>
        <div>
          <label for="wsPollOptA" style="display:block;font-weight:800;margin-bottom:4px;">案A</label>
          <input id="wsPollOptA" class="field-input" type="text" maxlength="50" placeholder="例：480円（手に取りやすさ重視）" />
        </div>
        <div>
          <label for="wsPollOptB" style="display:block;font-weight:800;margin-bottom:4px;">案B</label>
          <input id="wsPollOptB" class="field-input" type="text" maxlength="50" placeholder="例：580円（ギフト感・粗利重視）" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="wsCreatePollSubmit">多数決を開始する</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#wsCreatePollSubmit")?.addEventListener("click", async () => {
          const title = bodyEl.querySelector("#wsPollTitleIn")?.value || "";
          const optA = bodyEl.querySelector("#wsPollOptA")?.value || "";
          const optB = bodyEl.querySelector("#wsPollOptB")?.value || "";
          if (!title.trim() || !optA.trim() || !optB.trim()) {
            return SHELL.showToast("テーマと2つの案を入力してください");
          }
          STORE.updateDevRoom(threadId, roomId, { addPoll: { title, optA, optB } });
          SHELL.closeModal();
          SHELL.showToast("多数決を作成しました");
          await renderEnlab();
        });
      }
    );
  }

  function openAddTodoModal(threadId, roomId) {
    openSafeModal(
      "☑️ やることを追加",
      `
        <div>
          <label for="wsTodoTextIn" style="display:block;font-weight:800;margin-bottom:4px;">やること内容</label>
          <input id="wsTodoTextIn" class="field-input" type="text" maxlength="100" placeholder="例：クラフト袋サンプル50枚を発注する" />
        </div>
        <div>
          <label for="wsTodoWhoIn" style="display:block;font-weight:800;margin-bottom:4px;">担当（任意）</label>
          <input id="wsTodoWhoIn" class="field-input" type="text" maxlength="30" placeholder="空欄なら自分" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="wsAddTodoSubmit">追加する</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#wsAddTodoSubmit")?.addEventListener("click", async () => {
          const text = bodyEl.querySelector("#wsTodoTextIn")?.value || "";
          if (!text.trim()) return SHELL.showToast("内容を入力してください");
          STORE.updateDevRoom(threadId, roomId, {
            addTodo: { text, assignee: bodyEl.querySelector("#wsTodoWhoIn")?.value || "" }
          });
          SHELL.closeModal();
          SHELL.showToast("やることを追加しました");
          await renderEnlab();
        });
      }
    );
  }

  async function openBoardDetailModal(threadId, roomId, boardKey) {
    const data = await STORE.getEnlabData();
    const thread = (data.threads || []).find((t) => t.id === threadId);
    const room = (thread?.devRooms || []).find((r) => r.id === roomId);
    if (!room) return;

    const reopen = async () => {
      await renderEnlab();
      openBoardDetailModal(threadId, roomId, boardKey);
    };

    if (boardKey === "decision") {
      const list = room.decisionMemos || [];
      openSafeModal(
        "📌 ルーム内決定メモ（非公開）",
        `
          <div style="display:flex;gap:6px;">
            <input id="bdDecIn" class="field-input" type="text" maxlength="180" placeholder="決まった方針を記録する" />
            <button type="button" class="btn btn-primary btn-sm" id="bdDecAdd">追加</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${
              list.length
                ? list
                    .map(
                      (m) => `
                      <div class="card" style="padding:10px 12px;display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                        <div>
                          <div style="font-size:13px;font-weight:700;">${SEC.escapeHtml(m.text)}</div>
                          <div class="muted-text" style="font-size:11px;margin-top:2px;">${SEC.escapeHtml(m.date || "")}</div>
                        </div>
                        <button type="button" class="btn btn-soft btn-sm" style="min-height:26px;padding:2px 8px;font-size:11px;" data-del-dec="${SEC.escapeHtml(m.id)}">削除</button>
                      </div>
                    `
                    )
                    .join("")
                : `<div class="muted-text" style="text-align:center;padding:12px;">まだ決定メモがありません</div>`
            }
          </div>
        `,
        (b) => {
          b.querySelector("#bdDecAdd")?.addEventListener("click", () => {
            const v = b.querySelector("#bdDecIn")?.value || "";
            if (!v.trim()) return;
            STORE.updateDevRoom(threadId, roomId, { addDecisionMemo: v });
            reopen();
          });
          b.querySelectorAll("[data-del-dec]").forEach((btn) => {
            btn.addEventListener("click", () => {
              STORE.updateDevRoom(threadId, roomId, { removeDecisionMemoId: btn.getAttribute("data-del-dec") });
              reopen();
            });
          });
        }
      );
      return;
    }

    if (boardKey === "market") {
      const mp = room.marketPos || {};
      openSafeModal(
        "📊 市場・ポジショニング",
        `
          <div><label style="font-weight:800;font-size:12px;">ターゲット顧客</label><input id="bdMpTarget" class="field-input" value="${SEC.escapeHtml(mp.target || "")}" /></div>
          <div><label style="font-weight:800;font-size:12px;">想定競合</label><input id="bdMpComp" class="field-input" value="${SEC.escapeHtml(mp.competitors || "")}" /></div>
          <div><label style="font-weight:800;font-size:12px;">選ばれる理由（強み）</label><textarea id="bdMpReason" class="field-textarea" rows="3">${SEC.escapeHtml(mp.reason || "")}</textarea></div>
          <div><label style="font-weight:800;font-size:12px;">想定価格帯</label><input id="bdMpPrice" class="field-input" value="${SEC.escapeHtml(mp.priceRange || "")}" /></div>
          <button type="button" class="btn btn-primary btn-full" id="bdMpSave">保存する</button>
        `,
        (b) => {
          b.querySelector("#bdMpSave")?.addEventListener("click", async () => {
            STORE.updateDevRoom(threadId, roomId, {
              marketPos: {
                target: b.querySelector("#bdMpTarget")?.value || "",
                competitors: b.querySelector("#bdMpComp")?.value || "",
                reason: b.querySelector("#bdMpReason")?.value || "",
                priceRange: b.querySelector("#bdMpPrice")?.value || ""
              }
            });
            SHELL.showToast("市場・ポジショニングを保存しました");
            SHELL.closeModal();
            await renderEnlab();
          });
        }
      );
      return;
    }

    if (boardKey === "tree") {
      const list = room.treeGoals || [];
      openSafeModal(
        "🌿 系統図（目的→具体アクション）",
        `
          <div><input id="bdTreeGoal" class="field-input" placeholder="大方針（例：初日で30袋完売）" /></div>
          <div style="display:flex;gap:6px;">
            <input id="bdTreeAct" class="field-input" placeholder="具体アクション（例：試食カップ50個用意）" />
            <button type="button" class="btn btn-primary btn-sm" id="bdTreeAdd">追加</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${list
              .map(
                (t) => `
                <div class="card" style="padding:10px 12px;">
                  <div style="font-size:12px;font-weight:900;color:var(--green);">🎯 ${SEC.escapeHtml(t.goal)}</div>
                  <div style="font-size:13px;margin-top:3px;">↳ ${SEC.escapeHtml(t.action)}</div>
                </div>
              `
              )
              .join("") || `<div class="muted-text" style="text-align:center;padding:10px;">まだ系統図がありません</div>`}
          </div>
        `,
        (b) => {
          b.querySelector("#bdTreeAdd")?.addEventListener("click", () => {
            const goal = b.querySelector("#bdTreeGoal")?.value || "";
            const action = b.querySelector("#bdTreeAct")?.value || "";
            if (!goal.trim() || !action.trim()) return SHELL.showToast("大方針と具体アクションを入力してください");
            STORE.updateDevRoom(threadId, roomId, { addTreeGoal: { goal, action } });
            reopen();
          });
        }
      );
      return;
    }

    if (boardKey === "posmap") {
      const pts = room.posPoints || [];
      openSafeModal(
        "🎯 ポジショニング図（勝ち筋マップ）",
        `
          <p class="muted-text" style="margin:0;font-size:12px;">縦軸：無添加・素材感（上ほど高い） ／ 横軸：ギフト・こだわり価格帯（右ほど高い）</p>
          <div class="enlab-pos-canvas">
            ${pts
              .map(
                (p) => `<div class="enlab-pos-dot ${p.isSelf ? "is-self" : ""}" style="left:${Math.max(12, Math.min(88, Number(p.x || 50)))}%;bottom:${Math.max(10, Math.min(88, Number(p.y || 50)))}%;">${SEC.escapeHtml(p.name)}</div>`
              )
              .join("")}
          </div>
        `
      );
      return;
    }

    if (boardKey === "agree") {
      const ag = room.agreement || { rev: 1, text: "", agreed: false, agreedCount: 0, totalMembers: 2 };
      openSafeModal(
        "🤝 ゆる約束メモ（役割・費用・秘密保持）",
        `
          <div class="enlab-agree-box">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <strong style="font-size:13.5px;">合意状況：${ag.agreedCount || 0} / ${ag.totalMembers || 2}人</strong>
              <span class="enlab-rev-badge">改訂版 v${Number(ag.rev || 1)}</span>
            </div>
            <p class="muted-text" style="margin:0;font-size:11.5px;">※内容を書き換えて保存すると自動で版数（v${Number(ag.rev || 1) + 1}）が繰り上がり、再合意待ちになります。</p>
            <textarea id="bdAgreeText" class="field-textarea" rows="5" maxlength="800">${SEC.escapeHtml(ag.text || "")}</textarea>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" class="btn btn-soft" id="bdAgreeUpdate">内容を更新</button>
              <button type="button" class="btn ${ag.agreed ? "btn-soft" : "btn-primary"}" id="bdAgreeConfirm">${ag.agreed ? "✅ 合意済み" : "🤝 合意する"}</button>
            </div>
          </div>
        `,
        (b) => {
          b.querySelector("#bdAgreeUpdate")?.addEventListener("click", () => {
            const text = b.querySelector("#bdAgreeText")?.value || "";
            STORE.updateDevRoom(threadId, roomId, { agreementText: text });
            SHELL.showToast("内容を更新しました（版数アップ・再合意待ち）");
            reopen();
          });
          b.querySelector("#bdAgreeConfirm")?.addEventListener("click", () => {
            STORE.updateDevRoom(threadId, roomId, { confirmAgreement: true });
            SHELL.showToast("ゆる約束メモに合意しました！");
            reopen();
          });
        }
      );
      return;
    }

    if (boardKey === "cost") {
      const c = room.cost || { materialYen: 0, packageYen: 0, processYen: 0, priceYen: 0 };
      const total = Number(c.materialYen || 0) + Number(c.packageYen || 0) + Number(c.processYen || 0);
      const sell = Number(c.priceYen || 0);
      const profit = sell - total;
      const rate = sell > 0 ? Math.round((total / sell) * 100) : 0;
      const ecNet = Math.round(sell * 0.9 - total);
      const wholesaleNet = Math.round(sell * 0.65 - total);

      openSafeModal(
        "💰 原価・販路別粗利シミュレーション",
        `
          <div class="enlab-cost-summary">
            <div><div class="muted-text" style="font-size:11px;">合計原価</div><strong style="font-size:16px;">¥${total.toLocaleString()}</strong></div>
            <div><div class="muted-text" style="font-size:11px;">マルシェ粗利</div><strong style="font-size:16px;color:${profit >= 0 ? "var(--green)" : "#B91C1C"};">¥${profit.toLocaleString()}</strong></div>
            <div><div class="muted-text" style="font-size:11px;">原価率</div><strong style="font-size:16px;color:var(--accent);">${rate}%</strong></div>
          </div>
          <div class="card" style="padding:9px 12px;background:#FFFBF5;font-size:12px;">
            <strong>販路別 1個あたり手残り目安：</strong> マルシェ ¥${profit.toLocaleString()} ／ EC(手数料10%) ¥${ecNet.toLocaleString()} ／ 卸(掛率65%) ¥${wholesaleNet.toLocaleString()}
          </div>
          <div class="enlab-cost-grid">
            <div><label style="font-weight:800;font-size:12px;">原材料費（円）</label><input id="bdCostMat" class="field-input" type="number" min="0" value="${Number(c.materialYen || 0)}" /></div>
            <div><label style="font-weight:800;font-size:12px;">包材・ラベル（円）</label><input id="bdCostPkg" class="field-input" type="number" min="0" value="${Number(c.packageYen || 0)}" /></div>
            <div><label style="font-weight:800;font-size:12px;">加工・委託費（円）</label><input id="bdCostPrc" class="field-input" type="number" min="0" value="${Number(c.processYen || 0)}" /></div>
            <div><label style="font-weight:800;font-size:12px;">想定売価（円）</label><input id="bdCostSell" class="field-input" type="number" min="0" value="${Number(c.priceYen || 0)}" /></div>
          </div>
          <button type="button" class="btn btn-primary btn-full" id="bdCostSave">原価試算を保存する</button>
        `,
        (b) => {
          b.querySelector("#bdCostSave")?.addEventListener("click", () => {
            STORE.updateDevRoom(threadId, roomId, {
              cost: {
                materialYen: Number(b.querySelector("#bdCostMat")?.value || 0),
                packageYen: Number(b.querySelector("#bdCostPkg")?.value || 0),
                processYen: Number(b.querySelector("#bdCostPrc")?.value || 0),
                priceYen: Number(b.querySelector("#bdCostSell")?.value || 0)
              }
            });
            SHELL.showToast("原価試算を保存しました");
            reopen();
          });
        }
      );
      return;
    }

    if (boardKey === "proto") {
      const list = room.protoAB || [];
      openSafeModal(
        "🧪 試作A/B比較表",
        `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <input id="bdAbLbl" class="field-input" placeholder="案名（例：試作C案）" />
            <input id="bdAbCost" class="field-input" type="number" min="0" placeholder="原価(円)" />
          </div>
          <input id="bdAbRec" class="field-input" placeholder="配合・製法メモ" />
          <div style="display:flex;gap:6px;">
            <input id="bdAbRate" class="field-input" placeholder="試食評価・感想" />
            <button type="button" class="btn btn-primary btn-sm" id="bdAbAdd">追加</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${list
              .map(
                (p) => `
                <div class="card" style="padding:10px 12px;border-color:${p.adopted ? "var(--accent)" : "var(--line)"};">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong>${SEC.escapeHtml(p.label)}（原価 ¥${Number(p.costYen || 0)}）</strong>
                    <button type="button" class="btn ${p.adopted ? "btn-primary" : "btn-soft"} btn-sm" style="min-height:26px;padding:2px 9px;font-size:11px;" data-adopt-ab="${SEC.escapeHtml(p.id)}">${p.adopted ? "★採用中" : "採用する"}</button>
                  </div>
                  <div style="font-size:12.5px;margin-top:4px;">${SEC.escapeHtml(p.recipe)}</div>
                  <div class="muted-text" style="font-size:12px;margin-top:2px;">評価：${SEC.escapeHtml(p.rating)}</div>
                </div>
              `
              )
              .join("") || `<div class="muted-text" style="text-align:center;padding:10px;">まだ試作記録がありません</div>`}
          </div>
        `,
        (b) => {
          b.querySelector("#bdAbAdd")?.addEventListener("click", () => {
            const recipe = b.querySelector("#bdAbRec")?.value || "";
            if (!recipe.trim()) return SHELL.showToast("配合・製法メモを入力してください");
            STORE.updateDevRoom(threadId, roomId, {
              addProtoAB: {
                label: b.querySelector("#bdAbLbl")?.value || "新案",
                costYen: Number(b.querySelector("#bdAbCost")?.value || 0),
                recipe,
                rating: b.querySelector("#bdAbRate")?.value || "評価待ち"
              }
            });
            reopen();
          });
          b.querySelectorAll("[data-adopt-ab]").forEach((btn) => {
            btn.addEventListener("click", () => {
              STORE.updateDevRoom(threadId, roomId, { adoptProtoId: btn.getAttribute("data-adopt-ab") });
              reopen();
            });
          });
        }
      );
      return;
    }

    if (boardKey === "whiteboard") {
      const notes = room.boardNotes || [];
      openSafeModal(
        "🎨 ホワイトボード（付箋）",
        `
          <div style="display:flex;gap:6px;">
            <input id="bdNoteIn" class="field-input" maxlength="160" placeholder="アイデアや方針を付箋に貼る" />
            <button type="button" class="btn btn-primary btn-sm" id="bdNoteAdd">貼る</button>
          </div>
          <div class="enlab-board-grid">
            ${notes
              .map(
                (n) => `
                <div class="enlab-sticky ${n.tone === "green" ? "is-green" : n.tone === "orange" ? "is-orange" : ""}">
                  <div style="font-size:12px;font-weight:700;line-height:1.45;">${SEC.escapeHtml(n.text)}</div>
                  <div style="display:flex;justify-content:flex-end;">
                    <button type="button" class="btn btn-sm" style="min-height:22px;padding:1px 7px;font-size:10.5px;" data-del-note="${SEC.escapeHtml(n.id)}">はがす</button>
                  </div>
                </div>
              `
              )
              .join("") || `<div class="muted-text">まだ付箋がありません</div>`}
          </div>
        `,
        (b) => {
          b.querySelector("#bdNoteAdd")?.addEventListener("click", () => {
            const v = b.querySelector("#bdNoteIn")?.value || "";
            if (!v.trim()) return;
            STORE.updateDevRoom(threadId, roomId, { addNote: { tone: "orange", text: v } });
            reopen();
          });
          b.querySelectorAll("[data-del-note]").forEach((btn) => {
            btn.addEventListener("click", () => {
              STORE.updateDevRoom(threadId, roomId, { removeNoteId: btn.getAttribute("data-del-note") });
              reopen();
            });
          });
        }
      );
      return;
    }

    if (boardKey === "why") {
      const list = room.whyList || [];
      openSafeModal(
        "❓ なぜなぜ分析（原因深掘り）",
        `
          <input id="bdWhyProb" class="field-input" placeholder="課題（例：試作品の表面が硬すぎる）" />
          <input id="bdWhyReason" class="field-input" placeholder="原因（例：乾燥温度70℃が高すぎた）" />
          <div style="display:flex;gap:6px;">
            <input id="bdWhyFix" class="field-input" placeholder="根本対策（例：60℃・厚み8mmに変更）" />
            <button type="button" class="btn btn-primary btn-sm" id="bdWhyAdd">追加</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${list
              .map(
                (w) => `
                <div class="card" style="padding:10px 12px;">
                  <strong style="font-size:13px;">課題：${SEC.escapeHtml(w.problem)}</strong>
                  ${(w.whys || []).map((x) => `<div class="muted-text" style="font-size:12px;">↳ なぜ：${SEC.escapeHtml(x)}</div>`).join("")}
                  <div style="font-size:12.5px;font-weight:800;color:var(--green);margin-top:4px;">✅ 対策：${SEC.escapeHtml(w.countermeasure || "検討中")}</div>
                </div>
              `
              )
              .join("") || `<div class="muted-text" style="text-align:center;padding:10px;">まだ課題が登録されていません</div>`}
          </div>
        `,
        (b) => {
          b.querySelector("#bdWhyAdd")?.addEventListener("click", () => {
            const problem = b.querySelector("#bdWhyProb")?.value || "";
            if (!problem.trim()) return SHELL.showToast("課題を入力してください");
            const r = b.querySelector("#bdWhyReason")?.value || "";
            STORE.updateDevRoom(threadId, roomId, {
              addWhy: {
                problem,
                whys: r.trim() ? [r.trim()] : [],
                countermeasure: b.querySelector("#bdWhyFix")?.value || ""
              }
            });
            reopen();
          });
        }
      );
      return;
    }

    if (boardKey === "legal") {
      const checks = room.checks || [];
      openSafeModal(
        "📋 食品表示・法規チェック",
        `
          <p class="muted-text" style="margin:0;font-size:12px;">販売前に必須の項目をタップして確認済みにできます。</p>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${checks
              .map(
                (chk) => `
                <button type="button" class="enlab-check-row ${chk.done ? "is-done" : ""}" data-chk-id="${SEC.escapeHtml(chk.id)}">
                  <span style="text-align:left;font-size:13px;font-weight:700;">${chk.done ? "✅" : "⬜"} ${SEC.escapeHtml(chk.label)}</span>
                  <span class="muted-text" style="font-size:11px;white-space:nowrap;">${chk.done ? "確認済" : "未確認"}</span>
                </button>
              `
              )
              .join("")}
          </div>
        `,
        (b) => {
          b.querySelectorAll("[data-chk-id]").forEach((btn) => {
            btn.addEventListener("click", () => {
              STORE.updateDevRoom(threadId, roomId, { toggleCheckId: btn.getAttribute("data-chk-id") });
              reopen();
            });
          });
        }
      );
      return;
    }

    // boardKey === "aidea"（専属AI出力口：性格診断×行動ログ×現在の工程）
    const ideas = room.aiIdeas || [];
    openSafeModal(
      "✨ AIディア（専属分析AI × ビルダーAI）",
      `
        <div class="card" style="background:#FFFBF5;border-color:rgba(224,109,31,0.32);padding:11px 12px;">
          <div style="font-size:12px;font-weight:900;color:var(--accent);">🧠 PID収束プロンプト稼働中（診断：${SEC.escapeHtml(data.diagType || "学習中")} ／ 行動ログ ${Number(data.signalCount || 0)}件）</div>
          <p class="muted-text" style="margin:4px 0 0;font-size:12px;">この開発ルームの現在工程「${SEC.escapeHtml(room.stepLabel)}」とチームの思考傾向から、未経験でも商品販売へ近づく次の一手を生成します。</p>
        </div>
        <div style="display:flex;gap:6px;">
          <input id="bdAiTheme" class="field-input" placeholder="相談したい切り口（例：単価アップ、ロス削減、ギフト化）" />
          <button type="button" class="btn btn-primary btn-sm" id="bdAiGenBtn">✨ 生成</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${ideas
            .map(
              (ai) => `
              <div class="card" style="padding:11px 12px;">
                <strong style="font-size:13.5px;">${SEC.escapeHtml(ai.title)}</strong>
                <p style="margin:5px 0 8px;font-size:12.5px;line-height:1.55;">${SEC.escapeHtml(ai.summary)}</p>
                <button type="button" class="btn btn-soft btn-sm" data-ai-to-note="${SEC.escapeHtml(ai.title)}">🎨 ホワイトボード付箋へ貼る</button>
              </div>
            `
            )
            .join("") || `<div class="muted-text" style="text-align:center;padding:10px;">上の「✨ 生成」を押すとこの企画向けの提案が出ます</div>`}
        </div>
      `,
      (b) => {
        b.querySelector("#bdAiGenBtn")?.addEventListener("click", () => {
          const theme = SEC.sanitizePlainText(b.querySelector("#bdAiTheme")?.value || "テスト販売の勝ち筋", 40);
          const newIdea = {
            title: `【${theme}】${room.title}・30個限定テスト販売パック`,
            summary: `性格診断（${data.diagType || "計画派"}）× 現在工程「${room.stepShort}」の学習結果：まずは原価率45%以内を死守しつつ、試食時の感想QRを袋裏に貼ることで次回ロットの改善データとリピート注文を同時回収する構成が最適です。`
          };
          STORE.updateDevRoom(threadId, roomId, { addAiIdea: newIdea });
          SHELL.showToast("専属AIが新しい企画案を出力しました！");
          reopen();
        });
        b.querySelectorAll("[data-ai-to-note]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            STORE.updateDevRoom(threadId, roomId, {
              addNote: { tone: "green", text: `【AIディア】${btn.getAttribute("data-ai-to-note")}` }
            });
            SHELL.showToast("ホワイトボードに付箋を貼りました");
            await renderEnlab();
          });
        });
      }
    );
  }

  function openPromoteGroupModal(thread, room, makers) {
    const existingIds = new Set((thread.members || []).map((m) => m.id));
    const candidates = (makers || []).filter((m) => !existingIds.has(m.id));
    if (!candidates.length) {
      return SHELL.showToast("招待できる新しいメンバーが見つかりません");
    }

    openSafeModal(
      thread.type === "group" ? "グループへメンバーを追加" : "メンバー招待してグループトークへ発展",
      `
        <p class="muted-text" style="margin:0;">
          ${
            thread.type === "group"
              ? "この開発グループに新しいつくり手を追加します。"
              : `開発ルーム「${SEC.escapeHtml(room.title)}」を引き継いでグループトークへ発展させます。発展前の1対1トーク履歴は当事者本人のみ閲覧できます。`
          }
        </p>
        <div>
          <label style="display:block;font-weight:800;margin-bottom:4px;">招待するつくり手</label>
          <select id="wsPromoteSel" class="field-select">
            ${candidates
              .map(
                (m) => `<option value="${SEC.escapeHtml(m.id)}">${SEC.escapeHtml(m.name)}（${SEC.escapeHtml(m.area)}・${SEC.escapeHtml(m.roleLabel || "")}）</option>`
              )
              .join("")}
          </select>
        </div>
        ${
          thread.type !== "group"
            ? `<div><label style="display:block;font-weight:800;margin-bottom:4px;">グループ名</label><input id="wsPromoteName" class="field-input" value="${SEC.escapeHtml(room.title)}チーム" /></div>`
            : ""
        }
        <button type="button" class="btn btn-primary btn-full" id="wsPromoteSubmit">🤝 招待してグループ化する</button>
      `,
      (b) => {
        b.querySelector("#wsPromoteSubmit")?.addEventListener("click", async () => {
          const pickedId = b.querySelector("#wsPromoteSel")?.value;
          const member = candidates.find((m) => m.id === pickedId);
          const gName = b.querySelector("#wsPromoteName")?.value || "";
          const res = STORE.promoteRoomToGroup(thread.id, room.id, member, gName);
          if (res.ok && res.thread && res.room) {
            activeWs = { threadId: res.thread.id, roomId: res.room.id };
            activeThreadId = res.thread.id;
            SHELL.closeModal();
            SHELL.showToast("グループトークへ発展しました！");
            await renderEnlab();
          } else {
            SHELL.showToast(res.error || "招待できませんでした");
          }
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 7. 第1階層②：さがす（相性提案＋2列リスト ⇄ 国土地理院淡色マップ）
  // ---------------------------------------------------------
  function filterMakers(list) {
    const q = makerQuery.trim().toLowerCase();
    return (list || []).filter((m) => {
      if (!matchesAreaPreset(m.area, makerArea)) return false;
      if (makerRole !== "all" && (m.role || "craft") !== makerRole) return false;
      if (q) {
        const blob = `${m.name} ${m.area} ${m.roleLabel} ${m.bio} ${m.lookingFor || ""} ${(m.tags || []).join(" ")}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }

  function countMakerFilters() {
    let n = 0;
    if (makerQuery.trim()) n += 1;
    if (makerArea !== "all") n += 1;
    if (makerRole !== "all") n += 1;
    return n;
  }

  function buildSearchTabHtml(visibleMakers, likedMakerIds, diagType, signalCount) {
    const activeCnt = countMakerFilters();
    const ranked = visibleMakers
      .map((m) => ({ maker: m, match: computeMakerMatch(m, diagType, signalCount) }))
      .sort((a, b) => b.match.score - a.match.score);

    const filterPanelHtml = makerFilterOpen
      ? `
        <div class="enlab-search-panel">
          <div class="comm-search-row">
            <input id="enlabMakerQueryIn" class="field-input" type="search" value="${SEC.escapeHtml(makerQuery)}" placeholder="名前・得意なこと・素材（例：小ロット、みかん）" autocomplete="off" />
            <button type="button" class="btn btn-primary btn-sm" id="enlabMakerSearchApply">適用</button>
          </div>
          <div>
            <div class="muted-text" style="margin-bottom:5px;font-weight:800;">エリア</div>
            <div class="enlab-chip-group">
              ${AREA_PRESETS.map(
                (a) => `<button type="button" class="enlab-chip ${makerArea === a.id ? "active" : ""}" data-maker-area="${SEC.escapeHtml(a.id)}">${SEC.escapeHtml(a.label)}</button>`
              ).join("")}
            </div>
          </div>
          <div>
            <div class="muted-text" style="margin-bottom:5px;font-weight:800;">職種・役割</div>
            <div class="enlab-chip-group">
              <button type="button" class="enlab-chip ${makerRole === "all" ? "active" : ""}" data-maker-role="all">すべて</button>
              ${Object.entries(ROLE_META)
                .map(
                  ([k, v]) => `<button type="button" class="enlab-chip ${makerRole === k ? "active" : ""}" data-maker-role="${k}">${SEC.escapeHtml(v.label)}</button>`
                )
                .join("")}
            </div>
          </div>
        </div>
      `
      : "";

    const contentHtml =
      makerMode === "list"
        ? buildMakersListHtml(ranked, likedMakerIds)
        : `
          <div class="enlab-map-stage" id="enlabMapStage">
            <div id="enlabLeafletMap"></div>
            <div class="enlab-map-top-left">
              <span class="enlab-map-status-pill" id="enlabMapStatusPill">地図を読み込み中...</span>
            </div>
            <div class="enlab-map-top-right">
              <button type="button" class="enlab-map-ctrl-btn" id="enlabMapFitAllBtn">全体</button>
              <button type="button" class="enlab-map-ctrl-btn" id="enlabMapGpsBtn">📍 現在地</button>
            </div>
            <div id="enlabMapFloatSlot"></div>
          </div>
        `;

    return `
      <div class="enlab-ai-match-bar">
        <span>✨ <strong>${SEC.escapeHtml(diagType || "性格診断")}</strong> × 行動ログ${Number(signalCount || 0)}件から相性順に提案中</span>
      </div>

      <div class="enlab-toolbar">
        <div class="enlab-seg" role="tablist" aria-label="表示切替">
          <button type="button" class="enlab-seg-btn ${makerMode === "list" ? "active" : ""}" data-maker-mode="list">リスト</button>
          <button type="button" class="enlab-seg-btn ${makerMode === "map" ? "active" : ""}" data-maker-mode="map">マップ</button>
        </div>

        <button type="button" class="enlab-tool-icon-btn ${makerFilterOpen || activeCnt > 0 ? "is-active" : ""}" id="enlabToggleMakerFilter" aria-expanded="${makerFilterOpen ? "true" : "false"}">
          <span>🔍 絞り込み</span>
          ${activeCnt > 0 ? `<span class="enlab-tool-cnt">${activeCnt}</span>` : ""}
        </button>
      </div>

      ${filterPanelHtml}
      ${contentHtml}
    `;
  }

  function buildMakersListHtml(ranked, likedMakerIds) {
    if (!ranked.length) {
      return `
        <div class="home-empty-card">
          <p style="margin:0;font-weight:800;">条件に合うつくり手が見つかりません</p>
          <button type="button" class="btn btn-soft btn-sm" data-clear-maker="all">絞り込みをリセット</button>
        </div>
      `;
    }

    return `
      <div class="enlab-maker-grid">
        ${ranked
          .map(({ maker: m, match }) => {
            const cover = safeImgSrc(m.coverUrl || m.avatarUrl);
            const liked = likedMakerIds.includes(m.id);
            const roleInfo = ROLE_META[m.role] || ROLE_META.craft;
            return `
              <article class="enlab-maker-card" data-open-maker="${SEC.escapeHtml(m.id)}">
                <div class="enlab-maker-media">
                  ${cover ? `<img src="${SEC.escapeHtml(cover)}" alt="${SEC.escapeHtml(m.name)}" loading="lazy" />` : `<div style="width:100%;height:100%;display:grid;place-items:center;color:var(--ink-sub);font-weight:800;">${SEC.escapeHtml((m.name || "M").slice(0, 2))}</div>`}
                  <span class="enlab-match-pill">相性 ${match.score}%</span>
                  <span class="enlab-maker-area-pill">${SEC.escapeHtml(m.area || "エリア未設定")}</span>
                  <button type="button" class="enlab-maker-like-btn ${liked ? "is-liked" : ""}" data-like-maker="${SEC.escapeHtml(m.id)}" aria-label="応援する">${liked ? "♥" : "♡"}</button>
                </div>
                <div class="enlab-maker-info">
                  <div class="enlab-maker-name">${SEC.escapeHtml(m.name)}</div>
                  <div style="display:flex;flex-wrap:wrap;gap:4px;">
                    <span class="enlab-maker-tag">${SEC.escapeHtml(m.roleLabel || roleInfo.label)}</span>
                    ${m.mapVisible === false ? `<span class="enlab-maker-tag is-nomap">地図非掲載</span>` : ""}
                  </div>
                  <p class="enlab-maker-bio">${SEC.escapeHtml(m.bio || "")}</p>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function openMakerDetailModal(maker, likedMakerIds, diagType, signalCount) {
    if (!maker) return;
    const cover = safeImgSrc(maker.coverUrl || maker.avatarUrl);
    const liked = likedMakerIds.includes(maker.id);
    const match = computeMakerMatch(maker, diagType, signalCount);

    openSafeModal(
      maker.name || "つくり手プロフィール",
      `
        ${cover ? `<img src="${SEC.escapeHtml(cover)}" alt="" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:14px;display:block;border:1px solid var(--line);" />` : ""}
        <div class="enlab-ai-match-bar">
          <span>✨ <strong>相性 ${match.score}%</strong>：${SEC.escapeHtml(match.reason)}</span>
        </div>
        <div class="comm-author-row">
          <span class="comm-cat-badge">${SEC.escapeHtml(maker.roleLabel || "つくり手")}</span>
          <span class="muted-text">📍 ${SEC.escapeHtml(maker.area || "")}</span>
        </div>
        <p style="margin:0;line-height:1.65;">${SEC.escapeHtml(maker.bio || "")}</p>
        ${
          maker.lookingFor
            ? `<div class="card" style="padding:10px 12px;background:var(--surface-soft);"><strong style="font-size:12px;">探している相手・コラボ：</strong><div style="font-size:13px;margin-top:2px;">${SEC.escapeHtml(maker.lookingFor)}</div></div>`
            : ""
        }
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn btn-soft" id="enlabMakerLikeModalBtn">${liked ? "♥ 応援済み" : "♡ 応援する"}</button>
          <button type="button" class="btn btn-primary" id="enlabMakerStartTalkBtn">💬 まずトークする</button>
        </div>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#enlabMakerLikeModalBtn")?.addEventListener("click", async () => {
          const res = STORE.toggleMakerLike(maker.id);
          SHELL.closeModal();
          SHELL.showToast(res.active ? `${maker.name}さんを応援しました` : "応援を解除しました");
          await renderEnlab();
        });
        bodyEl.querySelector("#enlabMakerStartTalkBtn")?.addEventListener("click", async () => {
          const res = STORE.startDirectThread(maker);
          SHELL.closeModal();
          if (res.ok && res.thread) {
            mainSubTab = "rooms";
            activeThreadId = res.thread.id;
            centerPopOpen = false;
            SHELL.showToast(
              res.isNew
                ? `${maker.name}さんとの1対1トークを始めました！`
                : `${maker.name}さんとのトークルームを開きました`
            );
            await renderEnlab();
          }
        });
      }
    );
  }

  async function mountCleanMap(container, makers, likedMakerIds, diagType, signalCount) {
    destroyMap();
    const stage = container.querySelector("#enlabMapStage");
    const mapEl = container.querySelector("#enlabLeafletMap");
    if (!stage || !mapEl) return;

    const pinTargets = makers
      .filter((m) => m.mapVisible !== false)
      .map((m) => ({ maker: m, coords: resolveApproxLatLng(m) }))
      .filter((x) => Array.isArray(x.coords));

    const hiddenCount = makers.filter((m) => m.mapVisible === false).length;
    const statusPill = container.querySelector("#enlabMapStatusPill");
    if (statusPill) {
      statusPill.textContent = hiddenCount > 0
        ? `地図 ${pinTargets.length}件（非掲載 ${hiddenCount}件はリスト表示）`
        : `地図表示 ${pinTargets.length}件`;
    }

    const ok = await ensureLeafletLoaded();
    if (!ok || !document.body.contains(mapEl)) return;

    const L = window.L;
    leafletMap = L.map(mapEl, {
      center: [34.790, 135.650],
      zoom: 11,
      minZoom: 5,
      maxZoom: 16,
      zoomControl: false,
      attributionControl: true
    });

    let fallbackApplied = false;
    let errCount = 0;
    const gsiPale = L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>'
    }).addTo(leafletMap);

    gsiPale.on("tileerror", () => {
      errCount += 1;
      if (!fallbackApplied && errCount >= 4 && leafletMap) {
        fallbackApplied = true;
        leafletMap.removeLayer(gsiPale);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution: "&copy; OpenStreetMap contributors"
        }).addTo(leafletMap);
      }
    });

    const renderFloatSlot = () => {
      const slot = stage.querySelector("#enlabMapFloatSlot");
      if (!slot) return;
      const picked = pinTargets.find((x) => x.maker.id === selectedMakerId)?.maker || null;
      if (!picked) {
        slot.innerHTML = "";
        return;
      }
      const img = safeImgSrc(picked.coverUrl || picked.avatarUrl);
      const match = computeMakerMatch(picked, diagType, signalCount);
      slot.innerHTML = `
        <div class="enlab-map-float-card">
          ${img ? `<img class="enlab-map-float-img" src="${SEC.escapeHtml(img)}" alt="" />` : `<div class="enlab-map-float-img" style="display:grid;place-items:center;font-weight:900;">${SEC.escapeHtml((picked.name || "M").slice(0, 2))}</div>`}
          <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <strong style="font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${SEC.escapeHtml(picked.name)}</strong>
              <button type="button" class="icon-btn" id="enlabMapFloatClose" style="width:26px;height:26px;font-size:12px;">✕</button>
            </div>
            <div class="muted-text" style="font-size:11.5px;">✨相性${match.score}% ・ 📍${SEC.escapeHtml(picked.area)}</div>
            <div style="display:flex;gap:6px;margin-top:3px;">
              <button type="button" class="btn btn-primary btn-sm" style="min-height:30px;padding:4px 11px;font-size:12px;" id="enlabMapOpenDetail">詳細・トークする</button>
            </div>
          </div>
        </div>
      `;
      slot.querySelector("#enlabMapFloatClose")?.addEventListener("click", () => {
        selectedMakerId = "";
        refreshPinIcons();
        renderFloatSlot();
      });
      slot.querySelector("#enlabMapOpenDetail")?.addEventListener("click", () => {
        openMakerDetailModal(picked, likedMakerIds, diagType, signalCount);
      });
    };

    const makeIcon = (maker, selected) => {
      const role = ROLE_META[maker.role] || ROLE_META.craft;
      return L.divIcon({
        className: "enlab-pin-wrap",
        iconSize: [34, 34],
        iconAnchor: [17, 32],
        html: `<div class="enlab-pin ${selected ? "is-selected" : ""}" style="--pin-color:${role.color};"><span>${SEC.escapeHtml(role.mark)}</span></div>`
      });
    };

    const refreshPinIcons = () => {
      mapMarkers.forEach((item) => {
        item.marker.setIcon(makeIcon(item.maker, item.maker.id === selectedMakerId));
      });
    };

    mapMarkers = pinTargets.map(({ maker, coords }) => {
      const marker = L.marker(coords, { icon: makeIcon(maker, maker.id === selectedMakerId) }).addTo(leafletMap);
      marker.on("click", () => {
        selectedMakerId = maker.id;
        refreshPinIcons();
        leafletMap.panTo(coords, { animate: true });
        renderFloatSlot();
      });
      return { maker, coords, marker };
    });

    leafletMap.on("click", () => {
      if (!selectedMakerId) return;
      selectedMakerId = "";
      refreshPinIcons();
      renderFloatSlot();
    });

    const fitAllPins = () => {
      if (!leafletMap) return;
      if (pinTargets.length >= 2) {
        leafletMap.fitBounds(L.latLngBounds(pinTargets.map((x) => x.coords)), { padding: [46, 46], maxZoom: 13 });
      } else if (pinTargets.length === 1) {
        leafletMap.setView(pinTargets[0].coords, 12);
      } else {
        leafletMap.setView([34.790, 135.650], 11);
      }
    };

    stage.querySelector("#enlabMapFitAllBtn")?.addEventListener("click", fitAllPins);
    stage.querySelector("#enlabMapGpsBtn")?.addEventListener("click", () => {
      if (!navigator.geolocation) return SHELL.showToast("位置情報が利用できません");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Math.round(pos.coords.latitude * 1000) / 1000;
          const lng = Math.round(pos.coords.longitude * 1000) / 1000;
          leafletMap?.setView([lat, lng], 12, { animate: true });
        },
        () => SHELL.showToast("位置情報が許可されませんでした"),
        { timeout: 6000 }
      );
    });

    renderFloatSlot();
    setTimeout(() => {
      if (!leafletMap) return;
      leafletMap.invalidateSize();
      fitAllPins();
    }, 80);
  }

  // ---------------------------------------------------------
  // 8. メイン描画（3階層統合制御）＆ A案再タップ登録
  // ---------------------------------------------------------
  async function renderEnlab() {
    const container = document.getElementById("view-enlab");
    if (!container) return;

    ensureModalAboveOverlay();
    destroyMap();

    const data = await STORE.getEnlabData();
    const threads = data.threads || [];
    const allRooms = data.allRooms || [];
    const makers = data.makers || [];
    const likedMakers = data.likedMakerIds || [];
    const currentUserId = data.currentUserId || "me";
    const diagType = data.diagType || "";
    const signalCount = data.signalCount || 0;

    // 第3階層：本格フル画面「開発ルーム」が開いている場合
    if (activeWs) {
      const wsThread = threads.find((t) => t.id === activeWs.threadId);
      const wsRoom = (wsThread?.devRooms || []).find((r) => r.id === activeWs.roomId);
      if (wsThread && wsRoom) {
        container.innerHTML = buildWorkspaceTier3Html(wsThread, wsRoom, threads, currentUserId);
        bindWorkspaceEvents(container, wsThread, wsRoom, threads, makers);
        return;
      }
      activeWs = null;
    }

    // 第2階層：LINE風トーク画面（2人以上）が開いている場合
    if (mainSubTab === "rooms" && activeThreadId) {
      const curThread = threads.find((t) => t.id === activeThreadId && t.type !== "solo");
      if (curThread) {
        container.innerHTML = buildLineChatTier2Html(curThread, threads, currentUserId);
        bindLineChatEvents(container, curThread, threads);
        return;
      }
      activeThreadId = "";
      centerPopOpen = false;
    }

    // 第1階層：上タブ2つ（トークルーム ｜ さがす）
    const bodyHtml =
      mainSubTab === "rooms"
        ? buildRoomsTier1Html(threads, allRooms)
        : buildSearchTabHtml(filterMakers(makers), likedMakers, diagType, signalCount);

    container.innerHTML = `
      <div class="enlab-wrap">
        <div class="enlab-tabs" role="tablist" aria-label="enLABタブ">
          <button type="button" role="tab" class="enlab-tab ${mainSubTab === "rooms" ? "active" : ""}" data-enlab-tab="rooms" aria-selected="${mainSubTab === "rooms" ? "true" : "false"}">トークルーム</button>
          <button type="button" role="tab" class="enlab-tab ${mainSubTab === "search" ? "active" : ""}" data-enlab-tab="search" aria-selected="${mainSubTab === "search" ? "true" : "false"}">さがす</button>
        </div>

        ${bodyHtml}
      </div>
    `;

    // 上タブ切替
    container.querySelectorAll("[data-enlab-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-enlab-tab");
        if (next === "rooms" || next === "search") {
          mainSubTab = next;
          renderEnlab();
        }
      });
    });

    // ① トークルーム（第1階層）イベント
    if (mainSubTab === "rooms") {
      container.querySelectorAll("[data-r-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          roomsViewMode = btn.getAttribute("data-r-mode") === "threads" ? "threads" : "timeline";
          renderEnlab();
        });
      });

      container.querySelector("#enlabSoloCreateBtn")?.addEventListener("click", () => openCreateDevRoomModal(null));
      container.querySelector("#enlabEmptySoloBtn")?.addEventListener("click", () => openCreateDevRoomModal(null));
      container.querySelector("#enlabGoSearchBtn")?.addEventListener("click", () => {
        mainSubTab = "search";
        renderEnlab();
      });

      // タイムラインカードから第3階層「開発ルーム」へ直結
      container.querySelectorAll("[data-enter-ws]").forEach((el) => {
        el.addEventListener("click", () => {
          const [tId, rId] = String(el.getAttribute("data-enter-ws") || "").split("::");
          if (tId && rId) {
            activeWs = { threadId: tId, roomId: rId };
            wsTab = "home";
            renderEnlab();
          }
        });
      });

      // タイムライン上からの即返信
      const sendTlReply = async (key) => {
        const inp = container.querySelector(`[data-tl-in="${CSS.escape(key)}"]`);
        const val = inp?.value || "";
        if (!val.trim()) return;
        const [tId, rId] = key.split("::");
        const res = STORE.updateDevRoom(tId, rId, { newRoomMessage: val });
        if (res.ok) {
          SHELL.showToast("開発ルームへコメントを送信しました");
          await renderEnlab();
        }
      };
      container.querySelectorAll("[data-tl-send]").forEach((btn) => {
        btn.addEventListener("click", () => sendTlReply(btn.getAttribute("data-tl-send")));
      });
      container.querySelectorAll("[data-tl-in]").forEach((inp) => {
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") sendTlReply(inp.getAttribute("data-tl-in"));
        });
      });

      // 相手・グループ一覧から第2階層（LINE風トーク）へ
      container.querySelectorAll("[data-open-thread]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeThreadId = btn.getAttribute("data-open-thread") || "";
          centerPopOpen = false;
          renderEnlab();
        });
      });
    }

    // ② さがすイベント
    if (mainSubTab === "search") {
      const visibleMakers = filterMakers(makers);

      container.querySelectorAll("[data-maker-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          makerMode = btn.getAttribute("data-maker-mode") === "map" ? "map" : "list";
          renderEnlab();
        });
      });
      container.querySelector("#enlabToggleMakerFilter")?.addEventListener("click", () => {
        makerFilterOpen = !makerFilterOpen;
        renderEnlab();
      });
      const mqIn = container.querySelector("#enlabMakerQueryIn");
      container.querySelector("#enlabMakerSearchApply")?.addEventListener("click", () => {
        makerQuery = mqIn?.value || "";
        renderEnlab();
      });
      mqIn?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          makerQuery = mqIn.value || "";
          renderEnlab();
        }
      });
      container.querySelectorAll("[data-maker-area]").forEach((btn) => {
        btn.addEventListener("click", () => {
          makerArea = btn.getAttribute("data-maker-area") || "all";
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-maker-role]").forEach((btn) => {
        btn.addEventListener("click", () => {
          makerRole = btn.getAttribute("data-maker-role") || "all";
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-clear-maker]").forEach((btn) => {
        btn.addEventListener("click", () => {
          makerQuery = "";
          makerArea = "all";
          makerRole = "all";
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-like-maker]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const res = STORE.toggleMakerLike(btn.getAttribute("data-like-maker"));
          SHELL.showToast(res.active ? "応援を送りました！" : "応援を解除しました");
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-open-maker]").forEach((el) => {
        el.addEventListener("click", () => {
          const found = makers.find((m) => m.id === el.getAttribute("data-open-maker"));
          if (found) openMakerDetailModal(found, likedMakers, diagType, signalCount);
        });
      });

      if (makerMode === "map") {
        await mountCleanMap(container, visibleMakers, likedMakers, diagType, signalCount);
      }
    }
  }

  function bindLineChatEvents(container, thread, allThreads) {
    const scrollBox = container.querySelector("#enlabLineScroll");
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;

    container.querySelector("#enlabLineBackBtn")?.addEventListener("click", () => {
      activeThreadId = "";
      centerPopOpen = false;
      renderEnlab();
    });

    container.querySelector("#enlabLineBurgerBtn")?.addEventListener("click", () => {
      centerPopOpen = true;
      renderEnlab();
    });

    container.querySelector("#enlabCenterPopClose")?.addEventListener("click", () => {
      centerPopOpen = false;
      renderEnlab();
    });
    container.querySelector("#enlabCenterBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "enlabCenterBackdrop") {
        centerPopOpen = false;
        renderEnlab();
      }
    });

    container.querySelector("#enlabPopNewDevBtn")?.addEventListener("click", () => {
      openCreateDevRoomModal(thread);
    });

    container.querySelector("#enlabPopParentDmBtn")?.addEventListener("click", () => {
      const parentDm = allThreads.find((t) => t.id === thread.parentDmId);
      if (parentDm) openParentDmHistoryModal(parentDm);
    });

    container.querySelectorAll("[data-enter-ws]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [tId, rId] = String(btn.getAttribute("data-enter-ws") || "").split("::");
        if (tId && rId) {
          centerPopOpen = false;
          activeWs = { threadId: tId, roomId: rId };
          wsTab = "home";
          renderEnlab();
        }
      });
    });

    const sendLineMsg = async () => {
      const inp = container.querySelector("#enlabLineInput");
      const val = inp?.value || "";
      if (!val.trim()) return;
      const res = STORE.sendThreadMessage(thread.id, val);
      if (res.ok) await renderEnlab();
    };
    container.querySelector("#enlabLineSendBtn")?.addEventListener("click", sendLineMsg);
    container.querySelector("#enlabLineInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendLineMsg();
    });
  }

  function bindWorkspaceEvents(container, thread, room, allThreads, makers) {
    // ヘッダー＆専用下5タブ
    container.querySelector("#wsHeadLeftBtn")?.addEventListener("click", () => {
      if (wsTab === "home") {
        activeWs = null;
      } else {
        wsTab = "home";
      }
      renderEnlab();
    });

    container.querySelector("#wsCloseOverlayBtn")?.addEventListener("click", () => {
      activeWs = null;
      renderEnlab();
    });

    container.querySelector("#wsOuterPreviewBtn")?.addEventListener("click", () => openOuterPreviewModal(room));
    container.querySelector("#wsBoardQuickAddBtn")?.addEventListener("click", () => {
      openBoardDetailModal(thread.id, room.id, "whiteboard");
    });

    container.querySelectorAll("[data-ws-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        wsTab = btn.getAttribute("data-ws-tab") || "home";
        renderEnlab();
      });
    });

    // ホームタブ
    if (wsTab === "home") {
      container.querySelector("#wsCalPrevBtn")?.addEventListener("click", () => {
        wsCalMonth -= 1;
        if (wsCalMonth < 1) { wsCalMonth = 12; wsCalYear -= 1; }
        renderEnlab();
      });
      container.querySelector("#wsCalNextBtn")?.addEventListener("click", () => {
        wsCalMonth += 1;
        if (wsCalMonth > 12) { wsCalMonth = 1; wsCalYear += 1; }
        renderEnlab();
      });
      container.querySelectorAll("[data-cal-date]").forEach((btn) => {
        btn.addEventListener("click", () => {
          wsSelectedDate = btn.getAttribute("data-cal-date") || wsSelectedDate;
          renderEnlab();
        });
      });
      container.querySelector("#wsAddCalEventBtn")?.addEventListener("click", () => openAddCalEventModal(thread.id, room));
      container.querySelector("#wsCalBarBtn")?.addEventListener("click", () => openAddCalEventModal(thread.id, room));
      container.querySelectorAll("[data-ws-go]").forEach((btn) => {
        btn.addEventListener("click", () => {
          wsTab = btn.getAttribute("data-ws-go") || "home";
          renderEnlab();
        });
      });
    }

    // トークタブ
    if (wsTab === "talk") {
      const feed = container.querySelector("#wsChatFeed");
      if (feed) feed.scrollTop = feed.scrollHeight;

      container.querySelectorAll("[data-pick-msg]").forEach((el) => {
        el.addEventListener("click", () => {
          const found = (room.messages || []).find((m) => m.id === el.getAttribute("data-pick-msg"));
          if (found) openMessageConvertModal(thread.id, room.id, found);
        });
      });

      container.querySelector("#wsQuickMemoBtn")?.addEventListener("click", () => openBoardDetailModal(thread.id, room.id, "decision"));
      container.querySelector("#wsQuickTodoBtn")?.addEventListener("click", () => openAddTodoModal(thread.id, room.id));
      container.querySelector("#wsQuickPollBtn")?.addEventListener("click", () => openAddPollModal(thread.id, room.id));

      const sendRoomMsg = async () => {
        const inp = container.querySelector("#wsRoomMsgIn");
        const val = inp?.value || "";
        if (!val.trim()) return;
        STORE.updateDevRoom(thread.id, room.id, { newRoomMessage: val });
        await renderEnlab();
      };
      container.querySelector("#wsRoomMsgSend")?.addEventListener("click", sendRoomMsg);
      container.querySelector("#wsRoomMsgIn")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") sendRoomMsg();
      });
    }

    // 進行タブ
    if (wsTab === "progress") {
      container.querySelectorAll("[data-set-step]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { stepIdx: Number(btn.getAttribute("data-set-step")) });
          SHELL.showToast("進捗ステップを更新しました");
          await renderEnlab();
        });
      });
      container.querySelector("#wsStepPrevBtn")?.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { stepIdx: Math.max(0, Number(room.stepIdx || 0) - 1) });
        await renderEnlab();
      });
      container.querySelector("#wsStepNextBtn")?.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { stepIdx: Math.min(4, Number(room.stepIdx || 0) + 1) });
        SHELL.showToast("次のステップへ進みました！");
        await renderEnlab();
      });
      container.querySelectorAll("[data-open-board]").forEach((btn) => {
        btn.addEventListener("click", () => openBoardDetailModal(thread.id, room.id, btn.getAttribute("data-open-board")));
      });
      container.querySelector("#wsNewPollBtn")?.addEventListener("click", () => openAddPollModal(thread.id, room.id));
      container.querySelectorAll("[data-vote-poll]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const [pollId, key] = String(btn.getAttribute("data-vote-poll") || "").split("::");
          STORE.updateDevRoom(thread.id, room.id, { votePoll: { pollId, key } });
          SHELL.showToast("投票しました！");
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-del-poll]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { removePollId: btn.getAttribute("data-del-poll") });
          await renderEnlab();
        });
      });
      container.querySelector("#wsNewTodoBtn")?.addEventListener("click", () => openAddTodoModal(thread.id, room.id));
      container.querySelectorAll("[data-toggle-todo]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { toggleTodoId: btn.getAttribute("data-toggle-todo") });
          await renderEnlab();
        });
      });
    }

    // ボードタブ
    if (wsTab === "board") {
      container.querySelectorAll("[data-open-board]").forEach((btn) => {
        btn.addEventListener("click", () => openBoardDetailModal(thread.id, room.id, btn.getAttribute("data-open-board")));
      });
    }

    // 詳細タブ
    if (wsTab === "detail") {
      container.querySelector("#wsTogglePublicBtn")?.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { publicPreview: !room.publicPreview });
        SHELL.showToast(room.publicPreview ? "外見え公開をOFFにしました" : "外見え公開をONにしました");
        await renderEnlab();
      });
      container.querySelector("#wsOpenPreviewFromDetailBtn")?.addEventListener("click", () => openOuterPreviewModal(room));
      container.querySelector("#wsInviteMemberBtn")?.addEventListener("click", () => openPromoteGroupModal(thread, room, makers));
      container.querySelector("#wsOpenParentDmBtn")?.addEventListener("click", () => {
        const parentDm = allThreads.find((t) => t.id === thread.parentDmId);
        if (parentDm) openParentDmHistoryModal(parentDm);
      });
      container.querySelector("#wsBackToLineBtn")?.addEventListener("click", () => {
        activeWs = null;
        activeThreadId = thread.id;
        mainSubTab = "rooms";
        renderEnlab();
      });
    }
  }

  // A案再タップ：トーク・開発室を開いていれば一覧へ戻り、一覧最上部なら トークルーム ⇄ さがす を切替
  if (typeof SHELL.registerSubTabCycler === "function") {
    SHELL.registerSubTabCycler("enlab", () => {
      if (activeWs || activeThreadId) {
        activeWs = null;
        activeThreadId = "";
        centerPopOpen = false;
      } else {
        mainSubTab = mainSubTab === "rooms" ? "search" : "rooms";
      }
      renderEnlab();
    });
  }

  SHELL.registerViewRenderer("enlab", renderEnlab);
})();