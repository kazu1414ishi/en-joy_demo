/* =========================================================
   EN•joy Community Main (js/base_community_main.js)
   ・1階層目：つぶやき ｜ ブログ ｜ 50:50（3タブ・再タップでぐるぐる切替）
   ・極薄1行バー：左に件数/PR案内、右に 🔍（格納検索）＋ ＋投稿
   ・つぶやき：任意カテゴリ＋#ハッシュタグ検索・ブログ1行自動紐づけ
   ・ブログ：雑誌風カード＋見出し付きリーダーモーダル
   ・50:50：楽天・Amazonおすすめ愛用品＆資材紹介（PR表記・URL厳密検証）
   ・電波強度チェック：投稿モーダル内に常時表示＋入力自動退避＋オフライン自動下書き保護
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
  let mainSubTab = "tweet";      // 'tweet' | 'blog' | 'aff50'
  let searchOpen = false;
  let queryText = "";
  let tweetCategory = "all";     // 'all' | 'none' | 'want' | 'trouble' | 'idea' | 'report' | 'daily' | 'blog'
  let activeTag = "";
  let activePollIdx = 0;
  let pinnedPollId = "";

  const FEED_CATS = Object.freeze([
    { id: "all",     label: "すべて" },
    { id: "want",    label: "ほしい" },
    { id: "trouble", label: "困りごと" },
    { id: "idea",    label: "ひらめき" },
    { id: "report",  label: "試作レポ" },
    { id: "daily",   label: "日常" },
    { id: "blog",    label: "ブログ" },
    { id: "none",    label: "カテゴリなし" }
  ]);

  function safeImgSrc(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^data:image\/(webp|png|jpeg|svg\+xml);/i.test(raw)) return raw;
    return SEC.sanitizeUrl(raw);
  }

  function renderTextWithHashtags(text) {
    const escaped = SEC.escapeHtml(text || "");
    return escaped.replace(/#([^\s#、。,.!！?？&lt;&gt;&quot;&#39;]+)/g, (full, tag) => {
      return `<button type="button" class="comm-hashtag" data-pick-tag="${tag}">#${tag}</button>`;
    });
  }

  function renderBlogBodyHtml(body) {
    const lines = String(body || "").split(/\r?\n/);
    const blocks = [];
    let buf = [];
    const flushBuf = () => {
      if (!buf.length) return;
      blocks.push(`<p>${renderTextWithHashtags(buf.join("\n"))}</p>`);
      buf = [];
    };
    lines.forEach((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("## ")) {
        flushBuf();
        blocks.push(`<h3>${SEC.escapeHtml(trimmed.slice(3).trim())}</h3>`);
      } else if (!trimmed) {
        flushBuf();
      } else {
        buf.push(line);
      }
    });
    flushBuf();
    return blocks.join("");
  }

  // ---------------------------------------------------------
  // 2. フィルタ ＆ タグ集計
  // ---------------------------------------------------------
  function collectPopularTags(tweets, blogs, affItems) {
    const counts = new Map();
    [...(tweets || []), ...(blogs || []), ...(affItems || [])].forEach((item) => {
      (item.tags || []).forEach((t) => {
        counts.set(t, (counts.get(t) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([tag]) => tag);
  }

  function filterTweets(list) {
    const q = queryText.trim().toLowerCase();
    return (list || []).filter((t) => {
      if (tweetCategory !== "all" && (t.category || "none") !== tweetCategory) return false;
      if (activeTag && !(t.tags || []).includes(activeTag)) return false;
      if (q) {
        const blob = `${t.authorName} ${t.authorArea} ${t.categoryLabel} ${t.body} ${t.linkedBlogTitle} ${(t.tags || []).join(" ")}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }

  function filterBlogs(list) {
    const q = queryText.trim().toLowerCase();
    return (list || []).filter((b) => {
      if (activeTag && !(b.tags || []).includes(activeTag)) return false;
      if (q) {
        const blob = `${b.authorName} ${b.authorArea} ${b.category} ${b.title} ${b.body} ${(b.tags || []).join(" ")}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }

  function filterAffItems(list) {
    const q = queryText.trim().toLowerCase();
    return (list || []).filter((it) => {
      if (activeTag && !(it.tags || []).includes(activeTag)) return false;
      if (q) {
        const blob = `${it.authorName} ${it.authorArea} ${it.category} ${it.platform} ${it.title} ${it.body} ${(it.tags || []).join(" ")}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }

  function countActiveFilters() {
    let n = 0;
    if (queryText.trim()) n += 1;
    if (mainSubTab === "tweet" && tweetCategory !== "all") n += 1;
    if (activeTag) n += 1;
    return n;
  }

  // ---------------------------------------------------------
  // 3. 共通ツールバー ＆ 格納式検索パネル
  // ---------------------------------------------------------
  function buildToolbar(visibleCount, activeCnt) {
    const hintText =
      mainSubTab === "tweet"
        ? `つぶやき ${visibleCount}件`
        : mainSubTab === "blog"
          ? `ブログ ${visibleCount}件`
          : `50:50 厳選紹介 ${visibleCount}件`;

    const postLabel =
      mainSubTab === "blog" ? "＋ ブログ" : mainSubTab === "aff50" ? "＋ 50:50紹介" : "＋ 投稿";

    return `
      <div class="comm-toolbar">
        <span class="muted-text" style="font-weight:800;padding-left:2px;">${SEC.escapeHtml(hintText)}</span>
        <div class="comm-tool-right">
          <button type="button" class="comm-tool-icon-btn ${searchOpen || activeCnt > 0 ? "is-active" : ""}" id="commToggleSearch" aria-expanded="${searchOpen ? "true" : "false"}">
            <span>🔍</span>
            ${activeCnt > 0 ? `<span class="comm-tool-cnt">${activeCnt}</span>` : ""}
          </button>
          <button type="button" class="comm-post-btn" id="commOpenPostBtn">${SEC.escapeHtml(postLabel)}</button>
        </div>
      </div>
    `;
  }

  function buildSearchPanel(popularTags) {
    if (!searchOpen) return "";
    return `
      <div class="comm-search-panel">
        <div class="comm-search-row">
          <input id="commQueryIn" class="field-input" type="search" value="${SEC.escapeHtml(queryText)}" placeholder="キーワード・地域・#タグで探す" autocomplete="off" />
          <button type="button" class="btn btn-primary btn-sm" id="commSearchApply">検索</button>
        </div>

        ${
          mainSubTab === "tweet"
            ? `
          <div>
            <div class="muted-text" style="margin-bottom:5px;font-weight:800;">カテゴリ</div>
            <div class="comm-chip-group">
              ${FEED_CATS.map(
                (c) => `<button type="button" class="comm-chip ${tweetCategory === c.id ? "active" : ""}" data-tweet-cat="${c.id}">${SEC.escapeHtml(c.label)}</button>`
              ).join("")}
            </div>
          </div>
        `
            : ""
        }

        ${
          popularTags.length
            ? `
          <div>
            <div class="muted-text" style="margin-bottom:5px;font-weight:800;">ハッシュタグ</div>
            <div class="comm-chip-group">
              ${popularTags
                .map(
                  (t) => `<button type="button" class="comm-chip is-tag ${activeTag === t ? "active" : ""}" data-pick-tag="${SEC.escapeHtml(t)}">#${SEC.escapeHtml(t)}</button>`
                )
                .join("")}
            </div>
          </div>
        `
            : ""
        }
      </div>
    `;
  }

  function buildActivePills() {
    const pills = [];
    if (queryText.trim()) pills.push({ key: "query", label: `「${queryText.trim()}」` });
    if (mainSubTab === "tweet" && tweetCategory !== "all") {
      const cat = FEED_CATS.find((c) => c.id === tweetCategory);
      if (cat) pills.push({ key: "cat", label: cat.label });
    }
    if (activeTag) pills.push({ key: "tag", label: `#${activeTag}` });
    if (!pills.length) return "";

    return `
      <div class="comm-active-pills">
        ${pills
          .map(
            (p) => `<button type="button" class="comm-active-pill" data-clear-filter="${p.key}">${SEC.escapeHtml(p.label)} ✕</button>`
          )
          .join("")}
        <button type="button" class="comm-active-pill is-clear" data-clear-filter="all">すべて解除</button>
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 4. リスト描画（①つぶやき / ②ブログ / ③50:50）
  // ---------------------------------------------------------
  function buildZeroSecPollHtml(polls) {
    const list = Array.isArray(polls) ? polls : [];
    if (!list.length || mainSubTab !== "tweet") return "";
    let poll = pinnedPollId ? list.find((p) => p.id === pinnedPollId) : null;
    if (!poll) {
      const unvoted = list.find((p) => !p.myChoice);
      poll = list[activePollIdx % list.length] || unvoted || list[0];
    }
    if (!poll) return "";

    const total = (poll.options || []).reduce((s, o) => s + Number(o.votes || 0), 0);
    const hasVoted = Boolean(poll.myChoice);
    const isLogged = Boolean(STORE.getSessionUser?.());

    return `
      <section class="comm-poll-stage" aria-label="みんなの0秒アンケート">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
          <span class="comm-cat-badge">${SEC.escapeHtml(poll.badge || "🗳️ 0秒アンケート")}</span>
          <div style="display:flex;align-items:center;gap:5px;">
            <button type="button" class="v3-mini-act" data-cpoll-share="${SEC.escapeHtml(poll.id)}">🔗 投票URLをシェア</button>
            ${list.length > 1 ? `<button type="button" class="v3-mini-act" id="commNextPollBtn">別の質問 (${list.length}) ↻</button>` : ""}
          </div>
        </div>
        <p class="comm-poll-q">${SEC.escapeHtml(poll.question)}</p>
        ${
          !hasVoted
            ? `
              <div class="comm-poll-choices">
                ${(poll.options || []).map((o) => `
                  <button type="button" class="comm-poll-choice-btn" data-cpoll-vote="${SEC.escapeHtml(poll.id)}::${SEC.escapeHtml(o.key)}">
                    ${SEC.escapeHtml(o.key)}. ${SEC.escapeHtml(o.label)}
                  </button>
                `).join("")}
              </div>
            `
            : `
              <div style="display:grid;gap:6px;">
                ${(poll.options || []).map((o) => {
                  const pct = total > 0 ? Math.round((Number(o.votes || 0) / total) * 100) : 0;
                  const picked = poll.myChoice === o.key;
                  return `
                    <div class="comm-poll-bar-wrap ${picked ? "is-picked" : ""}">
                      <div class="comm-poll-bar-fill" style="width:${pct}%;"></div>
                      <span>${picked ? "✓ " : ""}${SEC.escapeHtml(o.label)}</span>
                      <span>${pct}%（${Number(o.votes || 0)}票）</span>
                    </div>
                  `;
                }).join("")}
              </div>
              <div class="comm-poll-hook">
                <span>🎉 1票入りました！（計${total}票・開発ラボの市場データへ反映）</span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${poll.relatedIng ? `<button type="button" class="btn btn-soft btn-sm" style="min-height:28px;padding:2px 9px;font-size:11.5px;" data-cpoll-deck="${SEC.escapeHtml(poll.relatedIng)}">🃏 ${SEC.escapeHtml(poll.relatedIng)}の献立デッキ</button>` : ""}
                  ${!isLogged && !STORE.isDemo?.() ? `<button type="button" class="btn btn-primary btn-sm" style="min-height:28px;padding:2px 10px;font-size:11.5px;" id="commPollLoginHookBtn">🔔 完成通知を受け取る(30秒登録)</button>` : ""}
                </div>
              </div>
            `
        }
      </section>
    `;
  }

  function buildTweetsHtml(tweets, likedIds, seededIds) {
    if (!tweets.length) {
      return `
        <div class="home-empty-card">
          <p style="margin:0;font-weight:800;">該当するつぶやきがまだありません</p>
          <p class="muted-text" style="margin:0;">カテゴリなしでも気軽に投稿できます。試作のメモや「ほしい」を話してみましょう。</p>
          <button type="button" class="btn btn-primary btn-sm" data-open-kind="tweet">最初のつぶやきを書く</button>
        </div>
      `;
    }

    return `
      <div class="comm-feed-list">
        ${tweets
          .map((t) => {
            const ava = safeImgSrc(t.authorAvatar);
            const photo = safeImgSrc(t.photoUrl);
            const thumb = safeImgSrc(t.linkedBlogThumb);
            const isLiked = likedIds.includes(t.id);
            const isSeeded = seededIds.includes(t.id);
            const cmCount = Array.isArray(t.comments) ? t.comments.length : 0;

            return `
              <article class="comm-tweet-card">
                <div class="comm-author-row">
                  <div class="comm-author-left">
                    <div class="comm-avatar">
                      ${ava ? `<img src="${SEC.escapeHtml(ava)}" alt="" loading="lazy" />` : SEC.escapeHtml((t.authorName || "M").slice(0, 1))}
                    </div>
                    <div style="min-width:0;">
                      <div class="comm-author-name">${SEC.escapeHtml(t.authorName || "メンバー")}${t.isEditorial || t.authorName === "EN•joy 公式編集部" ? ` <span class="comm-cat-badge" style="background:#ebf1ed;color:#3d5245;font-size:10px;">公式編集部</span>` : ""}</div>
                      <div class="comm-author-meta">${SEC.escapeHtml(t.authorArea || "エリア未設定")} ・ ${SEC.escapeHtml(t.time || "")}</div>
                    </div>
                  </div>
                  ${t.categoryLabel ? `<span class="comm-cat-badge">${SEC.escapeHtml(t.categoryLabel)}</span>` : ""}
                </div>

                <p class="comm-tweet-body">${renderTextWithHashtags(t.body || "")}</p>

                ${
                  t.linkedBlogId
                    ? `
                  <button type="button" class="comm-linked-blog" data-open-blog="${SEC.escapeHtml(t.linkedBlogId)}">
                    <div class="comm-linked-blog-left">
                      ${thumb ? `<img class="comm-linked-blog-thumb" src="${SEC.escapeHtml(thumb)}" alt="" loading="lazy" />` : `<div class="comm-linked-blog-thumb" style="display:grid;place-items:center;">📝</div>`}
                      <div style="min-width:0;">
                        <div class="muted-text" style="font-size:10.5px;font-weight:800;">ブログ記事を読む</div>
                        <div class="comm-linked-blog-title">${SEC.escapeHtml(t.linkedBlogTitle || "ブログを開く")}</div>
                      </div>
                    </div>
                    <span style="color:var(--accent);font-weight:900;font-size:13px;">➔</span>
                  </button>
                `
                    : ""
                }

                ${photo ? `<img class="comm-tweet-photo" src="${SEC.escapeHtml(photo)}" alt="添付写真" loading="lazy" />` : ""}

                <div class="comm-tweet-actions">
                  <button type="button" class="comm-act-btn ${isLiked ? "is-on" : ""}" data-react-like="${SEC.escapeHtml(t.id)}">
                    ${isLiked ? "♥" : "♡"} 応援 ${Number(t.likes || 0)}
                  </button>
                  <button type="button" class="comm-act-btn ${isSeeded ? "is-on" : ""}" data-react-seed="${SEC.escapeHtml(t.id)}">
                    🌱 種にする ${Number(t.seeds || 0)}
                  </button>
                  <button type="button" class="comm-act-btn" data-open-comments="${SEC.escapeHtml(t.id)}">
                    💬 ${cmCount}
                  </button>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function buildBlogsHtml(blogs) {
    if (!blogs.length) {
      return `
        <div class="home-empty-card">
          <p style="margin:0;font-weight:800;">まだブログ記事がありません</p>
          <p class="muted-text" style="margin:0;">農園日記や試作ストーリーを投稿すると、つぶやきにも自動で1行お知らせが流れます。</p>
          <button type="button" class="btn btn-primary btn-sm" data-open-kind="blog">最初のブログを書く</button>
        </div>
      `;
    }

    return `
      <div class="comm-feed-list">
        ${blogs
          .map((b) => {
            const cover = safeImgSrc(b.coverUrl);
            const excerpt = String(b.body || "").replace(/^##\s+/gm, "").replace(/\n+/g, " ").slice(0, 96);
            return `
              <button type="button" class="comm-blog-card" data-open-blog="${SEC.escapeHtml(b.id)}">
                ${cover ? `<img class="comm-blog-cover" src="${SEC.escapeHtml(cover)}" alt="${SEC.escapeHtml(b.title)}" loading="lazy" />` : ""}
                <div class="comm-blog-body">
                  <div class="comm-author-row">
                    <div style="display:flex;gap:5px;align-items:center;"><span class="comm-cat-badge">${SEC.escapeHtml(b.category || "ブログ")}</span>${b.isEditorial || b.authorName === "EN•joy 公式編集部" ? `<span class="comm-cat-badge" style="background:#ebf1ed;color:#3d5245;">公式編集部</span>` : ""}</div>
                    <span class="muted-text">${SEC.escapeHtml(b.time || "")}</span>
                  </div>
                  <h3 class="comm-blog-title">${SEC.escapeHtml(b.title)}</h3>
                  <p class="comm-blog-excerpt">${SEC.escapeHtml(excerpt)}</p>
                  <div class="comm-author-meta">${SEC.escapeHtml(b.authorName || "メンバー")} ・ ${SEC.escapeHtml(b.authorArea || "")}</div>
                </div>
              </button>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function buildAff50Html(items) {
    const banner = `
      <div class="comm-aff-notice">
        <span class="muted-text" style="font-size:11.5px;">※楽天・Amazonアフィリエイト（PR）を含み、収益の50%を共創コミュニティへ還元します。</span>
        <button type="button" class="btn btn-soft btn-sm" style="min-height:30px;padding:4px 10px;font-size:11.5px;" id="commOpenMenuForAffBtn">ID設定</button>
      </div>
    `;

    if (!items.length) {
      return `
        ${banner}
        <div class="home-empty-card">
          <p style="margin:0;font-weight:800;">50:50 おすすめ紹介がまだありません</p>
          <p class="muted-text" style="margin:0;">実際に使って良かった調味料・小ロット包材・調理道具の楽天/Amazonリンクを共有できます。</p>
          <button type="button" class="btn btn-primary btn-sm" data-open-kind="aff50">おすすめアイテムを投稿する</button>
        </div>
      `;
    }

    return `
      ${banner}
      <div class="comm-feed-list">
        ${items
          .map((it) => {
            const safeUrl = SEC.sanitizeUrl(it.productUrl || "");
            return `
              <article class="comm-aff-card">
                <div class="comm-author-row">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span class="comm-aff-platform">${SEC.escapeHtml(it.platform || "楽天・Amazon")}</span>
                    <span class="comm-cat-badge">${SEC.escapeHtml(it.category || "おすすめ")}</span>
                  </div>
                  <span class="muted-text">${SEC.escapeHtml(it.time || "")}</span>
                </div>

                <h3 class="comm-blog-title" style="font-size:calc(15px * var(--font-scale));">${SEC.escapeHtml(it.title)}</h3>
                <p class="comm-tweet-body" style="font-size:calc(13.5px * var(--font-scale));">${renderTextWithHashtags(it.body || "")}</p>

                <div class="comm-author-row" style="padding-top:6px;border-top:1px solid var(--line);">
                  <span class="comm-author-meta">紹介：${SEC.escapeHtml(it.authorName || "メンバー")}</span>
                  ${
                    safeUrl
                      ? `<a class="comm-aff-link-btn" data-aff-click="${SEC.escapeHtml(it.id)}::${SEC.escapeHtml(it.category || "")}" href="${SEC.escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer sponsored">${SEC.escapeHtml(it.platform || "商品")}で見る ↗</a>`
                      : ""
                  }
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 5. モーダル群（投稿＆電波保護 / ブログ閲覧 / コメント）
  // ---------------------------------------------------------
  function buildNetworkBannerHtml() {
    const net = STORE.getNetworkStatus();
    const cls = net.level === "offline" ? "is-offline" : net.level === "weak" ? "is-weak" : "is-good";
    const icon = net.level === "offline" ? "📵" : net.level === "weak" ? "📶" : "🟢";
    return `
      <div class="comm-net-bar ${cls}" id="commComposerNetBar">
        <div>
          <div>${icon} ${SEC.escapeHtml(net.label)}</div>
          <div style="font-size:11px;font-weight:700;opacity:0.86;">${SEC.escapeHtml(net.detail)}</div>
        </div>
      </div>
    `;
  }

  function openPostComposerModal(initialKind) {
    const backup = STORE.getComposerBackup();
    let kind = backup?.kind || initialKind || mainSubTab;
    if (!["tweet", "blog", "aff50"].includes(kind)) kind = "tweet";

    const renderComposer = () => {
      const curBackup = STORE.getComposerBackup();
      const same = curBackup?.kind === kind;
      const titleVal = same ? (curBackup.title || "") : "";
      const bodyVal = same ? (curBackup.body || "") : "";
      const catVal = same ? (curBackup.category || "none") : "none";
      const urlVal = same ? (curBackup.productUrl || "") : "";
      const net = STORE.getNetworkStatus();

      const modalTitle =
        kind === "blog"
          ? "ブログを書く（つぶやきへ1行自動連動）"
          : kind === "aff50"
            ? "50:50 おすすめ商品を共有（楽天・Amazon）"
            : "つぶやきを投稿";

      SHELL.openModal(
        modalTitle,
        `
          ${buildNetworkBannerHtml()}

          <div class="comm-seg" style="width:100%;display:grid;grid-template-columns:repeat(3,1fr);">
            <button type="button" class="comm-seg-btn ${kind === "tweet" ? "active" : ""}" data-comp-kind="tweet">つぶやき</button>
            <button type="button" class="comm-seg-btn ${kind === "blog" ? "active" : ""}" data-comp-kind="blog">ブログ</button>
            <button type="button" class="comm-seg-btn ${kind === "aff50" ? "active" : ""}" data-comp-kind="aff50">50:50紹介</button>
          </div>

          ${
            kind === "blog"
              ? `
            <div>
              <label for="commBlogTitleIn" style="display:block;font-weight:800;margin-bottom:4px;">記事タイトル</label>
              <input id="commBlogTitleIn" class="field-input" type="text" maxlength="80" value="${SEC.escapeHtml(titleVal)}" placeholder="例：規格外みかん50kgがシロップになるまで" />
            </div>
            <div>
              <label for="commBlogCatIn" style="display:block;font-weight:800;margin-bottom:4px;">テーマ（任意）</label>
              <input id="commBlogCatIn" class="field-input" type="text" maxlength="20" value="${SEC.escapeHtml(catVal === "none" ? "" : catVal)}" placeholder="例：開発レポ、農園日記、マルシェ日記" />
            </div>
          `
              : kind === "aff50"
                ? `
            <div>
              <label for="commAffTitleIn" style="display:block;font-weight:800;margin-bottom:4px;">商品名・資材名</label>
              <input id="commAffTitleIn" class="field-input" type="text" maxlength="80" value="${SEC.escapeHtml(titleVal)}" placeholder="例：窓付きクラフトスタンド袋（50枚入）" />
            </div>
            <div>
              <label for="commAffUrlIn" style="display:block;font-weight:800;margin-bottom:4px;">楽天 または Amazon の商品URL（https://...）</label>
              <input id="commAffUrlIn" class="field-input" type="url" value="${SEC.escapeHtml(urlVal)}" placeholder="https://..." />
            </div>
            <div>
              <label for="commAffCatIn" style="display:block;font-weight:800;margin-bottom:4px;">ジャンル</label>
              <select id="commAffCatIn" class="field-select">
                <option value="小ロット包材" ${catVal === "小ロット包材" ? "selected" : ""}>小ロット包材・ラベル</option>
                <option value="調味料・食材" ${catVal === "調味料・食材" ? "selected" : ""}>調味料・こだわり食材</option>
                <option value="調理・加工道具" ${catVal === "調理・加工道具" ? "selected" : ""}>調理・加工・計測道具</option>
                <option value="おすすめ愛用品" ${catVal === "おすすめ愛用品" ? "selected" : ""}>おすすめ愛用品</option>
              </select>
            </div>
          `
                : `
            <div>
              <label for="commTweetCatSel" style="display:block;font-weight:800;margin-bottom:4px;">カテゴリ（つけなくてもOK）</label>
              <select id="commTweetCatSel" class="field-select">
                <option value="none" ${catVal === "none" ? "selected" : ""}>カテゴリなし</option>
                <option value="want" ${catVal === "want" ? "selected" : ""}>ほしい</option>
                <option value="trouble" ${catVal === "trouble" ? "selected" : ""}>困りごと</option>
                <option value="idea" ${catVal === "idea" ? "selected" : ""}>ひらめき</option>
                <option value="report" ${catVal === "report" ? "selected" : ""}>試作レポ</option>
                <option value="daily" ${catVal === "daily" ? "selected" : ""}>日常</option>
              </select>
            </div>
          `
          }

          <div>
            <label for="commBodyIn" style="display:block;font-weight:800;margin-bottom:4px;">
              ${
                kind === "blog"
                  ? "本文（行頭に「## 見出し」で見出しになります・#タグ対応）"
                  : kind === "aff50"
                    ? "使ってみた感想・おすすめポイント（#タグ対応）"
                    : "本文（#ハッシュタグ を入れると後から検索できます）"
              }
            </label>
            <textarea id="commBodyIn" class="field-textarea" rows="${kind === "blog" ? 7 : 4}" maxlength="${kind === "blog" ? 4000 : 1000}" placeholder="${kind === "blog" ? "## きっかけ\n試作のストーリーや写真を残しましょう #小ロット" : kind === "aff50" ? "実際に試作やマルシェで使って良かったポイントを共有しましょう #小ロット" : "いま考えていることや募集を書いてみましょう #北河内"}">${SEC.escapeHtml(bodyVal)}</textarea>
          </div>

          ${
            kind !== "aff50"
              ? `
            <div>
              <label for="commPhotoIn" style="display:block;font-weight:800;margin-bottom:4px;">写真（任意・自動でWebP軽量化＆EXIF位置情報除去）</label>
              <input id="commPhotoIn" class="field-input" type="file" accept="image/*" />
            </div>
          `
              : ""
          }

          ${
            kind === "aff50"
              ? `
            <button type="button" class="btn btn-primary btn-full" id="commPublishBtn">50:50 おすすめを共有する</button>
          `
              : `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" class="btn btn-soft" id="commSaveDraftBtn">下書き保存</button>
              <button type="button" class="btn btn-primary" id="commPublishBtn">
                ${net.online ? "公開する" : "オフライン（下書きへ）"}
              </button>
            </div>
          `
          }
        `,
        (bodyEl) => {
          const readForm = () => ({
            kind,
            title:
              kind === "blog"
                ? bodyEl.querySelector("#commBlogTitleIn")?.value || ""
                : kind === "aff50"
                  ? bodyEl.querySelector("#commAffTitleIn")?.value || ""
                  : "",
            category:
              kind === "blog"
                ? bodyEl.querySelector("#commBlogCatIn")?.value || "ブログ"
                : kind === "aff50"
                  ? bodyEl.querySelector("#commAffCatIn")?.value || "小ロット包材"
                  : bodyEl.querySelector("#commTweetCatSel")?.value || "none",
            productUrl: bodyEl.querySelector("#commAffUrlIn")?.value || "",
            body: bodyEl.querySelector("#commBodyIn")?.value || ""
          });

          const syncBackup = () => {
            const cur = readForm();
            if (cur.title || cur.body || cur.productUrl) STORE.saveComposerBackup(cur);
            else STORE.saveComposerBackup(null);
          };

          bodyEl.querySelectorAll("input, textarea, select").forEach((el) => {
            if (el.type === "file") return;
            el.addEventListener("input", syncBackup);
            el.addEventListener("change", syncBackup);
          });

          const onNetChange = () => {
            const bar = bodyEl.querySelector("#commComposerNetBar");
            if (!bar || !document.body.contains(bar)) {
              window.removeEventListener("online", onNetChange);
              window.removeEventListener("offline", onNetChange);
              return;
            }
            bar.outerHTML = buildNetworkBannerHtml();
          };
          window.addEventListener("online", onNetChange);
          window.addEventListener("offline", onNetChange);

          bodyEl.querySelectorAll("[data-comp-kind]").forEach((btn) => {
            btn.addEventListener("click", () => {
              syncBackup();
              kind = btn.getAttribute("data-comp-kind") || "tweet";
              renderComposer();
            });
          });

          bodyEl.querySelector("#commSaveDraftBtn")?.addEventListener("click", async () => {
            const form = readForm();
            const file = bodyEl.querySelector("#commPhotoIn")?.files?.[0];
            let photoUrl = "";
            if (file) {
              try {
                const { blob } = await SEC.convertImageToSafeWebP(file);
                photoUrl = await new Promise((res) => {
                  const r = new FileReader();
                  r.onload = () => res(String(r.result || ""));
                  r.readAsDataURL(blob);
                });
              } catch {}
            }
            const res = STORE.saveDraft({ ...form, photoUrl });
            if (res.ok) {
              STORE.saveComposerBackup(null);
              SHELL.closeModal();
              SHELL.showToast("下書きへ保存しました（ホームの「下書き」からいつでも再開できます）");
            } else {
              SHELL.showToast(res.error || "下書きを保存できませんでした");
            }
          });

          bodyEl.querySelector("#commPublishBtn")?.addEventListener("click", async () => {
            const form = readForm();
            const file = bodyEl.querySelector("#commPhotoIn")?.files?.[0] || null;
            let res;
            if (kind === "blog") res = await STORE.postCommunityBlog({ ...form, file });
            else if (kind === "aff50") res = await STORE.postCommunityAffItem(form);
            else res = await STORE.postCommunityTweet({ ...form, file });

            if (res.ok) {
              mainSubTab = kind;
              SHELL.closeModal();
              SHELL.showToast(
                kind === "blog"
                  ? "ブログを公開しました！つぶやきにも1行お知らせを紐づけました"
                  : kind === "aff50"
                    ? "50:50 おすすめ商品を共有しました！"
                    : "つぶやきを投稿しました！"
              );
              await renderCommunity();
            } else if (res.savedAsDraft) {
              SHELL.closeModal();
              SHELL.showToast(res.error);
            } else {
              SHELL.showToast(res.error || "投稿できませんでした");
            }
          });
        }
      );
    };

    renderComposer();
  }

  function openBlogReaderModal(blog) {
    if (!blog) return;
    const cover = safeImgSrc(blog.coverUrl);
    SHELL.openModal(
      blog.title || "ブログ記事",
      `
        <div class="comm-blog-reader">
          ${cover ? `<img src="${SEC.escapeHtml(cover)}" alt="" style="width:100%;border-radius:14px;display:block;border:1px solid var(--line);" />` : ""}
          <div class="comm-author-row">
            <span class="comm-cat-badge">${SEC.escapeHtml(blog.category || "ブログ")}</span>
            <span class="muted-text">${SEC.escapeHtml(blog.authorName)} ・ ${SEC.escapeHtml(blog.time || "")}</span>
          </div>
          ${renderBlogBodyHtml(blog.body)}
          ${(() => {
            const blob = `${blog.title || ""} ${(blog.tags || []).join(" ")} ${blog.body || ""}`;
            const shunList = ["大根", "白菜", "みかん", "ほうれん草", "ブロッコリー", "れんこん", "ゆず", "ぶり", "鮭", "トマト", "りんご", "キャベツ"];
            const hitIng = shunList.find((w) => blob.includes(w)) || "";
            const isMakerTopic = /マルシェ|小ロット|平袋|包材|ラベル|乾燥|シロップ|試作|原価/.test(blob);
            const catItems = STORE.getAffiliateCatalog ? STORE.getAffiliateCatalog(isMakerTopic ? "maker" : "home") : [];
            const pickAff = catItems[0];
            return `
              <div class="card" style="margin-top:8px;padding:12px;background:linear-gradient(145deg,#FFFDF9,#F4F8F5);border:1.5px solid #BFD3C6;display:grid;gap:8px;">
                <strong style="font-size:13px;color:#1F3A2C;">🍳 読んで終わりにしない！EN•joy 実践アクション</strong>
                <button type="button" class="btn btn-primary btn-sm" id="blogDualDeckBtn" data-blog-ing="${SEC.escapeHtml(hitIng)}">
                  🃏 ${hitIng ? `「${SEC.escapeHtml(hitIng)}」を栄養ランクSで完食する献立デッキを組む` : "旬食材をムダなく完食する献立デッキを組む"} ➔
                </button>
                ${pickAff ? `
                  <a href="${SEC.escapeHtml(pickAff.url)}" target="_blank" rel="noopener noreferrer sponsored" data-blog-aff="${SEC.escapeHtml(pickAff.id)}"
                     style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 10px;border-radius:10px;background:#FFFFFF;border:1.5px solid #E5D2C0;text-decoration:none;color:var(--ink);">
                    <div style="min-width:0;flex:1;">
                      <span class="season-badge is-orange">${SEC.escapeHtml(pickAff.badge)}（PR）</span>
                      <strong style="font-size:12px;display:block;margin-top:2px;">${SEC.escapeHtml(pickAff.title)}</strong>
                    </div>
                    <span style="font-size:11.5px;font-weight:900;color:#7C2D12;white-space:nowrap;">見る ↗</span>
                  </a>
                ` : ""}
              </div>
            `;
          })()}
        </div>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#blogDualDeckBtn")?.addEventListener("click", async (ev) => {
          const ing = ev.currentTarget.getAttribute("data-blog-ing") || "";
          if (ing && STORE.saveMealBuilderDraft) {
            const cur = STORE.getMealBuilderDraft ? STORE.getMealBuilderDraft() : {};
            STORE.saveMealBuilderDraft({ ...cur, axisKey: ing, seasonalIngs: [ing], active: true });
          }
          SHELL.closeModal();
          await SHELL.switchTab("season");
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent("enjoy:navigate", { detail: { tab: "season", action: "startBuilder" } }));
          }, 50);
        });
        bodyEl.querySelectorAll("[data-blog-aff]").forEach((a) => {
          a.addEventListener("click", () => STORE.recordAffiliateClick?.(a.getAttribute("data-blog-aff"), "community_blog"));
        });
        bodyEl.querySelectorAll("[data-pick-tag]").forEach((btn) => {
          btn.addEventListener("click", () => {
            activeTag = btn.getAttribute("data-pick-tag") || "";
            SHELL.closeModal();
            renderCommunity();
          });
        });
      }
    );
  }

  function openTweetCommentsModal(tweet) {
    if (!tweet) return;
    const comments = Array.isArray(tweet.comments) ? tweet.comments : [];
    SHELL.openModal(
      "コメント",
      `
        <div class="card" style="background:var(--surface-soft);">
          <div style="font-weight:900;font-size:13px;margin-bottom:4px;">${SEC.escapeHtml(tweet.authorName)}</div>
          <p class="comm-tweet-body" style="font-size:13px;">${SEC.escapeHtml(tweet.body)}</p>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${
            comments.length
              ? comments
                  .map(
                    (c) => `
                    <div class="card" style="padding:10px 12px;">
                      <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:3px;">
                        <strong>${SEC.escapeHtml(c.author)}</strong>
                        <span class="muted-text">${SEC.escapeHtml(c.time || "")}</span>
                      </div>
                      <div style="font-size:13px;">${SEC.escapeHtml(c.body)}</div>
                    </div>
                  `
                  )
                  .join("")
              : `<div class="muted-text" style="text-align:center;padding:8px;">最初のコメントを送ってみましょう</div>`
          }
        </div>

        <div class="comm-search-row">
          <input id="commCommentIn" class="field-input" type="text" maxlength="300" placeholder="ひとことコメントを書く" />
          <button type="button" class="btn btn-primary btn-sm" id="commCommentSend">送信</button>
        </div>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#commCommentSend")?.addEventListener("click", async () => {
          const val = bodyEl.querySelector("#commCommentIn")?.value || "";
          const res = STORE.addTweetComment(tweet.id, val);
          if (res.ok) {
            SHELL.closeModal();
            SHELL.showToast("コメントを送信しました");
            await renderCommunity();
          } else {
            SHELL.showToast(res.error || "送信できませんでした");
          }
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 6. メイン描画 ＆ A案タブ再タップぐるぐる切替登録
  // ---------------------------------------------------------
  async function renderCommunity() {
    const container = document.getElementById("view-community");
    if (!container) return;

    const data = await STORE.getCommunityData();
    const likedTweets = data.likedTweetIds || [];
    const seededTweets = data.seededTweetIds || [];
    const popularTags = collectPopularTags(data.tweets, data.blogs, data.affItems);

    const visibleTweets = filterTweets(data.tweets);
    const visibleBlogs = filterBlogs(data.blogs);
    const visibleAff = filterAffItems(data.affItems);

    const visibleCount =
      mainSubTab === "tweet"
        ? visibleTweets.length
        : mainSubTab === "blog"
          ? visibleBlogs.length
          : visibleAff.length;

    const listHtml =
      mainSubTab === "tweet"
        ? buildTweetsHtml(visibleTweets, likedTweets, seededTweets)
        : mainSubTab === "blog"
          ? buildBlogsHtml(visibleBlogs)
          : buildAff50Html(visibleAff);

    container.innerHTML = `
      <div class="comm-wrap">
        <div class="comm-tabs" role="tablist" aria-label="みんなタブ">
          <button type="button" role="tab" class="comm-tab ${mainSubTab === "tweet" ? "active" : ""}" data-comm-tab="tweet" aria-selected="${mainSubTab === "tweet" ? "true" : "false"}">つぶやき</button>
          <button type="button" role="tab" class="comm-tab ${mainSubTab === "blog" ? "active" : ""}" data-comm-tab="blog" aria-selected="${mainSubTab === "blog" ? "true" : "false"}">ブログ</button>
          <button type="button" role="tab" class="comm-tab ${mainSubTab === "aff50" ? "active" : ""}" data-comm-tab="aff50" aria-selected="${mainSubTab === "aff50" ? "true" : "false"}">50:50</button>
        </div>

        ${buildToolbar(visibleCount, countActiveFilters())}
        ${buildSearchPanel(popularTags)}
        ${buildActivePills()}
        ${buildZeroSecPollHtml(data.polls)}
        ${listHtml}
      </div>
    `;

    // 1階層目タブ切替
    container.querySelectorAll("[data-comm-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-comm-tab");
        if (["tweet", "blog", "aff50"].includes(next)) {
          mainSubTab = next;
          renderCommunity();
        }
      });
    });

    // 検索パネル開閉・実行
    container.querySelector("#commToggleSearch")?.addEventListener("click", () => {
      searchOpen = !searchOpen;
      renderCommunity();
    });

    mountCommunityAiDraftBar(container);
    const qIn = container.querySelector("#commQueryIn");
    const applyCommQuery = (val) => {
      queryText = String(val || "");
      const qClean = queryText.trim();
      if (qClean) {
        const hits = mainSubTab === "tweet" ? filterTweets(data.tweets).length : mainSubTab === "blog" ? filterBlogs(data.blogs).length : filterAffItems(data.affItems).length;
        if (hits === 0) STORE.recordUserSignal?.("comm_zero_hit_search", { tab: "community", tag: qClean.slice(0, 40) });
      }
      renderCommunity();
    };
    container.querySelector("#commSearchApply")?.addEventListener("click", () => applyCommQuery(qIn?.value));
    qIn?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") applyCommQuery(qIn.value);
    });

    container.querySelectorAll("[data-tweet-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        tweetCategory = btn.getAttribute("data-tweet-cat") || "all";
        renderCommunity();
      });
    });

    container.querySelectorAll("[data-pick-tag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = btn.getAttribute("data-pick-tag") || "";
        activeTag = activeTag === picked ? "" : picked;
        renderCommunity();
      });
    });

    container.querySelectorAll("[data-clear-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-clear-filter");
        if (k === "all" || k === "query") queryText = "";
        if (k === "all" || k === "cat") tweetCategory = "all";
        if (k === "all" || k === "tag") activeTag = "";
        renderCommunity();
      });
    });

    // 投稿・ブログ閲覧・リアクション・ID設定
    container.querySelectorAll("[data-cpoll-vote]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const [pid, key] = String(btn.getAttribute("data-cpoll-vote") || "").split("::");
        await STORE.voteCommunityPoll?.(pid, key);
        pinnedPollId = pid;
        SHELL.showToast("🗳️ 0秒投票ありがとうございます！");
        await renderCommunity();
      });
    });
    container.querySelector("#commNextPollBtn")?.addEventListener("click", () => {
      pinnedPollId = "";
      activePollIdx += 1;
      renderCommunity();
    });
    container.querySelectorAll("[data-cpoll-share]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pid = btn.getAttribute("data-cpoll-share") || "";
        const shareUrl = `${window.location.origin}${window.location.pathname}?tab=community&open=${encodeURIComponent(pid)}`;
        try {
          await navigator.clipboard.writeText(shareUrl);
          SHELL.showToast("🔗 0秒ゲスト投票URLをコピーしました！（SNSやLINEに貼れます）");
        } catch {
          SHELL.showToast(shareUrl);
        }
      });
    });
    container.querySelectorAll("[data-cpoll-deck]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const ing = btn.getAttribute("data-cpoll-deck") || "";
        if (ing && STORE.saveMealBuilderDraft) {
          const cur = STORE.getMealBuilderDraft ? STORE.getMealBuilderDraft() : {};
          STORE.saveMealBuilderDraft({ ...cur, axisKey: ing, seasonalIngs: [ing], active: true });
        }
        await SHELL.switchTab("season");
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent("enjoy:navigate", { detail: { tab: "season", action: "startBuilder" } }));
        }, 50);
      });
    });
    container.querySelector("#commPollLoginHookBtn")?.addEventListener("click", () => {
      document.getElementById("headerMenuBtn")?.click();
    });

    container.querySelector("#commOpenPostBtn")?.addEventListener("click", () => openPostComposerModal(mainSubTab));
    container.querySelectorAll("[data-open-kind]").forEach((btn) => {
      btn.addEventListener("click", () => openPostComposerModal(btn.getAttribute("data-open-kind")));
    });

    container.querySelectorAll("[data-open-blog]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-open-blog");
        const found = (data.blogs || []).find((b) => b.id === id);
        if (found) {
          STORE.recordUserSignal?.("comm_open_blog", { tab: "community", targetId: id, tag: found.category || "" });
          openBlogReaderModal(found);
        } else SHELL.showToast("ブログ記事が見つかりませんでした");
      });
    });

    container.querySelectorAll("[data-react-like]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.getAttribute("data-react-like");
        const r = STORE.toggleTweetReaction(tid, "like");
        if (r?.active) STORE.recordUserSignal?.("comm_react_like", { tab: "community", targetId: tid });
        renderCommunity();
      });
    });
    container.querySelectorAll("[data-react-seed]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.getAttribute("data-react-seed");
        const r = STORE.toggleTweetReaction(tid, "seed");
        if (r?.active) STORE.recordUserSignal?.("comm_react_seed", { tab: "community", targetId: tid });
        renderCommunity();
      });
    });
    container.querySelectorAll("[data-aff-click]").forEach((el) => {
      el.addEventListener("click", () => {
        const [aid, cat] = String(el.getAttribute("data-aff-click") || "").split("::");
        STORE.recordUserSignal?.("comm_aff50_click", { tab: "community", targetId: aid, tag: cat || "" });
      });
    });
    container.querySelectorAll("[data-open-comments]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-open-comments");
        const found = (data.tweets || []).find((t) => t.id === id);
        if (found) openTweetCommentsModal(found);
      });
    });

    container.querySelector("#commOpenMenuForAffBtn")?.addEventListener("click", () => {
      document.getElementById("headerMenuBtn")?.click();
    });
  }

  // A案：最上部で「みんな」タブを再タップすると つぶやき → ブログ → 50:50 がぐるぐる回る
  if (typeof SHELL.registerSubTabCycler === "function") {
    SHELL.registerSubTabCycler("community", () => {
      const order = ["tweet", "blog", "aff50"];
      const nextIdx = (order.indexOf(mainSubTab) + 1) % order.length;
      mainSubTab = order[nextIdx];
      renderCommunity();
    });
  }

  window.addEventListener("enjoy:deeplink", async (e) => {
    if (e.detail?.tab !== "community" || !e.detail?.open) return;
    const data = await STORE.getCommunityData();
    const hitPoll = (data.polls || []).find((p) => p.id === e.detail.open);
    if (hitPoll) {
      mainSubTab = "tweet";
      pinnedPollId = hitPoll.id;
      await renderCommunity();
      return;
    }
    const hitBlog = (data.blogs || []).find((b) => b.id === e.detail.open);
    if (hitBlog) {
      mainSubTab = "blog";
      await renderCommunity();
      openBlogReaderModal(hitBlog);
    }
  });

  function mountCommunityAiDraftBar(container) {
    if (!container || container.querySelector("#commAiDraftBtn")) return;
    const qIn = container.querySelector("#commQueryIn");
    if (!qIn) return;
    const hostCard = qIn.closest(".card") || qIn.parentElement;
    if (!hostCard) return;

    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;justify-content:flex-end;margin-top:6px;";
    wrap.innerHTML = `<button type="button" class="season-btn-sm" id="commAiDraftBtn" style="background:#f4f8f5;border-color:#bfd3c6;color:#2f4136;font-weight:800;">✨ AI投稿・ブログ下書きアシスト (1pt)</button>`;
    hostCard.appendChild(wrap);

    wrap.querySelector("#commAiDraftBtn")?.addEventListener("click", () => {
      SHELL.openModal(
        "✨ 専任ビルダーAI：投稿・ブログ下書きアシスト (1pt)",
        `
          <div style="display:grid;gap:10px;">
            <p class="muted-text" style="margin:0;font-size:12px;">
              書きたい出来事や食材・道具メモを1行入れると、温かく読みやすい下書きを作ります（50:50紹介を選ぶとステマ規制対応の【PR】表記を自動付与します）。
            </p>
            <select id="commAiKindSel" class="field-input">
              <option value="tweet">💬 つぶやき（140〜180字目安）</option>
              <option value="blog">📖 ブログ記事（タイトル＋本文）</option>
              <option value="aff50">🛍️ 50:50 おすすめ道具・資材紹介（【PR】自動明記）</option>
            </select>
            <textarea id="commAiSeedText" class="field-textarea" rows="3" placeholder="例：北河内の直売所で曲がりきゅうりと完熟みかんをゲット！平袋でドライフルーツ試作中"></textarea>
            <button type="button" class="btn btn-primary btn-full" id="commAiRunBtn">✨ 下書きを生成する (1pt)</button>
            <div id="commAiResultBox"></div>
          </div>
        `,
        (bodyEl) => {
          bodyEl.querySelector("#commAiRunBtn")?.addEventListener("click", async (ev) => {
            const memo = String(bodyEl.querySelector("#commAiSeedText")?.value || "").trim();
            const kind = String(bodyEl.querySelector("#commAiKindSel")?.value || "tweet");
            if (!memo) {
              SHELL.showToast("ひとことメモを入力してください");
              return;
            }
            const btn = ev.currentTarget;
            btn.disabled = true;
            btn.textContent = "✨ AIが下書きを作成中...";
            const res = await STORE.callAiGateway?.("community_draft", {
              postKind: kind,
              requirePrDisclosure: kind === "aff50",
              userMemo: memo
            });
            btn.disabled = false;
            btn.textContent = "✨ 下書きを再生成する (1pt)";
            if (!res?.ok) {
              SHELL.showToast(res?.message || "AI呼び出しに失敗しました");
              return;
            }
            const d = res.data || {};
            const tags = Array.isArray(d.suggestedTags) ? d.suggestedTags.map((t) => `#${t}`).join(" ") : "";
            const combined = `${d.title ? `【${d.title}】\n` : ""}${d.draftBody || ""}${tags ? `\n${tags}` : ""}`.trim();
            const box = bodyEl.querySelector("#commAiResultBox");
            if (box) {
              box.innerHTML = `
                <div class="card" style="padding:10px;background:#faf8f4;display:grid;gap:8px;">
                  <textarea id="commAiOutArea" class="field-textarea" rows="6">${SEC.escapeHtml(combined)}</textarea>
                  <button type="button" class="btn btn-soft btn-full" id="commAiCopyBtn">📋 下書きをコピーして投稿画面で使う</button>
                </div>
              `;
              box.querySelector("#commAiCopyBtn")?.addEventListener("click", async () => {
                const val = box.querySelector("#commAiOutArea")?.value || combined;
                try {
                  await navigator.clipboard.writeText(val);
                  SHELL.showToast("📋 コピーしました！投稿フォームに貼り付けて使えます");
                } catch {
                  box.querySelector("#commAiOutArea")?.select();
                  SHELL.showToast("テキストを選択しました（Ctrl+Cでコピー）");
                }
              });
            }
          });
        }
      );
    });
  }

  window.addEventListener("enjoy:navigate", async (e) => {
    if (e.detail?.tab !== "community") return;
    if (e.detail.subTab) { mainSubTab = e.detail.subTab; await renderCommunity(); }
    if (e.detail.action === "compose") { openPostComposerModal(e.detail.kind || mainSubTab); }
  });

  SHELL.registerViewRenderer("community", renderCommunity);
})();