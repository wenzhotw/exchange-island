#!/usr/bin/env python3
"""從 Natural Earth 國界（npm 套件 world-atlas，公有領域）挑出會用到的國家，存成 countries.json。

    npm pack world-atlas            # 或任何方式取得 countries-50m.json、countries-10m.json
    python3 tools/pick_countries.py <world-atlas 資料夾>

要多用一個國家時：先在 regions.py 的 ZH 加上中英文名稱，再跑一次。
面積很小、會被放大顯示的地方（FINE）改用 1:10m，輪廓才夠細。
"""

import json
import sys
from pathlib import Path

from regions import ZH

FINE = {'Taiwan', 'Hong Kong', 'Singapore', 'Liechtenstein', 'Luxembourg'}


def decode(path):
    """TopoJSON → {國名: GeoJSON 幾何}。座標取到小數三位（約一百公尺）"""
    t = json.load(open(path))
    (sx, sy), (tx, ty) = t['transform']['scale'], t['transform']['translate']
    arcs = []
    for a in t['arcs']:
        x = y = 0
        line = []
        for dx, dy in a:
            x, y = x + dx, y + dy
            line.append((round(x * sx + tx, 3), round(y * sy + ty, 3)))
        arcs.append(line)

    def ring(ids):
        out = []
        for i in ids:
            a = arcs[i] if i >= 0 else arcs[~i][::-1]
            out += a[1:] if out else a
        return out

    geo = {}
    for g in t['objects']['countries']['geometries']:
        poly = [g['arcs']] if g['type'] == 'Polygon' else g.get('arcs', [])
        geo[g['properties']['name']] = dict(type='MultiPolygon', coordinates=[[ring(r) for r in p] for p in poly])
    return geo


def main():
    src = Path(sys.argv[1])
    mid, fine = decode(src / 'countries-50m.json'), decode(src / 'countries-10m.json')
    miss = [f'{z}（{n}）' for z, n in ZH.items() if n not in (fine if n in FINE else mid)]
    if miss:
        sys.exit('找不到：' + '、'.join(miss))
    out = {n: (fine if n in FINE else mid)[n] for n in sorted(ZH.values())}
    p = Path(__file__).parent / 'countries.json'
    p.write_text(json.dumps(out, separators=(',', ':')), 'utf-8')
    print(len(out), '國', p.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
