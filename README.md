# Abyssal Circuit

[![Make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Puesto en Make.fun](https://make.fun/badge/best-arcade-game-20261201-2000/CaletAquino/abyssal-circuit/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Premio en Make.fun](https://make.fun/badge/best-arcade-game-20261201-2000/CaletAquino/abyssal-circuit/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

Arcade submarino de puntuación para navegador de escritorio. Fija el ancla, extiende el cable y maniobra para interceptar criaturas. Cada décima oleada es un combate contra el guardián del sector. Al vencerlo, la nave cruza un portal al siguiente mapa. Después de la oleada 60, la partida vuelve a Kelp Cathedral en la 61 y sigue escalando.

## Jugar

Abre `game/index.html` en Chrome. El juego incluye sus recursos y funciona directamente desde disco o desde un servidor estático. La interfaz está en inglés.

| Acción | Teclado | Ratón |
| --- | --- | --- |
| Pilotar | WASD o flechas | Mover el puntero dentro de la arena |
| Soltar o recoger el ancla | Espacio | Clic izquierdo |
| Descargar el condensador | Mayús | Clic derecho |
| Pausa | Esc | Botón **Pause** |
| Silenciar | M | Botón **Sound** |
| Elegir mejora | 1, 2 o 3 | Clic en la carta |

- Separa la nave del ancla para activar el cable. Recógelo antes de alcanzar el límite cuando necesites escapar o cambiar el ángulo de intercepción.
- Cada baja aumenta el multiplicador, que se mantiene entre oleadas. El tercer golpe recibido lo devuelve a ×1 y descuenta el 15 % del marcador. El contador de golpes empieza de nuevo tras cada reinicio. El cable dorado otorga un bono adicional y las perlas dan puntos y energía.
- Con el condensador listo, una descarga recorre el cable y golpea a varias criaturas. Sin ancla, la descarga se concentra alrededor de la nave. El cable también neutraliza proyectiles.
- Cada tres oleadas, elige una de tres cartas aleatorias entre 20 mejoras. Cuando coinciden una elección y un cambio de sector, el portal se activa después de elegir.
- Las cinco primeras oleadas, cada tercera oleada posterior y los jefes pueden devolver una vida al superarlos. El mejor marcador y la preferencia de sonido se guardan en el navegador.
- Los contornos discontinuos marcan ataques pendientes. Los contornos luminosos indican que el ataque está activo. Cada jefe tiene tres fases y un cierre musical que termina antes de cruzar el portal.

## Sectores

| Oleadas | Sector | Guardián | Motivo musical |
| --- | --- | --- | --- |
| 1–10 | Kelp Cathedral | The Lantern King | *Procession of the Shoal* |
| 11–20 | Graveyard Fleet | The Iron Dredge | *Bell of the Drowned Fleet* |
| 21–30 | Glass Gardens | Vesper, the Prism Manta | *A Thousand Refractions* |
| 31–40 | Furnace Divide | The Cinder Wyrm | *Breath Below the Fault* |
| 41–50 | Whale Fall | Ossuary Mother | *The Ivory Requiem* |
| 51–60 | The Hadal Eye | The Unblinking Deep | *The Eye Without a Night* |

## Hacer el dossier

Desde `Arcade01`, con Node.js 22.18 o posterior, en PowerShell:

```powershell
$env:MAKEFUN_OUTPUT_DIR = 'out'
node main.ts
```

`out/` contiene el juego, las cuatro capturas y `dossier.json`. El script utiliza la versión de `vendor/makefun-game.ts` del kit oficial. La primera captura por nombre es la portada. Las cuatro imágenes proceden de partidas en Chrome headless y se conservan como salieron del navegador. [Bases de Make.fun](https://make.fun/bounty/best-arcade-game-20261201-2000)

## Pruebas locales

Con Playwright 1.57.0 y Chrome disponibles, ejecuta `node test/playwright.cjs <prueba>`. `ARCADE_PLAYWRIGHT` puede señalar una instalación existente del módulo y `ARCADE_CHROME` puede indicar la ruta de Chrome. Las pruebas usan un perfil aislado, silencian la salida del navegador y bloquean las solicitudes web del juego.

| Prueba | Cobertura |
| --- | --- |
| `smoke`, `layouts` | Arranque, mandos, pausa, récord, reinicio y ajuste a ventanas estrechas |
| `progression` | Cartas al azar, dos penalizaciones consecutivas, recuperación, rayos evitables y vuelta a la oleada 61 |
| `bosses` | Escenarios controlados para comprobar las 18 fases, los tres minijefes del Lantern King, los seis cierres y los cambios de mapa |
| `audio` | Síntesis en `OfflineAudioContext` de los seis temas y comprobación de clímax y colas musicales |
| `playthrough` | Partida desde el título usando teclado y ratón de Playwright. `ARCADE_TARGET_WAVE` fija la meta. |
| `shots` | Dimensiones, peso y composición de las cuatro capturas de concurso |
| `gallery` | Comparativa visual de los seis sectores a partir de las capturas de `bosses` |

Make.fun también verifica la titularidad del repositorio, las transcripciones originales de desarrollo y la firma de la billetera. [Kit oficial](https://make.fun/c/best-arcade-game-20261201-2000/kit)

## Licencia

El código y el arte del juego se distribuyen bajo la [licencia MIT](LICENSE).
