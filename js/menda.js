/* ---------- page: scroll choreography, services state, clocks (runs with or without WebGL) ---------- */
const SCROLL = { p: 0, pRaw: 0, p2: 0, covered: false };
(() => {
  const hero = document.getElementById("hero");
  const page = document.getElementById("page");
  const rows = [...document.querySelectorAll(".svc__row")];
  let lastHero = "", lastPage = "", lastP = "", raf = 0;

  // runs on scroll/resize and keeps going only while something is still settling (no idle loop)
  function tick() {
    raf = 0;
    // read all layout first, then write: one layout per frame
    const vh = innerHeight;
    const top = page.getBoundingClientRect().top;
    let best = null, bd = Infinity;             // service row nearest the middle of the screen is "on"
    for (const r of rows) {
      const rr = r.getBoundingClientRect();
      const d = Math.abs(rr.top + rr.height / 2 - vh / 2);
      if (d < bd) { bd = d; best = r; }
    }

    // hero 1 → hero 2 over the first ~0.9 screens of scroll
    SCROLL.pRaw = Math.min(1, Math.max(0, scrollY / (vh * 0.9)));
    SCROLL.p += (SCROLL.pRaw - SCROLL.p) * 0.12;
    if (Math.abs(SCROLL.pRaw - SCROLL.p) < 1e-4) SCROLL.p = SCROLL.pRaw;
    const pStr = SCROLL.p.toFixed(4);
    if (pStr !== lastP) hero.style.setProperty("--p", lastP = pStr);

    // body slides over the hero (21st "hero scroll animation", in vanilla)
    const p2 = Math.min(1, Math.max(0, 1 - top / vh));
    SCROLL.p2 = p2; SCROLL.covered = top <= 0;
    const h = p2 > 0 ? `scale(${1 - 0.2 * p2}) rotate(${-5 * p2}deg)` : "";
    const b = p2 < 1 ? `scale(${0.8 + 0.2 * p2}) rotate(${5 * (1 - p2)}deg)` : "";
    const moved = h !== lastHero || b !== lastPage;
    if (h !== lastHero) hero.style.transform = lastHero = h;
    if (b !== lastPage) page.style.transform = lastPage = b;
    page.classList.toggle("is-covered", top <= 0);
    page.classList.toggle("is-scrolled", top < -8);
    rows.forEach(r => r.classList.toggle("is-on", r === best));

    // the body's own transform moves what we measure, so keep going until it settles too
    if (SCROLL.p !== SCROLL.pRaw || moved) request();
  }
  const request = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", request);
  addEventListener("load", request);            // fonts/images can shift the rows
  request();


  // email address: assembled here so address-harvesting bots reading the raw HTML/JS don't find it
  const MAIL = ["hola", "menda.agency"].join(String.fromCharCode(64));
  document.querySelectorAll("[data-mail]").forEach(a => a.href = "mailto:" + MAIL);
  document.querySelectorAll("[data-mail-text]").forEach(b => b.textContent = MAIL);

  // contact form → /api/contact (Vercel function), result shown inline under the button
  const form = document.getElementById("contact-form");
  const status = document.getElementById("form-status");
  const sendBtn = form.querySelector("button[type=submit]");
  const opened = Date.now();                    // bots submit instantly; the server checks this
  const ICON = {
    ok: '<path d="M4.6 8.3l2.2 2.2 4.6-4.8" />',
    err: '<path d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" />',
  };
  let shown = null;
  const show = kind => {
    shown = kind;
    status.hidden = !kind;
    if (!kind) return;
    const text = mendaI18n.t(kind === "ok" ? "form.ok" : "form.err").replace("{mail}", `<a href="mailto:${MAIL}">${MAIL}</a>`);
    status.className = `form__status is-${kind}`;
    status.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" />${ICON[kind]}</svg><span>${text}</span>`;
  };
  document.addEventListener("menda:lang", () => show(shown));

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    show(null);
    sendBtn.disabled = true;
    const data = Object.fromEntries(new FormData(form));
    try {
      const r = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, t: Date.now() - opened }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset();
      show("ok");
    } catch (_) {
      show("err");
    } finally {
      sendBtn.disabled = false;
    }
  });

  // live clocks (placeholder copy)
  const times = [...document.querySelectorAll("time[data-tz]")];
  // English: 02:05 PM · Spanish: 14:05
  const fmt = tz => document.documentElement.lang === "es"
    ? new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false, ...(tz ? { timeZone: tz } : {}) })
    : new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: true, ...(tz ? { timeZone: tz } : {}) });
  const clocks = () => times.forEach(t => t.textContent = fmt(t.dataset.tz).format(new Date()));
  clocks(); setInterval(clocks, 15000);
  document.addEventListener("menda:lang", clocks);
})();

// Reduced motion (an OS setting: Windows "animation effects" off, macOS "reduce motion") slows things down
// instead of stopping them: constant loops run at this fraction of their speed, scroll-driven extras are off.
const CALM_MOTION = .35;

