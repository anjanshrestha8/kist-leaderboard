import { repo, title, attendancePoints, levels, screenRefreshSeconds, daysCsvUrl } from './config.js';
import { levelFor, validGithub, currentDay, toISODate } from './leaderboard.js';
import { $, esc, avatar, rankBadge, loadBoard, showError, fetchRows, setMe, isMe } from './ui.js';

const BADGES = {
  perfect:   ['⭐', 'Perfect 4', 'Scored a 4 in a session'],
  hattrick:  ['🎩', 'Hat-trick', 'Scored 4 three sessions in a row'],
  fire:      ['🔥', 'On fire', 'Present 3 or more sessions in a row'],
  never:     ['🛡️', 'Never missed', 'Present at every session so far'],
  commit:    ['💻', 'First commit', 'Made a commit to the class repo'],
  topcommit: ['🏆', 'Top committer', 'Most commits to the class repo'],
};
const screenMode = new URLSearchParams(location.search).has('screen');

let state = null;          // { board, commits } from the latest load
let commitCache = null, commitAt = 0;

const movement = (s, hasHistory) => {
  const d = hasHistory ? s.prevRank - s.rank : 0;
  if (!d) return '';
  return d > 0
    ? `<span class="move up" title="Up ${d} since last session">▲${d}<span class="sr-only"> places up</span></span>`
    : `<span class="move down" title="Down ${-d} since last session">▼${-d}<span class="sr-only"> places down</span></span>`;
};

function commitCount(s) {
  return (s.github && state.commits?.[s.github.toLowerCase()]) || 0;
}

function allBadges(s) {
  const ids = [...s.badges];
  if (state.commits) {
    const top = Math.max(0, ...state.board.students.map(commitCount));
    if (commitCount(s) > 0) ids.push('commit');
    if (top > 0 && commitCount(s) === top) ids.push('topcommit');
  }
  return ids;
}

const badgeIcons = s => allBadges(s).map(id => {
  const [icon, name, desc] = BADGES[id];
  return `<span class="bdg" role="img" aria-label="${name}" title="${name}: ${desc}">${icon}</span>`;
}).join('');

// One request for the whole class: the unauthenticated GitHub limit is 60/hour per IP.
async function fetchCommits() {
  // shortcut: first 100 contributors only; follow the Link header if the class grows past 100.
  const res = await fetch(`https://api.github.com/repos/${repo}/contributors?per_page=100`);
  if (res.status === 204) return {}; // empty repo
  if (res.status === 403 || res.status === 429) throw new Error('GitHub rate limit reached, try again later.');
  if (!res.ok) throw new Error(`GitHub returned ${res.status} for "${repo}".`);
  return Object.fromEntries((await res.json()).map(u => [u.login.toLowerCase(), u.contributions]));
}

function renderStar({ star }) {
  $('star').hidden = !star;
  if (!star) return;
  $('star').innerHTML = `
    <div class="star-label">Star of ${esc(star.session)}</div>
    <div class="star-people">${star.students.map(s =>
      `<button class="star-person" type="button" data-name="${esc(s.name)}">${avatar(s)}<span>${esc(s.name)}</span></button>`).join('')}</div>
    <div class="star-points">${star.points} pts</div>`;
}

function renderRows({ students, hasHistory }) {
  $('rows').innerHTML = students.map((s, i) => {
    const lvl = levelFor(s.total, levels);
    return `<li class="row r${Math.min(s.rank, 4)}${isMe(s.name) ? ' me' : ''}" style="--i:${i}">
      <span class="rank">${rankBadge(s.rank)}</span>
      <span class="player">${avatar(s)}
        <span class="info">
          <span class="line"><button class="name" type="button" data-name="${esc(s.name)}">${esc(s.name)}</button>${isMe(s.name) ? '<span class="you">You</span>' : ''}${movement(s, hasHistory)}</span>
          <span class="line tags"><span class="level lv${lvl.index}">${esc(lvl.name)}</span>${badgeIcons(s)}</span>
        </span>
      </span>
      ${repo ? `<span class="num commits">${state.commits ? commitCount(s) : '–'}<span class="sr-only"> commits</span></span>` : ''}
      <span class="num score">${s.total}<span class="sr-only"> points</span></span>
    </li>`;
  }).join('');
}

