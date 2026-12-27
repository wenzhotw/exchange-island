// 選到學校時腳下的舞台燈圈：有厚度的圓環、一圈輪流亮的燈泡、地面的柔光。
import * as THREE from 'three';
import { onLand } from '../world/materials.js';

const R = 2.5; // 圓環半徑，剛好圍住圓盤
const BULBS = 18;
const DIM = new THREE.Color('#ffb24d'), LIT = new THREE.Color('#fffbe0'), mix = new THREE.Color(), M4 = new THREE.Matrix4();

/** 地面柔光的漸層貼圖：中間透明，環上最亮，往外淡掉 */
function glowMap() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 0.25], [0.5, 0.35], [0.66, 1], [0.8, 0.38], [1, 0]]) f.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = f;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
/** 圓環的剖面：外緣斜、頂面平、內緣圓 */
function band() {
  const pts = [[R + 0.26, 0], [R + 0.24, 0.16], [R + 0.16, 0.25], [R - 0.1, 0.27], [R - 0.2, 0.2], [R - 0.22, 0]];
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 56);
}

export class Spot {
  constructor(scene) {
    const g = (this.group = new THREE.Group());
    this.ring = new THREE.Mesh(band(), new THREE.MeshLambertMaterial({ color: '#ffc94d', emissive: '#ff9d2e', emissiveIntensity: 0.35, side: THREE.DoubleSide }));
    this.ring.receiveShadow = true;
    const paint = { map: glowMap(), color: '#fff0a6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const glow = onLand(new THREE.MeshBasicMaterial(paint)); // 光只打在地上，不畫到懸崖外和海面
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(R * 3.1, R * 3.1).rotateX(-Math.PI / 2), glow);
    this.glow.position.y = 0.06;
    this.glow.renderOrder = 2;
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.105, 8, 6), new THREE.MeshBasicMaterial(), BULBS);
    for (let i = 0; i < BULBS; i++) {
      const a = (i / BULBS) * Math.PI * 2;
      this.bulbs.setMatrixAt(i, M4.makeTranslation(Math.cos(a) * (R + 0.02), 0.28, Math.sin(a) * (R + 0.02)));
      this.bulbs.setColorAt(i, i % 2 ? LIT : DIM);
    }
    this.bulbs.frustumCulled = false;
    g.add(this.glow, this.ring, this.bulbs);
    g.visible = false;
    this.age = 9;
    scene.add(g);
  }
  /** size＝放大幾倍（從遠處指給人看時用） */
  show(x, y, z, size = 1) {
    this.size = size;
    this.group.position.set(x, y, z);
    this.group.scale.setScalar(size);
    this.group.visible = true;
  }
  hide() {
    this.group.visible = false;
  }
  /** 鏡頭到了：圓環彈出來 */
  pop() {
    this.age = 0;
  }
  /** still＝減少動態：燈一明一暗固定不動 */
  tick(t, dt, still) {
    if (!this.group.visible || still) return;
    this.age += dt;
    const spring = this.age < 1.2 ? 1 - 0.28 * Math.exp(-5 * this.age) * Math.cos(this.age * 13) : 1;
    this.group.scale.set(spring, Math.max(0.2, 2 - spring), spring).multiplyScalar(this.size);
    this.glow.material.opacity = 0.72 + Math.sin(t * 2.4) * 0.16;
    for (let i = 0; i < BULBS; i++) {
      const wave = Math.max(0, Math.sin(t * 3.2 - (i / BULBS) * Math.PI * 6));
      this.bulbs.setColorAt(i, mix.lerpColors(DIM, LIT, wave));
    }
    this.bulbs.instanceColor.needsUpdate = true;
  }
}
