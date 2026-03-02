import { state } from './js/state.js';
import { inicializarMapa, redibujarCapas, dibujarMarcador, enfocarDestino, limpiarEnfoqueDestino } from './js/map.js';
import { leerGeoJSON, descargarGeoJSON } from './js/io.js';
import { prepararProj4, exportarMatrizCSV, construirMatrizDistancias } from './js/distances.js';
import {
  simulateWeeks,
  exportarSimulacionCSV,
  exportarSimulacionTXT,
  exportarSimulacionXLSX,
  runMultipleSimulations,
  meanDestinationDistances
} from './js/simulation.js';

let ultimoResultado = null;
let ultimoMulti = null;
let ultimoRuns = 1;

function median(valores) {
  if (!valores.length) return 0;
  const orden = [...valores].sort((a, b) => a - b);
  const m = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[m] : 0.5 * (orden[m - 1] + orden[m]);
}

function formatearMetros(v) {
  if (!Number.isFinite(v) || v <= 0) return '-';
  if (v >= 1000) return `${(v / 1000).toFixed(1)} km`;
  return `${Math.round(v)} m`;
}

function escaparAtributo(valor = '') {
  return String(valor)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function nombreDestinoPlano(indice) {
  const custom = state.destinos[indice]?.nombre;
  if (typeof custom === 'string' && custom.trim()) return custom.trim();
  return `Lugar ${indice + 1}`;
}

function etiquetaDestino(indice) {
  const custom = state.destinos[indice]?.nombre;
  if (typeof custom === 'string' && custom.trim()) return `${custom.trim()} (Lugar ${indice + 1})`;
  return `Lugar ${indice + 1}`;
}

function obtenerNombresDestinoParaExportar() {
  return state.destinos.map((_, idx) => nombreDestinoPlano(idx));
}

function normalizarDestino(p) {
  return {
    lat: Number(p.lat),
    lon: Number(p.lon),
    nombre: typeof p.nombre === 'string' ? p.nombre.trim() : '',
  };
}

function calcularRecomendacionesTau() {
  if (!state.origenes.length || !state.destinos.length) {
    return { auto: 2000, bajo: 1200, alto: 3600 };
  }
  try {
    const matriz = construirMatrizDistancias(state.origenes, state.destinos);
    const medias = meanDestinationDistances(matriz);
    const mediana = median(medias);
    if (!(mediana > 0)) return { auto: 2000, bajo: 1200, alto: 3600 };
    const auto = Math.max(100, 0.75 * mediana);
    const bajo = Math.max(100, auto * 0.6);
    const alto = Math.max(bajo + 50, auto * 1.8);
    return { auto, bajo, alto };
  } catch {
    return { auto: 2000, bajo: 1200, alto: 3600 };
  }
}

function actualizarAyudaTau() {
  const ayuda = document.getElementById('sim-tau-ayuda');
  if (!ayuda) return;
  const base = 'Tau se mide en metros. Menor tau = más preferencia por lugares cercanos. Mayor tau = más permisivo con lugares lejanos. Guía general: 500-1500 m (fuerte cercanía), 1500-4000 m (equilibrado), más de 4000 m (suave).';
  const rec = calcularRecomendacionesTau();
  ayuda.textContent = `${base} Con tus datos: automático ≈ ${formatearMetros(rec.auto)}. Prueba entre ${formatearMetros(rec.bajo)} y ${formatearMetros(rec.alto)}.`;
}

function actualizarFilasDestinoSeleccionado(indice = null) {
  const hayIndiceValido = Number.isInteger(indice) && indice >= 0 && indice < state.destinos.length;
  document.querySelectorAll('tr[data-destino-index]').forEach((fila) => {
    const filaIndice = Number(fila.dataset.destinoIndex);
    fila.classList.toggle('fila-activa', hayIndiceValido && filaIndice === indice);
  });
}

function filaHTML(idMapa, tipo, nombre, lat, lon, destinoIndex = null) {
  const attrs = destinoIndex == null ? '' : ` class="fila-clickable" data-destino-index="${destinoIndex}"`;
  const nombreCell = destinoIndex == null
    ? '<td>-</td>'
    : `<td><input type="text" data-destino-index="${destinoIndex}" value="${escaparAtributo(nombre)}" placeholder="Lugar ${destinoIndex + 1}" /></td>`;
  return `<tr${attrs}><td>${idMapa}</td><td>${tipo}</td>${nombreCell}<td>${lat.toFixed(6)}</td><td>${lon.toFixed(6)}</td></tr>`;
}

function actualizarInfo() {
  const contador = document.getElementById('contador');
  const cuerpo = document.getElementById('tabla-puntos');
  contador.textContent = `Hogares: ${state.origenes.length} | Lugares de ensayo: ${state.destinos.length}`;
  const filas = [];
  for (let i = 0; i < state.origenes.length; i++) {
    const p = state.origenes[i];
    filas.push(filaHTML(`Hogar ${i + 1}`, 'Hogar participante', '', p.lat, p.lon));
  }
  for (let j = 0; j < state.destinos.length; j++) {
    const p = state.destinos[j];
    filas.push(filaHTML(`Lugar ${j + 1}`, 'Lugar de ensayo', p.nombre || '', p.lat, p.lon, j));
  }
  cuerpo.innerHTML = filas.join('');
  actualizarFilasDestinoSeleccionado(state.destinoResaltado);
  actualizarAyudaTau();
}

function rerenderizarResultadosSiExisten() {
  if (!ultimoResultado) return;
  renderizarSimulacion(ultimoResultado.res);
  if (ultimoMulti) renderizarMultiSim(ultimoResultado.res, ultimoMulti, ultimoRuns);
}

function agregarPuntoEstado(tipo, lat, lon) {
  if (tipo === 'origen') {
    state.origenes.push({ lat, lon });
  } else {
    state.destinos.push({ lat, lon, nombre: '' });
  }
  dibujarMarcador(tipo, lat, lon);
  actualizarInfo();
}

function limpiar(tipo) {
  if (tipo === 'origenes' || tipo === 'todo') state.origenes = [];
  if (tipo === 'destinos' || tipo === 'todo') state.destinos = [];
  redibujarCapas();
  limpiarEnfoqueDestino();
  actualizarFilasDestinoSeleccionado();
  actualizarInfo();
  rerenderizarResultadosSiExisten();
}

function exportarOrigenesGeoJSON() {
  const features = state.origenes.map((p, idx) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { tipo: 'origen', id: idx + 1 }
  }));
  descargarGeoJSON('origenes.geojson', features);
}