function openCard(name) {
  const { board } = state;
  const s = board.students.find(x => x.name === name);
  if (!s) return;
  const lvl = levelFor(s.total, levels);
  const ids = allBadges(s);
  const marks = s.attendance?.marks ?? [];
  $('card-body').innerHTML = `
    <header class="card-head r${Math.min(s.rank, 4)}">
      ${avatar(s)}
      <div>
        <h2 id="card-name">${esc(s.name)}</h2>
        <p>Rank ${s.rank}, ${s.total} pts${s.team ? `, Team ${esc(s.team)}` : ''}</p>
        <button class="me-btn" type="button" data-me="${esc(s.name)}">${isMe(s.name) ? 'Not me' : 'This is me'}</button>
      </div>
    </header>

    <section>
      <h3>${esc(lvl.name)}</h3>
      <div class="xp" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(lvl.progress * 100)}"
           aria-label="Progress to ${esc(lvl.next ?? 'max level')}"><span style="width:${lvl.progress * 100}%"></span></div>
      <p class="muted">${lvl.next ? `${lvl.toNext} pts to ${esc(lvl.next)}` : 'Top level reached'}</p>
    </section>

    <section>
      <h3>Scores</h3>
      <div class="bars">${s.scores.map((v, i) => `
        <div class="bar-col" title="${esc(board.sessions[i])}: ${v}">
          <div class="bar-track"><div class="bar-fill" style="height:${Math.min(v, 4) * 25}%"></div></div>
          <span class="bar-val">${v || '–'}</span>
          <span class="bar-lbl">${esc(board.sessions[i])}</span>
        </div>`).join('')}</div>
      <p class="muted">${s.scorePoints} from scores${attendancePoints ? ` + ${s.attendancePoints} from attendance` : ''}${repo && state.commits ? `, ${commitCount(s)} commits` : ''}</p>
    </section>

    ${s.attendance ? `<section>
      <h3>Attendance ${s.attendance.pct === null ? '' : `${s.attendance.pct}%`}</h3>
      <div class="att-row">${marks.map((m, i) => {
        const [cls, sym] = { P: ['p', '✓'], A: ['a', '✕'], '?': ['q', '?'], '': ['none', ''] }[m.mark];
        return `<span class="dot ${cls}" title="${esc(board.attendanceSessions[i] ?? '')}">${sym}</span>`;
      }).join('')}</div>
      ${s.attendance.streak >= 2 ? `<p class="muted">🔥 ${s.attendance.streak} sessions in a row</p>` : ''}
    </section>` : ''}

    <section>
      <h3>Badges</h3>
      ${ids.length
        ? `<ul class="badge-list">${ids.map(id => `<li><span aria-hidden="true">${BADGES[id][0]}</span><b>${BADGES[id][1]}</b><span class="muted">${BADGES[id][2]}</span></li>`).join('')}</ul>`
        : '<p class="muted">No badges yet. Score a 4 in a session to earn ⭐ Perfect 4.</p>'}
    </section>`;
  $('card').showModal();
}

function renderMissing({ students }) {
  const missing = students.filter(s => !s.github).map(s => esc(s.name));
  const invalid = students.filter(s => s.github && !validGithub(s.github)).map(s => esc(s.name)); // never echo the value: it may be an email
  $('missing').hidden = !missing.length && !invalid.length;
  $('missing').innerHTML = [
    missing.length && `<p><b>No GitHub username yet:</b> ${missing.join(', ')}</p>`,
    invalid.length && `<p><b>Not a valid GitHub username:</b> ${invalid.join(', ')}</p>`,
    '<p class="hint">Send your GitHub username (from your profile link, github.com/<i>username</i>) to your instructor.</p>',
  ].filter(Boolean).join('');
}

async function renderDay() {
  if (!daysCsvUrl) return;
  try {
    const d = currentDay(await fetchRows(daysCsvUrl), toISODate(new Date().toDateString()));
    $('day').hidden = !d;
    if (!d) return;
    const now = d.days[d.index];
    const [heading, topic] =
      d.state === 'before' ? [`Class starts in ${d.startsIn} ${d.startsIn === 1 ? 'day' : 'days'}`, `Day 1: ${d.days[0].topic}`]
      : d.state === 'after' ? ['Course complete 🎉', `${d.total} days of git, done`]
      : [`Day ${esc(now.day)} of ${d.total}`, now.topic];
    $('day').innerHTML = `
      <div class="day-head"><span class="day-title">${heading}</span><span class="day-topic">${esc(topic)}</span></div>
      <ol class="day-track">${d.days.map((x, i) => {
        const cls = d.state === 'after' || i < d.index ? 'done' : i === d.index ? 'now' : '';
        return `<li class="${cls}" title="Day ${esc(x.day)}: ${esc(x.topic)}"><span class="sr-only">Day ${esc(x.day)}: ${esc(x.topic)}${cls === 'now' ? ' (today)' : ''}</span></li>`;
      }).join('')}</ol>`;
  } catch (e) { showError(`Day tracker unavailable: ${e.message}`); }
}

function render() {
  const { board } = state;
  $('meta').textContent = `${board.students.length} players, ${board.sessions.length} sessions so far`;
  renderStar(board);
  renderRows(board);
  renderMissing(board);
  $('find-me').hidden = !board.students.some(x => isMe(x.name));
}

async function load() {
  $('error').hidden = true;
  try {
    state = { board: await loadBoard(), commits: commitCache };
    render();
    if (!repo) return;
    $('board').classList.add('has-commits');
    document.querySelector('.cols .commits-col').hidden = false;
    if (Date.now() - commitAt < 5 * 60_000) return; // reuse recent counts; protects the GitHub limit in screen mode
    try {
      state.commits = commitCache = await fetchCommits();
      commitAt = Date.now();
      render();
    } catch (e) { showError(`Commits unavailable: ${e.message}`); }
  } catch (e) {
    $('meta').textContent = '';
    showError(e.message);
  }
}

document.title = $('title').textContent = title;
document.addEventListener('click', e => {
  const me = e.target.closest('[data-me]');
  if (me) {
    setMe(isMe(me.dataset.me) ? null : me.dataset.me);
    $('card').close();
    document.body.classList.add('no-anim');
    render();
    return;
  }
  const btn = e.target.closest('[data-name]');
  if (btn) openCard(btn.dataset.name);
});
$('find-me').addEventListener('click', () => {
  const row = document.querySelector('.row.me');
  if (!row) return;
  row.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash');
});
$('card').addEventListener('click', e => { if (e.target === $('card')) $('card').close(); }); // backdrop
$('card').querySelector('.close').addEventListener('click', () => $('card').close());

renderDay();

if (screenMode) {
  document.body.classList.add('screen');
  $('screen-link').innerHTML = '<span aria-hidden="true">✕</span> Exit screen mode';
  $('screen-link').href = location.pathname;
  setInterval(async () => {
    document.body.classList.add('no-anim'); // don't replay the entrance animation on every refresh
    await load();
  }, screenRefreshSeconds * 1000);
}

load();
