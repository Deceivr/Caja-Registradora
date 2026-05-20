// ----- MODELOS Y ALMACENAMIENTO -----
let catalogo = [];        // { id, nombre, precio }
let ventas = [];          // { id, timestamp, items: [{nombre, cantidad, precioUnit, subtotal}], total, montoRecibido, cambio }
let carrito = [];         // { nombre, cantidad, precioUnit, subtotal }

const STORAGE_CATALOGO = "mypime_catalogo";
const STORAGE_VENTAS = "mypime_ventas";

function hoyLocal() {
    const hoy = new Date();
    const year = hoy.getFullYear();
    const month = String(hoy.getMonth() + 1).padStart(2, '0');
    const day = String(hoy.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function esVentaDeHoy(venta) {
    if (!venta.timestamp) return false;
    const fechaVenta = new Date(venta.timestamp);
    const fechaStr = fechaVenta.toISOString().split('T')[0];
    return fechaStr === hoyLocal();
}

function guardarCatalogo() {
    localStorage.setItem(STORAGE_CATALOGO, JSON.stringify(catalogo));
}

function cargarCatalogo() {
    const data = localStorage.getItem(STORAGE_CATALOGO);
    if (data) {
        catalogo = JSON.parse(data);
    } else {
        catalogo = [
            { id: "1", nombre: "Café molido", precio: 85.00 },
            { id: "2", nombre: "Galletas", precio: 45.00 },
            { id: "3", nombre: "Jabón", precio: 30.00 }
        ];
        guardarCatalogo();
    }
}

function guardarVentas() {
    localStorage.setItem(STORAGE_VENTAS, JSON.stringify(ventas));
}

function cargarVentas() {
    const data = localStorage.getItem(STORAGE_VENTAS);
    if (data) {
        ventas = JSON.parse(data);
    } else {
        ventas = [];
    }
}

function renderizarTodo() {
    renderizarCatalogo();
    renderizarSelectCatalogo();
    renderizarCarrito();
    actualizarResumen();
    renderizarPedidosHoy();
}

// ----- CATÁLOGO -----
function renderizarCatalogo() {
    const contenedor = document.getElementById("listaCatalogo");
    if (!contenedor) return;
    if (catalogo.length === 0) {
        contenedor.innerHTML = "<div style='text-align:center; padding:20px;'>Sin productos. Agrega uno arriba.</div>";
        return;
    }
    let html = "";
    catalogo.forEach(prod => {
        html += `
            <div class="producto-catalogo" data-id="${prod.id}">
                <div class="producto-info">
                    <strong>${escapeHtml(prod.nombre)}</strong>
                    <span class="producto-precio">${prod.precio.toFixed(2)} CUP</span>
                </div>
                <div class="producto-acciones">
                    <button class="btn-editar" data-id="${prod.id}">✏️ Editar</button>
                    <button class="btn-eliminar" data-id="${prod.id}">❌ Eliminar</button>
                </div>
            </div>
        `;
    });
    contenedor.innerHTML = html;

    document.querySelectorAll(".btn-editar").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const id = btn.getAttribute("data-id");
            const producto = catalogo.find(p => p.id === id);
            if (producto) {
                const nuevoNombre = prompt("Nuevo nombre:", producto.nombre);
                if (nuevoNombre && nuevoNombre.trim()) {
                    let nuevoPrecio = prompt("Nuevo precio (CUP):", producto.precio);
                    if (nuevoPrecio !== null && !isNaN(parseFloat(nuevoPrecio)) && parseFloat(nuevoPrecio) >= 0) {
                        producto.nombre = nuevoNombre.trim();
                        producto.precio = parseFloat(parseFloat(nuevoPrecio).toFixed(2));
                        guardarCatalogo();
                        renderizarCatalogo();
                        renderizarSelectCatalogo();
                    } else if (nuevoPrecio !== null) alert("Precio inválido");
                }
            }
        });
    });
    document.querySelectorAll(".btn-eliminar").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const id = btn.getAttribute("data-id");
            if (confirm("¿Eliminar producto del catálogo? No afecta ventas pasadas.")) {
                catalogo = catalogo.filter(p => p.id !== id);
                guardarCatalogo();
                renderizarCatalogo();
                renderizarSelectCatalogo();
            }
        });
    });
}

