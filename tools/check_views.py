#!/usr/bin/env python3
"""193 所校景逐一檢查：主角有沒有被擋住、鏡頭前有沒有東西貼著、藍鵲自己看不看得到、站的地方對不對、有沒有蓋到建築，迎賓佈置有沒有擋到人或放錯地方，名牌有沒有壓到別棟或切到字。

    python3 tools/check_views.py                  # 桌機 1440x810
    python3 tools/check_views.py 390x844          # 手機
    python3 tools/check_views.py 1440x810 japan-11 med-5

沒有顯示卡的機器，一種尺寸約 4 到 9 分鐘。
"""
import json
import sys
from collections import Counter

from localsite import site, watch

LIMIT = {'可見': 90, '前景': 15, '藍鵲': 2, '鵲露出': 75, '轉角': 31}
# 可見、鵲露出：主角和藍鵲至少看得到幾 %；前景、藍鵲：鏡頭前的東西佔畫面、藍鵲蓋到主角，最多幾 %；轉角：鏡頭最多轉幾度
SETUP = """
async () => {
  const { REGIONS } = await import('/js/data/geo.js'), T = await import('three'), { renderer: R, scene, cam, campus } = __app;
  const W = 160, H = Math.round((W * innerHeight) / innerWidth), rt = new T.WebGLRenderTarget(W, H), px = new Uint8Array(W * H * 4);
  // 把每個像素畫成「離鏡頭多遠」和「高不高」。高過第一層高地的草皮才算擋路，前景只是一片草地沒關係
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { d0: { value: 20 }, h0: { value: Object.values(campus.byId)[0].y + 2.1 } },
    vertexShader: `varying float d,h;void main(){vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      h=(modelMatrix*p).y;p=modelViewMatrix*p;d=-p.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float d0,h0;varying float d,h;
      void main(){float v=clamp(d/d0/4.,0.,1.)*255.;gl_FragColor=vec4(floor(v)/255.,fract(v),h>h0?1.:0.,1.);}`,
  });
  const read = () => {
    R.setRenderTarget(rt);
    R.setClearColor('#fff', 1);
    R.clear();
    R.render(scene, cam);
    R.readRenderTargetPixels(rt, 0, 0, W, H, px);
    R.setRenderTarget(null);
    return Array.from({ length: W * H }, (_, i) => [((px[i * 4] + px[i * 4 + 1] / 255) / 255) * 4, px[i * 4 + 2] > 99]);
  };
  const only = keep => {
    const off = scene.children.filter(o => o.visible && !o.isLight && !keep.includes(o));
    off.forEach(o => (o.visible = false));
    const out = read();
    off.forEach(o => (o.visible = true));
    return out;
  };
  const cut = (a, b, m = 4) => a[0] < b[2] - m && a[2] > b[0] + m && a[1] < b[3] - m && a[3] > b[1] + m; // 擦邊 4 像素以內不算
  // 站位：用地圖資料另外算一次，不靠網站自己的判斷
  const within = (r, x, z) => {
    let hit = false;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
      if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) hit = !hit;
    return hit;
  };
  const on = (shapes, x, z) => shapes.some(([a, ...holes]) => within(a, x, z) && !holes.some(h => within(h, x, z)));
  const stance = (it, at) => {
    const R = REGIONS.find(r => r.k === it.isle), out = [], sx = it.x - R.pos[0], sz = it.z - R.pos[1], x = at.x - R.pos[0], z = at.z - R.pos[1];
    if (__app.hop.to.y > 3.5) return ['飛著'];
    const dry = (a, b) => R.lands.some(l => on(l.shapes, a, b)), reach = Math.hypot(x - sx, z - sz);
    if (!dry(x, z) || on(R.tier1, x, z)) out.push('踩空或卡進高地');
    const wet = d => !dry(sx + ((x - sx) * d) / reach, sz + ((z - sz) * d) / reach); // 兩國圖形之間有很細的縫，連續兩點都沒地才算水
    for (let d = 2.6; d < reach; d += 0.2) if (wet(d) && wet(d + 0.25)) { out.push('隔著水'); break; }
    if (R.stairs.some(([a, b, t]) => [0, 1.2, 2.4].some(d => Math.hypot(a + Math.sin(t) * d - x, b + Math.cos(t) * d - z) < 1.7))) out.push('卡在樓梯');
    for (const t of R.trail)
      for (let i = 3; i < t.length; i += 3) {
        if (!t[i + 2] && !t[i - 1]) continue;
        const dx = t[i] - t[i - 3], dz = t[i + 1] - t[i - 2], f = Math.max(0, Math.min(1, ((x - t[i - 3]) * dx + (z - t[i - 2]) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - t[i - 3] - dx * f, z - t[i - 2] - dz * f) < 1.5) out.push('卡在橋上');
      }
    return [...new Set(out)];
  };
  // 佈置：不可以懸空、壓到別的圓盤或步道
  const placed = (it, deck) => {
    const R = REGIONS.find(r => r.k === it.isle), [px, pz] = R.pos, land = (x, z) => R.lands.some(l => on(l.shapes, x - px, z - pz)), out = [];
    // 兩國圖形之間有很細的縫，四周 0.3 內有地就不算懸空
    const dry = (x, z) => land(x, z) || [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([a, b]) => land(x + a, z + b));
    for (const { mesh: { position: p }, r } of deck) {
      if ([0, 1, 2, 3, 4, 5].some(a => !dry(p.x + Math.cos(a * 1.047) * r, p.z + Math.sin(a * 1.047) * r))) out.push('懸空');
      if (campus.items.some(o => !campus.hidden.has(o.id) && Math.hypot(o.x - p.x, o.z - p.z) < r + 2.2)) out.push('壓到圓盤');
      for (const t of R.trail) for (let i = 0; i < t.length; i += 3) if (Math.hypot(t[i] + px - p.x, t[i + 1] + pz - p.z) < r + 0.3) out.push('壓到步道');
    }
    return [...new Set(out)];
  };
  // 佈置在畫面上：至少看得到六成，不切邊、不互疊，不蓋鄰校大門、階梯、名牌，不被按鈕蓋住，不貼著藍鵲的頭
  const neat = (id, it, masks, all, bird, P, low, right) => {
    const { labels, view } = __app, out = [], R = REGIONS.find(r => r.k === it.isle), c = Math.cos(view.yaw), n = Math.sin(view.yaw);
    const cell = ([a, b, d, e]) => [(a / innerWidth) * W, H - (e / innerHeight) * H, (d / innerWidth) * W, H - (b / innerHeight) * H];
    const far = (x, y, z) => -new T.Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse).z / mat.uniforms.d0.value;
    const within = (m, [l, b, r, t], d = 9) => {
      let k = 0;
      for (let y = Math.max(0, Math.ceil(b)); y < Math.min(H, t); y++) for (let x = Math.max(0, Math.ceil(l)); x < Math.min(W, r); x++) k += m[y * W + x][0] < Math.min(3.9, d);
      return k / Math.max(1, (r - l) * (t - b));
    };
    const huds = ['#brand', '#acts', '#pick'].map(q => document.querySelector(q).getBoundingClientRect()).filter(b => b.width).map(b => cell([b.left, b.top, b.right, b.bottom]));
    const doors = campus.items.filter(o => o.id !== id && !campus.hidden.has(o.id) && Math.hypot(o.x - it.x, o.z - it.z) < 40).map(o => {
      const [x, y] = P(o.x + n * 2, o.y, o.z + c * 2), [, t] = P(o.x + n * 2, o.y + 1, o.z + c * 2), u = y - t;
      return [cell([x - u, y - 2.2 * u, x + u, y]), far(o.x, o.y, o.z)];
    });
    const steps = R.stairs.map(([a, b, t]) => [0, 1.2, 2.4].map((d, i) => {
      const at = [R.pos[0] + a + Math.sin(t) * d, it.y + 1 - i / 2, R.pos[1] + b + Math.cos(t) * d], [x, y] = P(...at);
      return [Math.round((x / innerWidth) * W), Math.round(H - (y / innerHeight) * H), far(...at)];
    }));
    const pts = bird.flatMap(([d], i) => (d < 3.9 ? [[i % W, Math.floor(i / W)]] : [])), [l, b, r, t] = [0, 1].flatMap(f => [0, 1].map(k => Math[f ? 'max' : 'min'](...pts.map(p => p[k]))));
    const head = [l - (r - l) * 0.15, (b + t) / 2, r + (r - l) * 0.15, t + (t - b) * 0.12], count = masks.map(m => m.filter(([d]) => d < 3.9).length);
    masks.forEach((m, i) => {
      const seen = m.filter(([d], j) => d < 3.9 && all[j][0] > d - 0.03).length, on = (x, y) => m[y * W + x][0] < 3.9;
      if (seen < count[i] * 0.6) out.push(`被遮到剩 ${Math.round((seen / Math.max(1, count[i])) * 100)}%`);
      for (let y = 0; y < H; y++) if (on(0, y) || on(Math.min(W - 1, Math.floor(right)), y)) { out.push('切邊'); break; }
      for (let x = 0; x < W; x++) if (on(x, innerHeight > innerWidth ? Math.floor(low) : 0)) { out.push('切邊'); break; }
      for (let j = 0; j < i; j++) if (m.filter(([d], k) => d < 3.9 && masks[j][k][0] < 3.9).length > Math.min(count[i], count[j]) * 0.1) out.push('佈置互疊');
      if (huds.some(q => within(m, q) > 0.01)) out.push('被按鈕蓋住');
      if (doors.some(([q, d]) => within(m, q, d) > 0.15)) out.push('擋到鄰校大門');
      if (labels.tags.some(q => q.box && within(m, cell(q.box)) > 0.1)) out.push('和名牌重疊');
      if (steps.some(s => s.filter(([x, y, d]) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x][0] < Math.min(3.9, d)).length > 1)) out.push('擋到階梯');
      if (within(m, head) > 0.03) out.push('貼著藍鵲的頭');
    });
    return [...new Set(out)];
  };
  window.__look = id => {
    const { view, labels, guide } = __app, it = campus.byId[id];
    __app.go(it.isle, id, true);
    __frame();
    mat.uniforms.d0.value = cam.position.distanceTo(new T.Vector3(it.x, it.y + 1.5, it.z));
    const glass = [], { background } = scene, shadows = R.shadowMap.enabled;
    scene.traverse(o => {
      if (o.isMesh && o.visible && (o.material.transparent || o.material.isShaderMaterial || o.material.colorWrite === false)) glass.push(o);
    });
    glass.forEach(o => (o.visible = false));
    const deck = __app.party.live.filter(t => t.gone === null);
    Object.assign(scene, { background: null, overrideMaterial: mat });
    R.shadowMap.enabled = false;
    const all = read(), own = only([it.mesh]), bird = only([guide]), toys = only(deck.map(t => t.mesh)), masks = deck.map(t => only([t.mesh]));
    Object.assign(scene, { background, overrideMaterial: null });
    R.shadowMap.enabled = shadows;
    glass.forEach(o => (o.visible = true));
    let size = 0, seen = 0, covered = 0, free = 0, close = 0, birds = 0, clear = 0, feet = 0, bare = 0, block = 0, veil = 0;
    const rows = bird.flatMap(([d], i) => (d < 3.9 ? [Math.floor(i / W)] : [])), knee = Math.min(...rows) + (Math.max(...rows) - Math.min(...rows)) * 0.35;
    const low = (view.pad.b / innerHeight) * H, high = H - (view.pad.t / innerHeight) * H, right = ((innerWidth - view.pad.r) / innerWidth) * W;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x, mine = own[i][0] < 3.9;
        if (mine) size++;
        if (mine && all[i][0] > own[i][0] - 0.03) seen++;
        if (mine && bird[i][0] < own[i][0]) covered++;
        if (mine && toys[i][0] < own[i][0]) block++;
        if (bird[i][0] < 3.9) {
          const open = all[i][0] > bird[i][0] - 0.03;
          birds++;
          clear += open;
          if (toys[i][0] < bird[i][0]) veil++;
          if (y < knee) [feet, bare] = [feet + 1, bare + open];
        }
        if (x < right && y > low && y < high) {
          free++;
          if (!mine && all[i][0] < 0.8 && all[i][1]) close++;
        }
      }
    const P = (x, y, z) => {
      const p = new T.Vector3(x, y, z).project(cam);
      return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight, p.z];
    };
    const shown = labels.tags.filter(t => t.box), near = labels.tags.filter(t => t.s.r === it.isle && !campus.hidden.has(t.id));
    const houses = near.map(t => [t, labels.house(t, { project: P, tall: k => campus.byId[k]?.top })]).filter(([, b]) => b);
    const over = shown.flatMap(t => houses.filter(([o, b]) => o !== t && cut(t.box, b)).map(([o]) => `${t.id} 壓到 ${o.id}`));
    const main = shown.find(t => t.id === id), wide = !main || main.box[0] < 0 || main.box[2] > innerWidth || main.e.scrollWidth > main.e.clientWidth + 1;
    const pct = (a, b) => Math.round((a / Math.max(1, b)) * 100);
    const 站位 = [...stance(it, guide.position), ...(feet > 3 && bare / feet < 0.6 ? ['腳前有東西'] : [])], 轉角 = Math.round(Math.abs(view.yaw) * 57.3);
    const 佈置錯 = [...placed(it, deck), ...(block > size * 0.005 ? ['擋到主角'] : []), ...(veil > birds * 0.02 ? ['擋到藍鵲'] : []), ...neat(id, it, masks, all, bird, P, low, right)];
    return { 佈置: deck.length, 佈置錯, 可見: pct(seen, size), 前景: pct(close, free), 藍鵲: pct(covered, size), 鵲露出: pct(clear, birds), 轉角, 站位, 名牌: [...over, ...(wide ? ['主角名牌沒有完整顯示'] : [])] };
  };
}
"""


