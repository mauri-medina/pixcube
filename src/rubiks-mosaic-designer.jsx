import { useState, useRef, useCallback } from "react";
import { useSearchParams } from "react-router";

function decodeGrid(d) {
  if (!d || d.length !== TOTAL) return null;
  const parsed = Array.from(d).map(Number);
  if (parsed.some((v) => isNaN(v) || v < 0 || v >= 6)) return null;
  return parsed;
}

// Official-ish Rubik's sticker colors
const COLORS = [
  { name: "White", hex: "#F5F5F5" },
  { name: "Yellow", hex: "#FFD500" },
  { name: "Red", hex: "#C41E3A" },
  { name: "Orange", hex: "#FF5800" },
  { name: "Blue", hex: "#0051BA" },
  { name: "Green", hex: "#009E60" },
];

const SIZE = 30; // 30x30 stickers = 10x10 cubes
const TOTAL = SIZE * SIZE;

export default function RubiksMosaicDesigner() {
  const [searchParams] = useSearchParams();
  const [grid, setGrid] = useState(() => decodeGrid(searchParams.get("d")) ?? new Array(TOTAL).fill(0));
  const [selected, setSelected] = useState(2); // start with red
  const [cellPx, setCellPx] = useState(12);
  const [history, setHistory] = useState([]);
  const [copied, setCopied] = useState(false);
  const painting = useRef(false);
  const strokeSnapshot = useRef(null);
  const gridRef = useRef(null);

  const paintCell = useCallback(
    (index) => {
      setGrid((g) => {
        if (g[index] === selected) return g;
        const next = g.slice();
        next[index] = selected;
        return next;
      });
    },
    [selected]
  );

  const cellFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    if (el && el.dataset && el.dataset.idx !== undefined) {
      return parseInt(el.dataset.idx, 10);
    }
    return null;
  };

  const startStroke = (e) => {
    e.preventDefault();
    painting.current = true;
    strokeSnapshot.current = null;
    setGrid((g) => {
      strokeSnapshot.current = g;
      return g;
    });
    const idx = cellFromPoint(e.clientX, e.clientY);
    if (idx !== null) paintCell(idx);
  };

  const moveStroke = (e) => {
    if (!painting.current) return;
    e.preventDefault();
    const idx = cellFromPoint(e.clientX, e.clientY);
    if (idx !== null) paintCell(idx);
  };

  const endStroke = () => {
    if (!painting.current) return;
    painting.current = false;
    const snap = strokeSnapshot.current;
    if (snap) {
      setHistory((h) => [...h.slice(-49), snap]);
      strokeSnapshot.current = null;
    }
  };

  const undo = () => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setGrid(prev);
      return h.slice(0, -1);
    });
  };

  const clearAll = () => {
    setHistory((h) => [...h.slice(-49), grid]);
    setGrid(new Array(TOTAL).fill(0));
  };

  const shareLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("d", grid.join(""));
    navigator.clipboard.writeText(url.toString()).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const exportPNG = () => {
    const scale = 24;
    const cubeGap = 6;
    const stickerGap = 3;
    const pad = 12;
    const cubeSpan = 3 * scale + 2 * stickerGap;
    const dim = pad * 2 + 10 * cubeSpan + 9 * cubeGap;
    const canvas = document.createElement("canvas");
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#111111";
    ctx.fillRect(0, 0, dim, dim);
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cubeR = Math.floor(r / 3), inR = r % 3;
        const cubeC = Math.floor(c / 3), inC = c % 3;
        const x = pad + cubeC * (cubeSpan + cubeGap) + inC * (scale + stickerGap);
        const y = pad + cubeR * (cubeSpan + cubeGap) + inR * (scale + stickerGap);
        ctx.fillStyle = COLORS[grid[r * SIZE + c]].hex;
        const rad = 4;
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + scale, y, x + scale, y + scale, rad);
        ctx.arcTo(x + scale, y + scale, x, y + scale, rad);
        ctx.arcTo(x, y + scale, x, y, rad);
        ctx.arcTo(x, y, x + scale, y, rad);
        ctx.fill();
      }
    }
    const link = document.createElement("a");
    link.download = "rubiks-mosaic.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  // Color usage counts
  const counts = COLORS.map((_, i) => grid.filter((v) => v === i).length);

  // Build 10x10 cubes, each 3x3 stickers
  const cubes = [];
  for (let cubeR = 0; cubeR < 10; cubeR++) {
    for (let cubeC = 0; cubeC < 10; cubeC++) {
      const stickers = [];
      for (let inR = 0; inR < 3; inR++) {
        for (let inC = 0; inC < 3; inC++) {
          const r = cubeR * 3 + inR;
          const c = cubeC * 3 + inC;
          const idx = r * SIZE + c;
          stickers.push(
            <div
              key={idx}
              data-idx={idx}
              style={{
                width: cellPx,
                height: cellPx,
                backgroundColor: COLORS[grid[idx]].hex,
                borderRadius: Math.max(1, cellPx * 0.15),
              }}
            />
          );
        }
      }
      cubes.push(
        <div
          key={`cube-${cubeR}-${cubeC}`}
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(3, ${cellPx}px)`,
            gap: 1,
            padding: 1,
            backgroundColor: "#111",
          }}
        >
          {stickers}
        </div>
      );
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#1a1a1a",
        color: "#eee",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "16px 8px 32px",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      <h1 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 4px", letterSpacing: 1 }}>
        Rubik's Mosaic Designer
      </h1>
      <p style={{ fontSize: 12, color: "#999", margin: "0 0 14px" }}>
        10×10 cubes · 30×30 stickers · tap or drag to paint
      </p>

      {/* Palette */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap", justifyContent: "center" }}>
        {COLORS.map((color, i) => (
          <button
            key={color.name}
            onClick={() => setSelected(i)}
            aria-label={color.name}
            style={{
              width: 40,
              height: 40,
              backgroundColor: color.hex,
              border: selected === i ? "3px solid #fff" : "3px solid #444",
              borderRadius: 8,
              cursor: "pointer",
              boxShadow: selected === i ? "0 0 8px rgba(255,255,255,0.5)" : "none",
              position: "relative",
              padding: 0,
            }}
          >
            <span
              style={{
                position: "absolute",
                bottom: -18,
                left: "50%",
                transform: "translateX(-50%)",
                fontSize: 9,
                color: selected === i ? "#fff" : "#888",
                whiteSpace: "nowrap",
              }}
            >
              {counts[i]}
            </span>
          </button>
        ))}
      </div>

      {/* Controls */}
      <div style={{ display: "flex", gap: 8, margin: "14px 0", flexWrap: "wrap", justifyContent: "center" }}>
        <button onClick={undo} disabled={history.length === 0} style={btnStyle(history.length === 0)}>
          ↩ Undo
        </button>
        <button onClick={clearAll} style={btnStyle(false)}>
          ✕ Clear all
        </button>
        <button onClick={exportPNG} style={btnStyle(false)}>
          ⬇ Save PNG
        </button>
        <button onClick={shareLink} style={btnStyle(false)}>
          {copied ? "✓ Copied!" : "🔗 Share Link"}
        </button>
        <button onClick={() => setCellPx((s) => Math.max(8, s - 2))} style={btnStyle(cellPx <= 8)}>
          −
        </button>
        <button onClick={() => setCellPx((s) => Math.min(28, s + 2))} style={btnStyle(cellPx >= 28)}>
          +
        </button>
      </div>

      {/* Grid */}
      <div style={{ maxWidth: "100%", overflow: "auto", padding: 4 }}>
        <div
          ref={gridRef}
          onPointerDown={startStroke}
          onPointerMove={moveStroke}
          onPointerUp={endStroke}
          onPointerLeave={endStroke}
          onPointerCancel={endStroke}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(10, auto)",
            gap: 3,
            backgroundColor: "#111",
            padding: 6,
            borderRadius: 8,
            touchAction: "none",
            cursor: "crosshair",
            width: "fit-content",
          }}
        >
          {cubes}
        </div>
      </div>
    </div>
  );
}

function btnStyle(disabled) {
  return {
    padding: "8px 14px",
    fontSize: 13,
    fontWeight: 600,
    backgroundColor: disabled ? "#2a2a2a" : "#333",
    color: disabled ? "#666" : "#eee",
    border: "1px solid #555",
    borderRadius: 8,
    cursor: disabled ? "default" : "pointer",
  };
}
