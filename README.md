# App de Recepción de Vehículos — Taller

App para celular (se instala desde el navegador) para registrar la recepción de vehículos sin papel.

## Qué hace
- **Usuarios con contraseña** (administrador y usuarios normales). El admin crea, desactiva y restablece claves.
- **Recepción completa**: patente, marca, modelo, año, color, VIN, kilometraje, nivel de combustible,
  datos del cliente (nombre, RUT con formato automático, teléfono, email), motivo de ingreso,
  observaciones, fecha estimada de entrega y presupuesto.
- **Inventario** con casillas (gata, rueda de repuesto, documentos, etc.).
- **Daños**: se marcan tocando un dibujo del auto (rayón, abolladura, quebrado, falta pieza).
- **Fotos** con la cámara del celular (se reducen automáticamente para ahorrar espacio).
- **Firma del cliente** en pantalla.
- **Estados**: Recibido → En diagnóstico → Esperando aprobación → En reparación → Listo para entrega → Entregado, con historial (quién y cuándo).
- **Búsqueda instantánea** por patente, cliente, RUT, teléfono o N° de orden.
- **Historial por vehículo**: al ingresar una patente que ya vino, se completan los datos y se ven sus visitas anteriores.
- **Imprimir / guardar PDF** de la orden, botón para **llamar** y para **WhatsApp** al cliente.

## Cómo ejecutarla
Requiere Node.js 22.13 o superior.

```bash
npm install
npm start
```

Abre `http://localhost:3000`. Primer ingreso: usuario `admin`, contraseña `admin123` (se pedirá cambiarla).

Variables opcionales:
- `PORT` — puerto (por defecto 3000)
- `DATA_DIR` — carpeta donde se guardan la base de datos y las fotos (por defecto `./data`)
- `ADMIN_PASSWORD` — contraseña inicial del admin (solo se usa la primera vez)

## Respaldo
Toda la información está en la carpeta `data/` (`taller.db` + `fotos/`). Copiar esa carpeta = respaldo completo.

## Instalar en el celular
Abre la dirección de la app en el celular → menú del navegador → **"Agregar a pantalla de inicio"** / **"Instalar app"**.

## Dónde personalizar
- Nombre del taller, lista de inventario y tipos de daño: al inicio de `public/app.js`.
- Estados del trabajo: `STATUSES` en `server.js`.
- Colores: variables al inicio de `public/styles.css`.
