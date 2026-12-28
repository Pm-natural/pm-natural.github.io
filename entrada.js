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
  let W, H, U, X, Y, frascos, petalos = [], reloj = 0, toque = -1, semilla = 11;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const entre = (a, b) => a + azar() * (b - a);

  const cargar = datos => new Promise((si, no) => {
    const im = new Image();
    im.onload = () => si({im, datos}); im.onerror = no;
    im.src = `productos/entrada/${datos[0]}.webp`;
  });
  const hoja = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };


  // sombra difuminada con la silueta de cada frasco
  function sombraDe(im){
    const m = 40, [c, x] = hoja(im.width / 2 + m * 2, im.height / 2 + m * 2);
    x.shadowColor = "rgba(35,6,20,.95)"; x.shadowBlur = 28; x.shadowOffsetX = 2000;
    x.drawImage(im, m - 2000, m, im.width / 2, im.height / 2);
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

  function petalo(x, y, vx, vy, r){
    petalos.push({x, y, vx, vy, r, c: DIBUJOS[Math.floor(azar() * DIBUJOS.length)], a: entre(0, 6.28), va: entre(-1.6, 1.6),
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
      return {im, sombra: sombraDe(im), h, w: h * im.width / im.height, fx: X + fx * U, fy: Y + fy * U,
        x: X + x * U * lejos, y: Y + y * U, vx: 0, vy: 0, a: giro, va: 0, t, i, jarro: i >= 5};
    });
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
      const vaiven = Math.min(1, reloj / 2.2), py = b.fy + Math.sin(reloj * 1.7 + b.i * 1.3) * U * .028 * vaiven;
      b.vx += ((b.fx - b.x) * 15 - b.vx * 5.6) * dt; b.vy += ((py - b.y) * 15 - b.vy * 6.4) * dt;
      b.va += ((Math.sin(reloj * 1.2 + b.i) * .02 - b.a) * 15 - b.va * 5) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
    }
    roce(frascos[6], frascos[5]); roce(frascos[5], frascos[7]);
    caerPetalos(dt);
  }
  function caerPetalos(dt){
    for (const p of petalos){
      if (espera && p.y > H * 1.08) p.y = -H * .08;
      const freno = Math.exp(-2.6 * dt);
      p.vx *= freno; p.vy = p.vy * freno + p.cae * H * 2.2 * dt; p.s += dt * 2.1;
      p.x += (p.vx + Math.sin(p.s) * U * .34) * dt; p.y += (p.vy + Math.cos(p.s * 1.7) * U * .1) * dt;
      p.a += (p.va + Math.sin(p.s) * .8) * dt; p.f += p.vf * dt;
    }
  }

  function pintarPetalos(frente){
    for (const p of petalos) if (p.frente === frente){
      const giro = Math.cos(p.f), ancho = p.r * (Math.abs(giro) * .8 + .2) * 1.6, alto = p.r * 2;
      g.save(); g.globalAlpha = Math.min(1, (reloj - p.nace) * 7);
      g.translate(p.x, p.y); g.rotate(p.a); g.transform(1, 0, Math.sin(p.f) * .35, 1, 0, 0);
      g.drawImage(p.c, -ancho / 2, -alto / 2, ancho, alto); g.restore();
    }
  }

  function pintar(){
    g.clearRect(0, 0, W, H);
    const visible = Math.max(0, 1 - Math.max(0, reloj - FRASE) / .7);      // los frascos se despiden y queda la frase
    pintarPetalos(false);
    for (const b of frascos){
      if (reloj < b.t || !visible) continue;
      const e = b.h / (b.im.height / 2), m = b.sombra.m * e;
      g.save(); g.globalAlpha = .8 * visible * visible; g.translate(b.x + U * .05, b.y + U * .1); g.rotate(b.a);
      g.drawImage(b.sombra.c, -b.w / 2 - m, -b.h / 2 - m, b.w + m * 2, b.h + m * 2); g.restore();
      g.save(); g.globalAlpha = visible; g.translate(b.x, b.y); g.rotate(b.a); g.drawImage(b.im, -b.w / 2, -b.h / 2, b.w, b.h); g.restore();
    }
    pintarPetalos(true);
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
