// Centro de Santiago
const CENTRO_SANTIAGO = { lat: -33.45, lon: -70.66 };

// Estado mínimo
const estado = {
  modo: 'ninguno',
  origenes: [],  // {lat, lon}
  destinos: [],  // {lat, lon}
  capaOrigenes: null,
  capaDestinos: null,
  mapa: null,
};

// Inicializar mapa Leaflet
function inicializarMapa() {
  const mapa = L.map('mapa').setView([CENTRO_SANTIAGO.lat, CENTRO_SANTIAGO.lon], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(mapa);
  estado.mapa = mapa;
  estado.capaOrigenes = L.layerGroup().addTo(mapa);
  estado.capaDestinos = L.layerGroup().addTo(mapa);

  mapa.on('click', (evento) => {
    if (estado.modo === 'ninguno') return;
    const { lat, lng } = evento.latlng;
    if (estado.modo === 'origen') {
      agregarPunto('origen', lat, lng);
    } else if (estado.modo === 'destino') {
      agregarPunto('destino', lat, lng);
    }
  });
}

// Agregar punto y dibujar
function agregarPunto(tipo, lat, lon) {
  if (tipo === 'origen') {
    estado.origenes.push({ lat, lon });
    L.circleMarker([lat, lon], { radius: 5, color: '#e74c3c', fillColor: '#e74c3c', fillOpacity: 0.9 })
      .bindTooltip(`Origen ${estado.origenes.length}`)
      .addTo(estado.capaOrigenes);
  } else {
    estado.destinos.push({ lat, lon });
    L.circleMarker([lat, lon], { radius: 6, color: '#27ae60', fillColor: '#27ae60', fillOpacity: 0.9 })
      .bindTooltip(`Destino ${estado.destinos.length}`)
      .addTo(estado.capaDestinos);
  }
  actualizarInfo();
}

// Redibujar capas completas desde el estado
function redibujarCapas() {
  if (!estado.mapa) return;
  estado.capaOrigenes.clearLayers();
  estado.capaDestinos.clearLayers();
  for (const p of estado.origenes) {
    L.circleMarker([p.lat, p.lon], { radius: 5, color: '#e74c3c', fillColor: '#e74c3c', fillOpacity: 0.9 })
      .bindTooltip('Origen')
      .addTo(estado.capaOrigenes);
  }
  for (const p of estado.destinos) {
    L.circleMarker([p.lat, p.lon], { radius: 6, color: '#27ae60', fillColor: '#27ae60', fillOpacity: 0.9 })
      .bindTooltip('Destino')
      .addTo(estado.capaDestinos);
  }
}

// Leer archivo GeoJSON y devolver lista de {lat, lon}
async function leerGeoJSON(archivo) {
  const texto = await archivo.text();
  let data;
  try { data = JSON.parse(texto); } catch { throw new Error('JSON inválido'); }
  const puntos = [];
  if (!data) throw new Error('Contenido vacío');
  if (Array.isArray(data)) {
    for (const item of data) {
      if (Array.isArray(item) && item.length >= 2) {
        const [lon, lat] = item; if (isFinite(lat) && isFinite(lon)) puntos.push({ lat: Number(lat), lon: Number(lon) });
      }
    }
  } else if (data.type === 'FeatureCollection' && Array.isArray(data.features)) {
    for (const f of data.features) {
      if (!f || f.type !== 'Feature') continue;
      const g = f.geometry; if (!g || g.type !== 'Point') continue;
      const [lon, lat] = g.coordinates || []; if (isFinite(lat) && isFinite(lon)) puntos.push({ lat: Number(lat), lon: Number(lon) });
    }
  } else if (data.type === 'Feature' && data.geometry) {
    const g = data.geometry; if (g.type === 'Point') {
      const [lon, lat] = g.coordinates || []; if (isFinite(lat) && isFinite(lon)) puntos.push({ lat: Number(lat), lon: Number(lon) });
    }
  } else {
    throw new Error('Estructura GeoJSON no soportada');
  }
  if (!puntos.length) throw new Error('No se encontraron puntos');
  return puntos;
}

// Limpiar capas y estado
function limpiar(tipo) {
  if (tipo === 'origenes' || tipo === 'todo') {
    estado.origenes = [];
    estado.capaOrigenes.clearLayers();
  }
  if (tipo === 'destinos' || tipo === 'todo') {
    estado.destinos = [];
    estado.capaDestinos.clearLayers();
  }
  actualizarInfo();
}

// Actualizar panel de información
function actualizarInfo() {
  const contador = document.getElementById('contador');
  const cuerpo = document.getElementById('tabla-puntos');
  contador.textContent = `Orígenes: ${estado.origenes.length} | Destinos: ${estado.destinos.length}`;
  const filas = [];
  let indice = 1;
  for (const p of estado.origenes) filas.push(filaHTML(indice++, 'Origen', p.lat, p.lon));
  for (const p of estado.destinos) filas.push(filaHTML(indice++, 'Destino', p.lat, p.lon));
  cuerpo.innerHTML = filas.join('');
}
function filaHTML(indice, tipo, lat, lon) {
  return `<tr><td>${indice}</td><td>${tipo}</td><td>${lat.toFixed(6)}</td><td>${lon.toFixed(6)}</td></tr>`;
}

// UI: modo de agregado
function inicializarControles() {
  document.querySelectorAll('input[name="modo"]').forEach((input) => {
    input.addEventListener('change', () => {
      estado.modo = document.querySelector('input[name="modo"]:checked').value;
    });
  });
  document.getElementById('btn-limpiar-origenes').addEventListener('click', () => limpiar('origenes'));
  document.getElementById('btn-limpiar-destinos').addEventListener('click', () => limpiar('destinos'));
  document.getElementById('btn-limpiar-todo').addEventListener('click', () => limpiar('todo'));

  // Importar GeoJSON
  const inputOrigenes = document.getElementById('archivo-origenes');
  const inputDestinos = document.getElementById('archivo-destinos');
  if (inputOrigenes) inputOrigenes.addEventListener('change', async (ev) => {
    const archivo = ev.target.files && ev.target.files[0]; if (!archivo) return;
    try {
      const puntos = await leerGeoJSON(archivo);
      estado.origenes = puntos;
      redibujarCapas();
      actualizarInfo();
    } catch (e) { alert('No se pudo cargar orígenes: ' + e.message); }
  });
  if (inputDestinos) inputDestinos.addEventListener('change', async (ev) => {
    const archivo = ev.target.files && ev.target.files[0]; if (!archivo) return;
    try {
      const puntos = await leerGeoJSON(archivo);
      estado.destinos = puntos;
      redibujarCapas();
      actualizarInfo();
    } catch (e) { alert('No se pudo cargar destinos: ' + e.message); }
  });

  // Ingresar por formulario
  const btnAgregarForm = document.getElementById('btn-agregar-form');
  if (btnAgregarForm) btnAgregarForm.addEventListener('click', () => {
    const tipo = (document.getElementById('form-tipo')?.value || 'origen');
    const lat = parseFloat(document.getElementById('form-lat')?.value);
    const lon = parseFloat(document.getElementById('form-lon')?.value);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) { alert('Ingresa lat y lon válidos'); return; }
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) { alert('Rangos válidos: lat [-90,90], lon [-180,180]'); return; }
    agregarPunto(tipo === 'destino' ? 'destino' : 'origen', lat, lon);
    try { estado.mapa && estado.mapa.panTo([lat, lon]); } catch {}
    // limpiar inputs opcional
    // document.getElementById('form-lat').value = ''; document.getElementById('form-lon').value = '';
  });
}

