import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  buildSafeGameTimeline,
  classifyMove,
  computeEloDelta,
  computeMoveAccuracy,
  detectGamePhase,
  formatEvalScore,
  resolveGameStartFen,
  scoreToWinChance,
  summarizeGameAnalysis,
} from './analysis';
import { isBookPly, matchOpening, OPENINGS_DB, searchOpenings } from './openings';
import { getDailyPuzzle, PUZZLES, updateSpacedRepetition } from './puzzles';
import { ACADEMY_LESSONS } from './academy';
import { buildOfflineTutorReply, CHESS_DICTIONARY, ENDGAME_PRESETS, MASTER_GAMES } from './learningTools';
import { PIECE_THEMES, resolvePieceSet } from './pieceThemes';
import { computeLevelFromXp, evaluateNewAchievements } from './achievements';
import { getTimeControlCategory, resolveBoardColors } from './themes';
import { createDefaultSettings } from './storage';
import { PlayerProfile } from './types';

test('chess.js enforces castling, en passant, promotion, and checkmate', () => {
  // Castling
  const castleGame = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const kCastle = castleGame.move({ from: 'e1', to: 'g1' });
  assert.equal(kCastle.san, 'O-O');
  assert.equal(castleGame.get('f1')?.type, 'r');

  // En passant
  const epGame = new Chess('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2');
  const epMove = epGame.move({ from: 'e5', to: 'd6' });
  assert.equal(epMove.flags.includes('e'), true);
  assert.equal(epGame.get('d5'), undefined);

  // Promotion
  const promoGame = new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');
  const promoMove = promoGame.move({ from: 'a7', to: 'a8', promotion: 'q' });
  assert.equal(promoMove.promotion, 'q');
  assert.equal(promoGame.get('a8')?.type, 'q');

  // Fool's mate checkmate
  const mateGame = new Chess();
  mateGame.move('f3');
  mateGame.move('e5');
  mateGame.move('g4');
  mateGame.move('Qh4#');
  assert.equal(mateGame.isCheckmate(), true);
});

test('scoreToWinChance and formatEvalScore behave accurately', () => {
  assert.equal(Math.round(scoreToWinChance({ cp: 0 })), 50);
  assert.ok(scoreToWinChance({ cp: 300 }) > 70);
  assert.ok(scoreToWinChance({ cp: -300 }) < 30);
  assert.equal(scoreToWinChance({ cp: 0, mate: 2 }), 100);
  assert.equal(scoreToWinChance({ cp: 0, mate: -3 }), 0);

  assert.equal(formatEvalScore({ cp: 140 }), '+1.4');
  assert.equal(formatEvalScore({ cp: -85 }), '-0.8');
  assert.equal(formatEvalScore({ cp: 0 }), '0.0');
  assert.equal(formatEvalScore({ cp: 0, mate: 4 }), 'M4');
  assert.equal(formatEvalScore({ cp: 0, mate: -2 }), '-M2');
});

