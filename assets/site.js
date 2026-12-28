/* Novyra site script: theme, menu, word reveals, the moving nova behind the hero,
   the spark that turns as you scroll, the work spotlight, news releases and small touches. */
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* Every page opens at the top, unless the address points to a section */
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  if (!location.hash) window.scrollTo(0, 0);

  /* Light and dark mode: light is the default, the choice is remembered on this device */
  var meta = $('meta[name="theme-color"]');
  var themeBtn = $(".theme-btn");
  function paintTheme() {
    var dark = root.getAttribute("data-theme") === "dark";
    if (meta) meta.setAttribute("content", dark ? "#070a14" : "#f6f7fb");
    if (themeBtn) { themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode"); themeBtn.setAttribute("aria-pressed", dark ? "true" : "false"); }
  }
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var dark = root.getAttribute("data-theme") !== "dark";
    if (dark) root.setAttribute("data-theme", "dark"); else root.removeAttribute("data-theme");
    try { localStorage.setItem("novyra-theme", dark ? "dark" : "light"); } catch (e) {}
    paintTheme(); document.dispatchEvent(new Event("novyra-theme"));
  });
  paintTheme();

  /* Header gets a hairline once the page moves */
  var head = $(".site-head");
  var onScroll = function () { if (head) head.classList.toggle("scrolled", window.scrollY > 8); };
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });

  /* Full-screen menu on phones and tablets */
  var menuBtn = $(".menu-btn"), sheet = $(".menu-sheet");
  if (menuBtn && sheet) {
    var setMenu = function (open) {
      sheet.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      document.body.style.overflow = open ? "hidden" : "";
      sheet.inert = !open;
    };
    sheet.inert = true;
    menuBtn.addEventListener("click", function () { setMenu(!sheet.classList.contains("open")); });
    document.addEventListener("keydown", function (e) {
      if (!sheet.classList.contains("open")) return;
      if (e.key === "Escape") { setMenu(false); menuBtn.focus(); return; }
      if (e.key !== "Tab") return;
      var items = [menuBtn].concat($$("a, button", sheet)), first = items[0], last = items[items.length - 1];
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    });
    window.addEventListener("resize", function () { if (getComputedStyle(menuBtn).display === "none") setMenu(false); });
  }

  /* Headings marked .split rise in word by word */
  $$(".split").forEach(function (el) {
    var i = 0;
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span"); w.className = "w";
            var s = document.createElement("span"); s.textContent = p; s.style.setProperty("--i", i++);
            w.appendChild(s); frag.appendChild(w);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && !n.classList.contains("w")) {
          if (getComputedStyle(n).whiteSpace === "nowrap" || n.classList.contains("keep")) {
            var w2 = document.createElement("span"); w2.className = "w";
            n.parentNode.insertBefore(w2, n); w2.appendChild(n); n.style.setProperty("--i", i++);
            n.style.display = "inline-block"; n.style.transform = ""; n.classList.add("wi");
          } else walk(n);
        }
      });
    };
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    walk(el);
    $$(".w", el).forEach(function (w) { w.setAttribute("aria-hidden", "true"); });
  });
  var style = document.createElement("style");
  style.textContent = ".split .w>.wi{transform:translateY(105%);transition:transform .9s var(--ease);transition-delay:calc(var(--i,0) * 55ms)}.split.in .w>.wi{transform:none}";
  document.head.appendChild(style);

  /* Reveal on scroll */
  var watch = $$(".split, .reveal");
  if (reduce || !("IntersectionObserver" in window)) watch.forEach(function (el) { el.classList.add("in"); });
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    watch.forEach(function (el) { io.observe(el); });
  }

  /* The hero spark turns and grows as the page scrolls, and the mark leans toward the pointer */
  var mark = $(".hero-mark");
  if (mark && !reduce) {
    var svg = $("svg", mark), tilt = $(".tilt", mark), pr = 0;
    var spin = function () {
      pr = 0;
      var r = mark.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / (r.height || 1) + 0.15));
      svg.style.setProperty("--p", p.toFixed(3));
    };
    window.addEventListener("scroll", function () { if (!pr) pr = requestAnimationFrame(spin); }, { passive: true });
    spin();
    if (fine && tilt) window.addEventListener("pointermove", function (e) {
      var x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      tilt.style.transform = "translate(" + (x * 10).toFixed(1) + "px," + (y * 10).toFixed(1) + "px)";
    });
  }

  /* Nova field: a soft moving light behind the hero, drawn on the graphics card.
     Pauses when it's off screen or the tab is hidden; the plain gradient stays if it can't run. */
  $$("canvas.hero-field").forEach(function (cv) {
    if (reduce) return;
    var gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
    if (!gl) return;
    var vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    var fs = [
      "precision mediump float;uniform vec2 r;uniform float t;uniform vec2 m;uniform float d;",
      "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
      "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
      "float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.02;a*=.5;}return v;}",
      "void main(){vec2 uv=gl_FragCoord.xy/r;vec2 q=uv;q.x*=r.x/r.y;",
      "float tt=t*.045;vec2 w=vec2(fb(q*1.6+tt),fb(q*1.6-tt+3.1));float f=fb(q*1.3+w*1.7+vec2(tt*1.4,-tt));",
      "vec2 c=vec2(.78+m.x*.08,.7+m.y*.08);c.x*=r.x/r.y;float g=smoothstep(1.05,0.,length(q-c));",
      "float a=clamp(f*f*1.9*g+g*.22,0.,1.);",
      "vec3 deep=vec3(.231,.510,.965);vec3 lite=mix(vec3(.62,.79,1.),vec3(.30,.55,.98),d);",
      "vec3 col=mix(lite,deep,smoothstep(.3,.9,f));",
      "float gr=(h(gl_FragCoord.xy+t)-.5)*.025;",
      "float al=clamp(a*mix(.6,.55,d)+gr*a,0.,1.);gl_FragColor=vec4(col*al,al);}"
    ].join("\n");
    var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    var a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
    if (!a || !b) return;
    var prog = gl.createProgram(); gl.attachShader(prog, a); gl.attachShader(prog, b); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(prog, "r"), uT = gl.getUniformLocation(prog, "t"), uM = gl.getUniformLocation(prog, "m"), uD = gl.getUniformLocation(prog, "d");
    
    cv.classList.add("gl");
    var mx = 0, my = 0, tx = 0, ty = 0, raf = 0, on = true, start = performance.now() - Math.random() * 20000;
    var size = function () {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5), w = Math.round(cv.clientWidth * dpr * 0.6), h = Math.round(cv.clientHeight * dpr * 0.6);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    };
    var frame = function (now) {
      raf = 0; size();
      mx += (tx - mx) * 0.04; my += (ty - my) * 0.04;
      gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, (now - start) / 1000); gl.uniform2f(uM, mx, my);
      gl.uniform1f(uD, root.getAttribute("data-theme") === "dark" ? 1 : 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (on && !document.hidden) raf = requestAnimationFrame(frame);
    };
    var go = function () { if (!raf && on && !document.hidden) raf = requestAnimationFrame(frame); };
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { on = es[0].isIntersecting; go(); }).observe(cv);
    document.addEventListener("visibilitychange", go);
    if (fine) window.addEventListener("pointermove", function (e) { tx = e.clientX / innerWidth - 0.5; ty = 0.5 - e.clientY / innerHeight; });
    go();
  });

  /* Work spotlight: swipe, drag, arrows, dots or keys; the caption follows the centre */
  $$("[data-spot]").forEach(function (spot) {
    var stage = $(".spot-stage", spot), items = $$(".spot-item", spot), n = items.length, cur = 0;
    var cap = $(".spot-cap", spot), dots = $(".spot-dots", spot);
    if (!n) return;
    items.forEach(function (it, i) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Show " + it.getAttribute("data-title"));
      b.addEventListener("click", function () { show(i); }); dots.appendChild(b);
    });
    var off = function (i, c) { var d = i - c; if (d > n / 2) d -= n; if (d < -n / 2) d += n; return d; };
    function paint(drag) {
      items.forEach(function (it, i) {
        var x = off(i, cur) + (drag || 0);
        it.style.setProperty("--x", x.toFixed(3)); it.style.setProperty("--ax", Math.min(2, Math.abs(x)).toFixed(3));
        var centre = Math.abs(off(i, cur)) < 0.5;
        it.setAttribute("aria-hidden", centre ? "false" : "true");
        var link = $("a", it); if (link) link.tabIndex = centre ? 0 : -1;
      });
      $$("button", dots).forEach(function (b, i) { b.setAttribute("aria-current", i === cur ? "true" : "false"); });
    }
    function show(i) {
      cur = (i + n) % n; paint();
      var it = items[cur];
      cap.classList.add("swap");
      setTimeout(function () {
        $(".kicker", cap).textContent = it.getAttribute("data-kind");
        $("h3", cap).textContent = it.getAttribute("data-title");
        $("p.txt", cap).textContent = it.getAttribute("data-text");
        var more = $("a", cap); if (more) { more.href = $("a", it).getAttribute("href"); $(".lbl", more).textContent = it.getAttribute("data-cta"); }
        cap.classList.remove("swap");
      }, reduce ? 0 : 220);
    }
    $(".spot-prev", spot).addEventListener("click", function () { show(cur - 1); });
    $(".spot-next", spot).addEventListener("click", function () { show(cur + 1); });
    spot.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") show(cur - 1); if (e.key === "ArrowRight") show(cur + 1); });
    /* Drag or swipe: the slides follow the finger, a short flick is enough */
    var sx = 0, dx = 0, down = false, moved = false, w = 1;
    stage.addEventListener("pointerdown", function (e) { down = true; moved = false; sx = e.clientX; dx = 0; w = items[0].offsetWidth * 0.74 || 1; });
    window.addEventListener("pointermove", function (e) {
      if (!down) return; dx = e.clientX - sx;
      if (Math.abs(dx) > 6) { moved = true; stage.classList.add("drag"); paint(dx / w); }
    });
    window.addEventListener("pointerup", function () {
      if (!down) return; down = false; stage.classList.remove("drag");
      if (moved && Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1)); else paint();
    });
    stage.addEventListener("click", function (e) {
      if (moved) { e.preventDefault(); moved = false; return; }
      var it = e.target.closest(".spot-item"); if (!it) return;
      var i = items.indexOf(it); if (i !== cur) { e.preventDefault(); show(i); }
    }, true);
    paint();
  });

  /* Magnetic buttons: big calls to action drift toward the pointer */
  if (fine && !reduce) $$(".magnet").forEach(function (el) {
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      el.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + "px)";
    });
    el.addEventListener("pointerleave", function () { el.style.transform = ""; });
  });

  /* Back to top */
  var up = $(".float .up");
  if (up) {
    var showUp = function () { var on = window.scrollY > Math.max(500, innerHeight * 0.7); up.classList.toggle("show", on); up.tabIndex = on ? 0 : -1; };
    showUp(); window.addEventListener("scroll", showUp, { passive: true });
    up.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); var f = $(".site-head a"); if (f) f.focus({ preventScroll: true }); });
  }

  /* In-page links glide to their section and keep the address in step */
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute("href").length < 2) return;
    var t = document.getElementById(a.getAttribute("href").slice(1));
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    if (history.replaceState) history.replaceState(null, "", "#" + t.id);
  });

  /* Services: the tab for the section on screen stays lit */
  var tabs = $$(".svc-tabs a");
  if (tabs.length && "IntersectionObserver" in window) {
    var light = function (id) { tabs.forEach(function (t) { var on = t.getAttribute("href") === "#" + id; t.setAttribute("aria-current", on ? "true" : "false"); if (on && t.scrollIntoView) t.parentNode.scrollTo({ left: t.offsetLeft - 20, behavior: reduce ? "auto" : "smooth" }); }); };
    var tio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) light(e.target.id); }); }, { rootMargin: "-45% 0px -50% 0px" });
    $$(".svc-group").forEach(function (g) { tio.observe(g); });
  }

  /* News: each post shows from its posting date and time (South African time), newest first */
  var feed = $(".news-feed");
  if (feed) {
    var now = Date.now(), shown = 0;
    $$(".news-post[data-release]", feed).forEach(function (post) {
      var at = Date.parse(post.getAttribute("data-release"));
      if (!isNaN(at) && at <= now) { post.hidden = false; shown++; } else post.remove();
    });
    $$(".news-post", feed).slice(12).forEach(function (post) { post.remove(); });
    if (shown) feed.hidden = false;
    if (now >= Date.parse("2027-01-01T09:00:00+02:00")) {
      var h1 = $(".page-hero h1"), lead = $(".page-hero .lead");
      if (h1) { h1.textContent = "Fresh from the studio."; h1.classList.remove("split"); }
      if (lead) lead.textContent = "Design tips, client work and studio news from Novyra. Follow along on Instagram and LinkedIn.";
    }
    var grid = $(".news-grid", feed);
    var pack = function () {
      if (!grid || feed.hidden) return;
      var cs = getComputedStyle(grid), row = parseFloat(cs.gridAutoRows), gap = parseFloat(cs.rowGap) || 0;
      $$(".news-post", grid).forEach(function (c) {
        c.style.gridRowEnd = "auto";
        c.style.gridRowEnd = "span " + Math.max(1, Math.ceil((c.getBoundingClientRect().height + gap) / (row + gap)));
      });
    };
    var packSoon = function () { cancelAnimationFrame(pack.r); pack.r = requestAnimationFrame(pack); };
    pack(); window.addEventListener("resize", packSoon); window.addEventListener("load", packSoon);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(packSoon);
    $$("img", feed).forEach(function (im) { if (!im.complete) im.addEventListener("load", packSoon); });
    var vids = $$("video", feed);
    if (vids.length && !reduce && "IntersectionObserver" in window) {
      var vo = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.preload = "auto"; var p = e.target.play(); if (p && p.catch) p.catch(function () {}); } else e.target.pause(); }); }, { threshold: 0.35 });
      vids.forEach(function (v) { vo.observe(v); });
    }
  }

  /* Footer year */
  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();

