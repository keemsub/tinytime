/* 차만들기 — 화면 흐름 */
(function () {
  'use strict';

  const { CUPS, DRINKS } = window.CHA;
  const SCENE = window.CHA_SCENE;
  const $ = (id) => document.getElementById(id);
  const LS_USER = 'chamandeulgi.user';
  const LS_HISTORY = 'chamandeulgi.history';

  const app = {
    user: null, cup: null, drink: null, temp: 'hot', category: 'all',
    steps: [], stepIdx: 0, engine: null, busy: false, startedAt: 0,
  };

  /* ───────── 화면 전환 ───────── */
  function show(name) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + name));
    document.body.classList.toggle('inside', name !== 'login');
    $('topbar').classList.toggle('hidden', name === 'login');
    window.scrollTo(0, 0);
  }

  /* ───────── 로그인 ───────── */
  function login(name) {
    app.user = name;
    localStorage.setItem(LS_USER, name);
    $('userName').textContent = name;
    renderCups();
    show('cup');
  }

  $('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('nameInput').value.trim();
    const pw = $('pwInput').value;
    if (!name) return ($('loginError').textContent = '이름을 입력해 주세요.');
    if (pw.length < 4) return ($('loginError').textContent = '비밀번호는 4자리 이상이에요.');
    $('loginError').textContent = '';
    $('pwInput').value = '';
    login(name);
  });

  $('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem(LS_USER);
    app.user = null;
    $('nameInput').value = '';
    show('login');
  });

  /* ───────── 잔 선택 ───────── */
  function cupPreview(cup) {
    const st = SCENE.createState(cup);
    const r = SCENE.renderCupSvg(st, { uid: 'prev-' + cup.id });
    return `<svg class="cup-preview" viewBox="-10 -10 260 280">${r.svg}</svg>`;
  }

  function renderCups() {
    $('cupGrid').innerHTML = CUPS.map((c) => `
      <button class="card ${app.cup && app.cup.id === c.id ? 'selected' : ''}" data-cup="${c.id}">
        ${cupPreview(c)}
        <h3>${c.name}</h3>
        <p>${c.desc}</p>
        <span class="cap">${c.capacity}ml</span>
      </button>`).join('');
  }

  $('cupGrid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-cup]');
    if (!card) return;
    app.cup = CUPS.find((c) => c.id === card.dataset.cup);
    renderCups();
    setTimeout(() => { renderDrinks(); updateChosen(); renderHistory(); show('drink'); }, 250);
  });

  /* ───────── 음료 선택 ───────── */
  function renderDrinks() {
    const list = DRINKS.filter((d) => app.category === 'all' || d.category === app.category);
    $('drinkGrid').innerHTML = list.map((d) => `
      <button class="card ${app.drink && app.drink.id === d.id ? 'selected' : ''}" data-drink="${d.id}">
        <div class="emoji">${d.emoji}</div>
        <h3>${d.name}</h3>
        <p>${d.desc}</p>
        <div class="temps">${d.temps.map((t) => (t === 'hot' ? '🔥 HOT' : '🧊 ICED')).join(' · ')}</div>
      </button>`).join('');
  }

  function updateChosen() {
    const d = app.drink;
    if (d && !d.temps.includes(app.temp)) app.temp = d.temps[0];
    document.querySelectorAll('#tempToggle button').forEach((b) => {
      b.classList.toggle('active', b.dataset.temp === app.temp);
      b.disabled = !!d && !d.temps.includes(b.dataset.temp);
    });
    $('chosenInfo').innerHTML = d
      ? `<b>${app.cup.name}</b>에 담는 <b>${app.temp === 'ice' ? '아이스' : '따뜻한'} ${d.name}</b>`
      : `<b>${app.cup.name}</b> 선택됨 · 음료를 골라 주세요`;
    $('startMake').disabled = !d;
  }

  $('drinkTabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-cat]');
    if (!tab) return;
    app.category = tab.dataset.cat;
    document.querySelectorAll('#drinkTabs .tab').forEach((t) => t.classList.toggle('active', t === tab));
    renderDrinks();
  });

  $('drinkGrid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-drink]');
    if (!card) return;
    app.drink = DRINKS.find((d) => d.id === card.dataset.drink);
    renderDrinks();
    updateChosen();
  });

  $('tempToggle').addEventListener('click', (e) => {
    const b = e.target.closest('[data-temp]');
    if (!b || b.disabled) return;
    app.temp = b.dataset.temp;
    updateChosen();
  });

  $('backToCup').addEventListener('click', () => { renderCups(); show('cup'); });
  $('startMake').addEventListener('click', startMaking);

  function renderHistory() {
    const h = JSON.parse(localStorage.getItem(LS_HISTORY) || '[]').filter((x) => x.user === app.user);
    $('history').innerHTML = h.length
      ? '최근에 만든 음료: ' + h.slice(0, 6).map((x) => `<span class="chip">${x.emoji} ${x.name} · ${x.cup}</span>`).join('')
      : '';
  }

  /* ───────── 만들기 ───────── */
  function startMaking() {
    const d = app.drink;
    app.steps = d.steps(app.temp).slice();
    if (app.cup.type === 'takeout') {
      app.steps.push({ action: 'lid', button: '뚜껑 닫기 🥡', title: '뚜껑 닫기', desc: '컵 뚜껑을 꾹 눌러 닫아 마무리해요.' });
    }
    app.stepIdx = 0;
    app.busy = false;
    app.startedAt = Date.now();
    app.engine = SCENE.createEngine($('scene'), app.cup);
    $('makeTitle').textContent = `${app.temp === 'ice' ? '🧊 아이스' : '🔥 따뜻한'} ${d.name} · ${app.cup.name}`;
    show('make');
    renderStep();
  }

  function renderStep() {
    const s = app.steps[app.stepIdx];
    $('stepDots').innerHTML = app.steps.map((_, i) => `<span class="${i < app.stepIdx ? 'done' : i === app.stepIdx ? 'now' : ''}"></span>`).join('');
    $('stepNo').textContent = `STEP ${app.stepIdx + 1} / ${app.steps.length}`;
    $('stepTitle').textContent = s.title;
    $('stepDesc').textContent = s.desc;
    $('stepIng').textContent = s.ingredient ? `🧺 ${s.ingredient} · ${s.amount}` : '';
    const btn = $('actionBtn');
    btn.textContent = s.button;
    btn.disabled = false;
    btn.classList.remove('busy');
    if ($('autoPlay').checked) setTimeout(() => doStep(), 500);
  }

  async function doStep() {
    if (app.busy) return;
    app.busy = true;
    const btn = $('actionBtn');
    btn.disabled = true;
    btn.classList.add('busy');
    btn.textContent = '만드는 중…';
    await app.engine.run(app.steps[app.stepIdx]);
    app.busy = false;
    app.stepIdx++;
    if (app.stepIdx >= app.steps.length) return finish();
    renderStep();
  }

  $('actionBtn').addEventListener('click', doStep);
  $('autoPlay').addEventListener('change', (e) => { if (e.target.checked && !app.busy) doStep(); });

  /* ───────── 완성 & 레시피 ───────── */
  async function finish() {
    const st = app.engine.state;
    if (app.temp === 'hot' && st.whip < 0.1 && st.lid < 0.5) st.steaming = true;
    else st.steaming = false;
    app.engine.draw();
    $('stepDots').innerHTML = app.steps.map(() => '<span class="done"></span>').join('');
    $('actionBtn').textContent = '완성! 🎉';
    await SCENE.wait(900);

    const d = app.drink;
    const seconds = Math.round((Date.now() - app.startedAt) / 1000);
    const tempName = app.temp === 'ice' ? '아이스' : '따뜻한';
    const r = SCENE.renderCupSvg(st, { uid: 'result' });
    $('resultCup').innerHTML = r.svg;
    $('resultName').textContent = `${tempName} ${d.name}`;
    $('resultMeta').textContent = `${app.cup.name} · ${app.cup.capacity}ml`;

    $('recipeTitle').textContent = `${d.emoji} ${d.name} (${app.temp === 'ice' ? 'ICED' : 'HOT'})`;
    const now = new Date();
    $('recipeBy').textContent = `바리스타 ${app.user} · ${now.toLocaleDateString('ko-KR')} · ${app.cup.name}에 담음 · 제조 ${seconds}초`;

    // 재료 합치기
    const ing = [];
    app.steps.forEach((s) => {
      if (!s.ingredient) return;
      const ex = ing.find((x) => x.name === s.ingredient);
      if (ex) ex.amount += ' + ' + s.amount; else ing.push({ name: s.ingredient, amount: s.amount });
    });
    ing.push({ name: '잔', amount: `${app.cup.name} (${app.cup.capacity}ml)` });
    $('recipeIngredients').innerHTML = ing.map((x) => `<li><span>${x.name}</span><span>${x.amount}</span></li>`).join('');
    $('recipeMethod').innerHTML = app.steps.map((s) => `<li><b>${s.title}</b> — ${s.desc}</li>`).join('');
    $('recipeTip').innerHTML = `💡 <b>바리스타 팁</b><br>${d.tip}`;
    $('copied').textContent = '';

    const h = JSON.parse(localStorage.getItem(LS_HISTORY) || '[]');
    h.unshift({ user: app.user, name: `${tempName} ${d.name}`, emoji: d.emoji, cup: app.cup.name, at: now.toISOString() });
    localStorage.setItem(LS_HISTORY, JSON.stringify(h.slice(0, 30)));

    show('result');
    confetti();
  }

  function confetti() {
    const box = $('confetti');
    const colors = ['#d98c4a', '#f2be86', '#7ba05b', '#c9785a', '#efd48f', '#ffffff'];
    box.innerHTML = Array.from({ length: 36 }, () => {
      const left = Math.random() * 100, dur = 1.6 + Math.random() * 1.6, delay = Math.random() * 0.6;
      const c = colors[Math.floor(Math.random() * colors.length)];
      return `<span style="left:${left}%;background:${c};animation-duration:${dur}s;animation-delay:${delay}s"></span>`;
    }).join('');
  }

  function recipeText() {
    const lines = [];
    lines.push($('recipeTitle').textContent);
    lines.push($('recipeBy').textContent, '');
    lines.push('[재료]');
    document.querySelectorAll('#recipeIngredients li').forEach((li) => lines.push(`- ${li.children[0].textContent}: ${li.children[1].textContent}`));
    lines.push('', '[만드는 법]');
    document.querySelectorAll('#recipeMethod li').forEach((li, i) => lines.push(`${i + 1}. ${li.textContent}`));
    lines.push('', $('recipeTip').innerText.replace(/\n/g, ' '));
    return lines.join('\n');
  }

  $('copyRecipe').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(recipeText());
      $('copied').textContent = '레시피를 복사했어요! 메모장에 붙여 넣어 보세요.';
    } catch (e) {
      $('copied').textContent = '복사에 실패했어요. 브라우저 권한을 확인해 주세요.';
    }
  });
  $('sameAgain').addEventListener('click', startMaking);
  $('newDrink').addEventListener('click', () => { app.drink = null; renderCups(); show('cup'); });

  /* ───────── 시작 ───────── */
  const saved = localStorage.getItem(LS_USER);
  if (saved) {
    $('nameInput').value = saved;
  }
  // ?fast=1 이면 애니메이션 빠르게 (테스트용)
  if (new URLSearchParams(location.search).get('fast')) SCENE.setSpeed(6);
})();
