// Entrada de la tienda: al tocar, a la chica del logo le vuela el cabello, su flor suelta pétalos y aparece la frase.
(() => {
  const capa = document.getElementById("entrada");
  if (!capa) return;
  const mostrarTienda = () => {
    document.documentElement.classList.remove("con-entrada");
    const barra = document.querySelector("meta[name=theme-color]"); if (barra) barra.content = "#f1b4c7";      // color de las barras del navegador en el teléfono
  };
  const quitar = () => { capa.remove(); mostrarTienda(); };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return quitar();

  // logo con su flor a color, flores en las esquinas y el botón con forma de flor, igual que en la tienda
  const florLogo = document.querySelector(".flor-original"), dibujar = typeof dibujarFlor === "function";
  if (dibujar){
    capa.querySelectorAll(".esquina").forEach(e => { e.innerHTML = dibujarFlor(); setTimeout(() => e.classList.add("abierta"), 60); });
    florecer(capa.querySelector("em"), {tono: "Oscuro"});
  }
  const FRASE = 3.5, FIN = 6.2, PASO = 1 / 120;
  const lienzo = capa.querySelector("canvas"), g = lienzo.getContext("2d");
  let W, H, U, X, Y, petalos = [], reloj = 0, brotaron = false, brisa = 0, lento = false, semilla = 11;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const entre = (a, b) => a + azar() * (b - a);

  const cargar = src => new Promise((si, no) => { const im = new Image(); im.onload = () => si(im); im.onerror = no; im.src = src; });
  const dibujoFlor = () => {                             // la flor a color del logo de la barra, como imagen
    if (!florLogo) return null;
    const c = florLogo.cloneNode(true); c.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c.setAttribute("width", 1080); c.setAttribute("height", 1080);
    return cargar("data:image/svg+xml," + encodeURIComponent(new XMLSerializer().serializeToString(c))).catch(() => null);
  };
  const hoja = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };


  // Ruido procedural: valores al azar unidos con curvas suaves (x, y, tiempo). Mueve la neblina, y los pétalos.
  const TABLA = new Float32Array(512), ORDEN = new Uint8Array(512);
  for (let i = 0; i < 256; i++){ TABLA[i] = TABLA[i + 256] = azar(); ORDEN[i] = i; }
  for (let i = 255; i > 0; i--){ const j = Math.floor(azar() * (i + 1)), t = ORDEN[i]; ORDEN[i] = ORDEN[j]; ORDEN[j] = t; }
  ORDEN.copyWithin(256, 0, 256);
  function ruido(x, y, z){                              // de 0 a 1
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    let u = x - X, v = y - Y, w = z - Z;
    u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
    const cara = k => {
      const p = ORDEN[k & 255], a = ORDEN[p + (Y & 255)], b = ORDEN[p + (Y + 1 & 255)], i = X & 255, j = X + 1 & 255;
      const s = TABLA[a + i] + (TABLA[a + j] - TABLA[a + i]) * u, t = TABLA[b + i] + (TABLA[b + j] - TABLA[b + i]) * u;
      return s + (t - s) * v;
    };
    const c = cara(Z);
    return c + (cara(Z + 1) - c) * w;
  }

  // Estudio HDRI hecho por código: tres pantallas de luz alrededor de la escena, más fuertes que el blanco normal.
  // El mapa de normales dice qué parte del estudio refleja cada punto; el de rugosidad, si la refleja nítida o difusa.
  // dirección (x, y, z), color, intensidad y tamaño
  const ESTUDIO = [
    [-.5, -.62, .6,   1, .86, .88,  2.6, .05],            // pantalla principal, arriba a la izquierda
    [.86, -.1, .5,    1, .5, .66,   1.5, .09],            // luz rosa de costado
    [.1, .85, .5,     .8, .2, .42,  .9,  .16]             // rebote color vino desde abajo
  ].map(l => { const m = Math.hypot(l[0], l[1], l[2]); return [l[0] / m, l[1] / m, l[2] / m, ...l.slice(3)]; });
  const brillo = [0, 0, 0]; let detras = 0;               // "detras": luz que llega por la espalda y atraviesa la pieza
  function iluminar(dx, dy, rugoso, c = 1, s = 0){       // c y s: giro de la pieza; devuelve la luz difusa y deja el reflejo en "brillo"
    const l = 1 / Math.hypot(dx, dy, 1), nx = -(dx * c - dy * s) * l, ny = -(dx * s + dy * c) * l;
    const rx = 2 * l * nx, ry = 2 * l * ny, rz = 2 * l * l - 1, r2 = rugoso * rugoso;
    let difusa = 0; detras = 0; brillo[0] = brillo[1] = brillo[2] = 0;
    for (const [x, y, z, r, v, a, fuerza, ancho] of ESTUDIO){
      const cara = nx * x + ny * y + l * z;
      difusa += Math.max(0, cara) * fuerza * .3; detras += Math.max(0, .75 - cara) * fuerza * .3;
      const abre = ancho + r2 * .9, e = Math.exp((rx * x + ry * y + rz * z - 1) / abre) * fuerza * .05 / abre;
      brillo[0] += e * r; brillo[1] += e * v; brillo[2] += e * a;
    }
    return difusa;
  }
  const revelar = v => 255 * (1 - Math.exp(-v * 1.35));    // pasa la luz fuerte a colores de pantalla sin quemarla

  // las mismas luces, desenfocadas, como fondo
  let estudio;
  function crearEstudio(){
    const [c, x] = hoja(Math.ceil(W / 4), Math.ceil(H / 4)), w = c.width, h = c.height, m = Math.max(w, h);
    x.globalCompositeOperation = "lighter";
    const foco = (px, py, r, color, a) => {
      const f = x.createRadialGradient(px * w, py * h, 0, px * w, py * h, r * m);
      f.addColorStop(0, `rgba(${color},${a})`); f.addColorStop(.45, `rgba(${color},${a * .55})`); f.addColorStop(1, `rgba(${color},0)`);
      x.fillStyle = f; x.fillRect(0, 0, w, h);
    };
    foco(.08, .1, .34, "255,165,190", .3); foco(.98, .42, .26, "255,95,145", .2); foco(.45, 1.02, .3, "190,30,85", .22);
    for (let i = 0; i < 16; i++){                         // luces pequeñas fuera de foco
      const px = entre(0, 1) * w, py = entre(0, 1) * h, r = entre(.012, .04) * m, a = entre(.05, .16), f = x.createRadialGradient(px, py, 0, px, py, r);
      f.addColorStop(0, `rgba(255,170,190,${a})`); f.addColorStop(.78, `rgba(255,150,180,${a * 1.2})`); f.addColorStop(1, "rgba(255,150,180,0)");
      x.fillStyle = f; x.fillRect(0, 0, w, h);
    }
    x.globalCompositeOperation = "source-over";           // bordes en penumbra
    const v = x.createRadialGradient(w / 2, h * .55, m * .2, w / 2, h * .55, m * .68);
    v.addColorStop(0, "rgba(112,32,66,0)"); v.addColorStop(1, "rgba(112,32,66,.42)"); x.fillStyle = v; x.fillRect(0, 0, w, h);
    estudio = c;
  }

  // oclusión ambiental: un punto más hundido que sus vecinos recibe menos luz
  function hundido(alto, w, h, x, y, r, fuerza){
    const a = Math.max(0, x - r), b = Math.min(w - 1, x + r), c = Math.max(0, y - r) * w, d = Math.min(h - 1, y + r) * w, m = y * w;
    const vecinos = (alto[m + a] + alto[m + b] + alto[c + x] + alto[d + x] + alto[c + a] + alto[c + b] + alto[d + a] + alto[d + b]) / 8;
    return Math.min(1, Math.max(0, (vecinos - alto[m + x]) * fuerza));
  }

  // gradación de color, solo en la escena: los mismos rosados del fondo de la tienda.
  const TONO = [[112, 32, 66], [205, 104, 141], [255, 224, 230]], tono = [0, 0, 0];
  function gradar(v){
    v = v * v * (3 - 2 * v);                             // curva de contraste
    const i = v < .5 ? 0 : 1, f = v * 2 - i;
    for (let j = 0; j < 3; j++) tono[j] = TONO[i][j] + (TONO[i + 1][j] - TONO[i][j]) * f;
  }

  // neblina de seda: se calcula muy pequeña y se estira, para que no pese en el teléfono
  let niebla, nx, puntos, relieve, turno = 0;
  function crearNiebla(){
    const e = 96 / Math.max(W, H);
    [niebla, nx] = hoja(Math.max(24, Math.round(W * e)), Math.max(24, Math.round(H * e)));
    puntos = nx.createImageData(niebla.width, niebla.height); relieve = new Float32Array(niebla.width * niebla.height);
    [rayos, rx2] = hoja(niebla.width, niebla.height); haces = rx2.createImageData(rayos.width, rayos.height); turno = 0;
  }
  function cubrir(c){                                     // se pasa dos casillas de cada orilla, para que nunca se note dónde termina
    const x = 2 * W / (c.width - 4), y = 2 * H / (c.height - 4);
    g.drawImage(c, -x, -y, W + 2 * x, H + 2 * y);
  }
  function pintarNiebla(t){
    if (turno++ % (lento ? 4 : 2) === 0){
      const {width: w, height: h, data: d} = puntos;
      for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++){
        const a = x * .034, b = y * .034;
        const q = ruido(a, b, t * .22), r = ruido(a + 7.3, b + 2.1, t * .22 + 9);          // el ruido se tuerce a sí mismo
        const px = a + q * 3.2, py = b * 1.5 + r * 3.2 - t * .16;
        relieve[k] = ruido(px, py, t * .15) * .68 + ruido(px * 2.3, py * 2.3, t * .25 + 4) * .32;
      }
      for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++){
        const dx = (relieve[x < w - 1 ? k + 1 : k] - relieve[x ? k - 1 : k]) * 9, dy = (relieve[y < h - 1 ? k + w : k] - relieve[y ? k - w : k]) * 9;
        const dif = iluminar(dx, dy, .36 + ruido(x * .06, y * .06, 60 + t * .1) * .4);
        const claro = Math.min(.42, brillo[0] * brillo[0] * .22), sombra = Math.min(.8, .05 + Math.max(0, .86 - dif) * 1.9 + hundido(relieve, w, h, x, y, 5, 5) * .5);
        const total = claro + sombra * (1 - claro), m = total ? claro / total : 0, o = k * 4;
        gradar(m);                                         // de vino profundo a rosa cálido
        d[o] = tono[0]; d[o + 1] = tono[1]; d[o + 2] = tono[2]; d[o + 3] = total * 255;
      }
      nx.putImageData(puntos, 0, 0);
      calcularRayos(t);
    }
    g.imageSmoothingQuality = "high"; cubrir(niebla);
  }

  // luz volumétrica: rayos que salen de la pantalla de arriba a la izquierda y se ven al cruzar la neblina
  let rayos, rx2, haces;
  function haz(x, y, t){                                 // x, y en pantallas; intensidad del rayo en ese punto
    const dx = x + .25, dy = (y + .12) * H / W, ang = Math.atan2(dy, dx), n = ruido(ang * 8.5, t * .16, 80) * .7 + ruido(ang * 21, t * .22, 95) * .3;
    return Math.max(0, n - .43) * 2.6 * Math.exp(-Math.hypot(dx, dy) * W / Math.max(W, H) * 1.25);
  }
  function calcularRayos(t){
    const {width: w, height: h, data: d} = haces;
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++){
      const o = k * 4; d[o] = 255; d[o + 1] = 196; d[o + 2] = 190; d[o + 3] = Math.min(150, haz(x / w, y / h, t) * (.45 + relieve[k]) * 255);
    }
    rx2.putImageData(haces, 0, 0);
  }
  function pintarRayos(a){ g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = a; cubrir(rayos); g.restore(); }

  // partículas: polvo dorado y rosado que lleva el viento y brilla dentro de los rayos
  const CHISPAS = ["255,214,140", "255,190,205"].map(color => {
    const [c, x] = hoja(32, 32), f = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    f.addColorStop(0, "rgba(255,250,240,1)"); f.addColorStop(.18, `rgba(${color},.85)`); f.addColorStop(.5, `rgba(${color},.18)`); f.addColorStop(1, `rgba(${color},0)`);
    x.fillStyle = f; x.fillRect(0, 0, 32, 32);
    return c;
  });
  let polvo = [];
  function crearPolvo(){
    polvo = Array.from({length: Math.min(130, Math.round(W * H / 4200))}, (_, i) => ({x: entre(0, W), y: entre(0, H), z: entre(.35, 1) ** 2, i, c: CHISPAS[azar() < .65 ? 0 : 1]}));
  }
  function moverPolvo(dt){
    for (const p of polvo){
      const vx = ruido(p.x / U * .8, p.y / U * .8, brisa * .5) - .5, vy = ruido(p.x / U * .8 + 31, p.y / U * .8, brisa * .5) - .5;
      p.x += (vx * 1.1 + .05) * U * p.z * dt; p.y += (vy * .9 - .05) * U * p.z * dt;
      if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20;
      if (p.y < -20) p.y = H + 20; else if (p.y > H + 20) p.y = -20;
    }
  }
  function pintarPolvo(){
    g.save(); g.globalCompositeOperation = "lighter";
    for (const p of polvo){
      const r = 3 + p.z * 7;
      g.globalAlpha = Math.min(1, (.12 + haz(p.x / W, p.y / H, brisa) * 1.6) * ruido(p.i * 3.1, brisa * 1.6, 120) ** 2 * 2.4);
      g.drawImage(p.c, p.x - r, p.y - r, r * 2, r * 2);
    }
    g.restore();
  }

  // La chica del logo. Su cara, su cuello y la flor quedan quietos; el cabello se peina punto por punto con el viento,
  // más cuanto más cerca de las puntas. Medidas en los 1080 puntos del logo original.
  const ZONA = {x: 70, y: 20, w: 865, h: 1025}, TINTA = [94, 37, 64];
  const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const tramo = (pares, v) => { for (let i = 1; i < pares.length; i++) if (v <= pares[i][0]){ const [a, p] = pares[i - 1], [b, q] = pares[i]; return p + (q - p) * Math.max(0, (v - a) / (b - a)); } return pares[pares.length - 1][1]; };
  // hasta dónde llegan los mechones sueltos: la línea que baja de la oreja al hombro es el cuello y no se mueve
  const BORDE_IZQ = [[300, 364], [370, 382], [480, 384], [550, 372], [620, 344], [680, 304], [720, 268]];
  const BORDE_DER = [[230, 694], [420, 697], [500, 712], [560, 731], [760, 731]];
  const soltura = (x, y) => x < 560
    ? suave(300, 720, y) * (1 - suave(0, y < 590 ? 24 : 14, x - tramo(BORDE_IZQ, y))) * (y < 760 ? 1 : 0)
    : suave(230, 690, y) * suave(0, 24, x - tramo(BORDE_DER, y)) * (y < 760 ? 1 : 0);
  let chica;
  function crearChica(logo, flor){
    const marco = capa.querySelector("p b"), e = marco.clientWidth / 685 * Math.min(devicePixelRatio || 1, 2), w = Math.round(ZONA.w * e), h = Math.round(ZONA.h * e);
    const [lona, x] = hoja(w, h), [, t] = hoja(w, h);
    t.fillStyle = "#fff"; t.fillRect(0, 0, w, h); t.drawImage(logo, -ZONA.x * e, -ZONA.y * e, 1080 * e, 1080 * e);
    const d = t.getImageData(0, 0, w, h).data, trazo = new Uint8ClampedArray(w * h), fijo = x.createImageData(w, h), letras = x.createImageData(w, h), puntos = [], pesos = [];
    for (let k = 0; k < w * h; k++){
      trazo[k] = 484 - 2 * d[k * 4];
      const px = k % w / e + ZONA.x, py = Math.floor(k / w) / e + ZONA.y, s = soltura(px, py);
      if (s > .004){ puntos.push(k); pesos.push(s); continue; }
      const quieto = px < 560 ? py > 330 : py > 260 && px < 760;                  // cara, cuello y hombro: el cabello no puede copiar sus trazos
      const destino = py > 805 ? letras : fijo; TINTA.forEach((c, j) => destino.data[k * 4 + j] = c); destino.data[k * 4 + 3] = py > 1052 ? 0 : trazo[k]; if (quieto) trazo[k] = 0;
    }
    const capas = [fijo, letras].map(f => { const [c, q] = hoja(w, h); q.putImageData(f, 0, 0); return c; });
    const [base, bx] = hoja(w, h); if (flor) bx.drawImage(flor, -ZONA.x * e, -ZONA.y * e, 1080 * e, 1080 * e); bx.drawImage(capas[0], 0, 0);
    // piel: un velo claro en el rostro, el cuello y el hombro, con sombra bajo la mandíbula, para que se vea su volumen
    const [piel, px] = hoja(w, h); px.scale(e, e); px.translate(-ZONA.x, -ZONA.y);
    const cuerpo = new Path2D("M545 98C590 105 622 140 632 188C640 218 664 236 681 246C688 262 672 278 674 292C686 304 684 318 682 330C692 342 684 352 688 366C696 384 696 404 680 409C662 416 640 416 626 422C604 450 594 500 596 552C598 580 612 590 640 592C690 594 722 620 725 660C726 700 720 730 711 755L700 830L330 830L292 720C330 672 400 610 430 545C452 498 462 440 448 398C444 386 438 384 430 382C446 380 458 366 466 366C440 340 420 330 400 300L400 210L500 170C520 150 530 120 545 98Z");
    let f = px.createLinearGradient(0, 380, 0, 800); f.addColorStop(0, "rgba(255,228,234,.62)"); f.addColorStop(.55, "rgba(255,220,229,.46)"); f.addColorStop(1, "rgba(255,214,225,0)");
    px.fillStyle = f; px.fill(cuerpo); px.save(); px.clip(cuerpo);
    f = px.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, "rgba(150,52,92,.42)"); f.addColorStop(1, "rgba(150,52,92,0)");
    for (const [sx, sy, rx, ry, giro] of [[560, 446, 150, 62, .16], [452, 520, 46, 170, .28], [604, 560, 34, 120, 0]]){ px.save(); px.translate(sx, sy); px.rotate(giro); px.scale(rx, ry); px.fillStyle = f; px.beginPath(); px.arc(0, 0, 1, 0, 7); px.fill(); px.restore(); }
    f = px.createRadialGradient(590, 300, 0, 590, 300, 90); f.addColorStop(0, "rgba(240,120,150,.3)"); f.addColorStop(1, "rgba(240,120,150,0)");
    px.fillStyle = f; px.beginPath(); px.rect(400, 200, 300, 210); px.fill(); px.restore();
    px.globalCompositeOperation = "destination-out"; f = px.createLinearGradient(0, 640, 0, 800); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(1, "#000"); px.fillStyle = f; px.fillRect(0, 640, 1080, 440);
    const [melena, mx] = hoja(w, h), pelo = mx.createImageData(w, h);
    for (const k of puntos) TINTA.forEach((c, j) => pelo.data[k * 4 + j] = c);
    marco.append(lona);
    chica = {marco, x, w, h, e, trazo, base, piel, letras: capas[1], melena, mx, pelo, puntos: Int32Array.from(puntos), pesos: Float32Array.from(pesos), ondas: new Float32Array(h * 4)};
  }
  function peinar(t, fuerza, golpe, letras){
    const {x, w, h, e, trazo, base, melena, mx, pelo, puntos, pesos, ondas} = chica, d = pelo.data, brisaLenta = (ruido(t * .7, 3, 200) - .5) * 34;
    for (let y = 0; y < h; y++) for (let lado = 0; lado < 2; lado++){           // la ondulación baja de la raíz a las puntas
      const v = y / e, f = lado * 1.7, vuela = lado ? 26 * fuerza + golpe * golpe / 70 : -16 * fuerza - golpe * golpe / 90;      // se abre hacia afuera, sin cruzar la cara ni el cuello
      ondas[y * 4 + lado * 2] = ((Math.sin(v * .0112 - t * 3 + f) * 36 + Math.sin(v * .023 - t * 4.4 + f * 2) * 12 + brisaLenta) * fuerza + vuela) * e;
      ondas[y * 4 + lado * 2 + 1] = (Math.cos(v * .0112 - t * 3 + f) * 14 * fuerza - Math.abs(golpe) * .4) * e;
    }
    const medio = (560 - ZONA.x) * e;
    for (let i = 0; i < puntos.length; i++){
      const k = puntos[i], s = pesos[i], py = k / w | 0, px = k - py * w, o = py * 4 + (px > medio ? 2 : 0);
      const sx = px - ondas[o] * s, sy = py - ondas[o + 1] * s, x0 = Math.floor(sx), y0 = Math.floor(sy);
      if (x0 < 0 || y0 < 0 || x0 > w - 2 || y0 > h - 2){ d[k * 4 + 3] = 0; continue; }
      const u = sx - x0, v = sy - y0, q = y0 * w + x0;
      d[k * 4 + 3] = (trazo[q] * (1 - u) + trazo[q + 1] * u) * (1 - v) + (trazo[q + w] * (1 - u) + trazo[q + w + 1] * u) * v;
    }
    mx.putImageData(pelo, 0, 0);
    x.clearRect(0, 0, w, h); x.globalAlpha = Math.min(1, fuerza * 2); x.drawImage(chica.piel, 0, 0); x.globalAlpha = 1; x.drawImage(base, 0, 0); x.drawImage(melena, 0, 0);
    if (letras > 0){ x.globalAlpha = letras; x.drawImage(chica.letras, 0, 0); }
  }

  const SALE = 1.15;                                     // la ráfaga de viento llega con el acorde del arpa
  function moverChica(){
    const s = Math.max(0, reloj - SALE), empieza = suave(0, 1, reloj);
    chica.marco.style.transform = `scale(${1 + .05 * suave(.2, 1.6, reloj) * (1 - suave(2.8, 3.9, reloj))})`;
    if (lento && turno % 2) return;
    peinar(reloj, empieza * (.62 + .9 * suave(0, .5, s) * Math.exp(-s * .6)), 105 * Math.exp(-s * 1.1) * Math.sin(s * 3.2),
      reloj < 2 ? 1 - suave(0, .5, reloj) : suave(FRASE, FRASE + .7, reloj));
  }

  // pétalos dibujados una sola vez, con luz, nervios y borde claro
  const TONOS = [["#ffa3bd", "#ec6d95", "#a02c56"], ["#ffb6ca", "#f187a7", "#b84f74"], ["#cf4f7c", "#92264f", "#4f1c34"], ["#ffc6d6", "#f69db8", "#c4517a"]];
  const DIBUJOS = TONOS.map(([luz, medio, fondo], i) => {
    const [c, x] = hoja(120, 150);
    x.translate(60, 140);
    x.beginPath(); x.moveTo(0, 0);
    x.bezierCurveTo(-34, -26, -58, -78, -34, -118); x.bezierCurveTo(-24, -134, -8, -130, i % 2 ? 4 : 0, i % 2 ? -120 : -132);
    x.bezierCurveTo(14, -134, 34, -132, 42, -108); x.bezierCurveTo(56, -68, 30, -24, 0, 0); x.closePath();
    const f = x.createRadialGradient(-8, -96, 6, 0, -50, 100);
    f.addColorStop(0, luz); f.addColorStop(.5, medio); f.addColorStop(1, fondo);
    x.fillStyle = f; x.fill(); x.clip();
    x.strokeStyle = fondo; x.lineWidth = 1.2; x.globalAlpha = .28;
    for (let k = -3; k <= 3; k++){ x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(k * 13, -58, k * 15, -122); x.stroke(); }
    x.globalAlpha = .5; x.fillStyle = luz; x.beginPath(); x.ellipse(-18, -88, 9, 30, .25, 0, 7); x.fill();
    return c;
  });

  // cada pétalo se ilumina de antemano en 16 giros, así al moverse solo hay que elegir el dibujo
  const GIROS = 16, [HOJA, hx] = hoja(72 * GIROS, 90 * DIBUJOS.length);      // todos en una sola hoja: así el teléfono los pinta de un tirón
  DIBUJOS.forEach((dibujo, i) => {
    const w = 72, h = 90, [, x] = hoja(w, h); x.drawImage(dibujo, 0, 0, w, h);
    const color = x.getImageData(0, 0, w, h).data, alto = new Float32Array(w * h), rugoso = new Float32Array(w * h), fino = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let q = 0; q < w; q++){
      const u = (q - 36) / 30, v = (84 - y) / 80, nervio = Math.cos(u / (.35 + v * .65) * 15);
      alto[y * w + q] = u * u * 9 + (v - .55) ** 2 * 11 + nervio * .32 + ruido(u * 2.6 + i * 9, v * 3, 3) * 7;
      rugoso[y * w + q] = Math.min(.85, .3 + ruido(u * 3 + i * 5, v * 4, 40) * .4 + nervio * .05);
      fino[y * w + q] = Math.min(1, Math.max(0, .12 + u * u * .75 + v * v * .4 - nervio * .12));      // borde y punta finos, base y nervios gruesos
    }
    for (let k = 0; k < GIROS; k++){
      const foto = hx.createImageData(w, h), d = foto.data, a = k / GIROS * 2 * Math.PI, co = Math.cos(a), si = Math.sin(a);
      for (let y = 1; y < h - 1; y++) for (let q = 1; q < w - 1; q++){
        const p = y * w + q, o = p * 4; if (!color[o + 3]) continue;
        const dif = iluminar((alto[p + 1] - alto[p - 1]) * .8, (alto[p + w] - alto[p - w]) * .8, rugoso[p], co, si);
        const luz = (.3 + dif * .85) * (1 - .6 * hundido(alto, w, h, q, y, 9, .55));
        const pasa = detras * fino[p];                       // dispersión subsuperficial: la luz sale por lo fino, teñida de rosa cálido
        d[o] = revelar(color[o] / 255 * luz * 1.18 + pasa * .6 + brillo[0] * .3);
        d[o + 1] = revelar(color[o + 1] / 255 * luz * .84 + pasa * .16 + brillo[1] * .13);
        d[o + 2] = revelar(color[o + 2] / 255 * luz * .95 + pasa * .28 + brillo[2] * .17);
        d[o + 3] = color[o + 3];
      }
      hx.putImageData(foto, k * w, i * h);
    }
  });

  function petalo(x, y, vx, vy, r){
    petalos.push({x, y, vx, vy, r, c: Math.floor(azar() * DIBUJOS.length), a: entre(0, 6.28), va: entre(-1.6, 1.6),
      f: entre(0, 6.28), vf: entre(1.8, 4.2), s: entre(0, 6.28), cae: entre(.05, .12), nace: reloj || -1, frente: azar() < .45});
  }

  function medirPantalla(){                              // el lienzo ocupa toda la capa, también detrás de las barras del navegador
    const d = Math.min(devicePixelRatio || 1, lento ? 1.25 : 2);
    W = capa.clientWidth; H = capa.clientHeight;
    lienzo.width = W * d; lienzo.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    U = Math.min(W * .335, H * .25);
    crearNiebla(); crearEstudio(); crearPolvo();
  }
  addEventListener("resize", () => { if (chica && capa.isConnected && (capa.clientWidth !== W || capa.clientHeight !== H)) medirPantalla(); });
  function preparar(logo, flor){
    medirPantalla(); crearChica(logo, flor); peinar(0, 0, 0, 1);
    const m = chica.marco.getBoundingClientRect(), c = capa.getBoundingClientRect();
    X = m.left - c.left + m.width * .336; Y = m.top - c.top + m.height * .183;                              // la flor de su cabello, de donde salen los pétalos
    chica.marco.style.transformOrigin = "50% 40%";
    for (let i = 0; i < 9; i++) petalo(entre(0, W), entre(-.1, .55) * H, 0, 0, U * entre(.07, .13));
  }

  function avanzar(dt){
    if (espera) return caerPetalos(dt);
    reloj += dt;
    if (!brotaron && reloj > SALE + .05){                 // con la ráfaga, su flor suelta pétalos
      brotaron = true;
      for (let i = 0; i < 64; i++){ const t = entre(0, 6.28), f = U * entre(1.5, 10); petalo(X + Math.cos(t) * U * .16, Y + Math.sin(t) * U * .16, Math.cos(t) * f, Math.sin(t) * f - U * 1.5, U * entre(.06, .15)); }
    }
    caerPetalos(dt);
  }
  function caerPetalos(dt){
    brisa += dt; moverPolvo(dt);
    for (const p of petalos){
      if (espera && p.y > H * 1.08) p.y = -H * .08;
      const freno = Math.exp(-2.6 * dt);
      p.vx *= freno; p.vy = p.vy * freno + p.cae * H * 2.2 * dt; p.s += dt * 2.1;
      const vx = ruido(p.x / U * .8, p.y / U * .8, brisa * .5) - .5, vy = ruido(p.x / U * .8 + 31, p.y / U * .8, brisa * .5) - .5;   // viento
      p.x += (p.vx + vx * U * 2.4 + Math.sin(p.s) * U * .12) * dt; p.y += (p.vy + vy * U * 1.3) * dt;
      p.a += (p.va + vx * 4) * dt; p.f += p.vf * dt;
    }
  }

  // desenfoque de movimiento: varias copias a lo largo del recorrido, promediadas; si va despacio queda una sola, nítida
  function estela(vx, vy, alfa, tope, dibujar){
    const dx = vx * .035, dy = vy * .035, n = Math.max(1, Math.min(lento ? 3 : tope, Math.ceil(Math.hypot(dx, dy) / 5)));
    for (let k = 0; k < n; k++){
      const f = n > 1 ? k / (n - 1) - .5 : 0;
      g.save(); g.globalAlpha = alfa / (k + 1); dibujar(dx * f, dy * f); g.restore();
    }
  }

  function pintarPetalos(frente){
    for (const p of petalos) if (p.frente === frente){
      const giro = Math.cos(p.f), ancho = p.r * (Math.abs(giro) * .8 + .2) * 1.6, alto = p.r * 2;
      const k = Math.round((p.a + Math.sin(p.f) * .5) / (2 * Math.PI) * GIROS);
      estela(p.vx, p.vy, Math.min(1, (reloj - p.nace) * 7), 4, (dx, dy) => {
        g.translate(p.x + dx, p.y + dy); g.rotate(p.a); g.transform(1, 0, Math.sin(p.f) * .35, 1, 0, 0);
        g.drawImage(HOJA, (k % GIROS + GIROS) % GIROS * 72, p.c * 90, 72, 90, -ancho / 2, -alto / 2, ancho, alto);
      });
    }
  }

  function pintar(){
    g.clearRect(0, 0, W, H);
    const lado = Math.sin(brisa * .35) * W * .03;            // el estudio se desplaza apenas, da profundidad
    g.drawImage(estudio, lado - W * .05, -H * .03, W * 1.1, H * 1.06);
    pintarNiebla(brisa);
    pintarRayos(.8);
    pintarPetalos(false);
    if (!espera) moverChica();
    pintarRayos(.3);
    pintarPetalos(true);
    pintarPolvo();
  }

  let medidos = 0, suma = 0;
  function medir(ms){                                    // si el teléfono no da abasto, baja un poco la calidad una sola vez
    if (lento || ++medidos < 8) return;
    suma += ms;
    if (medidos < 32) return;
    if (suma / 25 > 24){ lento = true; const d = Math.min(devicePixelRatio || 1, 1.25); lienzo.width = W * d; lienzo.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); }
    medidos = 7; suma = 0;
  }
  let ultimo, resto = 0, fuera = false, espera = true;
  function terminar(){
    if (fuera) return;
    fuera = true;
    capa.classList.add("fuera");
    callar();
    mostrarTienda();
    setTimeout(quitar, 700);
  }
  function cuadro(ahora){
    if (!capa.isConnected) return;
    if (ultimo) medir(ahora - ultimo);
    resto += Math.min(.04, (ahora - (ultimo ?? ahora)) / 1000);
    ultimo = ahora;
    while (resto >= PASO){ avanzar(PASO); resto -= PASO; }
    pintar();
    if (reloj > FRASE) capa.classList.add("frase");
    if (reloj > FIN) terminar();
    requestAnimationFrame(cuadro);
  }


  // La entrada siempre lleva sonido. Los navegadores no dejan sonar nada hasta que la persona toca la pantalla,
  // así que se abre con una portada ("Toca para entrar") y ese toque arranca la música. Si el navegador ya lo permite, empieza sola.
  let audio, volumen;
  const Audio = window.AudioContext || window.webkitAudioContext;
  function empezar(){
    if (!espera || !chica) return;
    espera = false;
    capa.classList.remove("espera"); capa.classList.add("medio");
    if (!audio) return;
    audio.resume();
    volumen = sonidoEntrada(audio);
  }
  function callar(){ if (volumen) volumen.gain.setTargetAtTime(0, audio.currentTime, .3); }
  const tocar = () => espera ? empezar() : terminar();

  capa.addEventListener("click", tocar);
  addEventListener("keydown", () => { if (capa.isConnected) tocar(); });
  const limite = new Promise((_, no) => setTimeout(no, 4000));     // con internet muy lento no se hace esperar
  Promise.race([Promise.all([cargar("logo.jpg"), dibujoFlor()]), limite]).then(([logo, flor]) => {
    preparar(logo, flor);
    capa.classList.add("lista", "espera");
    if (Audio){ audio = new Audio(); setTimeout(() => { if (audio.state === "running") empezar(); }, 300); }
    requestAnimationFrame(cuadro);
  }).catch(terminar);
})();

