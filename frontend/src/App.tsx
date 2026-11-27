import { useState } from 'react'
import QualificationGraph from './components/QualificationGraph'
import RoundResultsDialog from './components/RoundResultsDialog'
import { useQualificationData } from './hooks/useQualificationData'
import { useTeamRoute } from './hooks/useTeamRoute'
import './App.css'

function App() {
  const [selectedRoundId, setSelectedRoundId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null)
  const { competitions, graphs, loading, error, nodes, visibleConnections } =
    useQualificationData()
  const {
    normalizedSearch,
    matchingTeams,
    highlightedRoundIds,
    highlightedConnectionIds,
  } = useTeamRoute(search, selectedTeamId, nodes, visibleConnections)

  const activeSearch = selectedTeamId === null ? '' : normalizedSearch

  const selectedRound = nodes.find(node => node.id === selectedRoundId) ?? null
  const selectedTies = selectedRound?.ties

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
        <div className="club-search">
          <label htmlFor="club-search-input">Search clubs</label>
          <div className="club-search-control">
            <input
              aria-autocomplete="list"
              aria-controls="club-search-options"
              aria-expanded={normalizedSearch.length > 0 && selectedTeamId === null}
              autoComplete="off"
              id="club-search-input"
              onChange={event => {
                setSearch(event.target.value)
                setSelectedTeamId(null)
              }}
              placeholder="Club name"
              type="search"
              value={search}
            />
            {selectedTeamId !== null && (
              <button
                aria-label="Clear selected club"
                className="club-search-clear"
                onClick={() => {
                  setSearch('')
                  setSelectedTeamId(null)
                }}
                type="button"
              >
                Clear
              </button>
            )}
            {normalizedSearch && selectedTeamId === null && (
              <div className="club-search-options" id="club-search-options" role="listbox">
                {matchingTeams.map(team => (
                  <button
                    aria-selected="false"
                    className="club-search-option"
                    key={team.id}
                    onClick={() => {
                      setSearch(team.name)
                      setSelectedTeamId(team.id)
                    }}
                    role="option"
                    type="button"
                  >
                    <span>{team.name}</span>
                    {team.country && <small>{team.country}</small>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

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
          normalizedSearch={activeSearch}
          selectedTeamId={selectedTeamId}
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
