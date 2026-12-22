// DOM helpers shared by the leaderboard and attendance pages.
import { parseCSV, buildBoard, buildAttendance, validGithub } from './leaderboard.js';
import { csvUrl, attendanceCsvUrl, attendancePoints } from './config.js';

export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const initials = name => name.replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();

export function avatar(s) {
  return validGithub(s.github ?? '')
    ? `<img class="avatar" src="https://github.com/${encodeURIComponent(s.github)}.png?size=96" alt="" loading="lazy">`
    : `<span class="avatar initials" aria-hidden="true">${esc(initials(s.name))}</span>`;
}

export async function fetchRows(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Could not load the sheet (HTTP ${res.status}).`);
  return parseCSV(await res.text());
}

export function showError(msg) {
  $('error').textContent = msg;
  $('error').hidden = false;
}

const STAR = 'M24 4.5l5.8 12 13.2 1.8-9.6 9.2 2.4 13.1L24 34.3l-11.8 6.3 2.4-13.1L5 18.3l13.2-1.8z';
export const rankBadge = r => r <= 3
  ? `<svg class="star s${r}" viewBox="0 0 48 48" aria-hidden="true"><path d="${STAR}"/><text x="24" y="31.5">${r}</text></svg><span class="sr-only">Rank ${r}</span>`
  : `<span class="chip"><span class="sr-only">Rank </span>${r}</span>`;

// Scores plus attendance (for attendance points and badges). A broken attendance tab doesn't block the board.
export async function loadBoard() {
  const [rows, attendance] = await Promise.all([
    fetchRows(csvUrl),
    attendanceCsvUrl
      ? fetchRows(attendanceCsvUrl).then(buildAttendance).catch(e => { showError(`Attendance unavailable: ${e.message}`); return null; })
      : null,
  ]);
  return buildBoard(rows, { attendance, attendancePoints });
}

// "This is me": remembered in this browser only.
const ME_KEY = 'leaderboard-me';
export const getMe = () => localStorage.getItem(ME_KEY);
export const setMe = name => (name ? localStorage.setItem(ME_KEY, name) : localStorage.removeItem(ME_KEY));
export const isMe = name => !!getMe() && getMe().trim().toLowerCase() === name.trim().toLowerCase();
