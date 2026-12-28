"""Opt-in real Chromium + loopback HTTP recipe on fictional civil documents."""
import os
from pathlib import Path
import socket
import tempfile
import threading
import time
import unittest

from novatech_ai.client import DocumentClient, ClientError
from novatech_ai.store import Store

@unittest.skipUnless(os.environ.get("NOVATECH_TEST_BROWSER") == "1",
                     "Browser recipe is enabled explicitly")
class BrowserRecipe(unittest.TestCase):
    def test_console_and_backend_client(self):
        from playwright.sync_api import sync_playwright, expect
        import uvicorn
        from novatech_ai.api import create_app

        with tempfile.TemporaryDirectory() as tmp:
            store = Store("sqlite:///" + str(Path(tmp) / "browser.db"))
            store.initialize()
            a = store.create_tenant("Fictional library")
            b = store.create_tenant("Fictional stationery shop")
            op = store.issue_key(a["id"], "Operator", "operator")
            rev = store.issue_key(a["id"], "Reviewer", "reviewer")
            other = store.issue_key(b["id"], "Other operator", "operator")
            sock = socket.socket()
            sock.bind(("127.0.0.1", 0))
            sock.listen()
            base = "http://127.0.0.1:" + str(sock.getsockname()[1])
            server = uvicorn.Server(uvicorn.Config(create_app(store), log_level="warning",
                                                  access_log=False, lifespan="off"))
            thread = threading.Thread(target=server.run, kwargs={"sockets":[sock]}, daemon=True)
            thread.start()
            try:
                deadline = time.monotonic() + 10
                while not server.started and thread.is_alive() and time.monotonic() < deadline:
                    time.sleep(.05)
                self.assertTrue(server.started, "Loopback API did not start")
                # Exercise the documented client over actual HTTP, not a mock.
                client = DocumentClient(base, other["token"])
                self.assertEqual(client.capabilities()["role"], "operator")
                bjob = client.submit("summarize", "en", "A stationery shop closes at six.", "other-demo-001")
                self.assertEqual(client.get(bjob["id"])["status"], "queued")
                # Cancel the unrelated task so the fixture below is the only claimable task.
                store.decide(b["id"], bjob["id"], "cancel")

                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(headless=True)
                    page = browser.new_page(viewport={"width":1280, "height":900})
                    page.set_default_timeout(12000)
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    page.goto(base + "/console/")
                    def login(token):
                        page.locator("#token").fill(token)
                        page.locator("#connect button").click()
                        expect(page.locator("#workspace")).to_be_visible()
                    login(op["token"])
                    expect(page.locator("#tenant")).to_contain_text("operator")
                    expect(page.locator("#new")).to_be_visible()
                    original = "Fictional library note <img src=x onerror=alert(1)>"
                    page.locator("#language").select_option("ar")
                    page.locator("#source").fill(original)
                    page.locator("#create").click()
                    expect(page.locator("#notice")).to_contain_text("Traitement")
                    expect(page.locator("#jobs button")).to_have_count(1)
                    job = store.list(a["id"])[0]
                    self.assertEqual(job["source"], original)
                    self.assertEqual(job["language"], "ar")
                    with self.assertRaises(ClientError):
                        client.get(job["id"])
                    claimed = store.claim(60)
                    self.assertEqual(claimed["id"], job["id"])
                    # Model is deliberately simulated here; the separate Ollama job is real.
                    result = "تغلق المكتبة الساعة السادسة. <b>fixture</b>"
                    self.assertTrue(store.finish(claimed, {"text":result, "warnings":[]},
                                                 "browser-fixture", "fixture"))
                    page.locator("#refresh").click()
                    expect(page.locator("#result")).to_have_text(result)
                    self.assertEqual(page.locator("#original img").count(), 0)
                    self.assertEqual(page.locator("#result b").count(), 0)
                    self.assertEqual(page.get_by_role("button", name="Valider", exact=True).count(), 0)
                    self.assertEqual(page.evaluate("localStorage.length"), 0)
                    self.assertEqual(page.evaluate("sessionStorage.length"), 0)
                    self.assertEqual(page.context.cookies(), [])
                    page.locator("#logout").click()
                    expect(page.locator("#connection")).to_be_visible()
                    expect(page.locator("#workspace")).to_be_hidden()
                    expect(page.locator("#result")).to_be_empty()
                    login(rev["token"])
                    expect(page.locator("#new")).to_be_hidden()
                    expect(page.locator("#jobs button")).to_have_count(1)
                    page.locator("#jobs button").first.click()
                    page.get_by_role("button", name="Valider", exact=True).click()
                    expect(page.locator("#state")).to_have_text("Validé")
                    self.assertEqual(store.get(a["id"], job["id"])["status"], "approved")
                    self.assertEqual(store.get(a["id"], job["id"])["events"][-1]["actor"],
                                     "key:" + rev["id"])
                    # A revoked key is rejected even from a previously authenticated page.
                    store.change_key(a["id"], rev["id"])
                    page.locator("#refresh").click()
                    expect(page.locator("#connection")).to_be_visible()
                    expect(page.locator("#workspace")).to_be_hidden()
                    self.assertEqual(errors, [])
                    browser.close()
            finally:
                server.should_exit = True
                thread.join(timeout=10)
                sock.close()
