# Fusión de Megas

Draft en línea para 2 jugadores, basado en el formato de video «elegí tus Megas y fusionalas»:

1. 8 rondas. En cada una salen 3 Megas al azar (las mismas para los dos; ninguna se repite en la partida).
2. Cada jugador arma en secreto una fusión: **stats** de una Mega, **tipo** de otra y **habilidad** de la tercera,
   **4 movimientos** con al menos uno aprendible por cada Mega, y el **aspecto** (qué Mega se ve, para despistar).
3. Cuando confirman los dos, se revelan las fusiones de la ronda.
4. Al final cada uno tiene 8 fusiones. La pelea (al mejor de 3 en Showdown, el que pierde cada pelea banea una
   fusión del rival) es el paso siguiente: todavía no está armada. El draft se exporta en JSON para eso.

## Cómo se juega en línea

El anfitrión abre la página sin parámetros, crea la sala y le pasa el enlace (`?sala=CÓDIGO`) al rival.
La conexión usa el servicio de salas propio (`Proyectos/salas-pokemon`, Cloudflare). La pantalla del anfitrión
lleva la partida; el invitado manda sus elecciones. Si cualquiera recarga, vuelve al mismo punto.

## Datos

- `npm run data` → `src/data/dex.json` desde el paquete `pokemon-showdown` (versión fijada): 95 Megas y Primales,
  sus stats, habilidad y movimientos aprendibles en National Dex (sin Z, Max, OHKO ni Poder Oculto).
  Nombres de movimientos y habilidades en inglés, como en Showdown.
- `npm run sprites` → `public/sprites/` desde el servidor de sprites de Showdown (descarga única, despacio).
  Las Megas que todavía no tienen sprite usan el de su forma base con una marca «MEGA»
  (lista en `src/data/sprites-base.json`).

## Desarrollo

```
npm install
npm run dev        # http://localhost:5390
npm test
npm run build
```

Para probar sin tocar el servicio publicado: levantar `salas-pokemon` (`npm run dev`, puerto 8787) y abrir
`http://localhost:5390/?servidor=ws://127.0.0.1:8787`.
