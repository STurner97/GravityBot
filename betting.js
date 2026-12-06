import { query, withTransaction } from './db.js';
import { STARTING_BALANCE } from './src/features/betting/creditRules.js';

async function ensureUser(userId, client) {
    const q = client || { query };
    await q.query(
        'INSERT INTO users (user_id, balance) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING',
        [userId, STARTING_BALANCE]
    );
}

/**
 * Get a user's balance, initializing if needed
 */
export async function getUserBalance(userId) {
    await ensureUser(userId);
    const result = await query('SELECT balance FROM users WHERE user_id = $1', [userId]);
    return result.rows[0].balance;
}

/**
 * Everything the leaderboard needs, read in one snapshot so the three reads agree.
 * Sums come back from pg as strings (bigint), so they are converted here.
 */
export async function getLeaderboardData() {
    return withTransaction(async (client) => {
        await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        const balances = await client.query('SELECT user_id, balance FROM users');
        const stakes = await client.query(
            `SELECT b.user_id, p.resolved, SUM(b.amount) AS amount
             FROM bets b JOIN predictions p ON p.id = b.prediction_id
             GROUP BY b.user_id, p.resolved`
        );
        const creators = await client.query('SELECT DISTINCT creator_id FROM predictions');
        return {
            balances: balances.rows,
            stakes: stakes.rows.map(row => ({ ...row, amount: Number(row.amount) })),
            creators: creators.rows.map(row => row.creator_id),
        };
    });
}

/**
 * Debug helpers
 */
export async function getDebugStats() {
    const result = await query(
        `
        SELECT
            (SELECT COUNT(*) FROM users) AS users,
            (SELECT COUNT(*) FROM predictions) AS predictions,
            (SELECT COUNT(*) FROM predictions WHERE resolved = FALSE) AS active_predictions,
            (SELECT COUNT(*) FROM predictions WHERE resolved = TRUE) AS resolved_predictions,
            (SELECT COUNT(*) FROM bets) AS bets,
            (SELECT COALESCE(SUM(amount), 0) FROM bets) AS total_bet_amount
        `
    );
    return result.rows[0];
}

export async function getUserDebug(userId, limit = 10) {
    await ensureUser(userId);
    const balance = await getUserBalance(userId);
    const result = await query(
        `
        SELECT b.prediction_id, b.prediction, b.amount, p.question, p.resolved, p.outcome, p.created_at
        FROM bets b
        JOIN predictions p ON p.id = b.prediction_id
        WHERE b.user_id = $1
        ORDER BY p.created_at DESC
        LIMIT $2
        `,
        [userId, limit]
    );
    return { balance, bets: result.rows };
}

export async function getRecentPredictions(limit = 10) {
    const result = await query(
        `
        SELECT id, question, created_at, resolved, outcome
        FROM predictions
        ORDER BY created_at DESC
        LIMIT $1
        `,
        [limit]
    );
    return result.rows;
}

/**
 * Reset database (truncate all tables). Throws on failure; the transaction rolls back.
 */
export async function resetDatabase() {
    return withTransaction(async (client) => {
        await client.query('TRUNCATE TABLE bets CASCADE');
        await client.query('TRUNCATE TABLE predictions CASCADE');
        await client.query('TRUNCATE TABLE users CASCADE');
    });
}

/**
 * Transfer credits from one user to another
 */
export async function donateCredits(donorId, recipientId, amount) {
    return withTransaction(async (client) => {
        await ensureUser(donorId, client);
        await ensureUser(recipientId, client);

        const donorResult = await client.query(
            'SELECT balance FROM users WHERE user_id = $1 FOR UPDATE',
            [donorId]
        );
        const donorBalance = donorResult.rows[0].balance;

        if (donorBalance < amount) {
            return { success: false, error: { code: 'insufficientCredits', balance: donorBalance } };
        }

        await client.query(
            'UPDATE users SET balance = balance - $1 WHERE user_id = $2',
            [amount, donorId]
        );
        await client.query(
            'UPDATE users SET balance = balance + $1 WHERE user_id = $2',
            [amount, recipientId]
        );

        return { success: true };
    });
}

/**
 * Change a user's balance (admin function)
 */
export async function changeBalance(userId, amount) {
    return withTransaction(async (client) => {
        await ensureUser(userId, client);

        const balanceResult = await client.query(
            'SELECT balance FROM users WHERE user_id = $1 FOR UPDATE',
            [userId]
        );
        const currentBalance = balanceResult.rows[0].balance;
        const newBalance = currentBalance + amount;

        if (newBalance < 0) {
            return { success: false, error: { code: 'negativeBalance', balance: currentBalance } };
        }

        await client.query(
            'UPDATE users SET balance = $1 WHERE user_id = $2',
            [newBalance, userId]
        );

        return { success: true, oldBalance: currentBalance, newBalance: newBalance };
    });
}

/**
 * Create a new prediction with predefined options
 */
