#!/usr/bin/env python3
"""由學校清單 CSV、places.txt（座標）、regions.py（島的設定）與國界，產生 js/data/geo.js 與 js/data/schools.js。

    pip install shapely pyproj numpy
    python3 tools/build_data.py

下學期換資料：覆蓋 school-list-*.csv（欄位順序不變）、補上 places.txt 裡新學校的座標，再執行一次。

geo.js 每座島（REGIONS）的欄位，座標都以島的中心 pos 為原點，x 向東、z 向南（鏡頭在南邊）：
  k／zh／en／n   代號、中文名、英文名、學校數
  pos、box        在全景中的位置；陸地範圍 [x0, z0, x1, z1]
  lands           [{c: 國家, shapes: [[外圈, 洞…], …], fill: 1}]，每一圈是 [x, z, x, z, …]。
                  fill＝填空國家（沒有姐妹校，只為了輪廓完整），合成一筆、c 留白，不計入國家數
  tier1／tier2    第一、二層平台，格式同 shapes。每國最多 3 塊大圓平台，離海岸至少 3.5 單位
  stairs          [[x, z, 方向角, 層], …]。x、z＝平台邊緣上樓梯的頂端；方向角 a＝下樓方向，(sin a, cos a) 就是 (x, z)，
                  可以直接當 rotation.y（模型正面朝 +z 往下走）；層 1＝平地到第一層，2＝第一層到第二層
  trail           [[x, z, w, …], …] 每一段步道。w＝0 陸地、1 跨海（短的架橋、長的放浮標）。
                  端點停在圓盤外緣的側面或背面，不會擋住建築正面；樓梯底下也有接過去的小段
  order           參觀順序（學校在這座島上的序號）
  marks           [{t: 造型代號, zh: 顯示名稱, x, z, r: 佔地半徑, lv: 站在第幾層, sea: 是否在海上}]
  deco            [x, z, 種類, …]。種類的個位數＝層（0、1、2）；小於 10 種樹，10 以上種花草
  props           [x, z, 朝向, 種類, …] 路邊小物。個位數＝層；十位數 0＝細高（路燈、旗竿）、1＝大件（攤車、桌椅）、2＝矮件（盆栽、木箱）
                  每一類放什麼由 js/models/props.js 依島的主題決定
另外匯出 WORLD（全景鏡頭要框住的中心與寬深）。
schools.js：SCHOOLS（上島的學校；c／city 國家與城市，cEn／cityEn 英文）、FEES（費用說明）、OFFMAP（清單裡有、但不是單一學校，不放在島上的項目）。
"""

import collections
import csv
import heapq
import json
import math
import random
import re
import sys
import warnings
from pathlib import Path

sys.dont_write_bytecode = True  # 不留下 __pycache__

import numpy as np
import shapely
from shapely import prepared
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

from regions import EN_FIX, REGIONS, ZH
from shapes import BLANK, Outline, fill, polys, raw, union

warnings.filterwarnings('ignore')
HERE = Path(__file__).parent
CSV = HERE / 'school-list-115-1.csv'
OUT = HERE.parent / 'js' / 'data'
TERM = '115-1'

def ring(co, step=0.9):
    """等距重取樣，讓倒角與描邊均勻"""
    l = LineString(co)
    n = max(8, round(l.length / step))
    pts = [l.interpolate(i / n, normalized=True) for i in range(n)]
    return [round(v, 2) for p in pts for v in (p.x, p.y)]


def enc(g, minarea=0, step=0.9):
    return [[ring(p.exterior.coords, step)] + [ring(h.coords, step) for h in p.interiors] for p in polys(g) if p.area >= minarea]


def read_places():
    out, cur = {}, None
    for l in (HERE / 'places.txt').read_text('utf-8').split('\n'):
        if l.startswith('@'):
            cur = l[1:]
        elif l and l[0] != '#':
            z, la, lo, city, en = l.split('|')
            out[z] = dict(r=cur, lat=float(la), lon=float(lo), city=city, en=en)
    return out


