// Adapter shared by the slash command and the share button: fetch, build, log.
import { getLeaderboardData } from '../../../betting.js';
import { messageText } from '../../lib/messages/index.js';
import { buildStandings, rankStandings, buildLeaderboardMessage } from './leaderboard.js';

// `userId` is who triggered it; `viewerId` is who gets their line marked, if anyone.
export async function loadLeaderboard({ viewerId, action, userId = viewerId }) {
  const startedAt = Date.now();
  const ranked = rankStandings(buildStandings(await getLeaderboardData()));
  const message = buildLeaderboardMessage(ranked, viewerId, messageText);
  console.log(
    `[Betting] userId=${userId} action=${action} participants=${ranked.length} ` +
    `cut=${message.cut} ms=${Date.now() - startedAt}`
  );
  return message;
}