/* Fit big headings: if the longest word is wider than its space, the heading shrinks until it fits */
(function () {
  var SEL = ".display, .h2, .equation, .foot-big, .svc-row .name";
  function fit() {
    document.querySelectorAll(SEL).forEach(function (el) {
      el.style.fontSize = "";
      var cs = getComputedStyle(el); if (cs.display === "none") return;
      var avail = el.clientWidth; if (!avail) return;
      var probe = document.createElement("span");
      probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0;font:inherit;letter-spacing:inherit";
      el.appendChild(probe);
      var words = el.classList.contains("foot-big") ? [el.textContent] : el.textContent.split(/\s+/), max = 0;
      words.forEach(function (w) { if (!w) return; probe.textContent = w; max = Math.max(max, probe.offsetWidth + 2); });
      el.removeChild(probe);
      if (max > avail) el.style.fontSize = Math.floor(parseFloat(cs.fontSize) * avail / max * 0.98) + "px";
    });
  }
  var raf = 0, queue = function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener("load", fit); window.addEventListener("resize", queue);
})();

/* Creative layer: intro, progress line, cursor sparks, stretchy word, stickers, service previews,
   work ring, sideways steps, name merge, count-ups and footer letters */
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var SPARK = '<svg viewBox="216 24 36 38" aria-hidden="true"><path fill="currentColor" d="m234.408 25.929.798 7.851c.485 4.773 3.886 8.54 8.196 9.078l7.09.883-7.09.883c-4.31.538-7.711 4.304-8.196 9.077l-.798 7.852-.798-7.852c-.485-4.773-3.886-8.539-8.196-9.077l-7.09-.883 7.09-.883c4.31-.538 7.711-4.305 8.196-9.078z"/></svg>';

  /* Intro ends itself */
  if (root.classList.contains("intro-on")) {
    try { sessionStorage.setItem("novyra-intro", "1"); } catch (e) {}
    var endIntro = function () { root.classList.remove("intro-on"); };
    setTimeout(endIntro, 2400);
    var it = $(".intro"); if (it) it.addEventListener("click", endIntro);
  }

  /* Scroll progress line */
  var head = $(".site-head");
  if (head) {
    var bar = document.createElement("span"); bar.className = "progress"; bar.setAttribute("aria-hidden", "true"); head.appendChild(bar);
    var sp = function () { var h = document.documentElement.scrollHeight - innerHeight; head.style.setProperty("--sp", h > 0 ? (scrollY / h).toFixed(4) : 0); };
    sp(); window.addEventListener("scroll", sp, { passive: true }); window.addEventListener("resize", sp);
  }

  /* Cursor sparks on computers */
  if (fine && !reduce) {
    var pool = [], last = 0, lx = 0, ly = 0;
    for (var i = 0; i < 14; i++) { var s = document.createElement("span"); s.className = "trail"; s.innerHTML = SPARK; s.style.opacity = 0; document.body.appendChild(s); pool.push(s); }
    var k = 0;
    window.addEventListener("pointermove", function (e) {
      var now = performance.now(), d = Math.hypot(e.clientX - lx, e.clientY - ly);
      if (now - last < 45 || d < 18) return;
      last = now; lx = e.clientX; ly = e.clientY;
      var el = pool[k++ % pool.length], size = 8 + Math.random() * 10;
      el.style.transition = "none"; el.style.width = el.style.height = size + "px";
      el.style.transform = "translate(" + (e.clientX - size / 2) + "px," + (e.clientY - size / 2) + "px) scale(1) rotate(0deg)"; el.style.opacity = .9;
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        el.style.transition = "transform .9s cubic-bezier(.2,.7,.3,1), opacity .9s ease";
        el.style.transform = "translate(" + (e.clientX - size / 2 + (Math.random() - .5) * 40) + "px," + (e.clientY - size / 2 + 18 + Math.random() * 26) + "px) scale(.2) rotate(" + (Math.random() > .5 ? 90 : -90) + "deg)";
        el.style.opacity = 0;
      }); });
    }, { passive: true });
  }

  /* The word "scroll." stretches with scroll speed, then settles */
  var word = $(".hero .stretch");
  if (word && !reduce) {
    var py = scrollY, vel = 0, sk = 0, run = 0;
    var tick = function () {
      var y = scrollY, v = y - py; py = y; vel += (v - vel) * 0.25;
      var target = clamp(vel * 0.35, -7, 7); sk += (target - sk) * 0.2;
      word.style.setProperty("--sk", (-sk).toFixed(2) + "deg"); word.style.setProperty("--sy", (1 + Math.abs(sk) / 60).toFixed(3));
      if (Math.abs(sk) > 0.05 || Math.abs(v) > 0) run = requestAnimationFrame(tick); else { run = 0; word.style.setProperty("--sk", "0deg"); word.style.setProperty("--sy", 1); }
    };
    window.addEventListener("scroll", function () { if (!run) run = requestAnimationFrame(tick); }, { passive: true });
  }

  /* Stickers: drag them around the hero on a computer */
  if (fine) $$(".sticker").forEach(function (st) {
    var sx, sy, ox = 0, oy = 0, on = false;
    st.addEventListener("pointerdown", function (e) { on = true; sx = e.clientX - ox; sy = e.clientY - oy; st.setPointerCapture(e.pointerId); st.classList.add("drag"); });
    st.addEventListener("pointermove", function (e) { if (!on) return; ox = e.clientX - sx; oy = e.clientY - sy; st.style.translate = ox + "px " + oy + "px"; });
    var up = function () { on = false; st.classList.remove("drag"); };
    st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
  });

  /* Service rows: a preview of real work follows the pointer */
  var peek = $(".peek");
  if (peek && fine) {
    var px = 0, py2 = 0, tx = 0, ty = 0, lastX = 0, pr = 0, praf = 0;
    var follow = function () {
      px += (tx - px) * 0.18; py2 += (ty - py2) * 0.18;
      var dx = tx - lastX; lastX = tx; pr += (clamp(dx * 0.4, -12, 12) - pr) * 0.15;
      peek.style.left = px + "px"; peek.style.top = py2 + "px"; peek.style.setProperty("--pr", pr.toFixed(2) + "deg");
      praf = peek.classList.contains("on") ? requestAnimationFrame(follow) : 0;
    };
    $$(".svc-row").forEach(function (row) {
      row.addEventListener("pointerenter", function (e) {
        var id = row.getAttribute("data-peek");
        $$(".peek>div").forEach(function (d) { d.classList.toggle("on", d.getAttribute("data-id") === id); });
        if (!peek.classList.contains("on")) { px = tx = e.clientX; py2 = ty = e.clientY; }
        peek.classList.add("on"); if (!praf) praf = requestAnimationFrame(follow);
      });
      row.addEventListener("pointermove", function (e) { tx = e.clientX + 170; ty = e.clientY; });
    });
    var rows = $(".rows"); if (rows) rows.addEventListener("pointerleave", function () { peek.classList.remove("on"); });
  }

  /* Work ring: drag to spin, it turns slowly by itself, the front piece is captioned */
  $$("[data-ring]").forEach(function (sec) {
    var stage = $(".ring-stage", sec), ring = $(".ring", sec), items = $$(".ring-item", sec), n = items.length, cap = $(".ring-cap", sec);
    var W = 0, rot = 0, vel = reduce ? 0 : -0.06, drag = false, sx = 0, srot = 0, moved = false, front = -1, raf = 0, visible = true;
    var layout = function () {
      var w = clamp(innerWidth * 0.16, 130, 250), h = w * 1.25, rad = Math.round(Math.max((w + 30) * n / (2 * Math.PI), Math.min(innerWidth * 0.4, 700)));
      W = w; ring.style.setProperty("--w", w + "px"); ring.style.setProperty("--h", h + "px"); ring.style.setProperty("--rad", rad + "px");
      items.forEach(function (it, i) { it.style.setProperty("--a", (360 / n * i) + "deg"); });
    };
    var setCap = function (i) {
      if (i === front) return; front = i; var it = items[i];
      items.forEach(function (x, j) { x.classList.toggle("dim", j !== i); var a = $("a", x); if (a) a.tabIndex = j === i ? 0 : -1; });
      cap.classList.add("swap");
      setTimeout(function () {
        $(".kicker", cap).textContent = it.getAttribute("data-kind");
        $("h3", cap).textContent = it.getAttribute("data-title");
        $("p.txt", cap).textContent = it.getAttribute("data-text");
        var a = $("a.btn", cap); a.href = $("a", it).getAttribute("href"); $(".lbl", a).textContent = it.getAttribute("data-cta");
        cap.classList.remove("swap");
      }, 200);
    };
    var paint = function () {
      ring.style.setProperty("--ry", rot.toFixed(2) + "deg");
      items.forEach(function (it, j) { var c = Math.cos((rot + 360 / n * j) * Math.PI / 180); it.style.opacity = (0.28 + 0.72 * (c + 1) / 2).toFixed(3); it.style.zIndex = Math.round((c + 1) * 50); });
      var step = 360 / n, i = ((Math.round(-rot / step) % n) + n) % n; setCap(i);
    };
    var loop = function () {
      raf = 0;
      if (!drag) { rot += vel; if (Math.abs(vel) > 0.06) vel *= 0.95; else if (!reduce) vel = vel < 0 ? -0.06 : 0.06; }
      paint();
      if (visible && !document.hidden) raf = requestAnimationFrame(loop);
    };
    var go = function () { if (!raf && visible) raf = requestAnimationFrame(loop); };
    var snapTo = function (i) { var step = 360 / n, target = -i * step, cur = rot; var diff = ((target - cur) % 360 + 540) % 360 - 180; var start = performance.now(), from = rot;
      vel = 0; var anim = function (t) { var p = Math.min(1, (t - start) / 600), e = 1 - Math.pow(1 - p, 3); rot = from + diff * e; paint(); if (p < 1) requestAnimationFrame(anim); else vel = reduce ? 0 : -0.06; }; requestAnimationFrame(anim); };
    stage.addEventListener("pointerdown", function (e) { drag = true; moved = false; sx = e.clientX; srot = rot; stage.classList.add("drag"); });
    window.addEventListener("pointermove", function (e) { if (!drag) return; var dx = e.clientX - sx; if (Math.abs(dx) > 5) moved = true; var nr = srot + dx * 0.25; vel = nr - rot; rot = nr; paint(); });
    window.addEventListener("pointerup", function () { if (!drag) return; drag = false; stage.classList.remove("drag"); vel = clamp(vel, -6, 6); });
    stage.addEventListener("click", function (e) { if (moved) { e.preventDefault(); moved = false; return; } var it = e.target.closest(".ring-item"); if (!it) return; var i = items.indexOf(it); if (i !== front) { e.preventDefault(); snapTo(i); } }, true);
    $(".ring-prev", sec).addEventListener("click", function () { snapTo((front - 1 + n) % n); });
    $(".ring-next", sec).addEventListener("click", function () { snapTo((front + 1) % n); });
    sec.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") snapTo((front - 1 + n) % n); if (e.key === "ArrowRight") snapTo((front + 1) % n); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; go(); }).observe(stage);
    document.addEventListener("visibilitychange", go);
    layout(); paint(); go();
    window.addEventListener("resize", layout);
  });

  /* Steps slide sideways while the section is pinned (computers and tablets) */
  var pin = $(".pin");
  if (pin && !reduce && window.matchMedia("(min-width: 901px)").matches) {
    pin.classList.add("live");
    var track = $(".pin-track", pin), view = $(".pin-view", pin), meter = $(".pin-meter", pin);
    var upd = function () {
      var r = pin.getBoundingClientRect(), total = pin.offsetHeight - innerHeight, p = clamp(-r.top / (total || 1), 0, 1);
      var dist = Math.max(0, track.scrollWidth - view.clientWidth + parseFloat(getComputedStyle(view).paddingLeft) * 0);
      track.style.setProperty("--tx", (-dist * p).toFixed(1) + "px");
      if (meter) meter.style.setProperty("--pp", p.toFixed(4));
    };
    var pr2 = 0; window.addEventListener("scroll", function () { if (!pr2) pr2 = requestAnimationFrame(function () { pr2 = 0; upd(); }); }, { passive: true });
    window.addEventListener("resize", upd); upd();
  }

  /* Nova + yra slide together into Novyra */
  var merge = $(".merge");
  if (merge && !reduce) {
    var mu = function () { var r = merge.getBoundingClientRect(), p = clamp((innerHeight - r.top) / (innerHeight * 0.75), 0, 1); merge.style.setProperty("--m", p.toFixed(3)); };
    window.addEventListener("scroll", mu, { passive: true }); mu();
  }

  /* Numbers count up when they come on screen */
  var nums = $$("[data-count]");
  if (nums.length && !reduce && "IntersectionObserver" in window) {
    var co = new IntersectionObserver(function (es) { es.forEach(function (e) {
      if (!e.isIntersecting) return; co.unobserve(e.target);
      var el = e.target, to = +el.getAttribute("data-count"), t0 = performance.now();
      var step = function (t) { var p = Math.min(1, (t - t0) / 1200), v = Math.round(to * (1 - Math.pow(1 - p, 3))); el.textContent = v; if (p < 1) requestAnimationFrame(step); };
      el.textContent = "0"; requestAnimationFrame(step);
    }); }, { threshold: 0.6 });
    nums.forEach(function (n) { co.observe(n); });
  }

  /* Footer letters: split for the hover lift, and a wave when the footer comes into view */
  $$(".foot-big").forEach(function (fb) {
    var txt = fb.textContent; fb.textContent = "";
    txt.split("").forEach(function (ch) { var s = document.createElement("span"); s.className = "l"; s.textContent = ch === " " ? "\u00a0" : ch; fb.appendChild(s); });
    if (!reduce && "IntersectionObserver" in window) {
      var fo = new IntersectionObserver(function (es) { if (!es[0].isIntersecting) return; fo.disconnect();
        $$(".l", fb).forEach(function (l, i) { setTimeout(function () { l.classList.add("up"); setTimeout(function () { l.classList.remove("up"); }, 380); }, i * 45); });
      }, { threshold: 0.5 });
      fo.observe(fb);
    }
  });
})();


