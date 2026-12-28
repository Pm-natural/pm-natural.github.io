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
  const FIN = 3.9, PASO = 1 / 120;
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
      f: entre(0, 6.28), vf: entre(1.8, 4.2), s: entre(0, 6.28), cae: entre(.05, .12), nace: reloj, frente: azar() < .45});
  }

  function preparar(fotos){
    const d = Math.min(devicePixelRatio || 1, 2);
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
    reloj += dt;
    for (const b of frascos){
      if (reloj < b.t) continue;
      const vaiven = Math.min(1, reloj / 2.2), py = b.fy + Math.sin(reloj * 1.7 + b.i * 1.3) * U * .028 * vaiven;
      b.vx += ((b.fx - b.x) * 15 - b.vx * 5.6) * dt; b.vy += ((py - b.y) * 15 - b.vy * 6.4) * dt;
      b.va += ((Math.sin(reloj * 1.2 + b.i) * .02 - b.a) * 15 - b.va * 5) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
    }
    roce(frascos[6], frascos[5]); roce(frascos[5], frascos[7]);
    for (const p of petalos){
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
    pintarPetalos(false);
    for (const b of frascos){
      if (reloj < b.t) continue;
      const e = b.h / (b.im.height / 2), m = b.sombra.m * e;
      g.save(); g.globalAlpha = .8; g.translate(b.x + U * .05, b.y + U * .1); g.rotate(b.a);
      g.drawImage(b.sombra.c, -b.w / 2 - m, -b.h / 2 - m, b.w + m * 2, b.h + m * 2); g.restore();
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.drawImage(b.im, -b.w / 2, -b.h / 2, b.w, b.h); g.restore();
    }
    pintarPetalos(true);
  }

  let ultimo, resto = 0, fuera = false;
  function terminar(){
    if (fuera) return;
    fuera = true;
    capa.classList.add("fuera");
    document.documentElement.classList.remove("con-entrada");
    setTimeout(quitar, 700);
  }
  function cuadro(ahora){
    if (!capa.isConnected) return;
    resto += Math.min(.04, (ahora - (ultimo ?? ahora)) / 1000);
    ultimo = ahora;
    while (resto >= PASO){ avanzar(PASO); resto -= PASO; }
    pintar();
    if (reloj > FIN) terminar();
    requestAnimationFrame(cuadro);
  }

  capa.addEventListener("click", terminar);
  addEventListener("keydown", terminar, {once: true});
  const limite = new Promise((_, no) => setTimeout(no, 4000));     // con internet muy lento no se hace esperar
  Promise.race([Promise.all(PIEZAS.map(cargar)), limite]).then(fotos => {
    preparar(fotos);
    requestAnimationFrame(cuadro);
  }).catch(terminar);
})();
