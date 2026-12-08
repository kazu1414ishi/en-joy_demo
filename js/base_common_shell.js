/* =========================================================
   EN•joy Base Common Shell (js/base_common_shell.js) v4.6
   ・固定5タブ切替（第4タブ「食の知恵袋」統一）＆テラコッタドット自動消灯
   ・全モーダル／ドロワー左上の統一「← 戻る」＋スマホ戻る（popstate）離脱防止
   ・タブ横断ワープ時の「← さっきの画面へ戻る」帰還ピル
   ・右上メニュー最上部の「0.1秒逆引き説明書（検索＆現地1タップ直行）」
   ========================================================= */

(function () {
  "use strict";

  const CFG = window.ENJOY_CONFIG;
  const SEC = window.ENJOY_SECURITY;
  const STORE = window.ENJOY_STORE;

  if (!CFG || !SEC || !STORE) {
    console.error("[EN•joy] config / security / store が先に読み込まれていません");
    return;
  }

  let activeTab = "home";
  const viewRenderers = {};
  const backHandlers = Object.create(null);
  const canGoBackHandlers = Object.create(null);
  let crossTabOrigin = null; // { tab: string, label: string } | null
  let _sentinelArmed = false;
  let toastTimer = null;

  const TAB_NAME_MAP = Object.freeze({
    home: "ホーム",
    community: "みんな",
    enlab: "enLAB",
    season: "食の知恵袋",
    marche: "マルシェ"
  });

  function getTabLabel(tabId) {
    const hit = (CFG.TABS || []).find((t) => t.id === tabId);
    return hit?.label || TAB_NAME_MAP[tabId] || "前の画面";
  }

  // ---------------------------------------------------------
  // 0. スマホ「戻る（popstate）」離脱防止ガード（Single-Sentinel方式）
  // ---------------------------------------------------------
  function hasActiveBackTarget() {
    if (document.getElementById("en-enchan-guide-modal")?.classList.contains("open")) return true;
    if (document.getElementById("en-welcome-concierge")?.classList.contains("open")) return true;
    const modalBd = document.getElementById("commonModalBackdrop");
    if (modalBd && !modalBd.hidden) return true;
    if (document.getElementById("en-nest-modal")?.classList.contains("open")) return true;
    const notif = document.getElementById("notifDrawer");
    const menu = document.getElementById("menuDrawer");
    if ((notif && !notif.hidden) || (menu && !menu.hidden)) return true;
    if (typeof canGoBackHandlers[activeTab] === "function" && canGoBackHandlers[activeTab]()) return true;
    if (crossTabOrigin && crossTabOrigin.tab && crossTabOrigin.tab !== activeTab) return true;
    return false;
  }

  function armBackSentinel() {
    if (_sentinelArmed || !hasActiveBackTarget()) return;
    try {
      window.history.pushState({ enjoySentinel: 1 }, "");
      _sentinelArmed = true;
    } catch {
      /* ignore */
    }
  }

  function registerBackHandler(tabId, onBackFn, canBackFn) {
    if (!tabId) return;
    if (typeof onBackFn === "function") backHandlers[tabId] = onBackFn;
    if (typeof canBackFn === "function") canGoBackHandlers[tabId] = canBackFn;
  }

  function executeStepBack() {
    if (document.getElementById("en-enchan-guide-modal")?.classList.contains("open")) {
      window.ENJOY_ENCHAN?.closeGuideModal?.();
      return true;
    }
    if (document.getElementById("en-welcome-concierge")?.classList.contains("open")) {
      window.ENJOY_ENCHAN?.closeWelcomeConcierge?.();
      return true;
    }
    const modalBd = document.getElementById("commonModalBackdrop");
    if (modalBd && !modalBd.hidden) {
      closeModal();
      return true;
    }
    if (document.getElementById("en-nest-modal")?.classList.contains("open")) {
      window.ENJOY_ENCHAN?.closeNestModal?.();
      return true;
    }
    const notif = document.getElementById("notifDrawer");
    const menu = document.getElementById("menuDrawer");
    if ((notif && !notif.hidden) || (menu && !menu.hidden)) {
      closeAllDrawers();
      return true;
    }
    if (typeof backHandlers[activeTab] === "function" && backHandlers[activeTab]() === true) {
      return true;
    }
    if (crossTabOrigin && crossTabOrigin.tab && crossTabOrigin.tab !== activeTab) {
      const target = crossTabOrigin.tab;
      crossTabOrigin = null;
      syncCrossTabReturnBar();
      switchTab(target, { viaNav: true, isReturn: true });
      return true;
    }
    return false;
  }

  window.addEventListener("popstate", () => {
    _sentinelArmed = false;
    if (hasActiveBackTarget()) {
      executeStepBack();
      if (hasActiveBackTarget()) {
        armBackSentinel();
      }
    }
  });

  // ---------------------------------------------------------
  // 1. トースト・共通モーダル・ドロワー・タブ横断帰還バー制御
  // ---------------------------------------------------------
  function showToast(message) {
    const el = document.getElementById("commonToast");
    if (!el) return;
    el.textContent = String(message || "");
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  function openModal(title, bodyHtml, onBound) {
    const backdrop = document.getElementById("commonModalBackdrop");
    const titleEl = document.getElementById("commonModalTitle");
    const bodyEl = document.getElementById("commonModalBody");
    if (!backdrop || !titleEl || !bodyEl) return;

    titleEl.textContent = String(title || "");
    bodyEl.innerHTML = bodyHtml;
    backdrop.hidden = false;
    armBackSentinel();
    if (typeof onBound === "function") onBound(bodyEl);
  }

  function closeModal() {
    const backdrop = document.getElementById("commonModalBackdrop");
    if (backdrop) backdrop.hidden = true;
  }

  function closeAllDrawers() {
    const bd = document.getElementById("drawerBackdrop");
    const notif = document.getElementById("notifDrawer");
    const menu = document.getElementById("menuDrawer");
    if (bd) bd.hidden = true;
    if (notif) notif.hidden = true;
    if (menu) menu.hidden = true;
  }

  function syncCrossTabReturnBar() {
    const mainEl = document.getElementById("appMain");
    if (!mainEl) return;
    let bar = document.getElementById("crossTabReturnBar");
    if (!crossTabOrigin || !crossTabOrigin.tab || crossTabOrigin.tab === activeTab) {
      if (bar) bar.hidden = true;
      return;
    }
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "crossTabReturnBar";
      bar.className = "cross-tab-return-bar";
      mainEl.prepend(bar);
    }
    bar.hidden = false;
    bar.innerHTML = `
      <button type="button" class="nav-back-pill is-return" id="crossTabReturnGoBtn">
        ← ${SEC.escapeHtml(crossTabOrigin.label)}
      </button>
      <button type="button" class="cross-tab-return-dismiss" id="crossTabReturnCloseBtn" aria-label="案内を閉じる">✕</button>
    `;
    bar.querySelector("#crossTabReturnGoBtn")?.addEventListener("click", () => {
      const target = crossTabOrigin?.tab || "home";
      crossTabOrigin = null;
      bar.hidden = true;
      switchTab(target, { viaNav: true, isReturn: true });
    });
    bar.querySelector("#crossTabReturnCloseBtn")?.addEventListener("click", () => {
      crossTabOrigin = null;
      bar.hidden = true;
    });
  }

  // ---------------------------------------------------------
  // 2. テラコッタドット ＆ 未読件数バッジ同期
  // ---------------------------------------------------------
  function syncIndicators() {
    const dots = STORE.getTabDots();
    document.querySelectorAll("#bottomNav .nav-dot[data-dot]").forEach((el) => {
      const tabId = el.getAttribute("data-dot");
      el.hidden = !(tabId && tabId !== "home" && dots[tabId]);
    });

    const notifs = STORE.getNotifications();
    const unreadCount = notifs.filter((n) => n && n.unread).length;
    const badge = document.getElementById("headerNotifCount");
    if (badge) {
      badge.textContent = String(unreadCount);
      badge.classList.toggle("is-zero", unreadCount === 0);
    }
  }

  // ---------------------------------------------------------
  // 3. 5タブ切替 ＆ 未移行タブの静かなプレースホルダー
  // ---------------------------------------------------------
  function renderPlaceholderTab(tabId) {
    const sec = document.getElementById(`view-${tabId}`);
    if (!sec) return;

    const meta = {
      community: { title: "みんな", desc: "つぶやき・ブログ・50:50おすすめ紹介を読み込み中です。" },
      enlab: { title: "enLAB", desc: "異業種トークと商品開発ルームを読み込み中です。" },
      season: { title: "食の知恵袋", desc: "旬図鑑・買い出し献立・食の科学を読み込み中です。" },
      marche: { title: "マルシェ", desc: "週末マルシェ日程と販売予定ショーケースを読み込み中です。" }
    }[tabId];

    if (!meta) return;

    sec.innerHTML = `
      <div class="tab-placeholder">
        <h2>${SEC.escapeHtml(meta.title)}</h2>
        <p>${SEC.escapeHtml(meta.desc)}</p>
        <button type="button" class="nav-back-pill" data-goto-home="1">← ホームへ戻る</button>
      </div>
    `;
    sec.querySelector("[data-goto-home]")?.addEventListener("click", () => switchTab("home", { viaNav: true }));
  }

  async function renderTab(tabId) {
    if (typeof viewRenderers[tabId] === "function") {
      await viewRenderers[tabId]();
    } else if (tabId !== "home") {
      renderPlaceholderTab(tabId);
    }
  }

  async function switchTab(tabId, opts = {}) {
    const valid = CFG.TABS.some((t) => t.id === tabId);
    const nextTab = valid ? tabId : "home";
    const prevTab = activeTab;

    if (!opts.viaNav && !opts.isBoot && !opts.isReturn && prevTab && prevTab !== nextTab) {
      crossTabOrigin = { tab: prevTab, label: getTabLabel(prevTab) };
    } else if (opts.viaNav || opts.isReturn || crossTabOrigin?.tab === nextTab) {
      crossTabOrigin = null;
    }

    activeTab = nextTab;
    document.body.classList.remove("is-immersive-work", "is-enlab-studio");

    if (nextTab !== "home") {
      STORE.clearTabDot(nextTab);
    }

    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${nextTab}`);
    });

    document.querySelectorAll("#bottomNav .nav-item[data-tab]").forEach((btn) => {
      const isCurrent = btn.getAttribute("data-tab") === nextTab;
      btn.classList.toggle("active", isCurrent);
      if (isCurrent) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    document.getElementById("topHeader")?.classList.remove("is-hidden");
    document.getElementById("bottomNav")?.classList.remove("is-hidden");
    document.body.classList.remove("bars-hidden");
    window.scrollTo({ top: 0, behavior: "auto" });

    syncIndicators();
    syncCrossTabReturnBar();
    if (crossTabOrigin) armBackSentinel();
    await renderTab(nextTab);
  }

  // ---------------------------------------------------------
  // 4. スマホ：下スクロールでヘッダー＆ボトムナビ自動隠蔽
  // ---------------------------------------------------------
  function initScrollAutoHide() {
    const header = document.getElementById("topHeader");
    const nav = document.getElementById("bottomNav");
    if (!header || !nav) return;

    let lastY = window.scrollY || 0;
    let downAcc = 0;
    let upAcc = 0;
    let hidden = false;

    const setHidden = (flag) => {
      if (hidden === flag) return;
      hidden = flag;
      header.classList.toggle("is-hidden", flag);
      nav.classList.toggle("is-hidden", flag);
      document.body.classList.toggle("bars-hidden", flag);
    };

    window.addEventListener(
      "scroll",
      () => {
        if (window.innerWidth >= 900) {
          setHidden(false);
          return;
        }
        const curY = Math.max(0, window.scrollY || 0);
        const nearTop = curY < 40;
        const nearBottom = curY + window.innerHeight >= document.documentElement.scrollHeight - 56;

        if (nearTop || nearBottom) {
          downAcc = 0;
          upAcc = 0;
          setHidden(false);
          lastY = curY;
          return;
        }

        const delta = curY - lastY;
        if (delta > 0) {
          downAcc += delta;
          upAcc = 0;
          if (downAcc > 44) setHidden(true);
        } else if (delta < 0) {
          upAcc += Math.abs(delta);
          downAcc = 0;
          if (upAcc > 16) setHidden(false);
        }
        lastY = curY;
      },
      { passive: true }
    );

    window.addEventListener("resize", () => {
      if (window.innerWidth >= 900) setHidden(false);
    });
  }

  // ---------------------------------------------------------
  // 5. お知らせドロワー（左上に統一「← 戻る」搭載）
  // ---------------------------------------------------------
  function openNotifDrawer() {
    closeAllDrawers();
    const bd = document.getElementById("drawerBackdrop");
    const drawer = document.getElementById("notifDrawer");
    if (!bd || !drawer) return;

    const list = STORE.getNotifications();
    const hasUnread = list.some((n) => n && n.unread);

    drawer.innerHTML = `
      <div class="drawer-head">
        <button type="button" class="nav-back-pill" id="notifBackBtn">← 戻る</button>
        <h2 class="drawer-title">お知らせ</h2>
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:6px;">
          ${hasUnread ? `<button type="button" class="btn btn-soft btn-sm" id="notifReadAllBtn" style="min-height:32px;padding:4px 9px;font-size:11.5px;">すべて既読</button>` : ""}
        </div>
      </div>
      <div class="drawer-body">
        ${
          list.length
            ? list
                .map(
                  (n) => `
                <button type="button" class="notif-item ${n.unread ? "is-unread" : ""}" data-notif-id="${SEC.escapeHtml(n.id)}" data-notif-tab="${SEC.escapeHtml(n.targetTab || "home")}">
                  <div class="notif-item-meta">
                    <span>${SEC.escapeHtml(n.category || "お知らせ")}</span>
                    <span>${SEC.escapeHtml(n.time || "")}</span>
                  </div>
                  <div class="notif-item-body">${SEC.escapeHtml(n.text || "")}</div>
                </button>
              `
                )
                .join("")
            : `
              <div class="card" style="text-align:center;">
                <p style="margin:0 0 4px;font-weight:800;">新しいお知らせはありません</p>
                <p class="muted-text" style="margin:0;">反応・enLABの更新・新着案内がここに届きます。</p>
              </div>
            `
        }
      </div>
    `;

    bd.hidden = false;
    drawer.hidden = false;
    armBackSentinel();

    drawer.querySelector("#notifBackBtn")?.addEventListener("click", closeAllDrawers);
    drawer.querySelector("#notifReadAllBtn")?.addEventListener("click", () => {
      STORE.markAllNotificationsRead();
      syncIndicators();
      openNotifDrawer();
      showToast("すべてのお知らせを既読にしました");
    });
    drawer.querySelectorAll("[data-notif-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-notif-id");
        const tab = btn.getAttribute("data-notif-tab") || "home";
        STORE.markNotificationRead(id);
        syncIndicators();
        closeAllDrawers();
        switchTab(tab);
      });
    });
  }

  // ---------------------------------------------------------
  // 5-B. 0.1秒逆引き説明書（キーワード検索＆1タップ現地ワープ）
  // ---------------------------------------------------------
  const MANUAL_ITEMS = Object.freeze([
    {
      id: "m-meal-build", cat: "season", badge: "食の知恵袋",
      title: "買い出し・1週間献立をサクッと組みたい",
      summary: "品数と旬食材を選ぶだけで、栄養バランスと下準備時間まで自動で整います。",
      keywords: "献立 買い出し メニュー 3ステップ 栄養 料理 ご飯",
      nav: { tab: "season", action: "startBuilder" }
    },
    {
      id: "m-prep-batch", cat: "season", badge: "食の知恵袋",
      title: "まとめ切り・下味冷凍の手順を見たい",
      summary: "同じ切り方を合算し、野菜→肉・魚の衛生順で下ごしらえリストを表示します。",
      keywords: "下準備 下ごしらえ 作り置き 冷凍 切る 時短 作るリスト",
      nav: { tab: "season", mainSubTab: "recipe", recipeSubMode: "weekly", v4CurrentPane: "prep" }
    },
    {
      id: "m-pantry", cat: "season", badge: "食の知恵袋",
      title: "家の調味料ストック・定番買いを登録したい",
      summary: "今ある調味料で作れる料理が優先され、切れた時は買物リストへ自動連携します。",
      keywords: "調味料 ストック 醤油 塩麹 定番 卵 牛乳 在庫",
      nav: { tab: "season", mainSubTab: "recipe", recipeSubMode: "weekly", action: "openPantrySettings" }
    },
    {
      id: "m-family", cat: "season", badge: "食の知恵袋",
      title: "家族の人数・成長期栄養・アレルギーを設定したい",
      summary: "端末内のみ（外部送信ゼロ）で安全に保存され、よそい分け比率を自動計算します。",
      keywords: "家族 子供 成長期 カルシウム 鉄 アレルギー NG 人数 カロリー",
      nav: { tab: "season", mainSubTab: "recipe", recipeSubMode: "weekly", action: "openFamilyModal" }
    },
    {
      id: "m-shun", cat: "season", badge: "食の知恵袋",
      title: "今月の旬食材・保存法・食の科学を知りたい",
      summary: "12ヶ月ダイヤルで旬の栄養や規格外活用のコツ、10秒クイズを見られます。",
      keywords: "旬 野菜 果物 魚 保存 大根 みかん 栄養 八訂 クイズ 科学",
      nav: { tab: "season", mainSubTab: "seasonal" }
    },
    {
      id: "m-enlab-solo", cat: "enlab", badge: "enLAB",
      title: "まずは1人でこっそり新商品を企画・原価試算したい",
      summary: "初期状態は完全非公開。3cm送料負け診断や試作比較を自分のペースで進められます。",
      keywords: "商品開発 1人 原価 利益 試作 非公開 送料 3cm 企画",
      nav: { tab: "enlab", subTab: "rooms", action: "soloCreate" }
    },
    {
      id: "m-enlab-match", cat: "enlab", badge: "enLAB",
      title: "異業種の相棒（農家・加工所・デザイナー）を探したい",
      summary: "相性スコア順リストや距離円マップから探し、気軽な1対1トークから始められます。",
      keywords: "出会い マッチング 相性 農家 加工 工房 デザイン 地図 トーク コラボ",
      nav: { tab: "enlab", subTab: "search" }
    },
    {
      id: "m-enlab-rooms", cat: "enlab", badge: "enLAB",
      title: "進行中の開発ルーム・ロードマップ・アトリエを開く",
      summary: "攻略マップで課題を潰し、お品書きボードや法規7項目チェックを仕上げます。",
      keywords: "開発ルーム ロードマップ アトリエ お品書き 食品表示 法規 緊急非公開",
      nav: { tab: "enlab", subTab: "rooms", roomsMode: "timeline" }
    },
    {
      id: "m-comm-post", cat: "community", badge: "みんな",
      title: "つぶやき・開発ブログ・50:50おすすめ道具を投稿したい",
      summary: "電波が弱い場所でも自動で下書き保護。ブログはつぶやきへ1行自動連動します。",
      keywords: "つぶやき ブログ 投稿 シェア 50:50 アフィリエイト 楽天 Amazon ハッシュタグ",
      nav: { tab: "community", subTab: "tweet", action: "compose" }
    },
    {
      id: "m-marche", cat: "marche", badge: "マルシェ",
      title: "関西・北河内の週末マルシェ日程や販売予定商品を見たい",
      summary: "週末のお出かけ日程や、開発室から生まれた新作の発売通知（🔔ほしい！）を登録できます。",
      keywords: "マルシェ イベント 枚方 寝屋川 大阪 京都 販売予定 予約 ほしい",
      nav: { tab: "marche", mode: "events" }
    },
    {
      id: "m-enchan", cat: "home", badge: "ホーム・設定",
      title: "エンちゃんの巣・お散歩ON/OFF・文字サイズを変えたい",
      summary: "お散歩は「にぎやか／巣だけ／OFF」の3段階でいつでも切り替えられます。",
      keywords: "エンちゃん 巣 お散歩 邪魔 オフ 消す 文字サイズ 大きめ 名刺",
      nav: { tab: "home", action: "openNest" }
    },
    {
      id: "m-ai-credit", cat: "home", badge: "AI・データ",
      title: "AIポイント残高や学習した記憶ノートを確認・削除したい",
      summary: "ポイント消費は必ず(1pt)ボタン押下時のみ。記憶タグは×でいつでも消せます。",
      keywords: "AI クレジット ポイント 残高 課金 記憶 好み リセット プライバシー",
      special: "aiHub"
    }
  ]);

  function openQuickManualModal(initialQuery = "") {
    let query = String(initialQuery || "");
    let cat = "all";

    const cats = [
      { id: "all", label: "すべて" },
      { id: "season", label: "知恵袋" },
      { id: "enlab", label: "enLAB" },
      { id: "community", label: "みんな" },
      { id: "marche", label: "マルシェ" },
      { id: "home", label: "設定" }
    ];

    openModal("逆引き辞書", `<div id="quickManualRoot"></div>`, (bodyEl) => {
      const root = bodyEl.querySelector("#quickManualRoot");
      if (!root) return;

      const draw = () => {
        const q = query.trim().toLowerCase();
        const hits = MANUAL_ITEMS.filter((it) => {
          if (cat !== "all" && it.cat !== cat) return false;
          if (!q) return true;
          return `${it.title} ${it.summary} ${it.keywords} ${it.badge}`.toLowerCase().includes(q);
        });

        root.innerHTML = `
          <div style="display:grid;gap:10px;">
            <input id="qmSearchIn" class="field-input" type="search" value="${SEC.escapeHtml(query)}" placeholder="機能名で検索" autocomplete="off" />

            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${cats.map((c) => `
                <button type="button" class="season-chip ${cat === c.id ? "active" : ""}" data-qm-cat="${c.id}">
                  ${SEC.escapeHtml(c.label)}
                </button>
              `).join("")}
            </div>

            <div class="manual-list-scroll">
              ${hits.length ? hits.map((it) => `
                <div class="manual-card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <span class="pill">${SEC.escapeHtml(it.badge)}</span>
                    <button type="button" class="btn btn-primary btn-sm manual-go-btn" data-qm-go="${SEC.escapeHtml(it.id)}">開く</button>
                  </div>
                  <strong class="manual-card-title">${SEC.escapeHtml(it.title)}</strong>
                  <div class="manual-card-desc">${SEC.escapeHtml(it.summary)}</div>
                </div>
              `).join("") : `
                <div class="card" style="text-align:center;padding:18px;">
                  <p style="margin:0;font-weight:800;">該当する項目が見つかりません</p>
                  <p class="muted-text" style="margin:4px 0 0;font-size:12px;">別の言葉（例：レシピ、開発、マルシェ、文字）で試してみてください。</p>
                </div>
              `}
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:6px;border-top:1px dashed var(--line);">
              <button type="button" class="btn btn-soft btn-sm" style="flex:1;" id="qmOpen3SlideBtn">3コマ案内</button>
              <button type="button" class="btn btn-soft btn-sm" style="flex:1;" id="qmOpenConciergeBtn">初回案内</button>
            </div>
          </div>
        `;

        const inp = root.querySelector("#qmSearchIn");
        inp?.addEventListener("input", (e) => {
          query = e.target.value || "";
          draw();
          const ni = root.querySelector("#qmSearchIn");
          if (ni) {
            ni.focus();
            ni.setSelectionRange(query.length, query.length);
          }
        });

        root.querySelectorAll("[data-qm-cat]").forEach((btn) => {
          btn.addEventListener("click", () => {
            cat = btn.getAttribute("data-qm-cat") || "all";
            draw();
          });
        });

        root.querySelectorAll("[data-qm-go]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const item = MANUAL_ITEMS.find((x) => x.id === btn.getAttribute("data-qm-go"));
            if (!item) return;
            closeModal();
            if (item.special === "aiHub") {
              openAiPartnerHubModal();
              return;
            }
            if (item.nav?.tab) {
              await switchTab(item.nav.tab);
              setTimeout(() => {
                window.dispatchEvent(new CustomEvent("enjoy:navigate", { detail: item.nav }));
              }, 40);
            }
          });
        });

        root.querySelector("#qmOpen3SlideBtn")?.addEventListener("click", () => {
          closeModal();
          window.ENJOY_ENCHAN?.openGuideModal?.(0);
        });
        root.querySelector("#qmOpenConciergeBtn")?.addEventListener("click", () => {
          closeModal();
          window.ENJOY_ENCHAN?.openWelcomeConciergeModal?.();
        });
      };

      draw();
    });
  }

  // ---------------------------------------------------------
  // 6. 右上メニュー（逆引き説明書＋自分専用設定・AI残高・キャッシュ管理）
  // ---------------------------------------------------------
  function openAffiliate50Modal() {
    const aff = STORE.getAffiliate50();
    openModal(
      "応援・還元（50:50）設定",
      `
        <p class="muted-text" style="margin:0;">マルシェ商品棚の「50:50応援シェア」で使うアフィリエイトIDを登録します。</p>
        <div class="card" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center;">
          <div>
            <div class="muted-text">応援クリック数</div>
            <strong style="font-size:20px;color:var(--green);">${Number(aff.totalClicks || 0)}回</strong>
          </div>
          <div>
            <div class="muted-text">還元見込み</div>
            <strong style="font-size:20px;color:var(--wood);">¥${Number(aff.totalEarnedYen || 0).toLocaleString()}</strong>
          </div>
        </div>
        <div>
          <label for="affRakutenIn" style="display:block;font-weight:800;margin-bottom:4px;">楽天アフィリエイトID</label>
          <input id="affRakutenIn" class="field-input" type="text" value="${SEC.escapeHtml(aff.rakutenId || "")}" placeholder="例：rakuten-id-xxxx" />
        </div>
        <div>
          <label for="affAmazonIn" style="display:block;font-weight:800;margin-bottom:4px;">Amazon アソシエイトタグ</label>
          <input id="affAmazonIn" class="field-input" type="text" value="${SEC.escapeHtml(aff.amazonTag || "")}" placeholder="例：enjoy-22" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="affSaveBtn">設定を保存する</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#affSaveBtn")?.addEventListener("click", () => {
          const rakutenId = bodyEl.querySelector("#affRakutenIn")?.value || "";
          const amazonTag = bodyEl.querySelector("#affAmazonIn")?.value || "";
          STORE.saveAffiliate50({ rakutenId, amazonTag });
          closeModal();
          showToast("50:50応援リンク設定を保存しました");
        });
      }
    );
  }

  function openLoginModal() {
    if (STORE.isDemo()) {
      showToast("デモ体験中はログイン不要でお試しいただけます");
      return;
    }
    const user = STORE.getSessionUser();
    if (user) {
      openModal(
        "アカウント・ログイン状態",
        `
          <div class="card">
            <div class="muted-text">ログイン中のメールアドレス</div>
            <strong style="word-break:break-all;">${SEC.escapeHtml(user.email || "認証済み")}</strong>
          </div>
          <p class="muted-text" style="margin:0;">ログアウトすると、この端末の下書き・オフライン買い物リスト・受取パスも安全に消去されます。</p>
          <button type="button" class="btn btn-danger btn-full" id="modalLogoutBtn">安全にログアウトする</button>
        `,
        (bodyEl) => {
          bodyEl.querySelector("#modalLogoutBtn")?.addEventListener("click", () => {
            STORE.secureLogout();
          });
        }
      );
      return;
    }

    openModal(
      "クラウドログイン（パスワード不要）",
      `
        <p class="muted-text" style="margin:0;">メールへ届くログインリンク、または Google アカウントで安全にログインできます。</p>
        <div>
          <label for="loginEmailIn" style="display:block;font-weight:800;margin-bottom:4px;">メールアドレス</label>
          <input id="loginEmailIn" class="field-input" type="email" placeholder="example@mail.com" autocomplete="email" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="loginMagicBtn">メールでログインリンクを送る</button>
        <button type="button" class="btn btn-full" id="loginGoogleBtn">Google アカウントでログイン</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#loginMagicBtn")?.addEventListener("click", async () => {
          const email = bodyEl.querySelector("#loginEmailIn")?.value || "";
          const res = await STORE.sendMagicLink(email);
          if (res.ok) {
            closeModal();
            showToast("ログインリンクを送信しました。メールをご確認ください");
          } else {
            showToast(res.error || "送信できませんでした");
          }
        });
        bodyEl.querySelector("#loginGoogleBtn")?.addEventListener("click", async () => {
          const res = await STORE.signInWithGoogle();
          if (!res.ok) showToast(res.error || "Googleログインを開始できませんでした");
        });
      }
    );
  }

  async function openStampRewardsModal() {
    const homeData = await STORE.getHomeData();
    const st = homeData.event.stamp;
    openModal(
      "スタンプ進捗 ＆ 獲得特典",
      `
        <div class="card" style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div class="muted-text">現在のスタンプ</div>
            <strong style="font-size:20px;color:var(--green);">${st.current} / ${st.goal} 個</strong>
          </div>
          <span class="pill pill-wood">累計 ${st.totalCount} 回参加</span>
        </div>
        <p class="muted-text" style="margin:0;">ホームの2択に答えると1日1スタンプ貯まり、${st.goal}個で特典が届きます。</p>
        ${
          st.rewards.length
            ? st.rewards
                .map(
                  (r) => `
                  <div class="card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <strong>${SEC.escapeHtml(r.title)}</strong>
                      <span class="pill">${SEC.escapeHtml(r.status || "獲得済")}</span>
                    </div>
                    <div class="muted-text" style="margin-top:4px;">獲得日：${SEC.escapeHtml(r.date || "")}</div>
                  </div>
                `
                )
                .join("")
            : `<div class="card" style="text-align:center;"><p class="muted-text" style="margin:0;">まだ獲得した特典はありません。まずは7スタンプを目指してみよう。</p></div>`
        }
      `
    );
  }

  async function openAiPartnerHubModal() {
    const [cred, snap] = await Promise.all([
      STORE.getAiCreditStatus?.(true),
      STORE.getUserMemoryNotesSnapshot?.()
    ]);

    const renderHubHtml = (c, s) => {
      const cloudChips = (s?.cloudTags || []).map((t) => `
        <span class="season-badge is-green" style="display:inline-flex;align-items:center;gap:5px;">
          ${SEC.escapeHtml(String(t))}
          <button type="button" data-del-mem="${SEC.escapeHtml(String(t))}" style="border:none;background:transparent;cursor:pointer;font-weight:900;color:#2f4136;padding:0 2px;">×</button>
        </span>
      `).join("");
      const localChips = (s?.localWeights || []).map((w) => `
        <span class="season-badge" style="display:inline-flex;align-items:center;gap:5px;">
          ${SEC.escapeHtml(w.label)} (${w.weight >= 0 ? "+" : ""}${w.weight})
          <button type="button" data-del-mem="${SEC.escapeHtml(w.key)}" style="border:none;background:transparent;cursor:pointer;font-weight:900;color:#5a554e;padding:0 2px;">×</button>
        </span>
      `).join("");

      return `
        <div style="display:grid;gap:12px;">
          <div class="card" style="padding:11px 13px;background:#f4f8f5;border:1.5px solid #bfd3c6;display:grid;gap:5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <strong style="font-size:13.5px;">🎫 AIクレジット残高（${SEC.escapeHtml((c?.planTier || "free").toUpperCase())}）</strong>
              <span class="season-badge is-green">${c?.authenticated ? "クラウド接続中" : "未ログイン"}</span>
            </div>
            <div style="font-size:13px;font-weight:800;color:#1f1c18;">
              本日残り：<strong>${c?.dailyRemainingPt ?? 5} / ${c?.dailyLimitPt ?? 5} pt</strong> ／ 今月残り：<strong>${c?.monthlyRemainingPt ?? 30} / ${c?.monthlyLimitPt ?? 30} pt</strong>
              ${c?.bonusRemainingPt ? `（＋チャージ ${c.bonusRemainingPt} pt）` : ""}
            </div>
            <div class="muted-text" style="font-size:11px;">※ポイント消費は必ず『(1pt)』表記のあるボタンを押した時だけ行われます。</div>
          </div>

          ${s?.enchanMessage ? `
            <div class="card" style="padding:10px 12px;background:#fffbf5;border:1px solid #ead8c3;font-size:12.5px;display:grid;gap:4px;">
              <strong>🐣 エンちゃんの分析メモ：</strong>
              <div>${SEC.escapeHtml(s.enchanMessage)}</div>
              ${s.exploreTip ? `<div style="color:#7c2d12;font-size:11.5px;font-weight:800;">20%新鮮お試し提案：${SEC.escapeHtml(s.exploreTip)}</div>` : ""}
            </div>
          ` : ""}

          <div style="display:grid;gap:6px;">
            <strong style="font-size:12.5px;">📒 学習済みの記憶ノート（×でいつでも削除可能）</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${cloudChips || localChips ? (cloudChips + localChips) : `<span class="muted-text" style="font-size:12px;">まだ記憶タグはありません。日常操作から少しずつ育ちます🌱</span>`}
            </div>
          </div>

          <div style="display:grid;gap:8px;padding-top:4px;border-top:1px dashed var(--line);">
            <button type="button" class="btn btn-primary btn-full" id="aiHubRefreshMemBtn">
              ✨ エンちゃんに今の傾向を分析してもらう (1pt)
            </button>
            <button type="button" class="btn btn-soft btn-full" id="aiHubSyncSigBtn">
              ☁️ 行動シグナルをクラウドへ即時同期（未同期 ${s?.unsyncedSignalsCount || 0} / 全 ${s?.totalSignalsCount || 0}件）
            </button>
          </div>
        </div>
      `;
    };

    const bindHubInner = (bodyEl, curCred, curSnap) => {
      bodyEl.querySelectorAll("[data-del-mem]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const k = btn.getAttribute("data-del-mem");
          await STORE.removeUserMemoryTag?.(k);
          const nextSnap = await STORE.getUserMemoryNotesSnapshot?.();
          bodyEl.innerHTML = renderHubHtml(curCred, nextSnap);
          bindHubInner(bodyEl, curCred, nextSnap);
          showToast("記憶ノートからタグを削除しました");
        });
      });

      bodyEl.querySelector("#aiHubSyncSigBtn")?.addEventListener("click", async (ev) => {
        const b = ev.currentTarget;
        b.disabled = true;
        b.textContent = "☁️ クラウド器①へ同期中...";
        const r = await STORE.flushBehaviorSignalsToCloud?.(true);
        const nextSnap = await STORE.getUserMemoryNotesSnapshot?.();
        bodyEl.innerHTML = renderHubHtml(curCred, nextSnap);
        bindHubInner(bodyEl, curCred, nextSnap);
        showToast(r?.ok ? `☁️ ${r.synced}件のシグナルをクラウド同期しました！` : "ログイン後にクラウド同期されます");
      });

      bodyEl.querySelector("#aiHubRefreshMemBtn")?.addEventListener("click", async (ev) => {
        const b = ev.currentTarget;
        b.disabled = true;
        b.textContent = "🐣 エンちゃんが傾向を分析中...";
        const bundleJson = STORE.exportAiVerificationBundle ? JSON.parse(STORE.exportAiVerificationBundle()) : {};
        const res = await STORE.callAiGateway?.("memory_refresh", {
          constraints: bundleJson.abstractedMealConstraints || {},
          pantry: bundleJson.pantryStockCategories || {},
          recentSignals: (bundleJson.behaviorSignals || []).slice(0, 18)
        });
        if (!res?.ok) {
          b.disabled = false;
          b.textContent = "✨ エンちゃんに今の傾向を分析してもらう (1pt)";
          showToast(res?.message || "分析に失敗しました");
          return;
        }
        const [nextCred, nextSnap] = await Promise.all([
          STORE.getAiCreditStatus?.(false),
          STORE.getUserMemoryNotesSnapshot?.()
        ]);
        bodyEl.innerHTML = renderHubHtml(nextCred, nextSnap);
        bindHubInner(bodyEl, nextCred, nextSnap);
        showToast(`✨ 記憶ノートを更新しました！（モデル: ${res.modelId}）`);
      });
    };

    openModal("🤖 AIパートナー残高 ＆ エンちゃんの記憶ノート", renderHubHtml(cred, snap), (bodyEl) => {
      bindHubInner(bodyEl, cred, snap);
    });
  }

  function openMenuDrawer() {
    closeAllDrawers();
    const bd = document.getElementById("drawerBackdrop");
    const drawer = document.getElementById("menuDrawer");
    if (!bd || !drawer) return;

    const prefs = STORE.getPreferences();
    const profile = STORE.getProfile();
    const user = STORE.getSessionUser();
    const userMode = STORE.getUserMode();
    const mapVisible = profile ? profile.map_visible !== false : true;
    const isAdmin = SEC.isAdminProfile(profile);

    const S = (n) => (window.ENJOY_SVG ? window.ENJOY_SVG.icon(n, 16) : "");
    const enchanLabels = {
      lively: "標準",
      nest_only: "巣のみ",
      simple: "OFF"
    };

    drawer.innerHTML = `
      <div class="drawer-head">
        <button type="button" class="nav-back-pill" id="menuBackBtn">← 戻る</button>
        <h2 class="drawer-title">メニュー</h2>
        <span style="width:44px;"></span>
      </div>
      <div class="drawer-body">
        <div>
          <div class="menu-group-title">ガイド</div>
          <div class="menu-list">
            <button type="button" class="menu-row is-manual-hero" id="menuQuickManualBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("book")} 逆引き辞書</strong></div>
              <span class="pill pill-wood">検索</span>
            </button>
            <button type="button" class="menu-row" id="menuWelcomeConciergeBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("spark")} はじめて案内</strong></div>
              <span>${S("arrowRight")}</span>
            </button>
          </div>
        </div>

        <div>
          <div class="menu-group-title">アカウント</div>
          <div class="menu-list">
            <button type="button" class="menu-row" id="menuLoginBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("user")} ${user ? SEC.escapeHtml(profile?.display_name || "ログイン中") : "ログイン"}</strong></div>
              <span class="pill">${user ? "接続済" : "未接続"}</span>
            </button>
            <button type="button" class="menu-row" id="menuAff50Btn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("award")} 50:50還元</strong></div>
              <span>${S("arrowRight")}</span>
            </button>
            <button type="button" class="menu-row" id="menuStampBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("star")} スタンプ特典</strong></div>
              <span>${S("arrowRight")}</span>
            </button>
          </div>
        </div>

        <div>
          <div class="menu-group-title">表示設定</div>
          <div class="menu-list">
            <button type="button" class="menu-row" id="menuFontBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("type")} 文字サイズ</strong></div>
              <span class="pill">${prefs.font === "large" ? "大きめ" : "標準"}</span>
            </button>
            <button type="button" class="menu-row" id="menuEnchanBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("spark")} エンちゃん</strong></div>
              <span class="pill">${SEC.escapeHtml(enchanLabels[prefs.enchan] || "標準")}</span>
            </button>
            <button type="button" class="menu-row" id="menuMapVisBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("mapPin")} マップ掲載</strong></div>
              <span class="pill">${mapVisible ? "ON" : "OFF"}</span>
            </button>
            <button type="button" class="menu-row" id="menuUserModeBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("sliders")} 表示モード</strong></div>
              <span class="pill">${userMode === "buyer" ? "買い手" : "つくり手"}</span>
            </button>
          </div>
        </div>

        ${isAdmin ? `
          <div>
            <div class="menu-group-title">管理</div>
            <div class="menu-list">
              <button type="button" class="menu-row" id="menuAdminBtn">
                <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("shield")} 管理室</strong></div>
                <span class="pill pill-wood">ADMIN</span>
              </button>
            </div>
          </div>
        ` : ""}

        <div>
          <div class="menu-group-title">データ・AI</div>
          <div class="menu-list">
            <button type="button" class="menu-row" id="menuAiPartnerHubBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("cpu")} AI残高・記憶</strong></div>
              <span>${S("arrowRight")}</span>
            </button>
            <button type="button" class="menu-row" id="menuExportAiBundleBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("box")} 検証データ</strong></div>
              <span class="pill">JSON</span>
            </button>
            <button type="button" class="menu-row" id="menuCacheResetBtn">
              <div class="menu-row-text"><strong style="display:inline-flex;align-items:center;gap:7px;">${S("refresh")} キャッシュ更新</strong></div>
              <span>${S("arrowRight")}</span>
            </button>
          </div>
        </div>
      </div>    `;

    bd.hidden = false;
    drawer.hidden = false;
    armBackSentinel();

    drawer.querySelector("#menuBackBtn")?.addEventListener("click", closeAllDrawers);
    drawer.querySelector("#menuQuickManualBtn")?.addEventListener("click", () => {
      closeAllDrawers();
      openQuickManualModal();
    });
    drawer.querySelector("#menuWelcomeConciergeBtn")?.addEventListener("click", () => {
      closeAllDrawers();
      window.ENJOY_ENCHAN?.openWelcomeConciergeModal?.();
    });
    drawer.querySelector("#menuLoginBtn")?.addEventListener("click", () => {
      closeAllDrawers();
      openLoginModal();
    });
    drawer.querySelector("#menuAff50Btn")?.addEventListener("click", () => {
      closeAllDrawers();
      openAffiliate50Modal();
    });
    drawer.querySelector("#menuStampBtn")?.addEventListener("click", () => {
      closeAllDrawers();
      openStampRewardsModal();
    });
    drawer.querySelector("#menuFontBtn")?.addEventListener("click", () => {
      const next = STORE.getPreferences().font === "large" ? "normal" : "large";
      STORE.setFontSize(next);
      openMenuDrawer();
      showToast(next === "large" ? "文字サイズを「大きめ」にしました" : "文字サイズを「標準」にしました");
    });
    drawer.querySelector("#menuEnchanBtn")?.addEventListener("click", () => {
      const order = ["lively", "nest_only", "simple"];
      const cur = STORE.getPreferences().enchan;
      const next = order[(order.indexOf(cur) + 1) % order.length];
      STORE.setEnchanMode(next);
      openMenuDrawer();
      showToast(`エンちゃん表示を「${enchanLabels[next]}」にしました`);
    });
    drawer.querySelector("#menuMapVisBtn")?.addEventListener("click", async () => {
      await STORE.updateProfileSettings({ map_visible: !mapVisible });
      openMenuDrawer();
      showToast(!mapVisible ? "ご近所マップへの掲載をONにしました" : "ご近所マップへの掲載をOFFにしました");
    });
    drawer.querySelector("#menuUserModeBtn")?.addEventListener("click", async () => {
      const nextMode = userMode === "buyer" ? "maker" : "buyer";
      await STORE.updateProfileSettings({ user_mode: nextMode });
      openMenuDrawer();
      showToast(nextMode === "buyer" ? "買い手・応援表示に切り替えました" : "つくり手表示に切り替えました");
    });
    drawer.querySelector("#menuAdminBtn")?.addEventListener("click", () => {
      closeAllDrawers();
      showToast("管理人室は「食の知恵袋」管理ツールから確認できます");
    });
    drawer.querySelector("#menuAiPartnerHubBtn")?.addEventListener("click", () => {
      closeAllDrawers();
      openAiPartnerHubModal();
    });

    drawer.querySelector("#menuExportAiBundleBtn")?.addEventListener("click", () => {
      closeAllDrawers();
      const jsonStr = typeof STORE.exportAiVerificationBundle === "function"
        ? STORE.exportAiVerificationBundle()
        : "{}";
      openModal(
        "📦 AI/ML大検証用マイデータ書き出し",
        `
          <p class="muted-text" style="margin:0;font-size:12px;">
            家族カルテ（LOCAL_ONLY）は匿名制約タグへ抽象化され、開発室の原価・配合・非公開トーク（TEAM_ONLY）は物理除外されています。
          </p>
          <textarea id="aiVerifyBundleText" class="field-textarea" rows="8" readonly style="font-family:monospace;font-size:11.5px;">${SEC.escapeHtml(jsonStr)}</textarea>
          <div style="display:grid;grid-template-columns:1fr 1.2fr;gap:8px;">
            <button type="button" class="btn btn-soft" id="aiVerifyCopyBtn">📋 コピー</button>
            <button type="button" class="btn btn-primary" id="aiVerifyDlBtn">💾 JSONファイル保存</button>
          </div>
        `,
        (bodyEl) => {
          bodyEl.querySelector("#aiVerifyCopyBtn")?.addEventListener("click", async () => {
            try {
              await navigator.clipboard.writeText(jsonStr);
              showToast("検証用JSONをクリップボードへコピーしました！");
            } catch {
              bodyEl.querySelector("#aiVerifyBundleText")?.select();
              showToast("テキストを選択しました（Ctrl+Cでコピーできます）");
            }
          });
          bodyEl.querySelector("#aiVerifyDlBtn")?.addEventListener("click", () => {
            const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "my_ai_verify_bundle.json";
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1200);
            showToast("my_ai_verify_bundle.json を保存しました！");
          });
        }
      );
    });
    drawer.querySelector("#menuCacheResetBtn")?.addEventListener("click", () => {
      if (window.confirm("R2静的キャッシュを最新化して再読み込みしますか？（ログイン・買い物リスト・開発ルームは保護されます）")) {
        STORE.resetLocalCachesOnly();
      }
    });
  }

  // ---------------------------------------------------------
  // 7. 起動・イベント結線
  // ---------------------------------------------------------
  function mountDemoBannerIfNeeded() {
    if (!STORE.isDemo() || document.getElementById("demoModeBanner")) return;
    const bar = document.createElement("div");
    bar.id = "demoModeBanner";
    bar.className = "demo-mode-banner";
    bar.innerHTML = `
      <span>デモ体験中（仮想DB・本番データ影響なし）</span>
      <a href="../index.html">本番へ</a>
    `;
    document.body.appendChild(bar);
  }

  function bindGlobalEvents() {
    document.getElementById("brandHomeBtn")?.addEventListener("click", () => {
      if (activeTab !== "home") switchTab("home", { viaNav: true });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("pcSidebarToggleBtn")?.addEventListener("click", (e) => {
      const closed = document.documentElement.classList.toggle("pc-sb-closed");
      e.currentTarget.setAttribute("aria-expanded", closed ? "false" : "true");
    });

    document.getElementById("headerNotifBtn")?.addEventListener("click", openNotifDrawer);
    document.getElementById("headerMenuBtn")?.addEventListener("click", openMenuDrawer);
    document.getElementById("drawerBackdrop")?.addEventListener("click", closeAllDrawers);

    document.getElementById("commonModalBackBtn")?.addEventListener("click", closeModal);
    document.getElementById("commonModalCloseBtn")?.addEventListener("click", closeModal);
    document.getElementById("commonModalBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "commonModalBackdrop") closeModal();
    });

    document.getElementById("bottomNav")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".nav-item[data-tab]");
      if (!btn) return;
      switchTab(btn.getAttribute("data-tab"), { viaNav: true });
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal();
        closeAllDrawers();
      }
    });
  }

  async function boot() {
    bindGlobalEvents();
    initScrollAutoHide();
    await STORE.init();
    mountDemoBannerIfNeeded();
    syncIndicators();
    const params = new URLSearchParams(window.location.search);
    const reqTab = params.get("tab") || "home";
    const openTarget = params.get("open") || "";
    const initTab = CFG.TABS.some((t) => t.id === reqTab) ? reqTab : "home";
    await switchTab(initTab, { viaNav: true, isBoot: true });
    if (openTarget) {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("enjoy:deeplink", { detail: { tab: initTab, open: openTarget } }));
      }, 90);
    } else {
      setTimeout(() => {
        window.ENJOY_ENCHAN?.maybeShowWelcomeConcierge?.();
      }, 480);
    }
  }

  // ---------------------------------------------------------
  // A案：タブ再タップ ＆ Pull-to-Refresh
  // ---------------------------------------------------------
  const subTabCyclers = Object.create(null);

  function registerSubTabCycler(tabId, fn) {
    if (tabId && typeof fn === "function") {
      subTabCyclers[tabId] = fn;
    }
  }

  function initSnsGestures() {
    const nav = document.getElementById("bottomNav");
    if (nav) {
      nav.addEventListener(
        "click",
        (e) => {
          const btn = e.target.closest("button[data-tab]");
          if (!btn || !btn.classList.contains("active")) return;
          const tabId = btn.getAttribute("data-tab");
          if (!tabId) return;

          e.preventDefault();
          e.stopImmediatePropagation();

          if (window.scrollY > 24) {
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else if (typeof subTabCyclers[tabId] === "function") {
            subTabCyclers[tabId]();
          }
        },
        true
      );
    }

    let ptrEl = document.getElementById("enPullRefreshBar");
    if (!ptrEl) {
      ptrEl = document.createElement("div");
      ptrEl.id = "enPullRefreshBar";
      ptrEl.className = "ptr-indicator";
      ptrEl.setAttribute("aria-hidden", "true");
      ptrEl.innerHTML = `<span class="ptr-spinner"></span><span id="ptrText">引っ張って更新</span>`;
      document.body.appendChild(ptrEl);
    }
    const ptrText = ptrEl.querySelector("#ptrText");

    let startY = 0;
    let startX = 0;
    let pulling = false;
    let readyToRefresh = false;
    let refreshing = false;
    const THRESHOLD = 74;

    const isBlockedContext = (target) => {
      if (refreshing) return true;
      const ae = document.activeElement;
      if (ae && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) || ae.isContentEditable)) return true;
      if (target && target.closest?.(".leaflet-container, #commMapStage, #enlabMapStage")) return true;
      const modalBd = document.getElementById("commonModalBackdrop");
      if (modalBd && !modalBd.hidden) return true;
      const drawerBd = document.getElementById("drawerBackdrop");
      if (drawerBd && !drawerBd.hidden) return true;
      if (document.getElementById("en-nest-modal")?.classList.contains("open")) return true;
      if (document.getElementById("en-enchan-guide-modal")?.classList.contains("open")) return true;
      if (document.getElementById("en-welcome-concierge")?.classList.contains("open")) return true;
      return false;
    };

    window.addEventListener(
      "touchstart",
      (e) => {
        if (window.scrollY > 2 || !e.touches || e.touches.length !== 1) return;
        if (isBlockedContext(e.target)) return;
        startY = e.touches[0].clientY;
        startX = e.touches[0].clientX;
        pulling = true;
        readyToRefresh = false;
      },
      { passive: true }
    );

    window.addEventListener(
      "touchmove",
      (e) => {
        if (!pulling || !e.touches || !e.touches.length) return;
        if (window.scrollY > 2) {
          pulling = false;
          ptrEl.classList.remove("is-pulling", "is-ready");
          return;
        }
        const dy = e.touches[0].clientY - startY;
        const dx = e.touches[0].clientX - startX;
        if (dy <= 10 || Math.abs(dy) < Math.abs(dx) * 1.4) {
          ptrEl.classList.remove("is-pulling", "is-ready");
          readyToRefresh = false;
          return;
        }
        const capped = Math.min(110, dy);
        const shiftY = Math.round(-28 + (capped / 110) * 32);
        ptrEl.style.transform = `translate(-50%, ${shiftY}px) scale(1)`;
        ptrEl.classList.add("is-pulling");
        readyToRefresh = dy >= THRESHOLD;
        ptrEl.classList.toggle("is-ready", readyToRefresh);
        if (ptrText) ptrText.textContent = readyToRefresh ? "離して更新" : "引っ張って更新";
      },
      { passive: true }
    );

    window.addEventListener(
      "touchend",
      async () => {
        if (!pulling) return;
        pulling = false;
        ptrEl.style.transform = "";
        ptrEl.classList.remove("is-pulling", "is-ready");

        if (!readyToRefresh) return;
        readyToRefresh = false;
        refreshing = true;
        ptrEl.classList.add("is-loading");
        if (ptrText) ptrText.textContent = "更新中...";

        try {
          const activeSec = document.querySelector("#appMain .view-section.active");
          const curTab = activeSec ? activeSec.id.replace("view-", "") : "home";
          if (typeof viewRenderers[curTab] === "function") {
            await viewRenderers[curTab]();
          }
          if (typeof showToast === "function") showToast("最新の状態に更新しました");
        } finally {
          setTimeout(() => {
            refreshing = false;
            ptrEl.classList.remove("is-loading");
          }, 380);
        }
      },
      { passive: true }
    );
  }

  window.addEventListener("DOMContentLoaded", initSnsGestures);

  window.ENJOY_SHELL = Object.freeze({
    registerViewRenderer(tabId, fn) {
      viewRenderers[tabId] = fn;
    },
    registerSubTabCycler,
    registerBackHandler,
    armBackSentinel,
    switchTab,
    syncIndicators,
    showToast,
    openModal,
    closeModal,
    closeAllDrawers,
    openStampRewardsModal,
    openQuickManualModal
  });

  window.addEventListener("DOMContentLoaded", boot);


  // [v5.2-DIRECT-NAV-BIND] 下部5ナビそれぞれに直接 click リスナーを保証
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".nav-item[data-tab], [data-nav-tab]").forEach((btn) => {
      if (btn.dataset.v52NavBound) return;
      btn.dataset.v52NavBound = "1";
      btn.addEventListener("click", (ev) => {
        const t = btn.getAttribute("data-tab") || btn.getAttribute("data-nav-tab");
        if (t && window.ENJOY_SHELL?.switchTab) {
          ev.preventDefault();
          window.ENJOY_SHELL.switchTab(t);
        }
      });
    });
  });

})();