export async function createPrediction(creatorId, question, options, creatorChoice, creatorAmount) {
    return withTransaction(async (client) => {
        const normalizedOptions = Array.isArray(options)
            ? options.map(opt => String(opt).trim()).filter(opt => opt.length > 0)
            : [];

        const seenOptions = new Set();
        for (const opt of normalizedOptions) {
            const key = opt.toLowerCase();
            if (seenOptions.has(key)) {
                return { success: false, error: { code: 'duplicateOptions' } };
            }
            seenOptions.add(key);
        }

        if (normalizedOptions.length < 2) {
            return { success: false, error: { code: 'tooFewOptions' } };
        }

        const normalizedChoice = String(creatorChoice).trim();
        const validChoice = normalizedOptions.find(opt => opt.toLowerCase() === normalizedChoice.toLowerCase());
        if (!validChoice) {
            return { success: false, error: { code: 'choiceNotAnOption', options: normalizedOptions } };
        }

        await ensureUser(creatorId, client);

        const balanceResult = await client.query(
            'SELECT balance FROM users WHERE user_id = $1 FOR UPDATE',
            [creatorId]
        );
        const balance = balanceResult.rows[0].balance;
        if (balance < creatorAmount) {
            return { success: false, error: { code: 'insufficientCredits', balance } };
        }

        const predictionResult = await client.query(
            'INSERT INTO predictions (question, options, creator_id) VALUES ($1, $2, $3) RETURNING id',
            [question, normalizedOptions, creatorId]
        );
        const predictionId = predictionResult.rows[0].id;

        await client.query(
            'INSERT INTO bets (prediction_id, user_id, prediction, amount) VALUES ($1, $2, $3, $4)',
            [predictionId, creatorId, validChoice, creatorAmount]
        );

        await client.query(
            'UPDATE users SET balance = balance - $1 WHERE user_id = $2',
            [creatorAmount, creatorId]
        );

        return { success: true, predictionId };
    });
}

/**
 * Place a bet on an existing prediction
 */
export async function placeBet(predictionId, userId, prediction, amount) {
    return withTransaction(async (client) => {
        const predResult = await client.query(
            'SELECT id, options, resolved FROM predictions WHERE id = $1',
            [predictionId]
        );

        if (predResult.rowCount === 0) {
            return { success: false, error: { code: 'predictionNotFound' } };
        }

        const pred = predResult.rows[0];
        if (pred.resolved) {
            return { success: false, error: { code: 'alreadyResolved' } };
        }

        const validOption = pred.options.find(opt => opt.toLowerCase() === prediction.toLowerCase());
        if (!validOption) {
            return { success: false, error: { code: 'invalidOption', options: pred.options } };
        }

        // Check if user is trying to bet on all options
        const userBetsResult = await client.query(
            'SELECT DISTINCT prediction FROM bets WHERE prediction_id = $1 AND user_id = $2',
            [predictionId, userId]
        );
        const optionsUserHasBetOn = userBetsResult.rows.map(row => row.prediction.toLowerCase());

        // Calculate max options allowed (total options - 1)
        const totalOptions = pred.options.length;
        const maxOptionsAllowed = totalOptions - 1;

        // If user already has bets on maxOptionsAllowed different options, and is trying to bet on a new one
        if (!optionsUserHasBetOn.includes(validOption.toLowerCase()) && optionsUserHasBetOn.length >= maxOptionsAllowed) {
            return { success: false, error: { code: 'cannotBetOnAllOptions', optionCount: totalOptions, maxOptions: maxOptionsAllowed } };
        }

        await ensureUser(userId, client);
        const balanceResult = await client.query(
            'SELECT balance FROM users WHERE user_id = $1 FOR UPDATE',
            [userId]
        );
        const balance = balanceResult.rows[0].balance;
        if (balance < amount) {
            return { success: false, error: { code: 'insufficientCredits', balance } };
        }

        await client.query(
            'INSERT INTO bets (prediction_id, user_id, prediction, amount) VALUES ($1, $2, $3, $4)',
            [predictionId, userId, prediction, amount]
        );

        await client.query(
            'UPDATE users SET balance = balance - $1 WHERE user_id = $2',
            [amount, userId]
        );

        return { success: true };
    });
}

/**
 * Resolve a prediction and distribute winnings
 */
