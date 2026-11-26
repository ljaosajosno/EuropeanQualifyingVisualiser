import { useEffect, useRef } from 'react'
import type { GraphNode, Tie } from '../types'

function formatDate(value: string | null) {
  if (!value) return 'Date TBC'

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`))
}

function TieResult({ tie }: { tie: Tie }) {
  const winner = tie.teams.find(team => team.id === tie.winnerTeamId)

  return (
    <article className="tie-result">
      <h3>
        {tie.teams[0].name} vs {tie.teams[1].name}
      </h3>
      {tie.aggregate && (
        <p>
          Aggregate: {tie.aggregate.team1}–{tie.aggregate.team2}
        </p>
      )}
      {winner && <p>Winner: {winner.name}</p>}
      {tie.matches.length > 0 ? (
        <ol>
          {tie.matches.map(match => {
            const hasScore =
              match.score.home !== null && match.score.away !== null
            const hasExtraTime =
              match.extraTime.home !== null || match.extraTime.away !== null
            const hasPenalties =
              match.penalties.home !== null || match.penalties.away !== null

            return (
              <li key={match.id}>
                Leg {match.legNumber} ({formatDate(match.date)}):{' '}
                {match.homeTeam.name}{' '}
                {hasScore
                  ? `${match.score.home}–${match.score.away}`
                  : `(${match.status})`}{' '}
                {match.awayTeam.name}
                {hasExtraTime &&
                  `; extra time ${match.extraTime.home ?? 0}–${match.extraTime.away ?? 0}`}
                {hasPenalties &&
                  `; penalties ${match.penalties.home ?? '–'}–${match.penalties.away ?? '–'}`}
              </li>
            )
          })}
        </ol>
      ) : (
        <p>No match results available.</p>
      )}
    </article>
  )
}

export default function RoundResultsDialog({
  round,
  ties,
  onClose,
}: {
  round: GraphNode
  ties: Tie[]
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    if (dialog) dialog.scrollTop = 0
  }, [round.id])

  return (
    <dialog
      className="results-dialog"
      onClick={event => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="results-heading">
        <div>
          <p>{round.competition} · {round.path}</p>
          <h2>{round.name}</h2>
        </div>
        <button onClick={() => dialogRef.current?.close()} type="button">
          Close
        </button>
      </div>
      {ties.length > 0 ? (
        <div className="tie-results">
          {ties.map(tie => <TieResult key={tie.id} tie={tie} />)}
        </div>
      ) : (
        <p>No ties match the current club search.</p>
      )}
    </dialog>
  )
}
