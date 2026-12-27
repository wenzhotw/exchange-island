"""其他工具共用：在本機開一個臨時網站，用 Chromium 打開。需要 pip install playwright && playwright install chromium"""
import contextlib
import functools
import http.server
import pathlib
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']  # 沒有顯示卡的機器也能畫 3D


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


@contextlib.contextmanager
def site(root=ROOT):
    """with site() as (browser, base)：base 是臨時網址"""
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=GL)
        try:
            yield browser, f'http://127.0.0.1:{server.server_port}/index.html'
        finally:
            browser.close()
            server.shutdown()


def watch(page):
    """收集頁面錯誤，回傳的清單會一直更新"""
    errors = []
    page.on('pageerror', lambda e: errors.append(f'{e.stack or e}'[:400]))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text[:400]))
    page.on('requestfailed', lambda r: errors.append(f'載入失敗 {r.url}'))
    return errors