// Sonido de arpa creado en el navegador: sin archivos ni música de terceros.
// Cada nota imita una cuerda pulsada (algoritmo de Karplus-Strong).
function sonidoEntrada(ctx, t0 = ctx.currentTime + .05, salida = ctx.destination){
  const sr = ctx.sampleRate, final = ctx.createGain(), limite = ctx.createDynamicsCompressor(), eco = ctx.createConvolver(), nivelEco = ctx.createGain();
  final.gain.value = .66; limite.threshold.value = -8; limite.ratio.value = 5;
  final.connect(limite).connect(salida); nivelEco.gain.value = .4; eco.connect(nivelEco).connect(final);
  const largo = Math.floor(sr * 3.2), sala = ctx.createBuffer(2, largo, sr);
  for (let c = 0; c < 2; c++){
    const d = sala.getChannelData(c); let suave = 0;
    for (let i = 0; i < largo; i++){ suave += ((Math.random() * 2 - 1) - suave) * .3; d[i] = suave * (1 - i / largo) ** 3; }
  }
  eco.buffer = sala;

  const cuerdas = {};
  function cuerda(n){
    if (cuerdas[n]) return cuerdas[n];
    const f = 440 * 2 ** ((n - 69) / 12), dura = Math.max(1.6, 4.6 - (n - 40) * .055), b = .35, P = sr / f - b, N = Math.ceil(P) + 2;
    const total = Math.floor(sr * dura), buf = ctx.createBuffer(1, total, sr), y = buf.getChannelData(0), gana = .001 ** (1 / (f * dura));
    // el dedo tira de la cuerda a un tercio de su largo y la suelta
    let media = 0;
    for (let i = 0; i < N; i++){ const u = i / N; y[i] = (u < .34 ? u / .34 : (1 - u) / .66) * 2 - 1 + (Math.random() - .5) * .22; media += y[i] / N; }
    for (let i = 0; i < N; i++) y[i] -= media;
    const entero = Math.floor(P), resto = P - entero;
    const lee = k => k < 0 ? 0 : y[k];
    for (let i = N; i < total; i++){
      const x0 = lee(i - entero) * (1 - resto) + lee(i - entero - 1) * resto, x1 = lee(i - entero - 1) * (1 - resto) + lee(i - entero - 2) * resto;
      y[i] = gana * ((1 - b) * x0 + b * x1);
    }
    const sube = Math.floor(sr * .0025), baja = Math.floor(sr * .25);
    for (let i = 0; i < sube; i++) y[i] *= i / sube;
    for (let i = 0; i < baja; i++) y[total - 1 - i] *= i / baja;
    return cuerdas[n] = buf;
  }
  function arpa(n, t, v = .3){
    const s = ctx.createBufferSource(), g = ctx.createGain(), tono = ctx.createBiquadFilter();
    s.buffer = cuerda(n); g.gain.value = v; tono.type = "lowpass"; tono.frequency.value = 2200 + v * 9000;
    s.connect(tono).connect(g);
    if (ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, (n - 68) / 34)); g.connect(p); p.connect(final); p.connect(eco); }
    else { g.connect(final); g.connect(eco); }
    s.start(t0 + t);
  }
  const melodia = pares => pares.forEach(([n, t, v]) => arpa(n, t, v));

  // tiempos: 0 el cabello empieza a moverse · 1.15 ráfaga y pétalos · 3.7 aparece el nombre
  // una melodía tranquila en do mayor, como canción de cuna
  melodia([[48, 0, .3], [60, .2, .2], [64, .4, .2], [76, .4, .3], [67, .6, .18], [79, .82, .3],
      [53, 1.25, .3], [65, 1.42, .2], [69, 1.6, .2], [84, 1.25, .32], [72, 1.78, .18], [81, 1.95, .28],
      [55, 2.45, .3], [67, 2.62, .2], [79, 2.45, .3], [71, 2.8, .2], [77, 2.98, .26], [74, 3.3, .26],
      [36, 3.7, .26], [48, 3.74, .3], [55, 3.86, .24], [64, 3.98, .24], [67, 4.1, .24], [72, 4.22, .26], [76, 4.34, .3], [84, 4.9, .2]]);
  return final;             // para poder bajar el volumen al saltar la entrada
}
