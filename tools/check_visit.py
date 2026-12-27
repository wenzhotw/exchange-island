#!/usr/bin/env python3
"""用一般訪客的方式走一遍網站：載入、登島、點學校、上一頁、搜尋、轉向、連點、展場巡島。任何錯誤都會列出來。

    python3 tools/check_visit.py             # 走一遍，約 3 到 5 分鐘（沒有顯示卡的機器）
    python3 tools/check_visit.py --keep      # 每一步留截圖在 /tmp/visit

截圖用的 ?shot 會一次蓋完所有島，很多問題只在分段載入時才會發生，所以交件前一定要跑這支。
"""
import pathlib
import sys

from localsite import site, watch

KEEP = '--keep' in sys.argv
OUT = pathlib.Path('/tmp/visit')
WIDE, PHONE = {'width': 1280, 'height': 760}, {'width': 390, 'height': 844}
bad = []


class Visitor:
    """一位訪客：開一個新視窗，做事，看結果"""

    def __init__(self, browser, base, name, view=WIDE, query='', at='', touch=False, **extra):
        self.name, self.n = name, 0
        self.context = browser.new_context(viewport=view, has_touch=touch, is_mobile=touch, **extra)
        self.page = self.context.new_page()
        self.errors = watch(self.page)
        self.page.goto(f'{base}?debug{query}#{at}')

    def __enter__(self):
        return self

    def __exit__(self, kind, error, _):
        if error:
            self.fail(f'做到一半停住：{str(error)[:300]}')
        for e in self.errors:
            self.fail(e)
        self.context.close()
        print('  走完', self.name)
        return True

    def fail(self, what):
        bad.append(f'{self.name}：{what}')
        print('  ✗', what)

    def want(self, what, js, arg=None, wait=20000):
        """等到 js 成立；等不到就記下來"""
        try:
            self.page.wait_for_function(js, arg=arg, timeout=wait)
        except Exception:
            now = self.page.evaluate('[location.hash, document.body.className, document.body.dataset.mode].join(" ")')
            self.fail(f'{what}（現在是 {now}）')
        if KEEP:
            self.n += 1
            self.page.screenshot(path=str(OUT / f'{self.name}-{self.n}.png'))

    def framed(self):
        """鏡頭留給看板的空間，要和看板真正佔的一樣大，島才不會被蓋住"""
        self.want('鏡頭沒有避開看板', """() => {
          const b = document.querySelector('#panel').getBoundingClientRect(), { pad } = __app.view, tall = document.body.classList.contains('tall');
          return Math.abs(tall ? innerHeight - b.top - pad.b : innerWidth - b.left - pad.r) < 8;
        }""", wait=5000)

    def swipe(self, x, y, to, hold=0):
        """手指從 (x, y) 直直滑到高度 to"""
        cdp = self.context.new_cdp_session(self.page)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
        for i in range(1, 11):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y + (to - y) * i / 10}]})
            self.page.wait_for_timeout(16)
        self.page.wait_for_timeout(hold)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        cdp.detach()

    def sheet(self, size):
        self.want(f'看板應該停在 {size}', """s => {
          const p = document.querySelector('#panel'), { ui } = __app; // 等它動完再做下一步
          return p.dataset.size === s && Math.abs(innerHeight - p.getBoundingClientRect().top - ui[s] * ui.zoom) < 3;
        }""", size, wait=5000)

    def at(self, mode, spot=''):
        self.want(f'應該在 {mode} {spot}', '([m, h]) => document.body.dataset.mode === m && location.hash === h', [mode, spot and '#' + spot])

    def ready(self):
        self.want('第一座島沒有出現', "() => document.body.classList.contains('ready')", wait=60000)

    def built(self):
        self.want('島沒有全部蓋完', 'window.__ready === true', wait=240000)

    def sign(self, text):
        """點地圖上的牌子。等運鏡停下來、牌子不再移動才點"""
        self.want(f'地圖上沒有出現「{text}」的牌子', """t => {
          const e = [...document.querySelectorAll('.lb:not(.off)')].find(e => e.textContent.startsWith(t)), at = e?.style.transform;
          const same = at && window.__at === at && !__app.view.goal;
          window.__at = at;
          return same;
        }""", text, wait=30000)
        box = self.page.evaluate("""t => {
          const e = [...document.querySelectorAll('.lb:not(.off)')].find(e => e.textContent.startsWith(t));
          const b = e?.getBoundingClientRect();
          return b && [b.x + b.width / 2, b.y + b.height / 2];
        }""", text)
        if not box:
            return self.fail(f'地圖上找不到「{text}」的牌子')
        (self.page.touchscreen.tap if self.context.pages[0].evaluate('navigator.maxTouchPoints') else self.page.mouse.click)(*box)


