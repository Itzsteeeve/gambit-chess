import { Chess } from 'chess.js'
import type { Color, Move, PieceSymbol, Square } from 'chess.js'
import { detectOutcome } from './gameModel'
import { DEFAULT_FEN } from './handicap'
import type { GameOutcome } from './notation'
import { fenMoveNumber } from './notation'
import { applyMoveToPieces, findKing, piecesFromBoard } from './pieces'
import type { GamePiece } from './pieces'

/**
 * The analysis board: one line of moves you can walk through freely and branch
 * from. Unlike `GameModel` nothing here is ever final, so a game that ended in
 * mate can still be browsed and changed. Pure and immutable.
 */

export interface SimpleMove {
  from: Square
  to: Square
  promotion?: PieceSymbol
}

export interface LineNode {
  fen: string
  pieces: GamePiece[]
  /** The move that led here; null for the start position. */
  move: Move | null
}

export interface AnalysisLine {
  /** nodes[0] is the start position, nodes[i] the position after i moves. */
  nodes: LineNode[]
  /** Index of the shown node. */
  ply: number
}

export interface LinePlay {
  line: AnalysisLine
  move: Move
  captured: GamePiece | null
  /** The move was already the next one in the line, so the rest was kept. */
  followed: boolean
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/** A line from `startFen` through `moves`; stops at the first illegal move. */
export function createLine(startFen: string = DEFAULT_FEN, moves: SimpleMove[] = [], ply?: number): AnalysisLine {
  const chess = new Chess(startFen)
  const nodes: LineNode[] = [{ fen: chess.fen(), pieces: piecesFromBoard(chess), move: null }]
  for (const next of moves) {
    let move: Move
    try {
      move = chess.move(next)
    } catch {
      break
    }
    nodes.push({ fen: chess.fen(), pieces: applyMoveToPieces(nodes[nodes.length - 1].pieces, move).pieces, move })
  }
  const last = nodes.length - 1
  return { nodes, ply: ply === undefined ? last : clamp(ply, 0, last) }
}

export function currentNode(line: AnalysisLine): LineNode {
  return line.nodes[line.ply]
}

/** Every move of the line, including those after the shown position. */
export function lineMoves(line: AnalysisLine): Move[] {
  return line.nodes.slice(1).map((node) => node.move!)
}

export function goTo(line: AnalysisLine, ply: number): AnalysisLine {
  const next = clamp(ply, 0, line.nodes.length - 1)
  return next === line.ply ? line : { ...line, ply: next }
}

/**
 * Plays a move in the shown position. The same move as the next one in the line
 * just steps forward; any other move replaces the rest of the line.
 */
export function playMove(line: AnalysisLine, from: Square, to: Square, promotion?: PieceSymbol): LinePlay | null {
  const node = currentNode(line)
  const chess = new Chess(node.fen)
  let move: Move
  try {
    move = chess.move({ from, to, promotion })
  } catch {
    return null
  }
  const following = line.nodes[line.ply + 1]
  const applied = applyMoveToPieces(node.pieces, move)
  if (following?.move?.lan === move.lan) {
    return { line: { ...line, ply: line.ply + 1 }, move, captured: applied.captured, followed: true }
  }
  const nodes = [...line.nodes.slice(0, line.ply + 1), { fen: chess.fen(), pieces: applied.pieces, move }]
  return { line: { nodes, ply: nodes.length - 1 }, move, captured: applied.captured, followed: false }
}

export function legalMovesAt(fen: string, square: Square): Move[] {
  try {
    return new Chess(fen).moves({ square, verbose: true })
  } catch {
    return []
  }
}

export interface PositionFacts {
  turn: Color
  checkSquare: Square | null
  outcome: GameOutcome | null
}

export function positionFacts(node: LineNode): PositionFacts {
  const chess = new Chess(node.fen)
  const turn = chess.turn()
  const checkSquare = chess.inCheck() ? (findKing(node.pieces, turn)?.square ?? null) : null
  return { turn, checkSquare, outcome: detectOutcome(chess) }
}

/** PGN of the whole line, with SetUp/FEN headers for a custom start. */
export function linePgn(line: AnalysisLine): string {
  const chess = new Chess(line.nodes[0].fen)
  chess.setHeader('Event', 'Gambit — analýza')
  for (const move of lineMoves(line)) chess.move(move.lan)
  return chess.pgn({ maxWidth: 80, newline: '\n' }) || '*'
}

/**
 * An engine line (UCI moves) as numbered SAN, e.g. "12. Nf3 Nc6 13. Bb5" or
 * "12... Nc6 13. Bb5". Stops at the first move that does not fit the position.
 */
export function formatPv(fen: string, pv: string[], limit = 8): { text: string; sans: string[] } {
  let chess: Chess
  try {
    chess = new Chess(fen)
  } catch {
    return { text: '', sans: [] }
  }
  const parts: string[] = []
  const sans: string[] = []
  for (const uci of pv.slice(0, limit)) {
    const number = fenMoveNumber(chess.fen())
    const white = chess.turn() === 'w'
    let move: Move
    try {
      move = chess.move({
        from: uci.slice(0, 2) as Square,
        to: uci.slice(2, 4) as Square,
        promotion: (uci[4] as PieceSymbol | undefined) ?? undefined,
      })
    } catch {
      break
    }
    sans.push(move.san)
    if (white) parts.push(`${number}. ${move.san}`)
    else parts.push(parts.length === 0 ? `${number}... ${move.san}` : move.san)
  }
  return { text: parts.join(' '), sans }
}
