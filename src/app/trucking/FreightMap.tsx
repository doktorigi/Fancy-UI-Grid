import { useEffect, useRef, useState } from "react";
import { Expand, Pause, Play, ScanSearch } from "lucide-react";
import cities from "./cities.json";
import map from "./us.json";
import { corridors, type Rig, type City } from "./model";

const path = (points: City[]) =>
  "M" + points.map((c) => cities[c].join(",")).join("L");
const paint = (t: Rig) =>
  t.rerouted ? "#43edbe" : t.wait ? "#ff9952" : "#52bff7";
const zoomBoxes = ["205 178 248 153", "515 315 190 117", "725 208 165 102"];
const detailLabels: City[][] = [
  ["Salt Lake City", "Cheyenne", "Grand Junction", "Denver"],
  ["Little Rock", "Dyersburg", "Jackson"],
  ["Washington", "Philadelphia", "Frederick", "Harrisburg"],
];
const hubs: City[] = [
  "Seattle",
  "Oakland",
  "Los Angeles",
  "Salt Lake City",
  "Denver",
  "Minneapolis",
  "Chicago",
  "Dallas",
  "Houston",
  "Atlanta",
  "Miami",
  "Boston",
  "New York",
  "Omaha",
  "Phoenix",
  "Nashville",
];

