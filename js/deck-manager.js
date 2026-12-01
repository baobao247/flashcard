/* ========== FLASHCARD PRO — PRESET DECKS & DECK MANAGER ========== */
(function (root) {
  'use strict';

  const SRS = root.Flashcard.SRS;

  const SAMPLE_PRESET_DECKS = [
    {
      name: 'Từ Vựng IELTS Cốt Lõi',
      emoji: '🇬🇧',
      cards: [
        { front: 'Ubiquitous (adj)', back: 'Phổ biến, có mặt ở khắp mọi nơi cùng lúc' },
        { front: 'Pragmatic (adj)', back: 'Thực tế, coi trọng tính ứng dụng và kết quả hơn lý thuyết' },
        { front: 'Resilient (adj)', back: 'Kiên cường, có khả năng phục hồi nhanh chóng sau biến cố' },
        { front: 'Meticulous (adj)', back: 'Tỉ mỉ, cẩn thận từng li từng tí, chú ý chi tiết' },
        { front: 'Persevere (v)', back: 'Kiên trì, quyết tâm vượt qua khó khăn để đạt mục tiêu' },
        { front: 'Eloquent (adj)', back: 'Có tài hùng biện, ăn nói lưu loát và thuyết phục' },
        { front: 'Ambiguous (adj)', back: 'Mơ hồ, nước đôi, có thể hiểu theo nhiều cách khác nhau' },
        { front: 'Scrutinize (v)', back: 'Xem xét kỹ lưỡng, khảo sát cẩn thận từng chi tiết' },
        { front: 'Substantiate (v)', back: 'Chứng minh, cung cấp bằng chứng xác thực' },
        { front: 'Ephemeral (adj)', back: 'Phù du, chóng tàn, chỉ tồn tại trong khoảng thời gian rất ngắn' },
        { front: 'Paradigm (n)', back: 'Mô hình, khuôn mẫu chuẩn mực tư duy' },
        { front: 'Exacerbate (v)', back: 'Làm trầm trọng thêm, khiến vấn đề tồi tệ hơn' },
        { front: 'Mitigate (v)', back: 'Giảm nhẹ, xoa dịu mức độ nghiêm trọng hoặc thiệt hại' },
        { front: 'Plausible (adj)', back: 'Hợp lý, đáng tin cậy, có vẻ đúng' },
        { front: 'Comprehensive (adj)', back: 'Toàn diện, bao hàm đầy đủ mọi khía cạnh' },
        { front: 'Discrepancy (n)', back: 'Sự khác biệt, sai lệch, không nhất quán giữa hai dữ liệu' },
        { front: 'Proficient (adj)', back: 'Thành thạo, điêu luyện trong một kỹ năng hay lĩnh vực' },
        { front: 'Feasible (adj)', back: 'Khả thi, có thể thực hiện thành công trong thực tế' },
        { front: 'Reconcile (v)', back: 'Hòa giải, giải quyết sự bất đồng hoặc khác biệt' },
        { front: 'Detrimental (adj)', back: 'Có hại, gây tổn hại cho sức khỏe hoặc kết quả' }
      ]
    },
    {
      name: 'Thuật Ngữ Web Dev & IT',
      emoji: '💻',
      cards: [
        { front: 'API', back: 'Application Programming Interface - Giao diện kết nối và trao đổi dữ liệu giữa các phần mềm' },
        { front: 'DOM', back: 'Document Object Model - Cây phân cấp đối tượng đại diện cho cấu trúc tài liệu HTML' },
        { front: 'Asynchronous (Async)', back: 'Bất đồng bộ - Tác vụ chạy nền không làm nghẽn tiến trình thực thi chính' },
        { front: 'Closure', back: 'Hàm nội bộ có khả năng ghi nhớ và truy cập các biến ở phạm vi bên ngoài nó' },
        { front: 'Responsive Design', back: 'Thiết kế web tự động thích ứng tối ưu trên mọi kích thước màn hình thiết bị' },
        { front: 'RESTful API', back: 'Kiến trúc API chuẩn sử dụng các HTTP method GET, POST, PUT, DELETE không lưu trạng thái' },
        { front: 'JWT', back: 'JSON Web Token - Chuỗi mã hóa nhỏ gọn dùng để xác thực và ủy quyền người dùng an toàn' },
        { front: 'Debounce', back: 'Kỹ thuật hoãn thực thi một hàm cho đến khi người dùng ngừng thao tác trong khoảng thời gian xác định' },
        { front: 'Event Loop', back: 'Cơ chế điều phối đơn luồng trong JS xử lý hàng đợi sự kiện call stack và task queue' },
        { front: 'LocalStorage', back: 'Bộ nhớ lưu trữ dữ liệu dạng key-value bền vững trên trình duyệt của máy khách' },
        { front: 'CSS Flexbox', back: 'Mô hình bố cục 1 chiều (theo hàng hoặc cột) giúp căn chỉnh và phân chia không gian linh hoạt' },
        { front: 'CSS Grid', back: 'Hệ thống bố cục 2 chiều (hàng và cột) mạnh mẽ cho giao diện web phức tạp' },
        { front: 'Cross-Origin (CORS)', back: 'Chính sách bảo mật trình duyệt kiểm soát tài nguyên tải từ domain khác' },
        { front: 'Single Page App (SPA)', back: 'Ứng dụng web tải một trang duy nhất và cập nhật nội dung động không cần reload' },
        { front: 'Semantic HTML', back: 'Việc dùng thẻ HTML đúng ý nghĩa ngữ nghĩa (header, nav, main, footer) hỗ trợ SEO và a11y' }
      ]
    },
    {
      name: 'Thành Ngữ Tiếng Anh Phổ Biến',
      emoji: '🎯',
      cards: [
        { front: 'Piece of cake', back: 'Cực kỳ dễ dàng, dễ như ăn kẹo' },
        { front: 'Break a leg', back: 'Lời chúc may mắn (thường dùng trước buổi biểu diễn hoặc kỳ thi)' },
        { front: 'Bite the bullet', back: 'Cắn răng chịu đựng, dũng cảm đối mặt với điều khó chịu không thể tránh' },
        { front: 'Under the weather', back: 'Cảm thấy không khỏe, hơi mệt mỏi trong người' },
        { front: 'Hit the books', back: 'Bắt đầu cắm đầu vào học tập một cách nghiêm túc' },
        { front: 'Hit the nail on the head', back: 'Nói trúng phóc, đoán chính xác tuyệt đối bản chất sự việc' },
        { front: 'Cost an arm and a leg', back: 'Rất đắt đỏ, tốn kém cả gia tài' },
        { front: 'Once in a blue moon', back: 'Rất hiếm khi xảy ra, năm thì mười họa' },
        { front: 'Kill two birds with one stone', back: 'Một mũi tên trúng hai đích, đạt hai mục tiêu cùng lúc' },
        { front: 'Blessing in disguise', back: 'Trong cái rủi có cái may, thoạt đầu tưởng tệ nhưng hóa ra lại tốt' },
        { front: 'See eye to eye', back: 'Đồng quan điểm, nhất trí hoàn toàn với ai đó' },
        { front: 'Through thick and thin', back: 'Cùng nhau trải qua mọi thăng trầm, hoạn nạn gắn bó' },
        { front: 'Call it a day', back: 'Quyết định dừng công việc hôm nay và nghỉ ngơi' },
        { front: 'Burn the midnight oil', back: 'Thức khuya làm việc hoặc ôn thi tới nửa đêm' },
        { front: 'Spill the beans', back: 'Lỡ làm lộ bí mật hoặc thông tin kín' }
      ]
    }
  ];

  let hooks = null;
  let bound = false;

  function makeIcon(svgPath) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svgPath.forEach(function (d) {
      const p = document.createElementNS('http://www.w3.org/2000/svg', d.tag || 'path');
      Object.keys(d).forEach(function (k) {
        if (k !== 'tag') p.setAttribute(k, d[k]);
      });
      svg.appendChild(p);
    });
    return svg;
  }

  function loadPresetDeck(index) {
    const preset = SAMPLE_PRESET_DECKS[index];
    if (!preset || !hooks) return;
    const state = hooks.getState();

    let targetDeck = state.decks.find(function (d) {
      return d.name === preset.name || d.name.indexOf(preset.name) !== -1;
    });

    if (!targetDeck) {
      targetDeck = {
        id: 'deck_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: preset.name,
        emoji: preset.emoji,
        cards: [],
        createdAt: SRS.now()
      };
      state.decks.push(targetDeck);
    }

    let added = 0;
    preset.cards.forEach(function (c) {
      const exists = targetDeck.cards.some(function (ex) {
        return ex.front.trim().toLowerCase() === c.front.trim().toLowerCase();
      });
      if (!exists) {
        targetDeck.cards.push(SRS.createCard(c.front, c.back));
        added++;
      }
    });

    state.activeDeckId = targetDeck.id;
    hooks.saveState();
    renderDecksModal();
    renderDeckSelect();
    hooks.onDeckChanged();
    hooks.toast('Đã nạp bộ "' + preset.name + '" (+' + added + ' thẻ mới)', 'success');
  }

  function renderDeckSelect() {
    const sel = document.getElementById('deckSelect');
    if (!sel || !hooks) return;
    const state = hooks.getState();
    sel.textContent = '';
    state.decks.forEach(function (d) {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.selected = d.id === state.activeDeckId;
      opt.textContent = (d.emoji || '📚') + ' ' + d.name + ' (' + d.cards.length + ')';
      sel.appendChild(opt);
    });
  }

  function renderDecksModal() {
    const list = document.getElementById('decksList');
    if (!list || !hooks) return;
    const state = hooks.getState();
    list.textContent = '';

    state.decks.forEach(function (d) {
      const isActive = d.id === state.activeDeckId;
      const dueCount = d.cards.filter(SRS.isDue).length;

      const row = document.createElement('div');
      row.className = 'deck-row' + (isActive ? ' active' : '');
      row.dataset.deck = d.id;

      const pickBtn = document.createElement('button');
      pickBtn.type = 'button';
      pickBtn.className = 'deck-pick-btn';
      pickBtn.dataset.deck = d.id;

      const emo = document.createElement('span');
      emo.className = 'deck-emoji';
      emo.textContent = d.emoji || '📚';

      const info = document.createElement('span');
      info.className = 'deck-info';

      const title = document.createElement('span');
      title.className = 'deck-name';
      title.textContent = d.name;

      const meta = document.createElement('span');
      meta.className = 'deck-meta';
      meta.textContent = d.cards.length + ' thẻ · ' + dueCount + ' đến hạn';

      info.appendChild(title);
      info.appendChild(meta);
      pickBtn.appendChild(emo);
      pickBtn.appendChild(info);

      const actions = document.createElement('div');
      actions.className = 'deck-actions';

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'icon-btn-sm';
      renameBtn.dataset.renamedeck = d.id;
      renameBtn.title = 'Đổi tên bộ thẻ';
      renameBtn.setAttribute('aria-label', 'Đổi tên bộ thẻ ' + d.name);
      renameBtn.appendChild(makeIcon([{ d: 'M12 20h9' }, { d: 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z' }]));
      actions.appendChild(renameBtn);

      const cloneBtn = document.createElement('button');
      cloneBtn.type = 'button';
      cloneBtn.className = 'icon-btn-sm';
      cloneBtn.dataset.clonedeck = d.id;
      cloneBtn.title = 'Nhân bản bộ thẻ';
      cloneBtn.setAttribute('aria-label', 'Nhân bản bộ thẻ ' + d.name);
      cloneBtn.appendChild(makeIcon([
        { tag: 'rect', x: '9', y: '9', width: '13', height: '13', rx: '2' },
        { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }
      ]));
      actions.appendChild(cloneBtn);

      if (state.decks.length > 1) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'icon-btn-sm danger';
        delBtn.dataset.deldeck = d.id;
        delBtn.title = 'Xóa bộ thẻ';
        delBtn.setAttribute('aria-label', 'Xóa bộ thẻ ' + d.name);
        delBtn.appendChild(makeIcon([
          { d: 'M3 6h18' },
          { d: 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6' },
          { d: 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2' }
        ]));
        actions.appendChild(delBtn);
      }

      row.appendChild(pickBtn);
      row.appendChild(actions);
      list.appendChild(row);
    });
  }

  function init(appHooks) {
    hooks = appHooks;
    if (bound) return;
    bound = true;

    const dl = document.getElementById('decksList');
    if (dl) {
      dl.addEventListener('click', function (e) {
        const state = hooks.getState();

        const renameBtn = e.target.closest('[data-renamedeck]');
        if (renameBtn) {
          e.stopPropagation();
          const id = renameBtn.dataset.renamedeck;
          const target = state.decks.find(function (d) { return d.id === id; });
          if (!target) return;
          hooks.openRenameDialog(target.name, function (newName) {
            if (!newName) return;
            target.name = newName;
            hooks.saveState();
            renderDecksModal();
            renderDeckSelect();
            hooks.toast('Đã đổi tên thành "' + newName + '"', 'success');
          });
          return;
        }

        const cloneBtn = e.target.closest('[data-clonedeck]');
        if (cloneBtn) {
          e.stopPropagation();
          const id = cloneBtn.dataset.clonedeck;
          const target = state.decks.find(function (d) { return d.id === id; });
          if (!target) return;
          const newDeck = {
            id: 'deck_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            name: target.name + ' (Bản sao)',
            emoji: target.emoji || '📚',
            cards: target.cards.map(function (c) {
              return Object.assign({}, c, { id: SRS.uid() });
            }),
            createdAt: SRS.now()
          };
          state.decks.push(newDeck);
          state.activeDeckId = newDeck.id;
          hooks.saveState();
          renderDecksModal();
          renderDeckSelect();
          hooks.onDeckChanged();
          hooks.toast('Đã nhân bản bộ thẻ: ' + newDeck.name, 'success');
          return;
        }

        const delBtn = e.target.closest('[data-deldeck]');
        if (delBtn) {
          e.stopPropagation();
          const id = delBtn.dataset.deldeck;
          const target = state.decks.find(function (d) { return d.id === id; });
          if (!target || state.decks.length <= 1) return;
          hooks.confirmAction(
            'Xóa bộ thẻ "' + target.name + '" và toàn bộ ' + target.cards.length + ' thẻ bên trong?',
            function () {
              state.decks = state.decks.filter(function (d) { return d.id !== id; });
              if (state.activeDeckId === id) state.activeDeckId = state.decks[0].id;
              hooks.saveState();
              renderDecksModal();
              renderDeckSelect();
              hooks.onDeckChanged();
              hooks.toast('Đã xóa bộ thẻ "' + target.name + '"', 'info');
            }
          );
          return;
        }

        const pickBtn = e.target.closest('[data-deck]');
        if (pickBtn) {
          state.activeDeckId = pickBtn.dataset.deck;
          hooks.saveState();
          renderDeckSelect();
          renderDecksModal();
          hooks.onDeckChanged();
          const dlg = document.getElementById('decksDialog');
          if (dlg && dlg.open) dlg.close();
        }
      });
    }

    const createForm = document.getElementById('createDeckForm');
    if (createForm) {
      createForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const inp = document.getElementById('newDeckName');
        const name = inp ? inp.value.trim() : '';
        if (!name) {
          hooks.toast('Vui lòng nhập tên bộ thẻ', 'error');
          return;
        }
        const state = hooks.getState();
        const emojis = ['📚', '📖', '✏️', '🎯', '⭐', '🌟', '🔥', '💡', '🧠', '🎨'];
        const deck = {
          id: SRS.uid(),
          name: name,
          emoji: emojis[Math.floor(Math.random() * emojis.length)],
          cards: [],
          createdAt: SRS.now()
        };
        state.decks.push(deck);
        state.activeDeckId = deck.id;
        inp.value = '';
        hooks.saveState();
        renderDeckSelect();
        renderDecksModal();
        hooks.onDeckChanged();
        hooks.toast('Đã tạo bộ "' + name + '"', 'success');
      });
    }

    const ds = document.getElementById('deckSelect');
    if (ds) {
      ds.addEventListener('change', function (e) {
        const state = hooks.getState();
        state.activeDeckId = e.target.value;
        hooks.saveState();
        hooks.onDeckChanged();
      });
    }

    document.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        loadPresetDeck(parseInt(btn.dataset.preset, 10));
      });
    });
  }

  root.Flashcard = root.Flashcard || {};
  root.Flashcard.Decks = {
    SAMPLE_PRESET_DECKS: SAMPLE_PRESET_DECKS,
    init: init,
    loadPresetDeck: loadPresetDeck,
    renderDeckSelect: renderDeckSelect,
    renderDecksModal: renderDecksModal
  };
})(window);
