# Antes de empezar

Pasos previos comunes a las guías:

- [Cómo buscar un equipo al que seguir](search-team.md)
- [Cómo buscar un partido y obtener su marcador y estadísticas](search-game.md)

## 1. Consigue una key válida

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

## 2. Averigua el nombre del club

Las llamadas a `busqueda.ashx` (tanto `buscarEquipo` como `buscarPartido`) buscan
por el nombre del **club**, no por el del equipo. Si en `texto` pones el nombre del
equipo, lo normal es no encontrar nada, por eso es tan importante saber cómo se
llama el club. Y no siempre se parece al nombre del equipo. Algunos ejemplos:

| Equipo                     | Club                                              |
| -------------------------- | ------------------------------------------------- |
| Selección C. Madrid        | SELECCIONES AUTONÓMICAS DE LA COMUNIDAD DE MADRID |
| FUNDAL ALCOBENDAS "A"      | BALONCESTO ALCOBENDAS                             |
| MOVISTAR ESTUDIANTES "A"   | ESTUDIANTES                                       |
| LASO ACADEMY "A"           | GIGANTES YOUTH SPORTS ACADEMY C.D.B.              |
| JANSEN BT "A"              | TORRELODONES A.D.                                 |
| REAL MADRID                | REAL MADRID C.F.                                  |
| SPANISH BASKETBALL ACADEMY | ELITE INTERNATIONAL SCHOOL C.D.E                  |

Si solo conoces el nombre del equipo, búscalo en un partido suyo: los resultados
de [buscar partido](../api-reference.md#buscar-partido-v2busquedaashx) y de los
próximos partidos incluyen `NombreClubLocal` y `NombreClubVisitante`.
