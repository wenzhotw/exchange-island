#!/usr/bin/env python3
"""用網站自己的畫面做分享預覽圖（1200x630）和手機主畫面圖示（180x180）。

    pip install playwright pillow && playwright install chromium
    python3 tools/build_share.py [學校代號]      # 預設柏克萊；畫面改版後重跑一次
"""
import io
import sys

from PIL import Image

from localsite import ROOT, site

STYLE = """
#panel, #isles, #labels, #acts, #tide { display: none !important; }
#top { padding: 46px 0 0 52px !important; }
#brand { justify-items: start !important; }
#logo { width: 400px !important; }
#brand h1 {
  position: static !important; clip-path: none !important; margin: 10px 0 0 8px !important; padding: 6px 26px 10px !important;
  border-radius: 28px !important; font-size: 37px !important; -webkit-text-stroke-width: 1.2px !important;
}
#brand h1 span { display: none !important; }
#facts { margin: 22px 0 0 14px; font-size: 29px; line-height: 1.5; }
#facts b { font: 600 44px/1 var(--num); }
"""


def main():
    who = sys.argv[1] if len(sys.argv) > 1 else 'namerica-23'
    with site() as (browser, base):
        page = browser.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=2)
        page.goto(f'{base}?shot&still#{who}')
        page.wait_for_function('window.__ready === true', timeout=240000)
        page.add_style_tag(content=STYLE)
        page.evaluate("() => document.querySelector('#brand').insertAdjacentHTML('beforeend', `<div id=facts>${document.querySelector('#sum').innerHTML.replace(/<i><.i>/, '<br>')}</div>`)")
        # 主角放右半邊，左邊留給標題
        page.evaluate("""async ([r, s]) => {
          const { airy } = await import('/js/world/materials.js'); // 氣球和花瓣會飄到標題後面，先收起來
          __app.scene.traverse(o => { if (o.material === airy) o.visible = false; });
          __app.ui.pad = () => ({ l: 470, r: 20, t: 10, b: 10 });
          __app.go(r, s, true);
          __frame();
        }""", [who.split('-')[0], who])
        page.wait_for_timeout(300)
        shot = Image.open(io.BytesIO(page.screenshot())).convert('RGB').resize((1200, 630), Image.LANCZOS)
        shot.save(ROOT / 'css' / 'share.jpg', quality=84, optimize=True, progressive=True)
        page = browser.new_page(viewport={'width': 180, 'height': 180})
        icon = (ROOT / 'css' / 'icon.svg').read_text('utf-8').replace('rx="30"', 'rx="0"')  # 手機會自己切圓角，圖要滿版
        page.set_content(f'<style>body {{ margin: 0 }} svg {{ display: block; width: 180px }}</style>{icon}')
        page.wait_for_timeout(200)
        page.screenshot(path=str(ROOT / 'css' / 'touch.png'))
    for f in ('share.jpg', 'touch.png'):
        print(f, (ROOT / 'css' / f).stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
