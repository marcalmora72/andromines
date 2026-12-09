# PROGRÉS
**Última sessió:** 2026-12-09 · v0.4

**Funciona:** tot el de la v0.3 i, des de la v0.4: models redissenyats amb molt més detall (13 obstacles, 6 xassissos, 5 tipus de rodes, 5 gadgets, pilot, cargol i clau anglesa). Les parts estàtiques es fusionen en una sola malla: menys crides de dibuix que abans (~100-160 vs ~180-300), a canvi de més triangles (~130-260 k).

**A mig fer / no verificat:** rendiment en mòbils reals amb els models nous; sensació de control; equilibri de dificultat i economia; el so només s'ha revisat al codi.

**Branca `avisos-anticipats` (2026-12-09, pendent de validar):** rètol d'avís abans de cada ràfega de vent (amb direcció) i quan s'acosta un obstacle mòbil (senglar, colla, camió de gelats). Idea presa d'una versió externa (v2.html) que va pujar l'usuari. Valors a `TUNING.windWarn` i `TUNING.hazardWarnDist`.

**Pròxim pas exacte:** comentaris de l'usuari sobre els models nous (v0.4). Possible continuació: decorats del paisatge (05_road.js).
