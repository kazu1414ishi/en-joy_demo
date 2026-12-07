/* =========================================================
   EN•joy Base Common Security (js/base_common_security.js)
   ・DATA_SCOPE（4区分：PUBLIC / TEAM_ONLY / MATCHED_ONLY / RESERVED_ONLY）
   ・XSS / URL / プロトタイプ汚染防御・GPS粗丸め
   ・Canvas 自動WebP変換（幅800px以下・品質0.80・EXIF物理除去）
   ・AI安全ガード（PII自動マスク・食品表示承認ロック・1日上限＆3秒冷却）
   ・平文管理人PINは一切持たず、is_admin 権限のみで判定
   ========================================================= */

(function () {
  "use strict";

  const CFG = window.ENJOY_CONFIG;

  // 1. データ6区分＋端末限定（LOCAL_ONLY）ポリシー
  const DATA_SCOPE = Object.freeze({
    PUBLIC: "PUBLIC",
    TEAM_ONLY: "TEAM_ONLY",
    MATCHED_ONLY: "MATCHED_ONLY",
    RESERVED_ONLY: "RESERVED_ONLY",
    USER_ONLY: "USER_ONLY",
    SYSTEM_ADMIN: "SYSTEM_ADMIN",
    LOCAL_ONLY: "LOCAL_ONLY"
  });

  // 2. HTMLエスケープ・入力サニタイズ・URL検証
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizePlainText(str, maxLen = 2000) {
    return String(str ?? "")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .replace(/javascript\s*:/gi, "blocked:")
      .replace(/</g, "＜")
      .replace(/>/g, "＞")
      .trim()
      .slice(0, maxLen);
  }

  function sanitizeUrl(url) {
    const raw = String(url ?? "").trim();
    if (!raw) return "";
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.href;
      }
    } catch {
      return "";
    }
    return "";
  }

  // バックアップ復元時のプロトタイプ汚染キー検査
  function hasDangerousKeys(obj) {
    if (!obj || typeof obj !== "object") return false;
    for (const k of Object.keys(obj)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") {
        return true;
      }
      if (typeof obj[k] === "object" && hasDangerousKeys(obj[k])) {
        return true;
      }
    }
    return false;
  }

  // 地図プライバシー：座標を小数第3位（約100m）へ丸める
  function roundCoarseCoord(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return null;
    return Math.round(n * 1000) / 1000;
  }

  // 管理人判定（平文PIN廃止・Supabase users_profiles.is_admin のみ信頼）
  function isAdminProfile(profile) {
    return Boolean(profile && profile.is_admin === true);
  }

  // 3. 画像アップロード前処理（幅800px以下・WebP化・EXIF位置情報を物理除去）
  function convertImageToSafeWebP(file) {
    const maxW = CFG?.LIMITS?.IMAGE_MAX_WIDTH || 800;
    const quality = CFG?.LIMITS?.IMAGE_WEBP_QUALITY || 0.8;

    return new Promise((resolve, reject) => {
      if (!file || !String(file.type || "").startsWith("image/")) {
        reject(new Error("画像ファイルを選択してください"));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("画像の変換に失敗しました"));
        img.onload = () => {
          const scale = Math.min(1, maxW / Math.max(1, img.width));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);

          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error("WebP変換に失敗しました"));
                return;
              }
              resolve({ blob, width: w, height: h, mime: "image/webp" });
            },
            "image/webp",
            quality
          );
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // 4. AI安全ガード（Human-in-the-Loop）
  let lastAiCallAt = 0;

  function todayYmd() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function maskSensitiveInfo(text) {
    let s = String(text ?? "");
    let maskedCount = 0;
    const replaceWith = (re, tag) => {
      s = s.replace(re, () => {
        maskedCount += 1;
        return tag;
      });
    };
    replaceWith(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[メール非公開]");
    replaceWith(/(?:0\d{1,4}-\d{1,4}-\d{3,4}|0[789]0\d{8}|0\d{9})/g, "[電話番号非公開]");
    replaceWith(/〒?\s?\d{3}-\d{4}/g, "[郵便番号非公開]");
    replaceWith(/\d+丁目\d+番(?:\d+号)?/g, "[番地非公開]");
    replaceWith(/(?<![0-9/])\d{1,4}-\d{1,4}-\d{1,4}(?![0-9/])/g, "[番地非公開]");
    return { maskedText: s, maskedCount };
  }

  function loadAiQuota() {
    const key = CFG?.PREF_KEYS?.AI_QUOTA || "enjoy_ai_quota_v1";
    const today = todayYmd();
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "null");
      if (parsed && parsed.date === today) return parsed;
    } catch {
      /* ignore */
    }
    return { date: today, used: 0 };
  }

  function consumeAiQuota() {
    const limit = CFG?.LIMITS?.AI_DAILY_MAX || 20;
    const cooldown = CFG?.LIMITS?.AI_COOLDOWN_MS || 3000;
    const key = CFG?.PREF_KEYS?.AI_QUOTA || "enjoy_ai_quota_v1";
    const now = Date.now();

    if (now - lastAiCallAt < cooldown) {
      return {
        ok: false,
        reason: "cooldown",
        message: "少し時間をあけて（3秒後）お試しください"
      };
    }

    const q = loadAiQuota();
    if (q.used >= limit) {
      return {
        ok: false,
        reason: "limit",
        message: `本日のAI利用上限（${limit}回）に達しました。手動入力は引き続きご利用いただけます`
      };
    }

    q.used += 1;
    lastAiCallAt = now;
    try {
      localStorage.setItem(key, JSON.stringify(q));
    } catch {
      /* ignore */
    }
    return { ok: true, used: q.used, remain: limit - q.used };
  }

  function getAiQuotaStatus() {
    const limit = CFG?.LIMITS?.AI_DAILY_MAX || 20;
    const q = loadAiQuota();
    return { used: q.used, limit, remain: Math.max(0, limit - q.used) };
  }

  // 食品表示・アレルゲンのAI下書き未承認チェック（1件でもあれば巣立ち公開をブロック）
  function countUnapprovedAiLegal(legalItems) {
    if (!Array.isArray(legalItems)) return 0;
    return legalItems.filter((item) => item && item.aiDraft === true && item.humanApproved !== true).length;
  }

  // 5. 残留 localStorage の安全掃除（Supabase認証 sb-* と許可キーは必ず保護）
  function sweepLegacyLocalStorage() {
    const env = window.ENJOY_ENV;
    if (!env) return 0;
    let removed = 0;
    try {
      const keys = Object.keys(localStorage);
      keys.forEach((k) => {
        if (env.isProtectedAuthKey(k) || env.isAllowedPrefKey(k)) return;
        localStorage.removeItem(k);
        removed += 1;
      });
    } catch {
      /* ignore */
    }
    return removed;
  }

  window.ENJOY_SECURITY = Object.freeze({
    DATA_SCOPE,
    escapeHtml,
    sanitizePlainText,
    sanitizeUrl,
    hasDangerousKeys,
    roundCoarseCoord,
    isAdminProfile,
    convertImageToSafeWebP,
    maskSensitiveInfo,
    consumeAiQuota,
    getAiQuotaStatus,
    countUnapprovedAiLegal,
    sweepLegacyLocalStorage
  });
})();