function exportarDestinosGeoJSON() {
  const features = state.destinos.map((p, idx) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    properties: { tipo: 'destino', id: idx + 1, nombre: nombreDestinoPlano(idx) }
  }));
  descargarGeoJSON('destinos.geojson', features);
}

function setInputValue(id, value) {
  const el = document.getElementById(id);
  if (!el) return;
  el.value = String(value);
}

function aplicarPresetSimulacion(tipo) {
  const rec = calcularRecomendacionesTau();
  let alpha = 0.2;
  let pmin = 0.03;
  let tau = rec.auto;
  if (tipo === 'distancia-estricta') {
    alpha = 0.0;
    pmin = 0.0;
    tau = rec.bajo * 0.8;
  } else if (tipo === 'aleatoriedad') {
    alpha = 0.5;
    pmin = 1.0;
    tau = rec.alto;
  } else if (tipo === 'distancia-fuerte') {
    alpha = 0.2;
    pmin = 0.03;
    tau = rec.bajo;
  } else if (tipo === 'distancia-debil') {
    alpha = 0.75;
    pmin = 0.12;
    tau = rec.alto;
  }
  setInputValue('sim-alpha', alpha.toFixed(2));
  setInputValue('sim-pmin', pmin.toFixed(3));
  setInputValue('sim-tau', Math.round(Math.max(100, tau)));
}

function inicializarPresets() {
  const defs = [
    ['preset-distancia-estricta', 'distancia-estricta'],
    ['preset-aleatoriedad', 'aleatoriedad'],
    ['preset-distancia-fuerte', 'distancia-fuerte'],
    ['preset-distancia-debil', 'distancia-debil'],
  ];
  defs.forEach(([id, tipo]) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', () => aplicarPresetSimulacion(tipo));
  });
}

function inicializarModalFormula() {
  const abrir = document.getElementById('btn-ver-formula');
  const cerrar = document.getElementById('btn-cerrar-formula');
  const modal = document.getElementById('modal-formula');
  if (!abrir || !cerrar || !modal) return;
  const close = () => {
    modal.classList.remove('visible');
    modal.setAttribute('aria-hidden', 'true');
  };
  abrir.addEventListener('click', () => {
    modal.classList.add('visible');
    modal.setAttribute('aria-hidden', 'false');
  });
  cerrar.addEventListener('click', close);
  modal.addEventListener('click', (ev) => {
    if (ev.target === modal) close();
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && modal.classList.contains('visible')) close();
  });
}

