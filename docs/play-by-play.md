# Acciones de los partidos (`playByPlay`)

`build-data.js` convierte `envivo.historialacciones` (fichero de marcador de cada partido en
`games-scores/<id>.json`) en el campo `playByPlay` de `src/data/games/<slug>.json`. Este documento
se mantiene a mano; el mapeo está en `src/core/play-by-play.js` (`ACTION_TYPES`).
Cifras sobre los 67 partidos descargados a 2026-11-19 (43.563 acciones).

## Formato de salida

```json
{
  "id": 690,
  "quarter": 4,
  "clock": "00:01:12.0",
  "type": "two-point-made",
  "team": "home",
  "jersey": "7",
  "homeScore": 54,
  "awayScore": 48
}
```

| Salida                   | Fuente                                                     | Transformación                                                    |
| ------------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------- |
| `id`                     | `autoincremental_id`                                       | número                                                            |
| `quarter`                | `numero_periodo`                                           | número; 5 o más son prórrogas                                     |
| `clock`                  | `tiempo_partido`                                           | string original (`HH:MM:SS.d`): tiempo **restante** del periodo   |
| `type`                   | `accion_tipo`                                              | según la tabla siguiente                                          |
| `team`                   | `equipo_id`                                                | `"home"` / `"away"`; `null` si vale -1. Otro valor lanza un error |
| `jersey`                 | `dorsal`                                                   | string tal cual, sin normalizar                                   |
| `homeScore`, `awayScore` | `informacion_adicional` (`tanteoLocal`, `tanteoVisitante`) | solo en las canastas                                              |

El orden es el de la fuente, es decir, el más reciente primero.

## Tipos de acción

«Equipo»: `sí` si `equipo_id` es el de uno de los equipos; `no` si vale -1 (`team: null`).
«Info»: contenido de `informacion_adicional`.

| Fuente (`accion_tipo`)         | `type`                      | Significado                           |    Nº | Equipo | Info                                            |
| ------------------------------ | --------------------------- | ------------------------------------- | ----: | ------ | ----------------------------------------------- |
| `CANASTA-1P`                   | `free-throw-made`           | Tiro libre anotado                    | 2.499 | sí     | tanteo                                          |
| `CANASTA-2P`                   | `two-point-made`            | Canasta de 2 anotada                  | 4.234 | sí     | tanteo                                          |
| `CANASTA-3P`                   | `three-point-made`          | Triple anotado                        | 1.152 | sí     | tanteo                                          |
| `TIRO1-FALLADO`                | `free-throw-missed`         | Tiro libre fallado                    | 1.768 | sí     | vacía                                           |
| `TIRO2-FALLADO`                | `two-point-missed`          | Tiro de 2 fallado                     | 3.575 | sí     | vacía                                           |
| `TIRO3-FALLADO`                | `three-point-missed`        | Triple fallado                        | 2.892 | sí     | vacía                                           |
| `1-TIRO-LIBRE`                 | `one-free-throw-awarded`    | Se concede 1 tiro libre               |   461 | sí     | vacía                                           |
| `2-TIROS-LIBRES`               | `two-free-throws-awarded`   | Se conceden 2 tiros libres            | 1.843 | sí     | vacía                                           |
| `3-TIROS-LIBRES`               | `three-free-throws-awarded` | Se conceden 3 tiros libres            |    40 | sí     | vacía                                           |
| `REBOTE-DEFENSIVO`             | `defensive-rebound`         | Rebote defensivo                      | 4.377 | sí     | vacía                                           |
| `REBOTE-OFENSIVO`              | `offensive-rebound`         | Rebote ofensivo                       | 2.239 | sí     | vacía                                           |
| `ASISTENCIA`                   | `assist`                    | Asistencia                            | 1.981 | sí     | vacía                                           |
| `PERDIDA`                      | `turnover`                  | Pérdida de balón                      | 3.402 | sí     | vacía                                           |
| `RECUPERACION`                 | `steal`                     | Robo de balón                         | 2.052 | sí     | vacía                                           |
| `TAPON-COMETIDO`               | `block-made`                | Tapón realizado                       |   431 | sí     | vacía                                           |
| `TAPON-RECIBIDO`               | `block-received`            | Tapón recibido                        |   428 | sí     | vacía                                           |
| `FALTA-COMETIDA`               | `foul-committed`            | Falta cometida                        | 3.700 | sí     | `JugadorEnPista`, `TLAsociados` (a veces vacía) |
| `FALTA-RECIBIDA`               | `foul-received`             | Falta recibida                        | 3.300 | sí     | `JugadorEnPista`, `TLAsociados` (a veces vacía) |
| `TECNICA`                      | `technical-foul`            | Técnica a un jugador                  |    10 | sí     | `JugadorEnPista`, `TLAsociados`                 |
| `TECNICA-C1`                   | `technical-foul`            | Técnica a un jugador (variante C1)    |     8 | sí     | `JugadorEnPista`, `TLAsociados`                 |
| `TECNICA-C2`                   | `technical-foul`            | Técnica a un jugador (variante C2)    |     1 | sí     | `JugadorEnPista`, `TLAsociados`                 |
| `DISRUPTIVA`                   | `disruptive-foul`           | Falta disruptiva                      |    12 | sí     | `JugadorEnPista`, `TLAsociados`                 |
| `FLAGRANTE`                    | `flagrant-foul`             | Falta flagrante                       |     7 | sí     | `JugadorEnPista`, `TLAsociados`                 |
| `TANTIDEPORTIVA`               | `unsportsmanlike-foul`      | Antideportiva                         |     9 | sí     | `JugadorEnPista`, `TLAsociados`                 |
| `TDESCALIFICANTE`              | `disqualifying-foul`        | Descalificante                        |     1 | sí     | `JugadorEnPista`, `TLAsociados`                 |
| `TBANQUILLO-B`                 | `bench-technical-foul`      | Técnica al banquillo                  |     8 | sí     | `JugadorEnPista`, `TLAsociados`                 |
| `TBANQUILLO-C`                 | `coach-technical-foul`      | Técnica al entrenador                 |    20 | sí     | `JugadorEnPista`, `TLAsociados`                 |
| `CAMBIO-JUGADOR-ENTRA`         | `substitution-in`           | Un jugador entra                      | 8.461 | sí     | vacía                                           |
| `CAMBIO-JUGADOR-SALE`          | `substitution-out`          | Un jugador sale                       | 4.811 | sí     | vacía                                           |
| `TIEMPO-MUERTO-SOLICITADO`     | `timeout`                   | Tiempo muerto                         |   471 | sí     | vacía                                           |
| `FLECHA-ALTERNANCIA-LOCAL`     | `possession-arrow`          | Flecha de posesión alterna: local     |    35 | sí     | vacía                                           |
| `FLECHA-ALTERNANCIA-VISITANTE` | `possession-arrow`          | Flecha de posesión alterna: visitante |    35 | sí     | vacía                                           |
| `INICIO-PARTIDO`               | `game-start`                | Inicio del partido                    |    90 | no     | vacía                                           |
| `FINAL-PARTIDO`                | `game-end`                  | Final del partido                     |    92 | no     | vacía                                           |
| `INICIO-PERIODO`               | `period-start`              | Inicio de un periodo                  |   365 | no     | vacía                                           |
| `FINAL-PERIODO`                | `period-end`                | Final de un periodo                   |   367 | no     | vacía                                           |