export default function FreightMap({
  trucks,
  active,
  index,
  inspect,
}: {
  trucks: Rig[];
  active: Rig;
  index: number;
  inspect: (truck: string) => void;
}) {
  const [zoom, setZoom] = useState(false);
  const [paused, pause] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const area = corridors[index];
  const [cx, cy] = cities[area.site];
  useEffect(() => {
    pause(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    if (paused) svg.current?.pauseAnimations();
    else svg.current?.unpauseAnimations();
  }, [paused]);
  const labels: City[] = zoom
    ? detailLabels[index]
    : Array.from(new Set([active.origin, active.destination, ...hubs]));
  const shown: City[] = [];
  const size = zoom ? 5 : 14;
  for (const city of labels) {
    const [x, y] = cities[city];
    if (zoom) {
      shown.push(city);
      continue;
    }
    if (Math.abs(cx - x) < size * 5 && Math.abs(cy - y) < size * 2.5) continue;
    if (
      shown.some(
        (other) =>
          Math.abs(x - cities[other][0]) < size * 6 &&
          Math.abs(y - cities[other][1]) < size * 1.7,
      )
    )
      continue;
    shown.push(city);
  }
  return (
    <section className="relative rounded-2xl border border-slate-700/80 bg-[#061326] overflow-hidden flex flex-col">
      <div className="flex items-center px-4 pt-3 justify-between">
        <h2 className="text-xs uppercase tracking-widest font-mono text-sky-300">
          {zoom ? area.road + " · " + area.area : "US freight network"}
        </h2>
        <div className="flex items-center gap-1">
          <button
            className="p-2 hover:bg-white/10 rounded-lg"
            aria-label={paused ? "Play traffic" : "Pause traffic"}
            onClick={() => pause((v) => !v)}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
          <button
            className="px-2 py-1.5 text-xs flex items-center gap-1 rounded-lg border border-white/15"
            onClick={() => setZoom(!zoom)}
          >
            {zoom ? <Expand size={15} /> : <ScanSearch size={15} />}
            {zoom ? "US view" : "Closure detail"}
          </button>
        </div>
      </div>
      <svg
        ref={svg}
        aria-label="US freight lanes and simulated road closure"
        viewBox={zoom ? zoomBoxes[index] : "35 24 940 580"}
        className="w-full flex-1 max-h-[510px]"
      >
        <defs>
          <linearGradient id="terrain" x1="0" y1="0" x2="0.4" y2="1">
            <stop stopColor="#17405f" />
            <stop offset="1" stopColor="#102a4c" />
          </linearGradient>
          <pattern
            id="graticule"
            width="32"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M32 0H0V32"
              fill="none"
              stroke="#325273"
              strokeWidth=".65"
            />
          </pattern>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <rect width="1000" height="620" fill="url(#graticule)" />
        <path
          d={map.land}
          transform="translate(0,5)"
          fill="#020918"
          stroke="#204367"
          strokeWidth="3"
        />
        <path
          d={map.land}
          fill="url(#terrain)"
          fillRule="evenodd"
          stroke="#6b99b8"
          strokeWidth="1"
        />
        <path
          d={map.counties}
          fill="none"
          stroke="#477190"
          strokeWidth=".37"
          opacity=".5"
        />
        <path d={map.borders} fill="none" stroke="#5880a2" strokeWidth=".85" />
        {zoom && (
          <path
            d={path(area.bypass)}
            fill="none"
            stroke="#43edbe"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
        )}
        {[
          ...trucks
            .filter((t) => t !== active)
            .sort((a, b) => a.wait - b.wait || a.extra - b.extra),
          active,
        ].map((t) => {
          const picked = t === active;
          const route = path(t.path);
          const color = paint(t);
          return (
            <g key={t.truck}>
              {picked && (
                <path
                  d={route}
                  fill="none"
                  stroke={color}
                  strokeWidth={zoom ? 3 : 9}
                  opacity=".75"
                  filter="url(#glow)"
                />
              )}
              <path
                d={route}
                stroke={color}
                strokeLinejoin="round"
                strokeWidth={(picked ? 3 : 1.55) * (zoom ? 0.45 : 1)}
                opacity={picked ? 1 : 0.59}
                fill="none"
              />
              {picked && (
                <path
                  d={route}
                  stroke="white"
                  strokeWidth={zoom ? 0.5 : 1.4}
                  strokeDasharray={zoom ? "2 3" : "5 7"}
                  fill="none"
                />
              )}
              <path
                d={route}
                stroke="transparent"
                strokeWidth={zoom ? 3 : 9}
                fill="none"
                className="cursor-pointer"
                onClick={() => inspect(t.truck)}
              >
                <title>
                  {t.truck + " / " + t.origin + " to " + t.destination}
                </title>
              </path>
            </g>
          );
        })}
        {trucks.map((t, i) => {
          const held = t.status === "Held";
          const motion = held
            ? path(t.path.slice(0, t.path.indexOf(area.site) + 1))
            : path(t.path);
          return (
            <g
              key={t.truck + motion}
              className="cursor-pointer"
              onClick={() => inspect(t.truck)}
            >
              <title>{t.truck + " / " + t.status}</title>
              <animateMotion
                path={motion}
                dur={12 + (i % 5) + "s"}
                begin={"-" + i * 3.19 + "s"}
                rotate="auto"
                repeatCount="indefinite"
              />
              <g
                transform={
                  "scale(" + (zoom ? 0.47 : 1) * (active === t ? 1.5 : 1) + ")"
                }
              >
                <rect
                  x="-6"
                  y="-3.5"
                  width="12"
                  height="7"
                  rx="1.5"
                  fill={paint(t)}
                  stroke="#07132a"
                  strokeWidth="1"
                />
                <rect x="3" y="-2.5" width="3.5" height="5" fill="white" />
              </g>
            </g>
          );
        })}
        {shown.map((city) => {
          const [x, y] = cities[city];
          const highlight =
            city === active.origin || city === active.destination;
          return (
            <g
              key={city}
              transform={"translate(" + x + " " + y + ")"}
              pointerEvents="none"
            >
              <circle
                r={size * 0.23}
                fill={highlight ? "#fcd34d" : "white"}
                stroke="#0b2645"
              />
              <text
                x={zoom && index === 2 ? (city === "Philadelphia" ? 4 : -4) : 0}
                y={zoom && city === "Washington" ? size * 1.6 : -size * 0.7}
                fontSize={size}
                fontWeight={highlight ? 700 : 500}
                textAnchor={
                  zoom && index === 2
                    ? city === "Philadelphia"
                      ? "start"
                      : "end"
                    : "middle"
                }
                fill={highlight ? "#ffe09c" : "#e2f1ff"}
                stroke="#07162b"
                paintOrder="stroke"
                strokeWidth={size * 0.34}
              >
                {city}
              </text>
            </g>
          );
        })}
        <g
          transform={
            "translate(" + cx + " " + cy + ") scale(" + (zoom ? 0.45 : 1) + ")"
          }
          pointerEvents="none"
        >
          <circle r="14" fill="#f9464555" stroke="#ff594a">
            <animate
              attributeName="r"
              values="12;32"
              dur="1.9s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="1;0"
              dur="1.9s"
              repeatCount="indefinite"
            />
          </circle>
          <circle r="10" fill="#ee443c" stroke="white" strokeWidth="2" />
          <path d="M-4 -4L4 4M-4 4L4 -4" stroke="white" strokeWidth="2.5" />
          <g transform={zoom && index !== 0 ? "translate(51 54)" : undefined}>
            <rect
              x="-44"
              y="-44"
              width="88"
              height="24"
              rx="6"
              fill="#a3292a"
            />
            <text
              y="-27"
              fill="white"
              fontSize="15"
              textAnchor="middle"
              fontWeight="600"
            >
              {area.site}
            </text>
          </g>
        </g>
      </svg>
      <div className="flex flex-wrap items-center justify-center gap-3 pb-4 text-xs text-slate-300">
        <span className="text-sky-300">● On time</span>
        <span className="text-orange-300">● Held</span>
        {zoom && <span className="text-emerald-300">-- Bypass</span>}
        <span className="text-emerald-300">● Rerouted</span>
        <span>┄ Selected lane</span>
      </div>
    </section>
  );
}
