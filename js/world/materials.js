// 共用材質：柔光玩具感。沒有描邊，靠暖色受光、粉紫色陰影、接觸陰影、邊緣光和一層粉霧做出圓潤感。
import * as THREE from 'three';
import { REGIONS } from '../data/geo.js';
import { C } from './palette.js';
import { H, T1 } from './level.js';
import { noiseTexture, grassTexture, shoreMap, small } from './textures.js';
import { uShade, uShadeRect } from './shade.js';

export const uTime = { value: 0 },
  uView = { value: 100 }; // uView＝鏡頭距離，由 light.js 每幀更新
const uNoise = { value: noiseTexture() },
  uGrass = { value: grassTexture() };
/** 整體調色：haze＝蒙在模型上的粉霧顏色與濃度，改這裡就能調整全站氣氛 */
export const GRADE = {
  uHaze: { value: new THREE.Color('#fff0ee') },
  uHazeK: { value: 0.03 },
  // 校景由下往上的粉色柔光，只給開了 blush 的材質（海岸牆、收邊），校舍、道具和草都不會被染色。w＝濃度，全景時 light.js 收成 0
  uBlush: { value: new THREE.Vector4(1, 0.5, 0.62, 0) },
};
/** 太陽方向（由目標指向太陽）。light.js 打光和這裡的假高光共用 */
export const SUN = new THREE.Vector3(-0.55, 1, 0.8);

const v3 = h => {
  const c = new THREE.Color(h);
  return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
};

const num = v => v.toFixed(3); // 寫進著色器的數字，一定帶小數點
const lumOf = h => {
  const c = new THREE.Color(h);
  return (c.r + c.g + c.b) * 0.33;
};
const v3n = v => {
  const n = v.clone().normalize();
  return `vec3(${n.x.toFixed(4)},${n.y.toFixed(4)},${n.z.toFixed(4)})`;
};
// 高地草垂邊的半圓輪廓：u＝沿邊長度，回傳往下垂多長。草邊用它剪形狀，牆用它畫影子，兩邊才對得起來
const SCALLOP = `float scallop(float u){
  float w=u/1.02+(texture2D(uNoise,vec2(u*.013,.77)).r-.5)*3., f=fract(w)*2.-1., k=fract(sin(floor(w)*7.13)*917.3);
  return .24+(.22+.12*k)*sqrt(max(0.,1.-f*f)); }`;

/**
 * 在 Lambert 上加：世界座標 vW、邊緣光、陰影調色、亮部壓縮、粉霧。
 * frag 可改寫 diffuseColor.rgb；vert 可改寫 transformed（位置）；shadow＝陰影往哪個顏色偏；rich＝陰影濃度（0 不加飽和）。
 * gloss＝開啟假高光，只作用在 uv.x＞0.5 的頂點（星星、寶石；0.5 到 1 是強弱），同一個網格裡的木頭石頭不受影響。
 * blush＝校景裡靠近鏡頭的地方，由下往上罩一層粉色柔光。
 * 實例色的記號（學校圓盤用，寫在頂點色的 r）：＋2 不吃實例色、＋4 混四成實例色、＋6 吃實例色但降低彩度。
 */
