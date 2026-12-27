// 載入中的畫面：3D 還沒好之前，先用同一個鏡頭位置畫出島的輪廓，3D 蓋好後直接疊上來，不會空白也不會跳。
import { H } from '../world/level.js';
import { THEME } from '../world/theme.js';
import { FOV, project, world, isle, near } from '../app/frame.js';

const SEA = '#6fd0fb', FOAM = 'rgba(255,255,255,.55)', LAND = '#86dc71';

export class Sketch {
  constructor(canvas, regions) {
    Object.assign(this, { canvas, regions, ctx: canvas.getContext('2d') });
  }
  /** state＝目前畫面；ui 提供直式與否、介面範圍；opening＝第一次進站，從母島開始 */
  draw(state, ui, opening) {
    if (!this.ctx) return;
    const { canvas, ctx, regions } = this, box = [innerWidth, innerHeight], dpr = Math.min(2, devicePixelRatio), { tall } = ui;
    const lens = { box, pad: ui.pad(), fov: tall ? FOV.tall : FOV.wide }, here = regions[state.region];
    const g = here ? isle(here, tall, lens) : opening ? near(regions.home, lens) : world(regions, state.cont, tall, lens);
    [canvas.width, canvas.height] = box.map(v => v * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = SEA;
    ctx.fillRect(0, 0, ...box);
    ctx.lineJoin = 'round';
    for (const R of Object.values(regions)) this.island(R, g, box);
  }
  island(R, g, box) {
    const { ctx } = this, [x, z] = R.pos, path = h => {
      const p = new Path2D();
      for (const { shapes } of R.lands)
        for (const rings of shapes)
          for (const ring of rings) {
            for (let i = 0; i < ring.length; i += 2) p[i ? 'lineTo' : 'moveTo'](...project(g, [x + ring[i], h, z + ring[i + 1]], box));
            p.closePath();
          }
      return p;
    };
    const foot = path(0), top = path(H), rim = THEME[R.k].rim;
    ctx.strokeStyle = FOAM;
    ctx.lineWidth = Math.max(6, 900 / g.d);
    ctx.stroke(foot);
    ctx.fillStyle = THEME[R.k].wall[1];
    ctx.fill(foot);
    ctx.strokeStyle = rim[0];
    ctx.lineWidth = Math.max(2, 320 / g.d);
    ctx.stroke(top);
    ctx.fillStyle = LAND;
    ctx.fill(top, 'evenodd');
  }
  /** 3D 好了：淡出後拿掉 */
  remove() {
    this.ctx = null;
    setTimeout(() => this.canvas.remove(), 900);
  }
}
