/* =========================================================
   EN•joy Home Main (js/base_home_main.js)
   ・上段：光沢3面名刺カード
     1:マイ名刺 / 2:自己紹介＆好きな写真5枠 / 3:MY EN-CHAN NEST（カード内お散歩＋巣モーダル）
   ・下段：4つの下線タブ
     自分の動き / 相手の動き / ダッシュボード（2択＆スタンプ → 2列×3行マイデータ → 開発者マイラボ進捗） / 下書き
   ・全データ操作は window.ENJOY_STORE 経由のみ（デモデータ0行）
   ========================================================= */

(function () {
  "use strict";

  const SEC = window.ENJOY_SECURITY;
  const STORE = window.ENJOY_STORE;
  const SHELL = window.ENJOY_SHELL;

  if (!SEC || !STORE || !SHELL) return;

  let heroSlide = 0;
  let activeSubTab = "my";       // 'my' | 'other' | 'dash' | 'draft'
  let activityFilter = "all";    // 'all' | 'tweet' | 'enlab' | 'recipe' | 'marche'

  function getEnchan() {
    return window.ENJOY_ENCHAN || null;
  }

  function safeImgSrc(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^data:image\/(webp|png|jpeg|svg\+xml);/i.test(raw)) return raw;
    return SEC.sanitizeUrl(raw);
  }

  // カード内左端に置く「あたたかい小枝の巣」SVG
  function buildTinyNestSpotSvg() {
    return `
      <svg width="54" height="16" viewBox="0 0 60 18" aria-hidden="true">
        <path d="M5 7 Q30 17 55 7" fill="none" stroke="#8C5835" stroke-width="4" stroke-linecap="round"/>
        <path d="M11 10 Q30 18 49 10" fill="none" stroke="#6E4125" stroke-width="3" stroke-linecap="round"/>
        <path d="M17 12 Q30 16 43 12" fill="none" stroke="#B67A50" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `;
  }

  // ---------------------------------------------------------
  // 1. 上段：光沢3面マイ名刺カード
  // ---------------------------------------------------------
  function buildHeroCard(hero) {
    const avatarSrc = safeImgSrc(hero.avatarUrl);
    const initial = SEC.escapeHtml((hero.displayName || "E").slice(0, 1));
    const favs = Array.isArray(hero.favPhotos) ? hero.favPhotos.slice(0, 5) : [];

    const favSlotsHtml = Array.from({ length: 5 }, (_, idx) => {
      const p = favs[idx];
      if (p) {
        const src = safeImgSrc(p.url);
        return `
          <button type="button" class="hero-fav-slot" data-fav-view="${SEC.escapeHtml(p.id)}" aria-label="${SEC.escapeHtml(p.caption || "好きな写真を見る")}">
            ${src ? `<img src="${SEC.escapeHtml(src)}" alt="${SEC.escapeHtml(p.caption || "好きな写真")}" loading="lazy" />` : "📷"}
          </button>
        `;
      }
      return `
        <button type="button" class="hero-fav-slot is-empty" data-fav-add="1" aria-label="好きな写真を追加">＋</button>
      `;
    }).join("");

    const en = hero.enchan || {
      name: "マイ・エンちゃん",
      bondLv: 1,
      bondExpPct: 0,
      affectionRank: 1,
      affectionPct: 0,
      walksDone: 0,
      walksMax: 3,
      sleeping: false,
      accessory: "none",
      moodText: "巣でのんびり中"
    };

    const enMod = getEnchan();
    const initialWalkerSvg = enMod
      ? enMod.buildEnchanSvg({
          size: 52,
          sleeping: en.sleeping,
          withNest: false,
          accessory: en.accessory || "none"
        })
      : "";

    return `
      <section class="home-hero-card" id="homeHeroCard" aria-label="マイ名刺カード">
        <div class="home-hero-watermark">EN•joy</div>

        <div class="home-hero-track" id="homeHeroTrack" style="transform:translateX(-${heroSlide * 100}%);">
          <!-- 1枚目：マイ名刺 -->
          <div class="home-hero-slide">
            <div class="hero-top-row">
              <div class="hero-profile-left">
                <div class="hero-avatar">
                  ${avatarSrc ? `<img src="${SEC.escapeHtml(avatarSrc)}" alt="アイコン" />` : initial}
                </div>
                <div style="min-width:0;">
                  <div class="hero-diag">▲ ${SEC.escapeHtml(hero.diagType || "未設定")}${(() => { const cs = (typeof hero === "object" && hero && hero.craftStatus) || (STORE.getCraftStatusSnapshot ? STORE.getCraftStatusSnapshot() : null); return cs ? `<span class="hero-rank-chip is-${SEC.escapeHtml(cs.tierKey)}">◆ ${SEC.escapeHtml(cs.tierName)}</span>` : ""; })()}</div>
                  <div class="hero-name">${SEC.escapeHtml(hero.displayName)}（${SEC.escapeHtml(hero.roleLabel)}）</div>
                  <div class="hero-area">${SEC.escapeHtml(hero.publicArea)}</div>
                </div>
              </div>
              <button type="button" class="hero-glass-btn" id="heroOpenMenuBtn">設定</button>
            </div>

            <div class="hero-stats-grid">
              <div class="hero-stat-box">
                <strong>${Number(hero.stats?.connections || 0)}</strong>
                <span>繋がり</span>
              </div>
              <div class="hero-stat-box">
                <strong>${Number(hero.stats?.cheers || 0)}</strong>
                <span>応援</span>
              </div>
              <div class="hero-stat-box">
                <strong>${Number(hero.stats?.activeLabs || 0)}</strong>
                <span>進行ラボ</span>
              </div>
            </div>
          </div>

          <!-- 2枚目：自己紹介文 ＋ 自分の好きな写真（最大5枚） -->
          <div class="home-hero-slide">
            <div class="hero-top-row">
              <div style="min-width:0;">
                <div class="hero-diag">MY GALLERY &amp; BIO</div>
                <p class="hero-bio-text">${SEC.escapeHtml(hero.bio || "自己紹介文を追加すると、仲間づくりや開発ラボで人柄が伝わりやすくなります。")}</p>
              </div>
              <button type="button" class="hero-glass-btn" id="heroEditBioBtn">編集</button>
            </div>

            <div class="hero-fav-grid">
              ${favSlotsHtml}
            </div>
          </div>

          <!-- 3枚目：MY EN-CHAN NEST（カード内トコトコお散歩＋巣を開く） -->
          <div class="home-hero-slide">
            <div class="hero-top-row" style="align-items:center;">
              <div style="min-width:0;">
                <div class="hero-diag">MY EN-CHAN NEST</div>
                <div class="hero-name">${SEC.escapeHtml(en.name || "マイ・エンちゃん")} <span style="font-size:12.5px;opacity:.9;">ご縁Lv.${Number(en.bondLv || 1)}</span></div>
              </div>
              <button type="button" class="hero-white-pill-btn" id="heroOpenNestBtn">巣を開く →</button>
            </div>

            <!-- エンちゃんが動き回るステージ -->
            <div class="hero-enchan-stage" id="heroEnchanStage" aria-label="エンちゃんのお散歩ステージ">
              <div class="hero-enchan-bubble" data-enchan-bubble="1"></div>
              <div class="hero-enchan-ground"></div>
              <div class="hero-enchan-nest-spot">${buildTinyNestSpotSvg()}</div>
              <button type="button" class="hero-enchan-walker" data-enchan-walker="1" aria-label="エンちゃんをなでる">
                ${initialWalkerSvg}
              </button>
            </div>

            <div class="hero-nest-status-line">
              <span>ご縁経験値 ${Number(en.bondExpPct || 0)}% ・ なつき度 ${Number(en.affectionPct || 0)}%</span>
              <span>お散歩 ${Number(en.walksDone || 0)}/${Number(en.walksMax || 3)}</span>
            </div>
          </div>
        </div>

        <div class="home-hero-dots" role="tablist" aria-label="名刺カード切替">
          ${[0, 1, 2]
            .map(
              (idx) => `
              <button type="button" class="home-hero-dot ${heroSlide === idx ? "active" : ""}" data-hero-dot="${idx}" aria-label="${idx + 1}枚目のカードへ"></button>
            `
            )
            .join("")}
        </div>
      </section>
    `;
  }

  // ---------------------------------------------------------
  // 2. 下段：4つの下線タブバー
  // ---------------------------------------------------------
  function buildSubTabs(data) {
    const unreadOther = (data.otherActivities || []).filter((a) => a && a.unread).length;
    const draftCount = (data.drafts || []).length;

    const tabs = [
      { id: "my",    label: "自分の動き",    cnt: 0 },
      { id: "other", label: "相手の動き",    cnt: unreadOther },
      { id: "dash",  label: "ダッシュボード", cnt: 0 },
      { id: "draft", label: "下書き",        cnt: draftCount }
    ];

    return `
      <div class="home-subtabs" role="tablist" aria-label="ホーム詳細タブ">
        ${tabs
          .map(
            (t) => `
            <button type="button" role="tab" class="home-subtab ${activeSubTab === t.id ? "active" : ""}" data-home-subtab="${t.id}" aria-selected="${activeSubTab === t.id ? "true" : "false"}">
              <span>${t.label}</span>
              ${t.cnt > 0 ? `<span class="home-subtab-cnt">${t.cnt}</span>` : ""}
            </button>
          `
          )
          .join("")}
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 3. タブ①：自分の動き
  // ---------------------------------------------------------
  function buildPaneMy(list) {
    const chips = [
      { id: "all",    label: "すべて" },
      { id: "tweet",  label: "つぶやき" },
      { id: "enlab",  label: "enLAB" },
      { id: "recipe", label: "レシピ・献立" },
      { id: "marche", label: "マルシェ" }
    ];

    const filtered = (list || []).filter((it) => activityFilter === "all" || it.kind === activityFilter);

    return `
      <div class="home-pane">
        <div class="home-chip-row">
          ${chips
            .map(
              (c) => `
              <button type="button" class="home-chip ${activityFilter === c.id ? "active" : ""}" data-act-filter="${c.id}">
                ${c.label}
              </button>
            `
            )
            .join("")}
        </div>

        ${
          filtered.length
            ? filtered
                .map(
                  (it) => `
                  <article class="home-feed-card">
                    <div class="home-feed-head">
                      <span class="home-kind-pill">${SEC.escapeHtml(it.kindLabel || "記録")}</span>
                      <span class="muted-text">${SEC.escapeHtml(it.time || "")}</span>
                    </div>
                    ${it.title ? `<h3 class="home-feed-title">${SEC.escapeHtml(it.title)}</h3>` : ""}
                    ${it.body ? `<p class="home-feed-body">${SEC.escapeHtml(it.body)}</p>` : ""}
                    <div class="home-feed-foot">
                      <span class="muted-text">いいね ${Number(it.likes || 0)} 返信 ${Number(it.comments || 0)}</span>
                      <button type="button" class="btn btn-soft btn-sm" data-home-go="${SEC.escapeHtml(it.targetTab || "community")}">開く</button>
                    </div>
                  </article>
                `
                )
                .join("")
            : `
              <div class="home-empty-card">
                <p style="margin:0;font-weight:800;">まだ自分の動きがありません</p>
                <p class="muted-text" style="margin:0;">つぶやき・レシピ投稿・enLABの記録がすべてここに時系列で集まります。</p>
                <button type="button" class="btn btn-primary btn-sm" data-open-new-draft="1">新規メモ</button>
              </div>
            `
        }
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 4. タブ②：相手の動き
  // ---------------------------------------------------------
  function buildPaneOther(list) {
    if (!list || !list.length) {
      return `
        <div class="home-pane">
          <div class="home-empty-card">
            <p style="margin:0;font-weight:800;">相手からの新しい動きはありません</p>
            <p class="muted-text" style="margin:0;">投稿への応援・コメント・参加中enLABの更新が届くとここに並びます。</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="home-pane">
        ${list
          .map(
            (it) => `
            <article class="home-feed-card ${it.unread ? "is-unread" : ""}">
              <div class="home-feed-head">
                <span class="home-kind-pill">${SEC.escapeHtml(it.kindLabel || "反応")}</span>
                <span class="muted-text">${SEC.escapeHtml(it.time || "")}</span>
              </div>
              ${it.actor ? `<h3 class="home-feed-title">${SEC.escapeHtml(it.actor)}</h3>` : ""}
              <p class="home-feed-body">${SEC.escapeHtml(it.text || "")}</p>
              <div class="home-feed-foot">
                <span class="muted-text">${it.unread ? "未読" : "確認済"}</span>
                <button type="button" class="btn btn-soft btn-sm" data-other-open="${SEC.escapeHtml(it.id)}" data-other-tab="${SEC.escapeHtml(it.targetTab || "community")}">見にいく</button>
              </div>
            </article>
          `
          )
          .join("")}
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 5. タブ③：ダッシュボード
  //    ①今日の2択＆スタンプ → ②2列×3行マイデータ（タップで詳細）→ ③マイラボ進捗（開発者のみ）
  // ---------------------------------------------------------
  function buildPaneDash(data) {
    const d = data.dashboard || {};
    const eventData = data.event || {};
    const en = data.hero?.enchan || {};
    const poll = eventData.poll || null;
    const stamp = eventData.stamp || { current: 0, goal: 7, totalCount: 0, stampedToday: false, rewards: [] };

    // ① 今日の2択 ＆ スタンプ
    let pollHtml = "";
    if (!poll) {
      pollHtml = `<p class="muted-text" style="margin:0;">本日の2択アンケートは準備中です。届き次第ここに表示されます。</p>`;
    } else if (!poll.myChoice) {
      pollHtml = `
        <p style="margin:0;font-weight:900;">${SEC.escapeHtml(poll.question)}</p>
        <div class="dash-poll-options">
          ${poll.options
            .map(
              (opt) => `
              <button type="button" class="dash-poll-btn" data-vote-poll="${SEC.escapeHtml(poll.id)}" data-vote-key="${SEC.escapeHtml(opt.key)}">
                ${SEC.escapeHtml(opt.label)}
              </button>
            `
            )
            .join("")}
        </div>
      `;
    } else {
      const total = poll.options.reduce((s, o) => s + Number(o.count || 0), 0) || 1;
      pollHtml = `
        <p style="margin:0;font-weight:900;">${SEC.escapeHtml(poll.question)}</p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${poll.options
            .map((opt) => {
              const pct = Math.round((Number(opt.count || 0) / total) * 100);
              const picked = poll.myChoice === opt.key;
              return `
                <div class="dash-bar-row ${picked ? "is-picked" : ""}">
                  <div class="dash-bar-top">
                    <span>${picked ? "✓ " : ""}${SEC.escapeHtml(opt.label)}</span>
                    <span>${pct}%（${Number(opt.count || 0)}票）</span>
                  </div>
                  <div class="dash-bar-track"><div class="dash-bar-fill" style="width:${pct}%"></div></div>
                </div>
              `;
            })
            .join("")}
        </div>
      `;
    }

    const goal = Math.max(1, Number(stamp.goal || 7));
    const cur = Math.max(0, Math.min(goal, Number(stamp.current || 0)));
    const stampCells = Array.from({ length: goal }, (_, i) => {
      const filled = i < cur;
      return `<div class="dash-stamp-cell ${filled ? "is-filled" : ""}">${filled ? "✓" : i + 1}</div>`;
    }).join("");

    // ② 2列×3行マイデータ（6タイル）
    const wave = Array.isArray(d.weeklyWave) ? d.weeklyWave : [];
    const waveTotal = wave.reduce((sum, w) => sum + Number(w.count || 0), 0);
    const wavePct = Math.min(100, Math.round((waveTotal / 20) * 100));
    const pollPct = Math.min(100, Math.round((cur / goal) * 100));
    const postPct = Math.min(100, Number(d.totalPostsCount || 0) * 15);
    const cheerPct = Math.min(100, Number(d.totalCheersReceived || 0) * 2);
    const affPct = Math.min(100, Number(d.aff50Clicks || 0) * 3);
    const bondPct = Math.min(100, Number(en.bondExpPct || 0));

    // ③ マイラボ進捗（つくり手・開発者モードのみ表示）
    let labSectionHtml = "";
    if (d.isMakerMode) {
      const labs = Array.isArray(d.labProgress) ? d.labProgress : [];
      labSectionHtml = `
        <div class="dash-section-head">
          <strong>マイラボ進捗（開発者専用）</strong>
          <span class="muted-text" style="font-size:11.5px;">進行中 ${labs.length}件</span>
        </div>
        ${
          labs.length
            ? `
              <div class="dash-lab-list">
                ${labs
                  .map(
                    (lab) => `
                    <button type="button" class="dash-lab-card" data-home-go="enlab">
                      <div class="dash-lab-head">
                        <span class="dash-tile-pill">${SEC.escapeHtml(lab.stepLabel || "進行中")}</span>
                        <strong style="font-size:13px;color:var(--accent);">完成度 ${Number(lab.progressPct || 0)}%</strong>
                      </div>
                      <div class="dash-lab-title">${SEC.escapeHtml(lab.title)}</div>
                      <div class="dash-tile-bar"><i style="width:${Math.min(100, Number(lab.progressPct || 0))}%"></i></div>
                      <span class="dash-tile-sub">次の一歩：${SEC.escapeHtml(lab.nextAction || "開発室を開く")}</span>
                    </button>
                  `
                  )
                  .join("")}
              </div>
            `
            : `
              <div class="home-empty-card" style="padding:16px;">
                <p style="margin:0;font-weight:800;">進行中の開発プロジェクトはありません</p>
                <p class="muted-text" style="margin:0;">enLAB で企画をはじめると、ここに進捗バーとたまごが連動します。</p>
                <button type="button" class="btn btn-soft btn-sm" data-home-go="enlab">enLAB を開く</button>
              </div>
            `
        }
      `;
    }

    return `
      <div class="home-pane">
        <!-- ① 今日の2択 ＆ 7連スタンプ -->
        <article class="home-feed-card">
          <div class="home-feed-head">
            <span class="home-kind-pill">今日の2択 ＆ スタンプ</span>
            <span class="muted-text">${stamp.stampedToday ? "本日参加済" : "1タップでスタンプ"}</span>
          </div>
          ${pollHtml}
          <div style="display:flex;flex-direction:column;gap:7px;padding-top:6px;border-top:1px dashed var(--line);">
            <div class="home-feed-head">
              <strong style="font-size:13px;">参加スタンプ（あと ${Math.max(0, goal - cur)} 回で特典）</strong>
              <span class="muted-text">${cur} / ${goal}</span>
            </div>
            <div class="dash-stamp-dots">${stampCells}</div>
            <div class="home-feed-foot" style="border-top:none;padding-top:2px;">
              <span class="muted-text">獲得済み特典：${(stamp.rewards || []).length}件</span>
              <button type="button" class="btn btn-soft btn-sm" id="homeOpenRewardsBtn">特典を確認する</button>
            </div>
          </div>
        </article>

        <!-- ①-B CRAFT STATUS (Plan A×B×C + 伸びる2層6軸SVGレーダー) -->
        ${(() => {
          const cs = (typeof d === "object" && d && d.craftStatus) || (STORE.getCraftStatusSnapshot ? STORE.getCraftStatusSnapshot() : null);
          if (!cs) return "";
          const S = (n, sz = 15) => window.ENJOY_SVG ? window.ENJOY_SVG.icon(n, sz) : "";
          const cx = 115, cy = 100, R = 62;
          const pt = (pct, idx, rad = R) => {
            const a = (-90 + idx * 60) * Math.PI / 180;
            const r = rad * (Math.max(8, Math.min(100, pct)) / 100);
            return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
          };
          const ringPts = (lv) => [0, 1, 2, 3, 4, 5].map((i) => pt(lv, i)).join(" ");
          const prevPoly = cs.axes.map((ax, i) => pt(ax.prev, i)).join(" ");
          const curPoly = cs.axes.map((ax, i) => pt(ax.val, i)).join(" ");
          const axisLines = [0, 1, 2, 3, 4, 5].map((i) => {
            const [x, y] = pt(100, i).split(",");
            return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#DDD6CA" stroke-width="1" />`;
          }).join("");
          const dotsAndLabels = cs.axes.map((ax, i) => {
            const pair = pt(ax.val, i).split(",");
            const a = (-90 + i * 60) * Math.PI / 180;
            const lx = (cx + (R + 22) * Math.cos(a)).toFixed(1);
            const ly = (cy + (R + 20) * Math.sin(a) + 3.5).toFixed(1);
            const anchor = (i === 0 || i === 3) ? "middle" : (i < 3 ? "start" : "end");
            return `
              <circle cx="${pair[0]}" cy="${pair[1]}" r="3.4" fill="#C85A17" stroke="#FFFFFF" stroke-width="1.3" />
              <text x="${lx}" y="${ly}" text-anchor="${anchor}" font-size="10.5" font-weight="900" fill="#27272A">${SEC.escapeHtml(ax.label)}</text>
            `;
          }).join("");

          const sw = cs.sparkWave || [1000, 1050, 1100, 1150, 1200];
          const minW = Math.min(...sw) - 10, maxW = Math.max(...sw) + 10;
          const sparkPts = sw.map((v, idx) => {
            const sx = (4 + idx * 15).toFixed(1);
            const sy = (22 - ((v - minW) / Math.max(1, maxW - minW)) * 16).toFixed(1);
            return `${sx},${sy}`;
          }).join(" ");
          const litCount = cs.crests.filter((c) => c.lit).length;

          return `
            <article class="craft-console-card" data-home-craft-tier="${SEC.escapeHtml(cs.tierKey)}">
              <div class="craft-console-head">
                <div class="craft-rate-block">
                  <div>
                    <div class="craft-kicker">CRAFT RATE</div>
                    <div style="display:flex;align-items:baseline;gap:7px;margin-top:2px;">
                      <span class="craft-rate-num">${cs.rate.toLocaleString()}</span>
                      <span class="craft-delta-pill">+${cs.delta}</span>
                      <svg width="68" height="24" viewBox="0 0 68 24" aria-hidden="true">
                        <polyline points="${sparkPts}" fill="none" stroke="#C85A17" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div style="text-align:right;display:grid;gap:4px;">
                  <span class="craft-tier-badge ${cs.tierKey === "master" ? "is-master" : ""}">${SEC.escapeHtml(cs.tierCode)} · ${SEC.escapeHtml(cs.tierName)}</span>
                  <span class="craft-kicker">CREST ${litCount}/8 · NEXT ${cs.nextPct}%</span>
                </div>
              </div>

              <div class="craft-radar-stage">
                <svg class="craft-radar-svg" viewBox="0 0 230 200" role="img" aria-label="6軸成長レーダー">
                  <polygon points="${ringPts(100)}" fill="#FAF9F6" stroke="#D6CFC2" stroke-width="1.1" />
                  <polygon points="${ringPts(66)}" fill="none" stroke="#E5DFD3" stroke-width="1" />
                  <polygon points="${ringPts(33)}" fill="none" stroke="#ECE7DD" stroke-width="1" />
                  ${axisLines}
                  <polygon points="${prevPoly}" fill="rgba(148, 163, 184, 0.12)" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3" />
                  <polygon points="${curPoly}" fill="rgba(61, 82, 69, 0.22)" stroke="#2F4F3E" stroke-width="2.2" stroke-linejoin="round" />
                  ${dotsAndLabels}
                </svg>

                <div class="craft-axis-bars">
                  ${cs.axes.map((ax) => `
                    <div class="craft-axis-item">
                      <div class="craft-axis-meta">
                        <span>${SEC.escapeHtml(ax.label)}</span>
                        <span>${ax.val}</span>
                      </div>
                      <div class="craft-axis-track"><div class="craft-axis-fill" style="width:${ax.val}%;"></div></div>
                    </div>
                  `).join("")}
                </div>
              </div>

              <div class="craft-crest-grid">
                ${cs.crests.map((cr) => `
                  <button type="button" class="craft-crest-btn ${cr.lit ? "is-lit" : ""}" data-crest-go="${SEC.escapeHtml(cr.id)}">
                    ${S(cr.icon, 16)}
                    <span>${SEC.escapeHtml(cr.label)}</span>
                  </button>
                `).join("")}
              </div>
            </article>
          `;
        })()}

        <!-- ①-C 一等地ブースト注目商品（SVG・簡潔表示） -->
        ${((typeof d === "object" && d && Array.isArray(d.primeSpotlight) ? d.primeSpotlight : [])).length ? `
          <article class="home-feed-card" style="border:1.5px solid #C85A17;background:#FFFDF9;">
            <div class="home-feed-head">
              <strong style="font-size:13px;color:#7C2D12;display:inline-flex;align-items:center;gap:5px;">
                ${window.ENJOY_SVG ? window.ENJOY_SVG.icon("award", 15) : ""} 注目ラボ
              </strong>
              <button type="button" class="btn btn-soft btn-sm" data-home-go="marche" style="min-height:26px;padding:2px 9px;font-size:11px;">一覧</button>
            </div>
            ${((typeof d === "object" && d && Array.isArray(d.primeSpotlight) ? d.primeSpotlight : [])).slice(0, 2).map((p) => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:#FFFFFF;border:1px solid #E5D2C0;">
                <div style="min-width:0;flex:1;">
                  <span class="pill pill-wood" style="font-size:10px;">R&amp;D ${Number(p.rdScore || 78)}</span>
                  <strong style="font-size:13px;display:block;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${SEC.escapeHtml(p.title)}</strong>
                </div>
                <button type="button" class="btn ${p.isWanted ? "btn-soft" : "btn-primary"} btn-sm" style="min-height:30px;padding:4px 10px;font-size:11.5px;display:inline-flex;align-items:center;gap:4px;" data-home-want="${SEC.escapeHtml(p.id)}">
                  ${window.ENJOY_SVG ? window.ENJOY_SVG.icon("bell", 13) : ""} ${p.wantCount}
                </button>
              </div>
            `).join("")}
          </article>
        ` : ""}

        <!-- ② マイデータ 2列×3行（タップで詳細ポップアップ） -->
        <div class="dash-section-head">
          <strong>マイデータ（タップで詳細）</strong>
          <span class="muted-text" style="font-size:11.5px;">全6項目</span>
        </div>

        <div class="dash-tile-grid">
          <button type="button" class="dash-tile" data-dash-detail="wave">
            <div class="dash-tile-top">
              <span class="dash-tile-label">今週の波</span>
              <span class="dash-tile-pill">7日グラフ</span>
            </div>
            <strong class="dash-tile-val">${waveTotal}件</strong>
            <span class="dash-tile-sub">直近7日間の動き</span>
            <div class="dash-tile-bar"><i style="width:${wavePct}%"></i></div>
          </button>

          <button type="button" class="dash-tile" data-dash-detail="poll">
            <div class="dash-tile-top">
              <span class="dash-tile-label">アンケート</span>
              <span class="dash-tile-pill">履歴</span>
            </div>
            <strong class="dash-tile-val">${Number(d.pollAnswersCount || 0)}回</strong>
            <span class="dash-tile-sub">累計回答・スタンプ</span>
            <div class="dash-tile-bar"><i style="width:${pollPct}%"></i></div>
          </button>

          <button type="button" class="dash-tile" data-dash-detail="posts">
            <div class="dash-tile-top">
              <span class="dash-tile-label">投稿・記録</span>
              <span class="dash-tile-pill">内訳</span>
            </div>
            <strong class="dash-tile-val">${Number(d.totalPostsCount || 0)}件</strong>
            <span class="dash-tile-sub">つぶやき・レシピ等</span>
            <div class="dash-tile-bar"><i style="width:${postPct}%"></i></div>
          </button>

          <button type="button" class="dash-tile" data-dash-detail="cheers">
            <div class="dash-tile-top">
              <span class="dash-tile-label">もらった応援</span>
              <span class="dash-tile-pill">${Number(d.weeklyCheersDelta || 0) > 0 ? `今週 +${Number(d.weeklyCheersDelta)}` : "推移"}</span>
            </div>
            <strong class="dash-tile-val">${Number(d.totalCheersReceived || 0)}</strong>
            <span class="dash-tile-sub">反応・応援の合計</span>
            <div class="dash-tile-bar"><i style="width:${cheerPct}%"></i></div>
          </button>

          <button type="button" class="dash-tile" data-dash-detail="aff50">
            <div class="dash-tile-top">
              <span class="dash-tile-label">50:50 還元</span>
              <span class="dash-tile-pill">${d.aff50Configured ? "設定済" : "未設定"}</span>
            </div>
            <strong class="dash-tile-val">¥${Number(d.aff50EarnedYen || 0).toLocaleString()}</strong>
            <span class="dash-tile-sub">紹介クリック ${Number(d.aff50Clicks || 0)}回</span>
            <div class="dash-tile-bar"><i style="width:${affPct}%"></i></div>
          </button>

          <button type="button" class="dash-tile" data-dash-detail="enchan">
            <div class="dash-tile-top">
              <span class="dash-tile-label">ご縁・エンちゃん</span>
              <span class="dash-tile-pill">Rank.${Number(en.affectionRank || 1)}</span>
            </div>
            <strong class="dash-tile-val">Lv.${Number(en.bondLv || 1)}</strong>
            <span class="dash-tile-sub">経験値 ${bondPct}% ・ お散歩 ${Number(en.walksDone || 0)}/${Number(en.walksMax || 3)}</span>
            <div class="dash-tile-bar"><i style="width:${bondPct}%"></i></div>
          </button>
        </div>

        <!-- ③ マイラボ進捗（開発者モードのみ） -->
        ${labSectionHtml}
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 6. ダッシュボード6タイルの詳細ポップアップ
  // ---------------------------------------------------------
  function openDashDetailModal(key, data) {
    const d = data.dashboard || {};
    const en = data.hero?.enchan || {};

    if (key === "wave") {
      const wave = Array.isArray(d.weeklyWave) ? d.weeklyWave : [];
      const maxVal = Math.max(1, ...wave.map((w) => Number(w.count || 0)));
      const total = wave.reduce((s, w) => s + Number(w.count || 0), 0);

      SHELL.openModal(
        "今週の波（直近7日間）",
        `
          <div class="wave-chart-box">
            <div class="home-feed-head" style="margin-bottom:10px;">
              <strong>7日間の活動リズム</strong>
              <span class="pill pill-wood">合計 ${total}件</span>
            </div>
            <div class="wave-bars">
              ${wave
                .map((w, idx) => {
                  const pct = Math.max(6, Math.round((Number(w.count || 0) / maxVal) * 100));
                  const isToday = idx === wave.length - 1;
                  return `
                    <div class="wave-col">
                      <span class="wave-count">${Number(w.count || 0)}</span>
                      <div class="wave-bar-wrap">
                        <div class="wave-bar-fill ${isToday ? "is-today" : ""}" style="height:${pct}%"></div>
                      </div>
                      <span class="wave-day">${SEC.escapeHtml(w.label || "")}</span>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
          <p class="muted-text" style="margin:0;">つぶやき・enLAB更新・レシピ投稿・2択投票が日別グラフに反映されます。</p>
        `
      );
      return;
    }

    if (key === "poll") {
      const hist = Array.isArray(d.pollHistory) ? d.pollHistory : [];
      SHELL.openModal(
        "アンケート回答履歴",
        `
          <div class="card" style="display:flex;justify-content:space-between;align-items:center;">
            <span>累計アンケート回答</span>
            <strong style="font-size:20px;color:var(--accent);">${Number(d.pollAnswersCount || 0)}回</strong>
          </div>
          <div class="detail-stat-list">
            ${
              hist.length
                ? hist
                    .map(
                      (h) => `
                      <div class="detail-stat-row">
                        <span style="font-weight:800;">${SEC.escapeHtml(h.id)}</span>
                        <span class="pill">${SEC.escapeHtml(h.choice)}</span>
                      </div>
                    `
                    )
                    .join("")
                : `<div class="card" style="text-align:center;"><span class="muted-text">まだ回答履歴がありません。今日の2択に答えてみよう！</span></div>`
            }
          </div>
        `
      );
      return;
    }

    if (key === "posts") {
      const b = d.postBreakdown || { tweet: 0, enlab: 0, recipe: 0, marche: 0 };
      SHELL.openModal(
        "投稿・記録の内訳",
        `
          <div class="detail-stat-list">
            <div class="detail-stat-row"><strong>つぶやき（みんな）</strong><span>${Number(b.tweet || 0)}件</span></div>
            <div class="detail-stat-row"><strong>enLAB の記録</strong><span>${Number(b.enlab || 0)}件</span></div>
            <div class="detail-stat-row"><strong>レシピ・献立</strong><span>${Number(b.recipe || 0)}件</span></div>
            <div class="detail-stat-row"><strong>マルシェ関連</strong><span>${Number(b.marche || 0)}件</span></div>
          </div>
          <button type="button" class="btn btn-primary btn-full" id="dashGoMyActBtn">「自分の動き」タブで一覧を見る</button>
        `,
        (bodyEl) => {
          bodyEl.querySelector("#dashGoMyActBtn")?.addEventListener("click", () => {
            activeSubTab = "my";
            SHELL.closeModal();
            renderHome();
          });
        }
      );
      return;
    }

    if (key === "cheers") {
      const topPosts = [...(data.myActivities || [])]
        .sort((a, b) => Number(b.likes || 0) - Number(a.likes || 0))
        .slice(0, 3);
      SHELL.openModal(
        "もらった応援の内訳",
        `
          <div class="card" style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div class="muted-text">もらった応援合計</div>
              <strong style="font-size:22px;color:var(--accent);">${Number(d.totalCheersReceived || 0)}</strong>
            </div>
            <span class="pill pill-wood">今週 +${Number(d.weeklyCheersDelta || 0)}</span>
          </div>
          <div class="detail-stat-list">
            ${
              topPosts.length
                ? topPosts
                    .map(
                      (p) => `
                      <div class="detail-stat-row">
                        <span style="font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${SEC.escapeHtml(p.title || p.body || "投稿")}</span>
                        <span class="pill">いいね ${Number(p.likes || 0)}</span>
                      </div>
                    `
                    )
                    .join("")
                : `<div class="card" style="text-align:center;"><span class="muted-text">投稿が増えると人気の投稿がここに並びます。</span></div>`
            }
          </div>
        `
      );
      return;
    }

    if (key === "aff50") {
      SHELL.openModal(
        "50:50 応援・還元実績",
        `
          <div class="card" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center;">
            <div>
              <div class="muted-text">紹介クリック</div>
              <strong style="font-size:20px;color:var(--green);">${Number(d.aff50Clicks || 0)}回</strong>
            </div>
            <div>
              <div class="muted-text">還元見込み</div>
              <strong style="font-size:20px;color:var(--accent);">¥${Number(d.aff50EarnedYen || 0).toLocaleString()}</strong>
            </div>
          </div>
          <p class="muted-text" style="margin:0;">アフィリエイトIDの登録・変更は右上メニューの「応援・還元（50:50）設定」からいつでも行えます。</p>
          <button type="button" class="btn btn-primary btn-full" id="dashOpenMenuForAff">右上メニューを開く</button>
        `,
        (bodyEl) => {
          bodyEl.querySelector("#dashOpenMenuForAff")?.addEventListener("click", () => {
            SHELL.closeModal();
            document.getElementById("headerMenuBtn")?.click();
          });
        }
      );
      return;
    }

    if (key === "enchan") {
      SHELL.openModal(
        "ご縁・エンちゃん成長データ",
        `
          <div class="detail-stat-list">
            <div class="detail-stat-row"><strong>ご縁レベル</strong><span class="pill pill-wood">Lv.${Number(en.bondLv || 1)}（${Number(en.bondExpPct || 0)}%）</span></div>
            <div class="detail-stat-row"><strong>なつき度</strong><span class="pill">Rank.${Number(en.affectionRank || 1)}（${Number(en.affectionPct || 0)}%）</span></div>
            <div class="detail-stat-row"><strong>本日のお散歩</strong><span>${Number(en.walksDone || 0)} / ${Number(en.walksMax || 3)} 回</span></div>
            <div class="detail-stat-row"><strong>たまご棚</strong><span>${(en.labEggs || []).length} 個</span></div>
          </div>
          <button type="button" class="btn btn-wood btn-full" id="dashOpenNestDirectBtn">マイ・エンちゃんの巣を開く →</button>
        `,
        (bodyEl) => {
          bodyEl.querySelector("#dashOpenNestDirectBtn")?.addEventListener("click", () => {
            const enMod = getEnchan();
            if (enMod) enMod.openNestModal(renderHome);
          });
        }
      );
    }
  }

  // ---------------------------------------------------------
  // 7. タブ④：下書き（本人限定の共通下書き箱）
  // ---------------------------------------------------------
  function buildPaneDrafts(list) {
    return `
      <div class="home-pane">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span class="muted-text">本人限定（他ユーザーには公開されません）</span>
          <button type="button" class="btn btn-primary btn-sm" data-open-new-draft="1">＋ 新しい下書き</button>
        </div>

        ${
          list && list.length
            ? list
                .map(
                  (d) => `
                  <article class="home-feed-card">
                    <div class="home-feed-head">
                      <span class="home-kind-pill">${SEC.escapeHtml(d.kindLabel || "下書き")}</span>
                      <span class="muted-text">更新：${SEC.escapeHtml(d.updatedAt || "")}</span>
                    </div>
                    ${d.title ? `<h3 class="home-feed-title">${SEC.escapeHtml(d.title)}</h3>` : ""}
                    <p class="home-feed-body">${SEC.escapeHtml(d.body || "")}</p>
                    <div class="home-feed-foot">
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-sm" data-draft-edit="${SEC.escapeHtml(d.id)}">続きを書く</button>
                        <button type="button" class="btn btn-primary btn-sm" data-draft-publish="${SEC.escapeHtml(d.id)}">今すぐ公開</button>
                      </div>
                      <button type="button" class="btn btn-danger btn-sm" data-draft-delete="${SEC.escapeHtml(d.id)}">削除</button>
                    </div>
                  </article>
                `
                )
                .join("")
            : `
              <div class="home-empty-card">
                <p style="margin:0;font-weight:800;">保存された下書きはありません</p>
                <p class="muted-text" style="margin:0;">つぶやき・レシピ・enLABメモ・マルシェ出品の書きかけをここに残しておけます。</p>
                <button type="button" class="btn btn-primary btn-sm" data-open-new-draft="1">最初の下書きをつくる</button>
              </div>
            `
        }
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 8. 編集モーダル群（自己紹介・好きな写真・下書き）
  // ---------------------------------------------------------
  function openBioEditModal(currentBio) {
    SHELL.openModal(
      "自己紹介文を編集",
      `
        <p class="muted-text" style="margin:0;">2枚目のカードに表示される自己紹介です（最大240文字）。</p>
        <textarea id="bioEditInput" class="field-textarea" rows="5" maxlength="240" placeholder="活動内容や、どんな仲間と繋がりたいかを書いてみましょう">${SEC.escapeHtml(currentBio || "")}</textarea>
        <button type="button" class="btn btn-primary btn-full" id="bioSaveBtn">自己紹介を保存する</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#bioSaveBtn")?.addEventListener("click", async () => {
          const val = bodyEl.querySelector("#bioEditInput")?.value || "";
          const res = await STORE.updateProfileSettings({ bio: val });
          if (res.ok) {
            SHELL.closeModal();
            SHELL.showToast("自己紹介文を保存しました");
            await renderHome();
          } else {
            SHELL.showToast(res.error || "保存に失敗しました");
          }
        });
      }
    );
  }

  function openFavPhotoAddModal() {
    SHELL.openModal(
      "好きな写真を追加（最大5枚）",
      `
        <p class="muted-text" style="margin:0;">選択した写真は自動で軽量WebPに変換し、撮影位置情報（EXIF）を完全除去して保存します。</p>
        <div>
          <label for="favPhotoFile" style="display:block;font-weight:800;margin-bottom:4px;">写真を選ぶ</label>
          <input id="favPhotoFile" class="field-input" type="file" accept="image/*" />
        </div>
        <div>
          <label for="favPhotoCaption" style="display:block;font-weight:800;margin-bottom:4px;">ひとことメモ（任意）</label>
          <input id="favPhotoCaption" class="field-input" type="text" maxlength="40" placeholder="例：朝採れ完熟トマト" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="favPhotoSaveBtn">安全に変換して追加</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#favPhotoSaveBtn")?.addEventListener("click", async () => {
          const file = bodyEl.querySelector("#favPhotoFile")?.files?.[0];
          const caption = bodyEl.querySelector("#favPhotoCaption")?.value || "";
          if (!file) {
            SHELL.showToast("写真ファイルを選択してください");
            return;
          }
          try {
            const res = await STORE.addFavPhotoFromFile(file, caption);
            if (res.ok) {
              SHELL.closeModal();
              SHELL.showToast("好きな写真を追加しました（EXIF除去済）");
              await renderHome();
            } else {
              SHELL.showToast(res.error || "追加できませんでした");
            }
          } catch (err) {
            SHELL.showToast(err.message || "画像の変換に失敗しました");
          }
        });
      }
    );
  }

  function openFavPhotoViewModal(photo) {
    const src = safeImgSrc(photo.url);
    SHELL.openModal(
      photo.caption || "好きな写真",
      `
        ${src ? `<img src="${SEC.escapeHtml(src)}" alt="${SEC.escapeHtml(photo.caption || "好きな写真")}" style="width:100%;border-radius:14px;display:block;border:1px solid var(--line);" />` : ""}
        <button type="button" class="btn btn-danger btn-full" id="favPhotoRemoveBtn">この写真を枠から外す</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#favPhotoRemoveBtn")?.addEventListener("click", async () => {
          STORE.removeFavPhoto(photo.id);
          SHELL.closeModal();
          SHELL.showToast("写真を外しました");
          await renderHome();
        });
      }
    );
  }

  function openDraftEditorModal(existingDraft) {
    const isEdit = Boolean(existingDraft);
    const kind = existingDraft?.kind || "tweet";
    SHELL.openModal(
      isEdit ? "下書きの続きを書く" : "新しい下書きを保存",
      `
        <div>
          <label for="draftKindSel" style="display:block;font-weight:800;margin-bottom:4px;">投稿先の種類</label>
          <select id="draftKindSel" class="field-select">
            <option value="tweet" ${kind === "tweet" ? "selected" : ""}>つぶやき（みんな）</option>
            <option value="blog" ${kind === "blog" ? "selected" : ""}>ブログ（みんな）</option>
            <option value="recipe" ${kind === "recipe" ? "selected" : ""}>レシピ・献立（食の知恵袋）</option>
            <option value="enlab" ${kind === "enlab" ? "selected" : ""}>enLABメモ（開発室）</option>
            <option value="marche" ${kind === "marche" ? "selected" : ""}>マルシェ出品（マルシェ）</option>
          </select>
        </div>
        <div>
          <label for="draftTitleIn" style="display:block;font-weight:800;margin-bottom:4px;">タイトル・見出し</label>
          <input id="draftTitleIn" class="field-input" type="text" maxlength="60" value="${SEC.escapeHtml(existingDraft?.title || "")}" placeholder="例：春菊の美味しい食べ方メモ" />
        </div>
        <div>
          <label for="draftBodyIn" style="display:block;font-weight:800;margin-bottom:4px;">本文</label>
          <textarea id="draftBodyIn" class="field-textarea" rows="5" maxlength="1000" placeholder="思いついたことをそのままメモしておけます">${SEC.escapeHtml(existingDraft?.body || "")}</textarea>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="draftSaveBtn">下書きとして保存する</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#draftSaveBtn")?.addEventListener("click", async () => {
          const res = STORE.saveDraft({
            id: existingDraft?.id,
            kind: bodyEl.querySelector("#draftKindSel")?.value,
            title: bodyEl.querySelector("#draftTitleIn")?.value,
            body: bodyEl.querySelector("#draftBodyIn")?.value
          });
          if (res.ok) {
            activeSubTab = "draft";
            SHELL.closeModal();
            SHELL.showToast("下書きを保存しました");
            await renderHome();
          } else {
            SHELL.showToast(res.error || "保存できませんでした");
          }
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 9. 3面カードのスワイプ＆ドット切替
  // ---------------------------------------------------------
  function bindHeroSwipe(container) {
    const card = container.querySelector("#homeHeroCard");
    const track = container.querySelector("#homeHeroTrack");
    if (!card || !track) return;

    const goSlide = (idx) => {
      heroSlide = Math.max(0, Math.min(2, idx));
      track.style.transform = `translateX(-${heroSlide * 100}%)`;
      card.querySelectorAll("[data-hero-dot]").forEach((dot) => {
        dot.classList.toggle("active", Number(dot.getAttribute("data-hero-dot")) === heroSlide);
      });
    };

    card.querySelectorAll("[data-hero-dot]").forEach((dot) => {
      dot.addEventListener("click", () => goSlide(Number(dot.getAttribute("data-hero-dot"))));
    });

    let startX = 0;
    let startY = 0;
    let tracking = false;

    card.addEventListener(
      "touchstart",
      (e) => {
        if (!e.touches || e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
      },
      { passive: true }
    );

    card.addEventListener(
      "touchend",
      (e) => {
        if (!tracking || !e.changedTouches || !e.changedTouches.length) return;
        tracking = false;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0 && heroSlide < 2) goSlide(heroSlide + 1);
          else if (dx > 0 && heroSlide > 0) goSlide(heroSlide - 1);
        }
      },
      { passive: true }
    );
  }

  // ---------------------------------------------------------
  // 10. メイン描画 ＆ イベント結線
  // ---------------------------------------------------------
  async function renderHome() {
    const container = document.getElementById("view-home");
    if (!container) return;

    const enMod = getEnchan();
    if (enMod) enMod.stopCardWalker();

    const [data, mcCat] = await Promise.all([
      STORE.getHomeData(),
      STORE.getMarcheCatalogData ? STORE.getMarcheCatalogData().catch(() => null) : Promise.resolve(null)
    ]);
    data.primeSpotlight = mcCat?.primeSpotlight || [];
    if (data?.hero) data.hero.craftStatus = data.craftStatus || (STORE.getCraftStatusSnapshot ? STORE.getCraftStatusSnapshot() : null);
    if (data?.dashboard) { data.dashboard.craftStatus = data.craftStatus || (STORE.getCraftStatusSnapshot ? STORE.getCraftStatusSnapshot() : null); data.dashboard.primeSpotlight = data.primeSpotlight; }
    let paneHtml = "";
    if (activeSubTab === "my") paneHtml = buildPaneMy(data.myActivities);
    else if (activeSubTab === "other") paneHtml = buildPaneOther(data.otherActivities);
    else if (activeSubTab === "dash") paneHtml = buildPaneDash(data);
    else paneHtml = buildPaneDrafts(data.drafts);

    container.innerHTML = `
      <div class="home-wrap">
        ${buildHeroCard(data.hero)}
        ${buildSubTabs(data)}
        ${paneHtml}
      </div>
    `;

    bindHeroSwipe(container);

    // 3枚目カード内のお散歩エンちゃん起動
    const stageEl = container.querySelector("#heroEnchanStage");
    if (enMod && stageEl) {
      enMod.startCardWalker(stageEl, data.hero.enchan || {});
    }

    // 3面カード内の操作
    container.querySelector("#heroOpenMenuBtn")?.addEventListener("click", () => {
      document.getElementById("headerMenuBtn")?.click();
    });
    container.querySelector("#heroEditBioBtn")?.addEventListener("click", () => {
      openBioEditModal(data.hero.bio);
    });
    container.querySelectorAll("[data-fav-add]").forEach((btn) => {
      btn.addEventListener("click", openFavPhotoAddModal);
    });
    container.querySelectorAll("[data-fav-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-fav-view");
        const found = (data.hero.favPhotos || []).find((p) => p.id === id);
        if (found) openFavPhotoViewModal(found);
      });
    });
    container.querySelector("#heroOpenNestBtn")?.addEventListener("click", () => {
      if (enMod) enMod.openNestModal(renderHome);
    });

    // 4つの下線タブ切替
    container.querySelectorAll("[data-home-subtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSubTab = btn.getAttribute("data-home-subtab") || "my";
        renderHome();
      });
    });

    // 自分の動き：種別チップ絞り込み
    container.querySelectorAll("[data-act-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activityFilter = btn.getAttribute("data-act-filter") || "all";
        renderHome();
      });
    });

    // タブジャンプ
    container.querySelectorAll("[data-home-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-home-go");
        if (tab) SHELL.switchTab(tab);
      });
    });

    // 相手の動き：既読にして対象タブへ移動
    container.querySelectorAll("[data-other-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-other-open");
        const tab = btn.getAttribute("data-other-tab") || "community";
        STORE.markOtherActivityRead(id);
        SHELL.switchTab(tab);
      });
    });

    // ダッシュボード：2択投票＆スタンプ特典
    container.querySelectorAll("[data-vote-poll]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pollId = btn.getAttribute("data-vote-poll");
        const key = btn.getAttribute("data-vote-key");
        const res = await STORE.voteDailyPoll(pollId, key);
        if (res.ok) {
          STORE.recordUserSignal?.("home_daily_poll_vote", { tab: "home", targetId: pollId, tag: key });
          SHELL.showToast(
            res.rewardedNow
              ? "7スタンプ達成！新しい特典が届きました"
              : "投票しました！本日のスタンプを獲得しました"
          );
          await renderHome();
        }
      });
    });
    container.querySelector("#homeOpenRewardsBtn")?.addEventListener("click", () => {
      SHELL.openStampRewardsModal();
    });

    // [v5.0-CRAFT-EVENTS-START]
    {
      const _v50CraftSnap = data.craftStatus || (STORE.getCraftStatusSnapshot ? STORE.getCraftStatusSnapshot() : null);
      if (_v50CraftSnap) {
        const heroCardEl = container.querySelector(".hero-diag")?.closest(".hero-face, .hero-card, article, section");
        if (heroCardEl) heroCardEl.setAttribute("data-craft-tier", _v50CraftSnap.tierKey);
      }
      container.querySelectorAll("[data-crest-go]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const cid = btn.getAttribute("data-crest-go");
          const hit = (_v50CraftSnap?.crests || []).find((c) => c.id === cid);
          if (!hit?.nav?.tab) return;
          await SHELL.switchTab(hit.nav.tab);
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent("enjoy:navigate", { detail: hit.nav }));
          }, 45);
        });
      });
    }
    // [v5.2-HOME-GO-AND-RADAR-GUARANTEE]
    container.querySelectorAll("[data-home-go]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const targetTab = btn.getAttribute("data-home-go");
        if (targetTab && SHELL.switchTab) await SHELL.switchTab(targetTab);
      });
    });
    if (!container.querySelector(".craft-console-card") && STORE.getCraftStatusSnapshot) {
      const cs = STORE.getCraftStatusSnapshot();
      if (cs) {
        const S = (n, sz = 15) => (window.ENJOY_SVG ? window.ENJOY_SVG.icon(n, sz) : "");
        const cx = 115, cy = 100, R = 62;
        const pt = (pct, idx) => {
          const a = (-90 + idx * 60) * Math.PI / 180;
          const r = R * (Math.max(8, Math.min(100, pct)) / 100);
          return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
        };
        const ring = (lv) => [0,1,2,3,4,5].map((i) => pt(lv, i)).join(" ");
        const prevP = cs.axes.map((ax, i) => pt(ax.prev, i)).join(" ");
        const curP = cs.axes.map((ax, i) => pt(ax.val, i)).join(" ");
        const host = container.querySelector(".home-wrap, .season-wrap") || container.firstElementChild || container;
        const sec = document.createElement("article");
        sec.className = "craft-console-card";
        sec.style.marginTop = "10px";
        sec.innerHTML = `
          <div class="craft-console-head">
            <div class="craft-rate-block"><div><div class="craft-kicker">CRAFT RATE</div><div style="display:flex;align-items:baseline;gap:7px;margin-top:2px;"><span class="craft-rate-num">${cs.rate.toLocaleString()}</span><span class="craft-delta-pill">+${cs.delta}</span></div></div></div>
            <span class="craft-tier-badge">${SEC.escapeHtml(cs.tierCode)} · ${SEC.escapeHtml(cs.tierName)}</span>
          </div>
          <div class="craft-radar-stage">
            <svg class="craft-radar-svg" viewBox="0 0 230 200" aria-label="6軸成長レーダー">
              <polygon points="${ring(100)}" fill="#FAF9F6" stroke="#D6CFC2" stroke-width="1.1" />
              <polygon points="${ring(66)}" fill="none" stroke="#E5DFD3" stroke-width="1" />
              <polygon points="${prevP}" fill="rgba(148,163,184,0.12)" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3" />
              <polygon points="${curP}" fill="rgba(61,82,69,0.22)" stroke="#2F4F3E" stroke-width="2.2" />
            </svg>
            <div class="craft-axis-bars">${cs.axes.map((ax) => `<div class="craft-axis-item"><div class="craft-axis-meta"><span>${SEC.escapeHtml(ax.label)}</span><span>${ax.val}</span></div><div class="craft-axis-track"><div class="craft-axis-fill" style="width:${ax.val}%;"></div></div></div>`).join("")}</div>
          </div>
          <div class="craft-crest-grid">${cs.crests.map((cr) => `<button type="button" class="craft-crest-btn ${cr.lit ? "is-lit" : ""}" data-crest-go="${SEC.escapeHtml(cr.id)}">${S(cr.icon, 16)}<span>${SEC.escapeHtml(cr.label)}</span></button>`).join("")}</div>
        `;
        host.appendChild(sec);
        sec.querySelectorAll("[data-crest-go]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const hit = (cs.crests || []).find((c) => c.id === btn.getAttribute("data-crest-go"));
            if (!hit?.nav?.tab) return;
            await SHELL.switchTab(hit.nav.tab);
            setTimeout(() => window.dispatchEvent(new CustomEvent("enjoy:navigate", { detail: hit.nav })), 50);
          });
        });
      }
    }
    container.querySelectorAll("[data-home-want]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const res = STORE.toggleProductWant?.(btn.getAttribute("data-home-want"));
        SHELL.showToast(res?.wanted ? "通知登録しました" : "通知解除しました");
        await renderHome();
      });
    });

    // ダッシュボード：2列×3行マイデータ詳細ポップアップ
    container.querySelectorAll("[data-dash-detail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-dash-detail");
        if (key) {
          STORE.recordUserSignal?.("home_dash_inspect", { tab: "home", targetId: key });
          openDashDetailModal(key, data);
        }
      });
    });

    // 下書き：新規・編集・公開・削除
    container.querySelectorAll("[data-open-new-draft]").forEach((btn) => {
      btn.addEventListener("click", () => openDraftEditorModal(null));
    });
    container.querySelectorAll("[data-draft-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-draft-edit");
        const found = (data.drafts || []).find((d) => d.id === id);
        if (found) openDraftEditorModal(found);
      });
    });
    container.querySelectorAll("[data-draft-publish]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-draft-publish");
        const res = await STORE.publishDraft(id);
        if (res.ok) {
          activeSubTab = "my";
          SHELL.showToast("公開しました！「自分の動き」に追加されています");
          await renderHome();
        } else {
          SHELL.showToast(res.error || "公開できませんでした");
        }
      });
    });
    container.querySelectorAll("[data-draft-delete]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-draft-delete");
        if (!window.confirm("この下書きを削除しますか？")) return;
        STORE.deleteDraft(id);
        SHELL.showToast("下書きを削除しました");
        await renderHome();
      });
    });
  }
if (typeof SHELL.registerSubTabCycler === "function") {
    SHELL.registerSubTabCycler("home", () => {
      const order = ["my", "other", "dash", "draft"];
      const nextIdx = (order.indexOf(activeSubTab) + 1) % order.length;
      activeSubTab = order[nextIdx];
      renderHome();
    });
  }


  window.addEventListener("enjoy:navigate", (e) => {
    if (e.detail?.tab !== "home") return;
    if (e.detail.subTab) { activeSubTab = e.detail.subTab; renderHome(); }
    if (e.detail.action === "openNest") { getEnchan()?.openNestModal(renderHome); }
  });

  SHELL.registerViewRenderer("home", renderHome);
})();