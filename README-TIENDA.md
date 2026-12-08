# LIVORA - Tienda (Etapa 2)

Esta versión agrega una tienda funcional (sin dependencias externas) con:

- Carrito
- Checkout
- Registro / inicio de sesión
- Mis pedidos
- Panel admin para cargar productos
- Pagos con Mercado Pago (opcional, por Access Token) o modo manual por WhatsApp

## Cómo correrlo

1. Abrí una terminal en la carpeta del proyecto.
2. Ejecutá:

```bash
node server/index.js
```

3. Abrí en el navegador:

- Tienda: http://localhost:3000
- Admin: http://localhost:3000/pages/admin.html
- Mi cuenta: http://localhost:3000/pages/cuenta.html

## Usuario admin (por defecto)

- Email: `admin@livora.com`
- Contraseña: `Livora2026!`

Podés cambiarlos con variables de entorno antes de iniciar:

```bash
ADMIN_EMAIL=tuemail@dominio.com ADMIN_PASSWORD=TuClaveSegura node server/index.js
```

## Cargar productos (fácil)

1. Iniciá sesión con el admin.
2. Entrá a **Panel admin**.
3. En **Productos** > **+ Nuevo producto**.
4. Completá nombre, categoría, precio, stock, descripción.
5. Subí una imagen (o pegá una URL/ruta).
6. Guardá.

El producto aparece automáticamente en la tienda.

## Pagos con tarjeta (Mercado Pago)

Para cobrar con tarjetas/cuotas:

1. Conseguí tu **Access Token** de Mercado Pago (producción).
2. En Admin > Configuración pegalo en "Mercado Pago Access Token".
3. Guardá.

Con eso, el checkout crea la preferencia y redirige al pago seguro.
También podés configurarlo por entorno:

```bash
MP_ACCESS_TOKEN=APP_USR-... node server/index.js
```

> Importante: para webhooks en producción tu sitio debe estar online con una URL pública (BASE_URL).

## Modo manual (sin Mercado Pago)

Si no configurás token, el pedido igual se registra y al finalizar te ofrece coordinar el pago por WhatsApp. Esto te permite empezar a vender igual.

## Datos y archivos

- Base de datos local: `server/data/db.json` (se crea sola)
- Imágenes subidas: `assets/images/uploads/`
- Config servidor: `server/config.js`

## Notas

- El sistema es funcional como MVP local/servidor propio.
- Para producción real: usar HTTPS, cambiar credenciales admin, y definir BASE_URL pública.
- Los pagos se procesan en Mercado Pago (no se guardan datos de tarjeta en tu servidor).
