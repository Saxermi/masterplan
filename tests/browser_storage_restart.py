"""Move/open data in Settings and restart the actual local server; no cloud data."""
from contextlib import contextmanager
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import URLError
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def launch(root, override=None):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = f"http://127.0.0.1:{port}"
    env = dict(os.environ, MASTERPLAN_CACHE_DIR=str(root / "cache"))
    env.pop("MASTERPLAN_DATA_DIR", None)
    if override:
        env["MASTERPLAN_DATA_DIR"] = str(override)
    args = [
        sys.executable, "-c",
        "from pathlib import Path; import sys, server; "
        "server.DEFAULT_DATA=Path(sys.argv.pop(1)); "
        "server.STORAGE_PREFERENCE=Path(sys.argv.pop(1)); "
        "server.VvzDump.check=lambda *a, **k: None; server.main()",
        str(override or root / "local"), str(root / "preference.json"),
        "--no-browser", "--host", "127.0.0.1", "--port", str(port),
    ]
    proc = subprocess.Popen(args, cwd=ROOT, env=env, stdout=subprocess.DEVNULL)
    try:
        until = time.monotonic() + 8
        while True:
            try:
                with urlopen(url + "/api/storage", timeout=0.5):
                    break
            except URLError:
                if proc.poll() is not None or time.monotonic() >= until:
                    raise
                time.sleep(0.05)
        yield url
    finally:
        proc.terminate()
        proc.wait(timeout=5)


def main():
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as playwright:
        root = Path(tmp).resolve()
        cloud = root / "Sync Folder"
        browser = playwright.chromium.launch(
            executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"), args=["--no-sandbox"]
        )
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))

        def settings(url):
            page.goto(url)
            page.locator('[data-nav="settings"]').click()

        def select(action, folder):
            page.once("dialog", lambda dialog: dialog.accept(str(folder)))
            with page.expect_response(lambda r: r.url.endswith("/api/storage") and r.request.method == "POST") as response:
                page.locator(f'[data-action="{action}"]').click()
            assert response.value.ok, response.value.text()
            page.wait_for_function("(path) => document.querySelector('#folder-label')?.textContent === path", arg=str(folder))

        with launch(root) as url:
            settings(url)
            select("move-folder", cloud)
            (cloud / "grades.enc").write_text('{"ciphertext":"opaque fixture"}')
            assert json.loads((root / "preference.json").read_text()) == {"folder": str(cloud)}
        with launch(root) as url:
            settings(url)
            page.wait_for_function("(path) => document.querySelector('#folder-label')?.textContent === path", arg=str(cloud))
            assert page.request.get(url + "/api/grades").json()["encrypted"]["ciphertext"] == "opaque fixture"

        offline = root / "offline"
        cloud.rename(offline)
        with launch(root) as url:
            page.goto(url)
            page.locator("#storage-fallback").wait_for()
            assert not cloud.exists()
            assert page.request.get(url + "/api/storage").json() == {"folder": str(root / "local"), "usingFallback": True}
        offline.rename(cloud)
        with launch(root, override=root / "override") as url:
            assert page.request.get(url + "/api/storage").json()["folder"] == str(root / "override")
        with launch(root) as url:
            settings(url)
            page.wait_for_function("(path) => document.querySelector('#folder-label')?.textContent === path", arg=str(cloud))
            assert not page.locator("#storage-fallback").count()
            select("open-folder", root / "local")
        with launch(root) as url:
            assert page.request.get(url + "/api/storage").json() == {"folder": str(root / "local"), "usingFallback": False}
        assert not errors, errors
        browser.close()
        print("STORAGE RESTART PASSED: move, restart, vault, missing-folder warning, recovery, override and open")


if __name__ == "__main__":
    main()
