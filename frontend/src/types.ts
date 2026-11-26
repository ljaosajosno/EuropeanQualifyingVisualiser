export type Team = {
  id: number
  name: string
  country: string | null
}

export type Match = {
  id: number
  legNumber: number
  date: string | null
  status: string
  homeTeam: { id: number; name: string }
  awayTeam: { id: number; name: string }
  score: { home: number | null; away: number | null }
  extraTime: { home: number | null; away: number | null }
  penalties: { home: number | null; away: number | null }
}

export type Tie = {
  id: number
  teams: [Team, Team]
  winnerTeamId: number | null
  aggregate: { team1: number; team2: number } | null
  matches: Match[]
}

export type Round = {
  id: number
  name: string
  path: string
  order: number
  ties: Tie[]
}

export type GraphNode = Round & {
  competition: string
}

export type Connection = {
  id: number
  fromRoundId: number
  fromCompetition: string
  fromRoundName: string
  toRoundId: number
  toCompetition: string
  toRoundName: string
  outcome: string
}

export type CompetitionGraph = {
  competition: string
  rounds: Round[]
  connections: Connection[]
}

export type GraphState = {
  graph?: CompetitionGraph
  error?: string
}

export type EdgePath = {
  id: number
  path: string
  outcome: string
  outcomeClass: 'winning' | 'losing'
  highlighted: boolean
}

export type GraphColumn = {
  order: number
  lanes: Array<GraphNode | null>
}
