/* ========== FLASHCARD PRO — FSRS-5 ADAPTIVE SRS ENGINE & HELPERS ========== */
(function (root) {
  'use strict';

  const DAY = 86400000;
  const MAX_INTERVAL = 365;

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function now() {
    return Date.now();
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function debounce(fn, ms) {
    let timer = null;
    return function () {
      const ctx = this;
      const args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(ctx, args);
      }, ms);
    };
  }

  function foldVi(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  /** Local timezone YYYY-MM-DD (prevents UTC midnight shift in UTC+7) */
  function localDateKey(ts) {
    const d = ts ? new Date(ts) : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  /* ========== CARD STATUS & INTERVAL FORMATTING ========== */
  function getCardStatus(card) {
    if (!card || !card.reps || card.reps === 0) return 'new';
    if ((card.interval || 0) >= 14 && (card.reps || 0) >= 3) return 'mastered';
    if (card.reps >= 3 && (card.interval || 0) >= 6) return 'mastered';
    return 'learning';
  }

  function getStatusLabel(status) {
    return { new: 'Mới', learning: 'Đang học', mastered: 'Đã thuộc' }[status] || 'Mới';
  }

  function isDue(card) {
    if (!card) return false;
    if (getCardStatus(card) === 'new') return true;
    return !card.nextReview || card.nextReview <= now();
  }

  function formatInterval(days) {
    if (!days || days <= 0) return '< 10 phút';
    if (days === 1) return '1 ngày';
    if (days < 7) return days + ' ngày';
    if (days === 7) return '1 tuần';
    if (days < 28) {
      const w = Math.round(days / 7);
      return w + ' tuần';
    }
    if (days < 365) {
      const m = Math.max(1, Math.round(days / 30));
      return m + ' tháng';
    }
    const yr = (days / 365).toFixed(1).replace(/\.0$/, '');
    return yr + ' năm';
  }

  function getDueLabel(card) {
    if (getCardStatus(card) === 'new') return { text: 'Mới', cls: 'due-now' };
    const diff = (card.nextReview || 0) - now();
    if (diff <= 0) return { text: 'Đến hạn', cls: 'due-now' };
    const mins = Math.round(diff / 60000);
    if (mins < 60) return { text: Math.max(1, mins) + ' phút nữa', cls: 'due-soon' };
    const hours = diff / 3600000;
    if (hours < 24) return { text: Math.round(hours) + ' giờ nữa', cls: 'due-soon' };
    const days = Math.round(diff / DAY);
    if (days === 1) return { text: 'Ngày mai', cls: 'due-later' };
    return { text: formatInterval(days) + ' nữa', cls: 'due-later' };
  }

  /* ========== FSRS-5 INSPIRED ADAPTIVE SCHEDULER ========== */
  // quality accepts either SM-2 scale (1=Again, 3=Hard, 4=Good, 5=Easy) or FSRS 1..4
  function normalizeRating(quality) {
    if (quality <= 1) return 1; // Again
    if (quality === 2 || quality === 3) return 2; // Hard
    if (quality === 4) return 3; // Good
    return 4; // Easy (5)
  }

  function createCard(front, back, extra) {
    const base = {
      id: uid(),
      front: String(front || '').trim(),
      back: String(back || '').trim(),
      ease: 2.5,
      stability: 0,
      difficulty: 5.0, // FSRS D in [1..10]
      interval: 0,
      reps: 0,
      lapses: 0,
      wrongCount: 0,
      lastReview: 0,
      nextReview: 0,
      starred: false,
      createdAt: now()
    };
    return extra ? Object.assign(base, extra) : base;
  }

  function migrateCard(raw) {
    const c = Object.assign({}, raw);
    if (!c.id) c.id = uid();
    if (typeof c.wrongCount !== 'number') c.wrongCount = c.lapses || 0;
    if (typeof c.lapses !== 'number') c.lapses = 0;
    if (typeof c.ease !== 'number' || !Number.isFinite(c.ease)) c.ease = 2.5;
    if (typeof c.interval !== 'number' || !Number.isFinite(c.interval)) c.interval = 0;
    if (typeof c.reps !== 'number' || !Number.isFinite(c.reps)) c.reps = 0;
    if (typeof c.nextReview !== 'number' || !Number.isFinite(c.nextReview)) c.nextReview = 0;
    if (typeof c.lastReview !== 'number' || !Number.isFinite(c.lastReview)) c.lastReview = 0;
    if (typeof c.stability !== 'number' || !Number.isFinite(c.stability)) {
      c.stability = c.interval > 0 ? c.interval : 0;
    }
    if (typeof c.difficulty !== 'number' || !Number.isFinite(c.difficulty)) {
      c.difficulty = clamp(10 - (c.ease - 1.3) * 3.5, 1.5, 9.5);
    }
    if (typeof c.starred !== 'boolean') c.starred = false;
    if (typeof c.front !== 'string') c.front = String(c.front || '');
    if (typeof c.back !== 'string') c.back = String(c.back || '');
    if (typeof c.createdAt !== 'number') c.createdAt = now();
    return c;
  }

  function scheduleCard(card, quality, wasIncorrectInTest) {
    const rating = wasIncorrectInTest && normalizeRating(quality) > 2 ? 2 : normalizeRating(quality);
    const ts = now();

    let S = typeof card.stability === 'number' && card.stability > 0 ? card.stability : Math.max(0, card.interval || 0);
    let D = typeof card.difficulty === 'number' ? card.difficulty : 5.0;
    let ease = typeof card.ease === 'number' ? card.ease : 2.5;
    const reps = card.reps || 0;

    if (rating === 1) {
      // Again — lapse & short relearning stability
      D = clamp(D + 0.9, 1.0, 10.0);
      ease = clamp(ease - 0.2, 1.3, 3.2);
      S = reps > 0 ? Math.max(0.4, Number((S * 0.25).toFixed(2))) : 0;
      card.reps = 0;
      card.lapses = (card.lapses || 0) + 1;
      card.stability = S;
      card.difficulty = Number(D.toFixed(2));
      card.ease = Number(ease.toFixed(2));
      card.interval = 0;
      card.lastReview = ts;
      card.nextReview = 0;
      return card;
    }

    // FSRS initial stability for first pass
    if (reps === 0 || S <= 0) {
      const initS = { 2: 1.0, 3: 2.4, 4: 4.5 };
      const initD = { 2: 6.2, 3: 5.0, 4: 3.4 };
      S = initS[rating];
      D = reps === 0 ? initD[rating] : clamp(D + (3 - rating) * 0.45, 1.0, 10.0);
    } else {
      // Elapsed days & retrievability R = (1 + elapsed / (9 * S))^-1 (FSRS power forgetting curve)
      const elapsedDays = card.lastReview > 0 ? Math.max(0.2, (ts - card.lastReview) / DAY) : Math.max(1, card.interval || S);
      const R = Math.pow(1 + elapsedDays / (9 * S), -1);

      // Update difficulty with mean reversion toward 5
      const deltaD = -0.65 * (rating - 3);
      D = clamp(D + deltaD * 0.85 + 0.08 * (5 - D), 1.0, 10.0);

      // Stability gain factor based on difficulty, current stability, and retrievability
      const hardPenalty = rating === 2 ? 0.65 : 1.0;
      const easyBonus = rating === 4 ? 1.35 : 1.0;
      const gain =
        1 +
        0.95 *
          (11 - D) *
          Math.pow(S, -0.18) *
          (Math.exp(0.95 * (1 - R)) - 1) *
          hardPenalty *
          easyBonus;

      S = clamp(S * Math.max(1.12, gain), 1, MAX_INTERVAL);
    }

    // Update SM-2 compatible ease for transparency
    const easeAdj = { 2: -0.12, 3: 0.0, 4: 0.14 }[rating];
    ease = clamp(ease + easeAdj, 1.3, 3.2);

    // Requested retention ~0.90 -> next interval ~ S days, monotonic guard
    let newInterval = clamp(Math.round(S), 1, MAX_INTERVAL);
    if (reps > 0 && newInterval <= (card.interval || 0) && (card.interval || 0) < MAX_INTERVAL) {
      newInterval = Math.min(MAX_INTERVAL, (card.interval || 0) + (rating === 4 ? 2 : 1));
    }

    card.stability = Number(S.toFixed(2));
    card.difficulty = Number(D.toFixed(2));
    card.ease = Number(ease.toFixed(2));
    card.interval = newInterval;
    card.reps = reps + 1;
    card.lastReview = ts;
    card.nextReview = ts + newInterval * DAY;
    return card;
  }

  function previewInterval(card, quality, wasIncorrectInTest) {
    if (normalizeRating(quality) === 1) return '< 10 phút';
    const clone = Object.assign({}, card);
    scheduleCard(clone, quality, wasIncorrectInTest);
    return formatInterval(clone.interval);
  }

  /* ========== CLOZE & TYPING MATCHER ========== */
  function hasCloze(text) {
    return /\{\{.+?\}\}/.test(String(text || ''));
  }

  /** Extracts cloze answer & masked prompt if {{...}} present */
  function parseCloze(text) {
    const s = String(text || '');
    const answers = [];
    const masked = s.replace(/\{\{(.+?)\}\}/g, function (_, inner) {
      const clean = inner.replace(/^c\d+::/i, '').trim();
      answers.push(clean);
      return '[ ... ]';
    });
    const revealed = s.replace(/\{\{(.+?)\}\}/g, function (_, inner) {
      return inner.replace(/^c\d+::/i, '').trim();
    });
    return {
      isCloze: answers.length > 0,
      masked: masked,
      revealed: revealed,
      answerText: answers.join(' ')
    };
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const m = [];
    for (let i = 0; i <= b.length; i++) m[i] = [i];
    for (let j = 0; j <= a.length; j++) m[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        m[i][j] =
          b[i - 1] === a[j - 1]
            ? m[i - 1][j - 1]
            : Math.min(m[i - 1][j - 1] + 1, m[i][j - 1] + 1, m[i - 1][j] + 1);
      }
    }
    return m[b.length][a.length];
  }

  function cleanAnswerToken(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/[()[\]{}.,!?;:'"“”‘’]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function checkTypingAnswer(userInput, expectedRaw) {
    const userRaw = String(userInput || '').trim();
    if (!userRaw) return { isCorrect: false, reason: 'empty' };

    const expected = String(expectedRaw || '').trim();
    const userNorm = cleanAnswerToken(userRaw);
    const expNorm = cleanAnswerToken(expected);
    if (!userNorm) return { isCorrect: false, reason: 'empty' };

    // Exact match
    if (userNorm === expNorm) return { isCorrect: true, reason: 'exact' };

    // Split multi-meaning answers by common separators (, ; / - —)
    const segments = expected
      .split(/[,;/|\n]|\s[-–—]\s/)
      .map(cleanAnswerToken)
      .filter(function (seg) { return seg.length >= 2; });

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (userNorm === seg) return { isCorrect: true, reason: 'segment' };
      const maxDist = seg.length >= 9 ? 2 : seg.length >= 4 ? 1 : 0;
      if (maxDist > 0 && levenshtein(userNorm, seg) <= maxDist) {
        return { isCorrect: true, reason: 'typo' };
      }
    }

    // Typo tolerance against full normalized answer (only if length >= 4 so 1-char doesn't match empty/random)
    const fullDist = expNorm.length >= 9 ? 2 : expNorm.length >= 4 ? 1 : 0;
    if (fullDist > 0 && levenshtein(userNorm, expNorm) <= fullDist) {
      return { isCorrect: true, reason: 'typo' };
    }

    // Word-overlap match for long Vietnamese definitions (>= 4 words, user entered >= 2 meaningful words)
    const expWords = expNorm.split(' ').filter(function (w) { return w.length >= 2; });
    const userWords = userNorm.split(' ').filter(function (w) { return w.length >= 2; });
    if (expWords.length >= 4 && userWords.length >= 2) {
      const matched = userWords.filter(function (w) { return expWords.indexOf(w) !== -1; });
      if (matched.length === userWords.length && matched.length >= Math.min(3, Math.ceil(expWords.length * 0.45))) {
        return { isCorrect: true, reason: 'keywords' };
      }
    }

    return { isCorrect: false, reason: 'mismatch' };
  }

  root.Flashcard = root.Flashcard || {};
  root.Flashcard.SRS = {
    DAY: DAY,
    MAX_INTERVAL: MAX_INTERVAL,
    uid: uid,
    now: now,
    escapeHtml: escapeHtml,
    shuffle: shuffle,
    debounce: debounce,
    foldVi: foldVi,
    localDateKey: localDateKey,
    getCardStatus: getCardStatus,
    getStatusLabel: getStatusLabel,
    isDue: isDue,
    formatInterval: formatInterval,
    getDueLabel: getDueLabel,
    createCard: createCard,
    migrateCard: migrateCard,
    scheduleCard: scheduleCard,
    previewInterval: previewInterval,
    hasCloze: hasCloze,
    parseCloze: parseCloze,
    levenshtein: levenshtein,
    checkTypingAnswer: checkTypingAnswer
  };
})(window);
