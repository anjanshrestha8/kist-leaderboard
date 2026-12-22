// Where the scores come from.
// Local sample: 'data.csv'.
// Google Sheet: File > Share > Publish to web > pick tab > CSV > Publish, paste URL here.
export const csvUrl = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRvc3L_YUnbnB13MOk1Mz5pk86B2gvUf7P95YrqbAt2Oe9PehlgZ9hELlvEwYpKFe_hkf-_jDvF5-CQ/pub?gid=0&single=true&output=csv';

// Attendance tab: publish just the Attendance tab as CSV (its link differs from the scores link).
export const attendanceCsvUrl = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRvc3L_YUnbnB13MOk1Mz5pk86B2gvUf7P95YrqbAt2Oe9PehlgZ9hELlvEwYpKFe_hkf-_jDvF5-CQ/pub?gid=795883525&single=true&output=csv';

// GitHub repo to count commits on, as 'owner/name'. Leave '' to hide commits.
export const repo = '';

export const title = 'Class Leaderboard';

// Leaderboard points for each session a student is marked present. 0 turns this off.
export const attendancePoints = 1;

// Level names by total points, lowest first. The first one must start at 0.
export const levels = [[0, 'Rookie'], [10, 'Coder'], [25, 'Hacker'], [45, 'Legend']];

// Classroom screen mode (open the page with ?screen): reload the data this often.
export const screenRefreshSeconds = 60;

// Day tracker: a "Days" tab with columns day, date (YYYY-MM-DD), topic. Leave '' to hide the banner.
export const daysCsvUrl = 'hhttps://docs.google.com/spreadsheets/d/e/2PACX-1vRvc3L_YUnbnB13MOk1Mz5pk86B2gvUf7P95YrqbAt2Oe9PehlgZ9hELlvEwYpKFe_hkf-_jDvF5-CQ/pub?gid=1365255943&single=true&output=csv';
