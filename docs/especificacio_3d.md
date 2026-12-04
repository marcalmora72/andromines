Actua com un desenvolupador sènior de videojocs web 3D especialitzat en Three.js, físiques arcade estil #DRIVE, sistemes de partícules, Web Audio API i experiències *Mobile-First* a 60 FPS.

Vull que programis el joc **"BAIXADA D'ANDRÒMINES"** en **un únic fitxer `index.html`** totalment funcional, sense dependències externes més enllà de Three.js via CDN oficial (per exemple `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`) i sense carregar imatges o fitxers d'àudio externs. Tot el progrés (Cargols Daurats, peces desbloquejades, rècords, medalles, fantasma i estat del tutorial) s'ha de desar a `localStorage`.

### 1. CONCEPTE, ESTÈTICA I ARQUITECTURA

* **Temàtica:** Baixada d'andròmines casolanes sense motor inspirada en la Festa Major mediterrània, amb jugabilitat *endless downhill runner* a l'estil **#DRIVE**.

* **Estètica 3D (*Low-Poly*):** Models procedimentals nets, colors càlids, boira atmosfèrica (`THREE.FogExp2`), il·luminació direccional i ambient, públic estilitzat als vorals, banderoles i ambient festiu.

* **Controls ultra-simples (mòbil i escriptori):**

  * **Esquerra / Dreta** (meitat esquerra/dreta de la pantalla o tecles A/D / fletxes): gir i esquiva; mantenir premut en un revolt inicia **derrapada (*drift*)** amb multiplicador de punts i impuls a la sortida.

  * **Botó central / Espai:** activa el **Gadget** (amb estat visual de disponible, actiu o en recàrrega).

* **Supervivència:** Barra d'**Integritat Estructural**. Els xocs redueixen la integritat, fan saltar partícules i sacsegen la càmera; arribar a 0 finalitza la partida. Recollir **Claus angleses** repara integritat; les **Rampes de fusta** fan saltar i donen bonificació; esquivar a tocar (**Near Miss**) dona punts extra.

### 2. FASE 1: EL TALLER, PECES I REPTES SECRETS

* **Escena del taller:** L'andròmina es mostra en 3D sobre una plataforma de fusta en un ambient càlid de Festa Major, amb el **pilot *low-poly*** (casc i bufanda) i selector de circuit o mode *Travessia*.

* **Categories de peces (3 mòduls):**

  1. **Xassís:** *Caixa de Fruita* (inicial gratuïta, àgil i fràgil), *Barril de Vi* (15 cargols, equilibrat), *Banyera Antiga* (40 cargols, pesada i resistent), *Carro de Supermercat* (80 cargols, ràpid i esbojarrat).

  2. **Rodes:** *Rodes de Carretó* (inicial gratuïta, equilibrades), *Rodes de Patinet* (20 cargols, gir ràpid i derrapada nerviosa), *Rodes de Bicicleta* (50 cargols, bona velocitat punta).

  3. **Gadget:** *Sense Gadget / Banderola* (inicial gratuïta), *Extintor Turbo* (30 cargols), *Botzina de Fira* (60 cargols).

* **Estadístiques visibles:** Cada combinació mostra barres d'1 a 10 per a **Velocitat**, **Derrapada** i **Resistència**.

* **6 Peces Especials o Secretes (desbloqueig per repte amb indicador de progrés i avís festiu en desbloquejar-se):**

  1. **Caldera de Vapor de Llautó** (Xassís · Vel. 8 / Der. 5 / Res. 9): allibera vapors càlids en derrapar i manté l'inèrcia. *Repte:* recollir 150 *Cargols Daurats* en total o acumular 20 s de derrapada.

  2. **Llit de Matoll de Ferro** (Xassís · Vel. 5 / Der. 6 / Res. 10): absorbeix xocs laterals i fa rebotar l'andròmina amb molles visibles. *Repte:* xocar contra 25 obstacles al llarg de diverses baixades.

  3. **Rodes de Carro d'Època** (Rodes · Vel. 6 / Der. 4 / Res. 10): passen per sobre dels clots sense perdre ritme. *Repte:* completar 1.000 m en una sola baixada amb les *Rodes de Carretó*.

  4. **Rodes de Monocicle Acrobàtic** (Rodes · Vel. 9 / Der. 10 / Res. 4): gir instantani i derrapades tancades, però penalitzen amb cops seguits. *Repte:* fer 5 *Near Miss* en una mateixa partida.

  5. **Turbina de Ventilador Industrial** (Gadget · Vel. 9 / Der. 7 / Res. 6): empenta d'aire contínua que desvia objectes lleugers. *Repte:* arribar a 750 m amb qualsevol xassís bàsic.

  6. **Campana d'Ermita / Baròmetre de Coure** (Gadget · Vel. 7 / Der. 8 / Res. 8): bonificació d'estil i estabilitat en corbes. *Repte:* completar el mode *Travessia* passant per almenys dos circuits en una partida.

