// Pure logic: no DOM, no network. Tested in leaderboard.test.js.

// RFC 4180-style CSV: quoted fields, "" escapes, CRLF, BOM (Google Sheets exports these).
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(f => f.trim() !== ''));
}

const SPECIAL = ['name', 'github', 'team'];
const key = s => s.trim().toLowerCase();
const byName = (a, b) => a.name.localeCompare(b.name);
const sum = xs => xs.reduce((a, b) => a + b, 0);

// Splits a sheet into the special columns (name, github, team) and every other (session) column.
function columns(rows) {
  const [header = [], ...body] = rows;
  const keys = header.map(key);
  const col = k => keys.indexOf(k);
  if (col('name') < 0) throw new Error('The sheet needs a "name" column.');
  const sessionCols = keys.map((_, i) => i).filter(i => !SPECIAL.includes(keys[i]));
  const cell = (r, k) => (col(k) < 0 ? '' : (r[col(k)] ?? '').trim());
  const named = body.filter(r => cell(r, 'name'));
  return { named, cell, sessionCols, sessions: sessionCols.map(i => header[i].trim()) };
}

// Competition ranking over a list already sorted by `field` (equal values share a rank: 1, 1, 3).
function rankBy(list, field, out) {
  list.forEach((s, i) => { s[out] = i > 0 && s[field] === list[i - 1][field] ? list[i - 1][out] : i + 1; });
}

// Last column index where anyone has something, so empty pre-made columns don't count as "latest".
const lastFilled = (lists, filled) => Math.max(-1, ...lists.map(xs => xs.findLastIndex(filled)));

