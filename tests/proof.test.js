const test = require("node:test"), assert = require("node:assert"), Proof = require("../code/proof.js"), EXAMPLE = require("../code/example.js");
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), T = Array.from({ length: 1001 }, (_, i) => i / 100), m = (kind, f, o) => Proof.measure(kind, T, T.map(f), o);

test("a table with units, milliseconds, other separators and serial text", () => {
  const a = Proof.readTable("Keep the robot still\nms,angle_deg,pwm\n1000,1,5\n1040,2,6\n1080,3,7\n1120,4,8\n1160,5,9");
  assert.deepEqual([a.t.map((x) => +x.toFixed(3)), a.channels.map((c) => c.name), a.quality.time], [[0, 0.04, 0.08, 0.12, 0.16], ["angle_deg", "pwm"], "ms"]);
  const b = Proof.readTable("time [s];lean (deg)\n0;1,5\n0,1;2,5\n0,2;3\n0,3;4\n0,4;5"); assert.deepEqual([b.channels[0].name, b.channels[0].unit, b.channels[0].y[0]], ["lean", "deg", 1.5]);
  assert.equal(Proof.readTable("0 1").error !== undefined, true); assert.match(Proof.readTable("0,1\n1,1\n2,1\n1,1\n2,2").error, /always grow/); assert.match(Proof.readTable("").error, /empty/);
});
test("missing rows are counted", () => { const q = Proof.readTable("t,y\n0,1\n1,1\n2,1\n3,1\n8,1\n9,x\n10,1").quality; assert.deepEqual([q.step, q.gaps, q.longest, q.empty], [1, 1, 5, 1]); });
test("a first order step: rise time ln 9, and time to settle ln 50", () => {
  const f = (t) => 1 - Math.exp(-t); near(m("rise", f, { target: 1 }), Math.log(9), 1e-3); near(m("settle", f, { target: 1, band: 0.02 }), Math.log(50), 1e-3); near(m("over", f, { target: 1 }), 0);
});
test("a second order step: overshoot exp(-pi z / sqrt(1 - z^2))", () => {
  const z = 0.3, w = 4, wd = w * Math.sqrt(1 - z * z), f = (t) => 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
  near(m("over", f, { target: 1 }), 100 * Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z)), 0.02);
});
test("simple measures by hand", () => {
  near(m("mean", (t) => t), 5); near(m("far", (t) => t, { target: 4 }), 6); near(m("most", (t) => -t), 10); near(m("end", () => 3, { target: 1 }), 2); near(m("far", (t) => t, { start: 8, target: 10 }), 2);
  near(m("out", (t) => (t >= 2 && t < 5 ? 9 : 0), { band: 1 }), 3, 0.011); assert.equal(m("settle", (t) => t, { band: 1 }), Infinity); assert.equal(m("settle", () => 0, { band: 1 }), 0); assert.equal(m("rise", () => 1, { target: 1 }), null); assert.equal(Proof.measure("far", [0, 1], [1, 1]), null);
  assert.equal(m("rise", (t) => t / 100, { target: 1 }), Infinity); assert.equal(m("rise", (t) => t / 1000, { target: 1 }), Infinity);
});
test("settle works when the value jumps over the target", () => near(Proof.measure("settle", [0, 1, 2, 3], [4, -4, 0, 0], { band: 1 }), 1.75));
const rule = (o) => ({ id: "a", text: "Lean stays small", channel: "lean", measure: "far", limit: 5, unit: "deg", ...o }), run = (o) => ({ id: "r", data: EXAMPLE.first, start: 3, rules: [rule()], ...o });
test("a run is measured again, and a false result in a file is not believed", () => {
  const r = Proof.cleanRun(run({ results: { a: { state: "passed", value: 0 } } })); assert.equal(r.results.a.state, "failed"); assert.ok(r.results.a.value > 5); assert.equal(Proof.cleanRun(run({ data: EXAMPLE.second })).results.a.state, "passed");
  assert.equal(Proof.cleanRun(run({ rules: [rule({ channel: "speed" })] })).results.a.state, "open"); assert.equal(Proof.cleanRun(run({ data: "" })).results.a.state, "open");
});
test("the newest answer counts, a run without an answer does not, and a changed rule is said", () => {
  const p = Proof.clean({ rules: [rule()], runs: [run({ id: "1" }), run({ id: "2", data: EXAMPLE.second }), run({ id: "3", data: "" })] }), s = Proof.status(p.rules[0], p.runs);
  assert.deepEqual([s.state, s.was, s.run.id, s.changed], ["passed", "failed", "2", false]); assert.equal(Proof.status({ ...p.rules[0], limit: 4 }, p.runs).changed, true); assert.equal(Proof.status({ id: "z" }, p.runs).state, "open");
});
test("things to look at", () => { const look = { id: "b", text: "It stops", kind: "look" }, s = (v) => Proof.cleanRun({ rules: [look], looks: { b: v } }).results.b.state; assert.deepEqual([s("yes"), s("no"), s("maybe"), s()], ["passed", "failed", "open", "open"]); });
test("what changed, and what is missing", () => { const a = { setup: { code: "v1", hardware: "A" } }, b = { setup: { code: "v2", hardware: "A" } }; assert.deepEqual(Proof.changes(b, a), [{ what: "Code version", from: "v1", to: "v2" }]); assert.deepEqual(Proof.changes(b), []); assert.deepEqual(Proof.missing({ setup: { code: "v1" } }), ["Hardware"]); });
test("strange files become safe values", () => { const p = Proof.clean({ name: "<b>", rules: [{ text: "" }, { text: "x", measure: "constructor", limit: "a", op: "??" }], runs: "no" }); assert.deepEqual([p.rules.length, p.rules[0].measure, p.rules[0].limit, p.rules[0].op, p.runs], [1, "far", 0, "<=", []]); assert.equal(Proof.clean(null).name, "My project"); });
