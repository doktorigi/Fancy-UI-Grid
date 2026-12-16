import test from "node:test";
import assert from "node:assert/strict";
import { corridors, simulate, optimize } from "../app/trucking/model";

test("trucking dispatch minimizes total cost under every available mileage budget", () => {
  for (const [i, c] of corridors.entries())
    for (let h = 2; h <= 24; h++) {
      const base = simulate(i, h, 600, []);
      assert.equal(new Set(base.policies.map((p) => p.id)).size, 120);
      const choices = base.affected;
      const plans = Array.from({ length: 1 << choices.length }, (_, mask) => {
        const subset = choices.filter((_, n) => mask & (1 << n));
        return {
          gain: subset.reduce((s, t) => s + t.savings, 0),
          miles: subset.reduce((s, t) => s + t.miles, 0),
        };
      });
      for (let cap = 100; cap <= 1600; cap += 50) {
        const ids = optimize(choices, cap);
        const picked = choices.filter((t) => ids.includes(t.truck));
        assert.ok(picked.reduce((s, t) => s + t.miles, 0) <= cap);
        assert.equal(
          picked.reduce((s, t) => s + t.savings, 0),
          Math.max(...plans.filter((p) => p.miles <= cap).map((p) => p.gain)),
        );
      }
      const result = simulate(i, h, 600, base.best);
      assert.equal(base.cost - result.cost, result.saved);
      assert.equal(base.exposure, result.exposure);
      for (const t of result.trucks) {
        assert.equal(t.path.includes(c.site), t.index === i && !t.rerouted);
        for (const p of t.policies) {
          assert.equal(
            p.cost,
            Math.round(p.rate * p.value * p.late) + (t.extra * 3) / 5,
          );
        }
      }
    }
});
