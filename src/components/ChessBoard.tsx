import { useMemo } from "react";
import { Box, useTheme } from "@mui/material";
import { motion } from "framer-motion";
import {
  BoardOrientation,
  BoardSquare,
  boardSquares,
  isDarkSquare,
  pieceGlyph,
  pieceMapFromFen,
} from "../chess/board";

interface LastMoveHint {
  from: BoardSquare;
  to: BoardSquare;
}

interface ChessBoardProps {
  fen: string;
  orientation: BoardOrientation;
  selectedSquare: BoardSquare | null;
  highlightedSquares?: BoardSquare[];
  lastMove?: LastMoveHint | null;
  disabled?: boolean;
  onSquareClick?: (square: BoardSquare) => void;
}

const MotionButton = motion.button;
const MotionSpan = motion.span;

export function ChessBoard({
  fen,
  orientation,
  selectedSquare,
  highlightedSquares = [],
  lastMove,
  disabled = false,
  onSquareClick,
}: ChessBoardProps) {
  const theme = useTheme();
  const squares = useMemo(() => boardSquares(orientation), [orientation]);
  const pieces = useMemo(() => pieceMapFromFen(fen), [fen]);
  const highlights = useMemo(() => new Set(highlightedSquares), [highlightedSquares]);
  const lastMoveSquares = useMemo(() => {
    if (!lastMove) return new Set<BoardSquare>();
    return new Set<BoardSquare>([lastMove.from, lastMove.to]);
  }, [lastMove]);

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 640,
        aspectRatio: "1 / 1",
        borderRadius: 3,
        overflow: "hidden",
        border: "1px solid rgba(145,116,208,0.6)",
        boxShadow: "0 20px 40px rgba(51, 22, 91, 0.35)",
      }}
    >
      <Box
        sx={{
          width: "100%",
          height: "100%",
          display: "grid",
          gridTemplateColumns: "repeat(8, minmax(0, 1fr))",
        }}
      >
        {squares.map((square) => {
          const piece = pieces.get(square);
          const dark = isDarkSquare(square);
          const selected = selectedSquare === square;
          const last = lastMoveSquares.has(square);
          const hint = highlights.has(square);

          const lightSquare = "linear-gradient(145deg, #f4eaff 0%, #d8c4ff 100%)";
          const darkSquare = "linear-gradient(145deg, #7d56be 0%, #5a338f 100%)";

          const baseBackground = dark ? darkSquare : lightSquare;
          const overlay =
            selected || hint || last
              ? "radial-gradient(circle at center, rgba(255,255,255,0.56), rgba(255,255,255,0) 70%)"
              : "none";

          const showFileLabel =
            (orientation === "white" && square[1] === "1") ||
            (orientation === "black" && square[1] === "8");
          const showRankLabel =
            (orientation === "white" && square[0] === "a") ||
            (orientation === "black" && square[0] === "h");

          return (
            <MotionButton
              key={square}
              aria-label={`Square ${square}`}
              type="button"
              onClick={() => onSquareClick?.(square)}
              disabled={disabled}
              whileTap={disabled ? undefined : { scale: 0.98 }}
              style={{
                border: "none",
                margin: 0,
                padding: 0,
                cursor: disabled ? "default" : "pointer",
                position: "relative",
                display: "grid",
                placeItems: "center",
                backgroundImage: `${overlay}, ${baseBackground}`,
                backgroundColor: dark ? "#62399a" : "#ead7ff",
                transition: "background-image 180ms ease",
              }}
            >
              {showRankLabel ? (
                <Box
                  sx={{
                    position: "absolute",
                    top: 4,
                    left: 6,
                    color: dark ? "rgba(255,255,255,0.8)" : "rgba(72,43,114,0.8)",
                    fontSize: 11,
                    fontWeight: 700,
                    fontFamily: theme.typography.fontFamily,
                  }}
                >
                  {square[1]}
                </Box>
              ) : null}
              {showFileLabel ? (
                <Box
                  sx={{
                    position: "absolute",
                    bottom: 4,
                    right: 6,
                    color: dark ? "rgba(255,255,255,0.8)" : "rgba(72,43,114,0.8)",
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: "lowercase",
                    fontFamily: theme.typography.fontFamily,
                  }}
                >
                  {square[0]}
                </Box>
              ) : null}
              {piece ? (
                <MotionSpan
                  key={`${piece.square}-${piece.color}-${piece.role}`}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.2, ease: [0.25, 0.8, 0.25, 1] }}
                  style={{
                    fontSize: "clamp(1.7rem, 4vw, 3rem)",
                    lineHeight: 1,
                    userSelect: "none",
                    color: piece.color === "w" ? "#f8f2ff" : "#221038",
                    textShadow:
                      piece.color === "w"
                        ? "0 2px 0 rgba(38, 18, 66, 0.7)"
                        : "0 2px 0 rgba(255, 255, 255, 0.15)",
                    fontFamily: '"Segoe UI Symbol", "Noto Sans Symbols 2", serif',
                  }}
                >
                  {pieceGlyph(piece)}
                </MotionSpan>
              ) : null}
            </MotionButton>
          );
        })}
      </Box>
    </Box>
  );
}