def read_schools():
    rows = list(csv.reader(open(CSV, encoding='utf-8-sig')))
    h = next(i for i, r in enumerate(rows) if r and r[0] == '學校中文名')
    S = collections.OrderedDict()
    one = lambda s: re.sub(r'\s*\n\s*', '\n', s.strip())
    for r in rows[h + 1 :]:
        r = r + [''] * (14 - len(r))
        raw = r[0].replace('\u200b', '').replace('巿', '市').strip()  # 清單裡的「胡志明巿」用了異體字
        if not raw or '取消' in raw:
            continue
        z = re.sub(r'\s*[(（].*?[)）]', '', raw).strip()
        m = re.search(r'[(（](.*?)[)）]', raw)
        campus = m.group(1).replace(' ', '') if m and '校區' in m.group(1) else ''
        s = S.setdefault(z, dict(zh=z, en=re.sub(r'\s+', ' ', r[1]).strip(), c=r[2].strip(), p=[]))
        req = one(r[6])
        gpa = ''
        g = re.search(r'[；;]\s*(GPA\s*.*)$', req, re.S)
        if g:
            gpa = g.group(1).strip()
            req = req[: g.start()].strip()
        s['p'].append(
            dict(
                g=r[4].strip(),
                who=one(r[5]),
                lang=req,
                gpa=gpa,
                toefl='' if r[7].strip() in ('-', '') else one(r[7]),
                n=int(re.search(r'\d+', r[8]).group()),
                dur=one(r[9]),
                start=one(r[10]),
                aid=one(r[11]),
                fee=one(r[12]),
                note=one(r[13]),
                campus=campus,
                term=r[3].strip(),
            )
        )
    off = [dict(id=f'off-{i + 1}', **S.pop(z)) for i, z in enumerate([z for z in S if '交流會' in z])]
    for o in off:
        o['en'] = EN_FIX.get(o['zh']) or titlecase(o['en'])
    return S, off


def titlecase(s):
    if s.upper() != s:
        return s
    small = {'of', 'the', 'and', 'in', 'at', 'for', 'de', 'del', 'la', 'zu'}
    keep = {'UCL', 'NUS', 'UMAP', 'UTAR', 'UKM', 'UGM', 'CUHK', 'ISC', 'ENS', 'HEC', 'IMC', 'LUISS', 'ERICA', 'ESHCC', 'UR', 'PUCP', 'OP', 'O.P.'}
    f = lambda i, w: (
        w
        if w.strip('(),;') in keep
        else w.lower() if i and w.lower() in small else re.sub(r"[^\W\d_]+('[A-Z]\b)?", lambda m: m.group()[0] + m.group()[1:].lower(), w)
    )
    return ' '.join(f(i, w) for i, w in enumerate(s.split(' ')))


def relax(pts, lands, rad, solid):
    """把同城市的學校推開：兩點至少相距 rad[i]+rad[j]，盡量留在原位附近、不掉進海裡。
    鏡頭在南邊，所以前後（z）的距離打八五折計算，等於前後排多留一點；solid＝地標，會擋視線，在學校正南方時要離更遠。
    前段帶一點抖動，才不會一起卡在海角"""
    P = [list(p) for p in pts]
    O = [tuple(p) for p in pts]
    n, rnd, N = len(P), random.Random(7), 1500
    for p in P:
        p[0] += rnd.uniform(-0.2, 0.2)
        p[1] += rnd.uniform(-0.2, 0.2)
    for it in range(N):
        k, shake = 1 - it / N * 0.4, max(0, 1 - it / 900) * 0.5
        for i in range(n):
            for j in range(i):
                dx, dz = P[i][0] - P[j][0], P[i][1] - P[j][1]
                q = 0.86
                if solid[i] != solid[j] and (dz > 0) == solid[i]:
                    q = 0.62
                d, g = math.hypot(dx, dz * q) or 0.01, rad[i] + rad[j] + 0.06
                if d < g:
                    f = (g - d) / d * k
                    a = 0.5 if solid[i] == solid[j] else 0.12 if solid[i] else 0.88  # 地標守住真實位置，學校讓開
                    P[i][0] += dx * f * a
                    P[i][1] += dz * f * a
                    P[j][0] -= dx * f * (1 - a)
                    P[j][1] -= dz * f * (1 - a)
        for i in range(n):
            if it < 900:
                for a in (0, 1):
                    P[i][a] += (O[i][a] - P[i][a]) * 0.012 + rnd.uniform(-shake, shake)
            p = Point(P[i])
            if not lands[i].contains(p):
                q = nearest_points(lands[i], p)[0]
                P[i] = [q.x, q.y]
    return P


def tour(P):
    """開放式最短路徑（最近鄰＋2-opt），從最北邊的學校開始"""
    n = len(P)
    if n < 3:
        return list(range(n))
    d = lambda a, b: math.dist(P[a], P[b])
    best = None
    for s in sorted(range(n), key=lambda i: P[i][1])[:3]:
        o, left = [s], set(range(n)) - {s}
        while left:
            q = min(left, key=lambda j: d(o[-1], j))
            o.append(q)
            left.remove(q)
        imp = True
        while imp:
            imp = False
            for i in range(1, n - 1):
                for j in range(i + 1, n):
                    a = d(o[i - 1], o[i]) + (d(o[j], o[j + 1]) if j + 1 < n else 0)
                    b = d(o[i - 1], o[j]) + (d(o[i], o[j + 1]) if j + 1 < n else 0)
                    if b < a - 1e-6:
                        o[i : j + 1] = o[i : j + 1][::-1]
                        imp = True
        L = sum(d(o[i], o[i + 1]) for i in range(n - 1))
        if not best or L < best[0]:
            best = (L, o)
    return best[1]


