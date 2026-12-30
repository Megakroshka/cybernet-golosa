/* Значок в 3D. Прокрутка ведёт камеру: логотип → пролёт сквозь полоску (белый экран каталога) →
   разговор двух волн → снова логотип. */
(async () => {
'use strict';
const G = window.Golos, holst = document.getElementById('scena'), belo = document.getElementById('belo');
let T, r;
try {
  T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
  r = new T.WebGLRenderer({canvas: holst, antialias: true, powerPreference: 'high-performance'});
} catch (e) { document.body.classList.add('net-gl'); return; }

const C = h => new T.Color(h), SINIY = C('#0E63E6'), NOCH = C('#0A1F44');
const scena = new T.Scene(); scena.background = SINIY.clone();
const cam = new T.PerspectiveCamera(32, 1, .05, 100);

// свет: софтбоксы вокруг, снизу синий отсвет от фона
{
  const s = new T.Scene(); s.background = C('#5f9bff');
  const box = (w, h, x, y, z, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: C(c).multiplyScalar(k), side: T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(9, 9, -6, 5, 7, '#ffffff', 2.6); box(3, 12, 9, 1, 3, '#ffffff', 2.2); box(16, 16, 0, -9, 0, '#0b4fc0', 1);
  const p = new T.PMREMGenerator(r); scena.environment = p.fromScene(s, .03).texture; p.dispose();
}
const solnce = new T.DirectionalLight('#ffffff', 1.1); solnce.position.set(-4, 6, 8); scena.add(solnce);

const R = .265, cil = new T.CylinderGeometry(R, R, 1, 40, 1, true), shar = new T.SphereGeometry(R, 40, 20);
function volna(cvet) {
  const g = new T.Group(), m = new T.MeshPhysicalMaterial({color: cvet, roughness: .28, clearcoat: 1, clearcoatRoughness: .12});
  g.userData = {m, p: G.LOGO.map(([a, b], i) => {
    const o = new T.Group(), c = new T.Mesh(cil, m), v = new T.Mesh(shar, m), n = new T.Mesh(shar, m);
    o.add(c, v, n); o.position.set((27 + i * 102.64 - 386) / 100, (415 - (a + b) / 2) / 100, 0); g.add(o);
    return {o, c, v, n, h: (b - a) / 100, t: 0};
  })};
  scena.add(g); return g;
}
const vysota = (b, h) => { const L = Math.max(.001, h - 2 * R); b.c.scale.y = L; b.v.position.y = L / 2; b.n.position.y = -L / 2; };
const bot = volna('#ffffff'), klient = volna('#FFA51F');
klient.userData.m.emissive.set('#FF9A00'); klient.userData.m.emissiveIntensity = .28;   // синий свет сцены гасит янтарь

// След голоса: каждые 40 мс текущий звук отрывается от значка и уходит в глубину
const RYADOV = 36, SHAG = .8, gSled = new T.CapsuleGeometry(.13, 1, 4, 12);
scena.fog = new T.Fog('#0E63E6', 15, 33);
function sled(g) {
  const m = new T.InstancedMesh(gSled, new T.MeshBasicMaterial({color: '#7FB2FF'}), RYADOV * 8); m.frustumCulled = false; g.add(m);
  return {m, ist: Array.from({length: RYADOV}, () => new Array(8).fill(0)), t: 0};
}
const M = new T.Matrix4();
function vesti(s, dt, urov, sila) {
  s.m.visible = sila > .01; if (!s.m.visible) return;
  s.t += dt;
  while (s.t > .04) { s.t -= .04; s.ist.pop(); s.ist.unshift([...urov]); }
  const f = s.t / .04;
  for (let r = 0; r < RYADOV; r++) for (let i = 0; i < 8; i++) {
    const [a, b] = G.LOGO[i], h = (b - a) / 100 * s.ist[r][i] * .8 * sila * Math.min(1, (r + f) / 2);
    const w = h < .12 ? 0 : sila;   // в тишине следа нет
    M.makeScale(w, w && h / 1.26, w);
    M.setPosition((27 + i * 102.64 - 386) / 100, (415 - (a + b) / 2) / 100, -(r + f) * SHAG - .6);
    s.m.setMatrixAt(r * 8 + i, M);
  }
  s.m.instanceMatrix.needsUpdate = true;
}
const sBot = sled(bot), sKl = sled(klient);
const BELYY = C('#ffffff'), GOLUB = C('#2E86FF');

let W = 0, H = 0;
function razmer() {
  W = innerWidth; H = holst.clientHeight || innerHeight;
  r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.setSize(W, H, false);
  cam.aspect = W / H; cam.updateProjectionMatrix();
}
addEventListener('resize', razmer); razmer();
const mysh = {x: 0, y: 0}, pl = {x: 0, y: 0};
addEventListener('pointermove', e => { mysh.x = e.clientX / W - .5; mysh.y = e.clientY / H - .5; }, {passive: true});

const [nach, kat, zv, sv, tekst] = ['#nachalo', '#katalog', '#zvonok', '#svyaz', '.nachalo__tekst'].map(s => document.querySelector(s));
const shapka = document.querySelector('.shapka');
const zazh = x => Math.min(1, Math.max(0, x)), plav = (a, b, x) => { x = zazh((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;
const D = 16, KV = Math.tan(16 * Math.PI / 180);   // видимая полувысота на расстоянии 1
const ur = [new Array(8).fill(0), new Array(8).fill(0)];
let nachalo = 0, bylo = 0, faza = 0;   // 0 говорит бот, 1 клиент

function kadr(ms) {
  requestAnimationFrame(kadr);
  const t = ms / 1000, uzko = W < 900, dt = Math.min(.08, t - bylo); bylo = t; nachalo ||= t;
  const rk = kat.getBoundingClientRect();
  shapka.style.opacity = '';
  if (rk.top <= 0 && rk.bottom >= H) { belo.style.opacity = 0; return; }   // каталог закрыл всё, рисовать нечего
  pl.x += (mysh.x - pl.x) * .05; pl.y += (mysh.y - pl.y) * .05;
  const vh = D * KV, vw = vh * cam.aspect;
  cam.rotation.set(0, 0, 0);

  if (rk.top > 0) {                                    // первый экран и пролёт
    const rn = nach.getBoundingClientRect(), p = zazh(-rn.top / (rn.height - H));
    const let_ = G.TIHO ? 0 : plav(.12, .92, p), k = let_ * let_;
    scena.background.copy(SINIY); scena.fog.color.copy(SINIY); klient.visible = false; bot.visible = true; bot.userData.m.color.copy(BELYY);
    const s = uzko ? Math.min(vh * .62 / 8.3, vw * 1.5 / 8) : Math.min(vh * 1.3 / 8.3, vw * .78 / 8);
    bot.scale.setScalar(s);
    bot.position.set(uzko ? 0 : vw * .52, uzko ? vh * .5 : 0, 0);
    const tihiy = G.TIHO ? 0 : 1 - plav(0, .5, p);
    bot.rotation.set(pl.y * .25 * tihiy, (-.42 + pl.x * .5 + Math.sin(t * .5) * .06) * tihiy, 0);
    bot.userData.p.forEach((b, i) => {
      // курсор проводит по полоскам, как по струнам
      const px = (bot.position.x + b.o.position.x * s) / vw / 2, blizko = uzko ? 0 : Math.exp(-Math.pow((mysh.x - px) / .035, 2));
      const vyros = t - nachalo > .25 + i * .09;
      const zhiv = G.TIHO ? 1 : vyros ? 1 + .06 * Math.sin(t * 1.7 + i * .9) + .22 * blizko : 0;
      const cel = G.zvuchit ? .16 + 1.1 * G.urovni[i] : zhiv;
      b.t += (cel - b.t) * (G.zvuchit ? .3 : .11); vysota(b, Math.max(2 * R, b.h * b.t));
      b.o.position.z = 0;
    });
    if (!G.TIHO) vesti(sBot, dt, G.urovni, 1 - plav(.1, .5, p));
    sBot.m.material.color.set('#6FA8FF');
    // камера идёт в самую высокую полоску, пока её белый бок не закроет экран
    const c = bot.userData.p[5].o.position, cx = bot.position.x + c.x * s, cy = bot.position.y + c.y * s;
    cam.position.set(mix(0, cx, plav(.0, .6, let_)), mix(0, cy, plav(0, .6, let_)), mix(D, R * s + .1, 1 - Math.pow(1 - let_, 2.2)));
    belo.style.opacity = G.TIHO ? plav(.3, 1, p) : plav(.72, .95, p);
    if (!G.TIHO) shapka.style.opacity = 1 - plav(.25, .4, p) + plav(.93, .99, p);   // над белыми полосками меню не читается
    tekst.style.opacity = 1 - plav(.04, .26, p); tekst.style.visibility = p > .26 ? 'hidden' : '';
  } else {                                             // звонок и финал
    belo.style.opacity = 0; cam.position.set(0, 0, D); klient.visible = true;
    const rs = sv.getBoundingClientRect(), f = plav(H * 1, H * .25, rs.top);
    scena.background.copy(NOCH).lerp(SINIY, f); scena.fog.color.copy(scena.background);
    sBot.m.material.color.set('#2A6FD6'); sKl.m.material.color.set('#B9791F');
    bot.userData.m.color.copy(GOLUB).lerp(BELYY, f);
    const rep = G.replika || {kto: 'k', kadr: null};
    faza += ((rep.kto === 'k' ? 1 : 0) - faza) * .07;
    const s0 = Math.min(vh * .92 / 8.3, vw * .95 / 8), dx = vw * .62;
    [bot, klient].forEach((g, n) => {
      const on = n ? faza : 1 - faza, uh = ur[n], govorit = (rep.kto === 'k' ? 1 : 0) === n && f < .5;
      const s = s0 * mix(.5, 1, on);
      g.position.set((n ? 1 : -1) * (uzko ? 0 : dx) * (1 - on), vh * (uzko ? .26 - .3 * (1 - on) : .22), -3 * (1 - on));
      g.scale.setScalar(s); g.rotation.set(0, (n ? -1 : 1) * (.75 * (1 - on) - .5 * on * (1 - f)) + pl.x * .25, 0);
      if (n) { g.scale.multiplyScalar(1 - f); g.visible = f < .99; }
      else {
        const sf = Math.min(vh * .62 / 8.3, vw * 1.3 / 8);
        g.scale.setScalar(mix(s, sf, f));
        // финальный значок едет вместе со страницей
        const y = vh * (1 - 2 * (rs.top + H * .29) / H);
        g.position.set(mix(g.position.x, 0, f), mix(g.position.y, y, f), mix(g.position.z, 0, f));
      }
      g.userData.p.forEach((b, i) => {
        const c = govorit && rep.kadr ? rep.kadr[i] : 0; uh[i] += (c - uh[i]) * (c > uh[i] ? .5 : .16);
        const rech = Math.max(2 * R, b.h * (.1 + 1.1 * uh[i])), pokoy = b.h * (G.TIHO ? 1 : 1 + .05 * Math.sin(t * 1.7 + i * .9));
        vysota(b, mix(rech, pokoy, n ? 0 : f));
      });
      if (!G.TIHO) vesti(n ? sKl : sBot, dt, uh, on * (1 - f));
    });
  }
  r.render(scena, cam);
}
// прогрев: иначе видеокарта готовит вторую волну в момент, когда до неё долистали, и страница дёргается
cam.position.z = D; r.render(scena, cam);
requestAnimationFrame(kadr);
})();
