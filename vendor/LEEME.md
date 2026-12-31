# Dependencias incluidas

Copias locales para no depender de ningún CDN. No se editan a mano.

| Archivo | Paquete | Licencia |
|---|---|---|
| `trystero-nostr.js` | `@trystero-p2p/nostr` 0.27.1 (incluye `@noble/secp256k1`) | MIT |
| `preact-htm.js` | `htm` 3 con `preact` y hooks, versión `standalone` | Apache-2.0 / MIT |
| `qrcode.js` | `qrcode-generator` | MIT |
| `fuentes/` | Alegreya, Alegreya Sans, Grenze Gotisch y Tilt Neon, de `@fontsource` | OFL 1.1 |

Trystero se publica en varios módulos, así que se juntó una sola vez con esbuild:

```bash
echo "export {joinRoom, getRelaySockets, defaultRelayUrls} from '@trystero-p2p/nostr'" > t.js
npx esbuild t.js --bundle --format=esm --minify --target=es2022 --outfile=vendor/trystero-nostr.js
```
