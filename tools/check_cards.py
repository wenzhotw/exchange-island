#!/usr/bin/env python3
"""把每所學校看板上「眼睛看得到的字」抓下來，還原成清單的意思，再跟 CSV 原文逐格比對。

    pip install playwright && playwright install chromium
    python3 tools/check_cards.py            # 全部學校
    python3 tools/check_cards.py 慶應 海峽   # 只看校名含這些字的

CSV 在這裡重新解析一次，不用網站自己的 text.js，兩邊才算互相檢查。
比對：校名、英文名、國家、組別、出國時資格、語言（種類、分數、擇一或分開列）、新制托福、GPA、名額、期程、出發學期、獎學金、備註、費用，
以及「有附加條件就要在重點區提示」「費用和多數學校不同就要直接顯示」。
最後換成最窄的手機再走一遍：比較表不必左右滑，校名、地點、資格換行後不留一個字在最後。
"""
import collections
import csv
import re
import sys
from urllib.parse import unquote

from localsite import ROOT, site

LIST = sorted((ROOT / 'tools').glob('school-list-*.csv'))[-1]  # 檔名最後面的一份，例如 school-list-115-1.csv
TERM = LIST.stem.removeprefix('school-list-').replace('-', '-0')  # 清單裡的寫法：115-01
SKIP = {'亞太大學交流會'}  # 不是單一學校，不上島
CARD = r"""
() => {
  const p = document.querySelector('#panel'), t = e => (e ? e.innerText.trim() : ''), all = (s, e = p) => [...e.querySelectorAll(s)];
  const seen = e => all('*', e).every(c => c.checkVisibility()) || [...new Set(all('*', e).filter(c => !c.checkVisibility()).map(t))].join('|');
  const progs = p.querySelector('.cmp')
    ? all('.cmp thead th').slice(1).map((h, i) => {
        const cell = n => { const r = all('.cmp tbody tr').find(r => r.cells[0].innerText.trim() === n); return t(r?.cells[i + 1]); };
        return { head: t(h), lang: cell('語言'), n: cell('名額'), gpa: cell('GPA') };
      })
    : [{ head: t(p.querySelector('.for')), lang: t(all('.key > div')[0]), n: t(all('.key > div')[1]), gpa: t(all('.key > div')[2]) }];
  const full = d => { const c = d.cloneNode(true); c.querySelectorAll('a').forEach(a => (a.textContent = a.href)); return c.textContent; }; // 連結太長會縮短，比對時用完整網址
  const facts = e => Object.fromEntries(all('dt', e).map(d => [t(d), full(d.nextElementSibling)]));
  return {
    zh: t(p.querySelector('h2 .sr')), art: t(p.querySelector('h2 mark')).replace(/\s/g, ''), en: t(p.querySelector('.en [lang=en]')), where: t(p.querySelector('.where')), progs,
    parts: all('.pg').map(e => ({ at: +e.id.slice(3), facts: facts(e), start: t(e.querySelector('.tm')) })),
    start: t(p.querySelector('.go .tm')), dur: t(p.querySelector('.go .dur')), boxes: all('.lim').map(t), fee: all('.fee p').map(e => e.textContent), hidden: seen(p.querySelector('.key, .cmp')),
  };
}
"""

FIT = r"""
() => {
  const p = document.querySelector('#panel'), out = [], wide = p.querySelector('.cmp');
  if (wide && wide.scrollWidth > wide.clientWidth + 1) out.push(`比較表多了 ${wide.scrollWidth - wide.clientWidth}px，要左右滑`);
  const lines = e => {
    const r = document.createRange(), walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), got = [];
    for (let n, y = -99; (n = walk.nextNode()); )
      for (let i = 0; i < n.length; i++) {
        r.setStart(n, i);
        r.setEnd(n, i + 1);
        const b = r.getBoundingClientRect();
        if (!b.width) continue;
        if (Math.abs(b.top - y) > 8) (y = b.top), got.push('');
        got[got.length - 1] += n.data[i];
      }
    return got;
  };
  for (const e of p.querySelectorAll('h2 mark, .where b, .cmp thead span, .cmp .qn')) {
    const l = lines(e);
    if (l.length > 1 && l.some(t => t.trim().length < 2)) out.push(`有一個字落單：${l.join(' ／ ')}`);
  }
  return out;
}
"""

flat = lambda s: re.sub(r'\s+', '', s)
half = lambda s: unquote(flat(s)).translate(str.maketrans('（）；：，／＆', '();:,/&'))


def rows():
    """CSV → {校名: [每個方案一列]}，順序照清單"""
    out = collections.OrderedDict()
    table = list(csv.reader(open(LIST, encoding='utf-8-sig')))
    top = next(i for i, r in enumerate(table) if r[0] == '學校中文名')
    for r in table[top + 1 :]:
        r = [re.sub('[\u200b-\u200f\ufeff]', '', c).strip() for c in r] + [''] * (14 - len(r))
        name = re.sub(r'\s*[（(].*[)）]$', '', r[0]).replace('巿', '市')  # 括號裡是校區或附註
        if name and name not in SKIP and '取消' not in r[0]:
            out.setdefault(name, []).append(r)
    return out


