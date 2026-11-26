import type { Connection, GraphColumn, GraphNode, Team, Tie } from '../types'

const PATH_LANES = new Map([
  ['Champions League|Champions path', 0],
  ['Champions League|League path', 1],
  ['Europa League|Champions path', 2],
  ['Europa League|Main path', 3],
  ['Conference League|Champions path', 4],
  ['Conference League|Main path', 5],
])

export function laneForNode(node: GraphNode) {
  if (node.path.toLowerCase() === 'group stage') {
    const groupStageLane: Record<string, number> = {
      'Champions League': 0,
      'Europa League': 2,
      'Conference League': 4,
    }
    return groupStageLane[node.competition] ?? 6
  }

  if (
    node.competition === 'Europa League' &&
    node.path === 'Main path' &&
    node.name.toLowerCase() === 'play-off round'
  ) {
    return 2
  }

  return PATH_LANES.get(`${node.competition}|${node.path}`) ?? 6
}

export function teamFollowsConnection(
  team: Team,
  tie: Tie,
  connection: Connection,
  fromNode: GraphNode,
  toNode: GraphNode,
  nodes: GraphNode[],
) {
  const outcome = connection.outcome.toLowerCase()
  const outcomeMatches =
    (outcome === 'win' && tie.winnerTeamId === team.id) ||
    (outcome === 'loss' &&
      tie.winnerTeamId !== null &&
      tie.winnerTeamId !== team.id)
  if (!outcomeMatches) return false

  const appearsInDestination = toNode.ties.some(destinationTie =>
    destinationTie.teams.some(destinationTeam => destinationTeam.id === team.id),
  )
  const reachesGroupStage =
    toNode.path.toLowerCase() === 'group stage' && toNode.ties.length === 0
  if (!appearsInDestination && !reachesGroupStage) return false

  return !nodes.some(
    node =>
      node.order > fromNode.order &&
      node.order < toNode.order &&
      node.ties.some(intermediateTie =>
        intermediateTie.teams.some(intermediateTeam => intermediateTeam.id === team.id),
      ),
  )
}

export function createGraphColumns(nodes: GraphNode[]): GraphColumn[] {
  const nodesByOrder = new Map<number, GraphNode[]>()
  for (const node of nodes) {
    const column = nodesByOrder.get(node.order) ?? []
    column.push(node)
    nodesByOrder.set(node.order, column)
  }

  return [...nodesByOrder.entries()]
    .sort(([left], [right]) => left - right)
    .map(([order, columnNodes]) => {
      const laneCount = Math.max(
        6,
        ...columnNodes.map(node => laneForNode(node) + 1),
      )
      const lanes: Array<GraphNode | null> = Array(laneCount).fill(null)

      for (const node of columnNodes) {
        lanes[laneForNode(node)] = node
      }

      return { order, lanes }
    })
}
