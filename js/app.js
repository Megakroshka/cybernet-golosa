(() => {
'use strict';
const {golosa, frazy, semply, cvet} = window.DANNYE;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const FPS = 25, P = 8;
const TIHO = matchMedia('(prefers-reduced-motion:reduce)').matches;
const LOGO = [[348,480.5],[288,540.5],[47,782],[144,684.5],[213,615.5],[0,829.5],[162,667],[271,557.5]];
const FORMA = LOGO.map(([a, b]) => (b - a) / 829.5);
const VYSOTY = [58, 76, 64, 90, 72, 96, 82, 94, 66, 80, 54];

/* ---------- огибающая ---------- */
// Пока записи нет, полоски двигаются по слогам текста. Та же разметка подсвечивает слова.
function razmetka(text) {
  const kadry = [], slova = [];
  let zerno = 7;
  const sluch = () => (zerno = (zerno * 16807) % 2147483647) / 2147483647;
  const pauza = n => { for (let i = 0; i < n; i++) kadry.push(new Array(P).fill(0)); };
  for (const slovo of text.split(' ')) {
    slova.push(kadry.length);
    const slogi = (slovo.match(/[аеёиоуыэюяәіөұү]/gi) || ['']).length;
    for (let s = 0; s < slogi; s++) {
      const ves = Array.from({length: P}, () => .35 + .65 * sluch());
      for (const g of [.45, 1, .85, .5]) kadry.push(ves.map(v => v * g));
    }
    pauza(/[.?!:]$/.test(slovo) ? 9 : /,$/.test(slovo) ? 5 : 1);
  }
  const n = kadry.length;
  return {kadry, dolya: slova.map(k => k / n), dlina: n / FPS};
}
const izStroki = o => {
  const r = [];
  for (let i = 0; i + P <= o.length; i += P) r.push([...o.slice(i, i + P)].map(c => parseInt(c, 36) / 35));
  return r;
};
const LINIYA = [.12, .6, 1, 1, 1, 1, .75, .06];   // что из 8 полос проходит через телефонную линию
const kadrNa = (kadry, t) => kadry[Math.floor(t * FPS)] || null;

/* ---------- кто сейчас звучит ---------- */
const audio = new Audio();
let igra = null;            // {id, kadry, dlina, dolya, nachalo, zvuk, konec}
let mik = null;             // {analiz, buf, potok, ctx}
const Golos = window.Golos = {
  urovni: new Array(P).fill(0), zvuchit: false, FORMA, LOGO, TIHO,
  razmetka, kadrNa,
};

function stop() {
  if (!igra) return;
  igra = null; audio.pause(); risuemKnopki();
}
function skazat(id, konec) {
  stopMik();
  const g = golosa.find(x => x.id === id), text = tekst(g), r = razmetka(text);
  const s = semply[`${id}_${st.yazyk}_${st.fraza}`];
  igra = {id, dolya: r.dolya, dlina: r.dlina, kadry: r.kadry, nachalo: performance.now(), zvuk: false, konec};
  audio.pause();
  if (s) {
    const moya = igra;
    igra.zvuk = true; igra.klyuch = `${id}_${st.yazyk}_${st.fraza}`; igra.kadry = izStroki(s.o); igra.dlina = igra.kadry.length / FPS;
    audio.src = st.tel ? s.t : s.f;
    audio.play().catch(e => {
      if (igra !== moya || e.name === 'AbortError') return;
      stop(); ochered = null;
      const t = 'Запись не открылась. Проверьте файл ' + (st.tel ? s.t : s.f) + ' или обновите страницу.';
      $('#kat-status').textContent = $('#geroy-status').textContent = t;
    });
  }
  risuemKnopki();
}
const vremya = () => igra.zvuk ? (igra.perehod ?? audio.currentTime) : (performance.now() - igra.nachalo) / 1000;

function doigral() {
  const k = igra.konec; igra = null; risuemKnopki(); if (k) k();
}
audio.addEventListener('ended', () => { if (igra && igra.zvuk) doigral(); });

/* ---------- микрофон: только для движения полосок, ничего не пишем ---------- */
async function vklMik() {
  stop(); ochered = null;
  const stat = $('#geroy-status');
  if (!navigator.mediaDevices) { stat.textContent = 'Микрофон работает только на сайте с https. Откройте страницу по адресу в интернете.'; return; }
  try {
    const potok = await navigator.mediaDevices.getUserMedia({audio: true});
    const ctx = new AudioContext(), analiz = ctx.createAnalyser();
    analiz.fftSize = 1024; analiz.smoothingTimeConstant = .5;
    ctx.createMediaStreamSource(potok).connect(analiz);
    mik = {analiz, potok, ctx, buf: new Uint8Array(analiz.frequencyBinCount)};
    stat.textContent = 'Говорите: значок повторяет ваш голос. Звук не записывается и никуда не уходит.';
  } catch (e) {
    stat.textContent = e.name === 'NotAllowedError'
      ? 'Доступ к микрофону закрыт. Разрешите его в настройках сайта слева от адреса и нажмите ещё раз.'
      : 'Микрофон не найден. Подключите его и нажмите ещё раз.';
  }
  risuemKnopki();
}
function stopMik() {
  if (!mik) return;
  mik.potok.getTracks().forEach(t => t.stop()); mik.ctx.close(); mik = null;
  $('#geroy-status').textContent = ''; risuemKnopki();
}
const GR = [90, 200, 350, 600, 950, 1500, 2500, 4200, 7000];
function izMik() {
  mik.analiz.getByteFrequencyData(mik.buf);
  const hz = mik.ctx.sampleRate / mik.analiz.fftSize;
  return GR.slice(0, P).map((f, i) => {
    let a = Math.max(1, Math.floor(f / hz)), b = Math.max(a + 1, Math.floor(GR[i + 1] / hz)), s = 0;
    for (let k = a; k < b; k++) s += mik.buf[k];
    return Math.min(1, Math.max(0, s / (b - a) / 255 - .22) * (1.7 + i * .12));
  });
}

/* ---------- состояние каталога ---------- */
const st = {tel: false, yazyk: 'ru', fraza: frazy[0].n, pol: '', otkryt: golosa[0].id, podborka: new Set(), tolko: null};
let ochered = null;
const tekst = g => frazy.find(f => f.n === st.fraza)[st.yazyk].replace('{имя}', g[st.yazyk]);
const vidno = () => golosa.filter(g => (!st.pol || g.pol === st.pol) && (!st.tolko || st.tolko.includes(g.id)));

(function izSsylki() {
  if (!location.hash.startsWith('#golosa=')) return;
  const q = new URLSearchParams(location.hash.slice(1));
  const ids = q.get('golosa').split(',').filter(i => golosa.some(g => g.id === i));
  if (ids.length) { st.tolko = ids; st.podborka = new Set(ids); st.otkryt = ids[0]; }
  if (q.get('yazyk') === 'kk') st.yazyk = 'kk';
  if (frazy.some(f => f.n === q.get('fraza'))) st.fraza = q.get('fraza');
  addEventListener('load', () => $('#katalog').scrollIntoView({behavior: 'instant'}));
})();

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const knopkaPlay = () => { const b = el('button', 'knopka knopka--belaya'); b.append(el('span', 'ikonka'), el('span', 'podpis')); return b; };

const uzly = golosa.map((g, i) => {
  const a = el('article', 'golos golos--' + g.pol); a.style.setProperty('--h', VYSOTY[i % VYSOTY.length]); a.style.setProperty('--i', i);
  const v = el('button', 'golos__vybor'); v.append(el('span', '', g.imya)); v.setAttribute('aria-label', 'Послушать голос ' + g.imya);
  const p = el('div', 'golos__panel'), h = el('h3', '', g.imya);
  const o = el('p', 'golos__o', (g.pol === 'm' ? 'Мужской голос' : 'Женский голос') + (g.rek ? ', рекомендуем начать с него' : ''));
  const volna = el('div', 'volna'); volna.setAttribute('aria-hidden', 'true');
  const palki = FORMA.map(f => { const x = el('i'); volna.append(x); return x; });
  const fraza = el('p', 'golos__fraza');
  const ryad = el('div', 'ryad'), play = knopkaPlay(), vyb = el('button', 'knopka knopka--kontur');
  ryad.append(play, vyb); p.append(h, o, volna, fraza, ryad); a.append(v, p); $('#golosa').append(a);
  v.onclick = () => { ochered = null; st.otkryt = g.id; risuem(); skazat(g.id); play.focus({preventScroll: true}); };
  play.onclick = () => { ochered = null; igra && igra.id === g.id ? stop() : skazat(g.id); };
  vyb.onclick = () => { st.podborka.has(g.id) ? st.podborka.delete(g.id) : st.podborka.add(g.id); risuem(); };
  return {g, a, palki, fraza, play, vyb};
});

frazy.forEach(f => { const b = el('button', '', f.nazvanie); b.dataset.fraza = f.n; $('#frazy').append(b); });
const smena = fn => { const igral = igra && igra.id, och = ochered; ochered = null; stop(); fn(); risuem(); if (igral && !och && vidno().some(g => g.id === igral)) skazat(igral); };
$$('[data-fraza]').forEach(b => b.onclick = () => smena(() => st.fraza = b.dataset.fraza));
$$('[data-yazyk]').forEach(b => b.onclick = () => smena(() => st.yazyk = b.dataset.yazyk));
// чистый звук и телефон меняются на лету, с того же места фразы
$$('[data-tel]').forEach(b => b.onclick = () => {
  st.tel = !!b.dataset.tel;
  if (igra && igra.zvuk) {
    const moya = igra, t = audio.currentTime, s = semply[igra.klyuch];
    igra.perehod = t;
    audio.src = st.tel ? s.t : s.f;
    audio.addEventListener('loadedmetadata', () => { if (igra === moya) { audio.currentTime = t; delete igra.perehod; } }, {once: true});
    audio.play().catch(() => {});
  }
  risuem();
});
$$('[data-pol]').forEach(b => b.onclick = () => smena(() => st.pol = b.dataset.pol));
$('#pokazat-vse').onclick = () => { st.tolko = null; history.replaceState(null, '', location.pathname); risuem(); };

$('#podryad').onclick = () => {
  if (ochered) { ochered = null; stop(); return; }
  ochered = vidno().map(g => g.id);
  const dalshe = () => {
    if (!ochered) return;
    const id = ochered.shift();
    if (!id) { ochered = null; risuemKnopki(); return; }
    st.otkryt = id; risuem(); skazat(id, () => setTimeout(dalshe, 350));
  };
  dalshe();
};

const geroy = golosa.find(g => g.rek) || golosa[0];
$('#geroy-play').onclick = () => { ochered = null; if (igra) return stop(); st.otkryt = geroy.id; risuem(); skazat(geroy.id); };
$('#mikrofon').onclick = () => mik ? stopMik() : vklMik();

const ssylka = () => location.href.split('#')[0] + '#golosa=' + [...st.podborka].join(',') + '&yazyk=' + st.yazyk + '&fraza=' + st.fraza;
$('#kopirovat').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(ssylka()); b.textContent = 'Ссылка скопирована'; }
  catch { prompt('Скопируйте ссылку:', ssylka()); }
  setTimeout(() => b.textContent = 'Скопировать ссылку', 2000);
};
$('#ochistit').onclick = () => { st.podborka.clear(); risuem(); };

