export const CENTRO_SANTIAGO = { lat: -33.45, lon: -70.66 };

export const state = {
  modo: 'ninguno',
  origenes: [],   // [{lat, lon}]
  destinos: [],   // [{lat, lon}]
  capaOrigenes: null,
  capaDestinos: null,
  mapa: null,
  marcadoresOrigenes: [],
  marcadoresDestinos: [],
  destinoResaltado: null,
  onDestinoSeleccionado: null,
};
