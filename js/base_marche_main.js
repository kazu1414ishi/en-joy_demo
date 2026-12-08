/* =========================================================
   EN•joy マルシェタブ v4.8b（🏆一等地ブースト自動選出 ＆ 手残り3秒計算機・開業ツールPR配線）
   ========================================================= */
(function () {
  "use strict";

  const STORE = window.ENJOY_STORE;
  const SEC = window.ENJOY_SECURITY;
  const SHELL = window.ENJOY_SHELL;

  if (!STORE || !SEC || !SHELL) return;

  const AREA_TABS = ["all", "大阪・北河内", "京都・関西", "その他"];
  let _marcheMode = "events";
  let _areaFilter = "all";
  let _calcSalesYen = 25000;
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
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${prod.isPrimeBoosted ? `<span class="season-badge is-orange">🏆 一等地ブースト選出</span>` : ""}
              <span class="season-badge is-green">🔬 本気度 ${Number(prod.rdScore || 75)}pt ・ 法規点検済</span>
            </div>
            <span class="muted-text" style="font-size:11.5px;">📍 ${SEC.escapeHtml(prod.makerArea)} ・ ${SEC.escapeHtml(prod.makerName)}</span>
          </div>
          ${prod.catchcopy ? `<div style="font-size:13.5px;font-weight:900;color:#7c2d12;">「${SEC.escapeHtml(prod.catchcopy)}」</div>` : ""}
          ${prod.intro ? `<p style="margin:0;font-size:13px;line-height:1.6;">${SEC.escapeHtml(prod.intro)}</p>` : ""}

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
            <strong>📊 廃棄ゼロ初回ロット推計：</strong>
            <div>発売通知希望 <strong>${prod.wantCount}人</strong> ➔ 推奨初回製造数 <strong>${lot.safeMin}〜${lot.safeMax}個</strong>（${SEC.escapeHtml(lot.packHint)}）</div>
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
          SHELL.showToast(res?.wanted ? "🔔 発売通知に登録しました！（一等地熱量＆初回ロット予測へ反映）" : "発売通知を解除しました");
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
      : { marcheEvents: [], teaserProducts: [], primeSpotlight: [], milestone: { readyProducts: 0, developingRooms: 0, productPct: 0 } };

    const marches = Array.isArray(catalog.marcheEvents) ? catalog.marcheEvents : [];
    const teasers = Array.isArray(catalog.teaserProducts) ? catalog.teaserProducts : [];
    const primeList = Array.isArray(catalog.primeSpotlight) ? catalog.primeSpotlight : [];
    const ms = catalog.milestone || { readyProducts: teasers.length, developingRooms: 0, productPct: 0 };
    const affMaker = STORE.getAffiliateCatalog ? STORE.getAffiliateCatalog("maker") : [];

    const filteredEvents = marches.filter((m) => {
      if (_areaFilter === "all") return true;
      const a = `${m.area || ""} ${m.place || ""}`;
      if (_areaFilter === "大阪・北河内") return /大阪|枚方|寝屋川|北河内|交野|高槻|守口|門真|大東|四條畷/.test(a);
      if (_areaFilter === "京都・関西") return /京都|兵庫|神戸|奈良|滋賀|和歌山|関西/.test(a);
      return !/大阪|枚方|寝屋川|北河内|交野|高槻|京都|兵庫|神戸|奈良|滋賀|和歌山/.test(a);
    });

    // 🏆 一等地ブースト注目枠（イベント閲覧時も最上部に優先露出して🔔ほしい！を集める）
    const primeHeroHtml = primeList.length && _marcheMode === "events" ? `
      <section class="season-card" style="background:linear-gradient(145deg,#FFFDF9,#FFF4EB);border:2px solid #C85A17;display:grid;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong style="font-size:13.5px;color:#7C2D12;">🏆 一等地ブースト注目ラボ（本気度スコア×応援選出）</strong>
          <button type="button" class="v3-mini-act" data-mc-mode="teasers">全 ${teasers.length}品を見る ➔</button>
        </div>
        ${primeList.slice(0, 2).map((p) => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:#FFFFFF;border:1.5px solid #E5D2C0;">
            <div style="min-width:0;flex:1;cursor:pointer;" data-mc-open-prod="${SEC.escapeHtml(p.id)}">
              <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
                <span class="season-badge is-orange">🔬 R&amp;D ${Number(p.rdScore || 78)}pt</span>
                <span class="muted-text" style="font-size:10.5px;">${SEC.escapeHtml(p.makerArea)}</span>
              </div>
              <strong style="font-size:13px;display:block;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${SEC.escapeHtml(p.title)}</strong>
            </div>
            <button type="button" class="season-btn-sm ${p.isWanted ? "is-primary" : ""}" data-mc-want="${SEC.escapeHtml(p.id)}">
              🔔 ほしい (${p.wantCount})
            </button>
          </div>
        `).join("")}
      </section>
    ` : "";

    const milestoneBarHtml = `
      <section class="season-card" style="background:#ffffff;border:1.5px solid #D2C9BC;border-left:5px solid #3d5245;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:14px;">🎪 マルシェ ＆ 販売予定ショーケース</strong>
          <span class="season-badge is-green">販売予定 ${ms.readyProducts}/10品 ・ 開発中 ${ms.developingRooms}室</span>
        </div>
        <div style="height:7px;border-radius:999px;background:#efeae1;overflow:hidden;">
          <div style="height:100%;width:${Math.max(6, ms.productPct)}%;background:#3d5245;border-radius:999px;"></div>
        </div>
        <div class="muted-text" style="font-size:11px;">
          🎯 登録500人＋10品でECオープン（高スコア企画は一等地へ自動ブースト掲載）
        </div>
        <div class="season-seg" role="tablist" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">
          <button type="button" class="season-seg-btn ${_marcheMode === "events" ? "active" : ""}" data-mc-mode="events">🎪 週末マルシェ日程 (${marches.length})</button>
          <button type="button" class="season-seg-btn ${_marcheMode === "teasers" ? "active" : ""}" data-mc-mode="teasers">🚀 販売予定一等地 (${teasers.length})</button>
        </div>
      </section>
    `;

    // マルシェ出店者向け：手残り3秒ミニ計算機 ＆ 開業三種の神器（PR）
    const feeYen = Math.round(_calcSalesYen * 0.0325);
    const netTakeYen = Math.max(0, _calcSalesYen - feeYen);
    const makerToolkitHtml = `
      <details class="season-card" style="border:1.5px solid #D2C3B0;background:#FFFDF9;">
        <summary style="cursor:pointer;font-size:13px;font-weight:900;color:#2F4136;list-style:none;display:flex;justify-content:space-between;align-items:center;">
          <span>💳 マルシェ初出店の『手残り3秒計算機』＆ 3cm資材・決済準備</span>
          <span class="pill">出店者向け ▾</span>
        </summary>
        <div style="display:grid;gap:10px;margin-top:10px;">
          <div style="padding:10px 11px;border-radius:12px;background:#F4F8F5;border:1px solid #BFD3C6;display:grid;gap:6px;">
            <label style="font-size:11.5px;font-weight:800;">週末1日の想定キャッシュレス売上（円）</label>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <input id="mcSalesCalcIn" type="number" step="1000" min="0" value="${_calcSalesYen}" class="field-input" style="width:135px;padding:6px 10px;font-weight:900;" />
              <div style="font-size:12px;font-weight:800;">
                決済手数料(3.25%目安): <strong>¥${feeYen.toLocaleString()}</strong> ➔ 手残り <strong style="color:#065F46;font-size:14.5px;">¥${netTakeYen.toLocaleString()}</strong>
              </div>
            </div>
            <div class="muted-text" style="font-size:10.5px;">※現金のみだと平均2〜3割の『持ち合わせなし客』を逃すため、固定費0円端末の併用が鉄則です（以下PRを含みます）。</div>
          </div>
          <div style="display:grid;gap:7px;">
            ${affMaker.slice(0, 4).map((it) => `
              <a href="${SEC.escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer sponsored"
                 data-mc-aff="${SEC.escapeHtml(it.id)}"
                 style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;border-radius:11px;border:1px solid var(--line);background:#FFFFFF;text-decoration:none;color:var(--ink);">
                <div style="min-width:0;flex:1;">
                  <span class="season-badge is-orange" style="margin-bottom:2px;">${SEC.escapeHtml(it.badge)}</span>
                  <strong style="font-size:12.5px;display:block;">${SEC.escapeHtml(it.title)}</strong>
                  <span class="muted-text" style="font-size:11px;">${SEC.escapeHtml(it.benefit)}</span>
                </div>
                <span style="font-size:11.5px;font-weight:900;color:#7C2D12;white-space:nowrap;">準備 ↗</span>
              </a>
            `).join("")}
          </div>
        </div>
      </details>
    `;

    let bodyHtml = "";
    if (_marcheMode === "teasers") {
      bodyHtml = teasers.length ? `
        <div style="display:grid;gap:10px;">
          ${teasers.map((p, idx) => `
            <article class="season-card" style="display:grid;gap:8px;${idx === 0 && p.isPrimeBoosted ? "border:2px solid #C85A17;background:linear-gradient(155deg,#FFFFFF,#FFF9F4);" : ""}">
              <div style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;" data-mc-open-prod="${SEC.escapeHtml(p.id)}">
                ${p.coverUrl ? `<img src="${SEC.escapeHtml(p.coverUrl)}" alt="" style="width:76px;height:76px;border-radius:12px;object-fit:cover;flex-shrink:0;border:1px solid var(--line);" />` : `<div style="width:76px;height:76px;border-radius:12px;background:#f4f1ea;display:grid;place-items:center;font-size:24px;flex-shrink:0;">🌱</div>`}
                <div style="min-width:0;flex:1;display:grid;gap:4px;">
                  <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                    ${p.isPrimeBoosted ? `<span class="season-badge is-orange">🏆 一等地ブースト</span>` : ""}
                    <span class="season-badge is-green">🔬 本気度 ${Number(p.rdScore || 75)}pt</span>
                    <span class="season-badge">${SEC.escapeHtml(p.genre)}</span>
                    ${p.recipeSynergyHit ? `<span class="season-badge is-orange">🍳 献立と好相性</span>` : ""}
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
          <strong style="font-size:14px;">現在公開中の「販売予定商品」はありません</strong>
          <div class="muted-text" style="font-size:12px;">enLABで品質・黒字ゲートを突破して外見え公開をONにすると、本気度スコア順で一等地へ掲載されます！</div>
          <button type="button" class="btn btn-primary btn-sm" id="mcGoEnlabBtn" style="justify-self:center;">🧪 enLAB で開発を始める</button>
        </div>
      `;
    } else {
      bodyHtml = `
        ${primeHeroHtml}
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
              ${m.url ? `<div><a href="${SEC.escapeHtml(m.url)}" target="_blank" rel="noopener noreferrer" class="season-btn-sm">公式情報を見る ↗</a></div>` : ""}
            </article>
          `).join("") : `
            <div class="season-card muted-text" style="text-align:center;padding:24px;">該当エリアのマルシェ情報は収集中です。</div>
          `}
        </div>
        ${makerToolkitHtml}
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
    container.querySelector("#mcSalesCalcIn")?.addEventListener("change", (e) => {
      _calcSalesYen = Math.max(0, Number(e.target.value || 0));
      renderMarche(container);
    });
    container.querySelectorAll("[data-mc-aff]").forEach((a) => {
      a.addEventListener("click", () => {
        STORE.recordAffiliateClick?.(a.getAttribute("data-mc-aff"), "marche");
      });
    });
    container.querySelector("#mcGoEnlabBtn")?.addEventListener("click", () => SHELL.switchTab("enlab"));
  }

  window.addEventListener("enjoy:deeplink", async (e) => {
    if (e.detail?.tab !== "marche" || !e.detail?.open) return;
    _marcheMode = "teasers";
    await renderMarche();
    const catalog = await STORE.getMarcheCatalogData?.();
    const hit = (catalog?.teaserProducts || []).find((p) => p.id === e.detail.open || p.seoSlug === e.detail.open);
    if (hit) openTeaserDetailModal(hit);
  });

  window.addEventListener("enjoy:navigate", async (e) => {
    if (e.detail?.tab !== "marche") return;
    if (e.detail.mode) _marcheMode = e.detail.mode;
    await renderMarche();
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
