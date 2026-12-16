"use client";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CloudLightning,
  Play,
  Pause,
  RotateCcw,
} from "lucide-react";
import { DataGrid } from "@/components/data-grid/DataGrid";
import type { ColumnDefinition } from "@/types/data-grid";
import { cities, x, y, clock, snapshot, track } from "./model";
import map from "./map.json";

type Policy = ReturnType<typeof snapshot>[number];
const columns: ColumnDefinition<Policy>[] = [
  { field: "id", headerText: "Policy", sortable: true, filterable: true },
  { field: "city", headerText: "City", sortable: true, filterable: true },
  { field: "state", headerText: "State", sortable: true, filterable: true },
  { field: "status", headerText: "Status", sortable: true },
  {
    field: "probability",
    headerText: "Claim risk",
    sortable: true,
    cellRenderer: (v) =>
      v ? (
        <span
          className="block rounded px-2"
          style={{
            background:
              "linear-gradient(to right, #f59e0b55 " + v + "%, transparent 0)",
          }}
        >
          {v}%
        </span>
      ) : (
        "—"
      ),
  },
  { field: "arrival", headerText: "Peak (ET)", sortable: true },
  { field: "claim", headerText: "Filed (ET)", sortable: true },
  {
    field: "coverage",
    headerText: "Coverage",
    sortable: true,
    cellRenderer: (v) => "$" + v.toLocaleString("en-US"),
  },
];
const colors = [
  "#ed395d",
  "#ff8338",
  "#ffe35a",
  "#34d399",
  "#12cfee",
  "#357afd",
];
const point = (p: (typeof track)[number]) => p.x + "," + p.y;
export default function Storm() {
  const [hour, setHour] = useState(9);
  const [playing, play] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [filter, setFilter] = useState("All");
  const [state, setState] = useState("");
  useEffect(() => {
    if (!playing) return;
    if (hour === 24) {
      play(false);
      return;
    }
    const timer = setTimeout(() => setHour(hour + 1), 1200 / speed);
    return () => clearTimeout(timer);
  }, [playing, hour, speed]);
  const rows = useMemo(
    () => snapshot(hour).filter((p) => !state || p.state === state),
    [hour, state],
  );
  const ahead = rows.filter((p) => p.status === "In path");
  const claims = rows.filter((p) => p.status === "Reported");
  const visible = useMemo(
    () => rows.filter((p) => filter === "All" || p.status === filter),
    [filter, rows],
  );
  const center = track[hour];
  const metrics = [
    ["Policies in path", ahead.length, "of " + rows.length + " policies"],
    [
      "Expected claims",
      Math.round(ahead.reduce((s, p) => s + p.risk / 100, 0)),
      "From policies in path",
    ],
    [
      "Coverage in path",
      "$" + (ahead.reduce((s, p) => s + p.coverage, 0) / 1e6).toFixed(1) + "M",
      "Total insured value",
    ],
    [
      "Claims reported",
      claims.length,
      "+" + claims.filter((p) => p.filed === hour).length + " this hour",
    ],
  ];
  return (
    <main className="mx-auto max-w-[1240px] p-4 md:p-8 space-y-5">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <ArrowLeft size={15} /> Fancy UI Grid
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight mt-2">
            Northeast storm impact
          </h1>
        </div>
        <div className="flex gap-3 items-center text-sm">
          <span className="rounded-full bg-teal-500/15 px-3 py-1 font-medium text-teal-700 dark:text-teal-300">
            Simulation
          </span>
          <select
            aria-label="Region"
            className="border rounded-lg bg-background p-2"
            value={state}
            onChange={(e) => setState(e.target.value)}
          >
            <option value="">All Northeast</option>
            {Array.from(new Set(cities.map((c) => c[1])))
              .sort()
              .map((s) => (
                <option key={s}>{s}</option>
              ))}
          </select>
        </div>
      </header>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {metrics.map(([label, value, note]) => (
          <div className="rounded-xl border p-4 bg-card" key={label}>
            <div className="text-sm font-medium">{label}</div>
            <strong className="block text-3xl tabular-nums my-1">
              {value}
            </strong>
            <div className="text-xs text-muted-foreground">{note}</div>
          </div>
        ))}
      </div>
      <section className="rounded-2xl overflow-hidden bg-[#07192c] text-white">
        <div className="flex justify-between items-center px-5 py-3 border-b border-white/10 text-sm">
          <span className="flex gap-2 items-center">
            <CloudLightning size={19} color="#67e8f9" /> Storm intensity
          </span>
          <b className="tabular-nums">
            Oct {hour === 24 ? 16 : 15} · {clock(hour)} ET
          </b>
        </div>
        <svg
          viewBox="0 0 800 495"
          className="w-full max-h-[470px]"
          role="img"
          aria-label={
            "Northeast storm track with " + claims.length + " reported claims"
          }
        >
          <defs>
            <radialGradient id="heat">
              {colors.map((c, i) => (
                <stop
                  key={c}
                  offset={i / 5}
                  stopColor={c}
                  stopOpacity={i === 5 ? 0 : 0.91 - i * 0.09}
                />
              ))}
            </radialGradient>
          </defs>
          <path
            d={map.states}
            fill="#193750"
            stroke="#7791a8"
            strokeWidth="1.4"
          />
          <path
            d={map.counties}
            fill="none"
            stroke="#476078"
            strokeWidth=".65"
          />
          <text x="610" y="397" fontSize="13" fill="#7999b6" letterSpacing="3">
            ATLANTIC
          </text>
          <g
            style={{
              transform: "translate(" + center.x + "px," + center.y + "px)",
              transition: playing
                ? "transform " + 900 / speed + "ms linear"
                : "none",
            }}
          >
            <circle r="120" fill="url(#heat)" />
            {[38, 73, 104].map((r) => (
              <circle key={r} r={r} fill="none" stroke="white" opacity=".22" />
            ))}
          </g>
          <polyline
            points={track.map(point).join(" ")}
            stroke="white"
            fill="none"
            strokeDasharray="6 7"
            strokeWidth="2"
          />
          <polyline
            points={track
              .slice(0, hour + 1)
              .map(point)
              .join(" ")}
            stroke="white"
            fill="none"
            strokeWidth="2"
          />
          {rows.map((p) => (
            <circle
              key={p.id}
              cx={p.px}
              cy={p.py}
              r="2"
              fill={p.probability ? "#82faff" : "#adc3dc"}
              opacity={p.probability ? 1 : 0.48}
            >
              <title>
                {`${p.id} · ${p.city} · ${p.status}`}
              </title>
            </circle>
          ))}
          {claims.map((p) => (
            <g key={p.id} transform={"translate(" + p.px + " " + p.py + ")"}>
              <circle r="4" stroke="white" fill="#fa385c" />
              {p.filed === hour && (
                <circle
                  r="11"
                  stroke="#ff5373"
                  fill="none"
                  className="motion-safe:animate-ping"
                  style={{
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                />
              )}
              <title>
                {`${p.id} · ${p.city} · Filed ${clock(p.filed)} ET`}
              </title>
            </g>
          ))}
          {cities.map(
            ([name, , lon, lat], i) =>
              [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 13].includes(i) && (
                <text
                  key={name}
                  x={x(lon) + ([0, 2, 6, 7, 8, 12].includes(i) ? -21 : 21)}
                  y={y(lat) + 5}
                  textAnchor={[0, 2, 6, 7, 8, 12].includes(i) ? "end" : "start"}
                  fontSize="16"
                  fontWeight="600"
                  fill="white"
                  stroke="#102339"
                  strokeWidth="4"
                  paintOrder="stroke"
                >
                  {name}
                </text>
              ),
          )}
        </svg>
        <div className="flex flex-wrap gap-4 justify-center text-xs text-slate-200 pb-4 px-3">
          <span>
            Low{" "}
            <i
              className="inline-block w-24 h-2 mx-1 rounded"
              style={{
                background: "linear-gradient(to left," + colors.join(",") + ")",
              }}
            />{" "}
            High
          </span>
          <span className="text-cyan-200">● In path</span>
          <span className="text-slate-400">● Other policies</span>
          <span>
            <b className="text-rose-400">●</b> Reported
          </span>
          <span>┄ Forecast track</span>
        </div>
        <div className="flex gap-4 items-center bg-white/5 p-4">
          <button
            className="bg-cyan-300 text-slate-950 p-3 rounded-full"
            aria-label={playing ? "Pause" : "Play"}
            onClick={() => {
              if (hour === 24) setHour(0);
              play(!playing);
            }}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button
            aria-label="Restart"
            onClick={() => {
              play(false);
              setHour(0);
            }}
          >
            <RotateCcw size={18} />
          </button>
          <div className="flex-1 min-w-0">
            <input
              aria-label="Storm hour"
              type="range"
              min={0}
              max={24}
              value={hour}
              onChange={(e) => {
                play(false);
                setHour(+e.target.value);
              }}
              className="w-full accent-cyan-300"
            />
            <div className="flex justify-between text-xs text-slate-300">
              {[0, 6, 12, 18, 24].map((h) => (
                <span key={h}>{h}h</span>
              ))}
            </div>
          </div>
          <select
            aria-label="Playback speed"
            className="bg-slate-800 p-2 rounded"
            value={speed}
            onChange={(e) => setSpeed(+e.target.value)}
          >
            {[0.5, 1, 2, 4].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </div>
      </section>
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <h2 className="font-semibold text-xl">Policy detail</h2>
        <div className="flex gap-1">
          {["All", "In path", "Reported"].map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              className="rounded-md px-3 py-2 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Synthetic locations and claims. Risk decreases with distance from the
        track and varies by property. Expected claims sum the probabilities for
        policies whose peak is still ahead or happening now. Grid filters affect
        the table only.
      </p>
      <div className="overflow-x-auto">
        <DataGrid
          data={visible}
          columnDefs={columns}
          storageKey="stormDemo"
          density="compact"
          enableRowSelection={false}
          defaultPageSize={10}
        />
      </div>
    </main>
  );
}
