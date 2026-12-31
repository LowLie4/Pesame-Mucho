# Pésame Mucho: diseño

## Intención
Juego de rellenar huecos con humor negro para jugar con amigos por llamada, cada uno con su pantalla. Éxito: abrir un enlace, poner apodo y estar riéndose en un minuto. Todo el contenido es propio.

## Decisiones acordadas
- Nombre: **Pésame Mucho**. Español de España. Estilo «velatorio con guasa»: esquelas, papel crema, tinta, flores de plástico y neón de tanatorio.
- Niveles acumulables; por defecto Suave y Picante.
- Cartas con `{jugador}` activadas. Pantalla grande en la 0.5.
- 7 puntos; 75 s para elegir cartas y 60 s para el zar; 15 s más por hueco extra.

## Enfoques de red
1. **Estrella con Trystero (elegido).** El anfitrión se anuncia y los clientes entran en modo `passive`, que solo responde a quien se anuncia. Así no hay conexiones entre clientes y no hay que cerrar ninguna.
2. Malla completa cerrando las sobrantes: abre hasta 66 conexiones para cerrarlas después.
3. Servidor propio: más fiable, pero hay que mantenerlo y no cabe en GitHub Pages.

Señalización por Nostr (la opción por defecto de Trystero, con muchos servidores) y no por trackers.

## Arquitectura
- `js/motor/`: lógica pura. Estado serializable en JSON; recibe `{ahora, azar}`, así que se prueba sin navegador.
- `js/red/`: transporte intercambiable (Trystero, o BroadcastChannel para pruebas) y sesión (anfitrión o cliente).
- `js/ui/`: Preact con htm, sin compilar.
- El anfitrión envía a cada uno el estado público y **solo su mano**. Las jugadas van sin autor hasta el resultado.

## Robustez
- Identidad: clave secreta por navegador; al volver se recuperan mano y puntos.
- Zar ausente más de 10 s: el papel pasa al siguiente.
- Anfitrión ausente más de 12 s: un suplente, que guarda una copia del estado, reabre la sala con `epoca + 1`. Si el anterior vuelve con una época menor, entra como cliente. El suplente tiene técnicamente acceso a todas las manos: aceptable entre amigos.

## Precisiones de reglas
- Apuesta: se envían las dos respuestas a la vez.
- Democracia: si hay empate, puntúan todos los empatados. Incompatible con Supervivencia.
- Supervivencia: las eliminaciones ocurren dentro de la misma ronda.
- Final de traca: al cumplirse la condición de fin se juega una ronda más (en modo «rondas», la última), que vale doble.
- Menos de 3 jugadores conectados: la partida se pausa.

## Fuera de alcance
Cuentas, servidor propio, protección contra un anfitrión tramposo y partidas públicas.
