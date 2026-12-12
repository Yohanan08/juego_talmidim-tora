/* Talmidim de la Torá — lógica de la app
   Todo gira alrededor de la parashá de la semana y de la aliyá de cada día
   (domingo = aliyá 1 … Shabat = aliyá 7). */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const main = $("#contenido");

  /* ---------- Guardado local ---------- */
  const guardado = {
    get(k, d) { try { const v = localStorage.getItem("tt_" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("tt_" + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };
  let zona = guardado.get("zona", "ninos");
  let estrellas = guardado.get("estrellas", 0);
  let reloj = null, sensor = null, general = false;
  function quitarSensor() { if (sensor) { window.removeEventListener("deviceorientation", sensor); sensor = null; } }

  const mezclar = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esNino = () => zona === "ninos";
  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const espera = (ms) => new Promise(r => setTimeout(r, ms));
  const tarjeta = (c, href, ico, nom, sub) => `<a class="tarjeta" style="--c:${c}" href="${href}"><span class="ico">${ico}</span><strong>${nom}</strong><small>${sub}</small></a>`;

  function pintarBarra() {
    document.body.dataset.zona = zona;
    $("#zonaBtn").textContent = esNino() ? "🧒 Niños" : "🧑 Jóvenes";
    $("#estrellas").textContent = "⭐ " + estrellas;
  }
  /* ---------- Sonidos (Web Audio, sin archivos) y confeti ---------- */
  const Sonido = (() => {
    let ctx = null;
    const activo = () => guardado.get("sonido", true);
    const ac = () => {
      if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } }
      if (ctx && ctx.state === "suspended") ctx.resume();
      return ctx;
    };
    const nota = (f, t0, dur, tipo = "sine", vol = 0.15) => {
      const c = ac(); if (!c) return;
      const t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
      o.type = tipo; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
    };
    const ruido = (t0, dur, vol = 0.2, freq = 1800) => {
      const c = ac(); if (!c) return;
      const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
      for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      f.type = "bandpass"; f.frequency.value = freq; g.gain.value = vol;
      s.buffer = b; s.connect(f); f.connect(g); g.connect(c.destination); s.start(c.currentTime + t0);
    };
    const S = {
      bien: () => { nota(660, 0, .12, "triangle"); nota(880, .09, .12, "triangle"); nota(1320, .18, .22, "triangle"); },
      mal: () => { nota(240, 0, .22, "sawtooth", .07); nota(170, .18, .32, "sawtooth", .07); },
      pasar: () => { nota(420, 0, .12, "square", .05); nota(300, .1, .16, "square", .05); },
      tic: () => nota(1050, 0, .05, "square", .04),
      carta: () => ruido(0, .12, .25, 3200),
      paso: () => nota(560, 0, .07, "triangle", .1),
      dado: () => { for (let i = 0; i < 7; i++) ruido(i * .07, .05, .35, 900 + Math.random() * 900); },
      fin: () => { nota(523, 0, .18, "sawtooth", .08); nota(392, .2, .4, "sawtooth", .08); },
      ganar: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => nota(f, i * .13, i === 5 ? .5 : .16, "triangle", .14))
    };
    return {
      activo,
      alternar() { guardado.set("sonido", !activo()); return activo(); },
      preparar: ac,
      tocar(t) { if (!activo()) return; try { if (S[t]) S[t](); } catch (e) { /* sin sonido */ } }
    };
  })();
  function confeti(ms = 3000) {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = document.createElement("canvas"); c.className = "confeti"; document.body.appendChild(c);
    const x = c.getContext("2d"), W = c.width = innerWidth, H = c.height = innerHeight;
    const cols = ["#f5b301", "#0038b8", "#1e9e5a", "#d93b3b", "#7b3fa0", "#00a3c4", "#ffffff"];
    const ps = Array.from({ length: 170 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .4, y: H * .4, vx: (Math.random() - .5) * 14, vy: -Math.random() * 15 - 4,
      r: Math.random() * 7 + 5, c: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6, va: (Math.random() - .5) * .35 }));
    const t0 = performance.now();
    (function cuadro(t) {
      x.clearRect(0, 0, W, H);
      ps.forEach(p => { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); });
      if (t - t0 < ms) requestAnimationFrame(cuadro); else c.remove();
    })(t0);
  }
  function ganar(n) { if (n > 0) { estrellas += n; guardado.set("estrellas", estrellas); pintarBarra(); } }

  $("#zonaBtn").addEventListener("click", () => {
    zona = esNino() ? "jovenes" : "ninos";
    guardado.set("zona", zona);
    pintarBarra(); ruta();
  });

  const firma = () => `<footer class="firma"><p>${APP.despedida}<br><strong>${APP.ministerio}</strong> · Am Israel Jai<br>
    <a href="${APP.enlace}" target="_blank" rel="noopener">Más recursos</a></p></footer>`;

  /* =========================================================
     Parashá de la semana y aliyá del día
     ========================================================= */
  const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Shabat"];
  const aliyaHoy = () => new Date().getDay() + 1;
  const diaHoy = () => DIAS[new Date().getDay()];
  const semanaKey = () => { const d = new Date(); d.setDate(d.getDate() + (6 - d.getDay())); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };

  let P = guardado.get("parasha", 0);
  if (!(P >= 0 && P < PARASHOT.length)) P = 0;
  let notaP = guardado.get("manual", "") === semanaKey() ? "Elegida por ti." : "";
  const datos = (i = P) => (typeof JUEGOS_PARASHA !== "undefined" && JUEGOS_PARASHA[i]) || null;
  const plus = (i = P) => (typeof BERESHIT_PLUS !== "undefined" && BERESHIT_PLUS[i]) || null;
  const D = () => general ? null : datos();
  const nombreP = (i = P) => PARASHOT[i][1];
  const pdfParasha = (i = P) => `parashot/parasha-${String(i + 1).padStart(2, "0")}.pdf`;
  const colores = (t) => t.replace(/\[(\d)\]/g, '<b class="k$1">').replace(/\[\/\]/g, "</b>");

  function buscarParasha(titulo) {
    const t = titulo.replace(/^Parashat\s+/i, "").trim();
    let i = PARASHOT.findIndex(p => p[0] === t);
    if (i < 0) i = PARASHOT.findIndex(p => t.startsWith(p[0] + "-")); // parashot dobles
    return i;
  }
  function elegirParasha(i) { P = i; guardado.set("parasha", i); guardado.set("manual", semanaKey()); notaP = "Elegida por ti."; }

  const selectorParasha = () => {
    const semana = guardado.get("parasha_semana", -1);
    return `<section class="selp">
      <p class="fila"><label for="selP"><strong>Cambiar parashá:</strong></label>
      <select id="selP">${PARASHOT.map((y, i) => `<option value="${i}" ${i === P ? "selected" : ""}>${i + 1}. ${y[1]}${datos(i) ? " 🎮" : ""}</option>`).join("")}</select></p>
      ${semana >= 0 && semana !== P ? `<p class="fila"><button class="btn linea" id="volverSemana">↩ Volver a la de esta semana (${nombreP(semana)})</button></p>` : ""}
      <p class="sub">🎮 = parashá con juegos propios. Los demás libros de la Torá llegan por etapas.</p></section>`;
  };
  function activarSelector() {
    const s = $("#selP");
    if (s) s.addEventListener("change", e => { elegirParasha(+e.target.value); ruta(); });
    const v = $("#volverSemana");
    if (v) v.addEventListener("click", () => {
      P = guardado.get("parasha_semana", P); guardado.set("parasha", P); guardado.set("manual", "");
      notaP = "Lectura de esta semana según Yerushaláyim."; ruta();
    });
  }

  // Con internet, consulta en Hebcal la parashá de esta semana según Yerushaláyim
  function parashaAutomatica() {
    if (!navigator.onLine || !window.fetch) { if (!notaP) notaP = "Sin conexión: se muestra la última parashá guardada."; return; }
    fetch("https://www.hebcal.com/shabbat?cfg=json&geonameid=281184&M=on")
      .then(r => r.json())
      .then(d => {
        const it = (d.items || []).find(y => y.category === "parashat");
        const i = it ? buscarParasha(it.title) : -1;
        if (i < 0) return;
        guardado.set("parasha_semana", i);
        if (guardado.get("manual", "") === semanaKey()) return;
        P = i; guardado.set("parasha", i);
        notaP = "Lectura de esta semana según Yerushaláyim.";
        const h = location.hash;
        if (h === "" || h === "#" || h === "#/" || h === "#/parasha" || h === "#/juegos") ruta();
      })
      .catch(() => { if (!notaP) notaP = "Sin conexión: se muestra la última parashá guardada."; });
  }

  const resumenCompleto = (i = P) => {
    const r = typeof RESUMENES !== "undefined" && RESUMENES[i], d = datos(i);
    if (!r || !d) return d ? semanaLista(d) : "";
    return `<h2 class="titulo-sec">📜 Resumen completo de ${nombreP(i)}</h2>
      <ol class="resumen">${r.map((t, k) => `<li><h3><span class="num-aliya" style="background:${["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#90a4ae"][k]}">${k + 1}</span>${d.al[k][0]} ${d.al[k][1]}</h3>
        <p>${t}</p><p class="sub">📖 Aliyá ${k + 1} · ${d.al[k][3]}</p></li>`).join("")}</ol>`;
  };
  const semanaLista = (d) => `<h2 class="titulo-sec">📅 La semana día por día</h2>
    <ol class="semana">${d.al.map((a, k) => `<li class="${k + 1 === aliyaHoy() ? "es-hoy" : ""}"><details ${k + 1 === aliyaHoy() ? "open" : ""}>
      <summary><span class="dia">${DIAS[k]}</span><span>${a[0]} ${a[1]}</span>${k + 1 === aliyaHoy() ? '<span class="insignia">Hoy</span>' : ""}</summary>
      <p>${a[2]}</p><p class="sub">📖 Aliyá ${k + 1} · ${a[3]}</p></details></li>`).join("")}</ol>`;

  /* ---------- Inicio ---------- */
  function inicio() {
    const p = PARASHOT[P], d = datos(), x = plus(), h = aliyaHoy();
    const al = d ? d.al[h - 1] : null;
    const [fT, fR] = x ? x.frase.split(" — ") : [VERSOS[new Date().getDay() % VERSOS.length].t, VERSOS[new Date().getDay() % VERSOS.length].r];
    const acciones = [
      tarjeta("#1e88e5", "#/parasha", "📖", "La historia", !x ? "Resumen de la parashá" : esNino() ? "Con colores y el Mashíaj" : "Estudio y el Mashíaj"),
      x ? tarjeta("#f9a825", "#/parasha/colorear", "🎨", "Colorear", "Dibujo de " + p[1]) : "",
      x ? tarjeta("#ef6c00", "#/parasha/rompe", "🧩", "Rompecabezas", "4 imágenes · 2 formas de jugar") : "",
      tarjeta("#00897b", "#/juego/aventura", "🛡️", "Guardianes del Pacto", d ? "Tablero de " + p[1] : "Tablero con muñequitos"),
      tarjeta("#8e24aa", "#/juego/quien", "🎭", "¿Quién soy?", d ? "El concurso de la parashá" : "Mímica en la frente"),
      tarjeta("#d81b60", "#/juegos", "🎮", "Más juegos", d ? "Todos de " + p[1] : "De toda la Torá")
    ].join("");
    main.innerHTML = `
      <section class="heroe">
        <p class="antetitulo">Parashá de esta semana</p>
        <h1>${p[1]} <small>«${p[2]}»</small></h1>
        <p>${p[3]}${notaP ? " · " + notaP : ""}</p>
      </section>
      <section class="hoy">
        <p class="hoy-dia">Hoy es ${diaHoy()} · Aliyá ${h} de 7</p>
        ${al ? `<h2>${al[0]} ${al[1]}</h2><p>${al[2]}</p><p class="sub">📖 Lectura de hoy: ${al[3]}</p>`
             : `<p>${p[4]}</p><p class="sub">La lectura día por día y los juegos propios de esta parashá llegan pronto.</p>`}
      </section>
      <section class="rejilla">${acciones}</section>
      ${d ? semanaLista(d) : ""}
      <section class="verso"><small>Para memorizar esta semana</small><br><q>${fT}</q><cite>${fR || ""}</cite></section>
      ${selectorParasha()}
      <h2 class="titulo-sec">Más para aprender</h2>
      <section class="rejilla">
        ${tarjeta("#5e35b1", "#/profecias", "📜", "Profecías", "El Mashíaj anunciado")}
        ${tarjeta("#43a047", "#/mesa", "🎲", "En familia", "Juegos para imprimir")}
        ${tarjeta("#00897b", "#/historias", "📚", "Más historias", "De Bereshit a Devarim")}
        ${tarjeta("#8e24aa", "#/alefbet", "🔤", "Alef-Bet", "Letras y palabras")}
      </section>
      <p class="sub" style="margin-top:16px">Estás en la zona de <strong>${esNino() ? "niños" : "jóvenes"}</strong>. Cámbiala con el botón dorado de arriba.</p>
      ${firma()}`;
    activarSelector();
  }

  /* ---------- Historias generales ---------- */
  function historias() {
    main.innerHTML = `<a class="volver" href="#/">← Inicio</a><h1>Más historias de la Torá</h1><p class="sub">Toca una historia para leerla.</p>
      <section class="rejilla ancha">${HISTORIAS.map(h => `
        <a class="tarjeta" style="--c:${h.color}" href="#/historia/${h.id}">
          <span class="ico">${h.emoji}</span><strong>${h.titulo}</strong><small>${h.ref}</small>
          ${guardado.get("leida_" + h.id, false) ? "<small> · ✅ Leída</small>" : ""}</a>`).join("")}
      </section>`;
  }
  function historia(id) {
    const h = HISTORIAS.find(x => x.id === id);
    if (!h) return historias();
    const leida = guardado.get("leida_" + h.id, false);
    main.innerHTML = `<a class="volver" href="#/historias">← Historias</a>
      <article class="historia">
        <span class="emoji" aria-hidden="true">${h.emoji}</span>
        <h1>${h.titulo}</h1><p class="sub">${h.ref}</p>
        ${(esNino() ? h.ninos : h.jovenes).map(p => `<p>${p}</p>`).join("")}
        <section class="caja pregunta"><h3>💬 Para conversar en familia</h3><p>${h.pregunta}</p></section>
        <section class="caja mashiaj"><h3>✨ El Mashíaj en esta historia</h3><p>${h.mashiaj}</p></section>
        <p class="fila"><button class="btn oro" id="leida" ${leida ? "disabled" : ""}>${leida ? "✅ Ya la leíste" : "¡La leí! +2 ⭐"}</button></p>
      </article>`;
    $("#leida").addEventListener("click", (e) => {
      guardado.set("leida_" + h.id, true); ganar(2);
      e.target.disabled = true; e.target.textContent = "✅ Ya la leíste";
    });
  }

  /* =========================================================
     La parashá: historia, semana, colorear, rompecabezas y el Mashíaj al final
     ========================================================= */
  function parasha(sub) {
    if (sub === "colorear") return colorear();
    if (sub === "rompe") return rompe();
    const p = PARASHOT[P], x = plus(), d = datos();
    const cab = `<p class="num">Parashá ${P + 1} de 54 · ${p[3]}</p>
      <h1>${p[1]} <small class="sub">«${p[2]}»</small></h1>${notaP ? `<p class="sub">${notaP}</p>` : ""}`;
    const mashiaj = (texto, extra) => `<section class="caja mashiaj final-mashiaj"><h3>✨ ${p[1]} y el Mashíaj Yeshúa</h3><p>${texto}</p>${extra || ""}</section>`;
    let cuerpo;
    if (!x) {
      cuerpo = `<p style="font-size:1.15rem">${p[4]}</p>
        <section class="caja pregunta"><h3>💬 Pregunta</h3><p>${p[5]}</p></section>
        <section class="caja"><h3>👨‍👩‍👧‍👦 Reto familiar</h3><p>${RETOS[P % RETOS.length]}</p></section>
        <p class="sub" style="margin-top:12px">La historia con colores, el dibujo para colorear, el rompecabezas, la lectura día por día y la conexión con el Mashíaj de esta parashá llegan en las próximas entregas. Ya están completos los libros de Bereshit y Shemot (23 parashot); Vayikrá, Bemidbar y Devarim llegan por etapas.</p>`;
    } else if (esNino()) {
      cuerpo = `${dibujoSVG(P)}
        <section class="cuento">${x.n.map(t => `<p>${colores(t)}</p>`).join("")}</section>
        <p class="fila">
          <a class="btn oro" href="#/parasha/colorear">🎨 Colorear</a>
          <a class="btn" href="#/parasha/rompe">🧩 Rompecabezas (4 imágenes)</a>
          <a class="btn linea" href="${pdfParasha()}" download>⬇ Hojas para imprimir</a></p>
        ${resumenCompleto()}
        <section class="palabra"><span class="texto-hebreo" lang="he">${x.pal[0]}</span><p><strong>${x.pal[1]}</strong> significa <strong>${x.pal[2]}</strong><br><small>Palabra de la parashá</small></p></section>
        <section class="verso"><small>Para memorizar</small><br><q>${x.frase.split(" — ")[0]}</q><cite>${x.frase.split(" — ")[1] || ""}</cite></section>
        <section class="caja pregunta"><h3>💬 Para conversar</h3><ul>${x.pn.map(q => `<li>${q}</li>`).join("")}</ul></section>
        ${mashiaj(d ? d.mk : x.m, d ? `<details class="mas"><summary>Para leer con papá y mamá</summary><p>${x.m}</p></details>` : "")}`;
    } else {
      cuerpo = `<p style="font-size:1.1rem">${p[4]}</p>
        ${resumenCompleto()}
        <h2 class="titulo-sec">🔎 Tres ideas para profundizar</h2>
        <ol class="ideas">${x.j.map(t => `<li>${t}</li>`).join("")}</ol>
        <section class="palabra"><span class="texto-hebreo" lang="he">${x.pal[0]}</span><p><strong>${x.pal[1]}</strong> significa <strong>${x.pal[2]}</strong><br><small>${x.frase}</small></p></section>
        <h2 class="titulo-sec">🧠 Ponte a prueba</h2>
        <section id="prueba">${x.q.map((q, n) => `<section class="miniq" data-n="${n}"><p><strong>${n + 1}. ${q[0]}</strong></p>
          <p class="opciones">${mezclar(q[1]).map(o => `<button class="opcion">${o}</button>`).join("")}</p><p class="aviso"></p></section>`).join("")}</section>
        <section class="caja pregunta"><h3>🎯 Reto de la semana</h3><p>${x.reto}</p></section>
        <p class="fila">
          <a class="btn" href="#/parasha/rompe">🧩 Rompecabezas (4 imágenes)</a>
          <a class="btn linea" href="${pdfParasha()}" download>⬇ Hoja de estudio (PDF)</a></p>
        ${mashiaj(x.m)}`;
    }
    main.innerHTML = `<article class="parasha">${cab}${cuerpo}</article>${selectorParasha()}${firma()}`;
    activarSelector();
    main.querySelectorAll(".miniq").forEach(sec => sec.querySelectorAll(".opcion").forEach(b => b.addEventListener("click", () => {
      if (sec.dataset.hecha) return; sec.dataset.hecha = "1";
      const q = x.q[+sec.dataset.n], bien = b.textContent === q[1][0];
      sec.querySelectorAll(".opcion").forEach(o => { if (o.textContent === q[1][0]) o.classList.add("bien"); else if (o === b) o.classList.add("error"); });
      sec.querySelector(".aviso").textContent = (bien ? "¡Correcto! +1 ⭐ " : "") + "📖 " + q[2];
      if (bien) ganar(1);
    })));
  }

  /* ---------- Colorear ---------- */
  function colorear() {
    const i = P;
    if (!plus(i)) { location.hash = "#/parasha"; return; }
    const PALETA = ["#e53935", "#fb8c00", "#fdd835", "#7cb342", "#2e7d32", "#4fc3f7", "#1e3a8a", "#8e24aa", "#f48fb1", "#8d6e63", "#f6c85f", "#bdbdbd", "#263238", "#ffffff"];
    let color = PALETA[0], ejemplo = false;
    let pintado = guardado.get("color_" + i, null);
    main.innerHTML = `<a class="volver" href="#/parasha">← ${nombreP(i)}</a>
      <h1>🎨 Colorea: ${nombreP(i)}</h1>
      <p class="sub">Elige un color y toca cada parte del dibujo. Se guarda solo.</p>
      <section class="lienzo">${dibujoSVG(i)}</section>
      <section class="paleta">${PALETA.map((c, k) => `<button class="tinta ${k === 0 ? "activa" : ""}" data-c="${c}" style="background:${c}" aria-label="Color ${k + 1}"></button>`).join("")}</section>
      <p class="fila"><button class="btn linea" id="borrar">🧽 Borrar todo</button><button class="btn linea" id="ejemplo">👀 Ver ejemplo</button></p>
      <p class="fila"><a class="btn oro" href="#/parasha/rompe">🧩 Armar mi dibujo como rompecabezas</a>
        <a class="btn linea" href="${pdfParasha(i)}" download>⬇ Imprimir para colorear</a></p>
      <p class="aviso" id="aviso" aria-live="polite"></p>`;
    const formas = Array.from(main.querySelectorAll(".dibujo .p"));
    if (!pintado || pintado.length !== formas.length) pintado = formas.map(() => "#ffffff");
    const aplicar = () => formas.forEach((s, k) => s.setAttribute("fill", ejemplo ? s.dataset.o : pintado[k]));
    formas.forEach((s, k) => {
      s.dataset.o = s.getAttribute("fill");
      s.addEventListener("click", () => {
        if (ejemplo) return;
        pintado[k] = color; s.setAttribute("fill", color); guardado.set("color_" + i, pintado);
        const hechas = pintado.filter(c => c !== "#ffffff").length;
        if (hechas >= formas.length * 0.7 && !guardado.get("colorlisto_" + i, false)) {
          guardado.set("colorlisto_" + i, true); ganar(3); $("#aviso").textContent = "🎉 ¡Qué hermoso te quedó! +3 ⭐";
        }
      });
    });
    aplicar();
    main.querySelectorAll(".tinta").forEach(b => b.addEventListener("click", () => {
      color = b.dataset.c; main.querySelectorAll(".tinta").forEach(t => t.classList.toggle("activa", t === b));
    }));
    $("#borrar").addEventListener("click", () => { pintado = formas.map(() => "#ffffff"); guardado.set("color_" + i, pintado); ejemplo = false; $("#ejemplo").textContent = "👀 Ver ejemplo"; aplicar(); });
    $("#ejemplo").addEventListener("click", (e) => { ejemplo = !ejemplo; e.target.textContent = ejemplo ? "✏️ Volver a mi dibujo" : "👀 Ver ejemplo"; aplicar(); });
  }

  /* ---------- Imágenes para los rompecabezas (400 × 300) ---------- */
  const partirTexto = (t, max) => {
    const out = []; let l = "";
    for (const w of t.split(" ")) { if ((l + " " + w).trim().length > max && l) { out.push(l); l = w; } else l = (l + " " + w).trim(); }
    if (l) out.push(l); return out;
  };
  const estrellaDavid = (cx, cy, r, color, op) => {
    const tri = (giro) => [0, 1, 2].map(k => { const a = (giro + k * 120 - 90) * Math.PI / 180; return (cx + r * Math.cos(a)).toFixed(1) + "," + (cy + r * Math.sin(a)).toFixed(1); }).join(" ");
    return `<g fill="none" stroke="${color}" stroke-width="${(r / 9).toFixed(1)}" opacity="${op}"><polygon points="${tri(0)}"/><polygon points="${tri(60)}"/></g>`;
  };
  function mosaicoSVG(i) {
    const d = datos(i), p = PARASHOT[i];
    const pos = [[62, 132], [154, 132], [246, 132], [338, 132], [108, 226], [200, 226], [292, 226]];
    const F = "font-family:Nunito,'Segoe UI',system-ui,sans-serif";
    let s = `<defs><linearGradient id="mosG${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b2a6f"/><stop offset="1" stop-color="#1e63c6"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#mosG${i})"/>${estrellaDavid(200, 175, 120, "#ffffff", .07)}`;
    [[30, 80], [370, 76], [20, 280], [380, 286], [200, 92], [150, 290]].forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="2" fill="#ffe082" opacity=".8"/>`; });
    s += `<rect x="20" y="10" width="360" height="54" rx="14" fill="#f2b705" stroke="#5d3a12" stroke-width="2.5"/>
      <text x="200" y="36" text-anchor="middle" style="${F};font-size:19px;font-weight:800" fill="#3e2723">PARASHÁ ${i + 1} · ${esc(p[1].toUpperCase())}</text>
      <text x="200" y="54" text-anchor="middle" style="${F};font-size:11px;font-weight:700" fill="#5d3a12">«${esc(p[2])}» · las 7 aliyot</text>
      <polyline points="${pos.map(q => q.join(",")).join(" ")}" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round" opacity=".7"/>`;
    d.al.forEach((a, k) => {
      const [x, y] = pos[k], ls = partirTexto(a[1], 17), l1 = ls[0], l2 = ls.slice(1).join(" ");
      s += `<circle cx="${x}" cy="${y}" r="33" fill="${COLORES_ETAPA[k]}" stroke="#ffffff" stroke-width="3"/>
        <circle cx="${x}" cy="${y}" r="26" fill="#fffaf0"/>
        <text x="${x}" y="${y + 9}" text-anchor="middle" style="font-size:25px">${a[0]}</text>
        <circle cx="${x + 24}" cy="${y - 24}" r="10" fill="#13233f" stroke="#ffffff" stroke-width="2"/>
        <text x="${x + 24}" y="${y - 20}" text-anchor="middle" style="${F};font-size:11px;font-weight:800" fill="#ffffff">${k + 1}</text>
        <text x="${x}" y="${y + 47}" text-anchor="middle" style="${F};font-size:9.5px;font-weight:800" fill="#ffffff">${esc(l1 || "")}</text>
        ${l2 ? `<text x="${x}" y="${y + 58}" text-anchor="middle" style="${F};font-size:9.5px;font-weight:800" fill="#ffffff">${esc(l2)}</text>` : ""}`;
    });
    return s;
  }
  function cartelSVG(i) {
    const x = plus(i), p = PARASHOT[i], [t, r] = x.frase.split(" — ");
    const F = "font-family:Nunito,'Segoe UI',system-ui,sans-serif";
    const lineas = partirTexto("«" + t + "»", 30), y0 = 168 - (lineas.length - 1) * 11;
    return `<defs><linearGradient id="carG${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1f4d"/><stop offset="1" stop-color="#1e3a8a"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#carG${i})"/>
      <rect x="12" y="12" width="376" height="276" rx="16" fill="none" stroke="#f2b705" stroke-width="4"/>
      <rect x="22" y="22" width="356" height="256" rx="11" fill="none" stroke="#f2b705" stroke-width="1.5" opacity=".7"/>
      ${estrellaDavid(46, 46, 16, "#f2b705", .9)}${estrellaDavid(354, 46, 16, "#f2b705", .9)}${estrellaDavid(46, 254, 16, "#f2b705", .9)}${estrellaDavid(354, 254, 16, "#f2b705", .9)}
      <text x="200" y="82" text-anchor="middle" direction="rtl" style="font-family:'SBL Hebrew','Noto Serif Hebrew','Times New Roman',serif;font-size:46px;font-weight:700" fill="#f2b705">${x.pal[0]}</text>
      <text x="200" y="106" text-anchor="middle" style="${F};font-size:13px;font-weight:700" fill="#ffe9a0">${esc(x.pal[1])} · ${esc(x.pal[2])}</text>
      <line x1="120" y1="120" x2="280" y2="120" stroke="#f2b705" stroke-width="1.5"/>
      ${lineas.map((l, k) => `<text x="200" y="${y0 + k * 22}" text-anchor="middle" style="${F};font-size:17px;font-weight:800" fill="#ffffff">${esc(l)}</text>`).join("")}
      <text x="200" y="${y0 + lineas.length * 22 + 6}" text-anchor="middle" style="${F};font-size:12px;font-weight:700" fill="#ffe082">${esc(r || "")}</text>
      <text x="200" y="272" text-anchor="middle" style="${F};font-size:10px;font-weight:800;letter-spacing:.6px" fill="#9fb6e8">PARASHÁ ${i + 1} · ${esc(p[1].toUpperCase())}</text>`;
  }
  function imagenesRompe(i) {
    const x = plus(i), d = datos(i), L = [];
    const pint = guardado.get("color_" + i, null), tieneColor = !!(pint && pint.some(c => c !== "#ffffff"));
    L.push({ id: "escena", nombre: "La escena", W: 400, H: 300, color: tieneColor, capa: (mio) => {
      const caja = document.createElement("div"); caja.innerHTML = dibujoSVG(i);
      if (mio && tieneColor) caja.querySelectorAll(".p").forEach((s, k) => { if (pint[k]) s.setAttribute("fill", pint[k]); });
      return caja.querySelector("g").outerHTML; } });
    if (d) L.push({ id: "aliyot", nombre: "Las 7 aliyot", W: 400, H: 300, capa: () => mosaicoSVG(i) });
    if (x) L.push({ id: "verso", nombre: "El versículo", W: 400, H: 300, capa: () => cartelSVG(i) });
    if (d) {
      const t = svgTablero(d, armarTablero(d, i), `PARASHÁ ${i + 1} · ${nombreP(i).toUpperCase()}`);
      const interior = t.svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(' id="fichas"', "");
      L.push({ id: "tablero", nombre: "El tablero", W: t.W, H: t.H, capa: () => interior });
    }
    return L;
  }

  /* ---------- Rompecabezas: varias imágenes por parashá y dos formas de jugar ---------- */
  function rompe() {
    const i = P;
    if (!plus(i)) { location.hash = "#/parasha"; return; }
    const imgs = imagenesRompe(i);
    let im = imgs.findIndex(m => m.id === guardado.get("rompe_img", "escena")); if (im < 0) im = 0;
    let modo = guardado.get("rompe_modo", "cambiar");
    let nv = guardado.get("rompe_nv_" + zona, 1); if (!(nv >= 0 && nv <= 2)) nv = 1;
    let usarMio = guardado.get("rompe_mio", true);
    const hechos = guardado.get("rompe_hechos_" + i, {});

    function empezar() {
      const img = imgs[im], vertical = img.H > img.W;
      const niveles = vertical
        ? (esNino() ? [[2, 3, "Fácil · 6"], [3, 3, "Medio · 9"], [3, 4, "Difícil · 12"]] : [[3, 3, "Medio · 9"], [3, 4, "Difícil · 12"], [4, 5, "Experto · 20"]])
        : (esNino() ? [[3, 2, "Fácil · 6"], [3, 3, "Medio · 9"], [4, 3, "Difícil · 12"]] : [[3, 3, "Medio · 9"], [4, 4, "Difícil · 16"], [5, 4, "Experto · 20"]]);
      const [C, F] = modo === "girar" ? (vertical ? [2, 3] : [4, 3]) : niveles[nv];
      const w = img.W / C, h = img.H / F, total = C * F, capa = img.capa(usarMio);
      let orden = [...Array(total).keys()], rot = Array(total).fill(0);
      if (modo === "girar") {
        rot = rot.map(() => Math.random() < 0.15 ? 0 : [90, 180, 270][Math.floor(Math.random() * 3)]);
        if (rot.every(r => r === 0)) rot[0] = 90;
      } else { orden = mezclar(orden); while (orden.every((v, k) => v === k)) orden = mezclar(orden); }
      let elegido = -1, movs = 0, listo = false;
      const premio = modo === "girar" ? 3 : nv + 2;
      const pieza = (v) => `<svg viewBox="${(v % C) * w} ${Math.floor(v / C) * h} ${w} ${h}" preserveAspectRatio="none">${capa}</svg>`;

      main.innerHTML = `<a class="volver" href="#/parasha">← ${nombreP(i)}</a>
        <h1>🧩 Rompecabezas de ${nombreP(i)}</h1>
        <p class="sub">${imgs.length} imágenes y 2 formas de jugar. Elige una imagen:</p>
        <section class="galeria">${imgs.map((m, k) => `<button class="mini ${k === im ? "activa" : ""}" data-k="${k}" aria-label="${m.nombre}">
          <svg viewBox="0 0 ${m.W} ${m.H}" preserveAspectRatio="xMidYMid meet">${m.capa(usarMio)}</svg>
          <span>${m.nombre}${hechos[m.id + "-cambiar"] || hechos[m.id + "-girar"] ? " ✅" : ""}</span></button>`).join("")}</section>
        <p class="fila modos"><button class="btn ${modo === "cambiar" ? "oro" : "linea"} modo" data-m="cambiar">🔀 Intercambiar piezas</button>
          <button class="btn ${modo === "girar" ? "oro" : "linea"} modo" data-m="girar">🔄 Girar piezas</button></p>
        ${modo === "cambiar" ? `<p class="fila niveles">${niveles.map((n, k) => `<button class="btn ${k === nv ? "oro" : "linea"} nivel" data-k="${k}">${n[2]}</button>`).join("")}</p>`
          : `<p class="sub">Toca cada pieza para girarla hasta que todas queden derechas.</p>`}
        ${img.color ? `<p class="fila"><label class="interruptor"><input type="checkbox" id="mio" ${usarMio ? "checked" : ""}> Usar mi dibujo coloreado</label></p>`
          : img.id === "escena" ? '<p class="fila"><a class="btn linea" href="#/parasha/colorear">🎨 Colorea primero y arma tu propio dibujo</a></p>' : ""}
        <section id="area"></section>
        <p class="fila"><a class="btn linea" href="${pdfParasha(i)}" download>⬇ Rompecabezas para imprimir y recortar</a></p>`;

      function pintaArea() {
        $("#area").innerHTML = `<p class="sub">${listo ? "" : modo === "girar" ? `${total} piezas · ${movs} giros` : `Toca dos piezas para cambiarlas de lugar. ${total} piezas · ${movs} movimientos`}</p>
          <section class="rompe ${listo ? "listo" : ""}" style="grid-template-columns:repeat(${C},1fr)">${orden.map((v, k) =>
            `<button class="pieza ${k === elegido ? "elegida" : ""}" style="aspect-ratio:${w}/${h}" data-k="${k}" aria-label="Pieza ${k + 1}"><span class="giro" style="transform:rotate(${rot[k]}deg)">${pieza(v)}</span></button>`).join("")}</section>
          <p class="aviso" aria-live="polite">${listo ? `🎉 ¡Lo armaste en ${movs} ${modo === "girar" ? "giros" : "movimientos"}! +${premio} ⭐` : ""}</p>
          ${listo ? `<p class="fila"><button class="btn oro" id="otra">Armar otra vez</button>${imgs.length > 1 ? '<button class="btn" id="sigImg">Siguiente imagen ➜</button>' : ""}</p>` : ""}`;
        if (listo) {
          $("#otra").addEventListener("click", empezar);
          const s = $("#sigImg"); if (s) s.addEventListener("click", () => { im = (im + 1) % imgs.length; guardado.set("rompe_img", imgs[im].id); empezar(); });
          return;
        }
        $("#area").querySelectorAll(".pieza").forEach(b => b.addEventListener("click", () => {
          const k = +b.dataset.k;
          if (modo === "girar") { rot[k] = (rot[k] + 90) % 360; movs++; }
          else {
            if (elegido < 0) { elegido = k; return pintaArea(); }
            if (elegido !== k) { [orden[elegido], orden[k]] = [orden[k], orden[elegido]]; movs++; }
            elegido = -1;
          }
          if (orden.every((v, n) => v === n) && rot.every(r => r === 0)) {
            listo = true; ganar(premio); hechos[img.id + "-" + modo] = true; guardado.set("rompe_hechos_" + i, hechos);
          }
          pintaArea();
        }));
      }
      pintaArea();
      main.querySelectorAll(".mini").forEach(b => b.addEventListener("click", () => { im = +b.dataset.k; guardado.set("rompe_img", imgs[im].id); empezar(); }));
      main.querySelectorAll(".modo").forEach(b => b.addEventListener("click", () => { modo = b.dataset.m; guardado.set("rompe_modo", modo); empezar(); }));
      main.querySelectorAll(".nivel").forEach(b => b.addEventListener("click", () => { nv = +b.dataset.k; guardado.set("rompe_nv_" + zona, nv); empezar(); }));
      const m = $("#mio"); if (m) m.addEventListener("change", () => { usarMio = m.checked; guardado.set("rompe_mio", usarMio); empezar(); });
    }
    empezar();
  }

  /* =========================================================
     Juegos (todos toman la parashá de la semana)
     ========================================================= */
  function juegos() {
    const d = datos(), p = PARASHOT[P], x = plus(), h = aliyaHoy();
    const g = (c, r, ico, nom, sub) => tarjeta(c, "#/juego/" + r + "/torah", ico, nom, sub);
    const generales = esNino() ? [
      g("#d81b60", "trivia", "❓", "Trivia", "De toda la Torá"),
      g("#1e88e5", "memoria", "🧠", "Memoria", "Dibujos de la Torá"),
      g("#43a047", "sopa", "🔎", "Sopa de letras", "Palabras kadosh"),
      g("#f9a825", "ordena", "🔢", "Ordena la historia", "Historias de la Torá"),
      g("#00897b", "aventura", "🛡️", "Guardianes del Pacto", "Tablero de toda la Torá"),
      g("#8e24aa", "quien", "🎭", "¿Quién soy?", "Personajes de todo el Tanaj")
    ] : [
      g("#d81b60", "trivia", "⏱️", "Desafío", "De toda la Torá"),
      g("#00897b", "libro", "📚", "¿En qué libro está?", "Ubica cada suceso"),
      g("#f9a825", "versiculo", "🧩", "Arma el versículo", "Versículos clave"),
      g("#5e35b1", "oculta", "🕯️", "Palabra oculta", "Palabras kadosh"),
      g("#1e88e5", "memoria", "🧠", "Memoria en hebreo", "Alef-Bet"),
      g("#00897b", "aventura", "🛡️", "Guardianes del Pacto", "Tablero de toda la Torá"),
      g("#8e24aa", "quien", "🎭", "¿Quién soy?", "28 personajes")
    ];
    if (!d) {
      main.innerHTML = `<h1>Juegos</h1>
        <p class="sub">La parashá <strong>${p[1]}</strong> todavía no tiene sus juegos propios. Mientras llegan, juega con toda la Torá o elige una parashá con 🎮.</p>
        <section class="rejilla ancha">${generales.join("")}</section>
        ${selectorParasha()}`;
      return activarSelector();
    }
    const t = (c, r, ico, nom, sub) => tarjeta(c, "#/juego/" + r, ico, nom, sub);
    const lista = esNino() ? [
      t("#d81b60", "trivia", "❓", "Trivia", "Preguntas de " + p[1]),
      t("#1e88e5", "memoria", "🧠", "Memoria", "Dibujos de " + p[1]),
      t("#43a047", "sopa", "🔎", "Sopa de letras", "Palabras de " + p[1]),
      t("#f9a825", "ordena", "🔢", "Ordena la semana", "¿Qué pasó primero?"),
      x ? tarjeta("#ef6c00", "#/parasha/rompe", "🧩", "Rompecabezas", "4 imágenes de " + p[1]) : "",
      x ? tarjeta("#f6c85f", "#/parasha/colorear", "🎨", "Colorear", "El dibujo de " + p[1]) : ""
    ] : [
      t("#d81b60", "trivia", "⏱️", "Desafío contra reloj", "Preguntas de " + p[1]),
      t("#00897b", "dia", "📅", "¿Qué día se lee?", "Cada suceso con su aliyá"),
      t("#f9a825", "versiculo", "🧩", "Arma el versículo", "El versículo de la semana"),
      t("#5e35b1", "oculta", "🕯️", "Palabra oculta", "Palabras hebreas de " + p[1]),
      t("#1e88e5", "memoria", "🧠", "Memoria en hebreo", "Palabra y significado"),
      t("#43a047", "sopa", "🔎", "Sopa de letras experta", "También en diagonal"),
      x ? tarjeta("#ef6c00", "#/parasha/rompe", "🧩", "Rompecabezas", "4 imágenes · hasta 20 piezas") : ""
    ];
    main.innerHTML = `<p class="antetitulo">Juegos de la parashá</p><h1>${p[1]}</h1>
      <p class="sub">Hoy es ${diaHoy()} · aliyá ${h}: ${d.al[h - 1][0]} ${d.al[h - 1][1]}</p>
      <a class="tarjeta destacada" href="#/juego/aventura"><span class="ico">🛡️</span><strong>Los Guardianes del Pacto · ${p[1]}</strong>
        <small>Tablero propio de esta parashá con muñequitos · 49 casillas · preguntas y penitencias</small></a>
      <a class="tarjeta destacada morada" href="#/juego/quien"><span class="ico">🎭</span><strong>¿Quién soy? · El concurso</strong>
        <small>Concurso en equipos · teléfono en la frente · cartas sacadas de las 7 aliyot</small></a>
      <section class="rejilla ancha">${lista.join("")}</section>
      <details class="generales"><summary>🌍 Juegos de toda la Torá</summary><section class="rejilla">${generales.join("")}</section></details>
      ${selectorParasha()}`;
    activarSelector();
  }
  const cabezaJuego = (t) => `<a class="volver" href="#/juegos">← Juegos</a>
    <p class="fuente">${D() ? "🕎 Parashá " + nombreP() : "🌍 Toda la Torá"}</p><h1>${t}</h1>`;
  const conv = (q) => ({ p: q[0], o: q[1], r: q[2] });
  function bancoPreguntas() {
    const d = D(), x = general ? null : plus();
    if (!d) return TRIVIA[zona];
    const q = x ? x.q : [];
    return (esNino() ? [...d.tn, ...q] : [...d.tj, ...q, ...d.tn]).map(conv);
  }

  /* ---------- Trivia / Desafío contra reloj ---------- */
  function trivia() {
    clearInterval(reloj);
    const joven = !esNino(), titulo = joven ? "Desafío contra reloj" : "Trivia";
    const preguntas = mezclar(bancoPreguntas()).slice(0, joven ? 10 : 8);
    let i = 0, puntos = 0;
    function pinta() {
      clearInterval(reloj);
      if (i >= preguntas.length) {
        const premio = joven ? puntos * 2 : puntos, meta = Math.ceil(preguntas.length * 0.7);
        ganar(premio);
        main.innerHTML = `${cabezaJuego(titulo)}<section class="final">
          <p class="grande">${puntos >= meta ? "🏆" : "💪"}</p><h2>${puntos} de ${preguntas.length}</h2>
          <p>${puntos >= meta ? "¡Kol hakavod! ¡Muy bien!" : "¡Sigue estudiando, vas muy bien!"} Ganaste ${premio} ⭐</p>
          <p class="fila" style="justify-content:center"><button class="btn" id="otra">Jugar otra vez</button></p></section>`;
        $("#otra").addEventListener("click", trivia);
        return;
      }
      const q = preguntas[i], correcta = q.o[0], ops = mezclar(q.o);
      main.innerHTML = `${cabezaJuego(titulo)}
        <p class="progreso"><i style="width:${(i / preguntas.length) * 100}%"></i></p>
        <p class="sub">Pregunta ${i + 1} de ${preguntas.length}${joven ? ' · <strong class="tiempo">⏱️ <span id="tiempo">15</span> s</strong>' : ""}</p><h2>${q.p}</h2>
        <section class="opciones">${ops.map(o => `<button class="opcion">${o}</button>`).join("")}</section>
        <p class="aviso" id="aviso" aria-live="polite"></p>
        <p class="fila"><button class="btn" id="sig" hidden>Siguiente →</button></p>`;
      const responder = (b) => {
        if (!$("#sig").hidden) return;
        clearInterval(reloj);
        const bien = !!b && b.textContent === correcta;
        if (bien) puntos++;
        main.querySelectorAll(".opcion").forEach(x => {
          if (x.textContent === correcta) x.classList.add("bien");
          else if (x === b) x.classList.add("error");
        });
        $("#aviso").textContent = (bien ? "¡Correcto! " : (b ? "" : "¡Se acabó el tiempo! ") + "La respuesta es: " + correcta + ". ") + (q.r ? "📖 " + q.r : "");
        $("#sig").hidden = false; $("#sig").focus();
      };
      main.querySelectorAll(".opcion").forEach(b => b.addEventListener("click", () => responder(b)));
      $("#sig").addEventListener("click", () => { i++; pinta(); });
      if (joven) {
        let s = 15;
        reloj = setInterval(() => {
          if (!$("#tiempo")) return clearInterval(reloj);
          s--; $("#tiempo").textContent = s;
          if (s <= 0) responder(null);
        }, 1000);
      }
    }
    pinta();
  }

  /* ---------- ¿Qué día se lee? (jóvenes) ---------- */
  function dia() {
    const d = D();
    if (!d) return libro();
    const qs = mezclar([0, 1, 2, 3, 4, 5, 6]);
    let k = 0, puntos = 0;
    function pinta() {
      if (k >= qs.length) {
        ganar(puntos);
        main.innerHTML = `${cabezaJuego("¿Qué día se lee?")}<section class="final">
          <p class="grande">${puntos >= 5 ? "🏆" : "📅"}</p><h2>${puntos} de ${qs.length}</h2><p>Ganaste ${puntos} ⭐</p>
          <p class="fila" style="justify-content:center"><button class="btn" id="otra">Jugar otra vez</button></p></section>`;
        return $("#otra").addEventListener("click", dia);
      }
      const n = qs[k], a = d.al[n];
      const ops = mezclar([n, ...mezclar([0, 1, 2, 3, 4, 5, 6].filter(v => v !== n)).slice(0, 2)]);
      main.innerHTML = `${cabezaJuego("¿Qué día se lee?")}
        <p class="sub">Cada día de la semana se lee una aliyá: del domingo (1) al Shabat (7).</p>
        <p class="progreso"><i style="width:${(k / qs.length) * 100}%"></i></p>
        <h2 id="sucq">${a[2]}</h2>
        <section class="opciones">${ops.map(o => `<button class="opcion" data-o="${o}">${DIAS[o]} · aliyá ${o + 1}</button>`).join("")}</section>
        <p class="aviso" id="aviso" aria-live="polite"></p>`;
      let hecha = false;
      main.querySelectorAll(".opcion").forEach(b => b.addEventListener("click", () => {
        if (hecha) return; hecha = true;
        const bien = +b.dataset.o === n;
        if (bien) puntos++;
        main.querySelectorAll(".opcion").forEach(x => { if (+x.dataset.o === n) x.classList.add("bien"); else if (x === b) x.classList.add("error"); });
        $("#aviso").textContent = (bien ? "¡Correcto! " : "") + `${a[0]} ${a[1]}: se lee el ${DIAS[n].toLowerCase()} · ${a[3]}`;
        const marca = $("#sucq");
        setTimeout(() => { if ($("#sucq") === marca) { k++; pinta(); } }, 2200);
      }));
    }
    pinta();
  }

  /* ---------- Arma el versículo ---------- */
  function versiculo(ronda = 0) {
    const d = D();
    let v, etiqueta = "";
    if (d) {
      const fr = (f) => { const [t, r] = f.split(" — "); return { t, r }; };
      if (ronda === 0 && plus()) { v = fr(plus().frase); etiqueta = "Versículo de " + nombreP(); }
      else {
        const otros = BERESHIT_PLUS.map((y, k) => [y, k]).filter(([y, k]) => y && k !== P);
        const [y, k] = otros[Math.floor(Math.random() * otros.length)];
        v = fr(y.frase); etiqueta = "Repaso: " + nombreP(k);
      }
    } else v = VERSOS[Math.floor(Math.random() * VERSOS.length)];
    let banco = mezclar(v.t.split(" ").map((w, k) => ({ w, k }))), puesto = [], listo = false;
    function pinta(msg) {
      main.innerHTML = `${cabezaJuego("Arma el versículo")}
        <p class="sub">${etiqueta ? `<strong>${etiqueta}</strong> · ` : ""}Toca las palabras en orden. Toca una ya puesta para devolverla. <strong>${v.r}</strong></p>
        <section class="armado" id="armado">${puesto.map((x, n) => `<button class="chip puesta" data-n="${n}" ${listo ? "disabled" : ""}>${x.w}</button>`).join("") || '<span class="sub">Aquí se arma el versículo…</span>'}</section>
        <section class="banco">${banco.map((x, n) => `<button class="chip" data-n="${n}">${x.w}</button>`).join("")}</section>
        <p class="aviso" aria-live="polite">${msg || ""}</p>
        ${listo ? '<p class="fila"><button class="btn oro" id="otra">Otro versículo</button></p>' : ""}`;
      main.querySelectorAll(".banco .chip").forEach(b => b.addEventListener("click", () => {
        puesto.push(banco.splice(+b.dataset.n, 1)[0]);
        if (!banco.length) {
          if (puesto.map(x => x.w).join(" ") === v.t) { listo = true; ganar(4); return pinta("🎉 ¡Perfecto! +4 ⭐"); }
          return pinta("Casi… hay palabras fuera de lugar. Toca las que quieras devolver.");
        }
        pinta();
      }));
      main.querySelectorAll(".armado .chip").forEach(b => b.addEventListener("click", () => {
        banco.push(puesto.splice(+b.dataset.n, 1)[0]); pinta();
      }));
      if (listo) $("#otra").addEventListener("click", () => versiculo(ronda + 1));
    }
    pinta();
  }

  /* ---------- ¿En qué libro está? (toda la Torá) ---------- */
  function libro() {
    const qs = mezclar(LIBROS_Q).slice(0, 8);
    let i = 0, puntos = 0;
    function pinta() {
      if (i >= qs.length) {
        ganar(puntos);
        main.innerHTML = `${cabezaJuego("¿En qué libro está?")}<section class="final">
          <p class="grande">${puntos >= 6 ? "🏆" : "📚"}</p><h2>${puntos} de ${qs.length}</h2><p>Ganaste ${puntos} ⭐</p>
          <p class="fila" style="justify-content:center"><button class="btn" id="otra">Jugar otra vez</button></p></section>`;
        $("#otra").addEventListener("click", libro);
        return;
      }
      const [hecho, cual] = qs[i];
      main.innerHTML = `${cabezaJuego("¿En qué libro está?")}
        <p class="progreso"><i style="width:${(i / qs.length) * 100}%"></i></p>
        <p class="sub">Suceso ${i + 1} de ${qs.length}</p><h2 id="hecho">${hecho}</h2>
        <section class="libros">${LIBROS.map((l, n) => `<button class="opcion" data-n="${n}">${l}</button>`).join("")}</section>
        <p class="aviso" id="aviso" aria-live="polite"></p>`;
      let hecha = false;
      main.querySelectorAll(".libros .opcion").forEach(b => b.addEventListener("click", () => {
        if (hecha) return; hecha = true;
        const bien = +b.dataset.n === cual;
        if (bien) puntos++;
        main.querySelectorAll(".libros .opcion").forEach(x => {
          if (+x.dataset.n === cual) x.classList.add("bien"); else if (x === b) x.classList.add("error");
        });
        $("#aviso").textContent = bien ? "¡Correcto!" : "Está en " + LIBROS[cual] + ".";
        const marca = $("#hecho");
        setTimeout(() => { if ($("#hecho") === marca) { i++; pinta(); } }, 1200);
      }));
    }
    pinta();
  }

  /* ---------- Palabra oculta ---------- */
  const normal = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/-/g, " ").replace(/[^A-Z ]/g, "").trim();
  function oculta() {
    const d = D();
    const banco = d ? d.mj.map(m => [normal(m[0]), m[1]]) : OCULTAS;
    const [pal, pista] = banco[Math.floor(Math.random() * banco.length)];
    const usadas = new Set(); let luces = 6, fin = "";
    function pinta() {
      const gano = pal.split("").every(c => c === " " || usadas.has(c));
      if (gano && !fin) { fin = "gano"; ganar(4); }
      if (luces <= 0 && !fin) fin = "perdio";
      main.innerHTML = `${cabezaJuego("Palabra oculta")}
        <p class="sub">Pista: <strong>${pista}</strong>${d ? " · palabra hebrea de " + nombreP() : ""}</p>
        <p class="luces" aria-label="Luces: ${luces} de 6">${"🕯️".repeat(luces)}${"▫️".repeat(6 - luces)}</p>
        <p class="huecos">${pal.split("").map(c => c === " " ? '<span class="esp"></span>' : `<span>${usadas.has(c) || fin ? c : "&nbsp;"}</span>`).join("")}</p>
        <p class="aviso" aria-live="polite">${fin === "gano" ? "🎉 ¡La descubriste! +4 ⭐" : fin === "perdio" ? "Se apagaron las luces. Era: " + pal : ""}</p>
        ${fin ? '<p class="fila" style="justify-content:center"><button class="btn oro" id="otra">Otra palabra</button></p>'
          : `<section class="teclado">${"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(c => `<button ${usadas.has(c) ? "disabled" : ""}>${c}</button>`).join("")}</section>`}`;
      if (fin) return $("#otra").addEventListener("click", oculta);
      main.querySelectorAll(".teclado button").forEach(b => b.addEventListener("click", () => {
        const c = b.textContent; usadas.add(c);
        if (!pal.includes(c)) luces--;
        pinta();
      }));
    }
    pinta();
  }

  /* ---------- Memoria ---------- */
  function memoria() {
    const d = D();
    let cartas, texto;
    if (d && esNino()) {
      cartas = d.me.flatMap((p, k) => { const html = `<span class="pila"><span class="emo">${p[0]}</span><span class="txt">${p[1]}</span></span>`; return [{ k, html }, { k, html }]; });
      texto = "Encuentra las dos cartas iguales de " + nombreP() + ".";
    } else if (d) {
      cartas = d.mj.flatMap((p, k) => [{ k, html: `<span class="txt fuerte">${p[0]}</span>` }, { k, html: `<span class="txt">${p[1]}</span>` }]);
      texto = "Une cada palabra hebrea de " + nombreP() + " con su significado.";
    } else if (esNino()) {
      cartas = MEMORIA_NINOS.flatMap((p, k) => [{ k, html: p[0] }, { k, html: p[0] }]);
      texto = "Encuentra las dos cartas iguales.";
    } else {
      cartas = mezclar(ALEFBET).slice(0, 8).flatMap((l, k) => [
        { k, html: `<span class="heb">${l[3]}</span>` },
        { k, html: `<span class="txt">${l[4]}<br>${l[5]}</span>` }]);
      texto = "Une cada palabra hebrea con cómo se dice y qué significa.";
    }
    cartas = mezclar(cartas);
    const pares = cartas.length / 2;
    let abiertas = [], hechas = 0, intentos = 0, bloqueo = false;
    main.innerHTML = `${cabezaJuego("Memoria")}
      <p class="sub">${texto}</p>
      <section class="memoria">${cartas.map((c, n) => `<button class="carta" data-n="${n}" aria-label="Carta ${n + 1}"></button>`).join("")}</section>
      <p class="aviso" id="aviso" aria-live="polite"></p>`;
    main.querySelectorAll(".carta").forEach(b => b.addEventListener("click", () => {
      const n = +b.dataset.n;
      if (bloqueo || b.classList.contains("vista") || b.classList.contains("lista")) return;
      b.classList.add("vista"); b.innerHTML = cartas[n].html; abiertas.push(b);
      if (abiertas.length < 2) return;
      intentos++;
      const [a, c] = abiertas;
      if (cartas[+a.dataset.n].k === cartas[+c.dataset.n].k) {
        a.classList.replace("vista", "lista"); c.classList.replace("vista", "lista");
        abiertas = []; hechas++;
        if (hechas === pares) {
          const premio = intentos <= pares * 1.5 ? 5 : 3; ganar(premio);
          $("#aviso").innerHTML = `🎉 ¡Lo lograste en ${intentos} intentos! +${premio} ⭐ <button class="btn" id="otra">Otra vez</button>`;
          $("#otra").addEventListener("click", memoria);
        }
      } else {
        bloqueo = true;
        setTimeout(() => { [a, c].forEach(x => { x.classList.remove("vista"); x.innerHTML = ""; }); abiertas = []; bloqueo = false; }, 900);
      }
    }));
  }

  /* ---------- Sopa de letras ---------- */
  function sopa() {
    const d = D();
    const palabras = d ? (esNino() ? d.so.slice().sort((a, b) => a.length - b.length).slice(0, 6) : d.so.slice()) : SOPA[zona];
    const largo = Math.max(...palabras.map(w => w.length));
    const N = Math.max(esNino() ? 9 : 11, largo + 1);
    const dirs = esNino() ? [[1, 0], [0, 1]] : [[1, 0], [0, 1], [1, 1], [1, -1]];
    let g = null;
    for (let intento = 0; intento < 400 && !g; intento++) {
      const t = Array.from({ length: N }, () => Array(N).fill(""));
      let todas = true;
      for (const w of mezclar(palabras).sort((a, b) => b.length - a.length)) {
        let puesto = false;
        for (let k = 0; k < 300 && !puesto; k++) {
          const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
          const x = Math.floor(Math.random() * N), y = Math.floor(Math.random() * N);
          const fx = x + dx * (w.length - 1), fy = y + dy * (w.length - 1);
          if (fx < 0 || fx >= N || fy < 0 || fy >= N) continue;
          let cabe = true;
          for (let n = 0; n < w.length; n++) { const c = t[y + dy * n][x + dx * n]; if (c && c !== w[n]) { cabe = false; break; } }
          if (!cabe) continue;
          for (let n = 0; n < w.length; n++) t[y + dy * n][x + dx * n] = w[n];
          puesto = true;
        }
        if (!puesto) { todas = false; break; }
      }
      if (todas) g = t;
    }
    const ABC = "ABCDEHIJKLMNORSTUVY";
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!g[y][x]) g[y][x] = ABC[Math.floor(Math.random() * ABC.length)];

    const halladas = new Set(); let ini = null;
    main.innerHTML = `${cabezaJuego("Sopa de letras")}
      <p class="sub">Toca la primera letra de la palabra y luego la última.</p>
      <ul class="palabras">${palabras.map(w => `<li data-w="${w}">${w}</li>`).join("")}</ul>
      <section class="sopa" style="grid-template-columns:repeat(${N},1fr)">${g.map((f, y) => f.map((c, x) =>
        `<button class="celda" data-x="${x}" data-y="${y}">${c}</button>`).join("")).join("")}</section>
      <p class="aviso" id="aviso" aria-live="polite"></p>`;
    const celda = (x, y) => main.querySelector(`.celda[data-x="${x}"][data-y="${y}"]`);
    main.querySelectorAll(".celda").forEach(b => b.addEventListener("click", () => {
      const x = +b.dataset.x, y = +b.dataset.y;
      if (!ini) { ini = { x, y, b }; b.classList.add("inicio"); return; }
      ini.b.classList.remove("inicio");
      const dx = Math.sign(x - ini.x), dy = Math.sign(y - ini.y);
      const lg = Math.max(Math.abs(x - ini.x), Math.abs(y - ini.y)) + 1;
      const recta = (x === ini.x || y === ini.y || Math.abs(x - ini.x) === Math.abs(y - ini.y));
      if (recta && lg > 1) {
        let s = "", cs = [];
        for (let k = 0; k < lg; k++) { const c = celda(ini.x + dx * k, ini.y + dy * k); s += c.textContent; cs.push(c); }
        const inv = s.split("").reverse().join("");
        const w = palabras.find(p => (p === s || p === inv) && !halladas.has(p));
        if (w) {
          halladas.add(w); cs.forEach(c => c.classList.add("hallada"));
          main.querySelector(`li[data-w="${w}"]`).classList.add("ok");
          if (halladas.size === palabras.length) {
            ganar(5);
            $("#aviso").innerHTML = `🎉 ¡Encontraste todas! +5 ⭐ <button class="btn" id="otra">Otra sopa</button>`;
            $("#otra").addEventListener("click", sopa);
          }
        }
      }
      ini = null;
    }));
  }

  /* ---------- Ordena la semana / la historia ---------- */
  function ordena() {
    const d = D();
    let reto, dias = null;
    if (d) {
      let idx = [0, 1, 2, 3, 4, 5, 6];
      if (esNino()) idx = mezclar(idx).slice(0, 5).sort((a, b) => a - b);
      reto = { titulo: "La semana de " + nombreP(), pasos: idx.map(k => d.al[k][0] + " " + d.al[k][1]) };
      dias = idx.map(k => DIAS[k]);
    } else reto = ORDENES[Math.floor(Math.random() * ORDENES.length)];
    let orden = mezclar(reto.pasos);
    while (orden.every((p, i) => p === reto.pasos[i])) orden = mezclar(reto.pasos);
    let listo = false;
    function pinta(marcar) {
      main.innerHTML = `${cabezaJuego("Ordena la historia")}
        <h2>${reto.titulo}</h2><p class="sub">${d ? "Pon en orden lo que se lee cada día, del domingo al Shabat." : "Usa las flechas para poner cada parte en su lugar."}</p>
        <ol class="orden">${orden.map((p, i) => `<li class="${marcar ? (p === reto.pasos[i] ? "bien" : "error") : ""}">
          <span>${p}${listo && dias ? `<small class="dia-orden">${dias[i]}</small>` : ""}</span>
          <button data-i="${i}" data-d="-1" aria-label="Subir" ${i === 0 || listo ? "disabled" : ""}>▲</button>
          <button data-i="${i}" data-d="1" aria-label="Bajar" ${i === orden.length - 1 || listo ? "disabled" : ""}>▼</button></li>`).join("")}</ol>
        <p class="aviso" id="aviso" aria-live="polite"></p>
        <p class="fila"><button class="btn oro" id="ver">${listo ? "Jugar otra vez" : "Comprobar"}</button></p>`;
      main.querySelectorAll(".orden button").forEach(b => b.addEventListener("click", () => {
        const i = +b.dataset.i, j = i + +b.dataset.d;
        [orden[i], orden[j]] = [orden[j], orden[i]]; pinta(false);
      }));
      $("#ver").addEventListener("click", () => {
        if (listo) return ordena();
        if (orden.every((p, i) => p === reto.pasos[i])) { listo = true; ganar(3); pinta(true); $("#aviso").textContent = "🎉 ¡Perfecto! +3 ⭐"; }
        else { pinta(true); $("#aviso").textContent = "Casi… revisa las que están en rojo."; }
      });
    }
    pinta(false);
  }

  /* ---------- ¿Quién soy? · concurso de la parashá ----------
     Cartas sacadas del texto de cada aliyá (js/cartas.js).
     Categorías, modos (mímica, describir, dibujar), equipos y marcador.
     Al final de cada turno, cada carta muestra su versículo. */
  const CAT = {
    P: { n: "Personaje", e: "👤", c: "#6a1b9a" },
    L: { n: "Lugar", e: "🏞️", c: "#1b7a3d" },
    O: { n: "Objeto", e: "📦", c: "#c75000" },
    S: { n: "Suceso", e: "⚡", c: "#0d47a1" }
  };
  const MODOS = {
    mimica: { e: "🎭", n: "Mímica", d: "Sin hablar, solo con gestos." },
    describir: { e: "🗣️", n: "Describir", d: "Explícalo sin decir la palabra." },
    dibujar: { e: "✏️", n: "Dibujar", d: "Dibújalo en papel o en el aire, sin letras." },
    mezcla: { e: "🎲", n: "Mezclado", d: "Cada carta trae su propio modo." }
  };
  const EQUIPOS = [{ c: "#1565c0", e: "🦁" }, { c: "#e0a100", e: "🦅" }];
  const chipCat = (k) => `<span class="chip-cat" style="--c:${CAT[k].c}">${CAT[k].e} ${CAT[k].n}</span>`;

  function quien() {
    clearInterval(reloj); quitarSensor();
    const d = D(), h = aliyaHoy();
    const fuente = (!general && typeof CARTAS !== "undefined" && CARTAS[P]) || null;
    const todas = fuente
      ? fuente.map(x => ({ a: x[0], cat: x[1], n: x[2], pista: x[3], ref: x[4], v: x[5] }))
      : PERSONAJES.filter(p => esNino() ? p[2] === 1 : true).map(p => ({ a: 0, cat: "P", n: p[0], pista: p[1], ref: "", v: "" }));
    const conf = Object.assign({ modo: "mimica", cats: "PLOS", equipos: 2, nombres: ["Leones de Yehudá", "Águilas de Israel"], rondas: 2, seg: 60, orden: "hoy" },
      guardado.get("qs_conf", {}));
    const guardar = () => guardado.set("qs_conf", conf);
    let mazo = [], pos = 0, turno = 0, puntos = [0, 0], jugadas = [], pantalla = null;

    const armarMazo = () => {
      const c = todas.filter(x => conf.cats.includes(x.cat));
      const base = c.length ? c : todas;
      if (!fuente || conf.orden === "toda") return mezclar(base);
      return [...mezclar(base.filter(x => x.a === h)), ...mezclar(base.filter(x => x.a !== h))];
    };
    const sacar = () => { if (pos >= mazo.length) { mazo = mezclar(mazo); pos = 0; } return mazo[pos++]; };
    const totalTurnos = () => conf.equipos * conf.rondas;
    const eqDe = (t) => t % conf.equipos;
    const nombreEq = (k) => conf.equipos === 1 ? "Tu equipo" : (conf.nombres[k] || "Equipo " + (k + 1));
    const marcador = () => conf.equipos === 1 ? `<div class="qs-marcador"><span style="--c:${EQUIPOS[0].c}">${EQUIPOS[0].e} ${puntos[0]} pts</span></div>`
      : `<div class="qs-marcador">${[0, 1].map(k => `<span style="--c:${EQUIPOS[k].c}">${EQUIPOS[k].e} ${esc(nombreEq(k))} <b>${puntos[k]}</b></span>`).join("")}</div>`;
    const seg = (grupo, valor, items) => `<div class="segmento" data-g="${grupo}">${items.map(([v, t]) =>
      `<button type="button" class="${String(conf[grupo]) === String(v) ? "on" : ""}" data-v="${v}">${t}</button>`).join("")}</div>`;

    function intro() {
      quitarCapa();
      const al = d ? d.al[h - 1] : null;
      const cuenta = Object.keys(CAT).map(k => [k, todas.filter(x => x.cat === k).length]);
      main.innerHTML = `${cabezaJuego("¿Quién soy? · El concurso")}
        <section class="qs-portada">
          <p class="qs-lema">${fuente ? `${todas.length} cartas sacadas del texto de las 7 aliyot de <strong>${esc(nombreP())}</strong>` : "Personajes de todo el Tanaj"}</p>
          ${al ? `<p class="sub">⭐ Aliyá de hoy: <strong>${h}. ${esc(al[1])}</strong></p>` : ""}
        </section>
        <section class="qs-opciones">
          <h3>1 · ¿Cómo se juega cada carta?</h3>
          ${seg("modo", conf.modo, Object.entries(MODOS).map(([k, m]) => [k, `${m.e} ${m.n}`]))}
          <p class="sub">${MODOS[conf.modo].d}</p>
          ${fuente ? `<h3>2 · Categorías</h3>
          <div class="segmento multi" data-g="cats">${cuenta.map(([k, n]) => `<button type="button" class="${conf.cats.includes(k) ? "on" : ""}" data-v="${k}" style="--c:${CAT[k].c}">${CAT[k].e} ${CAT[k].n} <small>${n}</small></button>`).join("")}</div>
          <h3>3 · ¿Qué cartas salen primero?</h3>
          ${seg("orden", conf.orden, [["hoy", "⭐ Las de la aliyá de hoy"], ["toda", "🔀 Toda la parashá revuelta"]])}` : ""}
          <h3>${fuente ? 4 : 2} · Equipos</h3>
          ${seg("equipos", conf.equipos, [[1, "👤 Un solo equipo"], [2, "⚔️ Dos equipos"]])}
          ${conf.equipos === 2 ? `<div class="qs-nombres">${[0, 1].map(k => `<label style="--c:${EQUIPOS[k].c}">${EQUIPOS[k].e}<input id="nom${k}" maxlength="22" value="${esc(conf.nombres[k])}" aria-label="Nombre del equipo ${k + 1}"></label>`).join("")}</div>` : ""}
          <h3>${fuente ? 5 : 3} · Rondas y tiempo</h3>
          ${seg("rondas", conf.rondas, [[1, "1 ronda"], [2, "2 rondas"], [3, "3 rondas"]])}
          ${seg("seg", conf.seg, [[45, "⏱️ 45 s"], [60, "⏱️ 60 s"], [90, "⏱️ 90 s"]])}
        </section>
        <details class="pasos-det"><summary>📖 Cómo se juega</summary><ol class="pasos">
          <li>Un jugador del equipo pone el teléfono en su <strong>frente</strong>, con la pantalla hacia los demás. ¡Sin mirar!</li>
          <li>Su equipo le da pistas según el modo de la carta: mímica, describir o dibujar.</li>
          <li>¿Adivinó? Inclina el teléfono <strong>hacia abajo</strong> ⬇️. ¿No sabe? <strong>Hacia arriba</strong> ⬆️ para pasar. También hay botones.</li>
          <li>Cada acierto vale 1 punto. Al terminar el tiempo se ven las cartas con su versículo y juega el otro equipo.</li>
        </ol></details>
        <p class="fila"><button class="btn oro grande-btn" id="ya">🎬 ¡Empezar el concurso!</button>
          <button class="btn linea" id="son">${Sonido.activo() ? "🔊 Sonido" : "🔇 Sin sonido"}</button></p>`;
      main.querySelectorAll(".segmento").forEach(s => s.addEventListener("click", (e) => {
        const b = e.target.closest("button"); if (!b) return;
        const g = s.dataset.g, v = b.dataset.v;
        if (g === "cats") {
          let c = conf.cats.includes(v) ? conf.cats.replace(v, "") : conf.cats + v;
          conf.cats = c || v;
        } else conf[g] = /^\d+$/.test(v) ? +v : v;
        leerNombres(); guardar(); intro();
      }));
      $("#son").addEventListener("click", () => { Sonido.alternar(); intro(); });
      $("#ya").addEventListener("click", () => {
        leerNombres(); guardar(); Sonido.preparar();
        mazo = armarMazo(); pos = 0; turno = 0; puntos = [0, 0];
        antesDelTurno();
      });
    }
    const leerNombres = () => [0, 1].forEach(k => { const i = $("#nom" + k); if (i) conf.nombres[k] = i.value.trim() || conf.nombres[k]; });

    function antesDelTurno() {
      quitarCapa();
      const k = eqDe(turno), ronda = Math.floor(turno / conf.equipos) + 1;
      main.innerHTML = `${cabezaJuego("¿Quién soy? · El concurso")}
        ${marcador()}
        <section class="qs-turno" style="--c:${EQUIPOS[k].c}">
          <p class="sub">Ronda ${ronda} de ${conf.rondas}</p>
          <p class="grande">${EQUIPOS[k].e}</p>
          <h2>Turno de ${esc(nombreEq(k))}</h2>
          <p>Elijan quién se pone el teléfono en la frente. Tienen <strong>${conf.seg} segundos</strong>.</p>
          <p class="sub">${MODOS[conf.modo].e} ${MODOS[conf.modo].n} · ${MODOS[conf.modo].d}</p>
          <p class="fila" style="justify-content:center"><button class="btn oro grande-btn" id="listos">¡Listos!</button></p>
        </section>`;
      $("#listos").addEventListener("click", jugarTurno);
    }

    function quitarCapa() {
      const c = document.getElementById("capaConcurso"); if (c) c.remove();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      document.body.classList.remove("sin-scroll");
    }

    async function jugarTurno() {
      try { if (typeof DeviceOrientationEvent !== "undefined" && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (e) { /* botones */ }
      try { if (navigator.wakeLock) pantalla = await navigator.wakeLock.request("screen"); } catch (e) { pantalla = null; }
      const k = eqDe(turno);
      jugadas = [];
      let restante = conf.seg, armado = false, pausa = true, actual = null;
      const capa = document.createElement("section");
      capa.id = "capaConcurso"; capa.className = "concurso";
      capa.innerHTML = `
        <div class="cc-top"><button class="cc-x" id="ccx" aria-label="Salir">✕</button>
          <span class="cc-eq" style="--c:${EQUIPOS[k].c}">${EQUIPOS[k].e} ${esc(nombreEq(k))} · <b id="ccp">0</b></span>
          <span class="cc-seg" id="ccs">${restante}</span></div>
        <div class="cc-barra"><i id="ccb"></i></div>
        <div class="cc-carta" id="ccc">
          <p class="cc-cat" id="cccat"></p>
          <h1 id="ccn">3</h1>
          <p class="cc-modo" id="ccm">¡Pon el teléfono en tu frente!</p>
          <p class="cc-al" id="cca"></p>
        </div>
        <p class="cc-guia">⬇️ abajo = ¡Correcto! · ⬆️ arriba = Pasar</p>
        <div class="cc-bot"><button id="ccpas">🔄 Pasar</button><button id="ccsi">✅ ¡Correcto!</button></div>`;
      document.body.appendChild(capa); document.body.classList.add("sin-scroll");
      try { if (capa.requestFullscreen && !document.fullscreenElement) capa.requestFullscreen().catch(() => { /* sigue en la capa fija */ }); } catch (e) { /* nada */ }
      const el = (id) => document.getElementById(id);
      const pintarCarta = () => {
        actual = sacar();
        const m = conf.modo === "mezcla" ? ["mimica", "describir", "dibujar"][Math.floor(Math.random() * 3)] : conf.modo;
        actual.modo = m;
        capa.style.setProperty("--cat", CAT[actual.cat].c);
        capa.classList.remove("acierto", "cambio");
        el("cccat").textContent = CAT[actual.cat].e + " " + CAT[actual.cat].n.toUpperCase();
        el("ccn").textContent = actual.n;
        el("ccm").textContent = m === "mimica" ? "🎭 " + actual.pista : m === "describir" ? "🗣️ Descríbelo sin decir la palabra" : "✏️ Dibújalo sin letras ni números";
        el("cca").textContent = actual.a ? (actual.a === h ? "⭐ Aliyá de hoy" : "Aliyá " + actual.a) : "";
        const c = el("ccc"); c.classList.remove("entra"); void c.offsetWidth; c.classList.add("entra");
        Sonido.tocar("carta");
        pausa = false;
      };
      const marcar = (ok) => {
        if (pausa) return;
        pausa = true; armado = false;
        jugadas.push({ c: actual, ok });
        if (ok) { puntos[k]++; el("ccp").textContent = puntos[k]; }
        Sonido.tocar(ok ? "bien" : "pasar");
        try { if (navigator.vibrate) navigator.vibrate(ok ? 120 : [60, 60, 60]); } catch (e) { /* nada */ }
        capa.classList.add(ok ? "acierto" : "cambio");
        el("cccat").textContent = "";
        el("ccn").textContent = ok ? "¡Correcto!" : "Paso";
        el("ccm").textContent = ok ? "+1 punto" : "🔄 Otra carta";
        el("cca").textContent = "";
        setTimeout(() => { if (restante > 0 && document.getElementById("capaConcurso")) pintarCarta(); }, 850);
      };
      const terminar = (salir) => {
        clearInterval(reloj); quitarSensor();
        try { if (pantalla) pantalla.release(); } catch (e) { /* nada */ }
        if (salir) { quitarCapa(); return intro(); }
        pausa = true;
        Sonido.tocar("fin");
        capa.classList.remove("acierto", "cambio"); capa.classList.add("tiempo");
        el("cccat").textContent = ""; el("ccn").textContent = "¡Tiempo!"; el("ccm").textContent = ""; el("cca").textContent = "";
        setTimeout(resumen, 1400);
      };
      el("ccsi").addEventListener("click", () => marcar(true));
      el("ccpas").addEventListener("click", () => marcar(false));
      el("ccx").addEventListener("click", () => terminar(true));
      sensor = (e) => {
        if (e.beta === null || e.gamma === null) return;
        const g = Math.PI / 180, v = Math.cos(e.beta * g) * Math.cos(e.gamma * g);
        if (Math.abs(v) < 0.35) { armado = true; return; }
        if (!armado || pausa) return;
        if (v < -0.6) marcar(true); else if (v > 0.6) marcar(false);
      };
      window.addEventListener("deviceorientation", sensor);
      let previa = 3;
      Sonido.tocar("tic");
      reloj = setInterval(() => {
        if (!document.getElementById("capaConcurso")) { clearInterval(reloj); quitarSensor(); return; }
        if (previa > 0) {
          previa--;
          if (previa > 0) { el("ccn").textContent = previa; Sonido.tocar("tic"); return; }
          el("ccb").style.width = "100%";
          return pintarCarta();
        }
        restante--;
        el("ccs").textContent = restante;
        el("ccb").style.width = (restante / conf.seg * 100) + "%";
        if (restante <= 5 && restante > 0) { capa.classList.add("urgente"); Sonido.tocar("tic"); }
        if (restante <= 0) terminar(false);
      }, 1000);
    }

    function resumen() {
      quitarCapa();
      const k = eqDe(turno), ronda = Math.floor(turno / conf.equipos) + 1;
      const bien = jugadas.filter(j => j.ok).length;
      const ultimo = turno + 1 >= totalTurnos();
      main.innerHTML = `${cabezaJuego("¿Quién soy? · El concurso")}
        ${marcador()}
        <section class="qs-turno" style="--c:${EQUIPOS[k].c}">
          <p class="sub">Ronda ${ronda} de ${conf.rondas}</p>
          <h2>${EQUIPOS[k].e} ${esc(nombreEq(k))}</h2>
          <p class="qs-puntos">+${bien}</p>
          <p>${bien === 1 ? "1 carta adivinada" : bien + " cartas adivinadas"} de ${jugadas.length}</p>
        </section>
        ${jugadas.length ? `<h3 class="qs-tit">📜 Las cartas de este turno en la Escritura</h3>
        <ul class="qs-lista">${jugadas.map(j => `<li class="${j.ok ? "ok" : "no"}">
          <div class="qs-cab">${chipCat(j.c.cat)}<strong>${j.ok ? "✅" : "🔄"} ${esc(j.c.n)}</strong></div>
          ${j.c.v ? `<blockquote>«${esc(j.c.v)}»<cite>${esc(j.c.ref)}${j.c.a ? " · Aliyá " + j.c.a : ""}</cite></blockquote>` : ""}</li>`).join("")}</ul>` : ""}
        <p class="fila" style="justify-content:center"><button class="btn oro grande-btn" id="sig">${ultimo ? "🏆 Ver el resultado" : "Siguiente turno ▶"}</button></p>`;
      $("#sig").addEventListener("click", () => { turno++; ultimo ? final() : antesDelTurno(); });
      window.scrollTo(0, 0);
    }

    function final() {
      const total = puntos[0] + puntos[1];
      const gana = conf.equipos === 1 ? 0 : puntos[0] === puntos[1] ? -1 : (puntos[0] > puntos[1] ? 0 : 1);
      ganar(total);
      main.innerHTML = `${cabezaJuego("¿Quién soy? · El concurso")}
        <section class="final qs-final">
          <p class="grande">🏆</p>
          <h2>${conf.equipos === 1 ? `¡Adivinaron ${puntos[0]} cartas!` : gana < 0 ? "¡Empate! Los dos equipos ganan" : `¡Gana ${esc(nombreEq(gana))}!`}</h2>
          ${marcador()}
          <p>Ganaron ${total} ⭐ para la familia.</p>
          <p class="sub">«Estas palabras, las cuales te estoy ordenando hoy, estarán en tu corazón; y las enseñarás cuidadosamente a tus hijos.» — Devarim 6:6-7</p>
          <p class="fila" style="justify-content:center"><button class="btn oro" id="otra">🔁 Otra partida</button><a class="btn linea" href="#/juegos">← Juegos</a></p>
        </section>`;
      $("#otra").addEventListener("click", intro);
      Sonido.tocar("ganar"); confeti();
    }
    intro();
  }

  /* =========================================================
     Los Guardianes del Pacto: aventura con muñequitos.
     Cada parashá tiene su propio tablero de 49 casillas (7 etapas)
     con un recorrido y un orden de casillas distintos.
     ========================================================= */
  const FIGURAS = [
    { n: "Ari", ropa: "#c62828", ropa2: "#f2b705", piel: "#f1c7a1", pelo: "#3b2414", tipo: "nino" },
    { n: "Noa", ropa: "#7b3fa0", ropa2: "#9fd3f0", piel: "#e2a878", pelo: "#4a2a12", tipo: "nina" },
    { n: "Eli", ropa: "#1e63c6", ropa2: "#ffffff", piel: "#d9a27a", pelo: "#d0d0d0", tipo: "anciano" },
    { n: "Tali", ropa: "#2e7d32", ropa2: "#f48fb1", piel: "#f6d6b8", pelo: "#6d3b1a", tipo: "nina" },
    { n: "Dan", ropa: "#a0522d", ropa2: "#eedcb3", piel: "#b97a4d", pelo: "#2b1a0e", tipo: "pastor" },
    { n: "Yael", ropa: "#00838f", ropa2: "#f6c85f", piel: "#eab98c", pelo: "#1f1209", tipo: "joven" }
  ];
  function figura(f) {
    const L = "#3e2723";
    const toca = (franja) => `<path d="M-8.8,-35 Q-9.6,-47.5 0,-47.5 Q9.6,-47.5 8.8,-35 L10.6,-24.5 Q7,-26.5 6.8,-34 Q0,-42 -6.8,-34 Q-7,-26.5 -10.6,-24.5Z" fill="${f.ropa2}" stroke="${L}" stroke-width="1"/>
      <path d="M-8.9,-40.6 Q0,-44.2 8.9,-40.6" fill="none" stroke="${franja}" stroke-width="1.8"/>`;
    let cabeza = "", barba = "", mano = "";
    if (f.tipo === "nino" || f.tipo === "joven") cabeza = `<path d="M-7.2,-36.5 Q-8,-45.8 0,-45.8 Q8,-45.8 7.2,-36.5 Q4,-41.6 0,-41.2 Q-4,-41.6 -7.2,-36.5Z" fill="${f.pelo}" stroke="${L}" stroke-width="1"/>`;
    if (f.tipo === "nina") cabeza = `<path d="M-8.6,-35 Q-9.5,-47 0,-47 Q9.5,-47 8.6,-35 L10.2,-24.5 Q6.6,-26.8 6.6,-34 Q0,-42.4 -6.6,-34 Q-6.6,-26.8 -10.2,-24.5Z" fill="${f.ropa2}" stroke="${L}" stroke-width="1"/>
      <path d="M-6.3,-37 Q0,-41.2 6.3,-37 L6.5,-35.3 Q0,-38.8 -6.5,-35.3Z" fill="${f.pelo}"/>`;
    if (f.tipo === "anciano") { cabeza = toca("#1e63c6"); barba = `<path d="M-6.2,-34 Q-6.8,-24.5 0,-22 Q6.8,-24.5 6.2,-34 Q3,-30.6 0,-31.2 Q-3,-30.6 -6.2,-34Z" fill="${f.pelo}" stroke="${L}" stroke-width=".9"/>`; }
    if (f.tipo === "pastor") { cabeza = toca("#3e2723"); barba = `<path d="M-5.8,-33.6 Q-5.6,-27.6 0,-26.6 Q5.6,-27.6 5.8,-33.6 Q3,-31.4 0,-31.8 Q-3,-31.4 -5.8,-33.6Z" fill="${f.pelo}"/>`; }
    const baston = (f.tipo === "anciano" || f.tipo === "pastor")
      ? `<path d="M12.8,2 L12.8,-43 ${f.tipo === "pastor" ? "q0,-6.5 -4.8,-6.5 q-3.8,0 -3.8,3.8" : ""}" fill="none" stroke="#6d4c2a" stroke-width="2.3" stroke-linecap="round"/>` : "";
    if (f.tipo === "joven") mano = `<g transform="translate(-12,-17) rotate(-18)"><rect x="-2.2" y="-6.5" width="4.4" height="13" rx="1" fill="#f7e7c4" stroke="${L}" stroke-width=".8"/><circle cx="0" cy="-7" r="1.9" fill="#8d6e63" stroke="${L}" stroke-width=".5"/><circle cx="0" cy="7" r="1.9" fill="#8d6e63" stroke="${L}" stroke-width=".5"/></g>`;
    return `<g class="figura">
      <ellipse cx="0" cy="3.4" rx="14.5" ry="4.6" fill="#000" opacity=".28"/>
      <path d="M-12.5,-1 v2.8 a12.5,4.2 0 0 0 25,0 v-2.8" fill="${f.ropa}" stroke="${L}" stroke-width="1"/>
      <ellipse cx="0" cy="-1" rx="12.5" ry="4.2" fill="${f.ropa2}" stroke="${L}" stroke-width="1"/>
      ${baston}
      <path d="M-6,-29 Q-11.6,-22 -11.6,-3 Q0,0 11.6,-3 Q11.6,-22 6,-29 Q0,-31 -6,-29Z" fill="${f.ropa}" stroke="${L}" stroke-width="1.1"/>
      <path d="M0,-28.5 L0,-3.5" stroke="${L}" stroke-width=".6" opacity=".35"/>
      <path d="M-10.1,-16.6 Q0,-13.6 10.1,-16.6 L10.4,-13 Q0,-10 -10.4,-13Z" fill="${f.ropa2}" stroke="${L}" stroke-width=".8"/>
      <path d="M-6.4,-27 Q-11,-24 -11.3,-17.5" fill="none" stroke="${L}" stroke-width="6" stroke-linecap="round"/>
      <path d="M-6.4,-27 Q-11,-24 -11.3,-17.5" fill="none" stroke="${f.ropa}" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M6.4,-27 Q11,-24 11.4,-19.5" fill="none" stroke="${L}" stroke-width="6" stroke-linecap="round"/>
      <path d="M6.4,-27 Q11,-24 11.4,-19.5" fill="none" stroke="${f.ropa}" stroke-width="4.2" stroke-linecap="round"/>
      <circle cx="-11.3" cy="-15.8" r="2.3" fill="${f.piel}" stroke="${L}" stroke-width=".7"/>
      <circle cx="12" cy="-18" r="2.3" fill="${f.piel}" stroke="${L}" stroke-width=".7"/>
      ${mano}
      <circle cx="0" cy="-35" r="7.3" fill="${f.piel}" stroke="${L}" stroke-width="1.1"/>
      ${cabeza}${barba}
      <circle cx="-2.6" cy="-35.6" r="1" fill="${L}"/><circle cx="2.6" cy="-35.6" r="1" fill="${L}"/>
      <path d="M-2.2,-32.3 Q0,-30.7 2.2,-32.3" fill="none" stroke="${L}" stroke-width=".85" stroke-linecap="round"/>
    </g>`;
  }
  const muneco = (f, tam) => `<svg class="muneco" viewBox="-16 -50 32 57" width="${tam}" height="${(tam * 57 / 32).toFixed(0)}" aria-hidden="true">${figura(f)}</svg>`;

  // Números al azar con semilla: cada parashá tiene siempre su mismo tablero, distinto de las demás
  const azar = (semilla) => () => {
    semilla |= 0; semilla = semilla + 0x6D2B79F5 | 0;
    let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const COLORES_ETAPA = ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#ffffff"];
  /* [nombre, color, icono, qué hace] */
  const TIPOS = {
    s: ["Inicio", "#2e7d32", "⛺", "Campamento de Israel"],
    h: ["Lectura", "#f3dfae", "📜", "Lee la aliyá y avanza · +1 moneda"],
    q: ["Sabiduría", "#1e63c6", "📖", "Pregunta · si aciertas avanzas y ganas 2 monedas"],
    r: ["Desafío", "#c62828", "⚔️", "Reto · si lo logras avanzas y ganas 2 monedas"],
    b: ["Bendición", "#f2b705", "⭐", "Avanza y recibe 1 moneda"],
    p: ["Prueba", "#6d4c41", "⚠️", "Retrocede"],
    v: ["Reflexión", "#2e7d32", "💚", "Comparte y avanza · +1 moneda"],
    y: ["Memoria", "#7b3fa0", "🧠", "Memoriza · si lo dices bien avanzas"],
    e: ["En equipo", "#ef6c00", "👥", "Todos hacen la mímica · si adivinas avanzas"],
    x: ["Especial", "#00838f", "✨", "Casilla especial de la parashá"],
    z: ["Bendición final", "#f2b705", "🌟", "Recibe 2 monedas"],
    f: ["Meta", "#1b5e20", "🏞️", "¡Has cumplido el pacto!"],
    pen: ["Penitencia", "#d81b60", "🤪", "Si fallas, cumples una penitencia y te quedas"],
    pacto: ["Prueba del pacto", "#1e3a8a", "🛡️", ""]
  };
  const ESPECIALES = [["lanzar", "Vuelve a lanzar el dado."], ["ofrenda", "Recibe 2 monedas Shalom."],
    ["companero", "Elige a otro jugador para avanzar 1 casilla contigo."], ["descanso", "Descansa 1 turno, pero gana 1 moneda Shalom."]];
  const DISENOS = ["serpentina", "columnas", "espiral", "montana"];
  const DISENO_PARASHA = { 0: "espiral", 1: "serpentina", 2: "columnas", 3: "montana", 4: "serpentina", 5: "columnas", 6: "montana", 7: "serpentina", 8: "columnas", 9: "espiral", 10: "montana", 11: "espiral",
    12: "serpentina", 13: "columnas", 14: "montana", 15: "espiral", 16: "montana", 17: "serpentina", 18: "columnas", 19: "espiral", 20: "montana", 21: "serpentina", 22: "columnas" };
  const NOMBRE_DISENO = { serpentina: "camino en serpentina", columnas: "camino en columnas", espiral: "espiral hacia el centro", montana: "subida a la montaña" };
  const REQUISITOS = () => esNino() ? { mon: 8, sab: 2, des: 0, ref: 0 } : { mon: 15, sab: 4, des: 2, ref: 1 };

  function recorrido(tipo) {
    const o = [];
    if (tipo === "serpentina" || tipo === "montana") {
      for (let r = 0; r < 7; r++) { const fila = tipo === "montana" ? 6 - r : r; for (let k = 0; k < 7; k++) o.push([r % 2 === 0 ? k : 6 - k, fila]); }
    } else if (tipo === "columnas") {
      for (let c = 0; c < 7; c++) for (let k = 0; k < 7; k++) o.push([c, c % 2 === 0 ? k : 6 - k]);
    } else {
      let x0 = 0, y0 = 0, x1 = 6, y1 = 6;
      while (x0 <= x1 && y0 <= y1) {
        for (let x = x0; x <= x1; x++) o.push([x, y0]);
        for (let y = y0 + 1; y <= y1; y++) o.push([x1, y]);
        if (y0 < y1) for (let x = x1 - 1; x >= x0; x--) o.push([x, y1]);
        if (x0 < x1) for (let y = y1 - 1; y > y0; y--) o.push([x0, y]);
        x0++; y0++; x1--; y1--;
      }
    }
    return o;
  }

  // Para los juegos de toda la Torá: arma un "tablero" con el contenido general
  function datosGenerales() {
    const hs = AVENTURA.casillas.filter(c => c[0] === "h").map(c => c[1]);
    const bs = AVENTURA.casillas.filter(c => c[0] === "b"), ps = AVENTURA.casillas.filter(c => c[0] === "p");
    return {
      general: true,
      al: AVENTURA.etapas.slice(0, 7).map((e, k) => [e[0], e[1], hs[k] || e[1], ""]),
      ca: PERSONAJES.filter(p => esNino() ? p[2] === 1 : true).map(p => [0, p[0], p[1]]),
      bp: [["b", bs[0][1], bs[0][2]], ["b", bs[1][1], bs[1][2]], ["p", ps[0][1], ps[0][2]], ["p", ps[1][1], ps[1][2]]],
      me: MEMORIA_NINOS.slice(0, 4),
      mj: PALABRAS.slice(0, 8),
      rn: AVENTURA.retos.ninos, rj: AVENTURA.retos.jovenes,
      meta: "¡Llegaste a la Tierra Prometida!",
      mk: "Así como Yehoshúa hizo entrar al pueblo en la tierra, Yeshúa HaMashíaj nos hace entrar en las promesas de Adonai."
    };
  }

  function armarTablero(d, idx) {
    const r = azar(idx * 131 + 7);
    const mez = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const C = Array(49).fill(null);
    C[0] = ["s"]; C[47] = ["z"]; C[48] = ["f"];
    d.al.forEach((a, k) => { C[k === 0 ? 1 : k * 7] = ["h", k]; });
    const esp = d.me.slice(0, 4).map((m, k) => ["x", ESPECIALES[k][0], m[0] + " " + m[1], ESPECIALES[k][1]]);
    const varias = (t, n) => Array.from({ length: n }, () => [t]);
    const bolsa = [...d.bp.map(x => [x[0], x[1], x[2]]), ...esp, ...varias("q", 12), ...varias("r", 5), ...varias("v", 4), ...varias("y", 5), ...varias("e", 5)];
    let t = mez(bolsa);
    for (let n = 0; n < 60 && t.slice(0, 3).some(c => c[0] === "p"); n++) t = mez(bolsa);
    let k = 0;
    for (let i = 0; i < 49; i++) if (!C[i]) C[i] = t[k++];
    const diseno = d.general ? DISENOS[(new Date().getDay()) % DISENOS.length] : (DISENO_PARASHA[idx] || DISENOS[idx % DISENOS.length]);
    return { C, diseno, orden: recorrido(diseno) };
  }

  const palma = (x, y, s) => {
    let h = `<path d="M-2,0 Q-4,-20 0,-36 L4,-36 Q1,-20 3,0Z" fill="#8d6e4a" stroke="#4e342e" stroke-width="1"/>`;
    [200, 235, 270, 305, 340].forEach(a => { const g = a * Math.PI / 180, cx = (2 + 13 * Math.cos(g)).toFixed(1), cy = (-36 + 13 * Math.sin(g)).toFixed(1);
      h += `<ellipse cx="${cx}" cy="${cy}" rx="14" ry="4.5" fill="#3f8f3a" stroke="#1b5e20" stroke-width="1" transform="rotate(${a} ${cx} ${cy})"/>`; });
    return `<g transform="translate(${x},${y}) scale(${s})">${h}</g>`;
  };
  const tienda = (x, y, s, c) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-18,0 L0,-20 L18,0Z" fill="${c}" stroke="#4e342e" stroke-width="1.2"/><path d="M-5,0 L0,-11 L5,0Z" fill="#4e342e"/><path d="M0,-20 V-27" stroke="#4e342e" stroke-width="1.2"/><path d="M0,-27 l7,2.5 l-7,2.5z" fill="#1e3a8a"/></g>`;
  const FUENTE = "font-family:Nunito,'Segoe UI',system-ui,sans-serif";

  const nombreCasilla = (c) => c[0] === "h" ? "Aliyá " + (c[1] + 1) : c[0] === "x" ? c[2].split(" ").slice(1).join(" ")
    : c[0] === "z" ? "Bendición" : c[0] === "s" ? "Campamento" : TIPOS[c[0]][0];
  function svgTablero(d, tb, subtitulo, fichas = "") {
    const PY = { serpentina: 62, montana: 62, columnas: 57, espiral: 54 }[tb.diseno];
    const X0 = 5, Y0 = 104, W = 360, H = Y0 + 7 * PY + 14;
    const pos = (i) => { const [c, f] = tb.orden[i]; return [X0 + c * 50 + 25, Y0 + f * PY + PY / 2]; };
    const camino = tb.orden.map((_, i) => pos(i).join(",")).join(" ");
    const casilla = (c, i) => {
      const [x, y] = pos(i), t = TIPOS[c[0]], ico = c[0] === "x" ? c[2].split(" ")[0] : t[2];
      const claro = ["h", "b", "z"].includes(c[0]), et = Math.min(6, Math.floor(i / 7));
      const meta = c[0] === "f";
      return `<g transform="translate(${x},${y})">
        ${meta ? `<rect x="-25" y="-25" width="50" height="50" rx="11" fill="#f2b705" stroke="#5d3a12" stroke-width="2"/>` : ""}
        <rect x="-22" y="-22" width="44" height="44" rx="9" fill="${t[1]}" stroke="#4e342e" stroke-width="2"/>
        <rect x="-18" y="-19.5" width="36" height="9" rx="4.5" fill="#fff" opacity=".22"/>
        ${c[0] === "s" || meta ? "" : `<circle cx="15.5" cy="-15.5" r="4.2" fill="${COLORES_ETAPA[et]}" stroke="#4e342e" stroke-width="1"/>`}
        <text x="-17" y="-8.5" style="${FUENTE};font-size:10.5px;font-weight:800" fill="${claro ? "#3e2723" : "#fff"}">${i + 1}</text>
        <text x="0" y="${meta ? 11 : 9}" text-anchor="middle" style="font-size:${meta ? 19 : 15}px">${ico}</text>
        <text x="0" y="18.6" text-anchor="middle" style="${FUENTE};font-size:6.2px;font-weight:800" fill="${claro || meta ? "#3e2723" : "#fff"}"${nombreCasilla(c).length > 10 ? ' textLength="39" lengthAdjust="spacingAndGlyphs"' : ""}>${esc(nombreCasilla(c))}</text></g>`;
    };
    const svg = `<svg id="tablero" class="tablero guardianes" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tablero Los Guardianes del Pacto: ${esc(subtitulo)}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="gCielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fb2e6"/><stop offset="1" stop-color="#d6efff"/></linearGradient>
        <linearGradient id="gPerg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e4b8"/><stop offset="1" stop-color="#e6c98c"/></linearGradient>
        <linearGradient id="gOro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset="1" stop-color="#d9a400"/></linearGradient>
      </defs>
      <rect x="0" y="0" width="${W}" height="${H}" rx="16" fill="#6d4524"/>
      <rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="12" fill="url(#gPerg)"/>
      <rect x="5" y="5" width="${W - 10}" height="92" rx="12" fill="url(#gCielo)"/>
      <circle cx="22" cy="24" r="10" fill="#ffe082" stroke="#f9a825" stroke-width="2"/>
      <path d="M5,78 Q70,58 140,74 T270,70 T355,72 V97 H5Z" fill="#e8c27a"/>
      <path d="M5,86 Q90,72 180,86 T355,82 V99 H5Z" fill="#d9a95c"/>
      ${tienda(24, 88, .9, "#f3e2b8")}${tienda(50, 92, .68, "#e7d3a3")}${palma(338, 94, .9)}${palma(315, 97, .62)}
      <path d="M40,14 H320 L307,28 L320,42 H40 L53,28Z" fill="url(#gOro)" stroke="#5d3a12" stroke-width="2"/>
      <text x="180" y="33.5" text-anchor="middle" style="font-family:Georgia,'Times New Roman',serif;font-size:15px;font-weight:700;letter-spacing:.6px" fill="#4e2a0c">LOS GUARDIANES DEL PACTO</text>
      <rect x="80" y="50" width="200" height="21" rx="10.5" fill="#1e3a8a" stroke="#f2b705" stroke-width="2"/>
      <text x="180" y="64.5" text-anchor="middle" style="${FUENTE};font-size:10.5px;font-weight:800;letter-spacing:.4px" fill="#fff">${esc(subtitulo)}</text>
      <polyline points="${camino}" fill="none" stroke="#7a5230" stroke-width="54" stroke-linejoin="round" stroke-linecap="round"/>
      <polyline points="${camino}" fill="none" stroke="#c9a46b" stroke-width="47" stroke-linejoin="round" stroke-linecap="round"/>
      ${tb.C.map(casilla).join("")}
      <g id="fichas">${fichas}</g>
    </svg>`;
    return { svg, pos, W, H };
  }

  // Leyenda de casillas y especiales (para la app y para imprimir)
  function leyendaHTML(d, tb) {
    const tipos = ["q", "r", "y", "e", "v", "h", "b", "p", "pen"];
    const esp = tb.C.filter(c => c[0] === "x");
    return `<section class="leyenda">
      <h3>Tipos de casillas</h3>
      <ul class="tipos">${tipos.map(t => `<li><span class="cuadro" style="background:${TIPOS[t][1]}">${TIPOS[t][2]}</span><span><strong>${TIPOS[t][0]}</strong><small>${TIPOS[t][3]}</small></span></li>`).join("")}</ul>
      <h3>Casillas especiales${d.general ? "" : " de " + nombreP()}</h3>
      <ul class="tipos">${esp.map(c => `<li><span class="cuadro" style="background:${TIPOS.x[1]}">${c[2].split(" ")[0]}</span><span><strong>${esc(c[2].split(" ").slice(1).join(" "))}</strong><small>${c[3]}</small></span></li>`).join("")}</ul>
      <h3>Etapas de ${d.general ? "la Torá" : "la parashá"}</h3>
      <ul class="etapas">${d.al.map((a, k) => `<li><span class="punto" style="background:${COLORES_ETAPA[k]}"></span><strong>Etapa ${k + 1}</strong> · ${a[0]} ${esc(a[1])}</li>`).join("")}</ul>
    </section>`;
  }
  const requisitosHTML = () => {
    const R = REQUISITOS();
    return `<section class="objetivo"><h3>🛡️ Objetivo</h3><p>Ser el primero en llegar a la meta cumpliendo el pacto. Para ganar debes tener:</p>
      <ul><li>🪙 Al menos ${R.mon} monedas Shalom</li><li>📖 ${R.sab} respuestas correctas de Sabiduría</li>
      ${R.des ? `<li>⚔️ ${R.des} desafíos cumplidos</li>` : ""}${R.ref ? `<li>💚 ${R.ref} reflexión compartida</li>` : ""}</ul>
      <p><strong>Cómo se avanza:</strong> lanzas el dado y sale la carta de la casilla a la que llegarías. Si respondes bien o cumples, avanzas; si no, haces una penitencia y te quedas donde estabas.</p>
      <p class="sub">Si llegas a la meta sin cumplirlo todo, en tus siguientes turnos harás la prueba del pacto hasta completarlo.</p></section>`;
  };

  function aventura() {
    const d = D() || datosGenerales();
    const idx = d.general ? 100 : P;
    const tb = armarTablero(d, idx);
    const sub = d.general ? "TODA LA TORÁ" : `PARASHÁ ${P + 1} · ${nombreP().toUpperCase()}`;
    const x = d.general ? null : plus();
    let n = guardado.get("av_n", 2);
    let jug = [0, 1, 2, 3].map(k => ({ f: guardado.get("av_f" + k, k), nombre: guardado.get("av_nom" + k, "") }));
    jug.forEach((j, k) => { if (!(j.f >= 0 && j.f < FIGURAS.length)) j.f = k; while (jug.slice(0, k).some(o => o.f === j.f)) j.f = (j.f + 1) % FIGURAS.length; });
    function preparar() {
      main.innerHTML = `${cabezaJuego("Los Guardianes del Pacto")}
        <p class="sub">${d.general ? "Tablero de toda la Torá" : `Tablero de ${nombreP()}: ${NOMBRE_DISENO[tb.diseno]}`} · 49 casillas · 7 etapas</p>
        <section class="tablero-caja">${svgTablero(d, tb, sub).svg}</section>
        ${x ? `<p class="verso-tablero">«${x.frase.split(" — ")[0]}» <small>${x.frase.split(" — ")[1] || ""}</small></p>` : ""}
        <h3>¿Cuántos juegan?</h3>
        <p class="fila">${[1, 2, 3, 4].map(k => `<button class="btn ${k === n ? "oro" : "linea"} cuantos" data-k="${k}">${k}</button>`).join("")}</p>
        <h3>Elige tu muñequito</h3>
        <section class="jugadores">${jug.slice(0, n).map((j, k) => `<p class="jugador">
          <button class="elige" data-k="${k}" aria-label="Cambiar muñequito">${muneco(FIGURAS[j.f], 38)}</button>
          <input data-k="${k}" maxlength="12" placeholder="${FIGURAS[j.f].n}" value="${esc(j.nombre)}" aria-label="Nombre del jugador ${k + 1}">
        </p>`).join("")}</section>
        <p class="sub">Toca el muñequito para cambiarlo. Zona: <strong>${esNino() ? "niños" : "jóvenes"}</strong> (las preguntas, retos y requisitos cambian según la zona).</p>
        ${requisitosHTML()}
        <p class="fila"><button class="btn oro" id="jugar">🎲 ¡A jugar!</button></p>
        <details class="reglas"><summary>📋 Tipos de casillas y etapas</summary>${leyendaHTML(d, tb)}</details>`;
      main.querySelectorAll(".cuantos").forEach(b => b.addEventListener("click", () => { n = +b.dataset.k; guardado.set("av_n", n); preparar(); }));
      main.querySelectorAll(".jugador input").forEach(i => i.addEventListener("input", () => { jug[+i.dataset.k].nombre = i.value; guardado.set("av_nom" + i.dataset.k, i.value); }));
      main.querySelectorAll(".elige").forEach(b => b.addEventListener("click", () => {
        const k = +b.dataset.k, usados = jug.slice(0, n).filter((_, z) => z !== k).map(j => j.f);
        do { jug[k].f = (jug[k].f + 1) % FIGURAS.length; } while (usados.includes(jug[k].f));
        guardado.set("av_f" + k, jug[k].f);
        preparar();
      }));
      $("#jugar").addEventListener("click", () => partida(d, tb, sub, jug.slice(0, n).map(j => ({
        f: FIGURAS[j.f], nombre: j.nombre.trim() || FIGURAS[j.f].n, pos: 0, mon: 0, sab: 0, des: 0, ref: 0, pierde: false, meta: false }))));
    }
    preparar();
  }

  const PENITENCIAS = {
    ninos: ["Imita a un camello caminando por el desierto.", "Salta en un pie mientras cuentas hasta diez.", "Haz reír a alguien sin hablar.",
      "Canta una alabanza corta.", "Di tres cosas que Adonai creó, ¡rápido!", "Camina como pingüino hasta la puerta y regresa.",
      "Haz el sonido de tres animales de la tevá.", "Da un abrazo a cada jugador.", "Di «Shalom» con tres voces distintas.",
      "Haz cinco sentadillas diciendo «Baruj Hashem»."],
    jovenes: ["Recita de memoria un versículo que sepas.", "Haz diez sentadillas mientras dices los cinco libros de la Torá.",
      "Explica en 20 segundos qué aprendiste hoy.", "Di el Shemá sin equivocarte.", "Imita a un personaje de la parashá; los demás adivinan.",
      "Canta el coro de una alabanza.", "Di tres cualidades de alguien que está jugando.", "Habla 15 segundos sobre la parashá sin detenerte.",
      "Di las Diez Palabras que recuerdes.", "Di tu nombre al revés y tu personaje bíblico favorito."]
  };

  // Ventanita flotante para las cartas del juego
  function modal(html, botones) {
    return new Promise(res => {
      let m = $("#modal");
      if (!m) { m = document.createElement("div"); m.id = "modal"; m.className = "modal"; document.body.appendChild(m); }
      const nueva = m.hidden || !m.innerHTML;          // carta recién sacada del mazo: llega de espaldas y se voltea
      const color = (html.match(/background:(#[0-9a-fA-F]{6})/) || [])[1] || "#1e3a8a";
      const frente = `<section class="carta-juego naipe-frente" role="dialog" aria-modal="true">${html}
        <p class="acciones-modal">${botones.map((b, k) => `<button class="btn ${b[1] || ""}" data-k="${k}">${b[0]}</button>`).join("")}</p></section>`;
      m.innerHTML = `<div class="naipe ${nueva ? "reparte" : "volteada cambia"}"><div class="naipe-in">
        <div class="naipe-dorso" style="--t:${color}" aria-hidden="true">${DORSO}</div>${frente}</div></div>`;
      m.hidden = false;
      const n = m.querySelector(".naipe");
      m.querySelectorAll(".acciones-modal button").forEach(b => b.addEventListener("click", () => { if (n.classList.contains("volteada")) res(+b.dataset.k); }));
      const enfocar = () => { const primero = m.querySelector(".acciones-modal button"); if (primero) primero.focus({ preventScroll: true }); };
      if (nueva) {
        Sonido.tocar("carta");
        setTimeout(() => { n.classList.add("volteada"); Sonido.tocar("paso"); setTimeout(enfocar, 450); }, 650);
      } else enfocar();
    });
  }
  const DORSO = `<svg viewBox="0 0 200 280" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <defs><pattern id="rombos" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="16" height="16" fill="#1e3a8a"/><rect x="5" y="5" width="6" height="6" fill="#f2b705" opacity=".35"/></pattern></defs>
      <rect width="200" height="280" fill="url(#rombos)"/>
      <rect x="10" y="10" width="180" height="260" rx="14" fill="none" stroke="#f2b705" stroke-width="3"/>
      <rect x="16" y="16" width="168" height="248" rx="10" fill="none" stroke="#f2b705" stroke-width="1" opacity=".7"/>
      <circle cx="100" cy="122" r="52" fill="#0d2463" stroke="#f2b705" stroke-width="3"/>
      <path d="M100,86 L130,98 Q130,135 100,156 Q70,135 70,98Z" fill="#f2b705" stroke="#5d3a12" stroke-width="2"/>
      <path d="M100,96 L121,104 Q121,131 100,146 Q79,131 79,104Z" fill="#1e63c6"/>
      <text x="100" y="131" text-anchor="middle" font-size="26" fill="#fff">✡</text>
      <text x="100" y="200" text-anchor="middle" style="font-family:Georgia,serif;font-size:15px;font-weight:700;letter-spacing:1px" fill="#f6e4b8">LOS GUARDIANES</text>
      <text x="100" y="220" text-anchor="middle" style="font-family:Georgia,serif;font-size:15px;font-weight:700;letter-spacing:1px" fill="#f6e4b8">DEL PACTO</text>
      <text x="100" y="246" text-anchor="middle" style="font-family:sans-serif;font-size:9px;font-weight:700;letter-spacing:2px" fill="#f2b705">TALMIDIM DE LA TORÁ</text></svg>`;
  const carta = (tipo, titulo, cuerpo, pie) => {
    const T = TIPOS[tipo], claro = ["h", "b", "z"].includes(tipo);
    return `<header class="cj-cab" style="background:${T[1]};color:${claro ? "#3e2723" : "#fff"}"><span class="cj-ico">${T[2]}</span><span>${T[0]}</span><small>${pie || ""}</small></header>
      <div class="cj-cuerpo">${titulo ? `<h3>${titulo}</h3>` : ""}${cuerpo || ""}</div>`;
  };

  // Dado 3D: un cubo que gira y cae en la cara que salió
  const PUNTOS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  const GIRO = { 1: [0, 0], 2: [90, 0], 3: [0, -90], 4: [0, 90], 5: [-90, 0], 6: [0, 180] };
  async function dado3D(n, j) {
    const cara = (k, cls) => `<div class="cara-dado ${cls}">${Array.from({ length: 9 }, (_, p) => `<i class="${PUNTOS[k].includes(p + 1) ? "pt" : ""}"></i>`).join("")}</div>`;
    const capa = document.createElement("div");
    capa.className = "capa-dado";
    capa.innerHTML = `<div class="escena-dado"><div class="cubo">${cara(1, "f1")}${cara(6, "f6")}${cara(3, "f3")}${cara(4, "f4")}${cara(5, "f5")}${cara(2, "f2")}</div></div>
      <p class="dado-txt">${j ? muneco(j.f, 26) + " " + esc(j.nombre) + " lanza…" : "Lanzando…"}</p>`;
    document.body.appendChild(capa);
    const cubo = capa.querySelector(".cubo");
    cubo.style.transform = `rotateX(${Math.floor(Math.random() * 4) * 90}deg) rotateY(${Math.floor(Math.random() * 4) * 90}deg)`;
    await espera(40);
    const v = 2 + Math.floor(Math.random() * 2), [gx, gy] = GIRO[n];
    Sonido.tocar("dado");
    cubo.style.transform = `rotateX(${gx + 360 * v}deg) rotateY(${gy + 360 * (v + 1)}deg)`;
    await espera(1250);
    capa.querySelector(".dado-txt").innerHTML = `¡Sacaste <b>${n}</b>!`;
    capa.classList.add("listo");
    await espera(750);
    capa.classList.add("sale");
    await espera(250);
    capa.remove();
  }

  function partida(d, tb, sub, J) {
    const x = d.general ? null : plus(), R = REQUISITOS(), FIN = 48;
    const titulo = d.general ? "Los Guardianes del Pacto" : "Los Guardianes del Pacto · " + nombreP();
    let turno = 0, ocupado = false;
    const preguntas = mezclar(bancoPreguntas()); let np = 0;
    const retos = [...mezclar(esNino() ? d.rn : d.rj), ...mezclar(AVENTURA.retos[zona])]; let nr = 0;
    const refl = mezclar([...(x && esNino() ? x.pn : []),
      ...d.al.map(a => esNino() ? `¿Qué te gustó de «${a[1]}»?` : `¿Qué te enseña «${a[1]}» para tu vida hoy?`),
      "Di algo por lo que das gracias a Adonai hoy."]); let nv = 0;
    const memo = mezclar([
      ...(x ? [{ t: "«" + x.frase.split(" — ")[0] + "»", r: x.frase.split(" — ")[1] || "" }, { t: `${x.pal[1]} significa «${x.pal[2]}»`, r: "Palabra hebrea de " + nombreP() }]
            : VERSOS.slice(0, 3).map(v => ({ t: "«" + v.t + "»", r: v.r }))),
      ...d.mj.map(m => ({ t: `${m[0]} significa «${m[1]}»`, r: "" }))]); let nmo = 0;
    const mimicas = mezclar((typeof CARTAS !== "undefined" && CARTAS[P]) || d.ca.map(c => [c[0], "P", c[1], c[2]])); let nm = 0;
    const penit = mezclar(PENITENCIAS[zona]); let npe = 0;
    const etapaDe = (i) => Math.min(6, Math.floor(i / 7));
    const falta = (j) => [j.mon < R.mon ? `🪙 ${R.mon - j.mon} monedas Shalom` : "", j.sab < R.sab ? `📖 ${R.sab - j.sab} de Sabiduría` : "",
      j.des < R.des ? `⚔️ ${R.des - j.des} desafío${R.des - j.des > 1 ? "s" : ""}` : "", j.ref < R.ref ? `💚 ${R.ref - j.ref} reflexión` : ""].filter(Boolean);

    const t0 = svgTablero(d, tb, sub, J.map((j, k) => `<g class="ficha" id="ficha${k}"><g class="brinco">${figura(j.f)}</g></g>`).join(""));
    main.innerHTML = `<a class="volver" href="#/juegos">← Salir del juego</a>
      <p class="fuente">${titulo}</p>
      <section class="marcador" id="marcador"></section>
      <section class="tablero-zoom" id="tzoom">
        <div class="tz-barra"><button id="tzMenos" aria-label="Alejar">－</button><span id="tzNivel">100%</span><button id="tzMas" aria-label="Acercar">＋</button>
          <button id="tzFull" class="tz-full">⛶ Completa</button><button id="tzSon" aria-label="Sonido">${Sonido.activo() ? "🔊" : "🔇"}</button></div>
        <div class="tz-vista" id="tzVista"><div class="tablero-caja" id="tzCaja">${t0.svg}</div></div>
      </section>
      ${x ? `<p class="verso-tablero">«${x.frase.split(" — ")[0]}» <small>${x.frase.split(" — ")[1] || ""}</small></p>` : ""}
      <details class="reglas"><summary>📋 Objetivo, casillas y etapas</summary>${requisitosHTML()}${leyendaHTML(d, tb)}</details>
      <section class="mando" id="mando"></section>`;

    const viva = () => !!$("#tablero");
    let zoom = guardado.get("av_zoom", 1);
    const aplicarZoom = () => {
      const full = $("#tzoom").classList.contains("full");
      $("#tzCaja").style.width = full ? "" : (zoom * 100) + "%";
      $("#tzoom").style.setProperty("--z", zoom);
      $("#tzNivel").textContent = Math.round(zoom * 100) + "%";
      guardado.set("av_zoom", zoom);
      seguir(J[turno], false);
    };
    function seguir(j, suave = true) {   // centra la vista en el muñequito
      const f = $("#ficha" + J.indexOf(j)), v = $("#tzVista");
      if (!f || !v) return;
      const a = f.getBoundingClientRect(), b = v.getBoundingClientRect();
      v.scrollTo({ left: v.scrollLeft + a.left - b.left - b.width / 2 + a.width / 2, top: v.scrollTop + a.top - b.top - b.height / 2 + a.height / 2, behavior: suave ? "smooth" : "auto" });
      if (!$("#tzoom").classList.contains("full") && (a.top < 70 || a.bottom > innerHeight - 160)) f.scrollIntoView({ block: "center", behavior: suave ? "smooth" : "auto" });
    }
    $("#tzMas").addEventListener("click", () => { zoom = Math.min(2.6, +(zoom + 0.3).toFixed(1)); aplicarZoom(); });
    $("#tzMenos").addEventListener("click", () => { zoom = Math.max(1, +(zoom - 0.3).toFixed(1)); aplicarZoom(); });
    $("#tzFull").addEventListener("click", () => {
      const z = $("#tzoom"), on = z.classList.toggle("full");
      document.body.classList.toggle("sin-scroll", on);
      $("#tzFull").textContent = on ? "✕ Salir" : "⛶ Completa";
      if (on && z.requestFullscreen) z.requestFullscreen().catch(() => { /* basta con la vista fija */ });
      if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
      aplicarZoom();
    });
    $("#tzSon").addEventListener("click", () => { $("#tzSon").textContent = Sonido.alternar() ? "🔊" : "🔇"; });
    document.addEventListener("fullscreenchange", function salir() {
      if (!$("#tzoom")) return document.removeEventListener("fullscreenchange", salir);
      if (!document.fullscreenElement && $("#tzoom").classList.contains("full")) $("#tzFull").click();
    });
    function colocar() {
      J.forEach((j, k) => {
        const [px, py] = t0.pos(j.pos), juntos = J.filter(o => o.pos === j.pos).length > 1;
        const dx = juntos ? [-10, 10, -10, 10][k] : 0, dy = juntos ? [-2, -2, 9, 9][k] : 0;
        $("#ficha" + k).setAttribute("transform", `translate(${px + dx},${py + 16 + dy}) scale(${juntos ? 0.56 : 0.8})`);
      });
    }
    function resaltar(i) {
      quitarResalte();
      const [px, py] = t0.pos(i);
      $("#fichas").insertAdjacentHTML("afterbegin", `<rect id="destino" class="destino" x="${px - 25}" y="${py - 25}" width="50" height="50" rx="11"/>`);
      const v = $("#tzVista"), r = $("#destino");
      if (v && r) { const a = r.getBoundingClientRect(), b = v.getBoundingClientRect();
        if (a.left < b.left || a.right > b.right || a.top < b.top || a.bottom > b.bottom) v.scrollTo({ left: v.scrollLeft + a.left - b.left - b.width / 2, top: v.scrollTop + a.top - b.top - b.height / 2, behavior: "smooth" }); }
    }
    function quitarResalte() { const r = $("#destino"); if (r) r.remove(); }
    function marcador() {
      $("#marcador").innerHTML = J.map((j, k) => `<span class="chipj ${k === turno ? "turno" : ""}">${muneco(j.f, 16)} ${esc(j.nombre)} · ${j.pos + 1} · 🪙${j.mon} · 📖${j.sab}${R.des ? ` · ⚔️${j.des}` : ""}${R.ref ? ` · 💚${j.ref}` : ""}${j.meta ? " · 🏞️" : ""}</span>`).join("");
    }
    async function mover(j, pasos) {
      const dir = Math.sign(pasos);
      for (let k = 0; k < Math.abs(pasos); k++) {
        if (!viva()) return;
        const nueva = j.pos + dir;
        if (nueva < 0 || nueva > FIN) break;
        j.pos = nueva; colocar(); marcador();
        const b = $("#ficha" + J.indexOf(j) + " .brinco");
        if (b) { b.classList.remove("salta"); void b.getBoundingClientRect(); b.classList.add("salta"); }
        Sonido.tocar("paso");
        if (k % 2 === 0) seguir(j);
        await espera(300);
      }
      seguir(j);
    }

    /* ---- Cartas: devuelven true si el jugador cumple ---- */
    async function penitencia(j, pie) {
      const p = penit[npe++ % penit.length];
      await modal(carta("pen", `Penitencia para ${esc(j.nombre)}`, `<p class="memo">${p}</p><p class="sub">Los demás verifican que la cumpla.</p>`, pie), [["✔ Cumplí la penitencia", "oro"]]);
    }
    async function hacerPregunta(j, pie, premio) {
      const q = preguntas[np++ % preguntas.length], ops = mezclar(q.o);
      const k = await modal(carta("q", q.p, "", pie), ops.map(o => [o, "opcion-m"]));
      const bien = ops[k] === q.o[0];
      Sonido.tocar(bien ? "bien" : "mal");
      if (bien) { j.mon += 2; j.sab++; }
      await modal(carta("q", bien ? "✅ ¡Correcto!" : "❌ No era esa",
        `<p>${bien ? `<span class="premio">${premio}</span>` : `La respuesta correcta es: <strong>${q.o[0]}</strong>`}</p>${q.r ? `<p class="sub">📖 ${q.r}</p>` : ""}`, pie),
        [[bien ? "Continuar ➜" : "Ir a la penitencia", "oro"]]);
      if (!bien) await penitencia(j, pie);
      return bien;
    }
    async function hacerReto(j, pie) {
      const reto = retos[nr++ % retos.length];
      const ok = await modal(carta("r", `Desafío para ${esc(j.nombre)}`, `<p class="memo">${reto}</p><p class="sub">Los demás deciden si lo logró. Premio: 2 🪙</p>`, pie),
        [["¡Lo logró!", "oro"], ["No lo logró", "linea"]]);
      if (ok === 0) { j.mon += 2; j.des++; return true; }
      await penitencia(j, pie); return false;
    }
    async function hacerReflexion(j, pie) {
      const t = refl[nv++ % refl.length];
      await modal(carta("v", t, `<p class="sub">${esc(j.nombre)} comparte su respuesta con todos.</p><p class="premio">+1 🪙</p>`, pie), [["Lo compartí ➜", "oro"]]);
      j.mon++; j.ref++; return true;
    }
    async function hacerMemoria(j, pie) {
      const m = memo[nmo++ % memo.length];
      await modal(carta("y", "Memoriza esto", `<p class="memo">${esc(m.t)}${m.r ? `<br><small>${m.r}</small>` : ""}</p>`, pie), [["Ya lo memoricé", "oro"]]);
      const ok = await modal(carta("y", `${esc(j.nombre)}, dilo sin mirar`, `<p class="sub">Los demás revisan si lo dijo bien.</p>`, pie), [["¡Lo dijo bien! +1 🪙", "oro"], ["Aún no", "linea"]]);
      if (ok === 0) { j.mon++; return true; }
      await penitencia(j, pie); return false;
    }
    async function hacerEquipo(j, pie) {
      const cm = mimicas[nm++ % mimicas.length];
      await modal(carta("e", `${esc(j.nombre)}, cierra los ojos`, `<p>Los demás miran la palabra y hacen juntos la mímica, sin hablar.</p>`, pie), [["👀 Ver la palabra", "oro"]]);
      const ok = await modal(carta("e", esc(cm[2]), `<p>${chipCat(cm[1])}</p><p class="sub">Idea: ${esc(cm[3])}</p>`, pie), [["¡Adivinó! Todos +1 🪙", "oro"], ["No adivinó", "linea"]]);
      if (ok === 0) { J.forEach(o => o.mon++); return true; }
      return false;
    }
    async function cartaDestino(j, c, dest, pie) {
      const avanzar = [["Avanzar ➜", "oro"]];
      if (c[0] === "q") return { ok: await hacerPregunta(j, pie, `Avanzas a la casilla ${dest + 1} y ganas 2 🪙.`) };
      if (c[0] === "r") return { ok: await hacerReto(j, pie) };
      if (c[0] === "v") return { ok: await hacerReflexion(j, pie) };
      if (c[0] === "y") return { ok: await hacerMemoria(j, pie) };
      if (c[0] === "e") return { ok: await hacerEquipo(j, pie) };
      if (c[0] === "h") {
        const al = d.al[c[1]];
        await modal(carta("h", `${al[0]} ${esc(al[1])}`, `<p>${al[2]}</p>${al[3] ? `<p class="sub">📖 ${al[3]}</p>` : ""}<p class="premio">+1 🪙</p>`, pie), avanzar);
        j.mon++; return { ok: true };
      }
      if (c[0] === "b") { await modal(carta("b", "Bendición", `<p>${c[1]}</p><p class="premio">Avanzas ${c[2]} más y ganas 1 🪙.</p>`, pie), avanzar); j.mon++; return { ok: true, luego: () => mover(j, c[2]) }; }
      if (c[0] === "z") { await modal(carta("z", "Bendición final", `<p>¡Ya casi llegas a la meta!</p><p class="premio">+2 🪙</p>`, pie), avanzar); j.mon += 2; return { ok: true }; }
      if (c[0] === "p") { await modal(carta("p", "Prueba", `<p>${c[1]}</p><p><strong>Llegas y retrocedes ${c[2]}.</strong></p>`, pie), avanzar); return { ok: true, luego: () => mover(j, -c[2]) }; }
      if (c[0] === "x") {
        const txt = `<p class="memo">${esc(c[2])}</p><p>${c[3]}</p>`;
        if (c[1] === "companero") {
          const otros = J.filter(o => o !== j);
          if (!otros.length) { await modal(carta("x", "Casilla especial", txt + "<p>Juegas solo: avanzas 1 casilla más.</p>", pie), avanzar); return { ok: true, luego: () => mover(j, 1) }; }
          const k = await modal(carta("x", "Casilla especial", txt + "<p><strong>¿A quién eliges?</strong></p>", pie), otros.map(o => [esc(o.nombre), "opcion-m"]));
          return { ok: true, luego: async () => { await mover(j, 1); await mover(otros[k], 1); } };
        }
        await modal(carta("x", "Casilla especial", txt, pie), avanzar);
        if (c[1] === "lanzar") return { ok: true, otra: true };
        if (c[1] === "ofrenda") j.mon += 2;
        if (c[1] === "descanso") { j.mon++; j.pierde = true; }
        return { ok: true };
      }
      if (c[0] === "f") return { ok: await hacerPregunta(j, pie + " · prueba final", "¡Entras a la meta!") };
      return { ok: true };
    }
    async function pruebaDelPacto(j) {
      const pie = "Prueba del pacto · faltan: " + falta(j).join(", ");
      await modal(carta("pacto", `${esc(j.nombre)} está en la meta`, `<p>Para cumplir el pacto todavía le falta:</p><ul>${falta(j).map(t => `<li>${t}</li>`).join("")}</ul>`, ""), [["Hacer la prueba ➜", "oro"]]);
      if (j.sab < R.sab) await hacerPregunta(j, pie, "+2 🪙 y 1 de Sabiduría.");
      else if (j.des < R.des) await hacerReto(j, pie);
      else if (j.ref < R.ref) await hacerReflexion(j, pie);
      else await hacerPregunta(j, pie, "+2 🪙.");
    }

    async function esperarDado() {
      if (!viva()) return;
      const j = J[turno];
      marcador();
      if (j.pierde) {
        j.pierde = false;
        await modal(carta("x", `${esc(j.nombre)} descansa este turno`, `<p>⛺ Se queda en el campamento y el turno pasa al siguiente jugador.</p>`, ""), [["Continuar", "oro"]]);
        cerrarModal(); turno = (turno + 1) % J.length; return esperarDado();
      }
      $("#mando").innerHTML = `<p class="turno-de">${muneco(j.f, 28)} <strong>Turno de ${esc(j.nombre)}</strong>${j.meta ? " · en la meta" : ""}</p>
        <p class="fila acciones"><button class="btn oro dado" id="dado">${j.meta ? "🛡️ Hacer la prueba del pacto" : "🎲 Lanzar el dado"}</button></p>`;
      $("#dado").addEventListener("click", jugar);
    }
    function terminar(g) {
      cerrarModal();
      const orden = J.slice().sort((a, b) => (b.meta - a.meta) || (b.pos - a.pos) || (b.mon - a.mon));
      const premio = Math.min(g.mon, 25); ganar(premio);
      main.innerHTML = `${cabezaJuego("Los Guardianes del Pacto")}<section class="final">
        ${muneco(g.f, 64)}<h2>¡${esc(g.nombre)} cumplió el pacto!</h2><p><strong>${d.meta}</strong></p>
        <ol class="podio">${orden.map(j => `<li>${muneco(j.f, 24)} <strong>${esc(j.nombre)}</strong> · casilla ${j.pos + 1} · 🪙 ${j.mon} · 📖 ${j.sab}</li>`).join("")}</ol>
        <section class="caja mashiaj"><h3>✨ El Mashíaj en ${d.general ? "la Torá" : nombreP()}</h3><p>${d.mk}</p></section>
        <p>${esc(g.nombre)} gana ${premio} ⭐ para la app.</p>
        <p class="fila" style="justify-content:center"><button class="btn oro" id="otra">Jugar otra vez</button></p></section>`;
      $("#otra").addEventListener("click", aventura);
      document.body.classList.remove("sin-scroll");
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      Sonido.tocar("ganar"); confeti(4200); setTimeout(() => confeti(2600), 900);
    }
    async function jugar() {
      if (ocupado) return; ocupado = true;
      const j = J[turno];
      let otra = false;
      if (j.meta) await pruebaDelPacto(j);
      else {
        const caras = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"], dd = 1 + Math.floor(Math.random() * 6), boton = $("#dado");
        boton.disabled = true;
        await dado3D(dd, j);
        if (!viva()) return;
        boton.innerHTML = `<span class="cara">${caras[dd - 1]}</span> ¡Sacaste ${dd}!`;
        const dest = Math.min(FIN, j.pos + dd);
        resaltar(dest);
        await espera(650);
        if (!viva()) return;
        const pie = `🎲 ${dd} · casilla ${dest + 1} · etapa ${etapaDe(dest) + 1}`;
        const r = await cartaDestino(j, tb.C[dest], dest, pie);
        cerrarModal(); quitarResalte();
        if (!viva()) return;
        if (r.ok) {
          await mover(j, dest - j.pos);
          if (r.luego) await r.luego();
          otra = !!r.otra;
        }
      }
      if (!viva()) return;
      for (const o of J) {
        if (o.pos === FIN && !o.meta) {
          o.meta = true; marcador();
          if (falta(o).length) {
            await modal(carta("pacto", `¡${esc(o.nombre)} llegó a la meta!`, `<p>Para cumplir el pacto todavía le falta:</p><ul>${falta(o).map(t => `<li>${t}</li>`).join("")}</ul><p class="sub">En sus próximos turnos hará la prueba del pacto.</p>`, ""), [["Continuar", "oro"]]);
            cerrarModal();
          }
        }
      }
      cerrarModal();
      const g = J.find(o => o.meta && !falta(o).length);
      if (g) return terminar(g);
      if (!otra) turno = (turno + 1) % J.length;
      ocupado = false;
      esperarDado();
    }
    colocar(); esperarDado(); aplicarZoom();
  }

  // Para imprimir el tablero y los muñequitos desde el generador de PDF
  window.TT_imprimir = {
    tablero: (i) => { const d = datos(i); return d ? svgTablero(d, armarTablero(d, i), `PARASHÁ ${i + 1} · ${nombreP(i).toUpperCase()}`).svg : ""; },
    leyenda: (i) => { const d = datos(i); return d ? leyendaHTML(d, armarTablero(d, i)) : ""; },
    disenos: (i) => { const d = datos(i); return d ? NOMBRE_DISENO[armarTablero(d, i).diseno] : ""; },
    figura: (k) => `<svg viewBox="-16 -50 32 57" xmlns="http://www.w3.org/2000/svg">${figura(FIGURAS[k])}</svg>`,
    mosaico: (i) => `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">${mosaicoSVG(i)}</svg>`,
    cartel: (i) => `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">${cartelSVG(i)}</svg>`,
    figuras: FIGURAS.map(f => f.n)
  };

  /* ---------- Alef-Bet ---------- */
  function alefbet() {
    main.innerHTML = `<h1>Alef-Bet</h1><p class="sub">Las 22 letras del hebreo. Se leen de derecha a izquierda. Toca una letra.</p>
      <section class="detalle" id="detalle" aria-live="polite"></section>
      <section class="letras">${ALEFBET.map((l, i) => `<button class="letra" data-i="${i}"><b lang="he">${l[0]}</b>${l[1]}</button>`).join("")}</section>
      <h2 style="margin-top:26px">Palabras kadosh</h2>
      <dl class="glosario">${PALABRAS.map(p => `<div><dt>${p[0]}</dt><dd>${p[1]}</dd></div>`).join("")}</dl>`;
    const ver = (i) => {
      const l = ALEFBET[i];
      $("#detalle").innerHTML = `<span class="gran" lang="he">${l[0]}</span>
        <p style="margin:0"><strong style="font-size:1.4rem">${l[1]}</strong><br>Sonido: <strong>${l[2]}</strong><br>
        <span class="texto-hebreo" lang="he">${l[3]}</span> · <strong>${l[4]}</strong> = ${l[5]}</p>`;
      main.querySelectorAll(".letra").forEach((b, k) => b.classList.toggle("activa", k === i));
    };
    main.querySelectorAll(".letra").forEach(b => b.addEventListener("click", () => ver(+b.dataset.i)));
    ver(0);
  }

  /* ---------- Profecías del Mashíaj ---------- */
  function profecias(sub) {
    if (sub === "une") return unir();
    if (sub === "ref") return refs();
    main.innerHTML = `<a class="volver" href="#/">← Inicio</a><h1>Profecías del Mashíaj</h1>
      <p class="sub">Siglos antes, el Tanaj anunció al Mashíaj. Toca cada profecía para descubrir cómo se cumplió en Yeshúa.</p>
      <p class="fila"><a class="btn oro" href="#/profecias/une">🔗 Juego: une las parejas</a>
        ${esNino() ? "" : '<a class="btn" href="#/profecias/ref">📍 Juego: ¿dónde está escrito?</a>'}</p>
      <section class="profes">${PROFECIAS.map((p, i) => `<details class="profe">
        <summary><span class="ico">${p[0]}</span><span><strong>${i + 1}. ${p[1]}</strong><small>${p[3]}</small></span></summary>
        <p><b>📜 Profecía:</b> ${p[2]}</p>
        <p class="cumple"><b>✨ Cumplimiento:</b> ${p[4]} <small>(${p[5]})</small></p></details>`).join("")}</section>
      <p class="sub">También hay un juego de cartas de las profecías para imprimir en la sección <a href="#/mesa">Familia</a>.</p>
      ${firma()}`;
    main.querySelectorAll(".profe").forEach((d, i) => d.addEventListener("toggle", () => {
      if (d.open && !guardado.get("profe_" + i, false)) { guardado.set("profe_" + i, true); ganar(1); }
    }));
  }

  function unir() {
    const n = esNino() ? 3 : 5;
    const izq = mezclar(PROFECIAS.map((_, i) => i)).slice(0, n), der = mezclar(izq);
    const hechas = new Set(); let sel = -1;
    function pinta(msg) {
      const fin = hechas.size === n;
      main.innerHTML = `<a class="volver" href="#/profecias">← Profecías</a><h1>🔗 Une las parejas</h1>
        <p class="sub">Toca una profecía (azul) y luego su cumplimiento (dorado).</p>
        <section class="une">
          <section>${izq.map(i => `<button class="par izq ${hechas.has(i) ? "hecha" : ""} ${sel === i ? "elegida" : ""}" data-i="${i}">${PROFECIAS[i][0]} ${PROFECIAS[i][2]}<small>${PROFECIAS[i][3]}</small></button>`).join("")}</section>
          <section>${der.map(i => `<button class="par der ${hechas.has(i) ? "hecha" : ""}" data-i="${i}">${PROFECIAS[i][4]}<small>${PROFECIAS[i][5]}</small></button>`).join("")}</section>
        </section>
        <p class="aviso" aria-live="polite">${fin ? `🎉 ¡Todas unidas! +${n} ⭐` : (msg || "")}</p>
        ${fin ? '<p class="fila"><button class="btn oro" id="otra">Otras profecías</button></p>' : ""}`;
      if (fin) return $("#otra").addEventListener("click", unir);
      main.querySelectorAll(".par.izq").forEach(b => b.addEventListener("click", () => { if (!hechas.has(+b.dataset.i)) { sel = +b.dataset.i; pinta(); } }));
      main.querySelectorAll(".par.der").forEach(b => b.addEventListener("click", () => {
        const i = +b.dataset.i;
        if (hechas.has(i)) return;
        if (sel < 0) return pinta("Primero toca una profecía azul.");
        if (sel === i) { hechas.add(i); sel = -1; if (hechas.size === n) ganar(n); return pinta("✅ ¡Así se cumplió!"); }
        pinta("Esa no es su pareja. Lee de nuevo e intenta otra vez.");
      }));
    }
    pinta();
  }

  function refs() {
    const qs = mezclar(PROFECIAS.map((_, i) => i)).slice(0, 8);
    let k = 0, puntos = 0;
    function pinta() {
      if (k >= qs.length) {
        ganar(puntos);
        main.innerHTML = `<a class="volver" href="#/profecias">← Profecías</a><h1>📍 ¿Dónde está escrito?</h1><section class="final">
          <p class="grande">${puntos >= 6 ? "🏆" : "📖"}</p><h2>${puntos} de ${qs.length}</h2><p>Ganaste ${puntos} ⭐</p>
          <p class="fila" style="justify-content:center"><button class="btn" id="otra">Jugar otra vez</button></p></section>`;
        return $("#otra").addEventListener("click", refs);
      }
      const p = PROFECIAS[qs[k]];
      const otras = mezclar(PROFECIAS.filter(x => x[3] !== p[3]).map(x => x[3])).slice(0, 2);
      const ops = mezclar([p[3], ...otras]);
      main.innerHTML = `<a class="volver" href="#/profecias">← Profecías</a><h1>📍 ¿Dónde está escrito?</h1>
        <p class="progreso"><i style="width:${(k / qs.length) * 100}%"></i></p>
        <p class="sub">Profecía ${k + 1} de ${qs.length}</p><h2 id="profq">${p[0]} ${p[2]}</h2>
        <section class="opciones">${ops.map(o => `<button class="opcion">${o}</button>`).join("")}</section>
        <p class="aviso" id="aviso" aria-live="polite"></p>`;
      let hecha = false;
      main.querySelectorAll(".opcion").forEach(b => b.addEventListener("click", () => {
        if (hecha) return; hecha = true;
        const bien = b.textContent === p[3];
        if (bien) puntos++;
        main.querySelectorAll(".opcion").forEach(x => { if (x.textContent === p[3]) x.classList.add("bien"); else if (x === b) x.classList.add("error"); });
        $("#aviso").textContent = (bien ? "¡Correcto! " : "") + "Se cumplió: " + p[4] + " (" + p[5] + ")";
        const marca = $("#profq");
        setTimeout(() => { if ($("#profq") === marca) { k++; pinta(); } }, 2600);
      }));
    }
    pinta();
  }

  /* ---------- Juegos de mesa ---------- */
  function mesa() {
    const x = plus();
    main.innerHTML = `<h1>Juegos de mesa en familia</h1>
      <p class="sub">Descarga, imprime y juega en casa. Ideal para la tarde de Shabat.</p>
      ${x ? `<section class="caja mashiaj"><h3>🕎 Esta semana: ${nombreP()}</h3>
        <p>El tablero de Los Guardianes del Pacto de esta parashá con muñequitos, monedas y cartas, el dibujo para colorear, el rompecabezas, la historia, la hoja de estudio, la semana día por día y las cartas de ¿Quién soy?</p>
        <p class="fila"><a class="btn oro" href="${pdfParasha()}" download>⬇ Descargar el PDF de ${nombreP()}</a></p></section>` : ""}
      <section class="rejilla ancha">${MESA.map(j => `
        <article class="tarjeta" style="--c:#43a047">
          <span class="ico">${j.emoji}</span><strong>${j.titulo}</strong><small>${j.edad}</small>
          <p style="margin:.5em 0 1em">${j.desc}</p>
          ${j.archivo ? `<a class="btn" href="${j.archivo}" download>⬇ Descargar PDF</a>` : `<span class="btn linea">Próximamente</span>`}
        </article>`).join("")}</section>
      <h2 style="margin-top:24px">🎨 Las parashot para imprimir</h2>
      <p class="sub">Cada PDF trae el tablero de Los Guardianes del Pacto con sus reglas, 6 muñequitos para recortar, monedas Shalom y 30 cartas; además el dibujo para colorear, los rompecabezas, la historia para niños, la hoja de estudio para jóvenes, el resumen aliyá por aliyá y las 21 cartas del concurso ¿Quién soy? con su versículo.</p>
      ${[["📗 Bereshit", 0, 12], ["📘 Shemot", 12, 23]].map(([t, a, b]) => `<h3>${t}</h3>
      <section class="lista-pdf">${PARASHOT.slice(a, b).map((y, k) => plus(a + k) ? `<a class="btn linea" href="${pdfParasha(a + k)}" download>${a + k + 1}. ${y[1]}</a>` : "").join("")}</section>`).join("")}
      <section class="caja pregunta"><h3>💡 Consejo</h3><p>Imprime en cartulina o pega las hojas sobre cartón para que duren más. Antes de jugar, hagan una tefilá corta y al terminar que cada uno diga algo que aprendió.</p></section>
      ${firma()}`;
  }

  /* ---------- Rutas ---------- */
  function cerrarModal() { const m = document.getElementById("modal"); if (m) { m.hidden = true; m.innerHTML = ""; } }
  function ruta() {
    clearInterval(reloj); quitarSensor(); cerrarModal();
    document.querySelectorAll("#capaConcurso, .capa-dado").forEach(c => c.remove()); document.body.classList.remove("sin-scroll");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    const [a, b, c] = location.hash.replace(/^#\/?/, "").split("/");
    general = c === "torah";
    document.querySelectorAll(".menu a").forEach(l => {
      const r = l.dataset.ruta;
      l.classList.toggle("activo", r === a || (r === "juegos" && a === "juego") || (r === "" && ["historias", "historia", "profecias"].includes(a)));
    });
    if (a === "historias") historias();
    else if (a === "historia") historia(b);
    else if (a === "juegos") juegos();
    else if (a === "juego") ({ trivia, memoria, sopa, ordena, quien, versiculo, libro, oculta, aventura, dia }[b] || juegos)();
    else if (a === "alefbet") alefbet();
    else if (a === "parasha") parasha(b);
    else if (a === "mesa") mesa();
    else if (a === "profecias") profecias(b);
    else inicio();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", ruta);
  pintarBarra(); ruta();
  parashaAutomatica();

  /* ---------- Modo sin internet ---------- */
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
