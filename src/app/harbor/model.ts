export const districts = [
  "North Quay",
  "Glass Point",
  "Westhaven",
  "Marina East",
];
export const tides = [
  0.2, 0.3, 0.5, 0.7, 1, 1.4, 1.9, 2.3, 2.8, 3.4, 4, 4.5, 4.8, 4.6, 4.2, 3.8,
  3.1, 2.7, 2.2, 1.7, 1.3, 0.9, 0.6, 0.4, 0.3,
];
export const money = (n: number) =>
  "$" +
  (n >= 1e9
    ? (n / 1e9).toFixed(2) + "B"
    : n >= 1e6
      ? (n / 1e6).toFixed(1) + "M"
      : n >= 1000
        ? Math.round(n / 1000) + "K"
        : Math.round(n));
export const time = (h: number) => String(h).padStart(2, "0") + ":00";
export const gateHeight = 2;
export const peak = 12;

function buildCity() {
  let seed = 414;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return districts.flatMap((district, d) =>
    Array.from({ length: 48 }, (_, i) => {
      const col = i % 8,
        row = Math.floor(i / 8);
      const x = col + (d % 2 ? 1.5 : -8.5),
        y = row + (d < 2 ? -6.5 : 1.5);
      const edge = Math.min(col, row, 7 - col, 5 - row);
      const height =
        0.38 +
        random() * 0.88 +
        Math.pow(random(), 2) * [1.6, 3.6, 0.9, 1.4][d] * (edge ? 1 : 0.28);
      const elevation = Number(
        (0.45 + edge * 0.65 + random() * 2.6 + [0.2, 0.8, 0, 0.4][d]).toFixed(
          1,
        ),
      );
      const use =
        height > 2
          ? "Office"
          : random() > 0.5
            ? "Residential"
            : random() > 0.4
              ? "Retail"
              : "Hotel";
      const coverage = Math.round((height * 4 + random() * 3) * 10) * 100000;
      return {
        id: "HB-" + (3100 + d * 48 + i),
        district,
        d,
        x,
        y,
        height,
        elevation,
        use,
        coverage,
        address:
          100 +
          col * 10 +
          d +
          " " +
          ["Beacon", "Pearl", "Tide", "Market", "Pier", "Harbor"][row] +
          " St",
      };
    }),
  );
}
export const city = buildCity();
export function scenario(hour: number, gates: number) {
  const rows = city.map((b) => {
    const defended = Boolean(gates & (1 << b.d));
    const threshold = b.elevation + (defended ? gateHeight : 0);
    const depth = Number(Math.max(0, tides[hour] - threshold).toFixed(1));
    const damage = (water: number) =>
      Math.round(
        b.coverage * Math.min(0.8, Math.max(0, water - threshold) * 0.16),
      );
    const loss = damage(tides[hour]);
    const status: "Dry" | "Protected" | "Flooded" | "Severe" =
      depth >= 1.5
        ? "Severe"
        : depth > 0
          ? "Flooded"
          : defended && tides[hour] > b.elevation
            ? "Protected"
            : "Dry";
    return { ...b, depth, status, loss, defended, trend: tides.map(damage) };
  });
  return {
    rows,
    total: rows.reduce((n, b) => n + b.loss, 0),
    wet: rows.filter((b) => b.depth > 0).length,
  };
}
export type Building = ReturnType<typeof scenario>["rows"][number];
export const baseline = tides.map((_, h) => scenario(h, 0).total);
