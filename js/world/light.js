// 打光、影子、霧。畫面氣氛由這裡、materials.js 的 GRADE 和 css 的 #wash 一起決定。
import * as THREE from 'three';
import { C } from './palette.js';
import { GRADE, SUN, uLite, uView } from './materials.js';
import { tickIslands } from './island.js';

const smooth = THREE.MathUtils.smoothstep,
  mix = THREE.MathUtils.lerp;

export function buildLight(scene, renderer, small) {
  const size = small ? 1536 : 2048;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.background = new THREE.Color(C.skyLow);
  scene.fog = new THREE.Fog(C.haze, 500, 1500);
  scene.add(new THREE.HemisphereLight('#f3f5f4', '#ffdccd', 1.68));
  const sun = new THREE.DirectionalLight('#fff3e0', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(size);
  sun.shadow.bias = -0.0003;
  sun.shadow.intensity = 0.78;
  scene.add(sun, sun.target);
  return {
    /** 影子範圍跟著鏡頭目標；只在 stage.js 判斷需要時呼叫 */
    shadow(view) {
      const s = Math.min(330, view.d * 0.62),
        c = sun.shadow.camera;
      sun.target.position.copy(view.t);
      sun.position.copy(view.t).addScaledVector(SUN, s * 2);
      Object.assign(c, { left: -s, right: s, top: s, bottom: -s, near: 1, far: s * 5 });
      c.updateProjectionMatrix();
      // 偏移量約等於陰影圖的一格：近看時夠小，窗框和簷口這種薄東西的影子才不會被吃掉
      sun.shadow.normalBias = (2.1 * s) / size;
      sun.shadow.radius = mix(1.7, 2.6, smooth(view.d, 30, 160));
      renderer.shadowMap.needsUpdate = true;
    },
    tick(t, view) {
      const far = smooth(view.d, 30, 170);
      uView.value = view.d;
      GRADE.uBlush.value.w = 0.5 * (1 - smooth(view.d, 40, 90));
      uLite.value = small || document.body.classList.contains('lite') ? 1 : 0;
      // 近景：遠處的島退進粉藍的霧裡；全景：幾乎沒有霧
      scene.fog.near = mix(view.d * 1.6, view.d * 1.35, far);
      scene.fog.far = mix(view.d * 5 + 165, view.d * 5 + 300, far);
      tickIslands(view);
    },
  };
}
