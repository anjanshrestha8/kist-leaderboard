# Class Leaderboard

A static leaderboard page. Scores come from a CSV file: the local `data.csv` for now, or a published Google Sheet later.

## Run locally

```bash
python3 serve.py              # then open http://localhost:8000
node --test                   # unit tests
```

## Sheet format

| name | github | Session 1 | Session 2 | ... |
|------|--------|-----------|-----------|-----|
| Aarav | aarav-dev | 3 | 4 | |

- `name` is required. `github` is optional. Every other column counts as a session score (1–4).
- Total = sum of the session columns. Blank cells count as 0.
- Equal totals share a rank.

## Configure (`config.js`)

- `csvUrl`: set to your Google Sheet's CSV link. In the sheet, open File > Share > Publish to web, pick the tab, choose CSV, then Publish. Google can take up to about 5 minutes to show edits.
- `repo`: set to `'owner/name'` to show commit counts. Counts come from GitHub's contributors list for the default branch, and they only include commits whose email is linked to the student's GitHub account.

## Attendance page (`attendance.html`)

Use a separate tab in the sheet: `name`, then one column per session.

- `P`, `Present`, `Yes` or a ticked checkbox (`TRUE`) means present. `A`, `Absent`, `No` or an unticked checkbox (`FALSE`) means absent. Capital letters don't matter.
- A blank cell means not recorded, so it doesn't count. Any other text, such as `Late`, shows as `?` and doesn't count.
- Attendance % = present ÷ recorded sessions.
- Set `attendanceCsvUrl` in `config.js`. Publish only the Attendance tab, not "Entire document", so the link points at that tab.

## Fun features (leaderboard page)

- **Attendance points**: each present session adds `attendancePoints` (default 1) to a student's total. Students are matched between the two tabs by name, ignoring capital letters. Set it to 0 to turn this off.
- **Rank movement**: ▲/▼ shows the change since before the latest session that has any score.
- **Star of the session**: whoever scored highest in the latest session. Ties are shared.
- **Badges**: ⭐ Perfect 4, 🎩 Hat-trick (three 4s in a row), 🔥 On fire (present 3+ sessions in a row), 🛡️ Never missed (100% over 3+ sessions), 💻 First commit, 🏆 Top committer.
- **Levels**: set the names and point thresholds in `levels` in `config.js`.
- **Player card**: click a name to see the student's level progress, score for each session, attendance and badges.
- **Teams**: add a `team` column to the scores tab, and a Teams page (sum of members' points) fills in. Open it from the Teams tab.
- **Classroom screen mode**: open `index.html?screen` for bigger text and automatic refresh every `screenRefreshSeconds`.

## Student features

- **This is me**: a student clicks their name, then "This is me" in the player card. Their row turns gold with a "You" tag on every page, and a 📍 Find me button scrolls to it. This is saved only in that browser.
- **Day tracker** (`daysCsvUrl`): add a `Days` tab with the columns `day, date, topic`, one row per class day. Write dates as `YYYY-MM-DD`, for example `2026-12-21`. Other formats may not be read correctly. The leaderboard shows "Day N of 10", the topic, and a progress bar.
