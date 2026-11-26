import { describe, expect, it } from 'vitest'
import { createLine, currentNode, formatPv, goTo, lineMoves, linePgn, playMove, positionFacts } from './analysisLine'

const FOOLS_MATE = [
  { from: 'f2', to: 'f3' },
  { from: 'e7', to: 'e5' },
  { from: 'g2', to: 'g4' },
  { from: 'd8', to: 'h4' },
] as const

describe('analysis line', () => {
  it('replays moves and starts at the end unless told otherwise', () => {
    const line = createLine(undefined, [...FOOLS_MATE])
    expect(line.nodes).toHaveLength(5)
    expect(line.ply).toBe(4)
    expect(createLine(undefined, [...FOOLS_MATE], 2).ply).toBe(2)
    expect(createLine(undefined, [...FOOLS_MATE], 99).ply).toBe(4)
  })

  it('stops at an illegal move', () => {
    const line = createLine(undefined, [{ from: 'e2', to: 'e4' }, { from: 'e2', to: 'e4' }])
    expect(lineMoves(line).map((move) => move.san)).toEqual(['e4'])
  })

  it('keeps a mated game browsable', () => {
    const line = createLine(undefined, [...FOOLS_MATE])
    expect(positionFacts(currentNode(line)).outcome?.reason).toBe('checkmate')
    expect(positionFacts(currentNode(line)).checkSquare).toBe('e1')
    const back = goTo(line, 1)
    expect(back.ply).toBe(1)
    expect(positionFacts(currentNode(back)).outcome).toBeNull()
  })

  it('steps forward when the next move of the line is played', () => {
    const line = goTo(createLine(undefined, [...FOOLS_MATE]), 2)
    const played = playMove(line, 'g2', 'g4')!
    expect(played.followed).toBe(true)
    expect(played.line.ply).toBe(3)
    expect(played.line.nodes).toHaveLength(5)
  })

  it('replaces the rest of the line with a different move', () => {
    const line = goTo(createLine(undefined, [...FOOLS_MATE]), 2)
    const played = playMove(line, 'd2', 'd4')!
    expect(played.followed).toBe(false)
    expect(lineMoves(played.line).map((move) => move.san)).toEqual(['f3', 'e5', 'd4'])
    expect(played.line.ply).toBe(3)
  })

  it('refuses illegal moves', () => {
    expect(playMove(createLine(), 'e2', 'e5')).toBeNull()
  })

  it('keeps piece ids stable across a capture', () => {
    const line = createLine(undefined, [
      { from: 'e2', to: 'e4' },
      { from: 'd7', to: 'd5' },
    ])
    const played = playMove(line, 'e4', 'd5')!
    expect(played.captured?.id).toBe('bp-d7')
    expect(currentNode(played.line).pieces.find((piece) => piece.square === 'd5')?.id).toBe('wp-e2')
  })

  it('writes a PGN of the whole line, also from a custom start', () => {
    expect(linePgn(createLine(undefined, [...FOOLS_MATE]))).toContain('1. f3 e5 2. g4 Qh4#')
    const fen = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 30'
    const pgn = linePgn(createLine(fen, [{ from: 'e8', to: 'd7' }]))
    expect(pgn).toContain('[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 30"]')
    expect(pgn).toContain('30. ... Kd7')
  })
})

describe('formatPv', () => {
  it('numbers a line that starts with White', () => {
    expect(formatPv('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', ['e2e4', 'e7e5', 'g1f3']).text).toBe(
      '1. e4 e5 2. Nf3',
    )
  })

  it('numbers a line that starts with Black', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    expect(formatPv(fen, ['c7c5', 'g1f3']).text).toBe('1... c5 2. Nf3')
  })

  it('handles promotions and stops at a move that does not fit', () => {
    const fen = '8/4P3/8/8/8/8/k7/4K3 w - - 0 1'
    expect(formatPv(fen, ['e7e8q', 'a2a1', 'zzzz']).sans).toEqual(['e8=Q', 'Ka1'])
  })

  it('respects the limit', () => {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    expect(formatPv(start, ['e2e4', 'e7e5', 'g1f3', 'b8c6'], 2).sans).toEqual(['e4', 'e5'])
  })
})
