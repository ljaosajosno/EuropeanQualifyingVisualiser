import type { GraphNode, Match, Tie } from '../types'

function competitionClass(competition: string) {
  if (competition === 'Champions League') return 'champions'
  if (competition === 'Europa League') return 'europa'
  if (competition === 'Conference League') return 'conference'
  return 'other'
}

function teamMatchScore(match: Match, teamId: number) {
  const isHome = match.homeTeam.id === teamId
  const isAway = match.awayTeam.id === teamId
  if (!isHome && !isAway) return null
  if (match.score.home === null || match.score.away === null) return null

  let teamScore = isHome ? match.score.home : match.score.away
  let opponentScore = isHome ? match.score.away : match.score.home
  const hasExtraTime =
    match.extraTime.home !== null && match.extraTime.away !== null

  if (hasExtraTime) {
    teamScore += isHome
      ? match.extraTime.home ?? 0
      : match.extraTime.away ?? 0
    opponentScore += isHome
      ? match.extraTime.away ?? 0
      : match.extraTime.home ?? 0
  }

  let score = `${teamScore}\u2013${opponentScore}`
  if (hasExtraTime) score += ' aet'

  if (match.penalties.home !== null && match.penalties.away !== null) {
    const teamPenalties = isHome ? match.penalties.home : match.penalties.away
    const opponentPenalties = isHome ? match.penalties.away : match.penalties.home
    score += ` (${teamPenalties}\u2013${opponentPenalties} pens)`
  }

  return score
}

function selectedTeamTie(ties: Tie[], selectedTeamId: number | null) {
  if (selectedTeamId === null) return null
  return ties.find(tie => tie.teams.some(team => team.id === selectedTeamId)) ?? null
}

function TeamRoundResult({ tie, teamId }: { tie: Tie; teamId: number }) {
  const teamIndex = tie.teams.findIndex(team => team.id === teamId)
  const opponent = tie.teams[teamIndex === 0 ? 1 : 0]
  const aggregate = tie.aggregate
    ? teamIndex === 0
      ? `${tie.aggregate.team1}\u2013${tie.aggregate.team2}`
      : `${tie.aggregate.team2}\u2013${tie.aggregate.team1}`
    : null
  const legScores = [...tie.matches]
    .sort((left, right) => left.legNumber - right.legNumber)
    .map(match => teamMatchScore(match, teamId))
    .filter((score): score is string => score !== null)

  return (
    <span className="round-team-result">
      <span className="round-team-opponent">vs {opponent.name}</span>
      {(legScores.length > 0 || aggregate !== null) && (
        <span className="round-team-scores">
          {legScores.length > 0 ? legScores.join(', ') : null}
          {aggregate !== null && `${legScores.length > 0 ? ' \u00b7 ' : ''}agg ${aggregate}`}
        </span>
      )}
    </span>
  )
}

export default function RoundNode({
  node,
  selected,
  normalizedSearch,
  selectedTeamId,
  highlighted,
  onSelect,
  registerNode,
}: {
  node: GraphNode
  selected: boolean
  normalizedSearch: string
  selectedTeamId: number | null
  highlighted: boolean
  onSelect: () => void
  registerNode: (nodeId: number, element: HTMLElement | null) => void
}) {
  const isCenteredStage =
    node.path.toLowerCase() === 'group stage' ||
    (node.competition === 'Europa League' &&
      node.path === 'Main path' &&
      node.name.toLowerCase() === 'play-off round')
  const teamTie = highlighted
    ? selectedTeamTie(node.ties, selectedTeamId)
    : null
  const hasTeamResult = teamTie !== null
  const className = `round-node${isCenteredStage ? ' centered-stage-node' : ''} ${competitionClass(node.competition)}${
    selected ? ' selected' : ''
  }${normalizedSearch ? (highlighted ? ' route-highlighted' : ' dimmed') : ''}${hasTeamResult ? ' has-team-result' : ''}`

  const content = (
    <>
      <span className="node-competition">{node.competition}</span>
      <strong>{node.path}</strong>
      <span>{node.name}</span>
      {teamTie && selectedTeamId !== null && (
        <TeamRoundResult teamId={selectedTeamId} tie={teamTie} />
      )}
    </>
  )

  if (node.ties.length === 0) {
    return (
      <div
        aria-label={`${node.competition}, ${node.path}, ${node.name}`}
        className={className}
        ref={element => registerNode(node.id, element)}
        title="No qualifying match results stored"
      >
        {content}
      </div>
    )
  }

  return (
    <button
      aria-label={`${node.competition}, ${node.path}, ${node.name}, ${node.ties.length} ties. Show results.`}
      aria-pressed={selected}
      className={className}
      onClick={onSelect}
      ref={element => registerNode(node.id, element)}
      title={`Show ${node.ties.length} ties`}
      type="button"
    >
      {content}
    </button>
  )
}
