// Tu número: 549 + código de área + número, sin 0, sin 15, sin espacios.
// Ejemplo de formato: '549351XXXXXXX'
const WHATSAPP = '5493513977714';

const $ = (id) => document.getElementById(id);
const formulario = $('formulario');
const pesos = (n) => '$' + n.toLocaleString('es-AR');

const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Cordoba' }).format(new Date());
const [anioHoy, mesHoy] = hoy.split('-').map(Number);
const primerMes = new Date(anioHoy, mesHoy - 1, 1);

let mesVisible = new Date(primerMes);
let datos = null;      // { ocupadas: Set, noDisponibles: Set }
let precios = null;
let elegida = null;    // "2026-12-18"
let cargando = true;
let mensajePendiente = '';

const clave = (a, m, d) => a + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');

function fechaLarga(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const semana = new Date(a, m - 1, d).toLocaleDateString('es-AR', { weekday: 'long' });
  return semana[0].toUpperCase() + semana.slice(1) + ' ' + iso.split('-').reverse().join('/');
}

function abrirWhatsapp(mensaje) {
  if (!WHATSAPP) {
    $('error').textContent = 'Falta configurar el número de WhatsApp en app.js.';
    return;
  }
  window.open('https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(mensaje), '_blank', 'noopener');
}

// ---------- Calendario ----------

function dibujar() {
  const anio = mesVisible.getFullYear(), mes = mesVisible.getMonth();
  const nombre = mesVisible.toLocaleDateString('es-AR', { month: 'long' });
  $('titulo').textContent = nombre[0].toUpperCase() + nombre.slice(1) + ' ' + anio;
  $('anterior').disabled = mesVisible <= primerMes;
  $('fechaElegida').textContent = elegida ? fechaLarga(elegida) : 'Seleccionala en el calendario';
  $('quitarFecha').hidden = !elegida;
  $('cargando').hidden = !cargando || !!datos;

  const grilla = $('grilla');
  grilla.innerHTML = '';
  // Sin datos no se dibujan días, para que nada parezca libre por error.
  if (!datos) return;

  for (const d of ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']) {
    const titulo = grilla.appendChild(document.createElement('span'));
    titulo.className = 'semana';
    titulo.textContent = d;
  }
  const huecos = (new Date(anio, mes, 1).getDay() + 6) % 7;
  for (let i = 0; i < huecos; i++) grilla.appendChild(document.createElement('span'));

  const total = new Date(anio, mes + 1, 0).getDate();
  for (let d = 1; d <= total; d++) {
    const fecha = clave(anio, mes, d);
    const boton = grilla.appendChild(document.createElement('button'));
    boton.type = 'button';
    boton.className = 'dia';
    boton.textContent = d;

    let estado = 'libre';
    if (fecha < hoy) estado = 'pasado';
    else if (datos.ocupadas.has(fecha)) estado = 'ocupado';
    else if (datos.noDisponibles.has(fecha)) estado = 'bloqueado';

    if (estado !== 'libre') { boton.classList.add(estado); boton.disabled = true; }
    if (fecha === hoy) boton.classList.add('hoy');
    if (fecha === elegida) boton.classList.add('elegido');
    boton.setAttribute('aria-label', fechaLarga(fecha) + ', ' + estado);
    boton.onclick = () => tocarDia(fecha);
  }
}

// Primer toque: elige el día.
function tocarDia(fecha) {
  $('error').textContent = '';
  elegida = fecha;
  dibujar();
}

// ---------- Lectura de los CSV de Google Sheets ----------

function parsearCSV(texto) {
  const filas = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else if (c !== '\r') campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

// "18/12/2026" -> "2026-12-18"
function aISO(texto) {
  const m = (texto || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : null;
}

async function leerCSV(url) {
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error(respuesta.status);
  const [cabecera, ...filas] = parsearCSV(await respuesta.text());
  const nombres = cabecera.map((c) => c.trim().toLowerCase());
  return filas.map((f) => Object.fromEntries(nombres.map((n, i) => [n, (f[i] || '').trim()])));
}

function agregarRango(desde, hasta, conjunto) {
  const [a, m, d] = desde.split('-').map(Number);
  const [a2, m2, d2] = hasta.split('-').map(Number);
  const fin = new Date(a2, m2 - 1, d2);
  for (let f = new Date(a, m - 1, d); f <= fin; f.setDate(f.getDate() + 1)) {
    conjunto.add(clave(f.getFullYear(), f.getMonth(), f.getDate()));
  }
}

async function cargarFechas() {
  try {
    const ocupadas = new Set();
    const noDisponibles = new Set();

    for (const fila of await leerCSV(CSV_RESERVAS)) {
      const iso = aISO(fila.fecha);
      if (iso) ocupadas.add(iso);
    }

    if (CSV_NO_DISPONIBLES) {
      for (const fila of await leerCSV(CSV_NO_DISPONIBLES)) {
        const desde = aISO(fila.desde);
        const hasta = aISO(fila.hasta) || desde;
        if (desde) agregarRango(desde, hasta, noDisponibles);
      }
    }

    datos = { ocupadas, noDisponibles };
    if (ocupadas.has(elegida) || noDisponibles.has(elegida)) elegida = null;
    $('aviso').textContent = '';
  } catch (e) {
    $('aviso').textContent = datos
      ? 'No se pudo actualizar. Se muestran los últimos datos cargados.'
      : 'No se pudieron cargar las fechas. Probá recargar la página.';
  }
  cargando = false
  dibujar();
}

// ---------- Formulario ----------

function calcularTotal() {
  const plan = precios?.planes.find((p) => p.horas === Number(formulario.horas.value));
  if (!plan) return null;
  return plan.precio + (formulario.fuera.value === 'si' ? precios.adicionalFueraCircunvalacion : 0);
}

function mostrarTotal() {
  const total = calcularTotal();
  $('total').textContent = total ? pesos(total) : '—';
}

async function cargarPrecios() {
  try {
    precios = await (await fetch('precios.json')).json();
    formulario.horas.add(new Option('Elegí un plan', ''));
    for (const p of precios.planes) {
      formulario.horas.add(new Option(p.horas + ' hs - ' + pesos(p.precio), p.horas));
    }
    $('notaAdicional').textContent =
      'Fuera de circunvalación tiene un costo adicional de ' + pesos(precios.adicionalFueraCircunvalacion) + '.';

    for (const p of precios.planes) {
      const tarjeta = $('tarjetas').appendChild(document.createElement('div'));
      tarjeta.className = 'tarjeta';
      tarjeta.innerHTML =
        '<span class="fila"><svg class="ico" aria-hidden="true"><use href="#i-clock"/></svg><span class="horas"></span></span>' +
        '<strong></strong>';
      tarjeta.querySelector('.horas').textContent = p.horas + ' hs';
      tarjeta.querySelector('strong').textContent = pesos(p.precio);
    }
  } catch {
    $('error').textContent = 'No se pudieron cargar los precios. Probá recargar la página.';
    $('precios').hidden = true;   
  }
}

formulario.onchange = mostrarTotal;

formulario.onsubmit = (evento) => {
  evento.preventDefault();
  $('error').textContent = '';
  const nombre = formulario.elements.nombre.value.trim();
  const zona = formulario.zona.value.trim();
  const comentarios = formulario.comentarios.value.trim();

  if (!elegida) { $('error').textContent = 'Elegí un día libre en el calendario.'; return; }
  if (!nombre || !zona || !calcularTotal()) { $('error').textContent = 'Completá nombre, zona y horas.'; return; }

  const fuera = formulario.fuera.value === 'si'
    ? 'Sí (+' + pesos(precios.adicionalFueraCircunvalacion) + ')'
    : 'No';

  mensajePendiente = [
    '👋 Hola! Quiero alquilar el equipo.',
    '',
    '📅 *Fecha:* ' + fechaLarga(elegida),
    '👤 *Nombre:* ' + nombre,
    '📍 *Zona:* ' + zona,
    '⏱️ *Horas:* ' + formulario.horas.value + ' hs',
    '🚗 *Fuera de circunvalación:* ' + fuera,
    comentarios ? '💬 *Comentarios:* ' + comentarios : null,
    '',
    '💰 *Total estimado:* ' + pesos(calcularTotal())
  ].filter((linea) => linea !== null).join('\n');

  $('resumenConfirmar').textContent = fechaLarga(elegida) + ' · ' + pesos(calcularTotal());
  $('confirmar').showModal();
};

$('cancelarEnvio').onclick = () => $('confirmar').close();
$('confirmarEnvio').onclick = () => {
  $('confirmar').close();
  abrirWhatsapp(mensajePendiente);
};
// Click en el fondo oscuro = cancelar
$('confirmar').onclick = (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); };

$('anterior').onclick = () => { mesVisible.setMonth(mesVisible.getMonth() - 1); dibujar(); };
$('siguiente').onclick = () => { mesVisible.setMonth(mesVisible.getMonth() + 1); dibujar(); };
$('quitarFecha').onclick = () => { elegida = null; dibujar(); };

let giro = 0;
$('reiniciar').onclick = () => {
  giro -= 360;
  $('reiniciar').querySelector('svg').style.transform = 'rotate(' + giro + 'deg)';
  formulario.reset();
  elegida = null;
  $('error').textContent = '';
  mostrarTotal();
  dibujar();
};

document.addEventListener('visibilitychange', () => { if (!document.hidden) cargarFechas(); });

dibujar();
cargarPrecios();
cargarFechas();
