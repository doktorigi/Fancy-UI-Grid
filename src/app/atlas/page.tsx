"use client";
import { useEffect, useRef, useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Anchor,
  Globe2,
  Minus,
  Plus,
  RotateCcw,
  Pause,
  Play,
  Maximize2,
  Minimize2,
  Ship,
  Route,
  ChevronRight,
  Check,
} from "lucide-react";
import { DataGrid } from "@/components/data-grid/DataGrid";
import type { ColumnDefinition } from "@/types/data-grid";
import {
  hubs,
  alternate,
  slots,
  plan,
  usd,
  compact,
  type Policy,
  type Hub,
} from "./model";
import type { State, createGlobe } from "./scene";

import dynamic from "next/dynamic";
const CargoShip = dynamic(() => import("./CargoShip"), { ssr: false });

function Globe({
  data,
  select,
}: {
  data: Pick<State, "hub" | "vessels" | "focus">;
  select: (s: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const globe = useRef<ReturnType<typeof createGlobe> | null>(null);
  const [paused, pause] = useState(false);
  const [zoom, scale] = useState(1);
  const [reset, center] = useState(0);
  const [full, expand] = useState(false);
  const [mode, setMode] = useState("loading");
  const latest = useRef<State>({ ...data, zoom, paused, reset });
  useEffect(() => {
    latest.current = { ...data, zoom, paused, reset };
    globe.current?.update(latest.current);
  }, [data, zoom, paused, reset]);
  useEffect(() => {
    let cancelled = false;
    pause(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    import("./scene")
      .then(({ createGlobe }) => {
        if (cancelled) return;
        globe.current = createGlobe(
          canvas.current!,
          labels.current!,
          latest.current,
          select,
        );
        setMode(globe.current.fallback ? "flat" : "3d");
      })
      .catch(() => {
        if (!cancelled) setMode("error");
      });
    return () => {
      cancelled = true;
      globe.current?.dispose();
      globe.current = null;
    };
  }, [select]);
  useEffect(() => {
    if (!full) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [full]);
  const controls = [
    {
      name: "Zoom in",
      icon: Plus,
      run: () => scale((z) => Math.min(2.2, z + 0.25)),
    },
    {
      name: "Zoom out",
      icon: Minus,
      run: () => scale((z) => Math.max(0.65, z - 0.25)),
    },
    {
      name: "Recenter",
      icon: RotateCcw,
      run: () => {
        scale(1);
        select("");
        center((n) => n + 1);
      },
    },
    {
      name: paused ? "Play routes" : "Pause routes",
      icon: paused ? Play : Pause,
      run: () => pause((p) => !p),
    },
    {
      name: full ? "Collapse" : "Expand",
      icon: full ? Minimize2 : Maximize2,
      run: () => expand((p) => !p),
    },
  ];
  return (
    <div
      id="atlas-view"
      className={
        full
          ? "fixed inset-0 z-50 bg-[#030815]"
          : "relative overflow-hidden rounded-2xl border border-[#203450] h-[415px] sm:h-[585px] lg:h-full lg:min-h-[590px]"
      }
      style={{
        background:
          "radial-gradient(ellipse at center,#082454 0%,#030a19 67%,#020611)",
      }}
    >
      <canvas
        ref={canvas}
        data-mode={mode}
        className={
          "block w-full h-full " +
          (mode === "flat"
            ? "object-contain"
            : "touch-none cursor-grab active:cursor-grabbing")
        }
        aria-label="Global marine cargo routes"
      />
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        ref={labels}
      />
      <div className="absolute top-4 left-4 text-xs pointer-events-none">
        <div className="font-mono text-[11px] uppercase tracking-widest text-sky-300">
          {mode === "flat"
            ? "2D fallback · WebGL unavailable"
            : mode === "error"
              ? "Globe unavailable"
              : mode === "loading"
                ? "Loading globe…"
                : "Three.js / Global fleet"}
        </div>
        <p className="text-slate-300 mt-1 hidden sm:block">
          {data.focus || "Drag to rotate · Select a route"}
        </p>
      </div>
      <div className="absolute right-2 top-2 sm:right-4 sm:top-4 flex sm:flex-col gap-1 bg-slate-950/80 border border-white/10 rounded-xl p-1">
        {controls.map(({ name, icon: Icon, run }) => (
          <button
            type="button"
            title={name}
            aria-label={name}
            key={name}
            className="p-1.5 sm:p-2 hover:bg-white/10 rounded-lg disabled:opacity-30"
            disabled={
              mode === "flat" && name !== "Expand" && name !== "Collapse"
            }
            onClick={run}
          >
            <Icon size={16} />
          </button>
        ))}
      </div>
      {!full && (
        <button
          className="absolute bottom-12 left-4 bg-[#0c2036] border border-sky-200/30 rounded-lg py-2 px-3 text-xs text-sky-100 flex items-center gap-2 hover:bg-[#183b60]"
          onClick={() =>
            document
              .getElementById("vessel-panel")
              ?.scrollIntoView({ block: "center" })
          }
        >
          <Ship size={16} /> Inspect cargo
        </button>
      )}
      <div className="absolute flex gap-3 sm:gap-5 justify-center items-center bottom-4 w-full text-xs text-slate-200 pointer-events-none">
        <span>
          <b className="text-sky-300">●</b> On time
        </span>
        <span>
          <b className="text-orange-400">●</b> Waiting
        </span>
        <span>
          <b className="text-emerald-300">●</b> Diverted
        </span>
        {data.focus && <span className="text-yellow-200">● Focus</span>}
      </div>
    </div>
  );
}

export default function Atlas() {
  const [hub, setHub] = useState<Hub>("Singapore");
  const [days, setDays] = useState(8);
  const [diversions, change] = useState<string[]>([]);
  const [focus, select] = useState("");
  const [affected, filter] = useState(true);
  const model = useMemo(
    () => plan(hub, days, diversions),
    [hub, days, diversions],
  );
  const { impacted, vessels, best } = model;
  const current = vessels.find((v) => v.name === focus);
  const shown = useMemo(
    () =>
      current
        ? current.rows
        : affected
          ? impacted.flatMap((v) => v.rows)
          : model.rows,
    [current, affected, impacted, model],
  );
  const toggle = (name: string) =>
    change((prev) =>
      prev.includes(name)
        ? prev.filter((n) => n !== name)
        : prev.length < slots
          ? [...prev, name]
          : prev,
    );
  const optimal =
    best.every((n) => diversions.includes(n)) &&
    best.length === diversions.length;
  const columns = useMemo<ColumnDefinition<Policy>[]>(
    () => [
      { field: "id", headerText: "Policy", sortable: true, filterable: true },
      {
        field: "vessel",
        headerText: "Vessel",
        sortable: true,
        filterable: true,
        cellRenderer: (name) => (
          <button
            className="flex items-center gap-1 text-sky-300 hover:underline"
            onClick={() => {
              select(name);
              document
                .getElementById("atlas-view")
                ?.scrollIntoView({ block: "center" });
            }}
          >
            {name}
            <ArrowUpRight size={13} />
          </button>
        ),
      },
      { field: "cargo", headerText: "Cargo", sortable: true, filterable: true },
      {
        field: "origin",
        headerText: "Origin",
        sortable: true,
        filterable: true,
      },
      {
        field: "destination",
        headerText: "Destination",
        sortable: true,
        filterable: true,
      },
      {
        field: "insured",
        headerText: "Insured",
        sortable: true,
        cellRenderer: usd,
      },
      {
        field: "status",
        headerText: "Status",
        sortable: true,
        filterable: true,
        cellRenderer: (v) => (
          <span
            className={
              v === "Waiting"
                ? "text-orange-300"
                : v === "Diverted"
                  ? "text-emerald-300"
                  : "text-sky-300"
            }
          >
            {v}
          </span>
        ),
      },
      {
        field: "delay",
        headerText: "Delay (days)",
        sortable: true,
        cellRenderer: (v) => (
          <div
            className="rounded px-2"
            style={{
              background:
                "linear-gradient(to right,#ff935946 " +
                (v / 14) * 100 +
                "%,transparent 0)",
            }}
          >
            {v}
          </div>
        ),
      },
      {
        field: "cost",
        headerText: "Plan cost",
        sortable: true,
        cellRenderer: usd,
      },
      {
        field: "waitCost",
        headerText: "Wait cost",
        sortable: true,
        cellRenderer: usd,
      },
      {
        field: "divertCost",
        headerText: "Diversion cost",
        sortable: true,
        cellRenderer: usd,
      },
    ],
    [],
  );
  return (
    <main className="min-h-screen bg-[#050b18] text-slate-100 px-3 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-[1500px] space-y-4">
        <header className="flex flex-wrap items-center gap-4 justify-between">
          <div className="flex gap-3 items-center">
            <div className="rounded-full p-3 text-sky-300 border border-sky-300/30 bg-sky-400/10">
              <Globe2 size={30} />
            </div>
            <div>
              <a
                href="../"
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-white"
              >
                <ArrowLeft size={12} />
                Fancy UI Grid
              </a>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Atlas{" "}
                <span className="font-normal text-slate-400">
                  / Marine cargo
                </span>
              </h1>
            </div>
          </div>
          <div className="flex gap-4 items-center text-xs text-slate-400">
            <span>24 vessels · 144 policies</span>
            <span className="border border-sky-300/30 bg-sky-300/5 rounded-full py-1.5 px-3 font-mono uppercase tracking-widest text-sky-300">
              Simulation
            </span>
          </div>
        </header>
        <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl border border-[#203450] overflow-hidden bg-[#0c1628]">
          {[
            [
              "Cargo exposed",
              compact(model.exposure),
              impacted.length * 6 + " affected policies",
              "text-sky-300",
            ],
            [
              "Waiting for port",
              impacted.length - diversions.length,
              diversions.length === 1
                ? "1 vessel diverted"
                : diversions.length + " vessels diverted",
              "text-orange-300",
            ],
            [
              "Estimated cost",
              compact(model.total),
              "Delay + diversion fees",
              "text-white",
            ],
            [
              "Savings vs. waiting",
              compact(model.saved),
              "Baseline " + compact(model.total + model.saved),
              model.saved < 0 ? "text-orange-300" : "text-emerald-300",
            ],
          ].map(([label, value, note, tint]) => (
            <div
              key={label}
              className="p-3 sm:px-6 sm:py-4 border-r border-white/10"
            >
              <div className="text-xs sm:text-sm text-slate-300">{label}</div>
              <strong
                className={
                  "block text-2xl sm:text-3xl tracking-tight font-semibold tabular-nums my-1 " +
                  tint
                }
              >
                {value}
              </strong>
              <div className="text-xs text-slate-400">{note}</div>
            </div>
          ))}
        </div>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-4">
          <Globe data={{ hub, vessels, focus }} select={select} />
          <aside className="bg-[#0c1628] border border-[#203450] rounded-2xl p-4 sm:p-5 space-y-4 min-w-0">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold flex items-center gap-2">
                <Anchor size={18} className="text-orange-300" />
                Port closure
              </h2>
              <span className="text-orange-300 font-mono text-xs tracking-wide">
                {days} DAYS
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#050c1b] rounded-xl">
              {hubs.map((h) => (
                <button
                  key={h}
                  className="text-xs sm:text-sm rounded-lg py-2 text-slate-300 aria-pressed:text-white aria-pressed:bg-[#233653]"
                  aria-pressed={hub === h}
                  onClick={() => {
                    if (h !== hub) {
                      setHub(h);
                      change([]);
                      select("");
                    }
                  }}
                >
                  {h}
                </button>
              ))}
            </div>
            <div>
              <input
                className="block w-full accent-orange-300"
                aria-label="Closure days"
                min={2}
                max={14}
                value={days}
                type="range"
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setDays(n);
                  change(
                    diversions.filter((name) =>
                      vessels.some((v) => v.name === name && v.eta < n),
                    ),
                  );
                }}
              />
              <div className="mt-1 flex justify-between text-xs text-slate-400">
                <span>2 days</span>
                <span>14 days</span>
              </div>
            </div>
            <div className="border-t border-white/10 pt-4 space-y-2">
              <h2 className="flex items-center gap-2 font-medium">
                <Route size={17} className="text-emerald-300" />
                Divert to {alternate[hub]}
                <span className="ml-auto text-xs text-slate-400">
                  {diversions.length}/{slots} berths
                </span>
              </h2>
              <p className="text-xs text-slate-400 leading-5">
                Choose ships by potential savings, or let Atlas pick the
                lowest-cost plan.
              </p>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  className="flex items-center justify-center gap-2 rounded-lg text-sm font-semibold bg-emerald-300 text-slate-950 py-2.5 disabled:bg-emerald-300/20 disabled:text-emerald-200"
                  disabled={optimal}
                  onClick={() => change(best)}
                >
                  {optimal ? (
                    <>
                      <Check size={16} />
                      Lowest cost
                    </>
                  ) : (
                    <>
                      Optimize routes
                      <ChevronRight size={16} />
                    </>
                  )}
                </button>
                <button
                  className="px-4 rounded-lg border border-white/15 text-sm disabled:opacity-50"
                  disabled={!diversions.length}
                  onClick={() => change([])}
                >
                  Reset
                </button>
              </div>
            </div>
            <div
              className="max-h-[245px] overflow-y-auto pr-1"
              aria-label="Affected vessels"
            >
              {impacted.map((v) => (
                <div
                  key={v.name}
                  className="flex gap-2 items-center py-2 border-t border-white/10"
                >
                  <button
                    aria-pressed={v.name === focus}
                    onClick={() => select(v.name === focus ? "" : v.name)}
                    className="flex-1 text-left text-sm font-medium aria-pressed:text-yellow-200 hover:text-sky-300"
                  >
                    {v.name}
                    <span className="block text-xs font-normal text-slate-400">
                      {v.origin} · {v.delay}d {v.diverted ? "detour" : "wait"}
                    </span>
                  </button>
                  <span
                    title={usd(v.savings)}
                    className={
                      "text-xs tabular-nums " +
                      (v.savings > 0 ? "text-emerald-300" : "text-orange-300")
                    }
                  >
                    {compact(v.savings)}
                  </span>
                  <button
                    aria-pressed={v.diverted}
                    disabled={!v.diverted && diversions.length === slots}
                    onClick={() => toggle(v.name)}
                    aria-label={"Divert " + v.name}
                    className="w-16 py-1.5 text-xs border rounded-lg border-white/20 aria-pressed:text-emerald-200 aria-pressed:bg-emerald-300/10 aria-pressed:border-emerald-300/40 disabled:opacity-40"
                  >
                    {v.diverted ? "Undo" : "Divert"}
                  </button>
                </div>
              ))}
            </div>
          </aside>
        </div>
        <div id="vessel-panel" className="space-y-2">
          {current && (
            <section className="flex items-center gap-4 flex-wrap px-4 py-3 rounded-xl bg-yellow-200/5 border border-yellow-100/20 text-sm">
              <b className="flex gap-2 items-center text-yellow-100">
                <Ship size={18} />
                {current.name}
              </b>
              <span>
                {current.origin} → {current.destination}
              </span>
              <span>
                {current.delay === 0
                  ? "On time"
                  : current.delay === 1
                    ? "1 day late"
                    : current.delay + " days late"}
              </span>
              <span>
                {usd(current.rows.reduce((s, p) => s + p.cost, 0))} estimated
                cost
              </span>
              <button
                className="ml-auto text-sky-300"
                onClick={() => select("")}
              >
                Clear focus
              </button>
            </section>
          )}
          <CargoShip vessel={current ?? impacted[0]} />
        </div>
        <div className="flex gap-3 items-center flex-wrap pt-2">
          <h2 className="font-semibold text-lg mr-auto">Cargo manifest</h2>
          <div className="text-xs text-slate-400">
            Select a vessel in the grid to trace its route.
          </div>
          <label className="text-sm flex gap-2 items-center">
            <input
              type="checkbox"
              disabled={!!current}
              checked={!current && affected}
              className="accent-sky-300"
              onChange={(e) => filter(e.target.checked)}
            />
            Affected only
          </label>
        </div>
        <div className="dark bg-background text-foreground overflow-x-auto p-2 rounded-xl">
          <DataGrid
            data={shown}
            columnDefs={columns}
            defaultPageSize={10}
            density="compact"
            enableRowSelection={false}
            storageKey="marineAtlas"
          />
        </div>
        <details className="text-sm text-slate-400 pb-5">
          <summary className="cursor-pointer">About this simulation</summary>
          <p className="mt-2 leading-relaxed">
            Fictional marine cargo portfolio. Arcs represent connections between
            ports. Actual sea routes vary. Affected ships arrive before
            reopening. Waiting costs depend on the remaining closure days, cargo
            value and daily loss rate (0.1–2.4%). Diversions replace waiting
            with a one-to-four-day detour and a fixed vessel fee shared across
            six policies. Optimization picks up to three ships with the greatest
            positive savings. Grid filters apply only to the manifest. Geography
            from{" "}
            <a
              className="underline"
              href="https://github.com/topojson/world-atlas"
            >
              Natural Earth via world-atlas
            </a>
            .
          </p>
        </details>
      </div>
    </main>
  );
}
