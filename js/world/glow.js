// 柔焦光暈：亮的東西（雲、星星、白牆、浪花）往外暈開一圈柔光，再加一點點粉色。
// 只加在亮物旁邊較暗的地方，大片的天空和海不會被洗白。
// 原畫面照舊直接畫到螢幕（保留瀏覽器的抗鋸齒），畫完把它複製下來，亮部縮成四分之一、模糊，再疊回去。
// 多花的成本固定：複製 1 次、小圖 5 次繪製、全螢幕疊加 1 次，和場景有多複雜無關。
//
// 用法：const draw = makeGlow(renderer);  之後把 renderer.render(scene, cam) 換成 draw(scene, cam, busy)
//   busy＝這一幀是不是連續全速更新。有傳的話會量幀率，太慢就自動關掉，這次造訪不再打開。
import * as THREE from 'three';

/** 調整光暈只改這裡 */
export const GLOW = {
  strength: 0.85, // 光暈多亮
  from: 0.76, // 有多接近白色才開始發光（0 到 1）。天空和海約 0.4 到 0.8，不發光；雲、白牆、浪花、高光會
  full: 0.95, // 到多少完全發光
  radius: 1.15, // 暈開多遠，1＝大約畫面高度的 3%
  veil: [0.014, 0.004, 0.009], // 整張畫面加的粉色柔光（紅、綠、藍）。加多了瓦片和窗框的層次會糊掉
};
const SLOW = 25, // 連續全速時，一幀的中位數超過幾毫秒算太慢
  WATCH = 24, // 每次看幾幀
  FADE = 0.5; // 開關時花幾秒淡入淡出

const VERT = 'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (uniforms, fragmentShader, extra) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

export function makeGlow(renderer) {
  const flag = new URLSearchParams(location.search).get('glow'); // ?glow 打開，?glow=0 關閉
  const small = (w, h) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: false });
  const a = small(1, 1),
    b = small(1, 1),
    size = new THREE.Vector2(),
    step = { value: new THREE.Vector2() },
    amount = { value: 0 };
  let shot = null; // 螢幕畫面的複本
  const src = { value: null };
  const bright = `vec3 bright(vec3 c){ return c*smoothstep(${GLOW.from.toFixed(3)},${GLOW.full.toFixed(3)},min(c.r,min(c.g,c.b))*.75+c.r*.25); }`;
  // 縮小：每點取周圍 4 塊的平均，只留亮部
  const pick = pass(
    { src, step },
    `varying vec2 vU;uniform sampler2D src;uniform vec2 step; ${bright}
    void main(){
      vec3 c=texture2D(src,vU+step*vec2(-1.,-1.)).rgb+texture2D(src,vU+step*vec2(1.,-1.)).rgb+texture2D(src,vU+step*vec2(-1.,1.)).rgb+texture2D(src,vU+step*vec2(1.,1.)).rgb;
      gl_FragColor=vec4(bright(c*.25),1.);
    }`,
  );
  // 模糊：5 次取樣抵 9 格的高斯，先橫後直
  const blur = pass(
    { src: { value: null }, step: { value: new THREE.Vector2() } },
    `varying vec2 vU;uniform sampler2D src;uniform vec2 step;
    void main(){
      vec3 c=texture2D(src,vU).rgb*.227;
      c+=(texture2D(src,vU+step*1.385).rgb+texture2D(src,vU-step*1.385).rgb)*.316;
      c+=(texture2D(src,vU+step*3.231).rgb+texture2D(src,vU-step*3.231).rgb)*.0703;
      gl_FragColor=vec4(c,1.);
    }`,
  );
  // 疊加：模糊後的亮部減掉這一點自己的亮度，剩下的就是光暈。用濾色疊上去，不會爆白，也不動透明度
  const lay = pass(
    { src, soft: { value: a.texture }, amount },
    `varying vec2 vU;uniform sampler2D src,soft;uniform float amount; ${bright}
    void main(){
      vec3 halo=max(texture2D(soft,vU).rgb-bright(texture2D(src,vU).rgb),0.);
      gl_FragColor=vec4((halo*${GLOW.strength.toFixed(3)}+vec3(${GLOW.veil}))*amount,0.);
    }`,
    {
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcColorFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    },
  );
  const quad = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
      pick,
    ),
    stage = new THREE.Scene(),
    eye = new THREE.Camera();
  quad.frustumCulled = false;
  stage.add(quad);
  const run = (material, target) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(stage, eye);
  };
  /** 畫面大小或解析度倍率變了就換一組圖 */
  function fit() {
    renderer.getDrawingBufferSize(size);
    if (shot && shot.image.width === size.x && shot.image.height === size.y) return;
    shot?.dispose();
    shot = new THREE.FramebufferTexture(size.x, size.y);
    shot.minFilter = shot.magFilter = THREE.LinearFilter;
    src.value = shot;
    step.value.set(1 / size.x, 1 / size.y);
    const w = Math.max(1, size.x >> 2),
      h = Math.max(1, size.y >> 2);
    a.setSize(w, h);
    b.setSize(w, h);
  }

  let slow = false,
    last = 0,
    gaps = [];
  /** 量幀率：只看連續全速的幀，太慢就關掉 */
  function watch(now, busy) {
    const gap = now - last;
    last = now;
    if (!busy || gap > 400) return void (gaps.length = 0);
    if (gaps.push(gap) < WATCH) return;
    slow ||= gaps.sort((x, y) => x - y)[WATCH >> 1] > SLOW;
    gaps = [];
  }

  return function draw(scene, cam, busy = false) {
    const now = performance.now(),
      dt = Math.min(0.1, (now - last) / 1000),
      still = renderer.getContext().getContextAttributes().preserveDrawingBuffer; // 截圖模式不淡入
    if (!slow) watch(now, busy);
    const on = flag !== null && flag !== '0' && !slow && !document.body.classList.contains('lite');
    amount.value = still ? +on : THREE.MathUtils.clamp(amount.value + ((on ? 1 : -1) * dt) / FADE, 0, 1);
    renderer.render(scene, cam);
    if (amount.value <= 0) return;

    const { info, autoClear } = renderer,
      reset = info.autoReset;
    info.autoReset = renderer.autoClear = false; // 繪製次數要和主畫面加在一起；也不要清掉剛畫好的畫面
    fit();
    renderer.copyFramebufferToTexture(shot);
    run(pick, a);
    // 先小後大各模糊一輪，暈得開又不會出現重影
    for (const r of [1, 2.3]) {
      const k = (GLOW.radius * r * a.height) / 202;
      for (const [from, to, x, y] of [
        [a, b, k / a.width, 0],
        [b, a, 0, k / a.height],
      ]) {
        blur.uniforms.src.value = from.texture;
        blur.uniforms.step.value.set(x, y);
        run(blur, to);
      }
    }
    run(lay, null);
    info.autoReset = reset;
    renderer.autoClear = autoClear;
  };
}
