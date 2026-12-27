"""把真實國界變成玩具島的輪廓。輪廓「認得出是哪裡」優先於圓滑：

1. 國界投影到平面，擁擠的城市附近用 swell 平滑放大（整張圖一起變形，國界仍然密合）。
2. 相連的國家先合成一塊陸地，整塊加寬、修圓，海峽兩岸至少隔 gap 單位。
3. 最後才沿國界切開。fill 是填空國家：沒有姐妹校，只為了讓半島和大陸的輪廓完整。
"""

import json
import math
from pathlib import Path

from pyproj import Proj
from shapely import affinity
from shapely.geometry import MultiPolygon, Point, Polygon, box, shape
from shapely.ops import transform, unary_union

from regions import ZH

NE = {n: shape(g).buffer(0) for n, g in json.load(open(Path(__file__).parent / 'countries.json')).items()}

BLANK = ''  # 填空國家合成一塊，國名留白
polys = lambda g: [] if g.is_empty else [g] if g.geom_type == 'Polygon' else [p for p in g.geoms if p.geom_type == 'Polygon']
union = lambda gs: unary_union(list(gs)) if gs else Polygon()


def fill(g, hole):
    """補掉面積小於 hole 的洞（湖、內海、步道圍出來的小縫）"""
    return MultiPolygon([Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area >= hole]) for p in polys(g)])


def soft(g, r, bay=0):
    """圓角：先補掉窄灣、再磨掉尖刺，比 2r 細的才會消失。bay＝窄於 2 倍 bay 的海灣也填平，兩岸的收邊才不會擠在一起"""
    c = max(r, bay)
    return g.buffer(c, 6).buffer(-c - r, 6).buffer(r, 6)


def raw(R, c):
    g = NE[ZH[c]]
    return g.intersection(box(*R['clip'][c])) if c in R.get('clip', {}) else g


