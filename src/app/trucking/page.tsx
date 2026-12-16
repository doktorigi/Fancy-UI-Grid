"use client";
import dynamic from "next/dynamic";
import { useMemo, useState, useCallback } from "react";
import {
  ArrowLeft,
  Truck as TruckIcon,
  Route,
  Check,
  ArrowUpRight,
  TriangleAlert,
} from "lucide-react";
import { DataGrid } from "@/components/data-grid/DataGrid";
import type { ColumnDefinition } from "@/types/data-grid";
import FreightMap from "./FreightMap";
import { corridors, simulate, compact, usd, type Policy } from "./model";

const Truck = dynamic(() => import("./Truck"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center bg-slate-900 rounded-2xl min-h-96">
      Loading truck…
    </div>
  ),
});

export default function Trucking() {
  const [index, selectArea] = useState(0);
  const [hours, setHours] = useState(12);
  const [budget, setBudget] = useState(600);
  const [selected, dispatch] = useState<string[]>([]);
  const [truck, inspect] = useState("TX-101");
  const [open, toggle] = useState(true);
  const [bay, choose] = useState(0);
  const [scope, filter] = useState("Affected");
  const area = corridors[index];
  const result = useMemo(
    () => simulate(index, hours, budget, selected),
    [index, hours, budget, selected],
  );
  const { affected, trucks, policies, exposure, saved, cost, used, best } =
    result;
  const active = trucks.find((t) => t.truck === truck)!;
  const optimal =
    best.length === selected.length && best.every((t) => selected.includes(t));
  const showTruck = useCallback((name: string) => {
    inspect(name);
    choose(0);
  }, []);
  const visible = useMemo(
    () =>
      scope === "All trucks"
        ? policies
        : scope === "Selected truck"
          ? active.policies
          : affected.flatMap((t) => t.policies),
    [scope, active, affected, policies],
  );
  const columns = useMemo<ColumnDefinition<Policy>[]>(
    () => [
      {
        field: "id",
        headerText: "Policy",
        sortable: true,
        filterable: true,
        cellRenderer: (id, row) => (
          <button
            className="text-sky-300 flex items-center gap-1 hover:underline"
            onClick={() => {
              inspect(row.truck);
              toggle(true);
              choose(row.bay);
              document
                .getElementById("rig")
                ?.scrollIntoView({ block: "center" });
            }}
          >
            {id}
            <ArrowUpRight size={13} />
          </button>
        ),
      },
      { field: "truck", headerText: "Truck", sortable: true, filterable: true },
      {
        field: "cargo",
        headerText: "Freight",
        sortable: true,
        filterable: true,
      },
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
        field: "value",
        headerText: "Insured",
        sortable: true,
        cellRenderer: usd,
      },
      {
        field: "status",
        headerText: "Dispatch",
        sortable: true,
        filterable: true,
        cellRenderer: (v) => (
          <span
            className={
              v === "Held"
                ? "text-orange-300"
                : v === "Rerouted"
                  ? "text-emerald-300"
                  : "text-sky-300"
            }
          >
            {v}
          </span>
        ),
      },
      { field: "buffer", headerText: "Buffer (h)", sortable: true },
      {
        field: "late",
        headerText: "Late (h)",
        sortable: true,
        cellRenderer: (v) => (
          <div
            className="rounded px-2"
            style={{
              background:
                "linear-gradient(to right,#f973164d " +
                (v / 24) * 100 +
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
        field: "holdCost",
        headerText: "Hold cost",
        sortable: true,
        cellRenderer: usd,
      },
      {
        field: "detourCost",
        headerText: "Detour cost",
        sortable: true,
        cellRenderer: usd,
      },
    ],
    [],
  );
  return (
    <main className="bg-[#060e1b] text-slate-100 min-h-screen p-3 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-[1500px] space-y-4">
        <header className="flex flex-wrap items-center gap-3 justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl p-3 text-amber-300 bg-amber-300/10 border border-amber-300/30">
              <TruckIcon size={29} />
            </div>
            <div>
              <a
                href="../"
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-white"
              >
                <ArrowLeft size={12} /> Fancy UI Grid
              </a>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Atlas{" "}
                <span className="font-normal text-slate-400">
                  / US trucking
                </span>
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-4 text-slate-400 text-xs">
            <span>24 trucks · 120 policies</span>
            <span className="font-mono uppercase tracking-widest text-amber-300 border border-amber-300/30 rounded-full px-3 py-1.5">
              Simulation
            </span>
          </div>
        </header>
        <section className="grid gap-4 md:grid-cols-[1.35fr_1fr_1fr] items-center bg-[#0d1b2d] rounded-2xl border border-slate-700/80 px-4 py-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex bg-slate-950 p-1 rounded-lg gap-1">
              {corridors.map((c, i) => (
                <button
                  key={c.road}
                  className="text-sm font-medium py-1.5 px-3 rounded-md text-slate-300 aria-pressed:text-slate-950 aria-pressed:bg-amber-300"
                  aria-pressed={i === index}
                  onClick={() => {
                    if (index !== i) {
                      selectArea(i);
                      dispatch([]);
                      showTruck("TX-" + (101 + 8 * i));
                    }
                  }}
                >
                  {c.road}
                </button>
              ))}
            </div>
            <div className="text-xs">
              <div className="text-orange-300 flex gap-1 items-center">
                <TriangleAlert size={13} />
                {area.incident}
              </div>
              {area.site}, {area.area}
            </div>
          </div>
          <label className="text-xs text-slate-300">
            Closure duration{" "}
            <b className="float-right text-orange-300">{hours} hr</b>
            <input
              className="accent-orange-300 w-full block mt-2"
              type="range"
              min={2}
              max={24}
              value={hours}
              onChange={(e) => {
                const h = +e.target.value;
                setHours(h);
                dispatch(
                  selected.filter((n) =>
                    trucks.some((t) => t.truck === n && t.eta < h),
                  ),
                );
              }}
            />
          </label>
          <label className="text-xs text-slate-300">
            Extra-mile budget{" "}
            <b className="float-right text-sky-300">{budget} mi</b>
            <input
              className="accent-sky-300 w-full block mt-2"
              type="range"
              min={100}
              max={1600}
              step={50}
              value={budget}
              onChange={(e) => {
                const cap = +e.target.value;
                setBudget(cap);
                if (used > cap) dispatch([]);
              }}
            />
          </label>
        </section>
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
          {[
            [
              "Cargo exposed",
              compact(exposure),
              affected.length * 5 + " policies at risk",
              "text-sky-300",
            ],
            [
              "Trucks held",
              affected.length - selected.length,
              selected.length + " rerouted",
              "text-orange-300",
            ],
            ["Estimated cost", usd(cost), "Delay + extra miles", "text-white"],
            [
              "Savings vs. holding",
              saved < 0 ? "−" + usd(-saved) : usd(saved),
              usd(cost + saved) + " if all wait",
              saved < 0 ? "text-orange-300" : "text-emerald-300",
            ],
          ].map(([name, value, note, color]) => (
            <div
              className="rounded-xl border border-slate-700/80 bg-[#0d1b2d] px-4 py-3"
              key={name}
            >
              <div className="text-xs text-slate-300">{name}</div>
              <strong
                className={
                  "block my-0.5 font-semibold text-xl sm:text-2xl lg:text-3xl tracking-tight tabular-nums " +
                  color
                }
              >
                {value}
              </strong>
              <div className="text-xs text-slate-400">{note}</div>
            </div>
          ))}
        </section>
        <div className="grid lg:grid-cols-[minmax(0,1.7fr)_minmax(400px,1fr)] gap-4">
          <FreightMap
            trucks={trucks}
            active={active}
            index={index}
            inspect={showTruck}
          />
          <Truck
            open={open}
            toggle={toggle}
            rig={active}
            bay={bay}
            choose={choose}
          />
        </div>
        <section className="rounded-2xl border border-slate-700/80 bg-[#0d1b2d] p-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="mr-auto">
              <h2 className="flex gap-2 items-center font-semibold">
                <Route className="text-emerald-300" size={19} />
                Dispatch board
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Compare detour savings or find the lowest-cost plan within
                budget.
              </p>
            </div>
            <div className="text-xs text-slate-300">
              {used} / {budget} mi used
              <div className="rounded-full bg-slate-700 overflow-hidden h-1.5 mt-2">
                <div
                  className="h-full bg-sky-300"
                  style={{ width: (100 * used) / budget + "%" }}
                />
              </div>
            </div>
            <button
              className="flex items-center gap-2 font-semibold text-sm rounded-lg bg-emerald-300 px-4 py-2.5 text-slate-950 disabled:text-emerald-300 disabled:bg-emerald-300/10"
              disabled={optimal}
              onClick={() => dispatch(best)}
            >
              {optimal ? (
                <>
                  <Check size={16} />
                  Lowest cost
                </>
              ) : (
                "Optimize routes"
              )}
            </button>
            <button
              className="py-2.5 px-3 text-sm rounded-lg border border-white/15 disabled:opacity-50"
              onClick={() => dispatch([])}
              disabled={!selected.length}
            >
              Reset
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 mt-4">
            {affected.map((t) => (
              <div
                key={t.truck}
                className={
                  "rounded-lg border flex items-center gap-2 p-3 " +
                  (active === t
                    ? "bg-sky-300/5 border-sky-400/60"
                    : "bg-slate-950/40 border-white/10")
                }
              >
                <button
                  className="text-left text-sm flex-1"
                  aria-pressed={active === t}
                  onClick={() => showTruck(t.truck)}
                >
                  <span className="font-medium text-sky-200">{t.truck}</span>{" "}
                  <span
                    className={
                      "text-xs " +
                      (t.savings >= 0 ? "text-emerald-300" : "text-orange-300")
                    }
                  >
                    {t.savings < 0 ? "−" : ""}
                    {usd(Math.abs(t.savings))}
                  </span>
                  <span className="text-xs text-slate-400 block">
                    {t.wait}h hold · +{t.miles} mi
                  </span>
                </button>
                <button
                  className="rounded-lg py-2 px-3 text-xs border border-white/20 aria-pressed:border-emerald-300/50 aria-pressed:text-emerald-300 disabled:opacity-40"
                  aria-pressed={t.rerouted}
                  aria-label={"Reroute " + t.truck}
                  disabled={!t.rerouted && t.miles + used > budget}
                  onClick={() => {
                    dispatch(
                      t.rerouted
                        ? selected.filter((n) => n !== t.truck)
                        : [...selected, t.truck],
                    );
                    showTruck(t.truck);
                  }}
                >
                  {t.rerouted ? "Undo" : "Reroute"}
                </button>
              </div>
            ))}
          </div>
        </section>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-lg font-semibold">Freight manifest</h2>
          <span className="text-xs text-slate-400">
            Select a policy to inspect its load.
          </span>
          <select
            className="bg-slate-800 rounded-lg p-2 text-sm"
            aria-label="Manifest scope"
            value={scope}
            onChange={(e) => filter(e.target.value)}
          >
            {["Affected", "Selected truck", "All trucks"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="dark bg-background text-foreground overflow-x-auto p-2 rounded-xl">
          <DataGrid
            data={visible}
            columnDefs={columns}
            defaultPageSize={10}
            density="compact"
            enableRowSelection={false}
            storageKey="atlasTrucking"
          />
        </div>
        <details className="text-xs text-slate-400 leading-5 pb-4">
          <summary className="cursor-pointer">Simulation assumptions</summary>
          <p>
            Trucks, closures, cargo and costs are fictional. Animated lanes
            illustrate freight flows across the contiguous US. Vehicles reaching
            a closure before reopening can wait or take a detour. Each extra
            mile costs $3 per truck, split across five loads. At 50 mph, detour
            time rounds up to full hours. Each late hour beyond the delivery
            buffer costs 0.1–1.4% of insured value depending on freight. Savings
            compare each detour with waiting. Changing corridors or lowering the
            mileage budget below current usage clears dispatch choices. Filters
            apply to the manifest only. State and county boundaries from US
            Census via us-atlas.
          </p>
        </details>
      </div>
    </main>
  );
}
