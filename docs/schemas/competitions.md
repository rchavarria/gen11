# Formato de `competitions.json`

[`src/data/competitions.json`](../../src/data/competitions.json) define las
competiciones, sus fases y sus grupos. Se mantiene a mano.
[`src/core/competitions.js`](../../src/core/competitions.js) lo lee y lo valida.
En las tablas, «validado» indica que un valor ausente o incorrecto detiene los
scripts.

```json
{
  "competitions": [
    {
      "id": "s67-kdt-oro",
      "season": "s67",
      "category": "Cadete Masculino LIGA AHORRAMAS",
      "shortName": "Cadete",
      "phases": [
        {
          "id": "f1",
          "name": "Primera fase",
          "shortName": "F1",
          "type": "league",
          "standings": { "type": "manual" },
          "groups": [
            {
              "id": "g1",
              "name": "Grupo 1",
              "shortName": "G1",
              "fbm": { "id": 17502, "lastRound": 110839 },
              "teams": ["real-madrid", "sba"]
            }
          ]
        }
      ]
    }
  ]
}
```

La raíz es un objeto con el array `competitions` (validado).

## Competición

| Campo       | Tipo   | Validado | Descripción                                                           |
| ----------- | ------ | -------- | --------------------------------------------------------------------- |
| `id`        | string | sí       | Identificador. Da nombre a `src/data/<id>.json` y prefija los slugs.  |
| `season`    | string | no       | Temporada (`s67`). La actual es `CURRENT_SEASON`.                     |
| `category`  | string | no       | Categoría tal como la devuelve la fuente; asigna los partidos nuevos. |
| `shortName` | string | no       | Texto del chip en la web.                                             |
| `phases`    | array  | sí       | Fases de la competición.                                              |

## Fase

| Campo       | Tipo   | Validado | Descripción                                                |
| ----------- | ------ | -------- | ---------------------------------------------------------- |
| `id`        | string | no       | Identificador dentro de la competición (`f1`, `playoffs`). |
| `name`      | string | no       | Nombre visible.                                            |
| `shortName` | string | no       | Texto corto del chip; si falta, se usa `name`.             |
| `type`      | string | no       | `league` o `knockout`.                                     |
| `standings` | object | no       | Opcional. Reglas de clasificación.                         |
| `groups`    | array  | sí       | Al menos un grupo; si la fase no tiene grupos, usar `g1`.  |

## Grupo

| Campo       | Tipo     | Validado | Descripción                                         |
| ----------- | -------- | -------- | --------------------------------------------------- |
| `id`        | string   | no       | Identificador dentro de la fase (`g1`, `ga`).       |
| `name`      | string   | no       | Nombre visible.                                     |
| `shortName` | string   | no       | Texto corto del chip; si falta, se usa `name`.      |
| `fbm`       | object   | sí       | Obligatorio. Datos del grupo en la FBM.             |
| `teams`     | string[] | no       | Slugs de [`teams.json`](../../src/data/teams.json). |
| `standings` | object   | sí       | Opcional. Solo admite `{ "type": "manual" }`.       |

### `fbm`

Los dos campos son obligatorios.

| Campo       | Tipo   | Descripción                                             |
| ----------- | ------ | ------------------------------------------------------- |
| `id`        | entero | Identificador del grupo en la FBM, mayor que 0.         |
| `lastRound` | entero | Identificador FBM de la última jornada; `-1` si no hay. |

`competitions.json` es el origen de `fbm`. Cada grupo de `src/data/<id>.json`
lleva una copia, también obligatoria, que se sobrescribe con este valor cada vez
que los scripts guardan el fichero.

La web enlaza con estos valores al calendario
(`https://fbm.es/informes.aspx?delegacion=1&grupo={id}&informe=calendario`) y a
la clasificación
(`https://fbm.es/informes.aspx?delegacion=1&grupo={id}&informe=resultados-clasificacion-proxima&ultima_jornada={lastRound}&proxima_jornada=-1`).

## `standings` de una fase

| Campo            | Tipo     | Descripción                                                           |
| ---------------- | -------- | --------------------------------------------------------------------- |
| `type`           | string   | `manual` o `computed`.                                                |
| `winPoints`      | número   | Puntos por victoria (`computed`).                                     |
| `lossPoints`     | número   | Puntos por derrota (`computed`).                                      |
| `walkoverPoints` | número   | Puntos por incomparecencia. El cálculo actual no lo usa.              |
| `tieBreaker`     | string[] | Criterios de desempate. El cálculo actual solo aplica `head-to-head`. |

El cálculo se describe en
[Clasificaciones calculadas](../build-data.md#clasificaciones-calculadas).
