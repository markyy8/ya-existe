# Extensión de navegador (Manifest V3)

Comprueba cualquier texto seleccionado en Chrome, Edge o Brave con un clic derecho.

1. Abre `chrome://extensions` (o `edge://extensions` / `brave://extensions`) y activa **Modo de desarrollador**.
2. Pulsa **Cargar descomprimida** y elige la carpeta `integrations/browser-extension`.
3. Selecciona cualquier texto en una web, haz clic derecho y elige **¿Ya existe?**.

Solo pide el permiso `contextMenus`: no inyecta scripts en ninguna página ni envía nada hasta que pulsas la opción del menú.
