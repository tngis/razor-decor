import { packRows } from "./atlas";
import { distanceField, soften } from "./distance-field";
import { FRAGMENT, RINGS, TRIANGLE, VERTEX } from "./shader";

/**
 * `fill` a whole button, `rim` only its outline, `text` the letters inside the
 * element, `pool` an open surface with no edge.
 */
export type LiquidKind = "fill" | "rim" | "text" | "pool";

const KIND_ID: Record<LiquidKind, number> = { fill: 0, rim: 1, text: 2, pool: 3 };
/** Room around the element for the outline to swell into, CSS pixels. */
const BLEED: Record<LiquidKind, number> = { fill: 4, rim: 4, text: 2, pool: 0 };
const SPEED: Record<LiquidKind, number> = { fill: 1.5, rim: 1.6, text: 1.5, pool: 0.75 };
/** How far from the element the pointer starts to pull on it, CSS pixels. */
const REACH = 44;
/** After a push the metal comes to rest in about five seconds. */
const SETTLE_S = 1.35;
const RING_LIFE_S = 1.4;
/** Most pixels one surface may have: past this it is drawn smaller and stretched. */
const MAX_PIXELS = 1_000_000;
/** Slower than this per frame on average, in milliseconds, and the metal stands still from then on. */
const TOO_SLOW = 40;
/** Surfaces drawn in one pass. All of a long page together could outgrow the largest sheet a phone can hold. */
const PER_SHEET = 12;

type Ring = { x: number; y: number; age: number; strength: number };

type Surface = {
  kind: LiquidKind;
  canvas: HTMLCanvasElement;
  out: CanvasRenderingContext2D;
  /** The canvas's parent: its box and corners are the shape. */
  host: HTMLElement;
  /** What is pressed: the host, or the link or button around it. */
  target: HTMLElement;
  width: number;
  height: number;
  scale: number;
  radius: number;
  tone: [number, number];
  /** `text` only: half the thickness of a stroke, CSS pixels. */
  stroke: number;
  seed: number;
  flow: number;
  /** Where the speed is heading, and the speed itself: 0 at rest, 1 in full flow. */
  push: number;
  energy: number;
  pointer: { x: number; y: number; strength: number };
  rings: Ring[];
  visible: boolean;
  /** The plain look has been on screen: fade in over it. */
  late: boolean;
  /** `text` only: distance and coverage of the letters. */
  field: { data: Float32Array<ArrayBuffer>; width: number; height: number; texture: WebGLTexture | null } | null;
};

type Uniforms = Record<string, WebGLUniformLocation | null>;

const UNIFORMS = ["uKind", "uOrigin", "uScale", "uCanvas", "uHalf", "uRadius", "uEdge", "uFlow", "uSeed", "uView", "uPointer", "uRing", "uTone", "uField"];

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);

/** A disabled button is set metal: nothing moves it. */
const isCold = (s: Surface) => s.target.matches(":disabled, [aria-disabled=true]");

/**
 * Draws every liquid surface on the page with one WebGL context: browsers
 * allow only a handful, and a page can have dozens of buttons. Whatever is on
 * screen goes onto one hidden sheet in a single pass, and each element's own 2D
 * canvas gets its piece.
 *
 * Nothing runs at rest. A pointer nearby, a press, scrolling or an element
 * coming into view sets the metal flowing, and it settles by itself.
 */
class LiquidEngine {
  private readonly sheet: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  /** Where the shader takes its values. Null while there is none to draw with: before it is compiled, or after the context is lost. */
  private at: Uniforms | null = null;
  private readonly surfaces = new Map<Element, Surface>();
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  private readonly sight: IntersectionObserver;
  private readonly size: ResizeObserver;
  private raf = 0;
  private last = 0;
  /** Time between frames, averaged over about a second. */
  private lag = 0;
  private count = 0;
  private dpr = window.devicePixelRatio;
  private mouse: { x: number; y: number; over: Node | null; moved: boolean } | null = null;
  private scrolled = false;

