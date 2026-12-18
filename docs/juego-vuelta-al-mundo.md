# 🌍 La vuelta al mundo: las reglas del juego

> Documento de diseño. **Manda este documento:** antes de programar algo del juego, se mira aquí.
> Si algo no cuadra, se cambia primero el documento y después el código.
> Los números marcados con *(ajustable)* se revisan tras las pruebas con alumnos.

---

## 0. En una frase

**Cuatro equipos de colores se pelean por el mapa del mundo.** Atacas países respondiendo preguntas de los cursos.
Tus personajes, que consigues acabando cursos, te ayudan a conquistar. Las lecciones de tu equipo defienden vuestros países.

### Principios (no se rompen nunca)

1. **Todo empieza por aprender.** Los personajes salen de acabar cursos, y la defensa sale de hacer lecciones.
2. **Las preguntas son iguales para todos.** Los personajes no ayudan a responder: ayudan en el mapa. Gana quien más sabe.
3. **Lo tuyo nunca se pierde.** Ni personajes, ni niveles, ni monedas, ni trofeos. Solo se pueden perder países, que son del equipo.
4. **Lo de cada día dura unos 3 minutos.**
5. **Cambian las caras, no las reglas.** Añadir cursos o personajes no añade reglas nuevas.
6. **Todo lo decide el servidor.** El navegador solo enseña y envía lo que pulsas.

---

## 1. Palabras del juego

| Palabra | Qué es |
|---|---|
| **Equipo** | Uno de los 4 colores: 🔵 Azul, 🔴 Rojo, 🟢 Verde y 🟡 Amarillo |
| **País** | Uno de los 232 países del mapa. Es de un equipo o está libre |
| **Defensa** | Los puntos que aguanta un país. Si llega a 0, cambia de dueño |
| **Ataque** | Responder 5 preguntas para quitar defensa a un país |
| **Reto** | Un ataque a un país de otro equipo: tú contra alguien de ese equipo |
| **Victoria** | Un ataque o una defensa ganados |
| **Personaje del álbum** | Los de los cursos: se consiguen acabando el curso y dan monedas cada día |
| **Personaje del juego** | Otros distintos, con una habilidad que te ayuda en el mapa. Normal, Plata u Oro (Oro es la mejor) |
| **Sobre** | Un premio sorpresa con un personaje del juego |

---

## 2. Equipos

- **A quién le toca cada equipo.** Cada alumno entra en el equipo con **menos activos** (personas que han hecho algo en los últimos 14 días). Si hay empate, al que tenga menos miembros en total. Si sigue el empate, a cualquiera de ellos al azar.
- **Cuándo se asigna.** La primera vez que el alumno abre el juego. Los alumnos que ya existen se reparten así el día de la apertura, empezando por los más activos para que queden equilibrados.
- **Es para siempre.** Solo un administrador puede cambiar a alguien de equipo, y queda apuntado en el registro de actividad.
- **Los administradores no tienen equipo.** Ven todo, pero no atacan, no defienden y no suman.
- **Sin capitales.** Ningún equipo tiene capital: todos empiezan sin países y cualquier país se puede conquistar (decidido el 5 de diciembre de 2026).
  - Propuesta: 🔵 Islandia, 🔴 Panamá, 🟢 Túnez y 🟡 Sri Lanka.
  - Son países medianos, en continentes distintos y lejos entre sí.

---

## 3. El mapa

### 3.1 Defensa de cada país

Depende de su tamaño, que ya está en los datos del mapa:

| Tamaño | Países | Defensa máxima *(ajustable)* |
|---|---|---|
| 1 · Pequeño | 110 | 3 |
| 2 · Mediano | 44 | 6 |
| 3 · Grande | 39 | 10 |
| 4 · Muy grande | 25 | 16 |
| 5 · Enorme | 14 | 24 |

**España y Latinoamérica tienen el triple de defensa máxima** (casi todos los alumnos son de allí, así que son los países más disputados): España, México, Guatemala, Belice, Honduras, El Salvador, Nicaragua, Costa Rica, Panamá, Cuba, República Dominicana, Puerto Rico, Haití, Colombia, Venezuela, Ecuador, Perú, Bolivia, Chile, Argentina, Uruguay, Paraguay y Brasil.

Hacen falta unas 1.720 victorias para conquistar el mapa entero. Con unas 190 victorias por semana (40 activos, unos 4 días por semana, unos 2 ataques al día y ganando el 60 % de las veces), **el mapa se llena en unos 2 meses**. Después empieza el robo.

### 3.2 Países libres

- Cada equipo lleva **su propio avance** en cada país libre.
- El primer equipo que llega a la defensa máxima se queda el país. En ese momento se borra el avance de los demás equipos en ese país.
- Así ningún equipo se lleva un país que ha trabajado otro solo por dar el último golpe.

### 3.3 Países con dueño

- **Al conquistar un país**, empieza con la **mitad de su defensa máxima**, redondeando hacia arriba.
- **Las lecciones lo defienden.** Cada lección que completa un miembro suma **+1 de defensa** al país más débil de su equipo que no esté al máximo.
  - Si hay empate entre varios países, va al más grande.
  - Si todos están al máximo, no pasa nada.
  - Solo cuenta **la primera vez** que se completa cada lección.
- **Desgaste.** Si el equipo lleva **3 días sin ninguna lección**, cada noche sus países pierden 1 de defensa, sin bajar nunca de 1.
- **Defensa 0 = cambio de dueño.** El país pasa al equipo atacante con la mitad de su defensa máxima.

### 3.4 «A punto de caer»

- Cada jugador **elige qué país ataca**. No hay país obligatorio ni objetivo que valga doble.
- Arriba del mapa sale la lista **«A punto de caer»**: los 3 países donde tu equipo está más cerca de ganar, con su avance. Por ejemplo: «España 7/10 · Marruecos 4/6 · Chile 2/3».
  - Cuentan los países libres donde tu equipo lleva avance y los países enemigos con poca defensa.
  - Se ordenan por lo que falta en proporción: primero el que está más cerca del final.
- Así el equipo se junta solo en los mismos países, sin tener que organizarse.

### 3.5 Continentes

