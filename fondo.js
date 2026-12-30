// Fondo de la tienda: seda rosada y polvo de luz hechos con ruido procedural, sin imágenes.
(() => {
  const lienzo = document.getElementById("fondo"), g = lienzo && lienzo.getContext("2d");
  if (!g) return;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ruido: valores al azar unidos con curvas suaves (x, y, tiempo), de 0 a 1
  let semilla = 29;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const valor = Float32Array.from({length: 512}, azar), orden = new Uint8Array(512);
  for (let i = 0; i < 256; i++) orden[i] = i;
  for (let i = 255; i > 0; i--){ const j = Math.floor(azar() * (i + 1)), t = orden[i]; orden[i] = orden[j]; orden[j] = t; }
  orden.copyWithin(256, 0, 256);
  function plano(X, Y, k, u, v){
    const p = orden[k & 255], a = orden[p + (Y & 255)], b = orden[p + (Y + 1 & 255)], i = X & 255, j = X + 1 & 255;
    const s = valor[a + i] + (valor[a + j] - valor[a + i]) * u, t = valor[b + i] + (valor[b + j] - valor[b + i]) * u;
    return s + (t - s) * v;
  }
  function ruido(x, y, z){
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    let u = x - X, v = y - Y, w = z - Z;
    u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
    const c = plano(X, Y, Z, u, v);
    return c + (plano(X, Y, Z + 1, u, v) - c) * w;
  }

  // corrección de color: sombras, medios, luces y brillo; el tono medio es el rosado oscuro de siempre de la página
  const TONOS = [[180, 80, 114], [212, 121, 152], [228, 153, 176], [250, 206, 218]];
  const LUZ = [255, 232, 228];
  // trama fina de la tela: hilos en diagonal con pequeñas irregularidades
  const trama = (() => {
    const n = 96, c = document.createElement("canvas"); c.width = c.height = n;
    const x = c.getContext("2d"), f = x.createImageData(n, n);
    for (let i = 0; i < n * n; i++){
      const a = i % n, b = Math.floor(i / n), hilo = Math.sin((a + b) * Math.PI / 2) * .4 + Math.sin((a - b) * Math.PI / 2) * .3 + azar() * .6 - .3;
      f.data[i * 4] = f.data[i * 4 + 1] = f.data[i * 4 + 2] = hilo > 0 ? 255 : 70; f.data[i * 4 + 3] = Math.abs(hilo) * 11;
    }
    x.putImageData(f, 0, 0);
    return g.createPattern(c, "repeat");
  })();
  // luces con brillo: un halo desenfocado con borde y, en algunas, un destello en cruz
  function dibujoLuz(color, cruz){
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"), f = x.createRadialGradient(64, 64, 0, 64, 64, 62);
    const capas = cruz ? [[0, 1], [.05, .9], [.16, .3], [.5, .07], [1, 0]] : [[0, .5], [.6, .42], [.82, .55], [.9, .22], [1, 0]];
    for (const [p, a] of capas) f.addColorStop(p, `rgba(${color},${a})`);
    x.fillStyle = f; x.fillRect(0, 0, 128, 128);
    if (cruz) for (const [ancho, largo] of [[1.6, 60], [60, 1.6]]){
      const r = x.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(${color},.95)`); r.addColorStop(1, `rgba(${color},0)`);
      x.save(); x.translate(64, 64); x.scale(ancho, largo); x.fillStyle = r; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore();
    }
    return c;
  }
  const HALOS = [dibujoLuz("255,214,224"), dibujoLuz("255,226,200")], CRUZ = dibujoLuz("255,246,240", true);
  const LUCES = Array.from({length: 18}, (_, i) => ({x: azar(), y: azar(), z: .4 + azar() * .6, cruz: i % 3 === 0, c: i % 3 ? HALOS[i % 2] : CRUZ}));
  function pintarLuces(t){
    LUCES.forEach((p, i) => {
      const r = (p.cruz ? 26 : 34) * p.z * Math.min(1.5, Math.max(1, W / 700));
      const x = (p.x + (ruido(i * 4.3, t * .06, 70) - .5) * .12) * W, y = ((p.y - scrollY / H * .2 * p.z) % 1 + 1) % 1 * (H + r * 2) - r;
      const pulso = ruido(i * 6.1, t * .35, 90);          // cada una se enciende y se apaga a su ritmo
      g.globalAlpha = Math.min(1, Math.max(0, pulso - .35) * (p.cruz ? 1.9 : .75));
      g.drawImage(p.c, x - r, y - r, r * 2, r * 2);
    });
    g.globalAlpha = 1;
  }

  let W = 0, H = 0, paso = 1, seda, sx, puntos, alto, polvo;
  function medir(){
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h || w === W && h === H) return;          // sin tamaño todavía: se espera
    W = lienzo.width = w; H = lienzo.height = h;
    const lado = Math.max(W, H), n = Math.min(144, Math.max(84, lado / 8.5)), e = n / lado;      // se calcula pequeña y se estira: no pesa en el teléfono
    paso = 84 / n;
    seda = document.createElement("canvas"); seda.width = Math.max(30, Math.round(W * e)); seda.height = Math.max(30, Math.round(H * e));
    sx = seda.getContext("2d"); puntos = sx.createImageData(seda.width, seda.height); alto = new Float32Array(seda.width * seda.height);
    polvo = Array.from({length: Math.min(60, Math.round(W * H / 11000))}, () => ({x: azar(), y: azar(), z: .4 + azar() * .6}));
  }

  function pintar(t){
    if (!seda) return;
    const w = seda.width, h = seda.height, d = puntos.data, baja = scrollY / H * 11 / paso, m = .036 * paso, fuerza = 8 / paso;     // al deslizar, la seda acompaña despacio
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++){
      const a = x * m, b = (y + baja) * m, q = ruido(a, b, t * .07), r = ruido(a + 7.3, b + 2.1, t * .07 + 9);
      const px = a + q * 3, py = b * 1.4 + r * 3 - t * .05;
      alto[k] = ruido(px, py, t * .05) * .72 + ruido(px * 2.2, py * 2.2, t * .08 + 4) * .28;
    }
    // material PBR de seda: relieve (normales), rugosidad, oclusión en los pliegues y reflejos que recorren la tela
    const giro = t * .22 + scrollY / H * .9, lx = .5 + Math.sin(giro) * .35, ly = .62 + Math.cos(giro * .8) * .2;      // la luz se mueve con el tiempo y al deslizar
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++){
      const iz = alto[x ? k - 1 : k], de = alto[x < w - 1 ? k + 1 : k], ar = alto[y ? k - w : k], ab = alto[y < h - 1 ? k + w : k];
      const dx = (de - iz) * fuerza, dy = (ab - ar) * fuerza, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), luz = (dx * lx + dy * ly + .6) * l;
      const lejos = alto[k + (x > 4 ? -4 : 0)] + alto[k + (x < w - 5 ? 4 : 0)] + alto[k + (y > 4 ? -4 * w : 0)] + alto[k + (y < h - 5 ? 4 * w : 0)];
      const oclusion = Math.min(1, Math.max(0, lejos / 4 - alto[k]) * 5);
      const rugoso = .36 + ruido(x * m * 1.4, (y + baja) * m * 1.4, 60 + t * .04) * .42;
      const reflejo = Math.max(0, (dx * lx * .56 + dy * ly * .56 + .88) * l) ** (3 / rugoso ** 3) * (1 - rugoso);
      const borde = (1 - l) ** 3 * 1.6;                   // la tela de canto refleja más (Fresnel)
      const v = Math.min(2.999, Math.max(0, .12 + luz * 1.15 + Math.min(.6, reflejo) * .95 + borde + (alto[k] - .5) * .4 - oclusion * .7)), i = Math.floor(v), f = v - i, o = k * 4;
      // luz volumétrica: rayos desde arriba a la izquierda, más visibles donde la tela se levanta
      const hx = x / w + .25, hy = (y / h + .12) * h / w, ang = Math.atan2(hy, hx), n = ruido(ang * 8.5, t * .09, 80) * .7 + ruido(ang * 21, t * .13, 95) * .3;
      const rayo = Math.min(.36, Math.max(0, n - .46) * 2 * Math.exp(-Math.sqrt(hx * hx + hy * hy) * w / Math.max(w, h) * .95) * (.5 + alto[k]));
      for (let j = 0; j < 3; j++){ const c = TONOS[i][j] + (TONOS[i + 1][j] - TONOS[i][j]) * f; d[o + j] = c + (LUZ[j] - c) * rayo; }
      d[o + 3] = 255;
    }
    sx.putImageData(puntos, 0, 0);
    g.imageSmoothingQuality = "high"; g.drawImage(seda, 0, 0, W, H);
    g.fillStyle = trama; g.fillRect(0, 0, W, H);
    pintarLuces(t);
    g.fillStyle = "#fff0f3";
    polvo.forEach((p, i) => {
      const x = (p.x + ruido(i * 3.7, t * .1, 5) * .3 + t * .004 * p.z) % 1 * W, y = ((p.y + ruido(i * 3.7, t * .1, 25) * .2 - t * .008 * p.z - scrollY / H * .12 * p.z) % 1 + 1) % 1 * H;
      const a = ruido(i * 5.1, t * .7, 40) ** 3 * p.z;
      g.globalAlpha = a * .3; g.beginPath(); g.arc(x, y, 3.6 * p.z, 0, 7); g.fill();
      g.globalAlpha = a; g.beginPath(); g.arc(x, y, 1.4 * p.z, 0, 7); g.fill();
    });
    g.globalAlpha = 1;
  }

  // unas 24 veces por segundo, y se detiene cuando no se ve: entrada, carrito o detalle abiertos, u otra pestaña
  let antes = 0, tiempo = 20, costo = 3, ritmo = 40;
  const tapado = () => document.documentElement.classList.contains("con-entrada") || document.querySelector("dialog[open], aside.abierto");
  function cuadro(ahora){
    requestAnimationFrame(cuadro);
    const espera = ahora - antes;
    if (espera < ritmo || antes && tapado()) return;
    antes = ahora; tiempo += Math.min(.1, espera / 1000);
    medir();
    const inicio = performance.now(); pintar(tiempo);
    costo += (performance.now() - inicio - costo) * .1; ritmo = costo > 14 ? 110 : costo > 8 ? 70 : 40;      // en teléfonos lentos dibuja menos veces
  }
  medir(); pintar(tiempo);
  if (quieto) addEventListener("resize", () => { medir(); pintar(tiempo); });
  else requestAnimationFrame(cuadro);
})();
