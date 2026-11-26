import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import {
  INITIAL_STATS,
  judgePuzzleMove,
  parseDataset,
  pickPuzzle,
  puzzleThemeLabels,
  recordResult,
  solutionSans,
  solverColor,
  solverMoveCount,
} from './lichessPuzzles'
import type { LichessPuzzle } from './lichessPuzzles'

const dataset = parseDataset(JSON.parse(readFileSync('public/puzzles/lichess.json', 'utf8')))

const BACK_RANK: LichessPuzzle = {
  id: 'test1',
  // White makes the setup move a3, then Black mates with Re1#.
  fen: '4r1k1/5ppp/8/8/8/8/P4PPP/6K1 w - - 0 1',
  moves: ['a2a3', 'e8e1'],
  rating: 900,
  themes: ['mateIn1', 'backRankMate'],
}

function play(chess: Chess, uci: string) {
  return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
}

describe('bundled Lichess puzzles', () => {
  it('has a few thousand puzzles across the rating range', () => {
    expect(dataset.puzzles.length).toBeGreaterThanOrEqual(2000)
    const ratings = dataset.puzzles.map((puzzle) => puzzle.rating)
    expect(Math.min(...ratings)).toBeLessThan(900)
    expect(Math.max(...ratings)).toBeGreaterThan(2300)
  })

  it('plays every solution legally, with the solver making the last move', () => {
    for (const puzzle of dataset.puzzles) {
      const chess = new Chess(puzzle.fen)
      expect(puzzle.moves.length % 2, puzzle.id).toBe(0)
      for (const uci of puzzle.moves) expect(() => play(chess, uci), puzzle.id).not.toThrow()
      expect(chess.turn(), puzzle.id).not.toBe(solverColor(puzzle))
    }
  })

  it('has unique ids', () => {
    expect(new Set(dataset.puzzles.map((puzzle) => puzzle.id)).size).toBe(dataset.puzzles.length)
  })
})

describe('judgePuzzleMove', () => {
  const puzzle = dataset.puzzles.find((candidate) => candidate.moves.length >= 4 && !candidate.themes.includes('mate'))!

  it('continues with the reply after a right move and solves on the last one', () => {
    const chess = new Chess(puzzle.fen)
    play(chess, puzzle.moves[0])
    const first = play(chess, puzzle.moves[1])
    expect(judgePuzzleMove(puzzle, 1, first)).toEqual({ kind: 'continue', reply: puzzle.moves[2] })
    for (let i = 2; i < puzzle.moves.length - 1; i += 1) play(chess, puzzle.moves[i])
    const last = play(chess, puzzle.moves[puzzle.moves.length - 1])
    expect(judgePuzzleMove(puzzle, puzzle.moves.length - 1, last).kind).toBe('solved')
  })

  it('rejects another move', () => {
    const chess = new Chess(puzzle.fen)
    play(chess, puzzle.moves[0])
    const other = chess.moves({ verbose: true }).find((move) => move.lan !== puzzle.moves[1])!
    expect(judgePuzzleMove(puzzle, 1, chess.move(other)).kind).toBe('wrong')
  })

  it('accepts any mate', () => {
    const chess = new Chess(BACK_RANK.fen)
    play(chess, 'a2a3')
    const mate = chess.move('Re1#')
    expect(judgePuzzleMove({ ...BACK_RANK, moves: ['a2a3', 'e8e2'] }, 1, mate).kind).toBe('solved')
  })
})

describe('puzzle helpers', () => {
  it('knows the solver and the solution', () => {
    expect(solverColor(BACK_RANK)).toBe('b')
    expect(solverMoveCount(BACK_RANK)).toBe(1)
    expect(solutionSans(BACK_RANK)).toEqual(['Re1#'])
  })

  it('names themes in Czech, mates first, without a bare "mat" next to "mat 1 tahem"', () => {
    expect(puzzleThemeLabels({ ...BACK_RANK, themes: ['short', 'mate', 'backRankMate', 'mateIn1'] })).toEqual([
      'mat 1 tahem',
      'mat na poslední řadě',
    ])
  })
})

describe('rating and selection', () => {
  it('gains on a win, loses on a loss, and tracks the streak', () => {
    const won = recordResult(INITIAL_STATS, { ...BACK_RANK, rating: 1200 }, true)
    expect(won.rating).toBe(1224)
    expect(won.streak).toBe(1)
    expect(won.recent).toEqual(['test1'])
    const lost = recordResult(won, { ...BACK_RANK, id: 'b', rating: 1200 }, false)
    expect(lost.rating).toBeLessThan(won.rating)
    expect(lost.streak).toBe(0)
    expect(lost.bestStreak).toBe(1)
  })

  it('picks a fresh puzzle near the target rating with the chosen theme', () => {
    const stats = { ...INITIAL_STATS, rating: 1500 }
    const picked = pickPuzzle(dataset.puzzles, stats, 'fork', 'normal', () => 0)!
    expect(picked.themes).toContain('fork')
    expect(Math.abs(picked.rating - 1500)).toBeLessThan(150)
    const again = pickPuzzle(dataset.puzzles, { ...stats, recent: [picked.id] }, 'fork', 'normal', () => 0)!
    expect(again.id).not.toBe(picked.id)
    const harder = pickPuzzle(dataset.puzzles, stats, 'all', 'harder', () => 0)!
    expect(harder.rating).toBeGreaterThan(1600)
  })
})
