import { teamBoard } from './leaderboard.js';
import { $, esc, avatar, rankBadge, loadBoard, showError, isMe } from './ui.js';

async function load() {
  try {
    const { students } = await loadBoard();
    const teams = teamBoard(students);
    const byName = new Map(students.map(s => [s.name, s]));
    if (!teams.length) {
      $('meta').textContent = 'No teams yet. Add a "team" column to the scores tab and give each student a team name.';
      return;
    }
    const mine = teams.find(t => t.members.some(isMe));
    const unassigned = students.filter(s => !s.team).length;
    $('meta').textContent = `${teams.length} teams` + (unassigned ? `, ${unassigned} ${unassigned === 1 ? 'player' : 'players'} without a team` : '');
    $('team-rows').innerHTML = teams.map((t, i) => `<li class="row r${Math.min(t.rank, 4)}${t === mine ? ' me' : ''}" style="--i:${i}">
      <span class="rank">${rankBadge(t.rank)}</span>
      <span class="info">
        <span class="name">${esc(t.team)}</span>
        <span class="members">${t.members.map(n => {
          const s = byName.get(n);
          return `<span class="member${isMe(n) ? ' me' : ''}">${avatar(s)}<span>${esc(n)} <b>${s.total}</b></span></span>`;
        }).join('')}</span>
      </span>
      <span class="num score">${t.total}<span class="sr-only"> points</span></span>
    </li>`).join('');
  } catch (e) {
    $('meta').textContent = '';
    showError(e.message);
  }
}

load();