- Un equipo **controla un continente** si tiene **más de la mitad** de sus países (todos cuentan):

| Continente | Países | Para controlarlo |
|---|---|---|
| África | 56 | 29 |
| Europa | 51 | 26 |
| Asia | 50 | 26 |
| Norteamérica | 38 | 20 |
| Oceanía | 23 | 12 |
| Sudamérica | 14 | 8 |

- **Lo que da:** mientras lo controla, cada miembro que ha jugado esa semana recibe **un sobre extra cada lunes**.
- Más adelante, cada continente tendrá **su personaje de continente**, que solo se ve en la vitrina del equipo.
- Se calcula en el momento: si el equipo pierde países y baja de la mitad, deja de controlarlo.

---

## 4. Cómo se ataca

### 4.1 Límites

- **3 ataques al día** por persona *(ajustable)*. El día es el de España: cambia a las 00:00. Se suman los de la habilidad Ataque extra, los comprados en la tienda y los ganados con Contraataque.
- Puedes tener **5 retos abiertos a la vez** como atacante, esperando a que el rival responda.
- No puedes atacar un país de tu propio equipo.

### 4.2 Las preguntas

- Salen del **banco de preguntas de las lecciones**, pero solo de las preguntas **aprobadas**.
- Cada ataque tiene **5 preguntas**, y se intenta que ninguno de los dos jugadores haya visto ninguna en los últimos 30 días.
- Se enseñan **de una en una**. Cada pregunta tiene **20 segundos**.
- **El servidor apunta la hora** en que te enseña cada pregunta y la hora en que respondes. Si respondes tarde, cuenta como fallo.
- La respuesta correcta **no se envía nunca al navegador** antes de que respondas.
- **Puntuación de cada pregunta:**
  - si aciertas: 100 puntos más hasta 50 por rapidez, en proporción al tiempo que te sobre;
  - si fallas: 0.

  La puntuación del ataque es la suma de las 5.
- **Si cierras la página a mitad**, al volver sigues donde estabas, pero el tiempo de la pregunta ha seguido corriendo.

### 4.3 Atacar un país libre

1. Respondes las 5 preguntas.
2. **Con 4 aciertos o más**, ganas: tu equipo suma avance en ese país según tu daño (ver 4.5).
3. En tu primera semana basta con **3 aciertos** (ver la sección 9).

### 4.4 Retar en un país de otro equipo

1. Respondes tus 5 preguntas. El reto queda guardado contra **el equipo que tiene el país en ese momento**.
2. **Elección del defensor:** alguien del equipo dueño que esté activo (ha jugado en los últimos 14 días), que no esté en su primera semana y que tenga menos de 3 defensas pendientes. Entre los que cumplen esto, se elige al que tenga menos defensas pendientes, y si empatan, uno al azar.
3. **Si nadie cumple las condiciones**, se juega como un país libre: con 4 aciertos ganas.
4. **El defensor tiene 24 horas** para responder **las mismas 5 preguntas**. Recibe un aviso.
5. **Rescate:** si quedan **menos de 6 horas** y el defensor no ha respondido, **cualquier compañero de su equipo** puede responder en su lugar. El primero que empiece se lo queda.
6. **Quién gana:**
   - el que tenga más puntos;
   - **si empatan, gana el defensor**;
   - si nadie responde a tiempo, gana el atacante.
7. **El resultado se aplica cuando termina el reto**, ya sea porque responde el defensor o porque se acaba el tiempo.
   - Si el atacante gana, el país pierde tanta defensa como su daño.
   - Si gana el defensor, se aplica la habilidad Muralla si la tiene.
8. **Si el país ha cambiado de dueño antes de terminar el reto**, el reto se cierra sin efecto en el mapa. Los premios personales sí se dan: sobre y monedas.

### 4.5 Daño de una victoria

```
daño = 1 + habilidad de ataque (Golpe) + Doble (si es tu primera victoria del día) + Revancha (si toca)
máximo: 4
```

### 4.6 Premios por partida

| Qué | Premio *(ajustable)* |
|---|---|
| Ganar un ataque | 1 sobre de victoria y 2 monedas × tu nivel |
| Ganar una defensa, también si es un rescate | 1 sobre de victoria y 2 monedas × tu nivel |
| Perder | 1 moneda × tu nivel, por participar |
| Tu equipo conquista un país | 5 monedas × tu nivel para quien dio el golpe final |

Las monedas se multiplican por tu nivel (9.5): al principio ganas muy poquitas y cada vez más.

---

## 5. Los personajes

Hay **dos clases de personajes** y cada una hace una sola cosa (diciembre 2026):

**Nombres (diciembre 2026):** los del álbum se llaman siempre **cromos** y los del juego, **personajes**. Los cromos llevan todos **el mismo marco blanco de pegatina**, sin Normal/Plata/Oro a la vista (solo brillo dorado si apruebas el curso entero). Normal, Plata y Oro son solo de los personajes (Icono se quitó en diciembre de 2026: los 5 que lo eran pasaron a Oro). La Tienda lo explica en «¿Qué cartas hay?».

