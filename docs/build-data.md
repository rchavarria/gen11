# Generación de datos para la web

`npm run build-data` ejecuta [`src/build-data.js`](../src/build-data.js). El
script carga y valida `config.json` una vez y, sin hacer peticiones a la API,
genera el calendario, los detalles de partido y las clasificaciones calculadas,
en ese orden. Un error interrumpe los pasos restantes; los archivos ya escritos
no se revierten.

## Entradas comunes

- `src/data/competitions.json` define las competiciones, sus categorías,
  fases, grupos y reglas de clasificación (ver su
  [formato](schemas/competitions.md)).
- `src/data/<competitionId>.json` contiene los partidos por fase, grupo
  opcional y jornada. Solo se usan partidos asignados a una jornada;
  `pending-games` se ignora en el calendario y los detalles. Un árbol ausente
  se trata como vacío, pero uno con estructura o fechas UTC inválidas provoca
  un error.
- `src/data/teams.json` relaciona los equipos con sus slugs. Se usa el slug
  del partido si existe; en caso contrario, se busca el nombre ignorando
  mayúsculas y espacios exteriores. Un equipo desconocido detiene la generación.
- Las descargas locales están en `config.paths.gamesScores` y
  `config.paths.gamesStats`. Se indexan recursivamente por el sufijo
  hexadecimal en mayúsculas del nombre del archivo, que debe coincidir con el
  `id` del partido. Si varios archivos tienen el mismo sufijo, prevalece el
  último en el orden de rutas.

El slug se calcula con `computeSlug()` a partir de la posición del partido y
los slugs de sus equipos:
`<competición>-<fase>[-<grupo>]-<jornada>-<local>-<visitante>`. La categoría
procede del catálogo de competiciones. Los partidos cuyo `id` no es una cadena
hexadecimal no vacía se omiten; el calendario muestra un aviso por cada uno.

## Calendario

Se sobrescribe `src/data/calendar.json` con los partidos válidos, ordenados por
fecha. Cada entrada contiene slug, fecha, pabellón, categoría, estado y equipos
con sus slugs y marcadores; no incluye los IDs del partido ni los nombres de
origen.

Los marcadores se leen del archivo de scores correspondiente. Se convierten
con `parseInt`; si no se puede obtener un número, se guarda `null`. El partido
se considera jugado si el estado de scores es `FINALIZADO` o si se pueden
obtener ambos marcadores. Sin archivo de scores, ambos son `null` y el partido
no se considera jugado.

## Detalles de partido

Para cada partido válido con archivo de scores y ambos marcadores convertibles
se sobrescribe `src/data/games/<slug>.json`. Se conservan los metadatos del
partido, incluido su ID, pero no los nombres originales de los equipos ni las
marcas internas `downloaded` y `scored`. Los equipos contienen su slug,
marcador y marcadores por periodo, ordenados por número de periodo; un marcador
de periodo no convertible se guarda como `null`.

Los archivos de detalle existentes que ya no correspondan a un partido
generado **no se eliminan automáticamente**. Si cambia un slug, hay que
retirar el archivo anterior manualmente.

El campo `playByPlay` se obtiene del archivo de scores; los detalles del
procesamiento están en [play-by-play.md](play-by-play.md). Si no puede
construirse, se emite un aviso y se guarda una lista vacía.

### Jugadores y estadísticas

Si existe el objeto `estadisticas` en la descarga de stats, se añade `players`
a cada equipo. Si no existe, se omite `players`; si falta la lista de un equipo,
su lista queda vacía. Se elimina la fila `TOTALES` y se transforma cada jugador
con `toPlayer()` de `src/core/player-stats.js`: dorsal, milisegundos jugados,
titularidad, tiros, rebotes, asistencias, pérdidas, recuperaciones, tapones,
faltas, más/menos y valoración. No se guarda el nombre del jugador.

Para obtener el `id` de cada fila:

1. Se toma `componente_id` del fichero de stats y se busca exactamente en
   `IdJugadorFoto` de la plantilla del **mismo equipo**, en
   `EnVivoJugadoresOTT.JugadoresEnVivoLocal` o `JugadoresEnVivoVisitante` del
   fichero de scores.
2. Solo se acepta una coincidencia si `componente_id` es una cadena **no vacía**
   que aparece **una vez** en las estadísticas de ese equipo y coincide con
   **una sola entrada** de su plantilla.
3. Se usa el `IdJugador` de esa entrada únicamente si es un entero seguro
   positivo y aparece una sola vez entre ambas plantillas. Ese ID permite
   relacionar fichas entre partidos, grupos y competiciones; no garantiza que
   exista un archivo individual de jugador.

Si falta la plantilla, el cruce es ambiguo o el ID no es válido, se conserva la
fila con `id: null`. Se muestra un aviso agregado por partido con el número de
IDs no resueltos, sin nombres.

## Clasificaciones calculadas

Se procesan solo las fases cuyo `standings.type` es `computed` en
`competitions.json`; las fases `manual` se omiten por completo. Dentro de una
fase calculada, un grupo puede declarar `standings.type: "manual"` para
conservar su clasificación y omitir solo ese grupo. Los grupos no pueden
declarar `type: "computed"`: se calculan por defecto dentro de una fase
calculada. Se usan los marcadores guardados en los árboles de competición,
**no** los archivos de scores. Se ignoran partidos sin ambos marcadores. Un
empate (posible según la federación, p. ej. en partidos suspendidos) cuenta
como derrota para ambos equipos, que reciben `lossPoints`.

Para cada equipo se acumulan partidos, victorias, derrotas, puntos a favor y en
contra, y puntos de clasificación según `winPoints` y `lossPoints`. Se ordena
por puntos; si las reglas incluyen `head-to-head`, se resuelve un empate de
exactamente dos equipos mediante la diferencia agregada de sus enfrentamientos
directos. Los demás empates conservan su orden.

Se actualizan o crean las entradas calculadas en `src/data/standings.json`,
sin sustituir las clasificaciones manuales ni modificar los árboles. Los datos
de una fase o grupo manual se conservan; si no existe una clasificación previa
para un grupo manual, no se crea una entrada para él. Si el archivo no existe,
se crea cuando hay algún grupo calculable; si existe pero no contiene un array
`competitions`, se produce un error. Si no hay grupos que procesar, no se
escribe el archivo.
