// 鏡頭：拖曳平移、滾輪與雙指縮放（以游標為中心）、飛行、把指定的點全部放進可視區
import * as THREE from 'three';
import { fit, tilt } from '../app/frame.js';

const ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, e) => a + (b - a) * e;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const SIDES = ['l', 'r', 't', 'b'];

export class View {
  constructor(cam, el) {
    Object.assign(this, { cam, el, d: 400, yaw: 0, pitch: 0.9, fov: cam.fov, goal: null, min: 13, max: 760 });
    this.t = new THREE.Vector3(); // 看著哪裡
    this.bounds = [-290, 300, -200, 200];
    this.pad = { l: 0, r: 0, t: 0, b: 0 }; // 介面蓋住的範圍（目標值），now 是動畫中的值
    this.now = { ...this.pad };
    this.on = {}; // press、move、release、arrive
    this.touched = false; // 使用者自己動過鏡頭
    this.moved = 0; // 這次按下後移動了多少像素
    this.down = 0; // 幾根手指按著
    this.vel = new THREE.Vector2();
    this.zoomLeft = 0;
    this.anchor = null;
    this.ray = new THREE.Raycaster();
    this.listen();
  }

  listen() {
    const { el } = this, pts = new Map();
    let pinch = 0, start = null, lastMove = 0;
    const gap = () => {
      const [a, b] = [...pts.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    el.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      this.down = pts.size;
      this.moved = 0;
      this.vel.set(0, 0);
      start = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      if (pts.size === 2) pinch = gap();
      this.on.press?.();
    });
    addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const g = gap(), [a, b] = [...pts.values()];
        if (pinch) this.zoom(pinch / g, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
        pinch = g;
        this.moved = 99;
      } else if (pts.size === 1) {
        this.moved += Math.abs(dx) + Math.abs(dy);
        if (this.moved <= 6) return;
        if (!el.hasPointerCapture(e.pointerId)) {
          try {
            el.setPointerCapture(e.pointerId);
          } catch {
            /* 手指已經放開 */
          }
        }
        this.pan(dx, dy);
        this.vel.set(mix(this.vel.x, dx, 0.5), mix(this.vel.y, dy, 0.5));
        lastMove = e.timeStamp;
      }
    });
    const up = e => {
      if (!pts.delete(e.pointerId)) return;
      this.down = pts.size;
      pinch = 0;
      if (e.timeStamp - lastMove > 60) this.vel.set(0, 0);
      if (!pts.size && start && this.moved > 6) this.on.release?.(e.clientX - start.x, e.clientY - start.y, e.timeStamp - start.t);
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    const wheel = e => {
      e.preventDefault();
      this.nudge(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -90, 90) * 0.0024, [e.clientX, e.clientY]);
      this.on.press?.();
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('keydown', e => {
      const step = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key];
      if (step) {
        this.pan(...step);
        e.preventDefault();
      } else if (e.key === '+' || e.key === '=') this.nudge(-0.25);
      else if (e.key === '-') this.nudge(0.25);
    });
  }

  /** 視角一半的正切 */
  get k() {
    return Math.tan((this.cam.fov * Math.PI) / 360);
  }
  /** 目標點的距離上，一個像素等於幾單位 */
  get unit() {
    return (2 * this.d * this.k) / this.el.clientHeight;
  }
  stop() {
    this.goal = null;
    this.touched = true;
  }
  pan(dx, dy) {
    this.stop();
    this.shift(dx, dy);
    this.on.move?.();
  }
  shift(dx, dy) {
    const u = this.unit, c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = -dx * u, z = (-dy * u) / Math.sin(this.pitch), b = this.bounds;
    this.t.x = clamp(this.t.x + x * c + z * s, b[0], b[1]);
    this.t.z = clamp(this.t.z - x * s + z * c, b[2], b[3]);
  }
  /** 螢幕座標對到的地面點 */
  ground(x, y) {
    const n = new THREE.Vector2((x / this.el.clientWidth) * 2 - 1, 1 - (y / this.el.clientHeight) * 2);
    this.ray.setFromCamera(n, this.cam);
    return this.ray.ray.intersectPlane(GROUND, new THREE.Vector3());
  }
  /** 平滑縮放一段（正的拉遠） */
  nudge(amount, at = null) {
    this.stop();
    this.zoomLeft += amount;
    this.anchor = at;
  }
  zoom(f, at) {
    this.stop();
    // 視窗窄的時候，全景會比平常的上限更遠；從那裡開始縮放不可以一下跳近
    const before = at && this.ground(...at), d = clamp(this.d * f, this.min, Math.max(this.max, this.home || 0, this.d));
    this.pitch += (tilt(d) - this.pitch) * Math.min(1, Math.abs(Math.log(d / this.d)) * 2.5 + 0.02);
    this.d = d;
    if (before) {
      this.place();
      const after = this.ground(...at);
      if (after) this.t.add(before.sub(after));
    }
    this.shift(0, 0);
    this.on.move?.();
  }
  /** 找出能把所有點放進可視區的位置，選項見 app/frame.js 的 fit */
  frame(pts, o = {}) {
    return fit(pts, { ...this.lens(), ...o });
  }
  /** 目前的畫面大小、介面範圍與視角 */
  lens() {
    return { box: [this.el.clientWidth, this.el.clientHeight], pad: this.pad, fov: this.fov, min: this.min, max: this.max * 2.8 };
  }

  /** 飛到 frame() 算出來的位置 */
  fly(g, ms = 1400, instant = false) {
    this.vel.set(0, 0);
    this.zoomLeft = 0;
    this.touched = false;
    this.pad = g.pad || this.pad;
    if (instant) {
      this.t.set(g.x, g.y, g.z);
      Object.assign(this, { d: g.d, yaw: g.yaw, pitch: g.p, goal: null });
      this.cam.fov = g.fov;
      Object.assign(this.now, this.pad);
      return;
    }
    const s = { x: this.t.x, y: this.t.y, z: this.t.z, d: this.d, yaw: this.yaw, p: this.pitch, fov: this.cam.fov };
    this.goal = { g, s, t: 0, ms };
  }
  /** 使用者急著操作時，把進行中的運鏡快轉到底 */
  hurry() {
    if (this.goal) this.goal.ms = Math.min(this.goal.ms, 420);
  }
  get busy() {
    const gliding = this.vel.lengthSq() > 0.3 || Math.abs(this.zoomLeft) > 0.001;
    return !!this.goal || this.down > 0 || gliding || SIDES.some(k => Math.abs(this.now[k] - this.pad[k]) > 0.5);
  }

  update(dt) {
    if (this.goal) this.advance(dt);
    else if (!this.down && this.vel.lengthSq() > 0.05) {
      this.shift(this.vel.x * dt * 60, this.vel.y * dt * 60);
      this.vel.multiplyScalar(Math.exp(-dt * 6.5));
      if (this.vel.lengthSq() < 0.05) this.vel.set(0, 0);
    }
    if (Math.abs(this.zoomLeft) > 0.0005) {
      const q = this.zoomLeft * (1 - Math.exp(-dt * 14));
      this.zoomLeft -= q;
      this.zoom(Math.exp(q), this.anchor);
    } else this.zoomLeft = 0;
    const a = 1 - Math.exp(-dt * 7);
    for (const k of SIDES) this.now[k] = Math.abs(this.now[k] - this.pad[k]) < 0.5 ? this.pad[k] : mix(this.now[k], this.pad[k], a);
    this.place();
  }
  advance(dt) {
    const G = this.goal, { s, g } = G;
    G.t = Math.min(1, G.t + (dt * 1000) / G.ms);
    const e = ease(G.t), far = Math.hypot(g.x - s.x, g.z - s.z);
    // 距離遠時先拉高再落下，看得到飛過海
    const hop = Math.max(0, Math.min(230, far * 1.05) - Math.max(s.d, g.d)) * Math.sin(e * Math.PI) ** 1.5;
    this.t.set(mix(s.x, g.x, e), mix(s.y, g.y, e), mix(s.z, g.z, e));
    this.d = Math.exp(mix(Math.log(s.d), Math.log(g.d), e)) + hop;
    this.yaw = mix(s.yaw, g.yaw, e);
    this.pitch = mix(s.p, g.p, e) + hop * 0.0011;
    this.cam.fov = mix(s.fov, g.fov, e);
    if (G.t < 1) return;
    this.goal = null;
    this.on.arrive?.();
  }
  /** 依目前的數值擺好鏡頭；畫面中心移到沒被介面蓋住的區域中央 */
  place() {
    const { cam, now } = this, { x, y, z } = this.t, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const W = this.el.clientWidth, H = this.el.clientHeight;
    cam.position.set(x + Math.sin(this.yaw) * cp * this.d, y + sp * this.d, z + Math.cos(this.yaw) * cp * this.d);
    cam.lookAt(x, y, z);
    cam.near = Math.max(0.6, this.d * 0.05);
    cam.far = this.d * 4 + 1100;
    cam.setViewOffset(W, H, (now.r - now.l) / 2, (now.b - now.t) / 2, W, H);
    cam.updateMatrixWorld();
  }
}