class Outline:
    """一座島的輪廓。L：國家 → 陸地；land：全部陸地；place(國家, 經度, 緯度) → 島上座標"""

    def __init__(self, R):
        self.R, self.names = R, R['c'] + R.get('fill', [])
        geo = {c: raw(R, c) for c in self.names}
        b = union(geo.values()).bounds
        if 'proj' in R:
            pr = Proj(R['proj'])
            self.flat = lambda x, y: tuple(v / 111000 for v in pr(x, y))
        else:
            kx = math.cos(math.radians(R.get('lat', (b[1] + b[3]) / 2)))
            self.flat = lambda x, y: (x * kx, y)
        self.swell = [(*self.flat(lon, lat), w, s) for lon, lat, w, s in R.get('swell', [])]
        self.k, self.o = R['k'], (0, 0)
        self.tweak = {c: (s, *self.warp(*pivot), dx, dz) for cs, s, pivot, dx, dz in R.get('tweak', []) for c in cs}

        pieces = []  # [(國家, 多邊形, 位移)]
        for c in self.names:
            for p in polys(geo[c]):
                q = transform(lambda xs, ys, z=None: tuple(zip(*(self.point(c, x, y) for x, y in zip(xs, ys)))), p.segmentize(0.25)).buffer(0)
                off = next((d for area, *d in R.get('move', []) if box(*area).contains(p.representative_point())), (0, 0))
                pieces += [(c, affinity.translate(x, *off), off) for x in polys(q)]
        pieces = [(BLANK if c in R.get('fill', []) else c, p, off) for c, p, off in pieces]
        self.pieces, self.names = pieces, R['c'] + [BLANK] * bool(R.get('fill'))
        self.cut(self.masses())
        x0, z0, x1, z1 = self.land.bounds
        self.o = ((x0 + x1) / 2, (z0 + z1) / 2)
        back = lambda g: affinity.translate(g, -self.o[0], -self.o[1])
        self.L = {c: MultiPolygon(polys(back(g))) for c, g in self.L.items()}
        self.land = back(self.land)
        self.pieces = [(c, back(p), off) for c, p, off in pieces]

    def warp(self, lon, lat):
        """投影後的度數座標；swell 的中心附近平滑放大，遠處不受影響"""
        x, y = self.flat(lon, lat)
        dx = dy = 0
        for cx, cy, w, s in self.swell:
            f = w * math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s))
            dx, dy = dx + (x - cx) * f, dy + (y - cy) * f
        return x + dx, y + dy

    def point(self, c, lon, lat):
        x, y = self.warp(lon, lat)
        s, px, py, dx, dz = self.tweak.get(c, (1, 0, 0, 0, 0))
        return ((x - px) * s + px) * self.k + dx - self.o[0], -((y - py) * s + py) * self.k + dz - self.o[1]

    def place(self, c, lon, lat):
        """真實經緯度 → 島上座標（含所在陸塊的位移）"""
        x, z = self.point(c, lon, lat)
        off = min((p for p in self.pieces if p[0] == c), key=lambda p: affinity.translate(p[1], -p[2][0], -p[2][1]).distance(Point(x, z)))[2]
        return x + off[0], z + off[1]

    def masses(self):
        """相連的陸塊合成一塊，加寬、修圓，再把海峽撥開。回傳 [(整塊, [片的編號])]"""
        R, P = self.R, self.pieces
        fat = lambda g: next((w for lon, lat, w, *own in self.R.get('fat', []) if any(c in (own or [c]) and self.near(c, lon, lat, p) for c, p in g)), R.get('wide', 0.2))
        body, left = [], list(range(len(P)))
        while left:
            grp, todo = [], [left.pop(0)]
            while todo:
                i = todo.pop()
                grp.append(i)
                hit = [j for j in left if P[j][1].distance(P[i][1]) < 0.02]
                left = [j for j in left if j not in hit]
                todo += hit
            g = union([P[i][1].buffer(0.03) for i in grp])
            w = fat([(P[i][0], P[i][1]) for i in grp])
            if g.area >= R['min'] or any(P[i][0] in self.tweak for i in grp):
                body.append((g, w, grp))
        out, gap = [], R.get('gap_sea', 1.5)
        for g, w, grp in sorted(body, key=lambda b: b[0].area):
            m = soft(fill(g, 40).simplify(0.1).buffer(w), R['r'], R.get('bay', 0.8))
            m = m.difference(union([h.buffer(gap * 0.75) for h, _, o in body if o is not grp])).difference(union([o.buffer(gap) for o, _ in out]))
            m = MultiPolygon([p for p in polys(m.buffer(-0.3).buffer(0.3)) if p.area > min(1.5, R['min'])])
            if not m.is_empty:
                out.append((fill(m, 40), grp))
        return out

    def near(self, c, lon, lat, p):
        return p.distance(Point(self.point(c, lon, lat))) < 0.5

    def cut(self, masses):
        """沿國界切開：小國先拿，剩下的碎片給相鄰最近的國家"""
        got = {c: [] for c in self.names}
        for m, grp in masses:
            ids, taken = sorted(grp, key=lambda i: self.pieces[i][1].area), Polygon()
            own = {}
            for i in ids:
                c, p, _ = self.pieces[i]
                own[i] = m.intersection(soft(p.buffer(0.05), 0.35).buffer(0.3 if len(ids) > 1 else 9)).difference(taken)
                taken = union([taken, own[i]])
            for bit in polys(m.difference(taken)):
                i = min(ids, key=lambda i: self.pieces[i][1].distance(bit.representative_point()))
                own[i] = union([own[i], bit])
            for i in ids:
                got[self.pieces[i][0]].append(own[i].buffer(0.01))
        self.L = {}
        for c in self.names:
            g = fill(union(got[c]).buffer(-0.45).buffer(0.45).intersection(union([m for m, _ in masses])), 40)
            self.L[c] = MultiPolygon([p for p in polys(g) if p.area > 1])
        order = sorted((c for c in self.names if not self.L[c].is_empty), key=lambda c: self.L[c].area)
        self.whole = union([m for m, _ in masses])
        for a, c in enumerate(order):  # 相鄰國家之間留一條細縫（約 0.2），art 會種成花圃
            self.L[c] = self.L[c].difference(union([self.L[d].buffer(0.1) for d in order[:a]])).buffer(-0.1).buffer(0.02)
        self.L = {c: g for c, g in self.L.items() if not g.is_empty}
        self.land = union(self.L.values())