/* ---------- hover reel on the services (desktop + mouse only) ---------- */
// Per service: a list of shots. An image path (e.g. "assets/reel/branding-01.webp", 4:3) shows that
// image; any other text is a placeholder caption over the TV-static loop ("\n" breaks the line).
// With more than one shot, the frame rolls through them on its own while the cursor stays on the row.
const REEL = {
  branding:    ["We're still\ntuning in", "Don't change\nthe channel", "Stay tuned,\nMore soon"],
  websites:    ["Don't change\nthe channel", "Stay tuned,\nMore soon", "We're still\ntuning in"],
  experiences: ["Stay tuned,\nMore soon", "We're still\ntuning in", "Don't change\nthe channel"],
};
(() => {
  const svc = document.getElementById("svc");
  const thumb = document.getElementById("reel");
  if (!svc || !thumb || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const strip = thumb.querySelector(".reel__strip");
  const rows = [...svc.querySelectorAll(".svc__row")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CYCLE = 1600;                          // ms per shot while resting on a row (time to read a caption)

  // build the strip; remember where each row's shots start
  const start = [], count = [];
  rows.forEach((row, i) => {
    const shots = REEL[row.dataset.reel] || [""];
    start[i] = strip.children.length; count[i] = shots.length;
    shots.forEach((v, j) => {
      const shot = document.createElement("div");
      shot.className = "reel__shot";
      if (/\.(webp|avif|jpe?g|png|gif)$/i.test(v)) {
        const img = new Image(); img.src = v; img.alt = ""; img.decoding = "async";
        shot.appendChild(img);
      } else if (v) {
        const cap = document.createElement("span");
        cap.className = "reel__cap";
        v.split("\n").forEach((line, k) => { if (k) cap.appendChild(document.createElement("br")); cap.append(line); });
        shot.appendChild(cap);
      }
      strip.appendChild(shot);
    });
  });

  const s = { x: 0, y: 0, tx: 0, ty: 0, rot: 0, raf: 0, placed: false, open: false,
              row: -1, sub: 0, timer: 0, cx: 0, cy: 0 };

  // the static loop: fetched when the services get near, played only while the frame is open
  const vid = thumb.querySelector(".reel__bg");
  let pauseT = 0, zapT = 0;
  new IntersectionObserver((es, io) => {
    if (es.some(e => e.isIntersecting)) { vid.preload = "auto"; vid.load(); io.disconnect(); }
  }, { rootMargin: "600px 0px" }).observe(svc);
  const zap = () => {                          // a short burst of interference on every change of channel
    if (reduced) return;
    thumb.classList.add("is-zap"); clearTimeout(zapT);
    zapT = setTimeout(() => thumb.classList.remove("is-zap"), 110);
  };

  const roll = () => { zap(); strip.style.translate = `${-100 * (start[s.row] + s.sub)}% 0`; };
  const setRow = i => {
    if (i === s.row && s.open) return;
    s.row = i; s.sub = 0; roll();
    clearInterval(s.timer);
    if (count[i] > 1 && !reduced) s.timer = setInterval(() => { s.sub = (s.sub + 1) % count[i]; roll(); }, CYCLE);
  };
  const open = i => {
    setRow(i);
    if (s.open) return;
    s.open = true; thumb.setAttribute("data-open", "");
    clearTimeout(pauseT);
    if (!reduced) vid.play().catch(() => {});
  };
  const close = () => {
    if (!s.open) return;
    s.open = false; s.placed = false; clearInterval(s.timer);
    thumb.removeAttribute("data-open");
    clearTimeout(pauseT); pauseT = setTimeout(() => vid.pause(), 400);   // after the fade-out
  };

  // the frame chases the pointer with an eased lerp (and tilts a little with speed), then sleeps
  const write = () => { thumb.style.translate = `${s.x}px ${s.y}px`; thumb.style.rotate = `${s.rot}deg`; };
  const tick = () => {
    s.raf = 0;
    const k = reduced ? 1 : 0.16;
    const dx = s.tx - s.x;
    s.x += dx * k; s.y += (s.ty - s.y) * k;
    s.rot += (Math.max(-6, Math.min(6, dx * 0.04)) - s.rot) * 0.18;
    write();
    if (Math.abs(dx) + Math.abs(s.ty - s.y) + Math.abs(s.rot) > 0.3) s.raf = requestAnimationFrame(tick);
  };
  const aim = (cx, cy) => {
    const r = svc.getBoundingClientRect();
    const k = r.width / svc.offsetWidth || 1;   // the body may still be scaled while it slides in
    const w = thumb.offsetWidth, h = thumb.offsetHeight;
    s.tx = Math.max(0, Math.min(svc.offsetWidth - w, (cx - r.left) / k - w / 2));
    s.ty = (cy - r.top) / k - h / 2;
    if (!s.placed) { s.x = s.tx; s.y = s.ty; s.rot = 0; s.placed = true; write(); }
    if (!s.raf) s.raf = requestAnimationFrame(tick);
  };
  const rowAt = cy => rows.findIndex(row => { const r = row.getBoundingClientRect(); return cy >= r.top && cy < r.bottom; });

  svc.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    s.cx = e.clientX; s.cy = e.clientY;
    const i = rowAt(e.clientY);
    if (i < 0) return close();
    open(i); aim(e.clientX, e.clientY);
  });
  svc.addEventListener("pointerleave", close);
  // scrolling moves the rows under a still cursor: keep the frame and the active row in step
  addEventListener("scroll", () => {
    if (!s.open) return;
    const r = svc.getBoundingClientRect();
    const i = rowAt(s.cy);
    if (i < 0 || s.cx < r.left || s.cx > r.right) return close();
    open(i); aim(s.cx, s.cy);
  }, { passive: true });
})();

