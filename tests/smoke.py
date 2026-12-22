"""End-to-end smoke tests for the current EDU Creator Studio editor.
Run: pip install playwright==1.63.0 pillow && python -m playwright install chromium
     python tests/smoke.py
"""
import functools, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SAMPLE = """Q1. भारत का राष्ट्रीय पक्षी कौन है?
A. तोता
B. मोर
C. कबूतर
D. हंस
Answer: B
Brief: मोर भारत का राष्ट्रीय पक्षी है।
Fact 1: मोर अपने रंगीन पंखों के लिए प्रसिद्ध है।
Fact 2: मादा मोर को मोरनी कहते हैं।
Subject: General Knowledge

Q2. सौरमंडल का सबसे बड़ा ग्रह कौन-सा है?
A. पृथ्वी
B. मंगल
C. बृहस्पति
D. शुक्र
Answer: C
Brief: बृहस्पति सौरमंडल का सबसे बड़ा ग्रह है।
Fact 1: यह एक गैसीय विशाल ग्रह है।
Fact 2: इसका Great Red Spot एक विशाल तूफान है।
Subject: General Science
"""
FORMATS = {"1920,1080": (1920, 1080), "1080,1920": (1080, 1920), "1080,1080": (1080, 1080)}
failures = []

def check(ok, label):
    print(("PASS " if ok else "FAIL ") + label)
    if not ok:
        failures.append(label)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def main(url):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 1440, "height": 950}, accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url, wait_until="networkidle")
        page.wait_for_selector("#bulk")
        check(not errors, f"startup has no JavaScript errors: {errors}")
        check(page.locator("#cv").count() == 1, "current canvas exists")
        check(page.locator("#format option").count() == 3, "16:9, 9:16 and 1:1 formats exist")

        page.locator("#bulk").fill(SAMPLE)
        page.locator("#import").click()
        page.wait_for_selector("#review:not([hidden])")
        check("2 questions detected: 2 valid" in page.locator("#review h3").inner_text(), "two pasted MCQs parse and validate")
        page.get_by_role("button", name="Generate All Pages (2)").click()
        page.wait_for_function("document.querySelectorAll('#list li').length === 2")
        check(page.locator("#count").inner_text().startswith("2 questions / pages"), "Generate All Pages creates exactly two pages")
        check("Page 1 of 2" in page.locator("#status").inner_text(), "canvas status matches generated pages")
        check(page.locator("#guide").evaluate("(e) => getComputedStyle(e).display === 'none'"), "welcome guide hides after pages are generated")
        check(page.locator(".stagebar").evaluate("(e) => getComputedStyle(e).display !== 'none'"), "presentation stages become visible")

        for fmt, size in FORMATS.items():
            page.select_option("#format", fmt)
            for stage in range(4):
                page.locator(".stagebar button").nth(stage).click()
                dimensions = page.locator("#cv").evaluate("(c) => [c.width, c.height]")
                check(tuple(dimensions) == size, f"{fmt} stage {stage + 1} canvas dimensions {dimensions}")
                check(page.locator("#cv").evaluate("(c) => c.toDataURL('image/png').startsWith('data:image/png;base64,')"), f"{fmt} stage {stage + 1} exports PNG data")

        # Bulk stress test: 100 questions, no Subject field, mixed Answer labels.
        bulk100 = []
        for i in range(1, 101):
            answer_label = "Correct Answer" if i % 2 else "Answer"
            bulk100.append(
                f"Q{i}. Bulk test question {i}?\n"
                f"A. Option A {i}\nB. Option B {i}\nC. Option C {i}\nD. Option D {i}\n"
                f"{answer_label}: B\nBrief: Brief for question {i}.\n"
                f"Fact 1: Fact one for question {i}.\nFact 2: Fact two for question {i}."
            )
        page.locator("#bulk").fill("\n\n".join(bulk100))
        page.locator("#import").click()
        page.wait_for_selector("#review:not([hidden])", timeout=60000)
        review_text = page.locator("#review h3").inner_text()
        check("100 questions detected: 100 valid" in review_text, "100 pasted questions parse without Subject")
        check("Subject" not in review_text, "Subject is optional and does not trigger a warning/filter")
        page.get_by_role("button", name="Generate All Pages (100)").click()
        page.wait_for_function("document.querySelectorAll('#list li').length === 102")
        check(page.locator("#count").inner_text().startswith("102 questions / pages"), "100 imported questions generate 100 separate pages")

        page.reload(wait_until="networkidle")
        page.wait_for_function("document.querySelectorAll('#list li').length === 102")
        check(page.locator("#count").inner_text().startswith("102 questions / pages"), "all 102 generated pages restore after reload from IndexedDB")
        check(not errors, f"no runtime errors through import, preview, formats and restore: {errors}")
        context.close()
        browser.close()

if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        main(f"http://127.0.0.1:{server.server_port}/index.html")
    finally:
        server.shutdown()
    if failures:
        raise SystemExit(f"{len(failures)} smoke checks failed")
