/* ========== FLASHCARD PRO — STUDY SESSION & CARD LIST ========== */
(function (root) {
  'use strict';

  const SRS = root.Flashcard.SRS;
  const Match = root.Flashcard.Match;

  let hooks = null;
  let session = null;
  let lastConfig = null;
  let lastSummary = null;
  let cardFilter = 'all';
  let cardSearch = '';
  let typingHintLen = 0;

  function makeIcon(paths, size) {
    const sz = size || 16;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(sz));
    svg.setAttribute('height', String(sz));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    paths.forEach(function (d) {
      const el = document.createElementNS('http://www.w3.org/2000/svg', d.tag || 'path');
      Object.keys(d).forEach(function (k) {
        if (k !== 'tag') el.setAttribute(k, d[k]);
      });
      svg.appendChild(el);
    });
    return svg;
  }

  function getPromptAndAnswer(card, reverse) {
    const clozeFront = SRS.parseCloze(card.front);
    if (clozeFront.isCloze) {
      return {
        prompt: clozeFront.masked,
        answer: clozeFront.answerText,
        extraNote: card.back && card.back !== clozeFront.answerText ? card.back : '',
        isCloze: true
      };
    }
    return {
      prompt: reverse ? card.back : card.front,
      answer: reverse ? card.front : card.back,
      extraNote: '',
      isCloze: false
    };
  }

  function buildQueue(options) {
    const deck = hooks.getActiveDeck();
    let cards = deck.cards.slice();
    if (options.onlyDue) cards = cards.filter(SRS.isDue);
    if (options.onlyStarred) cards = cards.filter(function (c) { return c.starred; });
    if (options.onlyWrong) cards = cards.filter(function (c) { return (c.wrongCount || 0) > 0; });
    if (options.shuffle) cards = SRS.shuffle(cards);
    return cards;
  }

  function buildMcqOptions(card, reverse) {
    const state = hooks.getState();
    const activeDeck = hooks.getActiveDeck();
    const qa = getPromptAndAnswer(card, reverse);
    const pool = new Set();

    activeDeck.cards.forEach(function (c) {
      if (c.id === card.id) return;
      const ans = getPromptAndAnswer(c, reverse).answer;
      if (ans && ans !== qa.answer) pool.add(ans);
    });

    if (pool.size < 3) {
      state.decks.forEach(function (d) {
        if (d.id === activeDeck.id) return;
        d.cards.forEach(function (c) {
          const ans = getPromptAndAnswer(c, reverse).answer;
          if (ans && ans !== qa.answer) pool.add(ans);
        });
      });
    }

    const distractors = SRS.shuffle(Array.from(pool)).slice(0, 3);
    const neutralFallbacks = ['Một khái niệm khác', 'Chưa chính xác', 'Không thuộc nhóm này', 'Phương án bổ sung'];
    let fIdx = 0;
    while (distractors.length < 3 && fIdx < neutralFallbacks.length) {
      const fb = neutralFallbacks[fIdx++];
      if (fb !== qa.answer && distractors.indexOf(fb) === -1) distractors.push(fb);
    }

    const options = SRS.shuffle([qa.answer].concat(distractors));
    return {
      options: options,
      correctIndex: options.indexOf(qa.answer)
    };
  }

  function startSession(config) {
    const mode = (config && config.mode) || 'mcq';
    const options = (config && config.options) || {};
    const queue = buildQueue(options);

    if (!queue.length) {
      let msg = 'Không có thẻ nào phù hợp để học.';
      if (options.onlyDue) msg = 'Không có thẻ nào đến hạn hôm nay. Hãy tắt "Chỉ ôn thẻ đến hạn" để học tất cả.';
      if (options.onlyStarred) msg = 'Không có thẻ nào được gắn sao.';
      if (options.onlyWrong) msg = 'Không có thẻ nào từng trả lời sai.';
      hooks.toast(msg, 'info');
      return;
    }

    lastConfig = { mode: mode, options: Object.assign({}, options) };
    lastSummary = null;

    if (mode === 'match') {
      session = null;
      Match.start(queue, hooks.getActiveDeck().id, Boolean(options.reverse), {
        toast: hooks.toast,
        sfx: hooks.sfx,
        confetti: hooks.confetti,
        onExit: function () { renderStudyPanel(); },
        onReplay: function () { startSession(lastConfig); }
      });
      return;
    }

    Match.exit();
    session = {
      mode: mode,
      queue: queue,
      idx: 0,
      total: queue.length,
      correct: 0,
      answered: 0,
      startTime: SRS.now(),
      current: null,
      qa: null,
      question: null,
      showAnswer: false,
      selectedIndex: null,
      userInput: null,
      isCorrect: null,
      flipRated: false,
      options: options
    };
    loadCurrentCard();
  }

  function loadCurrentCard() {
    if (!session || session.idx >= session.queue.length) {
      endSession();
      return;
    }
    const card = session.queue[session.idx];
    session.current = card;
    session.qa = getPromptAndAnswer(card, Boolean(session.options.reverse));
    session.showAnswer = false;
    session.selectedIndex = null;
    session.userInput = null;
    session.isCorrect = null;
    session.flipRated = false;
    typingHintLen = 0;
    session.question = session.mode === 'mcq' ? buildMcqOptions(card, Boolean(session.options.reverse)) : null;
    renderStudyPanel();
  }

  function markWrongAnswer(card) {
    card.wrongCount = (card.wrongCount || 0) + 1;
  }

  function answerMcq(selectedIdx) {
    if (!session || session.showAnswer || !session.question) return;
    const isCorrect = selectedIdx === session.question.correctIndex;
    session.selectedIndex = selectedIdx;
    session.isCorrect = isCorrect;
    session.showAnswer = true;
    session.answered++;
    if (isCorrect) {
      session.correct++;
      hooks.sfx('correct');
      hooks.speak(session.qa.answer);
    } else {
      hooks.sfx('wrong');
      markWrongAnswer(session.current);
      hooks.saveState();
    }
    renderStudyPanel();
    renderCardList();
  }

  function answerTyping(input) {
    if (!session || session.showAnswer) return;
    const check = SRS.checkTypingAnswer(input, session.qa.answer);
    if (check.reason === 'empty') {
      hooks.toast('Hãy nhập đáp án trước khi kiểm tra', 'info');
      const inp = document.getElementById('typingInput');
      if (inp) inp.focus();
      return;
    }
    session.isCorrect = check.isCorrect;
    session.userInput = input;
    session.showAnswer = true;
    session.answered++;
    if (check.isCorrect) {
      session.correct++;
      hooks.sfx('correct');
      hooks.speak(session.qa.answer);
    } else {
      hooks.sfx('wrong');
      markWrongAnswer(session.current);
      hooks.saveState();
    }
    renderStudyPanel();
    renderCardList();
  }

  function flipCardReveal() {
    if (!session || session.mode !== 'flip' || session.showAnswer) return;
    session.showAnswer = true;
    hooks.sfx('click');
    hooks.speak(session.qa.answer);
    // Flip in-place cleanly if card DOM exists so 3D CSS rotateY animates smoothly!
    const flipEl = document.getElementById('flipCard3d');
    if (flipEl) {
      flipEl.classList.add('flipped');
      setTimeout(function () {
        if (session && session.showAnswer) renderStudyPanel();
      }, 280);
    } else {
      renderStudyPanel();
    }
  }

  function updateStreak() {
    const stats = hooks.getState().stats;
    const today = SRS.localDateKey();
    if (stats.lastStudyDate === today) return;
    const yesterday = SRS.localDateKey(Date.now() - SRS.DAY);
    if (stats.lastStudyDate === yesterday) stats.streak = (stats.streak || 0) + 1;
    else stats.streak = 1;
    stats.lastStudyDate = today;
  }

  function rateAndNext(quality) {
    if (!session || !session.showAnswer) return;
    const state = hooks.getState();

    // In Flip mode, user self-grades here! Update answered/correct/wrongCount accurately.
    if (session.mode === 'flip' && !session.flipRated) {
      session.flipRated = true;
      session.answered++;
      if (quality >= 3) {
        session.correct++;
        session.isCorrect = true;
        hooks.sfx('correct');
      } else {
        session.isCorrect = false;
        hooks.sfx('wrong');
        markWrongAnswer(session.current);
      }
    }

    const wasIncorrectInTest = (session.mode === 'mcq' || session.mode === 'typing') && session.isCorrect === false;
    SRS.scheduleCard(session.current, quality, wasIncorrectInTest);

    if (quality === 1) {
      session.queue.push(session.current);
      session.total++;
    }

    state.stats.totalReviews++;
    if (session.isCorrect) state.stats.totalCorrect++;
    const dateKey = SRS.localDateKey();
    if (!state.stats.history[dateKey]) state.stats.history[dateKey] = { reviews: 0, correct: 0 };
    state.stats.history[dateKey].reviews++;
    if (session.isCorrect) state.stats.history[dateKey].correct++;

    updateStreak();
    hooks.saveState();

    session.idx++;
    loadCurrentCard();
    renderCardList();
  }

  function endSession() {
    if (!session) return;
    const duration = Math.max(1, Math.round((SRS.now() - session.startTime) / 1000));
    lastSummary = {
      mode: session.mode,
      options: Object.assign({}, session.options),
      total: session.total,
      answered: session.answered,
      correct: session.correct,
      duration: duration
    };
    session = null;
    renderStudyPanel();
    if (lastSummary.total > 0 && lastSummary.correct / lastSummary.total >= 0.8) {
      hooks.confetti();
    }
    hooks.saveState();
  }

  /* ========== SETUP VIEW RENDER ========== */
  function renderSetupView(panel) {
    const deck = hooks.getActiveDeck();
    const cards = deck.cards;
    panel.textContent = '';

    if (!cards.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.appendChild(makeIcon([
        { d: 'M22 12h-6l-2 3h-4l-2-3H2' },
        { d: 'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z' }
      ], 42));
      const h = document.createElement('h2');
      h.textContent = 'Bộ thẻ "' + deck.name + '" chưa có thẻ nào';
      const p = document.createElement('p');
      p.textContent = 'Thêm thẻ ở thanh bên hoặc nạp nhanh 3 bộ thẻ mẫu (IELTS, Web Dev, Thành ngữ) trong mục Bộ thẻ.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary';
      btn.style.marginTop = '16px';
      btn.textContent = 'Nạp bộ thẻ mẫu ngay';
      btn.addEventListener('click', function () {
        document.getElementById('btnDecks').click();
      });
      empty.appendChild(h);
      empty.appendChild(p);
      empty.appendChild(btn);
      panel.appendChild(empty);
      return;
    }

    const due = cards.filter(SRS.isDue).length;
    const starred = cards.filter(function (c) { return c.starred; }).length;
    const wrong = cards.filter(function (c) { return (c.wrongCount || 0) > 0; }).length;
    const newCount = cards.filter(function (c) { return SRS.getCardStatus(c) === 'new'; }).length;
    const learningCount = cards.filter(function (c) { return SRS.getCardStatus(c) === 'learning'; }).length;
    const masteredCount = cards.filter(function (c) { return SRS.getCardStatus(c) === 'mastered'; }).length;

    const title = document.createElement('h2');
    title.className = 'panel-title';
    title.textContent = (deck.emoji || '📚') + ' ' + deck.name;
    panel.appendChild(title);

    const sub = document.createElement('p');
    sub.className = 'panel-sub';
    sub.textContent = cards.length + ' thẻ · ' + due + ' đến hạn ôn tập theo lịch FSRS-5';
    panel.appendChild(sub);

    // Status Grid (interactive filter shortcuts!)
    const statusGrid = document.createElement('div');
    statusGrid.className = 'status-grid';
    [
      { cls: 'new-status', filter: 'due', num: newCount, lbl: 'Mới', desc: 'Chưa học lần nào' },
      { cls: 'learning-status', filter: 'all', num: learningCount, lbl: 'Đang học', desc: 'Đang củng cố trí nhớ' },
      { cls: 'mastered-status', filter: 'all', num: masteredCount, lbl: 'Đã thuộc', desc: 'Nhớ bền vững (≥3 lượt)' }
    ].forEach(function (st) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'status-card ' + st.cls;
      card.addEventListener('click', function () {
        const chip = document.querySelector('.filter-chips .chip[data-filter="' + st.filter + '"]');
        if (chip) chip.click();
        if (window.matchMedia('(max-width:900px)').matches) {
          hooks.openMobileCards();
        }
      });
      const n = document.createElement('div'); n.className = 'num'; n.textContent = String(st.num);
      const l = document.createElement('div'); l.className = 'lbl'; l.textContent = st.lbl;
      const d = document.createElement('div'); d.className = 'desc'; d.textContent = st.desc;
      card.appendChild(n); card.appendChild(l); card.appendChild(d);
      statusGrid.appendChild(card);
    });
    panel.appendChild(statusGrid);

    // FSRS Explainer
    const exp = document.createElement('div');
    exp.className = 'srs-explainer';
    const expH = document.createElement('h3');
    expH.textContent = 'Thuật toán FSRS-5 thích ứng trí nhớ';
    const expP = document.createElement('p');
    expP.textContent = 'Khoảng cách ôn tập tự động co giãn theo độ ổn định (Stability) và độ khó (Difficulty) của từng thẻ — tối ưu tỷ lệ nhớ 90% lên tới 365 ngày.';
    const detBtn = document.createElement('button');
    detBtn.type = 'button';
    detBtn.className = 'toggle-link';
    detBtn.textContent = 'Xem cách tính khoảng cách ▾';
    const detBox = document.createElement('div');
    detBox.className = 'srs-detail';
    [
      'Again (1): Đặt lại chuỗi ôn, thu hẹp độ ổn định để gặp lại cuối phiên.',
      'Hard (2): Nhớ khó — tăng chậm khoảng cách và tăng nhẹ độ khó thẻ.',
      'Good (3): Nhớ chuẩn — giãn lịch theo đường cong quên FSRS.',
      'Easy (4): Quá dễ — nhân thưởng độ ổn định, nhảy xa tới hàng tuần/tháng.'
    ].forEach(function (line) {
      const lp = document.createElement('p');
      lp.textContent = line;
      detBox.appendChild(lp);
    });
    detBtn.addEventListener('click', function () {
      const shown = detBox.classList.toggle('show');
      detBtn.textContent = shown ? 'Thu gọn ▲' : 'Xem cách tính khoảng cách ▾';
    });
    exp.appendChild(expH); exp.appendChild(expP); exp.appendChild(detBtn); exp.appendChild(detBox);
    panel.appendChild(exp);

    // Mode Grid (accessible buttons)
    const activeMode = (lastConfig && lastConfig.mode) || 'flip';
    const modeGrid = document.createElement('div');
    modeGrid.className = 'mode-grid';
    [
      { mode: 'flip', name: 'Lật thẻ 3D', desc: 'Lật mượt & tự đánh giá FSRS', icon: [{ d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }, { d: 'M3 3v5h5' }] },
      { mode: 'mcq', name: 'Trắc nghiệm', desc: 'Chọn 1 trong 4 đáp án', icon: [{ d: 'M9 11l3 3L22 4' }, { d: 'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11' }] },
      { mode: 'typing', name: 'Gõ đáp án', desc: 'Kiểm tra chính tả + gợi ý', icon: [{ tag: 'rect', x: '2', y: '4', width: '20', height: '16', rx: '2' }, { d: 'M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 16h8' }] },
      { mode: 'match', name: 'Ghép cặp', desc: 'Đua tốc độ nối 6 cặp thẻ', icon: [{ d: 'M13 2 3 14h9l-1 8 10-12h-9l1-8z' }] }
    ].forEach(function (m) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mode-card' + (m.mode === activeMode ? ' active' : '');
      btn.dataset.mode = m.mode;
      btn.setAttribute('aria-pressed', String(m.mode === activeMode));
      btn.appendChild(makeIcon(m.icon, 24));
      const nm = document.createElement('div'); nm.className = 'name'; nm.textContent = m.name;
      const ds = document.createElement('div'); ds.className = 'desc'; ds.textContent = m.desc;
      btn.appendChild(nm); btn.appendChild(ds);
      btn.addEventListener('click', function () {
        modeGrid.querySelectorAll('.mode-card').forEach(function (c) {
          c.classList.remove('active');
          c.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
      });
      modeGrid.appendChild(btn);
    });
    panel.appendChild(modeGrid);

    // Session options
    const optsBox = document.createElement('div');
    optsBox.className = 'session-options';
    const prevOpts = (lastConfig && lastConfig.options) || {};
    const optDefs = [
      { id: 'optShuffle', checked: prevOpts.shuffle !== undefined ? prevOpts.shuffle : true, disabled: false, lbl: 'Xáo trộn thứ tự', hint: 'Trộn ngẫu nhiên các thẻ trong phiên' },
      { id: 'optOnlyDue', checked: prevOpts.onlyDue !== undefined ? prevOpts.onlyDue : due > 0, disabled: false, lbl: 'Chỉ ôn thẻ đến hạn', hint: due > 0 ? due + ' thẻ cần ôn hôm nay' : 'Không có thẻ đến hạn (bỏ chọn để ôn tất cả)' },
      { id: 'optReverse', checked: Boolean(prevOpts.reverse), disabled: false, lbl: 'Đảo chiều (Sau → Trước)', hint: 'Hỏi bằng nghĩa / mặt sau trước' },
      { id: 'optOnlyStarred', checked: Boolean(prevOpts.onlyStarred && starred > 0), disabled: starred === 0, lbl: 'Chỉ thẻ gắn sao ⭐', hint: starred + ' thẻ đã gắn sao' },
      { id: 'optOnlyWrong', checked: Boolean(prevOpts.onlyWrong && wrong > 0), disabled: wrong === 0, lbl: 'Chỉ thẻ từng sai', hint: wrong > 0 ? wrong + ' thẻ từng sai' : 'Chưa có thẻ sai' }
    ];
    optDefs.forEach(function (od) {
      const label = document.createElement('label');
      label.className = 'opt-row';
      label.setAttribute('for', od.id);
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = od.id;
      cb.checked = od.checked;
      cb.disabled = od.disabled;
      const txtWrap = document.createElement('div');
      const lEl = document.createElement('div'); lEl.className = 'lbl'; lEl.textContent = od.lbl;
      const hEl = document.createElement('div'); hEl.className = 'hint'; hEl.textContent = od.hint;
      txtWrap.appendChild(lEl); txtWrap.appendChild(hEl);
      label.appendChild(cb); label.appendChild(txtWrap);
      optsBox.appendChild(label);
    });
    panel.appendChild(optsBox);

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'btn btn-primary btn-lg btn-cta';
    startBtn.id = 'btnStart';
    startBtn.appendChild(makeIcon([{ tag: 'polygon', points: '5 3 19 12 5 21 5 3' }], 18));
    startBtn.appendChild(document.createTextNode(' Bắt đầu học'));
    startBtn.addEventListener('click', function () {
      const selCard = modeGrid.querySelector('.mode-card.active');
      const chosenMode = selCard ? selCard.dataset.mode : 'flip';
      startSession({
        mode: chosenMode,
        options: {
          shuffle: document.getElementById('optShuffle').checked,
          onlyDue: document.getElementById('optOnlyDue').checked,
          reverse: document.getElementById('optReverse').checked,
          onlyStarred: document.getElementById('optOnlyStarred').checked,
          onlyWrong: document.getElementById('optOnlyWrong').checked
        }
      });
    });
    panel.appendChild(startBtn);
  }

  /* ========== ACTIVE SESSION RENDER ========== */
  function renderSessionView(panel) {
    const s = session;
    const c = s.current;
    const qa = s.qa;
    const pct = s.total ? Math.round((s.answered / s.total) * 100) : 0;
    const modeName = { mcq: 'Trắc nghiệm', typing: 'Gõ đáp án', flip: 'Lật thẻ 3D' }[s.mode];
    const state = hooks.getState();

    panel.textContent = '';

    // Top Session Bar
    const top = document.createElement('div');
    top.className = 'session-top';

    const progWrap = document.createElement('div');
    progWrap.className = 'progress-wrap';
    const meta = document.createElement('div');
    meta.className = 'meta';
    const metaLeft = document.createElement('span');
    metaLeft.textContent = s.answered + ' / ' + s.total + ' thẻ · ' + modeName;
    const metaRight = document.createElement('span');
    metaRight.className = 'strong';
    metaRight.textContent = pct + '%';
    meta.appendChild(metaLeft);
    meta.appendChild(metaRight);

    const track = document.createElement('div');
    track.className = 'progress-track';
    const fill = document.createElement('div');
    fill.className = 'progress-fill';
    fill.style.width = pct + '%';
    track.appendChild(fill);
    progWrap.appendChild(meta);
    progWrap.appendChild(track);

    const pills = document.createElement('div');
    pills.className = 'session-stats';
    const okPill = document.createElement('span'); okPill.className = 'pill ok'; okPill.textContent = '✓ ' + s.correct;
    const badPill = document.createElement('span'); badPill.className = 'pill bad'; badPill.textContent = '✕ ' + (s.answered - s.correct);
    pills.appendChild(okPill); pills.appendChild(badPill);

    // Quick Star, TTS & SFX toggles right in session bar
    const tools = document.createElement('div');
    tools.className = 'session-tools';

    const starBtn = document.createElement('button');
    starBtn.type = 'button';
    starBtn.className = 'icon-btn' + (c.starred ? ' active-star' : '');
    starBtn.setAttribute('aria-label', c.starred ? 'Bỏ gắn sao thẻ' : 'Gắn sao thẻ');
    starBtn.title = 'Gắn sao (S)';
    starBtn.textContent = c.starred ? '★' : '☆';
    starBtn.addEventListener('click', function () {
      c.starred = !c.starred;
      hooks.saveState();
      renderStudyPanel();
      renderCardList();
    });

    const ttsToggle = document.createElement('button');
    ttsToggle.type = 'button';
    ttsToggle.className = 'icon-btn' + (state.settings.tts ? ' active-toggle' : '');
    ttsToggle.setAttribute('aria-label', 'Bật/tắt phát âm tự động');
    ttsToggle.title = state.settings.tts ? 'Phát âm: BẬT' : 'Phát âm: TẮT';
    ttsToggle.appendChild(makeIcon([{ tag: 'polygon', points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' }, { d: 'M15.54 8.46a5 5 0 0 1 0 7.07' }], 15));
    ttsToggle.addEventListener('click', function () {
      state.settings.tts = !state.settings.tts;
      hooks.saveState();
      renderStudyPanel();
      hooks.toast(state.settings.tts ? 'Đã bật phát âm TTS' : 'Đã tắt phát âm TTS', 'info');
    });

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'icon-btn';
    exitBtn.id = 'btnExitSession';
    exitBtn.setAttribute('aria-label', 'Thoát phiên học');
    exitBtn.title = 'Thoát';
    exitBtn.textContent = '✕';
    exitBtn.addEventListener('click', function () {
      hooks.confirmAction('Thoát phiên học hiện tại? Tiến trình đã chấm sẽ được lưu.', function () {
        session = null;
        renderStudyPanel();
      });
    });

    tools.appendChild(starBtn);
    tools.appendChild(ttsToggle);
    tools.appendChild(exitBtn);

    top.appendChild(progWrap);
    top.appendChild(pills);
    top.appendChild(tools);
    panel.appendChild(top);

    // Card Area (True 3D Flip in Flip Mode, Prompt Card in MCQ/Typing)
    if (s.mode === 'flip') {
      const scene = document.createElement('div');
      scene.className = 'flip-scene';

      const flipCard = document.createElement('div');
      flipCard.id = 'flipCard3d';
      flipCard.className = 'flip-card-3d' + (s.showAnswer ? ' flipped' : '');
      flipCard.setAttribute('tabindex', '0');
      flipCard.setAttribute('role', 'button');
      flipCard.setAttribute('aria-label', s.showAnswer ? 'Đáp án: ' + qa.answer : 'Bấm để lật thẻ xem đáp án');
      flipCard.addEventListener('click', function (e) {
        if (e.target.closest('.tts-btn')) return;
        if (!s.showAnswer) flipCardReveal();
      });
      flipCard.addEventListener('keydown', function (e) {
        if ((e.key === 'Enter' || e.key === ' ') && !s.showAnswer) {
          e.preventDefault();
          flipCardReveal();
        }
      });

      const frontFace = document.createElement('div');
      frontFace.className = 'flip-face flip-face-front';
      const speakFront = document.createElement('button');
      speakFront.type = 'button';
      speakFront.className = 'tts-btn';
      speakFront.setAttribute('aria-label', 'Đọc to mặt trước');
      speakFront.appendChild(makeIcon([{ tag: 'polygon', points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' }, { d: 'M19.07 4.93a10 10 0 0 1 0 14.14' }], 16));
      speakFront.addEventListener('click', function () { hooks.speak(qa.prompt, true); });
      const fLbl = document.createElement('div'); fLbl.className = 'label'; fLbl.textContent = s.options.reverse ? 'Mặt sau (Hỏi)' : 'Mặt trước';
      const fContent = document.createElement('div'); fContent.className = 'content'; fContent.textContent = qa.prompt;
      const fHint = document.createElement('div'); fHint.className = 'flip-tap-hint'; fHint.textContent = 'Chạm vào thẻ hoặc nhấn Space để lật';
      frontFace.appendChild(speakFront); frontFace.appendChild(fLbl); frontFace.appendChild(fContent); frontFace.appendChild(fHint);

      const backFace = document.createElement('div');
      backFace.className = 'flip-face flip-face-back';
      const speakBack = document.createElement('button');
      speakBack.type = 'button';
      speakBack.className = 'tts-btn';
      speakBack.setAttribute('aria-label', 'Đọc to đáp án');
      speakBack.appendChild(makeIcon([{ tag: 'polygon', points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' }, { d: 'M19.07 4.93a10 10 0 0 1 0 14.14' }], 16));
      speakBack.addEventListener('click', function () { hooks.speak(qa.answer, true); });
      const bLbl = document.createElement('div'); bLbl.className = 'label'; bLbl.textContent = 'Đáp án';
      const bContent = document.createElement('div'); bContent.className = 'content'; bContent.textContent = qa.answer;
      backFace.appendChild(speakBack); backFace.appendChild(bLbl); backFace.appendChild(bContent);
      if (qa.extraNote) {
        const extra = document.createElement('div');
        extra.className = 'cloze-note';
        extra.textContent = qa.extraNote;
        backFace.appendChild(extra);
      }

      flipCard.appendChild(frontFace);
      flipCard.appendChild(backFace);
      scene.appendChild(flipCard);
      panel.appendChild(scene);

      if (!s.showAnswer) {
        const flipBtn = document.createElement('button');
        flipBtn.type = 'button';
        flipBtn.className = 'btn btn-primary btn-lg btn-cta';
        flipBtn.id = 'btnFlip';
        flipBtn.textContent = 'Lật thẻ ';
        const kbd = document.createElement('kbd');
        kbd.textContent = 'Space';
        flipBtn.appendChild(kbd);
        flipBtn.addEventListener('click', flipCardReveal);
        panel.appendChild(flipBtn);
      }
    } else {
      // Prompt card for MCQ & Typing
      const cardFront = document.createElement('div');
      cardFront.className = 'card-front';
      const ttsBtn = document.createElement('button');
      ttsBtn.type = 'button';
      ttsBtn.className = 'tts-btn';
      ttsBtn.id = 'btnTts';
      ttsBtn.setAttribute('aria-label', 'Đọc to câu hỏi');
      ttsBtn.appendChild(makeIcon([{ tag: 'polygon', points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' }, { d: 'M19.07 4.93a10 10 0 0 1 0 14.14' }], 16));
      ttsBtn.addEventListener('click', function () { hooks.speak(qa.prompt, true); });
      const lbl = document.createElement('div'); lbl.className = 'label'; lbl.textContent = qa.isCloze ? 'Điền vào chỗ trống' : 'Câu hỏi';
      const content = document.createElement('div'); content.className = 'content'; content.textContent = qa.prompt;
      cardFront.appendChild(ttsBtn); cardFront.appendChild(lbl); cardFront.appendChild(content);
      panel.appendChild(cardFront);

      if (s.mode === 'mcq' && s.question) {
        const area = document.createElement('div');
        area.className = 'answer-area';
        s.question.options.forEach(function (opt, i) {
          const btn = document.createElement('button');
          btn.type = 'button';
          let cls = 'opt-btn';
          if (s.showAnswer) {
            if (i === s.question.correctIndex) cls += ' correct';
            else if (i === s.selectedIndex) cls += ' wrong';
          }
          btn.className = cls;
          btn.dataset.opt = String(i);
          btn.disabled = s.showAnswer;

          const keySpan = document.createElement('span');
          keySpan.className = 'key';
          keySpan.textContent = String.fromCharCode(65 + i) + '.';
          const txtSpan = document.createElement('span');
          txtSpan.textContent = opt;
          btn.appendChild(keySpan);
          btn.appendChild(txtSpan);
          btn.addEventListener('click', function () { answerMcq(i); });
          area.appendChild(btn);
        });
        panel.appendChild(area);
      } else if (s.mode === 'typing') {
        if (s.showAnswer) {
          const area = document.createElement('div');
          area.className = 'answer-area';
          const ansBox = document.createElement('div');
          ansBox.className = 'flip-answer';
          const aLbl = document.createElement('div'); aLbl.className = 'lbl'; aLbl.textContent = 'Đáp án đúng';
          const aVal = document.createElement('div'); aVal.className = 'ans'; aVal.textContent = qa.answer;
          ansBox.appendChild(aLbl); ansBox.appendChild(aVal);

          const userBox = document.createElement('div');
          userBox.className = 'typing-result ' + (s.isCorrect ? 'correct' : 'wrong');
          userBox.textContent = (s.userInput || '') + (s.isCorrect ? ' ✓ Chính xác' : ' ✕ Chưa đúng');

          area.appendChild(ansBox);
          area.appendChild(userBox);
          panel.appendChild(area);
        } else {
          const wrap = document.createElement('form');
          wrap.className = 'typing-wrap';
          const inp = document.createElement('input');
          inp.type = 'text';
          inp.className = 'typing-input';
          inp.id = 'typingInput';
          inp.placeholder = 'Nhập đáp án và nhấn Enter...';
          inp.autocomplete = 'off';
          inp.setAttribute('aria-label', 'Nhập đáp án');

          const btnRow = document.createElement('div');
          btnRow.className = 'typing-actions';

          const hintBtn = document.createElement('button');
          hintBtn.type = 'button';
          hintBtn.className = 'btn';
          hintBtn.textContent = 'Gợi ý chữ cái';
          const hintBox = document.createElement('div');
          hintBox.className = 'typing-hint-text';
          hintBox.id = 'typingHintText';
          if (typingHintLen > 0) {
            hintBox.textContent = 'Gợi ý: ' + qa.answer.slice(0, typingHintLen) + '...';
          }
          hintBtn.addEventListener('click', function () {
            typingHintLen = Math.min(qa.answer.length, typingHintLen + 2);
            hintBox.textContent = 'Gợi ý: ' + qa.answer.slice(0, typingHintLen) + (typingHintLen < qa.answer.length ? '...' : '');
            inp.focus();
          });

          const subBtn = document.createElement('button');
          subBtn.type = 'submit';
          subBtn.className = 'btn btn-primary';
          subBtn.id = 'btnTypingSubmit';
          subBtn.textContent = 'Kiểm tra';

          btnRow.appendChild(hintBtn);
          btnRow.appendChild(subBtn);
          wrap.appendChild(inp);
          if (typingHintLen > 0 || true) wrap.appendChild(hintBox);
          wrap.appendChild(btnRow);
          wrap.addEventListener('submit', function (e) {
            e.preventDefault();
            answerTyping(inp.value);
          });
          panel.appendChild(wrap);
          setTimeout(function () { if (document.getElementById('typingInput')) document.getElementById('typingInput').focus(); }, 20);
        }
      }
    }

    // FSRS Rating Bar
    if (s.showAnswer) {
      const wasWrongTest = (s.mode === 'mcq' || s.mode === 'typing') && s.isCorrect === false;
      const diffHeader = document.createElement('div');
      diffHeader.className = 'diff-header';
      const hTxt = document.createElement('span');
      hTxt.textContent = s.mode === 'flip'
        ? 'Bạn nhớ thẻ này ở mức nào?'
        : (wasWrongTest ? 'Chưa chính xác — chọn mức độ để ôn lại:' : 'Thẻ này khó với bạn thế nào?');
      const hHint = document.createElement('span');
      hHint.className = 'hint';
      hHint.textContent = 'Phím 1-4 · Enter = Tốt';
      diffHeader.appendChild(hTxt);
      diffHeader.appendChild(hHint);
      panel.appendChild(diffHeader);

      const diffRow = document.createElement('div');
      diffRow.className = 'diff-row';
      [
        { q: 1, kb: '1', cls: 'again', label: 'Again' },
        { q: 3, kb: '2', cls: 'hard', label: 'Hard' },
        { q: 4, kb: '3', cls: 'good', label: 'Good' },
        { q: 5, kb: '4', cls: 'easy', label: 'Easy' }
      ].forEach(function (d) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'diff-btn ' + d.cls;
        b.dataset.q = String(d.q);

        const kb = document.createElement('span'); kb.className = 'kb'; kb.textContent = d.kb;
        const sp = document.createElement('span'); sp.textContent = d.label;
        const sm = document.createElement('small'); sm.className = 'next-interval';
        sm.textContent = SRS.previewInterval(c, d.q, wasWrongTest);

        b.appendChild(kb); b.appendChild(sp); b.appendChild(sm);
        b.addEventListener('click', function () { rateAndNext(d.q); });
        diffRow.appendChild(b);
      });
      panel.appendChild(diffRow);
    }
  }

  /* ========== SUMMARY VIEW ========== */
  function renderSummary(panel, s) {
    panel.textContent = '';
    const pct = s.total ? (s.correct / s.total) * 100 : 0;
    let rank = '💪 Cần cố gắng thêm';
    if (pct >= 90) rank = '🏆 Xuất sắc';
    else if (pct >= 80) rank = '🌟 Giỏi';
    else if (pct >= 65) rank = '👍 Khá';
    else if (pct >= 50) rank = '📚 Trung bình';

    const box = document.createElement('div');
    box.className = 'summary';

    const big = document.createElement('div'); big.className = 'big-score'; big.textContent = s.correct + '/' + s.total;
    const rk = document.createElement('div'); rk.className = 'rank'; rk.textContent = rank + ' · ' + pct.toFixed(1) + '%';

    const stats = document.createElement('div');
    stats.className = 'summary-stats';
    [
      { n: s.duration + 's', l: 'Thời gian' },
      { n: String(s.correct), l: 'Đúng' },
      { n: String(Math.max(0, s.total - s.correct)), l: 'Chưa nhớ' }
    ].forEach(function (it) {
      const sb = document.createElement('div'); sb.className = 'stat-box';
      const nm = document.createElement('div'); nm.className = 'num'; nm.textContent = it.n;
      const lb = document.createElement('div'); lb.className = 'lbl'; lb.textContent = it.l;
      sb.appendChild(nm); sb.appendChild(lb);
      stats.appendChild(sb);
    });

    const acts = document.createElement('div');
    acts.className = 'summary-actions';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'btn';
    backBtn.id = 'btnSummaryBack';
    backBtn.textContent = '← Về trang chủ';
    backBtn.addEventListener('click', function () {
      lastSummary = null;
      renderStudyPanel();
    });

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'btn btn-primary';
    retryBtn.id = 'btnSummaryRetry';
    retryBtn.textContent = '↻ Học lại chế độ này';
    retryBtn.addEventListener('click', function () {
      const cfg = lastConfig || { mode: s.mode, options: s.options || { shuffle: true } };
      lastSummary = null;
      startSession(cfg);
    });

    acts.appendChild(backBtn);
    acts.appendChild(retryBtn);
    box.appendChild(big);
    box.appendChild(rk);
    box.appendChild(stats);
    box.appendChild(acts);
    panel.appendChild(box);
  }

  function renderStudyPanel() {
    const panel = document.getElementById('studyPanel');
    if (!panel) return;
    if (Match.isActive()) return;
    if (session && session.current) {
      renderSessionView(panel);
      return;
    }
    if (lastSummary) {
      renderSummary(panel, lastSummary);
      return;
    }
    renderSetupView(panel);
  }

  /* ========== SIDEBAR CARD LIST (EDIT + DELETE + STAR, PRESERVING SCROLL) ========== */
  function renderCardList() {
    const list = document.getElementById('cardList');
    if (!list || !hooks) return;
    const prevScroll = list.scrollTop;
    const deck = hooks.getActiveDeck();
    let cards = deck.cards.slice();

    const dueCount = cards.filter(SRS.isDue).length;
    const starredCount = cards.filter(function (c) { return c.starred; }).length;
    const wrongCount = cards.filter(function (c) { return (c.wrongCount || 0) > 0; }).length;

    const setTxt = function (id, val) { const el = document.getElementById(id); if (el) el.textContent = String(val); };
    setTxt('chipAll', cards.length);
    setTxt('chipDue', dueCount);
    setTxt('chipStar', starredCount);
    setTxt('chipWrong', wrongCount);
    setTxt('cardCount', cards.length);

    if (cardFilter === 'due') cards = cards.filter(SRS.isDue);
    else if (cardFilter === 'starred') cards = cards.filter(function (c) { return c.starred; });
    else if (cardFilter === 'wrong') cards = cards.filter(function (c) { return (c.wrongCount || 0) > 0; });

    if (cardSearch) {
      const q = SRS.foldVi(cardSearch.trim());
      cards = cards.filter(function (c) {
        return SRS.foldVi(c.front).indexOf(q) !== -1 || SRS.foldVi(c.back).indexOf(q) !== -1;
      });
    }

    list.textContent = '';
    if (!cards.length) {
      const em = document.createElement('div');
      em.className = 'empty-mini';
      em.textContent = 'Không có thẻ nào phù hợp';
      list.appendChild(em);
      return;
    }

    const frag = document.createDocumentFragment();
    cards.forEach(function (c) {
      const status = SRS.getCardStatus(c);
      const due = SRS.getDueLabel(c);
      const wrongN = c.wrongCount || 0;

      const item = document.createElement('div');
      item.className = 'card-item status-' + status + (c.starred ? ' starred' : '');
      item.dataset.id = c.id;

      const dot = document.createElement('span');
      dot.className = 'status-dot ' + status;
      dot.title = SRS.getStatusLabel(status);

      const infoBtn = document.createElement('button');
      infoBtn.type = 'button';
      infoBtn.className = 'info';
      infoBtn.dataset.edit = c.id;
      infoBtn.setAttribute('aria-label', 'Sửa thẻ ' + c.front);

      const fr = document.createElement('div'); fr.className = 'front'; fr.textContent = c.front;
      const bk = document.createElement('div'); bk.className = 'back'; bk.textContent = c.back;
      const badges = document.createElement('div'); badges.className = 'badges';

      const bDue = document.createElement('span');
      bDue.className = 'mini-badge ' + due.cls;
      bDue.textContent = due.text;
      badges.appendChild(bDue);

      if (wrongN > 0) {
        const bWrong = document.createElement('span');
        bWrong.className = 'mini-badge wrong-count';
        bWrong.textContent = 'Sai ' + wrongN;
        badges.appendChild(bWrong);
      }
      if (c.reps > 0) {
        const bRep = document.createElement('span');
        bRep.className = 'mini-badge reps';
        bRep.textContent = c.reps + ' lượt';
        badges.appendChild(bRep);
      }

      infoBtn.appendChild(fr);
      infoBtn.appendChild(bk);
      infoBtn.appendChild(badges);

      const actWrap = document.createElement('div');
      actWrap.className = 'card-item-actions';

      const starBtn = document.createElement('button');
      starBtn.type = 'button';
      starBtn.className = 'star-btn' + (c.starred ? ' on' : '');
      starBtn.dataset.star = c.id;
      starBtn.title = c.starred ? 'Bỏ sao' : 'Gắn sao';
      starBtn.setAttribute('aria-label', (c.starred ? 'Bỏ sao ' : 'Gắn sao ') + c.front);
      starBtn.textContent = c.starred ? '★' : '☆';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'card-act-btn';
      editBtn.dataset.edit = c.id;
      editBtn.title = 'Sửa thẻ';
      editBtn.setAttribute('aria-label', 'Sửa thẻ ' + c.front);
      editBtn.appendChild(makeIcon([{ d: 'M12 20h9' }, { d: 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z' }], 14));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'card-act-btn danger';
      delBtn.dataset.delcard = c.id;
      delBtn.title = 'Xóa thẻ';
      delBtn.setAttribute('aria-label', 'Xóa thẻ ' + c.front);
      delBtn.appendChild(makeIcon([
        { d: 'M3 6h18' },
        { d: 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6' },
        { d: 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2' }
      ], 14));

      actWrap.appendChild(starBtn);
      actWrap.appendChild(editBtn);
      actWrap.appendChild(delBtn);

      item.appendChild(dot);
      item.appendChild(infoBtn);
      item.appendChild(actWrap);
      frag.appendChild(item);
    });

    list.appendChild(frag);
    list.scrollTop = prevScroll;
  }

  function init(appHooks) {
    hooks = appHooks;
    const cl = document.getElementById('cardList');
    if (cl && !cl._bound) {
      cl._bound = true;
      cl.addEventListener('click', function (e) {
        const starBtn = e.target.closest('[data-star]');
        if (starBtn) {
          e.stopPropagation();
          const c = hooks.getActiveDeck().cards.find(function (x) { return x.id === starBtn.dataset.star; });
          if (c) {
            c.starred = !c.starred;
            hooks.saveState();
            renderCardList();
            if (!session && !Match.isActive()) renderStudyPanel();
          }
          return;
        }
        const delBtn = e.target.closest('[data-delcard]');
        if (delBtn) {
          e.stopPropagation();
          hooks.deleteCardWithConfirm(delBtn.dataset.delcard);
          return;
        }
        const editEl = e.target.closest('[data-edit]');
        if (editEl) {
          hooks.openEditCard(editEl.dataset.edit);
        }
      });
    }
  }

  root.Flashcard = root.Flashcard || {};
  root.Flashcard.Study = {
    init: init,
    startSession: startSession,
    renderStudyPanel: renderStudyPanel,
    renderCardList: renderCardList,
    answerMcq: answerMcq,
    flipCardReveal: flipCardReveal,
    rateAndNext: rateAndNext,
    getSession: function () { return session; },
    clearSession: function () { session = null; lastSummary = null; Match.exit(); },
    setFilter: function (f) { cardFilter = f; renderCardList(); },
    setSearch: function (q) { cardSearch = q; renderCardList(); }
  };
})(window);