function soften(mat, { frag = '', vert = '', rim = 0.2, shadow = [1.05, 0.97, 1.06], rich = 1, gloss = false, blush = false } = {}) {
  mat.customProgramCacheKey = () => vert + frag + rim + shadow + rich + gloss + blush; // 每種寫法各自編譯，不然會共用到別人的著色器
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime, uView, uNoise, uGrass, uShade, uShadeRect }, GRADE);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;varying vec2 vT;uniform float uView;')
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        #if defined(USE_INSTANCING_COLOR) && defined(USE_COLOR)
          if(color.r>5.5) vColor.rgb=mix(instanceColor.rgb*(color.rgb-vec3(6.,0.,0.)),vec3(1.,.9,.86),.07);
          else if(color.r>3.5) vColor.rgb=mix(color.rgb-vec3(4.,0.,0.),instanceColor.rgb,.4);
          else if(color.r>1.5) vColor.rgb=color.rgb-vec3(2.,0.,0.);
        #endif`,
      )
      .replace(
        '#include <project_vertex>',
        `${vert}
        #include <project_vertex>
        vec4 wp=vec4(transformed,1.);vec3 wn=objectNormal;
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;
        #endif
        vW=(modelMatrix*wp).xyz;vWN=normalize(mat3(modelMatrix)*wn);vT=uv;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vW;varying vec3 vWN;varying vec2 vT;uniform float uTime,uHazeK,uView;uniform vec3 uHaze;uniform vec4 uBlush;
        uniform sampler2D uNoise,uGrass,uShade;uniform vec4 uShadeRect;
        float contact(){return texture2D(uShade,(vW.xz-uShadeRect.xy)*uShadeRect.zw).r;}
        ${SCALLOP}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${frag}`)
      .replace(
        '#include <opaque_fragment>',
        `
        vec3 vd=normalize(cameraPosition-vW);float fr=pow(1.-clamp(dot(normalize(vWN),vd),0.,1.),2.6);
        outgoingLight+=vec3(1.,.95,.92)*fr*${rim.toFixed(3)}*(.55+.45*clamp(vWN.y,0.,1.));
        float lum=dot(outgoingLight,vec3(.3,.59,.11));
        outgoingLight=mix(outgoingLight,outgoingLight*vec3(${shadow})+vec3(.02,.010,.022),(1.-smoothstep(.05,.55,lum))*.7);
        // 越暗越飽和：陰影是濃的，不是灰的
        outgoingLight=max(mix(vec3(lum),outgoingLight,mix(${(1 + 0.34 * rich).toFixed(3)},${(1 + 0.14 * rich).toFixed(3)},smoothstep(.12,.7,lum))),0.);
        outgoingLight=mix(outgoingLight,.68+.32*(1.-exp((.68-outgoingLight)/.32)),step(.68,outgoingLight));   // 亮部壓縮，白屋頂才看得出形狀
        ${
          gloss
            ? `if(vT.x>.5){ vec3 N=normalize(vWN), S=normalize(vd+${v3n(SUN)}); float s=max(dot(N,S),0.);
          float g=vT.x*2.-1.; outgoingLight+=diffuseColor.rgb*pow(s,6.)*.22+vec3(1.)*(smoothstep(.955,.985,s)*.75+fr*.45)*g; }`
            : ''
        }
        outgoingLight=mix(outgoingLight,uHaze,uHazeK);
        ${blush ? 'outgoingLight+=uBlush.rgb*(1.-min(outgoingLight,1.))*uBlush.w*(1.-smoothstep(.6,1.,vViewPosition.z/uView))*(.56-.4*vWN.y);' : ''}
        #include <opaque_fragment>`,
      );
  };
  return mat;
}
// 影子畫正反兩面：樹冠、屋簷這種底部開口的造型，影子中間才不會破洞
const vc = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide, ...o });
// 平地上的物件越靠近地面越暗一點，看起來才是站著、不是貼著
const GROUNDED = `{ float h=vW.y-${num(H + 0.22)}; if(h>-.02) diffuseColor.rgb*=mix(vec3(.80,.74,.80),vec3(1.),smoothstep(-.05,.75,h)); }`;

/** 所有模型共用：顏色寫在頂點色。幾何有 uv 的話：uv.x＞0.5 有高光（星星、寶石），uv.y＞0.5 不畫貼地陰影（收邊的圓石） */
export const toy = soften(vc(), { frag: `if(vT.y<.5) ${GROUNDED}`, gloss: true });
/** 樹與灌木：同 toy，多一層手繪葉片筆觸（模型端把 toy 換成 leaf 就有） */
export const leaf = soften(vc(), {
  frag: `${GROUNDED}
  { vec3 n=abs(normalize(vWN)); vec2 q=n.y>.62?vW.xz:vec2(vW.x*.8+vW.z*.8,-vW.y);                   // 借草地貼圖的筆觸，只取明暗，粉紅、橘色的樹也適用
    float a=clamp(dot(texture2D(uGrass,q/5.5).rgb,vec3(.33))/${num(lumOf(C.grass))},.72,1.35), b=texture2D(uNoise,q*.055).g, far=smoothstep(70.,190.,uView);
    diffuseColor.rgb*=mix(1.,a,.62*(1.-far))*(.90+.22*b); }`,
});
/** 天上的氣球、花瓣：不吃霧，飄在遠處也維持鮮豔 */
export const airy = soften(vc({ fog: false }));