def exams(text):
    """語言欄 → [[('TOEFL', 79), ('IELTS', 6)], …]。同一個括號外分號之間的算一組"""
    text = re.sub(r'\([^()]*\)|（[^（）]*）', lambda m: re.sub('[；;]', ' ', m.group()), text)
    sets = []
    for part in re.split('[；;]', text):
        found = [('TOEFL', m) for m in re.findall(r'TOEFL(?: ?iBT)?\s*(\d+)', part)[:1]] + [('IELTS', m) for m in re.findall(r'IELTS(?: Academic)?\s*([\d.]+)', part)[:1]]
        found += [('日檢', m) for m in re.findall(r'日檢\s*(N\d)', part)] + [(k + '檢', v) for k, v in re.findall(r'(.)語檢定\s*([A-C]\d|\d)', part)]
        if found:
            sets.append(found)
    return sets


def shown(text):
    """看板的語言格 → 同樣的結構。或＝同一組，；＝分開列"""
    text = re.sub(r'新制\s*[\d.]+', '', text)
    sets = []
    for part in text.split('；'):
        group = [('TOEFL', m) for m in re.findall(r'TOEFL(?: iBT)?\s*(\d+)', part)] + [('IELTS', m) for m in re.findall(r'IELTS\s*([\d.]+)', part)]
        group += [('日檢', m) for m in re.findall(r'日檢\s*(N\d)', part)] + [(k + '檢', v) for k, v in re.findall(r'(.)語檢定\s*([A-C]\d|\d)', part)]
        if len(group) > 1 and len(re.findall('或', part)) != len(group) - 1:
            return f'缺「或」：{flat(part)}'
        sets.append(group)
    return [s for s in sets if s]


def split_gpa(cell):
    """語言與成績寫在同一格 → (語言, 成績)"""
    m = re.search(r'[；;,，\s]*((?:Minimum Cumulative )?GPA.*)$', cell, re.S)
    return (cell[: m.start()], m.group(1)) if m else (cell, '')


