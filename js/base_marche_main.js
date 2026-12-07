/* =========================================================
   EN•joy マルシェタブ v4.2（週末マルシェ日程 ⇄ enLAB連動・販売予定ティザーECショーケース）
   ・EC本決済は「登録500人＋開発10品」達成で解放（現在は10品協力ゲージ＋ティザー予約需要計測）
   ・enLABで中ボス（法規7項目＋黒字）突破＆外見え公開ONの商品が自動投影（TEAM_ONLY物理遮断済）
   ・「🔔発売されたら通知（ほしい！）」からベイズ推計で初回適正製造ロット数を自動算出
   ========================================================= */
(function () {
  "use strict";

  const STORE = window.ENJOY_STORE;
  const SEC = window.ENJOY_SECURITY;
  const SHELL = window.ENJOY_SHELL;

  if (!STORE || !SEC || !SHELL) return;

  const AREA_TABS = ["all", "大阪・北河内", "京都・関西", "その他"];
  let _marcheMode = "events"; // 'events' | 'teasers'
  let _areaFilter = "all";
  let _lastRoot = null;

  function resolveContainer(targetEl) {
    if (targetEl && targetEl.nodeType === 1) return targetEl;
    if (_lastRoot && _lastRoot.isConnected) return _lastRoot;
    return document.getElementById("view-marche");
  }

  function openTeaserDetailModal(prod) {
    if (!prod) return;
    STORE.recordUserSignal?.("marche_inspect_teaser", { tab: "marche", targetId: prod.id, tag: prod.genre });
    const lot = prod.lotEstimate || { safeMin: 20, safeMax: 30, packHint: "小ロット50枚袋推奨" };

    SHELL.openModal(
      `🚀 販売予定：${prod.title}`,
      `
        <div style="display:grid;gap:11px;">
          ${prod.coverUrl ? `<img src="${SEC.escapeHtml(prod.coverUrl)}" alt="" style="width:100%;max-height:190px;object-fit:cover;border-radius:14px;border:1px solid var(--line);" />` : ""}
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="season-badge is-green">${SEC.escapeHtml(prod.genre)} ・ ${SEC.escapeHtml(prod.stepShort)} (${prod.progressPct}%)</span>
            <span class="muted-text" style="font-size:11.5px;">📍 ${SEC.escapeHtml(prod.makerArea)} ・ ${SEC.escapeHtml(prod.makerName)}</span>
          </div>
          ${prod.catchcopy ? `<div style="font-size:13.5px;font-weight:900;color:#7c2d12;">「${SEC.escapeHtml(prod.catchcopy)}」</div>` : ""}
          ${prod.intro ? `<p style="margin:0;font-size:13px;line-height:1.6;">${SEC.escapeHtml(prod.intro)}</p>` : ""}

          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <span class="season-badge">🧪 試作記録 ${prod.proofBadges?.protoCount || 0}回</span>
            <span class="season-badge is-green">📋 食品表示点検 ${prod.proofBadges?.doneChecks || 0}/${prod.proofBadges?.allChecks || 7}</span>
            ${prod.targetDate ? `<span class="season-badge is-orange">🎯 目標 ${SEC.escapeHtml(prod.targetDate)}</span>` : ""}
          </div>

          ${prod.menuItems?.length ? `
            <div class="card" style="padding:10px 12px;background:#faf8f4;display:grid;gap:6px;">
              <strong style="font-size:12px;">🍽️ 予定お品書きラインナップ</strong>
              ${prod.menuItems.map((it) => `
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;border-bottom:1px dashed #e5ddd0;padding-bottom:3px;">
                  <span><strong>${SEC.escapeHtml(it.name)}</strong> ${it.spec ? `<small class="muted-text">(${SEC.escapeHtml(it.spec)})</small>` : ""}</span>
                  <strong style="color:#7c2d12;">${it.priceYen > 0 ? `¥${Number(it.priceYen).toLocaleString()}` : "試食予定"}</strong>
                </div>
              `).join("")}
            </div>
          ` : ""}

          <div class="card" style="padding:10px 12px;background:#f4f8f5;border:1px solid #bfd3c6;font-size:12px;display:grid;gap:3px;">
            <strong>📊 ML需要予測（廃棄ゼロ初回ロット推計）：</strong>
            <div>現在の発売通知希望 <strong>${prod.wantCount}人</strong> ➔ 推奨初回製造数 <strong>${lot.safeMin}〜${lot.safeMax}個</strong>（${SEC.escapeHtml(lot.packHint)}）</div>
            <div class="muted-text" style="font-size:10.5px;">SEO公開スラッグ予定：<code>/lp/products/${SEC.escapeHtml(prod.seoSlug)}.html</code>（Schema.org/Product PreOrder連動）</div>
          </div>

          <button type="button" class="btn ${prod.isWanted ? "btn-soft" : "btn-primary"} btn-full" id="mcModalWantBtn">
            ${prod.isWanted ? `🔔 発売通知登録済み（ほしい！ ${prod.wantCount}）` : `🔔 発売されたら通知を受け取る（ほしい！ ${prod.wantCount}）`}
          </button>
        </div>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#mcModalWantBtn")?.addEventListener("click", async () => {
          const res = STORE.toggleProductWant?.(prod.id);
          SHELL.closeModal();
          SHELL.showToast(res?.wanted ? "🔔 発売通知リストに登録しました！（つくり手の初回ロット予測へ反映）" : "発売通知を解除しました");
          await renderMarche();
        });
      }
    );
  }

  async function renderMarche(targetEl) {
    const container = resolveContainer(targetEl);
    if (!container) return;
    _lastRoot = container;

    const catalog = typeof STORE.getMarcheCatalogData === "function"
      ? await STORE.getMarcheCatalogData()
      : { marcheEvents: (await STORE.getSeasonData())?.marcheEvents || [], teaserProducts: [], milestone: { readyProducts: 0, developingRooms: 0, productPct: 0 } };

    const marches = Array.isArray(catalog.marcheEvents) ? catalog.marcheEvents : [];
    const teasers = Array.isArray(catalog.teaserProducts) ? catalog.teaserProducts : [];
    const ms = catalog.milestone || { readyProducts: teasers.length, developingRooms: 0, productPct: 0 };

    const filteredEvents = marches.filter((m) => {
      if (_areaFilter === "all") return true;
      const a = `${m.area || ""} ${m.place || ""}`;
      if (_areaFilter === "大阪・北河内") return /大阪|枚方|寝屋川|北河内|交野|高槻|守口|門真|大東|四條畷/.test(a);
      if (_areaFilter === "京都・関西") return /京都|兵庫|神戸|奈良|滋賀|和歌山|関西/.test(a);
      return !/大阪|枚方|寝屋川|北河内|交野|高槻|京都|兵庫|神戸|奈良|滋賀|和歌山/.test(a);
    });

    const milestoneBarHtml = `
      <section class="season-card" style="background:#ffffff;border:1.5px solid #dec6b2;border-left:5px solid #3d5245;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:14px;">🎪 EN•joy マルシェ ＆ 共創ECショーケース</strong>
          <span class="season-badge is-green">販売予定 ${ms.readyProducts}/10品 ・ 開発中 ${ms.developingRooms}室</span>
        </div>
        <div style="height:7px;border-radius:999px;background:#efeae1;overflow:hidden;">
          <div style="height:100%;width:${Math.max(6, ms.productPct)}%;background:#3d5245;border-radius:999px;"></div>
        </div>
        <div class="muted-text" style="font-size:11.5px;line-height:1.45;">
          ※共創ECショップ決済は「登録500人＋開発10品」達成で正式オープン！enLABで法規7項目をクリアして外見え公開した商品は、先行して「販売予定ショーケース」と検索SEOページへ掲載されます。
        </div>
        <div class="season-seg" role="tablist" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">
          <button type="button" class="season-seg-btn ${_marcheMode === "events" ? "active" : ""}" data-mc-mode="events">🎪 週末マルシェ日程 (${marches.length})</button>
          <button type="button" class="season-seg-btn ${_marcheMode === "teasers" ? "active" : ""}" data-mc-mode="teasers">🚀 販売予定ショーケース (${teasers.length})</button>
        </div>
      </section>
    `;

    let bodyHtml = "";
    if (_marcheMode === "teasers") {
      bodyHtml = teasers.length ? `
        <div style="display:grid;gap:10px;">
          ${teasers.map((p) => `
            <article class="season-card" style="display:grid;gap:8px;">
              <div style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;" data-mc-open-prod="${SEC.escapeHtml(p.id)}">
                ${p.coverUrl ? `<img src="${SEC.escapeHtml(p.coverUrl)}" alt="" style="width:76px;height:76px;border-radius:12px;object-fit:cover;flex-shrink:0;border:1px solid var(--line);" />` : `<div style="width:76px;height:76px;border-radius:12px;background:#f4f1ea;display:grid;place-items:center;font-size:24px;flex-shrink:0;">🌱</div>`}
                <div style="min-width:0;flex:1;display:grid;gap:4px;">
                  <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                    <span class="season-badge is-green">${SEC.escapeHtml(p.genre)}</span>
                    <span class="season-badge">📋 法規点検済</span>
                    ${p.recipeSynergyHit ? `<span class="season-badge is-orange">🍳 あなたの献立食材と好相性</span>` : ""}
                  </div>
                  <strong style="font-size:14.5px;line-height:1.35;">${SEC.escapeHtml(p.title)}</strong>
                  ${p.catchcopy ? `<div style="font-size:12px;color:#7c2d12;font-weight:800;">${SEC.escapeHtml(p.catchcopy)}</div>` : ""}
                  <div class="muted-text" style="font-size:11px;">
                    ${p.refPriceYen > 0 ? `予定価格 ¥${p.refPriceYen.toLocaleString()}〜 ・ ` : ""}推奨初回ロット ${p.lotEstimate.safeMin}〜${p.lotEstimate.safeMax}個
                  </div>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:6px;border-top:1px dashed var(--line);">
                <button type="button" class="season-btn-sm" data-mc-open-prod="${SEC.escapeHtml(p.id)}">開発ストーリーを見る</button>
                <button type="button" class="season-btn-sm ${p.isWanted ? "is-primary" : ""}" data-mc-want="${SEC.escapeHtml(p.id)}">
                  🔔 ${p.isWanted ? "通知登録済" : "発売されたら通知"} (${p.wantCount})
                </button>
              </div>
            </article>
          `).join("")}
        </div>
      ` : `
        <div class="season-card" style="text-align:center;padding:22px 14px;display:grid;gap:8px;">
          <strong style="font-size:14px;">まだ外見え公開中の「販売予定商品」はありません</strong>
          <div class="muted-text" style="font-size:12px;line-height:1.55;">
            <code>enLAB</code> の開発ルームで「AREA 4：食品表示7項目チェック」と「黒字原価設計」をクリアし、詳細タブから<strong>外見え全体公開をON</strong>にすると、原価や配合秘密を除いた魅力的なお品書きカードがここに自動掲載されます！
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="mcGoEnlabBtn" style="justify-self:center;">🧪 enLAB で最初の1品を開発する</button>
        </div>
      `;
    } else {
      bodyHtml = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${AREA_TABS.map((ar) => `
            <button type="button" class="season-chip ${_areaFilter === ar ? "active" : ""}" data-mc-area="${ar}">
              ${ar === "all" ? `すべて (${marches.length})` : ar}
            </button>
          `).join("")}
        </div>
        <div style="display:grid;gap:10px;">
          ${filteredEvents.length ? filteredEvents.map((m) => `
            <article class="season-card" style="display:grid;gap:6px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="season-badge is-green">${SEC.escapeHtml(m.area || "関西")}</span>
                <span class="muted-text" style="font-size:11px;">${SEC.escapeHtml(m.date || "")}</span>
              </div>
              <strong style="font-size:14px;line-height:1.45;">${SEC.escapeHtml(m.place || "")}</strong>
              ${m.note ? `<div class="muted-text" style="font-size:12px;">${SEC.escapeHtml(m.note)}</div>` : ""}
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:2px;">
                ${m.url ? `<a href="${SEC.escapeHtml(m.url)}" target="_blank" rel="noopener noreferrer" class="season-btn-sm">公式情報を見る ↗</a>` : ""}
              </div>
            </article>
          `).join("") : `
            <div class="season-card muted-text" style="text-align:center;padding:24px;">
              該当エリアのマルシェ情報は現在収集中です（「すべて」を押すと全件見られます）。
            </div>
          `}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="season-wrap" style="padding:12px 12px 112px;max-width:780px;margin:0 auto;display:grid;gap:12px;">
        ${milestoneBarHtml}
        ${bodyHtml}
      </div>
    `;

    container.querySelectorAll("[data-mc-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        _marcheMode = btn.getAttribute("data-mc-mode") === "teasers" ? "teasers" : "events";
        renderMarche(container);
      });
    });
    container.querySelectorAll("[data-mc-area]").forEach((btn) => {
      btn.addEventListener("click", () => {
        _areaFilter = btn.getAttribute("data-mc-area") || "all";
        STORE.recordUserSignal?.("marche_area_filter", { tab: "marche", tag: _areaFilter });
        renderMarche(container);
      });
    });
    container.querySelectorAll("[data-mc-want]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pid = btn.getAttribute("data-mc-want");
        const res = STORE.toggleProductWant?.(pid);
        SHELL.showToast(res?.wanted ? "🔔 発売通知を登録しました！" : "発売通知を解除しました");
        await renderMarche(container);
      });
    });
    container.querySelectorAll("[data-mc-open-prod]").forEach((el) => {
      el.addEventListener("click", () => {
        const hit = teasers.find((x) => x.id === el.getAttribute("data-mc-open-prod"));
        if (hit) openTeaserDetailModal(hit);
      });
    });
    container.querySelector("#mcGoEnlabBtn")?.addEventListener("click", () => {
      SHELL.switchTab("enlab");
    });
  }

  window.addEventListener("enjoy:deeplink", async (e) => {
    if (e.detail?.tab !== "marche" || !e.detail?.open) return;
    _marcheMode = "teasers";
    await renderMarche();
    const catalog = await STORE.getMarcheCatalogData?.();
    const hit = (catalog?.teaserProducts || []).find((p) => p.id === e.detail.open || p.seoSlug === e.detail.open);
    if (hit) openTeaserDetailModal(hit);
  });

  if (typeof SHELL?.registerSubTabCycler === "function") {
    SHELL.registerSubTabCycler("marche", () => {
      _marcheMode = _marcheMode === "events" ? "teasers" : "events";
      renderMarche(_lastRoot);
    });
  }

  SHELL.registerViewRenderer("marche", renderMarche);
  window.ENJOY_MARCHE_TAB = { render: renderMarche };
})();