// Accepts "user", "@user" or a github.com profile link; returns the bare username.
export function normalizeGithub(value) {
  const v = (value ?? '').trim();
  return v.match(/github\.com\/([^/?#\s]+)/i)?.[1] ?? v.replace(/^@/, '');
}

// GitHub username rules: letters, digits, single hyphens, not at the ends, max 39 chars.
export const validGithub = v => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(v);

// 'P' present, 'A' absent, '' not recorded, '?' unrecognised text (shown, not counted).
// TRUE/FALSE come from Google Sheets checkbox columns.
export function attendanceMark(value) {
  const v = (value ?? '').trim().toLowerCase();
  if (!v) return '';
  if (['p', 'present', 'true', 'yes'].includes(v)) return 'P';
  if (['a', 'absent', 'false', 'no'].includes(v)) return 'A';
  return '?';
}

export function buildAttendance(rows) {
  const { named, cell, sessionCols, sessions } = columns(rows);
  const students = named
    .map(r => {
      const marks = sessionCols.map(i => ({ mark: attendanceMark(r[i]), raw: (r[i] ?? '').trim() }));
      const present = marks.filter(m => m.mark === 'P').length;
      const recorded = present + marks.filter(m => m.mark === 'A').length;
      // Current run of presents, counting back from the latest recorded session; blanks are skipped.
      let streak = 0;
      for (let i = marks.length - 1; i >= 0 && marks[i].mark !== 'A'; i--) if (marks[i].mark === 'P') streak++;
      return { name: cell(r, 'name'), marks, present, recorded, streak, pct: recorded ? Math.round((present / recorded) * 100) : null };
    })
    // Highest % first; students with nothing recorded go last.
    .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || byName(a, b));
  return { sessions, students };
}

export function badges(s) {
  const out = [];
  if (s.scores.some(v => v >= 4)) out.push('perfect');
  if (s.scores.some((_, i) => i >= 2 && s.scores.slice(i - 2, i + 1).every(v => v >= 4))) out.push('hattrick');
  if (s.attendance?.streak >= 3) out.push('fire');
  if (s.attendance?.recorded >= 3 && s.attendance.pct === 100) out.push('never');
  return out;
}

// attendance: result of buildAttendance (or null). Students are matched by name, ignoring case.
export function buildBoard(rows, { attendance = null, attendancePoints = 0 } = {}) {
  const { named, cell, sessionCols, sessions } = columns(rows);
  const att = new Map((attendance?.students ?? []).map(a => [key(a.name), a]));

  const base = named.map(r => ({
    name: cell(r, 'name'), github: normalizeGithub(cell(r, 'github')), team: cell(r, 'team'),
    scores: sessionCols.map(i => Number(r[i]) || 0),
    att: att.get(key(cell(r, 'name'))),
  }));
  const latest = lastFilled(base.map(s => s.scores), v => v > 0);
  const latestAtt = lastFilled([...att.values()].map(a => a.marks), m => m.mark === 'P' || m.mark === 'A');

  const students = base.map(({ att: a, ...s }) => {
    const present = a?.present ?? 0;
    const presentBefore = present - (a?.marks[latestAtt]?.mark === 'P' ? 1 : 0);
    const scorePoints = sum(s.scores);
    const student = {
      ...s,
      scorePoints,
      attendancePoints: present * attendancePoints,
      total: scorePoints + present * attendancePoints,
      prevTotal: scorePoints - (s.scores[latest] ?? 0) + presentBefore * attendancePoints,
      attendance: a ? { present, recorded: a.recorded, pct: a.pct, streak: a.streak, marks: a.marks } : null,
    };
    student.badges = badges(student);
    return student;
  });

  rankBy([...students].sort((a, b) => b.prevTotal - a.prevTotal || byName(a, b)), 'prevTotal', 'prevRank');
  students.sort((a, b) => b.total - a.total || byName(a, b));
  rankBy(students, 'total', 'rank');

  const best = latest < 0 ? 0 : Math.max(...students.map(s => s.scores[latest]));
  return {
    sessions,
    attendanceSessions: attendance?.sessions ?? [],
    students,
    hasHistory: latest >= 1, // movement arrows only make sense once there's a previous session
    star: best > 0 ? { session: sessions[latest], points: best, students: students.filter(s => s.scores[latest] === best) } : null,
  };
}

// levels: [[minPoints, name], ...] ascending, first entry at 0.
export function levelFor(total, levels) {
  let i = 0;
  while (i + 1 < levels.length && total >= levels[i + 1][0]) i++;
  const [min, name] = levels[i];
  const next = levels[i + 1];
  return { name, index: i, next: next?.[1] ?? null, toNext: next ? next[0] - total : 0, progress: next ? (total - min) / (next[0] - min) : 1 };
}

export function teamBoard(students) {
  const teams = new Map();
  for (const s of students) {
    if (!s.team) continue;
    const t = teams.get(key(s.team)) ?? { team: s.team, total: 0, members: [] };
    t.total += s.total;
    t.members.push(s.name);
    teams.set(key(s.team), t);
  }
  const list = [...teams.values()].sort((a, b) => b.total - a.total || a.team.localeCompare(b.team));
  rankBy(list, 'total', 'rank');
  return list;
}

// Date cell to 'YYYY-MM-DD' (local). Google exports dates as displayed, so ISO is safest; others go through Date.
export function toISODate(value) {
  const v = (value ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const d = new Date(v);
  if (!v || isNaN(d)) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Days tab: day, date, topic. today: 'YYYY-MM-DD'. Current day = last row whose date is on or before today.
export function currentDay(rows, today) {
  const [header = [], ...body] = rows;
  const keys = header.map(key);
  const col = k => keys.indexOf(k);
  if (col('date') < 0) throw new Error('The Days tab needs a "date" column.');
  const days = body
    .map((r, i) => ({ day: (r[col('day')] ?? '').trim() || String(i + 1), date: toISODate(r[col('date')]), topic: (r[col('topic')] ?? '').trim() }))
    .filter(d => d.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!days.length) return null;
  const index = days.findLastIndex(d => d.date <= today);
  const daysUntil = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
  const state = index < 0 ? 'before' : index === days.length - 1 && today > days[index].date ? 'after' : 'during';
  return { days, index, total: days.length, state, startsIn: index < 0 ? daysUntil(today, days[0].date) : 0 };
}