function inicializarInteraccionTablas() {
  const tablaPuntos = document.getElementById('tabla-puntos');
  if (tablaPuntos) {
    tablaPuntos.addEventListener('change', (ev) => {
      const input = ev.target.closest('input[data-destino-index]');
      if (!input) return;
      const indice = Number(input.dataset.destinoIndex);
      if (!Number.isInteger(indice) || indice < 0 || indice >= state.destinos.length) return;
      state.destinos[indice].nombre = input.value.trim();
      const previo = state.destinoResaltado;
      redibujarCapas();
      if (Number.isInteger(previo)) enfocarDestino(previo, { centrar: false });
      actualizarInfo();
      rerenderizarResultadosSiExisten();
    });

    tablaPuntos.addEventListener('click', (ev) => {
      if (ev.target.closest('input[data-destino-index]')) return;
      const fila = ev.target.closest('tr[data-destino-index]');
      if (!fila) return;
      const indice = Number(fila.dataset.destinoIndex);
      if (!Number.isInteger(indice)) return;
      enfocarDestino(indice);
      actualizarFilasDestinoSeleccionado(indice);
    });
  }

  const simBody = document.getElementById('sim-body');
  if (simBody) {
    simBody.addEventListener('click', (ev) => {
      const fila = ev.target.closest('tr[data-elegido-index]');
      if (!fila) return;
      const indice = Number(fila.dataset.elegidoIndex);
      if (!Number.isInteger(indice)) return;
      simBody.querySelectorAll('tr').forEach((tr) => tr.classList.remove('fila-activa'));
      fila.classList.add('fila-activa');
      enfocarDestino(indice);
      actualizarFilasDestinoSeleccionado(indice);
    });
  }

  const simBodyMulti = document.getElementById('sim-body-multi');
  if (simBodyMulti) {
    simBodyMulti.addEventListener('click', (ev) => {
      const fila = ev.target.closest('tr[data-destino-index]');
      if (!fila) return;
      const indice = Number(fila.dataset.destinoIndex);
      if (!Number.isInteger(indice)) return;
      enfocarDestino(indice);
      actualizarFilasDestinoSeleccionado(indice);
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  prepararProj4();
  inicializarMapa(
    (tipo, lat, lon) => agregarPuntoEstado(tipo, lat, lon),
    (indice) => actualizarFilasDestinoSeleccionado(indice)
  );
  inicializarTooltips();
  inicializarInteraccionTablas();
  inicializarPresets();
  inicializarModalFormula();

  document.querySelectorAll('input[name="modo"]').forEach((input) => {
    input.addEventListener('change', () => {
      state.modo = document.querySelector('input[name="modo"]:checked').value;
    });
  });

  document.getElementById('btn-limpiar-origenes').addEventListener('click', () => limpiar('origenes'));
  document.getElementById('btn-limpiar-destinos').addEventListener('click', () => limpiar('destinos'));
  document.getElementById('btn-limpiar-todo').addEventListener('click', () => limpiar('todo'));

  const inputOrigenes = document.getElementById('archivo-origenes');
  const inputDestinos = document.getElementById('archivo-destinos');
  if (inputOrigenes) inputOrigenes.addEventListener('change', async (ev) => {
    const archivo = ev.target.files && ev.target.files[0]; if (!archivo) return;
    try {
      const puntos = await leerGeoJSON(archivo);
      state.origenes = puntos.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) }));
      redibujarCapas(); actualizarInfo(); rerenderizarResultadosSiExisten();
    } catch (e) { alert('No se pudo cargar hogares: ' + e.message); }
  });
  if (inputDestinos) inputDestinos.addEventListener('change', async (ev) => {
    const archivo = ev.target.files && ev.target.files[0]; if (!archivo) return;
    try {
      const puntos = await leerGeoJSON(archivo);
      state.destinos = puntos.map((p) => normalizarDestino(p));
      redibujarCapas(); actualizarInfo(); rerenderizarResultadosSiExisten();
    } catch (e) { alert('No se pudo cargar lugares de ensayo: ' + e.message); }
  });

  const btnAgregarForm = document.getElementById('btn-agregar-form');
  if (btnAgregarForm) btnAgregarForm.addEventListener('click', () => {
    const tipo = (document.getElementById('form-tipo')?.value || 'origen');
    const lat = parseFloat(document.getElementById('form-lat')?.value);
    const lon = parseFloat(document.getElementById('form-lon')?.value);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) { alert('Ingresa latitud y longitud válidas.'); return; }
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) { alert('Rangos válidos: latitud [-90,90], longitud [-180,180].'); return; }
    agregarPuntoEstado(tipo === 'destino' ? 'destino' : 'origen', lat, lon);
    try { state.mapa && state.mapa.panTo([lat, lon]); } catch {}
  });

  document.getElementById('btn-exportar-matriz').addEventListener('click', () => {
    if (!state.origenes.length || !state.destinos.length) { alert('Agrega al menos un hogar y un lugar de ensayo.'); return; }
    try { exportarMatrizCSV(state.origenes, state.destinos); } catch (e) { alert('Error exportando matriz: ' + e.message); }
  });
  document.getElementById('btn-exportar-origenes').addEventListener('click', exportarOrigenesGeoJSON);
  document.getElementById('btn-exportar-destinos').addEventListener('click', exportarDestinosGeoJSON);

  document.getElementById('btn-simular').addEventListener('click', () => {
    if (!state.origenes.length || !state.destinos.length) { alert('Primero agrega hogares y lugares de ensayo.'); return; }
    const semanas = Math.max(1, Number(document.getElementById('sim-semanas').value));
    const alpha = Number(document.getElementById('sim-alpha').value);
    const pmin = Number(document.getElementById('sim-pmin').value);
    const tauStr = document.getElementById('sim-tau').value;
    const tau = tauStr === '' ? null : Number(tauStr);
    const seedStr = document.getElementById('sim-seed').value;
    const seed = seedStr === '' ? null : Number(seedStr);
    const runs = Math.max(1, Number(document.getElementById('sim-runs').value || 1));

    let matriz;
    try { matriz = construirMatrizDistancias(state.origenes, state.destinos); } catch (e) { alert('Error construyendo matriz: ' + e.message); return; }
    limpiarEnfoqueDestino();
    actualizarFilasDestinoSeleccionado();
    const res = simulateWeeks(matriz, semanas, { alpha, pmin, tau, seed });
    ultimoResultado = { res, params: { alpha, pmin, tau, seed } };
    renderizarSimulacion(res);
    try {
      const multi = runMultipleSimulations(matriz, semanas, { alpha, pmin, tau, seed }, runs);
      ultimoMulti = multi;
      ultimoRuns = runs;
      renderizarMultiSim(res, multi, runs);
    } catch (e) {
      ultimoMulti = null;
      console.warn('Multi-sim falló:', e);
    }
    ['btn-exportar-simulacion-csv', 'btn-exportar-simulacion-txt', 'btn-exportar-simulacion-xlsx'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.disabled = false;
    });
  });

  document.getElementById('btn-exportar-simulacion-csv').addEventListener('click', () => {
    if (!ultimoResultado) return;
    exportarSimulacionCSV(ultimoResultado.res, ultimoResultado.params, obtenerNombresDestinoParaExportar());
  });
  document.getElementById('btn-exportar-simulacion-txt').addEventListener('click', () => {
    if (!ultimoResultado) return;
    exportarSimulacionTXT(ultimoResultado.res, ultimoResultado.params, obtenerNombresDestinoParaExportar());
  });
  document.getElementById('btn-exportar-simulacion-xlsx').addEventListener('click', () => {
    if (!ultimoResultado) return;
    try {
      exportarSimulacionXLSX(ultimoResultado.res, ultimoResultado.params, obtenerNombresDestinoParaExportar());
    } catch (e) {
      alert('No se pudo exportar XLSX: ' + e.message);
    }
  });

  actualizarInfo();
});

