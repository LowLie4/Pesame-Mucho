# Pésame Mucho

Juego de cartas de humor negro para jugar con amigos en el navegador, cada uno con su pantalla. De 3 a 12 jugadores. **Solo para mayores de 18 años.**

El mazo de la casa tiene 247 cartas negras y más de 1000 blancas. Todas las cartas, el nombre y el diseño son originales.

## Jugar
1. Una persona pone su apodo y abre una sala.
2. Comparte el enlace, el código de cinco letras o el QR.
3. Con tres en la mesa (los bots cuentan), se empieza.

Quien abre la sala hace de servidor: conviene que juegue desde un ordenador y con la pestaña abierta. Si se va, otra persona toma el relevo.

### Pantalla grande
En la portada elige «Pantalla grande» y abre la mesa en la tele o en un ordenador. Los móviles entran con el QR y hacen de mano. También se puede entrar así en una sala ya abierta.

### Mazos propios
En la sala, «Crear o importar mazos». Una carta por línea: con `_` es negra (de uno a tres huecos) y sin él es blanca. `{jugador}` se cambia por el nombre de alguien. Se guardan en el navegador y se pasan a otros como archivo JSON:

```json
{
  "nombre": "Los del pueblo",
  "negras": [{ "t": "Nadie le perdona a {jugador} lo de _." }],
  "blancas": [{ "t": "un kebab a las siete de la mañana", "n": "suave", "c": ["cuerpo"] }]
}
```

`n` (nivel: `suave`, `picante`, `sinpiedad`) y `c` (temas) son opcionales.

### Reglas de la casa
Don Nadie, Doble o nada, Borrón y mano nueva, Velatorio asambleario, Que pase el siguiente, Traca final, refuerzos, cartas en blanco y ronda de descarte (cada tres rondas por defecto: antes de salir la negra, todos pueden cambiar hasta cinco cartas). Se activan en la sala y cada una lleva su explicación.

## Desarrollo
No hay compilación. Hace falta Node 20 o posterior solo para el servidor local y los tests.

```bash
npm run servir
```

```bash
npm test
```

```bash
npm run test:navegador
```

- Las pruebas de navegador necesitan `playwright` instalado de forma global. La de WebRTC usa además el paquete `ws`: `NODE_WS=/ruta/a/ws npm run test:navegador`.
- `?red=local` conecta pestañas del mismo navegador sin internet.
- `?reles=wss://uno,wss://otro` cambia los relés Nostr.

## Cómo está hecho

| Carpeta | Qué hay |
|---|---|
| `js/motor/` | Lógica pura: partida, reglas, mazos, filtro de texto |
| `js/red/` | Transporte (Trystero y WebRTC) y sesión de anfitrión o cliente |
| `js/ui/` | Pantallas, con Preact y htm |
| `js/mazos/` | Cartas |
| `vendor/` | Dependencias incluidas (ver `vendor/LEEME.md`) |

El anfitrión tiene la autoridad: baraja, valida cada acción y manda a cada uno solo su mano. Los clientes se conectan únicamente con él. Más detalle en `docs/superpowers/specs/`.

**No cambies nunca** los ids de cartas y mazos, las claves `pm.*` de `localStorage`, las claves de configuración ni el orden de `js/red/eventos.js` (solo se añade al final).

## Si alguien no consigue entrar
Algunas redes, sobre todo de datos móviles o de empresa, bloquean las conexiones directas. Con wifi suele bastar. Si no, hace falta un servidor TURN, que se configura en `index.html` antes de `principal.js`:

```html
<script>
  globalThis.PESAME_RED = { turn: [{ urls: 'turn:ejemplo.com:3478', username: 'usuario', credential: 'clave' }] };
</script>
```

Esas credenciales quedan a la vista de cualquiera: usa unas temporales o con límite de consumo.

## Publicar en GitHub Pages
En el repositorio: **Settings → Pages → Deploy from a branch → `main` / `/ (root)`**.
