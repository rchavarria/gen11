# Cómo buscar un equipo al que seguir

Para recibir los partidos de un equipo en el
[listado de próximos partidos](../api-reference.md#listado-de-próximos-partidos-v2mispartidosashx)
primero hay que encontrarlo en la fuente con la búsqueda de equipos.

## Antes de empezar

Consigue una `key` válida y averigua el nombre del club, como se explica en
[Antes de empezar](before-starting.md).

## 1. Busca el equipo

Llama a `/v2/busqueda.ashx` con `accion=buscarEquipo` y el nombre del club en `texto`:

```bash
curl -s https://data.source/v2/busqueda.ashx \
-d accion=buscarEquipo \
--data-urlencode 'texto=BALONCESTO ALCOBENDAS' \
-d id_dispositivo={id-dispositivo-guardado} \
-d key={key-guardada}
```

`texto` puede llevar espacios, así que se pasa con `--data-urlencode`.
`id_dispositivo` y `key` van con `-d` para que el `=` no se codifique.

## 2. Elige el equipo

Respuesta (resumida, con un solo elemento de `equipos`):

```json
{
  "equipos": [
    {
      "Id": "750064007A004F004E00570069006400420063007200530051004F007400540030006F0041006700440041003D003D00",
      "IdClub": "76007600620055006B006B0055003000780074005700300032004200420067003100630032007A00680041003D003D00",
      "IdCategoria": "58005300330046006300380068004C0036005A006D003900320072003100330056004D0058002F006B0051003D003D00",
      "IdCompeticion": "320056006400520049006A007A0052003400560079004A00500069004F006E003000650056004D00570041003D003D00",
      "IdCategoriaCompeticion": "6C0079004D00530045006F006400370045006D0066006F0068005A0066007200570041006C0057004E0051003D003D00",
      "IdEquipoNotificacion": "836785",
      "Nombre": "FUNDAL ALCOBENDAS \"A\"",
      "Club": "BALONCESTO ALCOBENDAS",
      "Escudo": "...",
      "Delegacion": "Federación de Baloncesto de Madrid",
      "Competicion": "COMPETICIONES FEDERADAS FBM",
      "Categoria": "Cadete Masculino LIGA AHORRAMAS - PLATA/BRONCE",
      "Temporada": "26/27",
      "PartidosJugados": 0,
      "PartidosPerdidos": 0,
      "PartidosGanados": 0,
      "MediaPuntos": 0,
      "MediaPuntosEncajados": 0
    }
  ],
  "resultado": "correcto",
  "id_dispositivo": "",
  "key": "...",
  "error": "",
  "numeroMaximoResultados": 50
}
```

Un club suele tener muchos equipos (categorías, sexo, letras `"A"`, `"B"`...).
Quédate con el que coincida en `Nombre`, `Categoria` y `Temporada` con el equipo
que quieres seguir: la búsqueda también devuelve equipos de temporadas anteriores.

Guarda el `Id` del equipo elegido: es el valor que hace falta para seguirlo.

- `IdEquipoNotificacion` es el id numérico del equipo; coincide con `idlocal` /
  `idvisitante` de los partidos en vivo.
- `Escudo` es el identificador de la imagen del escudo.

Devuelve como mucho 50 equipos (`numeroMaximoResultados`). Si el equipo que
buscas no aparece, puede estar en otra página.

Guarda también la `key` de la respuesta para la siguiente petición.

## 3. Sigue al equipo

Llama a `/v2/misequipos.ashx` con `accion=insertar` y el `Id` guardado en `id_equipo`:

```bash
curl -s https://data.source/v2/misequipos.ashx \
-d accion=insertar \
-d id_equipo={id-del-equipo-guardado} \
-d id_dispositivo={id-dispositivo-guardado} \
-d key={key-guardada}
```

Si todo va bien, la respuesta trae `resultado:"correcto"` y un `error` vacío.
Guarda la `key` nueva, como siempre.

A partir de ahí, los partidos del equipo aparecen en el
[listado de próximos partidos](../api-reference.md#listado-de-próximos-partidos-v2mispartidosashx),
con `EsFavorito: true`.

Para dejar de seguirlo, haz la misma llamada con `accion=eliminar` y el mismo `id_equipo`.

## 4. Comprueba los equipos que sigues

Lista los equipos seguidos con `accion=listado` en `/v2/misequipos.ashx`:

```bash
curl -s https://data.source/v2/misequipos.ashx \
-d accion=listado \
-d id_dispositivo={id-dispositivo-guardado} \
-d key={key-guardada}
```

Respuesta (resumida, con un solo elemento de `misequipos`):

```json
{
  "resultado": "correcto",
  "id_dispositivo": "",
  "key": "...",
  "ruta": "https://data.source/",
  "misequipos": [
    {
      "Id": "750064007A004F004E00570069006400420063007200530051004F007400540030006F0041006700440041003D003D00",
      "IdClub": "76007600620055006B006B0055003000780074005700300032004200420067003100630032007A00680041003D003D00",
      "IdCategoria": "58005300330046006300380068004C0036005A006D003900320072003100330056004D0058002F006B0051003D003D00",
      "IdCompeticion": "320056006400520049006A007A0052003400560079004A00500069004F006E003000650056004D00570041003D003D00",
      "IdCategoriaCompeticion": "6C0079004D00530045006F006400370045006D0066006F0068005A0066007200570041006C0057004E0051003D003D00",
      "IdEquipoNotificacion": "836785",
      "Nombre": "FUNDAL ALCOBENDAS \"A\"",
      "Club": "BALONCESTO ALCOBENDAS",
      "Escudo": "...",
      "Delegacion": "Federación de Baloncesto de Madrid",
      "Competicion": "COMPETICIONES FEDERADAS FBM",
      "Categoria": "Cadete Masculino LIGA AHORRAMAS - PLATA/BRONCE",
      "Temporada": "26/27",
      "PartidosJugados": 0,
      "PartidosPerdidos": 0,
      "PartidosGanados": 0,
      "MediaPuntos": 0,
      "MediaPuntosEncajados": 0
    }
  ],
  "jornadas": [],
  "clasificacion": [],
  "error": ""
}
```

Cada elemento de `misequipos` tiene los mismos campos que los de la búsqueda.
El equipo está seguido si su `Id` aparece en la lista.

> Pendiente: documentar la paginación de la búsqueda de equipos.
