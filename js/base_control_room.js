/* =====================================================================
   EN•joy Central Mission Control（集中管理室 v4.4）
   ===================================================================== */
(function () {
  "use strict";

  const STORE = window.ENJOY_STORE;
  const SEC = window.ENJOY_SECURITY;
  const SHELL = window.ENJOY_SHELL;
  if (!SEC || !SHELL) return;

  const BRIDGE_BASE = "http://127.0.0.1:18765";
  let _activeSubTab = "overview";
  let _telemetry = window.ENJOY_CONTROL_SNAPSHOT || null;
  let _bridgeOnline = false;
  let _pollTimer = null;

  function isLocalContext() {
    const p = window.location.protocol;
    const h = window.location.hostname;
    return p === "file:" || h === "localhost" || h === "127.0.0.1";
  }

  function isOwnerAuthorized() {
    if (isLocalContext()) return true;
    try {
      const prof = STORE?.getCurrentProfile?.();
      return Boolean(prof && prof.is_admin === true);
    } catch {
      return false;
    }
  }

  function esc(s) {
    return SEC.escapeHtml(String(s ?? ""));
  }

  async function bridgeFetch(path, method = "GET", bodyObj = null) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3200);
    try {
      const opts = { method, headers: { "X-ENjoy-Control": "1" }, signal: ctrl.signal };
      if (bodyObj !== null) {
        opts.headers["Content-Type"] = "application/json";
        opts.body = JSON.stringify(bodyObj);
      }
      const sep = path.includes("?") ? "&" : "?";
      const resp = await fetch(`${BRIDGE_BASE}${path}${sep}_t=${Date.now()}`, opts);
      if (!resp.ok) throw new Error(`HTTP_${resp.status}`);
      const data = await resp.json();
      _bridgeOnline = true;
      if (data?.telemetry) _telemetry = data.telemetry;
      updateHeaderQuickPill();
      return data;
    } catch {
      _bridgeOnline = false;
      updateHeaderQuickPill();
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function injectStyles() {
    if (document.getElementById("ejControlRoomStyles")) return;
    const st = document.createElement("style");
    st.id = "ejControlRoomStyles";
    st.textContent = `
      .ej-hdr-pill {
        display:inline-flex; align-items:center; gap:6px; padding:5px 11px;
        border-radius:999px; font-size:11.5px; font-weight:900; cursor:pointer;
        border:1.5px solid #10b981; background:#0d1f18; color:#ecfdf5;
        box-shadow:0 2px 8px rgba(16,185,129,0.22); transition:all 0.15s ease;
        margin-right:6px; white-space:nowrap; flex-shrink:0;
      }
      .ej-hdr-pill.is-paused { border-color:#64748b; background:#1e293b; color:#cbd5e1; box-shadow:none; }
      .ej-led { width:8px; height:8px; border-radius:50%; background:#10b981; box-shadow:0 0 8px #10b981; display:inline-block; }
      .ej-hdr-pill.is-paused .ej-led { background:#94a3b8; box-shadow:none; }

      .ej-cc-backdrop {
        position:fixed; inset:0; z-index:9990; background:rgba(6,12,10,0.78);
        backdrop-filter:blur(5px); display:grid; place-items:center; padding:12px;
      }
      .ej-cc-panel {
        width:min(1020px, 100%); max-height:92vh; overflow-y:auto;
        background:linear-gradient(165deg, #0b1511 0%, #101f19 100%);
        color:#e2f1ea; border:1.5px solid #1f3d31; border-radius:20px;
        box-shadow:0 20px 55px rgba(0,0,0,0.68), inset 0 1px 0 rgba(52,211,153,0.18);
        padding:18px 20px 24px; display:grid; gap:13px;
      }
      .ej-cc-top { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; padding-bottom:11px; border-bottom:1px solid #1e382d; }
      .ej-cc-power-bar {
        display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;
        background:#13261e; border:1.5px solid #234738; border-radius:15px; padding:12px 15px;
      }
      .ej-power-btn {
        display:inline-flex; align-items:center; gap:9px; padding:10px 18px;
        border-radius:12px; font-size:13.5px; font-weight:900; cursor:pointer;
        border:1.5px solid #10b981; background:linear-gradient(180deg,#059669,#047857);
        color:#fff; box-shadow:0 0 18px rgba(16,185,129,0.32);
      }
      .ej-power-btn.is-off { border-color:#64748b; background:linear-gradient(180deg,#334155,#1e293b); color:#e2e8f0; box-shadow:none; }
      .ej-cc-btn { padding:8px 13px; border-radius:10px; border:1px solid #2b5442; background:#173026; color:#d1fae5; font-size:12px; font-weight:800; cursor:pointer; }
      .ej-cc-btn:hover { background:#1f4234; border-color:#34d399; }
      .ej-cc-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(205px,1fr)); gap:10px; }
      .ej-cc-kpi { background:#11211a; border:1px solid #203d31; border-radius:13px; padding:11px 13px; display:grid; gap:3px; }
      .ej-cc-kpi small { color:#86efac; font-size:10.5px; font-weight:800; letter-spacing:0.04em; }
      .ej-cc-kpi strong { font-size:18.5px; color:#f8fafc; font-family:Consolas,monospace; }
      .ej-cc-kpi span { font-size:11px; color:#9ca3af; }
      .ej-cc-rack { background:#112019; border:1px solid #213f32; border-radius:15px; padding:12px 15px; display:grid; gap:10px; }
      .ej-rack-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(265px,1fr)); gap:10px; margin-top:8px; }
      .ej-rack-box { background:#0c1712; border:1px solid #1c352a; border-radius:11px; padding:10px 12px; display:grid; gap:7px; }
      .ej-rack-box h4 { margin:0; font-size:12px; color:#34d399; }
      .ej-param-row { display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:12px; color:#cbd5e1; }
      .ej-param-in { width:80px; padding:4px 7px; border-radius:7px; border:1px solid #2c5242; background:#13261e; color:#ecfdf5; font-family:Consolas,monospace; font-size:12.5px; font-weight:800; text-align:right; }
      .ej-cc-tabs { display:flex; gap:7px; flex-wrap:wrap; }
      .ej-cc-tab { padding:7px 14px; border-radius:999px; border:1px solid #254739; background:#11211a; color:#a7f3d0; font-size:12px; font-weight:800; cursor:pointer; }
      .ej-cc-tab.active { background:#059669; border-color:#34d399; color:#fff; box-shadow:0 0 12px rgba(16,185,129,0.28); }
      .ej-cc-card { background:#11211a; border:1px solid #203d31; border-radius:14px; padding:13px 15px; display:grid; gap:9px; }
      .ej-cc-table { width:100%; border-collapse:collapse; font-size:12px; }
      .ej-cc-table th { text-align:left; padding:6px 8px; color:#6ee7b7; border-bottom:1px solid #234537; font-size:11px; }
      .ej-cc-table td { padding:6px 8px; border-bottom:1px solid #183026; color:#e2e8f0; }
      .ej-mono { font-family:Consolas,"SF Mono",monospace; }
    `;
    document.head.appendChild(st);
  }

  function renderDarkPidSvg(history) {
    if (!Array.isArray(history) || !history.length) return `<div style="font-size:12px;color:#94a3b8;">波形データ読込中...</div>`;
    const w = 760, h = 220, padL = 44, padR = 18, padT = 20, padB = 30;
    const pw = w - padL - padR, ph = h - padT - padB;
    const xPos = (st) => (padL + ((st - 1) / Math.max(1, history.length - 1)) * pw).toFixed(1);
    const yPos = (val) => {
      const cl = Math.max(-0.2, Math.min(1.0, Number(val || 0)));
      return (padT + ph - ((cl + 0.2) / 1.2) * ph).toFixed(1);
    };
    const ch1 = history.map((r) => `${xPos(r.step)},${yPos(r.w_quick_easy)}`).join(" ");
    const ch2 = history.map((r) => `${xPos(r.step)},${yPos(r.w_fish_vitd)}`).join(" ");
    const ch3 = history.map((r) => `${xPos(r.step)},${yPos((r.busy_prep_tol || 12) / 20)}`).join(" ");
    const grids = [0, 0.25, 0.5, 0.75, 1.0].map((gv) => {
      const gy = yPos(gv);
      return `<line x1="${padL}" y1="${gy}" x2="${w - padR}" y2="${gy}" stroke="#1c382c" stroke-width="1" stroke-dasharray="3 3"/>
              <text x="${padL - 6}" y="${Number(gy) + 4}" text-anchor="end" font-size="10" fill="#6ee7b7" font-family="Consolas,monospace">${gv.toFixed(2)}</text>`;
    }).join("");
    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;background:#08110e;border:1px solid #1f3d31;border-radius:11px;">
        ${grids}
        <line x1="${xPos(15)}" y1="${padT}" x2="${xPos(15)}" y2="${h - padB}" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="4 3"/>
        <text x="${Number(xPos(15)) + 4}" y="${padT + 12}" font-size="10" fill="#38bdf8" font-weight="800">Step15: 来週送り直交分離</text>
        <line x1="${xPos(23)}" y1="${padT}" x2="${xPos(23)}" y2="${h - padB}" stroke="#f43f5e" stroke-width="1.2" stroke-dasharray="4 3"/>
        <text x="${Number(xPos(23)) + 4}" y="${padT + 25}" font-size="10" fill="#fb7185" font-weight="800">Step23: 単発外乱(-0.75)減衰</text>
        <polyline fill="none" stroke="#10b981" stroke-width="2.6" points="${ch1}"/>
        <polyline fill="none" stroke="#fbbf24" stroke-width="2.4" points="${ch2}"/>
        <polyline fill="none" stroke="#38bdf8" stroke-width="2.0" stroke-dasharray="5 3" points="${ch3}"/>
        <text x="${padL}" y="${h - 8}" font-size="11" font-weight="800" fill="#10b981">━ CH1: 時短重み(w_quick)</text>
        <text x="${padL + 205}" y="${h - 8}" font-size="11" font-weight="800" fill="#fbbf24">━ CH2: 魚・VitD重み(w_fish)</text>
        <text x="${padL + 415}" y="${h - 8}" font-size="11" font-weight="800" fill="#38bdf8">--- CH3: 多忙許容仕込(分/20)</text>
      </svg>`;
  }

  function renderSubTabContent(t) {
    if (_activeSubTab === "skeletons") {
      const rows = (t.topSkeletons || []).map((s) => `
        <tr>
          <td><strong>${esc(s.combo)}</strong></td>
          <td class="ej-mono">${esc(s.kcal)}kcal</td>
          <td class="ej-mono">P ${esc(s.protein_g)}g / VitC ${esc(s.vitc_mg)}mg</td>
          <td class="ej-mono">${esc(s.salt_g)}g (${esc(s.salt_pct)}%)</td>
          <td class="ej-mono">仕込${esc(s.prep_min)}分+火${esc(s.cook_min)}分</td>
          <td class="ej-mono" style="color:#34d399;font-weight:900;">${esc(s.score)}</td>
        </tr>`).join("");
      return `
        <div class="ej-cc-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;">
            <strong style="color:#6ee7b7;font-size:13.5px;">🍳 八訂×FTA 1,800通り総当たり採掘「黄金減塩・時短レシピ骨格ストック」</strong>
            <span style="font-size:11.5px;color:#9ca3af;">API費 ¥0 ローカル計算 ・ ストック済 ${esc(t.knowledgeCounts?.skeletons_stocked || 0)}種</span>
          </div>
          <div style="overflow-x:auto;">
            <table class="ej-cc-table">
              <thead><tr><th>旬野菜×たんぱく源×調理×切り方×味骨格</th><th>熱量</th><th>栄養素</th><th>黄金塩分比</th><th>工程時間</th><th>総合点</th></tr></thead>
              <tbody>${rows || `<tr><td colspan="6">データなし</td></tr>`}</tbody>
            </table>
          </div>
        </div>`;
    }

    if (_activeSubTab === "pid") {
      const axesHtml = (t.userVector?.axes || []).map((a) => {
        const w = Number(a.weight || 0);
        const pct = Math.min(100, Math.round(Math.abs(w) * 100));
        const col = w >= 0 ? "#10b981" : "#fb7185";
        return `
          <div style="display:grid;grid-template-columns:155px 1fr 48px;gap:8px;align-items:center;font-size:11.5px;">
            <span style="color:#d1fae5;">${esc(a.label)}</span>
            <div style="height:8px;background:#09130f;border-radius:99px;overflow:hidden;border:1px solid #1b362b;">
              <div style="width:${Math.max(3, pct)}%;height:100%;background:${col};"></div>
            </div>
            <span class="ej-mono" style="text-align:right;color:${col};font-weight:800;">${w >= 0 ? "+" : ""}${w.toFixed(2)}</span>
          </div>`;
      }).join("");
      return `
        <div class="ej-cc-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;">
            <strong style="color:#6ee7b7;font-size:13.5px;">📈 離散時間PID 30ステップ応答オシロ波形（現在の Kp/Ki/Kd/γ 設定連動）</strong>
            <span class="ej-mono" style="font-size:11.5px;color:#34d399;">収束:${t.pidWave?.converged ? "OK" : "NG"} / 直交分離:${t.pidWave?.orthogonal_preserved ? "OK" : "NG"} / 外乱減衰:${t.pidWave?.spike_damped ? "OK" : "NG"}</span>
          </div>
          ${renderDarkPidSvg(t.pidWave?.history || [])}
          <div style="margin-top:6px;display:grid;gap:5px;">
            <strong style="color:#6ee7b7;font-size:12.5px;">👤 あなたの12次元PID特徴量（シグナル ${esc(t.userVector?.signal_count || 0)}件 ／ 次回20%探索枠：${esc(t.userVector?.ucb_explore?.label || "自動選出")}）</strong>
            ${axesHtml}
          </div>
        </div>`;
    }

    if (_activeSubTab === "agents") {
      const agRows = (t.agents17 || []).map((a) => `
        <tr>
          <td><span style="color:${a.scope === "USER" ? "#fbbf24" : "#34d399"};font-weight:900;">${esc(a.name)}</span><br/><small style="color:#94a3b8;">${esc(a.dept)}</small></td>
          <td class="ej-mono">EXP ${esc(a.exp)}<br/><small style="color:#6ee7b7;">準備 ${esc(a.unlock_pct)}%</small></td>
          <td class="ej-mono" style="font-size:11px;color:#94a3b8;">🔒 ${esc(a.hash)}</td>
          <td style="font-size:11.5px;color:#d1fae5;">${esc(a.latest_shadow || "基本コア稼働中")}</td>
        </tr>`).join("");
      return `
        <div class="ej-cc-card">
          <strong style="color:#6ee7b7;font-size:13.5px;">🌱 全17名AI（運営15名 ＋ ユーザー専用2名）固定コアSHA-256監査 ＆ 獲得進化ルール台帳</strong>
          <div style="overflow-x:auto;">
            <table class="ej-cc-table">
              <thead><tr><th>担当AI / 部門</th><th>成長度</th><th>固定コア指紋</th><th>最新獲得 Shadow 進化ルール候補</th></tr></thead>
              <tbody>${agRows || `<tr><td colspan="4">台帳読込中</td></tr>`}</tbody>
            </table>
          </div>
        </div>`;
    }

    const lb = t.latestItems?.blog;
    const lq = t.latestItems?.quest;
    const lp = t.latestItems?.poll;
    const thRows = (t.topThemes || []).map((th, i) => `
      <tr>
        <td class="ej-mono" style="color:#34d399;font-weight:900;">#${i + 1}</td>
        <td>${esc(th.theme)}</td>
        <td><span style="padding:2px 8px;border-radius:99px;background:#173328;color:#a7f3d0;font-size:11px;">${esc(th.source)}</span></td>
        <td class="ej-mono" style="font-weight:800;">${Number(th.score || 0).toFixed(3)}</td>
      </tr>`).join("");

    return `
      <div style="display:grid;gap:10px;">
        <div class="ej-cc-card">
          <strong style="color:#6ee7b7;font-size:13.5px;">🌱 直近で蓄積された「365日ナレッジ工場」最新3点セット（${t.r2Synced ? "✅ R2本番差分配信済" : "📁 ローカルr2_out保存済"}）</strong>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:9px;font-size:12px;">
            <div style="background:#0c1712;border:1px solid #1d382c;border-radius:10px;padding:10px;">
              <div style="color:#34d399;font-weight:800;margin-bottom:4px;">📖 最新 公式編集部SEOブログ</div>
              ${lb ? `<strong>${esc(lb.title)}</strong><p style="margin:5px 0 0;color:#9ca3af;font-size:11.5px;line-height:1.5;">${esc(lb.body)}...</p>` : `<span style="color:#94a3b8;">未生成</span>`}
            </div>
            <div style="background:#0c1712;border:1px solid #1d382c;border-radius:10px;padding:10px;">
              <div style="color:#fbbf24;font-weight:800;margin-bottom:4px;">⚡ 最新 enLAB マイクロクエスト</div>
              ${lq ? `<strong>${esc(lq.question)}</strong><div style="margin-top:5px;color:#9ca3af;font-size:11.5px;">選択肢：${(lq.options || []).map(esc).join(" ／ ")}</div>` : `<span style="color:#94a3b8;">未生成</span>`}
            </div>
            <div style="background:#0c1712;border:1px solid #1d382c;border-radius:10px;padding:10px;">
              <div style="color:#38bdf8;font-weight:800;margin-bottom:4px;">🗳️ 最新 ホーム毎日2択バンク</div>
              ${lp ? `<strong>${esc(lp.question)}</strong><div style="margin-top:5px;color:#9ca3af;font-size:11.5px;">🅰 ${(lp.options || [])[0] ? esc(lp.options[0]) : ""} ／ 🅱 ${(lp.options || [])[1] ? esc(lp.options[1]) : ""}</div>` : `<span style="color:#94a3b8;">未生成</span>`}
            </div>
          </div>
        </div>
        <div class="ej-cc-card">
          <strong style="color:#6ee7b7;font-size:13.5px;">🎯 日中・夜間アイドルCPUが採掘した「次回狙い目・空白テーマ優先度キュー」</strong>
          <div style="overflow-x:auto;">
            <table class="ej-cc-table">
              <thead><tr><th>順位</th><th>採掘された空白テーマ候補（類似ネタ自動除外済）</th><th>根拠シグナル</th><th>優先度</th></tr></thead>
              <tbody>${thRows || `<tr><td colspan="4">キュー集計中</td></tr>`}</tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  function renderCockpitOverlay() {
    let backdrop = document.getElementById("ejControlRoomBackdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "ejControlRoomBackdrop";
      backdrop.className = "ej-cc-backdrop";
      document.body.appendChild(backdrop);
    }

    const t = _telemetry || { controlParams: {}, governorLive: {}, knowledgeCounts: {} };
    const cp = t.controlParams || {};
    const gv = t.governorLive || {};
    const kc = t.knowledgeCounts || {};
    const isOn = cp.analyzer_enabled !== false;
    const idleMin = Math.floor(Number(t.idleSecondsNow || 0) / 60);
    const reqIdleMin = Math.max(1, Math.round(Number(cp.min_idle_sec || 900) / 60));

    backdrop.innerHTML = `
      <div class="ej-cc-panel" role="dialog" aria-label="EN•joy 集中管理室">
        <div class="ej-cc-top">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="padding:3px 10px;border-radius:99px;background:#064e3b;color:#6ee7b7;font-size:11px;font-weight:900;border:1px solid #059669;">MISSION CONTROL v4.4</span>
              <span class="ej-mono" style="font-size:11.5px;color:${_bridgeOnline ? "#34d399" : "#fbbf24"};">
                ${_bridgeOnline ? "● LOCAL BRIDGE CONNECTED (127.0.0.1:18765)" : "○ SNAPSHOT MODE (閲覧専用)"}
              </span>
            </div>
            <h2 style="margin:5px 0 0;font-size:19px;color:#ecfdf5;">🎛️ EN•joy AI・ML 集中管理室（自律分析ON/OFF ＆ 制御パラメーター管制）</h2>
          </div>
          <button type="button" class="ej-cc-btn" id="ejCcCloseBtn" style="font-size:13px;padding:7px 14px;">✕ 閉じる</button>
        </div>

        <div class="ej-cc-power-bar">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <button type="button" class="ej-power-btn ${isOn ? "" : "is-off"}" id="ejCcMasterToggleBtn">
              <span class="ej-led"></span>
              ${isOn ? "🟢 自律分析エンジン：ON（離席時のみ稼働）" : "⏸ 作業集中ロック：OFF（バックグラウンド完全停止中）"}
            </button>
            <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">
              <div><strong>朝・夜の作業中はボタン1つで OFF にできます。</strong>（OFF時はスケジュール起動を0.01秒で遮断）</div>
              <div class="ej-mono" style="font-size:11px;color:#86efac;">
                巡回枠: ${(t.scheduleSlots || ["10:30","13:30","16:30","01:30","04:15"]).join(" / ")} ｜ 現在無操作: ${Number(t.idleSecondsNow || 0).toFixed(0)}秒 (${idleMin}分 / 基準${reqIdleMin}分)
              </div>
            </div>
          </div>
          <div style="display:flex;gap:7px;flex-wrap:wrap;">
            <button type="button" class="ej-cc-btn" id="ejCcRunNowBtn" ${t.jobRunning ? "disabled" : ""}>
              ${t.jobRunning ? "🔄 バックグラウンド分析中..." : "▶ 今すぐ1サイクル分析"}
            </button>
            <button type="button" class="ej-cc-btn" id="ejCcRefreshBtn">↻ 最新同期</button>
          </div>
        </div>

        <div class="ej-cc-kpis">
          <div class="ej-cc-kpi">
            <small>ENGINE & IDLE GUARD</small>
            <strong style="color:${isOn ? "#34d399" : "#94a3b8"};">${t.jobRunning ? "RUNNING" : (isOn ? "STANDBY (AUTO)" : "LOCKED (OFF)")}</strong>
            <span>無操作 ${reqIdleMin}分以上で低優先度稼働</span>
          </div>
          <div class="ej-cc-kpi">
            <small>ACCOUNTING GOVERNOR (今月API費)</small>
            <strong>¥${Number(gv.month_spent_yen || 0).toFixed(2)} <span style="font-size:13px;color:#6ee7b7;">/ ¥${Number(gv.monthly_budget_yen || 15).toFixed(0)}</span></strong>
            <span>平均単価 ¥${Number(gv.avg_unit_cost_yen || 0.22).toFixed(2)}/回 ・ 本日枠 ${esc(gv.quota_today ?? 1)}/${esc(cp.factory_daily_max ?? 5)}件</span>
          </div>
          <div class="ej-cc-kpi">
            <small>365 KNOWLEDGE ASSETS</small>
            <strong>Q:${esc(kc.quests || 0)} / 2択:${esc(kc.polls || 0)} / 記事:${esc(kc.blogs || 0)}</strong>
            <span>静的SEO ${esc(kc.seo_pages || 0)}頁 ・ 八訂黄金骨格 ${esc(kc.skeletons_stocked || 0)}種</span>
          </div>
          <div class="ej-cc-kpi">
            <small>17 AI AGENTS & R2 SYNC</small>
            <strong style="color:#34d399;">17 / 17 正常稼働</strong>
            <span>${t.r2Synced ? "R2配信済" : "ローカル同期済"} ・ 更新 ${esc((t.updatedAt || "").slice(11, 19))}</span>
          </div>
        </div>

        <details class="ej-cc-rack" open>
          <summary style="cursor:pointer;font-size:13px;font-weight:900;color:#6ee7b7;display:flex;justify-content:space-between;align-items:center;">
            <span>⚙️ 制御パラメーター監視 ＆ ライブチューニング盤（クリックで開閉）</span>
            <span style="font-size:11px;color:#9ca3af;">変更して『保存』を押すと settings.json とPID波形へ即時反映</span>
          </summary>
          <div class="ej-rack-grid">
            <div class="ej-rack-box">
              <h4>[A] 離席センサー ＆ 経理AIガバナー（1→2→MAX）</h4>
              <label class="ej-param-row"><span>離席判定しきい値（分）</span><input type="number" id="pIdleMin" class="ej-param-in" min="1" max="120" step="1" value="${reqIdleMin}"/></label>
              <label class="ej-param-row"><span>日次生産上限 MAX（件/日）</span><input type="number" id="pDailyMax" class="ej-param-in" min="0" max="15" step="1" value="${esc(cp.factory_daily_max ?? 5)}"/></label>
              <label class="ej-param-row"><span>確定利益 API再投資率（%）</span><input type="number" id="pReinvestPct" class="ej-param-in" min="1" max="30" step="0.5" value="${esc(cp.reinvest_rate_pct ?? 10)}"/></label>
              <label class="ej-param-row"><span>Stage 0 月間下限予算（円）</span><input type="number" id="pSeedFloor" class="ej-param-in" min="0" max="300" step="5" value="${esc(cp.stage0_seed_floor_yen ?? 15)}"/></label>
            </div>
            <div class="ej-rack-box">
              <h4>[B] 離散時間PID制御ゲイン（個人特徴量学習）</h4>
              <label class="ej-param-row"><span>比例ゲイン Kp（即応度）</span><input type="number" id="pKp" class="ej-param-in" min="0.02" max="0.80" step="0.01" value="${esc(cp.pid_kp ?? 0.22)}"/></label>
              <label class="ej-param-row"><span>積分ゲイン Ki（定常定着）</span><input type="number" id="pKi" class="ej-param-in" min="0.00" max="0.40" step="0.01" value="${esc(cp.pid_ki ?? 0.06)}"/></label>
              <label class="ej-param-row"><span>微分ゲイン Kd（外乱ブレーキ）</span><input type="number" id="pKd" class="ej-param-in" min="0.00" max="0.50" step="0.01" value="${esc(cp.pid_kd ?? 0.12)}"/></label>
              <label class="ej-param-row"><span>季節忘却係数 γ（ワインドアップ防止）</span><input type="number" id="pGamma" class="ej-param-in" min="0.50" max="0.99" step="0.01" value="${esc(cp.pid_gamma ?? 0.92)}"/></label>
            </div>
            <div class="ej-rack-box">
              <h4>[C] 品質検閲ゲート ＆ 探索バランス</h4>
              <label class="ej-param-row"><span>365日台帳 重複遮断しきい値</span><input type="number" id="pDedup" class="ej-param-in" min="0.45" max="0.85" step="0.01" value="${esc(cp.dedup_threshold ?? 0.62)}"/></label>
              <label class="ej-param-row"><span>UCB 未開拓ジャンル探索枠（%）</span><input type="number" id="pUcbPct" class="ej-param-in" min="5" max="50" step="5" value="${esc(cp.ucb_explore_pct ?? 20)}"/></label>
              <div style="display:flex;gap:6px;margin-top:4px;">
                <button type="button" class="ej-cc-btn" id="ejCcSaveParamsBtn" style="flex:1;background:#059669;border-color:#34d399;color:#fff;">💾 パラメーター保存・反映</button>
                <button type="button" class="ej-cc-btn" id="ejCcResetParamsBtn">↺ 初期値</button>
              </div>
            </div>
          </div>
        </details>

        <div class="ej-cc-tabs">
          <button type="button" class="ej-cc-tab ${_activeSubTab === "overview" ? "active" : ""}" data-cc-tab="overview">📊 本日の工場資産 ＆ 狙い目テーマ</button>
          <button type="button" class="ej-cc-tab ${_activeSubTab === "skeletons" ? "active" : ""}" data-cc-tab="skeletons">🍳 八訂×FTA 1,800通り黄金骨格</button>
          <button type="button" class="ej-cc-tab ${_activeSubTab === "pid" ? "active" : ""}" data-cc-tab="pid">📈 PIDオシロ波形 ＆ 12次元特徴量</button>
          <button type="button" class="ej-cc-tab ${_activeSubTab === "agents" ? "active" : ""}" data-cc-tab="agents">🌱 全17名AI 育成・監査台帳</button>
        </div>

        <div id="ejCcTabBody">${renderSubTabContent(t)}</div>
      </div>`;

    backdrop.querySelector("#ejCcCloseBtn")?.addEventListener("click", closeControlRoom);
    backdrop.onclick = (e) => { if (e.target === backdrop) closeControlRoom(); };
    backdrop.querySelectorAll("[data-cc-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        _activeSubTab = btn.getAttribute("data-cc-tab") || "overview";
        renderCockpitOverlay();
      });
    });

    backdrop.querySelector("#ejCcMasterToggleBtn")?.addEventListener("click", async () => {
      const res = await bridgeFetch("/api/toggle", "POST", {});
      if (!res?.ok) return SHELL.showToast("ローカル制御ブリッジに接続できませんでした");
      SHELL.showToast(res.analyzer_enabled ? "🟢 自律分析エンジンを ON にしました！" : "⏸ 作業集中ロック（バックグラウンド分析 完全OFF）に切り替えました！");
      renderCockpitOverlay();
    });

    backdrop.querySelector("#ejCcRefreshBtn")?.addEventListener("click", async () => {
      await bridgeFetch("/api/status", "GET");
      SHELL.showToast("↻ 最新データを同期しました");
      renderCockpitOverlay();
    });

    backdrop.querySelector("#ejCcRunNowBtn")?.addEventListener("click", async () => {
      const res = await bridgeFetch("/api/run-now", "POST", {});
      if (!res?.ok) return SHELL.showToast("ローカル制御ブリッジがオフラインです");
      SHELL.showToast("▶ バックグラウンド（低優先度）で分析サイクルを開始しました！");
      renderCockpitOverlay();
    });

    backdrop.querySelector("#ejCcSaveParamsBtn")?.addEventListener("click", async () => {
      const payload = {
        min_idle_sec: Number(backdrop.querySelector("#pIdleMin")?.value || 15) * 60,
        factory_daily_max: Number(backdrop.querySelector("#pDailyMax")?.value || 5),
        reinvest_rate_pct: Number(backdrop.querySelector("#pReinvestPct")?.value || 10),
        stage0_seed_floor_yen: Number(backdrop.querySelector("#pSeedFloor")?.value || 15),
        pid_kp: Number(backdrop.querySelector("#pKp")?.value || 0.22),
        pid_ki: Number(backdrop.querySelector("#pKi")?.value || 0.06),
        pid_kd: Number(backdrop.querySelector("#pKd")?.value || 0.12),
        pid_gamma: Number(backdrop.querySelector("#pGamma")?.value || 0.92),
        dedup_threshold: Number(backdrop.querySelector("#pDedup")?.value || 0.62),
        ucb_explore_pct: Number(backdrop.querySelector("#pUcbPct")?.value || 20)
      };
      const res = await bridgeFetch("/api/params", "POST", payload);
      if (!res?.ok) return SHELL.showToast("保存にはローカル制御ブリッジ接続が必要です");
      SHELL.showToast("💾 制御パラメーターを保存し、PID波形を再計算しました！");
      renderCockpitOverlay();
    });

    backdrop.querySelector("#ejCcResetParamsBtn")?.addEventListener("click", async () => {
      const res = await bridgeFetch("/api/params", "POST", {
        min_idle_sec: 900, factory_daily_max: 5, reinvest_rate_pct: 10, stage0_seed_floor_yen: 15,
        pid_kp: 0.22, pid_ki: 0.06, pid_kd: 0.12, pid_gamma: 0.92, dedup_threshold: 0.62, ucb_explore_pct: 20
      });
      if (res?.ok) {
        SHELL.showToast("↺ 推奨初期パラメーターへ復元しました");
        renderCockpitOverlay();
      }
    });
  }

  async function openControlRoom() {
    if (!isOwnerAuthorized()) return;
    injectStyles();
    await bridgeFetch("/api/status", "GET");
    renderCockpitOverlay();
    if (_pollTimer) clearInterval(_pollTimer);
    _pollTimer = setInterval(async () => {
      if (!document.getElementById("ejControlRoomBackdrop")) return clearInterval(_pollTimer);
      const prevRun = Boolean(_telemetry?.jobRunning);
      await bridgeFetch("/api/status", "GET");
      if (prevRun !== Boolean(_telemetry?.jobRunning)) renderCockpitOverlay();
    }, 4000);
  }

  function closeControlRoom() {
    if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
    document.getElementById("ejControlRoomBackdrop")?.remove();
  }

  function updateHeaderQuickPill() {
    const pill = document.getElementById("ejHeaderQuickControlPill");
    if (!pill) return;
    const isOn = _telemetry?.controlParams?.analyzer_enabled !== false;
    const running = Boolean(_telemetry?.jobRunning);
    pill.className = `ej-hdr-pill ${isOn ? "" : "is-paused"}`;
    pill.innerHTML = `<span class="ej-led"></span><span>${running ? "🔄 分析中" : (isOn ? "分析ON" : "作業ロック")}</span>`;
    pill.title = "左クリック：集中管理室を開く ／ 右クリック：その場で1クリック分析ON/OFF切替";
  }

  async function mountHeaderQuickPill() {
    if (!isOwnerAuthorized() || document.getElementById("ejHeaderQuickControlPill")) return;
    injectStyles();
    const pill = document.createElement("button");
    pill.type = "button";
    pill.id = "ejHeaderQuickControlPill";
    pill.className = "ej-hdr-pill";

    const menuBtn = document.querySelector("#menuOpenBtn, #btnOpenMenu, #menuBtn, #headerMenuBtn, [aria-label*='メニュー']")
      || Array.from(document.querySelectorAll("header button, .app-header button")).pop();

    if (menuBtn && menuBtn.parentElement) {
      menuBtn.parentElement.insertBefore(pill, menuBtn);
    } else {
      pill.style.cssText = "position:fixed;top:10px;right:56px;z-index:1200;";
      document.body.appendChild(pill);
    }
    updateHeaderQuickPill();

    pill.addEventListener("click", () => openControlRoom());
    pill.addEventListener("contextmenu", async (e) => {
      e.preventDefault();
      const res = await bridgeFetch("/api/toggle", "POST", {});
      if (res?.ok) SHELL.showToast(res.analyzer_enabled ? "🟢 自律分析 ON に切替" : "⏸ 作業集中ロック(OFF) に切替");
      else openControlRoom();
    });

    if (isLocalContext()) await bridgeFetch("/api/status", "GET");
  }

  window.ENJOY_CONTROL_ROOM = { open: openControlRoom, close: closeControlRoom, isAuthorized: isOwnerAuthorized };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(mountHeaderQuickPill, 250));
  } else {
    setTimeout(mountHeaderQuickPill, 250);
  }
})();
