import type cities from "./cities.json";
export type City = keyof typeof cities;
export const corridors = [
  {
    road: "I-80",
    area: "Wyoming",
    incident: "Snow closure",
    site: "Rawlins",
    direct: ["Salt Lake City", "Evanston", "Rawlins", "Laramie", "Cheyenne"],
    bypass: [
      "Salt Lake City",
      "Provo",
      "Grand Junction",
      "Vail",
      "Denver",
      "Cheyenne",
    ],
    miles: 240,
    west: [
      ["Oakland", "Sacramento", "Reno", "Elko"],
      ["Seattle", "Portland", "Boise"],
      ["Los Angeles", "Las Vegas"],
      ["Portland", "Boise"],
    ],
    east: [
      ["North Platte", "Omaha", "Des Moines", "Chicago"],
      ["North Platte", "Omaha", "Des Moines", "Minneapolis"],
      ["North Platte", "Omaha"],
      ["North Platte", "Omaha", "Des Moines", "Chicago", "Detroit"],
    ],
  },
  {
    road: "I-40",
    area: "Tennessee",
    incident: "Bridge closure",
    site: "Memphis",
    direct: ["Little Rock", "Memphis", "Jackson"],
    bypass: ["Little Rock", "Jonesboro", "Dyersburg", "Jackson"],
    miles: 90,
    west: [
      ["Phoenix", "Flagstaff", "Albuquerque", "Amarillo", "Oklahoma City"],
      ["Dallas", "Texarkana"],
      ["Houston", "Texarkana"],
      ["Oklahoma City"],
    ],
    east: [
      ["Nashville", "Chattanooga", "Atlanta"],
      ["Nashville", "Louisville", "Cincinnati", "Columbus"],
      ["Nashville", "Knoxville", "Charlotte"],
      ["Nashville", "Louisville", "Indianapolis"],
    ],
  },
  {
    road: "I-95",
    area: "Maryland",
    incident: "Flood closure",
    site: "Baltimore",
    direct: ["Washington", "Baltimore", "Wilmington", "Philadelphia"],
    bypass: ["Washington", "Frederick", "Harrisburg", "Philadelphia"],
    miles: 110,
    west: [
      [
        "Miami",
        "Jacksonville",
        "Savannah",
        "Florence",
        "Fayetteville",
        "Richmond",
      ],
      ["Atlanta", "Charlotte", "Raleigh", "Richmond"],
      ["Jacksonville", "Savannah", "Florence", "Fayetteville", "Richmond"],
      ["Raleigh", "Richmond"],
    ],
    east: [
      ["New York", "Hartford", "Boston"],
      ["New York", "Albany"],
      ["New York", "Hartford", "Boston", "Portsmouth", "Bangor"],
      ["New York"],
    ],
  },
] satisfies {
  road: string;
  area: string;
  incident: string;
  site: City;
  direct: City[];
  bypass: City[];
  miles: number;
  west: City[][];
  east: City[][];
}[];

const goods = [
  "Medical supplies",
  "Electronics",
  "Fresh produce",
  "Apparel",
  "Auto parts",
  "Packaged food",
];
const rates = [0.009, 0.003, 0.014, 0.001, 0.006, 0.002];
export const usd = (n: number) => "$" + n.toLocaleString("en-US");
export const compact = (n: number) =>
  n >= 1e6 ? "$" + (n / 1e6).toFixed(2) + "M" : usd(n);
const fleet = corridors.flatMap((c, index) =>
  Array.from({ length: 8 }, (_, i) => {
    const id = index * 8 + i;
    const west = c.west[i % 4],
      east = c.east[(i + Math.floor(i / 4)) % 4];
    const route = (detour: boolean) => {
      const path: City[] = [
        ...west,
        ...(detour ? c.bypass : c.direct),
        ...east,
      ];
      return i >= 4 ? path.reverse() : path;
    };
    const loads = Array.from({ length: 5 }, (_, j) => {
      const k = (id + j) % goods.length;
      return {
        bay: j,
        id: "FT-" + (20001 + id * 5 + j),
        cargo: goods[k],
        value: 5000 * (5 + ((id * 7 + j * 17) % 54)),
        rate: rates[k],
        buffer: (i * 3 + j) % 5,
      };
    });
    return {
      truck: "TX-" + (101 + id),
      index,
      route,
      loads,
      eta: [0, 1, 3, 5, 2, 4, 6, 8][i],
      miles: c.miles + [0, 30, 20, 60, 10, 40, 70, 50][i],
    };
  }),
);

// Optimize whole-truck decisions with an integer mileage budget (0/1 knapsack).
export function optimize(
  options: { truck: string; miles: number; savings: number }[],
  budget: number,
) {
  const table = Array.from({ length: budget + 1 }, () => ({
    gain: 0,
    trucks: [] as string[],
  }));
  for (const { truck, miles, savings } of options) {
    for (let cap = budget; cap >= miles; cap--) {
      const prev = table[cap - miles];
      if (prev.gain + savings > table[cap].gain)
        table[cap] = {
          gain: prev.gain + savings,
          trucks: [...prev.trucks, truck],
        };
    }
  }
  return table[budget].trucks;
}

export function simulate(
  index: number,
  hours: number,
  budget: number,
  selected: string[],
) {
  const trucks = fleet.map((t) => {
    const wait = t.index === index ? Math.max(0, hours - t.eta) : 0;
    const rerouted = !!wait && selected.includes(t.truck);
    const extra = rerouted ? t.miles : 0;
    const delay = rerouted ? Math.ceil(extra / 50) : wait;
    const path = t.route(rerouted);
    const origin = path[0],
      destination = path[path.length - 1];
    const status = rerouted ? "Rerouted" : wait ? "Held" : "On time";
    const policies = t.loads.map((p) => {
      const loss = (h: number) =>
        Math.round(p.value * p.rate * Math.max(0, h - p.buffer));
      const holdCost = loss(wait);
      const detourCost =
        loss(Math.ceil(t.miles / 50)) + (t.miles * 3) / t.loads.length;
      return {
        ...p,
        truck: t.truck,
        origin,
        destination,
        status,
        delay,
        late: Math.max(0, delay - p.buffer),
        holdCost,
        detourCost,
        cost: rerouted ? detourCost : holdCost,
      };
    });
    const savings = policies.reduce((n, p) => n + p.holdCost - p.detourCost, 0);
    return {
      ...t,
      policies,
      origin,
      destination,
      path,
      wait,
      delay,
      extra,
      rerouted,
      status,
      savings,
    };
  });
  const affected = trucks
    .filter((t) => t.wait > 0)
    .sort((a, b) => b.savings - a.savings);
  const best = optimize(affected, budget);
  const policies = trucks.flatMap((t) => t.policies);
  const exposure = affected
    .flatMap((t) => t.policies)
    .reduce((n, p) => n + p.value, 0);
  const cost = policies.reduce((n, p) => n + p.cost, 0);
  const saved = policies.reduce((n, p) => n + p.holdCost, 0) - cost;
  const used = trucks.reduce((n, t) => n + t.extra, 0);
  return { trucks, affected, policies, exposure, cost, saved, used, best };
}
export type Rig = ReturnType<typeof simulate>["trucks"][number];
export type Policy = Rig["policies"][number];
