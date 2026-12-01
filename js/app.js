/* ========== FLASHCARD PRO — MAIN CONTROLLER, THEME, DIALOGS, STATS HEATMAP ========== */
(function (root) {
  'use strict';

  const SRS = root.Flashcard.SRS;
  const IO = root.Flashcard.IO;
  const Decks = root.Flashcard.Decks;
  const Study = root.Flashcard.Study;
  const Match = root.Flashcard.Match;

  const LS_KEY = 'flashcardPro_v2';
  const THEME_KEY = 'bari_theme';

  let initialized = false;
  let state = null;
  let pendingImport = null;
  let editingCardId = null;

  function $(id) { return document.getElementById(id); }

  function resolveTheme() {
    let stored = null;
    try { stored = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (stored === 'dark' || stored === 'light') return stored;
    if (state && state.settings && typeof state.settings.dark === 'boolean') {
      return state.settings.dark ? 'dark' : 'light';
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(mode) {
    const theme = mode || resolveTheme();
    const meta = document.querySelector('meta[name="color-scheme"]');
    let stored = null;
    try { stored = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (meta) meta.content = stored === 'dark' || stored === 'light' ? stored : 'light dark';
    document.documentElement.dataset.theme = theme;
    if (state && state.settings) state.settings.dark = theme === 'dark';

    const btn = $('btnTheme');
    if (btn) {
      btn.setAttribute('aria-pressed', String(theme === 'dark'));
      btn.title = theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối';
      const sun = btn.querySelector('.icon-sun');
      const moon = btn.querySelector('.icon-moon');
      if (sun && moon) {
        sun.hidden = theme !== 'dark';
        moon.hidden = theme === 'dark';
      }
    }
  }

  function toggleTheme() {
    const cur = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    const osDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    try {
      if (next === osDark) localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch (e) {}
    applyTheme(next);
    saveStateImmediate();
  }

  /* ========== TOAST & AUDIO / TTS ========== */
  function toast(msg, type) {
    const wrap = $('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.setAttribute('role', 'status');
    const dot = document.createElement('span');
    dot.className = 'toast-dot';
    dot.textContent = type === 'success' ? '✓' : type === 'error' ? '!' : 'i';
    const txt = document.createElement('span');
    txt.textContent = String(msg || '');
    el.appendChild(dot);
    el.appendChild(txt);
    wrap.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 260);
    }, 2500);
  }

  let audioCtx = null;
  function sfx(type) {
    if (!state || !state.settings.sfx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g).connect(audioCtx.destination);
      const t0 = audioCtx.currentTime;
      if (type === 'correct') {
        o.type = 'sine';
        o.frequency.setValueAtTime(660, t0);
        o.frequency.setValueAtTime(880, t0 + 0.07);
        g.gain.setValueAtTime(0.08, t0);
      } else if (type === 'wrong') {
        o.type = 'triangle';
        o.frequency.setValueAtTime(220, t0);
        g.gain.setValueAtTime(0.09, t0);
      } else {
        o.type = 'sine';
        o.frequency.setValueAtTime(580, t0);
        g.gain.setValueAtTime(0.04, t0);
      }
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.start(t0);
      o.stop(t0 + 0.23);
    } catch (e) {}
  }

  let voices = [];
  function loadVoices() {
    if ('speechSynthesis' in window) voices = speechSynthesis.getVoices();
  }
  if ('speechSynthesis' in window) {
    speechSynthesis.onvoiceschanged = loadVoices;
    loadVoices();
  }

  function speak(text, force) {
    if (!text || (!force && (!state || !state.settings.tts)) || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(String(text));
      const isVi = /[àáảãạăâđêôơưÀÁẢÃẠĂÂĐÊÔƠƯ]/.test(text);
      utt.lang = isVi ? 'vi-VN' : 'en-US';
      utt.rate = 0.95;
      const match = voices.find(function (v) { return v.lang && v.lang.indexOf(utt.lang.split('-')[0]) === 0; });
      if (match) utt.voice = match;
      speechSynthesis.speak(utt);
    } catch (e) {}
  }

  /* ========== CONFETTI ========== */
  function confetti() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#6366f1', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9'];
    for (let i = 0; i < 65; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-piece';
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = (1.8 + Math.random() * 1.6) + 's';
      p.style.animationDelay = (Math.random() * 0.35) + 's';
      if (i % 3 === 0) p.style.borderRadius = '50%';
      document.body.appendChild(p);
      setTimeout(function () { p.remove(); }, 3800);
    }
  }

  /* ========== STATE LOAD / MIGRATE / SAVE ========== */
  function createDefaultState(seedFirstVisit) {
    const preset = Decks.SAMPLE_PRESET_DECKS[0];
    const firstDeck = {
      id: 'default',
      name: seedFirstVisit ? preset.name : 'Mặc định',
      emoji: seedFirstVisit ? preset.emoji : '📚',
      cards: seedFirstVisit ? preset.cards.map(function (c, i) {
        return SRS.createCard(c.front, c.back, { starred: i < 2 });
      }) : [],
      createdAt: SRS.now()
    };
    return {
      decks: [firstDeck],
      activeDeckId: firstDeck.id,
      settings: { dark: resolveTheme() === 'dark', tts: true, sfx: true },
      stats: { totalReviews: 0, totalCorrect: 0, streak: 0, lastStudyDate: null, history: {} }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) {
        const seeded = createDefaultState(true);
        try { localStorage.setItem(LS_KEY, JSON.stringify(seeded)); } catch (e) {}
        return seeded;
      }
      const parsed = JSON.parse(raw);
      const base = createDefaultState(false);
      const s = Object.assign(base, parsed);
      if (!Array.isArray(s.decks) || !s.decks.length) s.decks = base.decks;
      s.decks.forEach(function (d) {
        if (!Array.isArray(d.cards)) d.cards = [];
        d.cards = d.cards.map(SRS.migrateCard);
      });
      if (!s.decks.some(function (d) { return d.id === s.activeDeckId; })) {
        s.activeDeckId = s.decks[0].id;
      }
      if (!s.settings || typeof s.settings !== 'object') s.settings = base.settings;
      if (!s.stats || typeof s.stats !== 'object') s.stats = base.stats;
      if (!s.stats.history || typeof s.stats.history !== 'object') s.stats.history = {};
      return s;
    } catch (e) {
      return createDefaultState(true);
    }
  }

  function saveStateImmediate() {
    if (!state) return;
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
  }

  const saveState = SRS.debounce(saveStateImmediate, 200);

  function getActiveDeck() {
    return state.decks.find(function (d) { return d.id === state.activeDeckId; }) || state.decks[0];
  }

  /* ========== NATIVE <DIALOG> HELPERS (WITH SAFARI LIGHT-DISMISS FALLBACK) ========== */
  function setupDialog(dlg) {
    if (!dlg || dlg._setupDone) return;
    dlg._setupDone = true;
    dlg.addEventListener('close', function () {
      setTimeout(function () { if (!dlg.open) dlg.returnValue = ''; }, 0);
    });
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const outside = function (e) {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dlg.addEventListener('pointerdown', function (e) { pressedOutside = outside(e); });
      dlg.addEventListener('pointerup', function (e) { if (pressedOutside && outside(e)) dlg.close(); });
    }
  }

  function openDialog(id) {
    const dlg = $(id);
    if (!dlg) return;
    setupDialog(dlg);
    if (!dlg.open) dlg.showModal();
  }

  function confirmAction(message, onConfirm) {
    const dlg = $('confirmDialog');
    const msgEl = $('confirmDialogMsg');
    if (!dlg || !msgEl) return;
    setupDialog(dlg);
    msgEl.textContent = message;
    const handler = function () {
      const val = dlg.returnValue;
      dlg.returnValue = '';
      dlg.removeEventListener('close', handler);
      if (val === 'confirm' && onConfirm) onConfirm();
    };
    dlg.addEventListener('close', handler);
    dlg.showModal();
  }

  function openRenameDialog(currentName, onSave) {
    const dlg = $('renameDialog');
    const inp = $('renameDeckInput');
    const form = $('renameDeckForm');
    if (!dlg || !inp || !form) return;
    setupDialog(dlg);
    inp.value = currentName;
    const onSubmit = function () {
      const val = inp.value.trim();
      form.removeEventListener('submit', onSubmit);
      if (val) onSave(val);
    };
    form.addEventListener('submit', onSubmit, { once: true });
    dlg.showModal();
    setTimeout(function () { inp.select(); }, 30);
  }

  /* ========== CARD EDIT & DELETE ========== */
  function openEditCard(id) {
    const c = getActiveDeck().cards.find(function (x) { return x.id === id; });
    if (!c) return;
    editingCardId = id;
    $('editFront').value = c.front;
    $('editBack').value = c.back;
    openDialog('editCardDialog');
    setTimeout(function () { $('editFront').focus(); }, 30);
  }

  function deleteCardById(id) {
    const deck = getActiveDeck();
    const card = deck.cards.find(function (x) { return x.id === id; });
    if (!card) return;
    confirmAction('Xóa thẻ "' + card.front + '"?', function () {
      deck.cards = deck.cards.filter(function (x) { return x.id !== id; });
      saveStateImmediate();
      Study.renderCardList();
      if (!Study.getSession() && !Match.isActive()) Study.renderStudyPanel();
      Decks.renderDeckSelect();
      toast('Đã xóa thẻ', 'info');
    });
  }

  /* ========== STATS & 90-DAY ACTIVITY HEATMAP ========== */
  function renderStats() {
    const rootEl = $('statsContent');
    if (!rootEl) return;
    const deck = getActiveDeck();
    const cards = deck.cards;
    const total = cards.length;
    const mastered = cards.filter(function (c) { return SRS.getCardStatus(c) === 'mastered'; }).length;
    const learning = cards.filter(function (c) { return SRS.getCardStatus(c) === 'learning'; }).length;
    const newCards = cards.filter(function (c) { return SRS.getCardStatus(c) === 'new'; }).length;
    const due = cards.filter(SRS.isDue).length;
    const accuracy = state.stats.totalReviews ? (state.stats.totalCorrect / state.stats.totalReviews) * 100 : 0;

    rootEl.textContent = '';

    const makeStatRow = function (items) {
      const g = document.createElement('div');
      g.className = 'stats-mini';
      items.forEach(function (it) {
        const b = document.createElement('div');
        b.className = 'stat-box';
        const n = document.createElement('div');
        n.className = 'num' + (it.tone ? ' tone-' + it.tone : '');
        n.textContent = String(it.num);
        const l = document.createElement('div');
        l.className = 'lbl';
        l.textContent = it.lbl;
        b.appendChild(n);
        b.appendChild(l);
        g.appendChild(b);
      });
      return g;
    };

    rootEl.appendChild(makeStatRow([
      { num: total, lbl: 'Tổng thẻ' },
      { num: due, lbl: 'Đến hạn' },
      { num: state.stats.streak || 0, lbl: 'Chuỗi ngày' }
    ]));

    const hProg = document.createElement('h3');
    hProg.className = 'stats-heading';
    hProg.textContent = 'Tiến độ bộ "' + deck.name + '"';
    rootEl.appendChild(hProg);
    rootEl.appendChild(makeStatRow([
      { num: newCards, lbl: 'Mới', tone: 'blue' },
      { num: learning, lbl: 'Đang học', tone: 'amber' },
      { num: mastered, lbl: 'Đã thuộc', tone: 'green' }
    ]));

    // 7-day bar chart with real counts
    const h7 = document.createElement('h3');
    h7.className = 'stats-heading';
    h7.textContent = '7 ngày gần nhất';
    rootEl.appendChild(h7);

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const ts = Date.now() - i * SRS.DAY;
      const d = new Date(ts);
      const key = SRS.localDateKey(ts);
      const label = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.getDay()];
      days.push({ key: key, label: label, data: state.stats.history[key] || { reviews: 0, correct: 0 } });
    }
    const maxRev = Math.max.apply(null, days.map(function (d) { return d.data.reviews; }).concat([1]));

    const chart = document.createElement('div');
    chart.className = 'chart-bars';
    const labels = document.createElement('div');
    labels.className = 'chart-labels';

    days.forEach(function (d) {
      const col = document.createElement('div');
      col.className = 'chart-bar';
      col.title = d.key + ': ' + d.data.reviews + ' lượt ôn (' + d.data.correct + ' đúng)';

      const cnt = document.createElement('span');
      cnt.className = 'bar-count';
      cnt.textContent = d.data.reviews > 0 ? String(d.data.reviews) : '';

      const fill = document.createElement('div');
      fill.className = 'fill';
      fill.style.height = Math.max(d.data.reviews > 0 ? 12 : 0, (d.data.reviews / maxRev) * 100) + '%';

      col.appendChild(cnt);
      col.appendChild(fill);
      chart.appendChild(col);

      const lbl = document.createElement('div');
      lbl.textContent = d.label;
      labels.appendChild(lbl);
    });
    rootEl.appendChild(chart);
    rootEl.appendChild(labels);

    // 90-day Heatmap
    const hMap = document.createElement('h3');
    hMap.className = 'stats-heading';
    hMap.textContent = 'Bản đồ chuyên cần 90 ngày';
    rootEl.appendChild(hMap);

    const heatmap = document.createElement('div');
    heatmap.className = 'heatmap-grid';
    for (let j = 89; j >= 0; j--) {
      const ts = Date.now() - j * SRS.DAY;
      const key = SRS.localDateKey(ts);
      const rec = state.stats.history[key];
      const count = rec ? rec.reviews : 0;
      const lvl = count === 0 ? 0 : count < 5 ? 1 : count < 15 ? 2 : count < 30 ? 3 : 4;
      const cell = document.createElement('div');
      cell.className = 'hm-cell lvl-' + lvl;
      cell.title = key + ': ' + count + ' lượt ôn';
      heatmap.appendChild(cell);
    }
    rootEl.appendChild(heatmap);

    const hTot = document.createElement('h3');
    hTot.className = 'stats-heading';
    hTot.textContent = 'Tổng quan toàn hệ thống';
    rootEl.appendChild(hTot);
    rootEl.appendChild(makeStatRow([
      { num: state.stats.totalReviews, lbl: 'Tổng lượt ôn' },
      { num: accuracy.toFixed(1) + '%', lbl: 'Chính xác' },
      { num: state.stats.totalCorrect, lbl: 'Số câu đúng' }
    ]));
  }

  /* ========== IMPORT / EXPORT UI ========== */
  function renderImportPreview() {
    const pv = $('importPreview');
    const confirmBtn = $('btnImportConfirm');
    const countSpan = $('importCount');
    if (!pv || !confirmBtn || !countSpan) return;

    if (!pendingImport || !pendingImport.pairs || !pendingImport.pairs.length) {
      pv.hidden = true;
      pv.textContent = '';
      confirmBtn.disabled = true;
      countSpan.textContent = '';
      return;
    }

    pv.hidden = false;
    pv.textContent = '';

    if (pendingImport.kind === 'full-backup') {
      const note = document.createElement('div');
      note.className = 'row backup-banner';
      note.textContent = 'Phát hiện bản sao lưu toàn hệ thống (' + pendingImport.backup.decks.length + ' bộ thẻ · ' + pendingImport.pairs.length + ' thẻ). Chọn Import để khôi phục đầy đủ SRS!';
      pv.appendChild(note);
    }

    pendingImport.pairs.slice(0, 15).forEach(function (p) {
      const r = document.createElement('div');
      r.className = 'row';
      const fr = document.createElement('span'); fr.className = 'front'; fr.textContent = p.front;
      const sp = document.createElement('span'); sp.className = 'sep'; sp.textContent = '→';
      const bk = document.createElement('span'); bk.textContent = p.back;
      r.appendChild(fr); r.appendChild(sp); r.appendChild(bk);
      pv.appendChild(r);
    });

    if (pendingImport.pairs.length > 15) {
      const more = document.createElement('div');
      more.className = 'row more-row';
      more.textContent = '… và ' + (pendingImport.pairs.length - 15) + ' thẻ khác';
      pv.appendChild(more);
    }

    confirmBtn.disabled = false;
    countSpan.textContent = '(' + pendingImport.pairs.length + ')';
  }

  function applyImport() {
    if (!pendingImport || !pendingImport.pairs.length) return;
    if (pendingImport.kind === 'full-backup' && pendingImport.backup) {
      const bk = pendingImport.backup;
      const incomingDecks = bk.decks.map(function (d) {
        return {
          id: d.id || SRS.uid(),
          name: String(d.name || 'Bộ thẻ khôi phục'),
          emoji: d.emoji || '📚',
          cards: Array.isArray(d.cards) ? d.cards.map(SRS.migrateCard) : [],
          createdAt: d.createdAt || SRS.now()
        };
      });
      if (incomingDecks.length) {
        state.decks = incomingDecks;
        state.activeDeckId = incomingDecks.some(function (d) { return d.id === bk.activeDeckId; })
          ? bk.activeDeckId
          : incomingDecks[0].id;
        if (bk.stats && typeof bk.stats === 'object') state.stats = Object.assign(state.stats, bk.stats);
        saveStateImmediate();
        Decks.renderDeckSelect();
        Study.clearSession();
        Study.renderCardList();
        Study.renderStudyPanel();
        $('importDialog').close();
        toast('Đã khôi phục ' + incomingDecks.length + ' bộ thẻ & toàn bộ lịch SRS!', 'success');
      }
      return;
    }

    const deck = getActiveDeck();
    let count = 0;
    pendingImport.pairs.forEach(function (p) {
      // Preserve SRS metadata if already migrated from JSON
      const card = typeof p.reps === 'number' ? SRS.migrateCard(Object.assign({}, p, { id: SRS.uid() })) : SRS.createCard(p.front, p.back, { starred: Boolean(p.starred) });
      deck.cards.push(card);
      count++;
    });
    saveStateImmediate();
    Decks.renderDeckSelect();
    Study.renderCardList();
    if (!Study.getSession() && !Match.isActive()) Study.renderStudyPanel();
    $('importDialog').close();
    toast('Đã import ' + count + ' thẻ vào "' + deck.name + '"', 'success');
    pendingImport = null;
  }

  /* ========== MOBILE DRAWER SYNC ========== */
  function setMobileCardsOpen(open) {
    const sb = $('sidebar');
    if (sb) sb.classList.toggle('mobile-open', open);
    document.querySelectorAll('#mobileTabs button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === (open ? 'cards' : 'study'));
    });
  }

  /* ========== BIND ALL EVENTS ========== */
  function bindEvents() {
    // Auto-resolve back-to-in4 link
    const hubLink = $('hubBackLink');
    if (hubLink) {
      const isLocal = location.protocol === 'file:' || /\/github\//i.test(location.pathname) || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      hubLink.href = isLocal ? '../in4/index.html' : 'https://baobao247.github.io/in4/';
    }

    document.querySelectorAll('dialog').forEach(setupDialog);

    $('btnTheme').addEventListener('click', toggleTheme);
    window.addEventListener('storage', function (e) {
      if (e.key === THEME_KEY) applyTheme();
    });
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        applyTheme();
      });
    }

    // Dialog openers
    $('btnImport').addEventListener('click', function () {
      pendingImport = null;
      $('importFile').value = '';
      $('importText').value = '';
      renderImportPreview();
      openDialog('importDialog');
    });
    $('btnExport').addEventListener('click', function () { openDialog('exportDialog'); });
    $('btnDecks').addEventListener('click', function () {
      Decks.renderDecksModal();
      openDialog('decksDialog');
    });
    $('btnStats').addEventListener('click', function () {
      renderStats();
      openDialog('statsDialog');
    });
    $('btnHelp').addEventListener('click', function () { openDialog('helpDialog'); });

    // Import listeners
    $('importFile').addEventListener('change', async function (e) {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const res = await IO.handleImportFile(f);
        if (!res.pairs.length) {
          toast('Không tìm thấy thẻ hợp lệ trong file', 'error');
          return;
        }
        pendingImport = res;
        $('importText').value = '';
        renderImportPreview();
      } catch (err) {
        toast('Lỗi đọc file: ' + err.message, 'error');
      }
    });
    $('importText').addEventListener('input', SRS.debounce(function (e) {
      const text = e.target.value;
      if (!text.trim()) {
        pendingImport = null;
      } else {
        pendingImport = { kind: 'cards', pairs: IO.parsePairs(text) };
      }
      renderImportPreview();
    }, 250));
    $('btnImportConfirm').addEventListener('click', applyImport);

    // Export listeners (INCLUDING Full JSON Backup!)
    document.querySelectorAll('[data-export]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const deck = getActiveDeck();
        if (!IO.exportDeck(deck, btn.dataset.export)) {
          toast('Bộ thẻ đang trống', 'error');
          return;
        }
        toast('Đã xuất bộ thẻ "' + deck.name + '"', 'success');
        $('exportDialog').close();
      });
    });
    $('btnExportAllJson').addEventListener('click', function () {
      IO.exportFullBackup(state);
      toast('Đã sao lưu toàn bộ bộ thẻ & tiến độ SRS!', 'success');
      $('exportDialog').close();
    });

    // Add card form
    $('addCardForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const f = $('addFront').value.trim();
      const b = $('addBack').value.trim();
      if (!f || !b) {
        toast('Vui lòng nhập đầy đủ cả 2 mặt thẻ', 'error');
        return;
      }
      getActiveDeck().cards.push(SRS.createCard(f, b));
      saveStateImmediate();
      $('addFront').value = '';
      $('addBack').value = '';
      $('addFront').focus();
      Decks.renderDeckSelect();
      Study.renderCardList();
      if (!Study.getSession() && !Match.isActive()) Study.renderStudyPanel();
      toast('Đã thêm thẻ mới', 'success');
      sfx('click');
    });

    // Edit card form
    $('editCardForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const f = $('editFront').value.trim();
      const b = $('editBack').value.trim();
      if (!f || !b) {
        toast('Cần nhập đủ 2 mặt thẻ', 'error');
        return;
      }
      const c = getActiveDeck().cards.find(function (x) { return x.id === editingCardId; });
      if (c) {
        c.front = f;
        c.back = b;
        saveStateImmediate();
        Study.renderCardList();
        if (!Study.getSession() && !Match.isActive()) Study.renderStudyPanel();
        toast('Đã cập nhật thẻ', 'success');
      }
      $('editCardDialog').close();
    });
    $('btnCloseEdit').addEventListener('click', function () { $('editCardDialog').close(); });
    $('btnCancelEdit').addEventListener('click', function () { $('editCardDialog').close(); });

    // Search & filter chips
    $('searchCards').addEventListener('input', SRS.debounce(function (e) {
      Study.setSearch(e.target.value);
    }, 160));
    document.querySelectorAll('.filter-chips .chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        document.querySelectorAll('.filter-chips .chip').forEach(function (c) {
          c.classList.remove('active');
          c.setAttribute('aria-pressed', 'false');
        });
        chip.classList.add('active');
        chip.setAttribute('aria-pressed', 'true');
        Study.setFilter(chip.dataset.filter);
      });
    });

    // Mobile drawer
    $('btnMobileMenu').addEventListener('click', function () {
      const sb = $('sidebar');
      setMobileCardsOpen(!(sb && sb.classList.contains('mobile-open')));
    });
    document.querySelectorAll('#mobileTabs button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMobileCardsOpen(btn.dataset.tab === 'cards');
      });
    });

    // Keyboard shortcuts (STRICTLY guarded against inputs & open dialogs!)
    document.addEventListener('keydown', function (e) {
      const ctrl = e.ctrlKey || e.metaKey;
      const inInput = e.target && e.target.matches('input, textarea, select, [contenteditable="true"]');
      const hasOpenDialog = Boolean(document.querySelector('dialog[open]'));

      if (ctrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.matchMedia('(max-width:900px)').matches) setMobileCardsOpen(true);
        $('searchCards').focus();
        return;
      }

      if (hasOpenDialog || inInput) return;

      if (e.key === '?') {
        e.preventDefault();
        openDialog('helpDialog');
        return;
      }

      const s = Study.getSession();
      if (!s || !s.current) return;

      if (e.key.toLowerCase() === 's' && !s.showAnswer) {
        e.preventDefault();
        s.current.starred = !s.current.starred;
        saveStateImmediate();
        Study.renderStudyPanel();
        Study.renderCardList();
        toast(s.current.starred ? '★ Đã gắn sao' : 'Đã bỏ sao', 'info');
        return;
      }

      if (e.key === ' ' && s.mode === 'flip' && !s.showAnswer) {
        e.preventDefault();
        Study.flipCardReveal();
        return;
      }

      if (/^[1-4]$/.test(e.key)) {
        e.preventDefault();
        if (!s.showAnswer) {
          if (s.mode === 'mcq' && s.question) {
            const idx = parseInt(e.key, 10) - 1;
            if (idx < s.question.options.length) Study.answerMcq(idx);
          }
        } else {
          const map = { 1: 1, 2: 3, 3: 4, 4: 5 };
          Study.rateAndNext(map[parseInt(e.key, 10)]);
        }
        return;
      }

      if (e.key === 'Enter' && s.showAnswer) {
        e.preventDefault();
        Study.rateAndNext(4);
      }
    });

    // Flush state on tab leave
    window.addEventListener('pagehide', saveStateImmediate);
    window.addEventListener('beforeunload', saveStateImmediate);
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const okHost = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (okHost) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;
    state = loadState();
    applyTheme();

    const hooks = {
      getState: function () { return state; },
      getActiveDeck: getActiveDeck,
      saveState: saveState,
      toast: toast,
      sfx: sfx,
      speak: speak,
      confetti: confetti,
      confirmAction: confirmAction,
      openRenameDialog: openRenameDialog,
      openEditCard: openEditCard,
      deleteCardWithConfirm: deleteCardById,
      openMobileCards: function () { setMobileCardsOpen(true); },
      onDeckChanged: function () {
        Study.clearSession();
        Decks.renderDeckSelect();
        Study.renderCardList();
        Study.renderStudyPanel();
      }
    };

    Decks.init(hooks);
    Study.init(hooks);
    bindEvents();

    Decks.renderDeckSelect();
    Study.renderCardList();
    Study.renderStudyPanel();
    registerSW();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
