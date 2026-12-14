# Backlog

## To Do list

- describir en un doc cómo buscar equipos o incluso partidos
  llamar a {{host}}/v2/busqueda.ashx
  con el texto "SELECCIONES AUTONÓMICAS DE LA COMUNIDAD DE MADRID"
  - sábado: 6B003900560042006A0050004B004C0031006E00490074004A007A00710033003800530041005300620067003D003D00
  - domingo: 79004D00790067005700540056006C006400300069007900440065006900680067004C0051003100340051003D003D00
- web: players: crear una página de detalle de jugador (boxscore, estadísticas y partidos jugados)
  - partidos jugados
  - estadísticas de los partidos?
- encima de la tabla de clasificación, poner un enlace al FMB calendario, jornadas y clasificación???
- web: games vs players: relacionar ambos, desde partidos apuntar a jugadores, desde jugadores apuntar a partidos
- web: play-by-play: mostrar el número de faltas cometidas que lleva cada jugador
- sync: players: guardar datos de más jugadores
- web: ampliar el boxscore con más columnas (tiros, rebotes, asistencias…)
- web: inspirarse en la [federación Catalana](https://www.basquetcatala.cat/competicions/resultats/23288/11) para diseñar la página de detalle de jugador
- web: head to head a nivel de equipo, por partido, comparando puntos, tiros de 1, 2 y 3, rebotes, asistencias, valoración y +/-, lo que se pueda

## Done list

- 2026-12-07: data: volver a poner el guion en los slugs de los equipos que lo tenían (real-madrid, san-jorge)
- 2026-12-04: standings: a nivel de grupo, se puede indicar que la clasificación esta congelada y no se debe recalcular
- 2026-12-04: competitions: toda fase debe tener un grupo, si no tiene, pues me lo invento manualmente y pongo g1
- 2026-12-04: sync: games vs players: relacionar ambos, desde partidos apuntar a jugadores, desde jugadores apuntar a partidos
- 2026-12-04: sync: players: guardar más estadísticas de cada jugador (puntos, rebotes, asistencias, valoración…)
- 2026-12-03: sync: generar ficheros sobre jugadores, con estadísticas de cada jugador en cada partido. he comenzado con poquitos datos y poquitos jugadores
- 2026-12-03: standings: actualizar manualmente las clasificaciones para cadete plata y junior
- 2026-11-30: sync y web: `timelyScores` ya no se genera; la web calcula la evolución del marcador al vuelo desde el play-by-play
- 2026-11-28: web: videos de los partidos de la temporada 2025-26
- 2026-11-27: web: play-by-play: faltas recibidas
- 2026-11-27: web: play-by-play: tiros fallados
- 2026-11-27: web: play-by-play: tapones
- 2026-11-27: web: play-by-play: robos y pérdidas
- 2026-11-27: web: play-by-play: asistencias
- 2026-11-27: web: play-by-play: rebotes
- 2026-11-26: web: play-by-play: tiempos muertos
- 2026-11-26: web: play-by-play: cambios
- 2026-11-26: web: play-by-play: faltas
- 2026-11-26: web: play-by-play: acciones de inicio y fin de cuarto
- 2026-11-25: deploy: forzar el despliegue de la web en GitHub Pages, aunque no haya cambios
- 2026-11-19: web: la pestaña «Jugada a jugada» muestra un timeline de tarjetas con las canastas metidas
- 2026-11-19: sync: generar play-by-play de cada partido en `src/data/games/<slug>.json`
- 2026-11-19: sync: build-data añade `playByPlay` a cada partido y `docs/play-by-play.md` documenta los tipos de acción y su mapeo
- 2026-11-19: web: el recuadro del nombre del pabellón, incluye un enlace a Google Maps
- 2026-11-19: sync: build-data, debe calcular las clasificaciones (en los árboles se debe poder poner que se ignore el cálculo)
- 2026-11-19: sync: si se detecta un error en la llamada a la API, mostrar un mensajito, para no quedarme mirando como un tonto la consola
- 2026-11-19: sync y web: renombrar games a matches
- 2026-11-18: doc: añadir un diagrama de flujo de la sincronización
- 2026-11-18: doc: revisar web-design.md y README.md, y compactarlos, eliminar cosas duplicadas o superfluas, ha añadido mucho y no ha borrado nada
- 2026-11-17: web: basándome en el diseño de la ligau, hay svgs para iconos de fecha, hora y lugar, incorporarlos al detalle de partido, y la esquina del video incrustado redondeada
- 2026-11-17: web: página de competiciones con navegación competición, fase/grupo, jornada y partidos
- 2026-11-16: sync y web: teams en lugar de clubs
- 2026-11-16: sync: renombrar slug del madrid a realmadrid, todo junto, revisar otros slugs con `-` de por medio
- 2026-11-16: sync: score en home object del árbol de competiciones
- 2026-11-15: sync: generar competicion, luego fases, grupo y jornadas, eliminar dated-games.json
- 2026-11-13: sync: primero, analizar qué y cuántos partidos hay que descargar, y luego descargar solo los partidos que no estén en `dated-games.json`, de forma que el contador/progeso de partidos descargados es "real", muestra el total de los que habría que descargar, no el total de los dated-games.json
- 2026-11-13: web: debajo del marcador del detalle, mostrar pabellón con enlace a Google Maps
- 2026-11-13: sync: tanto dated-games.json como calendar.json deben tener date y time como un solo campo, date, en formato ISO 8601, y no como dos campos separados
- 2026-11-12: web: enlace a vídeo
- 2026-11-11: sync: eliminar la generación de scored-points; `build-data.js` genera `timelyScores` al procesar cada partido
- 2026-11-11: web: los partidos sin marcador, deben mostrar el lugar del partido
- 2026-11-11: `ApiClient`: renovar la key automáticamente (`renewKey()`) cuando la API responda "Faltan parámetros", y reintentar la petición una vez
- 2026-11-10: web: rellenar pestaña «Evolución del marcador»
- 2026-11-10: web: gráfica de evolución del marcador
- 2026-11-06: app: linter y tests
- 2026-11-06: web: diseñar una paleta de colores
- 2026-11-06: web: resaltar los partidos donde juegue el club del usuario (por ejemplo, con un borde rojo)
- 2026-11-04: detalle web: boxscore local y visitante con dorsal, minutos, puntos, valoración y +/-
- 2026-11-04: detalle web: sección con pestañas (boxscore local, boxscore visitante, evolución del marcador, jugada a jugada) con contenido provisional
- 2026-11-03: detalle web en `/#/game/:slug`: categoría, fecha, hora, clubs, marcador total y tabla por cuartos con prórrogas; enlaces solo en partidos con marcador
- 2026-11-03: paso 6 de `sync.js`: generar `src/data/games/<slug>.json` con datos del partido, slugs de clubs, marcador y parciales por periodo (incluidas prórrogas)
- 2026-11-02: web: añadir escudos de los clubs en `src/web/public/logos/` y su `logo` en `src/data/clubs.json`
- 2026-11-01: `sync.js` (`npm run sync`): renueva la key, añade partidos nuevos a `games.json`, descarga, genera puntos anotados, `build-data` e informe en `sync-reports/`
- 2026-10-31: web estática (React + Vite) con calendario semanal, `build-data.js` y despliegue en GitHub Pages ([diseño](docs/web-design.md))
- 2026-10-28: `renew-key.js`: script para renovar la key de la API (registra de nuevo un `uid` fijo ya registrado; la API responde "uuid ya registrado" junto con una key nueva)
- 2026-10-28: implementar un "cliente" que agrupe las llamadas a la API, de forma que los scripts puedan usarlo y no tener que repetir la lógica de las llamadas a la API en cada script
- 2026-10-28: migrar descargas de stats/marcadores a `ApiClient` y eliminar `download-stats.js` y `download-scores.js` (cubiertos por `download-games.js`)
- 2026-10-27: filtrar partidos de la temporada pasada, los jugados por los cadetes de ambos años
  - solo se han encontrado los partidos del 2010, categoría oro, fase 1, 3 y playoffs
- 2026-10-27: mispartidos.ashx: ¿devuelve partidos pasados? ¿O solo los próximos?
  - Solo los próximos, los pasados hay que recuperarlos con `buscarPartido`
- 2026-10-23: scored-points.js debe generar un JSON válido para Chart.js, al estilo de [line chart](https://quickchart.io/sandbox)
- 2026-10-23: `download-stats.js`: descargar las estadísticas de cada partido jugado
- 2026-10-23: `download-scores.js`: descargar los marcadores de cada partido jugado
- 2026-10-15: completar api-reference para _próximos partidos_
- 2026-10-15: completar api-reference para estadísticas de un partido en vivo
- 2026-10-15: completar api-reference para marcador de un partido en vivo
- 2026-10-15: al buscar partidos, filtrar por categoria, u otros parámetros, a ver si vienen menos resultados y se puede acortar el número de peticiones