/* ---------- hero WebGL ---------- */
// Performance knobs. To go back to the original look/cost: FBM_OCTAVES = 5, ADAPTIVE_DPR = false.
const HERO_PERF = {
  FBM_OCTAVES: 3,       // noise layers in the background drift (was 5; layers 4–5 are barely visible)
  ADAPTIVE_DPR: true,   // lower the render resolution step by step if the device can't hold ~50fps
  MAX_DPR: 1.75,        // sharpest the hero ever renders
  MIN_DPR: 1.0,         // never below this (keeps the type crisp)
};
(() => {
  const canvas = document.getElementById("gl");
  const hero = document.getElementById("hero");
  const root = document.documentElement;
  // failIfMajorPerformanceCaveat: no context when WebGL would run in software (no GPU / GPU blocklisted).
  // The shader then costs 150–500ms of CPU per frame and freezes the page: show the static hero instead.
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false, failIfMajorPerformanceCaveat: true });
  const dbg = gl && gl.getExtension("WEBGL_debug_renderer_info");
  const software = dbg && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
  // leave frame zero (.boot, set in <head>) in the same task: no paint ever sees the type without a path
  root.classList.add(!gl || software ? "no-webgl" : "gl-text");
  root.classList.remove("boot");
  if (!gl || software) return;
  let dead = false;
  const fail = () => { dead = true; root.classList.add("no-webgl"); root.classList.remove("gl-text"); canvas.style.display = "none"; };

  const vert = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }
  `;

  const frag = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform vec2  uRes;
    uniform vec2  uImg;
    uniform float uTime;
    uniform vec2  uMouse;     // 0..1, y up
    uniform float uLight;
    uniform float uIntro;
    uniform float uAmt;
    uniform sampler2D uText;  // screen-space type: G = handwriting (hero 1), B = statement (hero 2)
    uniform sampler2D uLogo;  // MENDA, alpha
    uniform float uLogoV;     // fraction of uLogo's height the logo occupies
    uniform vec4  uLogoBox;   // where MENDA sits now (uv, y up): x0, y0, x1, y1
    uniform float uLogoA;     // MENDA opacity (barely there → solid)
    uniform float uLogoW;     // MENDA whiteness (embroidery-tinted → pure white)
    uniform float uHandIn;    // handwriting entrance
    uniform float uP;         // scroll: hero 1 → hero 2

    const vec3 GREEN = vec3(0.082, 0.188, 0.122);   // #15301F
    const vec3 INK   = vec3(0.020, 0.031, 0.024);   // #050806

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < ${HERO_PERF.FBM_OCTAVES}; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
      return v * ${(0.96875 / (1 - Math.pow(0.5, HERO_PERF.FBM_OCTAVES))).toFixed(6)};   // same range as 5 octaves
    }
    vec2 mirror(vec2 p) { return 1.0 - abs(1.0 - mod(p, 2.0)); }
    vec3 layer(vec2 p, float ca, vec4 sel) {
      return vec3(dot(texture2D(uText, p + vec2(ca, 0.0)), sel),
                  dot(texture2D(uText, p), sel),
                  dot(texture2D(uText, p - vec2(ca, 0.0)), sel));
    }
    float logoAt(vec2 q) {
      float inside = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
      return texture2D(uLogo, vec2(q.x, 1.0 - (1.0 - q.y) * uLogoV)).a * inside;
    }

    void main() {
      vec2 uv = vUv;
      float ra = uRes.x / uRes.y;
      float ia = uImg.x / uImg.y;
      float T = uTime;
      float t = T * 0.035;

      // slow organic drift (mesh)
      vec2 q = vec2(fbm(uv * 1.8 + vec2(t, -t * 0.6)), fbm(uv * 1.8 + vec2(-t * 0.8, t) + 4.7));
      vec2 r = vec2(fbm(uv * 2.2 + q * 1.6 + t * 0.5), fbm(uv * 2.2 + q * 1.6 - t * 0.4 + 9.2));

      // spotlight
      vec2 p = uv; p.x *= ra;
      vec2 m = uMouse; m.x *= ra;
      float d = distance(p, m);
      float spot = pow(1.0 - smoothstep(0.0, 0.5, d), 2.0) * uLight;
      float core = pow(1.0 - smoothstep(0.0, 0.18, d), 2.0) * uLight;

      vec2 s = ra > ia ? vec2(1.0, ia / ra) : vec2(ra / ia, 1.0);
      float zoom = mix(0.78, 0.84, uIntro);
      vec2 tuv = (uv - 0.5) * s * zoom + 0.5;
      tuv += (r - 0.5) * 0.03;

      float boost = uAmt * (1.0 + 0.9 * spot);

      // --- VIOLENT SINE: big displacement that changes fast across x → stretched streaks
      float a1 = uv.x * 5.5 + T * 0.32 + sin(uv.y * 2.4 - T * 0.18) * 2.4 + q.x * 3.0;
      float a2 = uv.x * 13.0 - T * 0.55 + sin(uv.y * 5.0 + T * 0.27) * 1.3;
      float b1 = uv.y * 4.0 + T * 0.22 + sin(uv.x * 3.0 + T * 0.14) * 1.6;
      vec2 sine = vec2(
        sin(b1) * 0.05 + sin(uv.y * 17.0 - T * 0.7 + uv.x * 4.0) * 0.012,
        sin(a1) * 0.15 + sin(a2) * 0.045
      );
      // cursor drags the waves around it
      sine += (uv - uMouse) * -0.08 * spot;
      tuv += sine * boost;
      tuv += sine * (1.0 - uIntro) * 0.6;   // the embroidery emerges out of the warp, then settles
      tuv = mirror(tuv);

      // chromatic split grows where the warp is steep
      float ca = 0.0015 * spot + 0.003 * boost * abs(cos(a1)) + (1.0 - uIntro) * 0.02;
      vec3 img;
      img.r = texture2D(uTex, tuv + vec2(ca, 0.0)).r;
      img.g = texture2D(uTex, tuv).g;
      img.b = texture2D(uTex, tuv - vec2(ca, 0.0)).b;

      float lum = dot(img, vec3(0.299, 0.587, 0.114));
      vec3 tone = mix(vec3(lum), img, 0.75);

      // gradient: #15301F top-left → ink bottom-right, breathing with the mesh noise
      float g = clamp(0.62 * (1.0 - uv.x) + 0.55 * uv.y - 0.15 + (r.x - 0.5) * 0.5, 0.0, 1.0);
      vec3 grad = mix(INK, GREEN, g);

      vec3 dark = grad * 0.45 + tone * 0.045;
      vec3 lit  = grad * 0.45 + tone * 0.17 + vec3(0.9, 0.95, 0.9) * pow(lum, 2.4) * 0.1 * core;
      vec3 col  = mix(dark, lit, clamp(spot * 0.45, 0.0, 1.0));

      // vignette + bottom shade
      vec2 vu = uv - 0.5; vu.x *= ra * 0.75;
      float vig = 1.0 - smoothstep(0.35, 1.15, length(vu));
      col *= vig;
      col *= mix(0.6, 1.0, smoothstep(0.0, 0.35, uv.y));
      col *= uIntro;                         // background only: the type doesn't wait for the photo

      // ================= TYPE =================
      float A = uAmt;
      float sp2 = spot * spot;
      vec2 pull = sine * vec2(0.4, 1.0);     // the cursor's local warp
      float P = uP;
      float hOut = smoothstep(0.0, 0.7, P);  // handwriting leaving (up)
      float tIn  = smoothstep(0.35, 0.95, P);// statement arriving (from below)
      float mid  = sin(P * 3.14159);         // extra turbulence mid-transition

      // HERO 1 — handwriting: emerges out of the warp, rides up and dissolves on scroll
      float hIn = uHandIn;
      vec2 wH = vec2(sin(uv.y * 2.0 + T * 0.21) * 0.0025,
                     sin(uv.x * 2.6 - T * 0.17 + 1.0) * 0.006);
      vec2 dH = wH * A + pull * 0.07 * sp2 * A
              + sine * ((1.0 - hIn) * 0.7 + hOut * 0.45)
              - vec2(0.0, hOut * 0.42);
      float caH = 0.0006 + 0.0025 * sp2 * A + (1.0 - hIn) * 0.025 + hOut * 0.02;
      vec3 mH = layer(uv + dH, caH, vec4(0.0, 1.0, 0.0, 0.0))
              * smoothstep(0.0, 1.0, hIn) * (1.0 - smoothstep(0.3, 0.7, P));

      // HERO 2 — statement: rises in out of the warp; reacts to the cursor, solid white
      vec2 wT = vec2(sin(uv.y * 3.0 - T * 0.19 + 2.0) * 0.002,
                     sin(uv.x * 3.4 + T * 0.23) * 0.004);
      float tHov = 1.0 - tIn;                // cursor lets go of it once it has landed
      vec2 dT = wT * A + pull * 0.16 * sp2 * A * tHov
              + sine * (1.0 - tIn) * 0.6
              + vec2(0.0, (1.0 - tIn) * 0.3);
      float caT = 0.0005 + 0.006 * sp2 * A * tHov + (1.0 - tIn) * 0.02;
      vec3 mT = layer(uv + dT, caT, vec4(0.0, 0.0, 1.0, 0.0)) * tIn;

      // MENDA — one logo travelling from the bottom edge (faint) to under the statement (solid)
      vec2 lsz = uLogoBox.zw - uLogoBox.xy;
      vec2 wL = vec2(sin(uv.y * 2.2 + T * 0.18) * 0.002,
                     sin(uv.x * 2.0 - T * 0.15 + 3.0) * 0.004);
      float lHov = 1.0 - uLogoW;             // same for MENDA once it sits under the statement
      vec2 dL = wL * A + pull * 0.14 * sp2 * A * lHov + sine * (mid * 0.25 + (1.0 - uIntro) * 0.4);
      vec2 luv = (uv + dL - uLogoBox.xy) / lsz;
      float caL = (0.0006 + 0.006 * sp2 * A * lHov + mid * 0.012) / lsz.x;
      vec3 mL = vec3(logoAt(luv + vec2(caL, 0.0)), logoAt(luv), logoAt(luv - vec2(caL, 0.0))) * uLogoA;

      vec3 ink = vec3(0.93, 0.95, 0.93);
      ink *= clamp(0.9 + (lum - 0.1) * 0.5, 0.0, 1.05);       // a hint of the embroidery
      ink *= mix(1.0, vig, 0.25) * (0.9 + 0.15 * spot);        // vignette + light touch the type
      vec3 inkL = mix(ink, vec3(1.0), uLogoW);

      col = col * (1.0 - mH) + ink * mH;
      col = col * (1.0 - mL) + inkL * mL;
      col = col * (1.0 - mT) + vec3(1.0) * mT;                 // statement: pure white, no transparency

      float gr = hash(gl_FragCoord.xy + fract(T * 7.13) * 173.0) - 0.5;
      col += gr * 0.05;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(sh));
      fail();
      throw new Error("shader compile failed");
    }
    return sh;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(prog));
    fail();
    throw new Error("shader link failed");
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  ["uTex","uRes","uImg","uTime","uMouse","uLight","uIntro","uAmt","uText","uLogo","uLogoV",
   "uLogoBox","uLogoA","uLogoW","uHandIn","uP"].forEach(n => U[n] = gl.getUniformLocation(prog, n));

  function makeTex(unit) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,0]));
    gl.activeTexture(gl.TEXTURE0);
    return t;
  }
  const tex = makeTex(0);       // embroidery
  const textTex = makeTex(1);   // handwriting + statement
  const logoTex = makeTex(2);   // MENDA (mipmapped once uploaded)
  // each texture lives on its own unit for good: point the samplers once
  gl.uniform1i(U.uTex, 0);
  gl.uniform1i(U.uText, 1);
  gl.uniform1i(U.uLogo, 2);

  let imgSize = [1, 1], ready = false, readyAt = 0;
  const img = new Image();
  img.onload = () => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); }
    catch (e) { fail(); return; }
    imgSize = [img.naturalWidth, img.naturalHeight];
    ready = true; readyAt = performance.now();
  };
  // phones get a lighter photo (same breakpoint as the CSS)
  img.src = matchMedia("(max-width: 820px)").matches ? "assets/hero-bordado-mobile.webp" : "assets/hero-bordado.webp";

  // returns true when the drawing buffer changed (assigning the same size would still wipe it)
  let dprCap = HERO_PERF.MAX_DPR;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const w = Math.round(hero.clientWidth * dpr), h = Math.round(hero.clientHeight * dpr);
    if (w === canvas.width && h === canvas.height) return false;
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, w, h);
    return true;
  }
  resize();

  // ---- type textures, rasterised exactly where the DOM lays the (hidden) copies out
  const textCanvas = document.createElement("canvas");
  const tctx = textCanvas.getContext("2d");
  const layerCanvas = document.createElement("canvas");
  const lctx = layerCanvas.getContext("2d");
  const logoCanvas = document.createElement("canvas");
  const gctx = logoCanvas.getContext("2d");
  const handEls = [...hero.querySelectorAll(".hand img")];
  const tagEl = hero.querySelector(".tag");
  const logo1 = hero.querySelector(".logo1");
  const logo2 = hero.querySelector(".logo2");
  let textAt = 0, box1 = [0, 0, 1, 0.1], box2 = [0.4, 0.3, 0.6, 0.33], logoV = 0.15;

  // statement words grouped into the lines the DOM actually laid out
  function tagLines() {
    const lines = [];
    const walker = document.createTreeWalker(tagEl, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n; (n = walker.nextNode());) {
      const re = /\S+/g; let m;
      while ((m = re.exec(n.data))) {
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
        const r = range.getBoundingClientRect();
        let line = lines.find(l => Math.abs(l.mid - (r.top + r.height / 2)) < r.height * 0.5);
        if (!line) lines.push(line = { mid: r.top + r.height / 2, words: [], l: r.left, r: r.right });
        line.words.push(m[0]); line.l = Math.min(line.l, r.left); line.r = Math.max(line.r, r.right);
      }
    }
    return lines;
  }

  async function buildText() {
    await Promise.all([logo1, ...handEls].map(i => i.decode().catch(() => {})));
    await document.fonts.ready;
    // measure the hero untransformed (it scales/rotates once the body comes in)
    const saved = hero.style.transform; hero.style.transform = "";
    const W = canvas.width, H = canvas.height, dpr = W / hero.clientWidth;
    const hr = hero.getBoundingClientRect();
    const rel = el => {
      const r = el.getBoundingClientRect();
      return { x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height, el };
    };
    const hands = handEls.map(rel), r1 = rel(logo1), r2 = rel(logo2);
    const cs = getComputedStyle(tagEl);
    const lines = tagLines().map(l => ({ ...l, cx: (l.l + l.r) / 2 - hr.left, cy: l.mid - hr.top }));
    hero.style.transform = saved;

    textCanvas.width = layerCanvas.width = W;
    textCanvas.height = layerCanvas.height = H;
    tctx.globalCompositeOperation = "source-over";
    tctx.fillStyle = "#000"; tctx.fillRect(0, 0, W, H);
    const pack = (color, draw) => {
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(0, 0, W, H);
      lctx.fillStyle = "#fff";
      draw(lctx);
      lctx.globalCompositeOperation = "source-in";
      lctx.fillStyle = color; lctx.fillRect(0, 0, W, H);
      tctx.globalCompositeOperation = "lighter";
      tctx.drawImage(layerCanvas, 0, 0);
    };
    pack("#0f0", c => hands.forEach(h => c.drawImage(h.el, h.x * dpr, h.y * dpr, h.w * dpr, h.h * dpr)));
    pack("#00f", c => {
      c.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * dpr}px Archivo`;
      if ("letterSpacing" in c) c.letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * dpr}px`;
      c.textAlign = "center"; c.textBaseline = "middle";
      lines.forEach(l => c.fillText(l.words.join(" "), l.cx * dpr, l.cy * dpr));
    });
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);

    // MENDA: power-of-two texture with mipmaps so it stays clean from full-bleed down to small
    const S = r1.w * dpr > 2048 ? 4096 : 2048;
    logoCanvas.width = S; logoCanvas.height = S / 4;
    const lh = S * 195 / 1360;
    gctx.clearRect(0, 0, S, S / 4);
    gctx.drawImage(logo1, 0, 0, S, lh);
    logoV = lh / (S / 4);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, logoTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logoCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE0);

    const W0 = hr.width, H0 = hr.height;
    const box = r => [r.x / W0, 1 - (r.y + r.h) / H0, (r.x + r.w) / W0, 1 - r.y / H0];
    box1 = box(r1); box2 = box(r2);
    if (!textAt) textAt = performance.now();
  }
  buildText();

  let rt;
  // mobile fires resize whenever the URL bar slides; the hero (100svh) doesn't change, so skip those
  window.addEventListener("resize", () => {
    if (!resize()) return;
    clearTimeout(rt); rt = setTimeout(buildText, 120);
  });
  // desktop/mobile or EN/ES lettering swaps: repaint once the new file has loaded
  handEls.forEach(i => i.addEventListener("load", () => { clearTimeout(rt); rt = setTimeout(buildText, 60); }));
  // language switch rewrites the statement: repaint it (the lettering repaints on its own load)
  document.addEventListener("menda:lang", () => { clearTimeout(rt); rt = setTimeout(buildText, 60); });

  // pointer
  const target = { x: 0.62, y: 0.58 }, cur = { x: 0.62, y: 0.58 };
  let lastMove = -1e9, light = 0, lightTarget = 0.8;
  const cursorEl = document.getElementById("cursor");
  const cpos = { x: 0, y: 0 }, cdraw = { x: 0, y: 0 };

  hero.addEventListener("pointermove", e => {
    const r = hero.getBoundingClientRect();
    target.x = (e.clientX - r.left) / r.width;
    target.y = 1 - (e.clientY - r.top) / r.height;
    cpos.x = e.clientX; cpos.y = e.clientY;
    lastMove = performance.now();
    lightTarget = 1;
    cursorEl.classList.add("on");
  });
  hero.addEventListener("pointerleave", () => { lightTarget = 0.8; cursorEl.classList.remove("on"); });
  hero.querySelectorAll("a").forEach(a => {
    a.addEventListener("mouseenter", () => cursorEl.classList.add("link"));
    a.addEventListener("mouseleave", () => cursorEl.classList.remove("link"));
  });

  // Reduced motion (e.g. Windows with animations off) gets a calm hero, not a frozen one: the warp drifts at
  // CALM_MOTION of its speed. The type still comes in on its normal timing (a fade out of the warp).
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches ? CALM_MOTION : 1;
  const t0 = performance.now();
  const clamp01 = x => Math.min(1, Math.max(0, x));
  const outCubic = x => 1 - Math.pow(1 - x, 3);
  const inOut = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const lerp = (a, b, k) => a + (b - a) * k;

  // GPU reset / mobile reclaiming memory: drop to the CSS version instead of a black, textless hero
  let lost = false;
  canvas.addEventListener("webglcontextlost", () => { lost = true; fail(); });

  // adaptive resolution: average the frame time over ~1s of steady drawing; if it's slower than ~48fps,
  // render one notch smaller (and rebuild the type at the new size). Only ever steps down, so it can't flicker.
  const perf = { last: 0, sum: 0, n: 0, slow: 0 };
  function adapt(now) {
    const dt = now - perf.last; perf.last = now;
    // ~30 frames in a row under 15fps (well past the intro, not a tab switch): this device can't run the
    // shader at all (e.g. software rendering), so swap to the static hero instead of freezing the page
    perf.slow = textAt && now - textAt > 1500 && dt > 1000 / 15 && dt < 1000 ? perf.slow + 1 : 0;
    if (perf.slow >= 30) { fail(); return; }
    if (!HERO_PERF.ADAPTIVE_DPR || dprCap <= HERO_PERF.MIN_DPR) return;
    if (!ready || !textAt || now - readyAt < 2500 || dt > 100) { perf.sum = perf.n = 0; return; }   // intro, tab switch, hitch
    perf.sum += dt; perf.n++;
    if (perf.n < 60) return;
    const avg = perf.sum / perf.n; perf.sum = perf.n = 0;
    if (avg <= 1000 / 48) return;
    dprCap = Math.max(HERO_PERF.MIN_DPR, dprCap - 0.25);
    if (resize()) { clearTimeout(rt); rt = setTimeout(buildText, 0); }
  }

  function frame(now) {
    if (lost || dead) return;
    requestAnimationFrame(frame);
    if (SCROLL.covered) { perf.last = 0; return; }   // body fully over the hero: stop drawing
    adapt(now);
    const t = (now - t0) / 1000;

    if (now - lastMove > 2500) {
      target.x = 0.5 + 0.28 * Math.sin(t * 0.17) + 0.08 * Math.sin(t * 0.41);
      target.y = 0.56 + 0.18 * Math.cos(t * 0.13);
    }
    const k = now - lastMove > 2500 ? 0.012 : 0.075;
    cur.x += (target.x - cur.x) * k;
    cur.y += (target.y - cur.y) * k;
    light += (lightTarget - light) * 0.03;

    cdraw.x += (cpos.x - cdraw.x) * 0.22;
    cdraw.y += (cpos.y - cdraw.y) * 0.22;
    cursorEl.style.transform = `translate3d(${cdraw.x}px, ${cdraw.y}px, 0)`;

    const intro = ready ? clamp01((now - readyAt) / 1700) : 0;
    const easeIntro = outCubic(intro);

    // the type comes in as soon as it's ready, out of the warp (~1.7s); the photo emerges whenever it lands
    const go = !!textAt;
    const handIn = !go ? 0 : outCubic(clamp01((now - textAt - 100) / 1700));

    // MENDA travels bottom → under the statement, and goes from faint to solid
    const P = SCROLL.p;
    const e = inOut(clamp01((P - 0.3) / 0.65));
    const lb = box1.map((v, i) => lerp(v, box2[i], e));

    gl.uniform1f(U.uLogoV, logoV);
    gl.uniform4f(U.uLogoBox, lb[0], lb[1], lb[2], lb[3]);
    gl.uniform1f(U.uLogoA, lerp(0.1, 1, e) * handIn);
    gl.uniform1f(U.uLogoW, e);
    gl.uniform1f(U.uHandIn, handIn);
    gl.uniform1f(U.uP, P);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uImg, imgSize[0], imgSize[1]);
    gl.uniform1f(U.uTime, t * calm);
    gl.uniform2f(U.uMouse, cur.x, cur.y);
    gl.uniform1f(U.uLight, light * easeIntro);
    gl.uniform1f(U.uIntro, easeIntro);
    gl.uniform1f(U.uAmt, Math.max(easeIntro, handIn));   // sine fixed at the old slider's midpoint
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(frame);
})();

/* ---------- looping strips: the work rows and the logo row share one motion ---------- */
// Each row runs on its own at a constant speed (px/s, so words, images and logos keep the same pace whatever
// their width). Scrolling gives every row a short push that eases off. The block also leans as it rises:
// flat until its anchor's centre reaches the middle of the screen, then tilting (left end down, right end up)
// to TILT.max by the time that centre is at 20% from the top, eased in and out, with some inertia.
// Pass tilt: null for a strip that loops and gets the push but never leans (the logo row).
// Reduced motion: rows keep looping at CALM_MOTION of their speed, but with no push and no lean (the motions
// tied to the scroll are the ones that bother people who ask for less movement). Off screen: nothing runs.
const STRIP = {
  base: 70,          // px/s at 1440px wide, scaled with the viewport
  push: 1 / 1400,    // extra speed per px/s of scroll…
  pushMax: 2.2,      // …capped at 3.2× the base speed
  tiltMax: 1.7,      // degrees
  lean: .2,          // extra degrees for rows marked data-lean (+1 tilts less, -1 more), for a little depth
  inertia: 2,        // how fast the tilt catches up with the scroll (higher = snappier)
};
function loopStrip(sec, { tilt, anchor = sec, rowSel }) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const calm = () => reduced.matches;
  const rows = [...sec.querySelectorAll(rowSel)].map(el => ({
    el, track: el.querySelector("[data-track]"), set: el.querySelector("[data-set]"),
    speed: +el.dataset.speed || 1, dir: +el.dataset.dir || -1, lean: +el.dataset.lean || 0, phase: +el.dataset.phase || 0,
    x: null, w: 0,
  }));

  // images fade in once decoded (copies included), so none pops in half-drawn
  const reveal = img => { const on = () => img.classList.add("is-in"); img.complete && img.naturalWidth ? on() : img.addEventListener("load", on, { once: true }); };
  // enough copies of each set to cover its row plus one set to wrap into
  const fill = () => rows.forEach(r => {
    r.track.querySelectorAll("[data-set][aria-hidden]").forEach(c => c.remove());
    r.w = r.set.offsetWidth;
    if (!r.w) return;
    const copies = Math.ceil(r.el.offsetWidth / r.w) + 1;
    for (let i = 0; i < copies; i++) {
      const c = r.set.cloneNode(true);
      c.setAttribute("aria-hidden", "true");
      c.querySelectorAll("img").forEach(img => {
        img.removeAttribute("data-i18n-alt"); img.alt = ""; img.classList.remove("is-in");
        img.loading = r.set.querySelector("img").loading; reveal(img);
      });
      r.track.appendChild(c);
    }
    if (r.x === null) r.x = -r.phase * r.w;  // rows start at different points
  });
  sec.querySelectorAll("[data-set]:not([aria-hidden]) img").forEach(reveal);
  // native lazy-loading only looks ahead vertically, so pieces waiting off to the side would arrive late:
  // once the section is near, load the whole set (the copies reuse the same files)
  new IntersectionObserver((es, io) => {
    if (!es[0].isIntersecting) return;
    sec.querySelectorAll("img").forEach(img => { img.loading = "eager"; });
    io.disconnect();
  }, { rootMargin: "800px 0px" }).observe(sec);

  let raf = 0, last = 0, lastY = scrollY, push = 0, lean = 0, visible = false;
  const wrap = (x, w) => w ? ((x % w) + w) % w - w : 0;   // keep every track inside [-w, 0)
  const leanTarget = () => {
    if (!tilt || calm()) return 0;
    const b = anchor.getBoundingClientRect(), vh = innerHeight;
    const p = Math.min(Math.max((vh * .5 - (b.top + b.height / 2)) / (vh * .3), 0), 1);
    return p * p * (3 - 2 * p);                     // smoothstep: eases out of flat and into the max
  };
  const draw = () => {
    rows.forEach(r => {
      r.track.style.transform = `translate3d(${(r.x || 0).toFixed(2)}px,0,0)`;
      if (r.el !== tilt) r.el.style.transform = lean && r.lean ? `rotate(${(r.lean * STRIP.lean * lean).toFixed(3)}deg)` : "";
    });
    if (tilt) tilt.style.transform = lean ? `rotate(${(-STRIP.tiltMax * lean).toFixed(3)}deg)` : "";
  };
  const frame = t => {
    raf = 0;
    const dt = last ? Math.min((t - last) / 1000, .05) : 0; last = t;
    if (dt) {
      const vy = Math.abs(scrollY - lastY) / dt;
      const k = 1 - Math.exp(-dt * (vy * STRIP.push > push ? 10 : 2.5));  // push builds fast, fades slowly
      push += ((calm() ? 0 : Math.min(vy * STRIP.push, STRIP.pushMax)) - push) * k;
      const lt = leanTarget();
      lean += (lt - lean) * (1 - Math.exp(-dt * STRIP.inertia));
      if (Math.abs(lt - lean) < .0005) lean = lt;                        // settle exactly (flat means 0°)
      const px = STRIP.base * Math.min(Math.max(innerWidth / 1440, .45), 2) * (1 + push) * (calm() ? CALM_MOTION : 1) * dt;  // px/s × the site scale (--s), frozen past 2880
      rows.forEach(r => { r.x = wrap(r.x + r.dir * r.speed * px, r.w); });
    }
    lastY = scrollY;
    draw();
    if (visible) raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf && visible) { last = 0; lastY = scrollY; raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (!visible) { cancelAnimationFrame(raf); raf = 0; } else start();
  }, { rootMargin: "100px 0px" }).observe(sec);
  const refit = () => { fill(); rows.forEach(r => { r.x = wrap(r.x, r.w); }); draw(); };
  addEventListener("resize", refit);
  document.addEventListener("menda:lang", refit);   // translated words change a row's width
  // widths come from the font and from CSS sizes: measure once the font is ready
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fill(); lean = leanTarget(); draw(); start(); });
}

// work strip: words ← / works → / words ←, speeds 1 : .8 : 1.15 so they never line up again
(() => {
  const sec = document.getElementById("works");
  if (sec) loopStrip(sec, { tilt: sec.querySelector(".works__tilt"), rowSel: ".works__row" });
})();
// logo row: same loop and push as the work strip, but it stays level
(() => {
  const track = document.querySelector(".brands__track");
  if (track) loopStrip(track.closest(".brands"), { tilt: null, rowSel: ".brands__track" });
})();
