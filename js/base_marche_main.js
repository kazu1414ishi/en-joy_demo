/* =========================================================
   EN•joy マルシェタブ（週末マルシェ日程 常時公開 ＋ ECショップ解放マイルストーン）
   ========================================================= */
(function () {
  "use strict";

  const STORE = window.ENJOY_STORE;
  const SEC = window.ENJOY_SECURITY;
  const SHELL = window.ENJOY_SHELL;

  const AREA_TABS = ["all", "大阪・北河内", "京都・関西", "その他"];
  let _areaFilter = "all";
  let _lastRoot = null;

  function resolveContainer(targetEl) {
    if (targetEl && targetEl.nodeType === 1) return targetEl;
    if (_lastRoot && _lastRoot.isConnected) return _lastRoot;
    return (
      document.getElementById("view-marche") ||
      document.getElementById("appView") ||
      document.getElementById("mainContent") ||
      document.querySelector(".app-main") ||
      document.querySelector("main")
    );
  }

  async function renderMarche(targetEl) {
    const container = resolveContainer(targetEl);
    if (!container) return;
    _lastRoot = container;

    const data = await STORE.getSeasonData();
    const marches = Array.isArray(data?.marcheEvents) ? data.marcheEvents : [];

    const filtered = marches.filter((m) => {
      if (_areaFilter === "all") return true;
      const a = String(m.area || "") + " " + String(m.place || "");
      if (_areaFilter === "大阪・北河内") return /大阪|枚方|寝屋川|北河内|交野|高槻|守口|門真|大東|四條畷/.test(a);
      if (_areaFilter === "京都・関西") return /京都|兵庫|神戸|奈良|滋賀|和歌山|関西/.test(a);
      return !/大阪|枚方|寝屋川|北河内|交野|高槻|京都|兵庫|神戸|奈良|滋賀|和歌山/.test(a);
    });

    container.innerHTML = `
      <div class="season-wrap" style="padding:12px 12px 112px;max-width:780px;margin:0 auto;display:grid;gap:12px;">
        <section class="season-card" style="background:linear-gradient(135deg,#fff7ed,#ffffff);border:1px solid #fed7aa;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:15px;">🎪 週末マルシェ日程（関西・北河内）</strong>
            <span class="season-badge is-orange">毎晩自動収集・常時公開</span>
          </div>
          <p class="muted-text" style="margin:6px 0 0;font-size:12px;line-height:1.55;">
            大阪・北河内・京都を中心に、食と農のマルシェ・手づくり市・直売イベントをお届けします。<br/>
            ※EN•joy共創商品のECショップは「登録500人＋開発10品」達成で正式解放予定です。
          </p>
        </section>

        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${AREA_TABS.map((ar) => `
            <button type="button" class="season-chip ${_areaFilter === ar ? "active" : ""}" data-mc-area="${ar}">
              ${ar === "all" ? `すべて (${marches.length})` : ar}
            </button>
          `).join("")}
        </div>

        <div style="display:grid;gap:10px;">
          ${filtered.length ? filtered.map((m) => `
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
      </div>
    `;

    container.querySelectorAll("[data-mc-area]").forEach((btn) => {
      btn.addEventListener("click", () => {
        _areaFilter = btn.getAttribute("data-mc-area") || "all";
        renderMarche(container);
      });
    });
  }

  if (typeof SHELL?.registerSubTabCycler === "function") {
    SHELL.registerSubTabCycler("marche", () => {
      const idx = AREA_TABS.indexOf(_areaFilter);
      _areaFilter = AREA_TABS[(idx + 1) % AREA_TABS.length];
      renderMarche(_lastRoot);
      if (SHELL?.showToast) {
        SHELL.showToast(`🎪 エリア切替：${_areaFilter === "all" ? "すべて" : _areaFilter}`);
      }
    });
  }

  if (typeof SHELL?.registerViewRenderer === "function") {
    SHELL.registerViewRenderer("marche", renderMarche);
  }
  window.ENJOY_MARCHE_TAB = { render: renderMarche };
})();
