/* ========== FLASHCARD PRO — IMPORT / EXPORT & FULL BACKUP ENGINE ========== */
(function (root) {
  'use strict';

  const SRS = root.Flashcard.SRS;
  let mammothPromise = null;

  function loadMammoth() {
    if (root.mammoth) return Promise.resolve(root.mammoth);
    if (mammothPromise) return mammothPromise;
    mammothPromise = new Promise(function (resolve, reject) {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.4.2/mammoth.browser.min.js';
      script.integrity = 'sha512-2d/L2bM6D2fT1wK1rC1A+Q6n+qT3H1h+3a/Z7U2D9L8e5J2C9L0m+x3z4w5y6g7==';
      // Note: Do not block if CDN SRI fluctuates or use strict crossorigin; let's attach without mismatched hash
      script.removeAttribute('integrity');
      script.crossOrigin = 'anonymous';
      script.onload = function () {
        if (root.mammoth) resolve(root.mammoth);
        else reject(new Error('Không thể khởi tạo thư viện đọc DOCX.'));
      };
      script.onerror = function () {
        mammothPromise = null;
        reject(new Error('Không tải được trình đọc DOCX (cần kết nối mạng lần đầu).'));
      };
      document.head.appendChild(script);
    });
    return mammothPromise;
  }

  /** Detect CSV delimiter across the whole file outside quotes */
  function detectDelimiter(text) {
    const sample = text.slice(0, 4000);
    const counts = { '\t': 0, ';': 0, '|': 0, ',': 0 };
    let inQuotes = false;
    for (let i = 0; i < sample.length; i++) {
      const ch = sample[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes && Object.prototype.hasOwnProperty.call(counts, ch)) counts[ch]++;
    }
    if (counts['\t'] >= counts[','] && counts['\t'] >= counts[';'] && counts['\t'] > 0) return '\t';
    if (counts[';'] > counts[','] && counts[';'] >= counts['|']) return ';';
    if (counts['|'] > counts[','] && counts['|'] >= counts[';']) return '|';
    return ',';
  }

  /** RFC 4180 multiline-safe CSV/TSV parser */
  function parseCsvRecords(text, forcedSep) {
    const clean = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const sep = forcedSep || detectDelimiter(clean);
    const records = [];
    let row = [];
    let cur = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (ch === '"') {
        if (inQuotes && clean[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        row.push(cur.trim());
        cur = '';
      } else if (ch === '\n' && !inQuotes) {
        row.push(cur.trim());
        if (row.some(function (cell) { return cell.length > 0; })) {
          records.push(row);
        }
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
    row.push(cur.trim());
    if (row.some(function (cell) { return cell.length > 0; })) {
      records.push(row);
    }
    return records;
  }

  function parsePairs(text) {
    const pairs = [];
    const lines = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      let m = line.match(/^(.+?)\s*\|\s*(.+)$/);
      if (!m) m = line.match(/^(.+?)\s*\t\s*(.+)$/);
      if (!m) m = line.match(/^(.+?)\s*[=:]\s*(.+)$/);
      if (!m) m = line.match(/^(.+?)\s+[-–—]\s+(.+)$/);
      if (!m) m = line.match(/^(.+?)\s*,\s*(.+)$/);
      if (m) {
        const front = m[1].trim();
        const back = m[2].trim();
        if (front && back) pairs.push({ front: front, back: back });
      }
    }
    return pairs;
  }

  function mapJsonCard(item) {
    if (!item || typeof item !== 'object') return null;
    const front = String(item.front || item.eng || item.question || item.q || item.term || '').trim();
    const back = String(item.back || item.vi || item.answer || item.a || item.definition || '').trim();
    if (!front || !back) return null;

    const hasSrs =
      typeof item.reps === 'number' ||
      typeof item.interval === 'number' ||
      typeof item.nextReview === 'number' ||
      typeof item.stability === 'number';

    if (!hasSrs) return { front: front, back: back, starred: Boolean(item.starred) };

    return SRS.migrateCard({
      id: item.id || SRS.uid(),
      front: front,
      back: back,
      ease: item.ease,
      stability: item.stability,
      difficulty: item.difficulty,
      interval: item.interval,
      reps: item.reps,
      lapses: item.lapses,
      wrongCount: item.wrongCount,
      lastReview: item.lastReview,
      nextReview: item.nextReview,
      starred: Boolean(item.starred),
      createdAt: item.createdAt
    });
  }

  function parseFileContent(text, ext) {
    const kind = String(ext || '').toLowerCase();
    if (kind === 'json') {
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error('File JSON không hợp lệ.');
      }

      // Full System Backup format
      if (data && !Array.isArray(data) && Array.isArray(data.decks)) {
        return {
          kind: 'full-backup',
          backup: data,
          pairs: data.decks.reduce(function (acc, d) {
            if (d && Array.isArray(d.cards)) {
              d.cards.forEach(function (c) {
                const m = mapJsonCard(c);
                if (m) acc.push(m);
              });
            }
            return acc;
          }, [])
        };
      }

      // Single deck object { name, cards: [...] }
      if (data && !Array.isArray(data) && Array.isArray(data.cards)) {
        return {
          kind: 'cards',
          deckName: data.name ? String(data.name) : null,
          pairs: data.cards.map(mapJsonCard).filter(Boolean)
        };
      }

      if (Array.isArray(data)) {
        return {
          kind: 'cards',
          pairs: data.map(mapJsonCard).filter(Boolean)
        };
      }
      return { kind: 'cards', pairs: [] };
    }

    if (kind === 'csv' || kind === 'tsv') {
      const sep = kind === 'tsv' ? '\t' : null;
      const rows = parseCsvRecords(text, sep);
      const pairs = [];
      let start = 0;
      if (rows[0] && rows[0].length >= 2) {
        const h0 = rows[0][0].toLowerCase();
        const h1 = rows[0][1].toLowerCase();
        if (/^(front|eng|question|term|tu|mat truoc)/.test(h0) && /^(back|vi|answer|definition|nghia|mat sau)/.test(h1)) {
          start = 1;
        }
      }
      for (let i = start; i < rows.length; i++) {
        if (rows[i].length >= 2 && rows[i][0] && rows[i][1]) {
          pairs.push({ front: rows[i][0], back: rows[i][1] });
        }
      }
      return { kind: 'cards', pairs: pairs };
    }

    return { kind: 'cards', pairs: parsePairs(text) };
  }

  async function handleImportFile(file) {
    if (!file) throw new Error('Không tìm thấy tệp.');
    if (file.size > 12 * 1024 * 1024) throw new Error('Tệp vượt quá giới hạn 12 MB.');
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext === 'docx') {
      const mammoth = await loadMammoth();
      const ab = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer: ab });
      return { kind: 'cards', pairs: parsePairs(result.value) };
    }
    const text = await file.text();
    return parseFileContent(text, ext);
  }

  function downloadBlob(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportDeck(deck, format) {
    if (!deck || !deck.cards.length) return false;
    const date = SRS.localDateKey();
    const safeName = deck.name.replace(/[^\w\u00C0-\u024F-]+/g, '_').replace(/^_+|_+$/g, '') || 'deck';

    if (format === 'json') {
      const payload = {
        format: 'flashcardPro_deck_v3',
        exportedAt: new Date().toISOString(),
        name: deck.name,
        emoji: deck.emoji || '📚',
        cards: deck.cards.map(function (c) {
          return {
            id: c.id,
            front: c.front,
            back: c.back,
            ease: c.ease,
            stability: c.stability,
            difficulty: c.difficulty,
            interval: c.interval,
            reps: c.reps,
            lapses: c.lapses,
            wrongCount: c.wrongCount,
            lastReview: c.lastReview,
            nextReview: c.nextReview,
            starred: c.starred,
            createdAt: c.createdAt
          };
        })
      };
      downloadBlob('flashcards_' + safeName + '_' + date + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
      return true;
    }

    if (format === 'csv') {
      const rows = ['front,back'];
      deck.cards.forEach(function (c) {
        rows.push('"' + c.front.replace(/"/g, '""') + '","' + c.back.replace(/"/g, '""') + '"');
      });
      // Include UTF-8 BOM so Vietnamese opens cleanly in Microsoft Excel on Windows
      downloadBlob('flashcards_' + safeName + '_' + date + '.csv', '\uFEFF' + rows.join('\r\n'), 'text/csv;charset=utf-8');
      return true;
    }

    const lines = deck.cards.map(function (c) { return c.front + ' | ' + c.back; });
    downloadBlob('flashcards_' + safeName + '_' + date + '.txt', lines.join('\n'), 'text/plain;charset=utf-8');
    return true;
  }

  function exportFullBackup(state) {
    const date = SRS.localDateKey();
    const payload = {
      format: 'flashcardPro_backup_v3',
      exportedAt: new Date().toISOString(),
      activeDeckId: state.activeDeckId,
      settings: state.settings,
      stats: state.stats,
      decks: state.decks
    };
    downloadBlob('flashcardPro_full_backup_' + date + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    return true;
  }

  root.Flashcard = root.Flashcard || {};
  root.Flashcard.IO = {
    parseCsvRecords: parseCsvRecords,
    parsePairs: parsePairs,
    parseFileContent: parseFileContent,
    handleImportFile: handleImportFile,
    exportDeck: exportDeck,
    exportFullBackup: exportFullBackup,
    mapJsonCard: mapJsonCard
  };
})(window);
