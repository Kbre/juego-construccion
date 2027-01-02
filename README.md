# ¡Manos a la obra!

Juego 3D de construcción para chicos de 7 a 10 años, para 1 o 2 jugadores.

**Para jugar online:** https://kbre.github.io/juego-construccion/

**Para jugar sin internet:** bajar `Jugar.html` y abrirlo con doble clic (Chrome, Edge o Firefox). No hay que instalar nada.

## Las misiones
Se eligen en un menú y se desbloquean al completar la anterior. El progreso queda guardado en el navegador.

| | Misión | Qué tiene de propio |
|---|---|---|
| 0 | Aprendizaje | Una lección por máquina. No se puede cambiar de máquina hasta cumplir cada objetivo. De a dos aprenden a la vez: cada uno tiene su lista, en cualquier orden, y termina cuando los dos usaron todas. |
| 1 | Casita | La obra básica completa. |
| 2 | Escuela | Primero hay que sacar tres árboles y un auto viejo con una grúa. |
| 3 | Castillo | Hay que demoler un edificio con la bola y llevar los escombros en el camión. |
| 4 | Rascacielos | No lleva bloques: se hace piso por piso con un molde. La grúa une las dos mitades que trae el semi; el camión llena la tolva, y la grúa la lleva arriba del molde y la abre manteniendo el clic (dos tolvas por piso). El cemento se seca en 5 segundos, la grúa sube el molde y aparece el piso hecho. Después del cuarto se baja el molde al suelo y van el techo y la antena. El viento mueve la carga. |
| 5 | Puente | Pilares, tres tramos, una calle para asfaltar y una prueba: cruzar con el camión cargado. Tiene una máquina propia, la asfaltadora (8): se baja la parte de atrás con el clic y se avanza. El asfalto se carga con el volcador en la planta y se descarga en su tolva; después se alisa con la aplanadora. |

## Una obra paso a paso
1. Excavadora (1, mantener el clic hasta que la pala llegue abajo) y camión volcador (2): cargar tierra de la montaña y llevarla al cartel marrón.
2. Topadora (3) y aplanadora (4): nivelar. Naranja = sobra tierra, azul = falta, verde = listo.
3. Camión de cemento (5): cargar en el silo y llenar los bloques vacíos. Los trae de a cuatro un camión semi que sale del túnel marcha atrás y se va cuando lo vacían; se llenan arriba del camión. Cuando el camión no está, el semáforo del túnel queda en verde si va a volver con algo más y en rojo si ya trajo todo.
4. Grúa torre (6) o móvil (7): apilar los bloques en los lugares verdes y poner el techo, que también llega en el semi, en piezas.

Lo que se termina queda en la ciudad.

## Controles
| | Jugador 1 (izquierda, teclado) | Jugador 2 (derecha, mouse) |
|---|---|---|
| Manejar | W A S D | Flechas |
| Apuntar / usar | I J K L / P | Mouse / clic |
| Subir y bajar | R F (o U O) | Rueda, Re Pág, Av Pág |
| Cambiar de máquina | 1 a 7 (8 en el puente) o Tab | M o clic en la barra |
| Turbo, salto, bocina, enderezar o reparar | Espacio (o Shift, o dos toques a W), X, H, T | Shift derecho (o Enter, o dos toques a ↑), punto, N, B |
| Cámara | Q E, C (zoom) | Clic derecho |
| Mirar el objetivo | V | coma |

La grúa torre no se desplaza: con ella, las teclas de manejar (WASD o flechas) mueven el gancho.

El mouse es del que se sienta a la derecha, para que no se crucen las manos. En el menú (Ajustes, Mouse) se le puede pasar al otro: el que se queda sin mouse apunta con I J K L y P. Jugando de a uno funcionan las dos columnas.

**En el celular o la tablet** (un jugador, con la pantalla acostada): se maneja con la palanca, se apunta tocando la obra y se usa la máquina con el botón USAR. Con dos dedos sobre la obra se mueve la cámara: arrastrar la gira, separarlos o juntarlos acerca o aleja. Los demás botones son turbo, subir y bajar, girar la cámara, zoom, bocina, salto y reparar.

La grúa torre aguanta los golpes comunes. Con varios choques a turbo se cae y se desarma. Se vuelve a armar con T estando en ella, o con "Ordenar las máquinas" en el menú.

G: gravedad lunar. Esc: menú (sumar jugador, sonido, gráficos).

**Cuentas** (en el menú y al elegir misión): fáciles, medias, difíciles o sin cuentas. Aparecen en un plano de la obra: tres antes de cada misión, una al terminar el terreno y otra antes del techo, la antena o los tramos. El aprendizaje no tiene.

**Vista** (en el menú): normal o desde arriba, en diagonal, como en los juegos de estrategia. Desde arriba la cámara no gira con la máquina: Q y E la giran de a un cuarto de vuelta. Con la grúa cargada, un cuadro blanco en el piso marca dónde caería la carga.

**Computadoras viejas**: el juego mide la velocidad al empezar y, si no alcanza, baja los gráficos solo (mínimos, bajos, medios, altos). Los mínimos están pensados para máquinas sin placa de video y andan mejor con la vista desde arriba.

## Para modificarlo
`npm install` y `npm run build` regeneran `Jugar.html` (y su copia `index.html`, la de la versión web) desde `src/`. `npm run dev` lo sirve en http://localhost:5178.
`prueba.js` es un robot que juega solo, para probar cambios desde la consola del navegador.

**Choques:** el brazo de la excavadora tiene fuerza limitada: puede correr a otra máquina de a poco, no lanzarla. Los camiones cargados pesan más y tardan más en arrancar. cada cosa responde según su peso. Los conos y pinos salen volando, un auto frena bastante y un árbol te para en seco. Los árboles se arrancan con un golpe a turbo, con varios golpes fuertes o con una grúa.

Los controles táctiles están en `src/tactil.js`: cada botón aprieta la tecla equivalente del jugador 1. Los modelos de las máquinas están en `src/maquinas.js`. El paisaje del horizonte, que sale al azar en cada misión, está en `src/horizonte.js`. La calle del puente, la planta y las ayudas para asfaltar están en `src/calle.js`. El daño y la reparación (roces: nada; choques sin turbo: poco; con turbo: mucho) están en `src/danio.js`, y los autos y los pedazos en `src/autos.js`.
