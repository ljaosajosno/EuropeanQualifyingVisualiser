import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { Connection, EdgePath, GraphNode } from '../types'
import { createEdgePaths } from '../utils/edgeLayout'
import { createGraphColumns } from '../utils/graph'
import RoundNode from './RoundNode'
import './QualificationGraph.css'

const STAGE_NAMES: Record<number, string> = {
  1: 'First qualifying round',
  2: 'Second qualifying round',
  3: 'Third qualifying round',
  4: 'Play-off round',
  5: 'Group stage',
}

export default function QualificationGraph({
  nodes,
  connections,
  selectedRoundId,
  setSelectedRoundId,
  normalizedSearch,
  selectedTeamId,
  highlightedRoundIds,
  highlightedConnectionIds,
}: {
  nodes: GraphNode[]
  connections: Connection[]
  selectedRoundId: number | null
  setSelectedRoundId: Dispatch<SetStateAction<number | null>>
  normalizedSearch: string
  selectedTeamId: number | null
  highlightedRoundIds: Set<number>
  highlightedConnectionIds: Set<number>
}) {
  const [edgePaths, setEdgePaths] = useState<EdgePath[]>([])
  const canvasRef = useRef<HTMLDivElement>(null)
  const nodeRefs = useRef(new Map<number, HTMLElement>())
  const columns = useMemo(() => createGraphColumns(nodes), [nodes])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const measureEdges = () => {
      setEdgePaths(
        createEdgePaths(
          connections,
          nodes,
          nodeRefs.current,
          canvas.getBoundingClientRect(),
          highlightedConnectionIds,
        ),
      )
    }

    measureEdges()
    const observer = new ResizeObserver(measureEdges)
    observer.observe(canvas)
    nodeRefs.current.forEach(node => observer.observe(node))
    window.addEventListener('resize', measureEdges)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measureEdges)
    }
  }, [columns, connections, highlightedConnectionIds, nodes])

  return (
    <div className="graph-scroll">
      <div className="graph-canvas" ref={canvasRef}>
        <svg
          aria-hidden="true"
          className="graph-edges"
          height="100%"
          width="100%"
        >
          <defs>
            <marker
              id="winning-arrow"
              markerHeight="10"
              markerWidth="10"
              orient="auto"
              refX="10"
              refY="5"
              markerUnits="userSpaceOnUse"
            >
              <path className="winning-arrowhead" d="M 0 0 L 10 5 L 0 10 z" />
            </marker>
            <marker
              id="losing-arrow"
              markerHeight="10"
              markerWidth="10"
              orient="auto"
              refX="10"
              refY="5"
              markerUnits="userSpaceOnUse"
            >
              <path className="losing-arrowhead" d="M 0 0 L 10 5 L 0 10 z" />
            </marker>
          </defs>
          {edgePaths.map(edge => (
            <path
              className={`edge-line ${edge.outcomeClass}${normalizedSearch ? (edge.highlighted ? ' route-edge' : ' dimmed-edge') : ''}`}
              d={edge.path}
              key={edge.id}
              markerEnd={`url(#${edge.outcomeClass}-arrow)`}
            >
              <title>{edge.outcome}</title>
            </path>
          ))}
        </svg>

        <div className="graph-columns">
          {columns.map(column => (
            <section className="graph-column" key={column.order}>
              <h2>{STAGE_NAMES[column.order] ?? `Round ${column.order}`}</h2>
              <div className="round-lanes">
                {column.lanes.map((node, lane) => (
                  <div
                    className="round-lane"
                    key={node?.id ?? `${column.order}-${lane}`}
                    style={{ gridRow: lane + 1 + Math.floor(lane / 2) }}
                  >
                    {node && (
                      <RoundNode
                        highlighted={highlightedRoundIds.has(node.id)}
                        node={node}
                        normalizedSearch={normalizedSearch}
                        selectedTeamId={selectedTeamId}
                        onSelect={() =>
                          setSelectedRoundId(current =>
                            current === node.id ? null : node.id,
                          )
                        }
                        registerNode={(nodeId, element) => {
                          if (element) nodeRefs.current.set(nodeId, element)
                          else nodeRefs.current.delete(nodeId)
                        }}
                        selected={selectedRoundId === node.id}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
