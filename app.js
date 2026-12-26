const STORAGE_KEY = "fittracker_data_v1";
const FECHA_KEY = "fittracker_fecha";

function cargarDatos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return { pesos: [], ejercicios: [], comidas: [] };
}

let datos = cargarDatos();

function guardarDatos() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(datos));
    return true;
  } catch (_) {
    return false;
  }
}

function comprimirFoto(archivo) {
  return new Promise((resolve) => {
    if (!archivo) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxLado = 720;
        const escala = Math.min(1, maxLado / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * escala));
        const h = Math.max(1, Math.round(img.height * escala));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = () => resolve(null);
      img.src = reader.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(archivo);
  });
}

function abrirVisor(src) {
  const visor = document.getElementById("modal-visor");
  const img = document.getElementById("visor-img");
  if (!visor || !img || !src) return;
  img.src = src;
  visor.hidden = false;
}

const visorCerrar = document.getElementById("visor-cerrar");
if (visorCerrar) {
  visorCerrar.addEventListener("click", () => {
    document.getElementById("modal-visor").hidden = true;
  });
}

function hoyLocal() {
  const ahora = new Date();
  const offset = ahora.getTimezoneOffset() * 60000;
  return new Date(ahora.getTime() - offset).toISOString().slice(0, 10);
}

const inputFecha = document.getElementById("fecha-activa");
inputFecha.value = sessionStorage.getItem(FECHA_KEY) || hoyLocal();

const estado = document.getElementById("estado");
function actualizarEstado() {
  if (!estado) return;
  estado.textContent = navigator.onLine ? "En línea" : "Sin conexión (guardado local)";
}
window.addEventListener("online", actualizarEstado);
window.addEventListener("offline", actualizarEstado);
actualizarEstado();

let mesVisible = new Date(
  Number(inputFecha.value.slice(0, 4)),
  Number(inputFecha.value.slice(5, 7)) - 1,
  1
);

function crearItem(titulo, subtitulo, onDelete, fotoSrc) {
  const li = document.createElement("li");
  li.className = "item";

  const izq = document.createElement("div");
  izq.className = "item-izq";

  if (fotoSrc) {
    const thumb = document.createElement("img");
    thumb.src = fotoSrc;
    thumb.alt = "Foto de progreso";
    thumb.className = "peso-thumb";
    thumb.addEventListener("click", () => abrirVisor(fotoSrc));
    izq.append(thumb);
  }

  const info = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = titulo;
  const small = document.createElement("small");
  small.textContent = subtitulo;
  info.append(strong, small);
  izq.append(info);
  li.append(izq);

  if (onDelete) {
    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn-del";
    del.textContent = "Borrar";
    del.addEventListener("click", onDelete);
    li.append(del);
  }
  return li;
}