function skolko(n) {
  const d = n % 10, s = n % 100;
  return n + (d === 1 && s !== 11 ? ' голос' : d > 1 && d < 5 && (s < 12 || s > 14) ? ' голоса' : ' голосов');
}
$('#skolko').textContent = skolko(golosa.length);

function risuem() {
  const v = vidno();
  if (v.length && !v.some(g => g.id === st.otkryt)) st.otkryt = v[0].id;
  uzly.forEach(u => {
    u.a.hidden = !v.includes(u.g);
    u.a.classList.toggle('otkryt', u.g.id === st.otkryt);
    u.a.classList.toggle('vybran', st.podborka.has(u.g.id));
    u.vyb.textContent = st.podborka.has(u.g.id) ? 'Убрать' : 'В подборку';
    u.fraza.lang = st.yazyk;
    u.fraza.replaceChildren(...tekst(u.g).split(' ').flatMap(s => [el('span', '', s), ' ']));
    u.slova = [...u.fraza.children];
  });
  $$('[data-fraza]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fraza === st.fraza));
  $$('[data-yazyk]').forEach(b => b.setAttribute('aria-pressed', b.dataset.yazyk === st.yazyk));
  $$('[data-tel]').forEach(b => b.setAttribute('aria-pressed', !!b.dataset.tel === st.tel));
  $$('[data-pol]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pol === st.pol));
  $('#podborka-verh').hidden = !st.tolko;
  const imena = golosa.filter(g => st.podborka.has(g.id)).map(g => g.imya);
  $('#podborka-tekst').textContent = 'В подборке: ' + imena.join(', ');
  $('#pismo').href = 'mailto:info@cyber-net.ai?subject=' + encodeURIComponent('Голоса CybernetAI') +
    '&body=' + encodeURIComponent(imena.length ? 'Здравствуйте! Понравились голоса: ' + imena.join(', ') + '. Расскажите, как запустить.' : 'Здравствуйте! Расскажите, как запустить голос на наших звонках.');
  risuemRepliki(); risuemKnopki();
}
function risuemKnopki() {
  const nem = igra && !igra.zvuk ? 'Запись этого голоса скоро появится. Пока показываем движение без звука.' : '';
  uzly.forEach(u => {
    const da = !!igra && igra.id === u.g.id;
    u.play.classList.toggle('igraet', da); u.play.lastChild.textContent = da ? 'Остановить' : 'Послушать';
    if (!da) u.slova && u.slova.forEach(s => s.classList.add('skazano'));
  });
  const gp = $('#geroy-play'); gp.classList.toggle('igraet', !!igra); gp.lastChild.textContent = igra ? 'Остановить' : 'Послушать ' + geroy.imya;
  if (!mik) $('#geroy-status').textContent = igra ? '«' + tekst(golosa.find(g => g.id === igra.id)) + '» ' + nem : '';
  $('#kat-status').textContent = nem || (st.tel ? 'Так голос слышно в трубке: линия пропускает частоты от 300 до 3400 Гц, поэтому крайние полоски затихают.' : '');
  $('#podryad').textContent = ochered ? 'Остановить' : 'Послушать все подряд';
  const m = $('#mikrofon'); m.setAttribute('aria-pressed', !!mik); m.textContent = mik ? 'Выключить микрофон' : 'Сказать самому';
}

/* ---------- пример звонка: реплика выбирается прокруткой ---------- */
const DIALOG = {
  ru: [['k', 'Алло, да.'], ['b', 'Здравствуйте! Я голосовой помощник. Вы оставляли заявку на подключение интернета, верно?'],
       ['k', 'Да, только я сейчас за рулём.'], ['b', 'Тогда перезвоню в шесть вечера, разговор займёт две минуты. Договорились?'], ['k', 'Договорились.']],
  kk: [['k', 'Алло, иә.'], ['b', 'Сәлеметсіз бе! Мен дауыстық көмекшімін. Сіз интернет қосуға өтінім қалдырған екенсіз, дұрыс па?'],
       ['k', 'Иә, бірақ қазір көлік жүргізіп келе жатырмын.'], ['b', 'Онда кешкі алтыда қайта хабарласамын, әңгіме екі минут алады. Келістік пе?'], ['k', 'Келістік.']],
};
let repliki = [], razg = {i: -1, t: 0};
function risuemRepliki() {
  const ol = $('#repliki'); if (ol.lang === st.yazyk) return;
  ol.lang = st.yazyk;
  repliki = DIALOG[st.yazyk].map(([kto, t]) => {
    const li = el('li', kto === 'k' ? 'klient' : 'bot'); li.append(...t.split(' ').flatMap(s => [el('span', '', s), ' ']));
    return {kto, li, slova: [...li.children], r: razmetka(t)};
  });
  ol.replaceChildren(...repliki.map(r => r.li)); razg.i = -1;
}
Golos.zvonok = p => {   // p: 0..1 по секции; отдаёт кто говорит и кадр
  const i = Math.max(0, Math.min(repliki.length - 1, Math.floor(p * repliki.length)));
  if (i !== razg.i) { razg = {i, t: performance.now()}; repliki.forEach((r, k) => r.li.classList.toggle('seychas', k === i)); }
  const r = repliki[i], t = (performance.now() - razg.t) / 1000;
  r.slova.forEach((s, k) => s.classList.toggle('skazano', TIHO || r.r.dolya[k] * r.r.dlina <= t));
  return {kto: r.kto, kadr: kadrNa(r.r.kadry, t)};
};

/* ---------- каталог дышит голосом: от раскрытого столбика волна расходится к соседям ---------- */
const ryadG = $('#golosa');
let volnaShla = false;
function volnaKataloga(rg, H) {
  const da = !!igra && !TIHO && rg.top < H && rg.bottom > 0;
  if (!da && !volnaShla) return;
  volnaShla = da; ryadG.classList.toggle('zvuk', da);
  const v = uzly.filter(u => !u.a.hidden), tut = v.findIndex(u => u.g.id === st.otkryt), os = innerWidth > 900 ? 'height' : 'width';
  v.forEach((u, i) => {
    const d = Math.abs(i - tut), baza = +u.a.style.getPropertyValue('--h');
    u.a.style.height = u.a.style.width = '';
    if (da && d) u.a.style[os] = Math.min(100, baza * (.5 + .75 * Golos.urovni[(i * 3 + 2) % P] * Math.pow(.93, d))) + '%';
  });
}
if (!TIHO && 'IntersectionObserver' in window) {
  ryadG.classList.add('zhdyot');
  new IntersectionObserver((e, o) => {
    if (!e[0].isIntersecting) return;
    o.disconnect(); ryadG.classList.replace('zhdyot', 'rastyot');
    setTimeout(() => ryadG.classList.remove('rastyot'), 1200);
  }, {rootMargin: '0px 0px -22% 0px'}).observe(ryadG);
}

/* ---------- партнёры плывут по звуковой волне; прокрутка их подгоняет ---------- */
$$('.lenta img').forEach(img => {   // цвет появляется только у логотипа под курсором
  const o = el('span', 'partnyor'), put = cvet[img.getAttribute('src').match(/([^/]+)\.\w+$/)[1]];
  img.replaceWith(o); o.append(img);
  if (put) { img.src = put; img.classList.add('cvet'); }   // серым его делает стиль, форма одна и та же
});
const lentyU = $$('.lenta').map((ul, n) => {
  if (TIHO) { ul.classList.add('lenta--stoit'); return null; }
  const svoi = [...ul.children];
  for (let k = 0; k < 2; k++) svoi.forEach(li => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); ul.append(c); });
  return {ul, li: [...ul.children], n: svoi.length, x: 0, t: 0, kuda: n ? 1 : -1};
}).filter(Boolean);
let proshlyyY = scrollY, razgon = 0, proshloe = performance.now();
function lenty(H) {
  const now = performance.now(), dt = Math.min(.05, (now - proshloe) / 1000); proshloe = now;
  razgon += ((scrollY - proshlyyY) - razgon) * .1; proshlyyY = scrollY;
  const r = $('#partnyory').getBoundingClientRect();
  if (r.top > H || r.bottom < 0) return;
  lentyU.forEach(l => {
    if (l.ul.querySelector('.partnyor:hover')) return;   // ряд ждёт, пока на логотип смотрят
    l.t += dt;
    const sh = l.li[0].offsetWidth, vsego = l.ul.scrollWidth / 3;   // ширина одного круга: ячейки бывают разные
    l.x = ((l.x + l.kuda * (46 * dt + Math.min(30, Math.abs(razgon)) * .35)) % vsego + vsego) % vsego;
    l.ul.style.transform = `translateX(${l.x - vsego}px)`;
    l.li.forEach((li, i) => li.style.transform = `translateY(${Math.sin((i * sh + l.x) / 210 + l.t / .9) * (sh > 200 ? 20 : 13)}px)`);
  });
}

