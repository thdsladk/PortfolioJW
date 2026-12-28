document.documentElement.classList.add('js');
/* 더미는 내 컴퓨터에서 열 때만 보입니다. 공개된 사이트에서 확인하려면 주소 끝에 ?edit 를 붙이세요 */
const local = !location.hostname || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
if (!local && !new URLSearchParams(location.search).has('edit')) document.documentElement.classList.add('public');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const play = v => { if (!still) v.play().catch(() => {}); };

/* ── 화면 전환: #vanta, #vanta/ai, #projects 처럼 주소로 바로 연결됩니다 ── */
const cases = ['vanta', 'bone-breaker', 'lafo', 'projectjw'];
let current = '';
function route() {
  const [id, part] = location.hash.slice(1).split('/');
  const view = cases.includes(id) ? id : 'home';
  const changed = view !== current;
  if (changed && current) stopVideo();
  current = view;
  $$('.view').forEach(v => v.classList.toggle('show', v.id === 'view-' + view));
  document.title = $('#view-' + view).dataset.title;
  const shown = $('#view-' + view);
  $('#prog').style.setProperty('--pc', view === 'home' ? '' : getComputedStyle(shown).getPropertyValue('--accent'));
  reveal(shown);
  const target = view === 'home' ? id && document.getElementById(id) : part && document.getElementById(id + '-' + part);
  if (target) target.scrollIntoView({ behavior: changed || still ? 'instant' : 'smooth' });
  else scrollTo({ top: 0, behavior: 'instant' });
  onScroll();
}

/* ── 스크롤: 목차에서 지금 읽는 부분 표시 ── */
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  $('#prog').style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  const view = $('.view.case.show');
  if (!view) return;
  const secs = $$('.doc > section', view);
  let now = secs[0];
  secs.forEach(s => { if (s.getBoundingClientRect().top < 180) now = s; });
  $$('.toc a', view).forEach(a => a.classList.toggle('now', a.hash.slice(1).replace('/', '-') === now.id));
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
addEventListener('hashchange', route);

/* ── 밝은/어두운 테마: 버튼으로 고르면 저장하고, 고른 적이 없으면 기기 설정을 따라갑니다 ── */
const themeBtn = $('#theme');
const sysDark = matchMedia('(prefers-color-scheme: dark)');
function setTheme(t, save) {
  document.documentElement.dataset.theme = t;
  themeBtn.setAttribute('aria-label', t === 'dark' ? '밝은 테마로 바꾸기' : '어두운 테마로 바꾸기');
  if (save) try { localStorage.setItem('theme', t); } catch (e) {}
}
setTheme(document.documentElement.dataset.theme || (sysDark.matches ? 'dark' : 'light'));
themeBtn.onclick = () => {
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true);
  const shown = $('.view.case.show');
  if (shown) $('#prog').style.setProperty('--pc', getComputedStyle(shown).getPropertyValue('--accent'));
};
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('ready')));
sysDark.addEventListener('change', e => {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (err) {}
  if (!saved) setTheme(e.matches ? 'dark' : 'light');
});

/* ── YouTube 구간 반복: 첫 화면 배경과 VANTA 카드가 같은 방식을 씁니다 ──
   화면에 보일 때만 재생하고, 끝나기 직전에 시작점으로 되돌려 YouTube 종료 화면이 보이지 않게 합니다.
   YouTube를 못 쓰는 곳(파일로 열기, 미리보기 창)에서는 썸네일 이미지가 그대로 보입니다 */