function renderizarSelectCatalogo() {
    const select = document.getElementById("selectProductoCatalogo");
    if (!select) return;
    select.innerHTML = '<option value="">-- Seleccionar producto --</option>';
    catalogo.forEach(prod => {
        const option = document.createElement("option");
        option.value = prod.id;
        option.textContent = `${prod.nombre} - ${prod.precio.toFixed(2)} CUP`;
        select.appendChild(option);
    });
}

document.getElementById("btnAgregarProducto")?.addEventListener("click", () => {
    const nombre = document.getElementById("nuevoNombre").value.trim();
    const precio = parseFloat(document.getElementById("nuevoPrecio").value);
    if (!nombre) {
        alert("Escribe el nombre del producto");
        return;
    }
    if (isNaN(precio) || precio < 0) {
        alert("Precio válido (número positivo)");
        return;
    }
    const nuevoId = Date.now().toString() + Math.random().toString(36).substr(2, 5);
    catalogo.push({ id: nuevoId, nombre: nombre, precio: parseFloat(precio.toFixed(2)) });
    guardarCatalogo();
    renderizarCatalogo();
    renderizarSelectCatalogo();
    document.getElementById("nuevoNombre").value = "";
    document.getElementById("nuevoPrecio").value = "";
});

// ----- CARRITO (funciones comunes) -----
function calcularTotalCarrito() {
    let total = 0;
    carrito.forEach(item => {
        item.subtotal = item.cantidad * item.precioUnit;
        total += item.subtotal;
    });
    return total;
}

function renderizarCarrito() {
    const contenedor = document.getElementById("itemsCarrito");
    const totalSpan = document.getElementById("totalCarrito");
    if (!contenedor) return;

    if (carrito.length === 0) {
        contenedor.innerHTML = "<div style='padding: 20px; text-align:center; color:gray;'>Carrito vacío</div>";
        totalSpan.innerText = "0.00";
        actualizarPreviewVuelto();
        return;
    }

    let html = "";
    carrito.forEach((item, idx) => {
        html += `
            <div class="carrito-item" data-index="${idx}">
                <div class="item-detalle">
                    <strong>${escapeHtml(item.nombre)}</strong><br>
                    ${item.cantidad} x ${item.precioUnit.toFixed(2)} = ${(item.cantidad * item.precioUnit).toFixed(2)} CUP
                </div>
                <div class="item-acciones">
                    <button class="btn-editar-cantidad" data-index="${idx}">✏️ Cant</button>
                    <button class="btn-eliminar-item" data-index="${idx}">🗑️</button>
                </div>
            </div>
        `;
    });
    contenedor.innerHTML = html;
    const total = calcularTotalCarrito();
    totalSpan.innerText = total.toFixed(2);
    actualizarPreviewVuelto();

    document.querySelectorAll(".btn-editar-cantidad").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const idx = parseInt(btn.getAttribute("data-index"));
            const item = carrito[idx];
            let nuevaCant = prompt(`Cantidad para "${item.nombre}":`, item.cantidad);
            if (nuevaCant !== null && !isNaN(parseFloat(nuevaCant)) && parseFloat(nuevaCant) > 0) {
                carrito[idx].cantidad = parseFloat(nuevaCant);
                renderizarCarrito();
            } else if (nuevaCant !== null) alert("Cantidad inválida");
        });
    });
    document.querySelectorAll(".btn-eliminar-item").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const idx = parseInt(btn.getAttribute("data-index"));
            carrito.splice(idx, 1);
            renderizarCarrito();
        });
    });
}