  constructor(gl: WebGL2RenderingContext, sheet: HTMLCanvasElement) {
    this.gl = gl;
    this.sheet = sheet;
    this.sight = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const s = this.surfaces.get(e.target);
        if (!s || s.visible === e.isIntersecting) continue;
        s.visible = e.isIntersecting;
        if (s.visible) this.stir(s, 1);
      }
    });
    this.size = new ResizeObserver((entries) => {
      const changed = entries.map((e) => this.surfaces.get(e.target)).filter((s) => s !== undefined);
      this.draw(changed.filter((s) => this.measure(s)));
    });
    sheet.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.at = null;
      this.stop();
      // The pictures may be gone as well, and a label with nothing behind it cannot be read.
      for (const s of this.surfaces.values()) delete s.canvas.dataset.live;
    });
    sheet.addEventListener("webglcontextrestored", () => this.compile());
    this.compile();
    this.listen();
  }

  /** Takes over a canvas inside the element it should cover. `late`: the plain look has already been on screen. Returns the way to undo it. */
  add(canvas: HTMLCanvasElement, kind: LiquidKind, late: boolean): () => void {
    const host = canvas.parentElement;
    const out = canvas.getContext("2d");
    if (!host || !out) return () => undefined;
    const seed = (this.count++ * 0.618) % 1;
    const s: Surface = {
      kind,
      canvas,
      out,
      host,
      target: host.closest<HTMLElement>("a, button, label") ?? host,
      width: 0,
      height: 0,
      scale: 1,
      radius: 0,
      tone: [0, 1],
      stroke: 0,
      seed,
      flow: seed * 20,
      push: 1,
      energy: 1,
      pointer: { x: 0, y: 0, strength: 0 },
      rings: [],
      visible: true,
      late: late || !this.at,
      field: null,
    };
    this.surfaces.set(host, s);
    const start = () => {
      if (this.surfaces.get(host) !== s) return;
      this.measure(s);
      this.draw([s]);
      this.size.observe(host);
      this.sight.observe(host);
      this.wake();
    };
    // Letters are traced from the page's own font, so it has to be there first.
    if (kind === "text" && document.fonts.status !== "loaded") void document.fonts.ready.then(start);
    else start();
    return () => {
      this.surfaces.delete(host);
      this.size.unobserve(host);
      this.sight.unobserve(host);
      if (s.field?.texture) this.gl.deleteTexture(s.field.texture);
    };
  }

  /** Compiles off the main thread where the browser can, so the page never waits for the driver. */
  private compile() {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    const check = () => {
      // The context was lost meanwhile: a new program is on its way.
      if (!gl.isProgram(program)) return;
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
        window.setTimeout(check, 30);
        return;
      }
      // Nothing more on failure: every element keeps its plain silver.
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(TRIANGLE), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.at = Object.fromEntries(UNIFORMS.map((u) => [u, gl.getUniformLocation(program, u)]));
      for (const s of this.surfaces.values()) {
        s.push = 1;
        if (s.field) s.field.texture = null;
      }
      this.draw([...this.surfaces.values()]);
      this.wake();
    };
    check();
  }

  private listen() {
    const passive = { passive: true, capture: true };
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      this.mouse = { x: e.clientX, y: e.clientY, over: e.target as Node | null, moved: true };
      this.wake();
    }, passive);
    document.documentElement.addEventListener("pointerleave", () => {
      this.mouse = null;
      this.wake();
    });
    window.addEventListener("pointerdown", (e) => {
      for (const s of this.under(e.target)) {
        const box = s.host.getBoundingClientRect();
        this.ring(s, e.clientX - box.left - box.width / 2, box.top + box.height / 2 - e.clientY);
      }
    }, passive);
    // A click with no pointer behind it: Enter, Space or a screen reader.
    window.addEventListener("click", (e) => {
      if (e.detail === 0) for (const s of this.under(e.target)) this.ring(s, 0, 0);
    }, passive);
    window.addEventListener("focusin", (e) => {
      for (const s of this.under(e.target)) this.stir(s, 0.8);
    }, passive);
    window.addEventListener("scroll", () => {
      this.scrolled = true;
      this.wake();
    }, passive);
    document.addEventListener("visibilitychange", () => (document.hidden ? this.stop() : this.wake()));
    // The theme. Drawn straight away: its switch takes a picture of the page before the next frame.
    new MutationObserver(() => {
      const all = [...this.surfaces.values()];
      for (const s of all) this.tint(s, getComputedStyle(s.host));
      this.draw(all);
    }).observe(document.documentElement, { attributeFilter: ["class"] });
    // Zoom, or a move to another screen. Not every resize: a phone sends those while its address bar slides away.
    window.addEventListener("resize", () => {
      if (window.devicePixelRatio === this.dpr) return;
      this.dpr = window.devicePixelRatio;
      this.draw([...this.surfaces.values()].filter((s) => this.measure(s, true)));
    });
    this.calm.addEventListener("change", () => (this.calm.matches ? this.stop() : this.wake()));
  }

  private under(target: EventTarget | null) {
    return [...this.surfaces.values()].filter((s) => s.visible && s.target.contains(target as Node) && !isCold(s));
  }

  private stir(s: Surface, push: number) {
    s.push = Math.max(s.push, push);
    this.wake();
  }

  private ring(s: Surface, x: number, y: number) {
    if (this.still) return;
    const reachX = s.width / 2;
    const reachY = s.height / 2;
    s.rings = [...s.rings, { x: Math.min(Math.max(x, -reachX), reachX), y: Math.min(Math.max(y, -reachY), reachY), age: 0, strength: 1 }].slice(-RINGS);
    this.stir(s, 1);
  }

  /** Asked for by the visitor, or a device that cannot keep up: better still metal than a page that scrolls badly. */
  private get still() {
    return this.calm.matches || this.lag > TOO_SLOW;
  }

  private wake() {
    if (this.raf || !this.at || document.hidden || this.still) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private readonly frame = (now: number) => {
    // 60 a second is plenty: skip every other frame of a 120 Hz screen.
    if (now - this.last < 12) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    // One long wait is the page being busy, so it counts for little.
    this.lag += (Math.min(now - this.last, 100) - this.lag) * 0.02;
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    const moving: Surface[] = [];
    for (const s of this.surfaces.values()) if (s.visible && this.step(s, dt)) moving.push(s);
    this.scrolled = false;
    if (this.mouse) this.mouse.moved = false;
    this.draw(moving);
    this.raf = moving.length && !this.still ? requestAnimationFrame(this.frame) : 0;
  };

  /** Moves one surface on by `dt` seconds. False once it is at rest. */
  private step(s: Surface, dt: number): boolean {
    let pull = 0;
    if (this.mouse && !isCold(s)) {
      const box = s.host.getBoundingClientRect();
      const x = this.mouse.x - box.left - box.width / 2;
      const y = box.top + box.height / 2 - this.mouse.y;
      const away = Math.hypot(Math.max(Math.abs(x) - box.width / 2, 0), Math.max(Math.abs(y) - box.height / 2, 0));
      const near = clamp01(1 - away / REACH);
      pull = near * near;
      if (this.mouse.moved && (pull > 0 || s.target.contains(this.mouse.over))) s.push = Math.max(s.push, 0.55 + 0.45 * pull);
      // Follows with a lag, like something thick; starts where the pointer is.
      const follow = s.pointer.strength < 0.02 ? 1 : 1 - Math.exp(-dt * 13);
      if (pull > 0) {
        s.pointer.x += (x - s.pointer.x) * follow;
        s.pointer.y += (y - s.pointer.y) * follow;
      }
    }
    if (this.scrolled) s.push = Math.max(s.push, 0.7);
    // Sending a form: it keeps flowing until the answer comes.
    if (s.target.getAttribute("aria-busy") === "true") s.push = 1;
    s.push *= Math.exp(-dt / SETTLE_S);
    s.energy += (s.push - s.energy) * (1 - Math.exp(-dt * 7));
    s.flow += dt * s.energy * SPEED[s.kind];
    const lean = pull - s.pointer.strength;
    s.pointer.strength += lean * (1 - Math.exp(-dt * 9));
    for (const r of s.rings) r.age += dt;
    s.rings = s.rings.filter((r) => r.age < RING_LIFE_S);
    return s.push > 0.015 || s.energy > 0.015 || s.rings.length > 0 || Math.abs(lean) > 0.01;
  }

  /** Outlines and letters stand on the page itself, so how dark and light they get depends on the theme (globals.css). */
  private tint(s: Surface, style: CSSStyleDeclaration) {
    if (s.kind !== "rim" && s.kind !== "text") return;
    s.tone = [parseFloat(style.getPropertyValue("--metal-dark")) || 0, parseFloat(style.getPropertyValue("--metal-light")) || 1];
  }

  /** Reads the element's box, corners and tone. False if nothing changed. */
  private measure(s: Surface, force = false): boolean {
    const { host, canvas, kind } = s;
    const width = host.offsetWidth;
    const height = host.offsetHeight;
    if (!force && width === s.width && height === s.height) return false;
    s.width = width;
    s.height = height;
    if (!width || !height) return false;
    const style = getComputedStyle(host);
    const bleed = BLEED[kind];
    const boxWidth = width + bleed * 2;
    const boxHeight = height + bleed * 2;
    const fit = Math.sqrt(MAX_PIXELS / (boxWidth * boxHeight));
    // Letters keep the screen's own pixels to stay sharp. The soft pool can do with fewer, thin outlines need at least two.
    s.scale = Math.min(kind === "text" ? this.dpr : kind === "pool" ? Math.min(this.dpr, 1.5) : Math.max(this.dpr, 2), fit);
    s.radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, width / 2, height / 2);
    this.tint(s, style);
    canvas.width = Math.round(boxWidth * s.scale);
    canvas.height = Math.round(boxHeight * s.scale);
    // Placed from inside the border, but the shape is the outside of it.
    canvas.style.left = `${-bleed - (parseFloat(style.borderLeftWidth) || 0)}px`;
    canvas.style.top = `${-bleed - (parseFloat(style.borderTopWidth) || 0)}px`;
    canvas.style.width = `${canvas.width / s.scale}px`;
    canvas.style.height = `${canvas.height / s.scale}px`;
    if (kind === "text") this.trace(s, style);
    return true;
  }

  /** Draws the element's letters where the browser put them and measures how far each pixel is from their edge. */
  private trace(s: Surface, style: CSSStyleDeclaration) {
    const { width, height } = s.canvas;
    const pen = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true });
    if (!pen) return;
    pen.scale(s.scale, s.scale);
    s.stroke = parseFloat(style.fontSize) * 0.085;
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const box = s.host.getBoundingClientRect();
    const range = document.createRange();
    const walker = document.createTreeWalker(s.host, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue ?? "";
      for (let i = 0; i < text.length; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const at = range.getBoundingClientRect();
        const font = pen.measureText(text[i]);
        const ascent = (at.height * font.fontBoundingBoxAscent) / (font.fontBoundingBoxAscent + font.fontBoundingBoxDescent);
        pen.fillText(text[i], at.left - box.left + BLEED.text, at.top - box.top + ascent + BLEED.text);
      }
    }
    const pixels = pen.getImageData(0, 0, width, height).data;
    const alpha = new Uint8Array(width * height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
    const distance = soften(distanceField(alpha, width, height), width, height, Math.ceil((parseFloat(style.fontSize) * s.scale) / 20));
    const data = new Float32Array(width * height * 2);
    for (let i = 0; i < distance.length; i++) {
      data[i * 2] = distance[i] / s.scale;
      data[i * 2 + 1] = alpha[i] / 255;
    }
    if (s.field?.texture) this.gl.deleteTexture(s.field.texture);
    s.field = { data, width, height, texture: null };
  }

  private bindField(field: NonNullable<Surface["field"]>) {
    const { gl } = this;
    if (field.texture) {
      gl.bindTexture(gl.TEXTURE_2D, field.texture);
      return;
    }
    field.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, field.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, field.width, field.height, 0, gl.RG, gl.FLOAT, field.data);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    }
  }

  /** With `data-live` the element drops its plain look (globals.css), so only once the canvas covers it. */
  private show(s: Surface) {
    const { canvas } = s;
    if (canvas.dataset.live !== undefined || canvas.getAnimations().length) return;
    const live = () => {
      if (this.at) canvas.dataset.live = "";
    };
    if (s.late && s.kind !== "text") canvas.animate({ opacity: [0, 1] }, 450).finished.then(live, () => undefined);
    else live();
  }

  private draw(list: Surface[]) {
    if (!this.at) return;
    const drawn = list.filter((s) => s.width && s.height && (s.kind !== "text" || s.field));
    for (let i = 0; i < drawn.length; i += PER_SHEET) this.pass(drawn.slice(i, i + PER_SHEET), this.at);
  }

  private pass(drawn: Surface[], at: Uniforms) {
    const { gl, sheet } = this;
    const { width, height, slots } = packRows(drawn.map((s) => s.canvas));
    if (sheet.width < width) sheet.width = width;
    if (sheet.height < height) sheet.height = height;
    drawn.forEach((s, i) => {
      const { canvas, scale, kind, pointer } = s;
      const x = slots[i].x;
      const y = sheet.height - slots[i].y - canvas.height;
      const box = s.host.getBoundingClientRect();
      gl.viewport(x, y, canvas.width, canvas.height);
      gl.uniform1i(at.uKind, KIND_ID[kind]);
      gl.uniform2f(at.uOrigin, x, y);
      gl.uniform1f(at.uScale, scale);
      gl.uniform2f(at.uCanvas, canvas.width / scale, canvas.height / scale);
      gl.uniform2f(at.uHalf, s.width / 2, s.height / 2);
      gl.uniform1f(at.uRadius, s.radius);
      gl.uniform1f(at.uEdge, kind === "text" ? s.stroke : Math.min(8, s.width * 0.3, s.height * 0.3));
      gl.uniform1f(at.uFlow, s.flow);
      gl.uniform1f(at.uSeed, s.seed);
      gl.uniform2f(at.uView, ((box.left + box.width / 2) / window.innerWidth) * 2 - 1, 1 - ((box.top + box.height / 2) / window.innerHeight) * 2);
      gl.uniform3f(at.uPointer, pointer.x, pointer.y, pointer.strength);
      const rings = new Float32Array(RINGS * 4);
      s.rings.forEach((r, j) => rings.set([r.x, r.y, r.age, r.strength], j * 4));
      gl.uniform4fv(at.uRing, rings);
      gl.uniform2f(at.uTone, s.tone[0], s.tone[1]);
      if (s.field) this.bindField(s.field);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    // In the same task: the sheet's pixels are gone once the browser takes over.
    drawn.forEach((s, i) => {
      s.out.globalCompositeOperation = "copy";
      s.out.drawImage(sheet, slots[i].x, slots[i].y, s.canvas.width, s.canvas.height, 0, 0, s.canvas.width, s.canvas.height);
      this.show(s);
    });
  }
}

let engine: LiquidEngine | null | undefined;

/** The page's one engine. Null without WebGL 2, or where it would run on the processor. */
export function getEngine(): LiquidEngine | null {
  if (engine !== undefined) return engine;
  const sheet = document.createElement("canvas");
  const gl = sheet.getContext("webgl2", {
    antialias: false,
    depth: false,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  engine = gl ? new LiquidEngine(gl, sheet) : null;
  return engine;
}
