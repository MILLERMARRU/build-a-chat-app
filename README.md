# Chat App

Servidor de chat en tiempo real con WebSockets. Varios clientes se conectan al mismo servidor, ven quién entra y quién sale y reciben cada mensaje al momento.

El servidor HTTP y el WebSocket comparten el puerto 3001: la misma dirección sirve la interfaz web y acepta las conexiones del chat.

## Requisitos

- Node.js 20 o superior
- npm

## Instalación

```bash
git clone https://github.com/MILLERMARRU/build-a-chat-app.git
cd build-a-chat-app
npm install
npm start
# Chat server running at http://localhost:3001
```

Abre `http://localhost:3001` en dos pestañas, conéctate con nombres distintos y escribe desde cualquiera de ellas.

## Protocolo

El cliente abre la conexión indicando su nombre en la URL:

```
ws://localhost:3001?username=Ana
```

Se quitan los espacios de los extremos y se recorta a 20 caracteres, el mismo límite que tiene el campo de la interfaz. Si llega vacío, el nombre es `Anonymous`.

Para escribir, el cliente envía un mensaje de texto con JSON:

```json
{ "username": "Ana", "text": "Hola a todos" }
```

Lo que envía el servidor:

| Cuándo                    | A quién                       | Mensaje                                                         |
| ------------------------- | ----------------------------- | --------------------------------------------------------------- |
| Alguien se conecta        | Todos, incluido quien entra   | `{ "type": "system", "text": "Ana joined" }`                    |
| Alguien escribe           | Todos, incluido quien escribe | `{ "type": "chat", "username": "Ana", "text": "Hola a todos" }` |
| Alguien se desconecta     | Los que siguen conectados     | `{ "type": "system", "text": "Ana left" }`                      |
| Llega un mensaje inválido | Solo quien lo envió           | `{ "type": "error", "text": "Message text is required" }`       |

### Validación

El autor de cada mensaje es el nombre con el que se abrió la conexión, no el campo `username` del JSON. Así nadie puede escribir haciéndose pasar por otro. La interfaz no deja cambiar el nombre mientras estás conectado, de modo que para ella el resultado es el mismo.

Motivos por los que un mensaje se rechaza:

| Texto del error                                | Causa                                   |
| ---------------------------------------------- | --------------------------------------- |
| `Message must be valid JSON`                   | El contenido no se puede leer como JSON |
| `Message must be a JSON object`                | Es JSON, pero no un objeto              |
| `Message text is required`                     | `text` falta, no es texto o está vacío  |
| `Message text must be at most 1000 characters` | El texto es demasiado largo             |
| `Binary messages are not supported`            | Se envió un mensaje binario             |

Un mensaje de más de 16 KB no llega a validarse: `ws` cierra la conexión con el código `1009` (Message Too Big). Por defecto `ws` admite hasta 100 MiB por mensaje.

### Interfaz web

El servidor HTTP sirve la carpeta `public/`: `/` devuelve `index.html` y `/script.js` el cliente del navegador. Cualquier ruta que intente salir de esa carpeta, también codificada (`/..%2Fpackage.json`), responde `404`. Los métodos distintos de `GET` y `HEAD` responden `405`.

## Cierre ordenado

Con `Ctrl+C` (SIGINT) o SIGTERM, el servidor deja de aceptar conexiones y cierra cada cliente con el código `1001` y el motivo `Server shutting down`. Si algún cliente no responde en 5 segundos, se corta su conexión. Un segundo `Ctrl+C` termina el proceso de inmediato.

## Dependencias

