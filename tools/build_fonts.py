#!/usr/bin/env python3
"""把 jf open 粉圓（Huninn，OFL）與 Fredoka（OFL）縮成只含本站用到的字。改了文字或資料後重跑。
    pip install fonttools brotli
    python3 tools/build_fonts.py Huninn_400Regular.ttf Fredoka_600SemiBold.ttf
"""
import re, sys, subprocess
from pathlib import Path
R = Path(__file__).parent.parent
# 註解裡的字不會出現在畫面上，不用收（約佔三分之一）
code = lambda s: re.sub(r'(?m)(^|\s)//.*$', '', re.sub(r'/\*[\s\S]*?\*/|<!--[\s\S]*?-->', '', s))
chars = set(''.join(code(p.read_text('utf-8')) for p in [R / 'index.html', *R.glob('js/**/*.js')])) | set(chr(i) for i in range(32, 127))
(R / 'tools' / '.chars.txt').write_text(''.join(sorted(chars)), 'utf-8')
for src, out in zip(sys.argv[1:], ['huninn', 'fredoka-600']):
    subprocess.run([sys.executable, '-m', 'fontTools.subset', src, f'--text-file={R}/tools/.chars.txt', '--flavor=woff2', '--layout-features=*', f'--output-file={R}/fonts/{out}.woff2'], check=True)
(R / 'tools' / '.chars.txt').unlink()
