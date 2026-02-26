export const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const FALLBACK_START_FEN = START_FEN;

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

type FileLetter = (typeof FILES)[number];
type RankNumber = (typeof RANKS)[number];

export type PieceColor = "w" | "b";
export type PieceRole = "p" | "n" | "b" | "r" | "q" | "k";
export type BoardSquare = `${FileLetter}${RankNumber}`;
export type BoardOrientation = "white" | "black";

export interface PositionedPiece {
  color: PieceColor;
  role: PieceRole;
  square: BoardSquare;
}

export interface ParsedUciMove {
  from: BoardSquare;
  to: BoardSquare;
  promotion?: "q" | "r" | "b" | "n";
}

const PIECE_GLYPHS: Record<`${PieceColor}${PieceRole}`, string> = {
  wp: "♙",
  wn: "♘",
  wb: "♗",
  wr: "♖",
  wq: "♕",
  wk: "♔",
  bp: "♟",
  bn: "♞",
  bb: "♝",
  br: "♜",
  bq: "♛",
  bk: "♚",
};

const ROLES = new Set(["p", "n", "b", "r", "q", "k"]);
const SQUARE_REGEX = /^[a-h][1-8]$/;
const UCI_REGEX = /^([a-h][1-8])([a-h][1-8])([nbrq])?$/i;

function safeFen(fen: string | null | undefined) {
  const trimmed = typeof fen === "string" ? fen.trim() : "";
  return trimmed.length > 0 ? trimmed : FALLBACK_START_FEN;
}

export function boardSquares(orientation: BoardOrientation): BoardSquare[] {
  const files = orientation === "white" ? [...FILES] : [...FILES].reverse();
  const ranks = orientation === "white" ? [...RANKS].reverse() : [...RANKS];

  const squares: BoardSquare[] = [];
  for (const rank of ranks) {
    for (const file of files) {
      squares.push(`${file}${rank}` as BoardSquare);
    }
  }
  return squares;
}

export function isBoardSquare(value: unknown): value is BoardSquare {
  return typeof value === "string" && SQUARE_REGEX.test(value);
}

export function parseSquare(value: unknown): BoardSquare | null {
  if (!isBoardSquare(value)) return null;
  return value;
}

export function isDarkSquare(square: BoardSquare) {
  const fileIndex = FILES.indexOf(square[0] as FileLetter);
  const rank = Number(square[1]);
  return (fileIndex + rank) % 2 === 1;
}

export function fenActiveColor(fen: string | null | undefined): PieceColor {
  const parts = safeFen(fen).split(/\s+/);
  return parts[1] === "b" ? "b" : "w";
}

export function pieceGlyph(piece: Pick<PositionedPiece, "color" | "role">) {
  return PIECE_GLYPHS[`${piece.color}${piece.role}`];
}

export function piecesFromFen(fen: string | null | undefined): PositionedPiece[] {
  const text = safeFen(fen);
  const boardPart = text.split(/\s+/)[0];
  const rows = boardPart.split("/");

  if (rows.length !== 8) {
    return piecesFromFen(FALLBACK_START_FEN);
  }

  const pieces: PositionedPiece[] = [];

  for (let rankIndex = 0; rankIndex < rows.length; rankIndex += 1) {
    const row = rows[rankIndex];
    let fileIndex = 0;

    for (const token of row) {
      if (/\d/.test(token)) {
        fileIndex += Number(token);
        continue;
      }

      const role = token.toLowerCase();
      if (!ROLES.has(role) || fileIndex > 7) {
        fileIndex += 1;
        continue;
      }

      const color: PieceColor = token === role ? "b" : "w";
      const file = FILES[fileIndex];
      const rank = String(8 - rankIndex) as RankNumber;
      pieces.push({
        color,
        role: role as PieceRole,
        square: `${file}${rank}` as BoardSquare,
      });
      fileIndex += 1;
    }
  }

  return pieces;
}

export function pieceMapFromFen(fen: string | null | undefined) {
  const map = new Map<BoardSquare, PositionedPiece>();
  for (const piece of piecesFromFen(fen)) {
    map.set(piece.square, piece);
  }
  return map;
}

export function parseUciMove(move: unknown): ParsedUciMove | null {
  if (typeof move !== "string") return null;
  const match = move.trim().toLowerCase().match(UCI_REGEX);
  if (!match) return null;

  return {
    from: match[1] as BoardSquare,
    to: match[2] as BoardSquare,
    promotion: match[3] as "q" | "r" | "b" | "n" | undefined,
  };
}

export function oppositeColor(color: PieceColor): PieceColor {
  return color === "w" ? "b" : "w";
}