const canYT = location.protocol.startsWith('http') && !still;
const loops = [];
let paused = still, ytReady = false;
function loopWanted(L) { return L.visible && !(vd && vd.open) && (!L.hero || !paused); }
function loopSync(L) {
  if (!L.player || !L.player.playVideo) return;
  loopWanted(L) ? L.player.playVideo() : L.player.pauseVideo();
}
function loopCreate(L) {
  if (L.player || !ytReady) return;
  const target = L.hero ? $('#hero-yt') : L.box.appendChild(document.createElement('div'));
  L.player = new YT.Player(target, {
    videoId: L.id,
    host: 'https://www.youtube-nocookie.com',
    playerVars: { autoplay: 0, mute: 1, controls: 0, start: L.start, playsinline: 1, rel: 0, disablekb: 1, iv_load_policy: 3, fs: 0 },
    events: {
      onReady: e => { e.target.mute(); loopSync(L); },
      onStateChange: e => {
        clearInterval(L.timer);
        if (e.data === YT.PlayerState.PLAYING) {
          L.box.classList.add(L.hero ? 'yt-on' : 'on');
          L.timer = setInterval(() => {
            const t = e.target.getCurrentTime();
            if (t >= L.end - .3 || t < L.start - 1) e.target.seekTo(L.start, true);
          }, 200);
        }
        if (e.data === YT.PlayerState.ENDED) e.target.seekTo(L.start, true);
      },
      onError: () => L.box.classList.remove('on', 'yt-on'),
    },
  });
}
const loopSeen = new IntersectionObserver(es => es.forEach(e => {
  const L = loops.find(l => l.box === e.target);
  L.visible = e.isIntersecting;
  L.player ? loopSync(L) : L.visible && loopCreate(L);
}), { threshold: .25 });
function addLoop(box, id, start, end, hero) {
  const L = { box, id, start: +start, end: +end, hero, visible: false, player: null, timer: 0 };
  loops.push(L);
  if (canYT) loopSeen.observe(box);
}
/* 첫 화면: 플레이 영상 3:08–3:33, 보스1 사망 → 보스2 등장 */
const heroBox = $('.hero-media');
addLoop(heroBox, 'B68eSuKJCgo', 188, 213, true);
/* VANTA 카드와 상세 페이지 머리: 3:42–3:54, 보스2 스킬 */
$$('.yt-loop[data-loop]').forEach(el => { const [id, a, b] = el.dataset.loop.split(','); addLoop(el, id, a, b, false); });
function heroPlay() { loops.forEach(loopSync); }
function heroStop() { loops.forEach(L => L.player && L.player.pauseVideo && L.player.pauseVideo()); }
function setPaused(p) {
  paused = p;
  $('#pause').textContent = p ? '영상 재생하기' : '영상 멈추기';
  $('#pause').setAttribute('aria-pressed', p);
  loopSync(loops[0]);
}
$('#pause').onclick = () => setPaused(!paused);
setPaused(still);
if (canYT) {
  window.onYouTubeIframeAPIReady = () => { ytReady = true; loops.forEach(L => L.visible && loopCreate(L)); };
  const tag = document.createElement('script');
  tag.src = 'https://www.youtube.com/iframe_api';
  document.head.append(tag);
}

/* ── 스크롤하면 내용이 아래에서 올라오며 나타납니다 ── */
const rvSel = '.hero-copy > *, .about-text > *, .points li, .card, #projects > h2, .feature, .mini, #skills > h2, .net-lead, .stack > div, .contact h2, .contact .btns, .case-head > *, .doc > section > *';
const rvObs = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); rvObs.unobserve(e.target); }
}), { rootMargin: '0px 0px -8% 0px' });
function reveal(root) {
  if (still) return;
  $$(rvSel, root).forEach(el => {
    if (el.classList.contains('rv')) return;
    const sib = [...el.parentElement.children].filter(c => c.matches(rvSel));
    el.style.setProperty('--d', Math.min(sib.indexOf(el), 4) * 0.07 + 's');
    el.classList.add('rv');
    rvObs.observe(el);
  });
}

/* ── 본문 영상: 화면에 보일 때만 재생, 누르면 멈춤 ── */
const seen = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => {
  isIntersecting && !v.dataset.held ? play(v) : v.pause();
}), { threshold: .35 });
$$('video[data-auto]').forEach(v => {
  seen.observe(v);
  if (!v.closest('a, button')) v.onclick = () => {
    if (v.paused) { delete v.dataset.held; v.play(); } else { v.dataset.held = 1; v.pause(); }
  };
});

