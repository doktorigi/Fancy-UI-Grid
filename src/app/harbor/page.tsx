"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Waves,
  Play,
  Pause,
  SkipBack,
  ShieldCheck,
  Building2,
} from "lucide-react";
import { DataGrid } from "@/components/data-grid/DataGrid";
import type { ColumnDefinition } from "@/types/data-grid";
import { City } from "./City";
import {
  districts,
  scenario,
  tides,
  baseline,
  peak,
  time,
  money,
  gateHeight,
  type Building,
} from "./model";

function LossChart({ losses, hour }: { losses: number[]; hour: number }) {
  const y = (value: number) => 86 - (value / baseline[peak]) * 78;
  const points = (values: number[]) =>
    values.map((v, h) => [h * 20, y(v)].join(",")).join(" ");
  return (
    <svg
      className="w-full h-24"
      viewBox="0 0 480 90"
      preserveAspectRatio="none"
      role="img"
      aria-label="Estimated loss by hour, with and without gates"
    >
      <defs>
        <linearGradient id="area" x2="0" y2="1">
          <stop stopColor="#2dd4bf" stopOpacity=".36" />
          <stop offset="1" stopColor="#2dd4bf" stopOpacity=".01" />
        </linearGradient>
      </defs>
      {[8, 34, 60, 86].map((n) => (
        <path key={n} d={"M0 " + n + "h480"} stroke="#27364a" />
      ))}
      <polygon
        points={"0,86 " + points(losses) + " 480,86"}
        fill="url(#area)"
      />
      <polyline
        points={points(baseline)}
        fill="none"
        stroke="#ff8494"
        strokeWidth="2"
        strokeDasharray="6 4"
      />
      <polyline
        points={points(losses)}
        fill="none"
        stroke="#5eead4"
        strokeWidth="2.5"
      />
      <path d={"M" + hour * 20 + " 0v90"} stroke="white" opacity=".5" />
      <circle cx={hour * 20} cy={y(losses[hour])} r="4" fill="white" />
    </svg>
  );
}
export default function Harbor() {
  const [hour, seek] = useState(8);
  const [playing, play] = useState(false);
  const [gates, deploy] = useState(4);
  const [selected, select] = useState("");
  const [district, filter] = useState("All");
  const [exposed, onlyWet] = useState(false);
  const [speed, setSpeed] = useState(1);
  useEffect(() => {
    if (!playing) return;
    if (hour === 24) {
      play(false);
      return;
    }
    const tick = setTimeout(() => seek(hour + 1), 1000 / speed);
    return () => clearTimeout(tick);
  }, [playing, hour, speed]);
  const frames = useMemo(
    () => tides.map((_, h) => scenario(h, gates)),
    [gates],
  );
  const { rows, total, wet } = frames[hour];
  const pick = rows.find((r) => r.id === selected);
  const gridRows = useMemo(
    () =>
      rows
        .filter(
          (r) =>
            (district === "All" || district === r.district) &&
            (!exposed || r.depth > 0),
        )
        .sort((a, b) => b.loss - a.loss),
    [rows, district, exposed],
  );
  const columns = useMemo<ColumnDefinition<Building>[]>(
    () => [
      {
        field: "id",
        headerText: "Policy",
        sortable: true,
        filterable: true,
        cellRenderer: (id) => (
          <button
            className="underline text-teal-600 dark:text-teal-300"
            onClick={() => {
              select(id);
              document
                .getElementById("city")
                ?.scrollIntoView({ block: "center" });
            }}
          >
            {id}
          </button>
        ),
      },
      {
        field: "district",
        headerText: "District",
        sortable: true,
        filterable: true,
      },
      {
        field: "use",
        headerText: "Property",
        sortable: true,
        filterable: true,
      },
      {
        field: "status",
        headerText: "Impact",
        sortable: true,
        filterable: true,
        cellRenderer: (v) => (
          <b
            className={
              v === "Severe"
                ? "text-rose-500"
                : v === "Flooded"
                  ? "text-amber-600"
                  : v === "Protected"
                    ? "text-teal-500"
                    : ""
            }
          >
            {v}
          </b>
        ),
      },
      {
        field: "depth",
        headerText: "Depth (m)",
        sortable: true,
        cellRenderer: (v) => (
          <div
            className="px-1 rounded"
            style={{
              background:
                "linear-gradient(to right,#38bdf84a " +
                v * 20 +
                "%,transparent 0)",
            }}
          >
            {v.toFixed(1)}
          </div>
        ),
      },
      {
        field: "coverage",
        headerText: "Insured",
        sortable: true,
        cellRenderer: money,
      },
      {
        field: "loss",
        headerText: "Est. loss",
        sortable: true,
        cellRenderer: money,
      },
      {
        field: "trend",
        headerText: "24h loss",
        sparkline: {
          type: "area",
          labels: tides.map((_, h) => time(h)),
          format: money,
        },
      },
      { field: "elevation", headerText: "Elevation (m)", sortable: true },
      { field: "address", headerText: "Address", filterable: true },
    ],
    [],
  );
  function jump(n: number) {
    play(false);
    seek(n);
  }
  return (
    <main className="min-h-screen bg-[#060e1d] text-slate-100 p-3 sm:p-6">
      <div className="max-w-[1440px] mx-auto space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-teal-300/10 text-teal-300 rounded-xl">
              <Waves size={30} />
            </div>
            <div>
              <a
                className="flex gap-1 items-center text-xs text-slate-400 hover:text-white"
                href="../"
              >
                <ArrowLeft size={13} /> Fancy UI Grid
              </a>
              <h1 className="text-2xl font-bold tracking-tight">
                Harbor City{" "}
                <span className="font-normal text-slate-400">/ Flood lab</span>
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-400">192 policies · 4 districts</span>
            <span className="border border-teal-300/30 rounded-full px-3 py-1.5 text-teal-200 uppercase tracking-widest">
              Simulation
            </span>
          </div>
        </header>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
          {[
            [
              "Storm surge",
              tides[hour].toFixed(1) + " m",
              hour === peak
                ? "Peak water level"
                : hour < peak
                  ? "Rising to 4.8 m at noon"
                  : "Receding",
              "#7dd3fc",
            ],
            ["Flooded buildings", wet, "of 192 insured properties", "#fbbf24"],
            [
              "Estimated loss",
              money(total),
              money(baseline[hour]) + " without gates",
              "#fb8195",
            ],
            [
              "Loss avoided",
              money(baseline[hour] - total),
              money(baseline[peak] - frames[peak].total) + " at peak",
              "#5eead4",
            ],
          ].map(([name, value, note, color]) => (
            <div
              key={name}
              className="rounded-xl bg-[#101d31] border border-white/10 px-4 py-3"
            >
              <div className="text-xs text-slate-300">{name}</div>
              <strong
                className="block text-2xl md:text-3xl tabular-nums my-1"
                style={{ color: String(color) }}
              >
                {value}
              </strong>
              <div className="text-xs text-slate-400">{note}</div>
            </div>
          ))}
        </div>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-4">
          <section
            id="city"
            className="min-w-0 rounded-2xl overflow-hidden bg-[#101d31] border border-white/10"
          >
            <City
              rows={rows}
              level={tides[hour]}
              selected={selected}
              choose={select}
            />
            <div className="flex flex-wrap items-center gap-3 p-4 border-t border-white/10">
              <button
                className="bg-teal-300 text-slate-950 rounded-full p-3"
                aria-label={playing ? "Pause" : "Play"}
                onClick={() => {
                  if (hour === 24) seek(0);
                  play(!playing);
                }}
              >
                {playing ? <Pause size={17} /> : <Play size={17} />}
              </button>
              <button aria-label="Rewind" onClick={() => jump(0)}>
                <SkipBack size={18} />
              </button>
              <b className="font-mono text-lg">{time(hour)}</b>
              <div className="order-last w-full sm:order-none sm:flex-1">
                <input
                  aria-label="Simulation hour"
                  className="w-full accent-teal-300"
                  type="range"
                  min={0}
                  max={24}
                  value={hour}
                  onChange={(e) => jump(+e.target.value)}
                />
                <div className="flex justify-between text-xs text-slate-400">
                  <span>00h</span>
                  <span>06h</span>
                  <span>12h</span>
                  <span>18h</span>
                  <span>24h</span>
                </div>
              </div>
              <button
                className="text-xs border border-white/20 py-2 px-3 rounded-lg"
                onClick={() => jump(peak)}
              >
                Peak
              </button>
              <select
                aria-label="Speed"
                className="bg-slate-800 text-sm p-2 rounded-lg"
                value={speed}
                onChange={(e) => setSpeed(+e.target.value)}
              >
                {[0.5, 1, 2, 4].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            </div>
          </section>
          <aside className="bg-[#101d31] rounded-2xl border border-white/10 p-5 space-y-4">
            <div>
              <h2 className="font-semibold flex gap-2 items-center">
                <ShieldCheck size={19} className="text-teal-300" />
                Floodgates
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Toggle a district to add {gateHeight} m of protection.
              </p>
            </div>
            <div className="space-y-2">
              {districts.map((name, i) => {
                const on = Boolean(gates & (1 << i));
                const impacted = rows.filter(
                  (r) => r.d === i && r.depth > 0,
                ).length;
                return (
                  <button
                    key={name}
                    aria-pressed={on}
                    className="w-full flex gap-2 items-center rounded-lg px-3 py-2.5 border border-white/10 aria-pressed:bg-teal-400/10 aria-pressed:border-teal-300/40 hover:bg-slate-800"
                    onClick={() => deploy((g) => g ^ (1 << i))}
                  >
                    <span className="text-sm font-medium">{name}</span>
                    <span className="ml-auto text-xs text-slate-300">
                      {impacted} wet
                    </span>
                    <span
                      className={
                        "w-8 rounded-full p-1 " +
                        (on ? "bg-teal-400" : "bg-slate-600")
                      }
                    >
                      <span
                        className={
                          "block bg-white rounded-full w-3 h-3 " +
                          (on ? "ml-auto" : "")
                        }
                      />
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                className="bg-slate-700/60 p-2 rounded-md"
                onClick={() => deploy(0)}
              >
                Open all
              </button>
              <button
                className="text-teal-200 bg-teal-400/10 rounded-md"
                onClick={() => deploy(15)}
              >
                Protect all
              </button>
            </div>
            <section className="border-t border-white/10 pt-4">
              <h2 className="font-semibold text-sm">24-hour loss forecast</h2>
              <div className="flex gap-4 my-2 text-xs">
                <span className="text-rose-300">┄ No gates</span>
                <span className="text-teal-300">━ Current plan</span>
              </div>
              <LossChart losses={frames.map((f) => f.total)} hour={hour} />
              <div className="flex justify-between text-xs text-slate-400">
                <span>00h</span>
                <span>Peak · 12h</span>
                <span>24h</span>
              </div>
            </section>
            <section className="rounded-xl bg-slate-950/50 p-3 text-xs text-slate-300">
              <h2 className="flex items-center gap-2 text-white font-medium text-sm mb-1">
                <Building2 size={16} />
                {pick ? pick.id + " · " + pick.district : "Property inspector"}
              </h2>
              {pick ? (
                <>
                  <p>
                    {pick.address} · {pick.use} · {money(pick.coverage)} insured
                  </p>
                  <p className="mt-1 text-teal-200">
                    {pick.status} · {pick.depth} m · {money(pick.loss)} loss
                  </p>
                </>
              ) : (
                <p>
                  Select a building or a policy ID below to inspect its
                  exposure.
                </p>
              )}
            </section>
          </aside>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <h2 className="text-lg font-semibold mr-auto">Policy explorer</h2>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-teal-300"
              checked={exposed}
              onChange={(e) => onlyWet(e.target.checked)}
            />
            Flooded only
          </label>
          <select
            aria-label="Grid district"
            className="rounded-lg text-sm bg-slate-800 p-2"
            value={district}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="All">All districts</option>
            {districts.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="dark bg-background text-foreground rounded-xl overflow-x-auto p-2">
          <DataGrid
            data={gridRows}
            columnDefs={columns}
            density="compact"
            enableRowSelection={false}
            storageKey="harborDemo"
            defaultPageSize={10}
          />
        </div>
        <p className="text-xs text-slate-400 leading-5">
          Fictional city and synthetic portfolio. Each hour shows estimated
          damage at that water level, not cumulative claims. Loss is 16% of
          insured value per meter above the protected elevation, capped at 80%.
          The gate plan applies to the entire day. Filters affect the grid only.
        </p>
      </div>
    </main>
  );
}
