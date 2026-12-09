# AGENTS.md · Baixada d'Andròmines

## Tecnologia i justificació
- **Three.js r128** via cdnjs (ho demana l'especificació; és l'UMD estable, permès pels artifacts).
- JavaScript pla, sense build tools externs. Àudio 100% Web Audio API. Gràfics 100% procedurals (sense imatges).
- Física arcade pròpia (no cal motor de físiques: carretera en coordenades `s` (distància) i `x` (lateral)).

## Estructura
```
src/template.html   HTML + CSS (menú, taller, HUD, fitxes)
src/js/00_config.js TUNING, peces, secrets, circuits, medalles, obstacles  ← valors ajustables
src/js/01_util.js   utilitats
src/js/02_save.js   localStorage (cargols, peces, rècords, medalles, fantasmes, tutorial)
src/js/03_audio.js  so procedural i ambient per circuit
src/js/04_models.js models low-poly (andròmina, pilot, obstacles, recollibles)
src/js/05_road.js   carretera infinita, trossos reciclats, paisatge per circuit
src/js/06_fx.js     partícules instanciades i ratlles de vent
src/js/07_world.js  renderer, cel, llums, barreja d'ambients, escena del taller
src/js/08_race.js   jugabilitat, gadgets, tutorial, fantasma, final de partida
src/js/09_ui.js     DOM: menú, taller, HUD, resultats, avisos
src/js/10_main.js   estats, entrada (teclat/tàctil) i bucle
build.mjs           ajunta-ho tot a index.html
docs/               especificació de l'usuari
```

## Com executar-lo
`node build.mjs` genera `index.html` (el fitxer que es publica). Obre'l al navegador (cal connexió per a Three.js i les fonts).

## Com provar-lo
Proves automàtiques amb Playwright + Chrome headless (vegeu `tests/` a la sessió): menú, taller, compra, cursa amb pilot automàtic, resultats, fantasma, gadgets, desbloqueig secret, vertical tàctil. `window.Andromines` exposa `App, Race, Save, Road, World, UI, Input` per a proves.

## Convencions
Identificadors en anglès, comentaris i textos en català. Valors ajustables a `TUNING` (00_config.js).

## Proves bàsiques (han de funcionar sempre)
1. El menú carrega sense errors a la consola i els rètols TALLER / CURSA / ENTRENAMENT funcionen.
2. Al taller es pot muntar, comprar (si hi ha cargols) i veure el progrés de les peces secretes.
3. La cursa comença amb compte enrere; esquerra/dreta giren; mantenir el gir derrapa; Espai/botó central activa el gadget.
4. Xocar treu integritat; la clau anglesa la repara; a 0 surt el resum amb REPETIR / TORNAR AL TALLER.
5. Rècord, medalles, cargols i fantasma es desen i persisteixen en recarregar.

## Repositori
Remot: https://github.com/marcalmora72/andromines (públic, branca `main`). Des d'aquí es pot fer push de commits, però no d'etiquetes (el proxy les refusa): les etiquetes v0.1–v0.5 viuen al `git bundle` de `/mnt/project-files/andromines/andromines.bundle`, que es manté com a còpia completa. La branca `prototip-2d-lateral` (versió 2D aturada) no és a cap dels dos.
