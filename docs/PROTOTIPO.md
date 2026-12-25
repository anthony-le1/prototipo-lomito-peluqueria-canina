# Prototipo de Lomito

Segunda propuesta para peluquería canina, en celeste, durazno, lila, gris y crema.

![Portada de Lomito](portada.jpg)

> Prototipo de demostración. La marca, las personas, los precios y las cifras son ficticios, y nada se guarda en un servidor.

## Cómo abrirlo

No necesita instalación ni compilación. Desde la carpeta `docs/prototipo`:

```bash
cd docs/prototipo
python -m http.server 8000
```

Luego abre `http://localhost:8000`. También funciona con la extensión Live Server de VS Code. Evita abrir `index.html` con doble clic: algunas animaciones necesitan un servidor para cargar las fotos.

## Manual de uso

- **Cambiar de vista:** pestaña **Equipo**.
- **Agente de WhatsApp:** botón verde abajo a la derecha. Abre un menú y un chat con respuestas preparadas; también responde a palabras clave.
- **Animación:** Entrada con huellas de lodo que la espuma borra.
- **Animación:** Tobi, un corgi de foto real, llega embarrado y se baña frotándolo con el cursor o el dedo.
- **Movimiento reducido:** si el equipo tiene activada esa opción de accesibilidad, las animaciones se reducen o se omiten.

## Manual técnico

HTML, CSS y JavaScript sin framework. Las tipografías se cargan desde Google Fonts.

```text
docs/prototipo/index.html            Estructura de la página
docs/prototipo/css/estilos.css       Estilos
docs/prototipo/js/agente-whatsapp.js Menú y conversación de demostración del agente de WhatsApp
docs/prototipo/js/app.js             Lógica del sitio y del panel, con los datos de ejemplo
docs/prototipo/js/mascota-animada.js Animación de la mascota a partir de una sola foto (WebGL)
docs/prototipo/img/                  Fotos
docs/pantallas/                      Capturas
```

### Conectar el número de WhatsApp

Al final de `docs/prototipo/js/agente-whatsapp.js` está la configuración del negocio. Agrega `tel` con el código del país y sin el signo `+`:

```js
window.WA = agenteWA({ marca: 'Lomito', tel: '593XXXXXXXXX', /* … */ });
```

Mientras `tel` falte, el botón abre WhatsApp con el mensaje escrito y la persona elige el chat.

## Imágenes

Las fotos son de Unsplash. El lodo es un montaje digital. Confírmalas o reemplázalas antes de publicar el sitio.
