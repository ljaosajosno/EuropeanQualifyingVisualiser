const pool = require('../config/db');

async function getRounds(competition) {
    const result = await pool.query(
        `SELECT id, round_name, path, round_order
         FROM qualifying_rounds
         WHERE competition = $1
         ORDER BY round_order, id`,
        [competition]
    );

    return result.rows;
}

async function getConnections(competition) {
    const result = await pool.query(
        `SELECT
            rc.id,
            rc.from_round_id,
            from_round.competition AS from_competition,
            from_round.round_name AS from_round_name,
            rc.to_round_id,
            to_round.competition AS to_competition,
            to_round.round_name AS to_round_name,
            rc.outcome
         FROM round_connections rc
         JOIN qualifying_rounds from_round
           ON from_round.id = rc.from_round_id
         JOIN qualifying_rounds to_round
           ON to_round.id = rc.to_round_id
         WHERE from_round.competition = $1
            OR to_round.competition = $1
         ORDER BY rc.id`,
        [competition]
    );

    return result.rows;
}

async function getTies(roundIds) {
    const result = await pool.query(
        `SELECT
            t.id AS tie_id,
            t.round_id,
            t.winner_team_id,
            team_1.id AS team_1_id,
            team_1.team_name AS team_1_name,
            team_1.country AS team_1_country,
            team_2.id AS team_2_id,
            team_2.team_name AS team_2_name,
            team_2.country AS team_2_country,
            m.id AS match_id,
            m.leg_number,
            m.match_date,
            m.status,
            m.home_ft_goals,
            m.away_ft_goals,
            m.home_et_goals,
            m.away_et_goals,
            m.home_pen_goals,
            m.away_pen_goals,
            home_team.id AS home_team_id,
            home_team.team_name AS home_team_name,
            away_team.id AS away_team_id,
            away_team.team_name AS away_team_name
         FROM ties t
         JOIN qualifying_rounds qr ON qr.id = t.round_id
         JOIN teams team_1 ON team_1.id = t.team_1_id
         JOIN teams team_2 ON team_2.id = t.team_2_id
         LEFT JOIN matches m ON m.tie_id = t.id
         LEFT JOIN teams home_team ON home_team.id = m.home_team_id
         LEFT JOIN teams away_team ON away_team.id = m.away_team_id
         WHERE qr.id = ANY($1::integer[])
         ORDER BY qr.round_order, t.id, m.leg_number`,
        [roundIds]
    );

    return result.rows;
}

module.exports = { getRounds, getConnections, getTies };