function renderCalendario() {
  const grid = document.getElementById("cal-grid");
  const titulo = document.getElementById("cal-titulo");
  const resumen = document.getElementById("cal-resumen");
  if (!grid || !titulo || !resumen) return;

  const anio = mesVisible.getFullYear();
  const mes = mesVisible.getMonth();
  const prefijoMes = `${anio}-${String(mes + 1).padStart(2, "0")}`;

  titulo.textContent = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric"
  }).format(mesVisible);

  const diasEjercitados = new Set(
    (datos.ejercicios || [])
      .filter((e) => String(e.fecha).startsWith(prefijoMes))
      .map((e) => e.fecha)
  );

  grid.replaceChildren();
  const primerDiaSemana = (new Date(anio, mes, 1).getDay() + 6) % 7;
  for (let i = 0; i < primerDiaSemana; i++) {
    grid.append(document.createElement("span"));
  }

  const totalDias = new Date(anio, mes + 1, 0).getDate();
  const hoy = hoyLocal();

  for (let d = 1; d <= totalDias; d++) {
    const fechaISO = `${prefijoMes}-${String(d).padStart(2, "0")}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cal-dia";
    btn.textContent = String(d);

    if (diasEjercitados.has(fechaISO)) btn.classList.add("ejercitado");
    if (fechaISO === hoy) btn.classList.add("hoy");
    if (fechaISO === inputFecha.value) btn.classList.add("seleccionado");

    btn.addEventListener("click", () => {
      inputFecha.value = fechaISO;
      sessionStorage.setItem(FECHA_KEY, fechaISO);
      render();
    });

    grid.append(btn);
  }

  const total = diasEjercitados.size;
  resumen.textContent =
    total === 1
      ? "1 día ejercitado este mes"
      : `${total} días ejercitados este mes`;
}

function renderGraficoPeso() {
  const canvas = document.getElementById("grafico-peso");
  const deltaEl = document.getElementById("peso-delta");
  if (!canvas || !deltaEl) return;

  const ctx = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(260, Math.round(rect.width || canvas.parentElement.clientWidth - 32 || 320));
  const height = 170;
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const serie = [...(datos.pesos || [])]
    .map((p) => ({ ...p, kg: Number(p.kg) }))
    .filter((p) => Number.isFinite(p.kg))
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.id - b.id);

  if (!serie.length) {
    deltaEl.textContent = "Sin registros";
    ctx.fillStyle = "#e4e4e7";
    ctx.font = "13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Cargá un peso abajo para ver la curva", width / 2, height / 2);
    return;
  }

  const primero = serie[0].kg;
  const ultimo = serie[serie.length - 1].kg;
  const diff = ultimo - primero;
  deltaEl.textContent =
    serie.length === 1
      ? `Inicio: ${ultimo.toFixed(1)} kg`
      : `${diff > 0 ? "+" : ""}${diff.toFixed(1)} kg (${serie.length} reg.)`;

  const pad = { top: 18, right: 16, bottom: 26, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const valores = serie.map((p) => p.kg);
  let minKg = Math.min(...valores);
  let maxKg = Math.max(...valores);
  const margen = Math.max(0.5, (maxKg - minKg) * 0.2);
  minKg -= margen;
  maxKg += margen;

  const xPos = (i) =>
    serie.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (serie.length - 1)) * plotW;
  const yPos = (kg) =>
    pad.top + plotH - ((kg - minKg) / (maxKg - minKg)) * plotH;

  ctx.strokeStyle = "rgba(212, 175, 55, 0.25)";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#ffffff";
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  for (let i = 0; i <= 2; i++) {
    const val = minKg + ((maxKg - minKg) * i) / 2;
    const y = yPos(val);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.fillText(val.toFixed(1), pad.left - 6, y);
  }

  if (serie.length > 1) {
    ctx.beginPath();
    serie.forEach((p, i) => {
      if (i === 0) ctx.moveTo(xPos(i), yPos(p.kg));
      else ctx.lineTo(xPos(i), yPos(p.kg));
    });
    ctx.lineTo(xPos(serie.length - 1), pad.top + plotH);
    ctx.lineTo(xPos(0), pad.top + plotH);
    ctx.closePath();
    ctx.fillStyle = "rgba(212, 175, 55, 0.16)";
    ctx.fill();

    ctx.beginPath();
    serie.forEach((p, i) => {
      if (i === 0) ctx.moveTo(xPos(i), yPos(p.kg));
      else ctx.lineTo(xPos(i), yPos(p.kg));
    });
    ctx.strokeStyle = "#f1d279";
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  serie.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(xPos(i), yPos(p.kg), 4, 0, Math.PI * 2);
    ctx.fillStyle = "#09090b";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  });

  const etiquetaCorta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  ctx.fillStyle = "#e4e4e7";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(etiquetaCorta(String(serie[0].fecha)), pad.left, pad.top + plotH + 8);
  if (serie.length > 1) {
    ctx.textAlign = "right";
    ctx.fillText(
      etiquetaCorta(String(serie[serie.length - 1].fecha)),
      width - pad.right,
      pad.top + plotH + 8
    );
  }
}

function render() {
  const fecha = inputFecha.value;
  const ejsDia = (datos.ejercicios || []).filter((e) => e.fecha === fecha);
  const comsDia = (datos.comidas || []).filter((c) => c.fecha === fecha);

  const kcal = comsDia.reduce((acc, c) => acc + c.kcal, 0);
  const prot = comsDia.reduce((acc, c) => acc + c.prot, 0);
  const series = ejsDia.reduce((acc, e) => acc + e.series, 0);
  const volTotal = ejsDia.reduce((acc, e) => acc + e.series * e.reps * e.peso, 0);
  const pesosOrdenados = [...(datos.pesos || [])].sort(
    (a, b) => String(b.fecha).localeCompare(String(a.fecha)) || b.id - a.id
  );

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setText("res-kcal", `${Math.round(kcal)} kcal`);
  setText("res-prot", `${prot.toFixed(1)} g`);
  setText("res-series", String(series));
  setText("res-peso", pesosOrdenados.length ? `${pesosOrdenados[0].kg} kg` : "—");
  setText("com-total-kcal", `${Math.round(kcal)} kcal`);
  setText("com-total-prot", `${prot.toFixed(1)} g`);
  setText("ej-total-series", String(series));
  setText("ej-total-vol", `${Math.round(volTotal)} kg`);

  const listaPeso = document.getElementById("lista-peso");
  if (listaPeso) {
    listaPeso.replaceChildren();
    if (!pesosOrdenados.length) {
      listaPeso.append(crearItem("Sin registros", "Cargá tu primer peso arriba"));
    } else {
      pesosOrdenados.forEach((p) => {
        listaPeso.append(
          crearItem(
            `${p.kg} kg`,
            `${p.fecha}${p.nota ? " · " + p.nota : ""}`,
            () => {
              datos.pesos = datos.pesos.filter((x) => x.id !== p.id);
              guardarDatos();
              render();
            },
            p.foto || null
          )
        );
      });
    }
  }

  const listaEj = document.getElementById("lista-ejercicios");
  if (listaEj) {
    listaEj.replaceChildren();
    if (!ejsDia.length) {
      listaEj.append(crearItem("Sin ejercicios hoy", "Agregá series, reps y carga"));
    } else {
      ejsDia.forEach((e) => {
        const vol = e.series * e.reps * e.peso;
        listaEj.append(
          crearItem(e.nombre, `${e.series}×${e.reps} · ${e.peso} kg (${vol} kg vol.)`, () => {
            datos.ejercicios = datos.ejercicios.filter((x) => x.id !== e.id);
            guardarDatos();
            render();
          })
        );
      });
    }
  }

  const listaCom = document.getElementById("lista-comidas");
  if (listaCom) {
    listaCom.replaceChildren();
    if (!comsDia.length) {
      listaCom.append(crearItem("Sin comidas hoy", "Registrá calorías y proteína"));
    } else {
      comsDia.forEach((c) => {
        listaCom.append(
          crearItem(`${c.momento}: ${c.nombre}`, `${c.kcal} kcal · ${c.prot} g proteína`, () => {
            datos.comidas = datos.comidas.filter((x) => x.id !== c.id);
            guardarDatos();
            render();
          })
        );
      });
    }
  }

  renderCalendario();
  renderGraficoPeso();
}

inputFecha.addEventListener("change", () => {
  sessionStorage.setItem(FECHA_KEY, inputFecha.value);
  mesVisible = new Date(
    Number(inputFecha.value.slice(0, 4)),
    Number(inputFecha.value.slice(5, 7)) - 1,
    1
  );
  render();
});

const calPrev = document.getElementById("cal-prev");
const calNext = document.getElementById("cal-next");
if (calPrev) {
  calPrev.addEventListener("click", () => {
    mesVisible = new Date(mesVisible.getFullYear(), mesVisible.getMonth() - 1, 1);
    renderCalendario();
  });
}
if (calNext) {
  calNext.addEventListener("click", () => {
    mesVisible = new Date(mesVisible.getFullYear(), mesVisible.getMonth() + 1, 1);
    renderCalendario();
  });
}

const MENSAJES_PESO = {
  bajar: [
    "Gran paso: la constancia diaria se nota en los números.",
    "Bajaste respecto al control anterior; seguí firme con tus hábitos.",
    "Excelente trabajo, cada registro suma en la dirección que buscás.",
    "Se nota el esfuerzo en tus comidas y entrenamientos. ¡A seguir así!",
    "Progreso real y medido: mantené el ritmo sin apuro."
  ],
  subir: [
    "Subiste frente al último pesaje: buen dato para ajustar o sostener tu plan.",
    "Un número más alto también es información útil; seguí entrenando con foco.",
    "El cuerpo cambia día a día por agua, glucógeno y carga. Mantené la constancia.",
    "Buen registro: si buscás ganar masa vas por buen camino, y si no, ajustás mañana.",
    "Lo importante es no cortar el seguimiento. Seguí sumando días cumplidos."
  ],
  igual: [
    "Peso estable respecto al control anterior: señal de equilibrio y control.",
    "Te mantuviste exacto; la estabilidad también demuestra disciplina.",
    "Sin saltos bruscos: tu rutina viene sosteniendo una base muy pareja.",
    "Mismo número que la última vez, excelente punto de partida para el próximo ajuste.",
    "Constancia total: sostener el peso también es parte del progreso."
  ]
};

function elegirAleatorio(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}

async function registrarPesoYMostrarFeedback(fecha, kg, nota, archivoFoto) {
  const foto = await comprimirFoto(archivoFoto);
  const nuevo = {
    id: Date.now(),
    fecha,
    kg: Number(kg),
    nota: String(nota || "").trim(),
    foto
  };
  datos.pesos.push(nuevo);
  if (!guardarDatos()) {
    nuevo.foto = null;
    guardarDatos();
  }
  render();

  const ordenados = [...datos.pesos].sort(
    (a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.id - b.id
  );
  const idx = ordenados.findIndex((p) => p.id === nuevo.id);
  const anterior = idx > 0 ? ordenados[idx - 1] : null;

  let diffTexto = `Primer registro: ${nuevo.kg.toFixed(1)} kg`;
  let mensaje = elegirAleatorio(MENSAJES_PESO.igual);

  if (anterior) {
    const diff = Number((nuevo.kg - Number(anterior.kg)).toFixed(1));
    if (diff < 0) {
      diffTexto = `Bajaste ${Math.abs(diff).toFixed(1)} kg (anterior: ${Number(anterior.kg).toFixed(1)} kg)`;
      mensaje = elegirAleatorio(MENSAJES_PESO.bajar);
    } else if (diff > 0) {
      diffTexto = `Subiste ${diff.toFixed(1)} kg (anterior: ${Number(anterior.kg).toFixed(1)} kg)`;
      mensaje = elegirAleatorio(MENSAJES_PESO.subir);
    } else {
      diffTexto = `Te mantuviste en ${nuevo.kg.toFixed(1)} kg`;
      mensaje = elegirAleatorio(MENSAJES_PESO.igual);
    }
  }

  const modal = document.getElementById("modal-peso");
  const vistaForm = document.getElementById("modal-vista-form");
  const vistaFeedback = document.getElementById("modal-vista-feedback");
  if (!modal || !vistaForm || !vistaFeedback) return;

  document.getElementById("modal-diff").textContent = diffTexto;
  document.getElementById("modal-mensaje").textContent = mensaje;
  vistaForm.hidden = true;
  vistaFeedback.hidden = false;
  modal.hidden = false;
}

const formPeso = document.getElementById("form-peso");
if (formPeso) {
  formPeso.addEventListener("submit", async (e) => {
    e.preventDefault();
    const kg = document.getElementById("peso-kg").value;
    const nota = document.getElementById("peso-nota").value;
    const foto = document.getElementById("peso-foto").files[0] || null;
    e.target.reset();
    await registrarPesoYMostrarFeedback(inputFecha.value, kg, nota, foto);
  });
}

const formEjercicio = document.getElementById("form-ejercicio");
if (formEjercicio) {
  formEjercicio.addEventListener("submit", (e) => {
    e.preventDefault();
    datos.ejercicios.push({
      id: Date.now(),
      fecha: inputFecha.value,
      nombre: document.getElementById("ej-nombre").value.trim(),
      series: Number(document.getElementById("ej-series").value),
      reps: Number(document.getElementById("ej-reps").value),
      peso: Number(document.getElementById("ej-peso").value)
    });
    e.target.reset();
    guardarDatos();
    render();
  });
}

const formComida = document.getElementById("form-comida");
if (formComida) {
  formComida.addEventListener("submit", (e) => {
    e.preventDefault();
    datos.comidas.push({
      id: Date.now(),
      fecha: inputFecha.value,
      momento: document.getElementById("com-momento").value,
      nombre: document.getElementById("com-nombre").value.trim(),
      kcal: Number(document.getElementById("com-kcal").value),
      prot: Number(document.getElementById("com-prot").value)
    });
    e.target.reset();
    guardarDatos();
    render();
  });
}

window.addEventListener("resize", renderGraficoPeso);
render();

const modalPeso = document.getElementById("modal-peso");
if (modalPeso && document.body.dataset.page === "home") {
  const hoy = hoyLocal();
  const tienePesoHoy = (datos.pesos || []).some((p) => p.fecha === hoy);
  if (!tienePesoHoy) {
    document.getElementById("modal-vista-form").hidden = false;
    document.getElementById("modal-vista-feedback").hidden = true;
    modalPeso.hidden = false;
  }

  document.getElementById("modal-skip").addEventListener("click", () => {
    modalPeso.hidden = true;
  });

  document.getElementById("modal-cerrar").addEventListener("click", () => {
    modalPeso.hidden = true;
  });

  document.getElementById("form-peso-modal").addEventListener("submit", async (e) => {
    e.preventDefault();
    const kg = document.getElementById("modal-peso-kg").value;
    const nota = document.getElementById("modal-peso-nota").value;
    const foto = document.getElementById("modal-peso-foto").files[0] || null;
    e.target.reset();
    await registrarPesoYMostrarFeedback(hoyLocal(), kg, nota, foto);
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.error("Error al registrar el service worker:", err);
    });
  });
}
