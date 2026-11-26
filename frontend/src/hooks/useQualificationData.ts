import { useEffect, useMemo, useState } from 'react'
import type {
  CompetitionGraph,
  Connection,
  GraphNode,
  GraphState,
} from '../types'
import { teamFollowsConnection } from '../utils/graph'

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text()
  if (!text.trim()) {
    throw new Error(
      `The API returned an empty response (${response.status} ${response.statusText}).`,
    )
  }

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new Error(
      `The API returned an invalid response (${response.status} ${response.statusText}); expected JSON.`,
    )
  }

  if (!response.ok) {
    const message =
      typeof body === 'object' &&
      body !== null &&
      'error' in body &&
      typeof body.error === 'string'
        ? body.error
        : 'The server could not complete the request.'
    throw new Error(message)
  }

  return body as T
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

export function useQualificationData() {
  const [competitions, setCompetitions] = useState<string[]>([])
  const [graphs, setGraphs] = useState<Record<string, GraphState>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadCompetitions() {
      try {
        const response = await fetch('/api/competitions', {
          signal: controller.signal,
        })
        const available = await readJson<string[]>(response)
        const preferredOrder = [
          'Champions League',
          'Europa League',
          'Conference League',
        ]
        const ordered = available.sort((left, right) => {
          const leftIndex = preferredOrder.indexOf(left)
          const rightIndex = preferredOrder.indexOf(right)
          return (
            (leftIndex === -1 ? preferredOrder.length : leftIndex) -
            (rightIndex === -1 ? preferredOrder.length : rightIndex)
          )
        })

        setCompetitions(ordered)

        if (ordered.length === 0) {
          setError('No competitions were found in the database.')
          return
        }

        const results = await Promise.all(
          ordered.map(async competition => {
            try {
              const graphResponse = await fetch(
                `/api/competitions/${encodeURIComponent(competition)}/graph`,
                { signal: controller.signal },
              )
              const graph = await readJson<CompetitionGraph>(graphResponse)
              return [competition, { graph }] as const
            } catch (requestError) {
              return [
                competition,
                {
                  error: errorMessage(
                    requestError,
                    'Could not load this competition.',
                  ),
                },
              ] as const
            }
          }),
        )

        if (!controller.signal.aborted) {
          setGraphs(Object.fromEntries(results))
        }
      } catch (requestError) {
        if (requestError instanceof Error && requestError.name === 'AbortError') {
          return
        }
        setError(errorMessage(requestError, 'Could not load competitions.'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadCompetitions()
    return () => controller.abort()
  }, [])

  const { nodes, connections } = useMemo(() => {
    const allNodes: GraphNode[] = []
    const allConnections = new Map<number, Connection>()

    for (const competition of competitions) {
      const graph = graphs[competition]?.graph
      if (!graph) continue

      for (const round of graph.rounds) {
        allNodes.push({ ...round, competition })
      }
      for (const connection of graph.connections) {
        allConnections.set(connection.id, connection)
      }
    }

    return { nodes: allNodes, connections: [...allConnections.values()] }
  }, [competitions, graphs])

  const visibleConnections = useMemo(() => {
    const nodeById = new Map(nodes.map(node => [node.id, node]))

    return connections.filter(connection => {
      const fromNode = nodeById.get(connection.fromRoundId)
      const toNode = nodeById.get(connection.toRoundId)
      if (!fromNode || !toNode) return false

      return fromNode.ties.some(tie =>
        tie.teams.some(team =>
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
    })
  }, [connections, nodes])

  return { competitions, graphs, loading, error, nodes, visibleConnections }
}