/** 草地：手繪筆觸貼圖＋大塊明暗＋接觸陰影。頂點色＝各國微調的色偏（1 為原色） */
const LEAF = [0.86, 1.02, 1.12];
export const grass = soften(vc(), {
  rim: 0.04,
  shadow: LEAF,
  rich: -0.24,
  frag: `
  { vec2 p=vW.xz; vec4 n=texture2D(uNoise,p*.012), m=texture2D(uNoise,p*.05+.3), k=texture2D(uNoise,p*.021+.6);
    vec3 t=mix(texture2D(uGrass,p/14.).rgb,texture2D(uGrass,vec2(p.x*.96+p.y*.28,p.y*.96-p.x*.28)/16.+.37).rgb,smoothstep(.45,.55,k.r));   // 兩種擺法交錯，看不出重複
    vec3 g=diffuseColor.rgb*t;
    float blot=k.b*.5+m.g*.35+n.g*.25, wide=smoothstep(120.,330.,uView);                       // 手繪感的深淺斑塊，全景時收斂
    g=mix(g,g*vec3(.66,.95,1.35),(1.-smoothstep(.36,.55,blot))*mix(.55,.3,wide));               // 暗部偏藍綠
    g=mix(g,g*vec3(1.45,1.14,.92),smoothstep(.54,.74,blot)*mix(.60,.35,wide));                  // 亮部偏萊姆
    g=mix(g,g*vec3(1.22,1.08,.92),smoothstep(.46,.78,n.r)*.5);
    diffuseColor.rgb=g*mix(vec3(1.),vec3(.34,.62,.62),contact()); }`,
});

/** 高地後方的灌木丘（hedge.js） */
export const bush = soften(vc(), {
  rim: 0.12,
  shadow: LEAF,
  rich: -0.1,
  frag: `
  { vec2 q=normalize(vWN).y>.6?vW.xz:vec2(vW.x*.8+vW.z*.8,-vW.y);
    vec3 t=texture2D(uGrass,q/9.).rgb/${v3(C.grass)}; float b=texture2D(uNoise,q*.06).g, far=smoothstep(150.,330.,uView);
    diffuseColor.rgb*=mix(vec3(1.),t,.85*(1.-far*.6))*(.9+.24*b); }`,
});
/** 高地的草垂邊：帶子的下緣剪成一個一個半圓。uv＝(沿邊長度, 離牆頂往下多少) */
export const lip = soften(vc(), {
  rim: 0.06,
  shadow: LEAF,
  rich: -0.2,
  frag: `
  { float h=scallop(vT.x), far=smoothstep(150.,330.,uView); h=mix(h,.5,far); if(vT.y>h) discard;
    vec3 t=texture2D(uGrass,vT.y<-.05?vW.xz/14.:vec2(vT.x/9.,vT.y*.5)).rgb/${v3(C.grass)};
    diffuseColor.rgb*=mix(vec3(1.),t,.8)*mix(1.,.72,(1.-smoothstep(.0,.20,h-vT.y))*(1.-far))*mix(1.,mix(.80,1.06,smoothstep(.26,.46,h)),smoothstep(.0,.3,vT.y)); }`,
});

/**
 * 島的側牆：手刷灰泥。平地以下是海岸牆，以上是高地牆。uv＝(沿牆長度, 離頂端距離)，頂點色由上往下漸層。
 * 大塊暈染＋一筆一筆的刷痕；靠近海面有一圈撕開似的白浪痕。
 */
