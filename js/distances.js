import { descargarCSV } from './io.js';

export function prepararProj4() {
  try {
    if (typeof proj4 !== 'undefined') {
      proj4.defs('EPSG:31979', '+proj=utm +zone=19 +south +ellps=GRS80 +units=m +no_defs');
    }
  } catch {}
}

export function convertirWGS84A31979(lat, lon) {
  if (typeof proj4 === 'undefined') throw new Error('proj4 no disponible');
  const [E, N] = proj4('EPSG:4326', 'EPSG:31979', [lon, lat]);
  return [E, N];
}

export function construirMatrizDistancias(origenes, destinos) {
  const origenesEN = origenes.map(p => convertirWGS84A31979(p.lat, p.lon));
  const destinosEN = destinos.map(p => convertirWGS84A31979(p.lat, p.lon));
  const filas = origenesEN.length;
  const cols = destinosEN.length;
  const matriz = Array.from({ length: filas }, () => new Array(cols).fill(0));
  for (let i = 0; i < filas; i++) {
    const [eO, nO] = origenesEN[i];
    for (let j = 0; j < cols; j++) {
      const [eD, nD] = destinosEN[j];
      matriz[i][j] = Math.hypot(eO - eD, nO - nD);
    }
  }
  return matriz;
}

export function exportarMatrizCSV(origenes, destinos) {
  const matriz = construirMatrizDistancias(origenes, destinos);
  const filas = matriz.length;
  const cols = filas ? matriz[0].length : 0;
  const cabecera = ['origen_id'];
  for (let j = 1; j <= cols; j++) cabecera.push('dest' + j);
  const lineas = [cabecera.join(',')];
  for (let i = 0; i < filas; i++) {
    const fila = [String(i + 1)];
    for (let j = 0; j < cols; j++) fila.push(matriz[i][j].toFixed(3));
    lineas.push(fila.join(','));
  }
  descargarCSV('matriz_distancias.csv', lineas);
}

