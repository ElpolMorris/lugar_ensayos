GeoApp JS - Selector de Lugar de Ensayo (Web)

Resumen
- Aplicacion web en JavaScript para elegir lugares de ensayo de forma semanal.
- `Hogares` = origenes (domicilios de participantes).
- `Lugares de ensayo` = destinos candidatos.
- Mide cercania por distancia y combina ese criterio con rotacion justa (fairness) para evitar que siempre gane el mismo lugar.
- Incluye mapa Leaflet, tablas de resultados y grafico comparando una simulacion vs promedio de multiples simulaciones.
- Incluye perfiles rapidos de simulacion, modal explicativo de formulas y exportacion de resultados en CSV/TXT/XLSX.

Que hace
- Carga hogares y lugares de ensayo desde GeoJSON.
- Permite agregar puntos con clic en mapa o formulario manual (latitud/longitud).
- Calcula matriz de distancias en metros transformando coordenadas WGS84 a EPSG:31979.
- Simula seleccion semanal con parametros:
  - `alpha`: equilibrio entre cercania y rotacion justa.
  - `p_min`: cuota total de aleatoriedad semanal (se reparte entre todos los lugares).
  - `tau`: sensibilidad a la distancia (opcional; vacio = automatico).
  - `seed`: semilla para reproducibilidad (opcional).
  - `repeticiones`: cantidad de simulaciones para promedio.
- Si un lugar es mucho mas cercano que los otros, su probabilidad queda claramente mayor (la cercania tiene peso reforzado en el puntaje).
- Permite cargar presets con un clic:
  - Distancia Estricta
  - Aleatoriedad de lugares
  - Distancia fuerte y leve justicia
  - Distancia debil y alta justicia
- Permite renombrar los lugares de ensayo desde la tabla de puntos.
- Permite exportar:
  - Matriz de distancias (CSV).
  - Hogares y lugares de ensayo (GeoJSON).
  - Historial de simulacion (CSV, TXT, XLSX).

Relacion mapa-resultados
- Cada lugar de ensayo aparece como `Lugar X` en mapa y tablas.
- Puedes hacer clic en:
  - Tabla de puntos cargados.
  - Tabla de semanas (simulacion unica).
  - Tabla de promedios (multi-simulacion).
- Al hacer clic, el mapa resalta y centra el `Lugar X` correspondiente.

Uso rapido
1. Abrir `index.html` en el navegador.
2. Cargar o ingresar hogares y lugares de ensayo.
3. Configurar parametros de simulacion.
4. Ejecutar simulacion.
5. Revisar resultados y usar clic en tablas para ubicar cada lugar en el mapa.
6. Exportar archivos si hace falta.

Archivos principales
- `index.html`: interfaz (controles, mapa, paneles de resultados).
- `main.js`: integracion de UI, import/export y ejecucion de simulaciones.
- `js/map.js`: mapa, dibujo y resaltado de lugares.
- `js/distances.js`: conversion de coordenadas y matriz de distancias.
- `js/simulation.js`: probabilidades, simulacion semanal y multi-simulacion.
- `js/io.js`: lectura de GeoJSON y descargas.