### 3. CIRCUITS TEMÀTICS I MODE TRAVESSIA

Selector al taller per escollir circuit o **Travessia** (canvi progressiu de circuit cada 500 m), reciclant segments de carretera per mantenir 60 FPS:

1. **Carretera de Costa:** Migdia radiant, cel blau intens, aigua a un costat, asfalt càlid, ràfegues de vent lateral suau i obstacles com para-sols tombats, gandules i camions de gelats lents.

2. **Bosc del Montnegre:** Tarda daurada (*golden hour*), raigs de sol entre pins, boira càlida-daurada, pista forestal amb més derrapada i obstacles com troncs caiguts, pinyes gegants, bassals de fang (frenen) i senglars creuant.

3. **Carrers de Festa Major:** Capvespre festiu, fanalets encesos, banderoles i confeti, llambordes amb micro-vibracions i obstacles com caixes de begudes, bales de palla, gegants/capgrossos estàtics i grups de públic.

### 4. PAISATGE SONOR PROCEDIMENTAL (WEB AUDIO API)

Sense fitxers externs, amb transicions suaus en el mode *Travessia* i botó de silenciar (`Mute`):

* **Carretera de Costa:** Onades amb soroll filtrat modulat per un LFO lent i brisa marina; so d'asfalt net.

* **Bosc del Montnegre:** Vent entre fulles amb soroll filtrat i cants d'ocells sintetitzats periòdicament; so de graveta/pols.

* **Carrers de Festa Major:** Ambient festiu amb percussió suau a distància i esclats d'ànim; so de llambordes.

### 5. RÈCORDS LOCALS, MEDALLES I FANTASMA (*GHOST RUN*)

* **Rècords per circuit i Travessia:** Top 3 local a `localStorage` amb metres, puntuació i configuració de peces usada.

* **Medalles graduades per distància:**

  * *Carretera de Costa:* Bronze 250 m · Plata 600 m · Or 1.100 m.

  * *Bosc del Montnegre:* Bronze 200 m · Plata 500 m · Or 950 m.

  * *Carrers de Festa Major:* Bronze 220 m · Plata 550 m · Or 1.000 m.

  * *Mode Travessia:* Bronze 400 m · Plata 1.000 m · Or 1.800 m.

* **Medalles d'habilitat:** Bonificació extra de *Cargols Daurats* en aconseguir-les per primer cop (derrapades llargues, *Near Miss*, reparació d'urgència amb poca integritat o superar distància sense gadget).

* **Fantasma del propi rècord:** Enregistra la millor baixada de cada circuit/Travessia, es mostra com un model 3D semitransparent sense col·lisions físiques, inclou un indicador discret de metres a favor/en contra i té un interruptor al taller per activar-lo o amagar-lo.

### 6. MILLORES 3D, POLIMENT DE PARTIDA I ERGONOMIA MÒBIL

* **Pilot i derrapada expressius:** Inclinació del tronc, el cap i la bufanda/cinta amb el gir i la velocitat; sacsejada en sotracs o poca integritat; angle de *drift* visible, inclinació lateral del xassís, ajust subtil de càmera i pools de partícules reutilitzables (pols/escuma, espurnes/fusta, ratlles de vent).

* **Inici i final àgils:** Transició fluida del taller a la baixada i resum clar al final de partida amb botons ràpids per **TORNAR AL TALLER** o **REPETIR BAIXADA**.

* **Mòbil (*Portrait* i *Landscape*):** Controls tàctils còmodes per als polzes amb `env(safe-area-inset-*)`, `touch-action: none`, prevenció de zoom/menús accidentals i HUD llegible en ambdues orientacions.

### 7. TUTORIAL INTEGRAT AL 1R CAPÍTOL

En el primer tram de la primera baixada (i reactivable des del menú/taller), ensenya progressivament i sense pauses molestes:

1. Girar/esquivar un obstacle fàcil.

2. Mantenir el gir en una corba per derrapar.

3. Recollir *Cargols Daurats* i una *Clau Anglesa* per veure la reparació.

4. Provar el *Gadget* si n'hi ha, fent desaparèixer cada avís tan bon punt es completa l'acció abans de passar sense talls a la baixada normal.