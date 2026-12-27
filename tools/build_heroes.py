#!/usr/bin/env python3
"""把代表建築的文字（name、note、src）從 js/models/heroes/ 匯出成 js/data/heroes.js。

    pip install playwright && playwright install chromium
    python3 tools/build_heroes.py            # 重寫
    python3 tools/build_heroes.py --check    # 只檢查有沒有過期

看板在 3D 載入前、以及沒有 WebGL 的裝置上，也要看得到建築介紹，所以文字另外放一份。只改 js/models/heroes/，這個檔不要手改。
"""
import json
import sys

from localsite import ROOT, site

OUT = ROOT / 'js' / 'data' / 'heroes.js'
READ = """import('/js/models/heroes.js').then(({ HEROES }) =>
  Object.fromEntries(Object.entries(HEROES).map(([k, { name, note, src }]) => [k, { name, note, src }])))"""


def main():
    with site() as (browser, base):
        page = browser.new_page()
        page.goto(f'{base}?text')
        heroes = page.evaluate(READ)
    rows = ',\n'.join(f'{json.dumps(k, ensure_ascii=False)}:{json.dumps(v, ensure_ascii=False)}' for k, v in heroes.items())
    text = f'// 由 tools/build_heroes.py 從 js/models/heroes/ 匯出，請勿手改。代表建築的名稱、說明、查證出處\nexport const HEROES = {{\n{rows}\n}};\n'
    if '--check' in sys.argv:
        same = OUT.exists() and OUT.read_text('utf-8') == text
        print('heroes.js 是最新的' if same else 'heroes.js 過期了，請跑 python3 tools/build_heroes.py')
        sys.exit(not same)
    OUT.write_text(text, 'utf-8')
    print(len(heroes), '棟')


if __name__ == '__main__':
    main()
