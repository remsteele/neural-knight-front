import { CSSProperties, ComponentType, useMemo } from "react";
import * as ChessboardLibrary from "react-chessboard";
import type { ChessboardOptions } from "react-chessboard";
import { Box, Typography } from "@mui/material";
import { BoardOrientation, BoardSquare, PieceColor } from "../chess/board";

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
  checkedSquare?: BoardSquare | null;
  disabled?: boolean;
  draggablePieceColor?: PieceColor | null;
  onSquareClick?: (square: BoardSquare) => void;
  onPieceDrop?: (from: BoardSquare, to: BoardSquare) => boolean | void;
}

function dotSquareStyle(): CSSProperties {
  return {
    background:
      "radial-gradient(circle, rgba(58, 39, 95, 0.32) 20%, rgba(58, 39, 95, 0) 22%)",
  };
}

export function ChessBoard({
  fen,
  orientation,
  selectedSquare,
  highlightedSquares = [],
  lastMove,
  checkedSquare = null,
  disabled = false,
  draggablePieceColor,
  onSquareClick,
  onPieceDrop,
}: ChessBoardProps) {
  const ChessboardComponent = useMemo(() => {
    const record = ChessboardLibrary as Record<string, unknown>;
    const candidate = (record.Chessboard ?? record.default) as unknown;
    if (typeof candidate === "function" || (typeof candidate === "object" && candidate !== null)) {
      return candidate as ComponentType<{ options?: ChessboardOptions }>;
    }
    return null;
  }, []);

  const squareStyles = useMemo(() => {
    const styles: Record<string, CSSProperties> = {};

    for (const square of highlightedSquares) {
      styles[square] = {
        ...dotSquareStyle(),
      };
    }

    if (selectedSquare) {
      styles[selectedSquare] = {
        ...(styles[selectedSquare] ?? {}),
        boxShadow: "inset 0 0 0 3px rgba(53, 34, 91, 0.88)",
      };
    }

    if (lastMove?.from) {
      styles[lastMove.from] = {
        ...(styles[lastMove.from] ?? {}),
        boxShadow: "inset 0 0 0 3px rgba(255, 230, 151, 0.88)",
      };
    }

    if (lastMove?.to) {
      styles[lastMove.to] = {
        ...(styles[lastMove.to] ?? {}),
        boxShadow: "inset 0 0 0 3px rgba(255, 230, 151, 0.88)",
      };
    }

    if (checkedSquare) {
      styles[checkedSquare] = {
        ...(styles[checkedSquare] ?? {}),
        boxShadow: "inset 0 0 0 3px rgba(242, 79, 79, 0.95)",
        backgroundColor: "rgba(242, 79, 79, 0.35)",
      };
    }

    return styles;
  }, [checkedSquare, highlightedSquares, lastMove?.from, lastMove?.to, selectedSquare]);

  if (!ChessboardComponent) {
    return (
      <Box
        sx={{
          width: "100%",
          height: "100%",
          display: "grid",
          placeItems: "center",
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Typography variant="body2" color="error">
          Board failed to load.
        </Typography>
      </Box>
    );
  }

  const options: ChessboardOptions = {
    id: "live-game-board",
    position: fen,
    boardOrientation: orientation,
    boardStyle: {
      width: "100%",
      height: "100%",
      borderRadius: 0,
      boxShadow: "0 16px 32px rgba(37, 19, 74, 0.28)",
    },
    lightSquareStyle: {
      backgroundColor: "#f5f1ff",
    },
    darkSquareStyle: {
      backgroundColor: "#8a63c8",
    },
    squareStyles,
    dropSquareStyle: {
      boxShadow: "inset 0 0 0 4px rgba(184, 246, 196, 0.95)",
      backgroundColor: "rgba(184, 246, 196, 0.3)",
    },
    draggingPieceStyle: {
      filter: "drop-shadow(0 12px 16px rgba(18, 8, 36, 0.6))",
    },
    animationDurationInMs: 190,
    showAnimations: true,
    showNotation: true,
    allowDragging: !disabled,
    canDragPiece: ({ piece }) => {
      if (disabled) return false;
      if (!draggablePieceColor) return true;
      const pieceType = piece?.pieceType?.toLowerCase() ?? "";
      if (!pieceType) return false;
      return draggablePieceColor === "w"
        ? pieceType.startsWith("w")
        : pieceType.startsWith("b");
    },
    onSquareClick: ({ square }) => {
      if (!square) return;
      onSquareClick?.(square as BoardSquare);
    },
    onPieceDrop: ({ sourceSquare, targetSquare }) => {
      if (!targetSquare) return false;
      const result = onPieceDrop?.(sourceSquare as BoardSquare, targetSquare as BoardSquare);
      return result ?? true;
    },
  };

  return (
    <ChessboardComponent options={options} />
  );
}
