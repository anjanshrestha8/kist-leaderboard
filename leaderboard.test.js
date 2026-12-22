import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, buildBoard, buildAttendance, attendanceMark, levelFor, teamBoard, normalizeGithub, validGithub, toISODate, currentDay } from './leaderboard.js';

const board = (csv, att, pts = 1) => buildBoard(parseCSV(csv), att ? { attendance: buildAttendance(parseCSV(att)), attendancePoints: pts } : {});
const pick = (list, ...fields) => list.map(s => fields.map(f => s[f]));

test('parseCSV handles quotes, escaped quotes, CRLF, BOM and trailing newline', () => {
  const csv = '\uFEFFname,github,S1\r\n"Doe, Jane","j",3\r\n"Say ""hi""",,4\r\n\r\n';
  assert.deepEqual(parseCSV(csv), [
    ['name', 'github', 'S1'],
    ['Doe, Jane', 'j', '3'],
    ['Say "hi"', '', '4'],
  ]);
});

test('parseCSV keeps a last row without newline', () => {
  assert.deepEqual(parseCSV('a,b\n1,2'), [['a', 'b'], ['1', '2']]);
});

test('buildBoard sums sessions; blank and non-numeric count as 0; team is not a session', () => {
  const { sessions, students } = board('Name,GitHub,Team,S1,S2,S3\nAna,ana,Red,3,,x\nBo,,,4,4,1');
  assert.deepEqual(sessions, ['S1', 'S2', 'S3']);
  assert.deepEqual(pick(students, 'name', 'github', 'team', 'total'), [['Bo', '', '', 9], ['Ana', 'ana', 'Red', 3]]);
});

test('buildBoard ties share a rank (1,1,3), tie order is alphabetical', () => {
  const { students } = board('name,S1\nZed,4\nAmy,4\nCal,2');
  assert.deepEqual(pick(students, 'name', 'rank'), [['Amy', 1], ['Zed', 1], ['Cal', 3]]);
});

test('buildBoard skips rows without a name and works without github/team columns', () => {
  const { students } = board('name,S1\n,4\nAmy,2');
  assert.deepEqual(pick(students, 'name', 'github', 'team', 'total', 'rank'), [['Amy', '', '', 2, 1]]);
});

test('buildBoard throws a clear error when the name column is missing', () => {
  assert.throws(() => board('student,S1\nAmy,2'), /"name" column/);
});

test('buildBoard adds attendance points, matching names ignoring case', () => {
  const { students } = board('name,S1\nAmy,2\nBo,3', 'name,A1,A2\namy,P,P\nBo,A,P', 1);
  assert.deepEqual(pick(students, 'name', 'scorePoints', 'attendancePoints', 'total'), [['Amy', 2, 2, 4], ['Bo', 3, 1, 4]]);
});

test('buildBoard previous rank excludes the latest filled session; empty trailing columns ignored', () => {
  // Before S2, Bo led 4-1; after S2, Amy leads 5-4. S3 is an empty pre-made column.
  const { students, hasHistory } = board('name,S1,S2,S3\nAmy,1,4,\nBo,4,0,');
  assert.equal(hasHistory, true);
  assert.deepEqual(pick(students, 'name', 'rank', 'prevRank'), [['Amy', 1, 2], ['Bo', 2, 1]]);
});

test('buildBoard previous total also removes the latest attendance point', () => {
  const { students } = board('name,S1,S2\nAmy,2,2', 'name,A1,A2\nAmy,P,P', 1);
  assert.deepEqual(pick(students, 'total', 'prevTotal'), [[6, 3]]);
});

test('buildBoard star of the session: top score in latest filled session, ties shared', () => {
  const { star } = board('name,S1,S2,S3\nAmy,1,4,\nBo,2,4,\nCal,4,1,');
  assert.equal(star.session, 'S2');
  assert.equal(star.points, 4);
  assert.deepEqual(star.students.map(s => s.name), ['Bo', 'Amy']); // leaderboard order
  assert.equal(board('name,S1\nAmy,').star, null);
  assert.equal(board('name,S1\nAmy,3').hasHistory, false);
});

test('badges: perfect 4, hat-trick, on fire streak, never missed', () => {
  const { students } = board(
    'name,S1,S2,S3,S4\nAmy,4,4,4,1\nBo,4,3,4,4',
    'name,A1,A2,A3,A4\nAmy,P,P,P,P\nBo,P,A,P,',
  );
  const b = Object.fromEntries(students.map(s => [s.name, s.badges]));
  assert.deepEqual(b.Amy, ['perfect', 'hattrick', 'fire', 'never']);
  assert.deepEqual(b.Bo, ['perfect']);
});

