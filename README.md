# MasterPlan

**Plan your ETH MSc Computational Science and Engineering (CSE) degree, compare alternative semesters, and keep track of your credits and grades.**

MasterPlan is a free, local-first study planner for CSE students at ETH Zurich. It runs in your browser on your own computer. There is no account, subscription, paid API key, Node.js runtime, Docker, or frontend build required for normal use.

- Keep your actual studies separate from hypothetical plans.
- Explore the ETH course catalogue, shortlist courses and organise semesters.
- Compare specialisations, workloads and timetables.
- Track provisional degree requirements and admission conditions.
- Store grades privately and simulate different exam outcomes.

![MasterPlan dashboard with illustrative coursework and degree progress](docs/screenshots/readme/01-dashboard.jpg)

> **Important:** MasterPlan is an independent student project, not an official ETH service or an official degree audit. The screenshots in this guide use synthetic demonstration data and a small local catalogue fixture, not a student's real record or live catalogue results. Course eligibility, degree requirements, future offerings and exam schedules must be verified with ETH.

## Contents

- [Install and run](#install-and-run)
- [Try an example](#try-an-example)
- [Step-by-step guide](#step-by-step-guide)
- [Private grades and study simulation](#private-grades-and-study-simulation)
- [Data, backup and privacy](#data-backup-and-privacy)
- [Current limitations](#current-limitations)
- [Development and tests](#development-and-tests)

## Install and run

You need **Python 3.10 or later** and a modern browser. No Python packages are required to run the app.

Clone the repository (or download and extract the complete repository ZIP from GitHub).

```sh
git clone https://github.com/Saxermi/masterplan.git
cd masterplan
```

| Platform | Start |
| --- | --- |
| Linux / macOS | Run `sh run.sh` from the project folder. |
| Windows | Double-click `run.bat` in the project folder. |

The launcher starts the local HTTP server and opens your browser. The default URL is [http://127.0.0.2:8765/](http://127.0.0.2:8765/); if that loopback address is unavailable, it falls back to `127.0.0.1`. Use the URL printed by the server. Keep the server running while you use the app; stop it with Ctrl+C in the terminal.

On the first launch, choose **EN** or **DE** at the top of the interface and select your preferred light or dark theme.

The course catalogue uses a local SQLite snapshot from [VVZAPI](https://github.com/markbeep/vvzapi), an independent, community-maintained project. Initial setup downloads a potentially large catalogue ZIP and requires internet access. It may take a minute before the download starts because MasterPlan limits its upstream requests. You can enter manual courses and manage plans while the catalogue is being prepared. Once installed, the catalogue can be searched offline.

### Startup troubleshooting

- If Python is not found or is too old, check `python3 --version` (Linux/macOS) or `python --version` (Windows), and install or select a Python 3.10+ interpreter. On Linux/macOS, optionally use `MASTERPLAN_PYTHON=python3.14 sh run.sh` with an installed interpreter.
- If `guidelines/cse-guidelines.json` is missing, download/clone the **whole repository** again. It is a project file, not a pip package. Do not delete your personal data folder.
- To start without opening a browser: `python3 server.py --no-browser --port 8765`.
- For a different loopback port: `sh run.sh --port 9000`.
- For catalogue download status, open **Settings → Offline VVZ catalogue**.
- This is a local application; a public hosted edition and standalone installers are not provided.

## Try an example

Want to explore MasterPlan before entering your studies? Download the [sample study plan JSON](docs/examples/readme-demo-plan.json):

1. Open **Study plans**.
2. Scroll to **Import / export study plans**.
3. Choose the example JSON file, select **Preview import**, then **Import as new plans**.
4. Open the resulting **Alternative spring (demo)** scenario and explore it in Semester planning, Timetable or Requirements.

The example is an intentionally incomplete fictitious plan; it is **not** a recommended ETH curriculum. Importing it creates a separate scenario and does not modify your actual plan or completed-course history. All grades in the walkthrough below are also synthetic.

## Step-by-step guide

### 1. Record your actual studies

The **Dashboard** is the overview of your real study record, not whichever scenario you are currently experimenting with. It shows credited ECTS planned, successfully completed credits, selected courses and open requirements.

Use **Semester planning** to keep your actual semesters up to date. Add semesters as needed, enter your completed courses and record future courses you actually intend to take. You can add courses manually, including those outside the ETH catalogue, or select courses from the shortlist. Use the course editor to adjust the credit category, assessment mode and status.

Use **Additional requirement** for admission conditions from your admission letter: these are tracked separately and do not count towards the 120 MSc credits. Use **Attend only** for courses you want to take for interest without counting credits.

### 2. Find and shortlist modules

Open the **Course catalogue**. Filter by programme, course category, semester and, where applicable, specialisation. You can search a course title or number and include a second semester.

![Example catalogue search for a fictitious CSE core course](docs/screenshots/readme/02-catalogue.jpg)

Select **Shortlist** for a course you're considering. The shortlist is a collection of candidates: a shortlisted course does not yet count towards your study plan. The **RW Bachelor / requirements** and **MSc core electives** filters can help you find additional admission courses or potential creditable electives, but catalogue membership alone does not establish eligibility.

A prior-semester offering may be used as a historical reference when planning an unpublished future semester. Historical references are explicitly marked; an FS or HS mismatch produces a warning. Always verify actual future availability before registering.

### 3. Build semesters and assign credits

Return to **Semester planning**. Under the shortlist assignment form, choose:

- the target plan (actual studies or an alternative scenario);
- the target semester;
- the applicable credit category, or each course's suggested category;
- one or more shortlisted courses.

Select **Assign selected**.

![Assigning a shortlisted course to a future spring semester as an elective](docs/screenshots/readme/03-assignment.jpg)

After a course is assigned, you can move it by drag-and-drop or **Change allocation**. Semester changes reset the course's selected meetings, since an old timetable may no longer apply. You can lock completed courses or semesters to prevent accidental modifications, and use the course editor to distinguish specialisation lectures from seminars.

### 4. Explore alternatives without changing your actual plan

Open **Study plans**. Select **Copy actual study plan** to create a named snapshot of your existing studies, including the completed course history and semester structure. You no longer need to export a JSON file and reimport it merely to start a scenario. Alternatively, select **Start empty** or duplicate an existing scenario.

![Two saved scenarios alongside the actual plan, with copy and comparison controls](docs/screenshots/readme/04-scenarios.jpg)

For example, copy your actual plan as *Alternative spring*, then move a planned computational physics lecture from FS 2027 to HS 2027 in the copy. The actual plan stays unchanged. Scenario snapshots retain their copied history; later changes to the actual record do not silently rewrite them.

In **Comparison**, use **All requirements** to compare ECTS totals and provisional open requirements. Choose **Semester vs. semester** to compare individual terms, including across different plans. Shared courses and those present in only one alternative are shown separately.

![FS 2027 comparison: moving the demonstration physics course removes it from one alternative without changing the actual plan](docs/screenshots/readme/05-comparison.jpg)

### 5. Plan a timetable

Open **Timetable**, choose the plan and semester, and select lecture or exercise-group times from the course details when available. For a manual event, mark a time range on the calendar, choose the assigned course and save the meeting. Alternatively, enter start/end times and room information directly. You can create several weekly meetings for one course.

![Weekly timetable with fictitious Monday and Wednesday meeting times](docs/screenshots/readme/07-timetable.jpg)

Conflicting events are flagged visually. Historical offering times are not guaranteed for the target semester, and a course listed only by appointment may need manual scheduling. MasterPlan does not automatically register you for lectures or exercise groups.

### 6. Track provisional study requirements

Open **Requirements** and choose the plan you want to examine.

![Provisional degree requirements showing completed versus planned credits](docs/screenshots/readme/08-requirements.jpg)

MasterPlan distinguishes planned credits from completed credits, checks the configured category requirements, and warns about duplicate module credits, conflicts in core-course selection, credit reuse and other allocation issues. It allows incomplete drafts and flags issues instead of preventing you from exploring alternatives.

The rules currently model the 120-credit MSc structure, including the main area, core courses, specialisation lectures and seminar, electives, case studies, semester project, Science in Perspective, thesis and Scientific Works. A plan with sufficient total ECTS is not necessarily academically valid. More than 130 ECTS generates a transcript-selection warning rather than prohibiting surplus study.

**Specialisation and thesis caution:** select your Bachelor background in Requirements. For graduates of other Bachelor programmes, the five specialisation courses must belong to one eligible major field. ETH RW/CSE Bachelor graduates can record their previous field and check the permitted major/minor alternatives. Clearly incompatible recorded field combinations invalidate the specialisation requirement; unknown fields or unresolved background are review warnings rather than confirmed recognition. Individual admission decisions, course recognition and thesis prerequisite sequencing still require manual review. Do not treat a green preliminary check as official approval.

For definitive requirements, use your admission letter, the applicable ETH study regulations and [official MSc CSE guidelines](https://ethz.ch/content/dam/ethz/special-interest/study-programme-websites/ms-compsci-and-eng-dam/documents/master-programme/MSc-CSE-Guidelines.pdf).

### 7. Export or import a study plan

In **Study plans → Import / export study plans**, choose a plan and export it to JSON. You can export all plans as a bundle or export study planning information as CSV where offered. JSON preserves courses, semesters, classifications, source terms, meetings, locks and assessment modes. Use **Preview import** before applying a JSON file.

![Preview of importing a complete demo scenario, with ECTS totals and historical-reference warning](docs/screenshots/readme/06-import.jpg)

Imports create new scenarios; they do not replace your actual studies or existing plans. Study-plan files do not contain private grade-vault data. An exported plan is still personal academic information, so review it before sharing.

## Private grades and study simulation

The **Grades (private)** and **Study simulation** views use a separate password-encrypted vault. Enter a password to open/create it, and keep the password safe: it cannot be recovered if lost.

### Real grades

Use **Grades (private) → + Course grade** to enter numeric results, weights, pass/fail outcomes and, when appropriate, assessment formulas. Leave unknown grades empty rather than inventing a result. The app can estimate the required grade for outstanding components, subject to the limitations of its solver. Save changes with **Save encrypted**.

### What-if grades and exam statistics

Use **Study simulation** to import [example exam statistics JSON](docs/examples/exam-statistics.json) or a [grade-scenario JSON](docs/examples/grade-scenario.json). Each numerical/statistical example is illustrative, not an actual ETH exam result.

1. Preview the import and confirm the sources, course numbers and semesters.
2. Create a named grade scenario and select a study plan.
3. Explicitly choose whether to inherit actual grades.
4. Use the global assumption (mean ± a chosen standard-deviation factor) and individual course overrides. Resolve ambiguous statistics matches manually. Do not fill missing statistics with invented values.
5. Save scenarios in the encrypted vault. Pass/fail courses have their own outcomes and are not assigned fabricated numeric marks.

![Synthetic simulation showing estimated course grades, uncertainty factors and individual overrides](docs/screenshots/readme/09-simulation.jpg)

See [grade formulas, statistics, preparation imports and source handling](docs/analytics-and-imports.md) for the detailed workflow. The [statistics extraction prompt](docs/prompts-statistics.md) and [preparation prompt](docs/prompts-preparation.md) help convert source PDFs into JSON externally. Verify the extracted facts before importing; MasterPlan does not itself parse PDFs or call an AI service.

## Data, backup and privacy

| Data | Default location |
| --- | --- |
| Study plans, history, settings and course notes | `user-data/masterplan.json` |
| Encrypted grades, statistics and simulations | `user-data/grades.enc` (created once saved) |
| Selected data-folder preference | `user-data/storage-location.json` |
| Disposable course catalogue cache | `.cache/vvz/` |

The application stores study plans locally; only the grades/statistics vault is encrypted. Study-plan notes and advisory preparation assessments are not encrypted. No personal folder or cache should be committed to Git.

- Back up the complete personal data folder, including the encrypted vault.
- Use **Settings → Move/Open data folder** or set `MASTERPLAN_DATA_DIR` to choose a different location. A local cloud-sync folder is possible; **do not edit it simultaneously on multiple computers**. Let syncing finish before changing devices. Local fallback edits are not automatically merged into a missing sync folder.
- Use `MASTERPLAN_CACHE_DIR` to relocate the separate cache. After the initial snapshot, the app checks its metadata at most once a day while running (or on explicit refresh), and keeps the last valid database if a new download fails.
- The server is intentionally loopback-only, with no multi-user authentication. Never expose it to the public internet without implementing appropriate security.

## Current limitations

- No official ETH account, myStudies enrolment/transcript integration, or automatic academic recognition. Requirements are provisional and still need personal applicability checks.
- No confirmed future schedules for unpublished semesters, timetable optimiser, or complete recurring-event exception management.
- No automatic conflict resolution for simultaneous cloud edits, no hosted multi-user deployment or standalone installer.
- Grade models and formula/required-grade estimates are advisory, not the official final degree result.
- The current catalogue lookup is dependent on VVZAPI and, where necessary, publicly available ETH timetable data. A live snapshot was not downloaded during the README walkthrough.

Read the [feature inventory](docs/feature-inventory.md), [allocation validation](docs/allocation-validation.md), and [development history](docs/development-history.md) for the more technical details and known gaps.

## Development and tests

The app is built with Python's standard library and vanilla HTML/CSS/JavaScript. There is no build step.

```text
server.py              Local API and persistence
vvz_dump.py            Offline catalogue and validated snapshot download
vvz_schedule.py        ETH schedule fallback
web/                   UI and browser-side allocation, exchange and grade logic
guidelines/            Provisional machine-readable rules and schema
tests/                 Unit, HTTP integration and browser regression tests
docs/                  Validation, examples, screenshots and reference guides
```

From the repository root, run the Python and JavaScript suites locally:

```sh
python3 -m unittest discover -s tests -v
node --test tests/*.test.cjs
```

Node.js 22+ is only a development/test dependency. For the optional real-browser tests:

```sh
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium
python3 tests/browser_plan_copy.py
python3 tests/browser_semester_flow.py
python3 tests/readme_walkthrough.py
```

If using an independently installed compatible Chromium, set `CHROMIUM=/path/to/chromium`. The walkthrough runs an isolated local HTTP server with synthetic course and statistics data; it saves the screenshots and example plan in `docs/`. It never reads your personal study data.

The complete browser regression collection is under `tests/browser_*.py`. The separate HS26 integration test requires a real VVZ SQLite snapshot and uses public schedule fixtures. GitHub-hosted workflows are manual-only; local tests are preferred.

**Independent project.** Feedback, bug reports and contributions are welcome through [GitHub Issues](https://github.com/Saxermi/masterplan/issues). Data attribution: [VVZAPI](https://github.com/markbeep/vvzapi) and the [official ETH course catalogue](https://www.vvz.ethz.ch/).
