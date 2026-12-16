export const ports = {
  Singapore: [104, 1.3],
  Colombo: [79.85, 6.94],
  Dubai: [55, 25],
  Salalah: [54, 17],
  Rotterdam: [4.3, 51.9],
  Lisbon: [-9.1, 38.7],
  Shanghai: [121.5, 31.2],
  Tokyo: [139.8, 35.6],
  Sydney: [151.2, -33.9],
  Fremantle: [115.7, -32],
  Mumbai: [72.8, 19],
  Mombasa: [39.7, -4],
  Durban: [31, -29.9],
  Jakarta: [106.8, -6.1],
  Busan: [129, 35],
  Manila: [121, 14.6],
  Chennai: [80.3, 13],
  Karachi: [67, 24.8],
  "Cape Town": [18.4, -33.9],
  Santos: [-46.3, -24],
  "New York": [-74, 40.7],
  Halifax: [-63.6, 44.6],
  Miami: [-80, 25.8],
  Lagos: [3.4, 6.4],
  Valencia: [-0.3, 39.5],
  Oslo: [10.7, 59.9],
} as const;
export type Port = keyof typeof ports;
export const hubs = ["Singapore", "Dubai", "Rotterdam"] as const;
export type Hub = (typeof hubs)[number];
export const alternate: Record<Hub, Port> = {
  Singapore: "Colombo",
  Dubai: "Salalah",
  Rotterdam: "Lisbon",
};
const origins: Record<Hub, Port[]> = {
  Singapore: [
    "Shanghai",
    "Mumbai",
    "Tokyo",
    "Fremantle",
    "Mombasa",
    "Sydney",
    "Manila",
    "Chennai",
  ],
  Dubai: [
    "Durban",
    "Jakarta",
    "Karachi",
    "Busan",
    "Chennai",
    "Shanghai",
    "Mombasa",
    "Fremantle",
  ],
  Rotterdam: [
    "New York",
    "Lagos",
    "Santos",
    "Halifax",
    "Valencia",
    "Miami",
    "Oslo",
    "Cape Town",
  ],
};
export const slots = 3;
export const usd = (v: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(v);
export const compact = (v: number) =>
  Math.abs(v) >= 1e6
    ? (v < 0 ? "−" : "") + "$" + (Math.abs(v) / 1e6).toFixed(2) + "M"
    : Math.abs(v) >= 1000
      ? (v < 0 ? "−" : "") + "$" + Math.round(Math.abs(v) / 1000) + "K"
      : usd(v);
const cargo = [
  "Biologics",
  "Electronics",
  "Fresh produce",
  "Machinery",
  "Textiles",
  "Automotive",
];
const dailyRate = [0.018, 0.003, 0.024, 0.002, 0.001, 0.004];
const names = [
  "Vega",
  "Meridian",
  "Orion",
  "Aster",
  "Solstice",
  "Aurora",
  "Polaris",
  "Lyra",
];
export const fleet = hubs.flatMap((hub, h) =>
  origins[hub].map((origin, i) => {
    const n = 8 * h + i;
    const manifest = Array.from({ length: 6 }, (_, j) => {
      const k = (j * 5 + n * n + Math.floor(n / 3)) % 6;
      return {
        id: "MC-" + (40001 + n * 6 + j),
        cargo: cargo[k],
        rate: dailyRate[k],
        insured: 100000 * (4 + ((n * 17 + j * 13) % 42)),
      };
    });
    return {
      origin,
      hub,
      name: ["Pacific", "Gulf", "North"][h] + " " + names[i],
      eta: [1, 3, 2, 5, 4, 7, 6, 9][i],
      detour: 1 + ((n * 7 + 1) % 4),
      fee: 25000 + ((n * 13) % 9) * 5000,
      manifest,
    };
  }),
);
// A diversion reserves one berth for the whole ship. Allocate its fee across six policies.
export function plan(hub: Hub, days: number, diversions: string[]) {
  const vessels = fleet.map((v) => {
    const wait = v.hub === hub ? Math.max(0, days - v.eta) : 0;
    const diverted = wait > 0 && diversions.includes(v.name);
    const delay = diverted ? v.detour : wait;
    const rows = v.manifest.map((p, i) => {
      const fee =
        Math.floor(v.fee / v.manifest.length) +
        (i < v.fee % v.manifest.length ? 1 : 0);
      const waitCost = Math.round(p.rate * p.insured * wait);
      const divertCost = Math.round(p.rate * p.insured * v.detour) + fee;
      return {
        id: p.id,
        cargo: p.cargo,
        insured: p.insured,
        vessel: v.name,
        origin: v.origin,
        destination: diverted ? alternate[hub] : v.hub,
        status: diverted ? "Diverted" : wait ? "Waiting" : "On time",
        delay,
        cost: diverted ? divertCost : waitCost,
        waitCost,
        divertCost,
      };
    });
    const savings = rows.reduce((s, p) => s + p.waitCost - p.divertCost, 0);
    return {
      ...v,
      rows,
      wait,
      diverted,
      delay,
      savings,
      destination: rows[0].destination,
    };
  });
  const impacted = vessels
    .filter((v) => v.wait > 0)
    .sort((a, b) => b.savings - a.savings);
  const best = impacted
    .filter((v) => v.savings > 0)
    .slice(0, slots)
    .map((v) => v.name);
  const rows = vessels.flatMap((v) => v.rows);
  const total = rows.reduce((s, p) => s + p.cost, 0);
  return {
    vessels,
    impacted,
    best,
    rows,
    total,
    saved: rows.reduce((s, p) => s + p.waitCost, 0) - total,
    exposure: impacted
      .flatMap((v) => v.rows)
      .reduce((s, p) => s + p.insured, 0),
  };
}
export type Vessel = ReturnType<typeof plan>["vessels"][number];
export type Policy = Vessel["rows"][number];
