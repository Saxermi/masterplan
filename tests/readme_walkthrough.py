"""Reproduce English README screenshots using an isolated synthetic student record.

No live catalogue access, real grades or existing personal files are used.
Run: CHROMIUM=/path/to/chromium python tests/readme_walkthrough.py
"""
from pathlib import Path
from http.server import ThreadingHTTPServer
import json
import os
import shutil
import tempfile
import threading

from playwright.sync_api import sync_playwright
from browser_allocations import ROOT, Handler, Store, course, initial_state
from server import LocalCatalog, VvzCache, VvzDump, DEGREES, CATEGORY_PATHS, ELIGIBLE_CORE_PROGRAMMES, SPECIALISATIONS
from test_vvz_dump import make_db


def main():
    shots = ROOT / 'docs' / 'screenshots' / 'readme'
    shots.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='masterplan-readme-') as tmp:
        root = Path(tmp)
        db = root / 'catalog.sqlite'
        make_db(db)
        server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        server.store = Store(root / 'personal')
        server.catalog = LocalCatalog(db, DEGREES, CATEGORY_PATHS, ELIGIBLE_CORE_PROGRAMMES, SPECIALISATIONS)
        server.vvz = VvzCache(root / 'cache')
        server.vvz_dump = VvzDump(root / 'cache', server.vvz, server.catalog)
        state = initial_state()
        state['language'] = 'en'
        state['actualPlan']['name'] = 'Actual studies'
        state['actualPlan']['courses'] = [
            course('core', 6, title='Numerical modelling (demo)', number='DEMO-001',
                   events=[dict(day=0, start='09:15', end='11:00', building='HG', floor='E', room='33.1', source='manual')]),
            course('elective', 6, title='Scientific programming (demo)', number='DEMO-002',
                   events=[dict(day=2, start='13:15', end='15:00', building='ML', floor='H', room='48', source='manual')]),
            course('specialisation', 6, title='Computational physics (demo)', number='DEMO-003',
                   semester='2027S', specialisation='Physics', subtype='lecture'),
        ]
        state['history'] = [course('core', 6, status='completed', title='Applied mathematics (demo)', number='DEMO-000')]
        state['plans'] = state['plans'][:1]
        server.store.save(state)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(headless=True, executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'), args=['--no-sandbox'])
                page = browser.new_page(viewport={'width': 1480, 'height': 1040}, device_scale_factor=1, locale='en-GB')
                page.set_default_timeout(10000)
                errors = []
                page.on('pageerror', lambda e: errors.append(str(e)))
                def nav(key):
                    page.locator('[data-nav="' + key + '"]').click()
                    page.evaluate('window.scrollTo(0,0)')
                def shot(name, selector=None):
                    f = shots / (name + '.jpg')
                    if selector:
                        page.locator(selector).screenshot(path=str(f), type='jpeg', quality=88)
                    else:
                        page.screenshot(path=str(f), type='jpeg', quality=88)
                page.goto(f'http://127.0.0.1:{server.server_port}')
                page.wait_for_selector('.metric')
                shot('01-dashboard')
                nav('catalog')
                form = page.locator('#search-form')
                form.locator('[name="semester"]').select_option('2026W')
                form.locator('[name="programme"]').select_option('cse')
                form.locator('[name="category"]').select_option('core')
                form.locator('[name="q"]').fill('CSE Calculation')
                form.locator('button[type="submit"]').click()
                page.wait_for_selector('[data-action="shortlist-result"]')
                shot('02-catalogue')
                page.locator('[data-action="shortlist-result"]').first.click()
                page.wait_for_function("async()=>((await(await fetch('/api/state')).json()).interests.length===1)")
                nav('semesters')
                page.locator('#assign-course-form input[name="interest"]').check()
                page.locator('#assign-course-form [name="semester"]').select_option('2027S')
                page.locator('#assign-course-form [name="role"]').select_option('elective')
                shot('03-assignment','#assign-course-form')
                page.locator('[data-action="assign-interest"]').click()
                page.wait_for_function("async()=>((await(await fetch('/api/state')).json()).actualPlan.courses.length===4)")
                nav('plans')
                page.once('dialog', lambda dialog: dialog.accept('Alternative spring (demo)'))
                page.locator('[data-action="copy-actual"]').click()
                page.wait_for_function("async()=>((await(await fetch('/api/state')).json()).plans.length===2)")
                copied = server.store.get()['plans'][-1]
                assert copied['frozenHistory']
                old_actual = server.store.get()['actualPlan']
                tracked = next(c for c in copied['courses'] if c['number']=='DEMO-003')
                page.locator(f'[data-action="reassign-course"][data-plan-id="{copied["id"]}"][data-id="{tracked["id"]}"]').click()
                page.locator('#reassign-form [name="semester"]').select_option('2027W')
                page.locator('#reassign-form [data-action="apply-reassignment"]').click()
                page.wait_for_function("async id=>((await(await fetch('/api/state')).json()).plans.find(p=>p.id===id).courses.find(c=>c.number==='DEMO-003').semester==='2027W')",arg=copied['id'])
                assert server.store.get()['actualPlan']==old_actual
                nav('plans')
                shot('04-scenarios')
                page.get_by_role('button', name='Semester vs. semester', exact=True).click()
                page.locator('#compare-left-plan').select_option('actual')
                page.locator('#compare-right-plan').select_option(copied['id'])
                page.locator('#compare-left-sem').select_option('2027S')
                page.locator('#compare-right-sem').select_option('2027S')
                page.locator('.compare-controls').locator('xpath=..').screenshot(path=str(shots/'05-comparison.jpg'),type='jpeg',quality=88)
                page.locator('#export-plan').select_option(copied['id'])
                with page.expect_download() as dl:
                    page.locator('[data-action="export-study-json"]').click()
                raw = Path(dl.value.path()).read_text()
                assert json.loads(raw)['plan']['name']=='Alternative spring (demo)'
                (ROOT / 'docs' / 'examples' / 'readme-demo-plan.json').write_text(raw+'\n',encoding='utf-8')
                page.locator('#study-plan-import-form [name="json"]').fill(raw)
                page.locator('#study-plan-import-form button[type="submit"]').click()
                page.wait_for_selector('#study-plan-preview')
                shot('06-import','#study-plan-transfer')
                page.locator('[data-action="study-plan-apply"]').click()
                page.wait_for_function("async()=>((await(await fetch('/api/state')).json()).plans.length===3)")
                assert server.store.get()['actualPlan']==old_actual
                page.locator('[data-action="edit-actual"]').click()
                page.wait_for_function("async()=>((await(await fetch('/api/state')).json()).activePlan==='actual')")
                nav('schedule')
                page.locator('[data-change="active-plan"]').select_option('actual')
                page.wait_for_function("()=>document.querySelector('[data-change=\"active-plan\"]').value==='actual'")
                page.locator('#schedule-sem').select_option('2026W')
                page.get_by_text('Numerical modelling (demo)',exact=True).first.wait_for()
                shot('07-timetable')
                nav('requirements')
                page.wait_for_function("()=>document.querySelector('[data-change=\"active-plan\"]').value==='actual'")
                shot('08-requirements')
                nav('simulation')
                page.locator('#grades-unlock-form [name="password"]').fill('Synthetic-demo-only-password')
                page.locator('#grades-unlock-form button').click()
                page.wait_for_selector('#exchange-form')
                stats={'schemaVersion':1,'kind':'masterplan-statistics','name':'Synthetic example statistics','courses':[{'number':c['number'],'semester':c['semester'],'mean':4.8,'stddev':.5,'passRate':85,'source':{'document':'Example only — not actual exam statistics'}} for c in old_actual['courses']]}
                page.locator('#exchange-form [name="json"]').fill(json.dumps(stats))
                page.locator('#exchange-form button[type="submit"]').click()
                page.locator('[data-action="exchange-apply"]').click()
                page.wait_for_selector('#statistics-scenario-form')
                form=page.locator('#statistics-scenario-form')
                form.locator('[name="plan"]').select_option('actual')
                form.locator('[name="name"]').fill('Illustrative grade assumptions')
                form.locator('[name="useActual"]').select_option('no')
                form.locator('button[type="submit"]').click()
                page.wait_for_selector('#simulation-select')
                page.wait_for_function("()=>!document.querySelector('#toast').classList.contains('show')")
                shot('09-simulation','#simulation-courses')
                assert not errors, errors
                print('README demo passed: catalogue, allocation, snapshot isolation, comparison, JSON preview, timetable, requirements and synthetic grade simulation.')
                browser.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=2)


if __name__ == '__main__':
    main()
