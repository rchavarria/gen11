# Cómo buscar un equipo al que seguir

Para recibir los partidos de un equipo en el
[listado de próximos partidos](../api-reference.md#listado-de-próximos-partidos-v2mispartidosashx)
primero hay que encontrarlo en la fuente con la búsqueda de equipos.

## Antes de empezar

Necesitas un `id_dispositivo` y una `key` válidos.

Antes de llamar a `busqueda.ashx`, asegúrate de que la `key` es válida forzando el
registro del dispositivo en `dispositivo.ashx` (ver
[Registrarse](../api-reference.md#registrarse)). Usa siempre el mismo `uid` para
conservar los equipos que ya sigues:

```bash
curl -s https://data.source/dispositivo.ashx \
-d accion=registrar \
-d uid={uid-guardado} \
-d plataforma=android \
-d tipo_dispositivo=mobile \
-d version=5.0.35
```

Si el `uid` ya estaba registrado, la respuesta trae `"error": "uuid ya registrado"`,
pero incluye una `key` nueva: guárdala y úsala en la búsqueda. Con un `uid` nuevo
la respuesta es `resultado:"correcto"` y hay que guardar también el `id_dispositivo`.
`node src/renew-key.js` hace esto mismo y guarda la key en `config.json`.

Recuerda las reglas de la fuente (ver [data-source.md](../data-source.md)):

- Haz las peticiones una a una, nunca en paralelo, y espera ~3-5 segundos entre ellas.
- Cada respuesta trae una `key` nueva: guárdala y úsala en la siguiente petición.
  Si no, la siguiente fallará con «Faltan parámetros».
- `id_dispositivo` y `key` llevan el carácter `=`. Pásalos tal cual, sin codificar:
  la fuente no reconoce `%3D`.

## 1. Averigua el nombre del club

La búsqueda es por texto, con el nombre del **club**, que no siempre se parece al
del equipo. Algunos ejemplos:

| Equipo                   | Club                                 |
| ------------------------ | ------------------------------------------------- |
| Selección C. Madrid| SELECCIONES AUTONÓMICAS DE LA COMUNIDAD DE MADRID |
| FUNDAL ALCOBENDAS "A"    | BALONCESTO ALCOBENDAS                |
| MOVISTAR ESTUDIANTES "A" | ESTUDIANTES                          |
| LASO ACADEMY "A"         | GIGANTES YOUTH SPORTS ACADEMY C.D.B. |
| JANSEN BT "A"            | TORRELODONES A.D.                    |

Si solo conoces el nombre del equipo, búscalo en un partido suyo: los resultados
de [buscar partido](../api-reference.md#buscar-partido-v2busquedaashx) y de los
próximos partidos incluyen `NombreClubLocal` y `NombreClubVisitante`.

## 2. Busca el equipo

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

## 3. Elige el equipo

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

## 4. Sigue al equipo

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

## 5. Comprueba los equipos que sigues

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
