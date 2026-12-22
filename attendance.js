import { attendanceCsvUrl } from './config.js';
import { buildAttendance } from './leaderboard.js';
import { $, esc, avatar, fetchRows, showError, isMe } from './ui.js';

const DOT = {
  P: ['p', '✓', 'Present'],
  A: ['a', '✕', 'Absent'],
  '?': ['q', '?', 'Unrecognised'],
  '': ['none', '', 'Not recorded'],
};

function render({ sessions, students }) {
  $('attendance').tHead.rows[0].innerHTML =
    '<th scope="col">Student</th>' +
    sessions.map(s => `<th scope="col" class="session">${esc(s)}</th>`).join('') +
    '<th scope="col" class="num">Attendance</th>';

  $('attendance').tBodies[0].innerHTML = students.map(s => `<tr${isMe(s.name) ? ' class="me"' : ''}>
    <th scope="row"><div class="player">${avatar(s)}<span class="name">${esc(s.name)}</span>${isMe(s.name) ? '<span class="you">You</span>' : ''}
      ${s.pct === 100 ? '<span class="badge">Perfect attendance</span>' : ''}</div></th>
    ${s.marks.map((m, i) => {
      const [cls, sym, label] = DOT[m.mark];
      const detail = m.mark === '?' ? `${label}: "${m.raw}"` : label;
      return `<td class="cell"><span class="dot ${cls}" title="${esc(`${sessions[i]}: ${detail}`)}" aria-label="${esc(`${sessions[i]}: ${detail}`)}" role="img">${sym}</span></td>`;
    }).join('')}
    <td class="num"><div class="pct">${s.pct === null ? '–' : `${s.pct}%`}</div>
      <div class="sub">${s.present} of ${s.recorded}</div></td>
  </tr>`).join('');
}

async function load() {
  try {
    const data = buildAttendance(await fetchRows(attendanceCsvUrl));
    $('meta').textContent = `${data.students.length} students, ${data.sessions.length} sessions`;
    render(data);
  } catch (e) {
    $('meta').textContent = '';
    showError(e.message);
  }
}

load();
