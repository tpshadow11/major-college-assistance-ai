# Major and College Assistance AI Project

A planner for students moving from a California community college to a university. Enter your courses by semester and it shows which transfer, major and minor requirements they already meet, and what is still open.

**Use it: https://tpshadow11.github.io/major-college-assistance-ai/**

It currently covers one route: **Orange Coast College to UC Berkeley, Applied Mathematics (Data Science cluster)**, with optional EECS and Data Science minors.

## Why

Requirements for one transfer student are spread over ASSIST, the community college's IGETC list, and separate pages for the major, each minor and the college. The rules also interact: one course may fill several requirements in one place and be barred from doing so in another. This project puts them in one plan.

## What it does

- **Matches transfer courses.** 723 UC-transferable OCC courses, with their IGETC areas and Berkeley equivalents.
- **Checks IGETC and the Mathematics AS-T**, including the language requirement met by high school study.
- **Checks 27 major and minor requirements**, plus college units and residence.
- **Applies the overlap rules**, such as how many upper division courses a major and its minors may share.
- **Shows what a change does.** Open a course to see what would be left uncovered without it.
- **Saves plans** in your browser. Copy a backup to move them, or copy a text summary for an advisor.

## Run it

There is no build step and nothing to install.

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

To put it online with GitHub Pages: Settings, Pages, deploy from the `main` branch, root folder.

When you change a script, raise the `?v=` number on the script tags in `index.html` so returning visitors get the new files.

## Tests

```
node --test
```

## How it works

| File | Purpose |
| --- | --- |
| `data.js` | Berkeley courses, Data Science electives, ethics options |
| `transfer.js` | OCC courses, ASSIST equivalents, IGETC and AS-T matching |
| `engine.js` | Berkeley requirements and the solver |
| `app.js` | Interface, saving, dialogs |
| `index.html` | Page and styles |

Assigning courses is a constraint problem. A course that could count for the major, the EECS minor or the Data Science minor may be allowed to fill only one of them. The solver lists the possible course sets for each program, throws out combinations that break an overlap rule, and keeps the one that fills the most requirements. It stops early once no remaining combination can do better.

IGETC uses bipartite matching: one course per area, with the two social science courses coming from different subjects.

## Sources

- [ASSIST](https://assist.org), Orange Coast College to UC Berkeley, 2024-2025 agreements
- [Applied Mathematics major](https://math.berkeley.edu/undergraduate/major/applied)
- [EECS minor](https://eecs.berkeley.edu/resources/undergrads/minors/eecs/)
- [Data Science minor](https://cdss.berkeley.edu/dsus/academics/data-science-minor)
- [L&S minor rules](https://lsadvising.berkeley.edu/majors-minors/minors) and [transfer degree requirements](https://lsadvising.berkeley.edu/sites/default/files/ls_degree_reqs_transfer_students_fa25after.pdf)

Rules were read in December 2026.

## Limitations

- One community college, one university and one major so far.
- The data is a snapshot. Agreements and requirements change each year.
- It does not check class times, prerequisites, or whether a course is offered in a given term.
- There is no AI feature in the app yet. It was built with Claude.
- It is not official advice. Confirm plans with an advisor and your degree audit.

## Possible next steps

- Add more colleges and majors by moving each route into its own data file
- Read courses from an unofficial transcript
- Answer planning questions in plain language, with the solver checking each answer
