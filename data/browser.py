"""Production smoke test. Requires the Python playwright package and Chromium."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
from threading import Thread
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright


def preview():
    with TemporaryDirectory() as tmp:
        base = Path(tmp) / "somwhere"
        base.mkdir()
        for item in ["_next", "public", "icon.svg", "index.html", "404.html"]:
            (base / item).symlink_to(Path(item).resolve())
        host = ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=tmp)
        )
        Thread(target=host.serve_forever, daemon=True).start()
        try:
            verify(
                os.getenv("TEST_URL", f"http://127.0.0.1:{host.server_port}/somwhere/")
            )
        finally:
            host.shutdown()


def verify(url):
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--enable-unsafe-swiftshader"],
        )
        page = browser.new_page(viewport={"width": 1366, "height": 820})
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on(
            "console",
            lambda msg: errors.append(msg.text) if msg.type == "error" else None,
        )
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.set_default_timeout(30000)

        def snap(name):
            page.wait_for_timeout(625)
            Path(".cache").mkdir(exist_ok=True)
            page.screenshot(path=f".cache/{name}.png")

        def click(s):
            page.locator(s).first.click()

        page.goto(url, timeout=60000)
        page.wait_for_selector(".card")
        snap("desktop")
        assert page.locator('[role="switch"][aria-checked="true"]').count() == 8
        click('[role="switch"][aria-label="Water access"]')
        assert page.locator('[role="switch"][aria-checked="true"]').count() == 9
        click('[role="switch"][aria-label="Water access"]')
        click(".scope .level button:nth-child(2)")
        assert page.locator(".card h3").first.inner_text()[:5].isdigit()
        click(".scope .level button:nth-child(3)")
        assert (
            page.locator(".scope .level button:nth-child(3)").get_attribute(
                "aria-pressed"
            )
            == "true"
        )
        click(".scope .level button:first-child")
        click(".scope input")
        assert "4," in page.locator(".foot").inner_text()
        click(".scope input")
        click(".foot button")
        click("tbody tr:first-child td:nth-child(2)")
        click(".breakdown summary")
        assert (
            "points toward the match"
            in page.locator(".breakdown details[open]").inner_text()
        )
        click(".jump")
        snap("adjacent")
        click(".otherPlace")
        assert "ZIP area" in page.locator(".right .head h2").inner_text()
        click("[aria-label='Back to matches']")
        initial = page.locator(".card").first.inner_text()
        page.locator("input[type=range]").first.press("Home")
        page.wait_for_timeout(300)
        assert initial != page.locator(".card").first.inner_text()
        click(".reset")
        click("article .save")
        page.reload()
        page.wait_for_selector(".card")
        click("nav .saved")
        assert page.locator(".card").count() == 1
        click(".card")
        page.wait_for_selector(".summary")
        snap("profile")
        click(".detail .outline")
        page.wait_for_selector(".maplibregl-canvas")
        page.wait_for_timeout(2000)
        snap("regional")
        click(".close")
        click("[aria-label='Reset map']")
        click("[aria-label='Share preferences']")
        link = page.locator(".link").input_value()
        assert link.startswith(url.split("?")[0] + "?p=") and "view=town" in link
        page.goto(link)
        page.wait_for_selector(".card")
        page.set_viewport_size({"width": 390, "height": 844})
        snap("mobile")
        click(".dock button")
        click(".prefName")
        snap("mobileprefs")
        click("[aria-label='Hide preferences']")
        for q, name, county in [
            ("96720", "96720", "Hawaii"),
            ("Seattle, WA", "Seattle", "King"),
        ]:
            page.locator(".search input").fill(q)
            page.wait_for_selector(".suggestions button")
            page.keyboard.press("Enter")
            page.wait_for_function(
                "name=>document.querySelector('.detail h2')?.textContent.includes(name)",
                arg=name,
            )
            assert county in page.locator(".detail>p").first.inner_text()
        snap("mobileScorecard")
        click("[aria-label='Close profile']")
        click(".dock .primary")
        page.wait_for_selector(".right.reveal .card")
        snap("mobilestats")
        assert not errors, errors
        print("Passed desktop and mobile interactions", url)
        browser.close()


if __name__ == "__main__":
    preview()