{ // заголовок поднимается по словам
  const h = $('h1'), slova = h.textContent.split(' ');
  h.setAttribute('aria-label', h.textContent);
  h.replaceChildren(...slova.flatMap((s, i) => { const o = el('span', 'sl'), v = el('i', '', s); o.setAttribute('aria-hidden', 'true'); v.style.setProperty('--i', i); o.append(v); return [o, ' ']; }));
}

/* ---------- кадр ---------- */
const palkiLogo = $$('.shapka .logo__p');
const zv = $('#zvonok'), kat = $('#katalog');
function kadr() {
  let cel = null;
  if (mik) cel = izMik();
  else if (igra) {
    const t = vremya();
    if (!igra.zvuk && t >= igra.dlina) doigral();
    else {
      cel = kadrNa(igra.kadry, t);
      if (cel && igra.zvuk && st.tel) cel = cel.map((v, i) => v * LINIYA[i]);
      const u = uzly.find(x => x.g.id === igra.id), d = t / igra.dlina;
      u.slova.forEach((s, i) => s.classList.toggle('skazano', igra.dolya[i] <= d));
    }
  }
  Golos.zvuchit = !!(igra || mik);
  Golos.urovni = Golos.urovni.map((u, i) => { const c = cel ? cel[i] : 0; return u + (c - u) * (c > u ? .55 : .2); });
  const rz = zv.getBoundingClientRect(), H = innerHeight;
  if (rz.top < H && rz.bottom > 0) {
    if (rz.top < H * .3 && (igra || ochered)) { ochered = null; stop(); }
    Golos.replika = Golos.zvonok((-rz.top) / (rz.height - H));
  }
  // молчит — ровно логотип; говорит — каждая полоска это своя частота
  LOGO.forEach(([a, b], i) => {
    const h = Golos.zvuchit ? Math.max(70, (b - a) * (.18 + 1.05 * Golos.urovni[i])) : b - a, r = palkiLogo[i];
    if (r) { r.setAttribute('height', h); r.setAttribute('y', (a + b) / 2 - h / 2); }
  });
  const u = uzly.find(x => x.g.id === st.otkryt), moy = igra && igra.id === st.otkryt;
  u.palki.forEach((x, i) => x.style.height = Math.max(11, 100 * (moy ? FORMA[i] * (.12 + Golos.urovni[i]) : FORMA[i])) + '%');
  const rk = kat.getBoundingClientRect();
  const rg = $('#golosa').getBoundingClientRect();
  // плашка нужна только у каталога и не нужна тому, кто открыл готовую подборку и ничего в ней не менял
  const izm = !st.tolko || st.tolko.length !== st.podborka.size || st.tolko.some(i => !st.podborka.has(i));
  $('#podborka').hidden = !(st.podborka.size && izm && rg.top < H * .75 && rg.bottom > H * .3);
  volnaKataloga(rg, H); lenty(H);
  document.body.dataset.ton = rk.bottom > 40 && (rk.top < 40 || +$('#belo').style.opacity > .5) ? 'svetlo' : 'tyomno';
  requestAnimationFrame(kadr);
}
risuem(); kadr();
})();
