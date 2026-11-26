function getTieAggregate(tie) {
    if (tie.matches.length === 0) {
        return null;
    }

    const totals = new Map(tie.teams.map(team => [team.id, 0]));

    for (const match of tie.matches) {
        const { home, away } = match.score;
        const { home: homeEt, away: awayEt } = match.extraTime;

        if (
            match.status.toLowerCase() !== 'finished' ||
            home === null ||
            away === null ||
            (homeEt === null) !== (awayEt === null) ||
            !totals.has(match.homeTeam.id) ||
            !totals.has(match.awayTeam.id)
        ) {
            return null;
        }

        totals.set(
            match.homeTeam.id,
            totals.get(match.homeTeam.id) + home + (homeEt || 0)
        );
        totals.set(
            match.awayTeam.id,
            totals.get(match.awayTeam.id) + away + (awayEt || 0)
        );
    }

    return {
        team1: totals.get(tie.teams[0].id),
        team2: totals.get(tie.teams[1].id)
    };
}

module.exports = getTieAggregate;