def main():
    if KEEP:
        OUT.mkdir(exist_ok=True)
    with site() as (browser, base):
        with Visitor(browser, base, '第一次來') as v:
            v.want('3D 出現前畫面是空的', """() => {
              const c = document.querySelector('#sketch');
              return c && c.width > 300 && document.querySelector('#logo img').naturalWidth && document.querySelector('#sum b');
            }""", wait=3000)
            v.ready()
            v.sign('日本')
            v.at('isle', 'japan')
            v.page.click('.ls button[data-a=japan-3]')
            v.at('card', 'japan-3')
            v.want('迎賓佈置沒有出現', "() => __app.party.live.some(t => t.gone === null && t.mesh.scale.x > 0.9)")
            v.page.click('.nav button:last-child')
            v.want('下一站沒有換', "() => document.body.dataset.mode === 'card' && location.hash !== '#japan-3'")
            v.page.go_back()
            v.at('isle', 'japan')
            v.page.keyboard.press('Escape')
            v.at('world')
            v.want('離開學校後，迎賓佈置沒有收起', '() => __app.party.live.length === 0')
            v.page.click('#swap')
            v.want('選島清單沒有打開', "() => !document.querySelector('#rows').hidden && document.querySelector('#rows').contains(document.activeElement)")
            v.page.click('#rows [data-r=korea]')
            v.at('isle', 'korea')
            v.want('選完島，清單沒有收起', "() => document.querySelector('#rows').hidden")
            v.framed()
            v.built()

        with Visitor(browser, base, '島還沒蓋完就到處點') as v:
            v.ready()
            for r in ['korea', 'german', 'latam', 'seasia', 'home', 'med']:
                v.page.evaluate('r => { location.hash = r; }', r)
                v.page.wait_for_timeout(700)
            v.at('isle', 'med')
            v.page.evaluate("() => { location.hash = 'nordic-6'; }")
            v.at('card', 'nordic-6')
            for _ in range(14):
                v.page.evaluate("() => document.querySelector('.nav button:last-child').click()")
                v.page.wait_for_timeout(40)
            v.want('連點之後看板和網址對不上', "() => __app.state.school && location.hash === '#' + __app.state.school")
            v.built()
            v.want('有島缺了形狀或校舍', """() => __app.campus.items.length === __app.labels.tags.length && Object.keys(__app.islands).length === 11""")
            # 鏡頭所在的島一定要看得到；edge 是「這座島在不在畫面裡」的快取，要包含地標
            lost = v.page.evaluate("""async () => {
              const wait = ms => new Promise(r => setTimeout(r, ms)), out = [];
              for (const k of Object.keys(__app.islands)) {
                __app.go(k, null, true);
                await wait(500);
                if (!__app.islands[k].visible) out.push(k + ' 看不到');
                const marks = __app.marks.filter(m => m.region === k).length, spots = __app.labels.tags.filter(t => t.s.r === k).length;
                const coast = __app.coast(k);
                if (__app.edge[k].length !== marks + spots + coast) out.push(`${k} 的邊界點少算：${__app.edge[k].length}/${marks + spots + coast}`);
              }
              return out;
            }""")
            for e in lost:
                v.fail(e)

        with Visitor(browser, base, '搜尋') as v:
            v.page.click('#open')
            v.page.keyboard.type('keio')
            v.want('3D 還在載入時搜尋沒有反應', "() => document.querySelectorAll('.ls button').length === 1", wait=5000)
            v.page.keyboard.press('Enter')
            v.at('card', 'japan-11')
            v.ready()
            v.page.keyboard.press('Escape')
            v.at('list', 'list')
            v.page.fill('#q', '')
            v.page.hover('.ls button')
            v.want('指到清單，地圖沒有反應', "() => __app.labels.hover === document.querySelector('.ls button').dataset.a")

        with Visitor(browser, base, '手機', PHONE, touch=True) as v:
            v.ready()
            v.page.tap('#conts [data-c=europe]')
            v.sign('西歐')
            v.at('isle', 'weurope')
            v.want('正在看的島沒有優先蓋', "() => __app.islands.weurope?.visible && __app.campus.isles.weurope?.mesh", wait=20000)
            v.framed()
            v.page.evaluate("() => document.querySelector('.bd').scrollBy(0, 260)")
            v.want('清單捲動時，地圖沒有跟著亮', "() => !!document.querySelector('.ls .at') && !!__app.labels.hover")
            v.page.tap('.ls button.at')
            v.want('點清單沒有進到學校', "() => document.body.dataset.mode === 'card'")
            v.sheet('half')
            v.want('進到學校後，清單上亮著的那一所還亮著', "() => !__app.labels.hover && !document.querySelector('.lb.hov')")
            v.want('語言門檻、名額要捲動才看得到', "() => [...document.querySelectorAll('.key > div, .cmp tr:nth-child(2)')].every(e => e.getBoundingClientRect().bottom < innerHeight - 8)")
            top = v.page.evaluate("() => document.querySelector('#panel').getBoundingClientRect().top")
            v.swipe(110, top + 26, top - 200, 120)
            v.sheet('full')
            v.swipe(110, 90, 90 + top - 58, 120)
            v.sheet('half')
            v.swipe(110, top + 26, top + 260, 120)
            v.sheet('peek')
            v.framed()
            v.page.tap('.step button:last-child')
            v.want('下一站沒有換，或看板自己彈回一半', "() => document.body.dataset.mode === 'card' && document.querySelector('#panel').dataset.size === 'peek'")
            v.page.tap('.grip')
            v.sheet('half')
            v.page.set_viewport_size({'width': 844, 'height': 390})
            v.want('轉成橫的之後看板跑出畫面', """() => {
              const b = document.querySelector('#panel').getBoundingClientRect();
              return document.body.classList.contains('short') && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1 && b.left > 0;
            }""")
            blank = v.page.evaluate("""() => new Promise(done => {
              dispatchEvent(new Event('resize'));
              const c = document.querySelector('#scene'), t = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), g = t.getContext('2d');
              g.drawImage(c, 0, 0, 8, 8);
              done(!g.getImageData(0, 0, 8, 8).data.some((v, i) => i % 4 === 3 && v));
            })""")
            if blank:
                v.fail('改變視窗大小後，3D 畫面空了一下')
            v.page.set_viewport_size(PHONE)
            v.want('轉回直的之後版面沒有恢復', "() => document.body.classList.contains('tall')")
            v.page.tap('.ic.x')
            v.at('world')
            v.want('退回全景後，亮著的洲和畫面不一樣', "() => document.querySelector('#conts [aria-pressed=true]').dataset.c === __app.state.cont && __app.state.cont === 'europe'")
            v.page.tap('#open')
            v.at('list', 'list')
            v.want('手機開搜尋時自己叫出鍵盤', "() => document.activeElement.id !== 'q'", wait=2000)
            v.page.tap('.fb')
            v.page.tap('#ft [data-a=lv][data-v=g]')
            v.page.tap('.done')
            v.want('收起篩選後看不到選了什麼', "() => document.querySelector('#ft').hidden && document.querySelectorAll('.picked .chip').length === 1")
            v.page.tap('.picked .chip')
            v.want('點條件沒有拿掉', "() => document.querySelector('.picked').hidden && document.querySelector('.cnt').textContent.includes('193')")

        with Visitor(browser, base, '小手機橫著拿', {'width': 667, 'height': 331}, touch=True, at='weurope-2') as v:
            v.ready()
            v.want('橫著拿的小手機被當成直的', "() => document.body.classList.contains('short')")
            v.framed()

        with Visitor(browser, base, '展場', query='&kiosk=2') as v:
            v.ready()
            v.want('閒置後沒有開始巡島', "() => !document.querySelector('#tour').hidden", wait=15000)
            v.want('巡島沒有走到學校', "() => document.body.dataset.mode === 'card'", wait=60000)
            v.page.mouse.click(300, 400)
            v.want('有人碰，巡島沒有停', "() => document.querySelector('#tour').hidden", wait=3000)

        with Visitor(browser, base, '減少動態', reduced_motion='reduce', at='med-5') as v:
            v.ready()
            v.page.keyboard.press('Escape')
            v.at('isle', 'med')

        with Visitor(browser, base, '精簡模式', query='&lite') as v:
            v.ready()
            v.want('?lite 沒有作用', "() => document.body.classList.contains('lite')")

        with Visitor(browser, base, '文字版', query='&text', at='korea-6') as v:
            v.at('card', 'korea-6')
            v.page.keyboard.press('Escape')
            v.want('文字版退不回清單', "() => document.querySelectorAll('.ls button').length > 1")
            for w, h in ((390, 664), (844, 390), (1040, 700), (1080, 1920), (1440, 810)):
                v.page.set_viewport_size({'width': w, 'height': h})
                v.want(f'文字版 {w}x{h}：看板跑出畫面，或蓋到標誌、說明', """() => {
                  const [p, ...rest] = ['#panel', '#brand', '#nogl'].map(q => document.querySelector(q).getBoundingClientRect());
                  const apart = b => b.right <= p.left + 1 || b.left >= p.right - 1 || b.bottom <= p.top + 1 || b.top >= p.bottom - 1;
                  return p.left > -1 && p.top > -1 && p.right < innerWidth + 1 && p.bottom < innerHeight + 1 && rest.every(apart);
                }""", wait=4000)
    print(f'{len(bad)} 個問題')
    sys.exit(bool(bad))


if __name__ == '__main__':
    main()