/* ── 플레이 영상: 누르면 팝업으로 YouTube를 엽니다. 닫거나 페이지를 옮기면 멈춥니다 ──
   파일로 직접 열었을 때는 YouTube가 재생을 막으므로 새 창으로 엽니다 */
const vd = $('#vid');
function stopVideo() { if (vd.open) vd.close(); }
function openVideo(id, title) {
  if (!location.protocol.startsWith('http')) { open('https://www.youtube.com/watch?v=' + id, '_blank', 'noopener'); return; }
  vd.innerHTML = `<div class="vid-in"><div class="vid-bar"><p id="vid-title"></p><button type="button" class="pop-x vid-x">닫기</button></div>
    <div class="vid-frame"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
    <a class="vid-out" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">YouTube에서 보기</a></div>`;
  $('#vid-title').textContent = title;
  $('iframe', vd).title = title;
  $('.vid-x', vd).onclick = () => vd.close();
  heroStop();
  vd.showModal();
  $('.vid-x', vd).focus();
}
vd.onclick = e => { if (e.target === vd) vd.close(); };
vd.onclose = () => { vd.replaceChildren(); heroPlay(); };
const bindVideo = b => b.onclick = () => openVideo(b.dataset.yt, b.getAttribute('aria-label').replace(' 재생', ''));
$$('.yt').forEach(bindVideo);

/* ── 공격 흐름: 보이는 동안 다섯 단계를 차례로 켭니다 ── */
function runPipe(list) {
  const items = $$('li', list);
  let i = -1, timer = null;
  const step = () => {
    i = (i + 1) % (items.length + 1);
    items.forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); });
  };
  new IntersectionObserver(([e]) => {
    clearInterval(timer);
    if (e.isIntersecting && !still) timer = setInterval(step, 900);
  }, { threshold: .5 }).observe(list);
}
$$('.pipe').forEach(runPipe);

/* ── 핵심만 보기 팝업: 카드와 상세 페이지의 내용을 그대로 가져다 씁니다 ── */
const pop = $('#pop');
const order = $$('[data-pop]').map(b => b.dataset.pop);
function openPop(id) {
  stopVideo();
  const card = $(`[data-pop="${id}"]`).closest('.feature');
  const next = order[(order.indexOf(id) + 1) % order.length];
  const name = k => $('#view-' + k + ' h1').textContent;
  pop.className = card.classList[1];
  pop.innerHTML = `<div class="pop-in"><button type="button" class="pop-x" aria-label="닫기">닫기</button>
    <div class="pop-media"></div><p class="kind">${$('.kind', card).textContent}</p><h2 id="pop-title">${name(id)}</h2>
    <div class="pop-body"></div>
    <div class="btns"><a class="btn main" href="#${id}">전체 과정 보기</a><button type="button" class="btn" data-next>다음: ${name(next)}</button></div></div>`;
  const media = $('.shot, .pipe', card).cloneNode(true);
  $('.pop-media').append(media);
  if (media.matches('.pipe')) runPipe(media);
  if (media.matches('.yt')) { bindVideo(media); const v = $('video', media); if (v) { v.muted = true; play(v); } }
  $('.pop-body').append($('#view-' + id + ' .psr').cloneNode(true), $('.facts', card).cloneNode(true), $('.chips', card).cloneNode(true));
  $$('.rv', pop).forEach(e => e.classList.remove('rv', 'in'));
  $('.pop-x').onclick = () => pop.close();
  $('[data-next]').onclick = () => openPop(next);
  $('a.btn', pop).onclick = () => pop.close();
  if (!pop.open) pop.showModal();
  pop.scrollTop = 0;
  $('.pop-x').focus({ preventScroll: true });
}
$$('[data-pop]').forEach(b => b.addEventListener('click', () => openPop(b.dataset.pop)));
pop.onclick = e => { if (e.target === pop) pop.close(); };
pop.onclose = () => pop.replaceChildren();

