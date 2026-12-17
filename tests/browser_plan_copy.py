"""Exercise plan downloads, import routing and snapshots in a temporary store."""
import json
import os
import shutil
import tempfile
import threading
from http.server import ThreadingHTTPServer
from unittest.mock import Mock

from playwright.sync_api import sync_playwright
from browser_allocations import Handler, Store, course, initial_state


def run(page, url):
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    page.click('[data-nav="plans"]')

    def read():
        return page.request.get(url + "/api/state").json()

    def save_click(selector):
        with page.expect_response(lambda r: r.url.endswith("/api/state") and r.request.method == "POST") as response:
            page.click(selector)
        assert response.value.ok
        return response.value.json()

    def download():
        with page.expect_download() as result:
            page.click('[data-action="export-study-json"]')
        return result.value.path()

    def preview(path, picker):
        page.set_input_files(picker, path)
        page.wait_for_function("id=>document.querySelector(id).form.elements.json.value.length>0", arg=picker)
        page.locator(picker).locator("xpath=ancestor::form").locator('button[type="submit"]').click()

    before = read()
    page.select_option("#export-plan", "actual")
    path = download()
    assert "2025W" in json.loads(path.read_text())["plan"]["semesters"]
    preview(path, "#exchange-file")
    page.click('[data-action="preview-study-plan"]')
    page.wait_for_selector("#study-plan-preview")
    assert read() == before
    imported = save_click('[data-action="study-plan-apply"]')
    page.wait_for_function("id=>document.querySelector('#export-plan').value===id", arg=imported["activePlan"])
    preview(download(), "#study-plan-file")
    page.wait_for_selector("#study-plan-preview")
    prior = save_click('[data-action="study-plan-apply"]')
    assert len(prior["plans"]) == len(before["plans"]) + 2

    page.click('[data-nav="semesters"]')
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.click('[data-action="copy-actual"]')
    assert read() == prior
    page.once("dialog", lambda dialog: dialog.accept("Frozen"))
    saved = save_click('[data-action="copy-actual"]')
    copy = saved["plans"][-1]
    assert copy["frozenHistory"] and copy["name"] == "Frozen"
    assert len(copy["courses"]) == 2 and "2025W" in copy["semesters"]
    assert copy["courses"][0]["events"] == prior["actualPlan"]["courses"][0]["events"]
    assert saved["plans"][:-1] == prior["plans"]
    page.reload()
    page.click('[data-nav="semesters"]')
    target = f'[data-plan-id="{copy["id"]}"][data-id="{copy["courses"][1]["id"]}"]'
    save_click('[data-action="lock-course"]' + target)
    page.click('[data-action="edit-course"]' + target)
    page.fill('#module-edit-form [name="title"]', "Changed in snapshot")
    edited = save_click('#module-edit-form button[type="submit"]')
    assert edited["plans"][-1]["courses"][1]["title"] == "Changed in snapshot"
    for key in ("actualPlan", "history"):
        assert edited[key] == prior[key]
    page.once("dialog", lambda dialog: dialog.accept("Frozen"))
    sibling = save_click('[data-action="copy-actual"]')
    assert sibling["plans"][:-1] == edited["plans"]
    assert sibling["plans"][-1]["name"] == "Frozen (2)"
    page.click('[data-action="edit-course"][data-plan-id="actual"]')
    page.select_option('#module-edit-form [name="status"]', "completed")
    changed = save_click('#module-edit-form button[type="submit"]')
    assert len(changed["history"]) == 2 and changed["plans"] == sibling["plans"]
    page.reload()
    page.click('[data-nav="plans"]')
    page.select_option("#export-plan", copy["id"])
    rows = json.loads(download().read_text())["courses"]
    assert [(c["semester"], c["status"]) for c in rows] == [("2025W", "completed"), ("2026W", "planned")]
    assert rows[0]["title"] == "Changed in snapshot"
    page.click('[data-nav="simulation"]')
    page.fill('#grades-unlock-form [name="password"]', 'Synthetic-only-for-import')
    page.click('#grades-unlock-form button')
    preview(path, "#exchange-file")
    page.click('[data-action="preview-study-plan"]')
    page.wait_for_selector("#study-plan-preview")
    assert read() == changed
    assert not errors, errors


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        server.store = Store(folder)
        server.vvz_dump = Mock()
        server.vvz_dump.status.return_value = {"available": False, "phase": "missing"}
        state = initial_state()
        state["language"] = "en"
        event = dict(day=1, start="10:00", end="11:00")
        state["actualPlan"]["courses"] = [course("core", 6, events=[event])]
        state["history"] = [course("elective", 4, status="completed", semester="2025W")]
        server.store.save(state)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"))
            run(browser.new_page(), f"http://127.0.0.1:{server.server_port}")
            print("Plan copy and import browser checks passed")
        finally:
            server.shutdown()
            server.server_close()
