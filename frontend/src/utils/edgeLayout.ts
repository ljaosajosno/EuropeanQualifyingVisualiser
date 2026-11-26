import type { Connection, EdgePath, GraphNode } from '../types'

type MeasuredEdge = {
  connection: Connection
  fromBounds: DOMRect
  toBounds: DOMRect
}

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

function indexEdges(
  groups: Map<number, MeasuredEdge[]>,
  compare: (left: MeasuredEdge, right: MeasuredEdge) => number,
) {
  const indices = new Map<number, number>()

  for (const edges of groups.values()) {
    edges.sort(compare)
    edges.forEach((edge, index) => indices.set(edge.connection.id, index))
  }

  return indices
}

function isVerticallyCenteredNode(node: GraphNode | undefined) {
  return (
    node?.path.toLowerCase() === 'group stage' ||
    (node?.competition === 'Europa League' &&
      node.path === 'Main path' &&
      node.name.toLowerCase() === 'play-off round')
  )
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
  const losingEdges = measuredEdges.filter(
    edge => edge.connection.outcome.toLowerCase() === 'loss',
  )
  const outgoingEdges = groupEdges(
    losingEdges,
    edge => edge.connection.fromRoundId,
  )
  const incomingEdges = groupEdges(
    losingEdges,
    edge => edge.connection.toRoundId,
  )
  const centerY = (bounds: DOMRect) => bounds.top + bounds.height / 2
  const nodeById = new Map(nodes.map(node => [node.id, node]))

  const outgoingIndex = indexEdges(
    outgoingEdges,
    (left, right) =>
      centerY(left.toBounds) - centerY(right.toBounds) ||
      left.connection.id - right.connection.id,
  )
  const incomingIndex = indexEdges(
    incomingEdges,
    (left, right) =>
      centerY(left.fromBounds) - centerY(right.fromBounds) ||
      left.connection.id - right.connection.id,
  )

  return measuredEdges.map(edge => {
    const { connection, fromBounds, toBounds } = edge
    const id = connection.id
    const isLosing = connection.outcome.toLowerCase() === 'loss'
    const outgoingOffset = isLosing
      ? 8 + (outgoingIndex.get(id) ?? 0) * 4
      : 0
    const incomingOffset = isLosing
      ? 8 + (incomingIndex.get(id) ?? 0) * 4
      : 0
    const startX = fromBounds.right - canvasBounds.left
    const startY =
      centerY(fromBounds) + outgoingOffset - canvasBounds.top
    const endX = toBounds.left - canvasBounds.left
    const endY = centerY(toBounds) - incomingOffset - canvasBounds.top
    const fromNode = nodeById.get(connection.fromRoundId)
    const toNode = nodeById.get(connection.toRoundId)
    const horizontalGap = Math.max(0, endX - startX)
    const channelInset = Math.min(18, horizontalGap / 4)
    const sourcePath = fromNode?.path.toLowerCase() ?? ''
    const bendX = isVerticallyCenteredNode(toNode)
      ? startX + horizontalGap / 2
      : sourcePath.includes('champions')
        ? endX - channelInset
        : sourcePath.includes('main') || sourcePath.includes('league')
          ? startX + channelInset
          : startX + horizontalGap / 2
    const path =
      Math.abs(startY - endY) < 0.5
        ? `M ${startX} ${startY} H ${endX}`
        : `M ${startX} ${startY} H ${bendX} V ${endY} H ${endX}`

    return {
      id,
      outcome: connection.outcome,
      outcomeClass:
        isLosing ? 'losing' : 'winning',
      highlighted: highlightedConnectionIds.has(id),
      path,
    }
  })
}
