/* =========================================================
   CAJA 2.0 - GÉNESIS SS
   Lógica Principal (Offline-First / LocalStorage)
========================================================= */

const STORAGE_KEYS = {
  PRODUCTOS: "genesis_caja_productos_v1",
  VENTAS_POR_DIA: "genesis_caja_ventas_dia_v1"
};

const MEDIOS_PAGO = {
  EFECTIVO: "efectivo",
  TRANSFERENCIA: "transferencia"
};

const PRODUCTOS_INICIALES = [
  { codigo: "7790001001011", nombre: "Alfajor Triple", precio: 1500, stock: 24 },
  { codigo: "7790001002025", nombre: "Gaseosa 500ml", precio: 1800, stock: 18 },
  { codigo: "7790001003039", nombre: "Agua Mineral 600ml", precio: 1200, stock: 30 }
];

// Estado en memoria
const estado = {
  productos: [],
  ventasPorDia: {},
  productoLeidoActual: null,
  carrito: [],
  medioPagoSeleccionado: null,
  escaner: null,
  escanerActivo: false
};

// Referencias del DOM (tolerantes a elementos opcionales)
const dom = {
  estadoRed: document.getElementById("estadoRed"),
  btnIngresar: document.getElementById("btnIngresar"),

  // Vistas
  vistaInicio: document.getElementById("vistaInicio"),
  vistaEscaner: document.getElementById("vistaEscaner"),
  vistaTotal: document.getElementById("vistaTotal"),
  vistaCaja: document.getElementById("vistaCaja"),

  // Inicio
  btnNuevaVenta: document.getElementById("btnNuevaVenta"),
  btnCaja: document.getElementById("btnCaja"),

  // Carga rápida / Venta
  btnVolverDesdeEscaner: document.getElementById("btnVolverDesdeEscaner"),
  mensajeEscaneo: document.getElementById("mensajeEscaneo"),
  precioActual: document.getElementById("precioActual"),
  nombreActual: document.getElementById("nombreActual"),
  btnPapelera: document.getElementById("btnPapelera"),
  btnManual: document.getElementById("btnManual"),
  btnCarrito: document.getElementById("btnCarrito"),
  btnTotal: document.getElementById("btnTotal"),
  contadorCarrito: document.getElementById("contadorCarrito"),

  // Cierre de venta (Detalle / Total)
  listaDetalleVenta: document.getElementById("listaDetalleVenta"),
  totalFinalGrande: document.getElementById("totalFinalGrande"),
  btnPagoEfectivo: document.getElementById("btnPagoEfectivo"),
  btnPagoTransferencia: document.getElementById("btnPagoTransferencia"),
  btnDesestimarVenta: document.getElementById("btnDesestimarVenta"),
  btnAceptarVenta: document.getElementById("btnAceptarVenta"),

  // Caja diaria
  btnVolverDesdeCaja: document.getElementById("btnVolverDesdeCaja"),
  selectorFechaCaja: document.getElementById("selectorFechaCaja"),
  totalCajaDia: document.getElementById("totalCajaDia"),
  totalEfectivoDia: document.getElementById("totalEfectivoDia"),
  totalTransferenciaDia: document.getElementById("totalTransferenciaDia"),
  listaVentasDia: document.getElementById("listaVentasDia"),

  // Modal Manual
  modalManual: document.getElementById("modalManual"),
  inputMontoManual: document.getElementById("inputMontoManual"),
  btnCancelarManual: document.getElementById("btnCancelarManual"),
  btnConfirmarManual: document.getElementById("btnConfirmarManual")
};

function formatearPesos(monto) {
  const numero = Number(monto) || 0;
  return "$" + numero.toLocaleString("es-AR");
}

