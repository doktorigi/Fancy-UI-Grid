import test from "node:test";
import assert from "node:assert/strict";
import { hubs, plan, slots, alternate } from "../app/atlas/model";

test("Atlas chooses the lowest cost feasible plan at each port and closure duration", () => {
  for (const hub of hubs)
    for (let days = 2; days <= 14; days++) {
      const base = plan(hub, days, []);
      const chosen = plan(hub, days, base.best);
      assert.ok(base.best.length <= slots);
      assert.equal(base.total, chosen.total + chosen.saved);
      assert.equal(new Set(base.rows.map((p) => p.id)).size, 144);
      assert.equal(chosen.exposure, base.exposure);
      for (let mask = 0; mask < 2 ** base.impacted.length; mask++) {
        const names = base.impacted
          .filter((_, i) => mask & (1 << i))
          .map((v) => v.name);
        if (names.length <= slots)
          assert.ok(plan(hub, days, names).total >= chosen.total);
      }
      for (const v of chosen.vessels) {
        const expected = v.diverted
          ? v.fee +
            v.manifest.reduce(
              (s, p) => s + Math.round(p.insured * p.rate * v.detour),
              0,
            )
          : v.manifest.reduce(
              (s, p) => s + Math.round(p.insured * p.rate * v.wait),
              0,
            );
        assert.equal(
          v.rows.reduce((s, p) => s + p.cost, 0),
          expected,
        );
        assert.equal(v.destination, v.diverted ? alternate[hub] : v.hub);
      }
    }
});