class Walk:
    """在島上找路：避開圓盤、建築正面與地標，跨海盡量短，走過的路比較便宜（步道會自然匯成一條）"""

    NB = [(a, b, math.hypot(a, b)) for a in range(-2, 3) for b in range(-2, 3) if (a, b) != (0, 0) and math.gcd(a, b) == 1]

    def __init__(self, land, schools, marks):
        x0, z0, x1, z1 = land.bounds
        self.o = (x0 - 3, z0 - 3)
        self.nx, self.nz = int(x1 - x0) + 7, int(z1 - z0) + 7
        X, Z = np.meshgrid(self.o[0] + np.arange(self.nx), self.o[1] + np.arange(self.nz), indexing='ij')
        self.X, self.Z, self.land, self.schools = X, Z, land, schools
        c = np.full(X.shape, 15.0)
        c[shapely.contains_xy(land, X, Z)] = 3
        c[shapely.contains_xy(land.buffer(-1.5), X, Z)] = 1
        sea = c > 9
        for x, z in schools:
            d = np.hypot(X - x, Z - z)
            c[sea & (d < 5.6)] = 40  # 橋頭離圓盤遠一點
            c[(abs(X - x) < 3) & (Z > z) & (Z - z < 6)] += 14  # 別橫過建築正面
            c[d < 3.3] = 900
        for x, z, r in marks:
            c[np.hypot(X - x, Z - z) < r + 0.9] = 900
        self.c = c

    def cell(self, p):
        return int(round(p[0] - self.o[0])), int(round(p[1] - self.o[1]))

    def block(self, area):
        self.c[shapely.contains_xy(area, self.X, self.Z)] = 900

    def find(self, A, B, own=()):
        """own＝起訖的學校；它們自己的圓盤可以走，但只能從側面或背面進出"""
        c = self.c.copy()
        for x, z in own:
            d, a = np.hypot(self.X - x, self.Z - z), np.arctan2(self.X - x, self.Z - z)
            c[(d < 3.3) & (abs(a) > 1.05)] = 1.2
        s, t = self.cell(A), self.cell(B)
        c[s] = c[t] = 1
        best, prev, q = {s: 0}, {}, [(0, s)]
        while q:
            f, u = heapq.heappop(q)
            if u == t:
                break
            g = best[u]
            if f > g + math.dist(u, t) * 0.6 + 1e-6:
                continue
            for a, b, w in self.NB:
                v = (u[0] + a, u[1] + b)
                if not (0 <= v[0] < self.nx and 0 <= v[1] < self.nz):
                    continue
                e = g + w * (c[u] + c[v]) / 2
                if e < best.get(v, 1e18):
                    best[v] = e
                    prev[v] = u
                    heapq.heappush(q, (e + math.dist(v, t) * 0.6, v))
        out = [t]
        while out[-1] != s:
            out.append(prev[out[-1]])
        for u in out:
            self.c[u] = min(self.c[u], 0.62)
        p = [(self.o[0] + u[0], self.o[1] + u[1]) for u in out[::-1]]
        return self.smooth([tuple(A)] + p[1:-1] + [tuple(B)], own)

    def smooth(self, p, own):
        for _ in range(3):
            l = LineString(p)
            n = max(3, round(l.length / 1.1))
            p = [l.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)]
            mid = [tuple((p[i - 1][k] + 2 * p[i][k] + p[i + 1][k]) / 4 for k in (0, 1)) for i in range(1, len(p) - 1)]
            p = [p[0]] + mid + [p[-1]]
        p = [q for q in p if all(math.dist(q, s) > 2.2 for s in own)] or p
        w = [int(not self.land.contains(Point(q))) for q in p]
        i = 0
        while i < len(p):  # 跨海的一段拉直，橋才不會彎來彎去
            j = i
            while j + 1 < len(p) and w[j + 1] == w[i]:
                j += 1
            if w[i] and i and j + 1 < len(p):
                a, b = p[i - 1], p[j + 1]
                for k in range(i, j + 1):
                    t = (k - i + 1) / (j - i + 2)
                    p[k] = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            i = j + 1
        return [(x, z, f) for (x, z), f in zip(p, w)]