function obtenerFechaHoyISO() {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, "0");
  const d = String(ahora.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function etiquetaMedioPago(medio) {
  return medio === MEDIOS_PAGO.TRANSFERENCIA ? "Transferencia / Tarjeta" : "Efectivo";
}

// Persistencia offline
function cargarDatosLocales() {
  try {
    const prodGuardados = localStorage.getItem(STORAGE_KEYS.PRODUCTOS);
    if (prodGuardados) {
      estado.productos = JSON.parse(prodGuardados);
    } else {
      estado.productos = [...PRODUCTOS_INICIALES];
      localStorage.setItem(STORAGE_KEYS.PRODUCTOS, JSON.stringify(estado.productos));
    }
  } catch (_) {
    estado.productos = [...PRODUCTOS_INICIALES];
  }

  try {
    const ventasGuardadas = localStorage.getItem(STORAGE_KEYS.VENTAS_POR_DIA);
    estado.ventasPorDia = ventasGuardadas ? JSON.parse(ventasGuardadas) : {};
  } catch (_) {
    estado.ventasPorDia = {};
  }
}

function guardarVentasLocales() {
  localStorage.setItem(STORAGE_KEYS.VENTAS_POR_DIA, JSON.stringify(estado.ventasPorDia));
}

function actualizarEstadoRed() {
  if (!dom.estadoRed) return;
  dom.estadoRed.textContent = navigator.onLine ? "Online • Sync Ready" : "Offline • Modo Local";
}

// Cambio de vista
function mostrarVista(idVista) {
  [dom.vistaInicio, dom.vistaEscaner, dom.vistaTotal, dom.vistaCaja].forEach((vista) => {
    if (!vista) return;
    vista.classList.toggle("active", vista.id === idVista);
  });

  if (idVista === "vistaEscaner") {
    iniciarEscaner();
  } else {
    detenerEscaner();
  }
}

// Escáner de cámara (opcional si existe contenedor #reader)
async function iniciarEscaner() {
  const lector = document.getElementById("reader");
  if (!lector || estado.escanerActivo || typeof Html5Qrcode === "undefined") {
    return;
  }

  try {
    if (!estado.escaner) {
      estado.escaner = new Html5Qrcode("reader");
    }
    await estado.escaner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 240, height: 90 } },
      (codigoLeido) => procesarCodigoEscaneado(codigoLeido),
      () => {}
    );
    estado.escanerActivo = true;
    if (dom.mensajeEscaneo) {
      dom.mensajeEscaneo.textContent = "Escaneando código de barras...";
    }
  } catch (_) {
    if (dom.mensajeEscaneo) {
      dom.mensajeEscaneo.textContent = "Permiso de cámara pendiente o sin cámara";
    }
  }
}

async function detenerEscaner() {
  if (estado.escaner && estado.escanerActivo) {
    try {
      await estado.escaner.stop();
    } catch (_) {}
    estado.escanerActivo = false;
  }
}

async function procesarCodigoEscaneado(codigo) {
  const limpios = String(codigo).trim();
  const encontrado = estado.productos.find((p) => p.codigo === limpios);

  if (encontrado) {
    estado.productoLeidoActual = {
      codigo: encontrado.codigo,
      nombre: encontrado.nombre,
      precio: Number(encontrado.precio),
      cantidad: 1,
      esManual: false
    };
    if (dom.precioActual) dom.precioActual.textContent = formatearPesos(encontrado.precio);
    if (dom.nombreActual) dom.nombreActual.textContent = `${encontrado.nombre} • [${encontrado.codigo}]`;
    if (dom.mensajeEscaneo) dom.mensajeEscaneo.textContent = `Código ${encontrado.codigo} — Elegí Agregar o Borrar`;
    await detenerEscaner();
  } else {
    estado.productoLeidoActual = null;
    if (dom.precioActual) dom.precioActual.textContent = "$0";
    if (dom.nombreActual) dom.nombreActual.textContent = `Código no registrado (${limpios})`;
    if (dom.mensajeEscaneo) dom.mensajeEscaneo.textContent = "Producto no encontrado en base local";
  }
}

function descartarLecturaActual() {
  estado.productoLeidoActual = null;
  if (dom.precioActual) dom.precioActual.textContent = "$0";
  if (dom.nombreActual) dom.nombreActual.textContent = "Esperando producto...";
  if (dom.mensajeEscaneo) dom.mensajeEscaneo.textContent = "Lectura descartada";
}

async function agregarLecturaAlCarrito() {
  if (!estado.productoLeidoActual) return;

  const item = estado.productoLeidoActual;
  const existente = estado.carrito.find((c) => !c.esManual && c.codigo === item.codigo);

  if (existente) {
    existente.cantidad += 1;
  } else {
    estado.carrito.push({ ...item });
  }

  actualizarResumenCarrito();
  descartarLecturaActual();

  if (dom.vistaEscaner?.classList.contains("active")) {
    await iniciarEscaner();
  }
}

// Carga manual
function abrirModalManual() {
  if (!dom.modalManual || !dom.inputMontoManual) return;
  dom.inputMontoManual.value = "";
  dom.modalManual.classList.remove("hidden");
  setTimeout(() => dom.inputMontoManual.focus(), 50);
}

function cerrarModalManual() {
  if (!dom.modalManual) return;
  dom.modalManual.classList.add("hidden");
}

async function confirmarCargaManual() {
  if (!dom.inputMontoManual) return;
  const monto = Number(dom.inputMontoManual.value);
  if (!Number.isFinite(monto) || monto <= 0) return;

  estado.carrito.push({
    codigo: null,
    nombre: "Importe manual",
    precio: monto,
    cantidad: 1,
    esManual: true
  });

  cerrarModalManual();
  actualizarResumenCarrito();

  if (dom.vistaEscaner?.classList.contains("active")) {
    await iniciarEscaner();
  }
}

