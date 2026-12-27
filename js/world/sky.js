// 天空與海面上的點綴：漸層天幕、海平線的雲、棉花雲與雲影、泡泡、氣球；帆船和海豚在 sealife.js。
// 全部固定在海面上方的世界座標：不會飄到島上蓋住學校，每座島看出去的天空也都不一樣。
import * as THREE from 'three';
import { REGIONS, WORLD } from '../data/geo.js';
import { C } from './palette.js';
import { airy } from './materials.js';
import { cloudTexture, shoreAt } from './textures.js';
import { buildSealife } from './sealife.js';
import { Kit, rng } from '../models/kit.js';

/** 在海上隨機找 n 個點：離岸至少 gap、彼此至少 apart、也避開 others 裡的點 */
function overSea(n, gap, apart, r, others = []) {
  const x0 = Math.min(...REGIONS.map(R => R.pos[0] + R.box[0])) - 40,
    x1 = Math.max(...REGIONS.map(R => R.pos[0] + R.box[2])) + 40,
    z0 = Math.min(...REGIONS.map(R => R.pos[1] + R.box[1])) - 30,
    z1 = Math.max(...REGIONS.map(R => R.pos[1] + R.box[3])) + 35,
    out = [];
  for (let tries = 0; tries < n * 60 && out.length < n; tries++) {
    const x = x0 + r() * (x1 - x0),
      z = z0 + r() * (z1 - z0);
    if (shoreAt(x, z) < gap || [...out, ...others].some(([a, b]) => Math.hypot(a - x, (b - z) * 1.4) < apart)) continue;
    out.push([x, z]);
  }
  return out;
}

/** 雲成群聚在畫面外圍：每一群一朵大的帶一到三朵小的，中間的海留白。回傳 [[x, z, 寬], …] */
const BANKS = [
  [-0.4, 0.5],
  [0.33, 0.5],
  [0.14, -0.49],
  [-0.19, -0.5],
  [0.5, 0.04],
]; // 每群的理想位置，相對全景中心（±0.5＝畫面邊緣）
function cloudBanks(r) {
  const sea = overSea(320, 24, 6, r),
    out = [];
  BANKS.forEach(([u, v], i) => {
    const X = WORLD.x + u * WORLD.w,
      Z = WORLD.z + v * WORLD.h,
      [x, z] = sea.reduce((a, b) => (Math.hypot(b[0] - X, b[1] - Z) < Math.hypot(a[0] - X, a[1] - Z) ? b : a));
    out.push([x, z, 62 + r() * 24]);
    for (let k = 0; k < 1 + (i % 3); k++) {
      const p = [x + (k % 2 ? -1 : 1) * (36 + r() * 12), z + 5 + r() * 12];
      if (shoreAt(...p) > 11) out.push([...p, 18 + r() * 16]);
    }
  });
  return out;
}

/**
 * 天幕：鏡頭壓低看得到地平線時才會出現在畫面上。
 * 由地平線的淡青往上變天藍，再疊兩層雲：遠的小而淡、近的大而白。畫在最遠處，不佔深度。
 */