def scatter(area, d, seed):
    """泊松圓盤撒點（植物、小物）"""
    if area.is_empty:
        return []
    rnd, pa, cell, grid, out = random.Random(seed), prepared.prep(area), d / math.sqrt(2), {}, []
    x0, z0, x1, z1 = area.bounds
    for _ in range(int((x1 - x0) * (z1 - z0) / d / d * 14)):
        x, z = rnd.uniform(x0, x1), rnd.uniform(z0, z1)
        gx, gz = int(x / cell), int(z / cell)
        near = [grid[k] for k in ((gx + i, gz + j) for i in range(-2, 3) for j in range(-2, 3)) if k in grid]
        if all(math.dist((x, z), q) >= d for q in near) and pa.contains(Point(x, z)):
            grid[(gx, gz)] = (x, z)
            out.append((x, z))
    return out


def grove(area, d, seed, most=4, skip=0.25, near=2.0):
    """樹一叢一叢種：先撒叢的中心，每叢 2 到 most 棵，中間留出草地"""
    rnd, pa, out = random.Random(seed), prepared.prep(area), []
    for x, z in scatter(area, d, seed):
        if rnd.random() < skip:
            continue
        a0 = rnd.uniform(0, 6.28)
        for i in range(rnd.randint(1, most)):
            a, r = a0 + i * 2.2, 0 if not i else near + rnd.random() * 0.5
            p = (x + math.cos(a) * r, z + math.sin(a) * r)
            if pa.contains(Point(p)) and all(math.dist(p, q) > near - 0.1 for q in out):
                out.append(p)
    return out


def clumps(area, d, seed):
    """花一小片一小片開：每片 2 到 4 叢，片與片之間留草地"""
    rnd, pa, out = random.Random(seed), prepared.prep(area), []
    for x, z in scatter(area, d, seed):
        a0 = rnd.uniform(0, 6.28)
        for i in range(rnd.randint(2, 4)):
            p = (x + math.cos(a0 + i * 2.1) * (1.5 if i else 0), z + math.sin(a0 + i * 2.1) * (1.3 if i else 0))
            if pa.contains(Point(p)):
                out.append(p)
    return out


def terraces(country, avoid, marks):
    """在一個國家裡找出最多 3 塊大圓平台。窄於 8 單位的條狀不要；放得下的地標就站在平台上，放不下的讓開"""
    out = []
    for edge, R, least in ((3.5, 5.2, 150), (3.5, 4.0, 62), (2.6, 3.2, 38)):
        room = country.buffer(-edge).difference(avoid)
        big = [p for p in polys(room.buffer(-R).buffer(R, 16)) if p.area > least]
        for x, z, r in marks:
            spot = Point(x, z).buffer(r + 1.3)
            keep = []
            for p in big:
                if p.contains(spot) or not p.intersects(spot):
                    keep.append(p)
                else:
                    gate = box(x - r - 0.5, z, x + r + 0.5, z + r + 5)
                    keep += [q for q in polys(p.difference(spot.union(gate)).buffer(-R).buffer(R, 16)) if q.area > least]
            big = keep
        out = [Polygon(p.exterior) for p in sorted(big, key=lambda p: -p.area)[:3]]
        out = [p for p in out if p.area > out[0].area * 0.12 or p.area > 190]
        if out:
            break
    return out


def upper(t, marks):
    """第二層：只在最大的平台上放一塊，偏北（遠離鏡頭），不超過下層的四成"""
    if t.area < 420:
        return None
    clear = [Point(x, z).buffer(r + 1.4).union(box(x - r - 0.6, z, x + r + 0.6, z + r + 6)) for x, z, r in marks]
    room = t.buffer(-3.6).difference(unary_union(clear)) if clear else t.buffer(-3.6)
    x0, z0, x1, z1 = t.bounds
    for cut in (0.62, 0.52, 0.44, 0.36):
        c = room.intersection(box(x0, z0, x1, z0 + (z1 - z0) * cut)).buffer(-4.2).buffer(4.2, 16)
        c = max(polys(c), key=lambda p: p.area, default=None)
        if c is not None and 70 < c.area < t.area * 0.42:
            return Polygon(c.exterior)
    return None


def stairs(t, ground, solid, goal, level, count):
    """沿平台邊緣找適合架樓梯的位置：盡量朝南（鏡頭看得到）、靠近步道、前面有空地。回傳 [[x, z, 方向角, 層], …]"""
    ring_, out, cand = t.exterior, [], []
    n = max(12, int(ring_.length / 0.7))
    pt = [ring_.interpolate(i / n, normalized=True).coords[0] for i in range(n)]
    for i in range(n):
        (ax, az), (x, z), (bx, bz) = pt[i - 2], pt[i], pt[(i + 2) % n]
        l = math.hypot(bx - ax, bz - az) or 1
        nx, nz = (bz - az) / l, -(bx - ax) / l
        if t.contains(Point(x + nx * 0.3, z + nz * 0.3)):
            nx, nz = -nx, -nz
        run = LineString([(x + nx * 0.4, z + nz * 0.4), (x + nx * 3.4, z + nz * 3.4)]).buffer(1.5)
        if ground.contains(run) and not solid.intersects(run):
            foot = Point(x + nx * 3.6, z + nz * 3.6)
            cand.append((goal.distance(foot) * 0.7 + 7 * (1 - nz), x, z, math.atan2(nx, nz)))
    for _, x, z, a in sorted(cand):
        if len(out) < count and all(math.dist((x, z), q[:2]) > 22 for q in out):
            out.append([round(x, 2), round(z, 2), round(a, 3), level])
    return out


