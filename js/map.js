import { state, CENTRO_SANTIAGO } from './state.js';

function estiloOrigen() {
  return { radius: 5, color: '#e74c3c', fillColor: '#e74c3c', fillOpacity: 0.9, weight: 1 };
}

function estiloDestino(resaltado = false) {
  if (resaltado) {
    return { radius: 8, color: '#f1c40f', fillColor: '#f1c40f', fillOpacity: 0.95, weight: 2 };
  }
  return { radius: 6, color: '#27ae60', fillColor: '#27ae60', fillOpacity: 0.9, weight: 1 };
}

function etiquetaDestino(indice) {
  const custom = state.destinos[indice]?.nombre;
  if (typeof custom === 'string' && custom.trim()) return `${custom.trim()} (Lugar ${indice + 1})`;
  return `Lugar ${indice + 1}`;
}

export function inicializarMapa(onPointAdded, onDestinationSelected) {
  const mapa = L.map('mapa').setView([CENTRO_SANTIAGO.lat, CENTRO_SANTIAGO.lon], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(mapa);
  state.mapa = mapa;
  state.capaOrigenes = L.layerGroup().addTo(mapa);
  state.capaDestinos = L.layerGroup().addTo(mapa);
  state.onDestinoSeleccionado = typeof onDestinationSelected === 'function' ? onDestinationSelected : null;

  mapa.on('click', (evento) => {
    if (state.modo === 'ninguno') return;
    const { lat, lng } = evento.latlng;
    const tipo = state.modo === 'destino' ? 'destino' : 'origen';
    if (typeof onPointAdded === 'function') onPointAdded(tipo, lat, lng);
  });
}

export function dibujarMarcador(tipo, lat, lon) {
  if (tipo === 'origen') {
    const indice = state.marcadoresOrigenes.length;
    const marcador = L.circleMarker([lat, lon], estiloOrigen())
      .bindTooltip(`Hogar ${indice + 1}`)
      .addTo(state.capaOrigenes);
    state.marcadoresOrigenes.push(marcador);
  } else {
    const indice = state.marcadoresDestinos.length;
    const marcador = L.circleMarker([lat, lon], estiloDestino(false))
      .bindTooltip(etiquetaDestino(indice), {
        permanent: true,
        direction: 'top',
        className: 'dest-label',
      })
      .addTo(state.capaDestinos);
    marcador.on('click', () => {
      enfocarDestino(indice, { centrar: false });
      if (typeof state.onDestinoSeleccionado === 'function') state.onDestinoSeleccionado(indice);
    });
    state.marcadoresDestinos.push(marcador);
  }
}

function limpiarResaltadoDestino() {
  if (state.destinoResaltado == null) return;
  const marcador = state.marcadoresDestinos[state.destinoResaltado];
  if (marcador) marcador.setStyle(estiloDestino(false));
  state.destinoResaltado = null;
}

export function enfocarDestino(indice, { centrar = true } = {}) {
  if (!Number.isInteger(indice) || indice < 0 || indice >= state.marcadoresDestinos.length) return;
  if (state.destinoResaltado !== indice) {
    limpiarResaltadoDestino();
    const marcador = state.marcadoresDestinos[indice];
    marcador.setStyle(estiloDestino(true));
    state.destinoResaltado = indice;
  }
  const marcador = state.marcadoresDestinos[indice];
  if (!marcador) return;
  marcador.openTooltip();
  if (centrar && state.mapa) state.mapa.panTo(marcador.getLatLng());
}

export function limpiarEnfoqueDestino() {
  limpiarResaltadoDestino();
}

export function redibujarCapas() {
  if (!state.mapa) return;
  state.capaOrigenes.clearLayers();
  state.capaDestinos.clearLayers();
  state.marcadoresOrigenes = [];
  state.marcadoresDestinos = [];
  state.destinoResaltado = null;
  for (const p of state.origenes) dibujarMarcador('origen', p.lat, p.lon);
  for (const p of state.destinos) dibujarMarcador('destino', p.lat, p.lon);
}
