// 3D 舞台：分批蓋島、點選、畫面迴圈。鏡頭位置由 shots.js 決定，繪製量由 lod.js 控制。
import * as THREE from 'three';
import { C, GROUP } from '../world/palette.js';
import * as Materials from '../world/materials.js';
import * as Island from '../world/island.js';
import { buildSky } from '../world/sky.js';
import { buildLight } from '../world/light.js';
import { View } from '../world/view.js';
import { plant } from '../models/nature.js';
import { school as buildSchool, isHero } from '../models/schools.js';
import * as Marks from '../models/landmarks.js';
import { makeGuide } from '../models/guide.js';
import { Labels } from '../ui/labels.js';
import { Eye, Pool, Campus, Props, Shade, mergeStatic } from './lod.js';
import { Pace, work, weak } from './pace.js';
import { Shots } from './shots.js';
import { FOV, shore, sign } from './frame.js';
import { CONTINENT } from '../world/theme.js';
import { Spot } from './spot.js';
import { Party } from './party.js';
import { shadeScene } from '../world/shade.js';

const { H, plateGeometry } = Island, { toy, sea, uTime } = Materials;
const GUIDE = 0.64; // 導覽員大小
const ORDER = ['europe', 'asia', 'america'];

export function makeStage({ canvas, regions, schools, byId, state, go, setCont, ui, SHOT, still, lite, opening, onReady }) {
  const keys = Object.keys(regions), tall = () => ui.tall, smooth = !SHOT && !still;
  const small = Math.min(innerWidth, innerHeight) < 620;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT });
  const pace = new Pace(renderer, Math.min(devicePixelRatio, small ? 1.75 : 2)), scene = new THREE.Scene();
  pace.on = !SHOT;
  pace.onSlow = () => lite !== false && slim();
  let draw = () => renderer.render(scene, cam);
  // 柔焦光暈預設關，網址加 ?glow 才載入，供比較用
  if (new URLSearchParams(location.search).has('glow')) import('../world/glow.js').then(m => (draw = m.makeGlow(renderer)));
  const light = buildLight(scene, renderer, small), cam = new THREE.PerspectiveCamera(FOV.wide, 1, 1, 2000), view = new View(cam, canvas), eye = new Eye();
  const seaMat = sea(), water = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), seaMat);
  water.position.y = -0.05;
  scene.add(water);
  const sky = buildSky(scene);
  const shade = new Shade(scene), pool = new Pool(scene, shade), campus = new Campus(scene, toy, shade), props = new Props();
  const plateGeo = plateGeometry(), plateFar = farPlate(plateGeo), islands = {}, decos = {}, edge = {}, marks = [];
  const spots = schools.map(s => ({ id: s.id, r: s.r, x: regions[s.r].pos[0] + s.x, z: regions[s.r].pos[1] + s.z }));
  const blockers = () => marks.filter(m => m.r > 1.2).map(m => ({ x: m.x, z: m.z, w: m.r * 0.8, h: m.top }));
  const shots = new Shots({ view, regions, spots, campus, blockers, tall });
  let shadow = 3, dirty = true, clock = 0, beat = 0, loading = !SHOT, hover = null, touched = performance.now();

  // ───────── 蓋島。每個 yield 都是可以喘口氣的地方
  function* build(k) {
    const R = regions[k], land = (islands[k] = Island.islandSteps ? yield* Island.islandSteps(R) : Island.buildIsland(R));
    yield;
    mergeStatic(land);
    yield;
    for (const m of land.children) if (m.isMesh && !m.isInstancedMesh && props.land(m, 0.8)) yield;
    if (smooth) {
      land.userData.rise = 0;
      land.position.y = -5;
    }
    scene.add(land);
    dirty = true;
    yield;
    const deco = (decos[k] = new THREE.Group());
    deco.position.set(R.pos[0], 0, R.pos[1]);
    deco.userData.region = R;
    plant(R, deco, 1);
    yield;
    if (Marks.decorateSteps) yield* guarded(Marks.decorateSteps(R, deco));
    else safely(() => Marks.decorate(R, deco));
    yield;
    scene.add(deco);
    findMarks(R, deco);
    yield* harvest(deco);
    yield;
    const own = schools.filter(s => s.r === k);
    if (own.length) yield* town(k, own, deco.position);
    ui.built.add(k);
    dirty = true;
    shadow = 3;
  }
  function* town(k, own, origin) {
    const plates = new THREE.InstancedMesh(plateGeo, toy, own.length);
    plates.position.copy(origin);
    own.forEach((s, i) => {
      plates.setMatrixAt(i, new THREE.Matrix4().makeTranslation(s.x, H, s.z));
      plates.setColorAt(i, new THREE.Color(GROUP[s.p[0].g] || C.pink));
    });
    pool.take(plates, plateFar);
    for (const [i, s] of own.entries()) {
      const { x, z } = shots.spot[s.id];
      safely(() => campus.add(k, s.id, buildSchool(s, i), x, H + 0.3, z));
      yield;
    }
    campus.seal(k, clock);
  }
  /** 收走植物與小物。group.userData.lod＝[近, 遠] 時，遠的那組拿來當遠景幾何 */
  function* harvest(group) {
    const [near, away] = group.userData.lod || [], far = [];
    away?.traverse(o => o.isInstancedMesh && far.push(o.geometry));
    away?.removeFromParent();
    if (near) near.visible = true;
    group.updateMatrixWorld(true);
    const all = [];
    group.traverse(o => o.isMesh && all.push(o));
    let i = 0;
    for (const o of all) {
      if (!o.isInstancedMesh) {
        if (props.take(o)) yield;
      } else if (!o.userData.live) pool.take(o, far[i++]);
    }
  }
  /** 地標：記住位置、名稱，以及由哪些物件組成（底座加會動的零件） */
  function findMarks(R, group) {
    for (const m of R.marks || []) {
      const objs = group.children.filter(o => Math.hypot(o.position.x - m.x, o.position.z - m.z) < 0.01);
      const box = new THREE.Box3();
      for (const o of objs) box.expandByObject(o);
      const top = box.isEmpty() ? 4 : box.max.y - H, back = box.isEmpty() ? R.pos[1] + m.z : box.min.z;
      marks.push({ key: `${R.k}/${m.t}`, t: m.t, name: m.zh || m.name || '', region: R.k, x: R.pos[0] + m.x, z: R.pos[1] + m.z, r: m.r, top, back, objs });
    }
    labels.marks(marks);
    delete edge[R.k];
  }

  // ───────── 導覽員與選取光圈
  const guide = makeGuide(), spot = new Spot(scene), party = new Party(scene);
  if (!SHOT) party.load().then(() => built && state.school && focus(state, !smooth)); // 直接連到學校網址時，造型檔晚到就補上
  const plaza = regions.home.marks?.find(m => m.t === 'siwei') || { x: 0, z: -3, r: 6 };
  const hop = { from: new THREE.Vector3(), to: new THREE.Vector3(regions.home.pos[0] + plaza.x + 2, H, regions.home.pos[1] + plaza.z + plaza.r + 1.6), t: 1 };
  guide.scale.setScalar(GUIDE);
  guide.position.copy(hop.to);
  scene.add(guide);
  let side = 1;
  function hopTo(x, z, instant, y = 0) {
    hop.from.copy(guide.position);
    hop.to.set(x, H + y, z);
    hop.t = instant ? 1 : 0;
  }
  function moveGuide(dt, t) {
    if (hop.t < 1) {
      hop.t = Math.min(1, hop.t + dt / 1.1);
      const e = hop.t * hop.t * (3 - 2 * hop.t);
      guide.position.lerpVectors(hop.from, hop.to, e);
      guide.position.y += Math.sin(e * Math.PI) * Math.min(9, hop.from.distanceTo(hop.to) * 0.3);
      guide.rotation.z = Math.sin(e * 20) * 0.1;
      shadow = Math.max(shadow, 1);
    } else {
      const air = hop.to.y > H; // 飛在半空中：晃得大一點，身體微微前傾
      guide.position.set(hop.to.x, hop.to.y + Math.abs(Math.sin(t * 2.6)) * (air ? 0.24 : 0.12), hop.to.z);
      guide.rotation.z = air ? Math.sin(t * 2.6) * 0.06 : 0;
    }
    guide.rotation.y = view.yaw - 0.3 * side;
    guide.scale.x = GUIDE * side; // 站左邊時鏡射，臉朝建築、尾巴朝外
  }

  // ───────── 換畫面
  const labels = (ui.map = new Labels(document.getElementById('labels'), { regions, schools, isHero, sign }));
  function home(instant) {
    view.pad = ui.pad();
    view.home = shots.world(state.cont, { ...view.pad, r: 0 }).d;
    view.fly(shots.world(state.cont), 1300, instant);
  }
  function focus(prev, instant) {
    view.pad = ui.pad();
    view.top = ui.bar();
    view.home = shots.world(state.cont, { ...view.pad, r: 0 }).d;
    const id = state.school, g = id ? shots.school(id) : state.region ? shots.isle(state.region) : shots.world(state.cont);
    const hidden = id ? shots.hide(id, g, labels.size(id)) : [], plants = id ? pool.around(shots.spot[id].x, shots.spot[id].z, 40) : [], perch = id && shots.perch(id, g, hidden, plants);
    campus.hidden = new Set(id ? [...hidden, ...shots.veil(id, g, perch)] : []);
    eye.bare = [...campus.hidden].map(h => shots.spot[h]);
    masked = new Set(id ? ui.neighbours().filter(o => shots.screened(shots.spot[o], shots.spot[id], g, plants) > 0.4) : []);
    pointed = null;
    setHover(null); // 清單上最後指到的那一所不要跟著進到下一個畫面
    spot.hide();
    for (const m of marks) for (const o of m.objs) o.visible = !(id && blocks(m, id, g));
    huds = ui.huds();
    const room = id && { hidden: campus.hidden, guide: perch, tag: labels.size(id), marks: marks.filter(m => m.objs[0]?.visible), named: labels.widths(ui.neighbours()), plants, huds };
    deck = id ? party.arrange(state.region, { ...shots.room(id, g, room), small: tall() || slimmed }) : [];
    eye.block = id ? shots.clear(id, g, perch, deck) : null;
    party.set(deck, instant ? null : clock);
    stain(instant);
    if (id) {
      const s = shots.spot[id];
      side = perch.side;
      hopTo(perch.x, perch.z, instant, perch.y);
      spot.show(s.x, H, s.z);
    }
    view.fly(g, id ? (prev.region === state.region ? 1150 : 2100) : 1700, instant);
    if (id && !instant) view.on.arrive = () => greet(id);
    else view.on.arrive = null;
    dirty = true;
  }
  /** 直式的看板拉高或收低之後，把鏡頭重新擺到露出來的地方。使用者自己移動過地圖就不打擾 */
  function refit() {
    if (view.touched && !state.school) return;
    view.pad = ui.pad();
    if (!view.goal) view.on.arrive = null;
    view.fly(state.school ? shots.school(state.school) : state.region ? shots.isle(state.region) : shots.world(state.cont), 480, still);
    dirty = true;
  }
  /** 清單上指到的學校：地圖上那一棟亮起來、名牌一定出現。id 給 null 就收起 */
  let deck = [], huds = []; // 這所學校的迎賓佈置；按鈕和標誌佔的範圍
  /** 地面的接觸陰影：收起來的鄰居擦掉，佈置出現時才印上 */
  const stain = shown => shadeScene(shown ? deck.map(p => ({ x: p.x, z: p.z, r: p.set.r })) : [], eye.bare);
  let partying = false, built = false; // built＝第一座島好了
  let pointed = null, masked = new Set(); // masked＝被樹擋住、不掛名牌的鄰居
  function point(id) {
    if (state.school || id === pointed) return;
    pointed = id;
    setHover(id);
    if (!id) return spot.hide();
    const s = shots.spot[id];
    spot.show(s.x, H, s.z, Math.min(3.4, Math.max(1.25, view.d / 90)));
    spot.pop();
  }
  /** 鏡頭到了：校舍彈一下，燈圈亮起來 */
  function greet(id) {
    if (still || state.school !== id) return;
    campus.bounce(id, clock);
    spot.pop();
  }
  /** 直式的全景一次只看一洲，別洲的島先收起來，免得邊緣露出半座島 */
  let crew = null;
  function gather() {
    const next = tall() && !state.region && !state.school && !view.goal ? CONTINENT[state.cont] : null;
    if (next === crew) return;
    crew = next;
    dirty = true;
  }
  /** 每座島在畫面上最近的地方有多遠。不在畫面裡、或遠到化在霧裡的島整座不畫（用包圍球判斷會誤留很多） */
  function survey() {
    const near = {}, wide = 1.12, haze = scene.fog.far * 0.86;
    for (const [k, g] of Object.entries(islands)) {
      const pts = (edge[k] ||= [...shore(regions[k], H), ...spots.filter(s => s.r === k).map(s => [s.x, H, s.z]), ...marks.filter(m => m.region === k).map(m => [m.x, H + m.top, m.z])]);
      let least = Infinity;
      for (const [x, y, z] of pts) {
        P.set(x, y, z).project(cam);
        if (Math.abs(P.x) < wide && Math.abs(P.y) < wide && P.z < 1) least = Math.min(least, cam.position.distanceTo(P.set(x, y, z)));
      }
      const { pos, box } = regions[k], x = view.t.x - pos[0], z = view.t.z - pos[1];
      if (k === state.region || (x > box[0] && x < box[2] && z > box[1] && z < box[3])) least = Math.min(least, view.d);
      near[k] = least;
      const show = least < haze && (!crew || crew.includes(k));
      g.visible = show;
      if (decos[k]) decos[k].visible = show;
    }
    eye.off = Object.values(regions).filter(r => !islands[r.k]?.visible);
    return near;
  }
  /** 地標擋在主角前面、或貼在鏡頭前時也先收起來 */
  function blocks(m, id, g) {
    const p = shots.project(shots.spot[id], g, m.x, 0, m.z);
    if (p.front > 1 && p.depth - m.r * 0.6 < g.d * 0.72) return true;
    const half = ((innerWidth - g.pad.l - g.pad.r) / 2) * shots.unit(g), edge = Math.abs(p.u);
    if (p.k > 0.7 && edge - m.r * p.k < half && edge + m.r * p.k * 0.4 > half) return true; // 被畫面邊緣切掉一半的大地標
    return p.front > 1 && Math.abs(p.u) < 2 + m.r * 0.7 * p.k && p.v + m.top * p.k > -1 && p.front < g.d;
  }

  // ───────── 點選
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), hit = new THREE.Vector3();
  const ball = new THREE.Sphere(new THREE.Vector3(), 2.5), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -H);
  /** 游標下最近的球（學校或地標） */
  function nearest(list, radius, height, slack) {
    let best = null, least = 1e9;
    for (const o of list) {
      ball.radius = Math.max(radius(o), view.unit * slack);
      ball.center.set(o.x, H + height(o), o.z);
      if (!ray.ray.intersectSphere(ball, hit)) continue;
      const d = ray.ray.distanceSqToPoint(ball.center) * 3 + hit.distanceTo(cam.position) * 0.05;
      if (d < least) [best, least] = [o, d];
    }
    return best;
  }
  function pick(e) {
    const tag = labels.at(e.clientX, e.clientY);
    if (tag) return tag;
    mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(mouse, cam);
    if (view.d < view.home * 0.7) {
      const s = nearest(spots.filter(o => !campus.hidden.has(o.id)), () => 2.4, () => 1.7, e.pointerType === 'touch' ? 20 : 12);
      if (s) return { id: s.id };
      const m = nearest(marks.filter(o => o.name && o.objs[0]?.visible), o => o.r * 0.8, o => o.top * 0.45, 8);
      if (m) return { mark: m.key };
    }
    if (!ray.ray.intersectPlane(plane, hit)) return {};
    for (const { k, pos, box: b } of Object.values(regions)) {
      const x = hit.x - pos[0], z = hit.z - pos[1];
      if (x > b[0] - 5 && x < b[2] + 5 && z > b[1] - 5 && z < b[3] + 5) return { region: k };
    }
    return {};
  }
  const setHover = h => {
    if (h !== hover) [hover, dirty] = [h, true];
  };
  canvas.addEventListener('click', e => {
    if (view.moved > 6) return;
    const p = pick(e);
    if (p.id) go(byId[p.id].r, p.id);
    else if (p.mark) setHover(p.mark);
    else if (p.region && p.region !== state.region) go(p.region);
    else if (state.school) go(state.region);
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const p = pick(e);
    const isle = !p.id && p.region && p.region !== state.region ? p.region : null;
    setHover(p.id || p.mark || pointed);
    labels.glow(isle);
    canvas.style.cursor = p.id || isle ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerleave', () => (setHover(pointed), labels.glow(null)));
  // 直式畫面在全景時，左右滑換洲
  view.on.release = (dx, dy, ms) => {
    if (!tall() || state.region || Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.2 || view.d < view.home * 0.8) return;
    const next = ORDER[ORDER.indexOf(state.cont) - Math.sign(dx)];
    ms < 900 && next ? setCont(next) : home(false);
  };
  for (const type of ['pointerdown', 'keydown', 'wheel'])
    addEventListener(type, () => {
      touched = performance.now();
      view.hurry();
    }, { passive: true });

  /** 精簡模式：裝置太慢時少畫一點。遠近門檻往外推、解析度上限降到 1、鏡頭移動時不重算影子 */
  let slimmed = false;
  function slim() {
    if (slimmed) return;
    slimmed = true;
    eye.thrift = 1.7;
    pace.limit(1);
    if (Materials.uLite) Materials.uLite.value = 1;
    document.body.classList.add('lite');
    dirty = true;
  }

  // ───────── 視窗大小
  let W = innerWidth, Hh = innerHeight;
  function size() {
    view.fov = cam.fov = tall() ? FOV.tall : FOV.wide;
    view.max = tall() ? 1050 : 800;
    cam.aspect = innerWidth / innerHeight;
    renderer.setSize(innerWidth, innerHeight, false);
    dirty = true;
  }
  addEventListener('resize', () => {
    const big = innerWidth !== W || Math.abs(innerHeight - Hh) > 130; // 手機網址列收合時不要打斷使用者
    pace.fit();
    ui.resize();
    size();
    if (big || !view.touched) {
      [W, Hh] = [innerWidth, innerHeight];
      shots.angles = {}; // 版面變了，重新挑角度
      focus(state, true);
    }
    if (ui.built.size) frame(performance.now(), true); // 改尺寸會清空畫布，馬上補畫，不然會閃一下空白
  });

  // ───────── 畫一幀
  const P = new THREE.Vector3(), seen = { t: new THREE.Vector3(1e9, 0, 0), d: 0, pitch: 0, yaw: 0 };
  /** 世界座標 → 螢幕座標 */
  const project = (x, y, z) => {
    P.set(x, y, z).project(cam);
    return [((P.x + 1) / 2) * innerWidth, ((1 - P.y) / 2) * innerHeight, P.z];
  };
  function hasMoved() {
    const far = seen.t.distanceTo(view.t) > view.d * 0.004 || Math.abs(seen.d - view.d) > view.d * 0.004;
    return far || Math.abs(seen.pitch - view.pitch) > 0.003 || Math.abs(seen.yaw - view.yaw) > 0.003;
  }
  /** 鏡頭動了：重新決定每樣東西用哪一級 */
  function regrade(focused) {
    seen.t.copy(view.t);
    Object.assign(seen, { d: view.d, pitch: view.pitch, yaw: view.yaw });
    eye.set(cam, innerHeight);
    const near = survey();
    shade.begin();
    dirty = pool.update(eye, clock, smooth);
    campus.update(eye, focused, state.school ? null : state.region);
    shade.end();
    props.update(eye, near, state.region);
    shadow = Math.max(shadow, 1);
    ui.moved = true;
  }
  function riseIslands(dt) {
    for (const g of Object.values(islands)) {
      if (!(g.userData.rise < 1)) continue;
      const a = (g.userData.rise = Math.min(1, g.userData.rise + dt / 0.8));
      g.position.y = -5 * (1 - a) ** 3;
      shadow = Math.max(shadow, 1);
      if (a === 1) dirty = true;
    }
  }
  let last = performance.now();
  function frame(now, force, busy) {
    const real = (now - last) / 1000, dt = Math.min(0.05, real);
    last = now;
    clock += dt;
    if (!still) uTime.value += dt;
    const t = uTime.value, focused = [state.school, hover];
    view.update(Math.min(0.3, real)); // 運鏡照實際時間走，慢的裝置才不會拖很久
    riseIslands(Math.min(0.3, real));
    gather();
    const moved = hasMoved();
    if (moved || dirty || force) regrade(focused);
    if (campus.animate(dt, clock, focused, smooth)) shadow = Math.max(shadow, 1);
    if (party.next && !view.goal) (party.enter(clock), stain(true)); // 鏡頭到了，或使用者中途自己拖動
    if ((partying = party.tick(clock))) shadow = Math.max(shadow, 1);
    moveGuide(dt, t);
    Marks.tick(t, dt);
    spot.tick(t, dt, still);
    // 鏡頭動的時候，影子每三幀算一次就夠
    if (shadow > 0 && (!moved || SHOT || (!slimmed && ++beat % 3 === 0))) {
      light.shadow(view);
      shadow--;
    }
    seaMat.uniforms?.uEye?.value.copy(cam.position);
    if (seaMat.uniforms?.uFar) seaMat.uniforms.uFar.value = view.d * 3 + 200;
    const { far } = scene.fog;
    light.tick(t, view);
    if (Math.abs(scene.fog.far - far) > far * 0.03) dirty = true; // 霧的範圍變了，下一幀重新決定哪些島要畫
    sky.tick(t, view);
    if (ui.moved || hover !== labels.hover) {
      const { built, zoom } = ui;
      labels.update({
        view, state, hover, project, built, zoom, isles: tall() && CONTINENT[state.cont], pad: view.now, tall: id => campus.byId[id]?.top,
        hidden: campus.hidden, decks: deck, huds, guide: guide.position, near: ui.neighbours().filter(o => !masked.has(o)),
      });
    }
    ui.moved = false;
    draw(scene, cam, busy);
  }
  function loop(now) {
    if (document.hidden) return;
    requestAnimationFrame(loop);
    const busy = view.busy || dirty || hop.t < 1 || shadow > 1 || partying || campus.busy([state.school, hover]);
    if (!pace.draw(now, busy, now - touched, still && !ui.moved, loading)) return;
    if (pace.changed) renderer.setSize(innerWidth, innerHeight, false);
    pace.changed = false;
    frame(now, false, busy);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    last = performance.now();
    requestAnimationFrame(loop);
  });

  // ───────── 開場：先蓋眼前的，其餘分段蓋
  size();
  if (lite || (lite === null && !SHOT && weak(renderer))) slim();
  /** 還沒蓋的島裡，下一座該蓋哪一座：正在看的 → 直式畫面這一洲的 → 其餘照順序 */
  const waiting = new Set(keys);
  function upNext() {
    const k = [state.region, 'home', ...(tall() ? CONTINENT[state.cont] : [])].find(k => waiting.has(k)) || [...waiting][0];
    waiting.delete(k);
    return k;
  }
  if (SHOT) {
    while (waiting.size) for (const _ of build(upNext())) void _;
    focus(state, true);
    window.__frame = () => {
      shadow = 2;
      frame(performance.now(), true);
      frame(performance.now(), true);
    };
    window.__frame();
    arrive();
    party.load().then(() => (focus(state, true), (window.__ready = true)));
  } else work(build(upNext()), warm); // 第一座島也分段蓋
  /** 著色器先在背景編好再開始畫，瀏覽器不支援就直接開始 */
  function warm() {
    if (renderer.extensions.has('KHR_parallel_shader_compile')) renderer.compileAsync(scene, cam).then(start, start);
    else start();
  }
  function start() {
    focus(state, true);
    if (opening && !state.region && !state.list) pullBack();
    frame(performance.now(), true);
    requestAnimationFrame(loop);
    work(rest(), done);
    arrive();
  }
  /** 第一座島畫好了：3D 淡入，輪廓圖淡出 */
  function arrive() {
    built = true;
    ui.ready();
    onReady();
  }
  function* rest() {
    const all = waiting.size;
    while (waiting.size) {
      yield* build(upNext());
      ui.progress(all - waiting.size, all);
    }
  }
  function done() {
    loading = false;
    ui.progress(1, 1);
    shots.angles = {};
    dirty = true;
    window.__ready = true;
  }
  /** 第一次進站：從母島拉遠到全景，一碰就快轉 */
  function pullBack() {
    view.fly(shots.near('home'), 0, true);
    view.fly(shots.world(state.cont), 3000);
  }
  /** 量一幀的繪製量。three 的計數在算完陰影後會歸零，所以要關掉自動歸零才量得到總數 */
  function stats() {
    const { info } = renderer, read = needShadow => {
      info.reset();
      renderer.shadowMap.needsUpdate = needShadow;
      draw(scene, cam);
      return [info.render.calls, info.render.triangles];
    };
    info.autoReset = false;
    const [calls, triangles] = read(false), [allCalls, allTriangles] = read(true);
    info.autoReset = true;
    return { 平常: { 次: calls, 面: triangles }, 重畫陰影: { 次: allCalls, 面: allTriangles } };
  }
  if (SHOT || location.search.includes('debug')) {
    window.__app = { stats, go, view, state, scene, renderer, cam, pool, campus, props, pace, ui, shots, shade, labels, marks, islands, edge, guide, hop, party,
      coast: k => shore(regions[k], H).length };
  }
  return { go: focus, home, point, refit };
}

