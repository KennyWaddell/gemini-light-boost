# Gemini Light Boost

Extensión ligera (Manifest V3) para mejorar el rendimiento, la legibilidad y la navegación en `gemini.google.com` en equipos modestos o chats muy largos.

**By [Kenny Waddell](https://github.com/KennyWaddell/)**

## Qué hace
- **Fondo negro sólido (`#0a0a0a`):** elimina degradados y capas de brillo (`.lm-glow`, `.nl-bg-layer`, gradientes de scroll) que consumen GPU al desplazarse.
- **Menos carga visual:** reduce animaciones/transiciones al mínimo (`0.001ms`), apaga `backdrop-filter`, sombras, `will-change` y efectos *ripple* de Material.
- **Virtualización de chats largos:** aplica `content-visibility: auto` para que el navegador no pinte mensajes antiguos fuera de pantalla.
- **Navegador de mensajes (`---`):** barra discreta a la derecha con saltos al **1.er mensaje (`1º`)**, **anterior (`▲`)**, **siguiente (`▼`)**, **último (`Fin`)** y rayitas con vista previa al pasar el ratón (se atenúa tras 5 segundos y reaparece al pasar el cursor).
- **Copiado instantáneo (`⚡ Copiar rápido`):** copia el texto de la respuesta directamente al portapapeles sin esperar la conversión pesada del botón nativo.
- **Caja de texto aislada (`contain`):** opción para aislar el recálculo de layout en el cuadro de entrada al escribir.
- **Lectura y tipografía configurables:** selector de fuente del chat (6 opciones locales), tamaño de letra en `px`, interlineado, tamaño de letra en bloques de código, ajuste de líneas (*code wrap*), mensajes propios a ancho completo y botón **Restablecer** (devuelve las medidas personalizadas a `0`, tamaño original de Gemini).
- **Barra lateral y limpieza:** opción para ocultar secciones extra (Cuadernos, Estudiantes, Programado, Biblioteca, selector Tarea y aviso inferior) manteniendo *Nuevo chat*, *Buscar*, *Imágenes* y tus chats; además puede auto-cerrar la barra al abrir o cambiar de chat.
- **Privacidad total:** sin telemetría, sin peticiones externas y sin permisos de red; solo usa `storage` local del navegador.

## Instalación en Brave / Chrome / Edge (Chromium 105+)
1. Descarga o clona esta carpeta en tu equipo.
2. Abre `brave://extensions` (o `chrome://extensions`) y activa el **Modo de desarrollador**.
3. Haz clic en **Cargar descomprimida** (*Load unpacked*) y selecciona la carpeta `gemini-light-boost` (la que contiene `manifest.json`).

*(También se incluye en `userscript/gemini-light-boost.user.js` una versión userscript básica sin popup de opciones ni navegador lateral `---`).*

## Limitaciones reales
- **Carga inicial:** no puede evitar que el navegador descargue y compile el JavaScript propio de Google (Angular) al abrir la página o cambiar de chat.
- **Copiado rápido:** copia texto plano legible con sus saltos de línea, sin formato Markdown crudo (`**negritas**`, enlaces en sintaxis Markdown, etc.). Si necesitas el formato rico original, usa el botón nativo de Gemini.
- **Cambios de Google:** las reglas generales (animaciones, sombras, fuentes) son estables, pero ocultar secciones específicas o auto-cerrar la barra depende de selectores del DOM de `gemini.google.com` que podrían requerir ajustes si Google rediseña la interfaz.

## Licencia
Distribuido bajo licencia **GNU General Public License v3.0 (GPLv3)**. Consulta el archivo [LICENSE](LICENSE) para más detalles.
