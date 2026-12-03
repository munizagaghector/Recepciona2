# MTC Garage — App de Recepción de Vehículos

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

## Instalar en un computador del taller (Windows)

1. **Instalar Node.js**: entra a https://nodejs.org, descarga la versión **LTS** e instálala (siguiente, siguiente, finalizar).
2. **Descargar la app**: en GitHub, botón verde **Code → Download ZIP**. Descomprímela en una carpeta fija, por ejemplo `C:\MTC-Garage`.
3. **Abrir la app**: doble clic en **`iniciar-windows.bat`**.
   - La primera vez tarda un poco (instala lo necesario).
   - Si Windows pregunta por el **Firewall**, marca **Redes privadas** y presiona **Permitir acceso**.
   - La ventana muestra la dirección para los celulares, por ejemplo `http://192.168.1.50:3000`.
4. **En cada celular** (conectado al WiFi del taller): abre esa dirección en Chrome o Safari →
   menú → **"Agregar a pantalla de inicio"**.
5. Entra con usuario `admin` / contraseña `admin123` y crea tu contraseña nueva. Luego crea los usuarios en **☰ → Usuarios**.

### Que se abra sola al encender el computador
Presiona `Windows + R`, escribe `shell:startup` y Enter. En la carpeta que se abre, crea un **acceso directo** a `iniciar-windows.bat`.

### Para que la dirección no cambie
El router puede cambiar la IP del computador. Para evitarlo, en la configuración del router asigna una **IP fija (reserva DHCP)** a ese computador.

### Respaldos
Doble clic en **`respaldo-windows.bat`**: copia toda la información a la carpeta `respaldos`. Hazlo al menos una vez por semana y guarda una copia en un pendrive o Google Drive.

### Actualizar la app
Descarga el ZIP nuevo desde GitHub y reemplaza los archivos de la carpeta **sin borrar la carpeta `data`** (ahí está toda la información).

## Cómo ejecutarla (técnico)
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
- Nombre del taller (`TALLER_NOMBRE`), lista de inventario y tipos de daño: al inicio de `public/app.js`.
- Estados del trabajo: `STATUSES` en `server.js`.
- Colores: variables al inicio de `public/styles.css`.
