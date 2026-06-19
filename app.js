(() => {
  const DATA = window.KANJI_DATA;
  const STORAGE_KEY = 'kanji-srs-progress-v1';
  const SETTINGS_KEY = 'kanji-srs-settings-v1';
  const DAY = 24 * 60 * 60 * 1000;

  const app = document.getElementById('app');
  const summary = document.getElementById('summary');
  const navButtons = [...document.querySelectorAll('.nav-btn')];

  const allCards = DATA.groups.flatMap(group => group.cards);
  const groupMap = new Map(DATA.groups.map(group => [group.id, group]));
  let currentView = 'home';
  let currentGroupId = null;
  let currentQueue = [];
  let currentCard = null;
  let flipped = false;

  function today() {
    return Math.floor(Date.now() / DAY);
  }

  function fmtDate(day) {
    if (!day) return 'oggi';
    const delta = day - today();
    if (delta <= 0) return 'oggi';
    if (delta === 1) return 'domani';
    return `tra ${delta} giorni`;
  }

  function loadProgress() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveProgress(progress) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }

  function loadSettings() {
    try {
      return Object.assign({ mode: 'due', order: 'shuffle' }, JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {});
    } catch {
      return { mode: 'due', order: 'shuffle' };
    }
  }

  function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function stateFor(card, progress = loadProgress()) {
    return progress[card.id] || {
      level: 0,
      interval: 0,
      due: today(),
      seen: 0,
      correct: 0,
      total: 0,
      last: null
    };
  }

  function groupStats(group, progress = loadProgress()) {
    const cards = group.cards;
    const seen = cards.filter(card => stateFor(card, progress).seen > 0).length;
    const due = cards.filter(card => stateFor(card, progress).due <= today()).length;
    const mastered = cards.filter(card => stateFor(card, progress).level >= 5).length;
    const totalReviews = cards.reduce((sum, card) => sum + stateFor(card, progress).total, 0);
    return { total: cards.length, seen, due, mastered, totalReviews };
  }

  function globalStats() {
    const progress = loadProgress();
    const seen = allCards.filter(card => stateFor(card, progress).seen > 0).length;
    const due = allCards.filter(card => stateFor(card, progress).due <= today()).length;
    const mastered = allCards.filter(card => stateFor(card, progress).level >= 5).length;
    const reviews = allCards.reduce((sum, card) => sum + stateFor(card, progress).total, 0);
    return { total: allCards.length, seen, due, mastered, reviews };
  }

  function renderSummary() {
    const s = globalStats();
    summary.innerHTML = `
      <article class="stat-card"><strong>${DATA.totalGroups}</strong><span>gruppi nel libro</span></article>
      <article class="stat-card"><strong>${s.total}</strong><span>kanji totali</span></article>
      <article class="stat-card"><strong>${s.due}</strong><span>da ripassare oggi</span></article>
      <article class="stat-card"><strong>${s.mastered}</strong><span>kanji maturi</span></article>
    `;
  }

  function setView(view) {
    currentView = view;
    navButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
    if (view === 'home') renderHome();
    if (view === 'due') renderDue();
    if (view === 'search') renderSearch();
    if (view === 'settings') renderSettings();
    renderSummary();
  }

  function renderHome(filter = '') {
    currentGroupId = null;
    const progress = loadProgress();
    const f = filter.trim().toLowerCase();
    const groups = DATA.groups.filter(group => !f || String(group.id).padStart(2, '0').includes(f) || group.title.toLowerCase().includes(f) || group.cards.some(card => card.kanji.includes(f) || card.meanings.join(' ').toLowerCase().includes(f)));

    app.innerHTML = `
      <div class="toolbar">
        <div class="toolbar__left">
          <input class="input" id="group-filter" placeholder="Filtra gruppi o kanji..." value="${escapeHtml(filter)}" />
        </div>
        <div class="toolbar__right">
          <button class="secondary" id="study-due-all">Ripassa tutto il dovuto</button>
        </div>
      </div>
      <section class="group-grid" id="group-grid"></section>
    `;
    const grid = document.getElementById('group-grid');
    const tpl = document.getElementById('group-card-template');
    for (const group of groups) {
      const stats = groupStats(group, progress);
      const node = tpl.content.cloneNode(true);
      const card = node.querySelector('.group-card');
      card.dataset.watermark = group.cards[0]?.kanji || '漢';
      node.querySelector('.group-number').textContent = `${String(group.id).padStart(2, '0')}`;
      node.querySelector('.group-count').textContent = `${stats.total} kanji`;
      node.querySelector('h2').textContent = group.title;
      node.querySelector('.group-meta').textContent = `Inizio capitolo: p. ${group.startPage}`;
      node.querySelector('.kanji-ribbon').textContent = group.cards.map(c => c.kanji).join(' ');
      node.querySelector('.progress-line span').style.width = `${Math.round((stats.seen / stats.total) * 100)}%`;
      node.querySelector('.group-card__stats').textContent = `${stats.seen}/${stats.total} visti · ${stats.due} dovuti · ${stats.mastered} maturi`;
      node.querySelector('button').addEventListener('click', () => startStudy(group.id));
      grid.appendChild(node);
    }
    document.getElementById('group-filter').addEventListener('input', event => renderHome(event.target.value));
    document.getElementById('study-due-all').addEventListener('click', () => startStudy(null, 'due'));
  }

  function buildQueue(groupId = null, forcedMode = null) {
    const settings = loadSettings();
    const mode = forcedMode || settings.mode;
    const source = groupId ? groupMap.get(groupId).cards : allCards;
    let queue = source.filter(card => mode === 'all' || stateFor(card).due <= today());
    if (settings.order === 'shuffle') queue = shuffle(queue);
    else queue.sort((a, b) => a.indexInGroup - b.indexInGroup);
    return queue;
  }

  function startStudy(groupId = null, forcedMode = null) {
    currentGroupId = groupId;
    currentQueue = buildQueue(groupId, forcedMode);
    currentCard = currentQueue.shift() || null;
    flipped = false;
    renderStudy();
  }

  function renderStudy() {
    renderSummary();
    const group = currentGroupId ? groupMap.get(currentGroupId) : null;
    const progress = loadProgress();
    const settings = loadSettings();
    const title = group ? `${String(group.id).padStart(2, '0')}. ${group.title}` : 'Ripasso globale';
    const sourceCards = group ? group.cards : allCards;

    if (!currentCard) {
      app.innerHTML = `
        <section class="empty-state">
          <div class="emoji">🌸</div>
          <h2>Nessuna scheda dovuta.</h2>
          <p>Hai completato il ripasso previsto. Puoi studiare comunque tutte le schede del gruppo.</p>
          <button class="primary" id="study-all-anyway">Studia tutte le schede</button>
          <button class="ghost" id="back-home">Torna ai gruppi</button>
        </section>
      `;
      document.getElementById('study-all-anyway').addEventListener('click', () => startStudy(currentGroupId, 'all'));
      document.getElementById('back-home').addEventListener('click', () => setView('home'));
      return;
    }

    const st = stateFor(currentCard, progress);
    app.innerHTML = `
      <section class="study-layout">
        <div class="study-main">
          <div class="study-title">
            <div>
              <h2>${escapeHtml(title)}</h2>
              <p>${sourceCards.length} kanji · pagina capitolo ${group ? `p. ${group.startPage}` : 'varie'} · modalità: ${settings.mode === 'due' ? 'dovuti' : 'tutto il gruppo'}</p>
            </div>
            <div class="toolbar__right">
              <button class="ghost" id="back-groups">Gruppi</button>
              ${group ? '<button class="secondary" id="reset-group">Reset gruppo</button>' : ''}
            </div>
          </div>

          <div class="notice">Clicca la carta o premi <strong>Spazio</strong> per girarla. Dopo aver visto il retro, valuta il ricordo con 1-4.</div>

          <div class="card-stage">
            <button class="flashcard ${flipped ? 'is-flipped' : ''}" id="flashcard" aria-label="Flashcard: clicca per girare">
              <div class="flashcard__surface">
                ${flipped ? `
                  <div class="card-back">
                    <p class="meaning-title">${currentCard.kanji}</p>
                    <div class="meaning-list">${currentCard.meanings.map(m => `<span class="meaning-chip">${escapeHtml(m)}</span>`).join('')}</div>
                    <p class="page-badge">📖 Pagina del libro: ${currentCard.page}</p>
                    <p class="card-hint">${escapeHtml(currentCard.groupTitle)} · card ${currentCard.indexInGroup}</p>
                  </div>
                ` : `
                  <div class="card-front">
                    <p class="kanji-big">${currentCard.kanji}</p>
                    <p class="card-hint">clicca per vedere i significati</p>
                  </div>
                `}
              </div>
            </button>
          </div>

          <div class="rating-grid">
            <button class="rating-btn again" data-rating="again" ${flipped ? '' : 'disabled'}>1 · Non lo ricordo<small>ripeti oggi</small></button>
            <button class="rating-btn hard" data-rating="hard" ${flipped ? '' : 'disabled'}>2 · Difficile<small>domani</small></button>
            <button class="rating-btn good" data-rating="good" ${flipped ? '' : 'disabled'}>3 · Bene<small>intervallo normale</small></button>
            <button class="rating-btn easy" data-rating="easy" ${flipped ? '' : 'disabled'}>4 · Facile<small>intervallo lungo</small></button>
          </div>
        </div>

        <aside class="side-panel">
          <h3>Scheda corrente</h3>
          <div class="mini-card mini-card--hidden-meaning">
            <span class="mini-kanji">${currentCard.kanji}</span>
            <div><strong>p. ${currentCard.page}</strong><span>${escapeHtml(currentCard.groupTitle)} · livello ${st.level}</span></div>
            <span class="pill muted">${fmtDate(st.due)}</span>
          </div>
          <h3 style="margin-top:20px;">Prossime nel mazzo</h3>
          <p class="side-note">Per non facilitare il ripasso, qui vedi solo kanji, pagina e gruppo.</p>
          <div class="mini-list">${[currentCard, ...currentQueue].slice(0, 12).map(card => miniCard(card)).join('')}</div>
        </aside>
      </section>
    `;
    document.getElementById('flashcard').addEventListener('click', flipCard);
    document.querySelectorAll('[data-rating]').forEach(btn => btn.addEventListener('click', () => rateCard(btn.dataset.rating)));
    document.getElementById('back-groups').addEventListener('click', () => setView('home'));
    const resetGroupBtn = document.getElementById('reset-group');
    if (resetGroupBtn) resetGroupBtn.addEventListener('click', () => resetGroup(group.id));
  }

  function miniCard(card) {
    const st = stateFor(card);
    return `
      <div class="mini-card mini-card--hidden-meaning">
        <span class="mini-kanji">${card.kanji}</span>
        <div><strong>p. ${card.page}</strong><span>${escapeHtml(card.groupTitle)}</span></div>
        <span class="pill muted">L${st.level}</span>
      </div>
    `;
  }

  function flipCard() {
    flipped = !flipped;
    renderStudy();
  }

  function rateCard(rating) {
    if (!currentCard || !flipped) return;
    const progress = loadProgress();
    const st = stateFor(currentCard, progress);
    const intervals = [1, 3, 7, 14, 30, 60, 120, 240];
    const easyIntervals = [4, 10, 21, 45, 90, 180, 365];
    let level = st.level || 0;
    let interval = st.interval || 0;
    let correct = rating !== 'again';

    if (rating === 'again') {
      level = Math.max(0, level - 1);
      interval = 0;
    } else if (rating === 'hard') {
      level = Math.max(1, level);
      interval = Math.max(1, Math.round(interval * 1.2) || 1);
    } else if (rating === 'good') {
      level += 1;
      interval = intervals[Math.min(level - 1, intervals.length - 1)];
    } else if (rating === 'easy') {
      level += 2;
      interval = easyIntervals[Math.min(level - 1, easyIntervals.length - 1)];
    }

    progress[currentCard.id] = {
      level,
      interval,
      due: today() + interval,
      seen: (st.seen || 0) + 1,
      correct: (st.correct || 0) + (correct ? 1 : 0),
      total: (st.total || 0) + 1,
      last: today(),
    };
    saveProgress(progress);

    if (rating === 'again') currentQueue.push(currentCard);
    currentCard = currentQueue.shift() || null;
    flipped = false;
    renderStudy();
  }

  function renderDue() {
    const due = allCards.filter(card => stateFor(card).due <= today());
    app.innerHTML = `
      <div class="toolbar">
        <div>
          <h2>Da ripassare oggi</h2>
          <p class="group-meta">${due.length} schede dovute in tutti i gruppi.</p>
        </div>
        <button class="primary" id="start-due" ${due.length ? '' : 'disabled'}>Avvia ripasso</button>
      </div>
      <div class="search-results">${due.slice(0, 120).map(resultCard).join('')}</div>
    `;
    document.getElementById('start-due').addEventListener('click', () => startStudy(null, 'due'));
  }

  function renderSearch(query = '') {
    const q = query.trim().toLowerCase();
    const results = q ? allCards.filter(card => card.kanji.includes(q) || card.groupTitle.toLowerCase().includes(q) || card.meanings.join(' ').toLowerCase().includes(q) || String(card.page).includes(q)) : [];
    app.innerHTML = `
      <div class="toolbar">
        <div class="toolbar__left" style="width:100%;">
          <input class="input" id="search-box" style="width:min(620px,100%);" placeholder="Cerca kanji, significato, gruppo o pagina..." value="${escapeHtml(query)}" autofocus />
        </div>
      </div>
      ${q ? `<p class="group-meta">${results.length} risultati trovati.</p><div class="search-results">${results.slice(0, 200).map(resultCard).join('')}</div>` : '<section class="empty-state"><div class="emoji">🔎</div><h2>Cerca nel mazzo</h2><p>Prova con “acqua”, “persona”, “鳥”, oppure una pagina del libro.</p></section>'}
    `;
    document.getElementById('search-box').addEventListener('input', event => renderSearch(event.target.value));
  }

  function resultCard(card) {
    const st = stateFor(card);
    return `
      <article class="result-card">
        <div class="jp">${card.kanji}</div>
        <h3>${card.meanings.map(escapeHtml).join(' · ')}</h3>
        <p>Gruppo ${String(card.groupId).padStart(2, '0')} · ${escapeHtml(card.groupTitle)}</p>
        <p>Pagina libro: <strong>${card.page}</strong> · livello ${st.level} · prossimo ripasso ${fmtDate(st.due)}</p>
        <button class="secondary" data-open-group="${card.groupId}">Studia il gruppo</button>
      </article>
    `;
  }

  function renderSettings() {
    const settings = loadSettings();
    const progressJson = JSON.stringify(loadProgress(), null, 2);
    app.innerHTML = `
      <div class="settings-grid">
        <article class="settings-card">
          <h2>Impostazioni ripasso</h2>
          <label>Modalità predefinita<br>
            <select id="mode-select">
              <option value="due" ${settings.mode === 'due' ? 'selected' : ''}>Solo schede dovute</option>
              <option value="all" ${settings.mode === 'all' ? 'selected' : ''}>Tutte le schede del gruppo</option>
            </select>
          </label>
          <br><br>
          <label>Ordine<br>
            <select id="order-select">
              <option value="shuffle" ${settings.order === 'shuffle' ? 'selected' : ''}>Mischiato</option>
              <option value="book" ${settings.order === 'book' ? 'selected' : ''}>Ordine del libro</option>
            </select>
          </label>
        </article>
        <article class="settings-card">
          <h2>Salva o trasferisci progressi</h2>
          <p class="group-meta">Copia questo testo per fare un backup. Puoi incollarlo qui in futuro e importarlo.</p>
          <textarea class="input" id="progress-json">${escapeHtml(progressJson)}</textarea>
          <div class="toolbar__left" style="margin-top:12px;">
            <button class="secondary" id="copy-progress">Copia</button>
            <button class="primary" id="import-progress">Importa</button>
            <button class="ghost" id="reset-all">Reset totale</button>
          </div>
        </article>
        <article class="settings-card">
          <h2>Logica SRS</h2>
          <p>Ogni valutazione aggiorna il prossimo ripasso:</p>
          <p><strong>Non lo ricordo</strong>: ritorna oggi. <strong>Difficile</strong>: domani. <strong>Bene</strong>: 1, 3, 7, 14, 30... giorni. <strong>Facile</strong>: intervalli più lunghi.</p>
          <p class="group-meta">Tutti i dati restano nel browser, in localStorage.</p>
        </article>
      </div>
    `;
    document.getElementById('mode-select').addEventListener('change', e => saveSettings(Object.assign(loadSettings(), { mode: e.target.value })));
    document.getElementById('order-select').addEventListener('change', e => saveSettings(Object.assign(loadSettings(), { order: e.target.value })));
    document.getElementById('copy-progress').addEventListener('click', copyProgress);
    document.getElementById('import-progress').addEventListener('click', importProgress);
    document.getElementById('reset-all').addEventListener('click', resetAll);
  }

  function copyProgress() {
    const txt = document.getElementById('progress-json');
    txt.select();
    document.execCommand('copy');
  }

  function importProgress() {
    const txt = document.getElementById('progress-json').value;
    try {
      const parsed = JSON.parse(txt);
      saveProgress(parsed);
      alert('Progressi importati.');
      renderSettings();
      renderSummary();
    } catch {
      alert('Il JSON non è valido.');
    }
  }

  function resetAll() {
    if (!confirm('Vuoi cancellare tutti i progressi salvati?')) return;
    localStorage.removeItem(STORAGE_KEY);
    renderSettings();
    renderSummary();
  }

  function resetGroup(groupId) {
    const group = groupMap.get(groupId);
    if (!confirm(`Cancellare i progressi del gruppo ${String(groupId).padStart(2, '0')} - ${group.title}?`)) return;
    const progress = loadProgress();
    for (const card of group.cards) delete progress[card.id];
    saveProgress(progress);
    startStudy(groupId, 'all');
  }

  function shuffle(items) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  app.addEventListener('click', event => {
    const btn = event.target.closest('[data-open-group]');
    if (btn) startStudy(Number(btn.dataset.openGroup));
  });

  window.addEventListener('keydown', event => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (event.code === 'Space' && currentCard) {
      event.preventDefault();
      flipCard();
    }
    if (flipped && currentCard && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code)) {
      const map = { Digit1: 'again', Digit2: 'hard', Digit3: 'good', Digit4: 'easy' };
      rateCard(map[event.code]);
    }
  });

  navButtons.forEach(btn => btn.addEventListener('click', () => setView(btn.dataset.view)));

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }

  renderSummary();
  renderHome();
})();
