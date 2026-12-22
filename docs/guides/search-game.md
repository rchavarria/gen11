# Cómo buscar un partido y obtener su marcador y estadísticas

Para consultar un partido concreto hay que encontrarlo con la búsqueda de partidos,
quedarse con su `IdPartido` y pedir con él el marcador y el acta.

## Antes de empezar

Necesitas un `id_dispositivo` y una `key` válidos.

Antes de llamar a `busqueda.ashx`, asegúrate de que la `key` es válida forzando el
registro del dispositivo en `dispositivo.ashx` (ver
[Registrarse](../api-reference.md#registrarse)), siempre con el mismo `uid`:

```bash
curl -s https://data.source/dispositivo.ashx \
-d accion=registrar \
-d uid={uid-guardado} \
-d plataforma=android \
-d tipo_dispositivo=mobile \
-d version=5.0.35
```

Si el `uid` ya estaba registrado, la respuesta trae `"error": "uuid ya registrado"`,
pero incluye una `key` nueva: guárdala y úsala en la búsqueda.
`node src/renew-key.js` hace esto mismo y guarda la key en `config.json`.

Recuerda las reglas de la fuente (ver [data-source.md](../data-source.md)):

- Haz las peticiones una a una, nunca en paralelo, y espera ~3-5 segundos entre ellas.
- Cada respuesta trae una `key` nueva: guárdala y úsala en la siguiente petición.
  Si no, la siguiente fallará con «Faltan parámetros».
- `id_dispositivo` y `key` llevan el carácter `=`. Pásalos tal cual, sin codificar:
  la fuente no reconoce `%3D`.

## 1. Averigua el nombre del club

La búsqueda es por texto, con el nombre del **club**, no del equipo. Por ejemplo,
para un partido de MOVISTAR ESTUDIANTES "A" hay que buscar ESTUDIANTES.
Hay más ejemplos en
[Cómo buscar un equipo al que seguir](search-team.md#1-averigua-el-nombre-del-club).

## 2. Busca el partido

Llama a `/v2/busqueda.ashx` con `accion=buscarPartido` y el nombre del club en `texto`:

```bash
curl -s https://data.source/v2/busqueda.ashx \
-d accion=buscarPartido \
--data-urlencode 'texto=BALONCESTO ALCOBENDAS' \
-d skip=0 \
-d id_dispositivo={id-dispositivo-guardado} \
-d key={key-guardada}
```

Los resultados vienen de 50 en 50 (`numeroMaximoResultados`). Para ver la página
siguiente, suma 50 a `skip`.

Respuesta (resumida, con un solo elemento de `partidos`):

```json
{
    "partidos": [
        {
            "IdPartido": "300070006700750046004E006E0031006400370045005400620075005A0038007500480057005100430077003D003D00",
            "IdPartidoNotificacion": "306273",
            "NombreEquipoLocal": "FUNDAL ALCOBENDAS",
            "NombreEquipoVisitante": "OLIMPICO 64",
            "Fecha": "09/09/2025",
            "Hora": "21:15:00",
            "Competicion": "COMPETICIONES FEDERADAS FBM",
            "Categoria": "Liga VIPS Femenina",
            "Estado": "Terminado",
            "NombreClubLocal": "BALONCESTO ALCOBENDAS",
            "NombreClubVisitante": "OLIMPICO 64",
            "Resultados": {
                "ResultadoLocal": "66",
                "ResultadoVisitante": "34"
            },
            "TipoActa": "ESTADÍSTICAS"
        }
    ],
    "resultado": "correcto",
    "key": "...",
    "error": "",
    "numeroMaximoResultados": 50
}
```

La respuesta completa está en
[Buscar partido](../api-reference.md#buscar-partido-v2busquedaashx).

## 3. Elige el partido

La búsqueda devuelve todos los partidos del club, de todas sus categorías, y no
se puede filtrar por `Categoria` en la petición. Filtra los resultados a mano por:

- `Categoria`, por ejemplo `Cadete Masculino LIGA AHORRAMAS - ORO`.
- `NombreEquipoLocal` y `NombreEquipoVisitante`, para distinguir los equipos
  `"A"`, `"B"`... del club.
- `Fecha` (`dd/mm/aaaa`), que también sirve para distinguir la temporada.
- `Estado`: `No comenzado`, `Comenzado` o `Terminado`.

Guarda el `IdPartido` del partido elegido: es el `id_partido` de los pasos siguientes.

El buscador va dejando de devolver los partidos de la temporada anterior, así
que conviene descargar el partido cuanto antes (ver
[Qué información se pierde](../data-source.md#qué-información-se-pierde)).

## 4. Obtén el marcador y las jugadas

Llama a `/v2/envivo/partido.ashx` con el `IdPartido` en `id_partido`:

```bash
curl -s https://data.source/v2/envivo/partido.ashx \
-d id_partido={id-partido} \
-d id_dispositivo={id-dispositivo-guardado} \
-d key={key-guardada}
```

De la respuesta interesan:

- `partido.tanteo_local` y `partido.tanteo_visitante`: el marcador.
- `partido.periodos`: los parciales de cada cuarto.
- `envivo.historialacciones`: las jugadas, una a una (play-by-play, ver
  [play-by-play.md](../play-by-play.md)).

Ejemplo de respuesta completo en
[Marcador de un partido en vivo](../api-reference.md#marcador-de-un-partido-en-vivo-v2envivopartidoashx).

## 5. Obtén el acta

Llama a `/v2/envivo/estadisticas.ashx` con el mismo `id_partido`:

```bash
curl -s https://data.source/v2/envivo/estadisticas.ashx \
-d id_partido={id-partido} \
-d id_dispositivo={id-dispositivo-guardado} \
-d key={key-guardada}
```

Devuelve el acta, con las estadísticas oficiales de cada jugador:
`estadisticas.estadisticasequipolocal` y `estadisticas.estadisticasequipovisitante`
(puntos, tiros, rebotes, asistencias, valoración, `+/-`, minutos jugados...).

Ejemplo de respuesta completo en
[Estadísticas de un partido en vivo](../api-reference.md#estadísticas-de-un-partido-en-vivo-v2envivoestadisticasashx).