/** 單一模型出錯時記下來、跳過去，不要讓整個 3D 舞台跟著停掉 */
function* guarded(steps) {
  try {
    yield* steps;
  } catch (e) {
    console.error(e);
  }
}
function safely(fn) {
  try {
    fn();
  } catch (e) {
    console.error(e);
  }
}

/** 遠景的圓盤：八邊形外圈加盤面。顏色沿用完整版外緣與中心的值（美術端用大於 1 的數字夾帶記號） */
function farPlate(geo) {
  const { color: K, position: P } = geo.attributes, pos = [], col = [], nor = [], far = i => Math.hypot(P.getX(i), P.getZ(i));
  let inner = 0, outer = 0;
  for (let i = 0; i < P.count; i++) {
    if (far(i) < far(inner)) inner = i;
    if (far(i) > far(outer)) outer = i;
  }
  const tint = i => [K.getX(i), K.getY(i), K.getZ(i)];
  const vertex = (a, r, h, color) => {
    pos.push(Math.cos(a) * r, h, Math.sin(a) * r);
    nor.push(0, 1, 0);
    col.push(...color);
  };
  for (const [r, h, color] of [[2.12, 0.15, tint(outer)], [1.8, 0.2, tint(inner)]])
    for (let i = 0; i < 8; i++)
      for (const [a, d] of [[i, r], [0, 0], [i + 1, r]]) vertex((a / 8) * Math.PI * 2, d, h, color);
  const g = new THREE.BufferGeometry();
  for (const [name, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
  return g;
}