test('computeMoveAccuracy and classifyMove categorize moves logically', () => {
  assert.ok(computeMoveAccuracy(0) >= 99);
  assert.ok(computeMoveAccuracy(25) < 40);

  const bookRes = classifyMove({
    playedUci: 'e2e4',
    bestLine: { uciMove: 'e2e4', score: { cp: 30 }, pv: ['e2e4'], depth: 12 },
    secondLine: null,
    evalBefore: { cp: 20 },
    evalAfter: { cp: 30 },
    color: 'w',
    isBookMove: true,
    fenBefore: new Chess().fen(),
  });
  assert.equal(bookRes.classification, 'book');

  const blunderRes = classifyMove({
    playedUci: 'f2f3',
    bestLine: { uciMove: 'e2e4', score: { cp: 30 }, pv: ['e2e4'], depth: 12 },
    secondLine: { uciMove: 'd2d4', score: { cp: 25 }, pv: ['d2d4'], depth: 12 },
    evalBefore: { cp: 50 },
    evalAfter: { cp: -600 },
    color: 'w',
    isBookMove: false,
    fenBefore: new Chess().fen(),
  });
  assert.equal(blunderRes.classification, 'blunder');

  const greatRes = classifyMove({
    playedUci: 'd1d8',
    bestLine: { uciMove: 'd1d8', score: { cp: 0, mate: 1 }, pv: ['d1d8'], depth: 12 },
    secondLine: { uciMove: 'g1h1', score: { cp: 10 }, pv: ['g1h1'], depth: 12 },
    evalBefore: { cp: 0, mate: 1 },
    evalAfter: { cp: 0, mate: 1 },
    color: 'w',
    isBookMove: false,
    fenBefore: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
  });
  assert.equal(greatRes.classification, 'great');

  // Opening/Middlegame/Endgame phase detection
  assert.equal(detectGamePhase(new Chess().fen(), 4), 'opening');
  assert.equal(detectGamePhase('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 35), 'endgame');
});

test('summarizeGameAnalysis aggregates White and Black metrics', () => {
  const summary = summarizeGameAnalysis(
    'g-test',
    [
      {
        ply: 1,
        moveNumber: 1,
        color: 'w',
        san: 'e4',
        uci: 'e2e4',
        from: 'e2',
        to: 'e4',
        fenBefore: new Chess().fen(),
        fenAfter: new Chess().fen(),
        evalBefore: { cp: 20 },
        evalAfter: { cp: 30 },
        winChanceBefore: 52,
        winChanceAfter: 53,
        winChanceLoss: 0,
        accuracy: 98,
        classification: 'book',
        bestMoveUci: 'e2e4',
        bestMoveSan: 'e4',
        bestLine: ['e2e4'],
        phase: 'opening',
        explanationEn: 'Book',
        explanationAr: 'نظرية',
      },
    ],
    12,
    { name: 'Italian Game', eco: 'C50' }
  );
  assert.equal(summary.whiteAccuracy, 98);
  assert.equal(summary.whiteCounts.book, 1);
  assert.equal(summary.whitePhases.opening, 98);
  assert.equal(summary.eco, 'C50');
});

test('computeEloDelta moves rating in the correct direction', () => {
  assert.ok(computeEloDelta(1200, 1200, 1) > 0);
  assert.ok(computeEloDelta(1200, 1200, 0) < 0);
  assert.equal(computeEloDelta(1200, 1200, 0.5), 0);
  assert.ok(computeEloDelta(1000, 1600, 1) > computeEloDelta(1600, 1000, 1));
});

test('opening explorer matches known theory accurately', () => {
  const matched = matchOpening(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6']);
  assert.equal(matched?.eco, 'C53');
  assert.equal(isBookPly(['e4', 'e5', 'Nf3'], 3), true);
  assert.equal(isBookPly(['h4', 'a5', 'Rh3'], 3), false);
});

test('achievements and XP level curve work properly', () => {
  const lvl = computeLevelFromXp(350);
  assert.equal(lvl.level, 2);
  const profile: PlayerProfile = {
    id: 'u1',
    name: 'Test',
    elo: 1450,
    peakElo: 1450,
    bulletElo: 1200,
    blitzElo: 1300,
    rapidElo: 1450,
    classicalElo: 1200,
    wins: 5,
    losses: 1,
    draws: 0,
    xp: 0,
    level: 1,
    streak: 3,
    lastActiveDate: '2026-12-22',
    puzzlesSolved: 3,
    checkmatesSolved: 2,
    brilliantMoves: 1,
    gamesAnalyzed: 1,
    ratingHistory: [],
    unlockedAchievements: [],
    dailyChallenges: { date: '2026-12-22', playGameDone: true, solvePuzzleDone: true, analyzeGameDone: true },
  };
  const res = evaluateNewAchievements(profile);
  assert.ok(res.unlocked.includes('first-win'));
  assert.ok(res.unlocked.includes('five-wins'));
  assert.ok(res.unlocked.includes('brilliant-mind'));
  assert.ok(res.unlocked.includes('elo-1400'));
  assert.ok(res.xpGained > 500);
});

test('every puzzle FEN is legal and every solution move is legal in chess.js', () => {
  for (const p of PUZZLES) {
    const chess = new Chess(p.fen);
    assert.ok(p.solutionUci.length >= 1, `Puzzle ${p.id} has empty solution`);
    for (const uci of p.solutionUci) {
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci[4] as 'q' | 'r' | 'b' | 'n' | undefined;
      const move = chess.move({ from, to, promotion });
      assert.ok(move, `Puzzle ${p.id} (${p.title}) has illegal move ${uci} in FEN ${chess.fen()}`);
    }
  }
});

test('free customization defaults, board highlight presets, and time-control categories work', () => {
  const defaults = createDefaultSettings();
  assert.equal(defaults.backgroundTheme, 'forest');
  assert.equal(defaults.soundPack, 'wood');
  assert.equal(defaults.legalMoveStyle, 'dots');
  assert.equal(defaults.highlightStyle, 'classic');

  const midnight = resolveBoardColors('midnight', '#fff', '#000', 'amber');
  assert.equal(midnight.id, 'midnight');
  assert.equal(midnight.lastMoveDark, '#c78c3a');

  const rose = resolveBoardColors('rose', '#fff', '#000', 'emerald');
  assert.equal(rose.id, 'rose');
  assert.equal(rose.selectedDark, '#2ea577');

  assert.equal(getTimeControlCategory('bullet-1-0'), 'bullet');
  assert.equal(getTimeControlCategory('blitz-3-2'), 'blitz');
  assert.equal(getTimeControlCategory('rapid-10-0'), 'rapid');
  assert.equal(getTimeControlCategory('classical-30-0'), 'classical');
  assert.equal(getTimeControlCategory('unlimited'), 'unlimited');
});

test('all 36 openings, traps, and famous games are legal in chess.js', () => {
  assert.ok(OPENINGS_DB.length >= 30);
  for (const op of OPENINGS_DB) {
    const c = new Chess();
    for (const san of op.moves) {
      assert.ok(c.move(san), `Opening ${op.eco} ${op.name} illegal move: ${san}`);
    }
    if (op.trap) {
      const ct = new Chess();
      for (const san of op.trap.moves) {
        assert.ok(ct.move(san), `Trap in ${op.eco} illegal move: ${san}`);
      }
    }
    if (op.famousGame) {
      const cf = new Chess();
      for (const san of op.famousGame.moves) {
        assert.ok(cf.move(san), `Famous game in ${op.eco} illegal move: ${san}`);
      }
    }
  }
  assert.ok(searchOpenings('Sicilian', 'semi-open').length >= 4);
  assert.ok(searchOpenings('B90').some((o) => o.eco === 'B90'));
});

test('all 12 academy lessons, master games, endgame presets, and dictionary are valid', () => {
  assert.equal(ACADEMY_LESSONS.length, 12);
  for (const les of ACADEMY_LESSONS) {
    const cd = new Chess(les.demoFen);
    for (const san of les.demoMovesSan) {
      assert.ok(cd.move(san), `Lesson ${les.id} illegal demo move: ${san}`);
    }
    const ce = new Chess(les.exerciseFen);
    for (const uci of les.exerciseSolutionUci) {
      const mv = ce.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
      });
      assert.ok(mv, `Lesson ${les.id} illegal exercise move: ${uci}`);
    }
  }
  for (const mg of MASTER_GAMES) {
    const c = new Chess();
    for (const san of mg.movesSan) {
      assert.ok(c.move(san), `Master game ${mg.id} illegal move: ${san}`);
    }
  }
  for (const eg of ENDGAME_PRESETS) {
    assert.ok(new Chess(eg.fen).fen().length > 10);
  }
  assert.ok(CHESS_DICTIONARY.length >= 20);
});

test('independent white/black piece skins, SM-2 spaced repetition, and offline tutor work', () => {
  assert.ok(PIECE_THEMES.length >= 11);
  assert.equal(PIECE_THEMES.filter((p) => p.group === 'artistic').length, 7);
  assert.equal(resolvePieceSet('w', { pieceSet: 'staunton', whitePieceSet: 'dragon', blackPieceSet: 'egyptian' }), 'dragon');
  assert.equal(resolvePieceSet('b', { pieceSet: 'staunton', whitePieceSet: 'dragon', blackPieceSet: 'egyptian' }), 'egyptian');

  const fail = updateSpacedRepetition(undefined, 'p-daily-1', false, 1000);
  assert.equal(fail.reps, 0);
  const pass1 = updateSpacedRepetition(fail, 'p-daily-1', true, 2000);
  assert.equal(pass1.reps, 1);
  assert.equal(pass1.intervalDays, 1);
  const pass2 = updateSpacedRepetition(pass1, 'p-daily-1', true, 3000);
  assert.equal(pass2.intervalDays, 3);

  assert.ok(getDailyPuzzle('2026-12-22').id.length > 0);
  const dummyProfile = {
    id: 't',
    name: 'T',
    elo: 1000,
    peakElo: 1000,
    bulletElo: 1000,
    blitzElo: 1000,
    rapidElo: 1000,
    classicalElo: 1000,
    wins: 0,
    losses: 0,
    draws: 0,
    xp: 0,
    level: 1,
    streak: 1,
    lastActiveDate: '2026-12-22',
    puzzlesSolved: 2,
    checkmatesSolved: 1,
    brilliantMoves: 0,
    gamesAnalyzed: 0,
    ratingHistory: [],
    unlockedAchievements: [],
    dailyChallenges: { date: '2026-12-22', playGameDone: false, solvePuzzleDone: false, analyzeGameDone: false },
  } as PlayerProfile;
  assert.ok(buildOfflineTutorReply('best opening?', 'en', dummyProfile, 2, 1).includes('C50'));
});

test('buildSafeGameTimeline safely replays custom FENs, PGN headers, and invalid moves like Bd6', () => {
  const customFen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';
  const startFromPgn = resolveGameStartFen({ pgn: `[FEN "${customFen}"]\n\n2... Nc6 3. Bb5` });
  assert.equal(startFromPgn, customFen);

  const customTimeline = buildSafeGameTimeline({
    pgn: `[FEN "${customFen}"]\n\n2... Nc6 3. Bb5`,
    movesSan: ['Nc6', 'Bb5'],
    movesUci: ['b8c6', 'f1b5'],
  });
  assert.equal(customTimeline.length, 3);
  assert.equal(customTimeline[2].san, 'Bb5');

  // Must not throw on an invalid move like 'Bd6' from the default starting position
  const corrupted = buildSafeGameTimeline({
    pgn: '',
    movesSan: ['e4', 'Bd6', 'Nf3'],
    movesUci: ['e2e4', '', 'g1f3'],
  });
  assert.equal(corrupted.length, 2);
  assert.equal(corrupted[1].san, 'e4');
});