export const wall = soften(vc(), {
  blush: true,
  rim: 0.05,
  frag: `
  { vec2 q=vec2(vT.x,vW.y); vec4 n=texture2D(uNoise,q*vec2(.026,.040)), b=texture2D(uNoise,vec2(q.x*.075+q.y*.05,q.y*.085-q.x*.022)+.4);
    vec3 w=diffuseColor.rgb; float cloud=n.r*.55+n.g*.45, dab=b.b*.7+n.b*.3;
    w=mix(w,min(w*vec3(1.05,1.12,1.13)+.015,1.),smoothstep(.50,.62,cloud)*.75);                  // 淺色暈染
    w=mix(w,w*vec3(1.,.87,.85),(1.-smoothstep(.36,.48,cloud))*.75);                             // 深色暈染，偏暖
    w=mix(w,min(w*vec3(1.05,1.09,1.09)+.02,1.),smoothstep(.55,.60,dab)*.5*smoothstep(.42,.55,b.g));   // 亮筆觸
    w=mix(w,w*vec3(.985,.90,.90),(1.-smoothstep(.40,.45,dab))*.5);                              // 暗筆觸
    w*=mix(vec3(.90,.74,.77),vec3(1.),vW.y<${num(H + 0.05)}?smoothstep(.12,.75,vT.y):smoothstep(.02,.20,vT.y-scallop(vT.x)));     // 收邊、草垂邊底下的陰影
    if(vW.y<${num(H - 0.8)}){
      float a=texture2D(uNoise,vec2(vT.x*.028,uTime*.004)).g, z=texture2D(uNoise,vec2(vT.x*.11,vW.y*.10)).b;
      float up=.14+a*.62+(z-.5)*.20, lo=.02+a*.36+(z-.5)*.1;
      w=mix(w,mix(w,vec3(1.,.955,.955),.80),1.-smoothstep(up-.09,up+.09,vW.y));
      w=mix(w,mix(w,diffuseColor.rgb*vec3(.98,.80,.86),.62),1.-smoothstep(lo-.05,lo+.05,vW.y));
    } else { float foot=vW.y>${num(H + T1 + 0.02)}?${num(H + T1)}:${num(H)}; w*=mix(vec3(.90,.72,.72),vec3(1.),smoothstep(.0,.55,vW.y-foot));     // 高地牆腳
      w=mix(w,${v3('#58b858')},smoothstep(170.,380.,uView)*.62); }                                          // 全景時高地的牆退成深一階的草色，不要像等高線
    diffuseColor.rgb=w; }`,
});

/** 海岸收邊：一塊接一塊的厚石板，長短深淺不一，接縫細細的。uv＝(沿邊長度, 0 內側到 1 下緣) */
export const glaze = soften(vc(), {
  blush: true,
  rim: 0.03,
  rich: 0.15,
  shadow: [1.32, 1.16, 1.2], // 石頭上的影子淡一點，不然一小塊影子會像髒汙
  // 全景時收邊往兩側放寬，主題色才看得出來；小島的法線較短，放得少。內側兩排的法線略朝內只為了放寬，打光時當作朝上
  vert: 'transformed+=objectNormal*.95*smoothstep(170.,420.,uView); if(uv.y<.15) vNormal=normalize(normalMatrix*vec3(0.,1.,0.));',
  frag: `
  { float u=vT.x/3.6+(texture2D(uNoise,vec2(vT.x*.011,.2)).r-.5)*1.9, i=floor(u), f=fract(u), k=fract(sin(i*12.99)*43758.5), e=min(f,1.-f)*3.6, near=1.-smoothstep(70.,190.,uView);
    vec4 a=texture2D(uNoise,vec2(vT.x*.030+vT.y*.05,vT.y*.13-vT.x*.006)), b=texture2D(uNoise,vec2(vT.x*.075,vT.y*.22+.3));
    float side=smoothstep(.70,.72,vT.y), wash=a.r*.35+a.g*.65;
    vec3 g=diffuseColor.rgb*(1.+(k-.5)*.10*near);                                                    // 每塊石頭自己的深淺
    g=mix(g,min(g*vec3(1.04,1.20,1.16)+vec3(.02,.03,.0),1.),smoothstep(.46,.66,wash)*.75*near*(1.-side*.6));   // 水彩暈染：亮處偏黃
    g=mix(g,g*vec3(1.,.80,.78),(1.-smoothstep(.34,.52,wash))*.65*near);                                 // 暗處偏紅
    g*=1.+(b.b-.5)*.10*near;                                                                         // 細筆觸
    g*=mix(vec3(.88,.74,.76),vec3(1.),max(smoothstep(.0,.10,e+(b.b-.5)*.07),1.-near*step(.62,fract(k*7.3))));  // 接縫：偶爾才有一條，淡淡的
    g*=mix(vec3(1.),vec3(.74,.52,.58),smoothstep(.93,1.,vT.y)*near);                                   // 下緣收一條深色，和牆分開
    g*=mix(vec3(.80,.86,.78),vec3(1.),smoothstep(.0,.09,vT.y));                                        // 內側貼著草的地方
    diffuseColor.rgb=g; }`,
});

