// Entrada de la tienda: los frascos llegan flotando, se rozan y sueltan pétalos.
(() => {
  const capa = document.getElementById("entrada");
  if (!capa) return;
  const quitar = () => { capa.remove(); document.documentElement.classList.remove("con-entrada"); };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return quitar();

  // nombre, alto, lugar final (x, y), de dónde llega (x, y), giro inicial y segundo de salida; medidas en frascos
  const PIEZAS = [
    ["gotas-de-brillo",      .98, -1.14, -.38, -3.2, -1.6, -.7, .30],
    ["gotero-capilar",       1.1,  1.14, -.42,  3.2, -1.6,  .7, .34],
    ["aceite-crecimiento",   1.32, -.6,  -.54, -2.4, -3,    .6, .20],
    ["leave-in-capilar",     1.28,  .6,  -.52,  2.4, -3,   -.6, .24],
    ["shampoo-capilar",      1.5,   0,   -.62,  0,   -4,    .35, .12],
    ["mascarilla-chocolate", 1,     0,    .62,  0,    3.4, -.3, 0],
    ["prepoo-capilar",       1,    -.89,  .66, -3.4,  1.3, -.5, .1],
    ["mascarilla-anticaida", 1,     .89,  .66,  3.4,  1.3,  .5, .1]
  ];
  const FRASE = 3.5, FIN = 6.2, PASO = 1 / 120;
  const lienzo = capa.querySelector("canvas"), g = lienzo.getContext("2d");
  let W, H, U, X, Y, frascos, petalos = [], reloj = 0, toque = -1, brisa = 0, lento = false, semilla = 11;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const entre = (a, b) => a + azar() * (b - a);

  const cargar = datos => new Promise((si, no) => {
    const im = new Image();
    im.onload = () => si({im, datos}); im.onerror = no;
    im.src = `productos/entrada/${datos[0]}.webp`;
  });
  const hoja = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };


  // Ruido procedural: valores al azar unidos con curvas suaves (x, y, tiempo). Mueve la neblina, los pétalos y los frascos.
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
    v.addColorStop(0, "rgba(50,8,30,0)"); v.addColorStop(1, "rgba(50,8,30,.6)"); x.fillStyle = v; x.fillRect(0, 0, w, h);
    estudio = c;
  }

  // oclusión ambiental: un punto más hundido que sus vecinos recibe menos luz
  function hundido(alto, w, h, x, y, r, fuerza){
    const a = Math.max(0, x - r), b = Math.min(w - 1, x + r), c = Math.max(0, y - r) * w, d = Math.min(h - 1, y + r) * w, m = y * w;
    const vecinos = (alto[m + a] + alto[m + b] + alto[c + x] + alto[d + x] + alto[c + a] + alto[c + b] + alto[d + a] + alto[d + b]) / 8;
    return Math.min(1, Math.max(0, (vecinos - alto[m + x]) * fuerza));
  }

  // gradación de color, solo en la escena: sombras vino, medios rosados y luces cálidas. Los frascos conservan su color real.
  const TONO = [[38, 3, 26], [176, 52, 96], [255, 206, 196]], tono = [0, 0, 0];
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
        const claro = Math.min(.42, brillo[0] * brillo[0] * .22), sombra = Math.min(.88, .16 + Math.max(0, .86 - dif) * 1.9 + hundido(relieve, w, h, x, y, 5, 5) * .5);
        const total = claro + sombra * (1 - claro), m = total ? claro / total : 0, o = k * 4;
        gradar(m);                                         // de vino profundo a rosa cálido
        d[o] = tono[0]; d[o + 1] = tono[1]; d[o + 2] = tono[2]; d[o + 3] = total * 255;
      }
      nx.putImageData(puntos, 0, 0);
      calcularRayos(t);
    }
    g.imageSmoothingQuality = "high"; g.drawImage(niebla, 0, 0, W, H);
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
  function pintarRayos(a){ g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = a; g.drawImage(rayos, 0, 0, W, H); g.restore(); }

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

  // reflejo planar: los tres potes de delante se repiten al revés en un suelo pulido y se van apagando hacia abajo
  let espejo, ex, suelo;
  function crearEspejo(){ suelo = Y + U * 1.17; [espejo, ex] = hoja(Math.ceil(W), Math.ceil(U * .8)); }
  function pintarReflejo(visible){
    ex.setTransform(1, 0, 0, 1, 0, 0); ex.globalCompositeOperation = "source-over"; ex.clearRect(0, 0, espejo.width, espejo.height);
    for (const b of frascos) if (b.jarro && reloj > b.t){
      ex.globalAlpha = Math.max(0, 1 - Math.hypot(b.x - b.fx, b.y - b.fy) / U);
      ex.setTransform(1, 0, 0, 1, b.x, suelo - b.y); ex.scale(1, -1); ex.rotate(b.a); ex.drawImage(b.im, -b.w / 2, -b.h / 2, b.w, b.h);
    }
    ex.setTransform(1, 0, 0, 1, 0, 0); ex.globalAlpha = 1; ex.globalCompositeOperation = "destination-in";
    const f = ex.createLinearGradient(0, 0, 0, espejo.height);
    f.addColorStop(0, "rgba(0,0,0,.5)"); f.addColorStop(.4, "rgba(0,0,0,.2)"); f.addColorStop(1, "rgba(0,0,0,0)");
    ex.fillStyle = f; ex.fillRect(0, 0, espejo.width, espejo.height);
    g.save(); g.globalAlpha = visible; g.translate(0, suelo);
    for (let y = 0; y < espejo.height; y += 3){          // el suelo ondula apenas, como agua quieta
      const mueve = (ruido(y * .09, brisa * .8, 150) - .5) * y * .07;
      g.drawImage(espejo, 0, y, espejo.width, 3, mueve, y, espejo.width, 3);
    }
    g.restore();
  }

  // sombra suave: varias capas, cada una más lejos, más abierta y más tenue, así el borde se va deshaciendo
  function sombraDe(im){
    const m = 130, [c, x] = hoja(im.width / 2 + m * 2, im.height / 2 + m * 2);
    for (const [difuso, baja, a] of [[10, 3, .42], [26, 12, .34], [52, 28, .3], [84, 46, .26]]){
      x.shadowColor = `rgba(35,6,20,${a})`; x.shadowBlur = difuso; x.shadowOffsetX = 2000 + baja * .55; x.shadowOffsetY = baja;
      x.drawImage(im, m - 2000, m, im.width / 2, im.height / 2);
    }
    return {c, m};
  }

  // pétalos dibujados una sola vez, con luz, nervios y borde claro
  const TONOS = [["#ff6b6b", "#e01f2d", "#8f0a18"], ["#ff8578", "#ee2f35", "#a30f1c"], ["#f04a4f", "#c4101f", "#6e0512"], ["#ff5a55", "#d61626", "#7d0714"]];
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
  const GIROS = 16;
  const ILUMINADOS = DIBUJOS.map((dibujo, i) => {
    const w = 72, h = 90, [, x] = hoja(w, h); x.drawImage(dibujo, 0, 0, w, h);
    const color = x.getImageData(0, 0, w, h).data, alto = new Float32Array(w * h), rugoso = new Float32Array(w * h), fino = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let q = 0; q < w; q++){
      const u = (q - 36) / 30, v = (84 - y) / 80, nervio = Math.cos(u / (.35 + v * .65) * 15);
      alto[y * w + q] = u * u * 9 + (v - .55) ** 2 * 11 + nervio * .32 + ruido(u * 2.6 + i * 9, v * 3, 3) * 7;
      rugoso[y * w + q] = Math.min(.85, .3 + ruido(u * 3 + i * 5, v * 4, 40) * .4 + nervio * .05);
      fino[y * w + q] = Math.min(1, Math.max(0, .12 + u * u * .75 + v * v * .4 - nervio * .12));      // borde y punta finos, base y nervios gruesos
    }
    return Array.from({length: GIROS}, (_, k) => {
      const [c, z] = hoja(w, h), foto = z.createImageData(w, h), d = foto.data, a = k / GIROS * 2 * Math.PI, co = Math.cos(a), si = Math.sin(a);
      for (let y = 1; y < h - 1; y++) for (let q = 1; q < w - 1; q++){
        const p = y * w + q, o = p * 4; if (!color[o + 3]) continue;
        const dif = iluminar((alto[p + 1] - alto[p - 1]) * .8, (alto[p + w] - alto[p - w]) * .8, rugoso[p], co, si);
        const luz = (.3 + dif * .85) * (1 - .6 * hundido(alto, w, h, q, y, 9, .55));
        const pasa = detras * fino[p];                       // dispersión subsuperficial: la luz sale por lo fino, teñida de rojo cálido
        d[o] = revelar(color[o] / 255 * luz * 1.15 + pasa * 1.1 + brillo[0] * .3);
        d[o + 1] = revelar(color[o + 1] / 255 * luz * .8 + pasa * .13 + brillo[1] * .24);
        d[o + 2] = revelar(color[o + 2] / 255 * luz * .8 + pasa * .07 + brillo[2] * .24);
        d[o + 3] = color[o + 3];
      }
      z.putImageData(foto, 0, 0);
      return c;
    });
  });

  // el aceite y el ámbar dejan pasar la luz: se encienden por dentro, más hacia el centro; la etiqueta no cambia
  function translucido(im){
    const w = im.width, h = im.height, [c, x] = hoja(w, h); x.drawImage(im, 0, 0);
    try {
      const foto = x.getImageData(0, 0, w, h), d = foto.data;
      for (let o = 0; o < d.length; o += 4){
        const r = d[o], v = d[o + 1], a = d[o + 2]; if (!d[o + 3] || r < 50 || r < v || v < a) continue;
        const color = Math.min(1, Math.max(0, (r - a) / r - .35) * 2.2), q = o / 4, u = (q % w) / w * 2 - 1, y = Math.floor(q / w) / h;
        const k = color * (1 - u * u * .8) * Math.max(0, 1 - ((y - .68) / .4) ** 2) * .5;
        d[o] += (255 - r) * k; d[o + 1] += (r * .72 - v) * k * .6 + v * k * .35;
      }
      x.putImageData(foto, 0, 0);
    } catch { return im; }
    return c;
  }

  function petalo(x, y, vx, vy, r){
    petalos.push({x, y, vx, vy, r, c: ILUMINADOS[Math.floor(azar() * ILUMINADOS.length)], a: entre(0, 6.28), va: entre(-1.6, 1.6),
      f: entre(0, 6.28), vf: entre(1.8, 4.2), s: entre(0, 6.28), cae: entre(.05, .12), nace: reloj || -1, frente: azar() < .45});
  }

  function preparar(fotos){
    const d = Math.min(devicePixelRatio || 1, 2);
    petalos = []; reloj = 0; toque = -1; semilla = 11; capa.classList.remove("golpe", "frase");
    W = innerWidth; H = innerHeight;
    lienzo.width = W * d; lienzo.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    U = Math.min(W * .335, H * .25); X = W / 2; Y = H * .6;
    const lejos = Math.max(1, W / U / 6);              // en pantallas anchas salen de más lejos
    frascos = fotos.map(({im, datos: [, alto, fx, fy, x, y, giro, t]}, i) => {
      const h = U * alto;
      return {im: i === 1 || i === 2 ? translucido(im) : im, sombra: sombraDe(im), h, w: h * im.width / im.height, fx: X + fx * U, fy: Y + fy * U,
        x: X + x * U * lejos, y: Y + y * U, vx: 0, vy: 0, a: giro, va: 0, t, i, jarro: i >= 5};
    });
    crearNiebla(); crearEstudio(); crearEspejo(); crearPolvo();
    for (let i = 0; i < 9; i++) petalo(entre(0, W), entre(-.1, .55) * H, 0, 0, U * entre(.07, .13));
  }

  function roce(a, b){                                  // dos frascos que se tocan de lado
    const junto = (a.w + b.w) * .49 - (b.x - a.x);
    if (junto <= 0) return;
    const v = a.vx - b.vx;
    if (v > 0){
      const p = v * .72;
      a.vx -= p; b.vx += p; a.va -= p / U * .35; b.va += p / U * .35;
    }
    a.x -= junto * .25; b.x += junto * .25;
    if (toque < 0 && v > U * .15){
      toque = reloj; capa.classList.add("golpe");
      for (let i = 0; i < 64; i++){
        const lado = i % 2 ? 1 : -1, t = -Math.PI / 2 + entre(-1.35, 1.35), f = U * entre(2.2, 9.5);
        petalo(X + lado * U * entre(.35, .5), Y + U * entre(.15, .7), Math.cos(t) * f, Math.sin(t) * f, U * entre(.06, .15));
      }
    }
  }

  function avanzar(dt){
    if (espera) return caerPetalos(dt);
    reloj += dt;
    for (const b of frascos){
      if (reloj < b.t) continue;
      const vaiven = Math.min(1, reloj / 2.2), py = b.fy + (ruido(b.i * 5.7, 0, reloj * .9) - .5) * U * .13 * vaiven,
        px = b.fx + (ruido(b.i * 5.7, 9, reloj * .8) - .5) * U * .06 * vaiven;
      b.vx += ((px - b.x) * 15 - b.vx * 5.6) * dt; b.vy += ((py - b.y) * 15 - b.vy * 6.4) * dt;
      b.va += (((ruido(b.i * 5.7, 18, reloj * .7) - .5) * .1 - b.a) * 15 - b.va * 5) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
    }
    roce(frascos[6], frascos[5]); roce(frascos[5], frascos[7]);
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
        g.drawImage(p.c[(k % GIROS + GIROS) % GIROS], -ancho / 2, -alto / 2, ancho, alto);
      });
    }
  }

  function pintar(){
    g.clearRect(0, 0, W, H);
    const lado = Math.sin(brisa * .35) * W * .03;            // el estudio se desplaza apenas, da profundidad
    g.drawImage(estudio, lado - W * .05, -H * .03, W * 1.1, H * 1.06);
    pintarNiebla(brisa);
    pintarRayos(.8);
    const visible = Math.max(0, 1 - Math.max(0, reloj - FRASE) / .7);      // los frascos se despiden y queda la frase
    pintarPetalos(false);
    if (visible) pintarReflejo(visible * visible);
    for (const b of frascos){
      if (reloj < b.t || !visible) continue;
      const e = b.h / (b.im.height / 2), m = b.sombra.m * e;
      g.save(); g.globalAlpha = visible * visible; g.translate(b.x, b.y); g.rotate(b.a);
      g.drawImage(b.sombra.c, -b.w / 2 - m, -b.h / 2 - m, b.w + m * 2, b.h + m * 2); g.restore();
      estela(b.vx, b.vy, visible, 7, (dx, dy) => { g.translate(b.x + dx, b.y + dy); g.rotate(b.a); g.drawImage(b.im, -b.w / 2, -b.h / 2, b.w, b.h); });
    }
    pintarRayos(.3);                                    // parte de la luz pasa por delante de los frascos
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
    document.documentElement.classList.remove("con-entrada");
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
    if (!espera || !frascos) return;
    espera = false;
    capa.classList.remove("espera");
    if (!audio) return;
    audio.resume();
    volumen = sonidoEntrada(audio);
  }
  function callar(){ if (volumen) volumen.gain.setTargetAtTime(0, audio.currentTime, .3); }
  const tocar = () => espera ? empezar() : terminar();

  capa.addEventListener("click", tocar);
  addEventListener("keydown", () => { if (capa.isConnected) tocar(); });
  const limite = new Promise((_, no) => setTimeout(no, 4000));     // con internet muy lento no se hace esperar
  Promise.race([Promise.all(PIEZAS.map(cargar)), limite]).then(fotos => {
    preparar(fotos);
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

  // tiempos: 0 llegan los frascos · 1.25 se rozan y salen los pétalos · 3.7 aparece el nombre
  // una melodía tranquila en do mayor, como canción de cuna
  melodia([[48, 0, .3], [60, .2, .2], [64, .4, .2], [76, .4, .3], [67, .6, .18], [79, .82, .3],
      [53, 1.25, .3], [65, 1.42, .2], [69, 1.6, .2], [84, 1.25, .32], [72, 1.78, .18], [81, 1.95, .28],
      [55, 2.45, .3], [67, 2.62, .2], [79, 2.45, .3], [71, 2.8, .2], [77, 2.98, .26], [74, 3.3, .26],
      [36, 3.7, .26], [48, 3.74, .3], [55, 3.86, .24], [64, 3.98, .24], [67, 4.1, .24], [72, 4.22, .26], [76, 4.34, .3], [84, 4.9, .2]]);
  return final;             // para poder bajar el volumen al saltar la entrada
}