/* ── 판단 로직 체험 (거리·가중치·쿨다운은 설명용 값) ── */
const actions = [
  { name: '연타', min: 0, max: 1.5, weight: 5, cool: 1, shape: 'fan' },
  { name: '강타', min: 0, max: 1.5, weight: 3, cool: 2, shape: 'line' },
  { name: '회전참', min: 3, max: 6, weight: 4, cool: 1, shape: 'circle' },
];
let last = null, turn = 0;
const ready = {};
const dist = $('#dist');
const why = a => {
  const d = +dist.value;
  if (d < a.min || d > a.max) return '거리 밖';
  if (a === last) return '직전 행동';
  if ((ready[a.name] || 0) > turn) return '쿨다운';
  return '';
};
function pool() {
  const ok = actions.filter(a => !why(a));
  const sum = ok.reduce((s, a) => s + a.weight, 0);
  return { ok, sum };
}
function draw(shape) {
  const d = +dist.value, bx = 70, y = 135, px = bx + 26 + d * 36;
  $('#distv').textContent = d.toFixed(1);
  $('#boss').style.transform = `translate(${bx}px, ${y}px)`;
  $('#player').style.transform = `translate(${px}px, ${y}px)`;
  $('#tele').innerHTML = {
    fan: `<path d="M${bx} ${y}L${bx + 92} ${y - 52}A106 106 0 0 1 ${bx + 92} ${y + 52}Z"/>`,
    line: `<rect x="${bx}" y="${y - 15}" width="${Math.max(95, px - bx + 25)}" height="30"/>`,
    circle: `<ellipse cx="${px}" cy="${y}" rx="58" ry="36"/>`,
    all: `<ellipse cx="180" cy="135" rx="158" ry="93"/>`,
    move: `<path d="M${bx + 18} ${y + 30}H${px - 12}l-9-7m9 7l-9 7" style="fill:none"/>`,
  }[shape] || '';
  const { sum } = pool();
  $('#cands').innerHTML = actions.map(a => {
    const w = why(a), p = w ? 0 : Math.round(a.weight / sum * 100);
    return `<li><span>${a.name}</span><i style="--p:${p}%"></i><em>${w || p + '%'}</em></li>`;
  }).join('');
}
dist.oninput = () => draw();
$('#think').onclick = () => {
  turn++;
  let text, shape;
  if ($('#aoe').checked) { text = '광역기. 예약된 스킬을 가장 먼저 실행합니다.'; shape = 'all'; $('#aoe').checked = false; last = null; }
  else if ($('#nohit').checked) { text = '심판의 낫. 무피격 10초 조건이 행동 후보보다 앞섭니다.'; shape = 'circle'; $('#nohit').checked = false; last = null; }
  else {
    const { ok, sum } = pool();
    if (!ok.length) { text = '거리 좁히기. 조건에 맞는 공격이 없어 기본 행동을 고릅니다.'; shape = 'move'; last = null; }
    else {
      let r = Math.random() * sum;
      const a = ok.find(x => (r -= x.weight) < 0) || ok[0];
      text = `${a.name}. 후보 ${ok.length}개 중 가중치로 골랐습니다.`;
      shape = a.shape; last = a; ready[a.name] = turn + a.cool + 1;
    }
  }
  $('#say').textContent = text;
  draw(shape);
  const demo = $('#demo');
  demo.classList.add('think');
  setTimeout(() => demo.classList.remove('think'), 350);
};
draw();

/* ── 프로필 사진: assets/profile.jpg 파일이 있으면 자동으로 표시합니다 ── */
const face = new Image();
face.alt = '송재욱 프로필 사진';
face.onload = () => {
  const box = $('.photo');
  box.replaceChildren(face);
  box.classList.remove('dummy');
  box.removeAttribute('data-dummy');
};
face.src = 'assets/profile.jpg';

/* 남은 더미 목록을 개발자 도구 콘솔에 알려 줍니다 */
const left = $$('[data-dummy]').map(e => e.dataset.dummy);
if (left.length) console.info(`채워야 할 더미 ${left.length}개:`, left.join(', '));
route();
