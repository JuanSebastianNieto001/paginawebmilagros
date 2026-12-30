/* =========================================================
   Milagros Tortas Temáticas — «Arma la torta» (sección 05)

   Dos modos sobre el mismo escenario:
   · Reto de Mili: llega un pedido, se arma igual y se entrega; 60 s por ronda.
   · Mi torta soñada: se arma libremente y se envía a cotizar por WhatsApp.

   No depende de ningún plugin. La torta es un SVG que se vuelve a dibujar en
   cada jugada; las animaciones (caída de los pisos, chorreado, confeti) están
   en css/styles.css y se apagan solas con «movimiento reducido».
   ========================================================= */
(function () {
  'use strict';

  const raiz = document.querySelector('[data-juego]');
  if (!raiz) return;

  /* ---------- Catálogo: aquí se cambian sabores, cubiertas, adornos y detalles ---------- */
  const WHATSAPP = '573176476868';
  const SABORES = [
    { id: 'vainilla', nombre: 'Vainilla', color: '#fbe3a8' },
    { id: 'chocolate', nombre: 'Chocolate', color: '#7b4a33' },
    { id: 'fresa', nombre: 'Fresa', color: '#f79fc0' },
    { id: 'redvelvet', nombre: 'Red velvet', color: '#c0364f' },
    { id: 'limon', nombre: 'Limón', color: '#d7e389' }
  ];
  const CUBIERTAS = [
    { id: 'crema', nombre: 'Crema', frase: 'crema blanca', color: '#ffffff' },
    { id: 'arequipe', nombre: 'Arequipe', frase: 'arequipe', color: '#d9a05b' },
    { id: 'chocolate', nombre: 'Chocolate', frase: 'chocolate', color: '#55301f' },
    { id: 'rosada', nombre: 'Rosada', frase: 'crema rosada', color: '#f08ccb' }
  ];
  const ADORNOS = [
    { id: 'cereza', nombre: 'Cereza', frase: 'una cereza' },
    { id: 'velita', nombre: 'Velita', frase: 'una velita' },
    { id: 'mariposa', nombre: 'Mariposa', frase: 'una mariposa' },
    { id: 'flor', nombre: 'Flor', frase: 'una flor' },
    { id: 'corazon', nombre: 'Corazón', frase: 'un corazón' },
    { id: 'estrella', nombre: 'Estrella', frase: 'una estrella' }
  ];
  const DETALLES = [
    { id: 'chispitas', nombre: 'Chispitas' },
    { id: 'perlas', nombre: 'Perlas' },
    { id: 'rosetones', nombre: 'Rosetones' }
  ];

  const DURACION = 60;                       // segundos por ronda
  const BONO = 3;                            // segundos que regala cada pedido entregado
  const MAX_PISOS = { reto: 4, libre: 5 };
  const RECORD = 'milagros:juego-record';

  const html = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const porId = (lista, id) => lista.find((x) => x.id === id);
  const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];
  const enumerar = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]);
  const wa = (texto) => 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texto);
  const vacia = () => ({ pisos: [], cubierta: null, adorno: null, detalles: [] });
  const igual = (a, b) => a.cubierta === b.cubierta && a.adorno === b.adorno &&
    a.pisos.length === b.pisos.length && a.pisos.every((s, i) => s === b.pisos[i]);

  /* =========================================================
     Dibujo
     ========================================================= */
  const P = '#48133d';   // contorno ciruela, el mismo de Mili
  // Medidas del lienzo: el plato queda en `suelo` y cada piso es 42 más angosto que el de abajo.
  const E = { ancho: 420, alto: 540, suelo: 468, base: 280, paso: 42, piso: 62, solape: 3 };
  const medidas = (i) => {
    const w = E.base - i * E.paso;
    return { w: w, h: E.piso, x: (E.ancho - w) / 2, y: E.suelo - E.piso - i * (E.piso - E.solape) };
  };
  // Azar con semilla: las chispitas de un piso caen siempre en el mismo sitio.
  function azarFijo(semilla) {
    let a = semilla;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const r1 = (n) => Math.round(n * 10) / 10;

  const SOPORTE =
    '<ellipse cx="210" cy="529" rx="120" ry="9" fill="#2e0a27" opacity=".35"/>' +
    '<path d="M186 484h48l15 34h-78z" fill="#fbe1f3" stroke="' + P + '" stroke-width="3" stroke-linejoin="round"/>' +
    '<rect x="136" y="514" width="148" height="14" rx="7" fill="#fff" stroke="' + P + '" stroke-width="3"/>' +
    '<rect x="44" y="468" width="332" height="18" rx="9" fill="#fff" stroke="' + P + '" stroke-width="3"/>' +
    '<rect x="62" y="474" width="70" height="4" rx="2" fill="#f7c2f0"/>';
  const PLATO_MINI =
    '<ellipse cx="210" cy="490" rx="150" ry="8" fill="#48133d" opacity=".16"/>' +
    '<rect x="44" y="468" width="332" height="16" rx="8" fill="#fff" stroke="' + P + '" stroke-width="4"/>';

  // Los adornos se dibujan con la base en (0, 0), hacia arriba.
  const palito = '<path d="M0 2V-22" stroke="' + P + '" stroke-width="2.6" stroke-linecap="round"/>';
  const estrella = (cx, cy, R, r) => {
    let pts = '';
    for (let k = 0; k < 10; k++) {
      const ang = -Math.PI / 2 + k * Math.PI / 5;
      const rad = k % 2 ? r : R;
      pts += r1(cx + Math.cos(ang) * rad) + ',' + r1(cy + Math.sin(ang) * rad) + ' ';
    }
    return pts.trim();
  };
  const petalos = () => {
    let s = '';
    for (let k = 0; k < 10; k++) s += '<ellipse cx="0" cy="-15" rx="5.6" ry="11.5" transform="rotate(' + k * 36 + ')" fill="#fff" stroke="' + P + '" stroke-width="2"/>';
    return s;
  };
  const ala =
    '<path d="M-3 -41C-13 -64 -39 -60 -37 -43C-36 -32 -16 -30 -3 -36z" fill="#f7c2f0" stroke="' + P + '" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M-3 -34C-17 -33 -29 -24 -23 -14C-18 -7 -7 -16 -3 -27z" fill="#f0a6d8" stroke="' + P + '" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<circle cx="-25" cy="-46" r="3" fill="#fff"/>';
  const ADORNO_SVG = {
    cereza:
      '<path d="M0 -30q3 -18 17 -24" fill="none" stroke="' + P + '" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M16 -55q11 -5 17 4q-10 7 -17 -4z" fill="#8fb26a" stroke="' + P + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<circle cx="0" cy="-16" r="17" fill="#d93a5a" stroke="' + P + '" stroke-width="3"/>' +
      '<path d="M-8 -22q2 -6 8 -7" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".75"/>',
    velita:
      '<rect x="-6.5" y="-50" width="13" height="52" rx="4" fill="#fff"/>' +
      '<path d="M-6.5 -34l13 -8M-6.5 -20l13 -8M-6.5 -6l13 -8" stroke="#f08ccb" stroke-width="4.5"/>' +
      '<rect x="-6.5" y="-50" width="13" height="52" rx="4" fill="none" stroke="' + P + '" stroke-width="2.6"/>' +
      '<path d="M0 -50v-7" stroke="' + P + '" stroke-width="2" stroke-linecap="round"/>' +
      '<g class="jg-llama"><path d="M0 -80q10 12 6.5 20a7 7 0 0 1 -13 0q-3.5 -8 6.5 -20z" fill="#ffc94d" stroke="' + P + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M0 -67q3.5 4.5 2 7.500a2.3 2.3 0 0 1 -4 0q-1.5 -3 2 -7.500z" fill="#fff3c4"/></g>',
    mariposa:
      palito + ala + '<g transform="scale(-1 1)">' + ala + '</g>' +
      '<path d="M-1 -48q-4 -10 -10 -11M1 -48q4 -10 10 -11" fill="none" stroke="' + P + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '<ellipse cx="0" cy="-36" rx="3.2" ry="13" fill="' + P + '"/>',
    flor:
      '<g transform="translate(0 -24)">' + petalos() +
      '<circle r="8.5" fill="#f08ccb" stroke="' + P + '" stroke-width="2.4"/><circle cx="-2.5" cy="-2.5" r="2.2" fill="#fff" opacity=".7"/></g>',
    corazon:
      palito +
      '<path d="M0 -20C-24 -35 -24 -58 -10 -58C-4 -58 0 -53 0 -49C0 -53 4 -58 10 -58C24 -58 24 -35 0 -20z" fill="#d93a5a" stroke="' + P + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M-13 -46q1 -6 6 -7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>',
    estrella:
      palito +
      '<polygon points="' + estrella(0, -42, 22, 10) + '" fill="#ffd45e" stroke="' + P + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<circle cx="-5" cy="-46" r="2.6" fill="#fff" opacity=".8"/>'
  };

  // Borde ondulado de la cubierta: una fila de gotas de largo distinto, de derecha a izquierda.
  function gotas(w, i) {
    const n = Math.max(3, Math.round(w / 27));
    const dx = (w - 6) / n;
    const largos = [22, 40, 18, 34, 26, 44, 20];
    let d = '';
    for (let k = 0; k < n; k++) d += 'q' + r1(-dx / 2) + ' ' + largos[(k + i * 2) % largos.length] + ' ' + r1(-dx) + ' 0';
    return d;
  }
  const roseton = (cx, cy, r) =>
    '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#f0a6d8" stroke="' + P + '" stroke-width="1.7"/>' +
    '<path d="M' + r1(cx - r * 0.5) + ' ' + cy + 'q' + r1(r * 0.5) + ' ' + r1(-r * 0.75) + ' ' + r1(r) + ' 0q' + r1(-r * 0.45) + ' ' + r1(r * 0.6) + ' ' + r1(-r * 0.85) + ' ' + r1(r * 0.1) + '" fill="none" stroke="' + P + '" stroke-width="1.3" stroke-linecap="round"/>';

  function detallesSVG(i, t, m, nuevo) {
    let s = '';
    const clase = (id) => 'jg-detalle' + (nuevo === 'detalles' || nuevo === 'detalle:' + id ? ' is-nuevo' : '');
    if (t.detalles.indexOf('rosetones') !== -1) {
      const n = Math.max(2, Math.round(m.w / 72));
      s += '<g class="' + clase('rosetones') + '">';
      for (let k = 0; k < n; k++) s += roseton(r1(m.w * (k + 0.5) / n), r1(m.h * 0.6), 9.5);
      s += '</g>';
    }
    if (t.detalles.indexOf('chispitas') !== -1) {
      const rnd = azarFijo(97 + i * 131);
      const colores = ['#ffffff', '#f7c2f0', '#ffd45e', '#b9e3c6', '#b5477f'];
      const n = Math.round(m.w / 15);
      s += '<g class="' + clase('chispitas') + '">';
      for (let k = 0; k < n; k++) {
        const x = r1(14 + rnd() * (m.w - 34)), y = r1(m.h * 0.36 + rnd() * (m.h * 0.42));
        s += '<rect x="' + x + '" y="' + y + '" width="9" height="3.6" rx="1.8" fill="' + colores[k % colores.length] + '" stroke="' + P + '" stroke-width=".8" transform="rotate(' + Math.round(rnd() * 180) + ' ' + r1(x + 4.5) + ' ' + r1(y + 1.8) + ')"/>';
      }
      s += '</g>';
    }
    if (t.detalles.indexOf('perlas') !== -1) {
      const n = Math.floor((m.w - 22) / 13);
      const x0 = (m.w - (n - 1) * 13) / 2;
      s += '<g class="' + clase('perlas') + '">';
      for (let k = 0; k < n; k++) s += '<circle cx="' + r1(x0 + k * 13) + '" cy="' + (m.h - 9) + '" r="4.3" fill="#f1c761" stroke="#9a6a1c" stroke-width="1.1"/>';
      s += '</g>';
    }
    return s;
  }

  function pisoSVG(i, t, nuevo) {
    const m = medidas(i);
    const sabor = porId(SABORES, t.pisos[i]);
    const cub = t.cubierta ? porId(CUBIERTAS, t.cubierta) : null;
    const cae = nuevo === 'piso' && i === t.pisos.length - 1;
    let s = '<g class="jg-piso' + (cae ? ' is-nuevo' : '') + '" transform="translate(' + m.x + ' ' + m.y + ')"><g class="jg-in">' +
      '<rect width="' + m.w + '" height="' + m.h + '" rx="14" fill="' + sabor.color + '" stroke="' + P + '" stroke-width="3"/>' +
      '<rect x="4" y="' + (m.h - 17) + '" width="' + (m.w - 8) + '" height="13" rx="9" fill="' + P + '" opacity=".13"/>' +
      detallesSVG(i, t, m, nuevo);
    if (cub) {
      const g = gotas(m.w, i);
      s += '<g class="jg-cubierta' + (nuevo === 'cubierta' ? ' is-nuevo' : '') + '">' +
        '<path d="M3 17Q3 3 17 3H' + (m.w - 17) + 'Q' + (m.w - 3) + ' 3 ' + (m.w - 3) + ' 17V21' + g + 'Z" fill="' + cub.color + '"/>' +
        '<path d="M' + (m.w - 3) + ' 21' + g + '" fill="none" stroke="' + P + '" stroke-width="1.8" stroke-linecap="round" opacity=".55"/></g>';
    }
    s += '<rect x="13" y="' + (cub ? 8 : 13) + '" width="7" height="' + (cub ? 11 : 24) + '" rx="3.5" fill="#fff" opacity=".55"/>' +
      '</g></g>';
    return s;
  }

  // Devuelve el SVG de una torta. `mini` es la versión del pedido: sin pedestal y encuadrada a la torta.
  function tortaSVG(t, o) {
    o = o || {};
    const n = t.pisos.length;
    let cuerpo = '';
    for (let i = 0; i < n; i++) cuerpo += pisoSVG(i, t, o.nuevo);
    if (n && t.adorno) {
      cuerpo += '<g class="jg-adorno' + (o.nuevo === 'adorno' ? ' is-nuevo' : '') + '" transform="translate(' + E.ancho / 2 + ' ' + (medidas(n - 1).y + 3) + ')"><g class="jg-in">' + ADORNO_SVG[t.adorno] + '</g></g>';
    }
    let caja = o.corto ? '0 108 ' + E.ancho + ' ' + (E.alto - 108) : '0 0 ' + E.ancho + ' ' + E.alto;
    if (o.mini) {
      const arriba = (n ? medidas(n - 1).y : E.suelo - 80) - 88;
      caja = '20 ' + arriba + ' 380 ' + (E.suelo + 30 - arriba);
    }
    return '<svg viewBox="' + caja + '" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">' +
      (o.mini ? PLATO_MINI : SOPORTE) + '<g class="jg-torta">' + cuerpo + '</g></svg>';
  }

  // Dibujo pequeño de cada pieza del tablero.
  function iconoSVG(tipo, item) {
    let s = '';
    if (tipo === 'sabor') {
      s = '<rect x="4" y="7" width="38" height="24" rx="8" fill="' + item.color + '" stroke="' + P + '" stroke-width="2.4"/>' +
        '<rect x="9" y="12" width="4" height="10" rx="2" fill="#fff" opacity=".55"/>';
    } else if (tipo === 'cubierta') {
      s = '<rect x="4" y="7" width="38" height="24" rx="8" fill="#fdefe0" stroke="' + P + '" stroke-width="2.4"/>' +
        '<path d="M5.5 15.500Q5.5 8.5 12.5 8.500H33.500Q40.5 8.5 40.5 15.500V16q-3.5 13 -7 0q-3.5 8 -7 0q-3.5 15 -7 0q-3.5 7 -7 0q-3.5 11 -7 0Z" fill="' + item.color + '" stroke="' + P + '" stroke-width="1.3" stroke-linejoin="round"/>';
    } else if (tipo === 'adorno') {
      s = '<g transform="translate(23 36) scale(' + (item.id === 'velita' ? 0.43 : 0.54) + ')">' + ADORNO_SVG[item.id] + '</g>';
    } else if (item.id === 'chispitas') {
      const c = ['#ffd45e', '#f08ccb', '#b9e3c6', '#b5477f', '#ffffff', '#f7c2f0'];
      [[8, 9, 20], [25, 6, 110], [34, 16, 60], [14, 21, 150], [26, 26, 30], [6, 28, 80]].forEach((q, k) => {
        s += '<rect x="' + q[0] + '" y="' + q[1] + '" width="11" height="4.4" rx="2.2" fill="' + c[k] + '" stroke="' + P + '" stroke-width="1" transform="rotate(' + q[2] + ' ' + (q[0] + 5.5) + ' ' + (q[1] + 2.2) + ')"/>';
      });
    } else if (item.id === 'perlas') {
      [7, 18, 29, 40].forEach((x, k) => { s += '<circle cx="' + x + '" cy="' + (k % 2 ? 22 : 16) + '" r="5.6" fill="#f1c761" stroke="#9a6a1c" stroke-width="1.4"/>'; });
    } else {
      s = roseton(23, 19, 13);
    }
    return '<svg viewBox="0 0 46 36" aria-hidden="true" focusable="false">' + s + '</svg>';
  }

  /* =========================================================
     Estado y piezas de la página
     ========================================================= */
  const j = (k) => raiz.querySelector('[data-j="' + k + '"]');
  const $ = {
    escena: j('escena'), telon: j('telon'), telonTitulo: j('telon-titulo'), telonTexto: j('telon-texto'), jugar: j('jugar'), pedir: j('pedir'),
    pedido: j('pedido'), pedidoDibujo: j('pedido-dibujo'), pedidoTitulo: j('pedido-titulo'),
    hud: j('hud'), barra: j('barra'), tiempo: j('tiempo'), puntos: j('puntos'), entregadas: j('entregadas'),
    fichaTitulo: j('ficha-titulo'), lista: j('lista'), desc: j('desc'), aviso: j('aviso'),
    sabores: j('sabores'), cubiertas: j('cubiertas'), adornos: j('adornos'), detalles: j('detalles'),
    quitar: j('quitar'), limpiar: j('limpiar'), terminar: j('terminar'), azar: j('azar'), cotizar: j('cotizar')
  };
  const modos = Array.from(raiz.querySelectorAll('[data-modo]'));
  const soloLibre = Array.from(raiz.querySelectorAll('[data-solo="libre"]'));

  let modo = 'reto';
  let torta = vacia();
  let animando = false;   // «Sorpréndeme» está armando una torta
  const ronda = { estado: 'espera', pedido: null, puntos: 0, entregadas: 0, racha: 0, limpio: true, restante: DURACION * 1000, ultimo: 0, ocupado: false, reloj: 0 };

  const leerRecord = () => { try { return parseInt(localStorage.getItem(RECORD), 10) || 0; } catch (err) { return 0; } };
  const guardarRecord = (n) => { try { localStorage.setItem(RECORD, String(n)); } catch (err) { /* sin almacenamiento */ } };

  /* ---------- Tablero de piezas ---------- */
  function crearPiezas(caja, lista, tipo, alTocar) {
    lista.forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'jg-pieza';
      b.dataset.id = item.id;
      b.innerHTML = iconoSVG(tipo, item) + '<span>' + item.nombre + '</span>';
      if (tipo !== 'sabor') b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => alTocar(item.id));
      caja.appendChild(b);
    });
  }
  crearPiezas($.sabores, SABORES, 'sabor', ponerPiso);
  crearPiezas($.cubiertas, CUBIERTAS, 'cubierta', ponerCubierta);
  crearPiezas($.adornos, ADORNOS, 'adorno', ponerAdorno);
  crearPiezas($.detalles, DETALLES, 'detalle', ponerDetalle);

  const seJuega = () => modo === 'libre' || ronda.estado === 'jugando';
  const bloqueado = () => animando || (modo === 'reto' && (ronda.estado !== 'jugando' || ronda.ocupado));

  function actualizarControles() {
    const activo = seJuega();
    const hay = torta.pisos.length > 0;
    const lleno = torta.pisos.length >= MAX_PISOS[modo];
    const marcar = (caja, encendido) => caja.querySelectorAll('.jg-pieza').forEach((b) => {
      const on = encendido(b.dataset.id);
      b.disabled = !activo || !hay;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $.sabores.querySelectorAll('.jg-pieza').forEach((b) => { b.disabled = !activo || lleno; });
    marcar($.cubiertas, (id) => torta.cubierta === id);
    marcar($.adornos, (id) => torta.adorno === id);
    marcar($.detalles, (id) => torta.detalles.indexOf(id) !== -1);
    $.quitar.disabled = !activo || !hay;
    $.limpiar.disabled = !activo || !hay;
    $.terminar.hidden = !(modo === 'reto' && ronda.estado === 'jugando');
  }

  function avisar(texto) { $.aviso.textContent = texto || ''; }

  /* ---------- Texto de la torta ---------- */
  function describir(t) {
    const n = t.pisos.length;
    if (!n) return '';
    const nombres = t.pisos.map((id) => porId(SABORES, id).nombre.toLowerCase());
    let s = 'Torta de ' + (n === 1 ? 'un piso de ' + nombres[0] : n + ' pisos: ' + enumerar(nombres) + ' (de abajo hacia arriba)');
    if (t.cubierta) s += ', con cubierta de ' + porId(CUBIERTAS, t.cubierta).frase;
    if (t.adorno) s += (t.cubierta ? ' y ' : ', con ') + porId(ADORNOS, t.adorno).frase + ' encima';
    s += '.';
    if (t.detalles.length) s += ' Detalles: ' + enumerar(t.detalles.map((id) => porId(DETALLES, id).nombre.toLowerCase())) + '.';
    return s;
  }
  function mensajeCotizar(t) {
    const lineas = [
      '¡Hola Milagros! Armé esta torta en el juego de la página y quiero cotizarla 🎂',
      '',
      '• Pisos: ' + t.pisos.length,
      '• Sabores (de abajo hacia arriba): ' + t.pisos.map((id) => porId(SABORES, id).nombre.toLowerCase()).join(', '),
      t.cubierta ? '• Cubierta: ' + porId(CUBIERTAS, t.cubierta).frase : null,
      t.adorno ? '• Encima: ' + porId(ADORNOS, t.adorno).frase : null,
      t.detalles.length ? '• Detalles: ' + t.detalles.map((id) => porId(DETALLES, id).nombre.toLowerCase()).join(', ') : null,
      '',
      '¿Me cuentan qué sabores manejan, para cuántas porciones alcanza y el precio?'
    ];
    return lineas.filter((l) => l !== null).join('\n');
  }

  /* ---------- Lista del pedido: cada renglón se marca al cumplirse ---------- */
  const CHULO = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.500l2.4 2.4 4.6-5.3" fill="none" stroke="#48133d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // Color de letra que se lee sobre un color de fondo (#rrggbb)
  function tinta(hex) {
    const n = parseInt(hex.slice(1), 16);
    return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150 ? '#48133d' : '#fff';
  }

  function pintarLista() {
    const p = ronda.pedido;
    const enCurso = modo === 'reto' && ronda.estado === 'jugando' && p;
    $.lista.hidden = !enCurso;
    $.desc.hidden = !!enCurso;
    if (!enCurso) return;
    let bien = true;
    let s = '';
    p.pisos.forEach((id, i) => {
      bien = bien && torta.pisos[i] === id;
      const sabor = porId(SABORES, id);
      s += '<li class="' + (bien ? 'is-ok' : '') + '"><span class="jg-lista__punto" data-n="' + (i + 1) + '" style="background:' + sabor.color + ';color:' + tinta(sabor.color) + '">' + CHULO + '</span><span class="jg-lista__pre">Piso ' + (i + 1) + ': </span>' + sabor.nombre.toLowerCase() + '</li>';
    });
    if (p.cubierta) {
      const c = porId(CUBIERTAS, p.cubierta);
      s += '<li class="' + (torta.cubierta === p.cubierta ? 'is-ok' : '') + '"><span class="jg-lista__punto" style="background:' + c.color + '">' + CHULO + '</span><span class="jg-lista__pre">Cubierta de </span><span class="jg-lista__con" aria-hidden="true"></span>' + c.frase + '</li>';
    }
    s += '<li class="' + (torta.adorno === p.adorno ? 'is-ok' : '') + '"><span class="jg-lista__punto" style="background:#fff">' + CHULO + '</span>' + porId(ADORNOS, p.adorno).nombre + '<span class="jg-lista__pre"> encima</span></li>';
    $.lista.innerHTML = s;
  }

  function pintarHud() {
    const seg = Math.ceil(ronda.restante / 1000);
    $.barra.style.transform = 'scaleX(' + Math.max(0, Math.min(1, ronda.restante / (DURACION * 1000))).toFixed(3) + ')';
    $.tiempo.textContent = seg;
    $.puntos.textContent = ronda.puntos;
    $.entregadas.textContent = ronda.entregadas;
    $.hud.classList.toggle('is-poco', ronda.estado === 'jugando' && seg <= 10);
  }

  // Vuelve a dibujar la torta. `nuevo` dice qué pieza acaba de llegar, para animar solo esa.
  function pintar(nuevo) {
    $.escena.innerHTML = tortaSVG(torta, { nuevo: nuevo, corto: modo === 'reto' });
    const texto = describir(torta);
    $.escena.setAttribute('aria-label', texto || 'Soporte de torta vacío');
    actualizarControles();
    if (modo === 'libre') {
      $.desc.textContent = texto || 'Tu torta está en blanco. Toca un sabor para poner el primer piso.';
      $.cotizar.href = wa(texto ? mensajeCotizar(torta) : '¡Hola Milagros! Quiero cotizar una torta 🎂');
      $.cotizar.classList.toggle('is-off', !texto);
      $.cotizar.setAttribute('aria-disabled', String(!texto));
    } else {
      if (ronda.estado !== 'jugando') $.desc.textContent = 'Cuando empiece la ronda, aquí verás qué lleva cada torta.';
      pintarLista();
    }
  }

  /* ---------- Jugadas ---------- */
  function ponerPiso(id) {
    if (bloqueado()) return;
    if (torta.pisos.length >= MAX_PISOS[modo]) return;
    torta.pisos.push(id);
    avisar('');
    pintar('piso');
    revisar('piso');
  }
  function ponerCubierta(id) {
    if (bloqueado() || !torta.pisos.length) return;
    torta.cubierta = torta.cubierta === id ? null : id;
    avisar('');
    pintar(torta.cubierta ? 'cubierta' : null);
    revisar('cubierta');
  }
  function ponerAdorno(id) {
    if (bloqueado() || !torta.pisos.length) return;
    torta.adorno = torta.adorno === id ? null : id;
    avisar('');
    pintar(torta.adorno ? 'adorno' : null);
    revisar('adorno');
  }
  function ponerDetalle(id) {
    if (bloqueado() || !torta.pisos.length || modo !== 'libre') return;
    const k = torta.detalles.indexOf(id);
    if (k === -1) torta.detalles.push(id); else torta.detalles.splice(k, 1);
    pintar(k === -1 ? 'detalle:' + id : null);
  }
  function quitar() {
    if (bloqueado() || !torta.pisos.length) return;
    torta.pisos.pop();
    if (!torta.pisos.length) torta = vacia();
    avisar('');
    pintar(null);
    revisar('quitar');
  }
  function limpiar() {
    if (bloqueado()) return;
    torta = vacia();
    avisar('');
    pintar(null);
  }

  /* ---------- Reto de Mili ---------- */
  function sacudir() {
    $.escena.classList.remove('is-ups');
    void $.escena.offsetWidth;   // reinicia la animación aunque se repita
    $.escena.classList.add('is-ups');
  }
  function fallo(texto) {
    ronda.limpio = false;
    ronda.racha = 0;
    avisar(texto);
    sacudir();
  }
  function revisar(accion) {
    if (modo !== 'reto' || ronda.estado !== 'jugando') return;
    const p = ronda.pedido;
    const vaBien = torta.pisos.length <= p.pisos.length && torta.pisos.every((s, i) => s === p.pisos[i]);
    if (accion === 'piso' && !vaBien) {
      fallo(torta.pisos.length > p.pisos.length ? 'Ese piso sobra: el pedido solo lleva ' + p.pisos.length + '.' : 'Ese sabor no va en ese piso: quítalo.');
    } else if (accion === 'cubierta' && torta.cubierta && torta.cubierta !== p.cubierta) {
      fallo(p.cubierta ? 'Esa no es la cubierta del pedido.' : 'Este pedido va sin cubierta: tócala otra vez.');
    } else if (accion === 'adorno' && torta.adorno && torta.adorno !== p.adorno) {
      fallo('Ese no es el adorno del pedido.');
    }
    if (igual(torta, p)) entregar();
  }

  function flotar(texto) {
    const f = document.createElement('span');
    f.className = 'jg-flota';
    f.textContent = texto;
    $.escena.parentNode.appendChild(f);
    setTimeout(() => f.remove(), 1200);
  }
  function confeti() {
    if (reduce || !$.escena.animate) return;
    const caja = $.escena.parentNode;
    const colores = ['#f7c2f0', '#ffffff', '#ffd45e', '#d93a5a', '#f08ccb', '#b9e3c6'];
    for (let i = 0; i < 24; i++) {
      const c = document.createElement('span');
      c.className = 'jg-confeti';
      c.style.background = colores[i % colores.length];
      caja.appendChild(c);
      const ang = Math.random() * Math.PI * 2;
      const lejos = 80 + Math.random() * 160;
      const x = Math.round(Math.cos(ang) * lejos);
      const y = Math.round(Math.sin(ang) * lejos - 70);
      c.animate([
        { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + x + 'px), calc(-50% + ' + y + 'px)) rotate(' + Math.round(Math.random() * 540 - 270) + 'deg)', opacity: 1, offset: 0.6 },
        { transform: 'translate(calc(-50% + ' + Math.round(x * 1.1) + 'px), calc(-50% + ' + (y + 150) + 'px)) rotate(' + Math.round(Math.random() * 720 - 360) + 'deg)', opacity: 0 }
      ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2, .7, .3, 1)' }).onfinish = () => c.remove();
    }
  }

  function entregar() {
    ronda.ocupado = true;   // el reloj descansa mientras la torta sale
    ronda.racha = ronda.limpio ? ronda.racha + 1 : 0;
    const gana = 100 + ronda.pedido.pisos.length * 20 + Math.min(Math.max(ronda.racha - 1, 0), 4) * 25;
    ronda.puntos += gana;
    ronda.entregadas += 1;
    ronda.restante = Math.min(ronda.restante + BONO * 1000, DURACION * 1000);
    pintarHud();
    pintarLista();
    avisar('');
    flotar('+' + gana + (ronda.racha > 1 ? ' · racha ×' + ronda.racha : ''));
    confeti();
    setTimeout(() => $.escena.classList.add('is-lista'), reduce ? 0 : 430);
    setTimeout(() => {
      $.escena.classList.remove('is-lista');
      ronda.ocupado = false;
      if (modo !== 'reto' || ronda.estado !== 'jugando') return;
      torta = vacia();
      nuevoPedido();
      pintar(null);
    }, reduce ? 500 : 1180);
  }

  function nuevoPedido() {
    const nivel = ronda.entregadas;
    const n = nivel < 2 ? 2 : nivel < 5 ? 3 : (Math.random() < 0.55 ? 3 : 4);
    let p;
    let intentos = 0;
    do {
      const pisos = [];
      for (let i = 0; i < n; i++) {
        let s;
        do { s = azar(SABORES).id; } while (i && s === pisos[i - 1]);   // dos pisos seguidos nunca son iguales
        pisos.push(s);
      }
      p = { pisos: pisos, cubierta: nivel >= 1 ? azar(CUBIERTAS).id : null, adorno: azar(ADORNOS).id, detalles: [] };
    } while (ronda.pedido && igual(p, ronda.pedido) && ++intentos < 6);
    ronda.pedido = p;
    ronda.limpio = true;
    $.pedidoDibujo.innerHTML = tortaSVG(p, { mini: true });
    $.pedidoTitulo.textContent = 'Pedido ' + (ronda.entregadas + 1);
    $.pedido.setAttribute('aria-label', 'Pedido ' + (ronda.entregadas + 1) + '. ' + describir(p));
    $.pedido.hidden = false;
    $.pedido.classList.remove('is-nuevo');
    void $.pedido.offsetWidth;
    $.pedido.classList.add('is-nuevo');
  }

  function tic() {
    const ahora = performance.now();
    const dt = ahora - ronda.ultimo;
    ronda.ultimo = ahora;
    if (ronda.estado !== 'jugando' || ronda.ocupado || document.hidden) return;
    ronda.restante -= Math.min(dt, 250);   // si la pestaña estuvo dormida no se descuenta de golpe
    if (ronda.restante <= 0) { ronda.restante = 0; terminar(); return; }
    pintarHud();
  }

  /* ---------- Celular: la ventana de la torta se queda fija arriba (ver css, «Vista compacta») ---------- */
  const escenario = raiz.querySelector('.juego__escenario');
  const movil = () => window.innerWidth <= 1000;

  // Lleva la pantalla al escenario, dejando `aire` píxeles libres encima.
  let encuadre = 0;
  function encuadrar(aire) {
    if (!movil()) return;
    const destino = () => {
      escenario.style.position = 'static';           // su sitio natural, sin el efecto de quedarse pegado
      let arriba = 0;                                 // offsetTop no cuenta las animaciones de entrada que estén a medias
      for (let n = escenario; n; n = n.offsetParent) arriba += n.offsetTop;
      escenario.style.position = '';
      return Math.max(0, arriba - aire);
    };
    const turno = ++encuadre;
    window.scrollTo({ top: destino(), behavior: reduce ? 'auto' : 'smooth' });
    // Si la página se acomoda mientras tanto (fotos de más arriba que terminan de cargar), se corrige el encuadre.
    // No se corrige si la persona ya está moviendo la pantalla, si la ronda cambió o si se fue lejos.
    const soltar = () => { if (turno === encuadre) encuadre++; };
    ['touchstart', 'wheel', 'keydown', 'mousedown'].forEach((ev) => window.addEventListener(ev, soltar, { once: true, passive: true }));
    [700, 1400].forEach((ms) => setTimeout(() => {
      if (turno !== encuadre) return;
      const falta = Math.abs(window.scrollY - destino());
      if (falta > 2 && falta < 200) window.scrollTo({ top: destino(), behavior: 'auto' });
    }, ms));
  }

  // Cambia el diseño sin que lo que se está tocando salte de sitio (la ventana cambia de alto según el modo).
  function sinSalto(ancla, cambio) {
    if (!movil()) { cambio(); return; }
    const antes = ancla.getBoundingClientRect().top;
    cambio();
    const salto = ancla.getBoundingClientRect().top - antes;
    if (Math.abs(salto) > 1) window.scrollBy(0, salto);
  }

  function empezar() {
    ronda.estado = 'jugando';
    ronda.puntos = 0; ronda.entregadas = 0; ronda.racha = 0; ronda.pedido = null; ronda.ocupado = false;
    ronda.restante = DURACION * 1000;
    ronda.ultimo = performance.now();
    torta = vacia();
    $.fichaTitulo.textContent = 'El pedido';
    $.telon.classList.add('is-oculto');
    raiz.classList.add('is-jugando');
    html.classList.add('is-jugando');
    nuevoPedido();
    pintar(null);
    pintarHud();
    avisar('');
    clearInterval(ronda.reloj);
    ronda.reloj = setInterval(tic, 100);
    encuadrar(6);
  }

  function soltarRonda() {
    encuadre++;                                       // cancela cualquier corrección de encuadre pendiente
    clearInterval(ronda.reloj);
    ronda.ocupado = false;
    raiz.classList.remove('is-jugando');
    html.classList.remove('is-jugando');
    $.pedido.hidden = true;
  }

  // `fuera`: la ronda se cierra sola porque la persona se fue a otra parte de la página.
  function terminar(fuera) {
    const estabaDentro = raiz.contains(document.activeElement);
    soltarRonda();
    ronda.estado = 'fin';
    const n = ronda.entregadas;
    const record = leerRecord();
    const esRecord = ronda.puntos > record;
    if (esRecord) guardarRecord(ronda.puntos);
    const rango = n >= 9 ? 'talento de vitrina' : n >= 6 ? 'manos de repostería' : n >= 3 ? 'ayudante de Mili' : n >= 1 ? 'aprendiz de repostería' : 'la cocina te espera';
    $.telonTitulo.textContent = '¡Se acabó el tiempo!';
    $.telonTexto.innerHTML = '<span class="jg-telon__num">' + n + (n === 1 ? ' torta' : ' tortas') + '</span>' +
      ronda.puntos + ' puntos · ' + rango +
      (esRecord ? '<br><strong>¡Nuevo récord!</strong>' : record ? '<br>Tu récord: ' + record + ' puntos' : '');
    $.jugar.textContent = 'Jugar otra vez';
    $.pedir.href = wa('¡Hola Milagros! Jugué a armar tortas en su página' + (n ? ' (entregué ' + n + ')' : '') + ' y ahora quiero cotizar una de verdad 🎂');
    $.pedir.hidden = false;
    $.telon.classList.remove('is-oculto');
    torta = vacia();
    avisar('');
    pintar(null);
    pintarHud();
    if (fuera === true) return;
    if (estabaDentro) $.jugar.focus({ preventScroll: true });
    encuadrar(84);                                    // el resultado a la vista, con sitio para el menú
  }

  /* ---------- Mi torta soñada ---------- */
  function sorprender() {
    if (modo !== 'libre' || animando) return;
    const n = 2 + Math.floor(Math.random() * 4);
    const plan = vacia();
    for (let i = 0; i < n; i++) {
      let s;
      do { s = azar(SABORES).id; } while (i && s === plan.pisos[i - 1]);
      plan.pisos.push(s);
    }
    plan.cubierta = azar(CUBIERTAS).id;
    plan.adorno = azar(ADORNOS).id;
    plan.detalles = DETALLES.filter(() => Math.random() < 0.45).map((d) => d.id);
    avisar('');
    if (reduce) { torta = plan; pintar(null); return; }
    animando = true;
    torta = vacia();
    pintar(null);
    let i = 0;
    const paso = () => {
      if (modo !== 'libre') { animando = false; return; }
      if (i < plan.pisos.length) { torta.pisos.push(plan.pisos[i++]); pintar('piso'); setTimeout(paso, 240); }
      else if (!torta.cubierta) { torta.cubierta = plan.cubierta; pintar('cubierta'); setTimeout(paso, 280); }
      else if (plan.detalles.length && !torta.detalles.length) { torta.detalles = plan.detalles.slice(); pintar('detalles'); setTimeout(paso, 280); }
      else { torta.adorno = plan.adorno; animando = false; pintar('adorno'); }
    };
    paso();
  }

  /* ---------- Cambio de modo ---------- */
  function ponerModo(m) {
    if (ronda.estado === 'jugando') soltarRonda();
    ronda.estado = 'espera';
    ronda.restante = DURACION * 1000; ronda.puntos = 0; ronda.entregadas = 0;
    modo = m;
    animando = false;
    torta = vacia();
    raiz.dataset.modo = m;
    modos.forEach((b) => { const on = b.dataset.modo === m; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
    soloLibre.forEach((e) => { e.hidden = m !== 'libre'; });
    $.hud.hidden = m !== 'reto';
    $.pedido.hidden = true;
    $.lista.hidden = true;
    $.desc.hidden = false;
    avisar('');
    if (m === 'reto') {
      const record = leerRecord();
      $.fichaTitulo.textContent = 'El pedido';
      $.telonTitulo.textContent = '¿Me ayudas con los pedidos?';
      $.telonTexto.textContent = 'Arma cada torta igual a la del pedido. Tienes ' + DURACION + ' segundos.' + (record ? ' Tu récord: ' + record + ' puntos.' : '');
      $.jugar.textContent = 'Jugar';
      $.pedir.hidden = true;
      $.telon.classList.remove('is-oculto');
      pintarHud();
    } else {
      $.fichaTitulo.textContent = 'Tu torta';
      $.telon.classList.add('is-oculto');
    }
    pintar(null);
  }

  /* ---------- Eventos ---------- */
  modos.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.modo !== modo) sinSalto(b.parentNode, () => ponerModo(b.dataset.modo));
  }));
  $.jugar.addEventListener('click', empezar);
  $.quitar.addEventListener('click', quitar);
  $.limpiar.addEventListener('click', limpiar);
  $.terminar.addEventListener('click', () => { if (ronda.estado === 'jugando') terminar(); });
  $.azar.addEventListener('click', sorprender);
  $.cotizar.addEventListener('click', (e) => {
    if (torta.pisos.length) return;
    e.preventDefault();
    avisar('Pon al menos un piso para cotizar tu torta.');
  });
  document.addEventListener('visibilitychange', () => { ronda.ultimo = performance.now(); });

  if ('IntersectionObserver' in window) {
    // Si la persona se va a otra sección en plena ronda, la ronda se cierra (y vuelven el menú y Mili).
    new IntersectionObserver((es) => {
      if (!es[es.length - 1].isIntersecting && ronda.estado === 'jugando') terminar(true);
    }).observe(raiz);
    // Mientras el tablero ocupa la pantalla, en celular Mili se aparta para no tapar las piezas.
    new IntersectionObserver((es) => {
      html.classList.toggle('is-en-juego', es[es.length - 1].isIntersecting);
    }, { rootMargin: '-45% 0px -45% 0px' }).observe(raiz);
  }

  ponerModo('reto');
})();
