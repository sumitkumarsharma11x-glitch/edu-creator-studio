"""Basic browser smoke tests for EDU Creator Studio.
Run: pip install playwright==1.63.0 pillow && python -m playwright install chromium
      python tests/smoke.py
"""
import base64, functools, io, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SIZES = {"portrait": (1080, 1920), "landscape": (1920, 1080), "square": (1080, 1080)}
failures = []

def check(ok, label):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok: failures.append(label)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

def main(url):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for returning in (False, True):
            context = browser.new_context(accept_downloads=True, viewport={"width": 390 if returning else 1440, "height": 900})
            if returning:
                context.add_init_script("""localStorage.setItem('edu-bank', JSON.stringify([{category:'GK',question:'पुराना प्रश्न',a:'A',b:'B',c:'C',d:'D',answer:'B'}]));localStorage.setItem('edu-brand',JSON.stringify({channel:'मेरा चैनल',handle:'@oldhandle'}));""")
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url)
            check(not errors, f"startup errors returning={returning}: {errors}")
            if returning:
                check(page.input_value("#watermark") == "@oldhandle", "legacy handle restores as watermark")
                check(page.inner_text("#qcount") == "1 saved", "legacy question bank loads")
            for template in ("exam", "cinematic", "vibrant", "classroom", "minimal"):
                page.select_option("#template", template)
                for fmt, size in SIZES.items():
                    page.select_option("#format", fmt)
                    for stage in range(4):
                        page.click(f'[data-stage="{stage}"]')
                        png_url = page.locator("#canvas").evaluate("(canvas) => canvas.toDataURL('image/png')")
                        png_bytes = base64.b64decode(png_url.split(",", 1)[1])
                        image = Image.open(io.BytesIO(png_bytes))
                        check(image.format == "PNG" and image.size == size, f"{template}/{fmt}/stage{stage+1} PNG size {image.size}")
            check(not errors, f"no runtime errors returning={returning}: {errors}")
            context.close()
        browser.close()

if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try: main(f"http://127.0.0.1:{server.server_port}/index.html")
    finally: server.shutdown()
    if failures: raise SystemExit(f"{len(failures)} smoke checks failed")