function renderizarSimulacion({ elegidos, historialProb }) {
  const m = historialProb[0]?.length || 0;
  const conteos = new Array(m).fill(0);
  for (const k of elegidos) conteos[k]++;
  const resumenDiv = document.getElementById('sim-resumen');
  const partes = [];
  for (let j = 0; j < m; j++) partes.push(`${etiquetaDestino(j)}: ${conteos[j]}`);
  resumenDiv.textContent = 'Veces que fue elegido cada lugar: ' + partes.join(' | ');

  const thead = document.getElementById('sim-head');
  const tbody = document.getElementById('sim-body');
  const cols = ['Semana', 'Lugar elegido'].concat(Array.from({ length: m }, (_, j) => `Prob. L${j + 1}`));
  thead.innerHTML = '<tr>' + cols.map(c => `<th>${c}</th>`).join('') + '</tr>';
  const filas = [];
  for (let w = 0; w < elegidos.length; w++) {
    const row = [`${w + 1}`, etiquetaDestino(elegidos[w])];
    for (let j = 0; j < m; j++) row.push(historialProb[w][j].toFixed(3));
    filas.push(`<tr class="fila-clickable" data-elegido-index="${elegidos[w]}">` + row.map(v => `<td>${v}</td>`).join('') + '</tr>');
  }
  tbody.innerHTML = filas.join('');
}

