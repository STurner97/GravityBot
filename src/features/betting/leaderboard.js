// Pure: who is on the leaderboard, in what order, and the message that shows it.
// The data comes from getLeaderboardData and the text function is passed in, so tests need
// no database and no environment.
import { MessageComponentTypes, ButtonStyleTypes } from 'discord-interactions';
import { MESSAGE_CONTENT_MAX_LENGTH } from '../../lib/discordLimits.js';
import { STARTING_BALANCE } from './creditRules.js';

export const LEADERBOARD_SHARE_NAMESPACE = 'leaderboard_share';

const LINE_SEPARATOR = '\n';

// A participant is anyone who has staked on any prediction or created one.
export function buildStandings({ balances, stakes, creators }) {
  const balanceOf = new Map(balances.map(row => [row.user_id, row.balance]));
  const openStakeOf = new Map();
  const participants = new Set(creators);

  for (const { user_id, resolved, amount } of stakes) {
    participants.add(user_id);
    if (!resolved) openStakeOf.set(user_id, (openStakeOf.get(user_id) ?? 0) + amount);
  }

  return [...participants].map(userId => {
    const onHand = balanceOf.get(userId) ?? STARTING_BALANCE;
    const staked = openStakeOf.get(userId) ?? 0;
    return { userId, onHand, staked, total: onHand + staked };
  });
}

// Snowflakes are numbers in string form, so a shorter id is a smaller one.
const compareUserIds = (a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);

// Equal totals share a position and the next one skips: 1, 2, 2, 4.
export function rankStandings(standings) {
  const ordered = [...standings].sort((a, b) => b.total - a.total || compareUserIds(a.userId, b.userId));
  let position = 0;
  return ordered.map((standing, index) => {
    const tiedWithPrevious = index > 0 && ordered[index - 1].total === standing.total;
    if (!tiedWithPrevious) position = index + 1;
    return { ...standing, position };
  });
}

function formatLine(standing, viewerId, text) {
  const viewerMarker = standing.userId === viewerId ? text('leaderboard.viewerMarker') : '';
  return text('leaderboard.item', { ...standing, viewerMarker });
}

// Discord rejects a message over its limit, so lines are dropped whole from the bottom and a
// marker says so; `cut` lets a test catch an outgrown layout before it is pushed.
export function buildLeaderboardMessage(rankedStandings, viewerId, text) {
  if (rankedStandings.length === 0) return { content: text('leaderboard.empty'), cut: false };

  const header = text('leaderboard.header');
  const lines = rankedStandings.map(standing => formatLine(standing, viewerId, text));
  const whole = header + lines.join(LINE_SEPARATOR);
  if (whole.length <= MESSAGE_CONTENT_MAX_LENGTH) return { content: whole, cut: false };

  const marker = text('leaderboard.cutMarker');
  const kept = [];
  let length = header.length + marker.length;
  for (const line of lines) {
    length += line.length + LINE_SEPARATOR.length;
    if (length > MESSAGE_CONTENT_MAX_LENGTH) break;
    kept.push(line);
  }
  return { content: header + [...kept, marker].join(LINE_SEPARATOR), cut: true };
}

export const buildShareRow = (text) => ({
  type: MessageComponentTypes.ACTION_ROW,
  components: [{
    type: MessageComponentTypes.BUTTON,
    style: ButtonStyleTypes.PRIMARY,
    label: text('leaderboard.shareButton'),
    custom_id: LEADERBOARD_SHARE_NAMESPACE,
  }],
});
