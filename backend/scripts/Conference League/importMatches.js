const fs = require('fs');
const pool = require('../../../db');

const data = JSON.parse(
    fs.readFileSync('./uecl_qualifying-matches.json', 'utf8')
);

/*
 * Existing qualifying_rounds IDs supplied from your database.
 * All stages are assigned to the Champions path for now.
 * The season is deliberately ignored.
 */
const ROUND_IDS = {
    '1st Qualifying Round': 16,
    '2nd Qualifying Round': 17,
    '3rd Qualifying Round': 18,
    'Play-off Round': 19,
    'Play-offs': 19
};

const EXPECTED_ROUNDS = {
    1: 'First qualifying round',
    2: 'Second qualifying round',
    3: 'Third qualifying round',
    4: 'Play-off round',
};

function parseDate(value) {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);

    if (!match) {
        throw new Error(`Invalid date: ${value}`);
    }

    const [, day, month, year] = match;

    return `${year}-${month}-${day}`;
}

function dateValue(value) {
    const [day, month, year] = value.split('/').map(Number);

    return Date.UTC(year, month - 1, day);
}

function scoreOrNull(value) {
    return value == null || value < 0 ? null : Number(value);
}

function pairKey(teamA, teamB) {
    return JSON.stringify(
        [teamA, teamB].sort((a, b) => a.localeCompare(b))
    );
}

function normalizeStatus(status) {
    if (!status) return 'scheduled';

    return status.toLowerCase();
}

function getMatchScores(match) {
    const goals = match.goals || {};

    return {
        homeFT: scoreOrNull(goals.home_ft_goals),
        awayFT: scoreOrNull(goals.away_ft_goals),
        homeET: scoreOrNull(goals.home_et_goals),
        awayET: scoreOrNull(goals.away_et_goals),
        homePen: scoreOrNull(goals.home_pen_goals),
        awayPen: scoreOrNull(goals.away_pen_goals),
    };
}

/*
 * Determine the tie winner.
 *
 * Assumption: *_et_goals represents goals scored during extra time,
 * additional to the regulation-time *_ft_goals.
 *
 * Penalty shootout goals are not added to the aggregate. They only
 * determine the winner when the aggregate remains level after ET.
 *
 * If the data cannot establish a winner, return null.
 */
function determineTieWinner(games, team1Name, team2Name) {
    let aggregate1 = 0;
    let aggregate2 = 0;

    for (const match of games) {
        if (normalizeStatus(match.status) !== 'finished') {
            return null;
        }

        const scores = getMatchScores(match);

        if (scores.homeFT == null || scores.awayFT == null) {
            return null;
        }

        const homeName = match.teams.home.name;
        const awayName = match.teams.away.name;

        let homeGoals = scores.homeFT;
        let awayGoals = scores.awayFT;

        if (match.has_extra_time) {
            if (scores.homeET == null || scores.awayET == null) {
                return null;
            }

            homeGoals += scores.homeET;
            awayGoals += scores.awayET;
        }

        if (homeName === team1Name) {
            aggregate1 += homeGoals;
            aggregate2 += awayGoals;
        } else if (homeName === team2Name) {
            aggregate2 += homeGoals;
            aggregate1 += awayGoals;
        } else {
            throw new Error(
                `Unexpected home team "${homeName}" in tie.`
            );
        }
    }

    if (aggregate1 > aggregate2) return 'team1';
    if (aggregate2 > aggregate1) return 'team2';

    /*
     * If the aggregate remains level, a penalty shootout can decide
     * the tie. Find the match that went to penalties.
     */
    const penaltyMatches = games.filter(match => match.has_penalties);

    if (penaltyMatches.length === 0) {
        return null;
    }

    const penaltyMatch = penaltyMatches[penaltyMatches.length - 1];
    const scores = getMatchScores(penaltyMatch);

    if (scores.homePen == null || scores.awayPen == null) {
        return null;
    }

    if (scores.homePen === scores.awayPen) {
        return null;
    }

    const penaltyWinner =
        scores.homePen > scores.awayPen
            ? penaltyMatch.teams.home.name
            : penaltyMatch.teams.away.name;

    if (penaltyWinner === team1Name) return 'team1';
    if (penaltyWinner === team2Name) return 'team2';

    return null;
}

