// map.json uses us-atlas 3.0.1 counties-10m, projected with the same scale as the policies.
export const cities: [string, string, number, number][] = [
  ["Philadelphia", "PA", -75.16, 39.95],
  ["New York", "NY", -74, 40.72],
  ["Hartford", "CT", -72.68, 41.76],
  ["Providence", "RI", -71.42, 41.82],
  ["Boston", "MA", -71.06, 42.36],
  ["Portland", "ME", -70.26, 43.66],
  ["Albany", "NY", -73.75, 42.65],
  ["Concord", "NH", -71.54, 43.2],
  ["Rutland", "VT", -72.97, 43.61],
  ["Trenton", "NJ", -74.75, 40.22],
  ["Worcester", "MA", -71.8, 42.26],
  ["Reading", "PA", -75.93, 40.34],
  ["Syracuse", "NY", -76.15, 43.05],
  ["Augusta", "ME", -69.78, 44.31],
  ["New Haven", "CT", -72.93, 41.31],
];
export const x = (lon: number) => (lon + 79) * 68;
export const y = (lat: number) => (45 - lat) * 90;
export const track = Array.from({ length: 25 }, (_, h) => ({
  x: 180 + h * 20,
  y: 545 - h * 20 - 0.12 * h * h,
}));
export function clock(h: number) {
  return String(h % 24).padStart(2, "0") + ":00";
}
function portfolio() {
  let seed = 723;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return cities.flatMap(([city, state, lon, lat], i) =>
    Array.from({ length: 40 }, (_, j) => {
      const px = x(lon) + (random() - 0.5) * 34,
        py = y(lat) + (random() - 0.5) * 30;
      const distance = track.map((p) => Math.hypot(px - p.x, py - p.y));
      const closest = Math.min(...distance);
      const peak = distance.indexOf(closest);
      const risk = Math.round(
        48 * Math.max(0, 1 - closest / 120) * (0.55 + 0.45 * random()),
      );
      const filed =
        random() * 100 < risk ? peak + 1 + Math.floor(random() * 2) : Infinity;
      return {
        id: "NE-" + (10001 + i * 40 + j),
        city,
        state,
        px,
        py,
        peak,
        risk,
        filed,
        coverage: Math.round(20 + random() * 65) * 10000,
      };
    }),
  );
}
const policies = portfolio();
export function snapshot(hour: number) {
  return policies
    .map((p) => {
      const reported = p.filed <= hour;
      const ahead = p.risk > 0 && p.peak >= hour;
      return {
        ...p,
        status: reported
          ? "Reported"
          : ahead
            ? "In path"
            : p.risk
              ? "Passed"
              : "Outside",
        arrival: p.risk ? clock(p.peak) : "—",
        claim: reported ? clock(p.filed) : "—",
        probability: ahead ? p.risk : 0,
      };
    })
    .sort(
      (a, b) =>
        b.probability - a.probability ||
        Number(b.status === "Reported") - Number(a.status === "Reported"),
    );
}
