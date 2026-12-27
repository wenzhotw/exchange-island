#!/usr/bin/env python3
"""交換島的標誌與圖示。「島」這個字本來就是一隻鳥停在山上，所以畫成導覽員台灣藍鵲停在山上：
頭是上半的方框、白色橫條是裡面的橫筆、翅膀和尾巴是中間的橫筆和彎鉤，綠色的是山。

    python3 tools/build_logo.py     # 重做 css/logo.svg、css/icon.svg。改完再跑 build_share.py

每個字畫在 100x100 的格子裡，一筆一條圓頭線，要改字形就改座標。
"""
import pathlib
import re

CSS = pathlib.Path(__file__).resolve().parent.parent / 'css'
CREAM, SHADE, NAVY = '#fffdf4', '#3c86ba', '#34508f'
JIAO = ['M50 8V17', 'M13 32H87', 'M35 45C31 53 25 59 18 63', 'M65 45C69 53 75 59 82 63', 'M66 56C60 74 42 88 17 93', 'M34 56C40 74 58 88 83 93']
HUAN = ['M5 33H36', 'M21 9V84C21 92 16 94 9 91', 'M6 64L36 54', 'M61 7C57 16 51 23 44 28', 'M60 15H80C78 21 75 26 72 30', 'M48 57V33H92V57',
        'M64 36C63 43 60 48 57 51', 'M77 36V44C77 49 80 50 83 49', 'M41 65H98', 'M69 54V62C67 77 58 88 43 94', 'M71 68C75 80 84 90 96 94']
WING, TAIL, TIP = 'M29 54.5H93', 'M29 55V70H90C90 80 89 88 85.5 95', 'M88.6 86C87.9 89.5 87 92.5 85.5 95'
HILL = ['M13 79V96H64V81', 'M38.5 74V96']
HEAD = 'M53 -2C77 -3 89 10 88 27C87 42.5 74 49 54 49C34 49 22 41 22 25C22 9 34 -1 53 -2Z'
TUFT, BEAK = 'M54 2C52 -5 57 -10 63 -11', 'M25 21C15 20 6 24 2 30C9 36 19 37 27 33Z'
SPOT = {'j': (2, 10, -6), 'h': (104, 3, 1), 'd': (213, 6, 5)}  # 三個字的位置與歪斜


def line(ds, w, c, more=''):
    return ''.join(f'<path d="{d}" stroke="{c}" stroke-width="{w}"{more}/>' for d in ([ds] if isinstance(ds, str) else ds))


def put(k, body):
    x, y, r = SPOT[k]
    return f'<g transform="translate({x} {y}) rotate({r} 50 50)">{body}</g>'


def gloss(ds, c):
    """氣球的反光：一短一點，只放在幾筆上"""
    return f'<g transform="translate(-1.3 -2.3)">{line(ds, 3, c, """ stroke-dasharray="12 7 .1 400\"""")}</g>'


def face(calm=False):
    """頭。calm＝圖示用，縮到很小還看得清楚，所以拿掉橫筆"""
    out = f'<path d="{BEAK}" fill="#ff6e3f"/>{line("M4 30.5C12 28.5 19 28.5 27 29", 2.2, "#d9501f")}{line(TUFT, 8, NAVY)}<path d="{HEAD}" fill="{NAVY}"/>'
    if not calm:
        out += line(['M63 16H76', 'M44 36.5C53 40 65 40 74 36'], 6.2, CREAM)
    dots = [(33, 35, 4.4, '#ff8fb4'), (44, 18.5, 11.8, '#ffd13f'), (43.1, 18.9, 8.5, '#22304f'), (46, 15.4, 3, '#fff')]  # 腮紅、黃眼圈、眼珠、眼神光，和 3D 導覽員一樣
    return out + ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>' for x, y, r, c in dots)


def island():
    """整個「島」字"""
    out = f'<g transform="translate(0 2.6)">{line(HILL, 12, "#2fa455")}</g>{line(HILL, 12, "#56d06c")}{gloss(HILL[:1], "#d4fbbd")}'
    out += f'<g transform="translate(0 2.6)">{line([WING, TAIL], 11, "#1f6fc4")}</g>{line([WING, TAIL], 11, "#429bf2")}'
    return out + line('M89.5 81.5L89.2 83.5', 11, NAVY, ' stroke-linecap="butt"') + line(TIP, 11, '#e6f2ff') + gloss(['M32 70H88'], '#c3e3ff') + face()


def solid(ds, w, c):
    return ''.join(f'<path d="{d}" fill="{c}" stroke="{c}" stroke-width="{w}"/>' for d in ds)


def edge(w, c):
    """貼紙外框：同樣的筆畫加粗，疊在底下"""
    bird = line([WING, TAIL], 11 + w, c) + line(HILL, 12 + w, c) + line(TUFT, 8 + w, c) + solid([HEAD, BEAK], w, c)
    return put('j', line(JIAO, 12 + w, c)) + put('h', line(HUAN, 10.4 + w, c)) + put('d', bird)


def letter(k, ds, w, main, dark, light, shiny):
    return put(k, f'<g transform="translate(0 2.6)">{line(ds, w, dark)}</g>{line(ds, w, main)}{gloss([ds[i] for i in shiny], light)}')


def svg(box, body, title=''):
    out = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" fill="none" stroke-linecap="round" stroke-linejoin="round">{title and f"<title>{title}</title>"}{body}</svg>\n'
    return re.sub(r'(\d+\.\d*?)0+(?=[^\d])', lambda m: m[1].rstrip('.'), out)


def logo():
    body = f'<g transform="translate(0 6)">{edge(15, SHADE)}</g>{edge(15, CREAM)}'
    body += letter('j', JIAO, 12, '#ff6a9f', '#e2447f', '#ffd3e2', (0, 1, 2)) + letter('h', HUAN, 10.4, '#ffb42e', '#e58f0c', '#fff0b8', (0, 1, 3, 8))
    return svg('-10 -19 342 146', body + put('d', island()), '交換島')


def icon():
    """小圖示：藍鵲從小山後面探頭，16 像素也認得出來"""
    head = f'<g transform="translate(13 32) scale(1.13)">{line(TUFT, 18, CREAM)}{solid([HEAD, BEAK], 10, CREAM)}{face(True)}</g>'
    hill = '<path d="M0 102C24 82 46 79 66 81S112 89 128 105V128H0Z" fill="#56d06c"/>'
    wave = '<path d="M0 112C14 104 26 104 40 112S68 120 84 112S112 104 128 112V128H0Z" fill="#3ea6ff"/>'
    return svg('0 0 128 128', f'<clipPath id="c"><rect width="128" height="128" rx="30"/></clipPath><g clip-path="url(#c)"><path d="M0 0H128V128H0Z" fill="#7fdcf6"/>{head}{hill}{wave}</g>')


if __name__ == '__main__':
    for name, make in (('logo.svg', logo), ('icon.svg', icon)):
        (CSS / name).write_text(make(), 'utf-8')
        print(name, (CSS / name).stat().st_size, '位元組')