async function importMatches() {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        /*
         * Validate source JSON.
         */
        if (
            data.league_name !== 'Europa Conference League' ||
            !Array.isArray(data.stages)
        ) {
            throw new Error(
                'Expected Europa Conference League JSON with a stages array.'
            );
        }

        /*
         * Validate the existing round IDs before inserting anything.
         */
        /*for (const [roundIdText, expectedName] of Object.entries(
            EXPECTED_ROUNDS
        )) {
            const roundId = Number(roundIdText);

            const result = await client.query(
                `SELECT id, competition, round_name, path
                 FROM qualifying_rounds
                 WHERE id = $1`,
                [roundId]
            );

            const round = result.rows[0];

            if (
                !round ||
                round.competition !== 'Europa League' ||
                round.round_name !== expectedName ||
                round.path !== 'Champions path'
            ) {
                throw new Error(
                    `Round ID ${roundId} does not match ` +
                    `"Champions League / ${expectedName} / Champions path".`
                );
            }
        }*/

        /*
         * Stop if records already exist. Without external match IDs,
         * the script cannot safely distinguish previous imports.
         */
        /*const counts = await client.query(`
            SELECT
                (SELECT COUNT(*) FROM ties) AS ties_count,
                (SELECT COUNT(*) FROM matches) AS matches_count
        `);

        if (
            Number(counts.rows[0].ties_count) > 0 ||
            Number(counts.rows[0].matches_count) > 0
        ) {
            throw new Error(
                'ties or matches already contain records. ' +
                'Import cancelled to prevent duplicates.'
            );
        }*/

        /*
         * Prevent concurrent team inserts during this import.
         */
        await client.query(
            'LOCK TABLE teams IN SHARE ROW EXCLUSIVE MODE'
        );

        const teamCache = new Map();

        async function getTeamId(teamName) {
            if (teamCache.has(teamName)) {
                return teamCache.get(teamName);
            }

            const existing = await client.query(
                `SELECT id
                 FROM teams
                 WHERE team_name = $1
                 ORDER BY id
                 LIMIT 1`,
                [teamName]
            );

            let teamId;

            if (existing.rows.length > 0) {
                teamId = existing.rows[0].id;
            } else {
                const inserted = await client.query(
                    `INSERT INTO teams (team_name, country)
                     VALUES ($1, NULL)
                     RETURNING id`,
                    [teamName]
                );

                teamId = inserted.rows[0].id;
            }

            teamCache.set(teamName, teamId);

            return teamId;
        }

        let tiesInserted = 0;
        let matchesInserted = 0;
        let winnersAssigned = 0;

        /*
         * Process each qualifying stage.
         */
        for (const stage of data.stages) {
            const roundId = ROUND_IDS[stage.stage_name];

            if (!roundId) {
                throw new Error(
                    `No existing round mapping for "${stage.stage_name}".`
                );
            }

            if (!Array.isArray(stage.matches)) {
                throw new Error(
                    `Missing matches array for "${stage.stage_name}".`
                );
            }

            console.log(`Processing ${stage.stage_name}...`);

            const groupedMatches = new Map();

            for (const match of stage.matches) {
                const home = match.teams?.home?.name;
                const away = match.teams?.away?.name;

                if (!home || !away || home === away) {
                    throw new Error(
                        `Invalid home/away teams in "${stage.stage_name}".`
                    );
                }

                if (!match.date) {
                    throw new Error(
                        `Missing date for ${home} vs ${away}.`
                    );
                }

                const key = pairKey(home, away);

                if (!groupedMatches.has(key)) {
                    groupedMatches.set(key, []);
                }

                groupedMatches.get(key).push(match);
            }

            for (const [key, games] of groupedMatches) {
                if (games.length !== 2) {
                    throw new Error(
                        `Expected two matches for tie ${key} in ` +
                        `"${stage.stage_name}", found ${games.length}. ` +
                        'Import cancelled.'
                    );
                }

                games.sort(
                    (a, b) => dateValue(a.date) - dateValue(b.date)
                );

                const team1Name = games[0].teams.home.name;
                const team2Name = games[0].teams.away.name;

                const team1Id = await getTeamId(team1Name);
                const team2Id = await getTeamId(team2Name);

                const winner = determineTieWinner(
                    games,
                    team1Name,
                    team2Name
                );

                let winnerTeamId = null;

                if (winner === 'team1') {
                    winnerTeamId = team1Id;
                } else if (winner === 'team2') {
                    winnerTeamId = team2Id;
                }

                const tieResult = await client.query(
                    `INSERT INTO ties (
                        round_id,
                        team_1_id,
                        team_2_id,
                        winner_team_id
                    )
                    VALUES ($1, $2, $3, $4)
                    RETURNING id`,
                    [roundId, team1Id, team2Id, winnerTeamId]
                );

                const tieId = tieResult.rows[0].id;

                tiesInserted++;

                if (winnerTeamId !== null) {
                    winnersAssigned++;
                }

                /*
                 * Insert both matches in chronological order.
                 */
                for (let i = 0; i < games.length; i++) {
                    const match = games[i];
                    const goals = match.goals || {};

                    const homeTeamId = await getTeamId(
                        match.teams.home.name
                    );

                    const awayTeamId = await getTeamId(
                        match.teams.away.name
                    );

                    await client.query(
                        `INSERT INTO matches (
                            tie_id,
                            leg_number,
                            match_date,
                            home_team_id,
                            away_team_id,
                            status,
                            home_ft_goals,
                            away_ft_goals,
                            home_et_goals,
                            away_et_goals,
                            home_pen_goals,
                            away_pen_goals
                        )
                        VALUES (
                            $1, $2, $3, $4, $5, $6,
                            $7, $8, $9, $10, $11, $12
                        )`,
                        [
                            tieId,
                            i + 1,
                            parseDate(match.date),
                            homeTeamId,
                            awayTeamId,
                            normalizeStatus(match.status),
                            scoreOrNull(goals.home_ft_goals),
                            scoreOrNull(goals.away_ft_goals),
                            scoreOrNull(goals.home_et_goals),
                            scoreOrNull(goals.away_et_goals),
                            scoreOrNull(goals.home_pen_goals),
                            scoreOrNull(goals.away_pen_goals),
                        ]
                    );

                    matchesInserted++;
                }
            }
        }

        await client.query('COMMIT');

        console.log('\nImport successful.');
        console.log(`Teams found/inserted: ${teamCache.size}`);
        console.log(`Ties inserted: ${tiesInserted}`);
        console.log(`Matches inserted: ${matchesInserted}`);
        console.log(`Tie winners assigned: ${winnersAssigned}`);
        console.log(
            `Ties without a determinable winner: ${tiesInserted - winnersAssigned}`
        );
    } catch (error) {
        await client.query('ROLLBACK');

        console.error('\nImport failed. All changes were rolled back.');
        console.error(error.message);

        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
}

importMatches();