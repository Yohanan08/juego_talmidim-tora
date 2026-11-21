# Talmidim de la Torá

App PWA del ministerio **Yeshúa — La Torá Viviente** para niños y jóvenes:
historias de la Torá, juegos, Alef-Bet, parashá semanal y juegos de mesa para imprimir.

## Subir a GitHub y Vercel

```bash
git init
git add .
git commit -m "Talmidim de la Torá v1"
git branch -M main
git remote add origin https://github.com/Yohanan08/talmidim-tora.git
git push -u origin main
```

En Vercel: **Add New → Project →** elige el repo → *Framework Preset: Other* → **Deploy**.
No necesita compilación; son archivos estáticos.

## Estructura

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Página única de la app |
| `css/styles.css` | Colores y diseño (zona niños clara, zona jóvenes oscura) |
| `js/data.js` | Contenido general: las 54 parashot, trivia y juegos de toda la Torá, profecías, juegos de mesa |
| `js/bereshit.js` | Historia ampliada de cada parashá de Bereshit (niños y jóvenes) |
| `js/parashot-juegos.js` | **Juegos de cada parashá**: lectura de cada día (aliyot), cartas de ¿Quién soy?, preguntas, sopa, memoria y tablero de la aventura |
| `js/dibujos.js` | Dibujos para colorear y rompecabezas (uno por parashá) |
| `js/app.js` | Lógica de pantallas y juegos |
| `sw.js` | Modo sin internet |
| `juegos-de-mesa/` | PDF para imprimir |

## Cambios frecuentes

- **Agregar una historia o pregunta:** edita `js/data.js`. En la trivia, la primera opción es la correcta.
- **Agregar tus juegos (Los Guardianes del Pacto, Academia Torah Kids):** copia el PDF en
  `juegos-de-mesa/`, y en `MESA` (al final de `data.js`) cambia `archivo: null` por la ruta,
  por ejemplo `archivo: "juegos-de-mesa/guardianes-del-pacto.pdf"`. Añádelo también a la lista de `sw.js`.
- **Después de cualquier cambio:** sube el número en `sw.js` (`talmidim-v1` → `talmidim-v2`)
  para que los teléfonos descarguen la versión nueva.

## Parashá de la semana

Con internet, la app consulta en Hebcal la lectura de la semana según Yerushaláyim.
Sin internet muestra la última guardada, y siempre se puede elegir otra a mano.

## Cómo funciona la parashá de la semana

- Con internet, la app pregunta a Hebcal cuál es la parashá de esta semana en Yerushaláyim.
- Cada día se estudia una aliyá: domingo = aliyá 1 … Shabat = aliyá 7.
- Todos los juegos (aventura, ¿Quién soy?, trivia, memoria, sopa, ordena, rompecabezas) toman la parashá de la semana.
  ¿Quién soy? muestra primero las cartas de la aliyá del día.
- Las parashot que todavía no tienen contenido propio usan los juegos de toda la Torá.
- Para agregar un libro nuevo, se suma su bloque en `parashot-juegos.js`, su historia en `bereshit.js` y su dibujo en `dibujos.js`.

## Los Guardianes del Pacto (la aventura)

- Cada parashá tiene su propio tablero de 49 casillas: 7 etapas, una por día de la semana.
- El recorrido cambia según la parashá (serpentina, columnas, espiral o subida a la montaña) y el orden de las casillas también.
  Para cambiar el recorrido de una parashá, edita `DISENO_PARASHA` en `js/app.js`.
- Casillas: Lectura, Sabiduría, Desafío, Bendición, Reflexión, Memoria, En equipo, Prueba, cuatro especiales de la parashá y la meta.
- Para ganar hay que llegar a la meta cumpliendo el pacto (monedas Shalom, respuestas de Sabiduría, desafíos y reflexión).
- Cada PDF de Bereshit trae el mismo tablero para imprimir, con reglas, muñequitos para recortar, monedas y cartas.
