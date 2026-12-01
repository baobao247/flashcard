/* ========== FLASHCARD PRO — MATCH GAME (4TH STUDY MODE) ========== */
(function (root) {
  'use strict';

  const SRS = root.Flashcard.SRS;
  const BEST_KEY = 'flashcardPro_matchBest_v1';

  let matchState = null;
  let timerId = null;
  let lockBoard = false;

  function loadBest(deckId) {
    try {
      const raw = localStorage.getItem(BEST_KEY);
      const map = raw ? JSON.parse(raw) : {};
      return typeof map[deckId] === 'number' ? map[deckId] : null;
    } catch (e) {
      return null;
    }
  }

  function saveBest(deckId, secs) {
    try {
      const raw = localStorage.getItem(BEST_KEY);
      const map = raw ? JSON.parse(raw) : {};
      if (typeof map[deckId] !== 'number' || secs < map[deckId]) {
        map[deckId] = secs;
        localStorage.setItem(BEST_KEY, JSON.stringify(map));
        return true;
      }
    } catch (e) {}
    return false;
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function start(cards, deckId, reverse, callbacks) {
    stopTimer();
    lockBoard = false;
    const pool = SRS.shuffle(cards).slice(0, Math.min(6, cards.length));
    if (pool.length < 2) {
      callbacks.toast('Cần ít nhất 2 thẻ để chơi Ghép cặp.', 'info');
      return false;
    }

    const tiles = [];
    pool.forEach(function (card, idx) {
      const cloze = SRS.parseCloze(card.front);
      const frontText = cloze.isCloze ? cloze.masked : card.front;
      const backText = cloze.isCloze ? cloze.answerText : card.back;
      tiles.push({
        uid: 'f_' + idx,
        pairId: card.id,
        side: 'front',
        text: reverse ? backText : frontText,
        matched: false
      });
      tiles.push({
        uid: 'b_' + idx,
        pairId: card.id,
        side: 'back',
        text: reverse ? frontText : backText,
        matched: false
      });
    });

    matchState = {
      deckId: deckId,
      tiles: SRS.shuffle(tiles),
      selectedUid: null,
      matchedPairs: 0,
      totalPairs: pool.length,
      mistakes: 0,
      combo: 0,
      maxCombo: 0,
      startTs: Date.now(),
      elapsed: 0,
      callbacks: callbacks,
      bestBefore: loadBest(deckId)
    };

    render();
    timerId = setInterval(function () {
      if (!matchState) { stopTimer(); return; }
      matchState.elapsed = (Date.now() - matchState.startTs) / 1000;
      const tEl = document.getElementById('matchTimerVal');
      if (tEl) tEl.textContent = matchState.elapsed.toFixed(1) + 's';
    }, 100);
    return true;
  }

  function exit() {
    stopTimer();
    matchState = null;
    lockBoard = false;
  }

  function isActive() {
    return Boolean(matchState);
  }

  function render() {
    const panel = document.getElementById('studyPanel');
    if (!panel || !matchState) return;
    const m = matchState;

    panel.textContent = '';

    // Top bar
    const top = document.createElement('div');
    top.className = 'session-top';

    const info = document.createElement('div');
    info.className = 'match-hud';
    const pairPill = document.createElement('span');
    pairPill.className = 'pill ok';
    pairPill.id = 'matchPairsPill';
    pairPill.textContent = 'Cặp: ' + m.matchedPairs + '/' + m.totalPairs;

    const timerPill = document.createElement('span');
    timerPill.className = 'pill info';
    const timerVal = document.createElement('strong');
    timerVal.id = 'matchTimerVal';
    timerVal.textContent = m.elapsed.toFixed(1) + 's';
    timerPill.appendChild(document.createTextNode('⏱ '));
    timerPill.appendChild(timerVal);

    const comboPill = document.createElement('span');
    comboPill.className = 'pill warn';
    comboPill.id = 'matchComboPill';
    comboPill.textContent = 'Combo ×' + m.combo;

    info.appendChild(pairPill);
    info.appendChild(timerPill);
    info.appendChild(comboPill);

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'icon-btn';
    exitBtn.id = 'btnExitMatch';
    exitBtn.setAttribute('aria-label', 'Thoát chế độ Ghép cặp');
    exitBtn.title = 'Thoát (Esc)';
    exitBtn.textContent = '✕';
    exitBtn.addEventListener('click', function () {
      const cb = m.callbacks;
      exit();
      cb.onExit();
    });

    top.appendChild(info);
    top.appendChild(exitBtn);
    panel.appendChild(top);

    const hint = document.createElement('p');
    hint.className = 'panel-sub';
    hint.style.marginBottom = '14px';
    hint.textContent = 'Chạm vào 2 thẻ tương ứng (Mặt trước & Mặt sau) để ghép cặp nhanh nhất!' +
      (m.bestBefore !== null ? ' · Kỷ lục: ' + m.bestBefore.toFixed(1) + 's' : '');
    panel.appendChild(hint);

    const grid = document.createElement('div');
    grid.className = 'match-grid';
    grid.id = 'matchGrid';

    m.tiles.forEach(function (tile) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'match-tile match-' + tile.side +
        (tile.matched ? ' matched' : '') +
        (m.selectedUid === tile.uid ? ' selected' : '');
      btn.dataset.uid = tile.uid;
      btn.disabled = tile.matched;

      const sideBadge = document.createElement('span');
      sideBadge.className = 'match-side-tag';
      sideBadge.textContent = tile.side === 'front' ? 'Hỏi' : 'Đáp';

      const txt = document.createElement('span');
      txt.className = 'match-tile-text';
      txt.textContent = tile.text;

      btn.appendChild(sideBadge);
      btn.appendChild(txt);
      btn.addEventListener('click', function () { onTileClick(tile.uid); });
      grid.appendChild(btn);
    });

    panel.appendChild(grid);
  }

  function onTileClick(uid) {
    if (!matchState || lockBoard) return;
    const tile = matchState.tiles.find(function (t) { return t.uid === uid; });
    if (!tile || tile.matched) return;

    if (matchState.selectedUid === uid) {
      matchState.selectedUid = null;
      syncTileClasses();
      return;
    }

    if (!matchState.selectedUid) {
      matchState.selectedUid = uid;
      matchState.callbacks.sfx('click');
      syncTileClasses();
      return;
    }

    const first = matchState.tiles.find(function (t) { return t.uid === matchState.selectedUid; });
    if (!first) {
      matchState.selectedUid = uid;
      syncTileClasses();
      return;
    }

    // Same side selected -> switch selection smoothly
    if (first.side === tile.side) {
      matchState.selectedUid = uid;
      matchState.callbacks.sfx('click');
      syncTileClasses();
      return;
    }

    if (first.pairId === tile.pairId) {
      first.matched = true;
      tile.matched = true;
      matchState.selectedUid = null;
      matchState.matchedPairs++;
      matchState.combo++;
      if (matchState.combo > matchState.maxCombo) matchState.maxCombo = matchState.combo;
      matchState.callbacks.sfx('correct');
      syncTileClasses();

      if (matchState.matchedPairs >= matchState.totalPairs) {
        finishRound();
      }
    } else {
      matchState.mistakes++;
      matchState.combo = 0;
      matchState.callbacks.sfx('wrong');
      lockBoard = true;
      const b1 = document.querySelector('.match-tile[data-uid="' + first.uid + '"]');
      const b2 = document.querySelector('.match-tile[data-uid="' + tile.uid + '"]');
      if (b1) b1.classList.add('mismatch');
      if (b2) b2.classList.add('mismatch');
      setTimeout(function () {
        if (!matchState) return;
        matchState.selectedUid = null;
        lockBoard = false;
        if (b1) b1.classList.remove('mismatch');
        if (b2) b2.classList.remove('mismatch');
        syncTileClasses();
      }, 420);
    }
  }

  function syncTileClasses() {
    if (!matchState) return;
    const pEl = document.getElementById('matchPairsPill');
    const cEl = document.getElementById('matchComboPill');
    if (pEl) pEl.textContent = 'Cặp: ' + matchState.matchedPairs + '/' + matchState.totalPairs;
    if (cEl) cEl.textContent = 'Combo ×' + matchState.combo;

    matchState.tiles.forEach(function (tile) {
      const el = document.querySelector('.match-tile[data-uid="' + tile.uid + '"]');
      if (!el) return;
      el.classList.toggle('matched', tile.matched);
      el.classList.toggle('selected', matchState.selectedUid === tile.uid);
      el.disabled = tile.matched;
    });
  }

  function finishRound() {
    stopTimer();
    if (!matchState) return;
    const totalTime = Number(((Date.now() - matchState.startTs) / 1000).toFixed(1));
    const isRecord = saveBest(matchState.deckId, totalTime);
    const result = {
      totalTime: totalTime,
      totalPairs: matchState.totalPairs,
      mistakes: matchState.mistakes,
      maxCombo: matchState.maxCombo,
      isRecord: isRecord,
      callbacks: matchState.callbacks
    };
    matchState = null;

    const panel = document.getElementById('studyPanel');
    if (!panel) return;
    if (result.mistakes === 0 || result.isRecord) {
      result.callbacks.confetti();
    }

    panel.textContent = '';
    const box = document.createElement('div');
    box.className = 'summary';

    const big = document.createElement('div');
    big.className = 'big-score';
    big.textContent = result.totalTime.toFixed(1) + 's';

    const rank = document.createElement('div');
    rank.className = 'rank';
    rank.textContent = result.isRecord ? '🏆 Kỷ lục mới!' : '⚡ Hoàn thành Ghép cặp!';

    const grid = document.createElement('div');
    grid.className = 'summary-stats';
    [
      { n: result.totalPairs, l: 'Số cặp' },
      { n: result.mistakes, l: 'Lỗi ghép' },
      { n: '×' + result.maxCombo, l: 'Combo tối đa' }
    ].forEach(function (it) {
      const sb = document.createElement('div');
      sb.className = 'stat-box';
      const num = document.createElement('div');
      num.className = 'num';
      num.textContent = String(it.n);
      const lbl = document.createElement('div');
      lbl.className = 'lbl';
      lbl.textContent = it.l;
      sb.appendChild(num);
      sb.appendChild(lbl);
      grid.appendChild(sb);
    });

    const acts = document.createElement('div');
    acts.className = 'summary-actions';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'btn';
    backBtn.textContent = '← Về trang chủ';
    backBtn.addEventListener('click', function () { result.callbacks.onExit(); });

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'btn btn-primary';
    retryBtn.textContent = '↻ Chơi vòng mới';
    retryBtn.addEventListener('click', function () { result.callbacks.onReplay(); });

    acts.appendChild(backBtn);
    acts.appendChild(retryBtn);

    box.appendChild(big);
    box.appendChild(rank);
    box.appendChild(grid);
    box.appendChild(acts);
    panel.appendChild(box);
  }

  root.Flashcard = root.Flashcard || {};
  root.Flashcard.Match = {
    start: start,
    exit: exit,
    isActive: isActive
  };
})(window);
