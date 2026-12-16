# NextEnergy

Precios por hora de su contrato dinámico de NextEnergy (Países Bajos) en Gladys: un sensor de precio, escenas que reaccionan al precio, un widget de panel y la tarificación de su contrato de energía.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **NextEnergy** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene:

- **Usuario** y **Contraseña**: los datos de su cuenta de cliente de NextEnergy (la de la aplicación NextEnergy). La contraseña se guarda como secreto.
- **Precio mostrado**: **Market+** es el precio total (precio de mercado, impuesto energético e IVA), **Market** el precio bruto de la bolsa.

Guarde y use **Probar la conexión con NextEnergy**: la integración inicia sesión y muestra el precio actual.

NextEnergy no tiene API pública. La integración lee los precios a través del portal de clientes, como lo hace la aplicación. Si NextEnergy cambia su portal, la integración puede dejar de funcionar hasta que se actualice.

## Uso

En la pestaña **Dispositivos**, busque y añada el dispositivo **NextEnergy dynamic contract**. Muestra el precio de la hora actual y de la siguiente, el precio más bajo, más alto y medio del día (EUR/kWh) y el precio del gas. Los precios se comprueban cada minuto; el portal solo se consulta cuando falta un día (los precios de mañana aparecen por la tarde).

### Contrato de energía

En el asistente de contratos de energía de Gladys, elija la plantilla **Contrato dinámico de NextEnergy**. Gladys valora entonces su consumo con el precio de NextEnergy de cada hora. Un precio negativo (un crédito) se cuenta como 0.

## Escenas y paneles

**Disparadores**

- **El precio por hora cambió**: en cada nueva hora. Filtros: sensor y nivel de precio (barato, normal, caro: el tercio inferior y superior del rango del día). Variables: precio, precio siguiente, nivel, hora.
- **Precio negativo**: el precio de la nueva hora es inferior a cero. Mismas variables.

**Acciones**

- **Actualizar los precios**: vuelve a leer los precios. Salidas: precio, nivel.
- **Buscar las horas más baratas**: la serie de horas consecutivas (1 a 12) más barata a partir de ahora, entre los precios conocidos hoy y mañana. Salidas: inicio, fin (fechas ISO) y precio medio.

**Widget**: **Precios de la electricidad hoy** muestra el precio actual en directo, el gráfico del día, el nivel, la próxima hora, las horas más baratas y más caras, y un botón para actualizar.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-nextenergy/issues).
