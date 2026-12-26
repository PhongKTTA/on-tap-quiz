// ===== core.js =====

      const FIREBASE_DB_URL = 'https://leaderboard-28aea-default-rtdb.asia-southeast1.firebasedatabase.app';
      const _nativePerfNow = (typeof performance !== 'undefined' && performance.now) ? performance.now.bind(performance) : () => Date.now();
      const _nativeDateNow = Date.now.bind(Date);
      const STORAGE_KEY_NAME = 'ls8_player_name_v1';
      const STORAGE_KEY_LOCAL_LB = 'ls8_leaderboard_local_v1';
      const STORAGE_KEY_HISTORY = 'ls8_history_v1';
      const STORAGE_KEY_THEME = 'ls8_theme_v1';
      const STORAGE_KEY_BOOKMARKS = 'ls8_bookmarks_v1';
      const MAX_VIOLATIONS = 3;
      const MAX_STRIKES_TO_BAN = 2;
      const STORAGE_KEY_DEVICE_FP = 'ls8_device_fp_v1';
      const STORAGE_KEY_LOCAL_BAN = 'ls8_device_banned_v1';
      const STORAGE_KEY_STRIKES = 'ls8_cheat_strikes_v1';
      const AUTO_ADVANCE_MS = 900;
      const KEYS = ['A', 'B', 'C', 'D'];

      const PINNED_ENTRIES = [];

      const MODE_CONFIG = {
        classic: { label: 'Tiêu chuẩn', short: 'Tiêu chuẩn', icon: '🎯', timeMs: 6500, ranked: true, lives: 0 },
        speed: { label: 'Siêu tốc', short: 'Siêu tốc', icon: '⚡', timeMs: 4000, ranked: true, lives: 0 },
        oneshot: { label: 'Một mạng', short: 'Một mạng', icon: '💀', timeMs: 6000, ranked: true, lives: 1 },
        blitz: { label: 'Blitz 60s', short: 'Blitz 60s', icon: '⏱', timeMs: 60000, ranked: true, lives: 0, globalTimer: true },
        ramp: { label: 'Tăng tốc', short: 'Tăng tốc', icon: '🔥', timeMs: 7000, ranked: true, lives: 0, rampStepMs: 250, minTimeMs: 2500 },
        survival: { label: 'Sinh tồn', short: 'Sinh tồn', icon: '❤️', timeMs: 6500, ranked: false, lives: 3 },
        reverse: { label: 'Đảo ngược', short: 'Đảo ngược', icon: '🔁', timeMs: 8000, ranked: false, lives: 0, reverse: true },
        practice: { label: 'Luyện tập', short: 'Luyện tập', icon: '📖', timeMs: 0, ranked: false, lives: 0 },
        hardcore: { label: 'Ác mộng', short: 'Ác mộng', icon: '💣', timeMs: 3000, ranked: true, lives: 0 },
        marathon: { label: 'Marathon', short: 'Marathon', icon: '🏃', timeMs: 8000, ranked: true, lives: 0 }
      };


      const _salt = Math.random().toString(36).slice(2, 10);
      function _hashScore(score, total, avgTime, violations, mode) {
        const str = `${score}|${total}|${avgTime}|${violations}|${mode}|${_salt}`;
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
          h ^= str.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return (h >>> 0).toString(16);
      }

      const FROZEN_BANK = Object.freeze(QUESTION_DATA.map(item => Object.freeze({
        id: item.id,
        subject: item.subject || 'su',
        topic: item.topic,
        question: item.q,
        options: Object.freeze(item.o.slice()),
        correct: item.a
      })));

      // State
      let selectedSubject = 'su';
      let selectedTopic = 'all';
      let selectedMode = 'classic';
      let shuffleEnabled = true;
      let antiCheatEnabled = true;
      let soundEnabled = false;
      let darkMode = false;
      let audioCtx = null;
      let bookmarkedIds = new Set();

      let activeQuestions = [];
      let currentIndex = 0;
      let results = [];
      let currentStreak = 0;
      let maxStreak = 0;
      let livesLeft = 0;
      let fiftyUsedOnQ = false;
      let currentRunIsSubset = false;
      let summaryFilter = 'all';
      let lbFilterTopic = 'all';
      let lbFilterMode = 'all';
      let lastScreenBeforeLb = 'start';
      let lastSubmittedEntryTs = null;
      let lbSearchQuery = '';
      let blitzStartPerf = 0;
      let isLocked = false;
      let quizInProgress = false;
      let questionStartPerf = 0;
      let questionStartWall = 0;
      let sessionStartPerf = 0;
      let sessionStartWall = 0;
      let rafId = null;
      let autoNextTimeout = null;
      let watchdogInterval = null;
      let lastTickSec = null;
      let lastWatchPerf = 0;
      let lastWatchWall = 0;
      let violations = 0;
      let violationLog = [];
      let runDisqualified = false;
      let lastViolationAt = 0;
      let expectedCorrectCount = 0;
      let reactionTimesMs = [];
      let trustedClicksCount = 0;
      let untrustedEventsCount = 0;
      let pendingModalCloseAction = null;

      // Flashcards state
      let fcIndex = 0;
      let fcFlipped = false;

      // DOM helpers
      const $ = id => document.getElementById(id);
      const startScreen = $('startScreen');
      const quizScreen = $('quizScreen');
      const flashcardScreen = $('flashcardScreen');
      const summaryScreen = $('summaryScreen');
      const leaderboardScreen = $('leaderboardScreen');
      const kbdHint = $('kbdHint');
      const homeBtn = $('homeBtn');
      const openLeaderboardBtn = $('openLeaderboardBtn');
      const themeToggle = $('themeToggle');
      const soundToggle = $('soundToggle');

      const playerNameInput = $('playerNameInput');
      const selectedCountDisplay = $('selectedCountDisplay');
      const selectedTimeDisplay = $('selectedTimeDisplay');
      const personalBestDisplay = $('personalBestDisplay');
      const modeGrid = $('modeGrid');
      const topicPills = $('topicPills');
      const bookmarkTopicPill = $('bookmarkTopicPill');
      const shuffleToggle = $('shuffleToggle');
      const shuffleSwitch = $('shuffleSwitch');
      const antiCheatToggle = $('antiCheatToggle');
      const antiCheatSwitch = $('antiCheatSwitch');
      const startBtn = $('startBtn');
      const openFlashcardBtn = $('openFlashcardBtn');
      const historyPreviewWrap = $('historyPreviewWrap');
      const historyPreviewList = $('historyPreviewList');
      const clearHistoryBtn = $('clearHistoryBtn');

      const progressFill = $('progressFill');
      const qCounter = $('qCounter');
      const qTopic = $('qTopic');
      const streakPill = $('streakPill');
      const livesPill = $('livesPill');
      const shieldPill = $('shieldPill');
      const timerBadge = $('timerBadge');
      const timerFill = $('timerFill');
      const questionText = $('questionText');
      const bookmarkBtn = $('bookmarkBtn');
      const optionsList = $('optionsList');
      const practiceTools = $('practiceTools');
      const fiftyFiftyBtn = $('fiftyFiftyBtn');
      const feedbackText = $('feedbackText');
      const nextBtn = $('nextBtn');

      const fcCounter = $('fcCounter');
      const fcBox = $('flashcardBox');
      const fcTopic = $('fcTopic');
      const fcText = $('fcText');
      const fcHint = $('fcHint');
      const fcPrevBtn = $('fcPrevBtn');
      const fcFlipBtn = $('fcFlipBtn');
      const fcNextBtn = $('fcNextBtn');

      const scoreRing = $('scoreRing');
      const scoreNumber = $('scoreNumber');
      const scoreTotal = $('scoreTotal');
      const summaryTitle = $('summaryTitle');
      const summarySubtitle = $('summarySubtitle');
      const badgesRow = $('badgesRow');
      const lbSyncNote = $('lbSyncNote');
      const statCorrect = $('statCorrect');
      const statWrong = $('statWrong');
      const statMaxStreak = $('statMaxStreak');
      const statAvgTime = $('statAvgTime');
      const retryAllBtn = $('retryAllBtn');
      const retryWrongBtn = $('retryWrongBtn');
      const shareResultBtn = $('shareResultBtn');
      const topicBreakdownBox = $('topicBreakdownBox');
      const topicBreakdownList = $('topicBreakdownList');
      const filterTabs = $('filterTabs');
      const summaryTableBody = $('summaryTableBody');

      const lbPreviewTitle = $('lbPreviewTitle');
      const lbPreviewStatus = $('lbPreviewStatus');
      const lbPreviewList = $('lbPreviewList');
      const viewFullLbBtn = $('viewFullLbBtn');
      const lbScreenStatus = $('lbScreenStatus');
      const refreshLbBtn = $('refreshLbBtn');
      const lbFilterPills = $('lbFilterPills');
      const lbModePills = $('lbModePills');
      const lbSearchInput = $('lbSearchInput');
      const lbMeBar = $('lbMeBar');
      const lbPodium = $('lbPodium');
      const lbLegendRow = $('lbLegendRow');
      const leaderboardList = $('leaderboardList');
      const lbBackBtn = $('lbBackBtn');

      const acOverlay = $('acOverlay');
      const acModalBox = $('acModalBox');
      const acIcon = $('acIcon');
      const acTitle = $('acTitle');
      const acDesc = $('acDesc');
      const acConfirmBtn = $('acConfirmBtn');

      function formatAvgTime(val) {
        return (Number(val) || 0).toFixed(2);
      }

      function getEntryTotalTime(entry) {
        if (entry.totalTime !== null && entry.totalTime !== undefined && Number.isFinite(Number(entry.totalTime))) {
          return Number(entry.totalTime);
        }
        return Number(((Number(entry.avgTime) || 0) * (Number(entry.total) || 20)).toFixed(2));
      }

      function formatTotalTime(sec) {
        const n = Number(sec) || 0;
        if (n < 0) return `${formatAvgTime(n)}s`;
        if (n >= 60) {
          const m = Math.floor(n / 60);
          const s = (n - m * 60).toFixed(1).replace(/\.0$/, '');
          return `${m}p ${s}s`;
        }
        return `${Math.abs(n * 10 - Math.round(n * 10)) > 1e-6 ? n.toFixed(2) : n.toFixed(1)}s`;
      }

      function formatDateShort(ts) {
        if (!ts || ts < 100000) return 'Ghim Top';
        try {
          return new Date(ts).toLocaleString('vi-VN', {
            day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
          });
        } catch (_) {
          return '—';
        }
      }

      function getModeMeta(modeKey) {
        if (modeKey && MODE_CONFIG[modeKey]) {
          return { key: modeKey, ...MODE_CONFIG[modeKey] };
        }
        return { key: 'legacy', label: 'Tiêu chuẩn (bản cũ)', short: 'Bản cũ', icon: '📄', timeMs: 6500, ranked: true, lives: 0 };
      }

      function loadBookmarks() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY_BOOKMARKS);
          const arr = raw ? JSON.parse(raw) : [];
          bookmarkedIds = new Set(Array.isArray(arr) ? arr : []);
        } catch (_) {
          bookmarkedIds = new Set();
        }
        updateBookmarkPill();
      }

      function saveBookmarks() {
        try {
          localStorage.setItem(STORAGE_KEY_BOOKMARKS, JSON.stringify(Array.from(bookmarkedIds)));
        } catch (_) {}
        updateBookmarkPill();
      }

      function updateBookmarkPill() {
        const count = bookmarkedIds.size;
        bookmarkTopicPill.textContent = `★ Đã lưu (${count})`;
        bookmarkTopicPill.classList.toggle('hidden', count === 0);
        if (count === 0 && selectedTopic === 'bookmarked') {
          selectedTopic = 'all';
          Array.from(topicPills.querySelectorAll('.pill-btn')).forEach(b => {
            b.classList.toggle('active', b.dataset.topic === 'all');
          });
        }
      }

      try {
        const savedName = localStorage.getItem(STORAGE_KEY_NAME);
        if (savedName) playerNameInput.value = savedName;
        if (localStorage.getItem(STORAGE_KEY_THEME) === 'dark') {
          darkMode = true;
          document.body.classList.add('dark');
          themeToggle.textContent = '☀️ Sáng';
        }
      } catch (_) {}
      loadBookmarks();

      function readHistory() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
          const list = raw ? JSON.parse(raw) : [];
          return Array.isArray(list) ? list : [];
        } catch (_) {
          return [];
        }
      }

      function saveHistoryItem(item) {
        try {
          const list = readHistory();
          list.unshift(item);
          localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(list.slice(0, 12)));
        } catch (_) {}
      }

      function renderStartStats() {
        const list = readHistory();
        const bestAll = list
          .filter(x => x.topic === 'all' && !x.flagged)
          .sort((a, b) => (b.score - a.score) || (a.avgTime - b.avgTime))[0];
        if (bestAll) {
          personalBestDisplay.textContent = `${bestAll.score}/${bestAll.total}`;
        } else if (list.length > 0) {
          const top = list.slice().sort((a, b) => (b.score / b.total) - (a.score / a.total))[0];
          personalBestDisplay.textContent = `${top.score}/${top.total}`;
        } else {
          personalBestDisplay.textContent = '—';
        }

        if (list.length === 0) {
          historyPreviewWrap.classList.add('hidden');
          return;
        }
        historyPreviewWrap.classList.remove('hidden');
        historyPreviewList.innerHTML = '';
        list.slice(0, 4).forEach(h => {
          const row = document.createElement('div');
          row.className = 'history-item';

          const left = document.createElement('div');
          const m = getModeMeta(h.mode);
          left.textContent = `${h.topic === 'all' ? 'Tất cả' : h.topic} · ${m.icon} ${m.short}${h.flagged ? ' ⚠️' : ''}`;
          left.style.fontWeight = '600';

          const right = document.createElement('div');
          right.className = 'time-cell';
          right.textContent = `${h.score}/${h.total} · ${formatAvgTime(h.avgTime)}s`;

          row.appendChild(left);
          row.appendChild(right);
          historyPreviewList.appendChild(row);
        });
      }

      function getCleanPlayerName() {
        const raw = (playerNameInput.value || '').trim().replace(/\s+/g, ' ');
        const finalName = raw.slice(0, 28) || 'Ẩn danh';
        try {
          if (raw) { localStorage.setItem(STORAGE_KEY_NAME, raw.slice(0, 28)); if (typeof setCookie === 'function') setCookie('ls8_player_name', raw.slice(0, 28), 365); }
        } catch (_) {}
        return finalName;
      }

      function getFirebaseEndpoint() {
        const base = FIREBASE_DB_URL.trim().replace(/\/+$/, '');
        if (!base || !/^https?:\/\//i.test(base)) return null;
        return `${base}/leaderboard.json`;
      }

      function readLocalLeaderboard() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY_LOCAL_LB);
          const parsed = raw ? JSON.parse(raw) : [];
          return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
          return [];
        }
      }

      function writeLocalLeaderboard(list) {
        try {
          localStorage.setItem(STORAGE_KEY_LOCAL_LB, JSON.stringify(list.slice(0, 200)));
        } catch (_) {}
      }

      function normalizeEntry(item) {
        return {
          name: String(item.name || 'Ẩn danh').slice(0, 28),
          username: item.username ? String(item.username) : '',
          subject: item.subject ? String(item.subject) : 'su',
          topic: String(item.topic || 'all'),
          mode: item.mode ? String(item.mode) : 'legacy',
          score: Number(item.score) || 0,
          total: Number(item.total) || 20,
          avgTime: Number((Number(item.avgTime) || 0).toFixed(2)),
          totalTime: (item.totalTime !== undefined && item.totalTime !== null && Number.isFinite(Number(item.totalTime))) ? Number(Number(item.totalTime).toFixed(2)) : null,
          maxStreak: Number.isFinite(Number(item.maxStreak)) ? Number(item.maxStreak) : null,
          violations: Number.isFinite(Number(item.violations)) ? Number(item.violations) : null,
          shield: Boolean(item.shield),
          vip: Boolean(item.vip),
          timestamp: Number(item.timestamp) || 0
        };
      }

      function sortEntries(entries) {
        return entries.slice().sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          const aAvg = Number((Number(a.avgTime) || 0).toFixed(2));
          const bAvg = Number((Number(b.avgTime) || 0).toFixed(2));
          if (aAvg !== bAvg) return aAvg - bAvg;
          const aTot = Number(getEntryTotalTime(a).toFixed(2));
          const bTot = Number(getEntryTotalTime(b).toFixed(2));
          if (aTot !== bTot) return aTot - bTot;
          return (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0);
        });
      }

      function computeCompetitionRanks(sorted) {
        const ranks = [];
        for (let i = 0; i < sorted.length; i++) {
          if (i === 0) {
            ranks.push(1);
          } else {
            const p = sorted[i - 1], c = sorted[i];
            const sameScore = p.score === c.score;
            const sameAvg = Number((Number(p.avgTime) || 0).toFixed(2)) === Number((Number(c.avgTime) || 0).toFixed(2));
            const sameTot = Number(getEntryTotalTime(p).toFixed(2)) === Number(getEntryTotalTime(c).toFixed(2));
            ranks.push((sameScore && sameAvg && sameTot) ? ranks[i - 1] : i + 1);
          }
        }
        return ranks;
      }

      function setStatusPill(el, mode, text) {
        el.className = `lb-status-pill ${mode}`;
        el.innerHTML = '';
        const dot = document.createElement('span');
        dot.className = 'lb-dot';
        const label = document.createElement('span');
        label.textContent = text;
        el.appendChild(dot);
        el.appendChild(label);
      }

      async function submitLeaderboardEntry(entry, integritySig) {
        if (entry.score < 0 || entry.score > entry.total || entry.avgTime < 0.08) {
          return { mode: 'local', message: 'Điểm hoặc tốc độ không hợp lệ — đã chặn gửi lên BXH.' };
        }
        const expectedSig = _hashScore(entry.score, entry.total, entry.avgTime, violations, entry.mode);
        if (integritySig !== expectedSig) {
          return { mode: 'local', message: 'Phát hiện dữ liệu bị chỉnh sửa — đã chặn gửi lên BXH.' };
        }

        const clean = normalizeEntry(entry);
        const localList = readLocalLeaderboard();
        localList.push(clean);
        writeLocalLeaderboard(sortEntries(localList));

        const endpoint = getFirebaseEndpoint();
        if (!endpoint) {
          return { mode: 'local', message: 'Đã lưu điểm cục bộ trên máy.' };
        }

        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(clean)
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return { mode: 'online', message: 'Đã xác thực & đồng bộ lên bảng xếp hạng online.' };
        } catch (_) {
          return { mode: 'local', message: 'Mất kết nối — đã lưu tạm điểm vào máy này.' };
        }
      }

      async function fetchLeaderboardEntries(topicFilter, modeFilter = 'all') {
        const endpoint = getFirebaseEndpoint();
        let entries = [];
        let mode = 'local';

        if (endpoint) {
          try {
            const res = await fetch(endpoint, { cache: 'no-store' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            if (data && typeof data === 'object') {
              entries = Object.values(data).map(normalizeEntry);
            }
            mode = 'online';
          } catch (_) {
            entries = readLocalLeaderboard().map(normalizeEntry);
            mode = 'local';
          }
        } else {
          entries = readLocalLeaderboard().map(normalizeEntry);
          mode = 'local';
        }

        PINNED_ENTRIES.forEach(p => {
          const exists = entries.some(
            e => e.name === p.name && e.topic === p.topic && e.score === p.score && e.avgTime === p.avgTime
          );
          if (!exists) entries.push(normalizeEntry(p));
        });

        const subjFilter = window.__lbSubjectFilter || 'su';
        let filtered = entries.filter(e => (e.subject || 'su') === subjFilter && e.topic === topicFilter);
        if (modeFilter !== 'all') {
          filtered = filtered.filter(e => e.mode === modeFilter);
        }
        return { mode, entries: sortEntries(filtered) };
      }

      function getMedalOrRank(idx) {
        if (idx === 0) return '🥇';
        if (idx === 1) return '🥈';
        if (idx === 2) return '🥉';
        return `#${idx + 1}`;
      }

      function createModeBadge(modeKey) {
        const m = getModeMeta(modeKey);
        const span = document.createElement('span');
        span.className = `mode-chip ${m.key}`;
        span.textContent = `${m.icon} ${m.short}`;
        return span;
      }

      function showModal(title, desc, icon, btnText, variant = 'danger', onClose = null) {
        acModalBox.classList.toggle('info', variant === 'info');
        acIcon.textContent = icon;
        acTitle.textContent = title;
        acDesc.textContent = desc;
        acConfirmBtn.textContent = btnText;
        pendingModalCloseAction = onClose || null;
        acOverlay.classList.remove('hidden');
      }

      function showEntryDetailsModal(entry, rankIdx) {
        const m = getModeMeta(entry.mode);
        const lines = [
          `Hạng: ${getMedalOrRank(rankIdx)}`,
          `Phạm vi: ${entry.topic === 'all' ? 'Tất cả (20 câu)' : entry.topic}`,
          `Chế độ chơi: ${m.icon} ${m.label}${m.timeMs > 0 ? ` (${(m.timeMs / 1000).toFixed(1)}s/câu)` : ''}`,
          `Điểm số: ${entry.score}/${entry.total}`,
          `Thời gian hoàn thành: ${formatTotalTime(getEntryTotalTime(entry))}`,
          `Tốc độ TB: ${formatAvgTime(entry.avgTime)} giây/câu`,
          entry.maxStreak !== null ? `Combo cao nhất: x${entry.maxStreak}` : null,
          entry.violations !== null ? `Cảnh báo Anti-Cheat: ${entry.violations}/${MAX_VIOLATIONS}` : 'Anti-Cheat: Bản cũ (chưa ghi log)',
          `Thời điểm: ${formatDateShort(entry.timestamp)}`
        ].filter(Boolean);

        showModal(
          `Chi tiết · ${entry.name}`,
          lines.join('\n'),
          '📊',
          'Đóng',
          'info',
          null
        );
        acDesc.style.whiteSpace = 'pre-line';
        acDesc.style.textAlign = 'left';
      }

      function buildLeaderboardCardRow(entry, idx, showViolations) {
        const row = document.createElement('div');
        row.className = 'lb-card-row';
        if (idx === 0) row.classList.add('rank-1');
        else if (idx === 1) row.classList.add('rank-2');
        else if (idx === 2) row.classList.add('rank-3');
        if (lastSubmittedEntryTs && entry.timestamp === lastSubmittedEntryTs) {
          row.classList.add('is-me');
        }
        row.addEventListener('click', () => showEntryDetailsModal(entry, idx));

        const rank = document.createElement('div');
        rank.className = 'lb-rank-badge';
        rank.textContent = getMedalOrRank(idx);

        const info = document.createElement('div');
        info.className = 'lb-info';

        const name = document.createElement('div');
        name.className = 'lb-name';
        name.textContent = entry.name;

        const sub = document.createElement('div');
        sub.className = 'lb-submeta';
        sub.appendChild(createModeBadge(entry.mode));
        if (showViolations && entry.violations !== null) {
          const acTag = document.createElement('span');
          acTag.textContent = entry.violations === 0 ? '🛡️ Sạch' : `⚠️ ${entry.violations} lỗi`;
          sub.appendChild(acTag);
        }
        if (entry.maxStreak !== null && entry.maxStreak >= 3) {
          const st = document.createElement('span');
          st.textContent = `🔥x${entry.maxStreak}`;
          sub.appendChild(st);
        }

        info.appendChild(name);
        info.appendChild(sub);

        const stats = document.createElement('div');
        stats.className = 'lb-stats-col';

        const score = document.createElement('div');
        score.className = 'lb-score-big';
        score.textContent = `${entry.score}/${entry.total}`;

        const totalTime = document.createElement('div');
        totalTime.className = 'lb-time-main';
        totalTime.textContent = `⏱ ${formatTotalTime(getEntryTotalTime(entry))}`;

        const avgTime = document.createElement('div');
        avgTime.className = 'lb-time-sub';
        avgTime.textContent = `${formatAvgTime(entry.avgTime)}s/câu`;

        stats.appendChild(score);
        stats.appendChild(totalTime);
        stats.appendChild(avgTime);

        row.appendChild(rank);
        row.appendChild(info);
        row.appendChild(stats);
        return row;
      }

      async function renderLeaderboardPreview(topic) {
        window.__lbSubjectFilter = selectedSubject || 'su';
        const subjMeta = SUBJECT_CONFIG[window.__lbSubjectFilter] || SUBJECT_CONFIG.su;
        if (lbPreviewTitle) {
          lbPreviewTitle.textContent = `Top 5 · ${subjMeta.icon} ${subjMeta.label} (${topic === 'all' ? 'Tất cả' : topic})`;
        }
        lbPreviewTitle.textContent = `Top 5 · ${topic === 'all' ? 'Tất cả' : topic}`;
        setStatusPill(lbPreviewStatus, '', 'Đang tải');
        lbPreviewList.innerHTML = '<div class="empty-filter" style="padding:10px;">Đang tải bảng xếp hạng...</div>';

        const { mode, entries } = await fetchLeaderboardEntries(topic, 'all');
        setStatusPill(lbPreviewStatus, mode, mode === 'online' ? 'Online' : 'Cục bộ');

        const top5 = entries.slice(0, 5);
        lbPreviewList.className = 'lb-cards';
        lbPreviewList.innerHTML = '';

        if (top5.length === 0) {
          lbPreviewList.innerHTML = '<div class="empty-filter" style="padding:10px;">Chưa có lượt làm bài nào trong phạm vi này.</div>';
          return;
        }

        top5.forEach((entry, idx) => {
          lbPreviewList.appendChild(buildLeaderboardCardRow(entry, idx, false));
        });
      }

      function getInitials(name) {
        const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
        if (parts.length === 0) return '?';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }

      function buildPodiumCard(entry, rankNum) {
        const card = document.createElement('div');
        card.className = `podium-card p-${rankNum}`;
        if (lastSubmittedEntryTs && entry.timestamp === lastSubmittedEntryTs) {
          card.classList.add('is-me');
        }
        card.addEventListener('click', () => showEntryDetailsModal(entry, rankNum - 1));

        const medal = document.createElement('div');
        medal.className = 'podium-medal';
        medal.textContent = rankNum === 1 ? '🥇' : rankNum === 2 ? '🥈' : '🥉';

        const avatar = document.createElement('div');
        avatar.className = 'podium-avatar';
        avatar.textContent = getInitials(entry.name);

        const nm = document.createElement('div');
        nm.className = 'podium-name';
        nm.textContent = entry.name;

        const sc = document.createElement('div');
        sc.className = 'podium-score';
        sc.textContent = `${entry.score}/${entry.total}`;

        const tm = document.createElement('div');
        tm.className = 'podium-time';
        tm.textContent = `⏱ ${formatTotalTime(getEntryTotalTime(entry))}`;

        const avg = document.createElement('div');
        avg.className = 'podium-time';
        avg.style.opacity = '0.85';
        avg.textContent = `TB ${formatAvgTime(entry.avgTime)}s/câu`;

        card.appendChild(medal);
        card.appendChild(avatar);
        card.appendChild(nm);
        card.appendChild(sc);
        card.appendChild(tm);
        card.appendChild(avg);
        return card;
      }

      function buildCompactRowV6(entry, idx, displayRank) {
        const rNum = displayRank || (idx + 1);
        const row = document.createElement('div');
        row.className = 'lb-card-row-v6';
        if (lastSubmittedEntryTs && entry.timestamp === lastSubmittedEntryTs) {
          row.classList.add('is-me');
        }
        row.addEventListener('click', () => showEntryDetailsModal(entry, rNum - 1));

        const rank = document.createElement('div');
        rank.className = 'lb-rank-num';
        rank.textContent = rNum <= 3 ? getMedalOrRank(rNum - 1) : String(rNum);

        const av = document.createElement('div');
        av.className = 'lb-avatar-sm';
        av.textContent = getInitials(entry.name);

        const info = document.createElement('div');
        info.className = 'lb-info';

        const nm = document.createElement('div');
        nm.className = 'lb-name';
        nm.textContent = entry.name;
        const showTopVipBadge = (typeof lbFilterMode !== 'undefined' && lbFilterMode === 'all' && idx < 3);
        if (entry.vip || showTopVipBadge) {
          const vb = document.createElement('span');
          vb.className = showTopVipBadge && !entry.vip ? 'vip-badge top' : 'vip-badge';
          vb.textContent = showTopVipBadge && !entry.vip ? '🏆 VIP' : '👑 VIP';
          vb.style.marginLeft = '6px';
          nm.appendChild(vb);
        }

        const sub = document.createElement('div');
        sub.className = 'lb-submeta';
        sub.appendChild(createModeBadge(entry.mode));
        if (entry.violations !== null) {
          const acTag = document.createElement('span');
          acTag.textContent = entry.violations === 0 ? '🛡️' : `⚠️${entry.violations}`;
          sub.appendChild(acTag);
        }
        if (entry.maxStreak !== null && entry.maxStreak >= 3) {
          const st = document.createElement('span');
          st.textContent = `🔥x${entry.maxStreak}`;
          sub.appendChild(st);
        }
        info.appendChild(nm);
        info.appendChild(sub);

        const stats = document.createElement('div');
        stats.className = 'lb-stats-col';

        const score = document.createElement('div');
        score.className = 'lb-score-big';
        score.textContent = `${entry.score}/${entry.total}`;

        const totalTime = document.createElement('div');
        totalTime.className = 'lb-time-main';
        totalTime.textContent = `⏱ ${formatTotalTime(getEntryTotalTime(entry))}`;

        const avgTime = document.createElement('div');
        avgTime.className = 'lb-time-sub';
        avgTime.textContent = `TB ${formatAvgTime(entry.avgTime)}s/câu`;

        stats.appendChild(score);
        stats.appendChild(totalTime);
        stats.appendChild(avgTime);

        row.appendChild(rank);
        row.appendChild(av);
        row.appendChild(info);
        row.appendChild(stats);
        return row;
      }

      async function renderFullLeaderboard() {
        setStatusPill(lbScreenStatus, '', 'Đang tải');
        lbPodium.classList.add('hidden');
        lbPodium.innerHTML = '';
        lbMeBar.classList.add('hidden');
        leaderboardList.innerHTML = '<div class="empty-filter">Đang tải bảng xếp hạng...</div>';

        Array.from(lbFilterPills.querySelectorAll('.pill-btn')).forEach(btn => {
          btn.classList.toggle('active', btn.dataset.lbTopic === lbFilterTopic);
        });
        Array.from(lbModePills.querySelectorAll('.pill-btn')).forEach(btn => {
          btn.classList.toggle('active', btn.dataset.lbMode === lbFilterMode);
        });

        const _sMeta = SUBJECT_CONFIG[window.__lbSubjectFilter || 'su'] || SUBJECT_CONFIG.su;
        const _lbHead = leaderboardScreen.querySelector('.summary-title');
        if (_lbHead) _lbHead.textContent = `Bảng xếp hạng · ${_sMeta.icon} ${_sMeta.label}`;
        const { mode, entries } = await fetchLeaderboardEntries(lbFilterTopic, lbFilterMode);
        setStatusPill(lbScreenStatus, mode, mode === 'online' ? 'Online' : 'Cục bộ');

        const q = (lbSearchQuery || '').trim().toLowerCase();
        const filtered = q ? entries.filter(e => e.name.toLowerCase().includes(q)) : entries;

        // Show personal best bar if user has entered a name
        const myName = (playerNameInput.value || '').trim().toLowerCase();
        if (myName) {
          const myIdx = entries.findIndex(e => e.name.toLowerCase() === myName);
          if (myIdx !== -1) {
            const me = entries[myIdx];
            lbMeBar.classList.remove('hidden');
            lbMeBar.innerHTML = '';
            const l = document.createElement('span');
            l.textContent = `Vị trí của bạn (${me.name}): Hạng ${getMedalOrRank(myIdx)}`;
            l.style.fontWeight = '700';
            const r = document.createElement('span');
            r.textContent = `${me.score}/${me.total} · ⏱ ${formatTotalTime(getEntryTotalTime(me))}`;
            r.style.fontVariantNumeric = 'tabular-nums';
            lbMeBar.appendChild(l);
            lbMeBar.appendChild(r);
          }
        }

        leaderboardList.innerHTML = '';
        if (filtered.length === 0) {
          lbLegendRow.classList.add('hidden');
          leaderboardList.innerHTML = '<div class="empty-filter">Không tìm thấy lượt làm bài nào khớp bộ lọc.</div>';
          return;
        }
        lbLegendRow.classList.remove('hidden');

        const ranks = computeCompetitionRanks(entries);
        let startIdx = 0;
        if (!q && filtered.length >= 3) {
          lbPodium.classList.remove('hidden');
          lbPodium.appendChild(buildPodiumCard(filtered[0], ranks[0]));
          lbPodium.appendChild(buildPodiumCard(filtered[1], ranks[1]));
          lbPodium.appendChild(buildPodiumCard(filtered[2], ranks[2]));
          startIdx = 3;
        }

        filtered.slice(startIdx, 60).forEach((entry, offset) => {
          const realIdx = q ? entries.indexOf(entry) : (startIdx + offset);
          leaderboardList.appendChild(buildCompactRowV6(entry, realIdx, ranks[realIdx]));
        });

        if (!q && filtered.length === 3) {
          lbLegendRow.classList.add('hidden');
        }
      }

            // ===== UPGRADED ANTI-CHEAT & ANTI AUTO-PLAY =====
      function updateShieldBadge() {
        if (!antiCheatEnabled || !MODE_CONFIG[selectedMode].ranked) {
          shieldPill.className = 'hud-pill';
          shieldPill.textContent = '🛡️ Tự do';
          return;
        }
        if (violations === 0) shieldPill.className = 'hud-pill shield-ok';
        else if (violations < MAX_VIOLATIONS) shieldPill.className = 'hud-pill shield-warn';
        else shieldPill.className = 'hud-pill shield-bad';
        shieldPill.textContent = `🛡️ ${Math.min(violations, MAX_VIOLATIONS)}/${MAX_VIOLATIONS}`;
      }

      function triggerViolation(reason, fatal = false) {
        if (!quizInProgress || !antiCheatEnabled) return;
        const now = Date.now();
        if (!fatal && now - lastViolationAt < 1100) return;
        lastViolationAt = now;

        violations = fatal ? MAX_VIOLATIONS : violations + 1;
        violationLog.push(`[${new Date().toLocaleTimeString('vi-VN')}] ${reason}`);
        if (typeof adminLog === 'function') adminLog('warn', `[QUIZ-AC] ${reason} (${violations}/${MAX_VIOLATIONS})`);
        updateShieldBadge();
        playTone(190, 0.28, 'sawtooth', 0.08);
        acDesc.style.whiteSpace = 'normal';
        acDesc.style.textAlign = 'center';

        if (fatal || violations >= MAX_VIOLATIONS) {
          runDisqualified = true;
          clearTimers();
          isLocked = true;
          showModal(
            'Đã hủy tư cách xếp hạng',
            `Phát hiện: ${reason} (${violations}/${MAX_VIOLATIONS} lần). Bạn vẫn xem được kết quả và đáp án, nhưng điểm lượt này sẽ không được gửi lên BXH online.`,
            '🚫',
            'Xem kết quả',
            'danger',
            () => finishQuiz()
          );
        } else {
          showModal(
            `Cảnh báo Anti-Cheat (${violations}/${MAX_VIOLATIONS})`,
            `Ghi nhận: ${reason}. Nếu vi phạm đủ ${MAX_VIOLATIONS} lần, lượt làm bài sẽ bị hủy điểm xếp hạng.`,
            '⚠️',
            'Đã hiểu, quay lại làm bài',
            'danger',
            null
          );
        }
      }

      function detectBotTimingPattern(elapsedMs) {
        if (elapsedMs < 110) {
          triggerViolation('Tốc độ phản hồi phi tự nhiên (< 0.11s — nghi vấn auto-click / script)');
          return;
        }
        reactionTimesMs.push(elapsedMs);
        if (reactionTimesMs.length >= 6) {
          const recent = reactionTimesMs.slice(-6);
          const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
          const variance = recent.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / recent.length;
          const stdDev = Math.sqrt(variance);
          // Real humans rarely hit 6 consecutive questions with < 18ms standard deviation and under 1.2s average
          if (stdDev < 18 && mean < 1200) {
            triggerViolation('Nhịp bấm đều bất thường (nghi vấn auto-clicker / macro)');
          }
        }
      }

      function startWatchdog() {
        stopWatchdog();
        lastWatchPerf = _nativePerfNow();
        lastWatchWall = _nativeDateNow();
        watchdogInterval = setInterval(() => {
          if (!quizInProgress || !antiCheatEnabled) return;

          // External app / split-screen / popup overlay loss of focus
          if (MODE_CONFIG[selectedMode].ranked && (!document.hasFocus() || document.hidden) && acOverlay.classList.contains('hidden')) {
            triggerViolation('Mất tiêu điểm cửa sổ (nghi vấn mở app ngoài / chia đôi màn hình)');
          }

          const nowPerf = _nativePerfNow();
          const nowWall = _nativeDateNow();
          const dPerf = nowPerf - lastWatchPerf;
          const dWall = nowWall - lastWatchWall;
          lastWatchPerf = nowPerf;
          lastWatchWall = nowWall;

          // Cheat Engine speedhack / clock rollback detection
          if (dPerf < -5) {
            triggerViolation('Đồng hồ hiệu năng bị tua ngược (nghi vấn can thiệp thời gian)', true);
          } else if (dWall >= 450 && dPerf >= 50) {
            const ratio = dPerf / dWall;
            if (ratio < 0.52 || ratio > 1.85) {
              triggerViolation('Tốc độ đồng hồ hệ thống bất thường (nghi vấn speedhack)');
            }
          }

          // Automated browser / webdriver / iframe overlay detection
          if (MODE_CONFIG[selectedMode].ranked) {
            if (navigator.webdriver) {
              triggerViolation('Phát hiện trình duyệt tự động (WebDriver / Bot)', true);
              return;
            }
            try {
              if (window.top !== window.self) {
                triggerViolation('Không được nhúng bài thi trong khung iframe ngoài', true);
                return;
              }
            } catch (_) {
              triggerViolation('Không được chạy bài thi trong iframe bị giới hạn', true);
              return;
            }
          }

          // Desktop DevTools / Debugger check
          if (window.innerWidth >= 900) {
            const widthDiff = window.outerWidth - window.innerWidth;
            const heightDiff = window.outerHeight - window.innerHeight;
            if (widthDiff > 220 || heightDiff > 260) {
              triggerViolation('Phát hiện mở công cụ nhà phát triển (DevTools)');
            }
          }
          // Breakpoint / JS pause detection (only when tab stayed focused)
          if (MODE_CONFIG[selectedMode].ranked && document.hasFocus() && !document.hidden && dWall > 2600 && dPerf > 2400 && acOverlay.classList.contains('hidden')) {
            triggerViolation('Tiến trình bài thi bị tạm dừng bất thường (nghi vấn debugger/freeze)');
          }
        }, 900);
      }

      // ===================== v23.0: ANDROID EMULATOR (LDPLAYER/BLUESTACKS/NOX) & SIDE-TAB GUARD =====================
      let _cachedEmuCheck = null;
      function getWebGlRendererString() {
        try {
          const canvas = document.createElement('canvas');
          const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
          if (!gl) return '';
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          if (!ext) return String(gl.getParameter(gl.RENDERER) || '');
          const vendor = String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || '');
          const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
          return `${vendor} | ${renderer}`.trim();
        } catch (_) { return ''; }
      }

      function detectAndroidEmulator() {
        if (_cachedEmuCheck) return _cachedEmuCheck;
        const ua = navigator.userAgent || '';
        const platform = navigator.platform || '';
        const isAndroid = /Android/i.test(ua);
        const renderer = getWebGlRendererString();
        const reasons = [];

        // 1. Direct emulator tokens in User-Agent
        if (/LDPlayer|BlueStacks|NoxPlayer|\bNox\b|MEmu|MuMu|Genymotion|vbox86|goldfish|ranchu|Android SDK built for x86|Droid4X|AndyOS|KoPlayer|RemixOS/i.test(ua)) {
          reasons.push('User-Agent khớp trình giả lập Android');
        }
        // 2. Android UA running on x86/desktop platform
        if (isAndroid && /x86|i686|i386|Win32|Win64|MacIntel/i.test(platform)) {
          reasons.push(`Android nhưng nền tảng phần cứng là ${platform}`);
        }
        // 3. Android UA paired with software/desktop GPU renderer (LDPlayer/BlueStacks/Nox hallmark!)
        if (isAndroid && renderer && /SwiftShader|llvmpipe|Software|VirtualBox|VMware|SVGA3D|Direct3D|Microsoft Basic|Bluestacks|LDPlayer|Nox|MEmu|MuMu|Genymotion|NVIDIA|GeForce|GTX|RTX|Radeon|\bAMD\b|Intel\(R\)|HD Graphics|UHD Graphics|Iris\b/i.test(renderer)) {
          reasons.push(`GPU giả lập / PC trên Android (${renderer.slice(0, 60)})`);
        }
        // 4. Android UA with desktop pointer/hover and zero touch points
        const hasFinePointer = (() => { try { return window.matchMedia('(pointer: fine)').matches; } catch (_) { return false; } })();
        const hasHover = (() => { try { return window.matchMedia('(hover: hover)').matches; } catch (_) { return false; } })();
        const touchPts = Number(navigator.maxTouchPoints || 0);
        if (isAndroid && hasFinePointer && hasHover && touchPts === 0) {
          reasons.push('Thiết bị Android nhưng chỉ có chuột PC (0 điểm chạm)');
        }
        // 5. Known LDPlayer / BlueStacks screen + software renderer fallback even if UA tries to hide Android
        if (!isAndroid && renderer && /LDPlayer|BlueStacks|Nox|MEmu|MuMu|vbox86|Genymotion|Google SwiftShader/i.test(renderer)) {
          reasons.push(`Trình kết xuất đồ họa giả lập (${renderer.slice(0, 60)})`);
        }

        _cachedEmuCheck = {
          isEmulator: reasons.length > 0,
          isAndroid,
          renderer,
          reasons
        };
        return _cachedEmuCheck;
      }

      // Catch moving cursor out to a side cheat tab/window during ranked quiz
      let _acLeaveTimer = null;
      document.addEventListener('mouseleave', () => {
        if (!quizInProgress || !antiCheatEnabled || !MODE_CONFIG[selectedMode].ranked) return;
        if (!acOverlay.classList.contains('hidden')) return;
        if (_acLeaveTimer) clearTimeout(_acLeaveTimer);
        _acLeaveTimer = setTimeout(() => {
          _acLeaveTimer = null;
          if (quizInProgress && antiCheatEnabled && MODE_CONFIG[selectedMode].ranked && acOverlay.classList.contains('hidden')) {
            triggerViolation('Con trỏ rời khỏi cửa sổ thi quá 1,2s (nghi vấn mở tab/ứng dụng gian lận bên cạnh)');
          }
        }, 1200);
      });
      document.addEventListener('mouseenter', () => {
        if (_acLeaveTimer) { clearTimeout(_acLeaveTimer); _acLeaveTimer = null; }
      });

      function stopWatchdog() {
        if (watchdogInterval !== null) {
          clearInterval(watchdogInterval);
          watchdogInterval = null;
        }
        if (_acLeaveTimer) {
          clearTimeout(_acLeaveTimer);
          _acLeaveTimer = null;
        }
      }

      // Detect switching to another app, home screen, notification shade, split screen
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && quizInProgress && antiCheatEnabled && MODE_CONFIG[selectedMode].ranked) {
          triggerViolation('Rời khỏi tab hoặc chuyển sang ứng dụng khác');
        }
      });

      window.addEventListener('blur', () => {
        if (quizInProgress && antiCheatEnabled && MODE_CONFIG[selectedMode].ranked && acOverlay.classList.contains('hidden')) {
          triggerViolation('Mở app ngoài / mất tiêu điểm màn hình thi');
        }
      });

      window.addEventListener('pagehide', () => {
        if (quizInProgress && antiCheatEnabled && MODE_CONFIG[selectedMode].ranked) {
          triggerViolation('Thoát hoặc thu nhỏ trình duyệt khi đang thi');
        }
      });

      document.addEventListener('contextmenu', e => {
        if (quizInProgress && antiCheatEnabled) {
          e.preventDefault();
          triggerViolation('Mở menu chuột phải khi đang thi');
        }
      });

      ['copy', 'cut', 'paste', 'selectstart', 'dragstart'].forEach(evt => {
        document.addEventListener(evt, e => {
          if (quizInProgress && antiCheatEnabled) {
            e.preventDefault();
            if (evt === 'copy' || evt === 'cut' || evt === 'paste') {
              triggerViolation('Sao chép hoặc dán nội dung trong lúc thi');
            }
          }
        });
      });

      // Detect suspicious sudden split-screen resize during ranked quiz (desktop)
      let _acStartWinW = 0;
      let _acStartWinH = 0;
      let _acLastResizeCheck = 0;
      window.addEventListener('resize', () => {
        if (!quizInProgress || !antiCheatEnabled || !MODE_CONFIG[selectedMode].ranked) return;
        const now = _nativeDateNow();
        if (now - _acLastResizeCheck < 1500) return;
        _acLastResizeCheck = now;
        if (_acStartWinW >= 950 && window.innerWidth < _acStartWinW * 0.62) {
          triggerViolation('Thu nhỏ cửa sổ đột ngột (nghi vấn chia đôi màn hình tra cứu)');
        } else if (_acStartWinH >= 600 && window.innerHeight < _acStartWinH * 0.58) {
          triggerViolation('Thu gọn chiều cao cửa sổ đột ngột khi đang thi');
        }
      });

      document.addEventListener('keyup', e => {
        if (quizInProgress && antiCheatEnabled && e.key === 'PrintScreen') {
          triggerViolation('Phát hiện phím chụp màn hình (PrintScreen) khi đang thi');
        }
      });

      document.addEventListener('keydown', e => {
        if (quizInProgress && antiCheatEnabled) {
          if (!e.isTrusted) {
            e.preventDefault();
            triggerViolation('Phát hiện phím bấm giả lập từ script / phần mềm ngoài');
            return;
          }
          const k = e.key.toLowerCase();
          if (
            e.key === 'F12' ||
            e.key === 'PrintScreen' ||
            (e.ctrlKey && e.shiftKey && ['i', 'j', 'c', 'k', 's'].includes(k)) ||
            (e.metaKey && e.altKey && ['i', 'j', 'c'].includes(k)) ||
            (e.ctrlKey && ['p', 's'].includes(k)) ||
            (e.ctrlKey && ['u', 's', 'p', 'c'].includes(k))
          ) {
            e.preventDefault();
            triggerViolation('Nhấn phím tắt bị cấm (DevTools / Sao chép / Xem nguồn)');
            return;
          }
        }

        if (quizScreen.classList.contains('hidden') || !acOverlay.classList.contains('hidden')) return;
        const key = e.key.toLowerCase();
        if (!isLocked) {
          if (key === 'a' || key === '1') handleAnswer(0, e);
          else if (key === 'b' || key === '2') handleAnswer(1, e);
          else if (key === 'c' || key === '3') handleAnswer(2, e);
          else if (key === 'd' || key === '4') handleAnswer(3, e);
        } else if (key === 'enter' || key === ' ') {
          e.preventDefault();
          goNext();
        }
      });

      function ensureAudio() {
        if (!soundEnabled) return null;
        if (!audioCtx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) audioCtx = new AudioCtx();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        return audioCtx;
      }

      function playTone(freq, duration, type = 'sine', volume = 0.08) {
        const ctx = ensureAudio();
        if (!ctx) return;
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, ctx.currentTime);
          gain.gain.setValueAtTime(volume, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + duration);
        } catch (_) {}
      }

      function clearTimers() {
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        if (autoNextTimeout !== null) { clearTimeout(autoNextTimeout); autoNextTimeout = null; }
      }

      function shuffleArray(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      }

      function getSubjectBank(subj) {
        const s = subj || selectedSubject || 'su';
        if (s === 'all') return FROZEN_BANK.slice();
        return FROZEN_BANK.filter(q => (q.subject || 'su') === s);
      }

      function getFilteredBank() {
        const sBank = getSubjectBank(selectedSubject);
        if (selectedTopic === 'all') return sBank;
        if (selectedTopic === 'bookmarked') return FROZEN_BANK.filter(q => bookmarkedIds.has(q.id));
        return sBank.filter(q => q.topic === selectedTopic);
      }

      function getCurrentVisibleScreen() {
        if (!quizScreen.classList.contains('hidden')) return 'quiz';
        if (!flashcardScreen.classList.contains('hidden')) return 'flashcard';
        if (!summaryScreen.classList.contains('hidden')) return 'summary';
        if (!leaderboardScreen.classList.contains('hidden')) return 'leaderboard';
        return 'start';
      }

      function showScreen(name) {
        startScreen.classList.toggle('hidden', name !== 'start');
        quizScreen.classList.toggle('hidden', name !== 'quiz');
        flashcardScreen.classList.toggle('hidden', name !== 'flashcard');
        summaryScreen.classList.toggle('hidden', name !== 'summary');
        leaderboardScreen.classList.toggle('hidden', name !== 'leaderboard');
        kbdHint.classList.toggle('hidden', name !== 'quiz');
        if ($('backUnderSettingsRow')) $('backUnderSettingsRow').classList.toggle('hidden', name === 'start');
        openLeaderboardBtn.classList.toggle('hidden', name === 'leaderboard' || name === 'quiz');
        document.body.classList.toggle('quiz-active', name === 'quiz' && antiCheatEnabled);
      }

      function updateMetaDisplay() {
        const isTfTopic = typeof selectedTopic === 'string' && selectedTopic.startsWith('tf:');
        const isEssayTopic = typeof selectedTopic === 'string' && selectedTopic.startsWith('essay:');
        const modeLbl = $('modeSectionLabel');
        if (modeLbl) modeLbl.classList.toggle('hidden', isTfTopic || isEssayTopic);
        if (modeGrid) modeGrid.classList.toggle('hidden', isTfTopic || isEssayTopic);

        if (isTfTopic) {
          const tfSub = selectedTopic.slice(3) || 'all';
          const pool = (typeof TRUE_FALSE_BANK !== 'undefined' && Array.isArray(TRUE_FALSE_BANK))
            ? TRUE_FALSE_BANK.filter(x => (selectedSubject === 'all' || x.subject === selectedSubject) && (tfSub === 'all' || x.topic === tfSub))
            : [];
          selectedCountDisplay.textContent = `${pool.length} câu Đ/S`;
          selectedTimeDisplay.textContent = 'Tự do';
          if (startBtn) startBtn.textContent = '✅ Bắt đầu Đúng / Sai';
          return;
        }
        if (isEssayTopic) {
          selectedCountDisplay.textContent = '1 đề tự luận';
          selectedTimeDisplay.textContent = 'Chấm bằng AI';
          if (startBtn) startBtn.textContent = '✍️ Mở bài tự luận AI';
          return;
        }

        const count = getFilteredBank().length;
        selectedCountDisplay.textContent = `${count} câu`;
        const cfg = MODE_CONFIG[selectedMode];
        selectedTimeDisplay.textContent = cfg.timeMs > 0
          ? `${(cfg.timeMs / 1000).toFixed(1).replace('.', ',')} giây`
          : 'Không giới hạn';
        if (startBtn) startBtn.textContent = '🚀 Bắt đầu làm bài';
      }

      function prepareQuestion(q, shouldShuffleOptions) {
        if (MODE_CONFIG[selectedMode].reverse) {
          const answerText = q.options[q.correct];
          const otherQs = shuffleArray(FROZEN_BANK.filter(x => x.id !== q.id)).slice(0, 3);
          const choices = shuffleArray([
            { text: q.question, isCorrect: true },
            ...otherQs.map(x => ({ text: x.question, isCorrect: false }))
          ]);
          return {
            id: q.id,
            topic: q.topic,
            question: `Đáp án "${answerText}" thuộc câu hỏi nào sau đây?`,
            options: choices.map(c => c.text),
            correct: choices.findIndex(c => c.isCorrect)
          };
        }
        if (!shouldShuffleOptions) {
          return { id: q.id, topic: q.topic, question: q.question, options: q.options.slice(), correct: q.correct };
        }
        const indexed = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correct }));
        const shuffled = shuffleArray(indexed);
        return {
          id: q.id,
          topic: q.topic,
          question: q.question,
          options: shuffled.map(i => i.text),
          correct: shuffled.findIndex(i => i.isCorrect)
        };
      }

      function startQuiz(customList = null) {
        if (!customList && typeof selectedTopic === 'string') {
          if (selectedTopic.startsWith('tf:')) {
            const subTopic = selectedTopic.slice(3) || 'all';
            if (typeof openTfStudy === 'function') openTfStudy(selectedSubject, subTopic);
            return;
          }
          if (selectedTopic.startsWith('essay:')) {
            const promptId = selectedTopic.slice(6) || null;
            if (typeof openEssayScreen === 'function') openEssayScreen(selectedSubject, promptId);
            return;
          }
        }

        const rawName = (playerNameInput.value || '').trim().replace(/\s+/g, ' ');
        if (!rawName) {
          playerNameInput.classList.add('input-error');
          showModal(
            'Bắt buộc nhập tên!',
            'Vui lòng nhập tên hiển thị của bạn trước khi bắt đầu làm bài quiz.',
            '✏️',
            'Nhập tên ngay',
            'danger',
            () => { playerNameInput.focus(); }
          );
          return;
        }
        playerNameInput.classList.remove('input-error');

        // Block Android emulators (LDPlayer, BlueStacks, Nox, MEmu...) on ranked modes
        const cfgPre = MODE_CONFIG[selectedMode];
        if (cfgPre && cfgPre.ranked) {
          const emu = detectAndroidEmulator();
          if (emu.isEmulator) {
            if (typeof adminLog === 'function') {
              adminLog('err', `[QUIZ-AC] Chặn giả lập Android (${rawName}): ${emu.reasons.join(' | ')}`);
            }
            showModal(
              'Không hỗ trợ giả lập Android! 🚫',
              `Phát hiện thiết bị có dấu hiệu trình giả lập (LDPlayer / BlueStacks / Nox...): ${emu.reasons[0]}.\n\nĐể công bằng BXH online, vui lòng làm bài xếp hạng trên điện thoại/máy tính thật, hoặc chuyển sang chế độ 📖 Luyện tập!`,
              '🛡️',
              'Đã hiểu',
              'danger',
              null
            );
            return;
          }
        }

        const base = customList ? customList.slice() : getFilteredBank();
        if (base.length === 0) return;

        clearTimers();
        stopWatchdog();
        getCleanPlayerName();

        // Anti-cheat is ALWAYS ON for all ranked modes (mandatory)
        const cfg = MODE_CONFIG[selectedMode];
        antiCheatEnabled = cfg.ranked ? true : antiCheatEnabled;

        currentRunIsSubset = Boolean(customList);
        const doShuffle = shuffleEnabled && !cfg.noShuffle;
        const ordered = doShuffle ? shuffleArray(base) : base;
        activeQuestions = ordered.map(q => prepareQuestion(q, doShuffle));
        currentIndex = 0;
        results = [];
        currentStreak = 0;
        maxStreak = 0;
        livesLeft = cfg.lives;
        expectedCorrectCount = 0;
        reactionTimesMs = [];
        trustedClicksCount = 0;
        untrustedEventsCount = 0;
        summaryFilter = 'all';
        lastSubmittedEntryTs = null;
        violations = 0;
        violationLog = [];
        runDisqualified = false;
        quizInProgress = true;
        sessionStartPerf = performance.now();
        blitzStartPerf = sessionStartPerf;
        sessionStartWall = Date.now();

        updateShieldBadge();
        showScreen('quiz');
        _acStartWinW = window.innerWidth;
        _acStartWinH = window.innerHeight;
        if (antiCheatEnabled) startWatchdog();
        renderQuestion();
      }

      function updateHudExtras() {
        const pct = activeQuestions.length > 0 ? Math.round((currentIndex / activeQuestions.length) * 100) : 0;
        progressFill.style.width = `${pct}%`;

        if (currentStreak >= 2) {
          streakPill.classList.remove('hidden');
          streakPill.textContent = `🔥 x${currentStreak}`;
        } else {
          streakPill.classList.add('hidden');
        }

        if (MODE_CONFIG[selectedMode].lives > 0) {
          livesPill.classList.remove('hidden');
          livesPill.textContent = '❤️'.repeat(Math.max(0, livesLeft)) + '🖤'.repeat(Math.max(0, MODE_CONFIG[selectedMode].lives - livesLeft));
        } else {
          livesPill.classList.add('hidden');
        }
      }

      function getCurrentQuestionLimitMs() {
        const cfg = MODE_CONFIG[selectedMode];
        const vipT = Number(window.__vipCustomTimeSec || 0);
        if (vipT > 0 && typeof isUserVip === 'function' && isUserVip() && !cfg.globalTimer) {
          return vipT * 1000;
        }
        if (cfg.globalTimer) {
          const elapsedGlobal = performance.now() - blitzStartPerf;
          return Math.max(0, cfg.timeMs - elapsedGlobal);
        }
        if (cfg.rampStepMs) {
          return Math.max(cfg.minTimeMs || 2500, cfg.timeMs - currentIndex * cfg.rampStepMs);
        }
        return cfg.timeMs;
      }

      function renderQuestion() {
        clearTimers();
        isLocked = false;
        fiftyUsedOnQ = false;
        lastTickSec = null;
        const q = activeQuestions[currentIndex];
        const cfg = MODE_CONFIG[selectedMode];

        qCounter.textContent = `Câu ${currentIndex + 1} / ${activeQuestions.length}`;
        qTopic.textContent = q.topic;
        questionText.textContent = q.question;
        feedbackText.textContent = '';
        feedbackText.className = 'feedback-text';
        nextBtn.classList.add('hidden');
        bookmarkBtn.classList.toggle('saved', bookmarkedIds.has(q.id));
        bookmarkBtn.textContent = bookmarkedIds.has(q.id) ? '★' : '☆';
        practiceTools.classList.toggle('hidden', selectedMode !== 'practice');
        fiftyFiftyBtn.disabled = false;
        updateHudExtras();

        const qLimit = getCurrentQuestionLimitMs();
        if (cfg.timeMs > 0) {
          timerBadge.textContent = `${(qLimit / 1000).toFixed(1)}s`;
          timerBadge.className = 'timer-badge';
          timerFill.className = 'timer-fill';
          timerFill.style.transform = 'scaleX(1)';
        } else {
          timerBadge.textContent = '∞';
          timerBadge.className = 'timer-badge';
          timerFill.className = 'timer-fill';
          timerFill.style.transform = 'scaleX(1)';
        }

        optionsList.innerHTML = '';
        q.options.forEach((optText, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'option-btn';
          btn.dataset.index = String(idx);

          const keySpan = document.createElement('span');
          keySpan.className = 'option-key';
          keySpan.textContent = KEYS[idx];

          const labelSpan = document.createElement('span');
          labelSpan.className = 'option-label';
          labelSpan.textContent = optText;

          btn.appendChild(keySpan);
          btn.appendChild(labelSpan);
          btn.addEventListener('click', ev => handleAnswer(idx, ev));
          optionsList.appendChild(btn);
        });

        questionStartPerf = performance.now();
        questionStartWall = Date.now();
        if (cfg.timeMs > 0) {
          rafId = requestAnimationFrame(tickTimer);
        }
      }

      function tickTimer(now) {
        if (isLocked) return;
        const cfg = MODE_CONFIG[selectedMode];
        let limit, remaining;
        if (cfg.globalTimer) {
          limit = cfg.timeMs;
          remaining = Math.max(0, limit - (now - blitzStartPerf));
        } else {
          limit = getCurrentQuestionLimitMs();
          remaining = Math.max(0, limit - (now - questionStartPerf));
        }
        const ratio = limit > 0 ? remaining / limit : 0;

        timerFill.style.transform = `scaleX(${ratio})`;
        timerBadge.textContent = `${(remaining / 1000).toFixed(1)}s`;

        if (remaining <= 1500) {
          timerBadge.className = 'timer-badge danger';
          timerFill.className = 'timer-fill danger';
          const secBucket = Math.ceil(remaining / 500);
          if (lastTickSec !== secBucket && secBucket > 0) {
            lastTickSec = secBucket;
            playTone(520, 0.05, 'sine', 0.035);
          }
        } else if (remaining <= limit * 0.45) {
          timerBadge.className = 'timer-badge warn';
          timerFill.className = 'timer-fill warn';
        }

        if (remaining <= 0) {
          handleAnswer(null, null);
          return;
        }
        rafId = requestAnimationFrame(tickTimer);
      }

      function handleAnswer(chosenIdx, ev) {
        if (isLocked || !quizInProgress) return;

        // Detect synthetic / scripted auto-click events
        if (chosenIdx !== null && ev && antiCheatEnabled) {
          if (ev.isTrusted === false) {
            untrustedEventsCount += 1;
            triggerViolation('Phát hiện thao tác bấm giả lập (auto-play / script)');
            return;
          }
          trustedClicksCount += 1;
        }

        isLocked = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }

        const cfg = MODE_CONFIG[selectedMode];
        const elapsedPerf = Math.max(0, _nativePerfNow() - questionStartPerf);
        const elapsedWall = Math.max(0, _nativeDateNow() - questionStartWall);

        if (antiCheatEnabled && chosenIdx !== null) {
          if (elapsedWall >= 400 && elapsedPerf < elapsedWall * 0.45) {
            triggerViolation('Thời gian câu hỏi lệch bất thường (nghi vấn speedhack)');
          }
          detectBotTimingPattern(elapsedPerf);
        }

        const timeMsUsed = cfg.timeMs > 0 ? Math.min(cfg.timeMs, elapsedPerf) : elapsedPerf;
        const q = activeQuestions[currentIndex];
        const isTimeout = chosenIdx === null;
        const isCorrect = !isTimeout && chosenIdx === q.correct;

        if (isCorrect) {
          currentStreak += 1;
          expectedCorrectCount += 1;
          if (currentStreak > maxStreak) maxStreak = currentStreak;
        } else {
          currentStreak = 0;
          if (cfg.lives > 0) livesLeft -= 1;
        }

        results.push({
          question: q,
          chosenIndex: chosenIdx,
          isCorrect,
          isTimeout,
          timeSec: isTimeout ? Number((cfg.timeMs / 1000).toFixed(2)) : Number((timeMsUsed / 1000).toFixed(2))
        });

        const buttons = Array.from(optionsList.querySelectorAll('.option-btn'));
        buttons.forEach((btn, idx) => {
          btn.disabled = true;
          if (idx === q.correct) btn.classList.add('correct');
          else if (!isTimeout && idx === chosenIdx) btn.classList.add('wrong');
          else btn.classList.add('dimmed');
        });

        updateHudExtras();

        if (isCorrect) {
          feedbackText.textContent = currentStreak >= 3 ? `Chính xác! Combo x${currentStreak} 🔥` : 'Chính xác!';
          feedbackText.className = 'feedback-text ok';
          playTone(660, 0.14, 'sine', 0.07);
          setTimeout(() => playTone(880, 0.16, 'sine', 0.06), 70);
        } else if (isTimeout) {
          timerBadge.textContent = '0.0s';
          timerBadge.className = 'timer-badge danger';
          timerFill.style.transform = 'scaleX(0)';
          feedbackText.textContent = `Hết giờ · Đáp án đúng là ${KEYS[q.correct]}`;
          feedbackText.className = 'feedback-text bad';
          playTone(260, 0.22, 'triangle', 0.07);
        } else {
          feedbackText.textContent = `Chưa đúng · Đáp án đúng là ${KEYS[q.correct]}`;
          feedbackText.className = 'feedback-text bad';
          playTone(240, 0.2, 'triangle', 0.07);
        }

        nextBtn.classList.remove('hidden');
        autoNextTimeout = setTimeout(goNext, AUTO_ADVANCE_MS);
      }

      function goNext() {
        clearTimers();
        if (MODE_CONFIG[selectedMode].lives > 0 && livesLeft <= 0) {
          finishQuiz();
          return;
        }
        if (MODE_CONFIG[selectedMode].globalTimer && (performance.now() - blitzStartPerf) >= MODE_CONFIG[selectedMode].timeMs) {
          finishQuiz();
          return;
        }
        if (currentIndex + 1 < activeQuestions.length) {
          currentIndex += 1;
          renderQuestion();
        } else {
          finishQuiz();
        }
      }

      function finishQuiz() {
        clearTimers();
        stopWatchdog();
        quizInProgress = false;
        progressFill.style.width = '100%';
        renderSummary();
      }

      function renderTopicBreakdown() {
        const topics = Array.from(new Set(results.map(r => r.question.topic)));
        const grouped = topics
          .map(t => {
            const list = results.filter(r => r.question.topic === t);
            return { topic: t, total: list.length, ok: list.filter(r => r.isCorrect).length };
          })
          .filter(g => g.total > 0);

        if (grouped.length <= 1) {
          topicBreakdownBox.classList.add('hidden');
          return;
        }
        topicBreakdownBox.classList.remove('hidden');
        topicBreakdownList.innerHTML = '';
        grouped.forEach(g => {
          const pct = Math.round((g.ok / g.total) * 100);
          const row = document.createElement('div');
          row.className = 'topic-bar-row';

          const lbl = document.createElement('div');
          lbl.textContent = g.topic;
          lbl.style.fontWeight = '600';

          const track = document.createElement('div');
          track.className = 'topic-bar-track';
          const fill = document.createElement('div');
          fill.className = `topic-bar-fill ${pct >= 80 ? '' : pct >= 50 ? 'mid' : 'low'}`;
          fill.style.width = `${pct}%`;
          track.appendChild(fill);

          const val = document.createElement('div');
          val.textContent = `${g.ok}/${g.total}`;
          val.style.textAlign = 'right';
          val.style.fontVariantNumeric = 'tabular-nums';
          val.style.color = 'var(--text-muted)';

          row.appendChild(lbl);
          row.appendChild(track);
          row.appendChild(val);
          topicBreakdownList.appendChild(row);
        });
      }

      async function renderSummary() {
        showScreen('summary');
        const total = results.length;
        const correctCount = results.filter(r => r.isCorrect).length;
        const wrongOrTimeout = total - correctCount;
        const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
        const totalTimeNum = Number(results.reduce((sum, r) => sum + r.timeSec, 0).toFixed(2));
        const avgTimeNum = total > 0
          ? Number((totalTimeNum / total).toFixed(2))
          : 0;

        const totalPerf = _nativePerfNow() - sessionStartPerf;
        const totalWall = _nativeDateNow() - sessionStartWall;
        if (antiCheatEnabled && totalWall > 3000 && totalPerf < totalWall * 0.5) {
          runDisqualified = true;
          violationLog.push('Tổng thời gian phiên không khớp đồng hồ thực tế');
        }
        if (correctCount !== expectedCorrectCount || untrustedEventsCount > 0) {
          runDisqualified = true;
          violationLog.push('Phát hiện can thiệp dữ liệu hoặc click giả lập');
        }

        scoreRing.classList.toggle('flagged', runDisqualified);
        scoreNumber.textContent = String(correctCount);
        scoreTotal.textContent = `/ ${total}`;
        statCorrect.textContent = String(correctCount);
        statWrong.textContent = String(wrongOrTimeout);
        statMaxStreak.textContent = String(maxStreak);
        statAvgTime.textContent = `${avgTimeNum.toFixed(2)}s`;

        if (runDisqualified) {
          summaryTitle.textContent = 'Lượt làm bài bị gắn cờ';
          summarySubtitle.textContent = `Ghi nhận ${violations} cảnh báo (${violationLog[violationLog.length - 1] || 'vi phạm nội quy'}).`;
        } else if (MODE_CONFIG[selectedMode].lives > 0 && livesLeft <= 0) {
          summaryTitle.textContent = 'Hết mạng rồi!';
          summarySubtitle.textContent = `Bạn đúng ${correctCount}/${total} câu trước khi hết 3 mạng.`;
        } else if (pct === 100) {
          summaryTitle.textContent = 'Xuất sắc! Đúng tuyệt đối';
          summarySubtitle.textContent = `Bạn đạt ${correctCount}/${total} câu (${pct}%) · TB ${avgTimeNum.toFixed(2)}s/câu · Tổng ${totalTimeNum.toFixed(2)}s.`;
        } else if (pct >= 80) {
          summaryTitle.textContent = 'Làm rất tốt!';
          summarySubtitle.textContent = `Bạn đạt ${correctCount}/${total} câu đúng (${pct}%).`;
        } else {
          summaryTitle.textContent = 'Cố thêm một chút nữa';
          summarySubtitle.textContent = `Bạn đạt ${correctCount}/${total} câu đúng (${pct}%).`;
        }

        badgesRow.innerHTML = '';
        const badges = [];
        badges.push({ t: `${MODE_CONFIG[selectedMode].icon} ${MODE_CONFIG[selectedMode].label}`, c: '' });
        if (runDisqualified) badges.push({ t: '🚫 Không xếp hạng', c: 'danger' });
        else if (violations === 0 && antiCheatEnabled) badges.push({ t: '🛡️ Trong sạch', c: '' });
        else if (violations > 0) badges.push({ t: `⚠️ ${violations} cảnh báo`, c: 'warn' });
        if (pct === 100 && total >= 5) badges.push({ t: '👑 Hoàn hảo', c: '' });
        if (avgTimeNum > 0 && avgTimeNum <= 2.0 && pct >= 80) badges.push({ t: '⚡ Siêu tốc', c: '' });
        if (maxStreak >= 5) badges.push({ t: `🔥 Combo x${maxStreak}`, c: 'warn' });
        badges.forEach(b => {
          const el = document.createElement('span');
          el.className = `achieve-badge ${b.c}`;
          el.textContent = b.t;
          badgesRow.appendChild(el);
        });

        const incorrectQuestions = results.filter(r => !r.isCorrect);
        retryWrongBtn.classList.toggle('hidden', incorrectQuestions.length === 0);
        if (incorrectQuestions.length > 0) {
          retryWrongBtn.textContent = `Luyện lại ${incorrectQuestions.length} câu chưa đúng`;
        }

        Array.from(filterTabs.querySelectorAll('.filter-tab')).forEach(btn => {
          btn.classList.toggle('active', btn.dataset.filter === summaryFilter);
        });

        renderTopicBreakdown();
        renderSummaryTable();

        saveHistoryItem({
          topic: selectedTopic,
          mode: selectedMode,
          score: correctCount,
          total,
          avgTime: avgTimeNum,
          flagged: runDisqualified,
          ts: Date.now()
        });
        renderStartStats();

        const isFullSet = !currentRunIsSubset && selectedTopic !== 'bookmarked' && total === getFilteredBank().length;
        const usingVipCustomTime = Number(window.__vipCustomTimeSec || 0) > 0 && typeof isUserVip === "function" && isUserVip() && !MODE_CONFIG[selectedMode].globalTimer;
        const canRank = MODE_CONFIG[selectedMode].ranked && isFullSet && !runDisqualified && !usingVipCustomTime && total > 0;

        if (canRank) {
          lbSyncNote.textContent = 'Đang xác thực và lưu điểm lên bảng xếp hạng...';
          const ts = Date.now();
          lastSubmittedEntryTs = ts;
          const sig = _hashScore(correctCount, total, avgTimeNum, violations, selectedMode);
          const submitRes = await submitLeaderboardEntry({
            name: getCleanPlayerName(),
            username: currentUser ? currentUser.username : '',
            subject: selectedSubject,
            topic: selectedTopic,
            mode: selectedMode,
            score: correctCount,
            total,
            avgTime: avgTimeNum,
            totalTime: totalTimeNum,
            maxStreak,
            violations,
            reactionTimes: reactionTimesMs.slice(0, 100).map(v => Math.round(Number(v) || 0)),
            shield: true,
            vip: typeof isUserVip === 'function' ? isUserVip() : false,
            timestamp: ts
          }, sig);
          lbSyncNote.textContent = submitRes.message;
        } else if (runDisqualified) {
          lbSyncNote.textContent = 'Lượt bị gắn cờ gian lận không được gửi lên BXH.';
        } else if (!MODE_CONFIG[selectedMode].ranked) {
          lbSyncNote.textContent = `Chế độ ${MODE_CONFIG[selectedMode].label} không tính điểm BXH online.`;
        } else {
          lbSyncNote.textContent = 'Lượt luyện tập / câu đã lưu không tính vào BXH.';
        }

        renderLeaderboardPreview(selectedTopic === 'bookmarked' ? 'all' : selectedTopic);
      }

      function renderSummaryTable() {
        summaryTableBody.innerHTML = '';
        const filtered = results.filter(r => {
          if (summaryFilter === 'correct') return r.isCorrect;
          if (summaryFilter === 'incorrect') return !r.isCorrect;
          return true;
        });

        if (filtered.length === 0) {
          summaryTableBody.innerHTML = '<tr><td colspan="4" class="empty-filter">Không có câu hỏi nào trong mục này.</td></tr>';
          return;
        }

        filtered.forEach(r => {
          const q = r.question;
          const tr = document.createElement('tr');

          const tdNum = document.createElement('td');
          tdNum.style.fontWeight = '600';
          tdNum.style.color = 'var(--text-muted)';
          tdNum.textContent = String(q.id);

          const tdQ = document.createElement('td');
          const titleDiv = document.createElement('div');
          titleDiv.className = 'q-cell-title';
          titleDiv.textContent = q.question;

          const detailDiv = document.createElement('div');
          detailDiv.className = 'q-cell-detail';
          if (r.isCorrect) {
            detailDiv.textContent = `Đáp án đúng: ${KEYS[q.correct]}. ${q.options[q.correct]}`;
          } else if (r.isTimeout) {
            detailDiv.textContent = `Chưa kịp chọn · Đúng: ${KEYS[q.correct]}. ${q.options[q.correct]}`;
          } else {
            detailDiv.textContent = `Bạn chọn: ${KEYS[r.chosenIndex]}. ${q.options[r.chosenIndex]} · Đúng: ${KEYS[q.correct]}. ${q.options[q.correct]}`;
          }
          tdQ.appendChild(titleDiv);
          tdQ.appendChild(detailDiv);

          const tdTime = document.createElement('td');
          tdTime.className = 'col-time time-cell';
          tdTime.textContent = `${r.timeSec.toFixed(2)}s`;

          const tdStatus = document.createElement('td');
          const chip = document.createElement('span');
          if (r.isCorrect) { chip.className = 'status-chip correct'; chip.textContent = 'Đúng'; }
          else if (r.isTimeout) { chip.className = 'status-chip timeout'; chip.textContent = 'Hết giờ'; }
          else { chip.className = 'status-chip wrong'; chip.textContent = 'Sai'; }
          tdStatus.appendChild(chip);

          tr.appendChild(tdNum);
          tr.appendChild(tdQ);
          tr.appendChild(tdTime);
          tr.appendChild(tdStatus);
          summaryTableBody.appendChild(tr);
        });
      }

      // Flashcards logic
      const STORAGE_KEY_FC_MASTERED = 'ls8_fc_mastered_v15';
      let fcMasteredSet = new Set();
      let fcFilter = 'all'; // 'all' | 'learning' | 'mastered'
      let fcDeckOrder = null;

      try {
        const rawM = localStorage.getItem(STORAGE_KEY_FC_MASTERED);
        const arrM = rawM ? JSON.parse(rawM) : [];
        fcMasteredSet = new Set(Array.isArray(arrM) ? arrM : []);
      } catch (_) {}

      function saveFcMastered() {
        try { localStorage.setItem(STORAGE_KEY_FC_MASTERED, JSON.stringify(Array.from(fcMasteredSet))); } catch (_) {}
      }

      function getFcBaseDeck() {
        const sel = ($('fcSubjectSelect') && $('fcSubjectSelect').value) || 'current';
        if (sel === 'current') return getFilteredBank().length > 0 ? getFilteredBank() : FROZEN_BANK.slice();
        return getSubjectBank(sel);
      }

      function getFcActiveDeck() {
        const base = getFcBaseDeck();
        const ordered = (fcDeckOrder && fcDeckOrder.length === base.length)
          ? fcDeckOrder.map(id => base.find(q => q.id === id)).filter(Boolean)
          : base;
        if (fcFilter === 'learning') return ordered.filter(q => !fcMasteredSet.has(q.id));
        if (fcFilter === 'mastered') return ordered.filter(q => fcMasteredSet.has(q.id));
        return ordered;
      }

      function renderFlashcard() {
        const base = getFcBaseDeck();
        const masteredCount = base.filter(q => fcMasteredSet.has(q.id)).length;
        const learningCount = base.length - masteredCount;
        const pct = base.length > 0 ? Math.round((masteredCount / base.length) * 100) : 0;

        if ($('fcProgressFill')) $('fcProgressFill').style.width = `${pct}%`;
        if ($('fcFilterPills')) {
          Array.from($('fcFilterPills').querySelectorAll('.pill-btn')).forEach(b => {
            const f = b.dataset.fcFilter;
            b.classList.toggle('active', f === fcFilter);
            if (f === 'learning') b.textContent = `Chưa thuộc (${learningCount})`;
            if (f === 'mastered') b.textContent = `Đã thuộc (${masteredCount})`;
            if (f === 'all') b.textContent = `Tất cả (${base.length})`;
          });
        }

        const list = getFcActiveDeck();
        if (list.length === 0) {
          fcCounter.textContent = '0 / 0';
          fcTopic.textContent = fcFilter === 'learning' ? '🎉 Hoàn thành!' : 'Trống';
          if ($('fcBackTopic')) $('fcBackTopic').textContent = '—';
          fcText.textContent = fcFilter === 'learning'
            ? 'Tuyệt vời! Bạn đã đánh dấu thuộc hết toàn bộ thẻ trong bộ này!'
            : 'Chưa có thẻ nào được đánh dấu thuộc.';
          if ($('fcBackText')) $('fcBackText').textContent = fcText.textContent;
          if ($('fcMasteredBadge')) $('fcMasteredBadge').classList.add('hidden');
          fcBox.classList.remove('is-flipped');
          return;
        }

        if (fcIndex >= list.length) fcIndex = 0;
        if (fcIndex < 0) fcIndex = list.length - 1;
        const item = list[fcIndex];
        const sMeta = SUBJECT_CONFIG[item.subject || 'su'] || SUBJECT_CONFIG.su;

        fcCounter.textContent = `${fcIndex + 1} / ${list.length}`;
        fcTopic.textContent = `${sMeta.icon} ${item.topic}`;
        if ($('fcBackTopic')) $('fcBackTopic').textContent = `${sMeta.icon} ${item.topic}`;
        fcText.textContent = item.question;
        if ($('fcBackText')) $('fcBackText').textContent = `${KEYS[item.correct]}. ${item.options[item.correct]}`;
        fcHint.textContent = 'Chạm thẻ hoặc nhấn Space để xem đáp án';
        if ($('fcMasteredBadge')) $('fcMasteredBadge').classList.toggle('hidden', !fcMasteredSet.has(item.id));
        if ($('fcBookmarkBtn')) {
          const saved = bookmarkedIds.has(item.id);
          $('fcBookmarkBtn').textContent = saved ? '★' : '☆';
          $('fcBookmarkBtn').classList.toggle('saved', saved);
        }
        fcBox.classList.toggle('is-flipped', fcFlipped);
      }

      function openLeaderboardScreen(topic) {
        window.__lbSubjectFilter = selectedSubject || 'su';
        if ($('lbSubjectPills')) {
          Array.from($('lbSubjectPills').querySelectorAll('.pill-btn')).forEach(b => {
            b.classList.toggle('active', b.dataset.lbSubject === window.__lbSubjectFilter);
          });
        }
        if (typeof rebuildLbTopicPills === 'function') rebuildLbTopicPills();
        lastScreenBeforeLb = getCurrentVisibleScreen();
        lbFilterTopic = (topic && topic !== 'bookmarked') ? topic : 'all';
        showScreen('leaderboard');
        renderFullLeaderboard();
      }

      // Wire events
      modeGrid.addEventListener('click', e => {
        const card = e.target.closest('.mode-card');
        if (!card) return;
        selectedMode = card.dataset.mode;
        Array.from(modeGrid.querySelectorAll('.mode-card')).forEach(c => c.classList.toggle('active', c === card));
        if (MODE_CONFIG[selectedMode].ranked && !antiCheatEnabled) {
          antiCheatEnabled = true;
          // anti-cheat always on
          // anti-cheat always on
        }
        updateMetaDisplay();
      });

      topicPills.addEventListener('click', e => {
        const btn = e.target.closest('.pill-btn');
        if (!btn) return;
        selectedTopic = btn.dataset.topic;
        Array.from(topicPills.querySelectorAll('.pill-btn')).forEach(b => b.classList.toggle('active', b === btn));
        updateMetaDisplay();
      });

      function toggleShuffle() {
        shuffleEnabled = !shuffleEnabled;
        shuffleSwitch.classList.toggle('on', shuffleEnabled);
        shuffleToggle.setAttribute('aria-checked', String(shuffleEnabled));
      }
      shuffleToggle.addEventListener('click', toggleShuffle);
      shuffleToggle.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggleShuffle(); } });

      function toggleAntiCheat() {
        if (MODE_CONFIG[selectedMode].ranked && antiCheatEnabled) {
          showModal(
            'Không thể tắt khi xếp hạng',
            'Chế độ Tiêu chuẩn và Siêu tốc bắt buộc bật Anti-Cheat để bảo đảm công bằng trên BXH online. Hãy chuyển sang Luyện tập nếu muốn tắt.',
            '🛡️',
            'Đã hiểu',
            'info',
            null
          );
          return;
        }
        antiCheatEnabled = !antiCheatEnabled;
        // anti-cheat always on
        // anti-cheat always on
      }
      // antiCheatToggle removed (mandatory)
      // antiCheatToggle removed (mandatory)

      bookmarkBtn.addEventListener('click', () => {
        const q = activeQuestions[currentIndex];
        if (!q) return;
        if (bookmarkedIds.has(q.id)) bookmarkedIds.delete(q.id);
        else bookmarkedIds.add(q.id);
        saveBookmarks();
        bookmarkBtn.classList.toggle('saved', bookmarkedIds.has(q.id));
        bookmarkBtn.textContent = bookmarkedIds.has(q.id) ? '★' : '☆';
      });

      fiftyFiftyBtn.addEventListener('click', () => {
        if (isLocked || fiftyUsedOnQ || selectedMode !== 'practice') return;
        fiftyUsedOnQ = true;
        fiftyFiftyBtn.disabled = true;
        const q = activeQuestions[currentIndex];
        const wrongIdxs = shuffleArray([0, 1, 2, 3].filter(i => i !== q.correct)).slice(0, 2);
        const btns = Array.from(optionsList.querySelectorAll('.option-btn'));
        wrongIdxs.forEach(i => { if (btns[i]) btns[i].classList.add('eliminated'); });
      });

      openFlashcardBtn.addEventListener('click', () => {
        fcIndex = 0;
        fcFlipped = false;
        showScreen('flashcard');
        renderFlashcard();
      });
      fcBox.addEventListener('click', () => { fcFlipped = !fcFlipped; renderFlashcard(); });
      fcFlipBtn.addEventListener('click', () => { fcFlipped = !fcFlipped; renderFlashcard(); });
      fcPrevBtn.addEventListener('click', () => { fcIndex -= 1; fcFlipped = false; renderFlashcard(); });
      fcNextBtn.addEventListener('click', () => { fcIndex += 1; fcFlipped = false; renderFlashcard(); });

      shareResultBtn.addEventListener('click', async () => {
        const total = results.length;
        const ok = results.filter(r => r.isCorrect).length;
        const avg = total > 0 ? (results.reduce((s, r) => s + r.timeSec, 0) / total).toFixed(2) : '0.00';
        const txt = `Lịch sử 8 (${MODE_CONFIG[selectedMode].label} · ${selectedTopic === 'all' ? 'Tất cả' : selectedTopic}): ${ok}/${total} điểm | TB ${avg}s/câu | Combo x${maxStreak} | Anti-Cheat: ${violations}/${MAX_VIOLATIONS}`;
        try {
          await navigator.clipboard.writeText(txt);
          shareResultBtn.textContent = '✓ Đã copy!';
          setTimeout(() => { shareResultBtn.textContent = '📋 Copy kết quả'; }, 1600);
        } catch (_) {
          showModal('Copy kết quả', txt, '📋', 'Đóng', 'info', null);
        }
      });

      themeToggle.addEventListener('click', () => {
        darkMode = !darkMode;
        document.body.classList.toggle('dark', darkMode);
        themeToggle.textContent = darkMode ? '☀️ Sáng' : '🌙 Tối';
        try { localStorage.setItem(STORAGE_KEY_THEME, darkMode ? 'dark' : 'light'); } catch (_) {}
      });

      soundToggle.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundToggle.textContent = soundEnabled ? '🔊 Bật tiếng' : '🔇 Âm thanh';
        if (soundEnabled) playTone(580, 0.08, 'sine', 0.05);
      });

      homeBtn.addEventListener('click', () => {
        clearTimers();
        stopWatchdog();
        quizInProgress = false;
        showScreen('start');
      });

      clearHistoryBtn.addEventListener('click', () => {
        try { localStorage.removeItem(STORAGE_KEY_HISTORY); } catch (_) {}
        renderStartStats();
      });

      openLeaderboardBtn.addEventListener('click', () => openLeaderboardScreen(selectedTopic));
      viewFullLbBtn.addEventListener('click', () => openLeaderboardScreen(selectedTopic));
      refreshLbBtn.addEventListener('click', () => renderFullLeaderboard());
      if (lbBackBtn) lbBackBtn.addEventListener('click', () => showScreen(lastScreenBeforeLb === 'summary' ? 'summary' : 'start'));

      lbFilterPills.addEventListener('click', e => {
        const btn = e.target.closest('.pill-btn');
        if (!btn) return;
        lbFilterTopic = btn.dataset.lbTopic;
        renderFullLeaderboard();
      });

      lbModePills.addEventListener('click', e => {
        const btn = e.target.closest('.pill-btn');
        if (!btn) return;
        lbFilterMode = btn.dataset.lbMode;
        renderFullLeaderboard();
      });

      lbSearchInput.addEventListener('input', () => {
        lbSearchQuery = lbSearchInput.value;
        renderFullLeaderboard();
      });

      startBtn.addEventListener('click', () => startQuiz());
      nextBtn.addEventListener('click', goNext);

      retryAllBtn.addEventListener('click', () => startQuiz());
      retryWrongBtn.addEventListener('click', () => {
        const wrongIds = new Set(results.filter(r => !r.isCorrect).map(r => r.question.id));
        const wrongList = FROZEN_BANK.filter(q => wrongIds.has(q.id));
        if (wrongList.length > 0) startQuiz(wrongList);
      });

      filterTabs.addEventListener('click', e => {
        const btn = e.target.closest('.filter-tab');
        if (!btn) return;
        summaryFilter = btn.dataset.filter;
        Array.from(filterTabs.querySelectorAll('.filter-tab')).forEach(b => b.classList.toggle('active', b === btn));
        renderSummaryTable();
      });

      acConfirmBtn.addEventListener('click', () => {
        acOverlay.classList.add('hidden');
        acDesc.style.whiteSpace = 'normal';
        acDesc.style.textAlign = 'center';
        if (typeof pendingModalCloseAction === 'function') {
          const fn = pendingModalCloseAction;
          pendingModalCloseAction = null;
          fn();
        }
      });

// ===== auth-admin.js =====
      // ===== v7 DEVICE FINGERPRINT (HWID approximation on Web), IP BAN & MOBILE ANTI-GAMEGUARDIAN =====
      let currentDeviceFp = '';
      let currentPublicIp = '';
      let isDeviceBanned = false;
      let banInfo = null;
      let mobileLastTickWall = 0;
      let mobileLastTickPerf = 0;
      let lastPointerTouchCount = 0;

      function simpleHash(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
          h ^= str.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return (h >>> 0).toString(16).padStart(8, '0');
      }

      function computeDeviceFingerprint() {
        // Recompute deterministically from hardware & canvas every load (never trust localStorage cache)
        const parts = [
          navigator.userAgent || '',
          navigator.language || '',
          navigator.platform || '',
          String(navigator.hardwareConcurrency || 0),
          String(navigator.deviceMemory || 0),
          String(screen.width || 0) + 'x' + String(screen.height || 0),
          String(screen.colorDepth || 0),
          Intl.DateTimeFormat().resolvedOptions().timeZone || ''
        ];

        try {
          const c = document.createElement('canvas');
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.textBaseline = 'top';
            ctx.font = '14px Arial';
            ctx.fillStyle = '#4A6B53';
            ctx.fillRect(2, 2, 120, 20);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('ls8-fp-2026', 6, 4);
            parts.push(c.toDataURL().slice(-80));
          }
        } catch (_) {}

        return 'FP-' + simpleHash(parts.join('|')) + '-' + simpleHash(String(screen.availWidth) + ':' + String(window.devicePixelRatio || 1));
      }

      function getFirebaseBase() {
        const base = FIREBASE_DB_URL.trim().replace(/\/+$/, '');
        return (base && /^https?:\/\//i.test(base)) ? base : null;
      }

      async function fetchPublicIp() {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 3500);
          const res = await fetch('https://api.ipify.org?format=json', { signal: ctrl.signal, cache: 'no-store' });
          clearTimeout(t);
          if (!res.ok) return '';
          const data = await res.json();
          return (data && data.ip) ? String(data.ip).trim() : '';
        } catch (_) {
          return '';
        }
      }

      function ipToKey(ip) {
        return ip ? 'IP_' + simpleHash(ip) : '';
      }

      function renderBanScreen(info) {
        isDeviceBanned = true;
        banInfo = info || { reason: 'Vi phạm chống gian lận nhiều lần', ts: Date.now() };
        quizInProgress = false;
        clearTimers();
        stopWatchdog();

        const banOverlay = $('banOverlay');
        const banReasonText = $('banReasonText');
        const banMetaBox = $('banMetaBox');

        if (banInfo.reason) {
          banReasonText.textContent = `Lý do khóa: ${banInfo.reason}. Quyền làm bài và gửi điểm từ thiết bị/mạng này đã bị vô hiệu hóa.`;
        }
        const dt = banInfo.ts ? new Date(banInfo.ts).toLocaleString('vi-VN') : '—';
        banMetaBox.innerHTML = '';
        const lines = [
          ['Mã thiết bị (HWID/FP)', currentDeviceFp || '—'],
          ['IP công cộng', currentPublicIp || '(không xác định / offline)'],
          ['Thời điểm khóa', dt],
          ['Trạng thái', 'BANNED (cục bộ + đồng bộ Firebase)']
        ];
        lines.forEach(([k, v]) => {
          const div = document.createElement('div');
          const strong = document.createElement('strong');
          strong.textContent = k + ': ';
          div.appendChild(strong);
          div.appendChild(document.createTextNode(v));
          banMetaBox.appendChild(div);
        });
        banOverlay.classList.remove('hidden');
      }

      function getCheatStrikes() {
        try { return parseInt(localStorage.getItem(STORAGE_KEY_STRIKES) || '0', 10) || 0; } catch (_) { return 0; }
      }

      function incrementCheatStrike(reason) {
        const strikes = getCheatStrikes() + 1;
        try { localStorage.setItem(STORAGE_KEY_STRIKES, String(strikes)); } catch (_) {}
        if (strikes >= MAX_STRIKES_TO_BAN) {
          banCurrentDevice(`Hack/gian lận lặp lại ${strikes} lần (${reason})`);
        }
        return strikes;
      }

      async function banCurrentDevice(reason) {
        const payload = {
          fp: currentDeviceFp,
          ip: currentPublicIp || '',
          name: (playerNameInput.value || 'Ẩn danh').trim().slice(0, 28),
          reason: String(reason || 'Gian lận nhiều lần'),
          ts: Date.now(),
          ua: (navigator.userAgent || '').slice(0, 120)
        };
        try { localStorage.setItem(STORAGE_KEY_LOCAL_BAN, JSON.stringify(payload)); } catch (_) {}

        const base = getFirebaseBase();
        if (base) {
          try {
            await fetch(`${base}/bans/devices/${encodeURIComponent(currentDeviceFp)}.json`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            if (currentPublicIp) {
              await fetch(`${base}/bans/ips/${encodeURIComponent(ipToKey(currentPublicIp))}.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
            }
          } catch (_) {}
        }
        renderBanScreen(payload);
      }

      async function checkBanStatus() {
        currentDeviceFp = computeDeviceFingerprint();
        currentPublicIp = await fetchPublicIp();
        const base = getFirebaseBase();
        let devCheckedOk = false;
        let ipCheckedOk = !currentPublicIp;
        let userCheckedOk = !(currentUser && currentUser.username);
        let foundBan = null;

        if (base) {
          try {
            const devRes = await fetch(`${base}/bans/devices/${encodeURIComponent(currentDeviceFp)}.json`, { cache: 'no-store' });
            if (devRes.ok) {
              devCheckedOk = true;
              const devData = await devRes.json();
              if (devData && typeof devData === 'object') foundBan = devData;
            }
            if (!foundBan && currentPublicIp) {
              const ipRes = await fetch(`${base}/bans/ips/${encodeURIComponent(ipToKey(currentPublicIp))}.json`, { cache: 'no-store' });
              if (ipRes.ok) {
                ipCheckedOk = true;
                const ipData = await ipRes.json();
                if (ipData && typeof ipData === 'object') foundBan = ipData;
              }
            }
            if (!foundBan && currentUser && currentUser.username) {
              const uRes = await fetch(`${base}/users/${encodeURIComponent(currentUser.username)}/banned.json`, { cache: 'no-store' });
              if (uRes.ok) {
                userCheckedOk = true;
                const uBan = await uRes.json();
                if (uBan === true || (uBan && typeof uBan === 'object')) {
                  foundBan = (typeof uBan === 'object') ? uBan : { reason: 'Tài khoản của bạn đã bị Admin khóa.', fp: currentDeviceFp, bannedAt: Date.now() };
                }
              }
            }
            if (foundBan) {
              try { localStorage.setItem(STORAGE_KEY_LOCAL_BAN, JSON.stringify(foundBan)); } catch (_) {}
              renderBanScreen(foundBan);
              return;
            }
            // Only clear stale local ban when Firebase explicitly returned 200 OK & null for ALL checks (fail-closed!)
            if (devCheckedOk && ipCheckedOk && userCheckedOk) {
              try {
                localStorage.removeItem(STORAGE_KEY_LOCAL_BAN);
                localStorage.removeItem(STORAGE_KEY_STRIKES);
              } catch (_) {}
              isDeviceBanned = false;
              if (banOverlay) banOverlay.classList.add('hidden');
              return;
            }
          } catch (_) {}
        }

        // Fail-closed fallback: keep local ban if Firebase is unreachable or blocked
        try {
          const localRaw = localStorage.getItem(STORAGE_KEY_LOCAL_BAN);
          if (localRaw) {
            renderBanScreen(JSON.parse(localRaw));
          }
        } catch (_) {}
      }

      // Mobile Anti-GameGuardian / Speedhack & Overlay Touch Protection
      const _origRAF = window.requestAnimationFrame.bind(window);
      setInterval(() => {
        if (!quizInProgress || !antiCheatEnabled || isDeviceBanned) return;
        const nowPerf = performance.now();
        const nowWall = Date.now();
        if (mobileLastTickWall > 0) {
          const dWall = nowWall - mobileLastTickWall;
          const dPerf = nowPerf - mobileLastTickPerf;
          // GameGuardian speedhack / Android clock freeze / Virtual Space timer skew
          if (dWall >= 800 && dPerf >= 40) {
            const ratio = dPerf / dWall;
            if (ratio < 0.48 || ratio > 1.95) {
              incrementCheatStrike('Phát hiện tua/đóng băng tốc độ thời gian (GameGuardian / Speedhack)');
              triggerViolation('Tốc độ thời gian bất thường trên thiết bị (nghi vấn GameGuardian / Speedhack)');
            }
          }
        }
        mobileLastTickWall = nowWall;
        mobileLastTickPerf = nowPerf;
      }, 1000);

      // Detect floating multi-touch / macro overlays on mobile
      document.addEventListener('touchstart', e => {
        if (!quizInProgress || !antiCheatEnabled) return;
        lastPointerTouchCount = e.touches ? e.touches.length : 1;
        if (e.isTrusted === false) {
          triggerViolation('Phát hiện chạm giả lập (auto-click / GameGuardian script)');
        }
      }, { passive: true });

      // Hook into disqualification to accumulate persistent strikes -> auto-ban
      const _origTriggerViolation = triggerViolation;
      triggerViolation = function (reason, fatal = false) {
        if (isDeviceBanned) return;
        const wasDisq = runDisqualified;
        _origTriggerViolation(reason, fatal);
        if (!wasDisq && runDisqualified) {
          const s = incrementCheatStrike(reason);
          if (s < MAX_STRIKES_TO_BAN) {
            acDesc.textContent += ` (Cảnh cáo thiết bị lần ${s}/${MAX_STRIKES_TO_BAN} — đủ ${MAX_STRIKES_TO_BAN} lần sẽ bị BAN thiết bị & IP.)`;
          }
        }
      };

      // Also block starting quiz if banned
      const _origStartQuiz = startQuiz;
      startQuiz = function (customList = null) {
        if (isDeviceBanned) {
          renderBanScreen(banInfo);
          return;
        }
        mobileLastTickWall = 0;
        mobileLastTickPerf = 0;
        _origStartQuiz(customList);
      };

      // ===== v8 OPTIONAL AUTH (REGISTER / LOGIN) & ADMIN PANEL =====
      const STORAGE_KEY_AUTH = 'ls8_auth_session_v1';
      const STORAGE_KEY_LOCAL_USERS = 'ls8_users_local_v1';
      const ADMIN_USERNAME = 'admin';
      // Admin password is stored securely on Firebase (/users/admin), NEVER hardcoded in this file.

      let currentUser = null; // { username, displayName, role: 'user'|'admin' }
      let authMode = 'login';
      let currentAdminTab = 'lb';

      const openAuthBtn = $('openAuthBtn');
      const openAdminBtn = $('openAdminBtn');
      const startAuthStatus = $('startAuthStatus');
      const startLoginBtn = $('startLoginBtn');
      const startLogoutBtn = $('startLogoutBtn');

      const authOverlay = $('authOverlay');
      const closeAuthBtn = $('closeAuthBtn');
      const authTabs = $('authTabs');
      const authForm = $('authForm');
      const authUsername = $('authUsername');
      const authDisplayNameWrap = $('authDisplayNameWrap');
      const authDisplayName = $('authDisplayName');
      const authPassword = $('authPassword');
      const authMessage = $('authMessage');
      const authSubmitBtn = $('authSubmitBtn');
      const authContinueGuestBtn = $('authContinueGuestBtn');

      const adminScreen = $('adminScreen');
      const adminRefreshBtn = $('adminRefreshBtn');
      const adminBackBtn = $('adminBackBtn');
      const adminTabs = $('adminTabs');
      const adminStatLb = $('adminStatLb');
      const adminStatBans = $('adminStatBans');
      const adminStatUsers = $('adminStatUsers');
      const adminTabLb = $('adminTabLb');
      const adminTabBans = $('adminTabBans');
      const adminTabUsers = $('adminTabUsers');
      const adminLbList = $('adminLbList');
      const adminBansList = $('adminBansList');
      const adminUsersList = $('adminUsersList');
      const adminAddName = $('adminAddName');
      const adminAddTopic = $('adminAddTopic');
      const adminAddScore = $('adminAddScore');
      const adminAddAvg = $('adminAddAvg');
      const adminAddLbBtn = $('adminAddLbBtn');
      const adminClearLocalBtn = $('adminClearLocalBtn');
      const adminUnbanSelfBtn = $('adminUnbanSelfBtn');

      // Override showScreen to include adminScreen
      const _prevShowScreen = showScreen;
      showScreen = function (name) {
        _prevShowScreen(name);
        adminScreen.classList.toggle('hidden', name !== 'admin');
        if (name === 'admin') {
          kbdHint.classList.add('hidden');
          homeBtn.classList.add('hidden');
        }
      };

      function hashPassword(pw) {
        return simpleHash('ls8_salt_2026:' + String(pw || ''));
      }

      async function hashPasswordSecure(pw) {
        const input = 'ls8_sha256_v16:' + String(pw || '');
        try {
          if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
            const buf = new TextEncoder().encode(input);
            const digest = await window.crypto.subtle.digest('SHA-256', buf);
            const hex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
            return 'sha256:' + hex;
          }
        } catch (_) {}
        return hashPassword(pw);
      }

      const STORAGE_KEY_ADMIN_DEV = 'ls8_is_admin_device_v15';
      const STORAGE_KEY_DEV_REG = 'ls8_device_reg_user_v15';

      async function isAdminDevice() {
        if (currentUser && currentUser.role === 'admin') return true;
        try { if (localStorage.getItem(STORAGE_KEY_ADMIN_DEV) === '1') return true; } catch (_) {}
        const fp = currentDeviceFp || computeDeviceFingerprint();
        const base = getFirebaseBase();
        if (base && fp) {
          try {
            const res = await fetch(`${base}/config/adminDevices/${encodeURIComponent(fp)}.json`, { cache: 'no-store' });
            if (res.ok && (await res.json()) === true) {
              try { localStorage.setItem(STORAGE_KEY_ADMIN_DEV, '1'); } catch (_) {}
              return true;
            }
          } catch (_) {}
        }
        return false;
      }

      async function markCurrentDeviceAsAdmin() {
        try { localStorage.setItem(STORAGE_KEY_ADMIN_DEV, '1'); } catch (_) {}
        const fp = currentDeviceFp || computeDeviceFingerprint();
        const base = getFirebaseBase();
        if (base && fp) {
          fetch(`${base}/config/adminDevices/${encodeURIComponent(fp)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(true)
          }).catch(() => {});
        }
      }

      async function hasDeviceRegisteredAccount() {
        try {
          if (localStorage.getItem(STORAGE_KEY_DEV_REG)) return true;
        } catch (_) {}
        const fp = currentDeviceFp || computeDeviceFingerprint();
        const base = getFirebaseBase();
        if (base && fp) {
          try {
            const res = await fetch(`${base}/device_registrations/${encodeURIComponent(fp)}.json`, { cache: 'no-store' });
            if (res.ok) {
              const val = await res.json();
              if (val) return true;
            }
          } catch (_) {}
        }
        return false;
      }

      async function recordDeviceRegistration(uname) {
        const fp = currentDeviceFp || computeDeviceFingerprint();
        try { localStorage.setItem(STORAGE_KEY_DEV_REG, String(uname)); } catch (_) {}
        const base = getFirebaseBase();
        if (base && fp) {
          fetch(`${base}/device_registrations/${encodeURIComponent(fp)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: String(uname), ts: { '.sv': 'timestamp' } })
          }).catch(() => {});
        }
      }

      function normalizeUsername(u) {
        return String(u || '').trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 24);
      }

      function readLocalUsers() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY_LOCAL_USERS);
          const obj = raw ? JSON.parse(raw) : {};
          return (obj && typeof obj === 'object') ? obj : {};
        } catch (_) { return {}; }
      }

      function writeLocalUsers(obj) {
        try { localStorage.setItem(STORAGE_KEY_LOCAL_USERS, JSON.stringify(obj)); } catch (_) {}
      }

      function updateAuthUI() {
        if (currentUser) {
          const isAdmin = currentUser.role === 'admin';
          openAuthBtn.textContent = isAdmin ? `👑 ${currentUser.displayName}` : `👤 ${currentUser.displayName}`;
          openAdminBtn.classList.toggle('hidden', !isAdmin);
          startAuthStatus.innerHTML = '';
          const badge = document.createElement('span');
          badge.className = `auth-badge ${isAdmin ? 'admin' : ''}`;
          badge.textContent = isAdmin ? '👑 ADMIN' : '✓ Đã đăng nhập';
          const txt = document.createElement('span');
          txt.textContent = currentUser.displayName;
          txt.style.fontWeight = '700';
          startAuthStatus.appendChild(badge);
          startAuthStatus.appendChild(txt);
          startLoginBtn.classList.add('hidden');
          startLogoutBtn.classList.remove('hidden');
          playerNameInput.value = currentUser.displayName;
          try { localStorage.setItem(STORAGE_KEY_NAME, currentUser.displayName); } catch (_) {}
        } else {
          openAuthBtn.textContent = '👤 Tài khoản';
          openAdminBtn.classList.add('hidden');
          startAuthStatus.innerHTML = '<span>Chơi với tư cách <strong>Khách</strong> (không bắt buộc đăng nhập)</span>';
          startLoginBtn.classList.remove('hidden');
          startLogoutBtn.classList.add('hidden');
        }
      }

      function loadSession() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY_AUTH);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.username && parsed.displayName) {
              currentUser = parsed;
            }
          }
        } catch (_) {}
        updateAuthUI();
      }

      function setAuthTab(mode) {
        authMode = mode;
        Array.from(authTabs.querySelectorAll('.auth-tab-btn')).forEach(btn => {
          btn.classList.toggle('active', btn.dataset.authTab === mode);
        });
        authDisplayNameWrap.classList.toggle('hidden', mode !== 'register');
        authSubmitBtn.textContent = mode === 'register' ? 'Tạo tài khoản' : 'Đăng nhập';
        authMessage.textContent = '';
      }

      function openAuthModal(mode = 'login') {
        setAuthTab(mode);
        authPassword.value = '';
        authOverlay.classList.remove('hidden');
      }

      function closeAuthModal() {
        authOverlay.classList.add('hidden');
      }

      async function handleAuthSubmit(e) {
        e.preventDefault();
        const uname = normalizeUsername(authUsername.value);
        const pw = String(authPassword.value || '');
        if (uname.length < 3) {
          authMessage.textContent = 'Tên đăng nhập tối thiểu 3 kí tự (chữ không dấu, số, _ . -).';
          return;
        }
        if (pw.length < 4) {
          authMessage.textContent = 'Mật khẩu tối thiểu 4 kí tự.';
          return;
        }
        const legacyPwHash = hashPassword(pw);
        const pwHash = await hashPasswordSecure(pw);
        const base = getFirebaseBase();
        authSubmitBtn.disabled = true;
        authMessage.style.color = 'var(--text-muted)';
        authMessage.textContent = 'Đang xử lý...';

        try {
          if (authMode === 'login') {
            // Admin & normal users are ALL verified directly from Firebase (/users/<username>)

            let userData = null;
            if (base) {
              const res = await fetch(`${base}/users/${encodeURIComponent(uname)}.json`, { cache: 'no-store' });
              if (res.ok) userData = await res.json();
            }
            if (!userData) {
              const localUsers = readLocalUsers();
              userData = localUsers[uname] || null;
            }
            if (!userData) {
              authMessage.style.color = 'var(--danger)';
              authMessage.textContent = 'Không tìm thấy tài khoản này.';
              return;
            }
            if (userData.pwHash !== pwHash && userData.pwHash !== legacyPwHash) {
              authMessage.style.color = 'var(--danger)';
              authMessage.textContent = 'Sai mật khẩu.';
              return;
            }
            if (userData.banned === true || (userData.banned && typeof userData.banned === 'object')) {
              authMessage.style.color = 'var(--danger)';
              authMessage.textContent = 'Tài khoản này đã bị Admin khóa.';
              return;
            }
            currentUser = {
              username: uname,
              displayName: String(userData.displayName || uname).slice(0, 28),
              role: userData.role === 'admin' ? 'admin' : 'user',
              vip: userData.vip === true,
              vipType: userData.vipType || '',
              coins: Number(userData.coins) || 0
            };
            try { localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(currentUser)); } catch (_) {}
            updateAuthUI();
            if (typeof applyVipUI === 'function') applyVipUI();
            if (typeof refreshTop3VipStatus === 'function') refreshTop3VipStatus();
            if (currentUser.role === 'admin' && typeof markCurrentDeviceAsAdmin === 'function') {
              markCurrentDeviceAsAdmin();
            }
            if (base) {
              const _fpNow = currentDeviceFp || computeDeviceFingerprint();
              fetch(`${base}/users/${encodeURIComponent(uname)}/lastFp.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(_fpNow)
              }).catch(() => {});
            }
            if (typeof sendTrafficHeartbeat === 'function') sendTrafficHeartbeat();
            if (typeof adminLog === 'function') adminLog('ok', `[AUTH] Đăng nhập: @${uname} (${currentUser.role})`);
            closeAuthModal();
          } else {
            // Register
            const dname = String(authDisplayName.value || uname).trim().slice(0, 28) || uname;
            let remoteExisting = null;
            if (base) {
              const checkRes = await fetch(`${base}/users/${encodeURIComponent(uname)}.json`, { cache: 'no-store' });
              if (checkRes.ok) remoteExisting = await checkRes.json();
            }
            const localUsers = readLocalUsers();
            if (remoteExisting || localUsers[uname]) {
              authMessage.style.color = 'var(--danger)';
              authMessage.textContent = uname === ADMIN_USERNAME
                ? 'Tài khoản admin đã được khởi tạo trên hệ thống. Hãy chuyển sang tab Đăng nhập!'
                : 'Tên đăng nhập này đã tồn tại.';
              return;
            }

            // First user to register username `admin` becomes the Admin account (excluded from 3 Free VIP slots!)
            const isFirstAdmin = (uname === ADMIN_USERNAME);
            const _isAdmDev = isFirstAdmin || (await isAdminDevice());
            if (!isFirstAdmin && !_isAdmDev && (await hasDeviceRegisteredAccount())) {
              authMessage.style.color = 'var(--danger)';
              authMessage.textContent = 'Mỗi thiết bị chỉ được tạo tối đa 1 tài khoản để chống lạm dụng VIP miễn phí!';
              return;
            }
            const _fpReg = currentDeviceFp || computeDeviceFingerprint();

            const newUser = {
              username: uname,
              displayName: isFirstAdmin ? (authDisplayName.value.trim() || 'Admin') : dname,
              pwHash,
              role: isFirstAdmin ? 'admin' : 'user',
              vip: isFirstAdmin ? true : false,
              vipType: isFirstAdmin ? 'admin' : '',
              coins: 0,
              lastFp: _fpReg,
              createdAt: Date.now()
            };
            localUsers[uname] = newUser;
            writeLocalUsers(localUsers);
            if (base) {
              await fetch(`${base}/users/${encodeURIComponent(uname)}.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newUser)
              }).catch(() => {});
            }

            if (isFirstAdmin && typeof markCurrentDeviceAsAdmin === 'function') {
              await markCurrentDeviceAsAdmin();
            } else if (!_isAdmDev && typeof recordDeviceRegistration === 'function') {
              await recordDeviceRegistration(uname);
            }

            currentUser = {
              username: uname,
              displayName: newUser.displayName,
              role: newUser.role,
              vip: newUser.vip,
              vipType: newUser.vipType,
              coins: 0
            };
            try { localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(currentUser)); } catch (_) {}
            updateAuthUI();
            if (typeof applyVipUI === 'function') applyVipUI();
            if (typeof refreshTop3VipStatus === 'function') refreshTop3VipStatus();
            if (typeof adminLog === 'function') adminLog('ok', `[AUTH] Tạo tài khoản: @${uname} (${newUser.role})`);
            closeAuthModal();
            if (isFirstAdmin) {
              showModal(
                'Khởi tạo Admin thành công! 👑',
                'Tài khoản @admin đã được lưu lên Firebase. Từ nay bạn có toàn quyền quản trị & mở Console!',
                '🛡️',
                'Tuyệt vời!',
                'info',
                null
              );
            }
          }
        } catch (_) {
          authMessage.style.color = 'var(--danger)';
          authMessage.textContent = 'Có lỗi kết nối, vui lòng thử lại.';
        } finally {
          authSubmitBtn.disabled = false;
        }
      }

      function logoutUser() {
        try { if (typeof fbAuth !== 'undefined' && fbAuth) fbAuth.signOut().catch(() => {}); } catch (_) {}
        currentUser = null;
        isTop3Vip = false;
        try { localStorage.removeItem(STORAGE_KEY_AUTH); } catch (_) {}
        updateAuthUI();
        if (!adminScreen.classList.contains('hidden')) showScreen('start');
      }

      // Admin Panel functions
      function setAdminTab(tab) {
        currentAdminTab = tab;
        Array.from(adminTabs.querySelectorAll('.auth-tab-btn')).forEach(b => {
          b.classList.toggle('active', b.dataset.adminTab === tab);
        });
        adminTabLb.classList.toggle('hidden', tab !== 'lb');
        adminTabBans.classList.toggle('hidden', tab !== 'bans');
        adminTabUsers.classList.toggle('hidden', tab !== 'users');
      }

      async function loadAdminData() {
        if (!currentUser || currentUser.role !== 'admin') return;
        const base = getFirebaseBase();
        adminLbList.innerHTML = '<div class="empty-filter" style="padding:12px;">Đang tải...</div>';
        adminBansList.innerHTML = '<div class="empty-filter" style="padding:12px;">Đang tải...</div>';
        adminUsersList.innerHTML = '<div class="empty-filter" style="padding:12px;">Đang tải...</div>';

        let lbObj = {};
        let bansObj = { devices: {}, ips: {} };
        let usersObj = {};

        if (base) {
          try {
            const [rLb, rBans, rUsers] = await Promise.all([
              fetch(`${base}/leaderboard.json`, { cache: 'no-store' }),
              fetch(`${base}/bans.json`, { cache: 'no-store' }),
              fetch(`${base}/users.json`, { cache: 'no-store' })
            ]);
            if (rLb.ok) lbObj = (await rLb.json()) || {};
            if (rBans.ok) bansObj = (await rBans.json()) || { devices: {}, ips: {} };
            if (rUsers.ok) usersObj = (await rUsers.json()) || {};
          } catch (_) {}
        }

        const lbKeys = Object.keys(lbObj || {});
        const devBans = Object.entries((bansObj && bansObj.devices) || {});
        const ipBans = Object.entries((bansObj && bansObj.ips) || {});
        const userEntries = Object.entries(usersObj || {});

        adminStatLb.textContent = String(lbKeys.length);
        adminStatBans.textContent = String(devBans.length + ipBans.length);
        adminStatUsers.textContent = String(userEntries.length);

        // Render Leaderboard admin list
        adminLbList.innerHTML = '';
        if (lbKeys.length === 0) {
          adminLbList.innerHTML = '<div class="empty-filter" style="padding:12px;">Chưa có dữ liệu BXH trên Firebase.</div>';
        } else {
          const sorted = lbKeys
            .map(k => ({ key: k, ...normalizeEntry(lbObj[k]) }))
            .sort((a, b) => (b.score - a.score) || (a.avgTime - b.avgTime));
          sorted.forEach(item => {
            const row = document.createElement('div');
            row.className = 'admin-row';
            const info = document.createElement('div');
            info.className = 'admin-row-info';
            const t = document.createElement('div');
            t.className = 'admin-row-title';
            t.textContent = `${item.name} · ${item.score}/${item.total}`;
            const s = document.createElement('div');
            s.className = 'admin-row-sub';
            s.textContent = `${item.topic === 'all' ? 'Tất cả' : item.topic} · ${getModeMeta(item.mode).short} · TB ${formatAvgTime(item.avgTime)}s/câu`;
            info.appendChild(t);
            info.appendChild(s);

            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'btn-xs danger';
            del.textContent = 'Xóa';
            del.addEventListener('click', async () => {
              if (!base) return;
              del.disabled = true;
              await fetch(`${base}/leaderboard/${encodeURIComponent(item.key)}.json`, { method: 'DELETE' }).catch(() => {});
              loadAdminData();
            });

            row.appendChild(info);
            row.appendChild(del);
            adminLbList.appendChild(row);
          });
        }

        // Render Bans admin list
        adminBansList.innerHTML = '';
        if (devBans.length === 0 && ipBans.length === 0) {
          adminBansList.innerHTML = '<div class="empty-filter" style="padding:12px;">Không có thiết bị/IP nào đang bị ban.</div>';
        } else {
          const addBanRows = (list, type) => {
            list.forEach(([key, val]) => {
              const row = document.createElement('div');
              row.className = 'admin-row';
              const info = document.createElement('div');
              info.className = 'admin-row-info';
              const t = document.createElement('div');
              t.className = 'admin-row-title';
              t.textContent = `[${type === 'devices' ? 'Thiết bị' : 'IP'}] ${key}`;
              const s = document.createElement('div');
              s.className = 'admin-row-sub';
              s.textContent = `${val && val.name ? val.name + ' · ' : ''}${val && val.reason ? val.reason : ''}`;
              info.appendChild(t);
              info.appendChild(s);

              const unban = document.createElement('button');
              unban.type = 'button';
              unban.className = 'btn-xs accent';
              unban.textContent = 'Gỡ ban';
              unban.addEventListener('click', async () => {
                if (!base) return;
                unban.disabled = true;
                await fetch(`${base}/bans/${type}/${encodeURIComponent(key)}.json`, { method: 'DELETE' }).catch(() => {});
                loadAdminData();
              });

              row.appendChild(info);
              row.appendChild(unban);
              adminBansList.appendChild(row);
            });
          };
          addBanRows(devBans, 'devices');
          addBanRows(ipBans, 'ips');
        }

        // Render Users admin list
        adminUsersList.innerHTML = '';
        if (userEntries.length === 0) {
          adminUsersList.innerHTML = '<div class="empty-filter" style="padding:12px;">Chưa có tài khoản đăng kí trên Firebase.</div>';
        } else {
          userEntries.forEach(([uname, u]) => {
            const row = document.createElement('div');
            row.className = 'admin-row';
            const info = document.createElement('div');
            info.className = 'admin-row-info';
            const t = document.createElement('div');
            t.className = 'admin-row-title';
            t.textContent = `${u.displayName || uname} (@${uname})`;
            const s = document.createElement('div');
            s.className = 'admin-row-sub';
            s.textContent = `Quyền: ${u.role || 'user'} · Tạo: ${u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : '—'}`;
            info.appendChild(t);
            info.appendChild(s);

            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'btn-xs danger';
            del.textContent = 'Xóa';
            del.addEventListener('click', async () => {
              if (!base) return;
              del.disabled = true;
              await fetch(`${base}/users/${encodeURIComponent(uname)}.json`, { method: 'DELETE' }).catch(() => {});
              loadAdminData();
            });

            row.appendChild(info);
            row.appendChild(del);
            adminUsersList.appendChild(row);
          });
        }
      }

      // Wire Auth & Admin events
      openAuthBtn.addEventListener('click', () => {
        if (currentUser) {
          showModal(
            `Tài khoản: ${currentUser.displayName}`,
            `Tên đăng nhập: @${currentUser.username}
Vai trò: ${currentUser.role === 'admin' ? 'Quản trị viên (Admin)' : 'Thành viên'}`,
            currentUser.role === 'admin' ? '👑' : '👤',
            'Đóng',
            'info',
            null
          );
          acDesc.style.whiteSpace = 'pre-line';
        } else {
          openAuthModal('login');
        }
      });
      startLoginBtn.addEventListener('click', () => openAuthModal('login'));
      startLogoutBtn.addEventListener('click', logoutUser);
      closeAuthBtn.addEventListener('click', closeAuthModal);
      authContinueGuestBtn.addEventListener('click', closeAuthModal);
      authTabs.addEventListener('click', e => {
        const btn = e.target.closest('.auth-tab-btn');
        if (btn) setAuthTab(btn.dataset.authTab);
      });
      authForm.addEventListener('submit', handleAuthSubmit);

      openAdminBtn.addEventListener('click', () => {
        if (!currentUser || currentUser.role !== 'admin') return;
        showScreen('admin');
        setAdminTab(currentAdminTab);
        loadAdminData();
      });
      if (adminBackBtn) adminBackBtn.addEventListener('click', () => showScreen('start'));
      adminRefreshBtn.addEventListener('click', loadAdminData);
      adminTabs.addEventListener('click', e => {
        const btn = e.target.closest('.auth-tab-btn');
        if (btn) setAdminTab(btn.dataset.adminTab);
      });

      adminAddLbBtn.addEventListener('click', async () => {
        const base = getFirebaseBase();
        const nm = String(adminAddName.value || '').trim().slice(0, 28);
        if (!nm) return;
        const topic = adminAddTopic.value || 'all';
        const score = Number(adminAddScore.value) || 0;
        const avg = Number(adminAddAvg.value) || 0;
        const total = topic === 'all' ? 20 : 5;
        const payload = {
          name: nm,
          topic,
          mode: 'classic',
          score,
          total,
          avgTime: avg,
          totalTime: Number((avg * total).toFixed(2)),
          maxStreak: score,
          violations: 0,
          shield: true,
          timestamp: Date.now()
        };
        if (base) {
          await fetch(`${base}/leaderboard.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }).catch(() => {});
        }
        adminAddName.value = '';
        loadAdminData();
      });

      adminClearLocalBtn.addEventListener('click', () => {
        try { localStorage.removeItem(STORAGE_KEY_LOCAL_LB); } catch (_) {}
        adminClearLocalBtn.textContent = '✓ Đã xóa cache';
        setTimeout(() => { adminClearLocalBtn.textContent = 'Xóa cache BXH máy'; }, 1500);
      });

      adminUnbanSelfBtn.addEventListener('click', () => {
        try {
          localStorage.removeItem(STORAGE_KEY_LOCAL_BAN);
          localStorage.removeItem(STORAGE_KEY_STRIKES);
        } catch (_) {}
        isDeviceBanned = false;
        adminUnbanSelfBtn.textContent = '✓ Đã gỡ local';
        setTimeout(() => { adminUnbanSelfBtn.textContent = 'Gỡ ban máy này (local)'; }, 1500);
      });

// ===== multiplayer.js =====
      // ===== v9 MULTIPLAYER ĐỐI KHÁNG (FIREBASE REALTIME ROOMS) =====
      const MP_QUESTION_TIME_MS = 8000;
      const MP_AUTO_NEXT_MS = 1000;

      const openMpBtn = $('openMpBtn');
      const startMpBtn = $('startMpBtn');
      const mpLobbyScreen = $('mpLobbyScreen');
      const mpPlayScreen = $('mpPlayScreen');
      const mpResultScreen = $('mpResultScreen');
      const mpLobbyBackBtn = $('mpLobbyBackBtn');
      const mpEntryView = $('mpEntryView');
      const mpRoomView = $('mpRoomView');
      const mpNameInput = $('mpNameInput');
      const mpTopicSelect = $('mpTopicSelect');
      const mpCreateRoomBtn = $('mpCreateRoomBtn');
      const mpJoinCodeInput = $('mpJoinCodeInput');
      const mpJoinRoomBtn = $('mpJoinRoomBtn');
      const mpEntryMsg = $('mpEntryMsg');
      const mpDisplayCode = $('mpDisplayCode');
      const mpCopyCodeBtn = $('mpCopyCodeBtn');
      const mpRoomTopicBadge = $('mpRoomTopicBadge');
      const mpPlayerCountLabel = $('mpPlayerCountLabel');
      const mpPlayersList = $('mpPlayersList');
      const mpStartMatchBtn = $('mpStartMatchBtn');
      const mpLeaveRoomBtn = $('mpLeaveRoomBtn');
      const mpWaitingHint = $('mpWaitingHint');
      const mpLiveScoreboard = $('mpLiveScoreboard');
      const mpQCounter = $('mpQCounter');
      const mpQTopic = $('mpQTopic');
      const mpRoomBadgeSmall = $('mpRoomBadgeSmall');
      const mpTimerBadge = $('mpTimerBadge');
      const mpTimerFill = $('mpTimerFill');
      const mpQuestionText = $('mpQuestionText');
      const mpOptionsList = $('mpOptionsList');
      const mpFeedbackText = $('mpFeedbackText');
      const mpWinnerTitle = $('mpWinnerTitle');
      const mpResultSubtitle = $('mpResultSubtitle');
      const mpFinalStandings = $('mpFinalStandings');
      const mpPlayAgainBtn = $('mpPlayAgainBtn');
      const mpResultHomeBtn = $('mpResultHomeBtn');

      let mpRoomCode = '';
      let mpPlayerId = 'p_' + Math.random().toString(36).slice(2, 10);
      let mpPlayerName = '';
      let mpIsHost = false;
      let mpPollInterval = null;
      let mpQuestions = [];
      let mpCurrentIdx = 0;
      let mpScore = 0;
      let mpTotalTimeSec = 0;
      let mpLocked = false;
      let mpQStartPerf = 0;
      let mpRafId = null;
      let mpNextTimeout = null;
      let mpMatchActive = false;

      const _prevShowScreenV9 = showScreen;
      showScreen = function (name) {
        _prevShowScreenV9(name);
        mpLobbyScreen.classList.toggle('hidden', name !== 'mp-lobby');
        mpPlayScreen.classList.toggle('hidden', name !== 'mp-play');
        mpResultScreen.classList.toggle('hidden', name !== 'mp-result');
        if (name === 'mp-lobby' || name === 'mp-play' || name === 'mp-result') {
          kbdHint.classList.add('hidden');
          homeBtn.classList.toggle('hidden', name === 'mp-play');
          openLeaderboardBtn.classList.toggle('hidden', name === 'mp-play');
          openMpBtn.classList.add('hidden');
        } else {
          openMpBtn.classList.toggle('hidden', name === 'quiz' || name === 'admin');
        }
      };

      function genRoomCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
        return code;
      }

      function stopMpPolling() {
        if (mpPollInterval !== null) {
          clearInterval(mpPollInterval);
          mpPollInterval = null;
        }
      }

      function clearMpTimers() {
        if (mpRafId !== null) { cancelAnimationFrame(mpRafId); mpRafId = null; }
        if (mpNextTimeout !== null) { clearTimeout(mpNextTimeout); mpNextTimeout = null; }
      }

      function getMpName() {
        const raw = (mpNameInput.value || playerNameInput.value || '').trim().slice(0, 28);
        return raw || 'Đấu sĩ';
      }

      function openMpLobby() {
        if (isDeviceBanned) { renderBanScreen(banInfo); return; }
        stopMpPolling();
        clearMpTimers();
        mpMatchActive = false;
        mpEntryMsg.textContent = '';
        mpNameInput.value = (playerNameInput.value || (currentUser ? currentUser.displayName : '') || '').trim();
        mpEntryView.classList.remove('hidden');
        mpRoomView.classList.add('hidden');
        showScreen('mp-lobby');
      }

      async function createMpRoom() {
        const base = getFirebaseBase();
        if (!base) {
          mpEntryMsg.textContent = 'Chưa cấu hình URL Firebase để đấu online.';
          return;
        }
        mpPlayerName = getMpName();
        mpRoomCode = genRoomCode();
        mpIsHost = true;
        const subj = ($('mpSubjectSelect') && $('mpSubjectSelect').value) || 'su';
        const topic = mpTopicSelect.value || 'all';
        const visibility = ($('mpVisibilitySelect') && $('mpVisibilitySelect').value) || 'public';
        let rawBank = getSubjectBank(subj);
        if (topic !== 'all') rawBank = rawBank.filter(q => q.topic === topic);
        if (!rawBank || rawBank.length === 0) rawBank = FROZEN_BANK.slice();
        const qIds = shuffleArray(rawBank).map(q => q.id);

        const roomData = {
          code: mpRoomCode,
          hostId: mpPlayerId,
          subject: subj,
          topic,
          visibility,
          qIds,
          status: 'waiting',
          createdAt: Date.now(),
          players: {
            [mpPlayerId]: {
              id: mpPlayerId,
              name: mpPlayerName,
              score: 0,
              answered: 0,
              totalTime: 0,
              finished: false,
              joinedAt: Date.now()
            }
          }
        };

        mpCreateRoomBtn.disabled = true;
        try {
          const res = await fetch(`${base}/rooms/${mpRoomCode}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(roomData)
          });
          if (!res.ok) {
            const errBody = await res.text().catch(() => '');
            throw new Error(`HTTP ${res.status}${errBody ? ' — ' + errBody.slice(0, 120) : ''}`);
          }
          enterMpWaitingRoom(roomData);
        } catch (err) {
          const msg = (err && err.message) ? err.message : 'Lỗi mạng';
          const hint = /401|403|Permission/i.test(msg)
            ? ' → Hãy mở quyền đọc/ghi cho node "/rooms" trong Firebase Console → Realtime Database → Rules!'
            : ' → Kiểm tra kết nối mạng hoặc Firebase Rules.';
          mpEntryMsg.textContent = `Không thể tạo phòng (${msg})${hint}`;
          if (typeof adminLog === 'function') adminLog('err', `[MP] Create room failed: ${msg}`);
        } finally {
          mpCreateRoomBtn.disabled = false;
        }
      }

      async function joinMpRoom() {
        const base = getFirebaseBase();
        if (!base) {
          mpEntryMsg.textContent = 'Chưa cấu hình URL Firebase để đấu online.';
          return;
        }
        const code = String(mpJoinCodeInput.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (code.length < 4) {
          mpEntryMsg.textContent = 'Vui lòng nhập mã phòng hợp lệ (6 kí tự).';
          return;
        }
        mpPlayerName = getMpName();
        mpJoinRoomBtn.disabled = true;
        mpEntryMsg.textContent = '';

        try {
          const res = await fetch(`${base}/rooms/${encodeURIComponent(code)}.json`, { cache: 'no-store' });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const roomData = await res.json();
          if (!roomData || !roomData.code) {
            mpEntryMsg.textContent = 'Không tìm thấy phòng với mã này.';
            return;
          }
          if (roomData.status === 'playing') {
            mpEntryMsg.textContent = 'Phòng này đã bắt đầu trận đấu rồi.';
            return;
          }
          mpRoomCode = code;
          mpIsHost = roomData.hostId === mpPlayerId;

          const playerPayload = {
            id: mpPlayerId,
            name: mpPlayerName,
            score: 0,
            answered: 0,
            totalTime: 0,
            finished: false,
            joinedAt: Date.now()
          };
          await fetch(`${base}/rooms/${encodeURIComponent(code)}/players/${encodeURIComponent(mpPlayerId)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(playerPayload)
          });
          if (!roomData.players) roomData.players = {};
          roomData.players[mpPlayerId] = playerPayload;
          enterMpWaitingRoom(roomData);
        } catch (err) {
          const msg = (err && err.message) ? err.message : 'Lỗi mạng';
          mpEntryMsg.textContent = `Lỗi khi vào phòng (${msg}). Kiểm tra kết nối mạng hoặc Firebase Rules.`;
        } finally {
          mpJoinRoomBtn.disabled = false;
        }
      }

      function renderMpWaitingPlayers(roomData) {
        const players = Object.values(roomData.players || {});
        mpPlayerCountLabel.textContent = `Người chơi trong phòng (${players.length})`;
        mpPlayersList.innerHTML = '';
        players.forEach(p => {
          const card = document.createElement('div');
          card.className = 'mp-player-card';
          if (p.id === roomData.hostId) card.classList.add('is-host');
          if (p.id === mpPlayerId) card.classList.add('is-me');

          const nm = document.createElement('div');
          nm.className = 'mp-player-name';
          nm.textContent = `${p.id === roomData.hostId ? '👑 ' : ''}${p.name}`;

          const tag = document.createElement('span');
          tag.className = 'hud-pill';
          tag.textContent = p.id === mpPlayerId ? 'Bạn' : 'Sẵn sàng';

          card.appendChild(nm);
          card.appendChild(tag);
          mpPlayersList.appendChild(card);
        });

        mpStartMatchBtn.classList.toggle('hidden', !mpIsHost);
        mpWaitingHint.textContent = mpIsHost
          ? 'Khi mọi người đã vào đủ, bấm "Bắt đầu trận đấu".'
          : 'Đang chờ chủ phòng bấm bắt đầu...';
      }

      function enterMpWaitingRoom(roomData) {
        mpEntryView.classList.add('hidden');
        mpRoomView.classList.remove('hidden');
        mpDisplayCode.textContent = roomData.code;
        mpRoomTopicBadge.textContent = roomData.topic === 'all' ? 'Tất cả (20 câu)' : roomData.topic;
        renderMpWaitingPlayers(roomData);

        stopMpPolling();
        const base = getFirebaseBase();
        mpPollInterval = setInterval(async () => {
          if (!base || !mpRoomCode) return;
          try {
            const res = await fetch(`${base}/rooms/${encodeURIComponent(mpRoomCode)}.json`, { cache: 'no-store' });
            if (!res.ok) return;
            const latest = await res.json();
            if (!latest) return;
            if (latest.status === 'waiting') {
              renderMpWaitingPlayers(latest);
            } else if (latest.status === 'playing' && !mpMatchActive) {
              startMpMatchFromRoom(latest);
            }
          } catch (_) {}
        }, 1200);
      }

      async function hostStartMpMatch() {
        const base = getFirebaseBase();
        if (!base || !mpRoomCode || !mpIsHost) return;
        mpStartMatchBtn.disabled = true;
        try {
          await fetch(`${base}/rooms/${encodeURIComponent(mpRoomCode)}/status.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify('playing')
          });
        } catch (_) {}
        mpStartMatchBtn.disabled = false;
      }

      function renderMpLiveScoreboard(playersObj) {
        const list = Object.values(playersObj || {}).sort((a, b) => (b.score - a.score) || (a.totalTime - b.totalTime));
        mpLiveScoreboard.innerHTML = '';
        list.forEach((p, idx) => {
          const chip = document.createElement('div');
          chip.className = 'mp-score-chip';
          if (idx === 0 && p.score > 0) chip.classList.add('leading');

          const nm = document.createElement('span');
          nm.textContent = `${idx === 0 ? '👑 ' : ''}${p.name}`;
          nm.style.overflow = 'hidden';
          nm.style.textOverflow = 'ellipsis';
          nm.style.whiteSpace = 'nowrap';

          const sc = document.createElement('span');
          sc.textContent = `${p.score}đ${p.finished ? ' ✓' : ''}`;
          sc.style.fontVariantNumeric = 'tabular-nums';
          sc.style.whiteSpace = 'nowrap';

          chip.appendChild(nm);
          chip.appendChild(sc);
          mpLiveScoreboard.appendChild(chip);
        });
      }

      function startMpMatchFromRoom(roomData) {
        mpMatchActive = true;
        mpCurrentIdx = 0;
        mpScore = 0;
        mpTotalTimeSec = 0;
        const ids = Array.isArray(roomData.qIds) ? roomData.qIds : FROZEN_BANK.map(q => q.id);
        mpQuestions = ids
          .map(id => FROZEN_BANK.find(q => q.id === id))
          .filter(Boolean)
          .map(q => ({
            id: q.id,
            topic: q.topic,
            question: q.question,
            options: q.options.slice(),
            correct: q.correct
          }));

        mpRoomBadgeSmall.textContent = `Phòng ${mpRoomCode}`;
        renderMpLiveScoreboard(roomData.players || {});
        showScreen('mp-play');
        renderMpQuestion();

        // Keep polling live scores during match
        stopMpPolling();
        const base = getFirebaseBase();
        mpPollInterval = setInterval(async () => {
          if (!base || !mpRoomCode) return;
          try {
            const res = await fetch(`${base}/rooms/${encodeURIComponent(mpRoomCode)}/players.json`, { cache: 'no-store' });
            if (!res.ok) return;
            const players = await res.json();
            if (players) {
              if (!mpPlayScreen.classList.contains('hidden')) {
                renderMpLiveScoreboard(players);
              } else if (!mpResultScreen.classList.contains('hidden')) {
                renderMpStandings(players);
              }
            }
          } catch (_) {}
        }, 1200);
      }

      function renderMpQuestion() {
        clearMpTimers();
        mpLocked = false;
        const q = mpQuestions[mpCurrentIdx];
        if (!q) { finishMpMatch(); return; }

        mpQCounter.textContent = `Câu ${mpCurrentIdx + 1} / ${mpQuestions.length}`;
        mpQTopic.textContent = q.topic;
        mpQuestionText.textContent = q.question;
        mpFeedbackText.textContent = '';
        mpFeedbackText.className = 'feedback-text';
        mpTimerBadge.textContent = `${(MP_QUESTION_TIME_MS / 1000).toFixed(1)}s`;
        mpTimerBadge.className = 'timer-badge';
        mpTimerFill.className = 'timer-fill';
        mpTimerFill.style.transform = 'scaleX(1)';

        mpOptionsList.innerHTML = '';
        q.options.forEach((optText, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'option-btn';

          const keySpan = document.createElement('span');
          keySpan.className = 'option-key';
          keySpan.textContent = KEYS[idx];

          const lblSpan = document.createElement('span');
          lblSpan.className = 'option-label';
          lblSpan.textContent = optText;

          btn.appendChild(keySpan);
          btn.appendChild(lblSpan);
          btn.addEventListener('click', ev => handleMpAnswer(idx, ev));
          mpOptionsList.appendChild(btn);
        });

        mpQStartPerf = performance.now();
        mpRafId = requestAnimationFrame(tickMpTimer);
      }

      function tickMpTimer(now) {
        if (mpLocked) return;
        const elapsed = now - mpQStartPerf;
        const remaining = Math.max(0, MP_QUESTION_TIME_MS - elapsed);
        mpTimerFill.style.transform = `scaleX(${remaining / MP_QUESTION_TIME_MS})`;
        mpTimerBadge.textContent = `${(remaining / 1000).toFixed(1)}s`;
        if (remaining <= 2000) {
          mpTimerBadge.className = 'timer-badge danger';
          mpTimerFill.className = 'timer-fill danger';
        }
        if (remaining <= 0) {
          handleMpAnswer(null, null);
          return;
        }
        mpRafId = requestAnimationFrame(tickMpTimer);
      }

      async function syncMyMpProgress(finished) {
        const base = getFirebaseBase();
        if (!base || !mpRoomCode) return;
        const payload = {
          id: mpPlayerId,
          name: mpPlayerName,
          score: mpScore,
          answered: mpCurrentIdx + (finished ? 0 : 1),
          totalTime: Number(mpTotalTimeSec.toFixed(1)),
          finished: Boolean(finished)
        };
        try {
          await fetch(`${base}/rooms/${encodeURIComponent(mpRoomCode)}/players/${encodeURIComponent(mpPlayerId)}.json`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } catch (_) {}
      }

      function handleMpAnswer(chosenIdx, ev) {
        if (mpLocked) return;
        if (chosenIdx !== null && ev && ev.isTrusted === false) return;
        mpLocked = true;
        if (mpRafId !== null) { cancelAnimationFrame(mpRafId); mpRafId = null; }

        const elapsedSec = Math.min(MP_QUESTION_TIME_MS, Math.max(0, performance.now() - mpQStartPerf)) / 1000;
        const q = mpQuestions[mpCurrentIdx];
        const isTimeout = chosenIdx === null;
        const isCorrect = !isTimeout && chosenIdx === q.correct;

        mpTotalTimeSec += isTimeout ? (MP_QUESTION_TIME_MS / 1000) : elapsedSec;
        if (isCorrect) mpScore += 1;

        const btns = Array.from(mpOptionsList.querySelectorAll('.option-btn'));
        btns.forEach((b, i) => {
          b.disabled = true;
          if (i === q.correct) b.classList.add('correct');
          else if (!isTimeout && i === chosenIdx) b.classList.add('wrong');
          else b.classList.add('dimmed');
        });

        if (isCorrect) {
          mpFeedbackText.textContent = 'Chính xác! +1 điểm';
          mpFeedbackText.className = 'feedback-text ok';
          playTone(660, 0.14, 'sine', 0.07);
        } else {
          mpFeedbackText.textContent = isTimeout ? `Hết giờ · Đáp án: ${KEYS[q.correct]}` : `Sai · Đáp án: ${KEYS[q.correct]}`;
          mpFeedbackText.className = 'feedback-text bad';
          playTone(240, 0.2, 'triangle', 0.07);
        }

        syncMyMpProgress(false);

        mpNextTimeout = setTimeout(() => {
          mpCurrentIdx += 1;
          if (mpCurrentIdx < mpQuestions.length) renderMpQuestion();
          else finishMpMatch();
        }, MP_AUTO_NEXT_MS);
      }

      function renderMpStandings(playersObj) {
        const list = Object.values(playersObj || {}).sort((a, b) => (b.score - a.score) || (a.totalTime - b.totalTime));
        mpFinalStandings.innerHTML = '';
        if (list.length === 0) return;

        const winner = list[0];
        mpWinnerTitle.textContent = winner.finished
          ? `Quán quân: ${winner.name} (${winner.score}/${mpQuestions.length})`
          : `Đang dẫn đầu: ${winner.name}`;
        mpResultSubtitle.textContent = list.every(p => p.finished)
          ? 'Tất cả người chơi đã hoàn thành trận đấu.'
          : 'Đang chờ các người chơi khác hoàn thành...';

        list.forEach((p, idx) => {
          const row = document.createElement('div');
          row.className = 'mp-result-row';
          if (idx === 0) row.classList.add('winner');

          const rk = document.createElement('div');
          rk.style.fontWeight = '800';
          rk.style.textAlign = 'center';
          rk.textContent = getMedalOrRank(idx);

          const info = document.createElement('div');
          const nm = document.createElement('div');
          nm.style.fontWeight = '700';
          nm.textContent = p.name + (p.id === mpPlayerId ? ' (Bạn)' : '');
          const st = document.createElement('div');
          st.className = 'toggle-sub';
          st.textContent = p.finished ? `Hoàn thành · ${Number(p.totalTime || 0).toFixed(1)}s` : `Đang làm câu ${p.answered || 0}/${mpQuestions.length}...`;
          info.appendChild(nm);
          info.appendChild(st);

          const sc = document.createElement('div');
          sc.style.fontWeight = '800';
          sc.style.color = 'var(--accent)';
          sc.style.fontVariantNumeric = 'tabular-nums';
          sc.textContent = `${p.score}/${mpQuestions.length}`;

          row.appendChild(rk);
          row.appendChild(info);
          row.appendChild(sc);
          mpFinalStandings.appendChild(row);
        });
      }

      async function finishMpMatch() {
        clearMpTimers();
        mpMatchActive = false;
        await syncMyMpProgress(true);
        showScreen('mp-result');
        const base = getFirebaseBase();
        if (base && mpRoomCode) {
          try {
            const res = await fetch(`${base}/rooms/${encodeURIComponent(mpRoomCode)}/players.json`, { cache: 'no-store' });
            if (res.ok) {
              const players = await res.json();
              if (players) renderMpStandings(players);
            }
          } catch (_) {}
        }
      }

      async function leaveMpRoom() {
        stopMpPolling();
        clearMpTimers();
        const base = getFirebaseBase();
        if (base && mpRoomCode) {
          await fetch(`${base}/rooms/${encodeURIComponent(mpRoomCode)}/players/${encodeURIComponent(mpPlayerId)}.json`, { method: 'DELETE' }).catch(() => {});
        }
        mpRoomCode = '';
        mpMatchActive = false;
        mpEntryView.classList.remove('hidden');
        mpRoomView.classList.add('hidden');
      }

      openMpBtn.addEventListener('click', openMpLobby);
      startMpBtn.addEventListener('click', openMpLobby);
      if (mpLobbyBackBtn) mpLobbyBackBtn.addEventListener('click', () => { stopMpPolling(); showScreen('start'); });
      mpCreateRoomBtn.addEventListener('click', createMpRoom);
      mpJoinRoomBtn.addEventListener('click', joinMpRoom);
      mpCopyCodeBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(mpRoomCode);
          mpCopyCodeBtn.textContent = '✓ Đã copy mã!';
          setTimeout(() => { mpCopyCodeBtn.textContent = '📋 Copy mã phòng'; }, 1500);
        } catch (_) {}
      });
      mpStartMatchBtn.addEventListener('click', hostStartMpMatch);
      mpLeaveRoomBtn.addEventListener('click', leaveMpRoom);
      mpPlayAgainBtn.addEventListener('click', openMpLobby);
      mpResultHomeBtn.addEventListener('click', () => { stopMpPolling(); showScreen('start'); });

      // ===== v10 ADMIN CHEAT MENU IN MULTIPLAYER =====
      const mpCheatFab = $('mpCheatFab');
      const mpCheatDrawer = $('mpCheatDrawer');
      const mpCheatCloseBtn = $('mpCheatCloseBtn');
      const mpCheatRevealBtn = $('mpCheatRevealBtn');
      const mpCheatAutoBtn = $('mpCheatAutoBtn');
      const mpCheatFreezeBtn = $('mpCheatFreezeBtn');
      const mpCheatResetTimeBtn = $('mpCheatResetTimeBtn');
      const mpCheatPlus1Btn = $('mpCheatPlus1Btn');
      const mpCheatPlus5Btn = $('mpCheatPlus5Btn');
      const mpCheatWinBtn = $('mpCheatWinBtn');
      const mpCheatMinusTimeBtn = $('mpCheatMinusTimeBtn');
      const mpCheatForceEndBtn = $('mpCheatForceEndBtn');

      let mpCheatRevealOn = false;
      let mpCheatAutoOn = false;
      let mpCheatFreezeOn = false;
      let mpCheatAutoTimeout = null;

      function isAdminLoggedIn() {
        return Boolean(currentUser && currentUser.role === 'admin');
      }

      const mpCheatInlineBtn = $('mpCheatInlineBtn');
      if (mpCheatInlineBtn) {
        mpCheatInlineBtn.addEventListener('click', () => {
          if (!isAdminLoggedIn()) return;
          mpCheatDrawer.classList.toggle('hidden');
        });
      }

      function syncMpCheatVisibility(screenName) {
        const show = isAdminLoggedIn() && screenName === 'mp-play';
        mpCheatFab.classList.toggle('hidden', !show);
        if (mpCheatInlineBtn) mpCheatInlineBtn.classList.toggle('hidden', !show);
        if (!show) {
          mpCheatDrawer.classList.add('hidden');
          if (mpCheatAutoTimeout) { clearTimeout(mpCheatAutoTimeout); mpCheatAutoTimeout = null; }
        }
      }

      const _prevShowScreenV10 = showScreen;
      showScreen = function (name) {
        _prevShowScreenV10(name);
        syncMpCheatVisibility(name);
      };

      function applyMpCheatReveal() {
        const btns = Array.from(mpOptionsList.querySelectorAll('.option-btn'));
        const q = mpQuestions[mpCurrentIdx];
        btns.forEach((b, i) => {
          b.classList.toggle('cheat-reveal', Boolean(mpCheatRevealOn && q && i === q.correct));
        });
      }

      // Enhance renderMpQuestion to apply cheat reveal / auto-answer
      const _prevRenderMpQuestion = renderMpQuestion;
      renderMpQuestion = function () {
        _prevRenderMpQuestion();
        if (!isAdminLoggedIn()) return;
        syncMpCheatVisibility('mp-play');
        applyMpCheatReveal();
        if (mpCheatAutoTimeout) { clearTimeout(mpCheatAutoTimeout); mpCheatAutoTimeout = null; }
        if (mpCheatAutoOn && !mpLocked && mpQuestions[mpCurrentIdx]) {
          mpCheatAutoTimeout = setTimeout(() => {
            if (!mpLocked && mpMatchActive && mpQuestions[mpCurrentIdx]) {
              handleMpAnswer(mpQuestions[mpCurrentIdx].correct, null);
            }
          }, 320);
        }
      };

      // Enhance tickMpTimer to respect freeze time toggle
      const _prevTickMpTimer = tickMpTimer;
      tickMpTimer = function (now) {
        if (mpCheatFreezeOn && isAdminLoggedIn()) {
          mpQStartPerf = now;
          mpRafId = requestAnimationFrame(tickMpTimer);
          return;
        }
        _prevTickMpTimer(now);
      };

      mpCheatFab.addEventListener('click', () => {
        if (!isAdminLoggedIn()) return;
        mpCheatDrawer.classList.toggle('hidden');
      });
      mpCheatCloseBtn.addEventListener('click', () => mpCheatDrawer.classList.add('hidden'));

      mpCheatRevealBtn.addEventListener('click', () => {
        if (!isAdminLoggedIn()) return;
        mpCheatRevealOn = !mpCheatRevealOn;
        mpCheatRevealBtn.classList.toggle('active', mpCheatRevealOn);
        mpCheatRevealBtn.textContent = mpCheatRevealOn ? '👁️ Đang hiện ĐA' : '👁️ Hiện đáp án';
        applyMpCheatReveal();
      });

      mpCheatAutoBtn.addEventListener('click', () => {
        if (!isAdminLoggedIn()) return;
        mpCheatAutoOn = !mpCheatAutoOn;
        mpCheatAutoBtn.classList.toggle('active', mpCheatAutoOn);
        mpCheatAutoBtn.textContent = mpCheatAutoOn ? '🤖 Auto đúng: BẬT' : '🤖 Auto đúng: TẮT';
        if (mpCheatAutoOn && !mpLocked && mpMatchActive && mpQuestions[mpCurrentIdx]) {
          handleMpAnswer(mpQuestions[mpCurrentIdx].correct, null);
        }
      });

      mpCheatFreezeBtn.addEventListener('click', () => {
        if (!isAdminLoggedIn()) return;
        mpCheatFreezeOn = !mpCheatFreezeOn;
        mpCheatFreezeBtn.classList.toggle('active', mpCheatFreezeOn);
        mpCheatFreezeBtn.textContent = mpCheatFreezeOn ? '▶️ Tiếp tục giờ' : '⏸️ Đóng băng giờ';
      });

      mpCheatResetTimeBtn.addEventListener('click', () => {
        if (!isAdminLoggedIn() || mpLocked) return;
        mpQStartPerf = performance.now();
        mpTimerBadge.textContent = `${(MP_QUESTION_TIME_MS / 1000).toFixed(1)}s`;
        mpTimerBadge.className = 'timer-badge';
        mpTimerFill.className = 'timer-fill';
        mpTimerFill.style.transform = 'scaleX(1)';
      });

      mpCheatPlus1Btn.addEventListener('click', async () => {
        if (!isAdminLoggedIn()) return;
        mpScore += 1;
        await syncMyMpProgress(false);
        mpFeedbackText.textContent = 'Admin Cheat: +1 điểm';
        mpFeedbackText.className = 'feedback-text ok';
      });

      mpCheatPlus5Btn.addEventListener('click', async () => {
        if (!isAdminLoggedIn()) return;
        mpScore += 5;
        await syncMyMpProgress(false);
        mpFeedbackText.textContent = 'Admin Cheat: +5 điểm';
        mpFeedbackText.className = 'feedback-text ok';
      });

      mpCheatMinusTimeBtn.addEventListener('click', async () => {
        if (!isAdminLoggedIn()) return;
        mpTotalTimeSec = Math.max(0.1, mpTotalTimeSec - 5);
        await syncMyMpProgress(false);
        mpFeedbackText.textContent = `Admin Cheat: Tổng giờ còn ${mpTotalTimeSec.toFixed(1)}s`;
        mpFeedbackText.className = 'feedback-text ok';
      });

      mpCheatWinBtn.addEventListener('click', async () => {
        if (!isAdminLoggedIn()) return;
        mpScore = Math.max(mpScore, mpQuestions.length);
        mpTotalTimeSec = 0.5;
        mpCheatDrawer.classList.add('hidden');
        await finishMpMatch();
      });

      mpCheatForceEndBtn.addEventListener('click', async () => {
        if (!isAdminLoggedIn()) return;
        mpCheatDrawer.classList.add('hidden');
        await finishMpMatch();
      });

      // ===== v11 ADMIN TROLL OPPONENTS (SYNCED VIA FIREBASE) =====
      const mpTrollFlash = $('mpTrollFlash');
      const mpTrollBanner = $('mpTrollBanner');
      const mpTrollShakeBtn = $('mpTrollShakeBtn');
      const mpTrollBlurBtn = $('mpTrollBlurBtn');
      const mpTrollFlipBtn = $('mpTrollFlipBtn');
      const mpTrollFlashBtn = $('mpTrollFlashBtn');
      const mpTrollShuffleBtn = $('mpTrollShuffleBtn');
      const mpTrollCutTimeBtn = $('mpTrollCutTimeBtn');
      const mpTrollRainbowBtn = $('mpTrollRainbowBtn');

      let lastHandledTrollTs = 0;
      let mpTrollBannerTimeout = null;
      let mpTrollPollInterval = null;

      function showTrollBanner(text, ms = 2600) {
        mpTrollBanner.textContent = text;
        mpTrollBanner.classList.remove('hidden');
        if (mpTrollBannerTimeout) clearTimeout(mpTrollBannerTimeout);
        mpTrollBannerTimeout = setTimeout(() => {
          mpTrollBanner.classList.add('hidden');
        }, ms);
      }

      async function sendTrollEvent(type, label) {
        if (!isAdminLoggedIn() || !mpRoomCode) return;
        const base = getFirebaseBase();
        if (!base) return;
        const payload = {
          type,
          from: mpPlayerId,
          label: label || type,
          ts: Date.now()
        };
        try {
          await fetch(`${base}/rooms/${encodeURIComponent(mpRoomCode)}/troll.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          mpFeedbackText.textContent = `Đã troll đối thủ: ${label}`;
          mpFeedbackText.className = 'feedback-text ok';
        } catch (_) {}
      }

      function applyIncomingTroll(evt) {
        if (!evt || !evt.ts || evt.ts <= lastHandledTrollTs) return;
        lastHandledTrollTs = evt.ts;
        // Skip affecting the admin sender themselves
        if (evt.from === mpPlayerId) return;
        if (mpPlayScreen.classList.contains('hidden')) return;

        switch (evt.type) {
          case 'shake':
            document.body.classList.add('troll-shake');
            showTrollBanner('🫨 Màn hình bị động đất!', 3000);
            setTimeout(() => document.body.classList.remove('troll-shake'), 3500);
            break;
          case 'blur':
            document.body.classList.add('troll-blur');
            showTrollBanner('😵 Kính bị mờ rồi!', 3500);
            setTimeout(() => document.body.classList.remove('troll-blur'), 4000);
            break;
          case 'flip':
            document.body.classList.add('troll-flip');
            showTrollBanner('🙃 Thế giới bị lật ngược!', 4000);
            setTimeout(() => document.body.classList.remove('troll-flip'), 5000);
            break;
          case 'flash':
            mpTrollFlash.classList.add('show');
            showTrollBanner('💥 FLASHBANG!', 2000);
            setTimeout(() => mpTrollFlash.classList.remove('show'), 950);
            break;
          case 'shuffle':
            if (!mpLocked) {
              const btns = Array.from(mpOptionsList.children);
              for (let i = btns.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                mpOptionsList.appendChild(btns[j]);
              }
              showTrollBanner('🔀 Đáp án vừa bị xáo trộn!', 2200);
            }
            break;
          case 'cut_time':
            if (!mpLocked) {
              mpQStartPerf -= 3000;
              showTrollBanner('⏰ Bị trừ 3 giây!', 2200);
            }
            break;
          case 'rainbow':
            document.body.classList.add('troll-rainbow');
            showTrollBanner('🤡 Hết cứu rồi bạn ơi! 🌈', 4500);
            setTimeout(() => document.body.classList.remove('troll-rainbow'), 4500);
            break;
        }
      }

      function startTrollListener() {
        stopTrollListener();
        const base = getFirebaseBase();
        if (!base || !mpRoomCode) return;
        mpTrollPollInterval = setInterval(async () => {
          if (!mpMatchActive || mpPlayScreen.classList.contains('hidden')) return;
          try {
            const res = await fetch(`${base}/rooms/${encodeURIComponent(mpRoomCode)}/troll.json`, { cache: 'no-store' });
            if (!res.ok) return;
            const data = await res.json();
            if (data) applyIncomingTroll(data);
          } catch (_) {}
        }, 900);
      }

      function stopTrollListener() {
        if (mpTrollPollInterval !== null) {
          clearInterval(mpTrollPollInterval);
          mpTrollPollInterval = null;
        }
        document.body.classList.remove('troll-shake', 'troll-blur', 'troll-flip', 'troll-rainbow');
        mpTrollFlash.classList.remove('show');
      }

      const _prevStartMpMatch = startMpMatchFromRoom;
      startMpMatchFromRoom = function (roomData) {
        lastHandledTrollTs = Date.now();
        _prevStartMpMatch(roomData);
        startTrollListener();
      };

      const _prevFinishMpMatch = finishMpMatch;
      finishMpMatch = async function () {
        stopTrollListener();
        await _prevFinishMpMatch();
      };

      const _prevLeaveMpRoom = leaveMpRoom;
      leaveMpRoom = async function () {
        stopTrollListener();
        await _prevLeaveMpRoom();
      };

      mpTrollShakeBtn.addEventListener('click', () => sendTrollEvent('shake', 'Rung màn hình'));
      mpTrollBlurBtn.addEventListener('click', () => sendTrollEvent('blur', 'Làm mờ 4s'));
      mpTrollFlipBtn.addEventListener('click', () => sendTrollEvent('flip', 'Lật ngược 5s'));
      mpTrollFlashBtn.addEventListener('click', () => sendTrollEvent('flash', 'Chói mắt Flashbang'));
      mpTrollShuffleBtn.addEventListener('click', () => sendTrollEvent('shuffle', 'Xáo trộn đáp án'));
      mpTrollCutTimeBtn.addEventListener('click', () => sendTrollEvent('cut_time', 'Trừ 3 giây'));
      mpTrollRainbowBtn.addEventListener('click', () => sendTrollEvent('rainbow', 'Cầu vồng + Spam chữ'));

      // ===== v13 ARCADE MINI-GAMES =====
      const openGamesBtn = $('openGamesBtn');
      const startGamesBtn = $('startGamesBtn');
      const gamesHubScreen = $('gamesHubScreen');
      const gamesHubBackBtn = $('gamesHubBackBtn');

      const bossGameScreen = $('bossGameScreen');
      const bossQuitBtn = $('bossQuitBtn');
      const bossPlayerEmoji = $('bossPlayerEmoji');
      const bossEnemyEmoji = $('bossEnemyEmoji');
      const bossPlayerHpFill = $('bossPlayerHpFill');
      const bossEnemyHpFill = $('bossEnemyHpFill');
      const bossPlayerHpText = $('bossPlayerHpText');
      const bossEnemyHpText = $('bossEnemyHpText');
      const bossQuestionText = $('bossQuestionText');
      const bossOptionsList = $('bossOptionsList');
      const bossFeedback = $('bossFeedback');

      const matchGameScreen = $('matchGameScreen');
      const matchQuitBtn = $('matchQuitBtn');
      const matchTimerBadge = $('matchTimerBadge');
      const matchGrid = $('matchGrid');
      const matchFeedback = $('matchFeedback');
      const matchNextRoundBtn = $('matchNextRoundBtn');

      const rainGameScreen = $('rainGameScreen');
      const rainQuitBtn = $('rainQuitBtn');
      const rainScorePill = $('rainScorePill');
      const rainLivesPill = $('rainLivesPill');
      const rainDrop = $('rainDrop');
      const rainOptionsList = $('rainOptionsList');
      const rainFeedback = $('rainFeedback');

      const milGameScreen = $('milGameScreen');
      const milQuitBtn = $('milQuitBtn');
      const milStepBadge = $('milStepBadge');
      const milPrizeBadge = $('milPrizeBadge');
      const milFiftyBtn = $('milFiftyBtn');
      const milSkipBtn = $('milSkipBtn');
      const milQuestionText = $('milQuestionText');
      const milOptionsList = $('milOptionsList');
      const milFeedback = $('milFeedback');

      const MIL_PRIZES = [
        '200.000 đ', '400.000 đ', '600.000 đ', '1.000.000 đ',
        '2.000.000 đ', '3.000.000 đ', '6.000.000 đ', '10.000.000 đ',
        '14.000.000 đ', '22.000.000 đ', '30.000.000 đ', '150.000.000 đ'
      ];

      let rainRafId = null;
      let matchInterval = null;

      function stopAllMiniGames() {
        if (rainRafId !== null) { cancelAnimationFrame(rainRafId); rainRafId = null; }
        if (matchInterval !== null) { clearInterval(matchInterval); matchInterval = null; }
      }

      const _prevShowScreenV13 = showScreen;
      showScreen = function (name) {
        _prevShowScreenV13(name);
        gamesHubScreen.classList.toggle('hidden', name !== 'games-hub');
        milGameScreen.classList.toggle('hidden', name !== 'game-mil');
        if (name.startsWith('game') || name === 'games-hub') {
          kbdHint.classList.add('hidden');
          openGamesBtn.classList.add('hidden');
          openMpBtn.classList.add('hidden');
          openLeaderboardBtn.classList.toggle('hidden', name !== 'games-hub');
          homeBtn.classList.add('hidden');
        } else {
          stopAllMiniGames();
          openGamesBtn.classList.toggle('hidden', name === 'quiz' || name === 'mp-play' || name === 'admin');
        }
      };

      function openGamesHub() {
        stopAllMiniGames();
        showScreen('games-hub');
      }

      openGamesBtn.addEventListener('click', openGamesHub);
      startGamesBtn.addEventListener('click', openGamesHub);
      if (gamesHubBackBtn) gamesHubBackBtn.addEventListener('click', () => showScreen('start'));

// ===== vip-chat.js =====
      // ===================== v14: COINS, VIP, BUG REPORT, THEME, ROOMS, NEW MINIGAMES =====================
      const STORAGE_KEY_COINS = 'ls8_coins_v14';
      const STORAGE_KEY_BUG_META = 'ls8_bug_meta_v14';
      const STORAGE_KEY_LOCAL_BUGS = 'ls8_local_bugs_v14';
      const STORAGE_KEY_LOCAL_VIP_CHAT = 'ls8_local_vip_chat_v14';
      const STORAGE_KEY_THEME_PREF = 'ls8_theme_pref_v14';
      const VIP_PRICE = 10000;
      window.__lbSubjectFilter = 'su';
      window.__vipCustomTimeSec = 0;

      // ===================== v22.0: ANTI-MEMORY-SCAN VAULT & REBALANCED ECONOMY =====================
      const ECONOMY_DAILY_CAP = 1200; // Giới hạn kiếm Xu tối đa/ngày để ổn định kinh tế
      const STORAGE_KEY_ECO_LEDGER = 'ls8_eco_ledger_v22';
      const STORAGE_KEY_COINS_SIG = 'ls8_coins_sig_v22';
      const _ECO_SOURCE_RULES = Object.freeze({
        mil:      { max: 600, cooldownMs: 4000 },
        zombie:   { max: 180, cooldownMs: 4000 },
        flash:    { max: 120, cooldownMs: 4000 },
        tf:       { max: 110, cooldownMs: 3000 },
        lixi:     { max: 200, cooldownMs: 800  },
        wheel:    { max: 300, cooldownMs: 2000 },
        slots:    { max: 450, cooldownMs: 1200 },
        td:       { max: 260, cooldownMs: 6000 },
        memory:   { max: 120, cooldownMs: 5000 },
        scramble: { max: 140, cooldownMs: 4000 },
        boss:     { max: 120, cooldownMs: 2500 },
        catch:    { max: 12,  cooldownMs: 350  },
        game:     { max: 200, cooldownMs: 1500 },
        refund:   { max: 10000, cooldownMs: 0, bypassDaily: true },
        admin:    { max: 1000000, cooldownMs: 0, bypassDaily: true }
      });

      function _rand32() {
        try {
          if (window.crypto && window.crypto.getRandomValues) {
            const arr = new Uint32Array(1);
            window.crypto.getRandomValues(arr);
            return arr[0] >>> 0;
          }
        } catch (_) {}
        return ((Math.random() * 0xFFFFFFFF) >>> 0) ^ (Date.now() >>> 0);
      }

      const _VAULT_PEPPER = (_rand32().toString(36) + _rand32().toString(36));
      function _vaultMac(val, kA, kB, nonce) {
        return simpleHash(`v22:${_VAULT_PEPPER}:${val}:${kA}:${kB}:${nonce}`);
      }
      function createSecureIntVault(name, initial = 0) {
        let _kA = _rand32(), _kB = _rand32(), _sA = _rand32() & 0xFFFF, _sB = _rand32() & 0xFFFF;
        let _nonce = 1;
        let _encA = 0, _encB = 0, _mac = '';
        let _trustedBackup = 0;

        function _encode(v) {
          const clean = Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
          _kA = _rand32();
          _kB = _rand32();
          _sA = _rand32() & 0xFFFF;
          _sB = _rand32() & 0xFFFF;
          _nonce = (_nonce + 1) >>> 0;
          _encA = ((clean ^ _kA) + _sA) | 0;
          _encB = ((clean ^ _kB) - _sB) | 0;
          _mac = _vaultMac(clean, _kA, _kB, _nonce);
          _trustedBackup = clean;
          return clean;
        }
        function _decode() {
          const vA = (((_encA - _sA) | 0) ^ _kA) >>> 0;
          const vB = (((_encB + _sB) | 0) ^ _kB) >>> 0;
          const expected = _vaultMac(vA, _kA, _kB, _nonce);
          if (vA !== vB || expected !== _mac) {
            if (typeof adminLog === 'function') adminLog('err', `[ANTI-CHEAT] Phát hiện can thiệp bộ nhớ (${name})!`);
            _encode(_trustedBackup);
            return { value: _trustedBackup, tampered: true };
          }
          // Re-mask on every read so memory scanners can't track static address values
          _encode(vA);
          return { value: vA, tampered: false };
        }
        _encode(initial);
        return Object.freeze({
          get() { return _decode().value; },
          set(v) { return _encode(v); },
          verify() { return !_decode().tampered; }
        });
      }

      const _coinsVault = createSecureIntVault('coins', 0);
      const _ecoLastSourceTs = {};
      let _ecoRunCatchEarned = 0;
      let gameCoins = 0; // chỉ dùng hiển thị UI, không dùng làm nguồn dữ liệu gốc
      let isTop3Vip = false;
      let currentThemePref = 'tet'; // 'tet' | 'vip'
      let lastBugReportTs = 0;
      let lastVipChatTs = 0;
      // Bảng thưởng Ai là Triệu Phú đã cân bằng: tối đa 597 Xu / lượt 12 câu (trước đây 8.300 Xu!)
      const MIL_COIN_REWARDS = [10, 12, 15, 20, 25, 30, 40, 50, 65, 80, 100, 150];

      function _signCoins(val) {
        const uid = (currentUser && currentUser.username) ? currentUser.username : 'guest';
        return simpleHash(`ls8_c22:${uid}:${Math.max(0, Math.floor(Number(val) || 0))}`);
      }
      function _getEcoToday() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      }
      function readEcoLedger() {
        const today = _getEcoToday();
        try {
          const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_ECO_LEDGER) || '{}');
          if (raw && raw.day === today && typeof raw.earned === 'number') {
            const sig = simpleHash(`eco22:${raw.day}:${raw.earned}`);
            if (raw.sig === sig) return raw;
          }
        } catch (_) {}
        return { day: today, earned: 0, sig: simpleHash(`eco22:${today}:0`) };
      }
      function writeEcoLedger(earned) {
        const day = _getEcoToday();
        const clean = Math.max(0, Math.min(ECONOMY_DAILY_CAP, Math.floor(earned)));
        const obj = { day, earned: clean, sig: simpleHash(`eco22:${day}:${clean}`) };
        try { localStorage.setItem(STORAGE_KEY_ECO_LEDGER, JSON.stringify(obj)); } catch (_) {}
        return obj;
      }

      let _coinsBootstrapped = false;
      function _bootstrapCoinsOnce() {
        if (_coinsBootstrapped) return;
        _coinsBootstrapped = true;
        let initial = 0;
        if (currentUser && typeof currentUser.coins === 'number' && Number.isFinite(currentUser.coins)) {
          initial = Math.max(0, Math.floor(currentUser.coins));
        } else {
          try {
            const rawLocal = localStorage.getItem(STORAGE_KEY_COINS);
            const sigLocal = localStorage.getItem(STORAGE_KEY_COINS_SIG);
            const rawCookie = (typeof getCookie === 'function' ? getCookie('ls8_coins') : '');
            const parsed = Math.max(0, parseInt(rawLocal || rawCookie || '0', 10) || 0);
            if (rawLocal !== null && sigLocal && sigLocal !== _signCoins(parsed)) {
              if (typeof adminLog === 'function') adminLog('err', '[ANTI-CHEAT] Phát hiện sửa localStorage Xu trái phép -> đặt lại về 0.');
              initial = 0;
            } else {
              initial = parsed;
            }
          } catch (_) { initial = 0; }
        }
        _coinsVault.set(initial);
        gameCoins = initial;
      }

      function readCoins() {
        try {
          if (!_coinsBootstrapped) _bootstrapCoinsOnce();
          return _coinsVault.get();
        } catch (_) { return 0; }
      }

      async function saveCoins(amount, meta = {}) {
        if (!_coinsBootstrapped) _bootstrapCoinsOnce();
        const clean = Number.isFinite(Number(amount)) ? Math.max(0, Math.min(5000000, Math.floor(Number(amount)))) : readCoins();
        _coinsVault.set(clean);
        gameCoins = clean;
        const sig = _signCoins(clean);
        try {
          localStorage.setItem(STORAGE_KEY_COINS, String(clean));
          localStorage.setItem(STORAGE_KEY_COINS_SIG, sig);
        } catch (_) {}
        if (typeof setCookie === 'function') setCookie('ls8_coins', String(clean), 365);
        if (currentUser) {
          currentUser.coins = clean;
          try { localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(currentUser)); } catch (_) {}
          const base = getFirebaseBase();
          if (base && currentUser.username) {
            fetch(`${base}/users/${encodeURIComponent(currentUser.username)}/coins.json`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(clean)
            }).catch(() => {});
          }
        }
        updateCoinsUI();
        return clean;
      }

      async function addCoins(delta, source = 'game') {
        const d = Math.floor(Number(delta));
        if (!Number.isFinite(d) || d <= 0) return 0;
        const rule = _ECO_SOURCE_RULES[source] || _ECO_SOURCE_RULES.game;
        const now = Date.now();
        if (rule.cooldownMs > 0) {
          const prevTs = _ecoLastSourceTs[source] || 0;
          if (now - prevTs < rule.cooldownMs) {
            if (typeof adminLog === 'function') adminLog('warn', `[ANTI-CHEAT] Chặn spam Xu quá nhanh (${source}: +${d})`);
            return 0;
          }
        }
        let grant = Math.min(d, rule.max);
        if (!rule.bypassDaily) {
          const led = readEcoLedger();
          const remain = Math.max(0, ECONOMY_DAILY_CAP - led.earned);
          if (remain <= 0) {
            if (typeof adminLog === 'function') adminLog('info', `[ECO] Đã đạt giới hạn ${ECONOMY_DAILY_CAP} Xu/ngày.`);
            return 0;
          }
          grant = Math.min(grant, remain);
          writeEcoLedger(led.earned + grant);
        }
        _ecoLastSourceTs[source] = now;
        await saveCoins(readCoins() + grant, { source });
        return grant;
      }

      // Chặn can thiệp localStorage Xu từ DevTools / tab khác
      window.addEventListener('storage', e => {
        if (e.key === STORAGE_KEY_COINS || e.key === STORAGE_KEY_COINS_SIG) {
          const trusted = readCoins();
          const extRaw = parseInt(localStorage.getItem(STORAGE_KEY_COINS) || '0', 10) || 0;
          const extSig = localStorage.getItem(STORAGE_KEY_COINS_SIG) || '';
          if (extRaw !== trusted || extSig !== _signCoins(extRaw)) {
            if (typeof adminLog === 'function') adminLog('err', '[ANTI-CHEAT] Chặn sửa Xu qua localStorage!');
            try {
              localStorage.setItem(STORAGE_KEY_COINS, String(trusted));
              localStorage.setItem(STORAGE_KEY_COINS_SIG, _signCoins(trusted));
            } catch (_) {}
          }
        }
      });

      // Watchdog định kỳ kiểm tra toàn vẹn Vault & Storage mỗi 3.5 giây
      setInterval(() => {
        if (!_coinsBootstrapped) return;
        const ok = _coinsVault.verify();
        if (!ok) {
          const safe = _coinsVault.get();
          saveCoins(safe, { source: 'watchdog' });
          return;
        }
        try {
          const trusted = _coinsVault.get();
          const rawLocal = localStorage.getItem(STORAGE_KEY_COINS);
          const sigLocal = localStorage.getItem(STORAGE_KEY_COINS_SIG);
          if (rawLocal !== null && (parseInt(rawLocal, 10) !== trusted || sigLocal !== _signCoins(trusted))) {
            localStorage.setItem(STORAGE_KEY_COINS, String(trusted));
            localStorage.setItem(STORAGE_KEY_COINS_SIG, _signCoins(trusted));
            if (typeof adminLog === 'function') adminLog('warn', '[ANTI-CHEAT] Đã tự động khôi phục Xu bị sửa từ bên ngoài.');
          }
        } catch (_) {}
      }, 3500);

      function updateCoinsUI() {
        const displayCoins = readCoins();
        gameCoins = displayCoins;
        const led = readEcoLedger();
        const hc = $('headerCoinPill');
        if (hc) hc.innerHTML = `<span class="xu-ic"></span> ${displayCoins.toLocaleString('vi-VN')}`;
        const gc = $('gamesCoinBadge');
        if (gc) gc.innerHTML = `<span class="xu-ic"></span> ${displayCoins.toLocaleString('vi-VN')} Xu · Hôm nay ${led.earned}/${ECONOMY_DAILY_CAP}`;
        const vc = $('vipCoinDisplay');
        if (vc) vc.innerHTML = `<span class="xu-ic"></span> ${displayCoins.toLocaleString('vi-VN')} / 10.000 Xu`;
        const sc = $('shopCoinDisplay');
        if (sc) sc.innerHTML = `<span class="xu-ic"></span> ${displayCoins.toLocaleString('vi-VN')} Xu`;
      }

      function isPermanentVip() {
        return Boolean(currentUser && (currentUser.role === 'admin' || currentUser.vip === true));
      }

      // ===================== v15.5: GUEST COOKIE PERSISTENCE =====================
      function setCookie(name, value, days = 365) {
        try {
          const exp = new Date(Date.now() + days * 86400 * 1000).toUTCString();
          document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(String(value))}; expires=${exp}; path=/; SameSite=Lax`;
        } catch (_) {}
      }

      function getCookie(name) {
        try {
          const key = encodeURIComponent(name) + '=';
          const parts = (document.cookie || '').split(';');
          for (let i = 0; i < parts.length; i++) {
            const p = parts[i].trim();
            if (p.indexOf(key) === 0) return decodeURIComponent(p.slice(key.length));
          }
        } catch (_) {}
        return '';
      }

      function ensureGuestId() {
        let gid = getCookie('ls8_guest_id') || '';
        if (!gid) {
          try { gid = localStorage.getItem('ls8_guest_id_v15') || ''; } catch (_) {}
        }
        if (!gid) {
          gid = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
        }
        setCookie('ls8_guest_id', gid, 365);
        try { localStorage.setItem('ls8_guest_id_v15', gid); } catch (_) {}
        return gid;
      }

      function getSavedPlayerName() {
        const inpVal = (typeof playerNameInput !== 'undefined' && playerNameInput && playerNameInput.value) ? playerNameInput.value.trim() : '';
        if (inpVal) return inpVal;
        const cVal = (getCookie('ls8_player_name') || '').trim();
        if (cVal) return cVal;
        try { return (localStorage.getItem(STORAGE_KEY_NAME) || '').trim(); } catch (_) { return ''; }
      }

      function syncGuestCookies() {
        ensureGuestId();
        const nm = getSavedPlayerName();
        if (nm) setCookie('ls8_player_name', nm.slice(0, 28), 365);
        setCookie('ls8_coins', String(readCoins()), 365);
        if (typeof currentThemePref !== 'undefined') setCookie('ls8_theme_pref', currentThemePref, 365);
      }

      function normalizeMatchName(s) {
        return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
      }

      function isUserVip() {
        // Guests in Top 1-3 of "Mọi chế độ" leaderboard can experience VIP without an account!
        return isPermanentVip() || Boolean(isTop3Vip);
      }
      window.isUserVip = isUserVip;

      async function fetchOverallAllModesEntries() {
        const endpoint = getFirebaseEndpoint();
        let allEntries = [];
        if (endpoint) {
          try {
            const res = await fetch(endpoint, { cache: 'no-store' });
            if (res.ok) {
              const data = await res.json();
              if (data && typeof data === 'object') {
                allEntries = Object.values(data).map(normalizeEntry);
              }
            }
          } catch (_) {}
        }
        if (allEntries.length === 0) {
          allEntries = readLocalLeaderboard().map(normalizeEntry);
        }
        PINNED_ENTRIES.forEach(p => {
          const exists = allEntries.some(e => e.name === p.name && e.topic === p.topic && e.score === p.score && e.avgTime === p.avgTime);
          if (!exists) allEntries.push(normalizeEntry(p));
        });
        // "Mọi chế độ" overall leaderboard (topic === 'all', includes legacy pre-update entries without subject/username!)
        const overall = allEntries.filter(e => (e.topic || 'all') === 'all');
        return sortEntries(overall);
      }

      async function refreshTop3VipStatus() {
        isTop3Vip = false;
        try {
          const entries = await fetchOverallAllModesEntries();
          // ONLY Top 1-3 on the overall "Mọi chế độ" leaderboard grant Free VIP
          const top3 = entries.slice(0, 3);
          const candidateNames = new Set();
          const candidateUsers = new Set();

          if (currentUser) {
            if (currentUser.displayName) candidateNames.add(normalizeMatchName(currentUser.displayName));
            if (currentUser.username) candidateUsers.add(String(currentUser.username).trim().toLowerCase());
          }
          const savedName = getSavedPlayerName();
          if (savedName) candidateNames.add(normalizeMatchName(savedName));

          // Also check cookie for pre-update saved player name if different
          const cookieName = getCookie('ls8_player_name');
          if (cookieName) candidateNames.add(normalizeMatchName(cookieName));

          if (candidateNames.size > 0 || candidateUsers.size > 0) {
            isTop3Vip = top3.some(e => {
              const eUser = (e.username || '').trim().toLowerCase();
              const eName = normalizeMatchName(e.name);
              if (eUser && candidateUsers.has(eUser)) return true;
              if (eName && candidateNames.has(eName)) return true;
              return false;
            });
          }
        } catch (_) {}
        applyVipUI();
      }

      function applyTheme() {
        if (currentThemePref === 'vip' && isUserVip()) {
          document.body.classList.remove('theme-tet', 'dark');
          document.body.classList.add('theme-vip');
          const tb = $('themeToggle'); if (tb) tb.textContent = '👑 VIP';
          if ($('brandTitle')) $('brandTitle').textContent = '👑 Cuối HKI 8 · Royal VIP';
          if ($('tetBanner')) $('tetBanner').innerHTML = '👑 Chào mừng Hội Viên VIP — Giao diện Hoàng Gia Dark Gold đang kích hoạt 👑';
          spawnFloatingFX('vip');
        } else {
          currentThemePref = 'tet';
          document.body.classList.remove('theme-vip', 'dark');
          document.body.classList.add('theme-tet');
          const tb = $('themeToggle'); if (tb) tb.textContent = '🧧 Tết';
          if ($('brandTitle')) $('brandTitle').textContent = '🧧 Luyện tập cuối HKI 8';
          if ($('tetBanner')) $('tetBanner').innerHTML = '🌸 Chúc Mừng Năm Mới 2027 · An Khang Thịnh Vượng · Học Tập Đạt Điểm Cao 🌸';
          spawnFloatingFX('tet');
        }
      }

      function spawnFloatingFX(mode) {
        const layer = $('fxLayer');
        if (!layer) return;
        layer.innerHTML = '';
        const icons = mode === 'vip' ? ['✨', '⭐', '💎'] : ['🌸', '🌼', '🧧', '✨'];
        const count = mode === 'vip' ? 14 : 20;
        for (let i = 0; i < count; i++) {
          const el = document.createElement('div');
          el.className = 'fx-petal';
          el.textContent = icons[i % icons.length];
          el.style.left = `${(i * 100) / count + Math.random() * 4}%`;
          el.style.fontSize = `${13 + Math.random() * 12}px`;
          el.style.animationDuration = `${8 + Math.random() * 10}s`;
          el.style.animationDelay = `-${Math.random() * 14}s`;
          layer.appendChild(el);
        }
      }

      function applyVipUI() {
        const vip = isUserVip();
        const vctb = $('vipCustomTimeBox');
        if (vctb) vctb.classList.toggle('hidden', !vip);

        const openVipBtn = $('openVipBtn');
        if (openVipBtn) {
          openVipBtn.textContent = vip ? '👑 VIP ✓' : '👑 VIP';
        }
        const bugVipNote = $('bugVipPriorityNote');
        if (bugVipNote) bugVipNote.classList.toggle('hidden', !vip);

        // VIP lock visual on minigames
        const lixiBtn = $('btnLaunchLixi');
        const wheelBtn = $('btnLaunchWheel');
        if (lixiBtn) lixiBtn.classList.toggle('locked', !vip);
        if (wheelBtn) wheelBtn.classList.toggle('locked', !vip);

        // Update Auth header badges
        if (currentUser) {
          const isAdmin = currentUser.role === 'admin';
          if (isAdmin) openAuthBtn.textContent = `👑 ${currentUser.displayName}`;
          else if (vip) openAuthBtn.textContent = `💎 ${currentUser.displayName}`;
          else openAuthBtn.textContent = `👤 ${currentUser.displayName}`;
        }

        // VIP modal content
        const vst = $('vipStatusTitle');
        if (vst) {
          if (currentUser && currentUser.role === 'admin') vst.textContent = '👑 Quản trị viên (Toàn quyền VIP)';
          else if (isPermanentVip()) vst.textContent = '💎 VIP Vĩnh viễn';
          else if (isTop3Vip) vst.textContent = currentUser ? '🏆 VIP Top 1–3 BXH Mọi chế độ (Miễn phí khi giữ Top)' : '🏆 VIP Top 1–3 (Khách — Miễn phí khi giữ Top)';
          else if (currentUser) vst.textContent = 'Thành viên thường';
          else vst.textContent = 'Chưa đăng nhập';
        }
        const buyBtn = $('vipBuyBtn');
        if (buyBtn) {
          if (isPermanentVip()) {
            buyBtn.textContent = '✓ Bạn đã sở hữu VIP Vĩnh viễn';
            buyBtn.disabled = true;
          } else {
            buyBtn.textContent = '💎 Mua VIP Vĩnh viễn (10.000 Xu)';
            buyBtn.disabled = false;
          }
        }
        updateCoinsUI();
        applyTheme();
      }

      // Override theme toggle: only VIP can switch off Tết -> VIP theme
      themeToggle.onclick = null;
      const clonedThemeBtn = themeToggle.cloneNode(true);
      themeToggle.parentNode.replaceChild(clonedThemeBtn, themeToggle);
      clonedThemeBtn.addEventListener('click', () => {
        if (!isUserVip()) {
          showModal(
            'Giao diện VIP',
            'Giao diện hiện tại là giao diện Tết 2027 🧧. Chỉ thành viên VIP mới có thể tắt theme Tết và chuyển sang Theme VIP Dark Gold!',
            '👑',
            'Mở trang VIP',
            'info',
            () => openVipModal()
          );
          return;
        }
        currentThemePref = currentThemePref === 'tet' ? 'vip' : 'tet';
        try { localStorage.setItem(STORAGE_KEY_THEME_PREF, currentThemePref); } catch (_) {}
        applyTheme();
      });

      // Custom VIP time input
      if ($('vipCustomTimeInput')) {
        $('vipCustomTimeInput').addEventListener('input', e => {
          const val = Math.max(0, Math.min(60, Number(e.target.value) || 0));
          window.__vipCustomTimeSec = val;
          updateMetaDisplay();
        });
      }

      // Subject Pills Logic
      function rebuildTopicPills() {
        topicPills.innerHTML = '';

        // Ngữ văn: chỉ hiển thị các đề Tự luận Ngữ văn
        if (selectedSubject === 'van') {
          const vanPrompts = (typeof ESSAY_PROMPTS !== 'undefined' && Array.isArray(ESSAY_PROMPTS.van))
            ? ESSAY_PROMPTS.van
            : [];
          const validValues = vanPrompts.map(p => `essay:${p.id}`);
          if (vanPrompts.length && !validValues.includes(selectedTopic)) {
            selectedTopic = validValues[0];
          }
          vanPrompts.forEach(p => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pill-btn' + (selectedTopic === `essay:${p.id}` ? ' active' : '');
            b.dataset.topic = `essay:${p.id}`;
            b.textContent = p.id === 'custom'
              ? '✏️ Tự nhập đề Ngữ văn'
              : p.title.replace(/\s*\([^)]*\)\s*$/, '');
            topicPills.appendChild(b);
          });
          return;
        }

        // Các môn trắc nghiệm (su, ly, sinh, hoa, all)
        const sBank = getSubjectBank(selectedSubject);
        const topics = Array.from(new Set(sBank.map(q => q.topic)));

        const allBtn = document.createElement('button');
        allBtn.type = 'button';
        allBtn.className = 'pill-btn' + (selectedTopic === 'all' ? ' active' : '');
        allBtn.dataset.topic = 'all';
        allBtn.textContent = `Tất cả (${sBank.length})`;
        topicPills.appendChild(allBtn);

        topics.forEach(t => {
          const cnt = sBank.filter(q => q.topic === t).length;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'pill-btn' + (selectedTopic === t ? ' active' : '');
          b.dataset.topic = t;
          b.textContent = `${t} (${cnt})`;
          topicPills.appendChild(b);
        });

        // Lịch sử & Địa lí: gộp thêm phạm vi Đúng / Sai của đúng môn đang chọn
        if ((selectedSubject === 'su' || selectedSubject === 'dia') && typeof TRUE_FALSE_BANK !== 'undefined' && Array.isArray(TRUE_FALSE_BANK)) {
          const tfPool = TRUE_FALSE_BANK.filter(x => x.subject === selectedSubject);
          if (tfPool.length) {
            const allTfBtn = document.createElement('button');
            allTfBtn.type = 'button';
            allTfBtn.className = 'pill-btn' + (selectedTopic === 'tf:all' ? ' active' : '');
            allTfBtn.dataset.topic = 'tf:all';
            allTfBtn.textContent = `✅ Đ/S: Tất cả (${tfPool.length})`;
            topicPills.appendChild(allTfBtn);

            const tfTopics = Array.from(new Set(tfPool.map(x => x.topic)));
            tfTopics.forEach(t => {
              const cnt = tfPool.filter(x => x.topic === t).length;
              const b = document.createElement('button');
              b.type = 'button';
              b.className = 'pill-btn' + (selectedTopic === `tf:${t}` ? ' active' : '');
              b.dataset.topic = `tf:${t}`;
              b.textContent = `✅ Đ/S ${t} (${cnt})`;
              topicPills.appendChild(b);
            });
          }
        }

        // Hóa học: gộp thêm đề Tự luận Hóa học (Câu 29–31)
        if (selectedSubject === 'hoa' && typeof ESSAY_PROMPTS !== 'undefined' && Array.isArray(ESSAY_PROMPTS.hoa)) {
          ESSAY_PROMPTS.hoa.forEach(p => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pill-btn' + (selectedTopic === `essay:${p.id}` ? ' active' : '');
            b.dataset.topic = `essay:${p.id}`;
            b.textContent = '✍️ Tự luận Hóa (Câu 29–31)';
            topicPills.appendChild(b);
          });
        }

        const bmCount = bookmarkedIds.size;
        const bmBtn = document.createElement('button');
        bmBtn.type = 'button';
        bmBtn.id = 'bookmarkTopicPill';
        bmBtn.className = 'pill-btn' + (bmCount === 0 ? ' hidden' : '') + (selectedTopic === 'bookmarked' ? ' active' : '');
        bmBtn.dataset.topic = 'bookmarked';
        bmBtn.textContent = `★ Đã lưu (${bmCount})`;
        topicPills.appendChild(bmBtn);
      }

      if ($('subjectPills')) {
        $('subjectPills').addEventListener('click', e => {
          const btn = e.target.closest('.subject-btn');
          if (!btn) return;
          const pick = btn.dataset.subject || 'su';
          selectedSubject = pick;
          selectedTopic = 'all';
          Array.from($('subjectPills').querySelectorAll('.subject-btn')).forEach(b => b.classList.toggle('active', b === btn));
          rebuildTopicPills();
          updateMetaDisplay();
        });
      }

      // Leaderboard subject filter pills
      function rebuildLbTopicPills() {
        const sBank = getSubjectBank(window.__lbSubjectFilter);
        const topics = Array.from(new Set(sBank.map(q => q.topic)));
        lbFilterPills.innerHTML = '';
        const allBtn = document.createElement('button');
        allBtn.type = 'button';
        allBtn.className = 'pill-btn' + (lbFilterTopic === 'all' ? ' active' : '');
        allBtn.dataset.lbTopic = 'all';
        allBtn.textContent = `Tất cả (${sBank.length})`;
        lbFilterPills.appendChild(allBtn);
        topics.forEach(t => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'pill-btn' + (lbFilterTopic === t ? ' active' : '');
          b.dataset.lbTopic = t;
          b.textContent = t;
          lbFilterPills.appendChild(b);
        });
      }

      if ($('lbSubjectPills')) {
        $('lbSubjectPills').addEventListener('click', e => {
          const btn = e.target.closest('.pill-btn');
          if (!btn) return;
          window.__lbSubjectFilter = btn.dataset.lbSubject || 'su';
          lbFilterTopic = 'all';
          Array.from($('lbSubjectPills').querySelectorAll('.pill-btn')).forEach(b => b.classList.toggle('active', b === btn));
          rebuildLbTopicPills();
          renderFullLeaderboard();
        });
      }

      // Sync MP topic select when subject changes
      function syncMpTopicSelect() {
        const subj = ($('mpSubjectSelect') && $('mpSubjectSelect').value) || 'su';
        const sBank = getSubjectBank(subj);
        const topics = Array.from(new Set(sBank.map(q => q.topic)));
        mpTopicSelect.innerHTML = `<option value="all">Tất cả (${sBank.length} câu)</option>`;
        topics.forEach(t => {
          const cnt = sBank.filter(q => q.topic === t).length;
          const opt = document.createElement('option');
          opt.value = t;
          opt.textContent = `${t} (${cnt} câu)`;
          mpTopicSelect.appendChild(opt);
        });
      }
      if ($('mpSubjectSelect')) {
        $('mpSubjectSelect').addEventListener('change', syncMpTopicSelect);
        syncMpTopicSelect();
      }

      // MP Random Match & VIP Room Browser
      async function fetchOpenPublicRooms() {
        const base = getFirebaseBase();
        if (!base) return [];
        try {
          const res = await fetch(`${base}/rooms.json`, { cache: 'no-store' });
          if (!res.ok) return [];
          const data = await res.json();
          if (!data || typeof data !== 'object') return [];
          const now = Date.now();
          return Object.values(data).filter(r =>
            r && r.code && r.status === 'waiting' && (r.visibility || 'public') === 'public' &&
            (now - (r.createdAt || 0) < 2 * 3600 * 1000)
          ).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        } catch (_) {
          return [];
        }
      }

      async function renderVipRoomBrowser() {
        const box = $('mpRoomsListContainer');
        if (!box) return;
        if (!isUserVip()) {
          box.innerHTML = '🔒 Chỉ thành viên <strong>VIP</strong> hoặc <strong>Admin</strong> mới có thể xem tất cả phòng đang mở và chọn phòng tuỳ ý.';
          return;
        }
        box.innerHTML = 'Đang tải danh sách phòng công khai...';
        const rooms = await fetchOpenPublicRooms();
        if (rooms.length === 0) {
          box.innerHTML = 'Hiện chưa có phòng công khai nào đang chờ. Bạn có thể tạo phòng mới!';
          return;
        }
        box.innerHTML = '';
        rooms.forEach(r => {
          const row = document.createElement('div');
          row.className = 'room-row';
          const pCount = r.players ? Object.keys(r.players).length : 0;
          const sInfo = SUBJECT_CONFIG[r.subject || 'su'] || SUBJECT_CONFIG.su;
          const info = document.createElement('div');
          info.innerHTML = `<strong>Phòng ${r.code}</strong> · ${sInfo.icon} ${sInfo.label} (${r.topic === 'all' ? 'Tất cả' : r.topic})<div class="toggle-sub">${pCount} người đang chờ</div>`;
          const joinBtn = document.createElement('button');
          joinBtn.type = 'button';
          joinBtn.className = 'btn-xs accent';
          joinBtn.textContent = 'Vào ngay';
          joinBtn.addEventListener('click', () => {
            mpJoinCodeInput.value = r.code;
            joinMpRoom();
          });
          row.appendChild(info);
          row.appendChild(joinBtn);
          box.appendChild(row);
        });
      }

      if ($('mpRefreshRoomsBtn')) $('mpRefreshRoomsBtn').addEventListener('click', renderVipRoomBrowser);
      if ($('mpRandomMatchBtn')) {
        $('mpRandomMatchBtn').addEventListener('click', async () => {
          const rawName = (mpNameInput.value || playerNameInput.value || '').trim();
          if (!rawName) {
            mpEntryMsg.textContent = 'Vui lòng nhập tên đấu sĩ trước khi kết nối ngẫu nhiên!';
            mpNameInput.focus();
            return;
          }
          mpEntryMsg.textContent = 'Đang tìm phòng công khai...';
          const rooms = await fetchOpenPublicRooms();
          if (rooms.length === 0) {
            mpEntryMsg.textContent = 'Chưa có phòng công khai nào — đang tự động tạo phòng mới cho bạn!';
            if ($('mpVisibilitySelect')) $('mpVisibilitySelect').value = 'public';
            createMpRoom();
            return;
          }
          const picked = rooms[Math.floor(Math.random() * rooms.length)];
          mpJoinCodeInput.value = picked.code;
          joinMpRoom();
        });
      }

      // Override openMpLobby hook to refresh VIP rooms list
      const _origOpenMpBtn = openMpBtn;
      openMpBtn.addEventListener('click', () => setTimeout(renderVipRoomBrowser, 120));
      startMpBtn.addEventListener('click', () => setTimeout(renderVipRoomBrowser, 120));

      // ===================== BUG REPORT (ANTI-SPAM + VIP PRIORITY) =====================
      function openBugModal() {
        $('bugMsg').textContent = '';
        $('bugVipPriorityNote').classList.toggle('hidden', !isUserVip());
        $('bugOverlay').classList.remove('hidden');
      }
      $('openBugBtn').addEventListener('click', openBugModal);
      $('closeBugBtn').addEventListener('click', () => $('bugOverlay').classList.add('hidden'));

      $('bugForm').addEventListener('submit', async e => {
        e.preventDefault();
        if ($('bugHoneypot').value) return; // bot trap
        const desc = ($('bugDesc').value || '').trim();
        const cat = $('bugCategory').value || 'Khác';
        const msgEl = $('bugMsg');
        msgEl.style.color = 'var(--danger)';

        if (desc.length < 10) {
          msgEl.textContent = 'Vui lòng mô tả lỗi tối thiểu 10 kí tự.';
          return;
        }
        const now = Date.now();
        let meta = { lastTs: 0, history: [], lastHash: '' };
        try { meta = JSON.parse(localStorage.getItem(STORAGE_KEY_BUG_META) || '{}') || meta; } catch (_) {}
        if (!Array.isArray(meta.history)) meta.history = [];
        meta.history = meta.history.filter(t => now - t < 3600 * 1000);

        if (now - (meta.lastTs || 0) < 60000) {
          const wait = Math.ceil((60000 - (now - meta.lastTs)) / 1000);
          msgEl.textContent = `Chống spam: vui lòng chờ ${wait} giây trước khi gửi báo lỗi tiếp.`;
          return;
        }
        if (meta.history.length >= 5) {
          msgEl.textContent = 'Chống spam: bạn đã gửi tối đa 5 báo lỗi trong 1 giờ.';
          return;
        }
        const hash = simpleHash(desc.toLowerCase());
        if (meta.lastHash === hash && now - (meta.lastTs || 0) < 10 * 60 * 1000) {
          msgEl.textContent = 'Nội dung này bạn vừa gửi rồi (chống spam trùng lặp).';
          return;
        }

        const report = {
          reporter: currentUser ? currentUser.displayName : (playerNameInput.value.trim() || 'Khách'),
          username: currentUser ? currentUser.username : '',
          isVip: isUserVip(),
          priority: isUserVip() ? 'VIP' : 'normal',
          category: cat,
          description: desc.slice(0, 500),
          status: 'open',
          createdAt: now
        };

        meta.lastTs = now;
        meta.lastHash = hash;
        meta.history.push(now);
        try { localStorage.setItem(STORAGE_KEY_BUG_META, JSON.stringify(meta)); } catch (_) {}

        try {
          const localBugs = JSON.parse(localStorage.getItem(STORAGE_KEY_LOCAL_BUGS) || '[]');
          localBugs.unshift(report);
          localStorage.setItem(STORAGE_KEY_LOCAL_BUGS, JSON.stringify(localBugs.slice(0, 50)));
        } catch (_) {}

        const base = getFirebaseBase();
        if (base) {
          await fetch(`${base}/bug_reports.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(report)
          }).catch(() => {});
        }

        msgEl.style.color = 'var(--accent)';
        msgEl.textContent = isUserVip()
          ? '✅ Đã gửi báo lỗi với mức ƯU TIÊN VIP!'
          : '✅ Đã gửi báo lỗi tới Admin. Cảm ơn bạn!';
        $('bugDesc').value = '';
      });

      // ===================== VIP MODAL, BUY, QUESTION BANK, VIP CHAT =====================
      function openVipModal() {
        $('vipActionMsg').textContent = '';
        applyVipUI();
        $('vipOverlay').classList.remove('hidden');
        if (currentUser) refreshTop3VipStatus();
      }
      $('openVipBtn').addEventListener('click', openVipModal);
      $('closeVipBtn').addEventListener('click', () => $('vipOverlay').classList.add('hidden'));

      if ($('vipToggleThemeBtn')) $('vipToggleThemeBtn').addEventListener('click', () => {
        if (!isUserVip()) {
          $('vipActionMsg').style.color = 'var(--danger)';
          $('vipActionMsg').textContent = 'Cần VIP để tắt theme Tết và đổi sang theme VIP!';
          return;
        }
        currentThemePref = currentThemePref === 'tet' ? 'vip' : 'tet';
        try { localStorage.setItem(STORAGE_KEY_THEME_PREF, currentThemePref); } catch (_) {}
        applyTheme();
        $('vipActionMsg').style.color = 'var(--accent)';
        $('vipActionMsg').textContent = currentThemePref === 'vip' ? 'Đã bật Theme VIP Dark Gold!' : 'Đã quay lại Theme Tết 2027!';
      });

      $('vipBuyBtn').addEventListener('click', async () => {
        const msg = $('vipActionMsg');
        if (!currentUser) {
          $('vipOverlay').classList.add('hidden');
          openAuthModal('login');
          return;
        }
        if (isPermanentVip()) {
          msg.textContent = 'Bạn đã sở hữu VIP Vĩnh viễn!';
          return;
        }
        const curCoins = readCoins();
        if (curCoins < VIP_PRICE) {
          msg.style.color = 'var(--danger)';
          msg.textContent = `Chưa đủ Xu! Bạn có ${curCoins.toLocaleString('vi-VN')} / 10.000 Xu. Hãy chơi Ai là Triệu Phú hoặc Bắn Zombie để kiếm thêm nhé!`;
          return;
        }
        await saveCoins(curCoins - VIP_PRICE);
        currentUser.vip = true;
        currentUser.vipType = 'permanent';
        try { localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(currentUser)); } catch (_) {}
        const base = getFirebaseBase();
        if (base && currentUser.username) {
          await fetch(`${base}/users/${encodeURIComponent(currentUser.username)}.json`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ vip: true, vipType: 'permanent', coins: gameCoins })
          }).catch(() => {});
        }
        applyVipUI();
        msg.style.color = 'var(--accent)';
        msg.textContent = '🎉 Chúc mừng! Bạn đã mở khoá Hội Viên VIP Vĩnh viễn!';
      });

      // Question Bank (VIP)
      function renderQBank() {
        const subj = $('qBankSubjectFilter').value || 'all';
        const qStr = ($('qBankSearch').value || '').trim().toLowerCase();
        let list = getSubjectBank(subj);
        if (qStr) list = list.filter(x => x.question.toLowerCase().includes(qStr) || x.options.some(o => o.toLowerCase().includes(qStr)));
        const box = $('qBankList');
        box.innerHTML = '';
        if (list.length === 0) {
          box.innerHTML = '<div class="empty-filter">Không tìm thấy câu hỏi phù hợp.</div>';
          return;
        }
        list.forEach((q, i) => {
          const item = document.createElement('div');
          item.className = 'qbank-item';
          const sMeta = SUBJECT_CONFIG[q.subject || 'su'] || SUBJECT_CONFIG.su;
          item.innerHTML = `<div class="toggle-sub" style="margin-bottom:3px;">${sMeta.icon} ${sMeta.label} · ${q.topic}</div>
            <div style="font-weight:600;">${i + 1}. ${q.question}</div>
            <div class="qbank-ans">✅ Đáp án đúng: ${KEYS[q.correct]}. ${q.options[q.correct]}</div>`;
          box.appendChild(item);
        });
      }
      if ($('openQBankBtn')) $('openQBankBtn').addEventListener('click', () => {
        if (!isUserVip()) {
          $('vipActionMsg').style.color = 'var(--danger)';
          $('vipActionMsg').textContent = 'Ngân hàng câu hỏi chỉ dành cho Hội viên VIP!';
          return;
        }
        renderQBank();
        $('qBankOverlay').classList.remove('hidden');
      });
      $('closeQBankBtn').addEventListener('click', () => $('qBankOverlay').classList.add('hidden'));
      $('qBankSubjectFilter').addEventListener('change', renderQBank);
      $('qBankSearch').addEventListener('input', renderQBank);

      // VIP Chat
      let vipChatPollId = null;

      function stopVipChatPoll() {
        if (vipChatPollId !== null) {
          clearInterval(vipChatPollId);
          vipChatPollId = null;
        }
      }

      function startVipChatPoll() {
        stopVipChatPoll();
        vipChatPollId = setInterval(() => {
          if (!$('vipChatOverlay').classList.contains('hidden')) {
            loadVipChat(true);
          } else {
            stopVipChatPoll();
          }
        }, 4000);
      }

      async function loadVipChat(silent) {
        const box = $('vipChatMessages');
        if (!silent) box.innerHTML = '<div class="toggle-sub">Đang tải tin nhắn...</div>';
        let msgs = [];
        const base = getFirebaseBase();
        if (base) {
          try {
            const res = await fetch(`${base}/vip_chat.json`, { cache: 'no-store' });
            if (res.ok) {
              const d = await res.json();
              if (d && typeof d === 'object') msgs = Object.values(d);
            }
          } catch (_) {}
        }
        if (msgs.length === 0) {
          try { msgs = JSON.parse(localStorage.getItem(STORAGE_KEY_LOCAL_VIP_CHAT) || '[]'); } catch (_) {}
        }
        msgs.sort((a, b) => (a.ts || 0) - (b.ts || 0));
        msgs = msgs.slice(-60);
        const wasNearBottom = (box.scrollHeight - box.scrollTop - box.clientHeight) < 80;
        box.innerHTML = '';
        if (msgs.length === 0) {
          box.innerHTML = '<div class="toggle-sub" style="text-align:center; padding:24px 0;">Chưa có tin nhắn nào. Hãy gửi lời chào năm mới! 🧧</div>';
          return;
        }
        const myName = currentUser ? (currentUser.displayName || '').trim() : '';
        msgs.forEach(m => {
          const isSelf = myName && m.sender === myName;
          const row = document.createElement('div');
          row.className = 'chat-row' + (isSelf ? ' is-self' : '') + (m.role === 'admin' ? ' is-admin' : '');

          const av = document.createElement('div');
          av.className = 'chat-avatar';
          av.textContent = (m.sender || 'V').trim().slice(0, 2).toUpperCase();

          const bubble = document.createElement('div');
          bubble.className = 'chat-bubble';
          const tStr = m.ts ? new Date(m.ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
          const meta = document.createElement('div');
          meta.className = 'chat-bubble-meta';
          const badge = document.createElement('span');
          badge.className = 'vip-badge';
          badge.textContent = m.role === 'admin' ? '👑 ADMIN' : '💎 VIP';
          const senderSpan = document.createElement('span');
          senderSpan.textContent = m.sender || 'VIP';
          meta.appendChild(badge);
          meta.appendChild(senderSpan);
          if (m.title) {
            const tc = document.createElement('span');
            tc.className = 'title-chip';
            tc.textContent = m.title;
            meta.appendChild(tc);
          }
          const timeSpan = document.createElement('span');
          timeSpan.className = 'chat-msg-time';
          timeSpan.textContent = tStr;
          meta.appendChild(timeSpan);

          const body = document.createElement('div');
          body.textContent = m.text || '';

          bubble.appendChild(meta);
          bubble.appendChild(body);
          row.appendChild(av);
          row.appendChild(bubble);
          box.appendChild(row);
        });
        if (!silent || wasNearBottom) box.scrollTop = box.scrollHeight;
      }

      if ($('openVipChatBtn')) $('openVipChatBtn').addEventListener('click', () => {
        if (!isUserVip()) {
          $('vipActionMsg').style.color = 'var(--danger)';
          $('vipActionMsg').textContent = 'Phòng trò chuyện VIP chỉ dành cho Hội viên VIP!';
          return;
        }
        $('vipChatMsg').textContent = '';
        $('vipChatOverlay').classList.remove('hidden');
        loadVipChat(false);
        startVipChatPoll();
      });
      $('closeVipChatBtn').addEventListener('click', () => {
        stopVipChatPoll();
        $('vipChatOverlay').classList.add('hidden');
      });
      $('vipChatRefreshBtn').addEventListener('click', () => loadVipChat(false));
      if ($('vipChatEmojiBar')) {
        $('vipChatEmojiBar').addEventListener('click', e => {
          const btn = e.target.closest('.chat-emoji-btn');
          if (!btn) return;
          const inp = $('vipChatInput');
          inp.value = (inp.value + btn.dataset.em).slice(0, 220);
          inp.focus();
          if ($('vipChatCharCount')) $('vipChatCharCount').textContent = `${inp.value.length}/220`;
        });
      }
      if ($('vipChatInput')) {
        $('vipChatInput').addEventListener('input', e => {
          if ($('vipChatCharCount')) $('vipChatCharCount').textContent = `${e.target.value.length}/220`;
        });
      }
      $('vipChatForm').addEventListener('submit', async e => {
        e.preventDefault();
        if (!isUserVip()) return;
        const txt = ($('vipChatInput').value || '').trim();
        if (!txt) return;
        const now = Date.now();
        if (now - lastVipChatTs < 2500) {
          $('vipChatMsg').textContent = 'Chậm lại một chút (anti-spam 2,5s)!';
          return;
        }
        lastVipChatTs = now;
        $('vipChatMsg').textContent = '';
        const payload = {
          sender: currentUser ? currentUser.displayName : 'VIP',
          role: currentUser && currentUser.role === 'admin' ? 'admin' : 'vip',
          title: typeof getEquippedTitle === 'function' ? getEquippedTitle() : '',
          text: txt.slice(0, 220),
          ts: now
        };
        $('vipChatInput').value = '';
        if ($('vipChatCharCount')) $('vipChatCharCount').textContent = '0/220';
        try {
          const arr = JSON.parse(localStorage.getItem(STORAGE_KEY_LOCAL_VIP_CHAT) || '[]');
          arr.push(payload);
          localStorage.setItem(STORAGE_KEY_LOCAL_VIP_CHAT, JSON.stringify(arr.slice(-60)));
        } catch (_) {}
        const base = getFirebaseBase();
        if (base) {
          await fetch(`${base}/vip_chat.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }).catch(() => {});
        }
        loadVipChat(false);
      });

      // Real Firebase Google Sign-In (requires http://localhost or https://)
      const FIREBASE_CONFIG = {
        apiKey: "AIzaSyAiaEW6aWH-5_avQHOaMDZMDKNyfEFc82k",
        authDomain: "leaderboard-28aea.firebaseapp.com",
        databaseURL: "https://leaderboard-28aea-default-rtdb.asia-southeast1.firebasedatabase.app",
        projectId: "leaderboard-28aea",
        storageBucket: "leaderboard-28aea.firebasestorage.app",
        messagingSenderId: "303173078999",
        appId: "1:303173078999:web:d5da2f8932548e1fe04592",
        measurementId: "G-D1S1BDKMK3"
      };

      let fbAuth = null;
      try {
        if (typeof firebase !== 'undefined' && firebase.initializeApp) {
          if (!firebase.apps || firebase.apps.length === 0) {
            firebase.initializeApp(FIREBASE_CONFIG);
          }
          fbAuth = firebase.auth();
        }
      } catch (_) { fbAuth = null; }

      if ($('authGoogleBtn')) {
        $('authGoogleBtn').addEventListener('click', async () => {
          const note = $('authGoogleNote');
          note.style.display = 'block';
          note.style.color = 'var(--warn)';

          if (location.protocol === 'file:') {
            note.innerHTML = 'ℹ️ Trình duyệt không cho phép Google OAuth trên <code>file://</code>. Hãy mở trang qua <strong>Live Server</strong> (<code>http://localhost</code>) hoặc host lên <strong>GitHub Pages / Vercel / Firebase Hosting</strong> nhé!';
            return;
          }
          if (!fbAuth) {
            note.style.color = 'var(--danger)';
            note.textContent = 'Không tải được Firebase Auth SDK. Hãy kiểm tra kết nối mạng và thử lại.';
            return;
          }

          $('authGoogleBtn').disabled = true;
          note.textContent = 'Đang mở cửa sổ đăng nhập Google...';

          try {
            const provider = new firebase.auth.GoogleAuthProvider();
            provider.setCustomParameters({ prompt: 'select_account' });
            const cred = await fbAuth.signInWithPopup(provider);
            const gUser = cred.user;
            if (!gUser) throw new Error('Không lấy được thông tin Google.');

            const uname = 'g_' + String(gUser.uid || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 18).toLowerCase();
            const dname = String(gUser.displayName || gUser.email || 'Google User').trim().slice(0, 28);
            const base = getFirebaseBase();
            const localUsers = readLocalUsers();

            let userData = null;
            if (base) {
              try {
                const res = await fetch(`${base}/users/${encodeURIComponent(uname)}.json`, { cache: 'no-store' });
                if (res.ok) userData = await res.json();
              } catch (_) {}
            }
            if (!userData) userData = localUsers[uname] || null;

            if (!userData) {
              const _gAdmDev = await isAdminDevice();
              if (!_gAdmDev && (await hasDeviceRegisteredAccount())) {
                note.style.color = 'var(--danger)';
                note.textContent = 'Mỗi thiết bị chỉ được tạo tối đa 1 tài khoản!';
                try { if (fbAuth) fbAuth.signOut().catch(() => {}); } catch (_) {}
                return;
              }
              const _gFp = currentDeviceFp || computeDeviceFingerprint();
              if (!_gAdmDev && typeof recordDeviceRegistration === 'function') {
                await recordDeviceRegistration(uname);
              }
              userData = {
                username: uname,
                displayName: dname,
                email: gUser.email || '',
                provider: 'google',
                role: 'user',
                vip: false,
                vipType: '',
                lastFp: _gFp,
                coins: 0,
                createdAt: Date.now()
              };
              localUsers[uname] = userData;
              writeLocalUsers(localUsers);
              if (base) {
                await fetch(`${base}/users/${encodeURIComponent(uname)}.json`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(userData)
                }).catch(() => {});
              }
            }

            currentUser = {
              username: uname,
              displayName: String(userData.displayName || dname).slice(0, 28),
              email: userData.email || gUser.email || '',
              provider: 'google',
              role: userData.role === 'admin' ? 'admin' : 'user',
              vip: userData.vip === true,
              vipType: userData.vipType || '',
              coins: Number(userData.coins) || 0
            };
            try { localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(currentUser)); } catch (_) {}
            updateAuthUI();
            if (typeof applyVipUI === 'function') applyVipUI();
            if (typeof refreshTop3VipStatus === 'function') refreshTop3VipStatus();
            note.style.display = 'none';
            closeAuthModal();
          } catch (err) {
            note.style.color = 'var(--danger)';
            const code = err && err.code ? err.code : '';
            if (code === 'auth/popup-closed-by-user') {
              note.textContent = 'Bạn đã đóng cửa sổ đăng nhập Google.';
            } else if (code === 'auth/unauthorized-domain') {
              note.textContent = 'Domain hiện tại chưa được thêm vào Firebase Authentication → Settings → Authorized domains.';
            } else if (code === 'auth/operation-not-allowed') {
              note.textContent = 'Bạn chưa bật Google Provider trong Firebase Console → Authentication → Sign-in method.';
            } else {
              note.textContent = 'Không thể đăng nhập Google: ' + (err && err.message ? err.message : 'Lỗi không xác định.');
            }
          } finally {
            $('authGoogleBtn').disabled = false;
          }
        });
      }

      // ===================== ADMIN PANEL: BUG REPORTS + GRANT VIP / ADMIN =====================
      const _origSetAdminTab = setAdminTab;
      setAdminTab = function (tab) {
        _origSetAdminTab(tab);
        if ($('adminTabBugs')) $('adminTabBugs').classList.toggle('hidden', tab !== 'bugs');
        if ($('adminTabConsole')) $('adminTabConsole').classList.toggle('hidden', tab !== 'console');
        if ($('adminTabTraffic')) $('adminTabTraffic').classList.toggle('hidden', tab !== 'traffic');
        if (tab === 'traffic' && typeof loadTrafficMonitor === 'function') loadTrafficMonitor();
      };

      const _origLoadAdminData = loadAdminData;
      loadAdminData = async function () {
        await _origLoadAdminData();
        if (!currentUser || currentUser.role !== 'admin') return;
        const base = getFirebaseBase();

        // Load & render Bug Reports (VIP priority first!)
        const bugsListEl = $('adminBugsList');
        if (bugsListEl) {
          let bugItems = [];
          if (base) {
            try {
              const r = await fetch(`${base}/bug_reports.json`, { cache: 'no-store' });
              if (r.ok) {
                const data = await r.json();
                if (data && typeof data === 'object') {
                  bugItems = Object.entries(data).map(([k, v]) => ({ key: k, ...v }));
                }
              }
            } catch (_) {}
          }
          if (bugItems.length === 0) {
            try { bugItems = JSON.parse(localStorage.getItem(STORAGE_KEY_LOCAL_BUGS) || '[]').map((v, i) => ({ key: 'local_' + i, ...v })); } catch (_) {}
          }
          bugItems.sort((a, b) => {
            if ((a.priority === 'VIP') !== (b.priority === 'VIP')) return a.priority === 'VIP' ? -1 : 1;
            return (b.createdAt || 0) - (a.createdAt || 0);
          });
          bugsListEl.innerHTML = '';
          if (bugItems.length === 0) {
            bugsListEl.innerHTML = '<div class="empty-filter" style="padding:12px;">Chưa có báo lỗi nào.</div>';
          } else {
            bugItems.forEach(item => {
              const row = document.createElement('div');
              row.className = 'admin-row' + (item.priority === 'VIP' ? ' priority-vip' : '');
              const info = document.createElement('div');
              info.className = 'admin-row-info';
              info.innerHTML = `<div class="admin-row-title">${item.priority === 'VIP' ? '<span class="vip-badge">👑 ƯU TIÊN VIP</span> ' : ''}${item.category || 'Báo lỗi'}</div>
                <div class="admin-row-sub" style="white-space:pre-wrap; margin:3px 0;"></div>
                <div class="admin-row-sub">Người gửi: ${item.reporter || 'Khách'} · ${item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : ''} · <strong>${item.status === 'resolved' ? 'Đã xử lý' : 'Mới'}</strong></div>`;
              info.querySelectorAll('.admin-row-sub')[0].textContent = item.description || '';

              const actions = document.createElement('div');
              actions.style.cssText = 'display:flex; gap:4px; flex-wrap:wrap;';
              const resolveBtn = document.createElement('button');
              resolveBtn.type = 'button';
              resolveBtn.className = 'btn-xs accent';
              resolveBtn.textContent = item.status === 'resolved' ? 'Đã xong' : 'Xử lý xong';
              resolveBtn.disabled = item.status === 'resolved';
              resolveBtn.addEventListener('click', async () => {
                if (base && !String(item.key).startsWith('local_')) {
                  await fetch(`${base}/bug_reports/${encodeURIComponent(item.key)}/status.json`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify('resolved')
                  }).catch(() => {});
                }
                loadAdminData();
              });
              const delBtn = document.createElement('button');
              delBtn.type = 'button';
              delBtn.className = 'btn-xs danger';
              delBtn.textContent = 'Xóa';
              delBtn.addEventListener('click', async () => {
                if (base && !String(item.key).startsWith('local_')) {
                  await fetch(`${base}/bug_reports/${encodeURIComponent(item.key)}.json`, { method: 'DELETE' }).catch(() => {});
                }
                loadAdminData();
              });
              actions.appendChild(resolveBtn);
              actions.appendChild(delBtn);
              row.appendChild(info);
              row.appendChild(actions);
              bugsListEl.appendChild(row);
            });
          }
        }

        // Enhance Users list with Grant/Revoke Admin & VIP + Add Coins
        const usersListEl = $('adminUsersList');
        if (usersListEl) {
          let usersObj = {};
          if (base) {
            try {
              const r = await fetch(`${base}/users.json`, { cache: 'no-store' });
              if (r.ok) usersObj = (await r.json()) || {};
            } catch (_) {}
          }
          const localU = readLocalUsers();
          usersObj = { ...localU, ...usersObj };
          const entries = Object.entries(usersObj);
          if (entries.length > 0) {
            usersListEl.innerHTML = '';
            entries.forEach(([uname, u]) => {
              const row = document.createElement('div');
              row.className = 'admin-row';
              const isAdm = u.role === 'admin';
              const isVp = u.vip === true;
              const info = document.createElement('div');
              info.className = 'admin-row-info';
              info.innerHTML = `<div class="admin-row-title">${u.displayName || uname} (@${uname}) ${isAdm ? '<span class="vip-badge">ADMIN</span>' : ''} ${isVp ? '<span class="vip-badge">VIP</span>' : ''}</div>
                <div class="admin-row-sub">Xu: ${(Number(u.coins) || 0).toLocaleString('vi-VN')} · Quyền: ${u.role || 'user'}</div>`;

              const btns = document.createElement('div');
              btns.style.cssText = 'display:flex; gap:4px; flex-wrap:wrap;';

              const vipBtn = document.createElement('button');
              vipBtn.type = 'button';
              vipBtn.className = 'btn-xs warn';
              vipBtn.textContent = isVp ? 'Thu hồi VIP' : '👑 Cấp VIP';
              vipBtn.addEventListener('click', async () => {
                const next = !isVp;
                if (base) await fetch(`${base}/users/${encodeURIComponent(uname)}/vip.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) }).catch(() => {});
                const lu = readLocalUsers(); if (lu[uname]) { lu[uname].vip = next; writeLocalUsers(lu); }
                if (currentUser && currentUser.username === uname) { currentUser.vip = next; applyVipUI(); }
                loadAdminData();
              });

              const admBtn = document.createElement('button');
              admBtn.type = 'button';
              admBtn.className = 'btn-xs accent';
              admBtn.textContent = isAdm ? 'Bỏ Admin' : '🛡️ Cấp Admin';
              admBtn.addEventListener('click', async () => {
                const nextRole = isAdm ? 'user' : 'admin';
                if (base) await fetch(`${base}/users/${encodeURIComponent(uname)}/role.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(nextRole) }).catch(() => {});
                const lu = readLocalUsers(); if (lu[uname]) { lu[uname].role = nextRole; writeLocalUsers(lu); }
                loadAdminData();
              });

              const delBtn = document.createElement('button');
              delBtn.type = 'button';
              delBtn.className = 'btn-xs danger';
              delBtn.textContent = 'Xóa';
              delBtn.addEventListener('click', async () => {
                if (base) await fetch(`${base}/users/${encodeURIComponent(uname)}.json`, { method: 'DELETE' }).catch(() => {});
                const lu = readLocalUsers(); delete lu[uname]; writeLocalUsers(lu);
                loadAdminData();
              });

              const xuWrap = document.createElement('div');
              xuWrap.className = 'admin-xu-controls';
              const xuInput = document.createElement('input');
              xuInput.type = 'number';
              xuInput.min = '0';
              xuInput.step = '100';
              xuInput.value = String(Number(u.coins) || 0);
              xuInput.className = 'text-input';
              xuInput.style.cssText = 'width:92px; padding:4px 8px; font-size:0.78rem;';
              const setXuBtn = document.createElement('button');
              setXuBtn.type = 'button';
              setXuBtn.className = 'btn-xs warn';
              setXuBtn.textContent = 'Set Xu';
              setXuBtn.addEventListener('click', async () => {
                const val = Math.max(0, Math.floor(Number(xuInput.value) || 0));
                if (base) {
                  await fetch(`${base}/users/${encodeURIComponent(uname)}/coins.json`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(val)
                  }).catch(() => {});
                }
                const lu = readLocalUsers();
                if (!lu[uname]) lu[uname] = { ...u };
                lu[uname].coins = val;
                writeLocalUsers(lu);
                if (currentUser && currentUser.username === uname) {
                  await saveCoins(val);
                }
                loadAdminData();
              });
              const plus5kBtn = document.createElement('button');
              plus5kBtn.type = 'button';
              plus5kBtn.className = 'btn-xs';
              plus5kBtn.textContent = '+5000';
              plus5kBtn.addEventListener('click', async () => {
                xuInput.value = String((Number(u.coins) || 0) + 5000);
                setXuBtn.click();
              });
              xuWrap.appendChild(xuInput);
              xuWrap.appendChild(setXuBtn);
              xuWrap.appendChild(plus5kBtn);
              info.appendChild(xuWrap);

              btns.appendChild(vipBtn);
              btns.appendChild(admBtn);
              btns.appendChild(delBtn);
              row.appendChild(info);
              row.appendChild(btns);
              usersListEl.appendChild(row);
            });
          }
        }
      };

// ===== minigames.js =====
      // ===================== MINIGAMES: MILLIONAIRE (COINS), ZOMBIE SHOOTER, VIP LÌ XÌ, VIP WHEEL =====================
      let zombieRafId = null;
      const zombieGameScreen = $('zombieGameScreen');
      const lixiGameScreen = $('lixiGameScreen');
      const wheelGameScreen = $('wheelGameScreen');

      stopAllMiniGames = function () {
        if (zombieRafId !== null) { cancelAnimationFrame(zombieRafId); zombieRafId = null; }
      };

      showScreen = (function (prevShow) {
        return function (name) {
          prevShow(name);
          const allScreens = [
            ['start', startScreen], ['quiz', quizScreen], ['flashcard', flashcardScreen],
            ['summary', summaryScreen], ['leaderboard', leaderboardScreen],
            ['mp-lobby', mpLobbyScreen], ['mp-play', mpPlayScreen], ['mp-result', mpResultScreen],
            ['admin', adminScreen], ['games-hub', gamesHubScreen], ['game-mil', milGameScreen],
            ['game-zombie', zombieGameScreen], ['game-lixi', lixiGameScreen], ['game-wheel', wheelGameScreen], ['game-flash', $('flashGameScreen')], ['game-tf', $('tfGameScreen')], ['game-slots', $('slotsGameScreen')], ['tf-study', $('tfStudyScreen')], ['essay', $('essayScreen')], ['game-td', $('tdGameScreen')],
            ['game-memory', $('memoryGameScreen')], ['game-scramble', $('scrambleGameScreen')], ['game-boss', $('bossGameScreen')], ['game-catch', $('catchGameScreen')]
          ];
          allScreens.forEach(([k, el]) => {
            if (el) el.classList.toggle('hidden', name !== k);
          });
          window.scrollTo({ top: 0, behavior: 'instant' });
          const _bus = $('backUnderSettingsRow'); if (_bus) _bus.classList.toggle('hidden', name === 'start');
          if (homeBtn) homeBtn.classList.add('hidden');
          if (name.startsWith('game') || name === 'games-hub') {
            kbdHint.classList.add('hidden');
            openGamesBtn.classList.add('hidden');
            openMpBtn.classList.add('hidden');
            openLeaderboardBtn.classList.toggle('hidden', name !== 'games-hub');
            homeBtn.classList.add('hidden');
          } else {
            stopAllMiniGames();
            openGamesBtn.classList.toggle('hidden', name === 'quiz' || name === 'mp-play' || name === 'admin');
          }
          updateCoinsUI();
        };
      })(_prevShowScreenV13);

      function getGameBank() {
        const subj = ($('gameSubjectSelect') && $('gameSubjectSelect').value) || 'all';
        return getSubjectBank(subj);
      }

      // --- 1. AI LÀ TRIỆU PHÚ (KIẾM XU MUA VIP) ---
      let milStep = 0, milQueue = [], milCurrentQ = null, milLocked = false, milFiftyUsed = false, milSkipUsed = false, milEarned = 0;

      function renderMilQuestion() {
        if (milStep >= 12) {
          addCoins(milEarned, 'mil');
          showModal('TRIỆU PHÚ ĐẠI THẮNG! 👑', `Xuất sắc vượt qua 12 câu và mang về +${milEarned.toLocaleString('vi-VN')} Xu game!`, '💰', 'Chơi lại', 'info', startMilGame);
          return;
        }
        if (milQueue.length === 0) milQueue = shuffleArray(getGameBank().slice());
        milCurrentQ = milQueue.pop();
        milLocked = false;
        milStepBadge.textContent = `Câu ${milStep + 1} / 12`;
        milPrizeBadge.textContent = `+${MIL_COIN_REWARDS[milStep].toLocaleString('vi-VN')} Xu`;
        if ($('milBankBadge')) $('milBankBadge').innerHTML = `<span class="xu-ic"></span> Đã tích: ${milEarned.toLocaleString('vi-VN')} Xu`;
        if ($('milCashoutBtn')) $('milCashoutBtn').classList.toggle('hidden', milEarned <= 0);
        milQuestionText.textContent = milCurrentQ.question;
        milFeedback.textContent = 'Trả lời đúng để cộng Xu game (10.000 Xu = VIP Vĩnh viễn)!';
        milFeedback.className = 'feedback-text';
        milOptionsList.innerHTML = '';

        milCurrentQ.options.forEach((opt, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'option-btn';
          btn.innerHTML = `<span class="option-key">${KEYS[idx]}</span><span class="option-label"></span>`;
          btn.querySelector('.option-label').textContent = opt;
          btn.addEventListener('click', () => {
            if (milLocked) return;
            milLocked = true;
            const ok = idx === milCurrentQ.correct;
            Array.from(milOptionsList.children).forEach((b, i) => {
              b.disabled = true;
              if (i === milCurrentQ.correct) b.classList.add('correct');
              else if (i === idx) b.classList.add('wrong');
              else b.classList.add('dimmed');
            });
            if (ok) {
              milEarned += MIL_COIN_REWARDS[milStep];
              milFeedback.textContent = `Chính xác! +${MIL_COIN_REWARDS[milStep]} Xu (Tổng lượt: ${milEarned.toLocaleString('vi-VN')} Xu)`;
              milFeedback.className = 'feedback-text ok';
              playTone(720, 0.16, 'sine', 0.08);
              milStep += 1;
              setTimeout(renderMilQuestion, 850);
            } else {
              const safeKeep = Math.floor(milEarned * 0.35);
              if (safeKeep > 0) addCoins(safeKeep, 'mil');
              playTone(210, 0.25, 'sawtooth', 0.08);
              setTimeout(() => {
                showModal('Dừng cuộc chơi!', `Đáp án đúng là ${KEYS[milCurrentQ.correct]}. Bạn vẫn giữ được 35% số Xu: +${safeKeep.toLocaleString('vi-VN')} Xu.`, '💸', 'Chơi lại', 'danger', startMilGame);
              }, 550);
            }
          });
          milOptionsList.appendChild(btn);
        });
      }

      function startMilGame() {
        milStep = 0; milEarned = 0; milFiftyUsed = false; milSkipUsed = false;
        milFiftyBtn.disabled = false;
        milSkipBtn.disabled = false;
        milQueue = shuffleArray(getGameBank().slice());
        showScreen('game-mil');
        renderMilQuestion();
      }

      if ($('milCashoutBtn')) {
        $('milCashoutBtn').addEventListener('click', () => {
          if (milEarned <= 0) return;
          const keep = milEarned;
          milEarned = 0;
          addCoins(keep, 'mil');
          showModal('Đã chốt thưởng! 💰', `Bạn nhận trọn +${keep.toLocaleString('vi-VN')} Xu game vào ví!`, '🎉', 'Quay lại Mini-Game', 'info', openGamesHub);
        });
      }

      milFiftyBtn.addEventListener('click', () => {
        if (milFiftyUsed || milLocked || !milCurrentQ) return;
        milFiftyUsed = true;
        milFiftyBtn.disabled = true;
        const wrongs = shuffleArray([0, 1, 2, 3].filter(i => i !== milCurrentQ.correct)).slice(0, 2);
        const btns = Array.from(milOptionsList.children);
        wrongs.forEach(i => { if (btns[i]) btns[i].classList.add('eliminated'); });
      });

      milSkipBtn.addEventListener('click', () => {
        if (milSkipUsed || milLocked) return;
        milSkipUsed = true;
        milSkipBtn.disabled = true;
        renderMilQuestion();
      });

      $('btnLaunchMillionaire').addEventListener('click', startMilGame);
      milQuitBtn.addEventListener('click', openGamesHub);

      // --- 2. REWORKED BẮN ZOMBIE PHÁO TẾT ---
      const zCanvas = $('zombieCanvas');
      const zCtx = zCanvas ? zCanvas.getContext('2d') : null;
      let zScore = 0, zHp = 3, zWave = 1, zCombo = 0, zQueue = [], zCurrentQ = null;
      let zEntities = [], zBeams = [], zParticles = [], zFloatTexts = [], zStars = [];
      let zLocked = false, zLastNow = 0, zCannonAngle = 0;

      for (let i = 0; i < 28; i++) {
        zStars.push({ x: Math.random() * 720, y: Math.random() * 320, r: 0.7 + Math.random() * 1.4, p: Math.random() * 6.28 });
      }

      function triggerZombieShake() {
        const w = $('zombieArenaWrap');
        if (!w) return;
        w.classList.remove('shake');
        void w.offsetWidth;
        w.classList.add('shake');
      }

      function updateZombieHud() {
        if ($('zombieWavePill')) $('zombieWavePill').textContent = `Wave ${zWave}`;
        if ($('zombieScorePill')) $('zombieScorePill').textContent = `Điểm: ${zScore}`;
        if ($('zombieComboPill')) $('zombieComboPill').textContent = zCombo >= 3 ? `🔥 Combo x${zCombo}` : `Combo x${zCombo}`;
        if ($('zombieComboFill')) $('zombieComboFill').style.width = `${Math.min(100, (zCombo % 3) * 33.4 + (zCombo >= 3 ? 100 : 0))}%`;
        if ($('zombieHpPill')) $('zombieHpPill').textContent = '❤️'.repeat(Math.max(0, zHp)) + '🖤'.repeat(Math.max(0, 3 - zHp));
      }

      function spawnZombieWave() {
        if (zHp <= 0) {
          stopAllMiniGames();
          const reward = Math.min(180, zScore * 8);
          if (reward > 0) addCoins(reward, 'zombie');
          showModal('Rào chắn sụp đổ! 🧟', `Bạn hạ gục ${zScore} Zombie (Wave ${zWave}) và nhận +${reward.toLocaleString('vi-VN')} Xu game!`, '💥', 'Chơi lại', 'danger', startZombieGame);
          return;
        }
        if (zQueue.length === 0) zQueue = shuffleArray(getGameBank().slice());
        zCurrentQ = zQueue.pop();
        zLocked = false;
        zWave = 1 + Math.floor(zScore / 4);
        updateZombieHud();
        $('zombieQuestionText').textContent = zCurrentQ.question;

        const baseSpeed = 22 + Math.min(34, zWave * 4);
        const zEmojis = ['🧟', '🧟‍♂️', '🧟‍♀️', '👻'];
        zEntities = [0, 1, 2, 3].map(i => ({
          idx: i,
          key: KEYS[i],
          emoji: zEmojis[(i + zWave) % zEmojis.length],
          x: zCanvas.width - 52 + Math.random() * 42,
          y: 44 + i * 76,
          speed: baseSpeed + Math.random() * 7,
          hp: 1,
          alive: true,
          wobble: Math.random() * 6.28
        }));

        const optsRow = $('zombieOptionsRow');
        optsRow.innerHTML = '';
        zCurrentQ.options.forEach((opt, i) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'option-btn';
          btn.style.padding = '8px 10px';
          btn.style.fontSize = '0.82rem';
          btn.innerHTML = `<span class="option-key">${KEYS[i]}</span><span class="option-label"></span>`;
          btn.querySelector('.option-label').textContent = opt;
          btn.addEventListener('click', () => shootZombie(i));
          optsRow.appendChild(btn);
        });
      }

      function addBurst(x, y, color, count = 20) {
        for (let p = 0; p < count; p++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 40 + Math.random() * 190;
          zParticles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 0.48 + Math.random() * 0.25, color, r: 2 + Math.random() * 3 });
        }
      }

      function shootZombie(idx) {
        if (zLocked || !zCurrentQ) return;
        const target = zEntities[idx];
        if (!target || !target.alive) return;
        zLocked = true;

        const turretX = 48, turretY = zCanvas.height / 2;
        zCannonAngle = Math.atan2(target.y - turretY, target.x - turretX);
        const ok = idx === zCurrentQ.correct;
        const isSuper = ok && zCombo >= 2;

        // Instant glowing laser/firecracker beam
        zBeams.push({
          x1: turretX, y1: turretY, x2: target.x, y2: target.y,
          color: isSuper ? '#FF5722' : (ok ? '#FFD54F' : '#EF5350'),
          life: 0.26, width: isSuper ? 10 : 5
        });

        // Briefly flash option buttons then immediately continue
        const btns = Array.from($('zombieOptionsRow').children);
        btns.forEach((b, i) => {
          b.disabled = true;
          if (i === zCurrentQ.correct) b.classList.add('correct');
          else if (i === idx) b.classList.add('wrong');
          else b.classList.add('dimmed');
        });

        if (ok) {
          zCombo += 1;
          zScore += isSuper ? 2 : 1;
          target.alive = false;
          addBurst(target.x, target.y, isSuper ? '#FF7043' : '#FFD54F', isSuper ? 34 : 20);
          zFloatTexts.push({ x: target.x, y: target.y - 12, text: isSuper ? '🎆 PHÁO HOA +2!' : '💥 CRIT +1!', color: isSuper ? '#FFAB40' : '#FFE066', life: 0.9 });
          if (isSuper) {
            triggerZombieShake();
            zEntities.forEach(other => {
              if (other.alive) {
                other.alive = false;
                addBurst(other.x, other.y, '#FFD54F', 12);
              }
            });
          }
          $('zombieFeedback').textContent = isSuper ? `🎆 Combo x${zCombo}! PHÁO HOA LAN quét sạch sân!` : `✅ Trúng đích Zombie ${KEYS[idx]}! (+1 điểm)`;
          $('zombieFeedback').className = 'feedback-text ok';
          playTone(isSuper ? 920 : 720, 0.14, 'square', 0.05);
        } else {
          zCombo = 0;
          zHp -= 1;
          triggerZombieShake();
          addBurst(target.x, target.y, '#EF5350', 14);
          zFloatTexts.push({ x: target.x, y: target.y - 12, text: '❌ MISS!', color: '#FF8A80', life: 0.9 });
          $('zombieFeedback').textContent = `😵 Bắn nhầm! Đáp án đúng là ${KEYS[zCurrentQ.correct]} (-1 máu)`;
          $('zombieFeedback').className = 'feedback-text bad';
          playTone(190, 0.22, 'sawtooth', 0.07);
        }
        updateZombieHud();
        setTimeout(spawnZombieWave, 200);
      }

      function zombieLoop(now) {
        const dt = Math.min(0.05, (now - zLastNow) / 1000);
        zLastNow = now;
        if (!zCtx) return;

        // Festive night sky gradient
        const g = zCtx.createLinearGradient(0, 0, zCanvas.width, 0);
        g.addColorStop(0, '#2C0F12');
        g.addColorStop(0.55, '#191624');
        g.addColorStop(1, '#101920');
        zCtx.fillStyle = g;
        zCtx.fillRect(0, 0, zCanvas.width, zCanvas.height);

        // Twinkling stars
        zStars.forEach(s => {
          s.p += dt * 2.5;
          zCtx.fillStyle = `rgba(255, 232, 160, ${0.2 + 0.4 * Math.abs(Math.sin(s.p))})`;
          zCtx.beginPath();
          zCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          zCtx.fill();
        });

        // Subtle lane bands
        for (let i = 0; i < 4; i++) {
          zCtx.fillStyle = i % 2 === 0 ? 'rgba(255,213,79,0.03)' : 'rgba(255,255,255,0.015)';
          zCtx.fillRect(80, i * 80, zCanvas.width - 80, 80);
          if (i > 0) {
            zCtx.strokeStyle = 'rgba(245,197,66,0.16)';
            zCtx.setLineDash([8, 8]);
            zCtx.beginPath();
            zCtx.moveTo(80, i * 80);
            zCtx.lineTo(zCanvas.width, i * 80);
            zCtx.stroke();
            zCtx.setLineDash([]);
          }
        }

        // Red & Gold Tết Barricade
        zCtx.fillStyle = '#B71C1C';
        zCtx.fillRect(70, 0, 10, zCanvas.height);
        zCtx.fillStyle = '#FFD54F';
        zCtx.fillRect(80, 0, 3, zCanvas.height);

        // Rotating Firecracker Cannon
        zCtx.save();
        zCtx.translate(42, zCanvas.height / 2);
        zCtx.rotate(zCannonAngle);
        zCtx.fillStyle = '#C62828';
        zCtx.fillRect(0, -10, 32, 20);
        zCtx.fillStyle = '#FFD54F';
        zCtx.fillRect(26, -12, 8, 24);
        zCtx.restore();
        zCtx.beginPath();
        zCtx.arc(42, zCanvas.height / 2, 18, 0, Math.PI * 2);
        zCtx.fillStyle = '#8E0000';
        zCtx.fill();
        zCtx.strokeStyle = '#FFD54F';
        zCtx.lineWidth = 3;
        zCtx.stroke();

        // Zombies with shadows & walking bob
        let reached = false;
        zEntities.forEach(z => {
          if (!z.alive) return;
          if (!zLocked) z.x -= z.speed * dt;
          z.wobble += dt * 7;
          if (z.x <= 104 && !zLocked) reached = true;
          const bob = Math.sin(z.wobble) * 3.5;

          // Shadow
          zCtx.fillStyle = 'rgba(0,0,0,0.35)';
          zCtx.beginPath();
          zCtx.ellipse(z.x, z.y + 20, 18, 6, 0, 0, Math.PI * 2);
          zCtx.fill();

          // Zombie icon
          zCtx.font = '38px serif';
          zCtx.textAlign = 'center';
          zCtx.textBaseline = 'middle';
          zCtx.fillText(z.emoji, z.x, z.y + bob);

          // Answer key tag
          zCtx.fillStyle = '#FFD54F';
          zCtx.beginPath();
          zCtx.arc(z.x - 26, z.y - 18 + bob, 13.5, 0, Math.PI * 2);
          zCtx.fill();
          zCtx.strokeStyle = '#8E0000';
          zCtx.lineWidth = 2;
          zCtx.stroke();
          zCtx.fillStyle = '#3A1612';
          zCtx.font = 'bold 14px Inter, sans-serif';
          zCtx.fillText(z.key, z.x - 26, z.y - 17 + bob);
        });

        if (reached && !zLocked) {
          zLocked = true;
          zCombo = 0;
          zHp -= 1;
          triggerZombieShake();
          $('zombieFeedback').textContent = `⚠️ Zombie phá rào! Đáp án đúng là ${KEYS[zCurrentQ.correct]}`;
          $('zombieFeedback').className = 'feedback-text bad';
          playTone(170, 0.28, 'sawtooth', 0.08);
          updateZombieHud();
          setTimeout(spawnZombieWave, 280);
        }

        // Laser/Firecracker Beams
        zBeams = zBeams.filter(b => {
          b.life -= dt;
          if (b.life <= 0) return false;
          zCtx.save();
          zCtx.globalAlpha = Math.min(1, b.life * 4);
          zCtx.strokeStyle = b.color;
          zCtx.lineWidth = b.width;
          zCtx.lineCap = 'round';
          zCtx.beginPath();
          zCtx.moveTo(b.x1, b.y1);
          zCtx.lineTo(b.x2, b.y2);
          zCtx.stroke();
          zCtx.restore();
          return true;
        });

        // Particles
        zParticles = zParticles.filter(p => {
          p.life -= dt;
          if (p.life <= 0) return false;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 120 * dt;
          zCtx.save();
          zCtx.globalAlpha = Math.min(1, p.life * 2);
          zCtx.fillStyle = p.color;
          zCtx.beginPath();
          zCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          zCtx.fill();
          zCtx.restore();
          return true;
        });

        // Floating Texts
        zFloatTexts = zFloatTexts.filter(ft => {
          ft.life -= dt;
          if (ft.life <= 0) return false;
          ft.y -= 36 * dt;
          zCtx.save();
          zCtx.globalAlpha = Math.min(1, ft.life * 1.4);
          zCtx.font = 'bold 16px Inter, sans-serif';
          zCtx.textAlign = 'center';
          zCtx.fillStyle = ft.color;
          zCtx.fillText(ft.text, ft.x, ft.y);
          zCtx.restore();
          return true;
        });

        zombieRafId = requestAnimationFrame(zombieLoop);
      }

      function startZombieGame() {
        stopAllMiniGames();
        zScore = 0; zHp = 3; zWave = 1; zCombo = 0;
        zBeams = []; zParticles = []; zFloatTexts = [];
        zQueue = shuffleArray(getGameBank().slice());
        showScreen('game-zombie');
        spawnZombieWave();
        zLastNow = performance.now();
        zombieRafId = requestAnimationFrame(zombieLoop);
      }

      if (zCanvas) {
        zCanvas.addEventListener('click', e => {
          const rect = zCanvas.getBoundingClientRect();
          const cx = (e.clientX - rect.left) * (zCanvas.width / rect.width);
          const cy = (e.clientY - rect.top) * (zCanvas.height / rect.height);
          let hitIdx = -1;
          zEntities.forEach(z => {
            if (z.alive && Math.hypot(cx - z.x, cy - z.y) < 46) hitIdx = z.idx;
          });
          if (hitIdx >= 0) shootZombie(hitIdx);
        });
      }
      $('btnLaunchZombie').addEventListener('click', startZombieGame);
      $('zombieQuitBtn').addEventListener('click', openGamesHub);

      // --- 3. VIP MINIGAME: LÌ XÌ THẦN TÀI (NERFED & BALANCED) ---
      const STORAGE_KEY_LIXI_DAY = 'ls8_lixi_free_day_v14';
      let lixiTurns = 3;
      let lixiPendingBtn = null;
      let lixiPendingVal = 0;

      function getTodayKey() {
        const d = new Date();
        return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      }

      function startLixiGame(isRetry) {
        if (!isUserVip()) {
          showModal('Đặc quyền VIP', 'Minigame Lì Xì Thần Tài chỉ dành cho Hội viên VIP (10.000 Xu hoặc Top 1–3)!', '👑', 'Xem VIP', 'info', openVipModal);
          return;
        }
        const today = getTodayKey();
        let usedFreeToday = false;
        try { usedFreeToday = localStorage.getItem(STORAGE_KEY_LIXI_DAY) === today; } catch (_) {}

        if (isRetry || usedFreeToday) {
          const cur = readCoins();
          if (cur < 200) {
            showModal('Không đủ Xu!', 'Bạn đã dùng lượt Lì Xì miễn phí hôm nay. Mỗi vòng tiếp theo cần 200 Xu để chơi.', '💸', 'Đã hiểu', 'danger', null);
            return;
          }
          saveCoins(cur - 200);
        } else {
          try { localStorage.setItem(STORAGE_KEY_LIXI_DAY, today); } catch (_) {}
        }

        lixiTurns = 3;
        lixiPendingBtn = null;
        $('lixiTurnsPill').textContent = `Còn: ${lixiTurns} bao`;
        $('lixiResetBtn').classList.add('hidden');
        $('lixiQuizBox').classList.add('hidden');
        $('lixiFeedback').textContent = 'Chọn 1 bao lì xì và trả lời đúng để mở lộc (0–200 Xu)!';
        $('lixiFeedback').className = 'feedback-text';

        // Nerfed rewards table (average ~70 Xu/envelope, max 200 Xu)
        const rewards = shuffleArray([20, 30, 50, 50, 80, 100, 120, 150, 30, 50, 200, 0]);
        const grid = $('lixiGrid');
        grid.innerHTML = '';
        rewards.forEach(val => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lixi-card';
          btn.innerHTML = '<span>🧧</span><span style="font-size:0.75rem;">Mở</span>';
          btn.addEventListener('click', () => {
            if (lixiTurns <= 0 || btn.classList.contains('opened') || lixiPendingBtn) return;
            lixiPendingBtn = btn;
            lixiPendingVal = val;
            const bank = getGameBank();
            const q = bank[Math.floor(Math.random() * bank.length)];
            $('lixiQuizBox').classList.remove('hidden');
            $('lixiQuizText').textContent = q.question;
            const box = $('lixiQuizOpts');
            box.innerHTML = '';
            q.options.forEach((opt, i) => {
              const ob = document.createElement('button');
              ob.type = 'button';
              ob.className = 'option-btn';
              ob.innerHTML = `<span class="option-key">${KEYS[i]}</span><span class="option-label"></span>`;
              ob.querySelector('.option-label').textContent = opt;
              ob.addEventListener('click', () => {
                $('lixiQuizBox').classList.add('hidden');
                const targetBtn = lixiPendingBtn;
                const reward = lixiPendingVal;
                lixiPendingBtn = null;
                lixiTurns -= 1;
                targetBtn.classList.add('opened');
                targetBtn.disabled = true;
                if (i === q.correct) {
                  if (reward > 0) {
                    targetBtn.innerHTML = `<span class="xu-ic lg"></span><strong>+${reward} Xu</strong>`;
                    addCoins(reward, 'lixi');
                    $('lixiFeedback').textContent = `✅ Đúng rồi! Bạn nhận +${reward} Xu!`;
                    $('lixiFeedback').className = 'feedback-text ok';
                    playTone(840, 0.14, 'sine', 0.08);
                  } else {
                    targetBtn.innerHTML = `<span>🍀</span><strong style="font-size:0.78rem;">Chúc may mắn</strong>`;
                    $('lixiFeedback').textContent = 'Đúng rồi nhưng bao này là lời chúc may mắn (0 Xu)!';
                    $('lixiFeedback').className = 'feedback-text';
                  }
                } else {
                  targetBtn.innerHTML = `<span>❌</span><strong style="font-size:0.78rem;">Trả lời sai</strong>`;
                  $('lixiFeedback').textContent = `Sai rồi! Đáp án đúng là ${KEYS[q.correct]} — mất bao lì xì này.`;
                  $('lixiFeedback').className = 'feedback-text bad';
                  playTone(210, 0.18, 'triangle', 0.07);
                }
                $('lixiTurnsPill').textContent = `Còn: ${lixiTurns} bao`;
                if (lixiTurns === 0) $('lixiResetBtn').classList.remove('hidden');
              });
              box.appendChild(ob);
            });
          });
          grid.appendChild(btn);
        });
        showScreen('game-lixi');
      }
      $('btnLaunchLixi').addEventListener('click', () => startLixiGame(false));
      $('lixiResetBtn').addEventListener('click', () => startLixiGame(true));
      $('lixiQuitBtn').addEventListener('click', openGamesHub);

      // --- 4. VIP MINIGAME: VÒNG QUAY HOÀNG GIA ---
      const wheelCanvas = $('wheelCanvas');
      const wCtx = wheelCanvas ? wheelCanvas.getContext('2d') : null;
      const WHEEL_SLICES = [
        { label: '25 Xu', val: 25, color: '#C62828' },
        { label: '40 Xu', val: 40, color: '#E5B94C' },
        { label: '55 Xu', val: 55, color: '#8E0000' },
        { label: '80 Xu', val: 80, color: '#F5C542' },
        { label: '100 Xu', val: 100, color: '#AD1457' },
        { label: '150 Xu', val: 150, color: '#D49B1A' },
        { label: '30 Xu', val: 30, color: '#B71C1C' },
        { label: '300 Xu', val: 300, color: '#1A237E' }
      ];
      let wheelAngle = 0, wheelSpinning = false, wheelSpins = 1;

      function drawWheel() {
        if (!wCtx) return;
        const cx = 140, cy = 140, r = 132;
        const arc = (Math.PI * 2) / WHEEL_SLICES.length;
        wCtx.clearRect(0, 0, 280, 280);
        WHEEL_SLICES.forEach((s, i) => {
          const start = wheelAngle + i * arc;
          wCtx.beginPath();
          wCtx.moveTo(cx, cy);
          wCtx.arc(cx, cy, r, start, start + arc);
          wCtx.fillStyle = s.color;
          wCtx.fill();
          wCtx.strokeStyle = '#FFF8E1';
          wCtx.lineWidth = 2;
          wCtx.stroke();

          wCtx.save();
          wCtx.translate(cx, cy);
          wCtx.rotate(start + arc / 2);
          wCtx.textAlign = 'right';
          wCtx.fillStyle = (i % 2 === 1 && s.val < 5000) ? '#2B1700' : '#FFFFFF';
          wCtx.font = 'bold 14px Inter, sans-serif';
          wCtx.fillText(s.label, r - 12, 5);
          wCtx.restore();
        });
        wCtx.beginPath();
        wCtx.arc(cx, cy, 18, 0, Math.PI * 2);
        wCtx.fillStyle = '#FFF8E1';
        wCtx.fill();
      }

      function startWheelGame() {
        if (!isUserVip()) {
          showModal('Đặc quyền VIP', 'Minigame Vòng Quay Hoàng Gia chỉ dành cho Hội viên VIP!', '👑', 'Xem VIP', 'info', openVipModal);
          return;
        }
        $('wheelSpinsPill').textContent = `Lượt quay: ${wheelSpins}`;
        $('wheelQuizBox').classList.add('hidden');
        $('wheelFeedback').textContent = 'Nhấn "Quay ngay!" hoặc trả lời câu hỏi để kiếm thêm lượt.';
        drawWheel();
        showScreen('game-wheel');
      }

      if ($('wheelSpinBtn')) {
        $('wheelSpinBtn').addEventListener('click', () => {
          if (wheelSpinning) return;
          if (wheelSpins <= 0) {
            $('wheelFeedback').textContent = 'Hết lượt quay! Nhấn "Trả lời kiếm lượt" để nhận thêm.';
            return;
          }
          wheelSpins -= 1;
          $('wheelSpinsPill').textContent = `Lượt quay: ${wheelSpins}`;
          wheelSpinning = true;
          const totalRot = Math.PI * 2 * (5 + Math.random() * 4);
          const startAng = wheelAngle;
          const startT = performance.now();
          const dur = 3200;
          const anim = now => {
            const p = Math.min(1, (now - startT) / dur);
            const ease = 1 - Math.pow(1 - p, 3);
            wheelAngle = startAng + totalRot * ease;
            drawWheel();
            if (p < 1) {
              requestAnimationFrame(anim);
            } else {
              wheelSpinning = false;
              const norm = ((-wheelAngle - Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
              const idx = Math.floor(norm / ((Math.PI * 2) / WHEEL_SLICES.length)) % WHEEL_SLICES.length;
              const won = WHEEL_SLICES[idx];
              addCoins(won.val, 'wheel');
              playTone(880, 0.2, 'sine', 0.09);
              $('wheelFeedback').textContent = `🎉 Chúc mừng! Vòng quay dừng ở ${won.label}! (+${won.val.toLocaleString('vi-VN')} Xu)`;
              $('wheelFeedback').className = 'feedback-text ok';
            }
          };
          requestAnimationFrame(anim);
        });
      }

      if ($('wheelEarnSpinBtn')) {
        $('wheelEarnSpinBtn').addEventListener('click', () => {
          const bank = getGameBank();
          const q = bank[Math.floor(Math.random() * bank.length)];
          $('wheelQuizBox').classList.remove('hidden');
          $('wheelQuizText').textContent = q.question;
          const box = $('wheelQuizOpts');
          box.innerHTML = '';
          q.options.forEach((opt, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'option-btn';
            b.innerHTML = `<span class="option-key">${KEYS[i]}</span><span class="option-label"></span>`;
            b.querySelector('.option-label').textContent = opt;
            b.addEventListener('click', () => {
              $('wheelQuizBox').classList.add('hidden');
              if (i === q.correct) {
                wheelSpins += 1;
                $('wheelSpinsPill').textContent = `Lượt quay: ${wheelSpins}`;
                $('wheelFeedback').textContent = '✅ Chính xác! Bạn nhận được +1 lượt quay!';
                $('wheelFeedback').className = 'feedback-text ok';
              } else {
                $('wheelFeedback').textContent = `❌ Chưa đúng! Đáp án: ${KEYS[q.correct]}`;
                $('wheelFeedback').className = 'feedback-text bad';
              }
            });
            box.appendChild(b);
          });
        });
      }

      $('btnLaunchWheel').addEventListener('click', startWheelGame);
      $('wheelQuitBtn').addEventListener('click', openGamesHub);

      // Load theme preference
      try {
        const savedPref = localStorage.getItem(STORAGE_KEY_THEME_PREF);
        if (savedPref === 'vip') currentThemePref = 'vip';
      } catch (_) {}

      // Keyboard shortcut for Zombie Shooter
      window.addEventListener('keydown', e => {
        if (zombieGameScreen && !zombieGameScreen.classList.contains('hidden')) {
          const k = e.key.toUpperCase();
          const map = { A: 0, B: 1, C: 2, D: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
          if (map[k] !== undefined) shootZombie(map[k]);
        }
      });

// ===== shop-settings.js =====
      // ===================== v14.1: SETTINGS, SHOP, CHANGELOG, LOGOUT, SPREAD VIP =====================
      const STORAGE_KEY_INVENTORY = 'ls8_inventory_v14';
      const STORAGE_KEY_EQUIPPED_TITLE = 'ls8_equipped_title_v14';

      const SHOP_ITEMS = [
        { id: 'vip_perm', cat: 'GAMEPASS VIP', name: 'VIP Vĩnh viễn', icon: '👑', price: 10000, desc: 'Mở khoá TOÀN BỘ đặc quyền: Huy hiệu vàng, Tuỳ chỉnh giờ/câu, Ngân hàng 90 câu, VIP Chat, Theme Dark Gold, Chọn phòng MP & Minigame VIP!', type: 'vip', featured: true },
        { id: 'wheel_ticket', cat: 'Vé quay', name: 'Vé Vòng Quay VIP (x1)', icon: '🎟️', price: 300, desc: 'Nhận ngay +1 lượt quay trong Vòng Quay Hoàng Gia.', type: 'consumable' },
        { id: 'wheel_pack3', cat: 'Combo tiết kiệm', name: 'Gói 3 Vé Vòng Quay', icon: '🎁', price: 750, desc: 'Nhận ngay +3 lượt quay Hoàng Gia (tiết kiệm 150 Xu!).', type: 'consumable' },
        { id: 'lixi_pass', cat: 'Vé Tết', name: 'Vé Lì Xì Thần Tài', icon: '🧧', price: 180, desc: 'Giảm giá mở thêm 1 vòng Lì Xì Thần Tài (mở khoá ngay!).', type: 'consumable' },
        { id: 'frame_peach', cat: 'Khung Avatar', name: 'Khung Hoa Đào', icon: '🌸', price: 600, desc: 'Trang trí khung hồng đào rực rỡ cho tên & hồ sơ của bạn.', type: 'cosmetic' },
        { id: 'frame_dragon', cat: 'Khung Avatar', name: 'Khung Vàng Rồng', icon: '🐉', price: 2000, desc: 'Khung viền vàng rồng sang trọng bậc nhất mùa Tết.', type: 'cosmetic' },
        { id: 'frame_neon', cat: 'Khung Avatar', name: 'Khung Neon Cyber', icon: '⚡', price: 1200, desc: 'Hiệu ứng viền xanh điện năng nổi bật khi chơi.', type: 'cosmetic' },
        { id: 'fx_confetti', cat: 'Hiệu ứng', name: 'Pháo Hoa Chiến Thắng', icon: '🎆', price: 900, desc: 'Bắn pháo hoa ăn mừng mỗi khi đạt điểm cao.', type: 'cosmetic' },
        { id: 'fx_gold_rain', cat: 'Hiệu ứng', name: 'Mưa Lì Xì Đậm Đặc', icon: '✨', price: 700, desc: 'Tăng thêm hiệu ứng hoa mai & lì xì lung linh toàn trang.', type: 'cosmetic' },
        { id: 'title_hocba', cat: 'Danh hiệu', name: 'Học Bá', icon: '📘', price: 500, desc: 'Gắn danh hiệu [Học Bá] cạnh tên của bạn.', type: 'title' },
        { id: 'title_situ', cat: 'Danh hiệu', name: 'Sĩ Tử Chăm Chỉ', icon: '✍️', price: 800, desc: 'Gắn danh hiệu [Sĩ Tử Chăm Chỉ] siêu ngầu.', type: 'title' },
        { id: 'title_chienthan', cat: 'Danh hiệu', name: 'Chiến Thần Tết', icon: '🔥', price: 1500, desc: 'Danh hiệu giới hạn dịp Tết 2027!', type: 'title' },
        { id: 'title_thandong', cat: 'Danh hiệu', name: 'Thần Đồng HKI', icon: '🌟', price: 3000, desc: 'Danh hiệu cao cấp dành cho cao thủ ôn thi.', type: 'title' }
      ];

      function readInventory() {
        try { return JSON.parse(localStorage.getItem(STORAGE_KEY_INVENTORY) || '[]') || []; } catch (_) { return []; }
      }
      function saveInventory(arr) {
        try { localStorage.setItem(STORAGE_KEY_INVENTORY, JSON.stringify(arr)); } catch (_) {}
      }
      function getEquippedTitle() {
        try { return localStorage.getItem(STORAGE_KEY_EQUIPPED_TITLE) || ''; } catch (_) { return ''; }
      }
      function setEquippedTitle(t) {
        try { localStorage.setItem(STORAGE_KEY_EQUIPPED_TITLE, t); } catch (_) {}
      }

      function renderShop() {
        updateCoinsUI();
        const inv = readInventory();
        const eq = getEquippedTitle();
        if ($('shopCurrentTitle')) $('shopCurrentTitle').textContent = eq || 'Chưa có';
        const grid = $('shopGrid');
        if (!grid) return;
        grid.innerHTML = '';
        SHOP_ITEMS.forEach(item => {
          const owned = item.type === 'vip' ? isPermanentVip() : ((item.type === 'title' || item.type === 'cosmetic') && inv.includes(item.id));
          const isEquipped = item.type === 'title' && eq === item.name;
          const card = document.createElement('div');
          card.className = 'shop-card' + (item.featured ? ' featured-vip' : '') + (owned && !item.featured ? ' owned' : '');
          card.innerHTML = `<div class="shop-card-top"><span class="shop-card-icon">${item.icon}</span><span>${item.name}</span><span class="shop-cat-tag">${item.cat}</span></div>
            <div class="shop-card-desc">${item.desc}</div>
            <div class="shop-card-foot">
              <span class="coin-pill" style="${item.featured ? 'font-size:0.95rem; padding:6px 12px;' : ''}"><span class="xu-ic"></span> ${item.price.toLocaleString('vi-VN')} Xu</span>
              <button type="button" class="${item.featured ? 'shop-buy-vip-btn' : ('btn-xs ' + (owned ? (isEquipped ? '' : 'accent') : 'warn'))}"></button>
            </div>`;
          const btn = card.querySelector('button');
          if (item.type === 'vip' && owned) {
            btn.textContent = '✓ Đã sở hữu VIP Vĩnh viễn';
            btn.disabled = true;
          } else if (item.type === 'cosmetic' && owned) {
            btn.textContent = '✓ Đã sở hữu';
            btn.disabled = true;
          } else if (item.type === 'title' && owned) {
            btn.textContent = isEquipped ? 'Đang đeo ✓' : 'Trang bị';
            btn.addEventListener('click', () => {
              setEquippedTitle(isEquipped ? '' : item.name);
              renderShop();
            });
          } else {
            btn.textContent = 'Mua ngay';
            btn.addEventListener('click', async () => {
              const msg = $('shopMsg');
              const cur = readCoins();
              if (cur < item.price) {
                msg.style.color = 'var(--danger)';
                msg.textContent = `Không đủ Xu! Cần ${item.price.toLocaleString('vi-VN')} Xu (bạn có ${cur.toLocaleString('vi-VN')} Xu).`;
                return;
              }
              await saveCoins(cur - item.price);
              if (item.type === 'consumable' && item.id === 'wheel_ticket') {
                wheelSpins += 1;
                if ($('wheelSpinsPill')) $('wheelSpinsPill').textContent = `Lượt quay: ${wheelSpins}`;
                msg.style.color = 'var(--accent)';
                msg.textContent = '✅ Đã mua +1 Vé Vòng Quay Hoàng Gia!';
              } else if (item.type === 'consumable' && item.id === 'wheel_pack3') {
                wheelSpins += 3;
                if ($('wheelSpinsPill')) $('wheelSpinsPill').textContent = `Lượt quay: ${wheelSpins}`;
                msg.style.color = 'var(--accent)';
                msg.textContent = '🎁 Đã mua Gói 3 Vé Vòng Quay Hoàng Gia (+3 lượt)!';
              } else if (item.type === 'consumable' && item.id === 'lixi_pass') {
                try { localStorage.removeItem(STORAGE_KEY_LIXI_DAY); } catch (_) {}
                msg.style.color = 'var(--accent)';
                msg.textContent = '🧧 Đã mở khoá thêm 1 vòng Lì Xì Thần Tài miễn phí!';
              } else if (item.type === 'cosmetic') {
                const nextInv = Array.from(new Set([...readInventory(), item.id]));
                saveInventory(nextInv);
                if (item.id === 'fx_gold_rain') spawnFloatingFX(currentThemePref);
                msg.style.color = 'var(--accent)';
                msg.textContent = `🎉 Đã sở hữu ${item.icon} ${item.name}!`;
              } else if (item.type === 'vip') {
                if (!currentUser) {
                  await saveCoins(cur); // refund
                  msg.style.color = 'var(--danger)';
                  msg.textContent = 'Hãy đăng nhập tài khoản trước khi mua VIP!';
                  return;
                }
                currentUser.vip = true;
                try { localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(currentUser)); } catch (_) {}
                applyVipUI();
                msg.style.color = 'var(--accent)';
                msg.textContent = '🎉 Chúc mừng bạn đã kích hoạt VIP Vĩnh viễn!';
              } else {
                const nextInv = Array.from(new Set([...readInventory(), item.id]));
                saveInventory(nextInv);
                setEquippedTitle(item.name);
                msg.style.color = 'var(--accent)';
                msg.textContent = `🎉 Đã mua & trang bị danh hiệu [${item.name}]!`;
              }
              renderShop();
            });
          }
          grid.appendChild(card);
        });
      }

      function openShopModal() {
        $('shopMsg').textContent = '';
        renderShop();
        $('shopOverlay').classList.remove('hidden');
      }
      if ($('openShopBtn')) $('openShopBtn').addEventListener('click', openShopModal);
      if ($('startShopBtn')) $('startShopBtn').addEventListener('click', openShopModal);
      if ($('closeShopBtn')) $('closeShopBtn').addEventListener('click', () => $('shopOverlay').classList.add('hidden'));

      // Changelog modal
      function openChangelogModal() { $('changelogOverlay').classList.remove('hidden'); }
      if ($('startChangelogBtn')) $('startChangelogBtn').addEventListener('click', openChangelogModal);
      if ($('closeChangelogBtn')) $('closeChangelogBtn').addEventListener('click', () => $('changelogOverlay').classList.add('hidden'));

      // Spread VIP quick buttons on start screen
      if ($('startQBankBtn')) $('startQBankBtn').addEventListener('click', () => {
        if (!isUserVip()) {
          showModal('Ngân hàng câu hỏi (VIP)', 'Tính năng này dành riêng cho Hội viên VIP!', '📚', 'Xem VIP', 'info', openVipModal);
          return;
        }
        renderQBank();
        $('qBankOverlay').classList.remove('hidden');
      });
      if ($('startVipChatBtn')) $('startVipChatBtn').addEventListener('click', () => {
        if (!isUserVip()) {
          showModal('VIP Chat (VIP)', 'Phòng trò chuyện VIP chỉ dành cho Hội viên VIP!', '💬', 'Xem VIP', 'info', openVipModal);
          return;
        }
        $('vipChatMsg').textContent = '';
        $('vipChatOverlay').classList.remove('hidden');
        loadVipChat();
      });

      // Settings Modal sync & wiring
      function syncSettingsModal() {
        if ($('setSoundBtn')) $('setSoundBtn').textContent = soundEnabled ? 'Bật 🔊' : 'Tắt 🔇';
        if ($('setShuffleBtn')) $('setShuffleBtn').textContent = shuffleEnabled ? 'Bật ✓' : 'Tắt';
        if ($('setThemeBtn')) $('setThemeBtn').textContent = (currentThemePref === 'vip' && isUserVip()) ? '👑 VIP' : '🧧 Tết';
        if (currentUser) {
          if ($('setAccountSub')) $('setAccountSub').textContent = `Đang đăng nhập: ${currentUser.displayName} (@${currentUser.username})`;
          if ($('setAuthActionBtn')) {
            $('setAuthActionBtn').textContent = '🚪 Đăng xuất';
            $('setAuthActionBtn').className = 'btn-xs danger';
          }
        } else {
          if ($('setAccountSub')) $('setAccountSub').textContent = 'Đang chơi với tư cách Khách';
          if ($('setAuthActionBtn')) {
            $('setAuthActionBtn').textContent = 'Đăng nhập';
            $('setAuthActionBtn').className = 'btn-xs accent';
          }
        }
      }

      if ($('openSettingsBtn')) $('openSettingsBtn').addEventListener('click', () => {
        syncSettingsModal();
        $('settingsOverlay').classList.remove('hidden');
      });
      if ($('closeSettingsBtn')) $('closeSettingsBtn').addEventListener('click', () => $('settingsOverlay').classList.add('hidden'));
      if ($('closeSettingsBottomBtn')) $('closeSettingsBottomBtn').addEventListener('click', () => $('settingsOverlay').classList.add('hidden'));

      if ($('setSoundBtn')) $('setSoundBtn').addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        syncSettingsModal();
      });
      if ($('setShuffleBtn')) $('setShuffleBtn').addEventListener('click', () => {
        toggleShuffle();
        syncSettingsModal();
      });
      if ($('setThemeBtn')) $('setThemeBtn').addEventListener('click', () => {
        if (!isUserVip()) {
          $('settingsOverlay').classList.add('hidden');
          showModal('Giao diện VIP', 'Chỉ thành viên VIP mới có thể tắt Theme Tết và đổi sang Theme VIP Dark Gold!', '👑', 'Xem VIP', 'info', openVipModal);
          return;
        }
        currentThemePref = currentThemePref === 'tet' ? 'vip' : 'tet';
        try { localStorage.setItem(STORAGE_KEY_THEME_PREF, currentThemePref); } catch (_) {}
        applyTheme();
        syncSettingsModal();
      });
      if ($('setBugBtn')) $('setBugBtn').addEventListener('click', () => {
        $('settingsOverlay').classList.add('hidden');
        openBugModal();
      });
      if ($('setChangelogBtn')) $('setChangelogBtn').addEventListener('click', () => {
        $('settingsOverlay').classList.add('hidden');
        openChangelogModal();
      });
      if ($('setAuthActionBtn')) $('setAuthActionBtn').addEventListener('click', () => {
        $('settingsOverlay').classList.add('hidden');
        if (currentUser) logoutUser();
        else openAuthModal('login');
      });

      const _origApplyVipUI = applyVipUI;
      applyVipUI = function () {
        _origApplyVipUI();
        syncSettingsModal();
      };


      if ($('fcBackHomeBtn')) $('fcBackHomeBtn').addEventListener('click', () => showScreen('start'));
      if ($('summaryBackHomeBtn')) $('summaryBackHomeBtn').addEventListener('click', () => showScreen('start'));

      document.querySelectorAll('.js-back-home').forEach(btn => {
        btn.addEventListener('click', () => {
          stopAllMiniGames();
          stopMpPolling();
          clearMpTimers();
          showScreen('start');
        });
      });

      if ($('summaryHomeBtn')) $('summaryHomeBtn').addEventListener('click', () => showScreen('start'));
      if ($('acCloseXBtn')) $('acCloseXBtn').addEventListener('click', () => { acOverlay.classList.add('hidden'); modalCallback = null; });
      // ===================== v14.9: 3 NEW MINIGAMES (FLASH, TRUE/FALSE, VIP SLOTS) =====================
      let flashTimerId = null, flashTimeLeft = 30, flashScore = 0, flashQueue = [];
      let tfScore = 0, tfCombo = 0, tfLives = 3, tfCurrentIsTrue = true, tfQueue = [], tfLocked = false;
      let slotsSpinning = false;

      const _prevStopGamesV149 = stopAllMiniGames;
      stopAllMiniGames = function () {
        _prevStopGamesV149();
        if (flashTimerId !== null) { clearInterval(flashTimerId); flashTimerId = null; }
      };

      // --- SPEED FLASH (30s) ---
      function renderFlashQuestion() {
        if (flashTimeLeft <= 0) return;
        if (flashQueue.length === 0) flashQueue = shuffleArray(getGameBank().slice());
        const q = flashQueue.pop();
        $('flashQuestionText').textContent = q.question;
        const box = $('flashOptionsList');
        box.innerHTML = '';
        q.options.forEach((opt, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'option-btn';
          b.innerHTML = `<span class="option-key">${KEYS[i]}</span><span class="option-label"></span>`;
          b.querySelector('.option-label').textContent = opt;
          b.addEventListener('click', () => {
            if (flashTimeLeft <= 0) return;
            if (i === q.correct) {
              flashScore += 1;
              $('flashFeedback').textContent = '⚡ Chính xác! +1 điểm';
              $('flashFeedback').className = 'feedback-text ok';
              playTone(760, 0.08, 'sine', 0.06);
            } else {
              flashTimeLeft = Math.max(0, flashTimeLeft - 2);
              $('flashFeedback').textContent = `❌ Sai! -2 giây (Đáp án: ${KEYS[q.correct]})`;
              $('flashFeedback').className = 'feedback-text bad';
              playTone(210, 0.14, 'triangle', 0.06);
            }
            $('flashScorePill').textContent = `Điểm: ${flashScore}`;
            $('flashTimePill').textContent = `⏱ ${flashTimeLeft.toFixed(1)}s`;
            if (flashTimeLeft > 0) renderFlashQuestion();
          });
          box.appendChild(b);
        });
      }

      function startFlashGame() {
        stopAllMiniGames();
        flashTimeLeft = 30;
        flashScore = 0;
        flashQueue = shuffleArray(getGameBank().slice());
        $('flashScorePill').textContent = 'Điểm: 0';
        $('flashTimePill').textContent = '⏱ 30.0s';
        $('flashFeedback').textContent = 'Trả lời liên tục càng nhiều càng tốt!';
        $('flashFeedback').className = 'feedback-text';
        showScreen('game-flash');
        renderFlashQuestion();
        flashTimerId = setInterval(() => {
          flashTimeLeft = Math.max(0, flashTimeLeft - 0.1);
          $('flashTimePill').textContent = `⏱ ${flashTimeLeft.toFixed(1)}s`;
          if (flashTimeLeft <= 0) {
            stopAllMiniGames();
            const reward = Math.min(120, flashScore * 6);
            if (reward > 0) addCoins(reward, 'flash');
            showModal('Hết giờ! ⚡', `Bạn trả lời đúng ${flashScore} câu trong 30 giây và nhận +${reward.toLocaleString('vi-VN')} Xu!`, '🏁', 'Chơi lại', 'info', startFlashGame);
          }
        }, 100);
      }
      if ($('btnLaunchFlash')) $('btnLaunchFlash').addEventListener('click', startFlashGame);
      if ($('flashQuitBtn')) $('flashQuitBtn').addEventListener('click', openGamesHub);

      // --- TRUE / FALSE ---
      function renderTFQuestion() {
        if (tfLives <= 0) {
          const reward = Math.min(110, tfScore * 6);
          if (reward > 0) addCoins(reward, 'tf');
          showModal('Hết mạng! 🎯', `Bạn đạt ${tfScore} điểm Đúng/Sai và nhận +${reward.toLocaleString('vi-VN')} Xu!`, '🏁', 'Chơi lại', 'danger', startTFGame);
          return;
        }
        if (tfQueue.length === 0) tfQueue = shuffleArray(getGameBank().slice());
        const q = tfQueue.pop();
        tfLocked = false;
        tfCurrentIsTrue = Math.random() < 0.5;
        let claimIdx = q.correct;
        if (!tfCurrentIsTrue) {
          const wrongs = [0, 1, 2, 3].filter(x => x !== q.correct);
          claimIdx = wrongs[Math.floor(Math.random() * wrongs.length)];
        }
        $('tfQuestionText').textContent = q.question;
        $('tfClaimText').textContent = `→ ${q.options[claimIdx]}`;
        $('tfScorePill').textContent = `Điểm: ${tfScore}`;
        $('tfComboPill').textContent = `Combo x${tfCombo}`;
        $('tfLivesPill').textContent = '❤️'.repeat(Math.max(0, tfLives)) + '🖤'.repeat(Math.max(0, 3 - tfLives));
      }

      function answerTF(userSaysTrue) {
        if (tfLocked) return;
        tfLocked = true;
        if (userSaysTrue === tfCurrentIsTrue) {
          tfCombo += 1;
          tfScore += tfCombo >= 3 ? 2 : 1;
          $('tfFeedback').textContent = tfCombo >= 3 ? `🔥 Combo x${tfCombo}! +2 điểm!` : '✅ Chính xác! +1 điểm';
          $('tfFeedback').className = 'feedback-text ok';
          playTone(720, 0.1, 'sine', 0.06);
        } else {
          tfCombo = 0;
          tfLives -= 1;
          $('tfFeedback').textContent = `❌ Sai rồi! Phát biểu đó là ${tfCurrentIsTrue ? 'ĐÚNG' : 'SAI'} (-1 mạng)`;
          $('tfFeedback').className = 'feedback-text bad';
          playTone(210, 0.18, 'triangle', 0.06);
        }
        setTimeout(renderTFQuestion, 320);
      }

      function startTFGame() {
        stopAllMiniGames();
        tfScore = 0; tfCombo = 0; tfLives = 3;
        tfQueue = shuffleArray(getGameBank().slice());
        $('tfFeedback').textContent = 'Chọn nhanh Đúng hoặc Sai!';
        $('tfFeedback').className = 'feedback-text';
        showScreen('game-tf');
        renderTFQuestion();
      }
      if ($('btnLaunchTF')) $('btnLaunchTF').addEventListener('click', startTFGame);
      if ($('tfTrueBtn')) $('tfTrueBtn').addEventListener('click', () => answerTF(true));
      if ($('tfFalseBtn')) $('tfFalseBtn').addEventListener('click', () => answerTF(false));
      if ($('tfQuitBtn')) $('tfQuitBtn').addEventListener('click', openGamesHub);

      // --- VIP LUCKY SLOTS ---
      const SLOT_SYMBOLS = ['🧧', '🌸', '💎', '👑', '⭐'];
      function startSlotsGame() {
        if (!isUserVip()) {
          showModal('Đặc quyền VIP', 'Máy Xèng Phát Lộc chỉ dành cho Hội viên VIP!', '👑', 'Xem VIP', 'info', openVipModal);
          return;
        }
        $('slotsFeedback').textContent = 'Chúc bạn quay trúng 3 biểu tượng giống nhau!';
        $('slotsFeedback').className = 'feedback-text';
        showScreen('game-slots');
      }
      if ($('btnLaunchSlots')) $('btnLaunchSlots').addEventListener('click', startSlotsGame);
      if ($('slotsQuitBtn')) $('slotsQuitBtn').addEventListener('click', openGamesHub);
      if ($('slotsSpinBtn')) {
        $('slotsSpinBtn').addEventListener('click', () => {
          if (slotsSpinning) return;
          const cur = readCoins();
          if (cur < 150) {
            $('slotsFeedback').textContent = 'Không đủ 150 Xu để quay!';
            $('slotsFeedback').className = 'feedback-text bad';
            return;
          }
          saveCoins(cur - 150);
          slotsSpinning = true;
          $('slotsFeedback').textContent = 'Đang quay...';
          $('slotsFeedback').className = 'feedback-text';
          let ticks = 0;
          const spinId = setInterval(() => {
            ticks += 1;
            const r0 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
            const r1 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
            const r2 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
            $('slotReel0').textContent = r0;
            $('slotReel1').textContent = r1;
            $('slotReel2').textContent = r2;
            if (ticks >= 14) {
              clearInterval(spinId);
              slotsSpinning = false;
              if (r0 === r1 && r1 === r2) {
                const prize = (r0 === '👑' || r0 === '💎') ? 450 : 220;
                addCoins(prize, 'slots');
                playTone(920, 0.22, 'sine', 0.09);
                $('slotsFeedback').textContent = `🎉 JACKPOT 3 hình ${r0}! Nhận +${prize.toLocaleString('vi-VN')} Xu!`;
                $('slotsFeedback').className = 'feedback-text ok';
              } else if (r0 === r1 || r1 === r2 || r0 === r2) {
                const prize = 100;
                addCoins(prize, 'slots');
                playTone(680, 0.14, 'sine', 0.07);
                $('slotsFeedback').textContent = `✨ Trúng 2 hình giống nhau! Nhận +${prize} Xu!`;
                $('slotsFeedback').className = 'feedback-text ok';
              } else {
                $('slotsFeedback').textContent = 'Chưa trúng lần này, thử lại nhé!';
                $('slotsFeedback').className = 'feedback-text';
              }
            }
          }, 70);
        });
      }


      if ($('quizBackHomeBtn')) $('quizBackHomeBtn').addEventListener('click', () => {
        clearTimers();
        stopWatchdog();
        quizInProgress = false;
        showScreen('start');
      });

// ===== admin-tools.js =====
      // ===================== v15.1: EARLY-BIRD FREE VIP CONFIG, ANNOUNCEMENT, ADMIN CONSOLE & LOGS =====================
      const STORAGE_KEY_EB = 'ls8_early_bird_v15';
      const STORAGE_KEY_ANNOUNCE = 'ls8_announce_v15';
      const adminLogBuffer = [];
      const conHistory = [];
      let conHistIdx = -1;

      function adminLog(level, message) {
        const ts = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const entry = { ts, level: level || 'info', msg: String(message || '') };
        adminLogBuffer.push(entry);
        if (adminLogBuffer.length > 200) adminLogBuffer.shift();
        try {
          if (level === 'err') console.error(`[App ${ts}]`, message);
          else if (level === 'warn') console.warn(`[App ${ts}]`, message);
          else console.log(`[App ${ts}]`, message);
        } catch (_) {}
      }

      // Mirror uncaught errors into Admin Console Log
      window.addEventListener('error', ev => {
        adminLog('err', `JS Error: ${ev.message || 'Unknown'}`);
      });

      function conPrint(level, text) {
        const box = $('adminConsoleOutput');
        if (!box) return;
        const line = document.createElement('div');
        line.className = `con-line ${level || 'info'}`;
        line.textContent = text;
        box.appendChild(line);
        box.scrollTop = box.scrollHeight;
      }

      async function refreshAnnouncementBanner() {
        const el = $('siteAnnounceBanner');
        if (!el) return;
        let msg = '';
        const base = getFirebaseBase();
        if (base) {
          try {
            const res = await fetch(`${base}/config/announcement.json`, { cache: 'no-store' });
            if (res.ok) msg = (await res.json()) || '';
          } catch (_) {}
        }
        if (!msg) {
          try { msg = localStorage.getItem(STORAGE_KEY_ANNOUNCE) || ''; } catch (_) {}
        }
        if (typeof msg === 'string' && msg.trim()) {
          el.textContent = `📢 ${msg.trim()}`;
          el.classList.remove('hidden');
        } else {
          el.classList.add('hidden');
        }
      }


      async function runAdminCommand(raw) {
        const line = String(raw || '').trim();
        if (!line) return;
        conPrint('cmd', `> ${line}`);
        adminLog('info', `[CMD] ${line}`);
        const parts = line.split(/\s+/);
        const cmd = parts[0].toLowerCase();
        const arg1 = parts[1] || '';
        const arg2 = parts[2] || '';
        const rest = line.slice(cmd.length).trim();
        const base = getFirebaseBase();

        const fetchAllUsers = async () => {
          let obj = { ...readLocalUsers() };
          if (base) {
            try {
              const r = await fetch(`${base}/users.json`, { cache: 'no-store' });
              if (r.ok) obj = { ...obj, ...((await r.json()) || {}) };
            } catch (_) {}
          }
          return obj;
        };

        try {
          if (cmd === 'help') {
            conPrint('ok',
              'Các lệnh Admin Console:\n' +
              '  help                        - Hiện danh sách lệnh\n' +
              '  clear                       - Xóa màn hình console\n' +
              '  stats                       - Thống kê người dùng, VIP, Xu, BXH, lỗi\n' +
              '  users                       - Liệt kê tất cả tài khoản\n' +
              '  setcoins <user> <số>        - Đặt Xu cho tài khoản\n' +
              '  addcoins <user> <số>        - Cộng/trừ Xu cho tài khoản\n' +
              '  givevip <user>              - Cấp VIP Vĩnh viễn\n' +
              '  revokevip <user>            - Thu hồi VIP\n' +
              '  setadmin <user>             - Cấp quyền Admin\n' +
              '  revokeadmin <user>          - Thu hồi quyền Admin\n' +
              '  deluser <user>              - Xóa tài khoản\n' +
              '  ban <device|ip|user> <target> [lý do]   - Ban thủ công\n' +
              '  unban <device|ip|user> <target>         - Gỡ ban thủ công\n' +
              '  bugs                        - Xem danh sách báo lỗi gần nhất\n' +
              '  announce <nội dung>         - Đăng thông báo toàn trang\n' +
              '  dm <user/tên/FP> <nội dung> - Gửi tin nhắn riêng cho người chơi\n' +
              '  clearannounce               - Tắt thông báo toàn trang\n' +
              '  traffic                     - Xem số người đang online & lượt truy cập\n' +
              '  testvip <tên>               - Kiểm tra <tên> có nằm Top 1-3 (Free VIP) không\n' +
              '  testtop <tên> [điểm] [avg]  - Thêm điểm [TEST] để kiểm thử Top 1-3 VIP\n' +
              '  cleartest                   - Xóa toàn bộ điểm [TEST] đã thêm\n' +
              '  logs                        - Xem Console Log hệ thống'
            );
          } else if (cmd === 'clear') {
            $('adminConsoleOutput').innerHTML = '';
          } else if (cmd === 'stats') {
            const users = await fetchAllUsers();
            const vals = Object.values(users);
            const vipCount = vals.filter(u => u && u.vip).length;
            const admCount = vals.filter(u => u && u.role === 'admin').length;
            conPrint('ok', `Tổng user: ${vals.length} | Admin: ${admCount} | VIP: ${vipCount}`);
          } else if (cmd === 'users') {
            const users = await fetchAllUsers();
            const entries = Object.entries(users);
            if (entries.length === 0) { conPrint('warn', 'Chưa có tài khoản nào.'); return; }
            entries.forEach(([k, u]) => {
              conPrint('info', `  @${k} | ${u.displayName || k} | role=${u.role || 'user'} | vip=${Boolean(u.vip)} | xu=${u.coins || 0}`);
            });
          } else if (cmd === 'setcoins' || cmd === 'addcoins') {
            if (!arg1 || isNaN(Number(arg2))) { conPrint('err', `Cú pháp: ${cmd} <username> <số_xu>`); return; }
            const ukey = normalizeUsername(arg1);
            const users = await fetchAllUsers();
            const curCoins = (users[ukey] && Number(users[ukey].coins)) || 0;
            const nextCoins = Math.max(0, Math.floor(cmd === 'setcoins' ? Number(arg2) : curCoins + Number(arg2)));
            if (base) await fetch(`${base}/users/${encodeURIComponent(ukey)}/coins.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(nextCoins) });
            const lu = readLocalUsers(); if (lu[ukey]) { lu[ukey].coins = nextCoins; writeLocalUsers(lu); }
            if (currentUser && currentUser.username === ukey) await saveCoins(nextCoins);
            conPrint('ok', `✅ @${ukey}: Xu = ${nextCoins.toLocaleString('vi-VN')}`);
          } else if (cmd === 'givevip' || cmd === 'revokevip') {
            if (!arg1) { conPrint('err', `Cú pháp: ${cmd} <username>`); return; }
            const ukey = normalizeUsername(arg1);
            const val = (cmd === 'givevip');
            if (base) await fetch(`${base}/users/${encodeURIComponent(ukey)}/vip.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val) });
            const lu = readLocalUsers(); if (lu[ukey]) { lu[ukey].vip = val; writeLocalUsers(lu); }
            if (currentUser && currentUser.username === ukey) { currentUser.vip = val; applyVipUI(); }
            conPrint('ok', `✅ @${ukey}: VIP = ${val}`);
          } else if (cmd === 'setadmin' || cmd === 'revokeadmin') {
            if (!arg1) { conPrint('err', `Cú pháp: ${cmd} <username>`); return; }
            const ukey = normalizeUsername(arg1);
            const role = cmd === 'setadmin' ? 'admin' : 'user';
            if (base) await fetch(`${base}/users/${encodeURIComponent(ukey)}/role.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(role) });
            const lu = readLocalUsers(); if (lu[ukey]) { lu[ukey].role = role; writeLocalUsers(lu); }
            conPrint('ok', `✅ @${ukey}: role = ${role}`);
          } else if (cmd === 'ban') {
            const bType = (arg1 || '').toLowerCase();
            const target = arg2;
            const reason = parts.slice(3).join(' ').trim() || 'Admin ban thủ công';
            if (!['device', 'ip', 'user'].includes(bType) || !target) {
              conPrint('err', 'Cú pháp: ban <device|ip|user> <target> [lý do]');
              return;
            }
            if (typeof executeManualBan === 'function') {
              await executeManualBan(bType, target, reason);
              conPrint('ok', `⛔ Đã ban ${bType}: ${target} (${reason})`);
            }
          } else if (cmd === 'unban') {
            const bType = (arg1 || '').toLowerCase();
            const target = arg2;
            if (!['device', 'ip', 'user'].includes(bType) || !target) {
              conPrint('err', 'Cú pháp: unban <device|ip|user> <target>');
              return;
            }
            if (base) {
              if (bType === 'device') await fetch(`${base}/bans/devices/${encodeURIComponent(target)}.json`, { method: 'DELETE' });
              else if (bType === 'ip') await fetch(`${base}/bans/ips/${encodeURIComponent(ipToKey(target))}.json`, { method: 'DELETE' });
              else if (bType === 'user') await fetch(`${base}/users/${encodeURIComponent(normalizeUsername(target))}/banned.json`, { method: 'DELETE' });
            }
            conPrint('ok', `✅ Đã gỡ ban ${bType}: ${target}`);
            loadAdminData();
          } else if (cmd === 'deluser') {
            if (!arg1) { conPrint('err', 'Cú pháp: deluser <username>'); return; }
            const ukey = normalizeUsername(arg1);
            if (base) await fetch(`${base}/users/${encodeURIComponent(ukey)}.json`, { method: 'DELETE' });
            const lu = readLocalUsers(); delete lu[ukey]; writeLocalUsers(lu);
            conPrint('ok', `✅ Đã xóa @${ukey}`);
          } else if (cmd === 'bugs') {
            let items = [];
            if (base) {
              const r = await fetch(`${base}/bug_reports.json`, { cache: 'no-store' });
              if (r.ok) { const d = await r.json(); if (d) items = Object.values(d); }
            }
            if (items.length === 0) { conPrint('info', 'Không có báo lỗi nào.'); return; }
            items.sort((a, b) => (a.priority === 'VIP' ? -1 : 1) - (b.priority === 'VIP' ? -1 : 1));
            items.slice(0, 15).forEach(b => conPrint(b.priority === 'VIP' ? 'warn' : 'info', `  [${b.priority || 'normal'}] ${b.reporter}: ${b.description}`));
          } else if (cmd === 'dm') {
            const dmTarget = arg1;
            const dmMsg = parts.slice(2).join(' ').trim();
            if (!dmTarget || !dmMsg) {
              conPrint('err', 'Cú pháp: dm <username/tên/FP> <nội dung>');
              return;
            }
            if (typeof sendAdminDm === 'function') {
              await sendAdminDm(dmTarget, dmMsg);
              conPrint('ok', `📨 Đã gửi DM tới "${dmTarget}": ${dmMsg}`);
            }
          } else if (cmd === 'announce') {
            if (!rest) { conPrint('err', 'Cú pháp: announce <nội dung>'); return; }
            try { localStorage.setItem(STORAGE_KEY_ANNOUNCE, rest); } catch (_) {}
            if (base) await fetch(`${base}/config/announcement.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rest) });
            await refreshAnnouncementBanner();
            conPrint('ok', `✅ Đã đăng thông báo: ${rest}`);
          } else if (cmd === 'clearannounce') {
            try { localStorage.removeItem(STORAGE_KEY_ANNOUNCE); } catch (_) {}
            if (base) await fetch(`${base}/config/announcement.json`, { method: 'DELETE' });
            await refreshAnnouncementBanner();
            conPrint('ok', '✅ Đã xóa thông báo toàn trang.');
          } else if (cmd === 'traffic') {
            if (typeof fetchTrafficSnapshot === 'function') {
              const snap = await fetchTrafficSnapshot();
              conPrint('ok', `🟢 Đang online: ${snap.online.length} | Hôm nay: ${snap.todayCount} | Tổng lượt: ${snap.history.length}`);
              snap.online.forEach(o => conPrint('info', `  • ${o.name} (${o.device}) — màn hình: ${o.screen || 'start'}`));
            }
          } else if (cmd === 'testvip') {
            const targetName = rest || (currentUser ? currentUser.displayName : '');
            if (!targetName) { conPrint('err', 'Cú pháp: testvip <tên hiển thị>'); return; }
            const overall = await fetchOverallAllModesEntries();
            const norm = normalizeMatchName(targetName);
            const idx = overall.findIndex(e => normalizeMatchName(e.name) === norm || (e.username && e.username.toLowerCase() === norm));
            if (idx === -1) {
              conPrint('warn', `Không tìm thấy "${targetName}" trên BXH Mọi chế độ (topic=all).`);
            } else {
              const e = overall[idx];
              const isQual = idx < 3;
              conPrint(isQual ? 'ok' : 'info', `${isQual ? '👑 ĐỦ ĐIỀU KIỆN FREE VIP' : 'Chưa đủ Top 3'}: "${e.name}" đang Hạng #${idx + 1} (${e.score}/${e.total}, TB ${formatAvgTime(e.avgTime)}s/câu)`);
            }
          } else if (cmd === 'testtop') {
            const tName = arg1 || (currentUser ? currentUser.displayName : 'TestVIP');
            const tScore = Math.max(0, Math.min(20, parseInt(arg2 || '20', 10) || 20));
            const tAvg = Math.max(0.1, Number(parts[3] || '0.50') || 0.50);
            const entry = {
              name: String(tName).slice(0, 28),
              username: (currentUser && currentUser.displayName === tName) ? currentUser.username : '',
              subject: 'su',
              topic: 'all',
              mode: 'classic',
              score: tScore,
              total: 20,
              avgTime: Number(tAvg.toFixed(2)),
              totalTime: Number((tAvg * 20).toFixed(2)),
              maxStreak: tScore,
              violations: 0,
              shield: true,
              isTest: true,
              timestamp: Date.now()
            };
            const localList = readLocalLeaderboard();
            localList.push(normalizeEntry(entry));
            writeLocalLeaderboard(sortEntries(localList));
            if (base) {
              await fetch(`${base}/leaderboard.json`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry)
              }).catch(() => {});
            }
            await refreshTop3VipStatus();
            conPrint('ok', `✅ Đã thêm điểm [TEST] cho "${tName}" (${tScore}/20, TB ${tAvg.toFixed(2)}s). Gõ "cleartest" để dọn sạch sau khi test!`);
          } else if (cmd === 'cleartest') {
            let removed = 0;
            if (base) {
              const r = await fetch(`${base}/leaderboard.json`, { cache: 'no-store' });
              if (r.ok) {
                const data = (await r.json()) || {};
                for (const [k, v] of Object.entries(data)) {
                  if (v && v.isTest) {
                    await fetch(`${base}/leaderboard/${encodeURIComponent(k)}.json`, { method: 'DELETE' }).catch(() => {});
                    removed += 1;
                  }
                }
              }
            }
            const loc = readLocalLeaderboard().filter(x => !x.isTest);
            writeLocalLeaderboard(loc);
            await refreshTop3VipStatus();
            conPrint('ok', `🧹 Đã xóa ${removed} bản ghi [TEST] và cập nhật lại trạng thái VIP Top 3.`);
          } else if (cmd === 'logs' || cmd === 'log') {
            if (adminLogBuffer.length === 0) { conPrint('info', 'Log trống.'); return; }
            adminLogBuffer.slice(-40).forEach(e => conPrint(e.level, `[${e.ts}] ${e.msg}`));
          } else {
            conPrint('err', `Lệnh không tồn tại: "${cmd}". Gõ "help" để xem danh sách lệnh.`);
          }
        } catch (err) {
          conPrint('err', `Lỗi thực thi: ${err && err.message ? err.message : err}`);
        }
      }

      if ($('adminConsoleForm')) {
        $('adminConsoleForm').addEventListener('submit', e => {
          e.preventDefault();
          const inp = $('adminConsoleInput');
          const val = inp.value;
          if (val.trim()) { conHistory.unshift(val.trim()); conHistIdx = -1; }
          inp.value = '';
          runAdminCommand(val);
        });
        $('adminConsoleInput').addEventListener('keydown', e => {
          if (e.key === 'ArrowUp' && conHistory.length > 0) {
            e.preventDefault();
            conHistIdx = Math.min(conHistory.length - 1, conHistIdx + 1);
            e.target.value = conHistory[conHistIdx];
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            conHistIdx = Math.max(-1, conHistIdx - 1);
            e.target.value = conHistIdx >= 0 ? conHistory[conHistIdx] : '';
          }
        });
        conPrint('ok', 'Admin Console sẵn sàng. Gõ "help" để xem các lệnh hỗ trợ.');
      }
      if ($('conHelpBtn')) $('conHelpBtn').addEventListener('click', () => runAdminCommand('help'));
      if ($('conStatsBtn')) $('conStatsBtn').addEventListener('click', () => runAdminCommand('stats'));
      if ($('conLogsBtn')) $('conLogsBtn').addEventListener('click', () => runAdminCommand('logs'));
      if ($('conClearBtn')) $('conClearBtn').addEventListener('click', () => runAdminCommand('clear'));

      refreshAnnouncementBanner();
      adminLog('info', 'Ứng dụng đã khởi tạo (v15.1).');

      // Wire Reworked 3D Flashcards controls
      if ($('fcSubjectSelect')) $('fcSubjectSelect').addEventListener('change', () => {
        fcDeckOrder = null; fcIndex = 0; fcFlipped = false; renderFlashcard();
      });
      if ($('fcFilterPills')) $('fcFilterPills').addEventListener('click', e => {
        const b = e.target.closest('.pill-btn');
        if (!b) return;
        fcFilter = b.dataset.fcFilter || 'all';
        fcIndex = 0; fcFlipped = false; renderFlashcard();
      });
      if ($('fcShuffleDeckBtn')) $('fcShuffleDeckBtn').addEventListener('click', () => {
        fcDeckOrder = shuffleArray(getFcBaseDeck().map(q => q.id));
        fcIndex = 0; fcFlipped = false; renderFlashcard();
      });
      if ($('fcResetMasteryBtn')) $('fcResetMasteryBtn').addEventListener('click', () => {
        getFcBaseDeck().forEach(q => fcMasteredSet.delete(q.id));
        saveFcMastered();
        fcFilter = 'all'; fcIndex = 0; fcFlipped = false; renderFlashcard();
      });
      if ($('fcBookmarkBtn')) $('fcBookmarkBtn').addEventListener('click', e => {
        e.stopPropagation();
        const list = getFcActiveDeck();
        const item = list[fcIndex];
        if (!item) return;
        if (bookmarkedIds.has(item.id)) bookmarkedIds.delete(item.id);
        else bookmarkedIds.add(item.id);
        saveBookmarks();
        renderFlashcard();
      });
      if ($('fcMarkGoodBtn')) $('fcMarkGoodBtn').addEventListener('click', () => {
        const list = getFcActiveDeck();
        const item = list[fcIndex];
        if (!item) return;
        fcMasteredSet.add(item.id);
        saveFcMastered();
        playTone(760, 0.1, 'sine', 0.06);
        fcFlipped = false;
        if (fcFilter !== 'learning') fcIndex += 1;
        renderFlashcard();
      });
      if ($('fcMarkAgainBtn')) $('fcMarkAgainBtn').addEventListener('click', () => {
        const list = getFcActiveDeck();
        const item = list[fcIndex];
        if (!item) return;
        fcMasteredSet.delete(item.id);
        saveFcMastered();
        playTone(280, 0.1, 'triangle', 0.05);
        fcFlipped = false;
        fcIndex += 1;
        renderFlashcard();
      });
      window.addEventListener('keydown', e => {
        if (flashcardScreen.classList.contains('hidden')) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.code === 'Space') { e.preventDefault(); fcFlipped = !fcFlipped; renderFlashcard(); }
        else if (e.key === 'ArrowRight') { fcFlipped = false; fcIndex += 1; renderFlashcard(); }
        else if (e.key === 'ArrowLeft') { fcFlipped = false; fcIndex -= 1; renderFlashcard(); }
        else if (e.key === '1' && $('fcMarkAgainBtn')) $('fcMarkAgainBtn').click();
        else if (e.key === '2' && $('fcMarkGoodBtn')) $('fcMarkGoodBtn').click();
      });

      // ===================== v15.4: REAL-TIME TRAFFIC MONITOR & VISIT HISTORY =====================
      const STORAGE_KEY_TRAFFIC_HIST = 'ls8_traffic_history_v15';
      const TRAFFIC_SESSION_ID = 's_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
      let trafficPollId = null;

      function getDeviceSummary() {
        const ua = navigator.userAgent || '';
        const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
        let browser = 'Trình duyệt';
        if (/Edg\//i.test(ua)) browser = 'Edge';
        else if (/Chrome\//i.test(ua)) browser = 'Chrome';
        else if (/Firefox\//i.test(ua)) browser = 'Firefox';
        else if (/Safari\//i.test(ua)) browser = 'Safari';
        return `${isMobile ? '📱 Mobile' : '💻 Desktop'} · ${browser}`;
      }

      function getTrafficIdentity() {
        const name = currentUser
          ? `${currentUser.displayName} (@${currentUser.username})`
          : ((playerNameInput && playerNameInput.value.trim()) ? `${playerNameInput.value.trim()} (Khách)` : 'Khách');
        return {
          name: String(name).slice(0, 42),
          role: currentUser ? (currentUser.role || 'user') : 'guest',
          vip: typeof isUserVip === 'function' ? isUserVip() : false,
          device: getDeviceSummary() + (typeof detectAndroidEmulator === 'function' && detectAndroidEmulator().isEmulator ? ' [GIẢ LẬP]' : ''),
          host: location.hostname || 'local',
          ip: currentPublicIp || '',
          screen: typeof getCurrentVisibleScreen === 'function' ? getCurrentVisibleScreen() : 'start',
          fp: typeof computeDeviceFingerprint === 'function' ? String(computeDeviceFingerprint()).slice(0, 12) : ''
        };
      }

      const STORAGE_KEY_IP_NAMES = 'ls8_ip_names_v21';

      function recordIpNameAlias(customName = null, customIp = null) {
        const ip = String(customIp || currentPublicIp || '').trim();
        if (!ip) return;
        const ident = getTrafficIdentity();
        const nm = String(customName || ident.name || 'Khách').trim().slice(0, 48);
        if (!nm) return;
        const now = Date.now();
        const ipKey = ipToKey(ip);
        const entry = {
          ip,
          name: nm,
          role: ident.role || 'guest',
          vip: Boolean(ident.vip),
          device: ident.device || '',
          fp: ident.fp || '',
          ts: now
        };
        try {
          const all = JSON.parse(localStorage.getItem(STORAGE_KEY_IP_NAMES) || '{}');
          if (!all[ipKey]) all[ipKey] = {};
          const nameKey = 'N_' + simpleHash(nm.toLowerCase());
          const prev = all[ipKey][nameKey];
          all[ipKey][nameKey] = {
            ...entry,
            firstTs: prev ? (prev.firstTs || prev.ts || now) : now,
            lastTs: now,
            count: (prev && prev.count ? prev.count : 0) + 1
          };
          localStorage.setItem(STORAGE_KEY_IP_NAMES, JSON.stringify(all));
        } catch (_) {}
        const base = getFirebaseBase();
        if (base) {
          const nameKey = 'N_' + simpleHash(nm.toLowerCase());
          fetch(`${base}/traffic/ipNames/${encodeURIComponent(ipKey)}/${encodeURIComponent(nameKey)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...entry, lastTs: { '.sv': 'timestamp' } })
          }).catch(() => {});
        }
      }

      async function sendTrafficHeartbeat() {
        const base = getFirebaseBase();
        if (!base) return;
        const ident = getTrafficIdentity();
        const payload = {
          ...ident,
          sessionId: TRAFFIC_SESSION_ID,
          lastSeen: { '.sv': 'timestamp' }
        };
        try {
          await fetch(`${base}/traffic/online/${encodeURIComponent(TRAFFIC_SESSION_ID)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } catch (_) {}
        if (ident.ip) recordIpNameAlias(ident.name, ident.ip);
      }

      async function recordVisitHistory() {
        const ident = getTrafficIdentity();
        const localEntry = {
          ...ident,
          sessionId: TRAFFIC_SESSION_ID,
          ts: Date.now()
        };
        try {
          const local = JSON.parse(localStorage.getItem(STORAGE_KEY_TRAFFIC_HIST) || '[]');
          local.unshift(localEntry);
          localStorage.setItem(STORAGE_KEY_TRAFFIC_HIST, JSON.stringify(local.slice(0, 100)));
        } catch (_) {}
        if (ident.ip) recordIpNameAlias(ident.name, ident.ip);
        const base = getFirebaseBase();
        if (base) {
          fetch(`${base}/traffic/history.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...localEntry, ts: { '.sv': 'timestamp' } })
          }).catch(() => {});
        }
      }

      function removePresenceOnLeave() {
        const base = getFirebaseBase();
        if (!base) return;
        try {
          fetch(`${base}/traffic/online/${encodeURIComponent(TRAFFIC_SESSION_ID)}.json`, {
            method: 'DELETE',
            keepalive: true
          }).catch(() => {});
        } catch (_) {}
      }

      window.addEventListener('beforeunload', removePresenceOnLeave);
      window.addEventListener('pagehide', removePresenceOnLeave);

      async function fetchTrafficSnapshot() {
        const base = getFirebaseBase();
        const now = Date.now();
        let onlineMap = {};
        let histArr = [];
        let firebaseOk = false;
        let errorText = '';

        if (base) {
          try {
            const [rOn, rHi] = await Promise.all([
              fetch(`${base}/traffic/online.json`, { cache: 'no-store' }),
              fetch(`${base}/traffic/history.json`, { cache: 'no-store' })
            ]);
            if (rOn.ok) {
              onlineMap = (await rOn.json()) || {};
              firebaseOk = true;
            } else {
              errorText = `HTTP ${rOn.status}`;
            }
            if (rHi.ok) {
              const hObj = (await rHi.json()) || {};
              histArr = Object.values(hObj);
            }
          } catch (e) {
            errorText = (e && e.message) ? e.message : 'Lỗi mạng';
          }
        }

        if (histArr.length === 0) {
          try { histArr = JSON.parse(localStorage.getItem(STORAGE_KEY_TRAFFIC_HIST) || '[]'); } catch (_) {}
        }

        let maxServerSeen = 0;
        Object.values(onlineMap || {}).forEach(val => {
          const ts = Number(val && val.lastSeen) || 0;
          if (ts > maxServerSeen) maxServerSeen = ts;
        });
        const refNow = Math.max(now, maxServerSeen);

        const online = [];
        Object.entries(onlineMap || {}).forEach(([sid, val]) => {
          if (!val || !val.lastSeen) return;
          const age = refNow - Number(val.lastSeen);
          if (age <= 90000) {
            online.push({ ...val, sid, ageSec: Math.max(0, Math.round(age / 1000)) });
          } else if (age > 180000 && base) {
            fetch(`${base}/traffic/online/${encodeURIComponent(sid)}.json`, { method: 'DELETE' }).catch(() => {});
          }
        });
        online.sort((a, b) => (Number(b.lastSeen) || 0) - (Number(a.lastSeen) || 0));

        histArr.sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayCount = histArr.filter(h => (Number(h.ts) || 0) >= todayStart.getTime()).length;

        return { online, history: histArr, todayCount, firebaseOk, errorText };
      }

      async function loadTrafficMonitor() {
        if (!currentUser || currentUser.role !== 'admin') return;
        const snap = await fetchTrafficSnapshot();

        const stPill = $('trafficSyncStatus');
        if (stPill) {
          if (snap.firebaseOk) setStatusPill(stPill, 'online', 'Đồng bộ Firebase (toàn web)');
          else setStatusPill(stPill, 'local', snap.errorText ? `Lỗi Firebase (${snap.errorText})` : 'Chỉ dữ liệu máy này');
        }
        if ($('adminStatOnline')) $('adminStatOnline').textContent = String(snap.online.length);
        if ($('trafficOnlineCount')) $('trafficOnlineCount').textContent = String(snap.online.length);
        if ($('trafficTodayCount')) $('trafficTodayCount').textContent = String(snap.todayCount);
        if ($('trafficTotalCount')) $('trafficTotalCount').textContent = String(snap.history.length);

        const onBox = $('adminOnlineList');
        if (onBox) {
          onBox.innerHTML = '';
          if (snap.online.length === 0) {
            onBox.innerHTML = '<div class="empty-filter" style="padding:10px;">Chưa ghi nhận người đang online.</div>';
          } else {
            snap.online.forEach(u => {
              const row = document.createElement('div');
              row.className = 'admin-row';
              const info = document.createElement('div');
              info.className = 'admin-row-info';
              info.innerHTML = `<div class="admin-row-title"><span class="online-dot"></span><span></span> ${u.role === 'admin' ? '<span class="vip-badge">ADMIN</span>' : (u.vip ? '<span class="vip-badge">VIP</span>' : '')}</div>
                <div class="admin-row-sub">${u.device || ''}${u.host ? ' · ' + u.host : ''}${u.ip ? ' · IP: ' + u.ip : ''} · Màn hình: <strong>${u.screen || 'start'}</strong> · ${u.ageSec}s trước</div>`;
              info.querySelector('.admin-row-title span:nth-child(2)').textContent = u.name || 'Khách';
              row.appendChild(info);
              onBox.appendChild(row);
            });
          }
        }

        const histBox = $('adminVisitHistoryList');
        if (histBox) {
          histBox.innerHTML = '';
          if (snap.history.length === 0) {
            histBox.innerHTML = '<div class="empty-filter" style="padding:10px;">Chưa có lịch sử truy cập.</div>';
          } else {
            snap.history.slice(0, 80).forEach(h => {
              const row = document.createElement('div');
              row.className = 'admin-row';
              const info = document.createElement('div');
              info.className = 'admin-row-info';
              const tStr = h.ts ? new Date(h.ts).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
              info.innerHTML = `<div class="admin-row-title"><span></span> ${h.role === 'admin' ? '<span class="vip-badge">ADMIN</span>' : (h.vip ? '<span class="vip-badge">VIP</span>' : '')}</div>
                <div class="admin-row-sub">🕒 ${tStr} · ${h.device || ''}${h.host ? ' · ' + h.host : ''}${h.ip ? ' · IP: ' + h.ip : ''}${h.fp ? ' · FP: ' + h.fp : ''}</div>`;
              info.querySelector('.admin-row-title span:first-child').textContent = h.name || 'Khách';
              row.appendChild(info);
              histBox.appendChild(row);
            });
          }
        }
      }

      if ($('trafficRefreshBtn')) $('trafficRefreshBtn').addEventListener('click', loadTrafficMonitor);
      if ($('trafficClearHistoryBtn')) {
        $('trafficClearHistoryBtn').addEventListener('click', async () => {
          try { localStorage.removeItem(STORAGE_KEY_TRAFFIC_HIST); } catch (_) {}
          const base = getFirebaseBase();
          if (base) {
            await fetch(`${base}/traffic/history.json`, { method: 'DELETE' }).catch(() => {});
          }
          if (typeof adminLog === 'function') adminLog('warn', '[TRAFFIC] Admin đã xóa lịch sử truy cập.');
          loadTrafficMonitor();
        });
      }

      const _prevLoadAdminV154 = loadAdminData;
      loadAdminData = async function () {
        await _prevLoadAdminV154();
        await loadTrafficMonitor();
      };

      setTimeout(() => {
        recordVisitHistory();
        sendTrafficHeartbeat();
        setInterval(sendTrafficHeartbeat, 15000);
        trafficPollId = setInterval(() => {
          if (currentUser && currentUser.role === 'admin' && !adminScreen.classList.contains('hidden') && $('adminTabTraffic') && !$('adminTabTraffic').classList.contains('hidden')) {
            loadTrafficMonitor();
          }
        }, 10000);
      }, 600);

      // Restore guest data from cookies & check Top-3 VIP for guests too
      try {
        ensureGuestId();
        if (playerNameInput && !playerNameInput.value.trim()) {
          const cNm = getCookie('ls8_player_name');
          if (cNm) playerNameInput.value = cNm;
        }
        const cTheme = getCookie('ls8_theme_pref');
        if (cTheme === 'vip') currentThemePref = 'vip';
        syncGuestCookies();
        if (playerNameInput) {
          let _nameDebounce = null;
          playerNameInput.addEventListener('input', () => {
            clearTimeout(_nameDebounce);
            _nameDebounce = setTimeout(() => {
              const v = playerNameInput.value.trim();
              if (v) setCookie('ls8_player_name', v.slice(0, 28), 365);
              refreshTop3VipStatus();
            }, 500);
          });
        }
      } catch (_) {}

      // ===================== v16.0: MANUAL BAN HELPER & SCREEN HEARTBEAT HOOK =====================
      async function executeManualBan(bType, target, reason) {
        const base = getFirebaseBase();
        const payload = {
          reason: String(reason || 'Admin ban thủ công').slice(0, 200),
          bannedBy: currentUser ? currentUser.username : 'admin',
          bannedAt: Date.now()
        };
        if (bType === 'device') {
          if (base) await fetch(`${base}/bans/devices/${encodeURIComponent(target)}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, fp: target }) });
        } else if (bType === 'ip') {
          if (base) await fetch(`${base}/bans/ips/${encodeURIComponent(ipToKey(target))}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, ip: target }) });
        } else if (bType === 'user') {
          const ukey = normalizeUsername(target);
          if (base) {
            await fetch(`${base}/users/${encodeURIComponent(ukey)}/banned.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, username: ukey }) });
            try {
              const fpRes = await fetch(`${base}/users/${encodeURIComponent(ukey)}/lastFp.json`, { cache: 'no-store' });
              if (fpRes.ok) {
                const lastFp = await fpRes.json();
                if (lastFp && typeof lastFp === 'string') {
                  await fetch(`${base}/bans/devices/${encodeURIComponent(lastFp)}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, fp: lastFp, username: ukey }) });
                }
              }
            } catch (_) {}
          }
        }
        if (typeof adminLog === 'function') adminLog('warn', `[BAN] Manual ban ${bType}: ${target} (${payload.reason})`);
        if (typeof loadAdminData === 'function') loadAdminData();
      }

      // --- v21.0: ADMIN IP -> USED NAMES LOOKUP ---
      async function collectAllIpRecords(targetIp = null) {
        const map = new Map(); // ip -> { ip, banned: null|obj, names: Map<lowerName, info> }
        const ensureIp = ipStr => {
          const clean = String(ipStr || '').trim();
          if (!clean) return null;
          if (targetIp && clean !== targetIp) return null;
          if (!map.has(clean)) map.set(clean, { ip: clean, banned: null, names: new Map() });
          return map.get(clean);
        };
        const addHit = (ipStr, raw) => {
          const bucket = ensureIp(ipStr);
          if (!bucket || !raw) return;
          const nm = String(raw.name || raw.displayName || 'Khách').trim();
          if (!nm) return;
          const key = nm.toLowerCase();
          const ts = Number(raw.lastTs || raw.lastSeen || raw.ts || 0) || 0;
          const firstTs = Number(raw.firstTs || ts || 0) || 0;
          const prev = bucket.names.get(key);
          if (!prev) {
            bucket.names.set(key, {
              name: nm,
              role: raw.role || 'guest',
              vip: Boolean(raw.vip),
              count: Number(raw.count) || 1,
              firstTs,
              lastTs: ts,
              devices: new Set(raw.device ? [raw.device] : []),
              fps: new Set(raw.fp ? [raw.fp] : [])
            });
          } else {
            prev.count += Number(raw.count) || 1;
            if (ts > prev.lastTs) prev.lastTs = ts;
            if (firstTs && (!prev.firstTs || firstTs < prev.firstTs)) prev.firstTs = firstTs;
            if (raw.role === 'admin' || (raw.role === 'user' && prev.role === 'guest')) prev.role = raw.role;
            if (raw.vip) prev.vip = true;
            if (raw.device) prev.devices.add(raw.device);
            if (raw.fp) prev.fps.add(raw.fp);
          }
        };

        // 1. Local fallbacks
        try {
          const locHist = JSON.parse(localStorage.getItem(STORAGE_KEY_TRAFFIC_HIST) || '[]');
          if (Array.isArray(locHist)) locHist.forEach(e => addHit(e && e.ip, e));
        } catch (_) {}
        try {
          const locAliases = JSON.parse(localStorage.getItem(STORAGE_KEY_IP_NAMES) || '{}');
          Object.values(locAliases || {}).forEach(group => {
            Object.values(group || {}).forEach(e => addHit(e && e.ip, e));
          });
        } catch (_) {}

        // 2. Firebase RTDB sources
        const base = getFirebaseBase();
        if (base) {
          const fetchJson = async path => {
            try {
              const r = await fetch(`${base}${path}`, { cache: 'no-store' });
              return r.ok ? await r.json() : null;
            } catch (_) { return null; }
          };
          const [onlineData, histData, aliasData, banData] = await Promise.all([
            fetchJson('/traffic/online.json'),
            fetchJson('/traffic/history.json'),
            targetIp ? fetchJson(`/traffic/ipNames/${encodeURIComponent(ipToKey(targetIp))}.json`) : fetchJson('/traffic/ipNames.json'),
            targetIp ? fetchJson(`/bans/ips/${encodeURIComponent(ipToKey(targetIp))}.json`) : Promise.resolve(null)
          ]);
          if (onlineData && typeof onlineData === 'object') {
            Object.values(onlineData).forEach(e => addHit(e && e.ip, e));
          }
          if (histData && typeof histData === 'object') {
            Object.values(histData).forEach(e => addHit(e && e.ip, e));
          }
          if (aliasData && typeof aliasData === 'object') {
            if (targetIp) {
              Object.values(aliasData).forEach(e => addHit(e && e.ip ? e.ip : targetIp, e));
            } else {
              Object.values(aliasData).forEach(group => {
                if (group && typeof group === 'object') {
                  Object.values(group).forEach(e => addHit(e && e.ip, e));
                }
              });
            }
          }
          if (targetIp && banData) {
            const bucket = ensureIp(targetIp);
            if (bucket) bucket.banned = banData;
          }
        }
        return map;
      }

      function formatShortTs(ts) {
        if (!ts) return '—';
        try { return new Date(ts).toLocaleString('vi-VN'); } catch (_) { return '—'; }
      }

      async function runAdminIpLookup(ipInput) {
        if (!currentUser || currentUser.role !== 'admin') return;
        const ip = String(ipInput || ($('adminIpLookupInput') && $('adminIpLookupInput').value) || '').trim();
        const statusEl = $('adminIpLookupStatus');
        const resEl = $('adminIpLookupResults');
        if (!ip) {
          if (statusEl) { statusEl.style.color = 'var(--danger)'; statusEl.textContent = 'Vui lòng nhập địa chỉ IP cần dò.'; }
          return;
        }
        if ($('adminIpLookupInput')) $('adminIpLookupInput').value = ip;
        if (statusEl) { statusEl.style.color = 'var(--info)'; statusEl.textContent = `⏳ Đang dò lịch sử tên cho IP ${ip}...`; }
        if (resEl) resEl.innerHTML = '';

        const records = await collectAllIpRecords(ip);
        const bucket = records.get(ip);
        if (!bucket || bucket.names.size === 0) {
          if (statusEl) { statusEl.style.color = 'var(--warn)'; statusEl.textContent = `Không tìm thấy tên nào gắn với IP ${ip}.`; }
          if (bucket && bucket.banned && resEl) {
            const bDiv = document.createElement('div');
            bDiv.className = 'empty-filter';
            bDiv.style.cssText = 'padding:10px; color:var(--danger);';
            bDiv.textContent = `⛔ IP này đang bị Ban (Lý do: ${bucket.banned.reason || 'Không rõ'}).`;
            resEl.appendChild(bDiv);
          }
          return;
        }

        const list = Array.from(bucket.names.values()).sort((a, b) => (b.lastTs || 0) - (a.lastTs || 0));
        if (statusEl) {
          statusEl.style.color = 'var(--correct)';
          statusEl.textContent = `✅ Tìm thấy ${list.length} tên khác nhau đã từng dùng trên IP ${ip}${bucket.banned ? ' · ⛔ ĐANG BỊ BAN' : ''}.`;
        }

        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex; flex-direction:column; gap:8px;';

        const headBar = document.createElement('div');
        headBar.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; align-items:center;';
        const banBtn = document.createElement('button');
        banBtn.type = 'button';
        banBtn.className = 'btn-xs danger';
        banBtn.textContent = `⛔ Ban IP ${ip}`;
        banBtn.addEventListener('click', () => {
          if ($('adminManualBanType')) $('adminManualBanType').value = 'ip';
          if ($('adminManualBanTarget')) $('adminManualBanTarget').value = ip;
          if ($('adminManualBanReason')) $('adminManualBanReason').value = `Dùng nhiều tên (${list.slice(0, 3).map(x => x.name).join(', ')})`;
          if ($('adminManualBanTarget')) $('adminManualBanTarget').focus();
        });
        headBar.appendChild(banBtn);
        wrap.appendChild(headBar);

        list.forEach(item => {
          const row = document.createElement('div');
          row.style.cssText = 'padding:10px 12px; border-radius:10px; border:1px solid var(--border); background:var(--surface-soft); font-size:0.84rem;';
          const roleLbl = item.role === 'admin' ? '👑 Admin' : (item.role === 'user' ? '👤 Thành viên' : '🚶 Khách');
          const vipTag = item.vip ? ' · 👑 VIP' : '';
          const title = document.createElement('div');
          title.style.cssText = 'font-weight:800; margin-bottom:3px; word-break:break-word;';
          title.textContent = `${item.name}  `;
          const badge = document.createElement('span');
          badge.className = 'toggle-sub';
          badge.textContent = `(${roleLbl}${vipTag} · ${item.count} lần ghi nhận)`;
          title.appendChild(badge);
          const meta = document.createElement('div');
          meta.className = 'toggle-sub';
          const devs = Array.from(item.devices).slice(0, 3).join(', ') || '—';
          const fps = Array.from(item.fps).slice(0, 3).join(', ') || '—';
          meta.textContent = `Lần cuối: ${formatShortTs(item.lastTs)} · Lần đầu: ${formatShortTs(item.firstTs)} · Thiết bị: ${devs} · FP: ${fps}`;
          row.appendChild(title);
          row.appendChild(meta);
          wrap.appendChild(row);
        });

        if (resEl) resEl.appendChild(wrap);
      }

      async function loadAllKnownIpsForAdmin() {
        if (!currentUser || currentUser.role !== 'admin') return;
        const statusEl = $('adminIpLookupStatus');
        const listEl = $('adminIpKnownList');
        if (statusEl) { statusEl.style.color = 'var(--info)'; statusEl.textContent = '⏳ Đang tổng hợp danh sách IP từ lịch sử...'; }
        if (listEl) listEl.innerHTML = '';
        const records = await collectAllIpRecords(null);
        const ips = Array.from(records.values()).sort((a, b) => b.names.size - a.names.size);
        if (!ips.length) {
          if (statusEl) { statusEl.style.color = 'var(--warn)'; statusEl.textContent = 'Chưa có IP nào được ghi nhận trong lịch sử.'; }
          return;
        }
        if (statusEl) { statusEl.style.color = 'var(--correct)'; statusEl.textContent = `📋 Có ${ips.length} IP được ghi nhận. Nhấn vào 1 IP để xem chi tiết tên đã dùng:`; }
        ips.forEach(entry => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pill-btn';
          btn.style.fontSize = '0.78rem';
          btn.textContent = `${entry.ip} (${entry.names.size} tên)`;
          btn.addEventListener('click', () => runAdminIpLookup(entry.ip));
          if (listEl) listEl.appendChild(btn);
        });
      }

      if ($('adminIpLookupBtn')) $('adminIpLookupBtn').addEventListener('click', () => runAdminIpLookup());
      if ($('adminIpLookupInput')) $('adminIpLookupInput').addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); runAdminIpLookup(); }
      });
      if ($('adminIpListAllBtn')) $('adminIpListAllBtn').addEventListener('click', loadAllKnownIpsForAdmin);

      if ($('adminManualBanBtn')) {
        $('adminManualBanBtn').addEventListener('click', async () => {
          const bType = $('adminManualBanType').value;
          const target = ($('adminManualBanTarget').value || '').trim();
          const reason = ($('adminManualBanReason').value || '').trim() || 'Admin ban thủ công';
          const msgEl = $('adminManualBanMsg');
          if (!target) {
            msgEl.style.color = 'var(--danger)';
            msgEl.textContent = 'Vui lòng nhập giá trị cần ban (Fingerprint / IP / username).';
            return;
          }
          $('adminManualBanBtn').disabled = true;
          try {
            await executeManualBan(bType, target, reason);
            msgEl.style.color = 'var(--correct)';
            msgEl.textContent = `✅ Đã ban ${bType}: ${target}`;
            $('adminManualBanTarget').value = '';
            $('adminManualBanReason').value = '';
          } catch (_) {
            msgEl.style.color = 'var(--danger)';
            msgEl.textContent = 'Có lỗi khi gửi lệnh ban lên Firebase.';
          } finally {
            $('adminManualBanBtn').disabled = false;
          }
        });
      }

      const _prevShowScreenV16 = showScreen;
      showScreen = function (name) {
        _prevShowScreenV16(name);
        if (typeof sendTrafficHeartbeat === 'function') sendTrafficHeartbeat();
      };

      // ===================== v17.0: ADMIN LEADERBOARD ALERTS & DIRECT MESSAGES (DM + REPLY) =====================
      const STORAGE_KEY_LOCAL_DMS = 'ls8_local_dms_v16';
      const STORAGE_KEY_DM_DISMISSED = 'ls8_dm_dismissed_v16';
      let _lbWatchSeeded = false;
      const _lbWatchKnownKeys = new Set();
      const _lbWatchBestRank = {};
      let _dmWatchSeeded = false;
      const _dmSeenReplies = new Set();
      let _activeDmKey = null;
      let _activeDmObj = null;

      function showAdminToast(title, body, variant = 'lb') {
        if (!currentUser || currentUser.role !== 'admin') return;
        const stack = $('adminToastStack');
        if (!stack) return;
        while (stack.children.length >= 5) {
          stack.removeChild(stack.firstChild);
        }
        const card = document.createElement('div');
        card.className = `admin-toast ${variant}`;
        const content = document.createElement('div');
        content.style.flex = '1';
        content.style.minWidth = '0';
        const t = document.createElement('div');
        t.className = 'admin-toast-title';
        t.textContent = title;
        const b = document.createElement('div');
        b.className = 'admin-toast-body';
        b.textContent = body;
        content.appendChild(t);
        content.appendChild(b);

        const x = document.createElement('button');
        x.type = 'button';
        x.className = 'admin-toast-close';
        x.setAttribute('aria-label', 'Đóng');
        x.textContent = '✕';
        x.addEventListener('click', () => card.remove());

        card.appendChild(content);
        card.appendChild(x);
        stack.appendChild(card);

        setTimeout(() => {
          if (card.parentNode) card.remove();
        }, 8000);
      }

      // Admin-only real-time Leaderboard Change Watcher
      async function pollLeaderboardChangesForAdmin() {
        if (!currentUser || currentUser.role !== 'admin') return;
        const endpoint = getFirebaseEndpoint();
        if (!endpoint) return;
        try {
          const res = await fetch(endpoint, { cache: 'no-store' });
          if (!res.ok) return;
          const data = await res.json();
          if (!data || typeof data !== 'object') return;
          const entriesWithKeys = Object.entries(data).map(([k, v]) => ({ key: k, entry: normalizeEntry(v) }));

          if (!_lbWatchSeeded) {
            entriesWithKeys.forEach(({ key, entry }) => _lbWatchKnownKeys.add(key));
            // Seed current best rank per (subject|topic|name)
            const groups = {};
            entriesWithKeys.forEach(item => {
              const gKey = `${item.entry.subject || 'su'}|${item.entry.topic || 'all'}`;
              if (!groups[gKey]) groups[gKey] = [];
              groups[gKey].push(item);
            });
            Object.entries(groups).forEach(([gKey, list]) => {
              const sorted = sortEntries(list.map(x => x.entry));
              const ranks = computeCompetitionRanks(sorted);
              sorted.forEach((e, i) => {
                const nm = normalizeMatchName(e.name);
                const rKey = `${gKey}|${nm}`;
                if (!_lbWatchBestRank[rKey] || ranks[i] < _lbWatchBestRank[rKey]) {
                  _lbWatchBestRank[rKey] = ranks[i];
                }
              });
            });
            _lbWatchSeeded = true;
            return;
          }

          const newItems = entriesWithKeys.filter(x => !_lbWatchKnownKeys.has(x.key));
          if (newItems.length === 0) return;

          // Group all entries to compute exact competition ranks
          const groups = {};
          entriesWithKeys.forEach(item => {
            const gKey = `${item.entry.subject || 'su'}|${item.entry.topic || 'all'}`;
            if (!groups[gKey]) groups[gKey] = [];
            groups[gKey].push(item);
          });

          newItems.forEach(({ key, entry }) => {
            _lbWatchKnownKeys.add(key);
            const gKey = `${entry.subject || 'su'}|${entry.topic || 'all'}`;
            const list = groups[gKey] || [];
            const sorted = sortEntries(list.map(x => x.entry));
            const ranks = computeCompetitionRanks(sorted);
            const idx = sorted.findIndex(e => e.timestamp === entry.timestamp && e.name === entry.name && e.score === entry.score);
            const rankNum = idx >= 0 ? ranks[idx] : sorted.length;
            const sMeta = SUBJECT_CONFIG[entry.subject || 'su'] || SUBJECT_CONFIG.su;
            const rKey = `${gKey}|${normalizeMatchName(entry.name)}`;
            const prevRank = _lbWatchBestRank[rKey];
            if (!prevRank || rankNum < prevRank) _lbWatchBestRank[rKey] = rankNum;

            const changeNote = prevRank && prevRank !== rankNum
              ? (rankNum < prevRank ? ` (tăng từ #${prevRank} → #${rankNum})` : ` (tốt nhất: #${prevRank})`)
              : '';
            const title = `🏆 ${entry.name} đạt hạng #${rankNum}${changeNote}`;
            const body = `${entry.score}/${entry.total} · ${formatAvgTime(entry.avgTime)}s/câu · ${sMeta.icon} ${sMeta.label} (${entry.topic === 'all' ? 'Tất cả' : entry.topic})`;
            showAdminToast(title, body, 'lb');
            if (typeof adminLog === 'function') adminLog('ok', `[BXH] ${title} — ${body}`);
            playTone(880, 0.12, 'sine', 0.05);
          });
        } catch (_) {}
      }

      // Direct Messages (Admin -> Player + Player Reply)
      function getDismissedDmSet() {
        try {
          const arr = JSON.parse(localStorage.getItem(STORAGE_KEY_DM_DISMISSED) || '[]');
          return new Set(Array.isArray(arr) ? arr : []);
        } catch (_) { return new Set(); }
      }

      function addDismissedDm(key) {
        const s = getDismissedDmSet();
        s.add(key);
        try { localStorage.setItem(STORAGE_KEY_DM_DISMISSED, JSON.stringify(Array.from(s).slice(-100))); } catch (_) {}
      }

      async function fetchAllDms() {
        const base = getFirebaseBase();
        let map = {};
        if (base) {
          try {
            const res = await fetch(`${base}/direct_messages.json`, { cache: 'no-store' });
            if (res.ok) map = (await res.json()) || {};
          } catch (_) {}
        }
        try {
          const local = JSON.parse(localStorage.getItem(STORAGE_KEY_LOCAL_DMS) || '{}') || {};
          map = { ...local, ...map };
        } catch (_) {}
        return map;
      }

      async function sendAdminDm(target, text) {
        const cleanTo = String(target || '').trim().slice(0, 40);
        const cleanText = String(text || '').trim().slice(0, 300);
        if (!cleanTo || !cleanText) return false;
        const fromName = currentUser ? currentUser.displayName : 'Admin';
        const payload = {
          to: cleanTo,
          from: fromName,
          text: cleanText,
          ts: { '.sv': 'timestamp' },
          read: false
        };
        const base = getFirebaseBase();
        let savedKey = 'dm_' + Date.now().toString(36);
        if (base) {
          const res = await fetch(`${base}/direct_messages.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            const out = await res.json();
            if (out && out.name) savedKey = out.name;
          }
        }
        try {
          const local = JSON.parse(localStorage.getItem(STORAGE_KEY_LOCAL_DMS) || '{}') || {};
          local[savedKey] = { ...payload, ts: Date.now() };
          localStorage.setItem(STORAGE_KEY_LOCAL_DMS, JSON.stringify(local));
        } catch (_) {}
        if (typeof adminLog === 'function') adminLog('ok', `[DM] Đã gửi tới "${cleanTo}": ${cleanText}`);
        await renderAdminDmHistory();
        return true;
      }

      async function renderAdminDmHistory() {
        const box = $('adminDmHistoryList');
        if (!box || !currentUser || currentUser.role !== 'admin') return;
        const map = await fetchAllDms();
        const entries = Object.entries(map || {}).filter(([, v]) => v && v.text);
        entries.sort((a, b) => (Number(b[1].ts) || 0) - (Number(a[1].ts) || 0));
        box.innerHTML = '';
        if (entries.length === 0) {
          box.innerHTML = '<div class="empty-filter" style="padding:10px;">Chưa có tin nhắn nào.</div>';
          return;
        }
        entries.slice(0, 30).forEach(([k, dm]) => {
          const card = document.createElement('div');
          card.className = 'dm-thread';
          const tStr = dm.ts ? new Date(dm.ts).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
          const head = document.createElement('div');
          head.style.cssText = 'display:flex; justify-content:space-between; gap:6px; font-weight:700; margin-bottom:2px;';
          const left = document.createElement('span');
          left.textContent = `→ ${dm.to} ${dm.read ? '✓' : '• Chưa đọc'}`;
          const right = document.createElement('span');
          right.className = 'toggle-sub';
          right.textContent = tStr;
          head.appendChild(left);
          head.appendChild(right);

          const body = document.createElement('div');
          body.textContent = dm.text;
          card.appendChild(head);
          card.appendChild(body);

          if (dm.replies && typeof dm.replies === 'object') {
            Object.values(dm.replies)
              .sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0))
              .forEach(rep => {
                const rDiv = document.createElement('div');
                rDiv.className = 'dm-reply-item';
                const rt = rep.ts ? new Date(rep.ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
                const rStrong = document.createElement('strong');
                rStrong.textContent = `💬 ${rep.sender || dm.to}: `;
                const rSpan = document.createElement('span');
                rSpan.textContent = rep.text || '';
                const rTime = document.createElement('span');
                rTime.className = 'toggle-sub';
                rTime.style.marginLeft = '6px';
                rTime.textContent = rt;
                rDiv.appendChild(rStrong);
                rDiv.appendChild(rSpan);
                rDiv.appendChild(rTime);
                card.appendChild(rDiv);
              });
          }
          box.appendChild(card);
        });
      }

      function doesDmMatchMe(dm) {
        if (!dm || !dm.to) return false;
        const target = String(dm.to).trim().replace(/^@/, '').toLowerCase();
        if (!target) return false;
        const candidates = new Set();
        if (currentUser) {
          if (currentUser.username) candidates.add(String(currentUser.username).trim().toLowerCase());
          if (currentUser.displayName) candidates.add(normalizeMatchName(currentUser.displayName));
        }
        if (playerNameInput && playerNameInput.value.trim()) {
          candidates.add(normalizeMatchName(playerNameInput.value));
        }
        if (typeof getCookie === 'function') {
          const cNm = getCookie('ls8_player_name');
          if (cNm) candidates.add(normalizeMatchName(cNm));
        }
        const fp = (currentDeviceFp || (typeof computeDeviceFingerprint === 'function' ? computeDeviceFingerprint() : '')).toLowerCase();
        if (fp) candidates.add(fp);
        return candidates.has(target);
      }

      async function pollDirectMessages() {
        const map = await fetchAllDms();
        const entries = Object.entries(map || {}).filter(([, v]) => v && v.text);
        const isAdm = Boolean(currentUser && currentUser.role === 'admin');

        // 1. Admin Reply Watcher
        if (isAdm) {
          let hasNewReply = false;
          entries.forEach(([dmKey, dm]) => {
            if (!dm.replies || typeof dm.replies !== 'object') return;
            Object.entries(dm.replies).forEach(([rKey, rep]) => {
              const uid = `${dmKey}:${rKey}`;
              if (!_dmWatchSeeded) {
                _dmSeenReplies.add(uid);
              } else if (!_dmSeenReplies.has(uid)) {
                _dmSeenReplies.add(uid);
                hasNewReply = true;
                showAdminToast(`💬 Phản hồi từ ${rep.sender || dm.to}`, rep.text || '', 'reply');
                if (typeof adminLog === 'function') adminLog('ok', `[DM REPLY] ${rep.sender || dm.to}: ${rep.text || ''}`);
                playTone(760, 0.14, 'sine', 0.06);
              }
            });
          });
          _dmWatchSeeded = true;
          if (hasNewReply) renderAdminDmHistory();
        }

        // 2. Player DM Receiver (works for both logged-in users & guests!)
        const dismissed = getDismissedDmSet();
        const banner = $('playerDmBanner');
        if (!banner || !banner.classList.contains('hidden')) return;

        const matching = entries
          .filter(([k, dm]) => !dm.read && !dismissed.has(k) && doesDmMatchMe(dm))
          .sort((a, b) => (Number(a[1].ts) || 0) - (Number(b[1].ts) || 0));

        if (matching.length > 0) {
          const [key, dm] = matching[0];
          _activeDmKey = key;
          _activeDmObj = dm;
          $('playerDmSender').textContent = `Tin nhắn từ ${dm.from || 'Admin'}`;
          $('playerDmText').textContent = dm.text || '';
          $('playerDmReplyInput').value = '';
          $('playerDmStatus').textContent = '';
          banner.classList.remove('hidden');
          playTone(680, 0.12, 'sine', 0.06);
        }
      }

      if ($('adminDmSendBtn')) {
        $('adminDmSendBtn').addEventListener('click', async () => {
          const target = ($('adminDmTargetInput').value || '').trim();
          const text = ($('adminDmTextInput').value || '').trim();
          const st = $('adminDmStatus');
          if (!target || !text) {
            st.style.color = 'var(--danger)';
            st.textContent = 'Vui lòng nhập người nhận và nội dung tin nhắn.';
            return;
          }
          $('adminDmSendBtn').disabled = true;
          try {
            await sendAdminDm(target, text);
            st.style.color = 'var(--correct)';
            st.textContent = `✅ Đã gửi "${text}" tới ${target}`;
            $('adminDmTextInput').value = '';
          } catch (_) {
            st.style.color = 'var(--danger)';
            st.textContent = 'Lỗi khi gửi tin nhắn.';
          } finally {
            $('adminDmSendBtn').disabled = false;
          }
        });
      }
      if ($('adminDmRefreshBtn')) $('adminDmRefreshBtn').addEventListener('click', renderAdminDmHistory);
      if ($('adminDmClearBtn')) {
        $('adminDmClearBtn').addEventListener('click', async () => {
          try { localStorage.removeItem(STORAGE_KEY_LOCAL_DMS); } catch (_) {}
          const base = getFirebaseBase();
          if (base) await fetch(`${base}/direct_messages.json`, { method: 'DELETE' }).catch(() => {});
          renderAdminDmHistory();
        });
      }

      if ($('playerDmCloseBtn')) {
        $('playerDmCloseBtn').addEventListener('click', async () => {
          $('playerDmBanner').classList.add('hidden');
          if (_activeDmKey) {
            addDismissedDm(_activeDmKey);
            const base = getFirebaseBase();
            if (base && !_activeDmKey.startsWith('dm_')) {
              fetch(`${base}/direct_messages/${encodeURIComponent(_activeDmKey)}/read.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(true)
              }).catch(() => {});
            }
          }
          _activeDmKey = null;
          _activeDmObj = null;
        });
      }

      if ($('playerDmReplyForm')) {
        $('playerDmReplyForm').addEventListener('submit', async e => {
          e.preventDefault();
          const txt = ($('playerDmReplyInput').value || '').trim();
          const st = $('playerDmStatus');
          if (!txt || !_activeDmKey) return;
          const sender = currentUser
            ? `${currentUser.displayName} (@${currentUser.username})`
            : ((playerNameInput && playerNameInput.value.trim()) || (_activeDmObj && _activeDmObj.to) || 'Người chơi');
          const replyPayload = {
            sender: String(sender).slice(0, 42),
            text: txt.slice(0, 250),
            ts: { '.sv': 'timestamp' }
          };
          $('playerDmReplyBtn').disabled = true;
          try {
            const base = getFirebaseBase();
            if (base && !_activeDmKey.startsWith('dm_')) {
              await fetch(`${base}/direct_messages/${encodeURIComponent(_activeDmKey)}/replies.json`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(replyPayload)
              });
              await fetch(`${base}/direct_messages/${encodeURIComponent(_activeDmKey)}/read.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(true)
              });
            }
            addDismissedDm(_activeDmKey);
            st.style.color = 'var(--correct)';
            st.textContent = '✅ Đã gửi phản hồi tới Admin!';
            $('playerDmReplyInput').value = '';
            setTimeout(() => {
              $('playerDmBanner').classList.add('hidden');
              _activeDmKey = null;
              _activeDmObj = null;
            }, 1400);
          } catch (_) {
            st.style.color = 'var(--danger)';
            st.textContent = 'Không gửi được phản hồi, vui lòng thử lại.';
          } finally {
            $('playerDmReplyBtn').disabled = false;
          }
        });
      }

      // Hook DM history refresh into loadAdminData
      const _prevLoadAdminV17 = loadAdminData;
      loadAdminData = async function () {
        await _prevLoadAdminV17();
        await renderAdminDmHistory();
      };

      // Start background polling loops
      setTimeout(() => {
        pollLeaderboardChangesForAdmin();
        pollDirectMessages();
        setInterval(pollLeaderboardChangesForAdmin, 12000);
        setInterval(pollDirectMessages, 8000);
      }, 1500);

// ===== study-essay.js =====
      // ===================== v18.0: TRUE/FALSE BANK (80) & AI ESSAY GRADER (VĂN + HÓA) =====================
      const TRUE_FALSE_BANK = [{"id": 1, "subject": "su", "topic": "Bài 4", "q": "Từ nửa sau thế kỉ XVI, nhiều nước thực dân phương Tây như Bồ Đào Nha, Tây Ban Nha, Hà Lan, Anh, Pháp đã lần lượt xâm nhập Đông Nam Á.", "ans": true, "exp": ""}, {"id": 2, "subject": "su", "topic": "Bài 4", "q": "Đến giữa thế kỉ XIX, toàn bộ các nước Đông Nam Á đều giữ vững được độc lập, chưa có nước nào bị phương Tây đô hộ.", "ans": false, "exp": ""}, {"id": 3, "subject": "su", "topic": "Bài 4", "q": "Trong quá trình cai trị, thực dân phương Tây thường dùng thủ đoạn \"chia để trị\", làm suy yếu các vương quốc phong kiến Đông Nam Á.", "ans": true, "exp": ""}, {"id": 4, "subject": "su", "topic": "Bài 4", "q": "Thực dân phương Tây xâm chiếm Đông Nam Á chủ yếu nhằm mục đích giúp nhân dân bản địa thoát khỏi nghèo nàn, lạc hậu.", "ans": false, "exp": ""}, {"id": 5, "subject": "su", "topic": "Bài 4", "q": "Dưới ách đô hộ của thực dân phương Tây, nông dân Đông Nam Á bị bần cùng hóa vì mất ruộng đất và chịu sưu cao thuế nặng.", "ans": true, "exp": ""}, {"id": 6, "subject": "su", "topic": "Bài 4", "q": "Phi-líp-pin là thuộc địa sớm của thực dân Tây Ban Nha ở khu vực Đông Nam Á.", "ans": true, "exp": ""}, {"id": 7, "subject": "su", "topic": "Bài 4", "q": "Nhân dân các nước Đông Nam Á hoàn toàn cam chịu ách đô hộ, không có cuộc đấu tranh nào nổ ra trước giữa thế kỉ XIX.", "ans": false, "exp": ""}, {"id": 8, "subject": "su", "topic": "Bài 4", "q": "Cuộc khởi nghĩa của Hoàng thân Đi-pô-nê-gô-rô (1825–1830) diễn ra tại đảo Gia-va nhằm chống lại thực dân Hà Lan.", "ans": true, "exp": ""}, {"id": 9, "subject": "su", "topic": "Bài 4", "q": "Ở Mi-an-ma, nhân dân đã anh dũng đứng lên đấu tranh chống lại sự xâm lược của thực dân Anh từ nửa đầu thế kỉ XIX.", "ans": true, "exp": ""}, {"id": 10, "subject": "su", "topic": "Bài 4", "q": "Chính sách văn hóa của thực dân phương Tây luôn ưu tiên phát triển đồng bộ nền giáo dục truyền thống của người dân bản xứ.", "ans": false, "exp": ""}, {"id": 11, "subject": "su", "topic": "Bài 5", "q": "Vương triều Mạc được thành lập năm 1527 khi Mạc Đăng Dung ép vua Lê nhường ngôi, sử cũ gọi là Bắc triều.", "ans": true, "exp": ""}, {"id": 12, "subject": "su", "topic": "Bài 5", "q": "Nam triều do Nguyễn Kim thành lập năm 1533 tại vùng đất Gia Định (Nam Bộ).", "ans": false, "exp": ""}, {"id": 13, "subject": "su", "topic": "Bài 5", "q": "Cuộc xung đột Nam – Bắc triều kết thúc vào năm 1592 khi lực lượng Nam triều chiếm lại Thăng Long, nhà Mạc rút lên Cao Bằng.", "ans": true, "exp": ""}, {"id": 14, "subject": "su", "topic": "Bài 5", "q": "Di tích thành nhà Mạc ở Cao Bằng và Lạng Sơn gắn liền với lịch sử cuộc xung đột Nam – Bắc triều.", "ans": true, "exp": ""}, {"id": 15, "subject": "su", "topic": "Bài 5", "q": "Cả họ Trịnh và họ Nguyễn đều mượn danh nghĩa \"Phù Lê\" nhưng thực chất là tranh giành quyền lực tối cao.", "ans": true, "exp": ""}, {"id": 16, "subject": "su", "topic": "Bài 5", "q": "Trong suốt 45 năm xung đột (1627–1672), quân Trịnh đã đánh chiếm được toàn bộ Đàng Trong của họ Nguyễn.", "ans": false, "exp": ""}, {"id": 17, "subject": "su", "topic": "Bài 5", "q": "Hai họ Trịnh – Nguyễn đã giao chiến 7 lần lớn bất phân thắng bại trước khi tạm ngừng chiến vào năm 1672.", "ans": true, "exp": ""}, {"id": 18, "subject": "su", "topic": "Bài 5", "q": "Sông Gianh trở thành ranh giới chia cắt Đại Việt thành Đàng Ngoài (chúa Trịnh) và Đàng Trong (chúa Nguyễn) kéo dài hơn một thế kỉ.", "ans": true, "exp": ""}, {"id": 19, "subject": "su", "topic": "Bài 5", "q": "Cuộc xung đột Trịnh – Nguyễn không gây ra tổn thất nào về sức người, sức của đối với nhân dân hai miền.", "ans": false, "exp": ""}, {"id": 20, "subject": "su", "topic": "Bài 5", "q": "Nhờ có hệ thống Lũy Thầy vững chắc, quân Nguyễn đã nhiều lần đẩy lùi các đợt tấn công của quân Trịnh.", "ans": true, "exp": ""}, {"id": 21, "subject": "su", "topic": "Bài 6", "q": "Nguyễn Hoàng vào trấn thủ Thuận Hóa năm 1558 được xem là điểm khởi đầu quan trọng của công cuộc khai phá vùng đất phía Nam.", "ans": true, "exp": ""}, {"id": 22, "subject": "su", "topic": "Bài 6", "q": "Các chúa Nguyễn nghiêm cấm hoàn toàn việc di dân và khai khẩn đất hoang ở khu vực Nam Bộ.", "ans": false, "exp": ""}, {"id": 23, "subject": "su", "topic": "Bài 6", "q": "Năm 1698, Thống suất Nguyễn Hữu Cảnh vào kinh lược phía Nam và đặt phủ Gia Định, xác lập bộ máy hành chính tại đây.", "ans": true, "exp": ""}, {"id": 24, "subject": "su", "topic": "Bài 6", "q": "Vùng đất Hà Tiên được Mạc Cửu khai phá và dâng lên chúa Nguyễn vào đầu thế kỉ XVIII.", "ans": true, "exp": ""}, {"id": 25, "subject": "su", "topic": "Bài 6", "q": "Các chúa Nguyễn chưa từng quan tâm đến việc xác lập chủ quyền đối với hai quần đảo Hoàng Sa và Trường Sa.", "ans": false, "exp": ""}, {"id": 26, "subject": "su", "topic": "Bài 6", "q": "Đội Hoàng Sa và đội Bắc Hải hằng năm vượt biển ra Hoàng Sa, Trường Sa để khai thác hải sản và kiểm soát biển đảo.", "ans": true, "exp": ""}, {"id": 27, "subject": "su", "topic": "Bài 6", "q": "Đến cuối thế kỉ XVIII, phần lớn vùng đất Nam Bộ (đồng bằng sông Cửu Long) đã được khai phá và trở thành vựa lúa trù phú.", "ans": true, "exp": ""}, {"id": 28, "subject": "su", "topic": "Bài 6", "q": "Công cuộc khai phá phía Nam chỉ do quân đội triều đình thực hiện, hoàn toàn không có sự tham gia của người dân lao động.", "ans": false, "exp": ""}, {"id": 29, "subject": "su", "topic": "Bài 6", "q": "Quá trình cộng cư giữa người Việt với người Chăm, người Khơ-me và người Hoa đã làm phong phú thêm đời sống văn hóa Nam Bộ.", "ans": true, "exp": ""}, {"id": 30, "subject": "su", "topic": "Bài 6", "q": "Công cuộc khai phá vùng đất phía Nam đã góp phần định hình lãnh thổ Việt Nam thống nhất từ Bắc chí Nam.", "ans": true, "exp": ""}, {"id": 31, "subject": "su", "topic": "Bài 7", "q": "Giữa thế kỉ XVIII, chính quyền vua Lê – chúa Trịnh ở Đàng Ngoài lâm vào khủng hoảng, mục nát nghiêm trọng.", "ans": true, "exp": ""}, {"id": 32, "subject": "su", "topic": "Bài 7", "q": "Đời sống nhân dân Đàng Ngoài giữa thế kỉ XVIII vô cùng ấm no, ổn định, không có nạn đói hay mất mùa.", "ans": false, "exp": ""}, {"id": 33, "subject": "su", "topic": "Bài 7", "q": "Khởi nghĩa Nguyễn Hữu Cầu (1741–1751) hoạt động mạnh ở vùng đồng bằng Bắc Bộ và Thanh – Nghệ, từng uy hiếp Thăng Long.", "ans": true, "exp": ""}, {"id": 34, "subject": "su", "topic": "Bài 7", "q": "Cuộc khởi nghĩa của Hoàng Công Chất (1739–1769) có căn cứ vững chắc ở vùng núi Tây Bắc (Điện Biên ngày nay).", "ans": true, "exp": ""}, {"id": 35, "subject": "su", "topic": "Bài 7", "q": "Tất cả các cuộc khởi nghĩa nông dân ở Đàng Ngoài thế kỉ XVIII đều giành thắng lợi và lập ra triều đại mới.", "ans": false, "exp": ""}, {"id": 36, "subject": "su", "topic": "Bài 7", "q": "Khởi nghĩa Nguyễn Danh Phương (1740–1751) diễn ra chủ yếu tại vùng núi Tam Đảo – Sơn Tây – Tuyên Quang.", "ans": true, "exp": ""}, {"id": 37, "subject": "su", "topic": "Bài 7", "q": "Lê Duy Mật là một tôn thất nhà Lê khởi nghĩa chống lại sự chuyên quyền của họ Trịnh (1738–1770).", "ans": true, "exp": ""}, {"id": 38, "subject": "su", "topic": "Bài 7", "q": "Sau phong trào nông dân, chính quyền chúa Trịnh hoàn toàn không phải thực hiện bất kì chính sách nhượng bộ nào.", "ans": false, "exp": ""}, {"id": 39, "subject": "su", "topic": "Bài 7", "q": "Tuy bị đàn áp, phong trào nông dân Đàng Ngoài đã thể hiện tinh thần đấu tranh bất khuất, ý chí chống áp bức của nhân dân.", "ans": true, "exp": ""}, {"id": 40, "subject": "su", "topic": "Bài 7", "q": "Sự suy yếu của chính quyền chúa Trịnh sau các cuộc khởi nghĩa nông dân đã tạo điều kiện thuận lợi cho phong trào Tây Sơn sau này phát triển ra Bắc.", "ans": true, "exp": ""}, {"id": 41, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Việt Nam có mạng lưới sông ngòi dày đặc, phân bố rộng khắp trên đất liền với 2 360 con sông có chiều dài trên 10 km.", "ans": true, "exp": "Số liệu theo SGK là 2 360 con sông dài trên 10 km."}, {"id": 42, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Phần lớn sông ngòi nước ta là các con sông lớn và rất dài.", "ans": false, "exp": "Khoảng 93% các sông ở nước ta là sông nhỏ và ngắn."}, {"id": 43, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Hai hướng chảy chính của sông ngòi Việt Nam là hướng tây bắc – đông nam và hướng vòng cung.", "ans": true, "exp": "Ví dụ sông Hồng, sông Đà chảy hướng tây bắc – đông nam; sông Gâm, sông Lục Nam chảy hướng vòng cung."}, {"id": 44, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Chế độ dòng chảy của sông ngòi nước ta điều hòa quanh năm, không có sự phân mùa rõ rệt.", "ans": false, "exp": "Do ảnh hưởng của khí hậu nhiệt đới gió mùa, sông ngòi nước ta có hai mùa rõ rệt là mùa lũ và mùa cạn."}, {"id": 45, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Trung bình lượng nước trong mùa lũ chiếm khoảng 70 – 80% tổng lượng nước cả năm của sông ngòi Việt Nam.", "ans": true, "exp": "Mùa lũ chỉ kéo dài 4 – 5 tháng nhưng tập trung phần lớn lượng nước cả năm."}, {"id": 46, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Tổng lượng nước của sông ngòi nước ta rất ít, dưới 200 tỉ m³/năm.", "ans": false, "exp": "Sông ngòi nước ta nhiều nước, hơn 800 tỉ m³/năm."}, {"id": 47, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Tổng lượng phù sa của sông ngòi Việt Nam khoảng 200 triệu tấn/năm.", "ans": true, "exp": "Lượng phù sa lớn, tập trung chủ yếu ở hai hệ thống sông Hồng và sông Mê Công."}, {"id": 48, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Nước ta chỉ có hồ nhân tạo (hồ thủy điện, thủy lợi), không có hồ, đầm tự nhiên.", "ans": false, "exp": "Do mưa lớn và nhiều vùng trũng, nước ta có rất nhiều hồ, đầm tự nhiên như hồ Ba Bể, đầm phá Tam Giang..."}, {"id": 49, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Hồ, đầm có vai trò quan trọng đối với cả nông nghiệp (tưới tiêu, nuôi trồng thủy sản), công nghiệp (thủy điện) và dịch vụ (du lịch, giao thông).", "ans": true, "exp": "Ví dụ hồ thủy điện Hòa Bình, Sơn La, Ialy; hồ du lịch Ba Bể, Tơ Nưng."}, {"id": 50, "subject": "dia", "topic": "Đặc Điểm Chung Của Thủy Văn Việt Nam", "q": "Nguồn nước ngầm nước ta phong phú, đặc biệt quan trọng cho sản xuất nông nghiệp ở các vùng khan hiếm nước mặt như Tây Nguyên và Duyên hải Nam Trung Bộ.", "ans": true, "exp": "Nước ngầm phục vụ hiệu quả cho cả sản xuất nông nghiệp và sinh hoạt."}, {"id": 51, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Hệ thống sông Hồng là hệ thống sông lớn thứ hai ở nước ta sau hệ thống sông Mê Công.", "ans": true, "exp": "Về quy mô lưu lượng và diện tích lưu vực, sông Hồng đứng thứ 2 cả nước."}, {"id": 52, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Hai phụ lưu chính của hệ thống sông Hồng là sông Tiền và sông Hậu.", "ans": false, "exp": "Hai phụ lưu chính của sông Hồng là sông Đà và sông Lô; còn sông Tiền và sông Hậu là chi lưu của sông Mê Công."}, {"id": 53, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Mạng lưới sông thuộc hệ thống sông Hồng có dạng hình nan quạt.", "ans": true, "exp": "Các phụ lưu lớn hợp với dòng chính sông Hồng tạo thành hình nan quạt."}, {"id": 54, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Các phụ lưu lớn của hệ thống sông Hồng hội tụ tại Việt Trì (Phú Thọ).", "ans": true, "exp": "Ngã ba Hạc tại Việt Trì là nơi hội tụ của sông Đà, sông Lô và sông Hồng."}, {"id": 55, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Sông Hồng là hệ thống sông có lưu lượng nước lớn nhất nước ta.", "ans": false, "exp": "Hệ thống sông Mê Công có lưu lượng nước lớn nhất cả nước, chiếm 60,4%."}, {"id": 56, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Sông Hồng là hệ thống sông có lượng phù sa lớn nhất Việt Nam, khoảng 120 triệu tấn/năm.", "ans": true, "exp": "Riêng sông Hồng chiếm tới 60% tổng lượng phù sa của sông ngòi cả nước."}, {"id": 57, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Sông Hồng chảy theo hướng tây bắc – đông nam.", "ans": true, "exp": "Cùng hướng với sông Đà, sông Thái Bình, sông Mã, sông Cả."}, {"id": 58, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Mùa lũ trên hệ thống sông Hồng kéo dài từ tháng 10 đến tháng 12 hằng năm.", "ans": false, "exp": "Mùa lũ sông Hồng bắt đầu từ tháng 6 và kết thúc vào tháng 10; từ tháng 10 đến tháng 12 là mùa lũ của sông Thu Bồn."}, {"id": 59, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Lượng nước mùa lũ của hệ thống sông Hồng chiếm khoảng 75% tổng lượng nước cả năm.", "ans": true, "exp": "Mùa cạn kéo dài từ tháng 11 đến tháng 5 năm sau, chỉ chiếm khoảng 25%."}, {"id": 60, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Đỉnh lũ của sông ngòi Bắc Bộ (trong đó có sông Hồng) thường rơi vào tháng 8 hằng năm.", "ans": true, "exp": "Do ảnh hưởng của gió mùa Đông Nam kết hợp bão và dải hội tụ nhiệt đới."}, {"id": 61, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Do có mạng lưới sông hình nan quạt nên khi mưa lớn, nước ở hệ thống sông Hồng thoát rất nhanh và ít khi gây lũ lụt.", "ans": false, "exp": "Dạng nan quạt khiến nước từ các nhánh tập trung nhanh về cùng một điểm, dễ gây lũ lụt lớn."}, {"id": 62, "subject": "dia", "topic": "Hệ Thống Sông Hồng", "q": "Trên hệ thống sông Hồng có đoạn sông Đà chảy qua tỉnh Sơn La và được xây dựng các hồ thủy điện lớn như Hòa Bình, Sơn La.", "ans": true, "exp": "Đây là nguồn cung cấp nước và thủy điện trọng yếu ở miền Bắc."}, {"id": 63, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Sông Mê Công là một trong những hệ thống sông lớn trên thế giới, chảy qua 6 quốc gia.", "ans": true, "exp": "Việt Nam nằm ở phần hạ lưu của dòng sông quốc tế này."}, {"id": 64, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Đoạn sông Mê Công chảy qua lãnh thổ Việt Nam có chiều dài hơn 1 100 km.", "ans": false, "exp": "Trong phần lưu vực trên lãnh thổ Việt Nam, dòng chính sông Mê Công dài hơn 230 km."}, {"id": 65, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Hệ thống sông Mê Công có rất nhiều phụ lưu; riêng ở Việt Nam có 286 phụ lưu, lớn nhất là sông Srê Pốk.", "ans": true, "exp": "Phần lớn phụ lưu ở Việt Nam nằm trên địa bàn Tây Nguyên và Nam Bộ."}, {"id": 66, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Mạng lưới của hệ thống sông Mê Công có dạng hình nan quạt.", "ans": false, "exp": "Hệ thống sông Mê Công có mạng lưới dạng hình lông chim."}, {"id": 67, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Ở Việt Nam, sông Mê Công chia thành hai chi lưu lớn là sông Tiền và sông Hậu cùng hệ thống kênh rạch chằng chịt.", "ans": true, "exp": "Cầu Mỹ Thuận bắc qua sông Tiền nối Tiền Giang và Vĩnh Long."}, {"id": 68, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Hệ thống sông Mê Công chiếm tới khoảng 60,4% tổng lưu lượng nước của sông ngòi cả nước.", "ans": true, "exp": "Đây là hệ thống sông có lưu lượng nước lớn nhất Việt Nam."}, {"id": 69, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Mùa lũ trên hệ thống sông Mê Công diễn ra từ tháng 6 đến tháng 10 giống hệt hệ thống sông Hồng.", "ans": false, "exp": "Mùa lũ sông Mê Công kéo dài từ tháng 7 đến tháng 11 hằng năm."}, {"id": 70, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Lượng nước mùa lũ của hệ thống sông Mê Công chiếm khoảng 80% tổng lượng nước cả năm.", "ans": true, "exp": "Mùa cạn kéo dài từ tháng 12 đến tháng 6 năm sau, chiếm khoảng 20% lượng nước."}, {"id": 71, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Vào mùa lũ, nước trên hệ thống sông Mê Công lên và xuống chậm hơn so với sông Hồng.", "ans": true, "exp": "Do mạng lưới sông có dạng lông chim và được điều tiết bởi hồ Tôn-lê Sáp ở Cam-pu-chia."}, {"id": 72, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Hồ Tôn-lê Sáp làm cho nước lũ sông Mê Công ở Việt Nam dâng lên rất đột ngột và dữ dội.", "ans": false, "exp": "Hồ Tôn-lê Sáp đóng vai trò hồ điều tiết tự nhiên, giúp làm chậm và giảm bớt đỉnh lũ."}, {"id": 73, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Lượng phù sa dồi dào từ hệ thống sông Mê Công là yếu tố quan trọng hình thành nên Đồng bằng sông Cửu Long.", "ans": true, "exp": "Cùng với sông Hồng, đây là hai hệ thống sông bồi tụ nên hai đồng bằng châu thổ lớn nhất cả nước."}, {"id": 74, "subject": "dia", "topic": "Hệ Thống Sông Mê Công / Cửu Long", "q": "Mùa cạn của hệ thống sông Mê Công kéo dài từ tháng 7 đến tháng 11.", "ans": false, "exp": "Tháng 7 – tháng 11 là mùa lũ; mùa cạn kéo dài từ tháng 12 đến tháng 6 năm sau."}, {"id": 75, "subject": "dia", "topic": "So Sánh & Hệ Thống Sông Thu Bồn (Mở Rộng Bài 6)", "q": "Trong ba hệ thống sông lớn (Hồng, Thu Bồn, Mê Công), hệ thống sông có mùa lũ đến sớm nhất là sông Hồng (từ tháng 6).", "ans": true, "exp": "Sông Hồng từ tháng 6–10; sông Mê Công từ tháng 7–11; sông Thu Bồn từ tháng 10–12."}, {"id": 76, "subject": "dia", "topic": "So Sánh & Hệ Thống Sông Thu Bồn (Mở Rộng Bài 6)", "q": "Hệ thống sông Thu Bồn có đặc điểm các sông, suối ngắn và dốc, phân thành nhiều lưu vực nhỏ độc lập.", "ans": true, "exp": "Đây là đặc điểm điển hình của sông ngòi miền Trung."}, {"id": 77, "subject": "dia", "topic": "So Sánh & Hệ Thống Sông Thu Bồn (Mở Rộng Bài 6)", "q": "Lũ tại hệ thống sông Thu Bồn lên và xuống rất chậm do có mạng lưới dạng lông chim.", "ans": false, "exp": "Sông Thu Bồn có dạng nan quạt, ngắn và dốc nên lũ lên rất nhanh và đột ngột khi gặp mưa lớn, bão."}, {"id": 78, "subject": "dia", "topic": "So Sánh & Hệ Thống Sông Thu Bồn (Mở Rộng Bài 6)", "q": "Mùa lũ trên hệ thống sông Thu Bồn chiếm khoảng 65% tổng lượng nước cả năm và phù hợp với mùa mưa thu đông.", "ans": true, "exp": "Mùa lũ diễn ra ngắn, chủ yếu từ tháng 10 đến tháng 12."}, {"id": 79, "subject": "dia", "topic": "So Sánh & Hệ Thống Sông Thu Bồn (Mở Rộng Bài 6)", "q": "Sông Lô và sông Gâm là những con sông chảy theo hướng tây bắc – đông nam.", "ans": false, "exp": "Sông Lô và sông Gâm chảy theo hướng vòng cung."}, {"id": 80, "subject": "dia", "topic": "So Sánh & Hệ Thống Sông Thu Bồn (Mở Rộng Bài 6)", "q": "Khi so sánh về thời gian mùa lũ trên cả nước, mùa lũ của sông ngòi nước ta có xu hướng chậm dần từ Bắc vào Nam.", "ans": true, "exp": "Bắc Bộ lũ từ tháng 6–10, Trung Bộ lệch về thu đông tháng 10–12, Nam Bộ từ tháng 7–11."}];
      const DEFAULT_GEMINI_API_KEY = 'AQ.Ab8RN6IHpvZbrO9SLh8XLvVgyv6HYf5U67VivSPI78aIczAYNA';
      const STORAGE_KEY_GEMINI_OVERRIDE = 'ls8_gemini_key_override_v18';

      const ESSAY_PROMPTS = {
        van: [
          {
            id: 'van_de6',
            title: 'Chủ đề 6 — Tinh thần vượt khó (Đọc hiểu + Viết không bắt buộc)',
            prompt: 'PHẦN I. ĐỌC – HIỂU (Bắt buộc)\nTóm tắt ngữ liệu: Cuộc sống luôn tiềm ẩn nhiều thử thách bất ngờ, nhưng cách mỗi người đối mặt với nghịch cảnh sẽ quyết định sự trưởng thành của bản thân. Người giữ vững tinh thần vượt khó sẽ coi khó khăn là cơ hội rèn luyện bản lĩnh thay vì chùn bước hay đổ lỗi.\nỞ đoạn thứ hai, văn bản nhấn mạnh ý chí và nghị lực giúp cá nhân chủ động tìm giải pháp, tích lũy kinh nghiệm và tự tin hơn vào năng lực của mình. Bài viết dẫn ra những tấm gương kiên trì vượt qua nghịch cảnh trong đời sống (như những người khuyết tật vẫn nỗ lực học tập, thành đạt hay học sinh vùng cao bền bỉ đến trường), đồng thời khẳng định tinh thần vượt khó còn lan tỏa năng lượng tích cực, gắn kết tập thể và giúp xã hội tiến bộ.\n\n1. Văn bản trên hướng đến đối tượng người đọc nào? Xác định luận đề và mục đích viết chính.\n2. Tìm câu chủ đề nêu luận điểm của đoạn thứ hai và giải thích vai trò của lí lẽ, bằng chứng đi kèm.\n3. Đoạn thứ hai được tổ chức theo kiểu đoạn văn nào? Nêu căn cứ giúp em nhận biết.\n4. Em hiểu thế nào về ý kiến cho rằng tinh thần vượt khó là chìa khóa giúp con người vượt qua giới hạn để đi tới thành công?\n5. Qua nội dung trên, tác giả muốn người đọc nhận thức được điều gì, nên thực hiện những hành động nào và điều đó có ý nghĩa ra sao đối với đời sống cộng đồng? (Dạng 5.1)\n\nPHẦN II. VIẾT (Không bắt buộc — bỏ qua không bị trừ điểm)\nViết một đoạn văn hoặc bài văn ngắn nghị luận bàn về ý nghĩa của lòng biết ơn trong cuộc sống.'
          },
          {
            id: 'van_de7',
            title: 'Chủ đề 7 — Vượt qua thói quen trì hoãn (Đọc hiểu + Viết không bắt buộc)',
            prompt: 'PHẦN I. ĐỌC – HIỂU (Bắt buộc)\nTóm tắt ngữ liệu: Trong nhịp sống số nhiều tiện ích, không ít bạn trẻ rơi vào thói quen “để sau” do bị mạng xã hội và thiết bị giải trí cuốn hút. Ngay cả khi định học xen kẽ nghỉ ngắn để giữ sức, nhiều người lại sa đà lướt màn hình hàng giờ để tạm né tránh áp lực thời hạn.\nỞ đoạn thứ hai, văn bản chỉ ra tác hại của sự trì hoãn: công việc dồn nén đến phút chót khiến người học mệt mỏi, làm qua loa, giảm kết quả, dễ nản chí, thậm chí đánh mất uy tín và cơ hội. Để thoát khỏi vòng lặp này, ngoài việc lập kế hoạch và chia nhỏ mục tiêu, yếu tố cốt lõi là rèn tính kỉ luật — bởi động lực giúp ta bắt đầu, còn kỉ luật mới giúp kiên trì hoàn thành đến cùng.\n\n1. Văn bản hướng tới mục đích gì? Hãy xác định luận đề chính được bàn luận.\n2. Nêu các lí lẽ và bằng chứng nổi bật trong đoạn thứ nhất, đồng thời phân tích mối liên hệ giữa chúng với luận điểm.\n3. Đoạn thứ hai được sắp xếp theo kiểu cấu trúc nào? Dựa vào căn cứ nào em xác định được điều đó?\n4. Em hiểu vì sao người viết cho rằng động lực có thể giúp ta khởi đầu, nhưng chỉ có kỉ luật mới giúp ta kiên trì đi tới đích?\n5. Vấn đề thói quen trì hoãn có còn ý nghĩa trong thời đại ngày nay không? Vì sao? (Dạng 5.2)\n\nPHẦN II. VIẾT (Không bắt buộc — bỏ qua không bị trừ điểm)\nViết một đoạn văn hoặc bài văn ngắn nghị luận về tác hại của thói quen trì hoãn trong học tập và cách khắc phục ở lứa tuổi học sinh.'
          },
          {
            id: 'custom',
            title: '✏️ Tự nhập đề bài Ngữ văn bất kỳ',
            prompt: ''
          }
        ],
        hoa: [
          {
            id: 'hoa_all',
            title: 'Tự luận Hóa học 8 (Câu 29–31 · 3 điểm)',
            prompt: 'Câu 29 (1 điểm): Hoàn thành các sơ đồ phản ứng hóa học sau để được phương trình hóa học đúng:\na. Al + Cl₂ ---> AlCl₃\nb. P₂O₅ + H₂O ---> H₃PO₄\nc. Fe₂O₃ + H₂ ---> Fe + H₂O\nd. Fe(OH)₂ + O₂ + H₂O ---> Fe(OH)₃\n\nCâu 30 (1 điểm): Cho m gam Mg tác dụng vừa đủ với dung dịch HCl thu được 2 sản phẩm là MgCl₂ và 2,479 lít khí H₂ (ở đkc).\na. Tính giá trị của m.\nb. Nếu dùng toàn bộ lượng khí H₂ thu được ở trên thì có thể phản ứng hết với 2,479 lít khí O₂ (ở đkc) hay không? (Biết sản phẩm thu được là H₂O.)\n(Cho Mg = 24; H = 1; O = 16; V_đkc = 24,79 L/mol)\n\nCâu 31 (1 điểm): Hãy tính:\na. Nồng độ phần trăm của 500 gam dung dịch có chứa 0,2 mol NaOH. (Na = 23, O = 16, H = 1)\nb. Số gam chất tan của 100 ml dung dịch H₂SO₄ 2M. (H = 1, S = 32, O = 16)'
          }
        ]
      };

      // --- TRUE / FALSE STUDY LOGIC ---
      let tfStudyDeck = [];
      let tfStudyIdx = 0;
      let tfStudyScore = 0;
      let tfStudyWrong = 0;
      let tfStudyStreak = 0;
      let tfStudyWrongItems = [];
      let tfStudyLocked = false;
      let tfStudyShuffle = false;

      function rebuildTfStudyTopics() {
        const subj = $('tfStudySubjectSelect').value || 'all';
        const pool = subj === 'all' ? TRUE_FALSE_BANK : TRUE_FALSE_BANK.filter(x => x.subject === subj);
        const topics = Array.from(new Set(pool.map(x => x.topic)));
        const sel = $('tfStudyTopicSelect');
        sel.innerHTML = `<option value="all">Mọi chủ đề (${pool.length})</option>`;
        topics.forEach(t => {
          const cnt = pool.filter(x => x.topic === t).length;
          const opt = document.createElement('option');
          opt.value = t;
          opt.textContent = `${t} (${cnt})`;
          sel.appendChild(opt);
        });
      }

      function startTfStudySession(customList = null) {
        const subj = $('tfStudySubjectSelect').value || 'all';
        const topic = $('tfStudyTopicSelect').value || 'all';
        let list = customList ? customList.slice() : TRUE_FALSE_BANK.filter(x => (subj === 'all' || x.subject === subj) && (topic === 'all' || x.topic === topic));
        if (tfStudyShuffle && !customList) list = shuffleArray(list);
        tfStudyDeck = list;
        tfStudyIdx = 0;
        tfStudyScore = 0;
        tfStudyWrong = 0;
        tfStudyStreak = 0;
        tfStudyWrongItems = [];
        $('tfStudyPlayArea').classList.remove('hidden');
        $('tfStudySummary').classList.add('hidden');
        renderTfStudyQuestion();
      }

      function renderTfStudyQuestion() {
        if (tfStudyIdx >= tfStudyDeck.length) {
          $('tfStudyPlayArea').classList.add('hidden');
          $('tfStudySummary').classList.remove('hidden');
          const total = tfStudyDeck.length;
          const pct = total > 0 ? Math.round((tfStudyScore / total) * 100) : 0;
          $('tfStudySummaryTitle').textContent = pct >= 80 ? 'Xuất sắc! 🏆' : 'Hoàn thành phiên luyện tập!';
          $('tfStudySummaryDesc').textContent = `Bạn đúng ${tfStudyScore} / ${total} câu (${pct}%) · Sai ${tfStudyWrong} câu.`;
          $('tfStudyRetryWrongBtn').classList.toggle('hidden', tfStudyWrongItems.length === 0);
          if (tfStudyWrongItems.length > 0) {
            $('tfStudyRetryWrongBtn').textContent = `Luyện lại ${tfStudyWrongItems.length} câu sai`;
          }
          $('tfStudyProgressFill').style.width = '100%';
          return;
        }
        const item = tfStudyDeck[tfStudyIdx];
        tfStudyLocked = false;
        $('tfStudyCounter').textContent = `Câu ${tfStudyIdx + 1} / ${tfStudyDeck.length}`;
        $('tfStudyScorePill').textContent = `Đúng: ${tfStudyScore}`;
        $('tfStudyWrongPill').textContent = `Sai: ${tfStudyWrong}`;
        $('tfStudyStreakPill').textContent = `Combo: ${tfStudyStreak}`;
        $('tfStudyProgressFill').style.width = `${Math.round((tfStudyIdx / tfStudyDeck.length) * 100)}%`;
        $('tfStudySubjBadge').textContent = item.subject === 'dia' ? '🌍 Địa lí 8' : '📜 Lịch sử 8';
        $('tfStudyTopicBadge').textContent = item.topic;
        $('tfStudyStatement').textContent = item.q;
        const bt = $('tfStudyBtnTrue'), bf = $('tfStudyBtnFalse');
        bt.disabled = false; bf.disabled = false;
        bt.classList.remove('picked-ok', 'picked-bad');
        bf.classList.remove('picked-ok', 'picked-bad');
        $('tfStudyExpBox').classList.add('hidden');
        $('tfStudyNextBtn').classList.add('hidden');
      }

      function answerTfStudy(userVal) {
        if (tfStudyLocked || tfStudyIdx >= tfStudyDeck.length) return;
        tfStudyLocked = true;
        const item = tfStudyDeck[tfStudyIdx];
        const ok = (userVal === item.ans);
        const bt = $('tfStudyBtnTrue'), bf = $('tfStudyBtnFalse');
        bt.disabled = true; bf.disabled = true;
        const picked = userVal ? bt : bf;
        picked.classList.add(ok ? 'picked-ok' : 'picked-bad');
        if (ok) {
          tfStudyScore += 1;
          tfStudyStreak += 1;
          playTone(740, 0.12, 'sine', 0.07);
        } else {
          tfStudyWrong += 1;
          tfStudyStreak = 0;
          tfStudyWrongItems.push(item);
          playTone(220, 0.18, 'triangle', 0.07);
        }
        $('tfStudyScorePill').textContent = `Đúng: ${tfStudyScore}`;
        $('tfStudyWrongPill').textContent = `Sai: ${tfStudyWrong}`;
        $('tfStudyStreakPill').textContent = `Combo: ${tfStudyStreak}`;
        const expBox = $('tfStudyExpBox');
        expBox.className = `tf-exp-box ${ok ? 'ok' : 'bad'}`;
        const ansLabel = item.ans ? 'ĐÚNG' : 'SAI';
        expBox.innerHTML = `<strong>${ok ? '✅ Chính xác!' : '❌ Chưa đúng!'}</strong> Đáp án chuẩn: <strong>${ansLabel}</strong>${item.exp ? '<br/>💡 ' + item.exp : ''}`;
        expBox.classList.remove('hidden');
        $('tfStudyNextBtn').classList.remove('hidden');
      }

      function openTfStudy(subj = 'all', subTopic = 'all') {
        const targetSubj = (subj === 'su' || subj === 'dia') ? subj : 'all';
        const subjSel = $('tfStudySubjectSelect');
        if (subjSel) {
          subjSel.value = targetSubj;
          subjSel.classList.toggle('hidden', targetSubj !== 'all');
        }
        if ($('tfStudyScreenTitle')) {
          $('tfStudyScreenTitle').textContent = targetSubj === 'dia'
            ? '🌍 Đúng / Sai — Địa lí 8'
            : (targetSubj === 'su' ? '📜 Đúng / Sai — Lịch sử 8' : '✅ Luyện tập Đúng / Sai');
        }
        if ($('tfStudyScreenSubtitle')) {
          $('tfStudyScreenSubtitle').textContent = targetSubj === 'dia'
            ? '40 câu Đúng/Sai chuyên đề Thủy văn Việt Nam (KNTT) kèm giải thích chi tiết.'
            : (targetSubj === 'su'
              ? '40 câu Đúng/Sai Lịch sử 8 (Bài 4–7 KNTT) kèm giải thích chi tiết.'
              : 'Tổng hợp 80 câu hỏi Đúng/Sai KNTT kèm giải thích chi tiết.');
        }
        rebuildTfStudyTopics();
        const topicSel = $('tfStudyTopicSelect');
        if (topicSel) {
          const want = subTopic || 'all';
          const hasOpt = Array.from(topicSel.options).some(o => o.value === want);
          topicSel.value = hasOpt ? want : 'all';
        }
        startTfStudySession();
        showScreen('tf-study');
      }
      window.openTfStudy = openTfStudy;

      if ($('tfStudyBackBtn')) $('tfStudyBackBtn').addEventListener('click', () => showScreen('start'));
      if ($('tfStudySubjectSelect')) $('tfStudySubjectSelect').addEventListener('change', () => { rebuildTfStudyTopics(); startTfStudySession(); });
      if ($('tfStudyTopicSelect')) $('tfStudyTopicSelect').addEventListener('change', () => startTfStudySession());
      if ($('tfStudyShuffleBtn')) $('tfStudyShuffleBtn').addEventListener('click', () => {
        tfStudyShuffle = !tfStudyShuffle;
        $('tfStudyShuffleBtn').textContent = tfStudyShuffle ? '🔀 Đang trộn' : '🔀 Trộn';
        startTfStudySession();
      });
      if ($('tfStudyRestartBtn')) $('tfStudyRestartBtn').addEventListener('click', () => startTfStudySession());
      if ($('tfStudyPlayAgainBtn')) $('tfStudyPlayAgainBtn').addEventListener('click', () => startTfStudySession());
      if ($('tfStudyRetryWrongBtn')) $('tfStudyRetryWrongBtn').addEventListener('click', () => startTfStudySession(tfStudyWrongItems));
      if ($('tfStudyBtnTrue')) $('tfStudyBtnTrue').addEventListener('click', () => answerTfStudy(true));
      if ($('tfStudyBtnFalse')) $('tfStudyBtnFalse').addEventListener('click', () => answerTfStudy(false));
      if ($('tfStudyNextBtn')) $('tfStudyNextBtn').addEventListener('click', () => { tfStudyIdx += 1; renderTfStudyQuestion(); });

      window.addEventListener('keydown', e => {
        const sc = $('tfStudyScreen');
        if (!sc || sc.classList.contains('hidden')) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
        const k = e.key.toLowerCase();
        if (!tfStudyLocked && (k === 'd' || k === '1')) answerTfStudy(true);
        else if (!tfStudyLocked && (k === 's' || k === '2')) answerTfStudy(false);
        else if (tfStudyLocked && (e.key === 'Enter' || e.code === 'Space')) {
          e.preventDefault();
          tfStudyIdx += 1;
          renderTfStudyQuestion();
        }
      });

      // --- AI ESSAY GRADER (NGỮ VĂN & HÓA HỌC — GEMINI API) ---
      let currentEssaySubj = 'van';

      function getActiveGeminiKey() {
        try {
          const ov = (localStorage.getItem(STORAGE_KEY_GEMINI_OVERRIDE) || '').trim();
          if (ov) return ov;
        } catch (_) {}
        return DEFAULT_GEMINI_API_KEY;
      }

      function renderEssayPrompts() {
        const list = ESSAY_PROMPTS[currentEssaySubj] || ESSAY_PROMPTS.van;
        const sel = $('essayPromptSelect');
        sel.innerHTML = '';
        list.forEach((p, idx) => {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = p.title;
          if (idx === 0) opt.selected = true;
          sel.appendChild(opt);
        });
        if (sel.parentElement) {
          sel.parentElement.classList.toggle('hidden', list.length <= 1);
        }
        updateEssayPromptDisplay();
      }

      function updateEssayPromptDisplay() {
        const list = ESSAY_PROMPTS[currentEssaySubj] || ESSAY_PROMPTS.van;
        const pid = $('essayPromptSelect').value;
        const found = list.find(p => p.id === pid) || list[0];
        const isCustom = found.id === 'custom';
        $('essayCustomPromptWrap').classList.toggle('hidden', !isCustom);
        $('essayPromptDisplay').classList.toggle('hidden', isCustom);
        if (!isCustom) $('essayPromptDisplay').textContent = found.prompt;
        if ($('essayVipModeBadge')) $('essayVipModeBadge').classList.toggle('hidden', !(typeof isUserVip === 'function' && isUserVip()));
      }

      function openEssayScreen(subj = 'van', promptId = null) {
        currentEssaySubj = (subj === 'hoa') ? 'hoa' : 'van';
        if ($('essayScreenTitle')) {
          $('essayScreenTitle').textContent = currentEssaySubj === 'hoa'
            ? '🧪 Tự luận Hóa học 8 (AI)'
            : '📝 Tự luận Ngữ văn 8 (AI)';
        }
        if ($('essayScreenSubtitle')) {
          $('essayScreenSubtitle').textContent = currentEssaySubj === 'hoa'
            ? 'Chấm tự luận Hóa học 8 (Câu 29–31 đề cương) bằng Gemini AI. VIP được chấm siêu chi tiết & kèm lời giải mẫu!'
            : 'Chấm Đọc hiểu & Làm văn Ngữ văn 8 theo rubric SGK KNTT. VIP được chấm siêu chi tiết & kèm bài làm mẫu!';
        }
        $('essayStatusMsg').textContent = '';
        $('essayResultBox').classList.add('hidden');
        renderEssayPrompts();
        if (promptId && $('essayPromptSelect')) {
          const list = ESSAY_PROMPTS[currentEssaySubj] || [];
          if (list.some(p => p.id === promptId)) {
            $('essayPromptSelect').value = promptId;
            updateEssayPromptDisplay();
          }
        }
        showScreen('essay');
      }
      window.openEssayScreen = openEssayScreen;

      function escapeHtmlSafe(str) {
        return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      }

      async function callGeminiEssayGrader(subj, promptText, answerText, vipMode) {
        const apiKey = getActiveGeminiKey();
        const subjName = subj === 'hoa' ? 'Hóa học lớp 8 (KNTT)' : 'Ngữ văn lớp 8 (KNTT)';
        const vanRubric = `TIÊU CHÍ CHẤM MÔN NGỮ VĂN:
- Phần I (Đọc hiểu, câu 1–4): Kiểm tra học sinh xác định đúng luận đề, đối tượng/mục đích viết, lí lẽ và bằng chứng, kiểu cấu trúc đoạn văn và cách giải thích ý kiến then chốt.
- Câu 5 (vận dụng — dạng 5.1 và 5.2): Đánh giá cả ý hiểu sâu sắc lẫn cách diễn đạt mạch lạc, rõ ràng.
  + Với dạng 5.1 (nhận thức, hành động và ý nghĩa cộng đồng): xem bài làm đã đủ 3 vế chưa — hiểu giá trị hoặc tác hại của vấn đề, nêu 2–3 việc làm cụ thể thiết thực hằng ngày, và chỉ ra ý nghĩa tích cực với cộng đồng.
  + Với dạng 5.2 (tính thời sự của vấn đề): xem bài làm đã khẳng định vấn đề vẫn còn ý nghĩa hiện nay chưa và có lí giải thuyết phục bằng ít nhất 2 ý (vấn đề vẫn đang diễn ra trong đời sống hiện đại; giúp mỗi người hoàn thiện bản thân và thích ứng tốt với xã hội).
- Phần II (Viết — KHÔNG BẮT BUỘC): Nếu học sinh bỏ qua Phần II thì tuyệt đối KHÔNG trừ điểm phần này, chỉ chấm dựa trên những phần học sinh đã làm và quy đổi hợp lý. Nếu học sinh có làm Phần II, chấm chi tiết theo bố cục 3 phần:
  1. Mở bài: Dẫn dắt tự nhiên từ thực tiễn cuộc sống, nêu rõ vấn đề nghị luận và thể hiện thái độ của người viết.
  2. Thân bài (đủ 4 ý triển khai chặt chẽ):
     - Ý 1 (Giải thích & biểu hiện): Giải thích khái niệm then chốt và nêu biểu hiện cụ thể trong đời sống.
     - Ý 2 (Bàn luận trọng tâm): Phân tích sâu sắc hai mặt tích cực và tiêu cực phù hợp với đề bài (nếu là vấn đề tích cực thì làm rõ ý nghĩa, vai trò với cá nhân và cộng đồng; nếu là vấn đề tiêu cực thì chỉ rõ nguyên nhân chủ quan/khách quan, tác hại và lợi ích khi khắc phục), đồng thời lồng ghép 1–2 dẫn chứng người thật, việc thật xác thực, phân tích ngắn gọn.
     - Ý 3 (Bàn luận mở rộng / phản đề): Phê phán biểu hiện trái ngược, lệch lạc để đánh giá khách quan, toàn diện.
     - Ý 4 (Bài học nhận thức & hành động): Rút ra bài học và đề xuất việc làm cụ thể, phù hợp lứa tuổi học sinh.
  3. Kết bài: Khẳng định lại tầm quan trọng của vấn đề, liên hệ bản thân và gửi gắm thông điệp tích cực.
- Đồng thời nhận xét diễn đạt, chính tả và ngữ pháp.`;
        const hoaRubric = `TIÊU CHÍ CHẤM MÔN HÓA HỌC (tổng hợp 3 câu: Câu 29, Câu 30, Câu 31 — mỗi câu 1 điểm):
- Kiểm tra riêng từng câu học sinh đã làm: đúng phương trình hóa học & hệ số cân bằng (Câu 29); đúng công thức, số mol, tỉ lệ phản ứng, chất dư/hết và kết luận (Câu 30); đúng nồng độ phần trăm C%, nồng độ mol C_M, đổi đơn vị ml -> L và khối lượng chất tan (Câu 31).
- Nhận xét rõ bước tính, đơn vị và kết quả cuối cùng của từng câu.`;
        const baseRule = `Bạn là giáo viên ${subjName} giàu kinh nghiệm. Hãy chấm bài tự luận sau bằng tiếng Việt tự nhiên, rõ ràng, khách quan, đúng chuẩn SGK KNTT 8.\n${subj === 'van' ? vanRubric : hoaRubric}\n\nĐỀ BÀI:\n${promptText}\n\nBÀI LÀM HỌC SINH:\n${answerText}\n\n`;
        const formatRule = vipMode
          ? `YÊU CẦU CHẾ ĐỘ VIP (SIÊU CHI TIẾT): Trả về JSON hợp lệ duy nhất (không bọc markdown code fence) theo đúng cấu trúc:\n{"score":"X.X/10","criteria":{"content":"nhận xét chi tiết kiến thức/nội dung","structure":"nhận xét bố cục/trình bày","style":"nhận xét diễn đạt/công thức/chính tả"},"strengths":["..."],"weaknesses":["..."],"lineByLine":"Phân tích sâu từng ý/từng bước tính và chỉ rõ chỗ cần sửa trực tiếp","suggestions":["..."],"sampleAnswer":"BÀI LÀM MẪU / LỜI GIẢI CHUẨN 10 ĐIỂM đầy đủ, chi tiết từng bước"}`
          : `YÊU CẦU CHẾ ĐỘ TIÊU CHUẨN: Trả về JSON hợp lệ duy nhất (không bọc markdown code fence) theo đúng cấu trúc:\n{"score":"X.X/10","criteria":{"content":"nhận xét ngắn gọn kiến thức/nội dung","structure":"nhận xét ngắn gọn bố cục/trình bày","style":"nhận xét ngắn gọn diễn đạt/công thức"},"strengths":["..."],"weaknesses":["..."],"suggestions":["..."]}`;

        const models = ['gemini-helium', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'];
        let lastErr = null;
        for (const model of models) {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
          try {
            const res = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: baseRule + formatRule }] }],
                generationConfig: { temperature: 0.3, maxOutputTokens: vipMode ? 2200 : 1000 }
              })
            });
            if (!res.ok) {
              const errTxt = await res.text().catch(() => '');
              lastErr = new Error(`HTTP ${res.status} (${model}): ${errTxt.slice(0, 180)}`);
              continue;
            }
            const data = await res.json();
            const rawText = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts
              ? data.candidates[0].content.parts.map(p => p.text || '').join('')
              : '';
            if (!rawText) { lastErr = new Error('AI trả về nội dung rỗng.'); continue; }
            return rawText;
          } catch (e) {
            lastErr = e;
          }
        }
        throw lastErr || new Error('Không gọi được Gemini API.');
      }

      function renderEssayAiResult(rawText, vipMode) {
        const box = $('essayResultBox');
        let parsed = null;
        try {
          const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
          parsed = JSON.parse(cleaned);
        } catch (_) {
          const m = rawText.match(/\{[\s\S]*\}/);
          if (m) { try { parsed = JSON.parse(m[0]); } catch (_2) {} }
        }

        if (!parsed) {
          box.innerHTML = `<div class="essay-section-title">🤖 Kết quả chấm từ AI</div><div style="white-space:pre-wrap;">${escapeHtmlSafe(rawText)}</div>`;
          box.classList.remove('hidden');
          return;
        }

        let htmlOut = `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <div class="essay-score-badge">🎯 Điểm: ${escapeHtmlSafe(parsed.score || '—')}</div>
          ${vipMode ? '<span class="vip-badge">👑 CHẤM SIÊU CHI TIẾT VIP</span>' : ''}
        </div>`;

        if (parsed.criteria) {
          htmlOut += `<div class="essay-section-title">📊 Đánh giá theo tiêu chí</div><ul style="padding-left:18px;">`;
          if (parsed.criteria.content) htmlOut += `<li><strong>Nội dung / Kiến thức:</strong> ${escapeHtmlSafe(parsed.criteria.content)}</li>`;
          if (parsed.criteria.structure) htmlOut += `<li><strong>Trình bày / Bố cục:</strong> ${escapeHtmlSafe(parsed.criteria.structure)}</li>`;
          if (parsed.criteria.style) htmlOut += `<li><strong>Diễn đạt / Công thức:</strong> ${escapeHtmlSafe(parsed.criteria.style)}</li>`;
          htmlOut += `</ul>`;
        }
        if (Array.isArray(parsed.strengths) && parsed.strengths.length) {
          htmlOut += `<div class="essay-section-title">✅ Điểm mạnh</div><ul style="padding-left:18px;">` +
            parsed.strengths.map(s => `<li>${escapeHtmlSafe(s)}</li>`).join('') + `</ul>`;
        }
        if (Array.isArray(parsed.weaknesses) && parsed.weaknesses.length) {
          htmlOut += `<div class="essay-section-title">⚠️ Lỗi cần sửa</div><ul style="padding-left:18px;">` +
            parsed.weaknesses.map(s => `<li>${escapeHtmlSafe(s)}</li>`).join('') + `</ul>`;
        }
        if (vipMode && parsed.lineByLine) {
          htmlOut += `<div class="essay-section-title">🔍 Phân tích siêu chi tiết từng ý / bước (VIP)</div><div style="white-space:pre-wrap;">${escapeHtmlSafe(parsed.lineByLine)}</div>`;
        }
        if (Array.isArray(parsed.suggestions) && parsed.suggestions.length) {
          htmlOut += `<div class="essay-section-title">💡 Gợi ý cải thiện</div><ul style="padding-left:18px;">` +
            parsed.suggestions.map(s => `<li>${escapeHtmlSafe(s)}</li>`).join('') + `</ul>`;
        }
        if (vipMode && parsed.sampleAnswer) {
          htmlOut += `<div class="essay-section-title">👑 Bài làm mẫu / Lời giải chuẩn 10 điểm (VIP)</div><div class="essay-sample-box">${escapeHtmlSafe(parsed.sampleAnswer)}</div>`;
        } else if (!vipMode) {
          htmlOut += `<div class="essay-vip-upsell"><span>👑 Nâng cấp <strong>VIP</strong> để mở khóa <strong>chấm siêu chi tiết từng ý/bước</strong> &amp; <strong>bài làm mẫu chuẩn 10 điểm</strong>!</span><button id="essayOpenVipBtn" class="btn-xs warn" type="button">Xem VIP</button></div>`;
        }

        box.innerHTML = htmlOut;
        box.classList.remove('hidden');
        if ($('essayOpenVipBtn')) $('essayOpenVipBtn').addEventListener('click', openVipModal);
      }

      if ($('essayBackBtn')) $('essayBackBtn').addEventListener('click', () => showScreen('start'));
      if ($('essayPromptSelect')) $('essayPromptSelect').addEventListener('change', updateEssayPromptDisplay);
      if ($('essayAnswerInput')) $('essayAnswerInput').addEventListener('input', e => {
        const txt = e.target.value;
        const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
        $('essayWordCount').textContent = `${words} từ · ${txt.length} kí tự`;
      });
      if ($('essayClearBtn')) $('essayClearBtn').addEventListener('click', () => {
        $('essayAnswerInput').value = '';
        $('essayWordCount').textContent = '0 từ · 0 kí tự';
        $('essayResultBox').classList.add('hidden');
        $('essayStatusMsg').textContent = '';
      });
      if ($('essayGradeBtn')) $('essayGradeBtn').addEventListener('click', async () => {
        const pid = $('essayPromptSelect').value;
        const list = ESSAY_PROMPTS[currentEssaySubj] || ESSAY_PROMPTS.van;
        const found = list.find(p => p.id === pid) || list[0];
        const promptText = found.id === 'custom' ? ($('essayCustomPromptInput').value || '').trim() : found.prompt;
        const answerText = ($('essayAnswerInput').value || '').trim();
        const st = $('essayStatusMsg');
        if (!promptText) {
          st.style.color = 'var(--danger)';
          st.textContent = 'Vui lòng nhập đề bài trước khi chấm!';
          return;
        }
        if (answerText.length < 10) {
          st.style.color = 'var(--danger)';
          st.textContent = 'Vui lòng nhập bài làm (ít nhất 10 kí tự) để AI chấm!';
          return;
        }
        const vipMode = (typeof isUserVip === 'function' && isUserVip());
        $('essayGradeBtn').disabled = true;
        $('essayResultBox').classList.add('hidden');
        st.style.color = 'var(--info)';
        st.textContent = vipMode ? '🤖 AI VIP đang phân tích siêu chi tiết & viết bài mẫu...' : '🤖 AI đang chấm bài của bạn...';
        try {
          const raw = await callGeminiEssayGrader(currentEssaySubj, promptText, answerText, vipMode);
          renderEssayAiResult(raw, vipMode);
          st.style.color = 'var(--correct)';
          st.textContent = '✅ Đã chấm xong!';
          if (typeof adminLog === 'function') adminLog('ok', `[AI ESSAY] Chấm bài ${currentEssaySubj} (VIP=${vipMode})`);
        } catch (err) {
          st.style.color = 'var(--danger)';
          st.textContent = `❌ Lỗi gọi Gemini AI: ${(err && err.message) ? err.message : 'Kiểm tra kết nối mạng hoặc API key trong Cài đặt.'}`;
          if (typeof adminLog === 'function') adminLog('err', `[AI ESSAY] Lỗi: ${err && err.message ? err.message : err}`);
        } finally {
          $('essayGradeBtn').disabled = false;
        }
      });

      if ($('setGeminiKeySaveBtn')) {
        try {
          const savedGk = localStorage.getItem(STORAGE_KEY_GEMINI_OVERRIDE) || '';
          if (savedGk && $('setGeminiKeyInput')) $('setGeminiKeyInput').value = savedGk;
        } catch (_) {}
        $('setGeminiKeySaveBtn').addEventListener('click', () => {
          const v = ($('setGeminiKeyInput').value || '').trim();
          try {
            if (v) localStorage.setItem(STORAGE_KEY_GEMINI_OVERRIDE, v);
            else localStorage.removeItem(STORAGE_KEY_GEMINI_OVERRIDE);
          } catch (_) {}
          $('setGeminiKeySaveBtn').textContent = 'Đã lưu ✓';
          setTimeout(() => { $('setGeminiKeySaveBtn').textContent = 'Lưu'; }, 1500);
        });
      }

// ===== tower-defense.js =====
      // ===================== v20.0: TOWER DEFENSE v2 (THỦ THÀNH TRI THỨC) =====================
      const tdCanvas = $('tdCanvas');
      const tdCtx = tdCanvas ? tdCanvas.getContext('2d') : null;
      let tdRafId = null;
      let tdLastNow = 0;

      const TD_MAPS = {
        plain: {
          name: 'Đồng Bằng Tết',
          bg: '#1E3323',
          grid: 'rgba(255,255,255,0.04)',
          roadOuter: '#5D4037',
          roadInner: '#8D6E63',
          dash: 'rgba(255,235,180,0.35)',
          path: [
            { x: 0, y: 180 }, { x: 140, y: 180 }, { x: 140, y: 78 },
            { x: 360, y: 78 }, { x: 360, y: 278 }, { x: 560, y: 278 },
            { x: 560, y: 180 }, { x: 690, y: 180 }
          ],
          pads: [
            { x: 90, y: 118 }, { x: 204, y: 138 }, { x: 274, y: 138 },
            { x: 292, y: 222 }, { x: 428, y: 136 }, { x: 432, y: 218 },
            { x: 500, y: 218 }, { x: 616, y: 242 }, { x: 204, y: 242 }
          ],
          props: [
            { x: 46, y: 66, e: '🌸' }, { x: 490, y: 62, e: '🌳' }, { x: 642, y: 78, e: '🏮' },
            { x: 64, y: 298, e: '🌳' }, { x: 220, y: 312, e: '🌼' }, { x: 650, y: 300, e: '🌸' }
          ]
        },
        mountain: {
          name: 'Đèo Núi',
          bg: '#2A2522',
          grid: 'rgba(255,215,170,0.04)',
          roadOuter: '#4E342E',
          roadInner: '#795548',
          dash: 'rgba(255,220,160,0.32)',
          path: [
            { x: 0, y: 80 }, { x: 240, y: 80 }, { x: 240, y: 185 },
            { x: 90, y: 185 }, { x: 90, y: 292 }, { x: 430, y: 292 },
            { x: 430, y: 100 }, { x: 590, y: 100 }, { x: 590, y: 225 },
            { x: 690, y: 225 }
          ],
          pads: [
            { x: 162, y: 134 }, { x: 305, y: 136 }, { x: 168, y: 238 },
            { x: 310, y: 236 }, { x: 368, y: 184 }, { x: 494, y: 160 },
            { x: 526, y: 244 }, { x: 648, y: 160 }, { x: 642, y: 288 }
          ],
          props: [
            { x: 48, y: 140, e: '⛰️' }, { x: 365, y: 54, e: '🪨' }, { x: 515, y: 46, e: '⛰️' },
            { x: 38, y: 325, e: '🌲' }, { x: 492, y: 324, e: '🌲' }, { x: 678, y: 80, e: '🏮' }
          ]
        },
        river: {
          name: 'Cửa Sông',
          bg: '#162C33',
          grid: 'rgba(130,220,255,0.05)',
          roadOuter: '#1D4D63',
          roadInner: '#2C728F',
          dash: 'rgba(200,245,255,0.38)',
          path: [
            { x: 0, y: 270 }, { x: 170, y: 270 }, { x: 170, y: 110 },
            { x: 330, y: 110 }, { x: 330, y: 255 }, { x: 495, y: 255 },
            { x: 495, y: 95 }, { x: 635, y: 95 }, { x: 635, y: 220 },
            { x: 690, y: 220 }
          ],
          pads: [
            { x: 100, y: 205 }, { x: 100, y: 120 }, { x: 250, y: 182 },
            { x: 250, y: 272 }, { x: 412, y: 182 }, { x: 412, y: 95 },
            { x: 565, y: 175 }, { x: 565, y: 280 }, { x: 665, y: 292 }
          ],
          props: [
            { x: 42, y: 66, e: '🌴' }, { x: 250, y: 50, e: '🪷' }, { x: 400, y: 315, e: '🌾' },
            { x: 660, y: 42, e: '⛵' }, { x: 80, y: 325, e: '🪷' }, { x: 495, y: 322, e: '🌴' }
          ]
        }
      };

      const TD_TOWER_TYPES = {
        firecracker: { name: 'Pháo Hoa', icon: '🧨', cost: 60, range: 126, dmg: 22, rate: 0.58, color: '#FFD54F', projSpeed: 430 },
        frost:       { name: 'Băng Giá', icon: '❄️', cost: 90, range: 132, dmg: 14, rate: 0.82, color: '#4FC3F7', projSpeed: 370, slow: 0.52 },
        lightning:   { name: 'Lôi Điện', icon: '⚡', cost: 115, range: 138, dmg: 26, rate: 0.92, color: '#C084FC', projSpeed: 0, chain: 3, armorPierce: true },
        dragon:      { name: 'Rồng Lửa', icon: '🐉', cost: 130, range: 140, dmg: 40, rate: 1.22, color: '#FF7043', projSpeed: 330, splash: 66 },
        sniper:      { name: 'Thần Tiễn', icon: '🎯', cost: 145, range: 220, dmg: 68, rate: 1.48, color: '#4ADE80', projSpeed: 760, crit: 0.35, armorPierce: true }
      };

      const TD_DIFF = {
        easy:   { label: 'Dễ', hpMul: 0.8, gold: 240, hp: 15, xuMul: 0.8 },
        normal: { label: 'Thường', hpMul: 1.0, gold: 200, hp: 12, xuMul: 1.0 },
        hard:   { label: 'Khó', hpMul: 1.32, gold: 180, hp: 10, xuMul: 1.5 }
      };

      const TD_TARGET_MODES = [
        { id: 'first', label: '🎯 Gần đích' },
        { id: 'strong', label: '💪 Máu cao' },
        { id: 'close', label: '📍 Gần nhất' }
      ];

      let tdMapId = 'plain';
      let tdDiffId = 'normal';
      let tdGold = 200, tdHp = 12, tdWave = 1, tdKills = 0;
      let tdSelectedType = 'firecracker';
      let tdSelectedPadIdx = -1;
      let tdHoverPadIdx = -1;
      let tdSpeed = 1;
      let tdAutoWave = false;
      let tdAutoWaveTimer = 0;
      let tdTowers = [];
      let tdEnemies = [];
      let tdProjectiles = [];
      let tdBolts = [];
      let tdRings = [];
      let tdParticles = [];
      let tdFloats = [];
      let tdSpawnQueue = 0, tdSpawnTimer = 0, tdWaveActive = false, tdGameOver = false;
      let tdQuizQueue = [], tdQuizCombo = 0;
      let tdBarrageCd = 0, tdFreezeCd = 0, tdGlobalFreezeTimer = 0;
      let tdTime = 0;

      function getTdMap() {
        return TD_MAPS[tdMapId] || TD_MAPS.plain;
      }

      const _prevStopGamesV19 = stopAllMiniGames;
      stopAllMiniGames = function () {
        _prevStopGamesV19();
        if (tdRafId !== null) { cancelAnimationFrame(tdRafId); tdRafId = null; }
        if (typeof stopMemTimer === 'function') stopMemTimer();
        if (typeof stopCatchLoop === 'function') stopCatchLoop();
      };

      function updateTdHud() {
        const remain = tdEnemies.length + tdSpawnQueue;
        if ($('tdWavePill')) $('tdWavePill').textContent = `Wave ${tdWave}`;
        if ($('tdGoldPill')) $('tdGoldPill').textContent = `💰 ${tdGold} Vàng`;
        if ($('tdHpPill')) $('tdHpPill').textContent = `🏯 ${tdHp} HP`;
        if ($('tdKillsPill')) $('tdKillsPill').textContent = `Hạ: ${tdKills}`;
        if ($('tdRemainPill')) {
          $('tdRemainPill').textContent = `Quái: ${remain}`;
          $('tdRemainPill').classList.toggle('hidden', !tdWaveActive);
        }
        if ($('tdStartWaveBtn')) {
          $('tdStartWaveBtn').disabled = tdWaveActive || tdGameOver;
          $('tdStartWaveBtn').textContent = tdWaveActive ? `⏳ Wave ${tdWave}` : `🚀 Gọi Wave ${tdWave}`;
        }
        if ($('tdSpeedBtn')) $('tdSpeedBtn').textContent = `⏩ ${tdSpeed}x`;
        if ($('tdAutoWaveBtn')) $('tdAutoWaveBtn').textContent = `🔄 Auto: ${tdAutoWave ? 'Bật' : 'Tắt'}`;
        if ($('tdSkillBarrageBtn')) {
          $('tdSkillBarrageBtn').disabled = tdBarrageCd > 0 || tdEnemies.length === 0 || tdGameOver;
          $('tdSkillBarrageBtn').textContent = tdBarrageCd > 0 ? `🌧️ ${Math.ceil(tdBarrageCd)}s` : '🌧️ Mưa Pháo';
        }
        if ($('tdSkillFreezeBtn')) {
          $('tdSkillFreezeBtn').disabled = tdFreezeCd > 0 || tdEnemies.length === 0 || tdGameOver;
          $('tdSkillFreezeBtn').textContent = tdFreezeCd > 0 ? `🧊 ${Math.ceil(tdFreezeCd)}s` : '🧊 Đóng Băng';
        }
        const nextReward = Math.min(150, 90 + tdQuizCombo * 15);
        if ($('tdEarnGoldBtn')) $('tdEarnGoldBtn').textContent = `📚 +${nextReward} Vàng`;
        updateTdActionBar();
      }

      function updateTdActionBar() {
        const bar = $('tdTowerActionBar');
        if (!bar) return;
        const tw = tdTowers.find(t => t.padIdx === tdSelectedPadIdx);
        if (!tw) { bar.classList.add('hidden'); return; }
        const spec = TD_TOWER_TYPES[tw.type];
        const upCost = Math.round(spec.cost * 0.8 * tw.level);
        const sellVal = Math.round(tw.invested * 0.7);
        const modeObj = TD_TARGET_MODES.find(m => m.id === (tw.targetMode || 'first')) || TD_TARGET_MODES[0];
        $('tdSelTowerInfo').textContent = `${spec.icon} ${spec.name} Lv${tw.level} · DMG ${Math.round(tw.dmg)} · R ${Math.round(tw.range)}`;
        if ($('tdTargetModeBtn')) $('tdTargetModeBtn').textContent = modeObj.label;
        const upBtn = $('tdUpgradeBtn');
        if (tw.level >= 4) {
          upBtn.textContent = '⭐ Tối đa Lv4';
          upBtn.disabled = true;
        } else {
          upBtn.textContent = `⬆️ Lv${tw.level + 1} (${upCost}V)`;
          upBtn.disabled = tdGold < upCost;
        }
        $('tdSellBtn').textContent = `💰 Bán (+${sellVal}V)`;
        bar.classList.remove('hidden');
      }

      function tdBurst(x, y, color, count = 12) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 35 + Math.random() * 120;
          tdParticles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, color, r: 2 + Math.random() * 2.5 });
        }
      }

      function spawnTdEnemy() {
        const map = getTdMap();
        const diff = TD_DIFF[tdDiffId] || TD_DIFF.normal;
        const isBoss = (tdWave % 5 === 0) && tdSpawnQueue === 1;
        const roll = Math.random();
        let kind = 'normal';
        if (isBoss) kind = 'boss';
        else if (tdWave >= 4 && roll < 0.14) kind = 'healer';
        else if (tdWave >= 3 && roll < 0.34) kind = 'armored';
        else if (tdWave >= 2 && roll < 0.56) kind = 'runner';
        else if (roll < 0.72) kind = 'swarm';

        const baseHp = (50 + (tdWave - 1) * 34) * diff.hpMul;
        const defs = {
          normal:  { hp: baseHp, speed: 56 + tdWave * 2, bounty: 12, emoji: '🧟', dmgBase: 1, armor: 0 },
          runner:  { hp: baseHp * 0.72, speed: 92 + tdWave * 2.2, bounty: 15, emoji: '👻', dmgBase: 1, armor: 0 },
          armored: { hp: baseHp * 1.65, speed: 42 + tdWave * 1.4, bounty: 22, emoji: '🛡️', dmgBase: 1, armor: 0.32 },
          swarm:   { hp: baseHp * 0.5, speed: 72 + tdWave * 2, bounty: 9, emoji: '💨', dmgBase: 1, armor: 0 },
          healer:  { hp: baseHp * 1.05, speed: 50 + tdWave * 1.5, bounty: 24, emoji: '🧙', dmgBase: 1, armor: 0, healCd: 2.0 },
          boss:    { hp: baseHp * 4.4, speed: 34 + tdWave * 0.7, bounty: 75, emoji: '👹', dmgBase: 3, armor: 0.2 }
        };
        const d = defs[kind];
        tdEnemies.push({
          kind,
          x: map.path[0].x,
          y: map.path[0].y,
          wp: 1,
          hp: d.hp,
          maxHp: d.hp,
          speed: d.speed,
          bounty: d.bounty,
          emoji: d.emoji,
          slowTimer: 0,
          dmgBase: d.dmgBase,
          armor: d.armor,
          healCd: d.healCd || 0
        });
      }

      function startTdWave() {
        if (tdWaveActive || tdGameOver) return;
        tdWaveActive = true;
        tdSpawnQueue = 6 + tdWave * 2 + (tdWave >= 5 ? 2 : 0);
        tdSpawnTimer = 0.08;
        $('tdFeedback').textContent = (tdWave % 5 === 0)
          ? `👹 WAVE BOSS ${tdWave}! Dùng kỹ năng Mưa Pháo / Đóng Băng khi cần nhé!`
          : `⚔️ Wave ${tdWave} bắt đầu! Giữ vững thành nhé!`;
        $('tdFeedback').className = 'feedback-text';
        updateTdHud();
      }

      function pickTdTarget(tw) {
        const mode = tw.targetMode || 'first';
        const map = getTdMap();
        let best = null;
        let bestScore = -Infinity;
        tdEnemies.forEach(en => {
          if (en.hp <= 0) return;
          const distToTw = Math.hypot(en.x - tw.x, en.y - tw.y);
          if (distToTw > tw.range) return;
          let score = 0;
          if (mode === 'strong') score = en.hp;
          else if (mode === 'close') score = -distToTw;
          else score = en.wp * 1000 - (map.path[en.wp] ? Math.hypot(map.path[en.wp].x - en.x, map.path[en.wp].y - en.y) : 0);
          if (score > bestScore) { bestScore = score; best = en; }
        });
        return best;
      }

      function applyTdDamage(en, rawDmg, color, armorPierce = false, isCrit = false) {
        const finalDmg = armorPierce ? rawDmg : rawDmg * (1 - (en.armor || 0));
        en.hp -= finalDmg;
        if (isCrit) tdFloats.push({ x: en.x, y: en.y - 26, text: `CRIT -${Math.round(finalDmg)}`, color: '#4ADE80', life: 0.75 });
        if (en.hp <= 0) {
          tdGold += en.bounty;
          tdKills += 1;
          tdBurst(en.x, en.y, color, en.kind === 'boss' ? 24 : 10);
          tdFloats.push({ x: en.x, y: en.y - 10, text: `+${en.bounty}V`, color: '#FFD54F', life: 0.7 });
        }
      }

      function openTdQuiz() {
        if (tdGameOver) return;
        const pool = getGameBank();
        if (!pool.length) return;
        if (tdQuizQueue.length === 0) tdQuizQueue = shuffleArray(pool.slice());
        const q = tdQuizQueue.pop();
        const reward = Math.min(150, 90 + tdQuizCombo * 15);
        if ($('tdQuizTitle')) $('tdQuizTitle').textContent = `📚 Trả lời đúng nhận +${reward} Vàng!${tdQuizCombo > 0 ? ` (Combo ×${tdQuizCombo})` : ''}`;
        $('tdQuizQuestion').textContent = q.question;
        const box = $('tdQuizOptions');
        box.innerHTML = '';
        q.options.forEach((opt, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'option-btn';
          b.style.cssText = 'padding:8px 10px; font-size:0.82rem;';
          b.innerHTML = `<span class="option-key">${KEYS[i]}</span><span class="option-label"></span>`;
          b.querySelector('.option-label').textContent = opt;
          b.addEventListener('click', () => {
            if (i === q.correct) {
              tdGold += reward;
              tdQuizCombo += 1;
              tdFloats.push({ x: 360, y: 46, text: `+${reward} Vàng!`, color: '#FFD54F', life: 1.0 });
              $('tdFeedback').textContent = `✅ Chính xác! +${reward} Vàng (Combo câu hỏi: ${tdQuizCombo}).`;
              $('tdFeedback').className = 'feedback-text ok';
              playTone(760, 0.12, 'sine', 0.07);
            } else {
              tdQuizCombo = 0;
              $('tdFeedback').textContent = `❌ Chưa đúng! Đáp án là ${KEYS[q.correct]}.`;
              $('tdFeedback').className = 'feedback-text bad';
              playTone(210, 0.16, 'triangle', 0.06);
            }
            $('tdQuizBox').classList.add('hidden');
            updateTdHud();
          });
          box.appendChild(b);
        });
        $('tdQuizBox').classList.remove('hidden');
      }

      function castTdBarrage() {
        if (tdBarrageCd > 0 || tdEnemies.length === 0 || tdGameOver) return;
        tdBarrageCd = 22;
        const dmg = 52 + tdWave * 16;
        tdEnemies.slice().forEach(en => {
          if (en.hp <= 0) return;
          applyTdDamage(en, dmg, '#FF7043', true, false);
          tdRings.push({ x: en.x, y: en.y, r: 8, maxR: 52, color: '#FF8A65', life: 0.42 });
          tdBurst(en.x, en.y, '#FFD54F', 8);
        });
        playTone(180, 0.28, 'sawtooth', 0.08);
        $('tdFeedback').textContent = `🌧️ Mưa Pháo giáng xuống! Gây ${dmg} sát thương xuyên giáp toàn bản đồ!`;
        $('tdFeedback').className = 'feedback-text ok';
        updateTdHud();
      }

      function castTdFreeze() {
        if (tdFreezeCd > 0 || tdEnemies.length === 0 || tdGameOver) return;
        tdFreezeCd = 28;
        tdGlobalFreezeTimer = 3.5;
        tdEnemies.forEach(en => {
          en.slowTimer = Math.max(en.slowTimer, 3.5);
          tdRings.push({ x: en.x, y: en.y, r: 6, maxR: 38, color: '#4FC3F7', life: 0.45 });
        });
        playTone(540, 0.25, 'triangle', 0.07);
        $('tdFeedback').textContent = '🧊 Toàn bộ quái đã bị Đóng Băng trong 3,5 giây!';
        $('tdFeedback').className = 'feedback-text ok';
        updateTdHud();
      }

      function tdLoop(now) {
        const rawDt = Math.min(0.05, Math.max(0.001, (now - tdLastNow) / 1000));
        tdLastNow = now;
        if (!tdCtx) return;
        const dt = rawDt * tdSpeed;
        tdTime += rawDt;

        const map = getTdMap();
        if (tdBarrageCd > 0) tdBarrageCd = Math.max(0, tdBarrageCd - rawDt);
        if (tdFreezeCd > 0) tdFreezeCd = Math.max(0, tdFreezeCd - rawDt);
        if (tdGlobalFreezeTimer > 0) tdGlobalFreezeTimer = Math.max(0, tdGlobalFreezeTimer - dt);

        // Spawn enemies
        if (tdWaveActive && tdSpawnQueue > 0 && !tdGameOver) {
          tdSpawnTimer -= dt;
          if (tdSpawnTimer <= 0) {
            spawnTdEnemy();
            tdSpawnQueue -= 1;
            tdSpawnTimer = Math.max(0.36, 1.05 - tdWave * 0.045);
          }
        }

        // Update enemies
        const endPt = map.path[map.path.length - 1];
        tdEnemies = tdEnemies.filter(en => {
          if (en.hp <= 0) return false;
          if (en.slowTimer > 0) en.slowTimer -= dt;
          if (en.kind === 'healer' && tdGlobalFreezeTimer <= 0) {
            en.healCd -= dt;
            if (en.healCd <= 0) {
              en.healCd = 2.2;
              tdEnemies.forEach(ally => {
                if (ally.hp > 0 && Math.hypot(ally.x - en.x, ally.y - en.y) <= 75) {
                  ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.08);
                }
              });
              tdRings.push({ x: en.x, y: en.y, r: 8, maxR: 60, color: '#86EFAC', life: 0.45 });
            }
          }
          const spd = tdGlobalFreezeTimer > 0 ? 0 : en.speed * (en.slowTimer > 0 ? 0.5 : 1);
          const target = map.path[en.wp];
          if (!target) {
            tdHp -= en.dmgBase;
            tdFloats.push({ x: endPt.x - 16, y: endPt.y - 24, text: `-${en.dmgBase} HP`, color: '#FF5252', life: 0.9 });
            playTone(170, 0.18, 'sawtooth', 0.06);
            updateTdHud();
            return false;
          }
          if (spd > 0) {
            const dx = target.x - en.x, dy = target.y - en.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= spd * dt + 2) {
              en.x = target.x; en.y = target.y; en.wp += 1;
            } else {
              en.x += (dx / dist) * spd * dt;
              en.y += (dy / dist) * spd * dt;
            }
          }
          return en.hp > 0;
        });

        // Game Over check
        if (tdHp <= 0 && !tdGameOver) {
          tdGameOver = true;
          stopAllMiniGames();
          const diff = TD_DIFF[tdDiffId] || TD_DIFF.normal;
          const reward = Math.min(260, Math.round(((tdWave - 1) * 20 + tdKills * 2) * diff.xuMul));
          if (reward > 0) addCoins(reward, 'td');
          showModal('Thành thất thủ! 🏯', `Bản đồ ${map.name} (${diff.label}): trụ tới Wave ${tdWave}, hạ ${tdKills} quái · Thưởng +${reward.toLocaleString('vi-VN')} Xu game!`, '💥', 'Chơi lại', 'danger', startTdGame);
          return;
        }

        // Wave cleared
        if (tdWaveActive && tdSpawnQueue === 0 && tdEnemies.length === 0 && !tdGameOver) {
          tdWaveActive = false;
          const clearBonus = 50 + tdWave * 14;
          tdGold += clearBonus;
          tdWave += 1;
          tdAutoWaveTimer = 2.0;
          $('tdFeedback').textContent = `🎉 Vượt Wave! Thưởng +${clearBonus} Vàng. Sẵn sàng cho Wave ${tdWave}!`;
          $('tdFeedback').className = 'feedback-text ok';
          playTone(840, 0.18, 'sine', 0.07);
          updateTdHud();
        }
        if (!tdWaveActive && tdAutoWave && !tdGameOver) {
          tdAutoWaveTimer -= rawDt;
          if (tdAutoWaveTimer <= 0) startTdWave();
        }

        // Update towers & firing
        tdTowers.forEach(tw => {
          tw.cd -= dt;
          if (tw.cd <= 0 && tdEnemies.length > 0) {
            const best = pickTdTarget(tw);
            if (best) {
              const spec = TD_TOWER_TYPES[tw.type];
              tw.cd = tw.rate;
              if (tw.type === 'lightning') {
                const maxChain = spec.chain + (tw.level >= 3 ? 1 : 0);
                const hit = [best];
                let curr = best;
                while (hit.length < maxChain) {
                  let nxt = null, bestD = 125;
                  tdEnemies.forEach(cand => {
                    if (cand.hp <= 0 || hit.includes(cand)) return;
                    const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
                    if (d < bestD) { bestD = d; nxt = cand; }
                  });
                  if (!nxt) break;
                  hit.push(nxt);
                  curr = nxt;
                }
                let prev = { x: tw.x, y: tw.y };
                hit.forEach((en, idx) => {
                  tdBolts.push({ x1: prev.x, y1: prev.y, x2: en.x, y2: en.y, color: spec.color, life: 0.18 });
                  applyTdDamage(en, tw.dmg * Math.pow(0.84, idx), spec.color, true, false);
                  prev = { x: en.x, y: en.y };
                });
                playTone(680, 0.05, 'square', 0.025);
              } else {
                const isCrit = spec.crit ? Math.random() < spec.crit : false;
                tdProjectiles.push({
                  x: tw.x, y: tw.y, target: best,
                  speed: spec.projSpeed,
                  dmg: isCrit ? tw.dmg * 2.1 : tw.dmg,
                  color: spec.color,
                  slow: spec.slow || 0,
                  splash: spec.splash || 0,
                  armorPierce: Boolean(spec.armorPierce),
                  isCrit
                });
              }
            }
          }
        });

        // Update projectiles
        tdProjectiles = tdProjectiles.filter(p => {
          if (!p.target || p.target.hp <= 0) return false;
          const dx = p.target.x - p.x, dy = p.target.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= p.speed * dt + 8) {
            const hitTargets = p.splash > 0
              ? tdEnemies.filter(en => en.hp > 0 && Math.hypot(en.x - p.target.x, en.y - p.target.y) <= p.splash)
              : [p.target];
            hitTargets.forEach(en => {
              if (p.slow > 0) en.slowTimer = Math.max(en.slowTimer, 2.3);
              applyTdDamage(en, p.dmg, p.color, p.armorPierce, p.isCrit);
            });
            if (p.splash > 0) {
              tdBurst(p.target.x, p.target.y, '#FF7043', 14);
              tdRings.push({ x: p.target.x, y: p.target.y, r: 6, maxR: p.splash, color: '#FF7043', life: 0.32 });
            }
            return false;
          }
          p.x += (dx / dist) * p.speed * dt;
          p.y += (dy / dist) * p.speed * dt;
          return true;
        });

        // Update HUD periodically for cooldown labels
        if (Math.floor(tdTime * 4) !== Math.floor((tdTime - rawDt) * 4)) updateTdHud();

        // Draw map background
        tdCtx.fillStyle = map.bg;
        tdCtx.fillRect(0, 0, 720, 360);
        tdCtx.strokeStyle = map.grid;
        tdCtx.lineWidth = 1;
        for (let gx = 0; gx < 720; gx += 40) { tdCtx.beginPath(); tdCtx.moveTo(gx, 0); tdCtx.lineTo(gx, 360); tdCtx.stroke(); }
        for (let gy = 0; gy < 360; gy += 40) { tdCtx.beginPath(); tdCtx.moveTo(0, gy); tdCtx.lineTo(720, gy); tdCtx.stroke(); }

        // Ambient props
        tdCtx.font = '24px serif';
        tdCtx.textAlign = 'center';
        tdCtx.textBaseline = 'middle';
        (map.props || []).forEach(pr => {
          tdCtx.globalAlpha = 0.72;
          tdCtx.fillText(pr.e, pr.x, pr.y);
        });
        tdCtx.globalAlpha = 1;

        // Road
        tdCtx.lineCap = 'round';
        tdCtx.lineJoin = 'round';
        tdCtx.strokeStyle = map.roadOuter;
        tdCtx.lineWidth = 42;
        tdCtx.beginPath();
        map.path.forEach((pt, i) => i === 0 ? tdCtx.moveTo(pt.x, pt.y) : tdCtx.lineTo(pt.x, pt.y));
        tdCtx.stroke();
        tdCtx.strokeStyle = map.roadInner;
        tdCtx.lineWidth = 32;
        tdCtx.stroke();
        tdCtx.setLineDash([10, 12]);
        tdCtx.lineDashOffset = tdMapId === 'river' ? -tdTime * 28 : 0;
        tdCtx.strokeStyle = map.dash;
        tdCtx.lineWidth = 2;
        tdCtx.stroke();
        tdCtx.setLineDash([]);

        // Spawn gate & Fortress
        tdCtx.font = '26px serif';
        tdCtx.fillText('🌀', Math.max(18, map.path[0].x + 14), map.path[0].y);
        tdCtx.font = '40px serif';
        tdCtx.fillText('🏯', endPt.x, endPt.y - 2);

        // Global freeze overlay tint
        if (tdGlobalFreezeTimer > 0) {
          tdCtx.fillStyle = 'rgba(79,195,247,0.14)';
          tdCtx.fillRect(0, 0, 720, 360);
        }

        // Build pads & towers
        map.pads.forEach((pad, idx) => {
          const tw = tdTowers.find(t => t.padIdx === idx);
          if ((idx === tdSelectedPadIdx && tw) || (idx === tdHoverPadIdx && !tw)) {
            const rShow = tw ? tw.range : TD_TOWER_TYPES[tdSelectedType].range;
            tdCtx.fillStyle = tw ? 'rgba(255,213,79,0.11)' : 'rgba(255,255,255,0.08)';
            tdCtx.strokeStyle = tw ? 'rgba(255,213,79,0.55)' : 'rgba(255,255,255,0.38)';
            tdCtx.lineWidth = 1.5;
            tdCtx.beginPath();
            tdCtx.arc(pad.x, pad.y, rShow, 0, Math.PI * 2);
            tdCtx.fill();
            tdCtx.stroke();
          }
          tdCtx.beginPath();
          tdCtx.arc(pad.x, pad.y, 22, 0, Math.PI * 2);
          tdCtx.fillStyle = tw ? '#2B1B17' : 'rgba(255,213,79,0.20)';
          tdCtx.fill();
          tdCtx.strokeStyle = idx === tdSelectedPadIdx ? '#FFF' : (tw ? TD_TOWER_TYPES[tw.type].color : '#F5C542');
          tdCtx.lineWidth = tw ? 2.5 : 2;
          tdCtx.stroke();
          if (tw) {
            const spec = TD_TOWER_TYPES[tw.type];
            tdCtx.font = '23px serif';
            tdCtx.fillText(spec.icon, pad.x, pad.y - 1);
            tdCtx.fillStyle = '#FFD54F';
            tdCtx.font = 'bold 9px Inter, sans-serif';
            tdCtx.fillText('Lv' + tw.level, pad.x, pad.y + 16);
          } else {
            tdCtx.fillStyle = '#FFE082';
            tdCtx.font = 'bold 18px Inter, sans-serif';
            tdCtx.fillText('+', pad.x, pad.y + 1);
          }
        });

        // Enemies
        tdEnemies.forEach(en => {
          if (en.hp <= 0) return;
          // Shadow
          tdCtx.fillStyle = 'rgba(0,0,0,0.28)';
          tdCtx.beginPath();
          tdCtx.ellipse(en.x, en.y + 12, en.kind === 'boss' ? 16 : 10, 5, 0, 0, Math.PI * 2);
          tdCtx.fill();
          tdCtx.save();
          if (tdGlobalFreezeTimer > 0 || en.slowTimer > 0) tdCtx.filter = 'hue-rotate(150deg) brightness(1.18)';
          tdCtx.font = en.kind === 'boss' ? '34px serif' : (en.kind === 'swarm' ? '20px serif' : '25px serif');
          tdCtx.fillText(en.emoji, en.x, en.y);
          tdCtx.restore();
          const w = en.kind === 'boss' ? 40 : 26;
          tdCtx.fillStyle = 'rgba(0,0,0,0.6)';
          tdCtx.fillRect(en.x - w / 2, en.y - 23, w, 5);
          tdCtx.fillStyle = en.hp / en.maxHp > 0.45 ? '#4ADE80' : '#EF5350';
          tdCtx.fillRect(en.x - w / 2, en.y - 23, w * Math.max(0, en.hp / en.maxHp), 5);
        });

        // Chain lightning bolts
        tdBolts = tdBolts.filter(b => {
          b.life -= rawDt;
          if (b.life <= 0) return false;
          tdCtx.save();
          tdCtx.strokeStyle = b.color;
          tdCtx.globalAlpha = Math.min(1, b.life * 6);
          tdCtx.lineWidth = 3;
          tdCtx.beginPath();
          tdCtx.moveTo(b.x1, b.y1);
          const mx = (b.x1 + b.x2) / 2 + (Math.random() - 0.5) * 16;
          const my = (b.y1 + b.y2) / 2 + (Math.random() - 0.5) * 16;
          tdCtx.lineTo(mx, my);
          tdCtx.lineTo(b.x2, b.y2);
          tdCtx.stroke();
          tdCtx.restore();
          return true;
        });

        // Expanding rings
        tdRings = tdRings.filter(rg => {
          rg.life -= rawDt;
          if (rg.life <= 0) return false;
          rg.r += (rg.maxR - rg.r) * Math.min(1, rawDt * 12);
          tdCtx.save();
          tdCtx.strokeStyle = rg.color;
          tdCtx.globalAlpha = Math.max(0, rg.life * 2);
          tdCtx.lineWidth = 2.5;
          tdCtx.beginPath();
          tdCtx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
          tdCtx.stroke();
          tdCtx.restore();
          return true;
        });

        // Projectiles
        tdProjectiles.forEach(p => {
          tdCtx.fillStyle = p.isCrit ? '#4ADE80' : p.color;
          tdCtx.beginPath();
          tdCtx.arc(p.x, p.y, p.splash > 0 ? 6 : (p.isCrit ? 5 : 4), 0, Math.PI * 2);
          tdCtx.fill();
        });

        // Particles & floats
        tdParticles = tdParticles.filter(pt => {
          pt.life -= rawDt; if (pt.life <= 0) return false;
          pt.x += pt.vx * rawDt; pt.y += pt.vy * rawDt;
          tdCtx.globalAlpha = Math.max(0, pt.life * 2);
          tdCtx.fillStyle = pt.color;
          tdCtx.beginPath(); tdCtx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); tdCtx.fill();
          tdCtx.globalAlpha = 1;
          return true;
        });
        tdFloats = tdFloats.filter(ft => {
          ft.life -= rawDt; if (ft.life <= 0) return false;
          ft.y -= 28 * rawDt;
          tdCtx.globalAlpha = Math.max(0, ft.life);
          tdCtx.font = 'bold 12px Inter, sans-serif';
          tdCtx.fillStyle = ft.color;
          tdCtx.fillText(ft.text, ft.x, ft.y);
          tdCtx.globalAlpha = 1;
          return true;
        });

        tdRafId = requestAnimationFrame(tdLoop);
      }

      function startTdGame() {
        stopAllMiniGames();
        tdMapId = ($('tdMapSelect') && $('tdMapSelect').value) || 'plain';
        tdDiffId = ($('tdDiffSelect') && $('tdDiffSelect').value) || 'normal';
        const diff = TD_DIFF[tdDiffId] || TD_DIFF.normal;
        tdGold = diff.gold; tdHp = diff.hp; tdWave = 1; tdKills = 0;
        tdTowers = []; tdEnemies = []; tdProjectiles = []; tdBolts = []; tdRings = []; tdParticles = []; tdFloats = [];
        tdSpawnQueue = 0; tdWaveActive = false; tdGameOver = false; tdSelectedPadIdx = -1; tdHoverPadIdx = -1;
        tdBarrageCd = 0; tdFreezeCd = 0; tdGlobalFreezeTimer = 0; tdQuizCombo = 0; tdAutoWaveTimer = 0;
        tdQuizQueue = shuffleArray(getGameBank().slice());
        if ($('tdQuizBox')) $('tdQuizBox').classList.add('hidden');
        $('tdFeedback').textContent = `Bản đồ ${getTdMap().name} (${diff.label}): chọn tháp rồi nhấn ô tròn vàng để xây!`;
        $('tdFeedback').className = 'feedback-text';
        updateTdHud();
        showScreen('game-td');
        tdLastNow = performance.now();
        tdRafId = requestAnimationFrame(tdLoop);
      }

      if (tdCanvas) {
        tdCanvas.addEventListener('mousemove', e => {
          const rect = tdCanvas.getBoundingClientRect();
          const cx = (e.clientX - rect.left) * (720 / rect.width);
          const cy = (e.clientY - rect.top) * (360 / rect.height);
          let hit = -1;
          getTdMap().pads.forEach((p, idx) => {
            if (Math.hypot(cx - p.x, cy - p.y) <= 28) hit = idx;
          });
          tdHoverPadIdx = hit;
        });
        tdCanvas.addEventListener('mouseleave', () => { tdHoverPadIdx = -1; });
        tdCanvas.addEventListener('click', e => {
          if (tdGameOver) return;
          const map = getTdMap();
          const rect = tdCanvas.getBoundingClientRect();
          const cx = (e.clientX - rect.left) * (720 / rect.width);
          const cy = (e.clientY - rect.top) * (360 / rect.height);
          let hitPad = -1;
          map.pads.forEach((p, idx) => {
            if (Math.hypot(cx - p.x, cy - p.y) <= 28) hitPad = idx;
          });
          if (hitPad === -1) { tdSelectedPadIdx = -1; updateTdActionBar(); return; }
          const existing = tdTowers.find(t => t.padIdx === hitPad);
          if (existing) {
            tdSelectedPadIdx = hitPad;
            updateTdActionBar();
            return;
          }
          const spec = TD_TOWER_TYPES[tdSelectedType];
          if (tdGold < spec.cost) {
            $('tdFeedback').textContent = `Cần ${spec.cost} Vàng để xây ${spec.name}! Nhấn nút "📚 +Vàng" nhé.`;
            $('tdFeedback').className = 'feedback-text bad';
            return;
          }
          tdGold -= spec.cost;
          tdTowers.push({
            padIdx: hitPad, x: map.pads[hitPad].x, y: map.pads[hitPad].y,
            type: tdSelectedType, level: 1, invested: spec.cost,
            dmg: spec.dmg, range: spec.range, rate: spec.rate, cd: 0,
            targetMode: tdSelectedType === 'sniper' ? 'strong' : 'first'
          });
          tdSelectedPadIdx = hitPad;
          tdBurst(map.pads[hitPad].x, map.pads[hitPad].y, spec.color, 12);
          playTone(620, 0.1, 'sine', 0.06);
          $('tdFeedback').textContent = `✅ Đã xây ${spec.icon} ${spec.name}!`;
          $('tdFeedback').className = 'feedback-text ok';
          updateTdHud();
        });
      }

      document.querySelectorAll('[data-td-tower]').forEach(btn => {
        btn.addEventListener('click', () => {
          tdSelectedType = btn.dataset.tdTower || 'firecracker';
          document.querySelectorAll('[data-td-tower]').forEach(b => b.classList.toggle('active', b === btn));
        });
      });
      if ($('tdMapSelect')) $('tdMapSelect').addEventListener('change', startTdGame);
      if ($('tdDiffSelect')) $('tdDiffSelect').addEventListener('change', startTdGame);
      if ($('tdSpeedBtn')) $('tdSpeedBtn').addEventListener('click', () => {
        tdSpeed = tdSpeed === 1 ? 2 : 1;
        updateTdHud();
      });
      if ($('tdAutoWaveBtn')) $('tdAutoWaveBtn').addEventListener('click', () => {
        tdAutoWave = !tdAutoWave;
        tdAutoWaveTimer = 1.0;
        updateTdHud();
      });
      if ($('tdSkillBarrageBtn')) $('tdSkillBarrageBtn').addEventListener('click', castTdBarrage);
      if ($('tdSkillFreezeBtn')) $('tdSkillFreezeBtn').addEventListener('click', castTdFreeze);
      if ($('tdStartWaveBtn')) $('tdStartWaveBtn').addEventListener('click', startTdWave);
      if ($('tdEarnGoldBtn')) $('tdEarnGoldBtn').addEventListener('click', openTdQuiz);
      if ($('tdQuizCloseBtn')) $('tdQuizCloseBtn').addEventListener('click', () => $('tdQuizBox').classList.add('hidden'));
      if ($('tdDeselectBtn')) $('tdDeselectBtn').addEventListener('click', () => { tdSelectedPadIdx = -1; updateTdActionBar(); });
      if ($('tdTargetModeBtn')) $('tdTargetModeBtn').addEventListener('click', () => {
        const tw = tdTowers.find(t => t.padIdx === tdSelectedPadIdx);
        if (!tw) return;
        const idx = TD_TARGET_MODES.findIndex(m => m.id === (tw.targetMode || 'first'));
        tw.targetMode = TD_TARGET_MODES[(idx + 1) % TD_TARGET_MODES.length].id;
        updateTdActionBar();
      });
      if ($('tdUpgradeBtn')) $('tdUpgradeBtn').addEventListener('click', () => {
        const tw = tdTowers.find(t => t.padIdx === tdSelectedPadIdx);
        if (!tw || tw.level >= 4) return;
        const spec = TD_TOWER_TYPES[tw.type];
        const upCost = Math.round(spec.cost * 0.8 * tw.level);
        if (tdGold < upCost) return;
        tdGold -= upCost;
        tw.invested += upCost;
        tw.level += 1;
        tw.dmg = Math.round(tw.dmg * 1.42);
        tw.range = Math.round(tw.range * 1.1);
        tw.rate = Math.max(0.28, tw.rate * 0.88);
        tdRings.push({ x: tw.x, y: tw.y, r: 8, maxR: 48, color: '#FFD54F', life: 0.35 });
        playTone(860, 0.12, 'sine', 0.07);
        updateTdHud();
      });
      if ($('tdSellBtn')) $('tdSellBtn').addEventListener('click', () => {
        const idx = tdTowers.findIndex(t => t.padIdx === tdSelectedPadIdx);
        if (idx === -1) return;
        const refund = Math.round(tdTowers[idx].invested * 0.7);
        tdGold += refund;
        tdTowers.splice(idx, 1);
        tdSelectedPadIdx = -1;
        $('tdFeedback').textContent = `Đã bán tháp (+${refund} Vàng).`;
        $('tdFeedback').className = 'feedback-text';
        updateTdHud();
      });
      if ($('btnLaunchTD')) $('btnLaunchTD').addEventListener('click', startTdGame);
      if ($('tdQuitBtn')) $('tdQuitBtn').addEventListener('click', openGamesHub);

      // ===================== v20.0: 4 NEW NON-DUPLICATE MINIGAMES =====================
      // --- GAME A: MEMORY MATCH (LẬT THẺ GHÉP CẶP) ---
      let memCards = [], memFlipped = [], memMatchedPairs = 0, memTotalPairs = 6;
      let memMoves = 0, memSeconds = 0, memTimerId = null, memLocked = false;

      function stopMemTimer() {
        if (memTimerId !== null) { clearInterval(memTimerId); memTimerId = null; }
      }
      function shortenText(str, maxLen = 58) {
        const s = String(str || '').trim();
        return s.length > maxLen ? s.slice(0, maxLen - 1) + '…' : s;
      }
      function updateMemHud() {
        if ($('memPairsPill')) $('memPairsPill').textContent = `Cặp: ${memMatchedPairs} / ${memTotalPairs}`;
        if ($('memMovesPill')) $('memMovesPill').textContent = `Lượt: ${memMoves}`;
        if ($('memTimePill')) $('memTimePill').textContent = `⏱ ${memSeconds}s`;
      }
      function renderMemBoard() {
        const board = $('memBoard');
        if (!board) return;
        board.innerHTML = '';
        memCards.forEach((c, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          const isFaceUp = c.matched || memFlipped.includes(idx);
          btn.className = 'mem-card ' + (c.kind === 'q' ? 'is-q' : 'is-a') + (isFaceUp ? ' flipped' : ' face-down') + (c.matched ? ' matched' : '') + (c.wrong ? ' wrong' : '');
          btn.textContent = isFaceUp ? c.short : (c.kind === 'q' ? '❓' : '💡');
          btn.title = isFaceUp ? c.full : 'Nhấn để lật thẻ';
          btn.disabled = c.matched || memLocked;
          btn.addEventListener('click', () => flipMemCard(idx));
          board.appendChild(btn);
        });
      }
      function flipMemCard(idx) {
        if (memLocked || memFlipped.includes(idx) || memCards[idx].matched) return;
        memFlipped.push(idx);
        playTone(520, 0.06, 'sine', 0.04);
        renderMemBoard();
        if (memFlipped.length < 2) return;
        memMoves += 1;
        const [a, b] = memFlipped;
        const cA = memCards[a], cB = memCards[b];
        if (cA.pairId === cB.pairId && cA.kind !== cB.kind) {
          cA.matched = true;
          cB.matched = true;
          memFlipped = [];
          memMatchedPairs += 1;
          playTone(760, 0.14, 'sine', 0.07);
          $('memFeedback').textContent = '✅ Tuyệt vời! Ghép đúng 1 cặp Câu hỏi ↔ Đáp án!';
          $('memFeedback').className = 'feedback-text ok';
          updateMemHud();
          renderMemBoard();
          if (memMatchedPairs >= memTotalPairs) {
            stopMemTimer();
            const reward = Math.max(20, Math.min(120, memTotalPairs * 12 - Math.max(0, memMoves - memTotalPairs) * 2));
            addCoins(reward, 'memory');
            showModal('Hoàn thành Lật Thẻ! 🃏', `Bạn ghép đủ ${memTotalPairs} cặp trong ${memMoves} lượt (${memSeconds}s) và nhận +${reward.toLocaleString('vi-VN')} Xu game!`, '🏆', 'Chơi lại', 'info', startMemoryGame);
          }
        } else {
          memLocked = true;
          cA.wrong = true; cB.wrong = true;
          playTone(210, 0.12, 'triangle', 0.05);
          $('memFeedback').textContent = '❌ Chưa khớp, ghi nhớ vị trí thẻ nhé!';
          $('memFeedback').className = 'feedback-text bad';
          updateMemHud();
          renderMemBoard();
          setTimeout(() => {
            cA.wrong = false; cB.wrong = false;
            memFlipped = [];
            memLocked = false;
            renderMemBoard();
          }, 720);
        }
      }
      function startMemoryGame() {
        stopAllMiniGames();
        const bank = shuffleArray(getGameBank().slice());
        memTotalPairs = Math.min(Number(($('memSizeSelect') && $('memSizeSelect').value) || 6), bank.length);
        memMatchedPairs = 0; memMoves = 0; memSeconds = 0; memFlipped = []; memLocked = false;
        const deck = [];
        bank.slice(0, memTotalPairs).forEach((q, i) => {
          deck.push({ pairId: i, kind: 'q', full: q.question, short: shortenText(q.question, 62), matched: false, wrong: false });
          deck.push({ pairId: i, kind: 'a', full: q.options[q.correct], short: shortenText(q.options[q.correct], 52), matched: false, wrong: false });
        });
        memCards = shuffleArray(deck);
        $('memFeedback').textContent = 'Lật 2 thẻ để ghép đúng cặp Câu hỏi (❓) ↔ Đáp án (💡)!';
        $('memFeedback').className = 'feedback-text';
        updateMemHud();
        renderMemBoard();
        showScreen('game-memory');
        memTimerId = setInterval(() => {
          memSeconds += 1;
          updateMemHud();
        }, 1000);
      }
      if ($('btnLaunchMemory')) $('btnLaunchMemory').addEventListener('click', startMemoryGame);
      if ($('memRestartBtn')) $('memRestartBtn').addEventListener('click', startMemoryGame);
      if ($('memSizeSelect')) $('memSizeSelect').addEventListener('change', startMemoryGame);
      if ($('memQuitBtn')) $('memQuitBtn').addEventListener('click', openGamesHub);

      // --- GAME B: WORD SCRAMBLE (GHÉP TỪ BÍ MẬT) ---
      let scrQueue = [], scrRound = 0, scrTotalRounds = 8, scrScore = 0, scrStreak = 0;
      let scrTargetTokens = [], scrBankItems = [], scrPicked = [], scrHintCount = 0;

      function tokenizeAnswer(ansText) {
        const clean = String(ansText || '').trim().replace(/[.。]+$/, '').trim();
        const words = clean.split(/\s+/).filter(Boolean);
        if (words.length >= 2) return words;
        if (clean.length >= 2) return Array.from(clean);
        return [clean];
      }
      function updateScrHud() {
        if ($('scrRoundPill')) $('scrRoundPill').textContent = `Vòng ${Math.min(scrRound + 1, scrTotalRounds)} / ${scrTotalRounds}`;
        if ($('scrScorePill')) $('scrScorePill').textContent = `Đúng: ${scrScore}`;
        if ($('scrStreakPill')) $('scrStreakPill').textContent = `Combo: ${scrStreak}`;
      }
      function renderScrTiles() {
        const slot = $('scrAnswerSlot');
        const bank = $('scrBank');
        if (!slot || !bank) return;
        slot.innerHTML = '';
        bank.innerHTML = '';
        scrPicked.forEach((bIdx, pos) => {
          const item = scrBankItems[bIdx];
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'scr-tile in-slot' + (item.hinted ? ' hinted' : '');
          b.textContent = item.text;
          b.addEventListener('click', () => {
            if (item.hinted) return;
            scrPicked.splice(pos, 1);
            item.used = false;
            renderScrTiles();
          });
          slot.appendChild(b);
        });
        scrBankItems.forEach((item, idx) => {
          if (item.used) return;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'scr-tile';
          b.textContent = item.text;
          b.addEventListener('click', () => {
            item.used = true;
            scrPicked.push(idx);
            playTone(580, 0.04, 'sine', 0.035);
            renderScrTiles();
          });
          bank.appendChild(b);
        });
      }
      function loadScrRound() {
        if (scrRound >= scrTotalRounds || scrRound >= scrQueue.length) {
          const reward = Math.min(140, scrScore * 12 + scrStreak * 4);
          if (reward > 0) addCoins(reward, 'scramble');
          showModal('Hoàn thành Ghép Từ! 🔤', `Bạn giải đúng ${scrScore} / ${scrTotalRounds} câu và nhận +${reward.toLocaleString('vi-VN')} Xu game!`, '🎉', 'Chơi lại', 'info', startScrambleGame);
          return;
        }
        const q = scrQueue[scrRound];
        const ans = q.options[q.correct];
        scrTargetTokens = tokenizeAnswer(ans);
        scrHintCount = 0;
        scrPicked = [];
        const rawItems = scrTargetTokens.map(t => ({ text: t, used: false, hinted: false }));
        scrBankItems = shuffleArray(rawItems);
        // Ensure scrambled order differs if possible
        if (scrTargetTokens.length > 1 && scrBankItems.map(x => x.text).join('|') === scrTargetTokens.join('|')) {
          scrBankItems.reverse();
        }
        $('scrQuestion').textContent = q.question;
        $('scrFeedback').textContent = `Gồm ${scrTargetTokens.length} mảnh (${scrTargetTokens.length === Array.from(ans.replace(/[.。]+$/, '').trim()).length ? 'chữ cái' : 'từ'}). Hãy ghép đúng thứ tự!`;
        $('scrFeedback').className = 'feedback-text';
        updateScrHud();
        renderScrTiles();
      }
      function startScrambleGame() {
        stopAllMiniGames();
        const pool = getGameBank().slice();
        const good = pool.filter(q => tokenizeAnswer(q.options[q.correct]).length >= 2 && tokenizeAnswer(q.options[q.correct]).length <= 16);
        scrQueue = shuffleArray(good.length >= 4 ? good : pool);
        scrTotalRounds = Math.min(8, scrQueue.length);
        scrRound = 0; scrScore = 0; scrStreak = 0;
        showScreen('game-scramble');
        loadScrRound();
      }
      if ($('btnLaunchScramble')) $('btnLaunchScramble').addEventListener('click', startScrambleGame);
      if ($('scrQuitBtn')) $('scrQuitBtn').addEventListener('click', openGamesHub);
      if ($('scrClearBtn')) $('scrClearBtn').addEventListener('click', () => {
        scrPicked = [];
        scrBankItems.forEach(it => { it.used = false; it.hinted = false; });
        scrHintCount = 0;
        renderScrTiles();
      });
      if ($('scrHintBtn')) $('scrHintBtn').addEventListener('click', () => {
        if (scrHintCount >= scrTargetTokens.length) return;
        const need = scrTargetTokens[scrHintCount];
        // Clear wrong suffix past hinted prefix
        scrPicked.splice(scrHintCount).forEach(bIdx => { scrBankItems[bIdx].used = false; });
        const foundIdx = scrBankItems.findIndex(it => !it.used && it.text === need);
        if (foundIdx !== -1) {
          scrBankItems[foundIdx].used = true;
          scrBankItems[foundIdx].hinted = true;
          scrPicked.push(foundIdx);
          scrHintCount += 1;
          renderScrTiles();
        }
      });
      if ($('scrCheckBtn')) $('scrCheckBtn').addEventListener('click', () => {
        const built = scrPicked.map(i => scrBankItems[i].text).join(' ');
        const target = scrTargetTokens.join(' ');
        if (built === target) {
          scrScore += 1;
          scrStreak += 1;
          playTone(790, 0.14, 'sine', 0.07);
          $('scrFeedback').textContent = `✅ Chính xác! "${target}" (+30 Xu)`;
          $('scrFeedback').className = 'feedback-text ok';
          scrRound += 1;
          setTimeout(loadScrRound, 650);
        } else {
          scrStreak = 0;
          playTone(210, 0.14, 'triangle', 0.06);
          $('scrFeedback').textContent = '❌ Chưa đúng thứ tự! Thử sắp lại hoặc nhấn 💡 Gợi ý nhé.';
          $('scrFeedback').className = 'feedback-text bad';
          updateScrHud();
        }
      });
      if ($('scrSkipBtn')) $('scrSkipBtn').addEventListener('click', () => {
        scrStreak = 0;
        $('scrFeedback').textContent = `Đáp án là: ${scrTargetTokens.join(' ')}`;
        $('scrFeedback').className = 'feedback-text';
        scrRound += 1;
        setTimeout(loadScrRound, 700);
      });

      // --- GAME C: BOSS BATTLE RPG (ĐẤU TRÙM TRI THỨC) ---
      const BOSS_STAGES = [
        { name: 'Niên Thú', avatar: '🦁', maxHp: 120, atk: 14, reward: 40 },
        { name: 'Quái Đèn Lồng', avatar: '🏮', maxHp: 170, atk: 18, reward: 65 },
        { name: 'Hắc Long', avatar: '🐲', maxHp: 230, atk: 22, reward: 110 }
      ];
      let bossStage = 0, bossPlayerHp = 100, bossEnemyHp = 120, bossRage = 0, bossShields = 2, bossShieldActive = false;
      let bossCoinsRun = 0, bossQueue = [], bossQStart = 0, bossLocked = false;

      function updateBossHud() {
        const st = BOSS_STAGES[Math.min(bossStage, BOSS_STAGES.length - 1)];
        if ($('bossStagePill')) $('bossStagePill').textContent = `Trùm ${Math.min(bossStage + 1, BOSS_STAGES.length)} / ${BOSS_STAGES.length}`;
        if ($('bossCoinPill')) $('bossCoinPill').innerHTML = `<span class="xu-ic"></span> +${bossCoinsRun} Xu`;
        if ($('bossPlayerHpFill')) $('bossPlayerHpFill').style.width = `${Math.max(0, bossPlayerHp)}%`;
        if ($('bossPlayerHpText')) $('bossPlayerHpText').textContent = `HP: ${Math.max(0, Math.round(bossPlayerHp))} / 100${bossShieldActive ? ' 🛡️' : ''}`;
        if ($('bossRageFill')) $('bossRageFill').style.width = `${Math.min(100, (bossRage / 3) * 100)}%`;
        if ($('bossRageText')) $('bossRageText').textContent = `Nộ: ${bossRage} / 3`;
        if ($('bossEnemyAvatar')) $('bossEnemyAvatar').textContent = st.avatar;
        if ($('bossEnemyName')) $('bossEnemyName').textContent = st.name;
        if ($('bossEnemyHpFill')) $('bossEnemyHpFill').style.width = `${Math.max(0, (bossEnemyHp / st.maxHp) * 100)}%`;
        if ($('bossEnemyHpText')) $('bossEnemyHpText').textContent = `HP: ${Math.max(0, Math.round(bossEnemyHp))} / ${st.maxHp}`;
        if ($('bossUltBtn')) $('bossUltBtn').disabled = bossRage < 3 || bossLocked;
        if ($('bossShieldBtn')) {
          $('bossShieldBtn').disabled = bossShields <= 0 || bossShieldActive || bossLocked;
          $('bossShieldBtn').textContent = bossShieldActive ? '🛡️ Đang bật!' : `🛡️ Khiên (còn ${bossShields})`;
        }
      }
      function shakeEl(id) {
        const el = $(id);
        if (!el) return;
        el.classList.remove('shake');
        void el.offsetWidth;
        el.classList.add('shake');
      }
      function loadBossQuestion() {
        if (bossQueue.length === 0) bossQueue = shuffleArray(getGameBank().slice());
        const q = bossQueue.pop();
        bossLocked = false;
        bossQStart = performance.now();
        $('bossQuestion').textContent = q.question;
        const box = $('bossOptions');
        box.innerHTML = '';
        q.options.forEach((opt, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'option-btn';
          b.innerHTML = `<span class="option-key">${KEYS[i]}</span><span class="option-label"></span>`;
          b.querySelector('.option-label').textContent = opt;
          b.addEventListener('click', () => handleBossAnswer(i === q.correct, q.correct, b));
          box.appendChild(b);
        });
        updateBossHud();
      }
      function checkBossDefeat() {
        const st = BOSS_STAGES[bossStage];
        if (bossEnemyHp <= 0) {
          bossCoinsRun += st.reward;
          addCoins(st.reward, 'boss');
          bossStage += 1;
          if (bossStage >= BOSS_STAGES.length) {
            showModal('ĐẠI THẮNG! 👑', `Bạn đã hạ gục cả 3 Đại Trùm Tết và nhận tổng +${bossCoinsRun.toLocaleString('vi-VN')} Xu game!`, '🏆', 'Chơi lại', 'info', startBossGame);
            return true;
          }
          const nxt = BOSS_STAGES[bossStage];
          bossEnemyHp = nxt.maxHp;
          bossPlayerHp = Math.min(100, bossPlayerHp + 30);
          bossShields = Math.min(3, bossShields + 1);
          $('bossFeedback').textContent = `🎉 Hạ ${st.name} (+${st.reward} Xu)! Hồi +30 HP · Gặp ${nxt.name}!`;
          $('bossFeedback').className = 'feedback-text ok';
        }
        return false;
      }
      function handleBossAnswer(ok, correctIdx, btnEl) {
        if (bossLocked) return;
        bossLocked = true;
        const btns = Array.from($('bossOptions').querySelectorAll('.option-btn'));
        btns.forEach((b, i) => {
          b.disabled = true;
          if (i === correctIdx) b.classList.add('correct');
        });
        const st = BOSS_STAGES[bossStage];
        if (ok) {
          const sec = (performance.now() - bossQStart) / 1000;
          const isCrit = sec <= 4.0;
          const dmg = isCrit ? 42 : 28;
          bossEnemyHp -= dmg;
          bossRage = Math.min(3, bossRage + 1);
          shakeEl('bossEnemyAvatar');
          if ($('bossFloatLog')) $('bossFloatLog').textContent = isCrit ? `💥 CRIT -${dmg}!` : `⚔️ -${dmg} HP`;
          $('bossFeedback').textContent = isCrit ? `💥 Phản xạ nhanh (${sec.toFixed(1)}s)! Nổ CRIT ${dmg} sát thương!` : `⚔️ Đánh trúng ${dmg} sát thương! (+1 Nộ)`;
          $('bossFeedback').className = 'feedback-text ok';
          playTone(isCrit ? 880 : 720, 0.14, 'sine', 0.07);
          updateBossHud();
          if (checkBossDefeat()) return;
        } else {
          btnEl.classList.add('wrong');
          if (bossShieldActive) {
            bossShieldActive = false;
            if ($('bossFloatLog')) $('bossFloatLog').textContent = '🛡️ Đã đỡ đòn!';
            $('bossFeedback').textContent = `🛡️ Khiên chặn hoàn toàn đòn đánh của ${st.name}!`;
            $('bossFeedback').className = 'feedback-text ok';
            playTone(460, 0.12, 'triangle', 0.06);
          } else {
            bossPlayerHp -= st.atk;
            shakeEl('bossPlayerAvatar');
            if ($('bossFloatLog')) $('bossFloatLog').textContent = `${st.avatar} đánh -${st.atk}!`;
            $('bossFeedback').textContent = `❌ Sai rồi! ${st.name} phản công -${st.atk} HP!`;
            $('bossFeedback').className = 'feedback-text bad';
            playTone(180, 0.2, 'sawtooth', 0.06);
          }
          updateBossHud();
          if (bossPlayerHp <= 0) {
            showModal('Bạn đã gục ngã! 💔', `Dừng bước trước ${st.name}. Bạn vẫn mang về +${bossCoinsRun.toLocaleString('vi-VN')} Xu game đã thắng trước đó!`, '⚔️', 'Thử lại', 'danger', startBossGame);
            return;
          }
        }
        setTimeout(loadBossQuestion, 850);
      }
      function startBossGame() {
        stopAllMiniGames();
        bossStage = 0; bossPlayerHp = 100; bossEnemyHp = BOSS_STAGES[0].maxHp;
        bossRage = 0; bossShields = 2; bossShieldActive = false; bossCoinsRun = 0;
        bossQueue = shuffleArray(getGameBank().slice());
        if ($('bossFloatLog')) $('bossFloatLog').textContent = '';
        $('bossFeedback').textContent = 'Trả lời đúng để tấn công! Nhanh dưới 4s nổ CRIT ×1.5!';
        $('bossFeedback').className = 'feedback-text';
        showScreen('game-boss');
        loadBossQuestion();
      }
      if ($('btnLaunchBoss')) $('btnLaunchBoss').addEventListener('click', startBossGame);
      if ($('bossQuitBtn')) $('bossQuitBtn').addEventListener('click', openGamesHub);
      if ($('bossShieldBtn')) $('bossShieldBtn').addEventListener('click', () => {
        if (bossShields <= 0 || bossShieldActive) return;
        bossShields -= 1;
        bossShieldActive = true;
        playTone(540, 0.1, 'sine', 0.05);
        updateBossHud();
      });
      if ($('bossUltBtn')) $('bossUltBtn').addEventListener('click', () => {
        if (bossRage < 3 || bossLocked) return;
        bossRage = 0;
        bossEnemyHp -= 70;
        bossPlayerHp = Math.min(100, bossPlayerHp + 22);
        shakeEl('bossEnemyAvatar');
        if ($('bossFloatLog')) $('bossFloatLog').textContent = '🔥 TUYỆT CHIÊU -70!';
        $('bossFeedback').textContent = '🔥 Tuyệt chiêu bùng nổ! Gây 70 sát thương & hồi +22 HP!';
        $('bossFeedback').className = 'feedback-text ok';
        playTone(960, 0.22, 'sawtooth', 0.06);
        updateBossHud();
        if (!checkBossDefeat()) setTimeout(loadBossQuestion, 700);
      });

      // --- GAME D: LANTERN CATCH (HỨNG LỒNG ĐÈN ĐÁP ÁN) ---
      const catchCanvas = $('catchCanvas');
      const catchCtx = catchCanvas ? catchCanvas.getContext('2d') : null;
      let catchRafId = null, catchLastNow = 0;
      let catchBasketX = 360, catchKeys = { left: false, right: false };
      let catchScore = 0, catchLives = 3, catchLevel = 1, catchRunning = false;
      let catchQueue = [], catchCurQ = null, catchLanterns = [], catchSparks = [];

      function stopCatchLoop() {
        catchRunning = false;
        if (catchRafId !== null) { cancelAnimationFrame(catchRafId); catchRafId = null; }
      }
      function updateCatchHud() {
        if ($('catchScorePill')) $('catchScorePill').textContent = `Điểm: ${catchScore}`;
        if ($('catchLivesPill')) $('catchLivesPill').textContent = '❤️'.repeat(Math.max(0, catchLives)) + '🖤'.repeat(Math.max(0, 3 - catchLives));
        if ($('catchLevelPill')) $('catchLevelPill').textContent = `Cấp ${catchLevel}`;
      }
      function spawnCatchWave() {
        if (catchQueue.length === 0) catchQueue = shuffleArray(getGameBank().slice());
        catchCurQ = catchQueue.pop();
        $('catchQuestion').textContent = catchCurQ.question;
        const leg = $('catchLegend');
        if (leg) {
          leg.innerHTML = '';
          catchCurQ.options.forEach((opt, i) => {
            const d = document.createElement('div');
            d.innerHTML = `<strong>${KEYS[i]}.</strong> `;
            const sp = document.createElement('span');
            sp.textContent = shortenText(opt, 58);
            d.appendChild(sp);
            leg.appendChild(d);
          });
        }
        const laneX = [90, 270, 450, 630];
        const baseSpeed = 54 + (catchLevel - 1) * 14;
        catchLanterns = [0, 1, 2, 3].map(i => ({
          idx: i,
          x: laneX[i],
          y: -26 - Math.random() * 55,
          speed: baseSpeed + (i % 2) * 5,
          label: KEYS[i],
          isRight: i === catchCurQ.correct,
          caught: false
        }));
      }
      function catchSpark(x, y, color) {
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 40 + Math.random() * 110;
          catchSparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, color });
        }
      }
      function catchLoop(now) {
        if (!catchRunning || !catchCtx) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - catchLastNow) / 1000));
        catchLastNow = now;

        const moveSpd = 380;
        if (catchKeys.left) catchBasketX -= moveSpd * dt;
        if (catchKeys.right) catchBasketX += moveSpd * dt;
        catchBasketX = Math.max(52, Math.min(668, catchBasketX));

        let roundEnded = false;
        let rightMissed = false;
        catchLanterns.forEach(lt => {
          if (lt.caught) return;
          lt.y += lt.speed * dt;
          // Check catch collision with basket
          if (lt.y >= 282 && lt.y <= 324 && Math.abs(lt.x - catchBasketX) <= 52) {
            lt.caught = true;
            if (lt.isRight) {
              catchScore += 1;
              catchLevel = 1 + Math.floor(catchScore / 3);
              if (_ecoRunCatchEarned < 150) {
                addCoins(6, 'catch');
                _ecoRunCatchEarned += 6;
              }
              catchSpark(lt.x, lt.y, '#FFD54F');
              playTone(800, 0.14, 'sine', 0.07);
              $('catchFeedback').textContent = `✅ Hứng chuẩn đáp án ${lt.label}! (+6 Xu)`;
              $('catchFeedback').className = 'feedback-text ok';
            } else {
              catchLives -= 1;
              catchSpark(lt.x, lt.y, '#EF5350');
              playTone(200, 0.18, 'sawtooth', 0.06);
              $('catchFeedback').textContent = `❌ Hứng nhầm ${lt.label}! Đáp án đúng là ${KEYS[catchCurQ.correct]}.`;
              $('catchFeedback').className = 'feedback-text bad';
            }
            roundEnded = true;
          } else if (lt.y > 362 && lt.isRight) {
            rightMissed = true;
          }
        });
        if (!roundEnded && rightMissed) {
          catchLives -= 1;
          playTone(190, 0.18, 'triangle', 0.06);
          $('catchFeedback').textContent = `⏰ Hụt mất lồng đèn ${KEYS[catchCurQ.correct]}! (-1 mạng)`;
          $('catchFeedback').className = 'feedback-text bad';
          roundEnded = true;
        }
        if (roundEnded) {
          updateCatchHud();
          if (catchLives <= 0) {
            stopCatchLoop();
            showModal('Hết lượt chơi! 🏮', `Bạn hứng đúng ${catchScore} câu (Cấp ${catchLevel}) và nhận +${_ecoRunCatchEarned.toLocaleString('vi-VN')} Xu game!`, '🎉', 'Chơi lại', 'danger', startCatchGame);
            return;
          }
          spawnCatchWave();
        }

        // Draw night sky
        catchCtx.fillStyle = '#18132B';
        catchCtx.fillRect(0, 0, 720, 340);
        // Subtle lane guides
        catchCtx.strokeStyle = 'rgba(255,213,79,0.08)';
        catchCtx.lineWidth = 1;
        [180, 360, 540].forEach(lx => {
          catchCtx.beginPath(); catchCtx.moveTo(lx, 0); catchCtx.lineTo(lx, 340); catchCtx.stroke();
        });
        // Ground strip
        catchCtx.fillStyle = '#2B1F1D';
        catchCtx.fillRect(0, 318, 720, 22);

        // Draw lanterns
        catchCtx.textAlign = 'center';
        catchCtx.textBaseline = 'middle';
        catchLanterns.forEach(lt => {
          if (lt.caught) return;
          catchCtx.font = '38px serif';
          catchCtx.fillText('🏮', lt.x, lt.y);
          catchCtx.fillStyle = '#FFF8DC';
          catchCtx.font = 'bold 16px Inter, sans-serif';
          catchCtx.fillText(lt.label, lt.x, lt.y + 2);
        });

        // Draw basket
        catchCtx.fillStyle = 'rgba(255,213,79,0.22)';
        catchCtx.beginPath();
        catchCtx.ellipse(catchBasketX, 308, 48, 12, 0, 0, Math.PI * 2);
        catchCtx.fill();
        catchCtx.font = '40px serif';
        catchCtx.fillText('🧺', catchBasketX, 302);

        // Sparks
        catchSparks = catchSparks.filter(sp => {
          sp.life -= dt; if (sp.life <= 0) return false;
          sp.x += sp.vx * dt; sp.y += sp.vy * dt;
          catchCtx.globalAlpha = Math.max(0, sp.life * 2);
          catchCtx.fillStyle = sp.color;
          catchCtx.beginPath(); catchCtx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); catchCtx.fill();
          catchCtx.globalAlpha = 1;
          return true;
        });

        catchRafId = requestAnimationFrame(catchLoop);
      }
      function startCatchGame() {
        stopAllMiniGames();
        _ecoRunCatchEarned = 0;
        catchScore = 0; catchLives = 3; catchLevel = 1; catchBasketX = 360;
        catchKeys = { left: false, right: false }; catchSparks = [];
        catchQueue = shuffleArray(getGameBank().slice());
        catchRunning = true;
        $('catchFeedback').textContent = 'Dùng phím ← →, di chuột, chạm/kéo để hứng đúng lồng đèn A / B / C / D!';
        $('catchFeedback').className = 'feedback-text';
        updateCatchHud();
        spawnCatchWave();
        showScreen('game-catch');
        catchLastNow = performance.now();
        catchRafId = requestAnimationFrame(catchLoop);
      }
      if (catchCanvas) {
        const moveToPointer = clientX => {
          const rect = catchCanvas.getBoundingClientRect();
          const cx = (clientX - rect.left) * (720 / rect.width);
          catchBasketX = Math.max(52, Math.min(668, cx));
        };
        catchCanvas.addEventListener('mousemove', e => { if (catchRunning) moveToPointer(e.clientX); });
        catchCanvas.addEventListener('click', e => { if (catchRunning) moveToPointer(e.clientX); });
        catchCanvas.addEventListener('touchmove', e => {
          if (catchRunning && e.touches[0]) { e.preventDefault(); moveToPointer(e.touches[0].clientX); }
        }, { passive: false });
      }
      window.addEventListener('keydown', e => {
        if (!catchRunning) return;
        if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') catchKeys.left = true;
        if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') catchKeys.right = true;
      });
      window.addEventListener('keyup', e => {
        if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') catchKeys.left = false;
        if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') catchKeys.right = false;
      });
      if ($('btnLaunchCatch')) $('btnLaunchCatch').addEventListener('click', startCatchGame);
      if ($('catchQuitBtn')) $('catchQuitBtn').addEventListener('click', openGamesHub);

      // Init v14
      rebuildTopicPills();
      rebuildLbTopicPills();
      updateMetaDisplay();
      renderStartStats();
      loadSession();
      applyVipUI();
      refreshTop3VipStatus();
      checkBanStatus();