let graficoSim = null;
function renderizarMultiSim(single, multi, runs) {
  const { elegidos, historialProb } = single;
  const m = historialProb[0]?.length || 0;
  const countsSingle = new Array(m).fill(0);
  for (const k of elegidos) countsSingle[k]++;
  const avgCounts = multi.promedios || new Array(m).fill(0);
  const resumen = document.getElementById('sim-resumen-multi');
  resumen.textContent = `Promedio de veces elegido en ${runs} simulaciones: ` + avgCounts.map((v, j) => `${etiquetaDestino(j)}=${v.toFixed(2)}`).join(' | ');

  const thead = document.getElementById('sim-head-multi');
  const tbody = document.getElementById('sim-body-multi');
  thead.innerHTML = '<tr><th>Lugar</th><th>Promedio de veces elegido</th></tr>';
  tbody.innerHTML = avgCounts
    .map((v, j) => `<tr class="fila-clickable" data-destino-index="${j}"><td>${etiquetaDestino(j)}</td><td>${v.toFixed(3)}</td></tr>`)
    .join('');
  actualizarFilasDestinoSeleccionado(state.destinoResaltado);

  try {
    const ctx = document.getElementById('sim-chart');
    if (!ctx) return;
    const labels = Array.from({ length: m }, (_, j) => nombreDestinoPlano(j));
    const data = {
      labels,
      datasets: [
        { label: 'Una simulación', data: countsSingle, backgroundColor: 'rgba(231, 76, 60, 0.7)' },
        { label: `Promedio (${runs})`, data: avgCounts, backgroundColor: 'rgba(39, 174, 96, 0.7)' },
      ]
    };
    if (graficoSim) { graficoSim.destroy(); graficoSim = null; }
    graficoSim = new Chart(ctx, {
      type: 'bar',
      data,
      options: {
        responsive: true,
        scales: { x: { stacked: false }, y: { beginAtZero: true } },
        plugins: { legend: { labels: { color: '#e6e6e6' } } }
      }
    });
  } catch (e) { console.warn('No se pudo graficar:', e); }
}

function inicializarTooltips() {
  const tooltip = document.getElementById('global-tooltip');
  if (!tooltip) return;
  function showFor(el) {
    const inner = el.querySelector('.info-pop');
    if (!inner) return;
    tooltip.textContent = inner.textContent;
    tooltip.style.display = 'block';
    tooltip.setAttribute('aria-hidden', 'false');
    const rect = el.getBoundingClientRect();
    const margin = 8;
    const maxW = Math.min(320, window.innerWidth - 2 * margin);
    tooltip.style.maxWidth = maxW + 'px';
    tooltip.style.left = '0px'; tooltip.style.top = '0px';
    const desiredLeft = rect.right + margin;
    const desiredTop = rect.top;
    requestAnimationFrame(() => {
      const tw = tooltip.offsetWidth;
      const th = tooltip.offsetHeight;
      let x = desiredLeft;
      let y = desiredTop;
      if (x + tw + margin > window.innerWidth) x = Math.max(margin, rect.left - tw - margin);
      if (y + th + margin > window.innerHeight) y = Math.max(margin, window.innerHeight - th - margin);
      tooltip.style.left = x + 'px';
      tooltip.style.top = y + 'px';
    });
  }
  function hide() {
    tooltip.style.display = 'none';
    tooltip.setAttribute('aria-hidden', 'true');
  }
  document.querySelectorAll('.info-wrap').forEach((el) => {
    el.addEventListener('mouseenter', () => showFor(el));
    el.addEventListener('mouseleave', hide);
    el.addEventListener('focusin', () => showFor(el));
    el.addEventListener('focusout', hide);
  });
}
