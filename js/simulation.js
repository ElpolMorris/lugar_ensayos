import { descargarCSV, descargarTexto } from './io.js';

function median(valores) {
  if (!valores.length) return 0;
  const orden = [...valores].sort((a, b) => a - b);
  const m = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[m] : 0.5 * (orden[m - 1] + orden[m]);
}

export function meanDestinationDistances(matrizDistancias) {
  const filas = matrizDistancias.length; if (!filas) return [];
  const cols = matrizDistancias[0].length;
  const medias = new Array(cols).fill(0);
  for (let j = 0; j < cols; j++) {
    let suma = 0;
    for (let i = 0; i < filas; i++) suma += matrizDistancias[i][j];
    medias[j] = suma / filas;
  }
  return medias;
}

export function computeProbabilities(mediasPorDestino, conteos, { alpha = 0.2, tau = null, pmin = 0.03 } = {}) {
  if (mediasPorDestino.length !== conteos.length) throw new Error('dimensiones incompatibles');
  const md = mediasPorDestino.map(Number);
  const cc = conteos.map(Number);
  const alphaClamped = Math.min(1, Math.max(0, Number(alpha)));
  const pminClamped = Math.min(1, Math.max(0, Number(pmin)));
  let escala = tau == null ? 0.75 * median(md) : Number(tau);
  if (!(escala > 0)) {
    const promedio = md.reduce((a, b) => a + b, 0) / Math.max(1, md.length);
    escala = Math.max(1, promedio);
  }
  const utilidad = md.map(d => Math.exp(-d / escala));
  const utilidadReforzada = utilidad.map(u => u * u);
  const fairness = cc.map(c => 1.0 / (1.0 + c));
  let puntajes = utilidadReforzada.map((u, i) => u * ((1 - alphaClamped) + alphaClamped * fairness[i]));
  const suma = puntajes.reduce((a, b) => a + b, 0) || 1;
  let probs = puntajes.map(x => x / suma);

  // p_min se interpreta como cuota total de exploración aleatoria.
  if (pminClamped > 0 && probs.length > 0) {
    const base = pminClamped / probs.length;
    probs = probs.map(p => (1 - pminClamped) * p + base);
  }
  return probs;
}

function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleIndex(probabilidades, rng) {
  const u = rng ? rng() : Math.random();
  let acc = 0;
  for (let i = 0; i < probabilidades.length; i++) {
    acc += probabilidades[i];
    if (u <= acc) return i;
  }
  return probabilidades.length - 1;
}

export function simulateWeeks(matrizDistancias, semanas, { alpha = 0.2, tau = null, pmin = 0.03, seed = null, decay = 1.0 } = {}) {
  const destinos = (matrizDistancias[0] || []).length;
  const conteos = new Array(destinos).fill(0);
  const medias = meanDestinationDistances(matrizDistancias);
  const rng = seed == null ? null : mulberry32(Number(seed) >>> 0);
  const elegidos = [];
  const historialProb = [];
  const historialConteos = [];
  for (let w = 0; w < semanas; w++) {
    const probs = computeProbabilities(medias, conteos, { alpha, tau, pmin });
    historialProb.push([...probs]);
    const idx = sampleIndex(probs, rng);
    elegidos.push(idx);
    for (let j = 0; j < conteos.length; j++) conteos[j] *= decay;
    conteos[idx] += 1.0;
    historialConteos.push([...conteos]);
  }
  return { elegidos, historialProb, historialConteos };
}

export function runMultipleSimulations(matrizDistancias, semanas, { alpha = 0.2, tau = null, pmin = 0.03, seed = null, decay = 1.0 } = {}, repeticiones = 100) {
  const m = (matrizDistancias[0] || []).length;
  const acumulados = new Array(m).fill(0);
  for (let r = 0; r < repeticiones; r++) {
    const semilla = seed == null ? null : (Number(seed) + r) >>> 0;
    const { elegidos } = simulateWeeks(matrizDistancias, semanas, { alpha, tau, pmin, seed: semilla, decay });
    const conteos = new Array(m).fill(0);
    for (const k of elegidos) conteos[k]++;
    for (let j = 0; j < m; j++) acumulados[j] += conteos[j];
  }
  const promedios = acumulados.map(x => x / Math.max(1, repeticiones));
  return { promedios, repeticiones };
}

function nombreDestino(nombresDestinos, indice) {
  const n = Array.isArray(nombresDestinos) ? nombresDestinos[indice] : '';
  if (typeof n === 'string' && n.trim()) return n.trim();
  return `Lugar ${indice + 1}`;
}

function construirTablaExportacion(resultado, { alpha, pmin, tau, seed }, nombresDestinos = []) {
  const { elegidos, historialProb } = resultado;
  const semanas = elegidos.length;
  const m = historialProb[0]?.length || 0;
  const cabecera = ['week', 'selected_id', 'selected_name'];
  for (let j = 1; j <= m; j++) cabecera.push('prob_lugar_' + j);
  cabecera.push('alpha', 'p_min', 'tau', 'seed');
  const filas = [];
  for (let w = 0; w < semanas; w++) {
    const idx = elegidos[w];
    const fila = [String(w + 1), String(idx + 1), nombreDestino(nombresDestinos, idx)];
    for (let j = 0; j < m; j++) fila.push(String(historialProb[w][j]));
    fila.push(String(alpha), String(pmin), tau == null ? '' : String(tau), seed == null ? '' : String(seed));
    filas.push(fila);
  }
  return { cabecera, filas };
}

export function exportarSimulacionCSV(resultado, { alpha, pmin, tau, seed }, nombresDestinos = []) {
  const { cabecera, filas } = construirTablaExportacion(resultado, { alpha, pmin, tau, seed }, nombresDestinos);
  const lineas = [cabecera.join(',')];
  for (const fila of filas) lineas.push(fila.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(','));
  descargarCSV('schedule_history.csv', lineas);
}

export function exportarSimulacionTXT(resultado, { alpha, pmin, tau, seed }, nombresDestinos = []) {
  const { cabecera, filas } = construirTablaExportacion(resultado, { alpha, pmin, tau, seed }, nombresDestinos);
  const lineas = [cabecera.join('\t')];
  for (const fila of filas) lineas.push(fila.join('\t'));
  descargarTexto('schedule_history.txt', lineas.join('\n'));
}

export function exportarSimulacionXLSX(resultado, { alpha, pmin, tau, seed }, nombresDestinos = []) {
  const XLSX = globalThis.XLSX;
  if (!XLSX) throw new Error('No se encontró la librería XLSX.');
  const { cabecera, filas } = construirTablaExportacion(resultado, { alpha, pmin, tau, seed }, nombresDestinos);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([cabecera, ...filas]);
  XLSX.utils.book_append_sheet(wb, ws, 'Simulacion');
  XLSX.writeFile(wb, 'schedule_history.xlsx');
}
