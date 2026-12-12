/* Ghisa · PumpLog 04b089033d8c08f0e37383f9d02545e65fcee9c3 · src/components/mascot/ghisa.ts, buildGhisa + equipGhisa, esbuild iife es2020 */
var GhisaLive = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // <stdin>
  var stdin_exports = {};
  __export(stdin_exports, {
    buildGhisa: () => buildGhisa,
    equipGhisa: () => equipGhisa
  });

  // src/components/mascot/engine.ts
  var NS = "http://www.w3.org/2000/svg";
  var attributes = /* @__PURE__ */ new WeakMap();
  function writeAttribute(element, name, value) {
    let cached = attributes.get(element);
    if (!cached) {
      cached = /* @__PURE__ */ new Map();
      attributes.set(element, cached);
    }
    if (cached.get(name) === value) return;
    element.setAttribute(name, value);
    cached.set(name, value);
  }
  function mk(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, String(attrs[k]));
    parent?.appendChild(e);
    return e;
  }
  var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  var lerp = (a, b, t) => a + (b - a) * t;
  var rnd = (a, b) => a + Math.random() * (b - a);
  var Ease = {
    lin: (t) => t,
    io: (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    out: (t) => 1 - Math.pow(1 - t, 3),
    in: (t) => t * t * t,
    back: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    el: (t) => t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1
  };
  var PROPS = ["x", "y", "r", "sx", "sy", "a"];
  var DEF = { x: 0, y: 0, r: 0, sx: 1, sy: 1, a: 1 };
  function compile(source) {
    const anim = { ...source };
    const c = {};
    for (const [bone, keys] of Object.entries(anim.bones || {})) {
      const per = {};
      for (const [t, vals, ease] of keys) for (const p of PROPS) if (vals[p] !== void 0) (per[p] || (per[p] = [])).push([t, vals[p], Ease[ease || "io"]]);
      c[bone] = per;
    }
    anim._c = c;
    anim.slots || (anim.slots = {});
    anim.draw || (anim.draw = {});
    anim.events || (anim.events = []);
    const bt = /* @__PURE__ */ new Set(), st = /* @__PURE__ */ new Set();
    for (const keys of Object.values(anim.bones || {})) for (const k of keys) bt.add(+k[0].toFixed(2));
    for (const keys of Object.values(anim.slots)) for (const k of keys) st.add(+k[0].toFixed(2));
    anim._bodyKeys = [...bt].sort((a, b) => a - b);
    anim._faceKeys = [...st].sort((a, b) => a - b);
    return anim;
  }
  function sampleProp(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, e] = keys[i];
      if (t <= t1) {
        const [t0, v0] = keys[i - 1];
        return lerp(v0, v1, e(t1 === t0 ? 1 : (t - t0) / (t1 - t0)));
      }
    }
    return keys[keys.length - 1][1];
  }
  function sampleSlot(keys, t) {
    let v = null;
    for (const [kt, kv] of keys) {
      if (t >= kt) v = kv;
      else break;
    }
    return v;
  }
  var mul = (m, n) => [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5]
  ];
  var apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  var ID = [1, 0, 0, 1, 0, 0];
  var rigCount = 0;
  var Rig = class {
    constructor(svg) {
      __publicField(this, "svg", svg);
      __publicField(this, "id", ++rigCount);
      __publicField(this, "bones", {});
      __publicField(this, "order", []);
      __publicField(this, "slots", {});
      __publicField(this, "slotDefaults", {});
      __publicField(this, "anims", {});
      __publicField(this, "cur", null);
      __publicField(this, "curName", "");
      __publicField(this, "t", 0);
      __publicField(this, "mix", 1);
      __publicField(this, "mixDur", 0.2);
      __publicField(this, "snap", null);
      __publicField(this, "snapLayer", {});
      __publicField(this, "drawBones", []);
      __publicField(this, "limbs", []);
      __publicField(this, "look", { x: 0, y: 0, tx: 0, ty: 0 });
      __publicField(this, "blinkT", -1);
      __publicField(this, "blinkNext", rnd(1.2, 3));
      __publicField(this, "adds", {});
      __publicField(this, "listeners", []);
      __publicField(this, "speed", 1);
      __publicField(this, "skinName", "base");
      __publicField(this, "firstFrame", true);
      __publicField(this, "visible", true);
      __publicField(this, "quiet", false);
      __publicField(this, "managed", false);
      __publicField(this, "blinkScale", 1);
      __publicField(this, "next");
      __publicField(this, "wake");
      __publicField(this, "wardrobe", () => {
      });
      __publicField(this, "defs");
      __publicField(this, "layer");
      __publicField(this, "anchorFront");
      __publicField(this, "anchorBack");
      __publicField(this, "shadow");
      __publicField(this, "handleMain");
      __publicField(this, "handleLine");
      __publicField(this, "handleShine");
      __publicField(this, "shine", () => void 0);
      __publicField(this, "skin", (name) => {
        this.skinName = name;
      });
      svg.setAttribute("viewBox", "0 0 240 300");
      svg.setAttribute("overflow", "visible");
      this.defs = mk("defs", null, svg);
      this.layer = mk("g", null, svg);
    }
    get resting() {
      return this.cur?.loop && ["idle", "point", "sleep"].includes(this.curName);
    }
    get active() {
      return !!this.cur && (this.firstFrame || this.mix < 1 || !this.resting && (this.cur.loop || this.t < this.cur.dur) || !this.managed && this.blinkT >= 0);
    }
    setAwake(awake) {
      this.managed = !!this.wake;
      const svg = this.svg.closest(".ghisa-motion") || this.svg.closest("svg.ghisa") || this.svg;
      svg.classList.toggle("is-alive", this.managed);
      svg.style.setProperty("animation-play-state", awake ? "running" : "paused", "important");
      if (!awake && (this.look.x || this.look.y || this.look.tx || this.look.ty || this.blinkScale !== 1)) {
        this.look.x = this.look.y = this.look.tx = this.look.ty = 0;
        this.blinkScale = 1;
        this.procedural(0);
        this.render();
      }
    }
    blink(scale = 0.08) {
      if (scale === 1) this.blinkScale = 1;
      if (this.curName === "sleep" || this.slots.eyes?.cur !== "open") return;
      if (scale < 1 && this.blinkScale === 1) this.emit("blink");
      this.blinkScale = scale;
      this.procedural(0);
      this.render();
    }
    glance(x, y) {
      if (this.curName === "sleep" || this.slots.eyes?.cur !== "open") return;
      this.look.x = this.look.tx = x;
      this.look.y = this.look.ty = y;
      this.procedural(0);
      this.render();
    }
    on(fn) {
      this.listeners.push(fn);
    }
    emit(type, a, b) {
      for (const fn of this.listeners) fn(type, a, b, this);
    }
    bone(name, parent, px, py, o = {}) {
      const g = mk("g", { "data-bone": name }, o.dom || (parent ? parent.g : this.layer));
      const def = { ...DEF, ...o.def || {} };
      const b = { name, parent, g, px, py, ex: o.ex || 0, ey: o.ey || 0, label: o.label || null, def, v: { ...def }, m: ID, w: ID, layer: "back" };
      this.bones[name] = b;
      this.order.push(b);
      return b;
    }
    slot(name, parentBone, variants, initial) {
      const g = mk("g", { "data-slot": name }, parentBone.g);
      const s = { g, v: {}, cur: void 0 };
      for (const key in variants) {
        const vg = mk("g", { "data-variant": key }, g);
        s.v[key] = vg;
        vg.style.display = "none";
        variants[key](vg);
      }
      this.slots[name] = s;
      this.slotDefaults[name] = initial;
      this.setSlot(name, initial);
      return s;
    }
    setSlot(name, key) {
      const s = this.slots[name];
      if (!s || s.cur === key) return;
      if (s.cur && s.v[s.cur]) s.v[s.cur].style.display = "none";
      s.cur = key;
      if (key && s.v[key]) s.v[key].style.display = "";
    }
    /* draw order: a limb sits behind the body unless an animation brings it forward */
    setLayer(name, where) {
      const b = this.bones[name];
      if (!b || b.layer === where) return;
      (where === "front" ? this.anchorFront : this.anchorBack).appendChild(b.g);
      b.layer = where;
    }
    add(name, anim) {
      this.anims[name] = compile(anim);
    }
    play(name, o = {}) {
      const a = this.anims[name + "@" + this.skinName] || this.anims[name];
      if (!a) return;
      this.snap = {};
      this.snapLayer = {};
      for (const b of this.order) this.snap[b.name] = { ...b.v };
      for (const n of this.drawBones) this.snapLayer[n] = this.bones[n].layer;
      this.cur = a;
      this.curName = name;
      this.t = 0;
      this.blinkScale = 1;
      if (name === "sleep") this.look.x = this.look.y = this.look.tx = this.look.ty = 0;
      this.next = o.next;
      this.mix = 0;
      this.mixDur = o.mix ?? 0.2;
      for (const s in this.slotDefaults) if (!(s in a.slots)) this.setSlot(s, this.slotDefaults[s]);
      this.firstFrame = true;
      this.emit("play", name, a);
      this.wake?.();
    }
    fire(a, from, to) {
      for (const ev of a.events) if (ev[0] > from && ev[0] <= to) this.emit("event", ev[1], ev[2]);
    }
    update(dt) {
      const a = this.cur;
      if (!a) return;
      dt *= this.speed;
      const prev = this.firstFrame ? -1e-6 : this.t;
      this.firstFrame = false;
      this.t += dt;
      let lt;
      if (a.loop) {
        const lp = prev < 0 ? -1e-6 : prev % a.dur;
        lt = this.t % a.dur;
        if (lt < lp) {
          this.fire(a, lp, a.dur + 1e-9);
          this.fire(a, -1, lt);
        } else this.fire(a, lp, lt);
      } else {
        lt = Math.min(this.t, a.dur);
        this.fire(a, prev, lt);
        if (this.t >= a.dur && (this.next || a.next)) {
          this.play(this.next || a.next);
          return;
        }
      }
      this.mix = this.mixDur > 0 ? Math.min(1, this.mix + dt / this.mixDur) : 1;
      this.sample(this.managed && this.resting ? 0 : lt);
      this.procedural(dt);
      this.render();
    }
    seek(time) {
      if (!this.cur) return;
      this.t = Math.max(0, Math.min(time, this.cur.dur));
      this.mix = 1;
      this.adds = {};
      this.sample(this.t);
      this.render();
    }
    sample(lt) {
      const a = this.cur;
      const m = Ease.io(this.mix);
      for (const b of this.order) {
        const tr = a._c[b.name];
        for (const p of PROPS) {
          let v = tr && tr[p] ? sampleProp(tr[p], lt) : b.def[p];
          if (m < 1 && this.snap && this.snap[b.name]) v = lerp(this.snap[b.name][p], v, m);
          b.v[p] = v;
        }
      }
      if (this.quiet && this.bones.root) this.bones.root.v.y = clamp(this.bones.root.v.y, -6, 6);
      for (const s in a.slots) {
        const v = sampleSlot(a.slots[s], lt);
        if (v !== null) this.setSlot(s, v === "-" ? null : v);
      }
      for (const n of this.drawBones) {
        const k = a.draw[n];
        this.setLayer(n, m < 1 ? this.snapLayer[n] : k && sampleSlot(k, lt) || "back");
      }
      this.wardrobe();
    }
    point(host, boneName, dx = 0, dy = 0) {
      const b = this.bones[boneName] || this.bones.body;
      const [x, y] = apply(b.w, b.px + dx, b.py + dy);
      const r = this.svg.getBoundingClientRect(), h = host.getBoundingClientRect();
      const s = Math.min(r.width / 240, r.height / 300);
      const ox = (r.width - 240 * s) / 2, oy = (r.height - 300 * s) / 2;
      return { x: r.left - h.left + ox + x * s, y: r.top - h.top + oy + y * s, s };
    }
    procedural(dt) {
      const L = this.look, k = 1 - Math.pow(2e-3, dt);
      if (this.managed && (this.curName === "sleep" || this.slots.eyes?.cur !== "open")) L.x = L.y = L.tx = L.ty = 0;
      L.x += (L.tx - L.x) * k;
      L.y += (L.ty - L.y) * k;
      const A = this.adds = {};
      if (this.bones.pupils) A.pupils = { x: L.x * 4.5, y: L.y * 3.5 };
      if (this.bones.face) A.face = { x: L.x * 3, y: L.y * 2 };
      if (this.bones.body) A.body = { r: L.x * 2.2 };
      if (!this.managed) {
        this.blinkNext -= dt;
        if (this.blinkT < 0 && this.blinkNext <= 0) {
          this.blinkT = 0;
          this.emit("blink");
        }
      }
      if (this.managed) {
        if (this.slots.eyes?.cur === "open" && this.blinkScale !== 1) A.eyes = { sy: this.blinkScale };
      } else if (this.blinkT >= 0) {
        this.blinkT += dt;
        const p = this.blinkT / 0.15;
        if (p >= 1) {
          this.blinkT = -1;
          this.blinkNext = Math.random() < 0.18 ? 0.12 : rnd(2, 5);
        } else if (this.slots.eyes && this.slots.eyes.cur === "open") A.eyes = { sy: 1 - 0.92 * Math.sin(Math.PI * p) };
      }
    }
    render() {
      for (const b of this.order) {
        const v = b.v, ad = this.adds[b.name];
        const sx = v.sx;
        let x = v.x, y = v.y, r = v.r, sy = v.sy;
        if (ad) {
          x += ad.x || 0;
          y += ad.y || 0;
          r += ad.r || 0;
          if (ad.sy) sy *= ad.sy;
        }
        const rad = r * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
        const A = c * sx, B = s * sx, C = -s * sy, D = c * sy;
        const E = b.px + x - A * b.px - C * b.py, F = b.py + y - B * b.px - D * b.py;
        writeAttribute(b.g, "transform", `matrix(${A.toFixed(4)} ${B.toFixed(4)} ${C.toFixed(4)} ${D.toFixed(4)} ${E.toFixed(2)} ${F.toFixed(2)})`);
        if (v.a !== 1 || b._a) {
          writeAttribute(b.g, "opacity", v.a.toFixed(3));
          b._a = v.a !== 1;
        }
        b.m = [A, B, C, D, E, F];
        b.w = mul(b.parent ? b.parent.w : ID, b.m);
      }
      for (const L of this.limbs) {
        const [x1, y1] = apply(L.fore.m, L.ex, L.ey), [x2, y2] = apply(L.fore.m, L.wx, L.wy);
        const d = `M${L.sx} ${L.sy} L${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`;
        if (d !== L.d) {
          L.outline.setAttribute("d", d);
          L.fill.setAttribute("d", d);
          L.d = d;
        }
      }
      if (this.shadow && this.bones.root) {
        const s = clamp(1 + this.bones.root.v.y / 150, 0.45, 1.08);
        writeAttribute(this.shadow, "transform", `translate(120 289) scale(${s.toFixed(3)} ${s.toFixed(3)}) translate(-120 -289)`);
        writeAttribute(this.shadow, "opacity", (0.35 + 0.65 * s).toFixed(2));
      }
    }
  };

  // src/components/mascot/ghisa.ts
  var PAL = { body: "#4c4157", bodyHi: "#5c516c", ink: "#2b1e1c", handle: "#fb7a3f", eye: "#faece1", blush: "#fe9a71", blushA: 1, mouth: "#5b2133", tongue: "#f08080" };
  var LIMB = "#44374e";
  var PUPIL = "#2e241e";
  var BODY = { cx: 120, cy: 172, r: 70 };
  var RANK_SKINS = {
    base: { handle: "#fb7a3f", line: "#fdf2ec" },
    bronzo: { handle: "#cd7f32", line: "#ffe0bf" },
    argento: { handle: "#c0c0c0", line: "#ffffff" },
    oro: { handle: "#f5c518", line: "#fff4c4" }
  };
  function skinnedArm(R, up, side, [sx, sy, ex, ey, wx, wy], w, ink, root, color) {
    const id = `arm${R.id}${side}`, r = 28;
    const mg = mk("radialGradient", { id: id + "g", gradientUnits: "userSpaceOnUse", cx: sx, cy: sy, r }, R.defs);
    mk("stop", { offset: 0.4, "stop-color": "#000" }, mg);
    mk("stop", { offset: 1, "stop-color": "#fff" }, mg);
    const mask = mk("mask", { id: id + "m", maskUnits: "userSpaceOnUse", x: -600, y: -600, width: 1500, height: 1500 }, R.defs);
    mk("rect", { x: -600, y: -600, width: 1500, height: 1500, fill: `url(#${id}g)` }, mask);
    const fg = mk("radialGradient", { id: id + "f", gradientUnits: "userSpaceOnUse", cx: sx, cy: sy, r }, R.defs);
    for (const [o, c] of [[0, root], [0.35, root], [1, color]]) {
      const st = mk("stop", { offset: o }, fg);
      st.setAttribute("style", `stop-color:${c}`);
    }
    const base = { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
    const outline = mk("path", { ...base, stroke: ink, "stroke-opacity": 0.4, "stroke-width": w + 4, mask: `url(#${id}m)` }, up.g);
    const fill = mk("path", { ...base, stroke: `url(#${id}f)`, "stroke-width": w }, up.g);
    const L = { fore: null, outline, fill, sx, sy, ex, ey, wx, wy, d: "" };
    R.limbs.push(L);
    return L;
  }
  function hands(R, side, hand, hx, hy, fa, P, r = 13.5) {
    const s = side === "L" ? -1 : 1;
    const dir = (d) => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)];
    const cap = (g, d, from, to, w = 7) => {
      const [c, sn] = dir(d);
      mk("line", { x1: hx + c * from, y1: hy + sn * from, x2: hx + c * to, y2: hy + sn * to, stroke: LIMB, "stroke-width": w, "stroke-linecap": "round" }, g);
    };
    const capO = (g, d, from, to, w = 7) => {
      const [c, sn] = dir(d);
      mk("line", { x1: hx + c * from, y1: hy + sn * from, x2: hx + c * to, y2: hy + sn * to, stroke: P.ink, "stroke-opacity": 0.3, "stroke-width": w + 3, "stroke-linecap": "round" }, g);
    };
    const crease = (g) => {
      const [c, sn] = dir(fa);
      mk("path", { d: `M${hx - sn * 6 * s} ${hy + c * 6 * s} q${c * 6} ${sn * 6} ${c * 9 + sn * 3 * s} ${sn * 9 - c * 3 * s}`, fill: "none", stroke: P.ink, "stroke-opacity": 0.35, "stroke-width": 2, "stroke-linecap": "round" }, g);
    };
    R.slot("hand" + side, hand, {
      fist: (g) => {
        mk("circle", { cx: hx, cy: hy, r, fill: LIMB, stroke: P.ink, "stroke-opacity": 0.25, "stroke-width": 2 }, g);
        crease(g);
      },
      open: (g) => {
        for (const d of [-27, -9, 9, 27]) capO(g, fa + d, r * 0.4, r + 8, 6.5);
        capO(g, fa - s * 72, r * 0.2, r + 2, 6.5);
        for (const d of [-27, -9, 9, 27]) cap(g, fa + d, r * 0.4, r + 8, 6.5);
        cap(g, fa - s * 72, r * 0.2, r + 2, 6.5);
        mk("circle", { cx: hx, cy: hy, r: r - 1, fill: LIMB }, g);
      },
      v: (g) => {
        for (const d of [-13, 13]) capO(g, fa + d, r * 0.3, r + 11, 6.5);
        for (const d of [-13, 13]) cap(g, fa + d, r * 0.3, r + 11, 6.5);
        mk("circle", { cx: hx, cy: hy, r: r - 1, fill: LIMB }, g);
      },
      /* the sheet's point: an index finger a third of the fist wide with a round tip, thumb up */
      point: (g) => {
        capO(g, fa, r * 0.2, r + 12, 9);
        capO(g, fa - s * 90, r * 0.2, r + 3, 8);
        mk("circle", { cx: hx, cy: hy, r, fill: LIMB, stroke: P.ink, "stroke-opacity": 0.25, "stroke-width": 2 }, g);
        cap(g, fa, r * 0.75, r + 12, 9);
        cap(g, fa - s * 90, r * 0.75, r + 3, 8);
        crease(g);
      }
    }, "fist");
  }
  var ang = (x0, y0, x1, y1) => Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
  function extras(R, parent, x, y, P, soft, glyph) {
    const extra = R.bone("extra", parent, x, y, { ex: 22, ey: -18 });
    R.slot("extra", extra, {
      sweat: (g) => {
        mk("path", { d: `M${x - 2} ${y - 8} Q${x - 9} ${y + 6} ${x - 2} ${y + 9} Q${x + 5} ${y + 6} ${x - 2} ${y - 8} Z`, fill: "#8fd3ff" }, g);
        mk("path", { d: `M${x - 30} ${y + 2} Q${x - 35} ${y + 12} ${x - 30} ${y + 14} Q${x - 25} ${y + 12} ${x - 30} ${y + 2} Z`, fill: "#8fd3ff", "fill-opacity": 0.8 }, g);
      },
      think: (g) => {
        mk("circle", { cx: x + 4, cy: y + 2, r: 4, fill: P.eye }, g);
        mk("circle", { cx: x + 14, cy: y - 12, r: 6, fill: P.eye }, g);
        mk("circle", { cx: x + 32, cy: y - 36, r: 19, fill: P.eye }, g);
        const t = mk("text", { x: x + 32, y: y - 28, "text-anchor": "middle", "font-size": 21, "font-weight": 800, fill: P.ink, "font-family": "Figtree, system-ui, sans-serif" }, g);
        t.textContent = glyph;
      },
      zzz: (g) => {
        for (const [dx, dy, s] of [[0, 0, 13], [14, -18, 17], [30, -42, 22]]) {
          const t = mk("text", { x: x + dx, y: y + dy, "font-size": s, "font-weight": 900, fill: soft, "font-family": "Figtree, system-ui, sans-serif" }, g);
          t.textContent = "z";
        }
      }
    }, null);
  }
  function snotBubble(R, parent, px, py) {
    const b = R.bone("bubble", parent, px, py, { def: { sx: 0.01, sy: 0.01 } });
    b.hideBone = true;
    mk("circle", { cx: px + 12, cy: py - 3, r: 11, fill: "#bfe8ff", "fill-opacity": 0.55, stroke: "#e6f6ff", "stroke-width": 1.5 }, b.g);
    mk("path", { d: `M${px + 7} ${py - 9} q4 -3 8 -2`, fill: "none", stroke: "#fff", "stroke-width": 2, "stroke-linecap": "round" }, b.g);
  }
  function biceps(R, arm, side, mx, my, rot, P) {
    const s = side === "L" ? -1 : 1;
    const b = R.bone("biceps" + side, arm, mx, my, { def: { sx: 0.01, sy: 0.01 } });
    b.hideBone = true;
    const cx = mx + s * 5.8, cy = my - 3.9;
    mk("ellipse", { cx, cy, rx: 15, ry: 11, fill: P.bodyHi, stroke: P.ink, "stroke-opacity": 0.35, "stroke-width": 2, transform: `rotate(${rot} ${cx} ${cy})` }, b.g);
    mk("path", { d: `M${cx - 7} ${cy - 6} q7 -5 14 0`, fill: "none", stroke: "#7a7290", "stroke-width": 2.4, "stroke-linecap": "round", transform: `rotate(${rot + (s < 0 ? 180 : 0)} ${cx} ${cy})` }, b.g);
  }
  var lowered = (g) => mk("g", { transform: "translate(0 20)" }, g);
  function buildGhisa(svg, P = PAL) {
    const R = new Rig(svg);
    R.shadow = mk("ellipse", { cx: 120, cy: 289, rx: 62, ry: 7, fill: "#000", "fill-opacity": 0.28 });
    svg.insertBefore(R.shadow, R.layer);
    const root = R.bone("root", null, 120, 288, { label: "root" });
    const scene = R.bone("scene", root, 170, 280, { def: { a: 0 } });
    scene.hideBone = true;
    R.slot("scene", scene, {
      box: (g) => {
        mk("rect", { x: 144, y: 272, width: 54, height: 17, rx: 3, fill: "#6f5f86" }, g);
        mk("rect", { x: 144, y: 270, width: 54, height: 5, rx: 2, fill: "#9c8bb4" }, g);
        mk("rect", { x: 162, y: 278, width: 18, height: 5, rx: 2, fill: "#FF7A3D" }, g);
      }
    }, null);
    const hip = R.bone("hip", root, 120, 224, { label: "bacino" });
    for (const [n, x, s] of [["legL", 101, -1], ["legR", 139, 1]]) {
      const b = R.bone(n, hip, x, 222, { ex: s * 4, ey: 22, label: n === "legL" ? "gamba" : null });
      mk("path", { d: `M${x} 222 L${x} 268`, stroke: LIMB, "stroke-width": 22, "stroke-linecap": "round", fill: "none" }, b.g);
      const foot = R.bone("foot" + n.slice(3), b, x, 272, { ex: s * 14, label: n === "legL" ? "piede" : null });
      mk("path", { d: `M${x - 11 * s} 265 H${x + 11 * s} Q${x + 25 * s} 265 ${x + 25 * s} 275 Q${x + 25 * s} 284 ${x + 13 * s} 284 H${x - 9 * s} Q${x - 13 * s} 284 ${x - 13 * s} 279 V269 Q${x - 13 * s} 265 ${x - 11 * s} 265 Z`, fill: LIMB }, foot.g);
      mk("ellipse", { cx: x + 7 * s, cy: 270, rx: 9, ry: 2.6, fill: "#fff", "fill-opacity": 0.07 }, foot.g);
    }
    const body = R.bone("body", hip, 120, 222, { label: "corpo" });
    const handle = R.bone("handle", body, 120, 121, { ey: -42, label: "maniglia" });
    R.handleMain = mk("path", { d: "M55.8 168 V121 A64.2 64.2 0 0 1 184.2 121 V168 H164.5 V133 A44.5 44.5 0 0 0 75.5 133 V168 Z", fill: P.handle }, handle.g);
    R.handleLine = mk("path", { d: "M60.3 166 V121 A59.7 59.7 0 0 1 179.7 121 V166", fill: "none", stroke: "#fdf2ec", "stroke-width": 2.6 }, handle.g);
    R.handleShine = mk("path", { d: "M65.6 127 A54.4 54.4 0 0 1 174.4 127", fill: "none", stroke: "#fff", "stroke-width": 18, "stroke-opacity": 0, "stroke-dasharray": "18 400", "stroke-dashoffset": 40 }, handle.g);
    R.anchorBack = mk("g", null, body.g);
    mk("circle", { cx: BODY.cx, cy: BODY.cy, r: BODY.r, fill: P.body }, body.g);
    mk("path", { d: "M70 142 A62 62 0 0 1 132 105 A70 70 0 0 0 70 142 Z", fill: P.bodyHi }, body.g);
    mk("ellipse", { cx: 96, cy: 128, rx: 28, ry: 11, fill: P.bodyHi, transform: "rotate(-24 96 128)" }, body.g);
    const gear = R.bone("gear", body, 120, 124, { ey: -26, label: "fascia" });
    R.slot("gear", gear, {
      band: (v) => {
        const g = lowered(v);
        mk("path", { d: "M180 108 q17 -1 26 10 l-7 6 q-7 -9 -19 -9 Z", fill: "#b8222f" }, g);
        mk("path", { d: "M180 113 q14 7 15 22 l-9 1 q-1 -13 -8 -18 Z", fill: "#b8222f" }, g);
        mk("path", { d: "M69 104 Q120 90 171 104 A70 70 0 0 1 181.2 118 Q120 104 58.8 118 A70 70 0 0 1 69 104 Z", fill: "#e63946" }, g);
        mk("path", { d: "M63.3 111 Q120 97 176.7 111", fill: "none", stroke: "#fff", "stroke-width": 2, "stroke-opacity": 0.9 }, g);
        mk("path", { d: "M70 105.5 Q120 92 170 105.5", fill: "none", stroke: "#ff8f99", "stroke-width": 1.6, "stroke-opacity": 0.8 }, g);
        mk("circle", { cx: 181, cy: 111, r: 5.5, fill: "#c92a37" }, g);
      }
    }, null);
    const face = R.bone("face", body, 120, 172);
    for (const x of [78, 162]) mk("ellipse", { cx: x, cy: 183, rx: 9, ry: 5.6, fill: P.blush, "fill-opacity": P.blushA }, face.g);
    const eyes = R.bone("eyes", face, 120, 162, { ey: -4, label: "occhi" });
    R.slot("eyes", eyes, {
      open: (g) => {
        for (const x of [99, 141]) mk("ellipse", { cx: x, cy: 162, rx: 14, ry: 16, fill: P.eye }, g);
        const pu = R.bone("pupils", eyes, 120, 163.5, { dom: g });
        pu.hideBone = true;
        for (const x of [101.1, 138.9]) {
          mk("circle", { cx: x, cy: 163.5, r: 7.8, fill: PUPIL }, pu.g);
          mk("circle", { cx: x + 2.4, cy: 160.4, r: 2.2, fill: "#fff" }, pu.g);
        }
      },
      happy: (g) => {
        for (const x of [99, 141]) mk("path", { d: `M${x - 12} 167 Q${x} 150 ${x + 12} 167`, fill: "none", stroke: P.eye, "stroke-width": 6, "stroke-linecap": "round" }, g);
      },
      closed: (g) => {
        for (const x of [99, 141]) mk("path", { d: `M${x - 12} 162 Q${x} 171 ${x + 12} 162`, fill: "none", stroke: P.eye, "stroke-width": 5, "stroke-linecap": "round" }, g);
      }
    }, "open");
    const browL = R.bone("browL", face, 97, 145, { ex: -10, ey: -22, label: "sopracciglia" });
    mk("path", { d: "M82 142.5 Q97 143 111.5 153", fill: "none", stroke: P.ink, "stroke-width": 7.5, "stroke-linecap": "round" }, browL.g);
    const browR = R.bone("browR", face, 143, 145, { ex: 10, ey: -22 });
    mk("path", { d: "M158 142.5 Q143 143 128.5 153", fill: "none", stroke: P.ink, "stroke-width": 7.5, "stroke-linecap": "round" }, browR.g);
    const mouth = R.bone("mouth", face, 120, 191, { ey: 22, label: "bocca" });
    const ln = { fill: "none", stroke: P.ink, "stroke-width": 4.6, "stroke-linecap": "round" };
    R.slot("mouth", mouth, {
      smile: (g) => mk("path", { d: "M104 186 Q120 202 136 186", ...ln }, g),
      open: (g) => {
        mk("path", { d: "M102 183 L138 183 Q136 211 120 212 Q104 211 102 183 Z", fill: P.mouth }, g);
        mk("ellipse", { cx: 120, cy: 204, rx: 9, ry: 5, fill: P.tongue }, g);
      },
      frown: (g) => mk("path", { d: "M107 198 Q120 187 133 198", ...ln }, g),
      o: (g) => mk("ellipse", { cx: 120, cy: 195, rx: 7, ry: 8, fill: P.mouth }, g),
      smirk: (g) => mk("path", { d: "M106 191 Q122 201 136 185", ...ln }, g),
      grit: (g) => {
        mk("rect", { x: 104, y: 184, width: 32, height: 14, rx: 6, fill: P.eye, stroke: P.ink, "stroke-width": 3.5 }, g);
        mk("path", { d: "M104 191 H136 M114 184 V198 M126 184 V198", stroke: P.ink, "stroke-width": 2 }, g);
      }
    }, "smile");
    extras(R, face, 178, 118, P, "#d9d0ee", "?");
    snotBubble(R, face, 134, 192);
    R.anchorFront = mk("g", null, body.g);
    for (const side of ["L", "R"]) {
      const s = side === "L" ? -1 : 1;
      const sx = 120 + s * 60, sy = 186, ex = 120 + s * 75, ey = 208, hx = 120 + s * 78, hy = 225;
      const up = R.bone("arm" + side, body, sx, sy, { ex: s * 22, label: side === "L" ? "braccio" : null, dom: R.anchorBack });
      const arm = skinnedArm(R, up, side, [sx, sy, ex, ey, hx, hy - 4], 19, P.ink, P.body, LIMB);
      biceps(R, up, side, (sx + ex) / 2, (sy + ey) / 2, ang(sx, sy, ex, ey), P);
      const fore = R.bone("fore" + side, up, ex, ey, { ex: s * 8, ey: 6, label: side === "L" ? "avambraccio" : null });
      arm.fore = fore;
      mk("path", { d: `M${ex} ${ey} L${hx} ${hy - 4}`, stroke: LIMB, "stroke-width": 19, "stroke-linecap": "round" }, fore.g);
      const hand = R.bone("hand" + side, fore, hx, hy, { ex: s * 8, ey: 8, label: side === "L" ? "mano" : null });
      const fa = ang(ex, ey, hx, hy);
      if (side === "R") {
        R.slot("holdR", hand, {
          dumbbell: (g) => {
            const t = mk("g", { transform: `rotate(${fa - 90} ${hx} ${hy})` }, g);
            mk("rect", { x: hx - 22, y: hy - 3, width: 44, height: 6, rx: 3, fill: "#8d93a0" }, t);
            for (const dx of [-27, 17]) {
              mk("rect", { x: hx + dx, y: hy - 16, width: 10, height: 32, rx: 3, fill: "#2b2730", stroke: "#15121a", "stroke-width": 1.5 }, t);
              mk("rect", { x: hx + dx + 3.5, y: hy - 16, width: 3, height: 32, fill: "#FF7A3D", "fill-opacity": 0.85 }, t);
            }
          },
          /* upright bottle, cap on top: the hand tilts it to drink */
          bottle: (g) => {
            mk("rect", { x: hx - 11, y: hy - 26, width: 22, height: 56, rx: 7, fill: "#cdeeff", stroke: "#4a9fd8", "stroke-width": 1.6 }, g);
            mk("rect", { x: hx - 9, y: hy - 16, width: 18, height: 44, rx: 5, fill: "#6cc0f5", "fill-opacity": 0.75 }, g);
            mk("rect", { x: hx - 11, y: hy + 16, width: 22, height: 8, fill: "#FF7A3D" }, g);
            mk("path", { d: `M${hx - 11} ${hy - 4} H${hx + 11} M${hx - 11} ${hy + 6} H${hx + 11}`, stroke: "#4a9fd8", "stroke-opacity": 0.5, "stroke-width": 1.2 }, g);
            mk("rect", { x: hx - 5.5, y: hy - 33, width: 11, height: 8, rx: 2, fill: "#e2f4ff", stroke: "#4a9fd8", "stroke-width": 1.2 }, g);
            mk("rect", { x: hx - 7, y: hy - 41, width: 14, height: 9, rx: 3, fill: "#2b6cb0" }, g);
            mk("path", { d: `M${hx - 4} ${hy - 39} V${hy - 34}`, stroke: "#7fb3e8", "stroke-width": 2, "stroke-linecap": "round" }, g);
            mk("path", { d: `M${hx - 6} ${hy - 20} V${hy + 12}`, stroke: "#fff", "stroke-opacity": 0.75, "stroke-width": 2.5, "stroke-linecap": "round" }, g);
          }
        }, null);
      } else {
        R.slot("holdL", hand, {
          towel: (g) => {
            mk("path", { d: `M${hx - 12} ${hy - 5} L${hx + 12} ${hy - 5} L${hx + 13} ${hy + 40} Q${hx} ${hy + 46} ${hx - 11} ${hy + 40} Z`, fill: "#f4efe6", stroke: "#d8cfc0", "stroke-width": 1.2 }, g);
            mk("path", { d: `M${hx - 11.5} ${hy + 29} L${hx + 12.6} ${hy + 29} M${hx - 11.2} ${hy + 34} L${hx + 12.8} ${hy + 34}`, stroke: "#FF7A3D", "stroke-width": 3 }, g);
            mk("path", { d: `M${hx + 4} ${hy - 5} L${hx + 12} ${hy - 5} L${hx + 13} ${hy + 40} Q${hx + 9} ${hy + 43} ${hx + 5} ${hy + 43} Z`, fill: "#000", "fill-opacity": 0.08 }, g);
            mk("path", { d: `M${hx - 2} ${hy} L${hx - 1} ${hy + 42}`, stroke: "#e2d8c8", "stroke-width": 1.5 }, g);
            mk("path", { d: `M${hx - 14} ${hy - 9} Q${hx} ${hy - 13} ${hx + 14} ${hy - 9} L${hx + 12} ${hy - 3} L${hx - 12} ${hy - 3} Z`, fill: "#ebe4d8" }, g);
          }
        }, null);
      }
      hands(R, side, hand, hx, hy, fa, P);
    }
    R.drawBones = ["armL", "armR"];
    R.skin = (name) => {
      const k = RANK_SKINS[name] || RANK_SKINS.base;
      R.handleMain.setAttribute("fill", k.handle);
      R.handleLine.setAttribute("stroke", k.line);
      R.skinName = name;
    };
    R.shine = () => R.handleShine.animate([{ strokeDashoffset: 40, strokeOpacity: 0 }, { strokeDashoffset: 10, strokeOpacity: 0.75 }, { strokeDashoffset: -200, strokeOpacity: 0 }], { duration: 900, easing: "ease-in-out" });
    ghisaAnims(R);
    addWardrobe(R);
    R.play("idle", { mix: 0 });
    return R;
  }
  function addWardrobe(R) {
    const head = R.bone("wardrobe", R.bones.body, 120, 124);
    const wardrobe = [];
    const hanging = [];
    for (const [item, parent, source] of [
      ["band", head.g, R.slots.gear.v.band],
      ["towel", R.bones.handL.g, R.slots.holdL.v.towel],
      ["bottle", R.bones.handR.g, R.slots.holdR.v.bottle]
    ]) {
      const art = source.cloneNode(true);
      art.removeAttribute("data-variant");
      art.style.display = "";
      art.setAttribute("data-wardrobe", item);
      art.setAttribute("display", "none");
      if (item === "band") parent.appendChild(art);
      else {
        const g = mk("g", { "data-hang": item }, parent);
        g.appendChild(art);
        hanging.push({ g, hand: item === "towel" ? R.bones.handL : R.bones.handR, lag: 0 });
      }
      wardrobe.push(art);
    }
    const render = R.render.bind(R);
    R.render = () => {
      render();
      for (const h of hanging) {
        const angle = Math.atan2(h.hand.w[1], h.hand.w[0]) * 180 / Math.PI;
        h.lag += (angle - h.lag) * 0.35;
        const swing = Math.max(-10, Math.min(10, angle - h.lag));
        writeAttribute(h.g, "transform", `rotate(${(swing - angle).toFixed(1)} ${h.hand.px} ${h.hand.py})`);
      }
    };
    const phones = mk("g", { "data-wardrobe": "headphones", display: "none" }, R.bones.face.g);
    wardrobe.push(phones);
    const headphones = lowered(phones);
    mk("path", { d: "M54 148 V123 A66 66 0 0 1 186 123 V148", fill: "none", stroke: "#25212e", "stroke-width": 12, "stroke-linecap": "round" }, headphones);
    mk("path", { d: "M54 128 V123 A66 66 0 0 1 186 123 V128", fill: "none", stroke: "#FF7A3D", "stroke-width": 3 }, headphones);
    for (const x of [47, 171]) {
      mk("rect", { x, y: 127, width: 22, height: 42, rx: 10, fill: "#454050", stroke: "#1e1a25", "stroke-width": 3 }, headphones);
      mk("rect", { x: x + 5, y: 133, width: 8, height: 28, rx: 4, fill: "#FF7A3D" }, headphones);
      mk("path", { d: `M${x + 5} 136 V146`, stroke: "#fff", "stroke-opacity": 0.5, "stroke-width": 2, "stroke-linecap": "round" }, headphones);
    }
    let previous = "";
    R.wardrobe = () => {
      const item = R.svg.getAttribute("data-equipped");
      const busy = ["wave", "think", "worry", "flex", "point"].includes(R.curName);
      const state = `${item}:${R.slots.gear.cur}:${R.bones.gear.v.a > 0}:${R.slots.holdR.cur}:${R.slots.holdL.cur}:${R.slots.handR.cur}:${R.slots.handL.cur}:${busy}`;
      if (state === previous) return;
      previous = state;
      for (const art of wardrobe) {
        const name = art.getAttribute("data-wardrobe");
        const occupied = name === "band" ? R.slots.gear.cur === "band" && R.bones.gear.v.a > 0 : name === "bottle" ? busy || !!R.slots.holdR.cur || R.slots.handR.cur !== "fist" : name === "towel" ? busy || !!R.slots.holdL.cur || R.slots.handL.cur !== "fist" : false;
        writeAttribute(art, "display", name === item && !occupied ? "" : "none");
      }
    };
  }
  function equipGhisa(rig, item) {
    writeAttribute(rig.svg, "data-equipped", item ?? "");
    rig.wardrobe();
  }
  function ghisaAnims(R) {
    R.add("idle", { dur: 2.8, loop: true, bones: {
      body: [[0, { sx: 1, sy: 1, r: 0 }], [1.4, { sx: 0.995, sy: 1.012, r: 0.5 }], [2.8, { sx: 1, sy: 1, r: 0 }]],
      root: [[0, { y: 0 }], [1.4, { y: -1.5 }], [2.8, { y: 0 }]],
      armL: [[0, { r: 0 }], [1.5, { r: 3 }], [2.8, { r: 0 }]],
      armR: [[0, { r: 0 }], [1.5, { r: -3 }], [2.8, { r: 0 }]],
      foreL: [[0, { r: 0 }], [1.7, { r: 2.5 }], [2.8, { r: 0 }]],
      foreR: [[0, { r: 0 }], [1.7, { r: -2.5 }], [2.8, { r: 0 }]],
      handle: [[0, { r: 0 }], [1.6, { r: -1.2 }], [2.8, { r: 0 }]]
    } });
    R.add("wave", { dur: 2.1, next: "idle", bones: {
      armR: [[0, { r: 0 }], [0.25, { r: -118 }, "back"], [1.5, { r: -118 }], [1.85, { r: 0 }]],
      foreR: [[0, { r: 0 }], [0.3, { r: -20 }], [0.42, { r: -38 }], [0.6, { r: -6 }], [0.78, { r: -38 }], [0.96, { r: -6 }], [1.14, { r: -38 }], [1.32, { r: -15 }], [1.5, { r: -20 }], [1.68, { r: -68 }, "in"], [1.92, { r: 6 }, "out"], [2.05, { r: 0 }]],
      handR: [[0.25, { r: 0 }], [0.42, { r: -10 }], [0.6, { r: 10 }], [0.78, { r: -10 }], [0.96, { r: 10 }], [1.14, { r: -10 }], [1.32, { r: 0 }], [1.7, { r: -12 }], [1.95, { r: 5 }], [2.08, { r: 0 }]],
      armL: [[0, { r: 0 }], [0.3, { r: 6 }], [1.5, { r: 6 }], [1.85, { r: 0 }]],
      hip: [[0.25, { x: 0 }], [0.6, { x: 1.5 }], [0.96, { x: -1.5 }], [1.32, { x: 1 }], [1.6, { x: 0 }]],
      body: [[0, { r: 0 }], [0.3, { r: -3 }], [1.4, { r: -3 }], [1.8, { r: 0 }]],
      handle: [[0, { r: 0 }], [0.35, { r: 3 }], [0.7, { r: -2 }], [1.1, { r: 1 }], [1.6, { r: 0 }]],
      browL: [[0, { y: 0 }], [0.3, { y: -4 }], [1.5, { y: -4 }], [1.8, { y: 0 }]],
      browR: [[0, { y: 0 }], [0.3, { y: -4 }], [1.5, { y: -4 }], [1.8, { y: 0 }]]
    }, slots: { handR: [[0.12, "open"], [1.75, "fist"]], mouth: [[0.14, "open"], [0.6, "smile"]] }, events: [[0.12, "sfx", "swish"]] });
    R.add("cheer", {
      dur: 1.75,
      next: "idle",
      bones: {
        root: [[0, { y: 0 }], [0.16, { y: 6 }], [0.48, { y: -36 }, "out"], [0.8, { y: 0 }, "in"], [0.92, { y: 3 }, "out"], [1.1, { y: 0 }]],
        body: [[0, { sx: 1, sy: 1 }], [0.16, { sx: 1.1, sy: 0.88 }], [0.3, { sx: 0.93, sy: 1.08 }, "out"], [0.7, { sx: 0.98, sy: 1.02 }], [0.8, { sx: 0.95, sy: 1.05 }, "in"], [0.9, { sx: 1.12, sy: 0.88 }, "out"], [1.3, { sx: 1, sy: 1 }, "el"]],
        armL: [[0, { r: 0 }], [0.16, { r: -15 }], [0.4, { r: 118 }, "back"], [1.2, { r: 112 }], [1.55, { r: 0 }]],
        foreL: [[0, { r: 0 }], [0.16, { r: -8 }], [0.46, { r: 30 }], [0.7, { r: 16 }], [1.25, { r: 20 }], [1.6, { r: -6 }, "out"], [1.72, { r: 0 }]],
        armR: [[0, { r: 0 }], [0.16, { r: 15 }], [0.4, { r: -118 }, "back"], [1.2, { r: -112 }], [1.55, { r: 0 }]],
        foreR: [[0, { r: 0 }], [0.16, { r: 8 }], [0.46, { r: -30 }], [0.7, { r: -16 }], [1.25, { r: -20 }], [1.6, { r: 6 }, "out"], [1.72, { r: 0 }]],
        legL: [[0, { r: 0 }], [0.3, { r: 18 }], [0.7, { r: 18 }], [0.85, { r: 0 }]],
        legR: [[0, { r: 0 }], [0.3, { r: -18 }], [0.7, { r: -18 }], [0.85, { r: 0 }]],
        footL: [[0, { r: 0 }], [0.3, { r: -18 }], [0.7, { r: -18 }], [0.85, { r: 0 }]],
        footR: [[0, { r: 0 }], [0.3, { r: 18 }], [0.7, { r: 18 }], [0.85, { r: 0 }]],
        handle: [[0, { y: 0, r: 0 }], [0.48, { y: -4, r: 5 }], [0.8, { y: 3, r: -4 }], [1.2, { y: 0, r: 0 }, "el"]]
      },
      slots: { mouth: [[0.1, "open"], [1.45, "smile"]], eyes: [[0.12, "happy"], [1.45, "open"]] },
      events: [[0.16, "sfx", "spring"], [0.45, "fx", "celebrate"], [0.82, "sfx", "clang"]]
    });
    R.add("curl", {
      dur: 4.1,
      next: "idle",
      bones: {
        gear: [[0, { y: -34, a: 0 }], [0.05, { a: 1 }], [0.35, { y: 0 }, "back"], [3.75, { y: 0, a: 1 }], [4, { a: 0 }]],
        armR: [[0, { r: 0, x: 0, y: 0 }], [0.4, { r: -8 }], [2.35, { r: -8, x: 0, y: 0 }], [2.7, { r: -66, x: 14, y: -6 }, "back"], [3.7, { r: -66, x: 14, y: -6 }], [4.05, { r: 0, x: 0, y: 0 }]],
        handR: [[0, { r: 0 }], [0.4, { r: 8 }], [0.45, { r: 8 }], [0.7, { r: -122 }], [1, { r: 3 }], [1.35, { r: -124 }], [1.65, { r: 3 }], [2, { r: -128 }], [2.3, { r: 3 }], [2.42, { r: 0 }]],
        foreR: [[0, { r: 0 }], [0.45, { r: 0 }], [0.7, { r: 130 }], [1, { r: 5 }], [1.35, { r: 132 }], [1.65, { r: 5 }], [2, { r: 136 }], [2.3, { r: 5 }], [2.7, { r: -104 }, "back"], [3.1, { r: -112 }], [3.3, { r: -100 }], [3.5, { r: -112 }], [3.75, { r: -104 }], [4.1, { r: 0 }]],
        armL: [[0, { r: 0, x: 0, y: 0 }], [2.35, { r: 0, x: 0, y: 0 }], [2.7, { r: 66, x: -14, y: -6 }, "back"], [3.7, { r: 66, x: -14, y: -6 }], [4.05, { r: 0, x: 0, y: 0 }]],
        foreL: [[0, { r: 0 }], [2.35, { r: 0 }], [2.7, { r: 104 }, "back"], [3.1, { r: 112 }], [3.3, { r: 100 }], [3.5, { r: 112 }], [3.75, { r: 104 }], [4.1, { r: 0 }]],
        bicepsR: [[0, { sx: 0.01, sy: 0.01 }], [0.7, { sx: 0.7, sy: 0.7 }], [1, { sx: 0.55, sy: 0.55 }], [1.35, { sx: 0.95, sy: 0.95 }], [1.65, { sx: 0.8, sy: 0.8 }], [2, { sx: 1.2, sy: 1.2 }], [2.3, { sx: 1.05, sy: 1.05 }], [2.8, { sx: 1.3, sy: 1.3 }], [3.1, { sx: 1.45, sy: 1.45 }], [3.3, { sx: 1.3, sy: 1.3 }], [3.5, { sx: 1.45, sy: 1.45 }], [3.75, { sx: 1.3, sy: 1.3 }], [4.05, { sx: 0.01, sy: 0.01 }]],
        bicepsL: [[0, { sx: 0.01, sy: 0.01 }], [2.4, { sx: 0.01, sy: 0.01 }], [2.8, { sx: 1.25, sy: 1.25 }, "back"], [3.1, { sx: 1.4, sy: 1.4 }], [3.3, { sx: 1.25, sy: 1.25 }], [3.5, { sx: 1.4, sy: 1.4 }], [3.75, { sx: 1.25, sy: 1.25 }], [4.05, { sx: 0.01, sy: 0.01 }]],
        body: [[0, { sx: 1, sy: 1 }], [0.7, { sx: 1.03, sy: 0.98 }], [1, { sx: 1, sy: 1 }], [1.35, { sx: 1.03, sy: 0.98 }], [1.65, { sx: 1, sy: 1 }], [2, { sx: 1.04, sy: 0.97 }], [2.4, { sx: 1, sy: 1 }], [2.8, { sx: 1.07, sy: 0.99 }, "back"], [3.7, { sx: 1.07, sy: 0.99 }], [4.05, { sx: 1, sy: 1 }]],
        root: [[2.4, { y: 0 }], [2.5, { y: 3 }], [2.62, { y: -5 }, "out"], [2.8, { y: 0 }]],
        browL: [[0, { r: 0, y: 0 }], [0.3, { r: 12, y: 3 }], [3.8, { r: 12, y: 3 }], [4.05, { r: 0, y: 0 }]],
        browR: [[0, { r: 0, y: 0 }], [0.3, { r: -12, y: 3 }], [3.8, { r: -12, y: 3 }], [4.05, { r: 0, y: 0 }]],
        extra: [[1.4, { y: -4 }], [2.4, { y: 12 }, "in"]]
      },
      slots: { gear: [[0, "band"]], holdR: [[0.3, "dumbbell"], [2.42, "-"]], mouth: [[0.4, "grit"], [2.6, "smirk"], [3.9, "smile"]], extra: [[1.35, "sweat"], [2.4, "-"]] },
      draw: { armR: [[0.3, "front"], [2.38, "back"]] },
      events: [[0.6, "sfx", "lift1"], [1.27, "sfx", "lift2"], [1.93, "sfx", "lift3"], [2.45, "sfx", "clang"], [2.47, "fx", "thud"], [2.65, "sfx", "inflate"], [3.1, "fx", "fists"], [3.5, "fx", "fists"]]
    });
    R.add("flex", {
      dur: 2,
      next: "idle",
      bones: {
        root: [[0, { y: 0 }], [0.15, { y: 3 }], [0.32, { y: -5 }, "out"], [0.5, { y: 0 }]],
        body: [[0, { sx: 1, sy: 1 }], [0.3, { sx: 1.07, sy: 0.99 }, "back"], [1.6, { sx: 1.07, sy: 0.99 }], [1.95, { sx: 1, sy: 1 }]],
        armL: [[0, { r: 0, x: 0, y: 0 }], [0.3, { r: 66, x: -14, y: -6 }, "back"], [1.6, { r: 66, x: -14, y: -6 }], [1.95, { r: 0, x: 0, y: 0 }]],
        foreL: [[0, { r: 0 }], [0.35, { r: 104 }, "back"], [0.7, { r: 112 }], [0.9, { r: 100 }], [1.2, { r: 112 }], [1.65, { r: 104 }], [1.93, { r: -6 }, "out"], [2, { r: 0 }]],
        armR: [[0, { r: 0, x: 0, y: 0 }], [0.3, { r: -66, x: 14, y: -6 }, "back"], [1.6, { r: -66, x: 14, y: -6 }], [1.95, { r: 0, x: 0, y: 0 }]],
        foreR: [[0, { r: 0 }], [0.35, { r: -104 }, "back"], [0.7, { r: -112 }], [0.9, { r: -100 }], [1.2, { r: -112 }], [1.65, { r: -104 }], [1.93, { r: 6 }, "out"], [2, { r: 0 }]],
        bicepsL: [[0, { sx: 0.01, sy: 0.01 }], [0.3, { sx: 1.1, sy: 1.1 }, "back"], [0.7, { sx: 1.4, sy: 1.4 }], [0.9, { sx: 1.2, sy: 1.2 }], [1.2, { sx: 1.45, sy: 1.45 }], [1.6, { sx: 1.25, sy: 1.25 }], [1.95, { sx: 0.01, sy: 0.01 }]],
        bicepsR: [[0, { sx: 0.01, sy: 0.01 }], [0.3, { sx: 1.1, sy: 1.1 }, "back"], [0.7, { sx: 1.4, sy: 1.4 }], [0.9, { sx: 1.2, sy: 1.2 }], [1.2, { sx: 1.45, sy: 1.45 }], [1.6, { sx: 1.25, sy: 1.25 }], [1.95, { sx: 0.01, sy: 0.01 }]],
        browL: [[0, { r: 0, y: 0 }], [0.25, { r: 12, y: 3 }], [1.7, { r: 12, y: 3 }], [1.95, { r: 0, y: 0 }]],
        browR: [[0, { r: 0, y: 0 }], [0.25, { r: -12, y: 3 }], [1.7, { r: -12, y: 3 }], [1.95, { r: 0, y: 0 }]],
        handle: [[0.3, { r: 0 }], [0.45, { r: 3 }], [0.7, { r: -2 }], [1, { r: 0 }, "el"]]
      },
      slots: { mouth: [[0.15, "grit"], [1, "smirk"], [1.8, "smile"]] },
      events: [[0.15, "sfx", "inflate"], [0.7, "fx", "fists"], [1.2, "fx", "fists"]]
    });
    R.add("drink", {
      dur: 3.5,
      next: "idle",
      bones: {
        /* two-link IK puts the hand at (156,179); the hand turns back the other way so the bottle
           tips towards the mouth instead of flipping over, cap at the lips */
        armR: [[0, { r: 0 }], [0.5, { r: 101.4 }], [2.3, { r: 101.4 }], [2.7, { r: 0 }, "out"]],
        foreR: [[0, { r: 0 }], [0.55, { r: 90.4 }], [2.35, { r: 90.4 }], [2.75, { r: -6 }, "out"], [2.95, { r: 0 }]],
        handR: [[0, { r: 0 }], [0.55, { r: -296.9 }], [0.75, { r: -304.9 }], [1.1, { r: -301.9 }], [1.5, { r: -307.9 }], [1.9, { r: -304.9 }], [2.3, { r: -309.9 }], [2.75, { r: 0 }, "out"]],
        armL: [[0, { r: 0 }], [0.4, { r: 12 }], [2.9, { r: 12 }], [3.3, { r: 0 }]],
        foreL: [[0, { r: 0 }], [0.4, { r: -18 }], [2.9, { r: -18 }], [3.3, { r: 0 }]],
        handL: [[0, { r: 0 }], [0.4, { r: 6 }], [0.8, { r: 12 }], [1.3, { r: 1 }], [1.8, { r: 10 }], [2.3, { r: 2 }], [2.9, { r: 6 }], [3.3, { r: 0 }]],
        face: [[0, { y: 0 }], [0.6, { y: -2 }], [2.3, { y: -2 }], [2.6, { y: 0 }]],
        body: [[0, { sx: 1, sy: 1, r: 0 }], [0.5, { r: -3 }], [2.3, { r: -3 }], [2.4, { sx: 1, sy: 1 }], [2.55, { sx: 1.05, sy: 0.96, r: 0 }, "out"], [2.9, { sx: 1, sy: 1 }, "el"]]
      },
      slots: { holdL: [[0, "towel"], [3.4, "-"]], holdR: [[0.05, "bottle"], [3, "-"]], eyes: [[0.6, "closed"], [2.45, "happy"], [3, "open"]], mouth: [[0.55, "o"], [2.5, "open"], [3, "smile"]] },
      draw: { armR: [[0.15, "front"], [2.65, "back"]] },
      events: [[0.75, "sfx", "gulp"], [1.15, "sfx", "gulp"], [1.55, "sfx", "gulp"], [1.95, "sfx", "gulp"], [2.45, "sfx", "refresh"], [2.5, "fx", "sparkleFace"]]
    });
    R.add("think", {
      dur: 3,
      next: "idle",
      bones: {
        scene: [[0, { a: 0, y: 6 }], [0.25, { a: 1, y: 0 }, "out"], [2.7, { a: 1 }], [3, { a: 0 }]],
        legR: [[0, { r: 0 }], [0.2, { r: 0 }], [0.45, { r: -44 }, "back"], [2.6, { r: -44 }], [2.95, { r: 0 }]],
        footR: [[0, { r: 0 }], [0.2, { r: 0 }], [0.45, { r: 44 }, "back"], [2.6, { r: 44 }], [2.95, { r: 0 }]],
        armL: [[0, { r: 0 }], [0.4, { r: -89.7 }, "back"], [2.6, { r: -89.7 }], [3, { r: 0 }]],
        foreL: [[0, { r: 0 }], [0.45, { r: -53.5 }], [2.65, { r: -53.5 }], [3, { r: 0 }]],
        face: [[0, { x: 0, y: 0 }], [0.5, { x: 5, y: -3 }], [2.6, { x: 5, y: -3 }], [3, { x: 0, y: 0 }]],
        pupils: [[0, { x: 0, y: 0 }], [0.5, { x: 4, y: -5 }], [1.4, { x: 4, y: -5 }], [1.6, { x: -3, y: -4 }], [2.4, { x: -3, y: -4 }], [2.8, { x: 0, y: 0 }]],
        browR: [[0, { y: 0 }], [0.5, { y: -7 }], [2.6, { y: -7 }], [3, { y: 0 }]],
        browL: [[0, { r: 0 }], [0.5, { r: 8 }], [2.6, { r: 8 }], [3, { r: 0 }]],
        body: [[0, { r: 0 }], [0.5, { r: -4 }], [2.6, { r: -4 }], [3, { r: 0 }]],
        extra: [[0.3, { y: 8, sx: 0.4, sy: 0.4 }], [0.6, { y: 0, sx: 1, sy: 1 }, "back"], [1.6, { y: -3 }], [2.6, { y: 0 }]]
      },
      slots: { scene: [[0, "box"], [2.98, "-"]], extra: [[0.3, "think"], [2.6, "-"]], mouth: [[0.3, "smirk"]] },
      draw: { armL: [[0.1, "front"], [2.85, "back"]] },
      events: [[0.3, "sfx", "ponder"]]
    });
    R.add("worry", {
      dur: 2.4,
      next: "idle",
      bones: {
        body: [[0, { x: 0, sy: 1 }], [0.1, { x: -2.5, sy: 0.97 }], [0.2, { x: 2.5 }], [0.3, { x: -2.5 }], [0.4, { x: 2.5 }], [0.5, { x: -2 }], [0.6, { x: 2 }], [0.7, { x: 0 }], [2, { x: 0, sy: 0.97 }], [2.4, { x: 0, sy: 1 }]],
        browL: [[0, { r: 0 }], [0.2, { r: -32, y: -3 }], [2, { r: -32, y: -3 }], [2.4, { r: 0, y: 0 }]],
        browR: [[0, { r: 0 }], [0.2, { r: 32, y: -3 }], [2, { r: 32, y: -3 }], [2.4, { r: 0, y: 0 }]],
        armL: [[0, { r: 0 }], [0.3, { r: -77.4 }], [2, { r: -77.4 }], [2.4, { r: 0 }]],
        foreL: [[0, { r: 0 }], [0.35, { r: -7.4 }], [0.6, { r: -0.4 }], [0.9, { r: -10.4 }], [1.2, { r: -0.4 }], [1.5, { r: -10.4 }], [2.05, { r: -7.4 }], [2.4, { r: 0 }]],
        armR: [[0, { r: 0 }], [0.3, { r: 77.4 }], [2, { r: 77.4 }], [2.4, { r: 0 }]],
        foreR: [[0, { r: 0 }], [0.35, { r: 7.4 }], [0.6, { r: 0.4 }], [0.9, { r: 10.4 }], [1.2, { r: 0.4 }], [1.5, { r: 10.4 }], [2.05, { r: 7.4 }], [2.4, { r: 0 }]],
        extra: [[0.2, { y: -6 }], [1.8, { y: 16 }, "in"]],
        pupils: [[0, { x: 0 }], [0.3, { x: -3 }], [0.9, { x: 3 }], [1.5, { x: -3 }], [2, { x: 0 }]]
      },
      slots: { extra: [[0.2, "sweat"], [1.9, "-"]], mouth: [[0.1, "frown"]] },
      draw: { armL: [[0.1, "front"], [2.3, "back"]], armR: [[0.1, "front"], [2.3, "back"]] },
      events: [[0.08, "sfx", "uhoh"]]
    });
    R.add("sleep", { dur: 3.4, loop: true, bones: {
      body: [[0, { sx: 1, sy: 1, r: 4 }], [1.1, { sx: 1.01, sy: 1.025, r: 4 }], [3.4, { sx: 1, sy: 1, r: 4 }]],
      face: [[0, { y: 3 }], [3.4, { y: 3 }]],
      armL: [[0, { r: -6 }], [3.4, { r: -6 }]],
      armR: [[0, { r: 6 }], [3.4, { r: 6 }]],
      browL: [[0, { r: -34, y: 3 }], [3.4, { r: -34, y: 3 }]],
      browR: [[0, { r: 34, y: 3 }], [3.4, { r: 34, y: 3 }]],
      bubble: [[0, { sx: 0.9, sy: 0.9 }], [1.1, { sx: 0.2, sy: 0.2 }], [1.3, { sx: 0.25, sy: 0.25 }], [3.2, { sx: 1.05, sy: 1.05 }, "out"], [3.4, { sx: 0.9, sy: 0.9 }]],
      extra: [[0, { y: 4, a: 0.8 }], [1.7, { y: -5, a: 1 }], [3.4, { y: 4, a: 0.8 }]]
    }, slots: { eyes: [[0, "closed"]], mouth: [[0, "o"]], extra: [[0, "zzz"]] }, events: [[0.05, "sfx", "snore"]] });
    R.add("equip", {
      dur: 1.3,
      next: "idle",
      bones: {
        gear: [[0, { y: -120, a: 0 }], [0.06, { a: 1 }], [0.45, { y: 0 }, "in"], [0.58, { y: -10 }, "out"], [0.72, { y: 0 }, "in"]],
        body: [[0, { sx: 1, sy: 1 }], [0.45, { sx: 1, sy: 1 }], [0.52, { sx: 1.07, sy: 0.94 }, "out"], [0.95, { sx: 1, sy: 1 }, "el"]],
        pupils: [[0, { y: -6 }], [0.4, { y: -6 }], [0.6, { y: 0 }]]
      },
      slots: { gear: [[0, "band"]], eyes: [[0.5, "happy"], [1.2, "open"]], mouth: [[0.5, "open"], [1.2, "smile"]] },
      events: [[0.45, "sfx", "tink"], [0.5, "fx", "sparkleAcc"]]
    });
    R.add("tap", { dur: 0.95, next: "idle", bones: {
      body: [[0, { sx: 1, sy: 1 }], [0.08, { sx: 1.12, sy: 0.88 }, "out"], [0.55, { sx: 1, sy: 1 }, "el"]],
      handle: [[0, { r: 0 }], [0.1, { r: 7 }], [0.7, { r: 0 }, "el"]]
    }, slots: { eyes: [[0, "happy"], [0.8, "open"]], mouth: [[0, "open"], [0.8, "smile"]] }, events: [[0, "sfx", "tink"], [0.02, "sfx", "squish"], [0.05, "fx", "hearts"]] });
  }
  return __toCommonJS(stdin_exports);
})();