function actualizarPreviewVuelto() {
    const total = calcularTotalCarrito();
    const recibido = parseFloat(document.getElementById("montoRecibido")?.value) || 0;
    const cambio = recibido - total;
    const preview = document.getElementById("vueltoPreview");
    if (preview) {
        if (cambio < 0) {
            preview.innerHTML = `⚠️ Faltan ${Math.abs(cambio).toFixed(2)} CUP`;
            preview.style.background = "#ffe0e0";
        } else {
            preview.innerHTML = `🔄 Vuelto: ${cambio.toFixed(2)} CUP`;
            preview.style.background = "#e6f4ea";
        }
    }
}

// Agregar desde catálogo
document.getElementById("btnAgregarAlCarrito")?.addEventListener("click", () => {
    const select = document.getElementById("selectProductoCatalogo");
    const productoId = select.value;
    if (!productoId) {
        alert("Selecciona un producto del catálogo");
        return;
    }
    const producto = catalogo.find(p => p.id === productoId);
    if (!producto) return;
    let cantidad = parseFloat(document.getElementById("cantidadProducto").value);
    if (isNaN(cantidad) || cantidad <= 0) {
        alert("Cantidad válida mayor a 0");
        return;
    }
    carrito.push({
        nombre: producto.nombre,
        cantidad: cantidad,
        precioUnit: producto.precio,
        subtotal: cantidad * producto.precio
    });
    renderizarCarrito();
    document.getElementById("cantidadProducto").value = "1";
    select.value = "";
});

// NUEVO: Agregar producto manual (no catalogado)
document.getElementById("btnAgregarManual")?.addEventListener("click", () => {
    const nombre = document.getElementById("manualNombre").value.trim();
    const precio = parseFloat(document.getElementById("manualPrecio").value);
    let cantidad = parseFloat(document.getElementById("manualCantidad").value);
    if (!nombre) {
        alert("Escribe el nombre del producto");
        return;
    }
    if (isNaN(precio) || precio < 0) {
        alert("Precio válido (número positivo)");
        return;
    }
    if (isNaN(cantidad) || cantidad <= 0) {
        alert("Cantidad válida mayor a 0");
        return;
    }
    carrito.push({
        nombre: nombre,
        cantidad: cantidad,
        precioUnit: precio,
        subtotal: cantidad * precio
    });
    renderizarCarrito();
    // Limpiar campos manuales
    document.getElementById("manualNombre").value = "";
    document.getElementById("manualPrecio").value = "";
    document.getElementById("manualCantidad").value = "1";
});

// Registrar venta
document.getElementById("btnRegistrarVenta")?.addEventListener("click", () => {
    if (carrito.length === 0) {
        alert("No hay productos en el carrito");
        return;
    }
    const total = calcularTotalCarrito();
    const montoRecibido = parseFloat(document.getElementById("montoRecibido").value);
    if (isNaN(montoRecibido) || montoRecibido < total) {
        alert(`Monto insuficiente. Total: ${total.toFixed(2)} CUP`);
        return;
    }
    const cambio = montoRecibido - total;
    const itemsVenta = carrito.map(item => ({
        nombre: item.nombre,
        cantidad: item.cantidad,
        precioUnit: item.precioUnit,
        subtotal: item.cantidad * item.precioUnit
    }));
    const nuevaVenta = {
        id: Date.now() + "-" + Math.random().toString(36).substr(2, 6),
        timestamp: new Date().toISOString(),
        items: itemsVenta,
        total: total,
        montoRecibido: montoRecibido,
        cambio: cambio
    };
    ventas.unshift(nuevaVenta);
    guardarVentas();

    carrito = [];
    renderizarCarrito();
    document.getElementById("montoRecibido").value = "";
    actualizarPreviewVuelto();
    actualizarResumen();
    renderizarPedidosHoy();
    alert(`✅ Venta registrada. Total: ${total.toFixed(2)} CUP, Vuelto: ${cambio.toFixed(2)} CUP`);
});

