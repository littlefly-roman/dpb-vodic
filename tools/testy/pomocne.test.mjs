// Test spoločných pomocných funkcií (js/core/pomocne.js). Spustenie: node tools/testy/pomocne.test.mjs
import assert from "node:assert/strict";
const store = {};
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
globalThis.document = { createElement: () => ({ style: {}, set textContent(v) { this._t = v; }, get textContent() { return this._t; } }) };
await import("../../js/core/pomocne.js");
const P = window.DpbPomocne;

// kľúč dňa (miestny čas, doplnené nulami)
assert.equal(P.kluc(new Date(2026, 0, 5)), "2026-01-05");
assert.equal(P.kluc(new Date(2026, 11, 31, 23, 59)), "2026-12-31");
assert.match(P.dnes(), /^\d{4}-\d{2}-\d{2}$/);

// ošetrenie HTML
assert.equal(P.esc('<a href="x">&</a>'), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
assert.equal(P.esc("a'b"), "a&#39;b");
assert.equal(P.esc(null), "");
assert.equal(P.esc(undefined), "");
assert.equal(P.esc(5), "5");

// čas na minúty
assert.equal(P.toMin("3:56"), 236);
assert.equal(P.toMin("13:43"), 823);
assert.equal(P.toMin("0:00"), 0);
assert.equal(P.toMin(""), 0);
assert.equal(P.toMin(null), 0);
assert.equal(P.toMin("04:05:59"), 245);

// text bez diakritiky
assert.equal(P.bez("  Žilinská Ľubica "), "zilinska lubica");
assert.equal(P.bez(null), "");

// localStorage s JSON
assert.equal(P.ls("k"), null);
assert.equal(P.ls("k", { a: 1 }), null);
assert.deepEqual(P.ls("k"), { a: 1 });
store.zly = "{nie json";
assert.equal(P.ls("zly"), null);

// prvok
const e = P.el("div", "color:red", "ahoj");
assert.equal(e.style.cssText, "color:red");
assert.equal(e.textContent, "ahoj");

console.log("Všetko v poriadku (pomocne)");