test('attendanceMark accepts P/A words and checkbox TRUE/FALSE; flags unknown text', () => {
  assert.deepEqual(['P', ' present ', 'TRUE', 'yes'].map(attendanceMark), ['P', 'P', 'P', 'P']);
  assert.deepEqual(['a', 'Absent', 'FALSE', 'no'].map(attendanceMark), ['A', 'A', 'A', 'A']);
  assert.deepEqual(['', '  ', undefined, 'Late'].map(attendanceMark), ['', '', '', '?']);
});

test('buildAttendance: % counts only recorded P/A; blanks and unknown text are not absences', () => {
  const { sessions, students } = buildAttendance(parseCSV('name,github,S1,S2,S3,S4\nAna,ana,P,A,,Late\nBo,,P,P,P,P'));
  assert.deepEqual(sessions, ['S1', 'S2', 'S3', 'S4']);
  assert.deepEqual(pick(students, 'name', 'present', 'recorded', 'pct'), [['Bo', 4, 4, 100], ['Ana', 1, 2, 50]]);
  assert.deepEqual(students[1].marks.map(m => m.mark), ['P', 'A', '', '?']);
});

test('buildAttendance streak counts back from latest, skipping blanks, stopping at absent', () => {
  const { students } = buildAttendance(parseCSV('name,S1,S2,S3,S4,S5\nAmy,P,A,P,,P\nBo,A,A,A,A,A'));
  assert.deepEqual(pick(students, 'name', 'streak'), [['Amy', 2], ['Bo', 0]]);
});

test('buildAttendance puts students with nothing recorded last, ties alphabetical', () => {
  const { students } = buildAttendance(parseCSV('name,S1\nZed,\nCal,A\nAmy,A'));
  assert.deepEqual(pick(students, 'name', 'pct'), [['Amy', 0], ['Cal', 0], ['Zed', null]]);
});

test('levelFor picks the highest reached level and progress to the next', () => {
  const levels = [[0, 'Rookie'], [10, 'Coder'], [25, 'Hacker']];
  assert.deepEqual(levelFor(0, levels), { name: 'Rookie', index: 0, next: 'Coder', toNext: 10, progress: 0 });
  assert.deepEqual(levelFor(10, levels), { name: 'Coder', index: 1, next: 'Hacker', toNext: 15, progress: 0 });
  assert.deepEqual(levelFor(40, levels), { name: 'Hacker', index: 2, next: null, toNext: 0, progress: 1 });
});

test('teamBoard sums members, groups team names ignoring case, skips students without a team', () => {
  const { students } = board('name,team,S1\nAmy,Red,4\nBo,red,1\nCal,Blue,4\nDee,,4');
  assert.deepEqual(teamBoard(students).map(t => [t.team, t.total, t.members, t.rank]), [
    ['Red', 5, ['Amy', 'Bo'], 1],
    ['Blue', 4, ['Cal'], 2],
  ]);
});

test('normalizeGithub accepts @user and profile links; validGithub rejects emails and bad names', () => {
  assert.deepEqual(['amy-dev', '@amy-dev', 'https://github.com/amy-dev', 'github.com/amy-dev/', ' '].map(normalizeGithub),
    ['amy-dev', 'amy-dev', 'amy-dev', 'amy-dev', '']);
  assert.deepEqual(['amy-dev', 'A1', 'amy@gmail.com', '-amy', 'amy--dev', 'a'.repeat(40), ''].map(validGithub),
    [true, true, false, false, false, false, false]);
});

test('toISODate keeps ISO dates and converts other parseable dates; rejects junk', () => {
  assert.deepEqual(['2026-12-21', '2026-12-21 10:00', 'December 21, 2026', '12/21/2026', 'soon', ''].map(toISODate),
    ['2026-12-21', '2026-12-21', '2026-12-21', '2026-12-21', null, null]);
});

test('currentDay: before, during (last date on or before today), and after the course', () => {
  const rows = parseCSV('day,date,topic\n1,2026-12-17,Init\n2,2026-12-18,Commits\n3,2026-12-21,Branches');
  assert.deepEqual(
    [currentDay(rows, '2026-12-15'), currentDay(rows, '2026-12-19'), currentDay(rows, '2026-12-21'), currentDay(rows, '2026-12-22')]
      .map(d => [d.state, d.index, d.startsIn]),
    [['before', -1, 2], ['during', 1, 0], ['during', 2, 0], ['after', 2, 0]]);
  assert.equal(currentDay(rows, '2026-12-19').days[1].topic, 'Commits');
  assert.throws(() => currentDay(parseCSV('day,topic\n1,x'), '2026-12-19'), /"date" column/);
});