// ----- RESUMEN Y PEDIDOS DEL DÍA -----
function actualizarResumen() {
    const ventasHoy = ventas.filter(v => esVentaDeHoy(v));
    const totalVentas = ventasHoy.reduce((sum, v) => sum + v.total, 0);
    const totalVuelto = ventasHoy.reduce((sum, v) => sum + v.cambio, 0);
    document.getElementById("totalVentasHoy").innerText = totalVentas.toFixed(2);
    document.getElementById("totalPedidosHoy").innerText = ventasHoy.length;
    document.getElementById("totalVueltoHoy").innerText = totalVuelto.toFixed(2);
}

function renderizarPedidosHoy() {
    const contenedor = document.getElementById("listaPedidos");
    const ventasHoy = ventas.filter(v => esVentaDeHoy(v));
    if (ventasHoy.length === 0) {
        contenedor.innerHTML = "<div style='padding: 16px; text-align:center;'>No hay pedidos hoy</div>";
        return;
    }
    let html = "";
    ventasHoy.forEach(venta => {
        const fechaObj = new Date(venta.timestamp);
        const hora = fechaObj.toLocaleTimeString([], { hour: '2-digit', minute:'2-digit' });
        html += `
            <div class="pedido-item" data-id="${venta.id}">
                <div class="pedido-header">
                    <span>🧾 Pedido ${venta.id.slice(-6)}</span>
                    <span>${hora}</span>
                    <span><strong>${venta.total.toFixed(2)} CUP</strong></span>
                    <button class="btn-eliminar-pedido" data-id="${venta.id}">❌</button>
                </div>
                <div class="pedido-detalle">
                    <div>💵 Recibido: ${venta.montoRecibido.toFixed(2)} CUP | Vuelto: ${venta.cambio.toFixed(2)} CUP</div>
                    <div style="margin-top: 8px;"><strong>Productos:</strong></div>
                    ${venta.items.map(item => `<div class="pedido-producto">• ${item.cantidad} x ${escapeHtml(item.nombre)} = ${item.subtotal.toFixed(2)} CUP</div>`).join('')}
                </div>
            </div>
        `;
    });
    contenedor.innerHTML = html;

    document.querySelectorAll(".pedido-header").forEach(header => {
        header.addEventListener("click", (e) => {
            if (e.target.classList.contains("btn-eliminar-pedido")) return;
            const pedidoDiv = header.closest(".pedido-item");
            const detalle = pedidoDiv.querySelector(".pedido-detalle");
            detalle.classList.toggle("open");
        });
    });
    document.querySelectorAll(".btn-eliminar-pedido").forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const id = btn.getAttribute("data-id");
            if (confirm("¿Eliminar este pedido del historial?")) {
                ventas = ventas.filter(v => v.id !== id);
                guardarVentas();
                actualizarResumen();
                renderizarPedidosHoy();
            }
        });
    });
}

document.getElementById("borrarTodoHoy")?.addEventListener("click", () => {
    if (confirm("⚠️ Borrar TODAS las ventas de hoy. Esta acción es irreversible.")) {
        ventas = ventas.filter(v => !esVentaDeHoy(v));
        guardarVentas();
        actualizarResumen();
        renderizarPedidosHoy();
    }
});

// ----- PESTAÑAS -----
function initTabs() {
    const tabs = document.querySelectorAll(".tab-btn");
    const contents = document.querySelectorAll(".tab-content");
    tabs.forEach(btn => {
        btn.addEventListener("click", () => {
            const tabId = btn.getAttribute("data-tab");
            contents.forEach(content => content.classList.remove("active"));
            document.getElementById(tabId).classList.add("active");
            tabs.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            renderizarCatalogo();
            renderizarCarrito();
            renderizarPedidosHoy();
            actualizarResumen();
        });
    });
}

function escapeHtml(str) {
    if (!str) return "";
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

document.getElementById("montoRecibido")?.addEventListener("input", actualizarPreviewVuelto);

function init() {
    cargarCatalogo();
    cargarVentas();
    initTabs();
    renderizarTodo();
}

init();