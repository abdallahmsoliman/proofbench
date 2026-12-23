// The rules of ProofBench: read a table of measurements, measure it, and compare it with what was asked. No page code here.
(function (root) {
  // Read a CSV or the text of a serial monitor. Every column can have a unit: "lean [deg]" or "lean (deg)".
  function readTable(text) {
    const lines = String(text ?? "").replace(/^\ufeff/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean); if (!lines.length) return fail("The table is empty.");
    const cut = [";", "\t", ","].map((c) => [lines.filter((l) => l.includes(c)).length, c]).sort((a, b) => b[0] - a[0])[0][1], comma = cut !== ",";
    const number = (w) => { w = w.trim().replace(/^"|"$/g, ""); if (comma) w = w.replace(",", "."); return w === "" ? NaN : Number(w); };
    let head = null; const rows = []; let bad = 0;
    for (const line of lines) {
      const words = line.split(cut), values = words.map(number);
      if (values.every(Number.isNaN)) { if (!rows.length && words.length > 1) head = words; else if (rows.length) bad++; continue; }
      if (rows.length && values.length !== rows[0].length) { bad++; continue; }
      if (Number.isNaN(values[0])) { bad++; continue; }
      rows.push(values);
    }
    if (rows.length < 5 || rows[0].length < 2) return fail("I need a time column, one more column, and at least 5 rows.");
    if (rows.length > 50000) return fail("The table is too long. Send at most 50,000 rows.");
    const names = rows[0].map((_, i) => { const w = (head?.length === rows[0].length ? head[i] : i ? `channel ${i}` : "time [s]").trim().replace(/^"|"$/g, ""), m = /^(.*?)\s*[[(](.+?)[\])]$/.exec(w); return m ? { name: m[1].trim() || `channel ${i}`, unit: m[2] } : { name: w || `channel ${i}`, unit: "" }; });
    const ms = /^(ms|millis)/i.test(names[0].unit) || /^(ms|millis|time_ms)$/i.test(names[0].name), us = /^(us|µs|micros)/i.test(names[0].unit), start = rows[0][0], t = rows.map((r) => (r[0] - start) / (ms ? 1000 : us ? 1e6 : 1));
    if (t.some((x, i) => i && x <= t[i - 1])) return fail("The time must always grow. Send only one run.");
    const steps = t.slice(1).map((x, i) => x - t[i]), step = [...steps].sort((a, b) => a - b)[steps.length >> 1];
    return { t, channels: names.slice(1).map((n, i) => ({ ...n, y: rows.map((r) => r[i + 1]) })), quality: { rows: rows.length, bad, step, gaps: steps.filter((s) => s > 2.5 * step).length, longest: Math.max(...steps), empty: rows.reduce((n, r) => n + r.filter(Number.isNaN).length, 0), time: ms ? "ms" : us ? "µs" : "s" } };
  }
  const fail = (error) => ({ error });

  // What can be measured. Every one looks only at the time after the start of the test.
  const MEASURES = {
    far: { name: "Largest distance from the target", about: "How far is it at the worst moment?", op: "<=" },
    settle: { name: "Time until it stays near the target", about: "After this time it never leaves the band again.", op: "<=", unit: "s", band: true },
    end: { name: "Distance from the target at the end", about: "The average of the last tenth of the run.", op: "<=" },
    over: { name: "Overshoot", about: "How far it goes past the target, in % of the step.", op: "<=", unit: "%" },
    rise: { name: "Rise time", about: "From 10 % to 90 % of the step.", op: "<=", unit: "s" },
    most: { name: "Largest value", about: "The highest number, without the sign.", op: "<=" },
    mean: { name: "Average", about: "The middle of all values, over the time.", op: "<=" },
    out: { name: "Time outside the band", about: "All moments together.", op: "<=", unit: "s", band: true },
  };
  // The value between two rows, on a straight line.
  const cross = (t0, y0, t1, y1, y) => t0 + ((y - y0) / (y1 - y0)) * (t1 - t0);
  function measure(kind, time, values, { start = 0, target = 0, band = 1 } = {}) {
    const p = time.map((t, i) => [t, values[i]]).filter(([t, y]) => t >= start - 1e-9 && Number.isFinite(y)); if (p.length < 3) return null;
    const t = p.map((x) => x[0]), y = p.map((x) => x[1]), d = y.map((v) => v - target), n = p.length, tail = Math.max(1, Math.ceil(n / 10)), avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
    if (kind === "far") return Math.max(...d.map(Math.abs));
    if (kind === "most") return Math.max(...y.map(Math.abs));
    if (kind === "end") return Math.abs(avg(d.slice(-tail)));
    if (kind === "mean") { let s = 0; for (let i = 1; i < n; i++) s += ((y[i] + y[i - 1]) / 2) * (t[i] - t[i - 1]); return s / (t[n - 1] - t[0]); }
    if (kind === "settle") {
      let last = -1; for (let i = 0; i < n; i++) if (Math.abs(d[i]) > band) last = i;
      if (last < 0) return 0; if (last === n - 1) return Infinity;                                   // it never came back in this run
      return cross(t[last], Math.abs(d[last]), t[last + 1], Math.abs(d[last + 1]) * (Math.sign(d[last + 1]) === Math.sign(d[last]) ? 1 : -1), band) - t[0];
    }
    if (kind === "out") { let s = 0; for (let i = 1; i < n; i++) { const a = Math.abs(d[i - 1]) > band, b = Math.abs(d[i]) > band; s += a && b ? t[i] - t[i - 1] : a || b ? (t[i] - t[i - 1]) / 2 : 0; } return s; }
    const step = target - y[0]; if (Math.abs(step) < 1e-9) return null;                               // no step, so no overshoot and no rise time
    if (kind === "over") return Math.max(0, ...d.map((v) => (v / step) * 100));
    if (kind === "rise") { const at = (part) => { for (let i = 1; i < n; i++) { const a = (y[i - 1] - y[0]) / step, b = (y[i] - y[0]) / step; if (a < part && b >= part) return cross(t[i - 1], a, t[i], b, part); } return Infinity; }; const first = at(0.1); return first === Infinity ? Infinity : at(0.9) - first; }
    return null;
  }

  // One requirement against one run: passed, failed, or no answer.
  function check(rule, run, table) {
    if (rule.kind === "look") return { state: run.looks?.[rule.id] === "yes" ? "passed" : run.looks?.[rule.id] === "no" ? "failed" : "open", value: null };
    const c = table && !table.error && table.channels.find((x) => x.name === rule.channel); if (!c) return { state: "open", value: null };
    const value = measure(rule.measure, table.t, c.y, { start: +run.start || 0, target: +rule.target || 0, band: +rule.band || 1 }); if (value == null) return { state: "open", value: null };
    return { state: (rule.op === ">=" ? value >= rule.limit - 1e-9 : value <= rule.limit + 1e-9) ? "passed" : "failed", value };
  }
  // The newest run that has an answer decides. Runs are from old to new, and every run keeps the rules of its own day.
  function status(rule, runs) {
    const seen = runs.map((r) => ({ run: r, result: r.results?.[rule.id] })).filter((x) => x.result && x.result.state !== "open"), last = seen.at(-1);
    if (!last) return { state: "open", run: null, was: null };
    const same = (a, b) => ["kind", "measure", "channel", "target", "band", "op", "limit"].every((k) => String(a?.[k] ?? "") === String(b?.[k] ?? "")), old = last.run.rules?.find((r) => r.id === rule.id);
    return { state: last.result.state, value: last.result.value, run: last.run, was: seen.length > 1 ? seen.at(-2).result.state : null, changed: !same(rule, old) };
  }
  const SETUP = { code: "Code version", settings: "Settings", hardware: "Hardware", power: "Battery or power", place: "Place" };
  // What is different from the run before? A result without this is weak.
  const changes = (run, before) => (before ? Object.keys(SETUP).filter((k) => (run.setup?.[k] || "") !== (before.setup?.[k] || "")).map((k) => ({ what: SETUP[k], from: before.setup?.[k] || "-", to: run.setup?.[k] || "-" })) : []);
  const missing = (run) => ["code", "hardware"].filter((k) => !run.setup?.[k]).map((k) => SETUP[k]);
  const say = (rule) => `${rule.op === ">=" ? "at least" : "at most"} ${rule.limit} ${rule.unit || ""}`.trim();

  // Only good values go in, also when they come from a file.
  const text = (v, n) => String(v ?? "").slice(0, n), num = (v, d = 0) => (v === "" || v == null || !Number.isFinite(+v) ? d : +v), key = (v) => text(v, 40).replace(/[^\w-]/g, "") || Math.random().toString(36).slice(2, 10), day = (v) => (/^\d{4}-\d\d-\d\d$/.test(v ?? "") ? v : "");
  const cleanRule = (r) => ({ id: key(r?.id), text: text(r?.text, 240).trim(), kind: r?.kind === "look" ? "look" : "number", channel: text(r?.channel, 60), measure: Object.hasOwn(MEASURES, r?.measure) ? r.measure : "far", target: num(r?.target), band: Math.abs(num(r?.band, 1)) || 1, op: r?.op === ">=" ? ">=" : "<=", limit: num(r?.limit), unit: text(r?.unit, 12), how: text(r?.how, 400) });
  function cleanRun(r) {
    const rules = (Array.isArray(r?.rules) ? r.rules : []).map(cleanRule).filter((x) => x.text), out = { id: key(r?.id), name: text(r?.name, 80).trim() || "Run", day: day(r?.day), setup: Object.fromEntries(Object.keys(SETUP).map((k) => [k, text(r?.setup?.[k], 160)])), start: Math.max(0, num(r?.start)), data: text(r?.data, 4e6), notes: text(r?.notes, 2000), next: text(r?.next, 400), looks: Object.fromEntries(rules.filter((x) => ["yes", "no"].includes(r?.looks?.[x.id])).map((x) => [x.id, r.looks[x.id]])), rules };
    const table = out.data ? readTable(out.data) : null; out.results = Object.fromEntries(rules.map((x) => { const c = check(x, out, table); return [x.id, { state: c.state, value: Number.isFinite(c.value) ? c.value : c.value === Infinity ? "never" : null }]; })); return out;     // always counted again, never believed
  }
  const clean = (p) => ({ id: key(p?.id), name: text(p?.name, 80).trim() || "My project", about: text(p?.about, 400), safety: text(p?.safety, 600), example: p?.example === true, rules: (Array.isArray(p?.rules) ? p.rules : []).slice(0, 60).map(cleanRule).filter((r) => r.text), runs: (Array.isArray(p?.runs) ? p.runs : []).slice(0, 200).map(cleanRun) });
  const show = (v) => (v === "never" ? "never" : v == null ? "" : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2));
  root.Proof = { readTable, MEASURES, measure, check, status, SETUP, changes, missing, say, clean, cleanRule, cleanRun, show };
  if (typeof module !== "undefined") module.exports = root.Proof;
})(typeof window === "undefined" ? {} : window);
