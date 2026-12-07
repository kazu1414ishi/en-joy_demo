/* =========================================================
   EN•joy Base Common Shell (js/base_common_shell.js)
   ・固定5タブ切替＆テラコッタドット自動消灯
   ・スマホ：下スクロールでヘッダー/下タブ自動隠蔽（PCは左サイドバー開閉）
   ・右上「お知らせ」ドロワー ＆「メニュー」ドロワー（設定・50:50・ログイン・管理人）
   ・画面モジュール登録機構（他タブ追加時にシェル改変不要）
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
  let toastTimer = null;

  // ---------------------------------------------------------
  // 1. トースト・共通モーダル・ドロワー制御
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
      community: {
        title: "みんな",
        guide: "",
        desc: "つぶやき・仲間探し・ご近所マップのクリーン版を、ホーム完成後にここへ組み込みます。"
      },
      enlab: {
        title: "enLAB",
        guide: "縁から商品をつくる開発室（自分専用のマイ開発室 ／ みんなと進行中プロジェクト）",
        desc: "ホワイトボード・コメント・案件ごとの食品表示＆法規チェック・原価試作を1系統に統合して組み込みます。"
      },
      season: {
        title: "旬・レシピ",
        guide: "",
        desc: "12ヶ月旬図鑑・レシピ投稿＆八訂栄養計算・1週間献立・食と農の調べもの資料を組み込みます。"
      },
      marche: {
        title: "マルシェ",
        guide: "",
        desc: "ご近所レスキュー便・商品棚（50:50応援シェア付き）・関西の週末マルシェ日程を組み込みます。"
      }
    }[tabId];

    if (!meta) return;

    sec.innerHTML = `
      <div class="tab-placeholder">
        ${meta.guide ? `<div class="tab-enlab-guide">${SEC.escapeHtml(meta.guide)}</div>` : ""}
        <h2>${SEC.escapeHtml(meta.title)}</h2>
        <p>${SEC.escapeHtml(meta.desc)}</p>
        <button type="button" class="btn btn-soft btn-sm" data-goto-home="1">ホームへ戻る</button>
      </div>
    `;
    sec.querySelector("[data-goto-home]")?.addEventListener("click", () => switchTab("home"));
  }

  async function renderTab(tabId) {
    if (typeof viewRenderers[tabId] === "function") {
      await viewRenderers[tabId]();
    } else if (tabId !== "home") {
      renderPlaceholderTab(tabId);
    }
  }

  async function switchTab(tabId) {
    const valid = CFG.TABS.some((t) => t.id === tabId);
    const nextTab = valid ? tabId : "home";
    activeTab = nextTab;

    // 該当タブを開いた瞬間にテラコッタドットを自動消灯（ホームは元々点けない）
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

    // タブ切替時はバーを戻して先頭へ
    document.getElementById("topHeader")?.classList.remove("is-hidden");
    document.getElementById("bottomNav")?.classList.remove("is-hidden");
    document.body.classList.remove("bars-hidden");
    window.scrollTo({ top: 0, behavior: "auto" });

    syncIndicators();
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
  // 5. お知らせドロワー（時系列で全履歴を集約）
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
        <h2 class="drawer-title">お知らせ</h2>
        <div style="display:flex;align-items:center;gap:6px;">
          ${hasUnread ? `<button type="button" class="btn btn-soft btn-sm" id="notifReadAllBtn">すべて既読</button>` : ""}
          <button type="button" class="icon-btn" id="notifCloseBtn" aria-label="閉じる">✕</button>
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
                <p class="muted-text" style="margin:0;">つぶやきへの反応・enLABの更新・レスキュー便の新着がここにまとまります。</p>
              </div>
            `
        }
      </div>
    `;

    bd.hidden = false;
    drawer.hidden = false;

    drawer.querySelector("#notifCloseBtn")?.addEventListener("click", closeAllDrawers);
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
  // 6. 右上メニュー（自分専用の設定・50:50・スタンプ・ログイン・管理人）
  // ---------------------------------------------------------
  function openAffiliate50Modal() {
    const aff = STORE.getAffiliate50();
    openModal(
      "応援・還元（50:50）設定",
      `
        <p class="muted-text" style="margin:0;">マルシェ商品棚の「50:50応援シェア」で使う、あなたのアフィリエイトIDを登録します。</p>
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
          <p class="muted-text" style="margin:0;">ログアウトすると、この端末のオフライン買い物リストとレスキュー受取パスも安全に消去されます。</p>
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
        <p class="muted-text" style="margin:0;">メールアドレスへ届くログインリンク、または Google アカウントで安全にログインできます。</p>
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
        <p class="muted-text" style="margin:0;">ホームの「今日の参加イベント」に答えると1日1スタンプ貯まります。${st.goal}個貯まると特典が届きます。</p>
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

    const enchanLabels = {
      lively: "にぎやか（標準ON）",
      nest_only: "ひかえめ（巣だけ）",
      simple: "シンプル（OFF）"
    };

    drawer.innerHTML = `
      <div class="drawer-head">
        <h2 class="drawer-title">メニュー</h2>
        <button type="button" class="icon-btn" id="menuCloseBtn" aria-label="閉じる">✕</button>
      </div>
      <div class="drawer-body">
        <div>
          <div class="menu-group-title">アカウント・自分専用</div>
          <div class="menu-list">
            <button type="button" class="menu-row" id="menuLoginBtn">
              <div class="menu-row-text">
                <strong>${user ? SEC.escapeHtml(profile?.display_name || "ログイン中") : "クラウドログイン"}</strong>
                <small>${user ? SEC.escapeHtml(user.email || "認証済み") : "メールリンク・Google で同期"}</small>
              </div>
              <span class="pill">${user ? "接続済" : "未ログイン"}</span>
            </button>

            <button type="button" class="menu-row" id="menuAff50Btn">
              <div class="menu-row-text">
                <strong>応援・還元（50:50）設定</strong>
                <small>アフィリエイトリンク登録・実績確認</small>
              </div>
              <span>➔</span>
            </button>

            <button type="button" class="menu-row" id="menuStampBtn">
              <div class="menu-row-text">
                <strong>スタンプ ＆ 獲得特典</strong>
                <small>規定回数達成で届く特典の確認</small>
              </div>
              <span>➔</span>
            </button>
          </div>
        </div>

        <div>
          <div class="menu-group-title">表示・公開設定</div>
          <div class="menu-list">
            <button type="button" class="menu-row" id="menuFontBtn">
              <div class="menu-row-text">
                <strong>文字サイズ</strong>
                <small>読みやすい大きさに1タップ切替</small>
              </div>
              <span class="pill">${prefs.font === "large" ? "大きめ" : "標準"}</span>
            </button>

            <button type="button" class="menu-row" id="menuEnchanBtn">
              <div class="menu-row-text">
                <strong>エンちゃん表示</strong>
                <small>${SEC.escapeHtml(enchanLabels[prefs.enchan] || enchanLabels.lively)}</small>
              </div>
              <span class="pill">切替</span>
            </button>

            <button type="button" class="menu-row" id="menuMapVisBtn">
              <div class="menu-row-text">
                <strong>ご近所マップへの掲載</strong>
                <small>OFFでも地域検索・リストには表示されます</small>
              </div>
              <span class="pill">${mapVisible ? "公開 ON" : "非掲載"}</span>
            </button>

            <button type="button" class="menu-row" id="menuUserModeBtn">
              <div class="menu-row-text">
                <strong>兼業・表示モード</strong>
                <small>つくり手側 ／ 買い手・応援側</small>
              </div>
              <span class="pill">${userMode === "buyer" ? "買い手" : "つくり手"}</span>
            </button>
          </div>
        </div>

        ${
          isAdmin
            ? `
          <div>
            <div class="menu-group-title">管理人専用（is_admin 認証済）</div>
            <div class="menu-list">
              <button type="button" class="menu-row" id="menuAdminBtn">
                <div class="menu-row-text">
                  <strong>管理人室・Trust &amp; Safety</strong>
                  <small>公式旬写真採用・通報レビュー</small>
                </div>
                <span class="pill pill-wood">ADMIN</span>
              </button>
            </div>
          </div>
        `
            : ""
        }

        <div>
          <div class="menu-group-title">データ管理 ＆ AI検証</div>
          <div class="menu-list">
            <button type="button" class="menu-row" id="menuControlRoomOpenBtn" style="background:#0f1f18;color:#ecfdf5;border:1px solid #10b981;border-radius:12px;">
              <div class="menu-row-text">
                <strong style="color:#6ee7b7;">🎛️ 集中管理室（分析ON/OFF・制御盤）</strong>
                <small style="color:#a7f3d0;">作業ロック切替・PID/ガバナー調整・分析結果</small>
              </div>
              <span>🟢</span>
            </button>
            <button type="button" class="menu-row" id="menuAiPartnerHubBtn">
              <div class="menu-row-text">
                <strong>AIパートナー残高 ＆ 記憶ノート</strong>
                <small>残りpt確認・エンちゃん傾向分析・クラウド同期</small>
              </div>
              <span>🤖</span>
            </button>
            <button type="button" class="menu-row" id="menuExportAiBundleBtn">
              <div class="menu-row-text">
                <strong>AI/ML大検証用マイデータ書き出し</strong>
                <small>LOCAL_ONLY自動抽象化・TEAM_ONLY除外済JSON</small>
              </div>
              <span>📦</span>
            </button>
            <button type="button" class="menu-row" id="menuCacheResetBtn">
              <div class="menu-row-text">
                <strong>静的キャッシュの最新化</strong>
                <small>ログイン・買い物リスト・開発室は保護して更新</small>
              </div>
              <span>↻</span>
            </button>
          </div>
        </div>
      </div>
    `;

    bd.hidden = false;
    drawer.hidden = false;

    drawer.querySelector("#menuCloseBtn")?.addEventListener("click", closeAllDrawers);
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
      showToast("管理人室は「旬・レシピ」移行時に接続します");
    });
    drawer.querySelector("#menuAiPartnerHubBtn")?.addEventListener("click", async () => {
      closeAllDrawers();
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
              <div class="muted-text" style="font-size:11px;">※ポイント消費は必ず『(1pt)』表記のあるボタンを押した時だけサーバー側で行われます。</div>
            </div>

            ${s?.enchanMessage ? `
              <div class="card" style="padding:10px 12px;background:#fffbf5;border:1px solid #ead8c3;font-size:12.5px;display:grid;gap:4px;">
                <strong>🐣 エンちゃんの分析メモ：</strong>
                <div>${SEC.escapeHtml(s.enchanMessage)}</div>
                ${s.exploreTip ? `<div style="color:#7c2d12;font-size:11.5px;font-weight:800;">🎯 20%新鮮お試し提案：${SEC.escapeHtml(s.exploreTip)}</div>` : ""}
              </div>
            ` : ""}

            <div style="display:grid;gap:6px;">
              <strong style="font-size:12.5px;">📒 学習済みの記憶ノート（×でいつでも削除・リセット可能）</strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${cloudChips || localChips ? (cloudChips + localChips) : `<span class="muted-text" style="font-size:12px;">まだ記憶タグはありません。献立選びや下の分析ボタンで少しずつ育ちます🌱</span>`}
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
    });

    const crBtn = drawer.querySelector("#menuControlRoomOpenBtn");
    if (crBtn) {
      crBtn.style.display = (window.ENJOY_CONTROL_ROOM?.isAuthorized?.() ?? false) ? "" : "none";
      crBtn.addEventListener("click", () => { closeAllDrawers(); window.ENJOY_CONTROL_ROOM?.open?.(); });
    }
    drawer.querySelector("#menuExportAiBundleBtn")?.addEventListener("click", () => {
      closeAllDrawers();
      const jsonStr = typeof STORE.exportAiVerificationBundle === "function"
        ? STORE.exportAiVerificationBundle()
        : "{}";
      openModal(
        "📦 AI/ML大検証用マイデータ書き出し",
        `
          <p class="muted-text" style="margin:0;font-size:12px;">
            家族カルテ（LOCAL_ONLY）は匿名制約タグへ抽象化され、開発室の原価・配合・非公開トーク（TEAM_ONLY）は物理除外されています。このまま <code>C:\\ENjoy_Research</code> の大検証ベンチへ投入できます。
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
      if (activeTab !== "home") switchTab("home");
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("pcSidebarToggleBtn")?.addEventListener("click", (e) => {
      const closed = document.documentElement.classList.toggle("pc-sb-closed");
      e.currentTarget.setAttribute("aria-expanded", closed ? "false" : "true");
    });

    document.getElementById("headerNotifBtn")?.addEventListener("click", openNotifDrawer);
    document.getElementById("headerMenuBtn")?.addEventListener("click", openMenuDrawer);
    document.getElementById("drawerBackdrop")?.addEventListener("click", closeAllDrawers);

    document.getElementById("commonModalCloseBtn")?.addEventListener("click", closeModal);
    document.getElementById("commonModalBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "commonModalBackdrop") closeModal();
    });

    document.getElementById("bottomNav")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".nav-item[data-tab]");
      if (!btn) return;
      switchTab(btn.getAttribute("data-tab"));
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
    await switchTab(initTab);
    if (openTarget) {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("enjoy:deeplink", { detail: { tab: initTab, open: openTarget } }));
      }, 90);
    }
  }
// ---------------------------------------------------------
  // A案：タブ再タップ（スクロール中→トップ復帰 / 最上部→2階層目ぐるぐる切替）
  // ＆ Pull-to-Refresh（最上部で下に引っ張って離すと画面更新）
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
      // キャプチャ段階で「すでに開いているアクティブタブの再タップ」だけを処理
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

    // Pull-to-Refresh（下に引っ張って離すと最新化）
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
      if (target && target.closest?.(".leaflet-container, #commMapStage")) return true;
      const modalBd = document.getElementById("commonModalBackdrop");
      if (modalBd && !modalBd.hidden) return true;
      const drawerBd = document.getElementById("drawerBackdrop");
      if (drawerBd && !drawerBd.hidden) return true;
      if (document.getElementById("en-nest-modal")?.classList.contains("open")) return true;
      if (document.getElementById("en-enchan-guide-modal")?.classList.contains("open")) return true;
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
    switchTab,
    syncIndicators,
    showToast,
    openModal,
    closeModal,
    openStampRewardsModal
  });

  window.addEventListener("DOMContentLoaded", boot);
})();