def check(name, plan, card, usual):
    bad = []
    want = lambda what, ok, *info: ok or bad.append(f"{what}：{' ｜ '.join(str(i)[:160] for i in info)}")
    want('校名', card['zh'].replace('巿', '市') == name and half(card['art']) == half(name), card['zh'], card['art'])
    want('國家', plan[0][2] in card['where'], plan[0][2], card['where'])
    want('方案數', len(card['progs']) == len(plan), len(plan), len(card['progs']))
    want('重點區有字被藏起來', card['hidden'] is True, card['hidden'])
    left = list(zip(card['progs'], range(len(plan))))
    for r in plan:
        _, _, _, term, group, who, need, toefl2, quota, dur, start, aid, fee, note = r[:14]
        lang, gpa = split_gpa(need)
        year = who.replace('不含研究所', '').replace('&', '、')
        hit = lambda c: group in c['head'] and half(year) in half(c['head']) and shown(c['lang']) == exams(lang) and (quota in c['n'] or quota == '0')
        # 同校兩個方案可能只差校區或備註，用說明欄再分一次
        fit = [x for x in left if hit(x[0])]
        parts = {q['at']: q for q in card['parts']}
        fit.sort(key=lambda x: half(note) not in half(parts.get(x[1], {}).get('facts', {}).get('備註', '')))
        tag = f'{group}/{flat(who)}'
        if not fit:
            bad.append(f"{tag} 對不到：清單 {exams(lang)} {quota} 名，看板 {[(flat(c['head']), shown(c['lang']), flat(c['n'])) for c, _ in left]}")
            continue
        c, at = fit[0]
        left.remove(fit[0])
        part = parts.get(at, {'facts': {}, 'start': ''})
        F = part['facts']
        want(f'{tag} 名額', re.search(r'\d+', c['n']) is None and quota == '0' or re.search(r'\d+', c['n']).group() == quota, quota, c['n'])
        want(f'{tag} 身分', ('研究所' in half(c['head']) or '碩士' in c['head']) == ('不含研究所' not in who and bool(re.search('碩士|研究所', who))), who, c['head'])
        # 新制托福
        m = re.match(r'(?:Min\. of|Overall score:)?\s*(\d(?:\.\d)?)', toefl2)
        want(f'{tag} 新制托福沒有和其他考試分開', not m or 'TOEFL' in lang or '；' in c['lang'], c['lang'])
        want(f'{tag} 新制托福', (f'新制 {m.group(1)}' in c['lang']) if m else '新制' not in c['lang'], toefl2, c['lang'])
        # GPA
        g = re.match(r'GPA\s*([\d.]+)\s*/\s*([\d.]+)', gpa)
        over = re.search(r'over (\d+%)', gpa)
        seen = half(c['gpa']).removeprefix('GPA')
        if g:
            want(f'{tag} GPA', seen.startswith(f'{g.group(1)}/{g.group(2)}'), gpa, c['gpa'])
        elif over:
            want(f'{tag} GPA', f'超過{over.group(1)}' in seen, gpa, c['gpa'])
        else:
            want(f'{tag} GPA', not gpa and not re.search(r'\d', seen), gpa, c['gpa'])
        # 附加條件：拿掉認得的字，還有剩就算有
        rest = re.sub(r'TOEFL(?: ?iBT)?\s*\d+|IELTS\s*[\d.]+|日檢\s*N\d|.語檢定\s*(?:[A-C]\d|\d)級以上之?證明|或|\s', '', lang)
        more = [x for x in (rest, '' if re.fullmatch(r'-?|[\d.]+|交換校尚?未提供.*', toefl2) else toefl2) if x]
        if more:
            want(f'{tag} 語言附加條件沒有提示', '另有條件' in c['lang'] or '看清單說明' in c['lang'], lang, c['lang'])
            want(f'{tag} 語言原文', not rest or half(lang) in half(F.get('語言說明', '')), lang, F.get('語言說明'))
            want(f'{tag} 新制原文', len(more) == 1 and rest or half(toefl2) in half(F.get('新制托福', '')), toefl2, F.get('新制托福'))
        else:
            want(f'{tag} 沒有附加條件卻提示', '另有條件' not in c['lang'], lang, c['lang'])
        tail = gpa[g.end() :].strip() if g else gpa
        want(f'{tag} 成績原文', not tail or half(tail) in half(F.get('成績說明', '')) and '另有條件' in c['gpa'], tail, F.get('成績說明'), c['gpa'])
        # 期程與出發學期
        text = card['start'] or part['start']
        for y, s, how in re.findall(r'(\d+)\.0(\d)\s*[（(](.*?)[）)]', start):
            when = f'{int(y) + 1911} 秋季' if s == '1' else f'{int(y) + 1912} 春季'
            block = re.search(rf'{y}-{s}.*?(?=\d{{3}}-\d|$)', text, re.S)
            want(f'{tag} 出發學期', block and when in block.group() and how in block.group(), f'{y}.0{s} {how}', text)
        want(f'{tag} 多出來的學期', len(re.findall(r'\d{3}-\d', text)) == len(set(re.findall(r'\d+\.0\d', start))), start, text)
        want(f'{tag} 期程', flat(dur).replace('一年', '1年') in flat(card['dur'] or F.get('交換期程', '')).replace('一年', '1年'), dur, card['dur'], F.get('交換期程'))
        # 其餘照抄的欄位
        want(f'{tag} 備註', not note or half(note) in half(F.get('備註', '')), note, F.get('備註'))
        want(f'{tag} 獎學金', aid in ('', '-') or half(aid)[:20] in half(F.get('獎學金', '')), aid, F.get('獎學金'))
        want(f'{tag} 費用', any(half(fee.rstrip('。')) in half(x) for x in card['fee']), fee, card['fee'])
        want(f'{tag} 特殊費用沒有直接顯示', fee == usual or any(half(fee) in half(b) for b in card['boxes']), fee)
        want(f'{tag} 甄試學期', term == TERM or term.replace('-0', '-') in F.get('甄試學期', ''), term, F.get('甄試學期'))
    return bad


def main():
    plans = rows()
    usual = collections.Counter(r[12] for p in plans.values() for r in p).most_common(1)[0][0]
    want = sys.argv[1:]
    wrong = 0
    with site() as (browser, base):
        page = browser.new_page(viewport={'width': 1440, 'height': 900})
        page.goto(f'{base}?text')
        page.wait_for_function('window.__ready')
        ids = page.evaluate("import('./js/data/schools.js').then(m => m.SCHOOLS.map(s => [s.id, s.zh]))")
        names = {z.replace('巿', '市') for _, z in ids}
        for z in set(plans) ^ names:
            wrong += 1
            print('只有一邊有：', z)
        ids = [(i, z) for i, z in ids if z.replace('巿', '市') in plans and (not want or any(w in z for w in want))]

        def each(look, label=''):
            nonlocal wrong
            for i, z in ids:
                page.evaluate('i => { location.hash = i; }', i)
                page.wait_for_function("z => document.querySelector('#panel h2 .sr')?.textContent === z", arg=z)
                bad = look(z)
                wrong += bool(bad)
                for b in bad:
                    print(f'{i} {z} {label}{b}')

        each(lambda z: check(z.replace('巿', '市'), plans[z.replace('巿', '市')], page.evaluate(CARD), usual))
        page.set_viewport_size({'width': 320, 'height': 568})
        each(lambda z: page.evaluate(FIT), '最窄的手機：')
    print(f'看了 {len(ids)} 所，{wrong} 所有出入')
    sys.exit(wrong > 0)


if __name__ == '__main__':
    main()
