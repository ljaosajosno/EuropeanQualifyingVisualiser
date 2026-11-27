import type { Connection, EdgePath, GraphNode } from '../types'

type MeasuredEdge = {
  connection: Connection
  fromBounds: DOMRect
  toBounds: DOMRect
}

type BoundsByNodeId = Map<number, DOMRect>

function groupEdges(edges: MeasuredEdge[], getKey: (edge: MeasuredEdge) => number) {
  const groups = new Map<number, MeasuredEdge[]>()
  for (const edge of edges) {
    const key = getKey(edge)
    const group = groups.get(key) ?? []
    group.push(edge)
    groups.set(key, group)
  }
  return groups
}

function centerY(bounds: DOMRect) {
  return bounds.top + bounds.height / 2
}

function isVerticallyCenteredNode(node: GraphNode | undefined) {
  return (
    node?.path.toLowerCase() === 'group stage' ||
    (node?.competition === 'Europa League' &&
      node.path === 'Main path' &&
      node.name.toLowerCase() === 'play-off round')
  )
}

function fractionForPath(path: string) {
  return path.toLowerCase().includes('champions') ? 2 / 3 : 1 / 3
}

function getBandBounds(
  competition: string,
  nodes: GraphNode[],
  boundsByNodeId: BoundsByNodeId,
) {
  const bounds = nodes.flatMap(node => {
    if (node.competition !== competition || isVerticallyCenteredNode(node)) {
      return []
    }
    const nodeBounds = boundsByNodeId.get(node.id)
    return nodeBounds ? [nodeBounds] : []
  })

  if (bounds.length === 0) return null
  return {
    top: Math.min(...bounds.map(bound => bound.top)),
    bottom: Math.max(...bounds.map(bound => bound.bottom)),
  }
}

function getCompetitionGapY(
  fromNode: GraphNode,
  toNode: GraphNode,
  nodes: GraphNode[],
  boundsByNodeId: BoundsByNodeId,
  canvasBounds: DOMRect,
) {
  const fromBand = getBandBounds(fromNode.competition, nodes, boundsByNodeId)
  const toBand = getBandBounds(toNode.competition, nodes, boundsByNodeId)
  if (!fromBand || !toBand) return null

  if (fromBand.bottom <= toBand.top) {
    return (fromBand.bottom + toBand.top) / 2 - canvasBounds.top
  }
  if (toBand.bottom <= fromBand.top) {
    return (toBand.bottom + fromBand.top) / 2 - canvasBounds.top
  }
  return null
}

function findPreviousDestinationRound(
  toNode: GraphNode,
  nodes: GraphNode[],
) {
  const candidates = nodes.filter(
    node =>
      node.competition === toNode.competition &&
      node.order === toNode.order - 1,
  )

  if (toNode.path.toLowerCase() === 'group stage') {
    return (
      candidates.find(
        node =>
          node.path === 'Main path' &&
          node.name.toLowerCase().includes('play-off'),
      ) ?? candidates[0]
    )
  }

  return candidates.find(node => node.path === toNode.path) ?? candidates[0]
}

function createSkippedLosingPath({
  fromNode,
  toNode,
  startX,
  endX,
  startY,
  endY,
  nodes,
  boundsByNodeId,
  canvasBounds,
}: {
  fromNode: GraphNode
  toNode: GraphNode
  startX: number
  endX: number
  startY: number
  endY: number
  nodes: GraphNode[]
  boundsByNodeId: BoundsByNodeId
  canvasBounds: DOMRect
}) {
  const nextSourceRound = nodes.find(
    node =>
      node.competition === fromNode.competition &&
      node.path === fromNode.path &&
      node.order === fromNode.order + 1,
  )
  const previousDestinationRound = findPreviousDestinationRound(toNode, nodes)
  const nextSourceBounds = nextSourceRound
    ? boundsByNodeId.get(nextSourceRound.id)
    : undefined
  const previousDestinationBounds = previousDestinationRound
    ? boundsByNodeId.get(previousDestinationRound.id)
    : undefined

  const firstSpanEndX = nextSourceBounds
    ? nextSourceBounds.left - canvasBounds.left
    : endX
  const lastSpanStartX = previousDestinationBounds
    ? previousDestinationBounds.right - canvasBounds.left
    : startX
  const firstBendX =
    startX + (firstSpanEndX - startX) * fractionForPath(fromNode.path)
  const destinationPath = previousDestinationRound?.path ?? toNode.path
  const secondBendX =
    lastSpanStartX +
    (endX - lastSpanStartX) * fractionForPath(destinationPath)
  const competitionGapY = getCompetitionGapY(
    fromNode,
    toNode,
    nodes,
    boundsByNodeId,
    canvasBounds,
  )

  if (competitionGapY === null) return null
  return `M ${startX} ${startY} H ${firstBendX} V ${competitionGapY} H ${secondBendX} V ${endY} H ${endX}`
}