**Imágenes de los personajes:** verticales 3:4 (ideal 1200 × 1600), personaje entero y centrado. **El fondo dice su forma: Normal blanco, Plata plateado, Oro dorado.** De momento todos llevan un **icono provisional** con ese fondo (su emoji, public/seed/personajes/*.svg); Pau irá pasando las imágenes nuevas.

| | 📗 **Personajes del álbum** | 🃏 **Personajes del juego** |
|---|---|---|
| **Quiénes son** | Los de los cursos (uno por curso) | Otros distintos, solo del juego (5.3) |
| **Cómo se consiguen** | **Acabando su curso.** Nada más: no se compran ni salen en sobres | En **sobres** y en la **tienda** |
| **Qué hacen** | **Dan monedas cada día** (5.1) | Cada uno tiene **una habilidad** que te ayuda en el mapa (5.2) |
| **Dónde se ven** | En el álbum (pestaña «Álbum», arriba) | En Mis personajes |

Quitados (diciembre 2026): **tus 5** (ahora cuentan todos tus personajes del juego), las **copias** y subir de nivel, la escalera Normal → Oro → Icono de cada personaje, las versiones Oro y Leyenda que salían en sobres, los candados, vender y comprar copias, regalar personajes y las habilidades de los personajes de curso.

### 5.1 El álbum da monedas

- Cada personaje del álbum que tienes te da **monedas cada día**, según **las lecciones de su curso**: más curso, más monedas *(ajustable)*. No va por rareza, porque hay cursos de oro con 1 lección y comunes con 75.

| Lecciones del curso | Monedas al día | Cromos (diciembre 2026) |
|---|---|---|
| 1 a 5 | 1 | 23 |
| 6 a 15 | 2 | 17 |
| 16 a 30 | 3 | 5 |
| 31 a 60 | 4 | 3 |
| Más de 60 | 5 | 2 |

- El álbum entero (593 lecciones) daría 94 monedas al día. Si un curso crece, su cromo da más solo.
- Los personajes del juego **no dan las 10 monedas** de «personaje conseguido»: esas son solo para los del álbum.

- Si además has **aprobado todos los tests** de su curso (el personaje sale dorado en el álbum), da **el doble**.
- Se guardan hasta **3 días**: hay que ir al álbum (o a Mis personajes) y pulsar **Recoger**. La primera vez hay un día para recoger.
- El personaje de Imanol (habilidad Imán, 5.2) suma un % a lo que da tu álbum.
- Así, cuantos más cursos acabas, más monedas ganas cada día, sin hacer nada más.

### 5.2 Los personajes del juego y sus habilidades

- **Cada personaje tiene una sola forma:** es Normal, Plata u Oro **para siempre**. No sube ni baja.
- Cuanto más raro, **mejor habilidad**: los Normales ayudan un poco, los Oro mucho. **Oro es la mejor.**
- **Cuentan todos** los que tienes. No hay que elegir ni ponerse nada.
- Si dos personajes tuyos tienen la misma habilidad (por ejemplo, Reloj de 3 y de 8 segundos), **cuenta la más fuerte**. No se suman.
- El daño de una victoria **nunca pasa de 4**.
- Los ataques y defensas que ya están en marcha usan las habilidades que tenías al empezarlos.

**Las habilidades** (el número lo pone cada personaje, 5.3):

| Habilidad | Tipo | Qué hace |
|---|---|---|
| **Descarte** | 🟣 En la partida | Quitas N respuestas malas en cada partida |
| **Reloj** | 🟣 En la partida | N segundos más en cada pregunta |
| **Remate** | 🟣 En la partida | Si aciertas la última pregunta, cuenta doble (o triple) |
| **Golpe** | 🟢 Atacar | Cada victoria tuya cuenta +N |
| **Doble** | 🟢 Atacar | Tu primera victoria del día cuenta +N |
| **Dado** | 🟢 Atacar | Cada victoria tiene un N % de contar +1 |
| **Revancha** | 🟢 Atacar | En un país que os quitaron hace menos de 48 h, cada victoria cuenta +N |
| **Vista** | 🟢 Atacar | Ves los N países enemigos más débiles |
| **Ataque extra** | 🟢 Atacar | N ataques más al día |
| **Muralla** | 🔵 Defender | Si ganas una defensa, el país pide N victorias más para caer |
| **Estudio** | 🔵 Defender | Cada lección tuya hace que vuestro país pida N victorias más |
| **Tiempo** | 🔵 Defender | N horas para defender en vez de 24 |
| **Vigía** | 🔵 Defender | Puedes rescatar defensas de tu equipo desde el principio |
| **Escudo** | 🔵 Defender | Si ganas una defensa, nadie puede retar ese país durante N horas |
| **Salvavidas** | 🔵 Defender | N protectores de racha cada semana |
| **Botín** | 🟠 Premios | +N monedas por victoria |
| **Ruleta** | 🟠 Premios | Al ganar, gira una ruleta que multiplica las monedas de la victoria: a veces nada, a veces ×3 (la de Doña Fortuna, de ×2 a ×5) |
| **Madrugador** | 🟠 Premios | Tu primera partida del día, ganes o pierdas, +N monedas |
| **Imán** | 🟠 Premios | Tu álbum da un N % más de monedas |
| **Suerte** | 🟠 Premios | Sobres mejores: un N % más de probabilidad de Plata y Oro |
| **Equipo** | 🟠 Premios | Cuando ganas, cada compañero que ha jugado hoy recibe +N monedas (como mucho 20 al día por persona) |
| **Ladrón** | 🔴 Pique | Cuando ganas un reto, le robas N monedas a quien tenía que defender (nunca más de las que tiene) |
| **Burla** | 🔴 Pique | Cuando ganas un reto, +N monedas y todo el otro equipo recibe tu burla en sus avisos |
| **Contraataque** | 🔴 Pique | Si ganas una defensa, N ataques más ese día para devolverla |

### 5.3 Los personajes del juego

La lista y los números están en src/lib/game/vm-rules.ts (GAME_CHARACTERS). Son 33 *(ajustable)*:

| Forma | Personaje | Habilidad |
|---|---|---|
| ⚪ Normal | Pepe Seta | Botín: +2 monedas por victoria |
| ⚪ Normal | Ramiro Todo | Vista: los 3 países enemigos más débiles |
| ⚪ Normal | Paco Ciencia | Tiempo: 36 horas para defender |
| ⚪ Normal | Juan Todos | Equipo: +1 moneda a tus compañeros |
| ⚪ Normal | Tic Tac | Reloj: +3 segundos |
| ⚪ Normal | Madru Gada | Madrugador: +5 monedas en la primera partida del día |
| ⚪ Normal | Dani Dado | Dado: 20 % de que una victoria cuente +1 |
| ⚪ Normal | Imanol | Imán: el álbum da un 25 % más |
| ⚪ Normal | Vigi Lante | Vigía |
| ⚪ Normal | Burli Ta | Burla: +3 monedas |
| 🥈 Plata | Lola Pista | Descarte: 1 respuesta mala |
| 🥈 Plata | Leo Mucho | Estudio: +1 |
| 🥈 Plata | Paco Raza | Muralla: +1 |
| 🥈 Plata | Tere Vancha | Revancha: +1 |
| 🥈 Plata | Fortu Nata | Suerte: +20 % |
| 🥈 Plata | Salva Dora | Salvavidas: 1 protector cada semana |
| 🥈 Plata | Otto Vez | Ataque extra: 1 más al día |
| 🥈 Plata | Robin Bolsillos | Ladrón: 5 monedas |
| 🥈 Plata | Rule Tita | Ruleta: de nada a ×3 |
| 🥈 Plata | Bumerán Ramón | Contraataque: 1 ataque más |
| 🥇 Oro | Duplicata | Doble: la primera victoria del día cuenta +1 |
| 🥇 Oro | Lenta Mente | Reloj: +8 segundos |
| 🥇 Oro | Gol Azo | Remate: la última cuenta doble |
| 🥇 Oro | Escu Dero | Escudo: 12 horas |
| 🥇 Oro | Don Dinero | Botín: +6 monedas |
| 🥇 Oro | Profe Sora | Estudio: +2 |
| 🥇 Oro | Ladri Llo | Muralla: +2 |
| 🥇 Oro | Tijeri Tas | Descarte: 2 respuestas malas |
| 🥇 Oro | Mazo Lina | Golpe: cada victoria cuenta +1 |
| 🥇 Oro | Tri Plete | Remate: la última cuenta triple |
| 🥇 Oro | Doña Fortuna | Ruleta: de ×2 a ×5 |
| 🥇 Oro | Mil Manos | Ataque extra: 2 más al día |
| 🥇 Oro | Fortale Za | Escudo: 24 horas |

Los 5 últimos de Oro eran Iconos hasta diciembre de 2026. De momento todos llevan un icono provisional con su emoji y el fondo de su forma (public/seed/personajes/*.svg) hasta tener sus imágenes nuevas.

### 5.4 Cuando te sale uno que ya tienes

No hay copias: **se convierte en monedas al momento** *(ajustable)*: Normal 5, Plata 15, Oro 40.

---

## 6. Sobres y monedas

### 6.1 Sobres

**De dónde salen:**
- **1 gratis cada día** que hagas al menos una lección;
- ganar un ataque o una defensa;
- mantener la racha (cada 7 días seguidos);
- los premios del pasaporte y de los objetivos;
- la tienda, con monedas. **Nunca con dinero real.**

**Qué trae un sobre:** siempre **un personaje del juego** *(ajustable)*:
- **60 %** Normal · **28 %** Plata · **12 %** Oro.
- Suerte (5.2) sube Plata y Oro.
- **Garantía:** si abres 20 sobres seguidos sin Oro, el siguiente lo trae seguro.
- El **sobre dorado** trae seguro un Oro.
- Si ya lo tenías, te da monedas (5.4).
- Cuando a alguien le sale un Oro, sale en las noticias del juego.

**Al abrirlo:** una animación de unos 2 segundos. Antes de ver la carta, la luz avisa de su forma: blanca (Normal), plateada (Plata) o dorada con fuegos artificiales (Oro).

### 6.2 Monedas

- **Se ganan como ahora**: lecciones, tests, cursos acabados, logros, misiones… Además, con los premios de partida (4.6), **tu álbum** (5.1), las ciudades (6.4) y algunas habilidades.
- **Sirven para:**
  - comprar sobres y personajes del juego en la tienda;
  - comprar ataques extra, protectores de racha (50 monedas, como mucho 2 guardados) y ciudades;
  - lo de «Para lucir» (marcos, colores de nombre, insignias…): **escondido de momento** (diciembre 2026). Lo comprado se sigue viendo; el código sigue en MarketBoard.tsx.
- Ningún movimiento puede dejar a nadie con saldo negativo.

### 6.2 bis La tienda

Todo con monedas de la escuela, **nunca con dinero real**:

| Qué | Precio *(ajustable)* | Qué hace |
|---|---|---|
| **Personajes del juego** | Normal 80 · Plata 300 · Oro 1.500 | Compras uno que no tengas. Se venden todos |
| **Ofertas de hoy** | −40 % | 3 personajes al azar cada día, los mismos para todos. Cambian a medianoche |
| **Sobre** | 60 | Un personaje del juego |
| **Lote de 5 sobres** | 250 | Te ahorras 50 |
| **Sobre dorado** | 450 | Un Oro seguro. Se abre antes que los demás |
| **Ataque extra** | 40 | Un ataque más hoy. Como mucho 2 comprados al día |
| **Protector de racha** | 50 | Como mucho 2 guardados |

Los personajes del álbum no se compran: solo se consiguen acabando su curso.

### 6.4 Ciudades

**Se abre cuando tu equipo conquista su primer país.** Antes sale con candado.

- Cada país tiene **sus ciudades reales: 1 o 2 como máximo** (por ejemplo, España: Madrid y Barcelona; Francia: París y Marsella; Andorra: Andorra la Vella). La lista está en src/lib/game/vm-city-names.ts.
- En los países de tu equipo, cada jugador puede comprar esas ciudades. Son suyas (no del equipo).
- **Cada ciudad da monedas cada día.** Se guardan hasta 3 días: hay que ir a recogerlas.
- Precio según el tamaño del país: 60 / 120 / 250 / 500 / 1.000 monedas; la segunda ciudad cuesta un 30 % menos. Cada ciudad da al día lo que cuesta entre 100 (como mínimo 1; la más grande, 10): es un extra pequeño, jugar da más. Se paga sola en unos 100 días.
- **Solo funcionan mientras el país sea de tu equipo.** Si os lo quitan, quedan **ocupadas** (no dan nada) hasta que lo recuperéis. No se devuelve el dinero.
- Ya no hay tipos de ciudad (Mercado, Puerto, Fortaleza, Universidad): se quitaron en diciembre de 2026. La antigua «Tu ciudad» con edificios también se quitó.

### 6.3 Puzles: escondidos de momento

Los Puzles pedían copias repetidas y ya no hay copias (5.4), así que están **escondidos** (diciembre 2026). El código sigue en src/lib/rewards/sbc-rules.ts y SbcBoard.tsx.

---

## 7. Racha

- **Racha personal:** ya existe. Cuenta los días seguidos con al menos **una lección o un ataque**.
- **Racha compartida:** invitas a **un compañero de tu equipo**, y él tiene que aceptar.
  - Sube cada día que **los dos** hayáis hecho al menos una lección o un ataque.
  - Si uno falla, se rompe para los dos.
  - Una sola racha compartida por persona *(ajustable)*. Se puede dejar cuando quieras.
- **Protector de racha:** si un día no juegas, se gasta solo y la racha sigue.
  - Se consigue con Salvavidas o comprándolo.
  - Como mucho 2 guardados.
  - En la racha compartida, cada uno gasta el suyo.

---

## 8. Avisos

Dentro de la escuela, en la campana y en la portada del juego:

| Aviso | Cuándo |
|---|---|
| «⚔️ Marta ataca Japón. Tienes 24 h para defenderlo» | Te eligen como defensor |
| «⏰ Te quedan 6 h para defender Japón» | A 6 horas del final, si no has respondido |
| «🆘 Japón está a punto de caer: defiéndelo tú» | A todo tu equipo, en las últimas 6 h |
| «🔴 El equipo rojo os ha quitado Japón» | A tu equipo, cuando perdéis un país |
| «🎉 Habéis conquistado Brasil» | A tu equipo |
| «🔥 Tu racha con Marta se rompe esta noche» | A las 20:00, si aún no has jugado |
| «🆕 Nuevo personaje: acaba el curso X» | Cuando se publica un curso con personaje |

- **Como mucho 5 avisos del juego al día** por persona. Los parecidos se juntan en uno: «Os han atacado 3 países».
- **Avisos por correo:** ahora la escuela **no envía correos**. Para eso hace falta contratar un servicio de envío. Queda para más adelante y se decide aparte (ver la sección 15).

---

## 9. Se aprende jugando: cada cosa se abre cuando toca

Como en los mejores juegos de móvil: el primer nivel tiene una sola cosa y cada paso añade otra. **Nadie ve todo de golpe y nadie tiene que leer instrucciones.** Vale para todos, también para los que ya están cuando se abre el juego.

### 9.0 Las 4 secciones y los Primeros pasos

El juego se ordena como los juegos de cartas de equipo: **una frase y cuatro secciones**.

> Juega por tu equipo conquistando países → ganas monedas y sobres → consigues personajes con mejores habilidades → conquistas más. Y aprende: cada curso acabado es un personaje del álbum que da monedas cada día.

| Sección | Qué hay dentro |
|---|---|
| ⚔️ **Jugar** | El mapa: conquistar países libres, retar a otros equipos, defender los vuestros. «Cómo se juega» |
| 🃏 **Mis personajes** | Tus personajes del juego, abrir sobres y recoger las monedas del álbum |
| 🛒 **Tienda** | Personajes, sobres, ofertas y ciudades («Para lucir», escondido de momento) |
| 🎯 **Objetivos** | Tu pasaporte, Primeros pasos, lo de hoy (racha, misiones, cofre), el reto de la semana y los logros |

**Cofre gratis** (en Objetivos, uno cada 4 horas): un solo cofre, sin tipos. Al abrirlo sale **monedas** (75 %, de 5 a 20), **un sobre** (20 %, se abre en Mis personajes) o **un personaje** directamente (5 %; si ya lo tenías, sus monedas de repetido).

La barra con las 4 secciones sale arriba en todas las pantallas del juego. El pasaporte ya no existe (el mapa enseña lo conquistado).

**Primeros pasos (el paso a paso).** Una lista de objetivos en orden. Cada uno enseña una sola cosa, da un premio y, al reclamarlo, abre una parte del juego. En la portada de Jugar sale siempre el objetivo que toca, con su botón («Jugar →» o «Reclamar premio»), y en Objetivos un punto rojo avisa de que hay premio.

| Paso | Objetivo | Premio | Abre |
|---|---|---|---|
| 1 | ⚔️ Gana tu primer ataque (el primero es guiado: 3 preguntas y se gana seguro) | Un personaje Normal del juego + 1 sobre | 🃏 Mis personajes |
| 2 | 🎁 Abre tu sobre | 30 monedas | 🛒 La tienda |
| 3 | 📘 Haz tu primera lección | 20 monedas | — |
| 4 | 📘 Haz 3 lecciones | 40 monedas | ⚔️ Retar a otros equipos |
| 5 | 🔥 Reta a otro equipo (si ningún otro equipo tiene países: gana 3 partidas, para que nunca bloquee) | 1 sobre | 🏙️ Ciudades |
| 6 | 🎓 Termina tu primer curso (te llevas su personaje del álbum, que da monedas cada día) | 2 sobres | — |
| 7 | 🎮 Juega 10 partidas | 80 monedas | 🤝 Juega con tu equipo |
| 8 | 🥇 Consigue un personaje de Oro | 3 sobres | — |

**El ritmo: una novedad por día de juego (Pau, 18-12-2026: «todo se abre demasiado rápido»).** Como dicen los libros de diseño de juegos (la curva de interés de Jesse Schell, el camino novato → habitual → experto de Amy Jo Kim), el gancho va el primer día y después llega algo nuevo cada día, sin soltarlo todo de golpe ni dejar días vacíos.

- **Día de juego** = días distintos en los que has atacado (el primero es el 1; hoy cuenta aunque aún no hayas jugado). Quien vuelve tras una semana fuera no se encuentra todo abierto.
- Cada parte se abre cuando has hecho su paso **y** ha llegado su día, y **como mucho se abre una cosa al día**:

| Día de juego | Se abre | Además hace falta |
|---|---|---|
| 1 | El mapa (atacar países libres), la racha y tu pasaporte | — |
| 2 | 🛒 La tienda: abres el sobre que ganaste el día 1 | Paso 1 |
| 3 | 🃏 Mis personajes | Paso 2 |
| 4 | 🎁 El cofre gratis y las misiones (con la de la semana) | — |
| 5 | ⚔️ Retar a otros equipos | Paso 4 |
| 8 | 🤝 Juega con tu equipo | Paso 7 |
| 15 | 🏅 Los logros | — |

- Si ya has hecho el paso pero aún no es su día, el premio se recoge igual y la pantalla lo dice: «Mañana se abre la tienda», «Juega hoy y mañana se abre…» o «Se abre cuando lleves 5 días jugando».
- En Jugar sale siempre una línea con lo siguiente que llega («Mañana se abre…»).
- Quien ya jugaba antes del 19-12-2026 conserva abierto todo lo que tenía, también el cofre, las misiones y los logros.
- La primera vez que se entra, después de «¡Eres del equipo…!», sale un recorrido de 4 pasos con luz: los apartados, lo que toca ahora, el mapa y los equipos (una vez por dispositivo).
- Los números están en src/lib/game/game-path.ts (OPEN_DAY).

El paso «Completa un Puzle» se quitó con los Puzles (diciembre 2026); quien ya lo había reclamado no pierde nada.

**El primer minuto (diciembre 2026).** Lo primero que ve un alumno nuevo es **una sola pantalla**: «¡Eres del equipo X!» y qué hacer (toca un país gris, pulsa Atacar, responde 3 preguntas). La bienvenida, el objetivo de arriba y el mapa dicen lo mismo. Nada más se abre por su cuenta: la tienda ya no se abre al conquistar (solo con el paso 2), la racha no tiene pantalla propia el primer día y el aviso de desgaste del equipo no sale en la primera semana.

- El mapa, tu pasaporte y la racha están abiertos desde el principio.
- Si alguien entra en algo cerrado, ve qué paso lo abre y «Ver mis objetivos».
- **Lo que se abre no se vuelve a cerrar.** Quien ya tenía algo abierto antes lo conserva. Los objetivos cuentan lo que ya habías hecho: quien llevaba tiempo puede reclamar sus premios seguidos.
- Los objetivos y premios están en src/lib/game/game-path.ts; comprobar y reclamar, en src/lib/game/objectives.ts.
- Quitados (diciembre 2026): la competición «Tu Equipo» (antes «Mi Once»), el mapa del mundo de las pandillas, la antigua «Tu ciudad» con sus edificios, la pantalla del Mercado, la tirada, las familias, las cartas de pique (solo quedan las habilidades de los personajes), las pandillas, «Tu semana» y el alumno de la semana, la ficha de alumno (la carta con 6 estadísticas, sus diseños y la «media» junto al nombre), el rango Bronce–Leyenda, el pase de temporada de 8 semanas, la liga semanal, las divisiones (la Liga, de la 10 a la 1), la tienda aparte de la escuela, los niveles viejos de los cromos y lo que «producían», el pasaporte y el camino de paradas por número de lecciones.
- **Todo se llama «personajes»** y el álbum se llama **Álbum** en el menú (antes «Colección»; cambiado en diciembre de 2026).
- **Solo tres cosas que mirar:** tu **nivel** (tu pasaporte), tus **monedas** (para gastar) y **tus personajes** (los del álbum dan monedas; los del juego, habilidades). Quitados: las cajas de «monedas ganadas» de Logros, la «media» de tu carta (el número de la carta ahora es tu rango), la temporada como barra aparte (/juego/temporada lleva a Objetivos) y las palabras «nivel», «rareza» y «holográfico» en pantalla.
- **Cada personaje del juego tiene una sola forma** (Normal, Plata u Oro) y no sube ni baja (5.2). Icono se quitó en diciembre de 2026. La escalera Normal → Oro → Icono se quitó en diciembre de 2026.
- **Las preguntas salen de lo que has aprendido:** casi todas, de lecciones que ya has hecho; una, de la siguiente lección de un curso que llevas. Si aún has hecho pocas, el resto sale de la primera lección de cada curso. En la partida se ve de qué lección sale cada pregunta.
- **Todo el mundo en juego, con poca o mucha gente:** las victorias que pide cada país se multiplican por (jugadores activos en 7 días ÷ 40), como poco ×0,1 y nunca menos de 1 victoria. Con 40 o más jugadores, lo de la tabla de 3.
- **Textos de los países:** nunca «aguanta X de Y». Siempre en victorias: «Para quitárselo, tu equipo tiene que ganar aquí 3 victorias», «Tu equipo ya ha ganado aquí 2 de 6 veces: os faltan 4».
- **Habilidades que se notan en la partida (5.2):** Descarte (quitar respuestas malas), Reloj (segundos de más en cada pregunta) y Remate (la última, si la aciertas, cuenta doble o triple). Las llevan algunos personajes del juego (5.3).
- **Un solo nivel** (9.5): el de tu pasaporte, del 01 al 100. Es el mismo que sale en tu foto, en la comunidad, en miembros y el que abre los cursos «por nivel».

### 9.1 Qué se abre y cuándo (antes del camino; ahora manda 9.0)

| Cuándo | Qué se abre |
|---|---|
| **Día 1** | Solo atacar **países libres** |
| **Día 2** | La racha |
| **Cuando cae tu primer país** (uno que tu equipo conquista y en el que has ganado al menos un ataque) | La **tienda** |
| **Cuando ganas 3 ataques** | **Retar** países de otros equipos |
| **Cuando acabas tu primer curso** | Los **sobres** y tus personajes |
| **Semana 2** | La racha compartida y **regalar** |

- Cada cosa se abre **con una pantalla y una sola frase**, por ejemplo: «🛒 ¡Se abre la tienda! Aquí vendes repetidos y compras sobres».
- Lo que aún no está abierto **no se ve** (ni botones grises ni candados en el menú).
- **Lo que se abre no se vuelve a cerrar nunca.**
- El servidor también lo comprueba: si alguien intenta usar algo que aún no tiene abierto, se rechaza.
- Los administradores lo ven todo abierto, para poder probar.
- Los premios que se ganan antes de tener algo abierto **se guardan** y se entregan al abrirlo (por ejemplo, un sobre ganado antes de acabar el primer curso).

### 9.2 La primera semana

- **Día 1:**
  - le toca equipo, con una animación de bienvenida;
  - hace un **ataque guiado** a un país libre, con 3 preguntas fáciles: gana aunque falle.
- **Primeros 7 días:**
  - **no le pueden elegir como defensor**, así que no puede perder;
  - en los países libres gana con 3 aciertos.

### 9.3 Cada personaje nuevo se presenta

Cuando consigues un personaje que no tenías (por un curso, un sobre o la tienda), sale **a pantalla completa** con su imagen, su nombre y **una sola frase** que dice lo que hace:

> ¡Nuevo! **Robin Bolsillos** (Plata): cuando ganas un reto, le robas 5 monedas a quien tenía que defender.

Si es del álbum, la frase dice cuántas monedas te da al día.

- Se enseña **una vez por personaje**. Si llegan varios a la vez, salen uno detrás de otro.
- La frase sale de su habilidad y su número, así que siempre está bien aunque se cambien los números.
- Si llega mientras estás respondiendo un ataque, espera a que acabes.

---

### 9.5 Tu pasaporte: niveles del 01 al 100

Cada alumno tiene **un pasaporte** con **su nivel, del 01 al 100**. El 100 es el más alto. Es el único nivel de la escuela: sale en tu foto, en la comunidad y en miembros, y abre los cursos «por nivel». Sustituye a la ficha de alumno y al rango (Bronce, Plata…), que se quitaron en diciembre de 2026.

- **Se sube con XP:** 10 por lección acabada, 3 por victoria, 1 por partida jugada y 2 por cada día que entras. Lo que más sube es aprender.
- **La curva:** los dos primeros niveles cuestan muy poco (el primer día se sube al 3 o al 4); hasta el 24 cada nivel pide un 4,5 % más que el anterior y desde el 25 un 9 % más, con un máximo de 400 Paúntos por nivel. Un alumno normal está en el 8 la primera semana, en el 18 al mes y cerca del 50 al año. Nunca se reinicia.
- **Cada nivel trae un premio distinto**, que se recoge en el pasaporte (una sola vez por nivel, aunque bajes y vuelvas a subir):
  - cada 10 niveles: **un marco de foto nuevo** (bronce 10, plata 20, oro 40, neón 50, fuego 60, hielo 70, diamante 80, arcoíris 90, galaxia 100) y sobres dorados; el 50 y el 100 traen además monedas;
  - cada 5: sobres (1; desde el 55, 2);
  - acabados en 3: un protector de racha (si ya tienes 2, 50 monedas);
  - acabados en 7: una bolsa grande de monedas;
  - el resto: monedas, cada vez más.
- **Bajar de nivel:** si pasas **14 días sin hacer ninguna lección**, cada semana bajas un nivel (nunca del 1). Se avisa desde los 10 días en el pasaporte, y al bajar llega un aviso. Una lección lo para. Los premios recogidos no se pierden.
- **Premios del juego:** cada nivel multiplica las monedas del juego por 1,033 (nivel 25: ×2,2 · nivel 50: ×5 · nivel 100: ×25).
- **Precios fijos:** los personajes de la tienda cuestan lo mismo siempre (6.2 bis). Como lo que ganas crece y los precios no, cada vez puedes comprar personajes mejores.

**Niveles simulados** (sin bajar nunca):

| Alumno | 1 año | 3 años | 5 años |
|---|---|---|---|
| Ocasional (2 lecciones/semana, 1 partida/día) | 44 | 66 | 78 |
| Normal (4 lecciones/semana, 2 partidas/día) | 51 | 74 | 86 |
| Muy fiel (1 lección/día, 3 partidas/día) | 66 | 90 | 100 |

Los números están en src/lib/game/vm-rules.ts (curva y premios) y src/lib/game/passport.ts (recoger y bajar).


## 10. Calendario

- **Cada día, a las 00:00 de España:**
  - se reinician los ataques del día;
  - se aplica el desgaste;
  - se cierran los retos caducados.
- **Cada lunes, a las 00:00:**
  - sobres de continente;
  - se prepara **la hoja para el directo**, en el panel de administración, con los datos de la semana anterior:
    - clasificación de equipos por países conquistados esa semana;
    - las 3 personas con más victorias;
    - quién ha regalado más;
    - la racha más larga;
    - quién ha vuelto tras más de 14 días sin entrar.
- **Cada mes (del 1 al último día):**
  - **Trofeo de equipo:** gana el equipo que **más países ha conquistado ese mes**. Si empatan, el que haya hecho más lecciones. Todos sus miembros que hayan jugado ese mes reciben **el personaje especial del mes**.
    - Si ese mes no hay personaje nuevo, reciben 3 sobres.
  - **Trofeo personal:** la persona con **más victorias del mes**.
  - Los trofeos se quedan para siempre en el perfil.
  - **No se borra nada**: ni el mapa, ni los personajes, ni las monedas.

---

## 11. Administración

- **Panel del juego:**
  - el mapa entero;
  - los equipos y sus miembros, con la opción de cambiar a alguien de equipo (queda registrado);
  - la hoja para el directo;
  - aprobar preguntas;
  - los retos abiertos.
- **Al crear un curso:**
  - se sube la imagen del personaje y su nombre;
  - la habilidad la pone su familia, sola.
- **Personajes especiales:**
  - se crean con imagen, nombre y una habilidad de la lista;
  - se elige dónde salen: sobre, tienda, mes o continente.

---

## 12. Cursos y personajes nuevos

- **Un curso nuevo con personaje** suma uno más a la colección («30 de 52») y lanza el aviso de novedad.
- **No hacen falta reglas nuevas:** es un personaje del álbum y da monedas según su rareza (5.1).
- Un curso nuevo debe estar también en `docs/estructura-skool.md`, que es la que manda.
- **Si se despublica un curso**, su personaje se queda en las colecciones de quien ya lo tiene, pero deja de poder conseguirse.
- **Imágenes de personajes nuevos:**
  - mismo estilo que los cromos actuales;
  - **caras distintas**: como referencia se usan 4 o 5 cromos variados y se pide no copiar sus caras;
  - un solo objeto que diga su habilidad;
  - fondo de color según el tipo: verde para atacar, azul para defender y naranja para premios.

---

## 13. Casos raros y cómo se resuelven

| Caso | Qué pasa |
|---|---|
| Dos personas atacan el mismo país a la vez | Cada reto es independiente y se aplica cuando termina, en orden de llegada, dentro de una transacción. Si el país ya ha cambiado de dueño, el reto se cierra sin efecto en el mapa (4.4, punto 8) |
| Dos ataques dejan un país a 0 a la vez | Solo el primero que termina lo conquista. El segundo ya ve el nuevo dueño |
| Empate exacto a puntos | Gana el defensor |
| Doble clic o repetir el envío | Cada respuesta tiene un identificador. La segunda vez se ignora |
| Responder fuera de tiempo | Cuenta como fallo, según la hora del servidor |
| El defensor borra su cuenta | Sus retos pendientes pasan a rescate inmediato para su equipo. Si nadie responde a tiempo, gana el atacante |
| Un alumno se da de baja o se borra | Sus retos como atacante se cierran sin efecto. Su equipo no pierde nada |
| Un equipo se queda sin activos | Sus países solo se defienden con desgaste. Los retos contra ellos se juegan como países libres (4.4, punto 3) |
| Un país al máximo de defensa recibe lecciones | La defensa va al siguiente país más débil |
| No hay suficientes preguntas sin repetir | Se permiten repetidas, empezando por las más antiguas |
| Un administrador intenta atacar | El servidor lo rechaza |
| El reloj del navegador está mal | No importa: todas las horas son del servidor |
| Las 24 h terminan de madrugada | Se cierra en cuanto alguien entra en la web, o en la tarea de las 00:00, lo que pase antes. El resultado es el mismo |
| Se publica o despublica una pregunta durante un reto | El reto guarda sus 5 preguntas al empezar, así que no le afecta |
| Consigues un personaje durante un reto | El reto usa las habilidades que tenías al empezarlo |
| Usar algo que aún no se ha abierto (9.1) | El servidor lo rechaza |
| Ganas un premio de algo que aún no tienes abierto | Se guarda y se entrega al abrirlo |
| Te sale el Oro de un personaje que ya tienes en nivel 4 | Se queda en nivel 4 y gana el marco dorado |

---

## 14. Comprobaciones automáticas

Se añaden a `npm run check:data`:

- Ningún país tiene más de un dueño, ni defensa por debajo de 0 o por encima de su máximo.
- Ningún administrador está en un equipo ni tiene retos.
- Cada alumno con juego tiene exactamente un equipo.
- Ningún reto está abierto más allá de su plazo y un margen de 1 hora.
- Nadie tiene más de 5 retos abiertos ni más ataques de los permitidos en un día.
- Ningún personaje con copias negativas o nivel imposible (ya existe).
- Nadie tiene el **certificado** de un curso sin haberlo acabado (el personaje sí se puede tener, comprado o de un sobre).
- Nadie con saldo negativo (ya existe).
- Ninguna pregunta de un reto deja de existir.
- Nadie tiene usado algo que aún no se le ha abierto (9.1): ni retos sin tenerlos abiertos, ni compras sin tienda abierta.

---

## 15. Antes de abrir: lo que falta y hay que decidir

1. **⚠️ No hay banco de preguntas.**
   - Ahora mismo hay **0 preguntas** guardadas.
   - De las 693 lecciones, solo unas 120 tienen texto. El resto es vídeo.
   - **Propuesta:**
     - genero **3 preguntas por lección** a partir del título y el texto de cada lección;
     - Pau las revisa en el panel y aprueba las buenas;
     - **para abrir hacen falta al menos 300 preguntas aprobadas**.
   - Sin esto no hay juego.
2. **Correo para los avisos.** Hace falta un servicio de envío de correo. Es lo que más ayuda a recuperar a los 60 alumnos que no entran. Se decide aparte.
3. **Capitales.** Al final no hay capitales: todos los países se pueden conquistar.
4. **Imágenes:**
   - rehacer los personajes especiales que se parecen demasiado a los cromos de referencia;
   - un personaje especial por mes para el trofeo.

---

## 16. Qué pasa con lo de ahora

- **Se quedan:**
  - cromos, que pasan a ser personajes, con sus niveles y copias;
  - monedas;
  - la tienda («Para lucir», sobres y cofre);
  - logros;
  - la clasificación;
  - la racha personal.
- **Se quitan del juego (se esconden):**
  - La tirada;
  - Tu ciudad;
  - Familias;
  - Piques;
  - Tu Equipo (el de las competiciones);
  - Divisiones;
  - Temporada;
  - Pandillas;
  - El mundo antiguo con tesoro y tributo;
  - la producción diaria de monedas de los cromos.

  **Los datos no se borran:** solo dejan de verse y de funcionar. Se pueden recuperar si hiciera falta.
- **El mapa nuevo empieza con todos los países libres.**
- Las monedas que ya tiene cada alumno se quedan.
- Los movimientos de monedas antiguos siguen en el historial.

---

## 17. Cómo se construye (por pasos)

Cada paso se prueba con alumnos de prueba, en ordenador y en móvil, antes de pasar al siguiente.

| Paso | Qué incluye | Listo cuando |
|---|---|---|
| **0. Preguntas** | Banco de preguntas, generación y panel para aprobarlas | Hay al menos 300 aprobadas |
| **1. Equipos y mapa** | Los 4 equipos, capitales, mapa, ataques a países libres y lecciones que defienden | Un alumno de prueba conquista un país pequeño |
| **2. Robar** | Retos, 24 h, rescate, avisos en la campana y desgaste | Dos alumnos de prueba se roban un país y lo recuperan |
| **3. Personajes** | Habilidades, tus 5, sobres de victoria y regalar | Cada habilidad probada con su efecto |
| **4. Lo que hace volver** | Racha compartida, protectores, primera semana guiada, cosas que se abren poco a poco y presentación de personajes nuevos | Un alumno nuevo de prueba pasa su primera semana sin perder |
| **5. Lo social** | Hoja para el directo, trofeos del mes y continentes | La hoja del lunes sale con datos de prueba |
| **6. Extras** | Tienda del día y panel para crear personajes | — |

**Al final de cada paso:**
- se comprueban los tipos, el lint, `check:data` y que las acciones comprueban quién llama;
- se prueban los casos raros de la sección 13;
- se esconden los juegos viejos que ya sobren.

**Cómo saber si funciona:** cada semana se cuenta cuántos de los ~40 activos han jugado al menos 3 días. Es el número que hay que subir.
