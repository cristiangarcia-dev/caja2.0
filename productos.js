// ==========================================
// BLOQUE 1: ALMACENAMIENTO LOCAL DE PRODUCTOS
// ==========================================
const CLAVE_PRODUCTOS_GENESIS = "genesis_caja_productos_v1";

function leerProductos() {
  const raw = localStorage.getItem(CLAVE_PRODUCTOS_GENESIS);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      nombre: item.nombre || item.descripcion || "",
      descripcion: item.descripcion || item.nombre || ""
    }));
  } catch (e) {
    return [];
  }
}

function guardarListaProductos(lista) {
  localStorage.setItem(CLAVE_PRODUCTOS_GENESIS, JSON.stringify(lista));
}

// ==========================================
// BLOQUE 2: AGREGAR PRODUCTO Y EDITAR PRECIO
// ==========================================
function agregarProductoNuevo(codigo, descripcion, precio) {
  const cod = String(codigo || "").trim();
  const desc = String(descripcion || "").trim();
  const prec = Number(precio) || 0;

  if (!cod || !desc) {
    return { ok: false, msg: "Falta el código de barras o la descripción." };
  }

  const lista = leerProductos();
  const existeIdx = lista.findIndex((item) => item.codigo === cod);

  if (existeIdx >= 0) {
    lista[existeIdx].nombre = desc;
    lista[existeIdx].descripcion = desc;
    lista[existeIdx].precio = prec;
  } else {
    lista.push({
      codigo: cod,
      nombre: desc,
      descripcion: desc,
      precio: prec,
      stock: 0
    });
  }

  guardarListaProductos(lista);
  return { ok: true, lista };
}

function editarPrecioProducto(codigo, nuevoPrecio) {
  const cod = String(codigo || "").trim();
  const prec = Number(nuevoPrecio);

  if (Number.isNaN(prec) || prec < 0) {
    return { ok: false, msg: "Ingresá un precio válido." };
  }

  const lista = leerProductos();
  const item = lista.find((p) => p.codigo === cod);
  if (!item) return { ok: false, msg: "Producto no encontrado." };

  item.precio = prec;
  guardarListaProductos(lista);
  return { ok: true, lista };
}