# GDD · Baixada d'Andròmines (versió 3D)

Document de referència complet: `docs/especificacio_3d.md` (especificació de l'usuari). Aquí només hi ha el resum i les decisions.

## Concepte
Endless downhill runner 3D low-poly de baixades d'andròmines de Festa Major. Joc original inspirat en el gènere de #DRIVE.

## Jugador i objectiu
Baixar tants metres com es pugui abans que la integritat arribi a 0. Recollir Cargols Daurats per desbloquejar peces.

## Mecàniques
Gravetat del pendent, gir i esquiva, derrapada amb multiplicador i impuls de sortida, rampes, Near Miss, claus angleses, fang i clots, vent lateral (Costa), gadgets amb recàrrega.

## Controls
Esquerra/Dreta (A/D, fletxes, meitats de pantalla). Gadget: Espai o botó central. Esc: pausa.

## Càmera
Tercera persona darrere l'andròmina; s'allunya i obre el camp de visió amb la velocitat.

## Progressió
Cargols (preus de l'especificació), 6 peces secretes per repte, medalles per distància i d'habilitat, top 3 local i fantasma per mode.

## Estil visual i so
Imatge de referència de l'usuari (4/12/2026): carrer mediterrani amb façanes ocres i taronges, persianes de fusta, teules, pins, banderoles, bales de palla quadrades, mar al fons, pilot amb casc d'aviador de cuir, ulleres i bufanda de colors, menú amb rètols de fusta i títol groc-taronja amb contorn fosc.

## Decisions aprovades
- 2026-12-04: pivot de 2D lateral a 3D estil endless runner (usuari).
- 2026-12-04: l'especificació 3D substitueix l'economia de Tiquets del GDD 2D (usuari).
- 2026-12-04: la cursa acaba en una meta (arc ARRIBADA) a la distància de la medalla d'Or; el rècord és el temps d'arribada (qui no arriba es classifica pels metres) (usuari).
- 2026-12-09: avisos anticipats en pantalla: ràfega de vent (1,2 s abans, amb direcció) i obstacles mòbils a 75 m (usuari).
- 2026-12-04: so de llambordes suau (remor greu, sense espetec) i menys sacseig de càmera (usuari: «les llambordes fan soroll»).

## Decisions provisionals (pendents de validar)
- ENTRENAMENT = baixada amb el tutorial activat (la imatge el mostra al menú; l'especificació no el defineix).
- La Banderola gratuïta no té efecte (només decorativa). Els gadgets es recarreguen (estat disponible/actiu/recàrrega).
- Medalles d'habilitat: Derrapada llarga (3 s, +20), Pèl de gamba (8 Near Miss, +25), Reparació d'urgència (<20 %, +20), A pèl (500 m sense gadget, +25).
- Medalles per distància donen 10/25/50 cargols la primera vegada.
- Les estadístiques 1-10 es calculen 45 % xassís, 40 % rodes, 15 % gadget.