// Inicio
window.addEventListener('DOMContentLoaded', () => {
  inicializarMapa();
  inicializarControles();
  actualizarInfo();
});

// ===== Distancias y exportación =====
// Definir EPSG:31979 para convertir WGS84 -> coordenadas cartesianas (metros)
try { if (typeof proj4 !== 'undefined') { proj4.defs('EPSG:31979', '+proj=utm +zone=19 +south +ellps=GRS80 +units=m +no_defs'); } } catch {}

function convertirWGS84A31979(lat, lon) {
  if (typeof proj4 === 'undefined') throw new Error('proj4 no disponible');
  const [E, N] = proj4('EPSG:4326', 'EPSG:31979', [lon, lat]);
  return [E, N];
}

function construirMatrizDistancias(origenes, destinos) {
  // transformar a cartesianas
  const origenesEN = origenes.map(p => convertirWGS84A31979(p.lat, p.lon));
  const destinosEN = destinos.map(p => convertirWGS84A31979(p.lat, p.lon));
  const filas = origenesEN.length;
  const cols = destinosEN.length;
  const matriz = Array.from({ length: filas }, () => new Array(cols).fill(0));
  for (let i = 0; i < filas; i++) {
    const [eO, nO] = origenesEN[i];
    for (let j = 0; j < cols; j++) {
      const [eD, nD] = destinosEN[j];
      const dE = eO - eD;
      const dN = nO - nD;
      matriz[i][j] = Math.hypot(dE, dN);
    }
  }
  return matriz;
}

function descargarCSV(nombre, lineas) {
  const blob = new Blob([lineas.join('\n')], { type: 'text/csv;charset=utf-8' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = nombre;
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
}

function exportarMatrizCSV() {
  if (!estado.origenes.length || !estado.destinos.length) {
    alert('Agrega al menos un origen y un destino.');
    return;
  }
  let matriz;
  try {
    matriz = construirMatrizDistancias(estado.origenes, estado.destinos);
  } catch (e) {
    alert('Error al convertir coordenadas: ' + e.message);
    return;
  }
  const filas = matriz.length;
  const cols = matriz[0].length;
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

function descargarGeoJSON(nombre, features) {
  const geojson = { type: 'FeatureCollection', features };
  const blob = new Blob([JSON.stringify(geojson)], { type: 'application/geo+json' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = nombre;
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
}

function exportarOrigenesGeoJSON() {
  const features = estado.origenes.map((p, idx) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    properties: { tipo: 'origen', id: idx + 1 },
  }));
  descargarGeoJSON('origenes.geojson', features);
}

function exportarDestinosGeoJSON() {
  const features = estado.destinos.map((p, idx) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    properties: { tipo: 'destino', id: idx + 1 },
  }));
  descargarGeoJSON('destinos.geojson', features);
}

// Botones exportar
window.addEventListener('DOMContentLoaded', () => {
  const btnMatriz = document.getElementById('btn-exportar-matriz');
  const btnOri = document.getElementById('btn-exportar-origenes');
  const btnDes = document.getElementById('btn-exportar-destinos');
  if (btnMatriz) btnMatriz.addEventListener('click', exportarMatrizCSV);
  if (btnOri) btnOri.addEventListener('click', exportarOrigenesGeoJSON);
  if (btnDes) btnDes.addEventListener('click', exportarDestinosGeoJSON);
});
