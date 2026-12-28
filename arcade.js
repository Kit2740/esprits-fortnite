// ==========================================================================
// ESPRITS FORTNITE v8 — MODULE ARCADE HORS LIGNE (arcade.js)
// Mini-jeux 100 % habillés avec les vrais sprites .webp :
// Quiz Flash FR/EN, Silhouette, Plus ou Moins Cher, Intrus, Memory,
// 2048, Snake, Démineur, Morpion, Puissance 4, Simon
// + Casino virtuel (désactivé par défaut, activable uniquement par Admin).
// ==========================================================================

(function () {
  const LS_RECORDS = 'esprits_v8_arcade_records';

  function loadRecords() {
    try { return JSON.parse(localStorage.getItem(LS_RECORDS) || '{}'); }
    catch { return {}; }
  }
  function saveRecord(gameId, score) {
    const rec = loadRecords();
    if (score > (rec[gameId] || 0)) {
      rec[gameId] = score;
      localStorage.setItem(LS_RECORDS, JSON.stringify(rec));
      return true;
    }
    return false;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  let state = {
    container: null,
    esprits: [],
    lang: 'fr',
    activeGame: 'quiz',
    casinoEnabled: false,
    isAdmin: false,
    dust: 1000,
    onDustChange: null,
    onToast: null,
    cleanupFns: []
  };

  function runCleanup() {
    state.cleanupFns.forEach((fn) => { try { fn(); } catch {} });
    state.cleanupFns = [];
  }

  function t(fr, en) { return state.lang === 'en' ? en : fr; }
  function spName(e) { return state.lang === 'en' ? e.nomEn : e.nomFr; }

  const GAMES = [
    { id: 'quiz', icon: '❓', fr: 'Quiz FR/EN', en: 'FR/EN Quiz', cat: 'esprits' },
    { id: 'silhouette', icon: '👤', fr: 'Silhouette', en: 'Silhouette', cat: 'esprits' },
    { id: 'higher', icon: '⚖️', fr: 'Plus ou moins cher', en: 'Higher / Lower', cat: 'esprits' },
    { id: 'intruder', icon: '🕵️', fr: "Trouve l'intrus", en: 'Odd One Out', cat: 'esprits' },
    { id: 'memory', icon: '🃏', fr: 'Memory', en: 'Memory', cat: 'esprits' },
    { id: '2048', icon: '🔢', fr: '2048 Esprits', en: 'Sprite 2048', cat: 'classique' },
    { id: 'snake', icon: '🐍', fr: 'Snake Poussière', en: 'Dust Snake', cat: 'classique' },
    { id: 'minesweeper', icon: '💣', fr: 'Démineur', en: 'Minesweeper', cat: 'classique' },
    { id: 'tictactoe', icon: '⭕', fr: 'Morpion', en: 'Tic-Tac-Toe', cat: 'classique' },
    { id: 'connect4', icon: '🔴', fr: 'Puissance 4', en: 'Connect 4', cat: 'classique' },
    { id: 'simon', icon: '🎵', fr: 'Simon Coffres', en: 'Chest Simon', cat: 'classique' }
  ];

  function renderShell() {
    if (!state.container) return;
    runCleanup();
    const rec = loadRecords();
    const gamesList = GAMES.slice();
    if (state.casinoEnabled) {
      gamesList.push({ id: 'casino', icon: '🎰', fr: 'Casino (Admin)', en: 'Casino (Admin)', cat: 'casino' });
    }

    state.container.innerHTML = `
      <div class="panel">
        <div class="row-between" style="margin-bottom:12px;">
          <div>
            <h2 style="margin:0;font-family:var(--font-title);">🕹️ ${t('Arcade des Esprits (Hors-ligne)', 'Sprite Arcade (Offline)')}</h2>
            <div class="muted" style="font-size:0.82rem;">${t('11 mini-jeux habillés avec tes 83 vrais sprites.', '11 mini-games powered by your 83 sprites.')}</div>
          </div>
          <div class="pill">🏆 ${t('Record actuel', 'Best')}: <strong id="arcadeBestVal">${rec[state.activeGame] || 0}</strong></div>
        </div>
        <div class="row" style="gap:6px;margin-bottom:14px;">
          ${gamesList.map((g) => `
            <button class="btn btn-sm ${state.activeGame === g.id ? 'btn-primary' : ''}" data-game="${g.id}">
              ${g.icon} ${t(g.fr, g.en)}
            </button>
          `).join('')}
        </div>
        <div id="arcadeStage" style="min-height:360px;"></div>
      </div>
    `;

    state.container.querySelectorAll('[data-game]').forEach((btn) => {
      btn.onclick = () => {
        state.activeGame = btn.dataset.game;
        renderShell();
      };
    });

    const stage = state.container.querySelector('#arcadeStage');
    const map = {
      quiz: mountQuiz,
      silhouette: mountSilhouette,
      higher: mountHigherLower,
      intruder: mountIntruder,
      memory: mountMemory,
      '2048': mount2048,
      snake: mountSnake,
      minesweeper: mountMinesweeper,
      tictactoe: mountTicTacToe,
      connect4: mountConnect4,
      simon: mountSimon,
      casino: mountCasino
    };
    (map[state.activeGame] || mountQuiz)(stage);
  }

  function updateBestDisplay(gameId, score) {
    const isNew = saveRecord(gameId, score);
    const el = state.container && state.container.querySelector('#arcadeBestVal');
    if (el) el.textContent = loadRecords()[gameId] || 0;
    if (isNew && state.onToast) state.onToast(`🏆 ${t('Nouveau record', 'New Best')}: ${score} !`);
  }

  // ------------------------------------------------------------------------
  // 1. QUIZ FLASH FR / EN
  // ------------------------------------------------------------------------
  function mountQuiz(stage) {
    let score = 0, streak = 0, mode = 'img';
    function nextQ() {
      const target = pick(state.esprits);
      const others = shuffle(state.esprits.filter((e) => e.id !== target.id)).slice(0, 3);
      const choices = shuffle([target, ...others]);

      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:12px;">
          <div class="row">
            <span class="pill">Score: <strong>${score}</strong></span>
            <span class="pill">🔥 ${t('Série', 'Streak')}: <strong>${streak}</strong></span>
          </div>
          <div class="row">
            <button class="btn btn-sm ${mode === 'img' ? 'btn-primary' : ''}" id="qModeImg">${t('Image → Nom', 'Image → Name')}</button>
            <button class="btn btn-sm ${mode === 'fren' ? 'btn-primary' : ''}" id="qModeFrEn">FR ↔ EN</button>
          </div>
        </div>
        <div style="text-align:center;padding:18px;background:rgba(0,0,0,0.22);border-radius:12px;margin-bottom:14px;">
          ${mode === 'img'
            ? `<img src="${target.sprite}" alt="" style="width:130px;height:130px;object-fit:contain;filter:drop-shadow(0 8px 18px rgba(0,0,0,0.6));">`
            : `<div style="font-size:1.35rem;font-weight:800;margin:24px 0;">${state.lang === 'fr' ? target.nomEn : target.nomFr}</div>
               <div class="muted">${t('Quel est son nom officiel en Français ?', 'What is its English name?')}</div>`
          }
        </div>
        <div class="grid-2" id="qChoices">
          ${choices.map((c) => `<button class="btn" data-cid="${c.id}" style="padding:14px;font-size:0.95rem;">${spName(c)}</button>`).join('')}
        </div>
        <div id="qFeedback" style="text-align:center;margin-top:12px;font-weight:700;min-height:24px;"></div>
      `;

      stage.querySelector('#qModeImg').onclick = () => { mode = 'img'; nextQ(); };
      stage.querySelector('#qModeFrEn').onclick = () => { mode = 'fren'; nextQ(); };
      stage.querySelectorAll('[data-cid]').forEach((btn) => {
        btn.onclick = () => {
          const ok = Number(btn.dataset.cid) === target.id;
          stage.querySelectorAll('[data-cid]').forEach((b) => { b.disabled = true; });
          const fb = stage.querySelector('#qFeedback');
          if (ok) {
            score += 10 + streak * 2;
            streak++;
            btn.style.borderColor = '#22c55e';
            btn.style.background = 'rgba(34,197,94,0.28)';
            fb.innerHTML = `<span style="color:#4ade80;">✅ ${t('Bravo !', 'Correct!')} (${target.nomFr} / ${target.nomEn})</span>`;
            updateBestDisplay('quiz', score);
          } else {
            streak = 0;
            btn.style.borderColor = '#ef4444';
            btn.style.background = 'rgba(239,68,68,0.28)';
            fb.innerHTML = `<span style="color:#f87171;">❌ ${t("C'était", 'It was')} <strong>${spName(target)}</strong> (${target.codex})</span>`;
          }
          setTimeout(nextQ, 1050);
        };
      });
    }
    nextQ();
  }

  // ------------------------------------------------------------------------
  // 2. DEVINE LA SILHOUETTE
  // ------------------------------------------------------------------------
  function mountSilhouette(stage) {
    let score = 0;
    function nextRound() {
      const target = pick(state.esprits);
      const choices = shuffle([target, ...shuffle(state.esprits.filter((e) => e.famille !== target.famille)).slice(0, 3)]);
      let tries = 2;

      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:10px;">
          <span class="pill">Score: <strong>${score}</strong></span>
          <span class="pill" id="silTries">❤️ ${t('Essais', 'Tries')}: ${tries}</span>
        </div>
        <div style="text-align:center;padding:22px;background:rgba(0,0,0,0.28);border-radius:12px;margin-bottom:14px;">
          <img id="silImg" src="${target.sprite}" alt="" style="width:150px;height:150px;object-fit:contain;filter:brightness(0) drop-shadow(0 0 12px var(--primary));transition:filter 0.4s ease;">
          <div class="muted" style="margin-top:8px;font-size:0.82rem;">${t('Indice', 'Hint')}: ${target.rarete} · ${target.variante}</div>
        </div>
        <div class="grid-2">
          ${choices.map((c) => `<button class="btn" data-sid="${c.id}" style="padding:13px;">${spName(c)}</button>`).join('')}
        </div>
        <div id="silFb" style="text-align:center;margin-top:10px;font-weight:700;min-height:22px;"></div>
      `;

      stage.querySelectorAll('[data-sid]').forEach((btn) => {
        btn.onclick = () => {
          const ok = Number(btn.dataset.sid) === target.id;
          const img = stage.querySelector('#silImg');
          const fb = stage.querySelector('#silFb');
          if (ok) {
            img.style.filter = 'drop-shadow(0 10px 20px rgba(0,0,0,0.6))';
            score += tries * 10;
            updateBestDisplay('silhouette', score);
            fb.innerHTML = `<span style="color:#4ade80;">✨ ${spName(target)} !</span>`;
            stage.querySelectorAll('[data-sid]').forEach((b) => { b.disabled = true; });
            setTimeout(nextRound, 1150);
          } else {
            tries--;
            btn.disabled = true;
            btn.style.opacity = '0.35';
            stage.querySelector('#silTries').textContent = `❤️ ${t('Essais', 'Tries')}: ${tries}`;
            if (tries <= 0) {
              img.style.filter = 'drop-shadow(0 10px 20px rgba(0,0,0,0.6))';
              fb.innerHTML = `<span style="color:#f87171;">❌ ${spName(target)}</span>`;
              score = 0;
              stage.querySelectorAll('[data-sid]').forEach((b) => { b.disabled = true; });
              setTimeout(nextRound, 1300);
            }
          }
        };
      });
    }
    nextRound();
  }

  // ------------------------------------------------------------------------
  // 3. PLUS OU MOINS CHER ?
  // ------------------------------------------------------------------------
  function mountHigherLower(stage) {
    let streak = 0;
    function nextDuel() {
      const a = pick(state.esprits);
      const diff = state.esprits.filter((e) => e.coutAppel !== a.coutAppel);
      const b = pick(diff.length ? diff : state.esprits);

      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:12px;">
          <span class="pill">🔥 ${t('Série', 'Streak')}: <strong>${streak}</strong></span>
          <span class="muted">${t("Clique sur l'esprit au coût d'invocation le plus élevé !", 'Click the Sprite with the higher summon cost!')}</span>
        </div>
        <div class="grid-2">
          ${[a, b].map((e, idx) => `
            <div class="card" data-hl="${idx}" style="padding:18px;text-align:center;cursor:pointer;">
              <img src="${e.sprite}" style="width:120px;height:120px;object-fit:contain;">
              <div style="font-weight:800;margin-top:8px;">${spName(e)}</div>
              <div class="muted" style="font-size:0.8rem;">${e.rarete} · ${e.variante}</div>
              <div class="hl-cost pill" style="margin-top:8px;">${idx === 0 ? `${e.coutAppel} ✨` : '??? ✨'}</div>
            </div>
          `).join('')}
        </div>
        <div id="hlFb" style="text-align:center;margin-top:12px;font-weight:800;min-height:24px;"></div>
      `;

      stage.querySelectorAll('[data-hl]').forEach((card) => {
        card.onclick = () => {
          const pickedIdx = Number(card.dataset.hl);
          const costs = stage.querySelectorAll('.hl-cost');
          costs[0].textContent = `${a.coutAppel} ✨`;
          costs[1].textContent = `${b.coutAppel} ✨`;
          const winner = a.coutAppel >= b.coutAppel ? 0 : 1;
          const fb = stage.querySelector('#hlFb');
          if (pickedIdx === winner) {
            streak++;
            updateBestDisplay('higher', streak);
            fb.innerHTML = `<span style="color:#4ade80;">✅ ${t('Exact !', 'Spot on!')}</span>`;
          } else {
            streak = 0;
            fb.innerHTML = `<span style="color:#f87171;">❌ ${t('Perdu !', 'Wrong!')} (${a.coutAppel} vs ${b.coutAppel})</span>`;
          }
          setTimeout(nextDuel, 1100);
        };
      });
    }
    nextDuel();
  }

  // ------------------------------------------------------------------------
  // 4. TROUVE L'INTRUS
  // ------------------------------------------------------------------------
  function mountIntruder(stage) {
    let score = 0;
    function nextRound() {
      const rarities = ['Rare', 'Épique', 'Légendaire', 'Mythique'];
      const mainRar = pick(rarities);
      const group = shuffle(state.esprits.filter((e) => e.rarete === mainRar)).slice(0, 3);
      const odd = pick(state.esprits.filter((e) => e.rarete !== mainRar));
      const items = shuffle([...group, odd]);

      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:12px;">
          <span class="pill">Score: <strong>${score}</strong></span>
          <span class="muted">${t("3 esprits partagent la même rareté — trouve l'intrus !", '3 Sprites share the same rarity — find the odd one out!')}</span>
        </div>
        <div class="grid-4">
          ${items.map((e) => `
            <div class="card" data-int="${e.id}" style="padding:14px;text-align:center;cursor:pointer;">
              <img src="${e.sprite}" style="width:96px;height:96px;object-fit:contain;">
              <div style="font-weight:700;font-size:0.85rem;margin-top:6px;">${spName(e)}</div>
              <div class="muted int-rar" style="font-size:0.75rem;">???</div>
            </div>
          `).join('')}
        </div>
        <div id="intFb" style="text-align:center;margin-top:12px;font-weight:800;min-height:24px;"></div>
      `;

      stage.querySelectorAll('[data-int]').forEach((card) => {
        card.onclick = () => {
          const ok = Number(card.dataset.int) === odd.id;
          items.forEach((e, i) => { stage.querySelectorAll('.int-rar')[i].textContent = e.rarete; });
          const fb = stage.querySelector('#intFb');
          if (ok) {
            score += 15;
            updateBestDisplay('intruder', score);
            fb.innerHTML = `<span style="color:#4ade80;">✅ ${t("C'était bien", 'Correct,')} ${spName(odd)} (${odd.rarete} vs ${mainRar}) !</span>`;
          } else {
            score = 0;
            fb.innerHTML = `<span style="color:#f87171;">❌ ${t("L'intrus était", 'Odd one was')} ${spName(odd)} (${odd.rarete})</span>`;
          }
          setTimeout(nextRound, 1300);
        };
      });
    }
    nextRound();
  }

  // ------------------------------------------------------------------------
  // 5. MEMORY DES VARIANTES
  // ------------------------------------------------------------------------
  function mountMemory(stage) {
    const picked = shuffle(state.esprits).slice(0, 6);
    const deck = shuffle([...picked, ...picked]).map((e, i) => ({ uid: i, e, flipped: false, matched: false }));
    let open = [], moves = 0, locked = false;

    function draw() {
      const done = deck.every((c) => c.matched);
      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:12px;">
          <span class="pill">${t('Coups', 'Moves')}: <strong>${moves}</strong></span>
          <button class="btn btn-sm" id="memReset">🔄 ${t('Rejouer', 'Restart')}</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;max-width:480px;margin:0 auto;">
          ${deck.map((c, idx) => `
            <div class="card" data-mi="${idx}" style="height:96px;display:flex;align-items:center;justify-content:center;cursor:pointer;${c.matched ? 'border-color:#22c55e;opacity:0.75;' : ''}">
              ${c.flipped || c.matched
                ? `<img src="${c.e.sprite}" style="width:68px;height:68px;object-fit:contain;">`
                : `<span style="font-size:1.6rem;">✨</span>`}
            </div>
          `).join('')}
        </div>
        ${done ? `<div style="text-align:center;margin-top:14px;color:#4ade80;font-weight:800;">🎉 ${t('Gagné en', 'Won in')} ${moves} ${t('coups !', 'moves!')}</div>` : ''}
      `;
      stage.querySelector('#memReset').onclick = () => mountMemory(stage);
      stage.querySelectorAll('[data-mi]').forEach((el) => {
        el.onclick = () => {
          if (locked) return;
          const idx = Number(el.dataset.mi);
          const card = deck[idx];
          if (card.flipped || card.matched) return;
          card.flipped = true;
          open.push(card);
          draw();
          if (open.length === 2) {
            moves++;
            locked = true;
            if (open[0].e.id === open[1].e.id) {
              open[0].matched = open[1].matched = true;
              open = [];
              locked = false;
              if (deck.every((c) => c.matched)) {
                updateBestDisplay('memory', Math.max(10, 200 - moves * 8));
              }
              draw();
            } else {
              setTimeout(() => {
                open[0].flipped = open[1].flipped = false;
                open = [];
                locked = false;
                draw();
              }, 700);
            }
          }
        };
      });
    }
    draw();
  }

  // ------------------------------------------------------------------------
  // 6. 2048 DES ESPRITS
  // ------------------------------------------------------------------------
  function mount2048(stage) {
    const tiers = [
      'sprites/001.1.webp', 'sprites/001.2.webp', 'sprites/001.4.webp',
      'sprites/001.5.webp', 'sprites/001.7.webp', 'sprites/014.5.webp',
      'sprites/011.6.webp', 'sprites/011.3.webp', 'sprites/070.2.webp',
      'sprites/075.3.webp', 'sprites/083.1.webp', 'sprites/079.1.webp'
    ];
    let grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    let score = 0;

    function addTile() {
      const empties = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!grid[r][c]) empties.push([r, c]);
      if (!empties.length) return;
      const [r, c] = pick(empties);
      grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    }

    function slideRow(row) {
      let arr = row.filter(Boolean);
      for (let i = 0; i < arr.length - 1; i++) {
        if (arr[i] === arr[i + 1]) {
          arr[i] *= 2;
          score += arr[i];
          arr.splice(i + 1, 1);
        }
      }
      while (arr.length < 4) arr.push(0);
      return arr;
    }

    function move(dir) {
      const prev = JSON.stringify(grid);
      if (dir === 'left') grid = grid.map(slideRow);
      if (dir === 'right') grid = grid.map((r) => slideRow(r.slice().reverse()).reverse());
      if (dir === 'up') {
        for (let c = 0; c < 4; c++) {
          const col = slideRow([grid[0][c], grid[1][c], grid[2][c], grid[3][c]]);
          for (let r = 0; r < 4; r++) grid[r][c] = col[r];
        }
      }
      if (dir === 'down') {
        for (let c = 0; c < 4; c++) {
          const col = slideRow([grid[3][c], grid[2][c], grid[1][c], grid[0][c]]).reverse();
          for (let r = 0; r < 4; r++) grid[r][c] = col[r];
        }
      }
      if (JSON.stringify(grid) !== prev) {
        addTile();
        updateBestDisplay('2048', score);
        draw();
      }
    }

    const onKey = (e) => {
      const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
      if (map[e.key]) { e.preventDefault(); move(map[e.key]); }
    };
    window.addEventListener('keydown', onKey);
    state.cleanupFns.push(() => window.removeEventListener('keydown', onKey));

    addTile(); addTile();

    function draw() {
      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:10px;">
          <span class="pill">Score: <strong>${score}</strong></span>
          <div class="row">
            <button class="btn btn-sm" id="g2048Reset">🔄 ${t('Rejouer', 'Restart')}</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,74px);gap:8px;justify-content:center;padding:10px;background:rgba(0,0,0,0.35);border-radius:12px;width:fit-content;margin:0 auto;">
          ${grid.flat().map((val) => {
            const lvl = val ? Math.min(tiers.length - 1, Math.round(Math.log2(val)) - 1) : -1;
            return `
              <div style="width:74px;height:74px;border-radius:10px;background:${val ? 'rgba(56,189,248,0.16)' : 'rgba(255,255,255,0.05)'};border:1px solid ${val ? 'var(--primary)' : 'rgba(255,255,255,0.08)'};display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;">
                ${val ? `<img src="${tiers[lvl]}" style="width:50px;height:50px;object-fit:contain;"><span style="position:absolute;bottom:2px;right:4px;font-size:0.65rem;font-weight:900;">${val}</span>` : ''}
              </div>
            `;
          }).join('')}
        </div>
        <div class="row" style="justify-content:center;margin-top:12px;">
          <button class="btn btn-sm" data-m="left">⬅️</button>
          <button class="btn btn-sm" data-m="up">⬆️</button>
          <button class="btn btn-sm" data-m="down">⬇️</button>
          <button class="btn btn-sm" data-m="right">➡️</button>
        </div>
      `;
      stage.querySelector('#g2048Reset').onclick = () => mount2048(stage);
      stage.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => move(b.dataset.m); });
    }
    draw();
  }

  // ------------------------------------------------------------------------
  // 7. SNAKE "RECOLTE DE POUSSIERE"
  // ------------------------------------------------------------------------
  function mountSnake(stage) {
    const N = 16, CELL = 20;
    let snake = [{ x: 8, y: 8 }, { x: 7, y: 8 }];
    let dir = { x: 1, y: 0 }, nextDir = { x: 1, y: 0 };
    let food = { x: 12, y: 8 }, score = 0, alive = true;
    const headImg = new Image();
    headImg.src = pick(state.esprits).sprite;

    stage.innerHTML = `
      <div class="row-between" style="margin-bottom:10px;">
        <span class="pill">✨ ${t('Poussière', 'Dust')}: <strong id="snkScore">0</strong></span>
        <button class="btn btn-sm" id="snkReset">🔄 ${t('Rejouer', 'Restart')}</button>
      </div>
      <div style="text-align:center;">
        <canvas id="snkCanvas" width="${N * CELL}" height="${N * CELL}" style="background:#070a14;border:2px solid var(--primary);border-radius:10px;max-width:100%;"></canvas>
      </div>
      <div class="row" style="justify-content:center;margin-top:10px;">
        <button class="btn btn-sm" data-sd="left">⬅️</button>
        <button class="btn btn-sm" data-sd="up">⬆️</button>
        <button class="btn btn-sm" data-sd="down">⬇️</button>
        <button class="btn btn-sm" data-sd="right">➡️</button>
      </div>
    `;

    const ctx = stage.querySelector('#snkCanvas').getContext('2d');
    const setDir = (d) => {
      if (d === 'left' && dir.x !== 1) nextDir = { x: -1, y: 0 };
      if (d === 'right' && dir.x !== -1) nextDir = { x: 1, y: 0 };
      if (d === 'up' && dir.y !== 1) nextDir = { x: 0, y: -1 };
      if (d === 'down' && dir.y !== -1) nextDir = { x: 0, y: 1 };
    };
    stage.querySelectorAll('[data-sd]').forEach((b) => { b.onclick = () => setDir(b.dataset.sd); });
    stage.querySelector('#snkReset').onclick = () => mountSnake(stage);

    const onKey = (e) => {
      const m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
      if (m[e.key]) { e.preventDefault(); setDir(m[e.key]); }
    };
    window.addEventListener('keydown', onKey);

    const timer = setInterval(() => {
      if (!alive) return;
      dir = nextDir;
      const head = { x: (snake[0].x + dir.x + N) % N, y: (snake[0].y + dir.y + N) % N };
      if (snake.some((s) => s.x === head.x && s.y === head.y)) {
        alive = false;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(0, 0, N * CELL, N * CELL);
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', (N * CELL) / 2, (N * CELL) / 2);
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 10;
        const sc = stage.querySelector('#snkScore');
        if (sc) sc.textContent = score;
        updateBestDisplay('snake', score);
        food = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) };
      } else {
        snake.pop();
      }

      ctx.fillStyle = '#070a14';
      ctx.fillRect(0, 0, N * CELL, N * CELL);
      // Food
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, 7, 0, Math.PI * 2);
      ctx.fill();
      // Body
      snake.forEach((s, i) => {
        if (i === 0 && headImg.complete) {
          ctx.drawImage(headImg, s.x * CELL - 2, s.y * CELL - 2, CELL + 4, CELL + 4);
        } else {
          ctx.fillStyle = i === 0 ? '#38bdf8' : 'rgba(56,189,248,0.65)';
          ctx.fillRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, CELL - 4);
        }
      });
    }, 150);

    state.cleanupFns.push(() => {
      clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    });
  }

  // ------------------------------------------------------------------------
  // 8. DEMINEUR "COFFRES PIEGES"
  // ------------------------------------------------------------------------
  function mountMinesweeper(stage) {
    const SIZE = 8, MINES = 10;
    let flagMode = false, over = false, won = false;
    const cells = Array.from({ length: SIZE * SIZE }, (_, i) => ({
      i, r: Math.floor(i / SIZE), c: i % SIZE, mine: false, rev: false, flag: false, adj: 0
    }));
    shuffle(cells).slice(0, MINES).forEach((c) => { c.mine = true; });
    cells.forEach((cell) => {
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nr = cell.r + dr, nc = cell.c + dc;
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && cells[nr * SIZE + nc].mine) n++;
      }
      cell.adj = n;
    });

    function reveal(cell) {
      if (cell.rev || cell.flag) return;
      cell.rev = true;
      if (cell.mine) { over = true; return; }
      if (cell.adj === 0) {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const nr = cell.r + dr, nc = cell.c + dc;
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) reveal(cells[nr * SIZE + nc]);
        }
      }
      if (cells.filter((c) => !c.mine).every((c) => c.rev)) {
        won = true;
        over = true;
        updateBestDisplay('minesweeper', 100);
      }
    }

    function draw() {
      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:10px;">
          <button class="btn btn-sm ${flagMode ? 'btn-primary' : ''}" id="msFlag">🚩 ${t('Mode Drapeau', 'Flag Mode')}: ${flagMode ? 'ON' : 'OFF'}</button>
          <span class="pill">${won ? '🏆 ' + t('Gagné !', 'Won!') : over ? '💥 ' + t('Tempête !', 'Storm!') : `💣 ${MINES}`}</span>
          <button class="btn btn-sm" id="msReset">🔄 ${t('Rejouer', 'Restart')}</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(${SIZE},38px);gap:4px;justify-content:center;">
          ${cells.map((c) => `
            <button data-mc="${c.i}" style="width:38px;height:38px;border-radius:6px;border:1px solid var(--border);background:${c.rev ? (c.mine ? '#7f1d1d' : 'rgba(255,255,255,0.06)') : 'rgba(56,189,248,0.18)'};color:#f8fafc;font-weight:800;cursor:pointer;">
              ${c.rev ? (c.mine ? '🌪️' : (c.adj || '')) : (c.flag ? '🚩' : '')}
            </button>
          `).join('')}
        </div>
      `;
      stage.querySelector('#msFlag').onclick = () => { flagMode = !flagMode; draw(); };
      stage.querySelector('#msReset').onclick = () => mountMinesweeper(stage);
      stage.querySelectorAll('[data-mc]').forEach((b) => {
        const cell = cells[Number(b.dataset.mc)];
        b.onclick = () => {
          if (over) return;
          if (flagMode) { cell.flag = !cell.flag; draw(); return; }
          reveal(cell);
          draw();
        };
        b.oncontextmenu = (e) => { e.preventDefault(); if (!over && !cell.rev) { cell.flag = !cell.flag; draw(); } };
      });
    }
    draw();
  }

  // ------------------------------------------------------------------------
  // 9. MORPION (TIC-TAC-TOE)
  // ------------------------------------------------------------------------
  function mountTicTacToe(stage) {
    const p1 = state.esprits[80] || state.esprits[0]; // Finny
    const p2 = state.esprits[76] || state.esprits[1]; // Glytch
    let board = Array(9).fill(0), turn = 1, vsBot = true, winner = 0;

    function checkWin(b) {
      const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      for (const [a, c, d] of lines) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
      return b.every(Boolean) ? 3 : 0;
    }

    function draw() {
      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:10px;">
          <button class="btn btn-sm ${vsBot ? 'btn-primary' : ''}" id="tttMode">${vsBot ? '🤖 vs Bot' : '👥 2 ' + t('Joueurs', 'Players')}</button>
          <span class="pill">${winner === 3 ? t('Égalité', 'Draw') : winner ? `🏆 ${winner === 1 ? spName(p1) : spName(p2)}` : `${t('Tour', 'Turn')}: ${turn === 1 ? spName(p1) : spName(p2)}`}</span>
          <button class="btn btn-sm" id="tttReset">🔄</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,88px);gap:8px;justify-content:center;">
          ${board.map((v, i) => `
            <button data-ti="${i}" class="card" style="width:88px;height:88px;display:flex;align-items:center;justify-content:center;cursor:pointer;">
              ${v ? `<img src="${v === 1 ? p1.sprite : p2.sprite}" style="width:64px;height:64px;object-fit:contain;">` : ''}
            </button>
          `).join('')}
        </div>
      `;
      stage.querySelector('#tttMode').onclick = () => { vsBot = !vsBot; board = Array(9).fill(0); turn = 1; winner = 0; draw(); };
      stage.querySelector('#tttReset').onclick = () => { board = Array(9).fill(0); turn = 1; winner = 0; draw(); };
      stage.querySelectorAll('[data-ti]').forEach((b) => {
        b.onclick = () => {
          const i = Number(b.dataset.ti);
          if (winner || board[i]) return;
          board[i] = turn;
          winner = checkWin(board);
          if (winner === 1) updateBestDisplay('tictactoe', (loadRecords().tictactoe || 0) + 1);
          turn = turn === 1 ? 2 : 1;
          draw();
          if (vsBot && !winner && turn === 2) {
            setTimeout(() => {
              const empties = board.map((v, idx) => (v ? -1 : idx)).filter((x) => x >= 0);
              if (empties.length) {
                board[pick(empties)] = 2;
                winner = checkWin(board);
                turn = 1;
                draw();
              }
            }, 350);
          }
        };
      });
    }
    draw();
  }

  // ------------------------------------------------------------------------
  // 10. PUISSANCE 4
  // ------------------------------------------------------------------------
  function mountConnect4(stage) {
    const R = 6, C = 7;
    const p1 = state.esprits[0], p2 = state.esprits[12] || state.esprits[1];
    let grid = Array.from({ length: R }, () => Array(C).fill(0));
    let turn = 1, winner = 0, vsBot = true;

    function checkWin(g) {
      const dirs = [[0,1],[1,0],[1,1],[1,-1]];
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const v = g[r][c]; if (!v) continue;
        for (const [dr, dc] of dirs) {
          let ok = true;
          for (let k = 1; k < 4; k++) {
            const nr = r + dr * k, nc = c + dc * k;
            if (nr < 0 || nr >= R || nc < 0 || nc >= C || g[nr][nc] !== v) { ok = false; break; }
          }
          if (ok) return v;
        }
      }
      return 0;
    }

    function drop(col) {
      if (winner) return false;
      for (let r = R - 1; r >= 0; r--) {
        if (!grid[r][col]) {
          grid[r][col] = turn;
          winner = checkWin(grid);
          if (winner === 1) updateBestDisplay('connect4', (loadRecords().connect4 || 0) + 1);
          turn = turn === 1 ? 2 : 1;
          return true;
        }
      }
      return false;
    }

    function draw() {
      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:10px;">
          <button class="btn btn-sm ${vsBot ? 'btn-primary' : ''}" id="c4Mode">${vsBot ? '🤖 vs Bot' : '👥 2 ' + t('Joueurs', 'Players')}</button>
          <span class="pill">${winner ? `🏆 ${winner === 1 ? spName(p1) : spName(p2)}` : `${t('Tour', 'Turn')}: ${turn === 1 ? spName(p1) : spName(p2)}`}</span>
          <button class="btn btn-sm" id="c4Reset">🔄</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(${C},44px);gap:5px;justify-content:center;padding:8px;background:rgba(15,23,42,0.85);border-radius:12px;width:fit-content;margin:0 auto;">
          ${grid.map((row, r) => row.map((v, c) => `
            <button data-c4="${c}" style="width:44px;height:44px;border-radius:50%;border:1px solid var(--border);background:${v === 1 ? 'rgba(56,189,248,0.35)' : v === 2 ? 'rgba(236,72,153,0.35)' : 'rgba(255,255,255,0.06)'};display:flex;align-items:center;justify-content:center;cursor:pointer;">
              ${v ? `<img src="${v === 1 ? p1.sprite : p2.sprite}" style="width:34px;height:34px;object-fit:contain;">` : ''}
            </button>
          `).join('')).join('')}
        </div>
      `;
      stage.querySelector('#c4Mode').onclick = () => { vsBot = !vsBot; grid = Array.from({ length: R }, () => Array(C).fill(0)); turn = 1; winner = 0; draw(); };
      stage.querySelector('#c4Reset').onclick = () => { grid = Array.from({ length: R }, () => Array(C).fill(0)); turn = 1; winner = 0; draw(); };
      stage.querySelectorAll('[data-c4]').forEach((b) => {
        b.onclick = () => {
          if (!drop(Number(b.dataset.c4))) return;
          draw();
          if (vsBot && !winner && turn === 2) {
            setTimeout(() => {
              const valid = Array.from({ length: C }, (_, i) => i).filter((c) => !grid[0][c]);
              if (valid.length) { drop(pick(valid)); draw(); }
            }, 350);
          }
        };
      });
    }
    draw();
  }

  // ------------------------------------------------------------------------
  // 11. SIMON "SEQUENCE DE COFFRES"
  // ------------------------------------------------------------------------
  function mountSimon(stage) {
    const pads = shuffle(state.esprits).slice(0, 4);
    const colors = ['#38bdf8', '#a855f7', '#f59e0b', '#22c55e'];
    let seq = [], userIdx = 0, playing = false;

    stage.innerHTML = `
      <div class="row-between" style="margin-bottom:12px;">
        <span class="pill">${t('Niveau', 'Level')}: <strong id="simLvl">0</strong></span>
        <button class="btn btn-sm btn-primary" id="simStart">▶️ ${t('Démarrer', 'Start')}</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,130px);gap:14px;justify-content:center;margin:16px auto;">
        ${pads.map((e, i) => `
          <button data-sp="${i}" class="card" style="width:130px;height:130px;display:flex;align-items:center;justify-content:center;border:2px solid ${colors[i]};cursor:pointer;transition:transform 0.15s, box-shadow 0.15s;">
            <img src="${e.sprite}" style="width:86px;height:86px;object-fit:contain;">
          </button>
        `).join('')}
      </div>
      <div id="simMsg" style="text-align:center;font-weight:700;min-height:22px;"></div>
    `;

    function flash(i) {
      const btn = stage.querySelector(`[data-sp="${i}"]`);
      if (!btn) return;
      btn.style.transform = 'scale(1.09)';
      btn.style.boxShadow = `0 0 32px ${colors[i]}`;
      btn.style.background = colors[i];
      setTimeout(() => {
        btn.style.transform = '';
        btn.style.boxShadow = '';
        btn.style.background = '';
      }, 360);
    }

    function playSeq() {
      playing = true;
      userIdx = 0;
      stage.querySelector('#simLvl').textContent = seq.length;
      stage.querySelector('#simMsg').textContent = t('Observe la séquence...', 'Watch the sequence...');
      seq.forEach((pad, step) => {
        setTimeout(() => {
          flash(pad);
          if (step === seq.length - 1) {
            setTimeout(() => {
              playing = false;
              stage.querySelector('#simMsg').textContent = t('À toi !', 'Your turn!');
            }, 420);
          }
        }, (step + 1) * 580);
      });
    }

    stage.querySelector('#simStart').onclick = () => {
      seq = [Math.floor(Math.random() * 4)];
      playSeq();
    };

    stage.querySelectorAll('[data-sp]').forEach((btn) => {
      btn.onclick = () => {
        if (playing || !seq.length) return;
        const i = Number(btn.dataset.sp);
        flash(i);
        if (i === seq[userIdx]) {
          userIdx++;
          if (userIdx === seq.length) {
            updateBestDisplay('simon', seq.length);
            seq.push(Math.floor(Math.random() * 4));
            setTimeout(playSeq, 650);
          }
        } else {
          stage.querySelector('#simMsg').innerHTML = `<span style="color:#f87171;">❌ ${t('Raté au niveau', 'Failed at level')} ${seq.length}</span>`;
          seq = [];
        }
      };
    });
  }

  // ------------------------------------------------------------------------
  // 12. CASINO VIRTUEL (STRICTEMENT VERROUILLE / ADMIN ONLY)
  // ------------------------------------------------------------------------
  function mountCasino(stage) {
    if (!state.casinoEnabled) {
      stage.innerHTML = `<div class="muted">${t('Module désactivé par l’administrateur.', 'Module disabled by admin.')}</div>`;
      return;
    }
    const pool = shuffle(state.esprits).slice(0, 8);
    let reels = [pool[0], pool[1], pool[2]];
    let msg = t('100 % poussière virtuelle interne (aucun argent réel).', '100% internal virtual dust (no real money).');

    function draw() {
      stage.innerHTML = `
        <div class="row-between" style="margin-bottom:12px;">
          <span class="pill">✨ ${t('Poussière virtuelle', 'Virtual Dust')}: <strong>${state.dust}</strong></span>
          ${state.isAdmin ? `<button class="btn btn-sm" id="casAddDust">+1000 ✨ (Admin)</button>` : ''}
        </div>
        <div class="row" style="justify-content:center;gap:14px;margin:20px 0;">
          ${reels.map((e) => `
            <div class="card" style="width:104px;height:104px;display:flex;align-items:center;justify-content:center;">
              <img src="${e.sprite}" style="width:76px;height:76px;object-fit:contain;">
            </div>
          `).join('')}
        </div>
        <div style="text-align:center;">
          <button class="btn btn-primary" id="casSpin">🎰 ${t('Lancer (50 ✨)', 'Spin (50 ✨)')}</button>
          <div style="margin-top:12px;font-weight:700;">${msg}</div>
        </div>
      `;
      const addBtn = stage.querySelector('#casAddDust');
      if (addBtn) addBtn.onclick = () => {
        state.dust += 1000;
        if (state.onDustChange) state.onDustChange(state.dust);
        draw();
      };
      stage.querySelector('#casSpin').onclick = () => {
        if (state.dust < 50) { msg = t('Pas assez de poussière virtuelle !', 'Not enough virtual dust!'); draw(); return; }
        state.dust -= 50;
        reels = [pick(pool), pick(pool), pick(pool)];
        if (reels[0].id === reels[1].id && reels[1].id === reels[2].id) {
          state.dust += 500;
          msg = `🎉 JACKPOT +500 ✨ (${spName(reels[0])}) !`;
        } else if (reels[0].id === reels[1].id || reels[1].id === reels[2].id || reels[0].id === reels[2].id) {
          state.dust += 100;
          msg = `✨ Paire ! +100 ✨`;
        } else {
          msg = t('Pas de combinaison cette fois.', 'No match this spin.');
        }
        if (state.onDustChange) state.onDustChange(state.dust);
        draw();
      };
    }
    draw();
  }

  window.ArcadeV8 = {
    mount(containerEl, opts) {
      state.container = containerEl;
      state.esprits = opts.esprits || [];
      state.lang = opts.lang || 'fr';
      state.casinoEnabled = !!opts.casinoEnabled;
      state.isAdmin = !!opts.isAdmin;
      state.dust = typeof opts.dust === 'number' ? opts.dust : 1000;
      state.onDustChange = opts.onDustChange || null;
      state.onToast = opts.onToast || null;
      renderShell();
    },
    unmount() { runCleanup(); },
    refreshLang(lang) {
      state.lang = lang;
      if (state.container && state.container.offsetParent !== null) renderShell();
    },
    setAdminCasino(enabled, isAdmin, dust) {
      state.casinoEnabled = !!enabled;
      state.isAdmin = !!isAdmin;
      if (typeof dust === 'number') state.dust = dust;
      if (!state.casinoEnabled && state.activeGame === 'casino') state.activeGame = 'quiz';
      if (state.container && state.container.offsetParent !== null) renderShell();
    }
  };
})();
