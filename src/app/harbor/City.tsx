import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { type Building, money } from "./model";

type Point = [number, number];
type Hit = { path: Path2D; b: Building };
const palettes = {
  Dry: ["#96d7f4", "#4875a3", "#274569", "#d5f3ff"],
  Protected: ["#6dffdc", "#1eac94", "#11776f", "#abffdf"],
  Flooded: ["#ffce80", "#d58a48", "#8b4933", "#fff5b6"],
  Severe: ["#ff8085", "#e64962", "#96263f", "#ffe4b0"],
};
const initialAngle = 0.57;
function draw(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  angle: number,
  zoom: number,
  rows: Building[],
  selected: string,
  level: number,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const scale = Math.min(w / 24, h / 13) * zoom;
  const active = rows.find((b) => b.id === selected);
  const project = (worldX: number, worldY: number, height = 0): Point => {
    const x = worldX - (active?.x ?? 0),
      y = worldY - (active?.y ?? 0),
      z = height - (active?.height ?? 0);
    return [
      w / 2 + (x * c - y * s) * scale,
      h * 0.54 + ((x * s + y * c) * 0.51 - z * 0.86) * scale,
    ];
  };
  const hits: Hit[] = [];
  function shape(points: Point[], fill: string, stroke?: string, width = 1) {
    const path = new Path2D();
    points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    ctx.fillStyle = fill;
    ctx.fill(path);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
    return path;
  }
  function rect(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    color: string,
    line?: string,
    width?: number,
  ) {
    return shape(
      [
        project(x, y, z),
        project(x + a, y, z),
        project(x + a, y + b, z),
        project(x, y + b, z),
      ],
      color,
      line,
      width,
    );
  }
  const sea = ctx.createRadialGradient(
    w * 0.5,
    h * 0.54,
    0,
    w * 0.5,
    h * 0.54,
    w * 0.62,
  );
  sea.addColorStop(0, "#155074");
  sea.addColorStop(0.68, "#0a2846");
  sea.addColorStop(1, "#061328");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);
  for (let i = -24; i <= 24; i++) {
    rect(-24, i, 0, 48, 0.012, "#8bceff1c");
    rect(i, -24, 0, 0.012, 48, "#8bceff1c");
  }
  for (let i = 1; i < 480; i++) {
    ctx.fillStyle = i % 3 ? "#80caff24" : "#66deff52";
    ctx.fillRect((i * 197.73) % w, (i * i * 15.31) % h, (i % 10) + 2, 1);
  }
  // Four elevated blocks, connected by two pairs of bridges.
  for (const t of [-4, 4]) {
    rect(-1, t - 0.24, 0, 2, 0.48, "#53738e", "#80adcc");
    rect(-1, t, 0, 2, 0.026, "#f3dea8");
    rect(t - 0.24, -1, 0, 0.48, 2, "#53738e", "#80adcc");
    rect(t, -1, 0, 0.026, 2, "#f3dea8");
  }
  for (let d = 0; d < 4; d++) {
    const x = d % 2 ? 1 : -9,
      y = d < 2 ? -7 : 1;
    const defended = rows[d * 48].defended;
    rect(x, y, -0.2, 8, 6, "#06152a", "#112039", 5);
    rect(
      x,
      y,
      0,
      8,
      6,
      "#1c3550",
      defended ? "#47ffce" : "#86b5d3",
      defended ? 4 : 1,
    );
    for (let i = 1; i < 8; i++) rect(x + i, y, 0, 0.017, 6, "#7090a8");
    for (let i = 1; i < 6; i++) rect(x, y + i, 0, 8, 0.017, "#7090a8");
  }
  for (const b of rows) {
    const { x, y } = b;
    rect(x - 0.44, y - 0.44, 0, 0.88, 0.88, "#304e67", "#45647d", 0.6);
    if (b.depth > 0)
      rect(
        x - 0.5,
        y - 0.5,
        0,
        1,
        1,
        "rgba(0,175,255," + Math.min(0.8, 0.19 + b.depth * 0.19) + ")",
      );
  }
  // Render the two camera-facing facades and roof in depth order.
  for (const b of [...rows].sort((a, b) => (a.x - b.x) * s + (a.y - b.y) * c)) {
    const { x, y, height: z } = b;
    const [roof, left, right, light] = palettes[b.status];
    const a = b.use === "Retail" ? 0.39 : 0.31;
    const dx = Math.sign(s || 1) * a,
      dy = Math.sign(c || 1) * a;
    const selectedHere = b.id === selected;
    const edge = selectedHere ? "#fff" : undefined;
    function facade(
      ax: number,
      ay: number,
      bx: number,
      by: number,
      color: string,
    ) {
      const pt = (t: number, k: number) =>
        project(ax + t * (bx - ax), ay + t * (by - ay), k);
      const path = shape(
        [pt(0, 0), pt(1, 0), pt(1, z), pt(0, z)],
        color,
        edge,
        2,
      );
      hits.push({ path, b });
      if (scale > 12) {
        for (let j = 0.16; j < z - 0.068; j += 0.19) {
          shape(
            [
              pt(0.08, j),
              pt(0.92, j),
              pt(0.92, j + 0.065),
              pt(0.08, j + 0.065),
            ],
            "#091e395e",
          );
          for (let k = 0; k < 4; k++)
            if (Math.sin(j * 73 + k * 27 + x * 55 + y * 4) > 0.12) {
              const t = 0.1 + k * 0.21;
              shape(
                [
                  pt(t, j),
                  pt(t + 0.12, j),
                  pt(t + 0.12, j + 0.06),
                  pt(t, j + 0.06),
                ],
                light,
              );
            }
        }
      }
      const flood = Math.min(z * 0.75, b.depth * 0.12);
      if (flood)
        shape([pt(0, 0), pt(1, 0), pt(1, flood), pt(0, flood)], "#36cbffab");
    }
    facade(x - dx, y + dy, x + dx, y + dy, left);
    facade(x + dx, y - dy, x + dx, y + dy, right);
    hits.push({
      path: rect(
        x - a,
        y - a,
        z,
        a * 2,
        a * 2,
        roof,
        edge || light,
        selectedHere ? 2 : 0.6,
      ),
      b,
    });
    rect(x - 0.16, y - 0.14, z + 0.015, 0.29, 0.24, left);
    rect(x - 0.16, y - 0.14, z + 0.08, 0.29, 0.24, roof, light, 0.5);
    if (z > 2.8) {
      const [u, v] = project(x, y, z);
      ctx.fillStyle = "#c9eafc";
      ctx.fillRect(u, v - scale * 0.45, 1, scale * 0.45);
      ctx.fillStyle = "#ff727e";
      ctx.fillRect(u - 1, v - scale * 0.45, 3, 3);
    }
  }

  if (active) {
    const [u, v] = project(active.x, active.y, active.height);
    ctx.beginPath();
    ctx.arc(u, v, scale * 0.52, 0, Math.PI * 2);
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.font = "600 12px system-ui";
  ctx.textAlign = "center";
  function label(x: number, y: number, text: string) {
    const width = ctx.measureText(text).width + 20;
    ctx.fillStyle = "#061325e8";
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - 12, width, 24, 6);
    ctx.fill();
    ctx.fillStyle = "#f0f9ff";
    ctx.fillText(text, x, y + 4);
  }
  if (active) {
    label(
      w / 2,
      h * 0.54 - scale * 0.6 - 22,
      active.id + "  /  " + active.status + "  /  " + money(active.loss),
    );
  } else if (w >= 570) {
    for (let d = 0; d < 4; d++) {
      const [x, y] = project(d % 2 ? 5 : -5, d < 2 ? -4 : 4);
      label(x, y, rows[d * 48].district);
    }
  }
  ctx.textAlign = "left";
  if (w < 470) return hits;
  // Gauge at the waterline.
  ctx.fillStyle = "#98bad1";
  ctx.font = "11px monospace";
  ctx.fillText("SURGE  " + level.toFixed(1) + " m", 16, h - 17);
  return hits;
}

