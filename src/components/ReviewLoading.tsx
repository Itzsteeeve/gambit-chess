import type { Color, Move } from 'chess.js'
import type { BoardThemeId } from '../game/constants'
import { moveLabel } from '../game/notation'
import { getDisplayPosition } from '../game/pieces'
import type { GamePiece } from '../game/pieces'
import { PieceArt } from './PieceArt'

interface ReviewLoadingProps {
  whiteName: string
  blackName: string
  history: Move[]
  /** Pieces after `ply` moves. */
  piecesAt: (ply: number) => GamePiece[]
  orientation: Color
  boardTheme: BoardThemeId
  progress: { done: number; total: number }
  /** Stockfish itself is still being loaded. */
  starting: boolean
  onSkip: () => void
}

const SQUARES = Array.from({ length: 64 }, (_, index) => index)

/** Shown while Stockfish goes through a pasted game: the game replays itself as the analysis advances. */
export function ReviewLoading({
  whiteName,
  blackName,
  history,
  piecesAt,
  orientation,
  boardTheme,
  progress,
  starting,
  onSkip,
}: ReviewLoadingProps) {
  const fraction = progress.total > 0 ? Math.min(1, progress.done / progress.total) : 0
  const percent = Math.round(fraction * 100)
  const ply = Math.round(fraction * history.length)
  const move = ply > 0 ? history[ply - 1] : null
  const done = fraction >= 1

  return (
    <main className="app-main app-main--home">
      <section className="review-loading" aria-labelledby="review-loading-title">
        <div className="review-loading-board board-frame" data-theme={boardTheme} aria-hidden="true">
          <div className="start-preview-grid">
            {SQUARES.map((index) => {
              const row = Math.floor(index / 8)
              const col = index % 8
              return <span key={index} className={(row + col) % 2 === 0 ? 'square--light' : 'square--dark'} />
            })}
          </div>
          {move
            ? [move.from, move.to].map((square) => {
                const position = getDisplayPosition(square, orientation)
                return (
                  <span
                    key={square}
                    className="review-loading-mark"
                    style={{ left: `${position.col * 12.5}%`, top: `${position.row * 12.5}%` }}
                  />
                )
              })
            : null}
          {piecesAt(ply).map((piece) => {
            const position = getDisplayPosition(piece.square, orientation)
            return (
              <span
                key={piece.id}
                className="review-loading-piece"
                style={{ transform: `translate(${position.col * 100}%, ${position.row * 100}%)` }}
              >
                <PieceArt type={piece.type} color={piece.color} />
              </span>
            )
          })}
        </div>

        <div className="review-loading-copy">
          <h1 id="review-loading-title">{done ? 'Rozbor je hotový' : 'Rozebírám partii'}</h1>
          <p className="review-loading-players">
            <span className="side-dot side-dot--white" aria-hidden="true" />
            <span>{whiteName}</span>
            <span className="side-dot side-dot--black" aria-hidden="true" />
            <span>{blackName}</span>
          </p>
          <div
            className="review-loading-bar"
            role="progressbar"
            aria-label="Rozbor partie"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <span style={{ transform: `scaleX(${fraction})` }} />
          </div>
          <p className="review-loading-meta">
            <span>{starting ? 'Připravuji Stockfish…' : move ? moveLabel(move) : 'Výchozí pozice'}</span>
            <strong>{percent} %</strong>
          </p>
          <button type="button" className="text-action" onClick={onSkip}>
            Nečekat a otevřít hned
          </button>
        </div>
      </section>
    </main>
  )
}
