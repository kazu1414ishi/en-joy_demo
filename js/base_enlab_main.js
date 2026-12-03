/* =========================================================
   EN•joy enLAB Main (js/base_enlab_main.js)
   ・1階層目：トークルーム ｜ 繋がり ｜ AIディア（3タブ・再タップでぐるぐる切替）
   ・① トークルーム（LINE型親子構造）：
     1. 繋がりから1対1トークを開始（雑談・アイスブレイク）
     2. トークルーム内に複数の「開発ルーム（商品企画）」を作成可能
     3. 3人目追加でグループトークへ発展（対象開発ルーム引継ぎ・元の1対1トークは当事者のみ閲覧可）
   ・② 繋がり（地域のつくり手）：2列リスト ⇄ 国土地理院淡色ワイドマップ
   ・③ AIディア：開発ルームまで発展したグループ／案件がある時のみ解放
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
  let mainSubTab = "rooms";      // 'rooms' | 'makers' | 'aidea'
  let threadFilter = "all";      // 'all' | 'dm' | 'group'
  let activeThreadId = "";       // 空なら一覧、IDありならLINE風トーク詳細画面
  let activeModalTab = "board";  // 'board' | 'cost' | 'label' | 'agree'

  let makerMode = "list";        // 'list' | 'map'
  let makerFilterOpen = false;
  let makerQuery = "";
  let makerArea = "all";
  let makerRole = "all";
  let selectedMakerId = "";

  // AIディア 3点掛け算スロット状態
  let targetDevRoomKey = "";     // "threadId::roomId"
  let slotMaterial = "完熟トマト";
  let slotProcess = "低温乾燥チップス";
  let slotScene = "週末マルシェの食べ歩き";
  let generatedIdeas = [];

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

  const AIDEA_PRESETS = Object.freeze({
    materials: ["完熟トマト", "規格外みかん", "霜降り冬大根", "朝採れほうれん草", "北河内れんこん", "地元産米粉"],
    processes: ["低温乾燥チップス", "皮ごとクラフトシロップ", "甘酢ピクルス小瓶", "お湯を注ぐ味噌玉", "砂糖不使用ジャム", "米粉ガレット焼き菓子"],
    scenes:    ["週末マルシェの食べ歩き", "手土産ギフト小箱", "カフェの試食ペアリング", "共働き家庭のあと一品", "クラフトビールのおつまみ"]
  });

  function safeImgSrc(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^data:image\/(webp|png|jpeg|svg\+xml);/i.test(raw)) return raw;
    return SEC.sanitizeUrl(raw);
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
  // 3. タブ①：LINE型トークルーム一覧 ＆ トーク詳細画面
  // ---------------------------------------------------------
  function buildThreadsListHtml(threads) {
    const filtered = (threads || []).filter((t) => {
      if (threadFilter === "all") return true;
      return t.type === threadFilter;
    });
    const dmCnt = (threads || []).filter((t) => t.type === "dm").length;
    const grpCnt = (threads || []).filter((t) => t.type === "group").length;

    return `
      <div class="enlab-toolbar">
        <div class="enlab-seg" role="tablist" aria-label="トーク種別">
          <button type="button" class="enlab-seg-btn ${threadFilter === "all" ? "active" : ""}" data-thr-filter="all">すべて (${(threads || []).length})</button>
          <button type="button" class="enlab-seg-btn ${threadFilter === "dm" ? "active" : ""}" data-thr-filter="dm">1対1 (${dmCnt})</button>
          <button type="button" class="enlab-seg-btn ${threadFilter === "group" ? "active" : ""}" data-thr-filter="group">グループ (${grpCnt})</button>
        </div>

        <button type="button" class="enlab-new-btn" id="enlabGoMakersBtn">＋ 繋がりから話す</button>
      </div>

      ${
        filtered.length
          ? `
        <div class="enlab-thread-list">
          ${filtered
            .map((th) => {
              const lastMsg = th.messages?.[th.messages.length - 1];
              const preview = lastMsg ? lastMsg.body : "まずは気軽に挨拶してみましょう";
              const devCnt = (th.devRooms || []).length;
              const isGroup = th.type === "group";
              const isSolo = th.type === "solo";
              const typeLabel = isGroup
                ? `グループ（${(th.members || []).length}人）`
                : isSolo
                  ? "1人準備室"
                  : "1対1トーク";

              return `
                <button type="button" class="enlab-thread-card" data-open-thread="${SEC.escapeHtml(th.id)}">
                  <div class="enlab-thread-ava ${isGroup ? "is-group" : isSolo ? "is-solo" : ""}">
                    ${isGroup ? "群" : isSolo ? "自" : SEC.escapeHtml((th.title || "友").slice(0, 1))}
                  </div>
                  <div class="enlab-thread-main">
                    <div class="enlab-thread-top">
                      <span class="enlab-thread-name">${SEC.escapeHtml(th.title)}</span>
                      <span class="muted-text" style="font-size:11px;white-space:nowrap;">${SEC.escapeHtml(th.updatedAt || "")}</span>
                    </div>
                    <div class="enlab-thread-preview">${SEC.escapeHtml(preview)}</div>
                    <div class="enlab-thread-badges">
                      <span class="enlab-type-badge ${isGroup ? "is-group" : ""}">${SEC.escapeHtml(typeLabel)}</span>
                      ${devCnt > 0 ? `<span class="enlab-dev-count-badge">🧪 開発ルーム ${devCnt}件</span>` : ""}
                    </div>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
      `
          : `
        <div class="home-empty-card">
          <p style="margin:0;font-weight:800;">まだトークルームがありません</p>
          <p class="muted-text" style="margin:0;">いきなり開発ルームを作らず、まずは「繋がり」から気になるつくり手と1対1トークで雑談から始めましょう。</p>
          <button type="button" class="btn btn-primary btn-sm" id="enlabEmptyToMakersBtn">地域のつくり手を見る</button>
        </div>
      `
      }
    `;
  }

  function buildThreadDetailHtml(thread, allThreads, currentUserId) {
    const devRooms = thread.devRooms || [];
    const msgs = thread.messages || [];

    // グループ発展時：元の1対1トーク履歴を「当事者本人のみ」が閲覧できるリンク
    const parentDm =
      thread.type === "group" &&
      thread.parentDmId &&
      Array.isArray(thread.dmViewerUserIds) &&
      thread.dmViewerUserIds.includes(currentUserId)
        ? (allThreads || []).find((t) => t.id === thread.parentDmId)
        : null;

    return `
      <div class="enlab-chat-shell">
        <div class="enlab-chat-head">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <button type="button" class="enlab-back-btn" id="enlabThreadBackBtn">← 一覧</button>
            <div style="min-width:0;">
              <div style="font-size:14.5px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${SEC.escapeHtml(thread.title)}</div>
              <div class="muted-text" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${SEC.escapeHtml(thread.subtitle || "")}</div>
            </div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" style="min-height:32px;padding:4px 11px;font-size:11.5px;white-space:nowrap;" id="enlabCreateDevInThreadBtn">＋ 開発ルーム</button>
        </div>

        ${
          parentDm
            ? `
          <div class="enlab-dm-history-banner">
            <span>🔒 発展前の1対1トーク履歴（あなたと当事者のみ閲覧可）</span>
            <button type="button" class="btn btn-soft btn-sm" style="min-height:28px;padding:3px 10px;font-size:11px;" id="enlabOpenParentDmBtn">履歴を見る</button>
          </div>
        `
            : ""
        }

        <div class="enlab-dev-shelf">
          <div class="enlab-dev-shelf-head">
            <strong style="font-size:12.5px;">🧪 このトーク内の開発ルーム（${devRooms.length}件）</strong>
            <span class="muted-text" style="font-size:11px;">同じ相手と複数企画OK</span>
          </div>

          ${
            devRooms.length
              ? `
            <div class="enlab-dev-mini-grid">
              ${devRooms
                .map(
                  (rm) => `
                  <button type="button" class="enlab-dev-mini-card" data-open-dev="${SEC.escapeHtml(rm.id)}">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                      <span class="enlab-dev-count-badge">${SEC.escapeHtml(rm.stepLabel || "STEP 1")}</span>
                      <span class="muted-text" style="font-size:11px;font-weight:800;">${Number(rm.progressPct || 15)}% ➔</span>
                    </div>
                    <strong style="font-size:13px;line-height:1.35;">${SEC.escapeHtml(rm.title)}</strong>
                    <div class="enlab-prog-track"><i style="width:${Math.min(100, Number(rm.progressPct || 15))}%"></i></div>
                    <div class="muted-text" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">次：${SEC.escapeHtml(rm.nextAction || "")}</div>
                  </button>
                `
                )
                .join("")}
            </div>
          `
              : `
            <div class="muted-text" style="font-size:12px;">まだ開発ルームはありません。下のトークで相性やアイディアが固まったら「＋ 開発ルーム」から何個でも作れます。</div>
          `
          }
        </div>

        <div class="enlab-line-feed" id="enlabLineFeedBox">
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
              : `<div class="muted-text" style="text-align:center;padding:24px 8px;">まずは気軽に挨拶や雑談を送ってみましょう！</div>`
          }
        </div>

        <div class="enlab-chat-composer">
          <input id="enlabThreadMsgInput" class="field-input" type="text" maxlength="500" placeholder="メッセージを入力（まずは雑談・相談から♪）" />
          <button type="button" class="btn btn-primary btn-sm" id="enlabThreadMsgSendBtn">送信</button>
        </div>
      </div>
    `;
  }

  function openParentDmReadOnlyModal(parentDm) {
    if (!parentDm) return;
    const msgs = parentDm.messages || [];
    SHELL.openModal(
      `🔒 発展前の1対1トーク履歴（${parentDm.title}）`,
      `
        <p class="muted-text" style="margin:0;">※この履歴はグループへ発展する前の2人だけのトーク記録です。後からグループへ参加した3人目以降のメンバーには表示されません。</p>
        <div class="enlab-line-feed" style="border-radius:14px;border:1px solid var(--line);">
          ${msgs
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
            .join("")}
        </div>
      `
    );
  }

  function openCreateDevRoomModal(thread) {
    SHELL.openModal(
      `${thread.title} の中に開発ルームを作る`,
      `
        <p class="muted-text" style="margin:0;">トークルームの中に商品企画ごとの開発部屋を作ります（同じ相手と何個でも作れます）。</p>
        <div>
          <label for="enlabDevTitleIn" style="display:block;font-weight:800;margin-bottom:4px;">商品・企画タイトル</label>
          <input id="enlabDevTitleIn" class="field-input" type="text" maxlength="80" placeholder="例：完熟トマトの無添加スープパウダー" />
        </div>
        <div>
          <label for="enlabDevNextIn" style="display:block;font-weight:800;margin-bottom:4px;">最初の一歩（ネクストアクション）</label>
          <input id="enlabDevNextIn" class="field-input" type="text" maxlength="80" placeholder="例：サンプル30袋の試作日程を決める" />
        </div>
        <div>
          <label for="enlabDevMemoIn" style="display:block;font-weight:800;margin-bottom:4px;">最初のボード付箋メモ（任意）</label>
          <textarea id="enlabDevMemoIn" class="field-textarea" rows="3" maxlength="140" placeholder="狙いたいターゲットや素材のこだわりを貼っておけます"></textarea>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="enlabDevCreateSubmit">🧪 開発ルームを作成する</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#enlabDevCreateSubmit")?.addEventListener("click", async () => {
          const res = STORE.createDevRoomInThread(thread.id, {
            title: bodyEl.querySelector("#enlabDevTitleIn")?.value,
            nextAction: bodyEl.querySelector("#enlabDevNextIn")?.value,
            firstMemo: bodyEl.querySelector("#enlabDevMemoIn")?.value
          });
          if (res.ok && res.room) {
            SHELL.closeModal();
            SHELL.showToast("開発ルームを作成しました！（AIディアも解放されました）");
            await renderEnlab();
            activeModalTab = "board";
            openDevRoomModal(thread.id, res.room.id);
          } else {
            SHELL.showToast(res.error || "作成できませんでした");
          }
        });
      }
    );
  }

  function openPromoteGroupModal(thread, room, makers) {
    const existingIds = new Set((thread.members || []).map((m) => m.id));
    const candidates = (makers || []).filter((m) => !existingIds.has(m.id));

    if (!candidates.length) {
      SHELL.showToast("招待できる新しいメンバーが見つかりません");
      return;
    }

    SHELL.openModal(
      thread.type === "group" ? "グループへメンバーを追加" : "3人目を追加してグループトークへ発展",
      `
        <p class="muted-text" style="margin:0;">
          ${
            thread.type === "group"
              ? "この開発グループに新しいつくり手メンバーを追加します。"
              : `開発ルーム「${SEC.escapeHtml(room.title)}」を引き継いで3人以上のグループトークへ発展させます。グループトークの会話は一からスタートし、元の1対1トーク履歴は当事者本人のみ閲覧できます。`
          }
        </p>

        <div>
          <label for="enlabInviteMakerSel" style="display:block;font-weight:800;margin-bottom:4px;">招待するつくり手</label>
          <select id="enlabInviteMakerSel" class="field-select">
            ${candidates
              .map(
                (m) => `<option value="${SEC.escapeHtml(m.id)}">${SEC.escapeHtml(m.name)}（${SEC.escapeHtml(m.area)} ・ ${SEC.escapeHtml(m.roleLabel || "")}）</option>`
              )
              .join("")}
          </select>
        </div>

        ${
          thread.type !== "group"
            ? `
          <div>
            <label for="enlabGroupNameIn" style="display:block;font-weight:800;margin-bottom:4px;">グループトーク名（任意）</label>
            <input id="enlabGroupNameIn" class="field-input" type="text" maxlength="60" value="${SEC.escapeHtml(room.title)}チーム" />
          </div>
        `
            : ""
        }

        <button type="button" class="btn btn-primary btn-full" id="enlabPromoteSubmitBtn">🤝 グループトークへ発展させる</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#enlabPromoteSubmitBtn")?.addEventListener("click", async () => {
          const pickedId = bodyEl.querySelector("#enlabInviteMakerSel")?.value;
          const member = candidates.find((m) => m.id === pickedId);
          const gName = bodyEl.querySelector("#enlabGroupNameIn")?.value || "";
          const res = STORE.promoteRoomToGroup(thread.id, room.id, member, gName);
          if (res.ok && res.thread) {
            activeThreadId = res.thread.id;
            SHELL.closeModal();
            SHELL.showToast("グループトークへ発展しました！");
            await renderEnlab();
          } else {
            SHELL.showToast(res.error || "グループ化できませんでした");
          }
        });
      }
    );
  }

  async function openDevRoomModal(threadId, roomId) {
    const data = await STORE.getEnlabData();
    const thread = (data.threads || []).find((t) => t.id === threadId);
    const room = (thread?.devRooms || []).find((r) => r.id === roomId);
    if (!thread || !room) {
      SHELL.showToast("開発ルームが見つかりませんでした");
      return;
    }

    const stepOptions = [
      { idx: 0, label: "STEP 1：タネ（15%）" },
      { idx: 1, label: "STEP 2：企画・原価設計（35%）" },
      { idx: 2, label: "STEP 3：試作・表示確認（65%）" },
      { idx: 3, label: "STEP 4：巣立ち準備（90%）" }
    ];

    let tabBodyHtml = "";

    if (activeModalTab === "board") {
      const notes = room.boardNotes || [];
      tabBodyHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span class="muted-text" style="font-size:11.5px;font-weight:800;">🔒 メンバー限定ルーム</span>
          <select id="enlabRoomStepSel" class="field-select" style="width:auto;min-height:34px;padding:4px 10px;font-size:12px;">
            ${stepOptions
              .map((s) => `<option value="${s.idx}" ${room.stepIdx === s.idx ? "selected" : ""}>${SEC.escapeHtml(s.label)}</option>`)
              .join("")}
          </select>
        </div>

        <div class="enlab-group-promote-box">
          <div style="font-size:12px;">
            <strong>${thread.type === "group" ? "👥 グループ共創中" : "🤝 3人目（デザイナー・加工所等）を呼ぶ"}</strong>
            <div class="muted-text" style="font-size:11px;">${thread.type === "group" ? "さらにメンバーを追加できます" : "この企画を引き継いでグループトークへ発展"}</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" style="min-height:32px;padding:4px 11px;font-size:11.5px;" id="enlabOpenPromoteBtn">＋ メンバー招待</button>
        </div>

        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
            <strong style="font-size:13px;">ホワイトボード付箋（${notes.length}枚）</strong>
            <button type="button" class="btn btn-soft btn-sm" style="min-height:28px;padding:3px 10px;font-size:11.5px;" id="enlabAddStickyToggle">＋ 付箋を貼る</button>
          </div>
          <div id="enlabStickyForm" hidden style="margin-bottom:8px;display:flex;gap:6px;">
            <input id="enlabStickyTextIn" class="field-input" type="text" maxlength="140" placeholder="決定事項やターゲットを付箋にメモ" />
            <button type="button" class="btn btn-primary btn-sm" id="enlabStickyAddBtn">貼る</button>
          </div>
          ${
            notes.length
              ? `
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
                .join("")}
            </div>
          `
              : `<div class="muted-text" style="font-size:12px;">まだ付箋がありません。試作の方向性や条件を貼っておけます。</div>`
          }
        </div>
      `;
    } else if (activeModalTab === "cost") {
      const c = room.cost || { materialYen: 0, packageYen: 0, processYen: 0, priceYen: 0 };
      const totalCost = Number(c.materialYen || 0) + Number(c.packageYen || 0) + Number(c.processYen || 0);
      const price = Math.max(0, Number(c.priceYen || 0));
      const profit = price - totalCost;
      const rate = price > 0 ? Math.round((totalCost / price) * 100) : 0;

      tabBodyHtml = `
        <p class="muted-text" style="margin:0;">1個あたりの原価と販売価格のバランスを試算できます（ルーム内限定）。</p>
        <div class="enlab-cost-summary">
          <div>
            <div class="muted-text" style="font-size:11px;">合計原価</div>
            <strong style="font-size:17px;">¥${totalCost.toLocaleString()}</strong>
          </div>
          <div>
            <div class="muted-text" style="font-size:11px;">粗利（1個あたり）</div>
            <strong style="font-size:17px;color:${profit >= 0 ? "var(--green)" : "#B91C1C"};">¥${profit.toLocaleString()}</strong>
          </div>
          <div>
            <div class="muted-text" style="font-size:11px;">原価率</div>
            <strong style="font-size:17px;color:var(--accent);">${rate}%</strong>
          </div>
        </div>
        <div class="enlab-cost-grid">
          <div>
            <label for="enlabCostMat" style="display:block;font-weight:800;font-size:12px;margin-bottom:3px;">原材料費（円）</label>
            <input id="enlabCostMat" class="field-input" type="number" min="0" value="${Number(c.materialYen || 0)}" />
          </div>
          <div>
            <label for="enlabCostPkg" style="display:block;font-weight:800;font-size:12px;margin-bottom:3px;">包材・ラベル代（円）</label>
            <input id="enlabCostPkg" class="field-input" type="number" min="0" value="${Number(c.packageYen || 0)}" />
          </div>
          <div>
            <label for="enlabCostPrc" style="display:block;font-weight:800;font-size:12px;margin-bottom:3px;">加工・委託費（円）</label>
            <input id="enlabCostPrc" class="field-input" type="number" min="0" value="${Number(c.processYen || 0)}" />
          </div>
          <div>
            <label for="enlabCostSell" style="display:block;font-weight:800;font-size:12px;margin-bottom:3px;">想定販売価格（円）</label>
            <input id="enlabCostSell" class="field-input" type="number" min="0" value="${Number(c.priceYen || 0)}" />
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="enlabSaveCostBtn">原価試算を保存する</button>
      `;
    } else if (activeModalTab === "label") {
      const checks = room.checks || [];
      const doneCnt = checks.filter((c) => c.done).length;
      tabBodyHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <strong style="font-size:13.5px;">食品表示・法規チェックリスト</strong>
          <span class="comm-cat-badge">完了 ${doneCnt} / ${checks.length}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${checks
            .map(
              (chk) => `
              <button type="button" class="enlab-check-row ${chk.done ? "is-done" : ""}" data-toggle-chk="${SEC.escapeHtml(chk.id)}">
                <span style="text-align:left;font-size:13px;font-weight:700;">${chk.done ? "✅" : "⬜"} ${SEC.escapeHtml(chk.label)}</span>
                <span class="muted-text" style="font-size:11px;white-space:nowrap;">${chk.done ? "確認済" : "未確認"}</span>
              </button>
            `
            )
            .join("")}
        </div>
      `;
    } else {
      const ag = room.agreement || { rev: 1, text: "", agreed: false };
      tabBodyHtml = `
        <div class="enlab-agree-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:13.5px;">ゆる約束メモ（役割・費用・秘密保持）</strong>
            <span class="enlab-rev-badge">改訂版 v${Number(ag.rev || 1)}</span>
          </div>
          <p class="muted-text" style="margin:0;font-size:12px;">※内容を書き換えて保存すると自動で版数（v${Number(ag.rev || 1) + 1}）が繰り上がり、合意が再確認待ちになります。</p>
          <textarea id="enlabAgreeTextarea" class="field-textarea" rows="5" maxlength="800">${SEC.escapeHtml(ag.text || "")}</textarea>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" class="btn btn-soft" id="enlabSaveAgreeBtn">内容を更新する</button>
            <button type="button" class="btn ${ag.agreed ? "btn-soft" : "btn-primary"}" id="enlabConfirmAgreeBtn">
              ${ag.agreed ? "✅ 合意済み（v" + Number(ag.rev || 1) + "）" : "🤝 この内容で合意する"}
            </button>
          </div>
        </div>
      `;
    }

    SHELL.openModal(
      room.title,
      `
        <div class="enlab-modal-tabs" role="tablist">
          <button type="button" class="enlab-modal-tab ${activeModalTab === "board" ? "active" : ""}" data-m-tab="board">ボード・進捗</button>
          <button type="button" class="enlab-modal-tab ${activeModalTab === "cost" ? "active" : ""}" data-m-tab="cost">原価・利益</button>
          <button type="button" class="enlab-modal-tab ${activeModalTab === "label" ? "active" : ""}" data-m-tab="label">食品表示</button>
          <button type="button" class="enlab-modal-tab ${activeModalTab === "agree" ? "active" : ""}" data-m-tab="agree">ゆる約束</button>
        </div>
        ${tabBodyHtml}
      `,
      (bodyEl) => {
        bodyEl.querySelectorAll("[data-m-tab]").forEach((btn) => {
          btn.addEventListener("click", () => {
            activeModalTab = btn.getAttribute("data-m-tab") || "board";
            openDevRoomModal(threadId, roomId);
          });
        });

        bodyEl.querySelector("#enlabOpenPromoteBtn")?.addEventListener("click", () => {
          SHELL.closeModal();
          openPromoteGroupModal(thread, room, data.makers);
        });

        bodyEl.querySelector("#enlabRoomStepSel")?.addEventListener("change", async (e) => {
          STORE.updateDevRoom(threadId, roomId, { stepIdx: Number(e.target.value) });
          SHELL.showToast("進捗ステップを更新しました");
          await renderEnlab();
          openDevRoomModal(threadId, roomId);
        });

        bodyEl.querySelector("#enlabAddStickyToggle")?.addEventListener("click", () => {
          const form = bodyEl.querySelector("#enlabStickyForm");
          if (form) form.hidden = !form.hidden;
        });
        bodyEl.querySelector("#enlabStickyAddBtn")?.addEventListener("click", async () => {
          const val = bodyEl.querySelector("#enlabStickyTextIn")?.value || "";
          if (!val.trim()) return;
          STORE.updateDevRoom(threadId, roomId, { addNote: { tone: "orange", text: val } });
          await renderEnlab();
          openDevRoomModal(threadId, roomId);
        });
        bodyEl.querySelectorAll("[data-del-note]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            STORE.updateDevRoom(threadId, roomId, { removeNoteId: btn.getAttribute("data-del-note") });
            await renderEnlab();
            openDevRoomModal(threadId, roomId);
          });
        });

        bodyEl.querySelector("#enlabSaveCostBtn")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, {
            cost: {
              materialYen: Number(bodyEl.querySelector("#enlabCostMat")?.value || 0),
              packageYen: Number(bodyEl.querySelector("#enlabCostPkg")?.value || 0),
              processYen: Number(bodyEl.querySelector("#enlabCostPrc")?.value || 0),
              priceYen: Number(bodyEl.querySelector("#enlabCostSell")?.value || 0)
            }
          });
          SHELL.showToast("原価・利益試算を保存しました");
          await renderEnlab();
          openDevRoomModal(threadId, roomId);
        });

        bodyEl.querySelectorAll("[data-toggle-chk]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            STORE.updateDevRoom(threadId, roomId, { toggleCheckId: btn.getAttribute("data-toggle-chk") });
            await renderEnlab();
            openDevRoomModal(threadId, roomId);
          });
        });

        bodyEl.querySelector("#enlabSaveAgreeBtn")?.addEventListener("click", async () => {
          const text = bodyEl.querySelector("#enlabAgreeTextarea")?.value || "";
          const res = STORE.updateDevRoom(threadId, roomId, { agreementText: text });
          SHELL.showToast(`ゆる約束メモを更新しました（v${res.room?.agreement?.rev || 2}・再合意待ち）`);
          await renderEnlab();
          openDevRoomModal(threadId, roomId);
        });
        bodyEl.querySelector("#enlabConfirmAgreeBtn")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, { confirmAgreement: true });
          SHELL.showToast("ゆる約束メモに合意しました！");
          await renderEnlab();
          openDevRoomModal(threadId, roomId);
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 4. タブ②：繋がり（地域のつくり手：2列リスト ⇄ 国土地理院淡色マップ）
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

  function buildMakersTabHtml(visibleMakers, likedMakerIds) {
    const activeCnt = countMakerFilters();
    const pills = [];
    if (makerQuery.trim()) pills.push({ key: "query", label: `「${makerQuery.trim()}」` });
    if (makerArea !== "all") pills.push({ key: "area", label: `📍 ${makerArea}` });
    if (makerRole !== "all" && ROLE_META[makerRole]) pills.push({ key: "role", label: ROLE_META[makerRole].label });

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

    const activePillsHtml = pills.length
      ? `
        <div class="comm-active-pills">
          ${pills
            .map(
              (p) => `<button type="button" class="comm-active-pill" data-clear-maker="${p.key}">${SEC.escapeHtml(p.label)} ✕</button>`
            )
            .join("")}
          <button type="button" class="comm-active-pill is-clear" data-clear-maker="all">すべて解除</button>
        </div>
      `
      : "";

    const contentHtml =
      makerMode === "list"
        ? buildMakersListHtml(visibleMakers, likedMakerIds)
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
      ${activePillsHtml}
      ${contentHtml}
    `;
  }

  function buildMakersListHtml(makers, likedMakerIds) {
    if (!makers.length) {
      return `
        <div class="home-empty-card">
          <p style="margin:0;font-weight:800;">条件に合うつくり手が見つかりません</p>
          <p class="muted-text" style="margin:0;">エリアや職種の絞り込みを広げると他の地域のメンバーも表示されます。</p>
          ${countMakerFilters() > 0 ? `<button type="button" class="btn btn-soft btn-sm" data-clear-maker="all">絞り込みをリセット</button>` : ""}
        </div>
      `;
    }

    return `
      <div class="enlab-maker-grid">
        ${makers
          .map((m) => {
            const cover = safeImgSrc(m.coverUrl || m.avatarUrl);
            const liked = likedMakerIds.includes(m.id);
            const roleInfo = ROLE_META[m.role] || ROLE_META.craft;
            return `
              <article class="enlab-maker-card" data-open-maker="${SEC.escapeHtml(m.id)}">
                <div class="enlab-maker-media">
                  ${cover ? `<img src="${SEC.escapeHtml(cover)}" alt="${SEC.escapeHtml(m.name)}" loading="lazy" />` : `<div style="width:100%;height:100%;display:grid;place-items:center;color:var(--ink-sub);font-weight:800;">${SEC.escapeHtml((m.name || "M").slice(0, 2))}</div>`}
                  <span class="enlab-maker-area-pill">${SEC.escapeHtml(m.area || "エリア未設定")}</span>
                  <button type="button" class="enlab-maker-like-btn ${liked ? "is-liked" : ""}" data-like-maker="${SEC.escapeHtml(m.id)}" aria-label="応援する">${liked ? "♥" : "♡"}</button>
                </div>
                <div class="enlab-maker-info">
                  <div class="enlab-maker-name">${SEC.escapeHtml(m.name)}</div>
                  <div style="display:flex;flex-wrap:wrap;gap:4px;">
                    <span class="enlab-maker-tag">${SEC.escapeHtml(m.roleLabel || roleInfo.label)}</span>
                    ${m.mapVisible === false ? `<span class="enlab-maker-tag is-nomap">地図非掲載</span>` : ""}
                  </div>
                  <p class="enlab-maker-bio">${SEC.escapeHtml(m.bio || "プロフィール準備中")}</p>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function buildMapFloatCardHtml(maker, likedMakerIds) {
    if (!maker) return "";
    const img = safeImgSrc(maker.coverUrl || maker.avatarUrl);
    const liked = likedMakerIds.includes(maker.id);
    return `
      <div class="enlab-map-float-card">
        ${img ? `<img class="enlab-map-float-img" src="${SEC.escapeHtml(img)}" alt="" />` : `<div class="enlab-map-float-img" style="display:grid;place-items:center;font-weight:900;">${SEC.escapeHtml((maker.name || "M").slice(0, 2))}</div>`}
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <strong style="font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${SEC.escapeHtml(maker.name)}</strong>
            <button type="button" class="icon-btn" id="enlabMapFloatClose" style="width:26px;height:26px;font-size:12px;" aria-label="閉じる">✕</button>
          </div>
          <div class="muted-text" style="font-size:11.5px;">📍 ${SEC.escapeHtml(maker.area)} ・ ${SEC.escapeHtml(maker.roleLabel || "")}</div>
          <div style="display:flex;align-items:center;gap:6px;margin-top:3px;">
            <button type="button" class="btn btn-primary btn-sm" style="min-height:30px;padding:4px 11px;font-size:12px;" data-open-maker="${SEC.escapeHtml(maker.id)}">詳細・トークする</button>
            <button type="button" class="btn btn-soft btn-sm" style="min-height:30px;padding:4px 11px;font-size:12px;" data-like-maker="${SEC.escapeHtml(maker.id)}">${liked ? "♥ 応援済" : "♡ 応援"}</button>
          </div>
        </div>
      </div>
    `;
  }

  async function mountCleanMap(container, makers, likedMakerIds) {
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
    if (!ok || !document.body.contains(mapEl)) {
      stage.outerHTML = `
        <div class="card" style="text-align:center;">
          <p style="margin:0 0 6px;font-weight:800;">オフラインまたは通信弱のためリスト表示へ切り替えました</p>
          <p class="muted-text" style="margin:0 0 10px;">電波が戻ると淡色マップが表示されます。</p>
          ${buildMakersListHtml(makers, likedMakerIds)}
        </div>
      `;
      return;
    }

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
      slot.innerHTML = buildMapFloatCardHtml(picked, likedMakerIds);

      slot.querySelector("#enlabMapFloatClose")?.addEventListener("click", () => {
        selectedMakerId = "";
        refreshPinIcons();
        renderFloatSlot();
      });
      slot.querySelector("[data-open-maker]")?.addEventListener("click", () => {
        if (picked) openMakerDetailModal(picked, likedMakerIds);
      });
      slot.querySelector("[data-like-maker]")?.addEventListener("click", () => {
        if (!picked) return;
        const res = STORE.toggleMakerLike(picked.id);
        SHELL.showToast(res.active ? `${picked.name}さんを応援しました` : "応援を解除しました");
        renderEnlab();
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
        const bounds = L.latLngBounds(pinTargets.map((x) => x.coords));
        leafletMap.fitBounds(bounds, { padding: [46, 46], maxZoom: 13 });
      } else if (pinTargets.length === 1) {
        leafletMap.setView(pinTargets[0].coords, 12);
      } else {
        leafletMap.setView([34.790, 135.650], 11);
      }
    };

    stage.querySelector("#enlabMapFitAllBtn")?.addEventListener("click", fitAllPins);
    stage.querySelector("#enlabMapGpsBtn")?.addEventListener("click", () => {
      if (!navigator.geolocation) {
        SHELL.showToast("位置情報が利用できません");
        return;
      }
      SHELL.showToast("現在地付近へ移動中...");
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

  function openMakerDetailModal(maker, likedMakerIds) {
    if (!maker) return;
    const cover = safeImgSrc(maker.coverUrl || maker.avatarUrl);
    const liked = likedMakerIds.includes(maker.id);
    SHELL.openModal(
      maker.name || "つくり手プロフィール",
      `
        ${cover ? `<img src="${SEC.escapeHtml(cover)}" alt="" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:14px;display:block;border:1px solid var(--line);" />` : ""}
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
        ${
          (maker.tags || []).length
            ? `<div class="enlab-chip-group">${maker.tags.map((t) => `<span class="enlab-maker-tag">#${SEC.escapeHtml(t)}</span>`).join("")}</div>`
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
            SHELL.showToast(
              res.isNew
                ? `${maker.name}さんとの1対1トークを始めました！まずは気軽にお話ししましょう`
                : `${maker.name}さんとのトークルームを開きました`
            );
            await renderEnlab();
          }
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 5. タブ③：AIディア（開発ルームまで発展したグループ／案件限定）
  // ---------------------------------------------------------
  function generateCombinedIdeas(mat, proc, scene) {
    const m = SEC.sanitizePlainText(mat || "地元野菜", 30);
    const p = SEC.sanitizePlainText(proc || "小ロット加工", 30);
    const s = SEC.sanitizePlainText(scene || "週末マルシェ", 30);

    return [
      {
        badge: "王道・テスト販売向け",
        title: `${m}の無添加「${p}」食べきり小袋`,
        summary: `${s}向けに、素材の香りを活かした小ロット30個から試せる定番仕様。窓付きクラフト袋で中身の色味を見せると手に取られやすくなります。`
      },
      {
        badge: "規格外ロス削減コラボ",
        title: `訳あり${m}を丸ごと活かした「${p}」ギフト瓶`,
        summary: `キズやサイズ不揃いで出荷できない${m}をアップサイクル。${s}の場でお客さんの試食感想を集めながらラベルを育てる共創企画です。`
      },
      {
        badge: "体験・ペアリング企画",
        title: `${s}で味わう「${m} × ${p}」お試しペアセット`,
        summary: `単品販売だけでなく、飲み物や主食と組み合わせた2種セットにすることで客単価アップとSNS口コミを狙うアイデアです。`
      }
    ];
  }

  function buildAideaTabHtml(allRooms) {
    // 開発ルームまで発展した案件が1件もない場合はロック画面を表示
    if (!allRooms || !allRooms.length) {
      return `
        <div class="home-empty-card" style="padding:24px 16px;">
          <div style="font-size:28px;">🔒</div>
          <p style="margin:0;font-weight:900;font-size:15px;">AIディアは「開発ルーム」発展グループ限定です</p>
          <p class="muted-text" style="margin:0;max-width:420px;">まずは「繋がり」から気になるつくり手と1対1トークで仲良くなり、トークルーム内に「開発ルーム」を作るとAIディアが解放されます。</p>
          <button type="button" class="btn btn-primary btn-sm" id="enlabAideaUnlockGuideBtn">繋がりからトークを始める ➔</button>
        </div>
      `;
    }

    if (!targetDevRoomKey || !allRooms.some((r) => `${r.threadId}::${r.id}` === targetDevRoomKey)) {
      targetDevRoomKey = `${allRooms[0].threadId}::${allRooms[0].id}`;
    }

    if (!generatedIdeas.length) {
      generatedIdeas = generateCombinedIdeas(slotMaterial, slotProcess, slotScene);
    }

    return `
      <div class="enlab-aidea-box">
        <div>
          <strong style="font-size:14.5px;">✨ AIディア（開発ルーム連携発想）</strong>
          <p class="muted-text" style="margin:3px 0 0;">選んだ開発ルームのホワイトボードへ、掛け算アイデアを直接付箋として送れます。</p>
        </div>

        <div class="enlab-slot-group">
          <label for="enlabAideaTargetSel" style="font-size:12px;font-weight:800;">🧪 送り先の開発ルーム</label>
          <select id="enlabAideaTargetSel" class="field-select">
            ${allRooms
              .map((r) => {
                const key = `${r.threadId}::${r.id}`;
                return `<option value="${SEC.escapeHtml(key)}" ${targetDevRoomKey === key ? "selected" : ""}>${SEC.escapeHtml(r.title)}（${SEC.escapeHtml(r.threadTitle)}）</option>`;
              })
              .join("")}
          </select>
        </div>

        <div class="enlab-slot-group">
          <label for="enlabSlotMatIn" style="font-size:12px;font-weight:800;">① 素材・農産物</label>
          <div class="enlab-chip-group">
            ${AIDEA_PRESETS.materials
              .map(
                (item) => `<button type="button" class="enlab-chip ${slotMaterial === item ? "active" : ""}" data-slot-mat="${SEC.escapeHtml(item)}">${SEC.escapeHtml(item)}</button>`
              )
              .join("")}
          </div>
          <input id="enlabSlotMatIn" class="field-input" type="text" maxlength="30" value="${SEC.escapeHtml(slotMaterial)}" />
        </div>

        <div class="enlab-slot-group">
          <label for="enlabSlotProcIn" style="font-size:12px;font-weight:800;">② 加工・工夫</label>
          <div class="enlab-chip-group">
            ${AIDEA_PRESETS.processes
              .map(
                (item) => `<button type="button" class="enlab-chip ${slotProcess === item ? "active" : ""}" data-slot-proc="${SEC.escapeHtml(item)}">${SEC.escapeHtml(item)}</button>`
              )
              .join("")}
          </div>
          <input id="enlabSlotProcIn" class="field-input" type="text" maxlength="30" value="${SEC.escapeHtml(slotProcess)}" />
        </div>

        <div class="enlab-slot-group">
          <label for="enlabSlotSceneIn" style="font-size:12px;font-weight:800;">③ 届け先・シーン</label>
          <div class="enlab-chip-group">
            ${AIDEA_PRESETS.scenes
              .map(
                (item) => `<button type="button" class="enlab-chip ${slotScene === item ? "active" : ""}" data-slot-scene="${SEC.escapeHtml(item)}">${SEC.escapeHtml(item)}</button>`
              )
              .join("")}
          </div>
          <input id="enlabSlotSceneIn" class="field-input" type="text" maxlength="30" value="${SEC.escapeHtml(slotScene)}" />
        </div>

        <button type="button" class="btn btn-primary btn-full" id="enlabGenerateIdeaBtn">✨ 3つを掛け合わせて企画案をつくる</button>
      </div>

      <div class="enlab-thread-list">
        ${generatedIdeas
          .map(
            (idea, idx) => `
            <article class="enlab-idea-result">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span class="comm-cat-badge">${SEC.escapeHtml(idea.badge)}</span>
                <span class="muted-text" style="font-size:11px;">企画案 ${idx + 1}</span>
              </div>
              <strong style="font-size:15px;">${SEC.escapeHtml(idea.title)}</strong>
              <p style="margin:0;font-size:13px;line-height:1.6;color:var(--ink);">${SEC.escapeHtml(idea.summary)}</p>
              <button type="button" class="btn btn-soft btn-full" data-send-idea-note="${idx}">📌 この案を開発ルームのボードに貼る ➔</button>
            </article>
          `
          )
          .join("")}
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 6. メイン描画 ＆ A案タブ再タップぐるぐる切替登録
  // ---------------------------------------------------------
  async function renderEnlab() {
    const container = document.getElementById("view-enlab");
    if (!container) return;

    destroyMap();
    const data = await STORE.getEnlabData();
    const threads = data.threads || [];
    const allRooms = data.allRooms || [];
    const makers = data.makers || [];
    const likedMakers = data.likedMakerIds || [];
    const currentUserId = data.currentUserId || "me";

    let bodyHtml = "";
    if (mainSubTab === "rooms") {
      const activeThread = activeThreadId ? threads.find((t) => t.id === activeThreadId) : null;
      if (activeThread) {
        bodyHtml = buildThreadDetailHtml(activeThread, threads, currentUserId);
      } else {
        activeThreadId = "";
        bodyHtml = buildThreadsListHtml(threads);
      }
    } else if (mainSubTab === "makers") {
      const visibleMakers = filterMakers(makers);
      bodyHtml = buildMakersTabHtml(visibleMakers, likedMakers);
    } else {
      bodyHtml = buildAideaTabHtml(allRooms);
    }

    container.innerHTML = `
      <div class="enlab-wrap">
        <div class="enlab-tabs" role="tablist" aria-label="enLABタブ">
          <button type="button" role="tab" class="enlab-tab ${mainSubTab === "rooms" ? "active" : ""}" data-enlab-tab="rooms" aria-selected="${mainSubTab === "rooms" ? "true" : "false"}">トークルーム</button>
          <button type="button" role="tab" class="enlab-tab ${mainSubTab === "makers" ? "active" : ""}" data-enlab-tab="makers" aria-selected="${mainSubTab === "makers" ? "true" : "false"}">繋がり</button>
          <button type="button" role="tab" class="enlab-tab ${mainSubTab === "aidea" ? "active" : ""}" data-enlab-tab="aidea" aria-selected="${mainSubTab === "aidea" ? "true" : "false"}">AIディア</button>
        </div>

        ${bodyHtml}
      </div>
    `;

    // 1階層目タブ切替
    container.querySelectorAll("[data-enlab-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-enlab-tab");
        if (["rooms", "makers", "aidea"].includes(next)) {
          mainSubTab = next;
          renderEnlab();
        }
      });
    });

    // ① トークルーム操作
    if (mainSubTab === "rooms") {
      const activeThread = activeThreadId ? threads.find((t) => t.id === activeThreadId) : null;

      if (!activeThread) {
        container.querySelectorAll("[data-thr-filter]").forEach((btn) => {
          btn.addEventListener("click", () => {
            threadFilter = btn.getAttribute("data-thr-filter") || "all";
            renderEnlab();
          });
        });

        container.querySelector("#enlabGoMakersBtn")?.addEventListener("click", () => {
          mainSubTab = "makers";
          renderEnlab();
        });
        container.querySelector("#enlabEmptyToMakersBtn")?.addEventListener("click", () => {
          mainSubTab = "makers";
          renderEnlab();
        });

        container.querySelectorAll("[data-open-thread]").forEach((btn) => {
          btn.addEventListener("click", () => {
            activeThreadId = btn.getAttribute("data-open-thread") || "";
            renderEnlab();
          });
        });
      } else {
        // トーク詳細画面のスクロールを最新へ
        const feedBox = container.querySelector("#enlabLineFeedBox");
        if (feedBox) feedBox.scrollTop = feedBox.scrollHeight;

        container.querySelector("#enlabThreadBackBtn")?.addEventListener("click", () => {
          activeThreadId = "";
          renderEnlab();
        });

        container.querySelector("#enlabCreateDevInThreadBtn")?.addEventListener("click", () => {
          openCreateDevRoomModal(activeThread);
        });

        container.querySelector("#enlabOpenParentDmBtn")?.addEventListener("click", () => {
          const parentDm = threads.find((t) => t.id === activeThread.parentDmId);
          if (parentDm) openParentDmReadOnlyModal(parentDm);
        });

        container.querySelectorAll("[data-open-dev]").forEach((btn) => {
          btn.addEventListener("click", () => {
            activeModalTab = "board";
            openDevRoomModal(activeThread.id, btn.getAttribute("data-open-dev"));
          });
        });

        const sendLineMsg = async () => {
          const inp = container.querySelector("#enlabThreadMsgInput");
          const val = inp?.value || "";
          if (!val.trim()) return;
          const res = STORE.sendThreadMessage(activeThread.id, val);
          if (res.ok) await renderEnlab();
        };
        container.querySelector("#enlabThreadMsgSendBtn")?.addEventListener("click", sendLineMsg);
        container.querySelector("#enlabThreadMsgInput")?.addEventListener("keydown", (e) => {
          if (e.key === "Enter") sendLineMsg();
        });
      }
    }

    // ② 繋がり（地域のつくり手）操作
    if (mainSubTab === "makers") {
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
          const k = btn.getAttribute("data-clear-maker");
          if (k === "all" || k === "query") makerQuery = "";
          if (k === "all" || k === "area") makerArea = "all";
          if (k === "all" || k === "role") makerRole = "all";
          renderEnlab();
        });
      });

      container.querySelectorAll("[data-like-maker]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const id = btn.getAttribute("data-like-maker");
          const res = STORE.toggleMakerLike(id);
          SHELL.showToast(res.active ? "応援を送りました！" : "応援を解除しました");
          renderEnlab();
        });
      });

      container.querySelectorAll("[data-open-maker]").forEach((el) => {
        el.addEventListener("click", () => {
          const id = el.getAttribute("data-open-maker");
          const found = (makers || []).find((m) => m.id === id);
          if (found) openMakerDetailModal(found, likedMakers);
        });
      });

      if (makerMode === "map") {
        await mountCleanMap(container, visibleMakers, likedMakers);
      }
    }

    // ③ AIディア操作
    if (mainSubTab === "aidea") {
      container.querySelector("#enlabAideaUnlockGuideBtn")?.addEventListener("click", () => {
        mainSubTab = "makers";
        renderEnlab();
      });

      container.querySelector("#enlabAideaTargetSel")?.addEventListener("change", (e) => {
        targetDevRoomKey = e.target.value;
      });

      container.querySelectorAll("[data-slot-mat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          slotMaterial = btn.getAttribute("data-slot-mat") || "";
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-slot-proc]").forEach((btn) => {
        btn.addEventListener("click", () => {
          slotProcess = btn.getAttribute("data-slot-proc") || "";
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-slot-scene]").forEach((btn) => {
        btn.addEventListener("click", () => {
          slotScene = btn.getAttribute("data-slot-scene") || "";
          renderEnlab();
        });
      });

      container.querySelector("#enlabGenerateIdeaBtn")?.addEventListener("click", () => {
        slotMaterial = container.querySelector("#enlabSlotMatIn")?.value || slotMaterial;
        slotProcess = container.querySelector("#enlabSlotProcIn")?.value || slotProcess;
        slotScene = container.querySelector("#enlabSlotSceneIn")?.value || slotScene;
        generatedIdeas = generateCombinedIdeas(slotMaterial, slotProcess, slotScene);
        SHELL.showToast("3つの企画案を作成しました！");
        renderEnlab();
      });

      container.querySelectorAll("[data-send-idea-note]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const idx = Number(btn.getAttribute("data-send-idea-note"));
          const idea = generatedIdeas[idx];
          if (!idea || !targetDevRoomKey) return;
          const [tId, rId] = targetDevRoomKey.split("::");
          const res = STORE.updateDevRoom(tId, rId, {
            addNote: { tone: "green", text: `【AIディア】${idea.title}：${idea.summary}` }
          });
          if (res.ok) {
            mainSubTab = "rooms";
            activeThreadId = tId;
            activeModalTab = "board";
            SHELL.showToast("開発ルームのホワイトボードに付箋を貼りました！");
            await renderEnlab();
            openDevRoomModal(tId, rId);
          }
        });
      });
    }
  }

  // A案：最上部で「enLAB」タブを再タップすると トークルーム → 繋がり → AIディア がぐるぐる回る
  if (typeof SHELL.registerSubTabCycler === "function") {
    SHELL.registerSubTabCycler("enlab", () => {
      const order = ["rooms", "makers", "aidea"];
      const nextIdx = (order.indexOf(mainSubTab) + 1) % order.length;
      mainSubTab = order[nextIdx];
      renderEnlab();
    });
  }

  SHELL.registerViewRenderer("enlab", renderEnlab);
})();