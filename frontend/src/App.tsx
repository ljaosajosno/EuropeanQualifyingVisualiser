import { useState } from 'react'
import QualificationGraph from './components/QualificationGraph'
import RoundResultsDialog from './components/RoundResultsDialog'
import { useQualificationData } from './hooks/useQualificationData'
import { useTeamRoute } from './hooks/useTeamRoute'
import './App.css'

function App() {
  const [selectedRoundId, setSelectedRoundId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const { competitions, graphs, loading, error, nodes, visibleConnections } =
    useQualificationData()
  const {
    normalizedSearch,
    matchingTeams,
    highlightedRoundIds,
    highlightedConnectionIds,
  } = useTeamRoute(search, nodes, visibleConnections)

  const selectedRound = nodes.find(node => node.id === selectedRoundId) ?? null
  const selectedTies = selectedRound?.ties.filter(tie =>
    !normalizedSearch ||
    tie.teams.some(team =>
      team.name.toLocaleLowerCase().includes(normalizedSearch),
    ),
  )

  return (
    <main className="graph-page">
      <header className="page-heading">
        <div>
          <h1>UEFA qualifying rounds</h1>
          <p>
            <span className="winning-legend">Green arrows: wins</span>
            {' · '}
            <span className="losing-legend">Red arrows: losses</span>
          </p>
        </div>
        <label className="club-search">
          Search clubs
          <input
            onChange={event => setSearch(event.target.value)}
            placeholder="Club name"
            type="search"
            value={search}
          />
        </label>
      </header>

      {normalizedSearch && (
        <p className="search-status" role="status">
          {matchingTeams.length === 0
            ? `No clubs found matching "${search.trim()}".`
            : `${matchingTeams.length} matching club${matchingTeams.length === 1 ? '' : 's'}; ${highlightedRoundIds.size} round${highlightedRoundIds.size === 1 ? '' : 's'} highlighted.`}
        </p>
      )}
      {error && <p className="page-error" role="alert">{error}</p>}
      {loading && <p role="status">Loading competitions and results…</p>}
      {!loading &&
        competitions.map(competition =>
          graphs[competition]?.error ? (
            <p className="page-error" key={competition} role="alert">
              {competition}: {graphs[competition].error}
            </p>
          ) : null,
        )}
      {!loading && nodes.length === 0 && !error && (
        <p>No qualifying rounds are available.</p>
      )}

      {nodes.length > 0 && (
        <QualificationGraph
          connections={visibleConnections}
          highlightedConnectionIds={highlightedConnectionIds}
          highlightedRoundIds={highlightedRoundIds}
          nodes={nodes}
          normalizedSearch={normalizedSearch}
          selectedRoundId={selectedRoundId}
          setSelectedRoundId={setSelectedRoundId}
        />
      )}

      {selectedRound && selectedTies && (
        <RoundResultsDialog
          onClose={() => setSelectedRoundId(null)}
          round={selectedRound}
          ties={selectedTies}
        />
      )}
    </main>
  )
}

export default App