La plantilla del curso fijaba `ws` 8.20.0, afectada por tres avisos de seguridad de severidad alta ([GHSA-58qx-3vcg-4xpx](https://github.com/advisories/GHSA-58qx-3vcg-4xpx), [GHSA-96hv-2xvq-fx4p](https://github.com/advisories/GHSA-96hv-2xvq-fx4p) y [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)). El proyecto usa 8.23.1, que los corrige sin cambios en la API.

## Arquitectura

```
WebSocketServer --connection--> manejador de conexiones --> sala de chat --> messenger --> sockets
                                         |
                                    analizadores
                                 (nombre y mensaje)

http.Server --request--> manejador de archivos estáticos --> public/
```

- **Analizadores** (`src/parsers/`): `username.parser.js` obtiene el nombre de la URL de conexión e `incoming-message.parser.js` valida el JSON entrante. Este último lanza `InvalidMessageError` con un motivo que se puede mostrar al usuario.
- **Mensajes** (`src/messages/message.factory.js`): único lugar que define la forma de lo que el servidor envía.
- **Messenger** (`src/transport/messenger.js`): serializa cada mensaje una sola vez y lo entrega solo a los sockets abiertos.
- **Sala de chat** (`src/services/chat-room.service.js`): anuncia entradas, mensajes y salidas a toda la sala. No sabe nada de sockets.
- **Manejador de conexiones** (`src/handlers/connection.handler.js`): traduce los eventos de `ws` a operaciones de la sala. Los errores de validación solo se devuelven al remitente; un fallo inesperado se registra en consola sin tumbar el proceso.
- **Manejador de archivos estáticos** (`src/handlers/static-file.handler.js`): sirve `public/` con el tipo de contenido correcto y la cabecera `X-Content-Type-Options: nosniff`.
- **Cierre** (`src/lifecycle/shutdown.js`) y **configuración** (`src/config/index.js`).
- **Contenedor** (`src/container.js`): único lugar donde se crean y conectan las piezas.

`server.js` conserva las líneas de la plantilla (los `import` y `PORT`) y, como piden las historias de usuario, crea `server` con `http.createServer` y `wss` con `new WebSocketServer({ server })`. Solo se encarga de crear los servidores y pasarles los manejadores que arma el contenedor.

Cómo se reflejan los principios SOLID:

- **Responsabilidad única**: validar la entrada, decidir qué se anuncia, enviar por los sockets y servir archivos están en módulos separados.
- **Abierto/cerrado**: los límites de longitud, el nombre por defecto y la carpeta pública se pasan como opciones. Agregar un tipo de archivo es una línea en `src/http/content-types.js`, sin tocar el manejador.
- **Sustitución de Liskov**: cualquier objeto con `broadcast()` y `send()` sirve como messenger. Las pruebas usan sockets falsos y un `EventEmitter` en lugar de un socket de `ws`.
- **Segregación de interfaces**: la sala solo necesita `broadcast()` del messenger y el manejador de archivos solo una función `readFile`.
- **Inversión de dependencias**: el manejador de conexiones recibe la sala, el messenger, los analizadores y el logger por parámetro. El de archivos recibe `readFile`, y las pruebas lo sustituyen por un sistema de archivos en memoria.

## Pruebas

```bash
npm test
```

Usan el runner nativo `node:test`:

- `test/username.parser.test.js`: nombre por defecto, decodificación, espacios y recorte sin partir emojis.
- `test/incoming-message.parser.test.js`: mensajes válidos, JSON inválido, tipos incorrectos y límite de longitud.
- `test/messenger.test.js`: difusión solo a sockets abiertos y envío a un único cliente.
- `test/chat-room.service.test.js`: mensajes de entrada, chat y salida.
- `test/connection.handler.test.js`: eventos del socket, intento de suplantación, mensajes inválidos y binarios, errores inesperados.
- `test/static-file.handler.test.js`: tipos de contenido, `HEAD`, 404, 405, 500 e intentos de salir de la carpeta pública.
- `test/chat-server.test.js`: servidor real con clientes `ws` conectados: entrada, chat, salida, errores, mensajes demasiado grandes y cierre ordenado.

## Estructura

```
.
├── server.js                            # Plantilla de freeCodeCamp + creación de los servidores
├── public/
│   ├── index.html                       # Interfaz del chat (del curso)
│   └── script.js                        # Cliente WebSocket del navegador (del curso)
├── src/
│   ├── config/index.js
│   ├── errors/invalid-message.error.js
│   ├── messages/message.factory.js
│   ├── parsers/
│   │   ├── username.parser.js
│   │   └── incoming-message.parser.js
│   ├── transport/messenger.js
│   ├── services/chat-room.service.js
│   ├── handlers/
│   │   ├── connection.handler.js
│   │   └── static-file.handler.js
│   ├── http/content-types.js
│   ├── lifecycle/shutdown.js
│   └── container.js
└── test/
```

## Contexto

Proyecto de certificación [Build a Chat App](https://www.freecodecamp.org/espanol/learn/back-end-development-and-apis-v9/lab-chat-app/lab-chat-app) del currículo de desarrollo back-end y APIs de freeCodeCamp. La plantilla inicial (las primeras líneas de `server.js` y la carpeta `public/`) proviene del curso.

## Licencia

[MIT](LICENSE)
