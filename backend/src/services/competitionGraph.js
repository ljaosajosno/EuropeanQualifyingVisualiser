const repository = require('../repositories/competitionGraphRepository');
const getTieAggregate = require('./tieAggregate');

async function getCompetitionGraph(competition) {
    const roundRows = await repository.getRounds(competition);
    if (roundRows.length === 0) return null;

    const roundIds = roundRows.map(round => round.id);
    const [connectionRows, tieRows] = await Promise.all([
        repository.getConnections(competition),
        repository.getTies(roundIds)
    ]);

    const tiesByRound = new Map(roundRows.map(round => [round.id, []]));
    const tiesById = new Map();

    for (const row of tieRows) {
        let tie = tiesById.get(row.tie_id);

        if (!tie) {
            tie = {
                id: row.tie_id,
                teams: [
                    {
                        id: row.team_1_id,
                        name: row.team_1_name,
                        country: row.team_1_country
                    },
                    {
                        id: row.team_2_id,
                        name: row.team_2_name,
                        country: row.team_2_country
                    }
                ],
                winnerTeamId: row.winner_team_id,
                aggregate: null,
                matches: []
            };
            tiesById.set(row.tie_id, tie);
            tiesByRound.get(row.round_id).push(tie);
        }

        if (row.match_id !== null) {
            tie.matches.push({
                id: row.match_id,
                legNumber: row.leg_number,
                date: row.match_date,
                status: row.status,
                homeTeam: {
                    id: row.home_team_id,
                    name: row.home_team_name
                },
                awayTeam: {
                    id: row.away_team_id,
                    name: row.away_team_name
                },
                score: {
                    home: row.home_ft_goals,
                    away: row.away_ft_goals
                },
                extraTime: {
                    home: row.home_et_goals,
                    away: row.away_et_goals
                },
                penalties: {
                    home: row.home_pen_goals,
                    away: row.away_pen_goals
                }
            });
        }
    }

    for (const tie of tiesById.values()) {
        tie.aggregate = getTieAggregate(tie);
    }

    return {
        competition,
        rounds: roundRows.map(round => ({
            id: round.id,
            name: round.round_name,
            path: round.path,
            order: round.round_order,
            ties: tiesByRound.get(round.id)
        })),
        connections: connectionRows.map(connection => ({
            id: connection.id,
            fromRoundId: connection.from_round_id,
            fromCompetition: connection.from_competition,
            fromRoundName: connection.from_round_name,
            toRoundId: connection.to_round_id,
            toCompetition: connection.to_competition,
            toRoundName: connection.to_round_name,
            outcome: connection.outcome
        }))
    };
}

module.exports = getCompetitionGraph;
