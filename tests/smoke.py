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
        check(page.locator("#questionSize").count() == 1 and page.locator("#optionSize").count() == 1, "question and option font controls are restored")
        check(page.locator("#endTitle").count() == 1 and page.locator("#endMessage").count() == 1, "end-screen controls are restored")

        page.locator("#bulk").fill(SAMPLE)
        page.locator("#import").click()
        page.wait_for_function("() => { const r=document.getElementById(\"review\"); const h=r?.querySelector(\"h3\"); return !!r && !r.hidden && !!h && h.textContent.includes(\"2 questions detected\"); }", timeout=30000)
        check("2 questions detected: 2 valid" in page.locator("#review h3").inner_text(), "two pasted MCQs parse and validate")
        page.get_by_role("button", name="Generate All Pages (2)").click()
        page.wait_for_function("document.querySelectorAll('#list li').length === 2")
        check(page.locator("#count").inner_text().startswith("2 questions / pages"), "Generate All Pages creates exactly two pages")
        check("Page 1 of 2" in page.locator("#status").inner_text(), "canvas status matches generated pages")
        check(page.locator("#guide").evaluate("(e) => getComputedStyle(e).display === 'none'"), "welcome guide hides after pages are generated")
        check(page.locator(".stagebar").evaluate("(e) => getComputedStyle(e).display !== 'none'"), "presentation stages become visible")
        check(page.locator("#categorySelect").count() == 1 and page.locator("#subjectSelect").count() == 1, "Category and Sub Category controls are both visible")
        check(page.locator("#undo").count() == 1 and page.locator("#redo").count() == 1, "undo and redo controls remain available")

        for fmt, size in FORMATS.items():
            page.select_option("#format", fmt)
            for stage in range(4):
                page.locator(".stagebar button").nth(stage).click()
                dimensions = page.locator("#cv").evaluate("(c) => [c.width, c.height]")
                check(tuple(dimensions) == size, f"{fmt} stage {stage + 1} canvas dimensions {dimensions}")
                layout = page.locator("#cv").evaluate("(c) => JSON.parse(c.dataset.layout || '{}')")
                check(layout.get("socialCards") == 2, f"{fmt} renders both Telegram and WhatsApp social cards")
                check(layout.get("quizBottom", 99999) <= layout.get("socialTop", -1), f"{fmt} quiz content does not overlap social cards")
                check(layout.get("socialBottom") == layout.get("footerTop"), f"{fmt} social cards have separate space above footer")
                if fmt == "1080,1920":
                    check(layout.get("socialOrientation") == "vertical", "9:16 social cards use portrait stacked layout")
                if fmt == "1920,1080":
                    check(layout.get("socialOrientation") == "horizontal", "16:9 social cards retain horizontal layout")
                check(page.locator("#cv").evaluate("(c) => c.toDataURL('image/png').startsWith('data:image/png;base64,')"), f"{fmt} stage {stage + 1} exports PNG data")

        # ChatGPT-style Markdown import: bold question lines, A) options, Hindi answer label, and separators.
        chatgpt_questions = []
        for i, answer in enumerate(["B", "B", "C", "C", "B", "B"], 1):
            chatgpt_questions.append(
                f"**Q{i}. ChatGPT format question {i}?**\\n"
                f"A) Option A {i}\\nB) Option B {i}\\nC) Option C {i}\\nD) Option D {i}\\n"
                f"**सही उत्तर:** {answer}\\n"
                f"**Brief:** Brief for question {i}.\\n"
                f"**Fact 1:** Fact one for question {i}.\\n"
                f"**Fact 2:** Fact two for question {i}.\\n---"
            )
        chatgpt_text = "\\n\\n".join(chatgpt_questions)
        parsed_chatgpt = page.evaluate("(value) => window.text(value)", chatgpt_text)
        check(len(parsed_chatgpt) == 6, f"parser detects all 6 ChatGPT-style questions (got {len(parsed_chatgpt)})")
        check(all(p["question"] and p["a"] and p["b"] and p["c"] and p["d"] and p["answer"] in ["A", "B", "C", "D"] and p["brief"] and p["fact1"] and p["fact2"] for p in parsed_chatgpt), "Markdown Hindi-answer questions map every required field")
        check([p["answer"] for p in parsed_chatgpt] == ["B", "B", "C", "C", "B", "B"], "parser preserves different correct-answer letters")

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
        bulk100_text = "\n\n".join(bulk100)
        page.locator("#bulk").fill(bulk100_text)
        parsed_count = page.evaluate("(value) => window.text(value).length", bulk100_text)
        check(parsed_count == 100, f"parser detects exactly 100 questions before preview (got {parsed_count})")
        page.locator("#import").click()
        page.wait_for_function("() => { const r=document.getElementById(\"review\"); const h=r?.querySelector(\"h3\"); return !!r && !r.hidden && !!h && h.textContent.includes(\"100 questions detected\"); }", timeout=30000)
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

        # All-project local backup can be restored into a fresh browser profile without overwriting its starter project.
        page.evaluate("create('Backup test second project', structuredClone(S))")
        page.wait_for_timeout(300)
        page.locator("#more summary").click()
        with page.expect_download() as download_info:
            page.locator("#backupAll").click()
        backup_file = download_info.value
        backup_path = ROOT / "edu-studio-backup-test.json"
        backup_file.save_as(str(backup_path))
        import json
        backup_payload = json.loads(backup_path.read_text(encoding="utf-8"))
        check(backup_payload.get("type") == "edu-studio-backup" and len(backup_payload.get("projects", [])) == 2, "one local JSON backup contains all projects")
        fresh = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
        restore_page = fresh.new_page()
        restore_page.on("dialog", lambda d: d.accept())
        restore_page.goto(url, wait_until="networkidle")
        restore_page.locator("#restoreAllFile").wait_for(state="attached")
        restore_page.locator("#restoreAllFile").set_input_files(str(backup_path))
        restore_page.wait_for_function("document.querySelectorAll('#projects .proj').length === 3", timeout=15000)
        check(restore_page.locator("#projects .proj").count() == 3, "mobile-sized fresh profile restores all projects and keeps its existing project")
        check(not errors, f"no runtime errors through import, preview, formats and restore: {errors}")
        fresh.close()
        backup_path.unlink(missing_ok=True)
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