/* Silk light shader on dark surfaces (bookmark cards, call to action, footer) and the services arc */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "precision mediump float;uniform vec2 r;uniform float t;uniform float seed;uniform float tone;",
    "void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=(uv-.5)*vec2(r.x/r.y,1.)*2.2;float tt=t*.22+seed*7.;",
    "for(int i=1;i<6;i++){float fi=float(i);p.x+=.42/fi*sin(fi*p.y*1.25+tt+fi*1.7+seed);p.y+=.36/fi*cos(fi*p.x*1.05+tt*.8+seed*2.);}",
    "float b=.5+.5*sin(p.x*1.6+p.y*1.15+tt*1.3);float g=pow(b,5.);float h=pow(b,26.);",
    "vec3 ink=vec3(.043,.059,.118);vec3 deep=vec3(.114,.227,.541);vec3 sp=vec3(.231,.51,.965);vec3 lt=vec3(.576,.773,.992);",
    "vec3 col=mix(ink,deep,smoothstep(.15,.85,b)*.75*tone);col+=sp*g*.85*tone;col+=lt*h*.9*tone;",
    "float v=smoothstep(1.35,.2,length(uv-vec2(.55,.35)));col*=mix(.55,1.,v);",
    "gl_FragColor=vec4(col,1.);}"
  ].join("\n");
  $$("canvas.silk").forEach(function (cv, idx) {
    var gl = cv.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return;
    var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    var a = sh(gl.VERTEX_SHADER, VS), b = sh(gl.FRAGMENT_SHADER, FS); if (!a || !b) return;
    var pr = gl.createProgram(); gl.attachShader(pr, a); gl.attachShader(pr, b); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(pr, "r"), uT = gl.getUniformLocation(pr, "t"), uS = gl.getUniformLocation(pr, "seed"), uTone = gl.getUniformLocation(pr, "tone");
    var seed = parseFloat(cv.getAttribute("data-seed") || idx * 1.37), tone = parseFloat(cv.getAttribute("data-tone") || 1);
    var raf = 0, on = false, t0 = performance.now(), hover = 1, hv = 1;
    var size = function () { var d = Math.min(window.devicePixelRatio || 1, 1.5) * 0.7, w = Math.max(2, Math.round(cv.clientWidth * d)), h = Math.max(2, Math.round(cv.clientHeight * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } };
    var draw = function (now) {
      raf = 0; size(); hv += (hover - hv) * 0.08;
      gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, reduce ? 4 : (now - t0) / 1000 * hv); gl.uniform1f(uS, seed); gl.uniform1f(uTone, tone);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (on && !reduce && !document.hidden) raf = requestAnimationFrame(draw);
    };
    var go = function () { if (!raf) raf = requestAnimationFrame(draw); };
    var host = cv.parentElement;
    if (host && host.classList.contains("bm")) { hover = 0.6; host.addEventListener("pointerenter", function () { hover = 2.4; }); host.addEventListener("pointerleave", function () { hover = 0.6; }); }
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { on = es[0].isIntersecting; if (on) go(); }, { rootMargin: "100px" }).observe(cv);
    else { on = true; go(); }
    document.addEventListener("visibilitychange", function () { if (!document.hidden && on) go(); });
    window.addEventListener("resize", go);
    go();
  });

  /* Arc carousel: items sit on a curve; the centre one is captioned; drag, arrows, dots, keys or tap */
  $$("[data-arc]").forEach(function (arc) {
    var stage = $(".arc-stage", arc), items = $$(".arc-item", arc), n = items.length, cur = 0, cap = $(".arc-cap", arc), dots = $(".arc-dots", arc);
    items.forEach(function (it, i) { var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Show " + it.getAttribute("data-title")); b.addEventListener("click", function () { show(i); }); dots.appendChild(b); });
    var off = function (i, c) { var d = i - c; if (d > n / 2) d -= n; if (d < -n / 2) d += n; return d; };
    function paint(drag) {
      var W = stage.clientWidth, iw = items[0].offsetWidth, R = Math.max(W * 0.9, 700), step = (iw + 22) / R;
      items.forEach(function (it, i) {
        var d = off(i, cur) + (drag || 0), ang = d * step, x = Math.sin(ang) * R, y = (1 - Math.cos(ang)) * R;
        it.style.setProperty("--ax", x.toFixed(1) + "px"); it.style.setProperty("--ay", y.toFixed(1) + "px");
        it.style.setProperty("--ar", (ang * 180 / Math.PI).toFixed(2) + "deg"); it.style.setProperty("--as", (Math.abs(d) < .5 ? 1.12 : 1).toFixed(2));
        it.style.setProperty("--ao", Math.max(0, 1 - Math.abs(d) * 0.16).toFixed(2)); it.style.zIndex = 20 - Math.round(Math.abs(d) * 2);
      });
      $$("button", dots).forEach(function (b, i) { b.setAttribute("aria-current", i === cur ? "true" : "false"); });
    }
    function show(i) {
      cur = (i + n) % n; paint(); var it = items[cur];
      cap.classList.add("swap");
      setTimeout(function () {
        $("h2", cap).textContent = it.getAttribute("data-title"); $("p", cap).textContent = it.getAttribute("data-text");
        var a = $("a", cap); a.href = it.getAttribute("data-href"); $(".lbl", a).textContent = it.getAttribute("data-cta");
        cap.classList.remove("swap");
      }, reduce ? 0 : 200);
    }
    $(".arc-prev", arc).addEventListener("click", function () { show(cur - 1); });
    $(".arc-next", arc).addEventListener("click", function () { show(cur + 1); });
    arc.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") show(cur - 1); if (e.key === "ArrowRight") show(cur + 1); });
    var sx = 0, dx = 0, down = false, moved = false;
    stage.addEventListener("pointerdown", function (e) { down = true; moved = false; sx = e.clientX; dx = 0; });
    window.addEventListener("pointermove", function (e) { if (!down) return; dx = e.clientX - sx; if (Math.abs(dx) > 6) { moved = true; stage.classList.add("drag"); paint(-dx / (items[0].offsetWidth + 22)); } });
    window.addEventListener("pointerup", function () { if (!down) return; down = false; stage.classList.remove("drag"); if (moved) show(cur - Math.round(dx / (items[0].offsetWidth + 22))); else paint(); });
    stage.addEventListener("click", function (e) { if (moved) { moved = false; return; } var it = e.target.closest(".arc-item"); if (it) show(items.indexOf(it)); });
    window.addEventListener("resize", function () { paint(); });
    paint();
    if (!reduce && "IntersectionObserver" in window) {
      var timer = 0, vis = false;
      var auto = function () { clearInterval(timer); if (vis) timer = setInterval(function () { show(cur + 1); }, 4200); };
      new IntersectionObserver(function (es) { vis = es[0].isIntersecting; auto(); }).observe(stage);
      arc.addEventListener("pointerenter", function () { clearInterval(timer); }); arc.addEventListener("pointerleave", auto);
      arc.addEventListener("focusin", function () { clearInterval(timer); });
    }
  });
})();

/* Bookmark card headlines share one size: the size at which the longest one fits its card */
(function () {
  var fit = function () {
    var bs = Array.prototype.slice.call(document.querySelectorAll(".bm b")); if (!bs.length) return;
    bs.forEach(function (b) { b.style.fontSize = ""; });
    var scale = 1;
    bs.forEach(function (b) {
      var avail = b.clientWidth, probe = document.createElement("span");
      probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font:inherit;letter-spacing:inherit";
      b.appendChild(probe); var max = 0;
      b.textContent.split(/\s+/).forEach(function (w) { if (!w) return; probe.textContent = w; max = Math.max(max, probe.offsetWidth + 2); });
      b.removeChild(probe); if (max > avail) scale = Math.min(scale, avail / max);
    });
    if (scale < 1) { var fs = parseFloat(getComputedStyle(bs[0]).fontSize) * scale * 0.98; bs.forEach(function (b) { b.style.fontSize = Math.floor(fs) + "px"; }); }
  };
  fit(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener("load", fit); window.addEventListener("resize", function () { requestAnimationFrame(fit); });
})();