def main():
    size = next((a for a in sys.argv[1:] if 'x' in a and a[0].isdigit()), '1440x810')
    want = [a for a in sys.argv[1:] if a != size]
    w, h = map(int, size.split('x'))
    with site() as (browser, base):
        page = browser.new_page(viewport={'width': w, 'height': h})
        errors = watch(page)
        page.goto(f'{base}?shot&still')
        page.wait_for_function('window.__ready === true', timeout=240000)
        page.evaluate(SETUP)
        ids = want or page.evaluate('Object.keys(__app.campus.byId)')
        lost = page.evaluate('__app.labels.tags.map(t => t.id).filter(i => !__app.campus.byId[i])')
        errors += [f'{i} 的校舍沒有蓋出來' for i in lost]
        seen = {i: page.evaluate('i => __look(i)', i) for i in ids}
    low, high = ('可見', '鵲露出'), ('前景', '藍鵲', '轉角')
    wrong = lambda r: any(r[k] < LIMIT[k] for k in low) or any(r[k] > LIMIT[k] for k in high) or r['名牌'] or r['佈置錯'] or set(r['站位']) - {'飛著'}
    bad = {i: r for i, r in seen.items() if wrong(r)}
    flying = [i for i, r in seen.items() if '飛著' in r['站位']]
    for i, r in bad.items() if not want else seen.items():
        print(i, json.dumps(r, ensure_ascii=False))
    for e in errors:
        print('錯誤', e)
    worst = sorted(seen, key=lambda i: seen[i]['可見'] - seen[i]['前景'] - seen[i]['藍鵲'])[:15]
    print(f'{size}：看了 {len(seen)} 所，{len(bad)} 所要改。最差的 15 所：{" ".join(worst)}')
    many = Counter(r['佈置'] for r in seen.values())
    print('迎賓佈置：' + '、'.join(f'{k} 組 {many[k]} 所' for k in sorted(many)))
    print(f'藍鵲沒地方站、改成飛的 {len(flying)} 所：{" ".join(flying)}')
    sys.exit(bool(bad or errors))


if __name__ == '__main__':
    main()