export function City({
  rows,
  selected,
  choose,
  level,
}: {
  rows: Building[];
  selected: string;
  choose: (id: string) => void;
  level: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hits = useRef<Hit[]>([]);
  const drag = useRef<{ x: number; angle: number } | null>(null);
  const [angle, rotate] = useState(initialAngle);
  const [zoom, scale] = useState(1);
  const [hover, show] = useState<{ x: number; y: number; id: string }>();
  const hovered = rows.find((b) => b.id === hover?.id);
  useEffect(() => {
    const el = canvas.current!;
    const paint = () => {
      const w = el.clientWidth,
        h = el.clientHeight,
        dpr = Math.min(window.devicePixelRatio, 2);
      if (!w || !h) return;
      el.width = w * dpr;
      el.height = h * dpr;
      const ctx = el.getContext("2d")!;
      ctx.scale(dpr, dpr);
      hits.current = draw(
        ctx,
        w,
        h,
        angle,
        zoom,
        rows,
        selected,
        level,
      ).reverse();
    };
    const observer = new ResizeObserver(paint);
    observer.observe(el);
    paint();
    return () => observer.disconnect();
  }, [angle, zoom, rows, selected, level]);
  function pick(e: React.PointerEvent<HTMLCanvasElement>) {
    const el = e.currentTarget,
      ctx = el.getContext("2d")!;
    const { left, top } = el.getBoundingClientRect();
    const x = e.clientX - left,
      y = e.clientY - top;
    const id = hits.current.find((hit) =>
      ctx.isPointInPath(
        hit.path,
        (x * el.width) / el.clientWidth,
        (y * el.height) / el.clientHeight,
      ),
    )?.b.id;
    return id
      ? {
          id,
          x: Math.min(el.clientWidth - 174, x + 12),
          y: Math.max(12, y - 72),
        }
      : undefined;
  }
  return (
    <div className="relative min-w-0">
      <canvas
        className="block w-full h-[330px] sm:h-[480px] lg:h-[530px] touch-none cursor-grab active:cursor-grabbing"
        aria-label="3D city. Drag to rotate or select a policy in the grid."
        ref={canvas}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, angle };
          show(undefined);
        }}
        onPointerMove={(e) => {
          if (drag.current)
            rotate(drag.current.angle + (e.clientX - drag.current.x) * 0.008);
          else show(pick(e));
        }}
        onPointerLeave={() => show(undefined)}
        onPointerCancel={() => (drag.current = null)}
        onPointerUp={(e) => {
          if (drag.current && Math.abs(e.clientX - drag.current.x) < 5) {
            const hit = pick(e);
            if (hit) choose(hit.id);
          }
          drag.current = null;
        }}
      />
      {hover && hovered && (
        <div
          className="absolute pointer-events-none rounded-lg bg-slate-950/95 p-3 text-xs"
          style={{ left: hover.x, top: hover.y }}
        >
          <b>
            {hovered.id} · {hovered.district}
          </b>
          <div>
            {hovered.depth} m · {money(hovered.loss)} loss
          </div>
        </div>
      )}
      <div className="absolute left-4 top-4 text-xs text-slate-300 pointer-events-none">
        Drag to rotate · Select a building
      </div>
      <div className="absolute right-3 top-3 grid gap-1 rounded-lg bg-slate-950/70 p-1">
        <button
          className="p-2"
          aria-label="Zoom in"
          onClick={() => scale(Math.min(1.8, zoom + 0.2))}
        >
          <Plus size={16} />
        </button>
        <button
          className="p-2"
          aria-label="Zoom out"
          onClick={() => scale(Math.max(0.6, zoom - 0.2))}
        >
          <Minus size={16} />
        </button>
        <button
          className="p-2"
          aria-label="Reset view"
          onClick={() => {
            scale(1);
            rotate(initialAngle);
            choose("");
          }}
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <div className="absolute bottom-4 right-4 flex flex-wrap gap-3 text-xs">
        {Object.entries(palettes).map(([label, colors]) => (
          <span key={label}>
            <span style={{ color: colors[0] }}>●</span> {label}
          </span>
        ))}
      </div>
    </div>
  );
}
