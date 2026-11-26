import { useMemo } from 'react'
import type { Connection, GraphNode, Team } from '../types'
import { teamFollowsConnection } from '../utils/graph'

export function useTeamRoute(
  search: string,
  nodes: GraphNode[],
  visibleConnections: Connection[],
) {
  const normalizedSearch = search.trim().toLocaleLowerCase()

  const {
    matchingTeams,
    highlightedRoundIds,
    highlightedConnectionIds,
  } = useMemo(() => {
    const teams = new Map<number, Team>()

    if (normalizedSearch) {
      for (const node of nodes) {
        for (const tie of node.ties) {
          for (const team of tie.teams) {
            if (team.name.toLocaleLowerCase().includes(normalizedSearch)) {
              teams.set(team.id, team)
            }
          }
        }
      }
    }

    const matchingTeamIds = new Set(teams.keys())
    const roundIds = new Set<number>()

    for (const node of nodes) {
      if (node.ties.some(tie =>
        tie.teams.some(team => matchingTeamIds.has(team.id)),
      )) {
        roundIds.add(node.id)
      }
    }

    const nodeById = new Map(nodes.map(node => [node.id, node]))
    const connectionIds = new Set<number>()

    for (const connection of visibleConnections) {
      const fromNode = nodeById.get(connection.fromRoundId)
      const toNode = nodeById.get(connection.toRoundId)
      if (!fromNode || !toNode) continue

      const continuesOnConnection = fromNode.ties.some(tie =>
        tie.teams.some(
          team =>
            matchingTeamIds.has(team.id) &&
            teamFollowsConnection(
              team,
              tie,
              connection,
              fromNode,
              toNode,
              nodes,
            ),
        ),
      )

      if (continuesOnConnection) {
        connectionIds.add(connection.id)
        roundIds.add(toNode.id)
      }
    }

    return {
      matchingTeams: [...teams.values()],
      highlightedRoundIds: roundIds,
      highlightedConnectionIds: connectionIds,
    }
  }, [nodes, normalizedSearch, visibleConnections])

  return {
    normalizedSearch,
    matchingTeams,
    highlightedRoundIds,
    highlightedConnectionIds,
  }
}
