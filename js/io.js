export async function leerGeoJSON(archivo) {
  const texto = await archivo.text();
  let data;
  try { data = JSON.parse(texto); } catch { throw new Error('JSON inválido'); }
  const puntos = [];
  const extraerNombre = (props = {}) => {
    const candidatos = [props.nombre, props.name, props.lugar, props.label, props.destino];
    for (const v of candidatos) {
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };
  if (!data) throw new Error('Contenido vacío');
  if (Array.isArray(data)) {
    for (const item of data) {
      if (Array.isArray(item) && item.length >= 2) {
        const [lon, lat] = item; if (isFinite(lat) && isFinite(lon)) puntos.push({ lat: Number(lat), lon: Number(lon), nombre: '' });
      } else if (item && typeof item === 'object' && isFinite(item.lat) && isFinite(item.lon)) {
        puntos.push({ lat: Number(item.lat), lon: Number(item.lon), nombre: extraerNombre(item) });
      }
    }
  } else if (data.type === 'FeatureCollection' && Array.isArray(data.features)) {
    for (const f of data.features) {
      if (!f || f.type !== 'Feature') continue;
      const g = f.geometry; if (!g || g.type !== 'Point') continue;
      const [lon, lat] = g.coordinates || [];
      if (isFinite(lat) && isFinite(lon)) puntos.push({ lat: Number(lat), lon: Number(lon), nombre: extraerNombre(f.properties || {}) });
    }
  } else if (data.type === 'Feature' && data.geometry) {
    const g = data.geometry; if (g.type === 'Point') {
      const [lon, lat] = g.coordinates || [];
      if (isFinite(lat) && isFinite(lon)) puntos.push({ lat: Number(lat), lon: Number(lon), nombre: extraerNombre(data.properties || {}) });
    }
  } else {
    throw new Error('Estructura GeoJSON no soportada');
  }
  if (!puntos.length) throw new Error('No se encontraron puntos');
  return puntos;
}

export function descargarCSV(nombre, lineas) {
  const blob = new Blob([lineas.join('\n')], { type: 'text/csv;charset=utf-8' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = nombre;
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
}

export function descargarTexto(nombre, contenido) {
  const blob = new Blob([contenido], { type: 'text/plain;charset=utf-8' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = nombre;
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
}

export function descargarGeoJSON(nombre, features) {
  const geojson = { type: 'FeatureCollection', features };
  const blob = new Blob([JSON.stringify(geojson)], { type: 'application/geo+json' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = nombre;
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
}