Las dos flechas comparten `type`; el lado lo indica `team`.
`TECNICA`, `TECNICA-C1` y `TECNICA-C2` también comparten `type`.
`JugadorEnPista` y `TLAsociados` no se guardan.

## Peculiaridades de los datos

- `dorsal` puede ser un número (`"0"` ≠ `"00"`), `"X"`, `"-1"` (acciones sin jugador),
  `"ENTRENADOR/A"` o `"ENT. AYUDANTE"`.
- `autoincremental_id` es único dentro de un partido, pero no siempre decrece al recorrer el array:
  hay acciones insertadas o corregidas después. El orden lo da el array.
- Puede haber prórrogas (`quarter` 5 o más).
- Dos partidos tienen dos `FINAL-PARTIDO`, y hay más `FINAL-PERIODO` que `INICIO-PERIODO`
  (por eso las cifras de arriba no coinciden entre sí). Se conservan tal cual.
- Hay muchos más `CAMBIO-JUGADOR-ENTRA` que `-SALE` porque al empezar cada periodo
  (reloj 10:00, o 5:00 en prórroga) llegan los cinco «entra» del quinteto sin ningún «sale».
  Los cambios de un mismo equipo en el mismo instante van seguidos en el array, y
  normalmente hay tantos «entra» como «sale». La web los agrupa en una tarjeta («Entra #9 · Sale #6»
  o «Quinteto: #4 #6 …»).

## Campos de la fuente que no se guardan

`eliminado`, `publicado` (siempre `"False"`), `padre_id` (siempre vacío), `peso` (siempre `0`),
`componente_id`, `hora_dia`, `zona`, `posicion_x`, `posicion_y` (solo en tiros) y
`puntos_local`/`puntos_visitante` (no son el tanteo; vale el de `informacion_adicional`).

## Si aparece un tipo nuevo

`build-data` avisa con `Cannot build play-by-play for <slug>: accion_tipo desconocido: ...` y deja
`playByPlay: []` en ese partido. Hay que añadir el tipo a `ACTION_TYPES` en
`src/core/play-by-play.js` y a la tabla de este documento.