function calcularTotalCarrito() {
  return estado.carrito.reduce((acc, item) => acc + Number(item.precio) * Number(item.cantidad), 0);
}

function calcularCantidadItemsCarrito() {
  return estado.carrito.reduce((acc, item) => acc + Number(item.cantidad), 0);
}

function actualizarResumenCarrito() {
  if (!dom.contadorCarrito) return;
  const cant = calcularCantidadItemsCarrito();
  const total = calcularTotalCarrito();
  dom.contadorCarrito.textContent = `(${cant}) • ${formatearPesos(total)}`;
}

// Forma de pago + estado del botón Aceptar
function sincronizarEstadoBotonAceptar() {
  if (!dom.btnAceptarVenta) return;
  const hayMonto = calcularTotalCarrito() > 0 && estado.carrito.length > 0;
  const hayMedioPago =
    estado.medioPagoSeleccionado === MEDIOS_PAGO.EFECTIVO ||
    estado.medioPagoSeleccionado === MEDIOS_PAGO.TRANSFERENCIA;

  const puedeAceptar = hayMonto && hayMedioPago;
  dom.btnAceptarVenta.disabled = !puedeAceptar;
  dom.btnAceptarVenta.classList.toggle("is-disabled", !puedeAceptar);
}

function seleccionarMedioPago(medio) {
  if (medio !== MEDIOS_PAGO.EFECTIVO && medio !== MEDIOS_PAGO.TRANSFERENCIA) return;

  estado.medioPagoSeleccionado = medio;

  if (dom.btnPagoEfectivo) {
    const activoEf = medio === MEDIOS_PAGO.EFECTIVO;
    dom.btnPagoEfectivo.classList.toggle("is-selected", activoEf);
    dom.btnPagoEfectivo.setAttribute("aria-pressed", String(activoEf));
  }

  if (dom.btnPagoTransferencia) {
    const activoTr = medio === MEDIOS_PAGO.TRANSFERENCIA;
    dom.btnPagoTransferencia.classList.toggle("is-selected", activoTr);
    dom.btnPagoTransferencia.setAttribute("aria-pressed", String(activoTr));
  }

  sincronizarEstadoBotonAceptar();
}

function resetearMedioPago() {
  estado.medioPagoSeleccionado = null;

  if (dom.btnPagoEfectivo) {
    dom.btnPagoEfectivo.classList.remove("is-selected");
    dom.btnPagoEfectivo.setAttribute("aria-pressed", "false");
  }

  if (dom.btnPagoTransferencia) {
    dom.btnPagoTransferencia.classList.remove("is-selected");
    dom.btnPagoTransferencia.setAttribute("aria-pressed", "false");
  }

  sincronizarEstadoBotonAceptar();
}

// Pantalla 3: Detalle de Venta
function abrirPantallaTotal() {
  resetearMedioPago();
  renderizarListaDetalleVenta();
  if (dom.totalFinalGrande) {
    dom.totalFinalGrande.textContent = formatearPesos(calcularTotalCarrito());
  }
  sincronizarEstadoBotonAceptar();
  mostrarVista("vistaTotal");
}

function renderizarListaDetalleVenta() {
  if (!dom.listaDetalleVenta) return;
  dom.listaDetalleVenta.innerHTML = "";

  if (estado.carrito.length === 0) {
    dom.listaDetalleVenta.innerHTML = `<li class="ticket-empty">No hay ítems cargados en esta venta.</li>`;
    return;
  }

  estado.carrito.forEach((item, idx) => {
    const li = document.createElement("li");
    li.className = "ticket-item";
    const subtotal = Number(item.precio) * Number(item.cantidad);
    const etiqueta = item.esManual
      ? `#${idx + 1} Importe manual`
      : `#${idx + 1} ${item.nombre} (x${item.cantidad})`;

    li.innerHTML = `
      <span>${etiqueta}</span>
      <strong>${formatearPesos(subtotal)}</strong>
    `;
    dom.listaDetalleVenta.appendChild(li);
  });
}

function desestimarVenta() {
  estado.carrito = [];
  resetearMedioPago();
  descartarLecturaActual();
  actualizarResumenCarrito();
  mostrarVista("vistaEscaner");
}

function aceptarVenta() {
  const total = calcularTotalCarrito();
  const medioPago = estado.medioPagoSeleccionado;

  if (total <= 0 || estado.carrito.length === 0 || !medioPago) {
    sincronizarEstadoBotonAceptar();
    return;
  }

  const hoy = obtenerFechaHoyISO();
  if (!estado.ventasPorDia[hoy]) {
    estado.ventasPorDia[hoy] = [];
  }

  const hora = new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
  estado.ventasPorDia[hoy].push({
    hora,
    total,
    medioPago,
    items: [...estado.carrito]
  });

  guardarVentasLocales();

  estado.carrito = [];
  resetearMedioPago();
  descartarLecturaActual();
  actualizarResumenCarrito();
  mostrarVista("vistaEscaner");
}