function createWinningPath(
  edge: MeasuredEdge,
  startX: number,
  endX: number,
  toNode: GraphNode | undefined,
  winningMergeX: Map<number, number>,
  canvasBounds: DOMRect,
) {
  const fromCenterY = centerY(edge.fromBounds) - canvasBounds.top
  const toCenterY = centerY(edge.toBounds) - canvasBounds.top

  if (isVerticallyCenteredNode(toNode)) {
    const mergeX = winningMergeX.get(edge.connection.toRoundId) ??
      startX + (endX - startX) / 2
    return `M ${startX} ${fromCenterY} H ${mergeX} V ${toCenterY} H ${endX}`
  }

  if (Math.abs(fromCenterY - toCenterY) < 0.5) {
    return `M ${startX} ${fromCenterY} H ${endX}`
  }
  return `M ${startX} ${fromCenterY} H ${endX} V ${toCenterY}`
}

function createLosingPath(
  edge: MeasuredEdge,
  startX: number,
  endX: number,
  fromNode: GraphNode | undefined,
  toNode: GraphNode | undefined,
  nodes: GraphNode[],
  boundsByNodeId: BoundsByNodeId,
  canvasBounds: DOMRect,
) {
  const { fromBounds, toBounds } = edge
  const sourcePath = fromNode?.path.toLowerCase() ?? ''
  const sourcePosition = sourcePath.includes('champions') ? 0.75 : 0.25
  const startY = fromBounds.bottom -
    fromBounds.height * sourcePosition - canvasBounds.top
  const endY = toBounds.bottom - toBounds.height * 0.75 - canvasBounds.top

  if (
    fromNode &&
    toNode &&
    toNode.order - fromNode.order > 1
  ) {
    const skippedPath = createSkippedLosingPath({
      fromNode,
      toNode,
      startX,
      endX,
      startY,
      endY,
      nodes,
      boundsByNodeId,
      canvasBounds,
    })
    if (skippedPath !== null) return skippedPath
  }

  const isSameCompetition = fromNode?.competition === toNode?.competition
  const horizontalGap = endX - startX
  const fraction = isVerticallyCenteredNode(toNode) && isSameCompetition
    ? 0.5
    : sourcePath.includes('champions')
      ? 2 / 3
      : 1 / 3
  const bendX = startX + horizontalGap * fraction
  return `M ${startX} ${startY} H ${bendX} V ${endY} H ${endX}`
}

export function createEdgePaths(
  connections: Connection[],
  nodes: GraphNode[],
  nodeRefs: Map<number, HTMLElement>,
  canvasBounds: DOMRect,
  highlightedConnectionIds: Set<number>,
): EdgePath[] {
  const measuredEdges: MeasuredEdge[] = connections.flatMap(connection => {
    const from = nodeRefs.get(connection.fromRoundId)
    const to = nodeRefs.get(connection.toRoundId)
    if (!from || !to) return []

    return [{
      connection,
      fromBounds: from.getBoundingClientRect(),
      toBounds: to.getBoundingClientRect(),
    }]
  })
  const nodeById = new Map(nodes.map(node => [node.id, node]))
  const boundsByNodeId: BoundsByNodeId = new Map(
    [...nodeRefs.entries()].map(([id, element]) => [
      id,
      element.getBoundingClientRect(),
    ]),
  )

  const winningEdges = measuredEdges.filter(
    edge => edge.connection.outcome.toLowerCase() !== 'loss',
  )
  const winningEdgesByDestination = groupEdges(
    winningEdges,
    edge => edge.connection.toRoundId,
  )
  const winningMergeX = new Map<number, number>()
  for (const [destinationId, edges] of winningEdgesByDestination) {
    const destination = edges[0].toBounds
    const averageStartX = edges.reduce(
      (sum, edge) => sum + edge.fromBounds.right,
      0,
    ) / edges.length
    winningMergeX.set(
      destinationId,
      (averageStartX + destination.left) / 2 - canvasBounds.left,
    )
  }

  return measuredEdges.map(edge => {
    const { connection, fromBounds, toBounds } = edge
    const startX = fromBounds.right - canvasBounds.left
    const endX = toBounds.left - canvasBounds.left
    const fromNode = nodeById.get(connection.fromRoundId)
    const toNode = nodeById.get(connection.toRoundId)
    const isLosing = connection.outcome.toLowerCase() === 'loss'
    const path = isLosing
      ? createLosingPath(
          edge,
          startX,
          endX,
          fromNode,
          toNode,
          nodes,
          boundsByNodeId,
          canvasBounds,
        )
      : createWinningPath(
          edge,
          startX,
          endX,
          toNode,
          winningMergeX,
          canvasBounds,
        )

    return {
      id: connection.id,
      outcome: connection.outcome,
      outcomeClass: isLosing ? 'losing' : 'winning',
      highlighted: highlightedConnectionIds.has(connection.id),
      path,
    }
  })
}
