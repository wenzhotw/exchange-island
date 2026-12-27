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
#intro { clip-path: none !important; width: auto !important; height: auto !important; overflow: visible !important; }
#top { padding: 40px 0 0 48px !important; }
#logo b { width: 104px !important; height: 104px !important; border-width: 12px !important; font-size: 58px !important; }
#logo small { font-size: 24px !important; padding: 7px 18px 8px !important; border-radius: 17px !important; }
#intro h1 { font-size: 66px !important; -webkit-text-stroke-width: 2.6px !important; }
#intro p { font-size: 29px !important; margin-top: 12px !important; }
#intro p b { font-size: 42px !important; }
"""


def main():
    who = sys.argv[1] if len(sys.argv) > 1 else 'namerica-23'
    with site() as (browser, base):
        page = browser.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=2)
        page.goto(f'{base}?shot&still#{who}')
        page.wait_for_function('window.__ready === true', timeout=240000)
        page.add_style_tag(content=STYLE)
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
        folder = base.rsplit('/', 1)[0]
        page.goto(f'{folder}/README.md')
        page.set_content(f'<body style="margin:0;background:#bfeefb"><img src="{folder}/css/icon.svg" style="width:156px;margin:12px">')
        page.wait_for_timeout(200)
        page.screenshot(path=str(ROOT / 'css' / 'touch.png'))
    for f in ('share.jpg', 'touch.png'):
        print(f, (ROOT / 'css' / f).stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
