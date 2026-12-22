# Student Leaderboard — Design

Date: 2026-12-20. Status: approved.

## Intent

A fun, public, game-style leaderboard to keep students engaged. The instructor
keeps scores in a spreadsheet; anyone can view the ranked board on a web page.
Later, each student's commits on a provided GitHub repo are shown too.

## Goals

- Rank students by total score; each activity/session scored 1–4.
- Spreadsheet is the only "database" (Google Sheets, published as CSV).
- Show GitHub commit counts per student for a configurable repo.
- Runs locally for now.

## Non-goals

- No logins, no admin UI (editing happens in the sheet).
- No backend, no build step, no framework.
- Not hosted yet.

## Anti-goals

- Commits must not override the instructor's score; they are displayed
  separately.

## Approaches

1. **Static `index.html` + vanilla JS reading CSV (chosen).** Zero deps, runs
   with `python3 -m http.server`. Google Sheets and GitHub both serve data
   to the browser directly.
2. Framework app (React/Next): overkill for one page.
3. Backend that reads Excel/OneDrive: needs auth and a server; no benefit now.

## Design

- `config.js`: `csvUrl` (default `data.csv`, later the Google Sheet published
  CSV URL) and `repo` (`"owner/name"`, blank hides commits).
- Sheet columns: `name`, `github`, then any number of session columns.
  Total = sum of session columns; blank or non-numeric cells count as 0.
- Ranking: descending total; ties share a rank (competition ranking: 1,1,3).
- Commits: one call per page load,
  `GET https://api.github.com/repos/{repo}/contributors?per_page=100`,
  matched to each student's `github` login (case-insensitive). Counts commits
  on the default branch that GitHub links to the account. One request per
  load (not one per student) because the unauthenticated limit is 60
  requests/hour per IP, and a classroom often shares one IP.
  Shown as a column plus a "top committer" badge.
- Look: top-3 podium, then the full ranked list.
- Sample `data.csv` ships for local development.

## Left to the builder

Visual styling, CSV parsing details (quoted fields must work, since Google
exports them), error messages when the CSV or GitHub fetch fails.

## Addendum: attendance page (2026-12-20, approved)

- Separate sheet tab, published as its own CSV (`attendanceCsvUrl`).
- Columns: `name`, then sessions. Cells: P/Present/Yes/TRUE = present,
  A/Absent/No/FALSE = absent, blank = not recorded, other text = shown as `?`
  and not counted.
- `attendance.html`: grid of students × sessions, attendance % over recorded
  sessions, sorted by % (nothing recorded goes last), "Perfect attendance"
  badge at 100%. Tab links switch between the two pages.
- Attendance does not affect leaderboard points (easy to add later).

## Addendum: fun features (2026-12-20, approved: "do all")

Attendance points (+1/present, config), rank movement vs. before the latest
filled session, star of the session, auto badges, levels (config thresholds),
player card dialog, optional `team` column with summed team board, and
`?screen` classroom mode with auto refresh (GitHub counts cached 5 min).