/** 步道：近看是踏石旁被踩淡的草，遠看（全島、全景）變成奶油色的路。uv＝(離最近一端的距離, 離中線 -1..1)，單位是半個路寬 */
export const trail = soften(vc({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), {
  rim: 0,
  frag: `
  { float far=smoothstep(55.,150.,uView), e=length(vec2(vT.y,max(0.,1.-vT.x)))+(texture2D(uNoise,vW.xz*.045).g-.5)*.45;
    vec3 w=mix(${v3('#a6ea86')},diffuseColor.rgb,far); diffuseColor.rgb=mix(w,${v3(C.pathEdge)},smoothstep(.62,.92,e)*.4*far)*mix(vec3(1.),vec3(.6,.7,.66),contact());
    diffuseColor.a*=(1.-smoothstep(mix(.35,.86,far),.96,e))*mix(.34,1.,far); }`,
});

/** 精簡模式（手機，或 stage.js 判斷裝置太慢時）：海面少畫水底光網和第二圈碎浪。由 light.js 每幀更新 */
export const uLite = { value: small ? 1 : 0 };
/** 海岸距離圖，以及每座島蓋好了沒（1／0）。還沒蓋好的島，海面不畫它的淺灘和白浪。由 island.js 每幀更新 */
export const SHORES = { uShore: { value: shoreMap().texture }, uShown: { value: REGIONS.map(() => 0) } };

/** 讓 three 內建材質只畫在陸地上，超出島緣的部分淡掉（選取光圈用，不然會飄在懸崖外） */
export function onLand(mat) {
  mat.customProgramCacheKey = () => 'onLand';
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uShore: SHORES.uShore, uRect: { value: shoreMap().rect } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vL;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvL=(modelMatrix*vec4(transformed,1.)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vL;uniform sampler2D uShore;uniform vec4 uRect;')
      .replace(
        '#include <opaque_fragment>',
        `diffuseColor.a*=1.-smoothstep(.05,.45,texture2D(uShore,(vL-uRect.xy)*uRect.zw).r*${num(shoreMap().range)});\n#include <opaque_fragment>`,
      );
  };
  return mat;
}

/**
 * 海面。由岸往外：白浪 → 發亮的淺灘 → 青綠 → 天藍 → 外海藍；近看淺灘透底，全景的層次拉寬，島像浮在發光的淺水上。
 * 這是手機最重的一塊：每個像素只取樣 4 次（精簡模式 3 次），外加一次不內插的讀取（島的編號）。
 * 新增效果請重複利用 n、m 的四個頻道。
 */
export function sea() {
  const shore = shoreMap(),
    col = h => ({ value: new THREE.Color(h) });
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uNoise,
      ...SHORES,
      uLite,
      uRect: { value: shore.rect },
      uEye: { value: new THREE.Vector3() },
      uFar: { value: 900 },
      glow: col(C.shallow),
      s: col(C.shelf),
      a: col(C.sea),
      b: col(C.seaDeep),
      h: col(C.skyLow),
      sand: col(C.sand),
    },
    vertexShader: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader: `varying vec3 vW;uniform float uTime,uFar;uniform vec3 glow,s,a,b,h,sand,uEye;uniform sampler2D uNoise,uShore;uniform vec4 uRect;
  uniform float uShown[${REGIONS.length}],uLite;
  float ripple(vec2 l,float w){ // 一排半圓小浪，w＝半寬
    float u=mod(l.x+w,4.)-2.; return (1.-smoothstep(.2,.62,abs(length(vec2(u,l.y*1.3))-2.)))*step(l.y,-.35)*step(abs(l.x),w);
  }
  void main(){
    vec2 p=vW.xz; float t=uTime, dist=distance(vW,uEye), view=(uFar-200.)/3., far=dist/max(view,1.);
    vec2 q=(p-uRect.xy)*uRect.zw, o=max(abs(q-.5)-.5,0.);
    vec4 shore=texture2D(uShore,clamp(q,0.,1.)), n=texture2D(uNoise,p*.0045+vec2(t*.0006,0.)), m=texture2D(uNoise,p*.021+vec2(-t*.0012,t*.0008));
    int isle=int(texelFetch(uShore,ivec2(clamp(q,0.,.9999)*vec2(textureSize(uShore,0))),0).g*12.75);
    float shown=uShown[clamp(isle,0,${REGIONS.length - 1})], d=mix(${num(shore.range)},shore.r*${num(shore.range)}+(o.x/uRect.z+o.y/uRect.w),shown);   // 離岸多遠
    float wob=(m.g-.5)*2.4+(m.b-.5)*.9, w=d+wob*smoothstep(-.6,3.,d);
    float wide=smoothstep(180.,420.,view), close=1.-smoothstep(50.,150.,view);

    vec3 c=mix(s,a,smoothstep(mix(.8,4.,wide),mix(9.,17.,wide),w+(n.g-.5)*8.*wide));                       // 青綠 → 天藍
    c=mix(c,b,smoothstep(mix(6.,15.,wide),mix(22.,31.,wide),w+(n.g-.5)*10.)*mix(.35+.65*smoothstep(.3,.7,n.r),1.,wide*.8));   // 天藍 → 外海藍
    c=mix(c,mix(a,vec3(1.),.4),smoothstep(.5,.85,m.r*.45+n.g*.55)*.30*(1.-wide));                           // 大塊柔光
    c=mix(c,glow,(1.-smoothstep(mix(.4,1.5,wide),mix(3.,7.,wide),w))*mix(.35,.85,wide));                  // 貼岸一圈發亮的淺灘
    vec3 bed=mix(sand,s,.45+.3*m.r); 
    if(uLite<.5){ float g=texture2D(uNoise,p*.11+vec2(t*.004,t*.003)).g; bed+=vec3(.12,.15,.13)*(1.-smoothstep(0.,.13,abs(g-m.b)))*(1.-smoothstep(4.,8.,w)); }   // 水底光網
    c=mix(c,bed,(1.-smoothstep(.2,5.5,w))*.55*close);                                                     // 近看透到水底
    c*=mix(vec3(1.),vec3(.70,.84,.92),shore.b*shown*.8);                                                  // 島在水面的影子

    float swell=.5+.5*sin(t*.7+m.r*9.), grain=m.g*.45+m.b*.55;
    float foam=1.-smoothstep(0.,.26,w-mix(.16,.45,smoothstep(40.,160.,view))-swell*.26-(grain-.5)*1.3);     // 貼岸白浪
    float r1=(1.-smoothstep(.05,.30,abs(w-3.-swell*.5)))*smoothstep(.46,.58,grain)*.6;                     // 往外散的兩圈碎浪
    float r2=(1.-smoothstep(.04,.24,abs(w-5.3-swell*.6)))*smoothstep(.5,.62,m.a*.5+m.r*.5)*.35*(1.-uLite);
    float graze=smoothstep(.10,.32,uEye.y/max(dist,1.));                                                  // 貼著海面看遠處時，橫紋會擠在一起，先淡掉
    float dash=graze*smoothstep(.76,.88,m.a)*smoothstep(.45,.62,n.b*.5+m.r*.5)*.30*(1.-smoothstep(.7,1.5,far))*(1.-smoothstep(110.,260.,view));
    c=mix(c,vec3(1.),clamp(max(foam*.85,max(r1,r2)*(1.-wide*.6)),0.,1.)); c=mix(c,vec3(1.),dash*smoothstep(5.,9.,w));

    // 全景：空的海面偶爾有一小組波紋，大小不一
    vec2 cell=p/vec2(64.,44.); float z=fract(sin(dot(floor(cell),vec2(12.7,78.2)))*43758.5), z2=fract(z*71.7);
    vec2 l=(fract(cell)-vec2(.3+.4*z2,.35+.3*fract(z*13.)))*vec2(64.,44.)/mix(.75,1.5,z2);
    float wave=max(ripple(l,z2>.4?6.:4.),max(ripple(l-vec2(3.,4.4),2.),ripple(l+vec2(5.,4.2),2.)*step(.6,z2)));
    c=mix(c,vec3(1.),wave*step(z,.2)*smoothstep(12.,18.,d)*wide*(.42+.18*sin(t*.8+z*20.)));
    c=mix(c,h,smoothstep(1.,1.8,far)*.6*(1.-close*.5)); c=mix(c,mix(h,vec3(1.),.35),smoothstep(60.,620.,dist)*close);   // 近景：海的盡頭淡進天色
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
  });
}