// Pantalla 4: Caja Diaria con desglose Efectivo / Transferencia - Tarjeta
function abrirPantallaCaja() {
  if (dom.selectorFechaCaja && !dom.selectorFechaCaja.value) {
    dom.selectorFechaCaja.value = obtenerFechaHoyISO();
  }
  const fecha = dom.selectorFechaCaja?.value || obtenerFechaHoyISO();
  renderizarCajaPorFecha(fecha);
  mostrarVista("vistaCaja");
}

function renderizarCajaPorFecha(fechaISO) {
  const ventasDia = estado.ventasPorDia[fechaISO] || [];

  let totalEfectivo = 0;
  let totalTransferencia = 0;

  ventasDia.forEach((venta) => {
    const monto = Number(venta.total) || 0;
    // Compatibilidad con registros anteriores sin medioPago: asume efectivo
    const medio = venta.medioPago === MEDIOS_PAGO.TRANSFERENCIA ? MEDIOS_PAGO.TRANSFERENCIA : MEDIOS_PAGO.EFECTIVO;
    if (medio === MEDIOS_PAGO.TRANSFERENCIA) {
      totalTransferencia += monto;
    } else {
      totalEfectivo += monto;
    }
  });

  const totalDia = totalEfectivo + totalTransferencia;

  if (dom.totalCajaDia) dom.totalCajaDia.textContent = formatearPesos(totalDia);
  if (dom.totalEfectivoDia) dom.totalEfectivoDia.textContent = formatearPesos(totalEfectivo);
  if (dom.totalTransferenciaDia) dom.totalTransferenciaDia.textContent = formatearPesos(totalTransferencia);

  if (!dom.listaVentasDia) return;
  dom.listaVentasDia.innerHTML = "";

  if (ventasDia.length === 0) {
    dom.listaVentasDia.innerHTML = `<li class="ticket-empty">Sin ventas registradas en esta fecha.</li>`;
    return;
  }

  ventasDia.forEach((venta, idx) => {
    const medio = venta.medioPago === MEDIOS_PAGO.TRANSFERENCIA ? MEDIOS_PAGO.TRANSFERENCIA : MEDIOS_PAGO.EFECTIVO;
    const li = document.createElement("li");
    li.className = "ticket-item";
    li.innerHTML = `
      <span>Venta #${idx + 1} (${venta.hora}) • <em>${etiquetaMedioPago(medio)}</em></span>
      <strong>${formatearPesos(venta.total)}</strong>
    `;
    dom.listaVentasDia.appendChild(li);
  });
}

// Registro de eventos seguro
function registrarEventos() {
  window.addEventListener("online", actualizarEstadoRed);
  window.addEventListener("offline", actualizarEstadoRed);

  dom.btnIngresar?.addEventListener("click", () => mostrarVista("vistaInicio"));
  dom.btnNuevaVenta?.addEventListener("click", () => mostrarVista("vistaEscaner"));
  dom.btnCaja?.addEventListener("click", abrirPantallaCaja);

  dom.btnVolverDesdeEscaner?.addEventListener("click", () => mostrarVista("vistaInicio"));
  dom.btnVolverDesdeCaja?.addEventListener("click", () => mostrarVista("vistaInicio"));

  dom.btnPapelera?.addEventListener("click", descartarLecturaActual);
  dom.btnCarrito?.addEventListener("click", agregarLecturaAlCarrito);
  dom.btnManual?.addEventListener("click", abrirModalManual);
  dom.btnTotal?.addEventListener("click", abrirPantallaTotal);

  dom.btnCancelarManual?.addEventListener("click", cerrarModalManual);
  dom.btnConfirmarManual?.addEventListener("click", confirmarCargaManual);

  dom.btnPagoEfectivo?.addEventListener("click", () => seleccionarMedioPago(MEDIOS_PAGO.EFECTIVO));
  dom.btnPagoTransferencia?.addEventListener("click", () => seleccionarMedioPago(MEDIOS_PAGO.TRANSFERENCIA));

  dom.btnDesestimarVenta?.addEventListener("click", desestimarVenta);
  dom.btnAceptarVenta?.addEventListener("click", aceptarVenta);

  dom.selectorFechaCaja?.addEventListener("change", (e) => {
    renderizarCajaPorFecha(e.target.value);
  });

  dom.modalManual?.addEventListener("click", (e) => {
    if (e.target === dom.modalManual) cerrarModalManual();
  });
}

// Inicialización
(function init() {
  actualizarEstadoRed();
  cargarDatosLocales();
  if (dom.selectorFechaCaja) {
    dom.selectorFechaCaja.value = obtenerFechaHoyISO();
  }
  actualizarResumenCarrito();
  sincronizarEstadoBotonAceptar();
  registrarEventos();
})();