export async function resolvePrediction(predictionId, outcome) {
    return withTransaction(async (client) => {
        const predResult = await client.query(
            'SELECT id, question, resolved FROM predictions WHERE id = $1 FOR UPDATE',
            [predictionId]
        );

        if (predResult.rowCount === 0) {
            return { success: false, error: { code: 'predictionNotFound' } };
        }

        const pred = predResult.rows[0];
        if (pred.resolved) {
            return { success: false, error: { code: 'alreadyResolved' } };
        }

        const betsResult = await client.query(
            'SELECT user_id, prediction, amount FROM bets WHERE prediction_id = $1',
            [predictionId]
        );
        const bets = betsResult.rows;

        let totalPot = 0;
        const winningBets = [];
        const losingBets = [];

        for (const bet of bets) {
            totalPot += bet.amount;
            if (bet.prediction.toLowerCase() === outcome.toLowerCase()) {
                winningBets.push(bet);
            } else {
                losingBets.push(bet);
            }
        }

        await client.query(
            'UPDATE predictions SET resolved = TRUE, outcome = $2 WHERE id = $1',
            [predictionId, outcome]
        );

        if (winningBets.length === 0) {
            return {
                success: true,
                winners: [],
                totalPot: totalPot,
            };
        }

        const winners = [];
        for (const bet of winningBets) {
            const winnings = bet.amount * 2;
            await ensureUser(bet.user_id, client);
            await client.query(
                'UPDATE users SET balance = balance + $1 WHERE user_id = $2',
                [winnings, bet.user_id]
            );
            winners.push({
                userId: bet.user_id,
                winnings: winnings,
                originalBet: bet.amount,
                profit: bet.amount,
            });
        }

        return {
            success: true,
            winners: winners,
            totalPot: totalPot,
        };
    });
}

/**
 * Void a prediction and return all bets
 */
export async function voidPrediction(predictionId) {
    return withTransaction(async (client) => {
        const predResult = await client.query(
            'SELECT id, question, resolved FROM predictions WHERE id = $1 FOR UPDATE',
            [predictionId]
        );

        if (predResult.rowCount === 0) {
            return { success: false, error: { code: 'predictionNotFound' } };
        }

        const pred = predResult.rows[0];
        if (pred.resolved) {
            return { success: false, error: { code: 'alreadyResolved' } };
        }

        const betsResult = await client.query(
            'SELECT user_id, prediction, amount FROM bets WHERE prediction_id = $1',
            [predictionId]
        );
        const bets = betsResult.rows;

        let totalPot = 0;
        const refunds = [];

        for (const bet of bets) {
            totalPot += bet.amount;
            await ensureUser(bet.user_id, client);
            await client.query(
                'UPDATE users SET balance = balance + $1 WHERE user_id = $2',
                [bet.amount, bet.user_id]
            );
            refunds.push({
                userId: bet.user_id,
                amount: bet.amount,
            });
        }

        await client.query(
            'UPDATE predictions SET resolved = TRUE, outcome = $2 WHERE id = $1',
            [predictionId, 'VOIDED']
        );

        return {
            success: true,
            refunds: refunds,
            totalPot: totalPot,
        };
    });
}

/**
 * Get all active predictions
 */
export async function getActivePredictions() {
    const predsResult = await query(
        'SELECT id, question, options, creator_id, resolved, outcome, created_at FROM predictions WHERE resolved = FALSE ORDER BY created_at DESC'
    );
    const preds = predsResult.rows;
    if (preds.length === 0) {
        return [];
    }

    const ids = preds.map(p => p.id);
    const betsResult = await query(
        'SELECT prediction_id, user_id, prediction, amount FROM bets WHERE prediction_id = ANY($1)',
        [ids]
    );
    const betsByPrediction = {};
    for (const bet of betsResult.rows) {
        if (!betsByPrediction[bet.prediction_id]) {
            betsByPrediction[bet.prediction_id] = [];
        }
        betsByPrediction[bet.prediction_id].push({
            userId: bet.user_id,
            prediction: bet.prediction,
            amount: bet.amount,
        });
    }

    return preds.map(p => ({
        id: p.id,
        question: p.question,
        options: p.options,
        creatorId: p.creator_id,
        bets: betsByPrediction[p.id] || [],
        resolved: p.resolved,
        outcome: p.outcome,
        createdAt: p.created_at,
    }));
}

/**
 * Get a specific prediction
 */
export async function getPrediction(predictionId) {
    const predResult = await query(
        'SELECT id, question, options, creator_id, resolved, outcome, created_at FROM predictions WHERE id = $1',
        [predictionId]
    );
    if (predResult.rowCount === 0) {
        return null;
    }
    const pred = predResult.rows[0];

    const betsResult = await query(
        'SELECT user_id, prediction, amount FROM bets WHERE prediction_id = $1',
        [predictionId]
    );

    return {
        id: pred.id,
        question: pred.question,
        options: pred.options,
        creatorId: pred.creator_id,
        bets: betsResult.rows.map(b => ({
            userId: b.user_id,
            prediction: b.prediction,
            amount: b.amount,
        })),
        resolved: pred.resolved,
        outcome: pred.outcome,
        createdAt: pred.created_at,
    };
}

/**
 * Get user's active bets
 */
export async function getUserBets(userId) {
    const result = await query(
        `
        SELECT p.id AS prediction_id, p.question, b.user_id, b.prediction, b.amount
        FROM bets b
        JOIN predictions p ON p.id = b.prediction_id
        WHERE p.resolved = FALSE AND b.user_id = $1
        ORDER BY p.created_at DESC
        `,
        [userId]
    );

    return result.rows.map(row => ({
        predictionId: row.prediction_id,
        question: row.question,
        bet: {
            userId: row.user_id,
            prediction: row.prediction,
            amount: row.amount,
        },
    }));
}