function backdrop(scene, map) {
  const col = h => ({ value: new THREE.Color(h) });
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { map, low: col(C.skyLow), mid: col('#a9e8fb'), top: col(C.sky), uT: { value: 0 }, uShift: { value: 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform sampler2D map;uniform vec3 low,mid,top;uniform float uT,uShift;
      // 一圈分成 n 格，每格一朵；size＝寬（弧度），base＝雲底高度
      vec4 puffs(float az,float el,float n,float size,float base,float seed){
        float u=az/6.2832*n, id=mod(floor(u),n), r=fract(sin((id+seed)*91.7)*4375.5), r2=fract(r*57.3);
        if(r<.22) return vec4(0.);
        float w=size*(.7+.6*r2), x=(fract(u)-.5-(r-.5)*.3)*6.2832/n/w, y=(el-base-r2*size*.07)/(w*.5);
        if(abs(x)>.5||abs(y-.36)>.5) return vec4(0.);
        float k=floor(r*3.99); return textureLod(map,(vec2(x+.5,y+.14)+vec2(mod(k,2.),floor(k*.5)))*.5,0.);
      }
      void main(){
        vec3 d=normalize(vD); float e=d.y, az=atan(d.x,-d.z)+3.1416+uT*.0015+uShift;
        vec3 c=mix(low,mid,smoothstep(.0,.10,e)); c=mix(c,top,smoothstep(.06,.42,e)); c=mix(c,vec3(1.),(1.-smoothstep(.0,.035,e))*.35);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        vec4 a=puffs(az*1.,e,47.,.062,-.007,3.)*.75, b=puffs(az+1.3,e,23.,.115,-.009,11.);   // 鏡頭壓低時天空只有一小條，雲要矮才看得到全形
        gl_FragColor.rgb=gl_FragColor.rgb*(1.-a.a)+a.rgb; gl_FragColor.rgb=gl_FragColor.rgb*(1.-b.a)+b.rgb;
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), mat);
  m.frustumCulled = false;
  m.renderOrder = 1;
  scene.add(m);
  return m;
}

/** 棉花雲：永遠面向鏡頭的貼圖片，底下的海面有一塊淡淡的雲影。拉近看島時整片散開 */
function clouds(scene, spots, r, map) {
  const pl = new THREE.PlaneGeometry(1, 1),
    geo = new THREE.InstancedBufferGeometry();
  geo.index = pl.index;
  geo.attributes.position = pl.attributes.position;
  geo.attributes.uv = pl.attributes.uv;
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x, z, w]) => [x, 10 + w * 0.12, z])), 3));
  geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(([, , w], i) => [w, i % 4, r() < 0.5 ? 1 : -1])), 3));
  geo.instanceCount = spots.length;
  const uniforms = { map, uT: { value: 0 }, uShow: { value: 1 } };
  const layer = (place, paint, order) => {
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 aPos,aVar;varying vec2 vU;uniform float uT;
      void main(){ vec3 c=aPos; c.x+=sin(uT*.03+aPos.z)*7.; vec2 s=position.xy*vec2(aVar.x*aVar.z,aVar.x*.5); ${place}
        vU=(uv+vec2(mod(aVar.y,2.),floor(aVar.y*.5)))*.5; }`,
      fragmentShader: `varying vec2 vU;uniform sampler2D map;uniform float uShow;void main(){vec4 c=texture2D(map,vU)*uShow;if(c.a<.004)discard;${paint}}`,
    }); // 貼圖本來就是 sRGB 且已預乘，直接輸出
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  layer('vec3 w=vec3(c.x+7.+s.x*.9,.06,c.z-2.-s.y*1.0); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);', 'gl_FragColor=vec4(.20,.50,.74,1.)*c.a*.16;', 1);
  layer('vec4 p=viewMatrix*vec4(c,1.); p.xy+=s; gl_Position=projectionMatrix*p;', 'gl_FragColor=c;', 5);
  return uniforms;
}

/**
 * 泡泡：一片面向鏡頭的方塊畫一顆球，青綠到粉的虹彩邊、左上亮點、右下反光。
 * 只出現在海面上方；離鏡頭太近的淡掉，全景只留一小部分。
 */
function bubbles(scene, spots, r) {
  const pl = new THREE.PlaneGeometry(2, 2),
    geo = new THREE.InstancedBufferGeometry();
  geo.index = pl.index;
  geo.attributes.position = pl.attributes.position;
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x, z]) => [x, shoreAt(x, z), z])), 3)); // y 放離岸距離
  geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((_, i) => [0.45 + r() ** 2 * 1.1, r(), i / spots.length])), 3));
  geo.instanceCount = spots.length;
  const uniforms = { uT: { value: 0 }, uD: { value: 100 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec3 aPos,aVar;varying vec2 vP;varying float vA;uniform float uT,uD;
      void main(){
        float up=fract(aVar.y+uT*.014*(1.2-.4*aVar.x)); vec3 c=vec3(aPos.x+sin(uT*.3+aVar.y*40.)*.5,0.,aPos.z);
        float dist=distance(cameraPosition,c), r=aVar.x*clamp(dist*.0105,.22,5.2); c.y=r+1.+up*mix(9.,5.,smoothstep(150.,400.,uD));
        float keep=step(aVar.z,mix(mix(1.,.34,smoothstep(40.,180.,uD)),.12,smoothstep(300.,450.,uD)))*step(r*1.3+c.y*.75+1.,aPos.y);
        vA=keep*smoothstep(uD*.75,uD*1.05,dist)*(1.-smoothstep(uD*3.+30.,uD*5.+60.,dist))*smoothstep(0.,.12,up)*(1.-smoothstep(.85,1.,up));
        vP=position.xy; vec4 p=viewMatrix*vec4(c,1.); p.xy+=position.xy*r*step(.01,vA); gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `varying vec2 vP;varying float vA;
      void main(){
        float q=dot(vP,vP); if(q>1.) discard; vec3 k=vec3(vP,sqrt(1.-q)); float f=1.-k.z;
        vec3 c=mix(vec3(.62,1.,.86),vec3(.70,.86,1.),smoothstep(-.7,.5,k.y)); c=mix(c,vec3(1.,.80,.95),smoothstep(.1,.9,k.x*.7+k.y*.4)*.7);
        float s=smoothstep(.945,.975,dot(k,normalize(vec3(-.5,.62,.6))))+smoothstep(.985,.995,dot(k,normalize(vec3(-.24,.76,.6))));
        float b=smoothstep(.9,.97,dot(k,normalize(vec3(.55,-.62,.5))))*.4, a=pow(f,2.6)*.85+.07+(1.-smoothstep(-.9,-.1,k.y))*.16;
        gl_FragColor=vec4(mix(c,vec3(1.),clamp(s+b,0.,1.)*.95+pow(f,5.)*.5),clamp(a+s*.9+b,0.,1.)*vA*(1.-smoothstep(.94,1.,q)));
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 6;
  scene.add(m);
  return uniforms;
}

function balloonGeometry() {
  const k = new Kit(),
    shape = [
      [0, -1.12],
      [0.16, -1.06],
      [0.42, -0.86],
      [0.78, -0.42],
      [0.96, 0.1],
      [0.9, 0.55],
      [0.62, 0.9],
      [0.3, 1.04],
      [0, 1.08],
    ];
  k.lathe('#ffffff', 0, 0, 0, shape, 16);
  k.cone('#ffffff', 0, -1.28, 0, 0.15, 0.2, 7);
  for (let i = 0; i < 7; i++) k.cyl('#ffffff', Math.sin(i * 0.9) * 0.07, -1.36 - i * 0.26, 0, 0.022, 0.022, 0.27, 3, { rz: Math.cos(i * 0.9) * 0.24 });
  return k.geometry();
}
const BALLOON = ['#ffb347', '#ff7fae', '#59b8ff', '#ff7a5c', '#b99cf0', '#ffd257'];

const SPOT = new THREE.Vector3();
/** 這一點投影到畫面上，會不會露在標題、按鈕和看板之外（氣球被介面切掉一半很難看） */
function clear(at, view) {
  const W = view.el.clientWidth,
    s = SPOT.copy(at).project(view.cam),
    x = ((s.x + 1) / 2) * W,
    y = ((1 - s.y) / 2) * view.el.clientHeight,
    bar = view.top ?? 80; // 右上按鈕列的高度（像素）
  if (x > W - view.now.r - bar * 0.4) return false;
  return y > bar * 1.5 || (x > bar * 2.7 && x < W - bar * 3.6 && y > bar * 0.45);
}

export function buildSky(scene) {
  const r = rng(77),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    p = new THREE.Vector3(),
    s = new THREE.Vector3(),
    e = new THREE.Euler();
  // 雲的貼圖等第一幀之後才畫，不拖慢開場
  const map = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) };
  map.value.needsUpdate = true;
  setTimeout(() => {
    map.value = cloudTexture();
  }, 0);
  const cloudSpots = cloudBanks(r),
    title = [
      [WORLD.x - WORLD.w * 0.42, WORLD.z - WORLD.h * 0.42],
      [WORLD.x - WORLD.w * 0.42, WORLD.z - WORLD.h * 0.28],
    ], // 全景左上是標題，船不要開到後面
    boats = overSea(4, 16, 90, r, [...cloudSpots, ...title]),
    pods = overSea(2, 12, 90, r, [...cloudSpots, ...boats, ...title]),
    air = overSea(16, 13, 34, r, [...boats, ...pods]);
  const cloud = clouds(scene, cloudSpots, r, map),
    dome = backdrop(scene, map).material.uniforms,
    bubble = bubbles(scene, overSea(220, 4, 7, r), r),
    sealife = buildSealife(scene, boats, pods);
  const swarm = (geo, list, colors) => {
    const o = new THREE.InstancedMesh(geo, airy, list.length);
    o.frustumCulled = false;
    list.forEach((_, i) => o.setColorAt(i, new THREE.Color(colors[i % colors.length])));
    scene.add(o);
    return o;
  };
  const balloons = swarm(balloonGeometry(), air, BALLOON);
  return {
    tick(t, view) {
      const { x: X, z: Z } = view.t,
        eye = view.cam.position,
        wide = THREE.MathUtils.smoothstep(view.d, 300, 450);
      dome.uT.value = cloud.uT.value = bubble.uT.value = t;
      dome.uShift.value = X * 0.021 + Z * 0.013;
      cloud.uShow.value = THREE.MathUtils.smoothstep(view.d, 340, 470) * 0.96;
      bubble.uD.value = view.d;
      sealife(t, view.d);
      air.forEach(([x, z], i) => {
        const y = 8 + (i % 5) * 2.4 + Math.sin(t * 0.4 + i) * 0.5,
          dist = Math.hypot(eye.x - x, eye.y - y, eye.z - z),
          show = wide < 0.5 && dist > view.d * 1.25 && clear(p.set(x, y, z), view); // 比主角更靠近鏡頭、會被介面切到的收起來
        s.setScalar(show ? Math.min(4.6, Math.max(1.25, dist * 0.0088)) : 0);
        balloons.setMatrixAt(i, m.compose(p.set(x + Math.sin(t * 0.1 + i) * 2, y, z), q.setFromEuler(e.set(0.1, 0, Math.sin(t * 0.6 + i * 2) * 0.12)), s));
      });
      balloons.instanceMatrix.needsUpdate = true;
    },
  };
}
