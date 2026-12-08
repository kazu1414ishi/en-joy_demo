/* =========================================================
   EN-joy マルシェタブ v5.0（全線画SVG・短語UI・一等地ブースト・手残り試算＆開業PR）
   ========================================================= */
(function () {
  "use strict";

  const STORE = window.ENJOY_STORE;
  const SEC = window.ENJOY_SECURITY;
  const SHELL = window.ENJOY_SHELL;
  if (!STORE || !SEC || !SHELL) return;

  const S = (n, sz = 14) => (window.ENJOY_SVG ? window.ENJOY_SVG.icon(n, sz) : "");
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
    const lot = prod.lotEstimate || { safeMin: 20, safeMax: 30, packHint: "小ロット50枚袋" };

    SHELL.openModal(
      prod.title,
      `
        <div style="display:grid;gap:10px;">
          ${prod.coverUrl ? `<img src="${SEC.escapeHtml(prod.coverUrl)}" alt="" style="width:100%;max-height:190px;object-fit:cover;border-radius:12px;border:1px solid var(--line);" />` : ""}
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <div style="display:flex;gap:5px;">
              ${prod.isPrimeBoosted ? `<span class="season-badge is-orange">注目</span>` : ""}
              <span class="season-badge is-green">R&amp;D ${Number(prod.rdScore || 75)}%</span>
            </div>
            <span class="muted-text" style="font-size:11.5px;">${SEC.escapeHtml(prod.makerArea)} · ${SEC.escapeHtml(prod.makerName)}</span>
          </div>
          ${prod.catchcopy ? `<strong style="font-size:13.5px;color:#7c2d12;">${SEC.escapeHtml(prod.catchcopy)}</strong>` : ""}
          ${prod.intro ? `<p style="margin:0;font-size:12.5px;line-height:1.6;">${SEC.escapeHtml(prod.intro)}</p>` : ""}

          ${prod.menuItems?.length ? `
            <div class="card" style="padding:10px 12px;display:grid;gap:5px;">
              ${prod.menuItems.map((it) => `
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;">
                  <strong>${SEC.escapeHtml(it.name)}</strong>
                  <span>${it.priceYen > 0 ? `¥${Number(it.priceYen).toLocaleString()}` : "試食"}</span>
                </div>
              `).join("")}
            </div>
          ` : ""}

          <div class="card" style="padding:9px 11px;background:#F4F8F5;font-size:12px;">
            通知登録 <strong>${prod.wantCount}人</strong> · 推奨ロット <strong>${lot.safeMin}〜${lot.safeMax}個</strong>
          </div>

          <button type="button" class="btn ${prod.isWanted ? "btn-soft" : "btn-primary"} btn-full" id="mcModalWantBtn">
            ${S("bell", 14)} ${prod.isWanted ? `通知済 (${prod.wantCount})` : `発売通知 (${prod.wantCount})`}
          </button>
        </div>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#mcModalWantBtn")?.addEventListener("click", async () => {
          const res = STORE.toggleProductWant?.(prod.id);
          SHELL.closeModal();
          SHELL.showToast(res?.wanted ? "通知登録しました" : "解除しました");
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

    const primeHeroHtml = primeList.length && _marcheMode === "events" ? `
      <section class="season-card" style="background:#FFFDF9;border:1.5px solid #C85A17;display:grid;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:13px;color:#7C2D12;display:inline-flex;align-items:center;gap:5px;">${S("award", 15)} 注目品</strong>
          <button type="button" class="v3-mini-act" data-mc-mode="teasers">一覧 (${teasers.length})</button>
        </div>
        ${primeList.slice(0, 2).map((p) => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:#FFFFFF;border:1px solid #E5D2C0;">
            <div style="min-width:0;flex:1;cursor:pointer;" data-mc-open-prod="${SEC.escapeHtml(p.id)}">
              <span class="season-badge is-orange">R&amp;D ${Number(p.rdScore || 78)}%</span>
              <strong style="font-size:13px;display:block;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${SEC.escapeHtml(p.title)}</strong>
            </div>
            <button type="button" class="season-btn-sm ${p.isWanted ? "is-primary" : ""}" data-mc-want="${SEC.escapeHtml(p.id)}">
              ${S("bell", 13)} ${p.wantCount}
            </button>
          </div>
        `).join("")}
      </section>
    ` : "";

    const milestoneBarHtml = `
      <section class="season-card" style="background:#FFFFFF;border:1.5px solid #D2C9BC;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:13.5px;display:inline-flex;align-items:center;gap:6px;">${S("box", 15)} マルシェ</strong>
          <span class="season-badge is-green">${ms.readyProducts}/10品 · 開発 ${ms.developingRooms}</span>
        </div>
        <div style="height:6px;border-radius:999px;background:#EFEAE1;overflow:hidden;">
          <div style="height:100%;width:${Math.max(6, ms.productPct)}%;background:#3D5245;border-radius:999px;"></div>
        </div>
        <div class="season-seg" role="tablist" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">
          <button type="button" class="season-seg-btn ${_marcheMode === "events" ? "active" : ""}" data-mc-mode="events">${S("mapPin", 13)} 日程 (${marches.length})</button>
          <button type="button" class="season-seg-btn ${_marcheMode === "teasers" ? "active" : ""}" data-mc-mode="teasers">${S("spark", 13)} 販売予定 (${teasers.length})</button>
        </div>
      </section>
    `;

    const feeYen = Math.round(_calcSalesYen * 0.0325);
    const netTakeYen = Math.max(0, _calcSalesYen - feeYen);
    const makerToolkitHtml = `
      <details class="season-card" style="border:1.5px solid #D2C3B0;background:#FFFDF9;">
        <summary style="cursor:pointer;font-size:12.5px;font-weight:900;color:#2F4136;list-style:none;display:flex;justify-content:space-between;align-items:center;">
          <span style="display:inline-flex;align-items:center;gap:6px;">${S("sliders", 14)} 手残り試算・資材</span>
          <span class="pill">出店ツール</span>
        </summary>
        <div style="display:grid;gap:9px;margin-top:10px;">
          <div style="padding:9px 11px;border-radius:10px;background:#F4F8F5;border:1px solid #BFD3C6;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <input id="mcSalesCalcIn" type="number" step="1000" min="0" value="${_calcSalesYen}" class="field-input" style="width:125px;padding:5px 9px;font-weight:900;" />
            <span style="font-size:12px;font-weight:800;">手数料 ¥${feeYen.toLocaleString()} 手残り <strong style="color:#065F46;">¥${netTakeYen.toLocaleString()}</strong></span>
          </div>
          <div class="muted-text" style="font-size:10.5px;">※PRを含みます</div>
          <div style="display:grid;gap:6px;">
            ${affMaker.slice(0, 4).map((it) => `
              <a href="${SEC.escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer sponsored"
                 data-mc-aff="${SEC.escapeHtml(it.id)}"
                 style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:#FFFFFF;text-decoration:none;color:var(--ink);">
                <div style="min-width:0;flex:1;">
                  <span class="season-badge is-orange">${SEC.escapeHtml(it.badge)}</span>
                  <strong style="font-size:12px;display:block;margin-top:2px;">${SEC.escapeHtml(it.title)}</strong>
                </div>
                <span style="font-size:11px;font-weight:900;color:#7C2D12;white-space:nowrap;">開く ↗</span>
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
          ${teasers.map((p) => `
            <article class="season-card" style="display:grid;gap:8px;">
              <div style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;" data-mc-open-prod="${SEC.escapeHtml(p.id)}">
                ${p.coverUrl ? `<img src="${SEC.escapeHtml(p.coverUrl)}" alt="" style="width:72px;height:72px;border-radius:10px;object-fit:cover;flex-shrink:0;border:1px solid var(--line);" />` : `<div style="width:72px;height:72px;border-radius:10px;background:#F4F1EA;display:grid;place-items:center;flex-shrink:0;">${S("box", 22)}</div>`}
                <div style="min-width:0;flex:1;display:grid;gap:3px;">
                  <div style="display:flex;gap:5px;flex-wrap:wrap;">
                    ${p.isPrimeBoosted ? `<span class="season-badge is-orange">注目</span>` : ""}
                    <span class="season-badge is-green">R&amp;D ${Number(p.rdScore || 75)}%</span>
                    <span class="season-badge">${SEC.escapeHtml(p.genre)}</span>
                  </div>
                  <strong style="font-size:14px;">${SEC.escapeHtml(p.title)}</strong>
                  <div class="muted-text" style="font-size:11px;">
                    ${p.refPriceYen > 0 ? `¥${p.refPriceYen.toLocaleString()}〜 · ` : ""}推奨 ${p.lotEstimate.safeMin}〜${p.lotEstimate.safeMax}個
                  </div>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:6px;border-top:1px dashed var(--line);">
                <button type="button" class="season-btn-sm" data-mc-open-prod="${SEC.escapeHtml(p.id)}">詳細</button>
                <button type="button" class="season-btn-sm ${p.isWanted ? "is-primary" : ""}" data-mc-want="${SEC.escapeHtml(p.id)}">
                  ${S("bell", 13)} ${p.isWanted ? "通知済" : "発売通知"} (${p.wantCount})
                </button>
              </div>
            </article>
          `).join("")}
        </div>
      ` : `
        <div class="season-card" style="text-align:center;padding:20px;display:grid;gap:8px;">
          <strong style="font-size:13.5px;">販売予定なし</strong>
          <button type="button" class="btn btn-primary btn-sm" id="mcGoEnlabBtn" style="justify-self:center;">開発室へ</button>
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
        <div style="display:grid;gap:9px;">
          ${filteredEvents.length ? filteredEvents.map((m) => `
            <article class="season-card" style="display:grid;gap:5px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span class="season-badge is-green">${SEC.escapeHtml(m.area || "関西")}</span>
                <span class="muted-text" style="font-size:11px;">${SEC.escapeHtml(m.date || "")}</span>
              </div>
              <strong style="font-size:13.5px;">${SEC.escapeHtml(m.place || "")}</strong>
              ${m.note ? `<div class="muted-text" style="font-size:12px;">${SEC.escapeHtml(m.note)}</div>` : ""}
              ${m.url ? `<div><a href="${SEC.escapeHtml(m.url)}" target="_blank" rel="noopener noreferrer" class="season-btn-sm">公式 ↗</a></div>` : ""}
            </article>
          `).join("") : `<div class="season-card muted-text" style="text-align:center;padding:20px;">日程なし</div>`}
        </div>
        ${makerToolkitHtml}
      `;
    }

    container.innerHTML = `
      <div class="season-wrap" style="padding:12px 12px 112px;max-width:780px;margin:0 auto;display:grid;gap:11px;">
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
        const res = STORE.toggleProductWant?.(btn.getAttribute("data-mc-want"));
        SHELL.showToast(res?.wanted ? "通知登録しました" : "解除しました");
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
      a.addEventListener("click", () => STORE.recordAffiliateClick?.(a.getAttribute("data-mc-aff"), "marche"));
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