def furnish(P, MK, lines, areas, busy, seed, tight, tall=0.45, most=90):
    """路邊小物：成群擺，其餘留白。每座島不超過 most 件，順序是
    1. 一到兩處小市集（三件大的圍成弧形，配幾件矮的），選離學校與地標最遠的空地
    2. 每所學校圓盤旁一組：同一側兩件矮的靠在一起，或一件矮的配一盞燈；左右交替
    3. 地太小、前面還是空的學校：放寬到 tight（只避開步道中線與圓盤），補一件矮的
    areas＝[(可以放的範圍, 層), …]；busy＝不能壓到的東西。回傳 [(x, z, 朝向, 種類), …]"""
    rnd, out, size = random.Random(seed), [], (tall, 1.15, 0.55)
    fast = [(prepared.prep(a), lv) for a, lv in areas if not a.is_empty]
    ban = prepared.prep(busy)

    def put(x, z, kind, a, tight=0.1):
        r = size[kind]
        spot = Point(x, z).buffer(r)
        lv = next((lv for area, lv in fast if area.contains(spot)), None)
        if lv is None or len(out) >= most or ban.intersects(spot):
            return False
        if any(math.dist((x, z), q[:2]) < r + size[q[3] // 10] + tight for q in out):
            return False
        if not kind and any(q[3] < 10 and math.dist((x, z), q[:2]) < 7 for q in out):  # 路燈不要兩盞擠在一起
            return False
        out.append((x, z, a, kind * 10 + lv))
        return True

    # 市集：開口朝南，看得到正面
    open_ = areas[0][0].buffer(-2.2)
    solid = [p for p in P] + [p for p, _ in MK]
    seats = sorted(scatter(open_, 4, seed), key=lambda q: -min([math.dist(q, s) for s in solid] + [30]) + 0.25 * (lines and min(l.distance(Point(q)) for l in lines) or 0))
    fairs = []
    for x, z in seats:
        if len(fairs) == (2 if len(P) > 12 else 1):
            break
        if all(math.dist((x, z), f) > 34 for f in fairs) and all(math.dist((x, z), s) > 7.5 for s in solid):
            n = len(out)
            got = sum(put(x + dx, z + dz, 1, a) for dx, dz, a in ((0, -1.5, 0), (-2.7, -0.5, 0.45), (2.7, -0.5, -0.45)))
            if got < 3:
                del out[n:]
                continue
            fairs.append((x, z))
            for dx, dz in ((-1.5, 1.3), (1.4, 1.5), (0.2, 2.2)):
                put(x + dx, z + dz, 2, rnd.uniform(-0.4, 0.4))
            put(x + 4.4, z + 0.6, 0, 0)

    # 學校圓盤旁：先輪一圈每校一組，還有額度再補另一側
    side = {i: rnd.choice((-1, 1)) for i in range(len(P))}
    for turn in (1, -1):
        for i, (x, z) in enumerate(P):
            if turn < 0 and rnd.random() < 0.45:
                continue  # 有些學校只留一側，另一側空著
            for n in range(90):
                wide = n // 30  # 原本那側放不下就換邊，再不行就放遠一點
                s = side[i] * turn * (1 if n % 60 < 30 else -1)
                cx, cz = x + s * rnd.uniform(2.4, 4.4 + wide * 0.6), z + rnd.uniform(1.0 - wide * 0.8, 4.4 + wide * 0.8)
                if put(cx, cz, 2, rnd.uniform(-0.3, 0.3) - 0.3 * s):
                    lamp = (i + (turn < 0)) % 3 == 0
                    for _ in range(12):  # 緊靠著第一件，自然成一組
                        a = rnd.uniform(0, 6.28)
                        if put(cx + math.cos(a) * 1.25, cz + math.sin(a) * 1.1, 0 if lamp else 2, rnd.uniform(-0.3, 0.3) - 0.3 * s, 0.02):
                            break
                    break
    small, ring = prepared.prep(tight), [(r, a) for r in (3.1, 3.5, 4.0, 4.6, 5.3) for a in (0.75, -0.75, 1.0, -1.0, 0.5, -0.5, 1.25, -1.25, 0.25, -0.25, 1.45, -1.45)]
    for x, z in P:
        if len(out) >= most or any(abs(q[0] - x) < 6 and 0 < q[1] - z < 6 for q in out):
            continue
        for r, a in ring:
            cx, cz = x + r * math.sin(a), z + r * math.cos(a)
            lv = next((lv for area, lv in fast if area.contains(Point(cx, cz))), None)
            if lv is not None and small.contains(Point(cx, cz).buffer(0.42)) and all(math.dist((cx, cz), q[:2]) > size[q[3] // 10] + 0.5 for q in out):
                out.append((cx, cz, -a * 0.4, 20 + lv))
                break
    return out


def island(R, places, S):
    """蓋一座島：回傳 geo.js 的一筆，以及這座島上的學校"""
    o = Outline(R)
    L, land, whole = o.L, o.land, fill(o.land.buffer(0.5).buffer(-0.5), 40)

    # ── 學校與地標的位置
    names, marks = [z for z in S if places[z]['r'] == R['key']], R.get('marks', [])
    pts, lims, isles = [], [], {c: polys(L[c]) for c in L}
    coast = land.buffer(6.4).difference(land.buffer(4.2))  # 海上地標擺在岸邊淺灘外側

    def inside(c, p, ds, least, far=1e9):
        """只能留在自己的國家裡：由大到小試幾種離岸距離。國界不算岸，靠近也沒關係。far＝離真實位置最多多遠"""
        isl = min(isles[c], key=lambda s: s.distance(Point(p)))
        return next((l for l in (whole.buffer(-d).intersection(isl.buffer(-0.4)) for d in ds) if l.area > least and l.distance(Point(p)) < far), isl.buffer(-0.7))

    for z in names:
        q, c = places[z], S[z]['c']
        p = o.place(c, q['lon'], q['lat'])
        if L[c].distance(Point(p)) > 3:
            print('座標離島太遠', z, p)
        pts.append(p)
        lims.append(inside(c, p, (2.9, 2.5, 2.1, 1.6), 5))
    for t, zh, lon, lat, r, *sea in marks:
        c = min(R['c'], key=lambda c: raw(R, c).distance(Point(lon, lat)))
        p = o.place(c, lon, lat)
        pts.append(p)
        if sea == ['strait']:  # 海峽裡：真實位置旁邊、離兩岸最遠的水面
            lims.append(Point(max(((x, z) for x, z in scatter(Point(p).buffer(3.6), 0.35, 9)), key=lambda q: land.distance(Point(q)) - math.dist(q, p) * 0.12)).buffer(0.3))
        else:
            lims.append(coast if sea else inside(c, p, (r + 1.2, r, r * 0.7, 1.2), 1, 6))
    n = len(names)
    rad = [R['gap'] / 2] * n + [m[4] + 1 if m[5:] == ('strait',) else max(m[4] + 2, 5.2) for m in marks]
    A = relax(pts, lims, rad, [False] * n + [True] * len(marks)) if pts else []
    P, MK = A[:n], A[n:]
    solid = [(*p, m[4]) for p, m in zip(MK, marks) if len(m) < 6]

    # ── 步道
    order, walk = tour(P), Walk(whole, P, solid)
    segs = [walk.find(P[a], P[b], (P[a], P[b])) for a, b in zip(order, order[1:])]
    lines = [LineString([q[:2] for q in s]) for s in segs if len(s) > 1]

    # ── 平台：避開圓盤、步道，學校南側 6 單位內不放
    keep = [Point(p).buffer(3.3) for p in P] + [box(p[0] - 3, p[1], p[0] + 3, p[1] + R.get('open', 6.4)) for p in P] + [l.buffer(1.7) for l in lines]
    clear = unary_union(keep) if keep else Polygon()
    t1 = sorted((t for c in L for g in isles[c] if g.area > 150 for t in terraces(g, clear, solid)), key=lambda t: -t.area)[: R.get('hill', 8)]
    t2 = [u for u in (upper(t, [m for m in solid if t.contains(Point(m[:2]))]) for t in t1) if u is not None][:1]  # 第二層每座島最多一塊
    lv = [sum(any(t.contains(Point(p)) for t in T) for T in (t1, t2)) for p in MK]
    top = unary_union(t1) if t1 else Polygon()

    # ── 樓梯，以及從樓梯底接回步道的小路
    disc = unary_union(
        [Point(p).buffer(2.4) for p in P] + [Point(x, z).buffer(r + 0.3) for (x, z, r), v in zip(solid, lv) if not v] + [Point(0, 9e3).buffer(1)]
    )
    goal = unary_union(lines) if lines else Point(*(MK[0] if MK else (0, 0)))
    ST = []
    for t in t1:
        others = unary_union([disc] + [o.buffer(0.5) for o in t1 if o is not t])
        ST += stairs(t, whole.buffer(-0.7), others, goal, 1, 2 if t.exterior.length > 75 else 1)
    for u in t2:
        blockers = unary_union([Point(x, z).buffer(r + 0.3) for x, z, r in solid] + [Point(0, 9e3).buffer(1)])
        ST += stairs(u, top.buffer(-0.6), blockers, Point(u.centroid.x, u.bounds[3] + 8), 2, 1)
    walk.block(top.buffer(0.7))
    for x, z, a, l in ST:
        if l == 1 and lines:
            foot = (x + math.sin(a) * 3.4, z + math.cos(a) * 3.4)
            hit = nearest_points(goal, Point(foot))[0]
            if hit.distance(Point(foot)) > 1.6:
                s = walk.find((hit.x, hit.y), foot)
                if not any(q[2] for q in s) and len(s) > 2:
                    segs.append(s)
                    lines.append(LineString([q[:2] for q in s]))

    # ── 植物：樹成叢、花成簇，學校與地標正前方只留矮花
    walkway = unary_union(
        [l.buffer(1.5) for l in lines]
        + [LineString([(x, z), (x + math.sin(a) * 4, z + math.cos(a) * 4)]).buffer(2) for x, z, a, _ in ST]
        + [Point(0, 9e3).buffer(1)]
    )
    spot = unary_union([Point(p).buffer(2.7) for p in P] + [Point(p).buffer(m[4] + 0.6) for p, m in zip(MK, marks)] + [Point(0, 9e3).buffer(1)])
    front = unary_union(
        [box(p[0] - 3.4, p[1], p[0] + 3.4, p[1] + 9) for p in P]
        + [box(p[0] - m[4], p[1], p[0] + m[4], p[1] + m[4] + 7) for p, m in zip(MK, marks)]
        + [Point(0, 9e3).buffer(1)]
    )
    high = unary_union(t2) if t2 else Polygon()
    busy = unary_union(
        [walkway.buffer(-0.75), spot.buffer(-0.2), top.boundary.buffer(0.8), high.boundary.buffer(0.8)] + [box(p[0] - 1.4, p[1], p[0] + 1.4, p[1] + 4.6) for p in P]
    )
    areas = [(whole.buffer(-0.9).difference(top), 0), (top.difference(high), 1), (high, 2)]
    rim = unary_union(
        [l.buffer(0.95) for l in lines]
        + [Point(p).buffer(2.45) for p in P]
        + [Point(p).buffer(m[4] + 0.2) for p, m in zip(MK, marks)]
        + [top.boundary.buffer(0.6), high.boundary.buffer(0.6), Point(0, 9e3).buffer(1)]
    )
    props = furnish(P, [(p, m[4]) for p, m in zip(MK, marks) if len(m) < 6], lines, areas, busy, 5, whole.buffer(-0.7).difference(rim), R.get('tall', 0.45))
    spot = spot.union(unary_union([Point(q[:2]).buffer(0.9 + 0.5 * (q[3] // 10 == 1)) for q in props] + [Point(0, 9e3).buffer(1)]))
    flat = land.buffer(-1.3).difference(top.buffer(1.0)).difference(walkway).difference(spot)
    mid = top.buffer(-1.5).difference(high.buffer(1.1)).difference(spot).difference(walkway)
    up = high.buffer(-1.5).difference(spot).difference(walkway)
    away = unary_union([spot.buffer(1.3), front])
    blank, d = L.get(BLANK, Polygon()), R.get('tree', 6.2)
    nb = R.get('grove', 2.0)
    deco = [(*p, 0) for p in grove(flat.difference(away).difference(blank), d, 1, 3, 0.15, nb) + grove(flat.difference(away).intersection(blank), d * 1.4, 1, 3, near=nb)]
    deco += [(*p, 1) for p in grove(mid.difference(away), d + 0.4, 2, 4, 0.15, nb)] + [(*p, 2) for p in grove(up.difference(away), d + 0.2, 3)]
    trees = unary_union([Point(p[:2]).buffer(1.5) for p in deco] + [Point(0, 9e3).buffer(1)])
    for a, l, q in ((flat, 10, 4.4), (mid, 11, 5.0), (up, 12, 5.0)):
        deco += [(*p, l) for p in clumps(a.difference(trees), q * 2.1, 4 + l)]
    row = lambda T: enc(MultiPolygon(T)) if T else []
    g = dict(
        k=R['key'],
        zh=R['zh'],
        en=R['en'],
        pos=R['pos'],
        box=[round(v, 1) for v in land.bounds],
        n=n,
        lands=[dict(c=c, shapes=enc(g), **(dict(fill=1) if c == BLANK else {})) for c, g in L.items()],
        tier1=row(t1),
        tier2=row(t2),
        stairs=ST,
        trail=[[round(v, 2) if i < 2 else v for q in s for i, v in enumerate(q)] for s in segs],
        order=order,
        marks=[dict(t=m[0], zh=m[1], x=round(p[0], 2), z=round(p[1], 2), r=m[4], lv=v, sea=int(len(m) > 5)) for m, p, v in zip(marks, MK, lv)],
        deco=[round(v, 2) if i < 2 else v for d in deco for i, v in enumerate(d)],
        props=[round(v, 2) for q in props for v in q],
    )
    sch = [
        dict(
            id=f"{R['key']}-{i + 1}",
            zh=z,
            en=EN_FIX.get(z) or titlecase(S[z]['en']),
            c=S[z]['c'],
            city=places[z]['city'],
            cEn={'美國': 'United States', '韓國': 'South Korea', '捷克': 'Czechia', '土耳其': 'Türkiye'}.get(S[z]['c'], ZH[S[z]['c']]),
            cityEn=places[z]['en'],
            r=R['key'],
            x=round(P[i][0], 2),
            z=round(P[i][1], 2),
            step=order.index(i) + 1,
            p=S[z]['p'],
        )
        for i, z in enumerate(names)
    ]
    drift = sorted(((math.dist(a, b), z) for a, b, z in zip(A, pts, names + [m[1] for m in marks])), reverse=True)[:3]
    gap = min((math.dist(a, b) for i, a in enumerate(P) for b in P[:i]), default=0)
    far = min((math.dist(a, m) for a in P for m in MK), default=0)
    print(
        f"{R['key']:9s} 學校 {n:2d}  平台 {len(t1)}/{len(t2)}  樓梯 {len(ST)}  樹 {sum(d[2] < 10 for d in deco):3d} 花 {sum(d[2] > 9 for d in deco):3d}  "
        f"地標 {len(MK)}（平台上 {sum(v > 0 for v in lv)}）  學校最近 {gap:.1f}  離地標最近 {far:.1f}  "
        f"小物 {len(props)}\n{'':10s}被推開最遠：{'、'.join(f'{z} {d:.1f}' for d, z in drift)}"
    )
    return g, sch


def main():
    places, (S, off) = read_places(), read_schools()
    miss = [z for z in S if z not in places] + [z for z in places if z not in S]
    if miss:
        sys.exit('座標表與清單對不上：' + '、'.join(miss))
    only = sys.argv[1:]  # 除錯用：build_data.py japan 只試算一座島，不寫檔
    geo, schools = [], []
    for R in REGIONS:
        if not only or R['key'] in only:
            g, s = island(R, places, S)
            geo.append(g)
            schools += s
    if only:
        json.dump(dict(geo=geo, schools=schools), open('/tmp/geo.json', 'w'))
        return
    every = [p for s in schools + off for p in s['p']]
    fees = sorted({p['fee'] for p in every})
    for p in every:
        p['fee'] = fees.index(p['fee'])
    B = [[g['pos'][i % 2] + g['box'][i] for i in range(4)] for g in geo]
    x0, z0, x1, z1 = (h(v) for h, v in zip((min, min, max, max), zip(*B)))
    world = dict(x=round((x0 + x1) / 2), z=round((z0 + z1) / 2 + 8), w=round(x1 - x0 + 24), h=round(z1 - z0 + 34))  # 下緣多留一條給島名標籤
    print('全景', world, '範圍', [round(v) for v in (x0, z0, x1, z1)])
    j = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
    OUT.mkdir(parents=True, exist_ok=True)
    note = '// 由 tools/build_data.py 產生，請勿手改。'
    rows = lambda L: '[\n' + ',\n'.join(j(x) for x in L) + '\n];\n'
    (OUT / 'geo.js').write_text(
        note + '欄位說明在該檔開頭。國界：Natural Earth 1:50m（公有領域）\n'
        f'export const REGIONS = {rows(geo)}// 全景鏡頭要框住的範圍（中心 x、z 與寬、深）\nexport const WORLD = {j(world)};\n',
        'utf-8',
    )
    (OUT / 'schools.js').write_text(
        f"{note}來源：國合處 {TERM} 交換甄試學校清單\nexport const TERM = '{TERM}';\nexport const FEES = {j(fees)};\n"
        f'export const SCHOOLS = {rows(schools)}// 清單裡有、但不是單一學校，不放在島上\nexport const OFFMAP = {rows(off)}',
        'utf-8',
    )
    count = lambda L: (len(L), sum(len(s['p']) for s in L), sum(p['n'] for s in L for p in s['p']))
    print('上島：學校、方案、名額', count(schools), '不上島', count(off))


if __name__ == '__main__':
    main()
