const STORAGE_KEY = "fittracker_data_v1";
const FECHA_KEY = "fittracker_fecha";
const SESION_KEY = "fittracker_sesion_activa";
const RECORDATORIOS_KEY = "fittracker_recordatorios_v1";
const DATASET_BASE = "./";
const CATALOGO_URL = "./exercises.json";
const MAX_SESION_MS = 4 * 60 * 60 * 1000;
const DESCANSO_BASE_MS = 60 * 1000;
const DESCANSO_EXTRA_MS = 15 * 1000;
const FACTOR_PORCION_EXTRA = 1.1;

const HORARIOS_RECORDATORIOS = [
  { id: "peso-0800", hora: 8, minuto: 0, titulo: "Control de peso", cuerpo: "Registrá tu peso de hoy en Progreso.", url: "./index.html" },
  { id: "comida-0830", hora: 8, minuto: 30, titulo: "Desayuno", cuerpo: "Cargá tu desayuno en Comidas.", url: "./comidas.html" },
  { id: "comida-1330", hora: 13, minuto: 30, titulo: "Almuerzo", cuerpo: "Cargá tu almuerzo en Comidas.", url: "./comidas.html" },
  { id: "comida-1800", hora: 18, minuto: 0, titulo: "Merienda", cuerpo: "Cargá tu merienda en Comidas.", url: "./comidas.html" },
  { id: "comida-2200", hora: 22, minuto: 0, titulo: "Cena", cuerpo: "Cargá tu cena en Comidas.", url: "./comidas.html" }
];

const PLANES_POR_DEFECTO = [
  {
    id: 900001,
    nombre: "Push",
    items: [
      { id: "0025", name: "barbell bench press" },
      { id: "0047", name: "barbell incline bench press" },
      { id: "0091", name: "barbell seated overhead press" },
      { id: "0041", name: "barbell front raise" },
      { id: "0030", name: "barbell close-grip bench press" },
      { id: "0129", name: "bench dip (knees bent)" }
    ]
  },
  {
    id: 900002,
    nombre: "Pull",
    items: [
      { id: "0017", name: "assisted pull-up" },
      { id: "0007", name: "alternate lateral pulldown" },
      { id: "0027", name: "barbell bent over row" },
      { id: "3017", name: "barbell pendlay row" },
      { id: "0095", name: "barbell shrug" },
      { id: "0031", name: "barbell curl" }
    ]
  },
  {
    id: 900003,
    nombre: "Leg",
    items: [
      { id: "0043", name: "barbell full squat" },
      { id: "0085", name: "barbell romanian deadlift" },
      { id: "1409", name: "barbell glute bridge" },
      { id: "0054", name: "barbell lunge" },
      { id: "1372", name: "barbell standing calf raise" },
      { id: "0088", name: "barbell seated calf raise" }
    ]
  },
  {
    id: 900004,
    nombre: "Abs",
    items: [
      { id: "0001", name: "3/4 sit-up" },
      { id: "0003", name: "air bike" },
      { id: "0006", name: "alternate heel touchers" },
      { id: "0011", name: "assisted hanging knee raise" },
      { id: "0084", name: "barbell rollerout" },
      { id: "0112", name: "barbell standing twist" }
    ]
  },
  {
    id: 900005,
    nombre: "Walking and Run",
    items: [
      { id: "3672", name: "back and forth step" },
      { id: "3220", name: "astride jumps (male)" },
      { id: "3360", name: "bear crawl" },
      { id: "1473", name: "backward jump" },
      { id: "1368", name: "ankle circles" }
    ]
  }
];

function cargarDatos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        pesos: parsed.pesos || [],
        ejercicios: parsed.ejercicios || [],
        comidas: parsed.comidas || [],
        grupos: parsed.grupos || [],
        sesiones: parsed.sesiones || [],
        perfil: parsed.perfil && typeof parsed.perfil === "object" ? parsed.perfil : null,
        balanceCalorico:
          parsed.balanceCalorico && typeof parsed.balanceCalorico === "object"
            ? parsed.balanceCalorico
            : {}
      };
    }
  } catch (_) {}
  return {
    pesos: [],
    ejercicios: [],
    comidas: [],
    grupos: [],
    sesiones: [],
    perfil: null,
    balanceCalorico: {}
  };
}

let datos = cargarDatos();
let catalogo = [];

function guardarDatos() {
  if (typeof window.notificarCambioDatosCloud === "function") {
    window.notificarCambioDatosCloud();
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(datos));
    return true;
  } catch (_) {
    return false;
  }
}

function asegurarPlanesPorDefecto() {
  let huboCambios = false;

  PLANES_POR_DEFECTO.forEach((plan) => {
    const existente = datos.grupos.find(
      (g) =>
        g.id === plan.id ||
        String(g.nombre || "").trim().toLowerCase() === plan.nombre.toLowerCase()
    );

    if (!existente) {
      const ejerciciosPlan = plan.items.map((ref) => {
        const hallado = catalogo.find(
          (c) => c.id === ref.id || c.nombre.toLowerCase() === ref.name.toLowerCase()
        );
        return {
          datasetId: hallado?.id || ref.id,
          nombre: hallado?.nombre || ref.name,
          categoria: hallado?.categoria || "",
          equipo: hallado?.equipo || "",
          instruccionesEs: hallado?.instruccionesEs || "",
          imagen: hallado?.imagen || "",
          gif: hallado?.gif || "",
          seriesDefecto: 2
        };
      });
      datos.grupos.push({
        id: plan.id,
        nombre: plan.nombre,
        ejercicios: ejerciciosPlan
      });
      huboCambios = true;
    } else if (catalogo.length) {
      existente.ejercicios.forEach((ej) => {
        if (!ej.imagen && !ej.gif) {
          const hallado = catalogo.find(
            (c) =>
              c.id === ej.datasetId ||
              c.nombre.toLowerCase() === String(ej.nombre || "").toLowerCase()
          );
          if (hallado) {
            ej.datasetId = hallado.id;
            ej.nombre = hallado.nombre;
            ej.categoria = hallado.categoria;
            ej.equipo = hallado.equipo;
            ej.instruccionesEs = hallado.instruccionesEs;
            ej.imagen = hallado.imagen;
            ej.gif = hallado.gif;
            huboCambios = true;
          }
        }
      });
    }
  });

  if (huboCambios) {
    guardarDatos();
  }
}

function normalizarEjercicioDataset(item) {
  const relImg = String(item.image || "").trim().replace(/^\/+/, "");
  const relGif = String(item.gif_url || "").trim().replace(/^\/+/, "");
  const rawEq = Array.isArray(item.equipment) ? item.equipment[0] : item.equipment;
  return {
    id: String(item.id || "").trim(),
    nombre: String(item.name || "").trim(),
    categoria: String(item.category || item.body_part || "").trim(),
    equipo: String(rawEq || "").trim(),
    instruccionesEs: String(item.instructions?.es || "").trim(),
    imagen: relImg ? `${DATASET_BASE}${relImg}` : "",
    gif: relGif ? `${DATASET_BASE}${relGif}` : ""
  };
}

function mostrarMediaEjercicio(imgEl, ej) {
  if (!imgEl) return;
  if (!ej || (!ej.gif && !ej.imagen)) {
    imgEl.hidden = true;
    imgEl.removeAttribute("src");
    return;
  }
  imgEl.onerror = () => {
    if (ej.imagen && imgEl.getAttribute("src") !== ej.imagen) {
      imgEl.src = ej.imagen;
    } else {
      imgEl.hidden = true;
    }
  };
  imgEl.src = ej.gif || ej.imagen;
  imgEl.hidden = false;
}

function configurarInstruccionesPlegables(btnId, textId, texto) {
  const btn = document.getElementById(btnId);
  const el = document.getElementById(textId);
  if (!btn || !el) return;

  const limpio = String(texto || "").trim();
  el.textContent = limpio;
  el.hidden = true;
  btn.textContent = "Ampliar";
  btn.setAttribute("aria-expanded", "false");
  btn.hidden = !limpio;

  if (!btn.dataset.bound) {
    btn.dataset.bound = "1";
    btn.addEventListener("click", () => {
      const abierto = !el.hidden;
      el.hidden = abierto;
      btn.textContent = abierto ? "Ampliar" : "Ocultar";
      btn.setAttribute("aria-expanded", String(!abierto));
    });
  }
}

function poblarSelectOpciones(selectId, valores, textoTodos, valorActual) {
  const sel = document.getElementById(selectId);
  if (!sel) return "";
  sel.replaceChildren();

  const optTodos = document.createElement("option");
  optTodos.value = "";
  optTodos.textContent = textoTodos;
  sel.append(optTodos);

  valores.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v;
    sel.append(opt);
  });

  sel.value = valores.includes(valorActual) ? valorActual : "";
  return sel.value;
}

function poblarDesplegableEjercicios(selectId, categoria, equipo, previewId, btnId, instId) {
  const select = document.getElementById(selectId);
  const preview = document.getElementById(previewId);
  if (!select) return;

  const filtrados = catalogo
    .filter((e) => (!categoria || e.categoria === categoria) && (!equipo || e.equipo === equipo))
    .sort((a, b) => a.nombre.localeCompare(b.nombre) || a.id.localeCompare(b.id));

  select.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = filtrados.length
    ? `Elegí un ejercicio (${filtrados.length})`
    : "Sin ejercicios para ese filtro";
  select.append(placeholder);

  filtrados.forEach((ej) => {
    const opt = document.createElement("option");
    opt.value = ej.id;
    opt.textContent = ej.nombre;
    select.append(opt);
  });

  mostrarMediaEjercicio(preview, null);
  configurarInstruccionesPlegables(btnId, instId, "");
}

function refrescarListaEjercicios(prefijo) {
  const catId = `${prefijo}-categoria`;
  const eqId = `${prefijo}-equipment`;
  const ejId = prefijo === "grp" ? "grp-ej-select" : "ej-select";
  const previewId = prefijo === "grp" ? "grp-ej-preview" : "ej-preview";
  const btnId = prefijo === "grp" ? "grp-btn-ampliar" : "ej-btn-ampliar";
  const instId = prefijo === "grp" ? "grp-ej-instrucciones" : "ej-instrucciones";

  const catElegida = document.getElementById(catId)?.value || "";
  const eqElegido = document.getElementById(eqId)?.value || "";

  poblarDesplegableEjercicios(ejId, catElegida, eqElegido, previewId, btnId, instId);
}

function inicializarSelectoresCatalogo() {
  const categorias = [...new Set(catalogo.map((e) => e.categoria).filter(Boolean))].sort();
  const equipos = [...new Set(catalogo.map((e) => e.equipo).filter(Boolean))].sort();

  ["grp", "ej"].forEach((prefijo) => {
    poblarSelectOpciones(
      `${prefijo}-categoria`,
      categorias,
      `Todas las zonas (${categorias.length})`,
      ""
    );
    poblarSelectOpciones(
      `${prefijo}-equipment`,
      equipos,
      `Todo el equipamiento (${equipos.length})`,
      ""
    );
    refrescarListaEjercicios(prefijo);
  });
}

async function cargarCatalogo() {
  const necesitaCatalogo =
    document.getElementById("ej-select") ||
    document.getElementById("grp-ej-select") ||
    document.getElementById("lista-grupos") ||
    document.body.dataset.page === "entrenar";
  if (!necesitaCatalogo) return;

  try {
    const res = await fetch(`${CATALOGO_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const texto = await res.text();
    const inicioJson = texto.indexOf("[");
    if (inicioJson === -1) throw new Error("El archivo no contiene un arreglo JSON");
    const lista = JSON.parse(texto.slice(inicioJson));
    catalogo = lista.map(normalizarEjercicioDataset).filter((e) => e.id && e.nombre);
  } catch (err) {
    ["grp-ej-select", "ej-select"].forEach((id) => {
      const sel = document.getElementById(id);
      if (sel && sel.options[0]) {
        sel.options[0].textContent = `Error: ${err.message}`;
      }
    });
  }

  asegurarPlanesPorDefecto();
  inicializarSelectoresCatalogo();
  renderGrupos();
  renderPaginaEntrenar();
}

function formatearDuracion(ms) {
  const acotado = Math.max(0, Math.min(MAX_SESION_MS, ms));
  const totalSeg = Math.floor(acotado / 1000);
  const h = String(Math.floor(totalSeg / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSeg % 3600) / 60)).padStart(2, "0");
  const s = String(totalSeg % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function formatearMinSeg(ms) {
  const seg = Math.max(0, Math.ceil(ms / 1000));
  const m = String(Math.floor(seg / 60)).padStart(2, "0");
  const s = String(seg % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function formatearHora(ms) {
  return new Date(ms).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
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
if (inputFecha) {
  inputFecha.value = sessionStorage.getItem(FECHA_KEY) || hoyLocal();
}

const estado = document.getElementById("estado");
function actualizarEstado() {
  if (!estado) return;
  estado.textContent = navigator.onLine ? "En línea" : "Sin conexión (guardado local)";
}
window.addEventListener("online", actualizarEstado);
window.addEventListener("offline", actualizarEstado);
actualizarEstado();

const fechaBase = inputFecha ? inputFecha.value : hoyLocal();
let mesVisible = new Date(
  Number(fechaBase.slice(0, 4)),
  Number(fechaBase.slice(5, 7)) - 1,
  1
);

let borradorGrupo = [];
let timerInterval = null;
let barraGlobalInterval = null;
function cargarSesionActiva() {
  try {
    const raw = localStorage.getItem(SESION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function guardarSesionActiva(sesion) {
  if (!sesion) {
    localStorage.removeItem(SESION_KEY);
  } else {
    localStorage.setItem(SESION_KEY, JSON.stringify(sesion));
  }
}

function calcular1RM(kg, reps) {
  const peso = Number(kg);
  const r = Number(reps);
  if (!Number.isFinite(peso) || peso <= 0 || !Number.isFinite(r) || r <= 0) {
    return 0;
  }
  if (r === 1) return peso;
  return peso * (1 + r / 30);
}

function texto1RM(kg, reps) {
  const val = calcular1RM(kg, reps);
  return val > 0 ? `1RM ${val.toFixed(1)}` : "1RM —";
}

function crearTarjetaInicial(ej) {
  const cantidad = Math.max(1, Number(ej.seriesDefecto || 2));
  const series = Array.from({ length: cantidad }, (_, i) => ({
    id: Date.now() + Math.random() + i,
    kg: "",
    reps: "",
    hecha: false,
    registroId: null
  }));
  return {
    datasetId: ej.datasetId || ej.id || "",
    nombre: ej.nombre,
    categoria: ej.categoria || "",
    equipo: ej.equipo || "",
    instruccionesEs: ej.instruccionesEs || "",
    imagen: ej.imagen || "",
    gif: ej.gif || "",
    series
  };
}

function sincronizarGrupoDesdeSesion(sesion) {
  if (!sesion || !Array.isArray(sesion.tarjetas)) return;
  const idx = datos.grupos.findIndex((g) => g.id === sesion.grupoId);
  if (idx === -1) return;

  datos.grupos[idx].ejercicios = sesion.tarjetas.map((t) => ({
    datasetId: t.datasetId || "",
    nombre: t.nombre,
    categoria: t.categoria || "",
    equipo: t.equipo || "",
    instruccionesEs: t.instruccionesEs || "",
    imagen: t.imagen || "",
    gif: t.gif || "",
    seriesDefecto: Math.max(1, t.series.length)
  }));
  guardarDatos();
}

function evaluarRecordSerie(datasetId, nombre, peso, reps) {
  if (!Number.isFinite(peso) || peso <= 0) return null;
  const previos = (datos.ejercicios || []).filter(
    (e) =>
      (datasetId && e.datasetId === datasetId) ||
      String(e.nombre || "").toLowerCase() === String(nombre || "").toLowerCase()
  );
  if (!previos.length) return null;

  const rmActual = calcular1RM(peso, reps);
  const maxRmPrevio = Math.max(0, ...previos.map((e) => calcular1RM(e.peso, e.reps)));
  const mismosReps = previos.filter((e) => Number(e.reps) === Number(reps));
  const maxPesoMismosReps = mismosReps.length
    ? Math.max(...mismosReps.map((e) => Number(e.peso || 0)))
    : null;

  if (maxPesoMismosReps !== null && peso > maxPesoMismosReps) {
    return `Nuevo récord en ${nombre}: ${peso} kg × ${reps} reps (anterior: ${maxPesoMismosReps} kg)`;
  }
  if (rmActual > maxRmPrevio && maxRmPrevio > 0) {
    return `Nuevo récord 1RM en ${nombre}: ${rmActual.toFixed(1)} kg (anterior: ${maxRmPrevio.toFixed(1)} kg)`;
  }
  return null;
}

async function notificarRecord(mensaje) {
  reproducirPitidoDescanso();
  mostrarAvisoDescansoPantalla(mensaje);

  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg && reg.showNotification) {
      await reg.showNotification("¡Nuevo récord!", {
        body: mensaje,
        icon: "./icons/icon-192.png",
        tag: "fittracker-record",
        renotify: true
      });
    }
  } catch (_) {}
}

function crearItem(titulo, subtitulo, onDelete, fotoSrc) {
  const li = document.createElement("li");
  li.className = "item";

  const izq = document.createElement("div");
  izq.className = "item-izq";

  if (fotoSrc) {
    const thumb = document.createElement("img");
    thumb.src = fotoSrc;
    thumb.alt = titulo;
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

function finalizarSesionActiva(porTope = false, redirigir = false) {
  const sesion = cargarSesionActiva();
  if (!sesion) return;
  const finMs = porTope
    ? sesion.inicioMs + MAX_SESION_MS
    : Math.min(Date.now(), sesion.inicioMs + MAX_SESION_MS);
  const duracionMs = Math.max(0, finMs - sesion.inicioMs);

  datos.sesiones.push({
    id: Date.now(),
    fecha: sesion.fecha,
    grupo: sesion.grupoNombre,
    inicioMs: sesion.inicioMs,
    finMs,
    duracionMs,
    topeAlcanzado: porTope || Date.now() - sesion.inicioMs >= MAX_SESION_MS
  });
  guardarSesionActiva(null);
  guardarDatos();
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  if (redirigir) {
    window.location.href = "./ejercicios.html";
    return;
  }
  render();
}

async function pedirPermisoNotificacion() {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    const res = await Notification.requestPermission();
    return res === "granted";
  } catch (_) {
    return false;
  }
}

function reproducirPitidoDescanso() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.12;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.28);
  } catch (_) {}
}

function mostrarAvisoDescansoPantalla(texto) {
  let aviso = document.getElementById("aviso-fin-descanso");
  if (!aviso) {
    aviso = document.createElement("div");
    aviso.id = "aviso-fin-descanso";
    aviso.style.cssText =
      "position:fixed;top:calc(12px + env(safe-area-inset-top));left:12px;right:12px;z-index:90;padding:0.9rem 1rem;border-radius:12px;background:#141417;border:2px solid #f1d279;color:#ffffff;font-weight:700;text-align:center;";
    document.body.append(aviso);
  }
  aviso.textContent = texto;
  aviso.hidden = false;
  clearTimeout(aviso._timer);
  aviso._timer = setTimeout(() => {
    aviso.hidden = true;
  }, 6000);
}

async function notificarFinDescanso(nombreEjercicio) {
  const texto = nombreEjercicio
    ? `Descanso terminado: sigue ${nombreEjercicio}`
    : "Descanso terminado: listo para la siguiente serie";

  reproducirPitidoDescanso();
  mostrarAvisoDescansoPantalla(texto);

  if (!("Notification" in window) || Notification.permission !== "granted") return;

  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg && reg.showNotification) {
      await reg.showNotification("Descanso terminado", {
        body: texto,
        icon: "./icons/icon-192.png",
        tag: "fittracker-descanso",
        renotify: true
      });
    }
  } catch (_) {}
}

function leerRecordatoriosEnviados() {
  try {
    const raw = localStorage.getItem(RECORDATORIOS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

function guardarRecordatoriosEnviados(mapa) {
  try {
    localStorage.setItem(RECORDATORIOS_KEY, JSON.stringify(mapa));
  } catch (_) {}
}

async function dispararNotificacionProgramada(item) {
  mostrarAvisoDescansoPantalla(`${item.titulo}: ${item.cuerpo}`);
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg && reg.showNotification) {
      await reg.showNotification(item.titulo, {
        body: item.cuerpo,
        icon: "./icons/icon-192.png",
        tag: `fittracker-${item.id}`,
        data: { url: item.url },
        renotify: true
      });
    }
  } catch (_) {}
}

function revisarRecordatoriosHorarios() {
  const ahora = new Date();
  const fecha = hoyLocal();
  const minutosAhora = ahora.getHours() * 60 + ahora.getMinutes();
  const enviados = leerRecordatoriosEnviados();
  let cambio = false;

  HORARIOS_RECORDATORIOS.forEach((item) => {
    const objetivoMin = item.hora * 60 + item.minuto;
    const clave = `${fecha}_${item.id}`;
    if (!enviados[clave] && minutosAhora >= objetivoMin && minutosAhora <= objetivoMin + 20) {
      enviados[clave] = true;
      cambio = true;
      dispararNotificacionProgramada(item);
    }
  });

  if (cambio) {
    guardarRecordatoriosEnviados(enviados);
  }
}

function obtenerPesoReferencia(fecha) {
  const ordenados = [...(datos.pesos || [])]
    .map((p) => ({ ...p, kg: Number(p.kg) }))
    .filter((p) => Number.isFinite(p.kg) && p.kg > 0)
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || b.id - a.id);

  const hastaFecha = ordenados.find((p) => String(p.fecha) <= String(fecha));
  if (hastaFecha) return hastaFecha.kg;
  if (ordenados.length) return ordenados[0].kg;
  const inicial = Number(datos.perfil?.pesoInicial || 0);
  return inicial > 0 ? inicial : null;
}

function calcularGastoDiarioLocal(fecha) {
  const p = datos.perfil;
  const peso = obtenerPesoReferencia(fecha);
  if (!p || !peso) return null;

  const edad = Number(p.edad);
  const altura = Number(p.altura);
  const factorBase = Number(p.actividadBase || 1.2);
  if (!edad || !altura) return null;

  const baseSexo = p.sexo === "mujer" ? -161 : 5;
  const tmb = 10 * peso + 6.25 * altura - 5 * edad + baseSexo;
  const baseDiaria = tmb * factorBase;

  const sesionesDia = (datos.sesiones || []).filter((s) => s.fecha === fecha);
  const minSesiones = sesionesDia.reduce((acc, s) => acc + Number(s.duracionMs || 0) / 60000, 0);
  const ejerciciosDia = (datos.ejercicios || []).filter((e) => e.fecha === fecha);
  const seriesDia = ejerciciosDia.reduce((acc, e) => acc + Number(e.series || 1), 0);
  const minEstimados = minSesiones > 0 ? minSesiones : seriesDia * 2.5;
  const gastoEntreno = minEstimados * peso * 0.085;

  const utilizadas = Math.round(baseDiaria + gastoEntreno);
  return {
    utilizadas,
    gastoEntreno: Math.round(gastoEntreno),
    pesoUsado: peso
  };
}

function estimarComidaLocalConFactor(texto) {
  const t = String(texto || "").toLowerCase();
  const reglas = [
    { re: /huevo/, kcal: 78, prot: 6.3 },
    { re: /tostad|pan /, kcal: 85, prot: 2.8 },
    { re: /queso crema|casancrem|mendicrim/, kcal: 60, prot: 1.5 },
    { re: /queso/, kcal: 105, prot: 7.0 },
    { re: /cafe|café/, kcal: 45, prot: 2.2 },
    { re: /leche|yogur/, kcal: 115, prot: 6.5 },
    { re: /banana/, kcal: 105, prot: 1.3 },
    { re: /manzana|pera|naranja|fruta/, kcal: 75, prot: 0.6 },
    { re: /avena/, kcal: 155, prot: 5.5 },
    { re: /pollo|pechuga/, kcal: 245, prot: 42.0 },
    { re: /carne|asado|bife|milanesa/, kcal: 320, prot: 34.0 },
    { re: /atun|atún|pescado|merluza|salmon|salmón/, kcal: 190, prot: 30.0 },
    { re: /arroz|fideo|pasta|ñoqui/, kcal: 270, prot: 7.5 },
    { re: /papa|batata|pure|puré/, kcal: 175, prot: 3.2 },
    { re: /ensalada|verdura|tomate|lechuga/, kcal: 65, prot: 2.0 },
    { re: /palta|aguacate/, kcal: 120, prot: 1.5 },
    { re: /empanada/, kcal: 260, prot: 10.0 },
    { re: /pizza/, kcal: 285, prot: 12.0 }
  ];

  let kcalBase = 0;
  let protBase = 0;
  let coincidencias = 0;

  reglas.forEach((r) => {
    if (r.re.test(t)) {
      kcalBase += r.kcal;
      protBase += r.prot;
      coincidencias += 1;
    }
  });

  if (!coincidencias) {
    kcalBase = 320;
    protBase = 14;
  }

  return {
    kcal: Math.round(kcalBase * FACTOR_PORCION_EXTRA),
    prot: Number((protBase * FACTOR_PORCION_EXTRA).toFixed(1)),
    nota: "Estimación local con porción estándar × 1.10 (sin conexión o sin sesión en Supabase)."
  };
}

function armarContextoIA(fecha, textoComida = "") {
  const ejerciciosDia = (datos.ejercicios || [])
    .filter((e) => e.fecha === fecha)
    .map((e) => ({
      nombre: e.nombre,
      series: Number(e.series || 1),
      reps: Number(e.reps || 0),
      pesoKg: Number(e.peso || 0)
    }));

  const sesionesDia = (datos.sesiones || [])
    .filter((s) => s.fecha === fecha)
    .map((s) => ({
      grupo: s.grupo,
      minutos: Math.round(Number(s.duracionMs || 0) / 60000)
    }));

  return {
    fecha,
    perfil: datos.perfil || null,
    pesoKg: obtenerPesoReferencia(fecha),
    ejerciciosDia,
    sesionesDia,
    textoComida: String(textoComida || "").trim(),
    factorPorcion: FACTOR_PORCION_EXTRA
  };
}

async function consultarCaloriasIA(fecha, textoComida = "") {
  if (!navigator.onLine || typeof renovarTokenSiHaceFalta !== "function") {
    return null;
  }
  const sesion = await renovarTokenSiHaceFalta();
  if (!sesion?.access_token) return null;

  const res = await fetch(`${SUPABASE_URL}/functions/v1/calcular-calorias-ia`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${sesion.access_token}`
    },
    body: JSON.stringify(armarContextoIA(fecha, textoComida))
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function sincronizarBalanceDiario(fecha, utilizadasExplicita = null) {
  if (!datos.balanceCalorico || typeof datos.balanceCalorico !== "object") {
    datos.balanceCalorico = {};
  }
  const consumidas = Math.round(
    (datos.comidas || [])
      .filter((c) => c.fecha === fecha)
      .reduce((acc, c) => acc + Number(c.kcal || 0), 0)
  );
  const previo = datos.balanceCalorico[fecha]?.utilizadas;
  const local = calcularGastoDiarioLocal(fecha);
  const utilizadas =
    utilizadasExplicita !== null
      ? Math.round(utilizadasExplicita)
      : local
      ? local.utilizadas
      : Number(previo || 0);

  datos.balanceCalorico[fecha] = {
    fecha,
    consumidas,
    utilizadas
  };
}

function renderGraficoCalorias() {
  const canvas = document.getElementById("grafico-calorias");
  if (!canvas) return;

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

  const serie = Object.values(datos.balanceCalorico || {})
    .filter((d) => d && d.fecha && (Number(d.consumidas) > 0 || Number(d.utilizadas) > 0))
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))
    .slice(-14);

  if (!serie.length) {
    ctx.fillStyle = "#e4e4e7";
    ctx.font = "13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Cargá tu perfil y una comida para ver el gráfico", width / 2, height / 2);
    return;
  }

  const todos = serie.flatMap((d) => [Number(d.consumidas || 0), Number(d.utilizadas || 0)]);
  let minVal = Math.min(...todos);
  let maxVal = Math.max(...todos);
  const margen = Math.max(150, (maxVal - minVal) * 0.2);
  minVal = Math.max(0, minVal - margen);
  maxVal += margen;

  const pad = { top: 18, right: 16, bottom: 26, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const xPos = (i) =>
    serie.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (serie.length - 1)) * plotW;
  const yPos = (v) => pad.top + plotH - ((v - minVal) / (maxVal - minVal || 1)) * plotH;

  ctx.strokeStyle = "rgba(212, 175, 55, 0.25)";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#ffffff";
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  for (let i = 0; i <= 2; i++) {
    const val = minVal + ((maxVal - minVal) * i) / 2;
    const y = yPos(val);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.fillText(String(Math.round(val)), pad.left - 6, y);
  }

  const dibujarLinea = (clave, color) => {
    if (serie.length > 1) {
      ctx.beginPath();
      serie.forEach((d, i) => {
        const x = xPos(i);
        const y = yPos(Number(d[clave] || 0));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    serie.forEach((d, i) => {
      ctx.beginPath();
      ctx.arc(xPos(i), yPos(Number(d[clave] || 0)), 3.6, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    });
  };

  dibujarLinea("utilizadas", "#ffffff");
  dibujarLinea("consumidas", "#f1d279");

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

function abrirModalPerfil(obligatorio = false) {
  const modal = document.getElementById("modal-perfil-unico");
  const btnCerrar = document.getElementById("btn-cerrar-perfil");
  if (!modal) return;
  if (datos.perfil) {
    document.getElementById("perf-sexo").value = datos.perfil.sexo || "hombre";
    document.getElementById("perf-edad").value = datos.perfil.edad || "";
    document.getElementById("perf-altura").value = datos.perfil.altura || "";
    document.getElementById("perf-peso-inicial").value = datos.perfil.pesoInicial || "";
    document.getElementById("perf-actividad").value = String(datos.perfil.actividadBase || "1.2");
    document.getElementById("perf-objetivo").value = datos.perfil.objetivo || "mantener";
  }
  if (btnCerrar) btnCerrar.hidden = obligatorio;
  modal.hidden = false;
}

function renderModuloComidas(fecha) {
  if (document.body.dataset.page !== "comidas") return;
  sincronizarBalanceDiario(fecha);

  const resumenEl = document.getElementById("cal-balance-resumen");
  const reg = datos.balanceCalorico?.[fecha] || { consumidas: 0, utilizadas: 0 };
  if (resumenEl) {
    if (!datos.perfil) {
      resumenEl.textContent = "Completá tu perfil para calcular tus calorías diarias.";
    } else if (reg.utilizadas > 0) {
      const diff = reg.utilizadas - reg.consumidas;
      resumenEl.textContent =
        `Consumidas: ${reg.consumidas} kcal · Utilizadas: ${reg.utilizadas} kcal · ` +
        (diff >= 0 ? `Restan ${diff} kcal` : `Superávit de ${Math.abs(diff)} kcal`);
    } else {
      resumenEl.textContent = "Cargá tu peso actual en Perfil o Progreso para estimar las utilizadas.";
    }
  }

  renderGraficoCalorias();
}
function actualizarRelojesEntrenar() {
  const sesion = cargarSesionActiva();
  if (!sesion) return;

  const reloj = document.getElementById("ent-reloj");
  if (reloj) {
    const transcurrido = Date.now() - sesion.inicioMs;
    if (transcurrido >= MAX_SESION_MS) {
      reloj.textContent = "04:00:00";
      finalizarSesionActiva(true, false);
      return;
    }
    reloj.textContent = formatearDuracion(transcurrido);
  }

  const banner = document.getElementById("descanso-banner");
  const tiempoEl = document.getElementById("descanso-tiempo");
  if (banner && tiempoEl) {
    const restante = sesion.descansoFinMs ? sesion.descansoFinMs - Date.now() : 0;
    if (restante > 0) {
      banner.hidden = false;
      tiempoEl.textContent = formatearMinSeg(restante);
    } else {
      banner.hidden = true;
      if (sesion.descansoFinMs) {
        const ejActual = sesion.tarjetas?.[sesion.indice || 0]?.nombre || "";
        sesion.descansoFinMs = null;
        guardarSesionActiva(sesion);
        notificarFinDescanso(ejActual);
      }
    }
  }
}

function asegurarBarraSesionGlobal() {
  if (document.body.dataset.page === "entrenar") return null;
  let barra = document.getElementById("barra-sesion-global");
  if (!barra) {
    barra = document.createElement("a");
    barra.id = "barra-sesion-global";
    barra.href = "./entrenar.html";
    barra.className = "barra-sesion-global";
    barra.hidden = true;

    const texto = document.createElement("span");
    texto.id = "barra-sesion-texto";

    const reloj = document.createElement("span");
    reloj.id = "barra-sesion-reloj";
    reloj.className = "barra-sesion-reloj";

    barra.append(texto, reloj);
    document.body.prepend(barra);
  }
  return barra;
}

function actualizarBarraSesionGlobal() {
  if (document.body.dataset.page === "entrenar") return;
  const barra = asegurarBarraSesionGlobal();
  if (!barra) return;

  const sesion = cargarSesionActiva();
  const tabEj = document.querySelector(
    '.tabbar a[href="./ejercicios.html"], .tabbar a[href="./entrenar.html"]'
  );

  if (!sesion) {
    barra.hidden = true;
    document.body.classList.remove("con-sesion-barra");
    if (tabEj) tabEj.setAttribute("href", "./ejercicios.html");
    if (barraGlobalInterval) {
      clearInterval(barraGlobalInterval);
      barraGlobalInterval = null;
    }
    return;
  }

  const transcurrido = Date.now() - sesion.inicioMs;
  if (transcurrido >= MAX_SESION_MS) {
    finalizarSesionActiva(true, false);
    return;
  }

  const tarjetaActual = sesion.tarjetas?.[sesion.indice || 0];
  const nombreActivo = tarjetaActual?.nombre || sesion.grupoNombre;

  document.getElementById("barra-sesion-texto").textContent =
    `Entrenamiento activo: ${nombreActivo}`;
  document.getElementById("barra-sesion-reloj").textContent =
    formatearDuracion(transcurrido);

  barra.hidden = false;
  document.body.classList.add("con-sesion-barra");
  if (tabEj) tabEj.setAttribute("href", "./entrenar.html");

  if (!barraGlobalInterval) {
    barraGlobalInterval = setInterval(actualizarBarraSesionGlobal, 1000);
  }
}

const btnToggleAddEj = document.getElementById("btn-toggle-add-ej");
if (btnToggleAddEj) {
  btnToggleAddEj.addEventListener("click", () => {
    const form = document.getElementById("form-serie-suelta");
    if (!form) return;
    const abrir = form.hidden;
    form.hidden = !abrir;
    btnToggleAddEj.setAttribute("aria-expanded", String(abrir));
    btnToggleAddEj.textContent = abrir ? "Ocultar buscador de ejercicio" : "+ Agregar ejercicio";
  });
}

function renderPaginaEntrenar() {
  if (document.body.dataset.page !== "entrenar") return;

  const sesion = cargarSesionActiva();
  const card = document.getElementById("ent-tarjeta");
  const formSuelta = document.getElementById("form-serie-suelta");
  const btnToggle = document.getElementById("btn-toggle-add-ej");
  const nav = document.getElementById("ent-selector-tarjetas");
  const sinSesion = document.getElementById("ent-sin-sesion");
  const btnFin = document.getElementById("btn-finalizar-entrenar");

  if (!sesion || !Array.isArray(sesion.tarjetas) || !sesion.tarjetas.length) {
    if (card) card.hidden = true;
    if (formSuelta) formSuelta.hidden = true;
    if (btnToggle) btnToggle.hidden = true;
    if (nav) nav.replaceChildren();
    if (sinSesion) sinSesion.hidden = false;
    if (btnFin) btnFin.hidden = true;
    return;
  }

  if (sinSesion) sinSesion.hidden = true;
  if (btnFin) btnFin.hidden = false;
  if (btnToggle) btnToggle.hidden = false;
  if (card) card.hidden = false;

  document.getElementById("ent-grupo-titulo").textContent = sesion.grupoNombre;
  document.getElementById("ent-hora-inicio").textContent =
    `Inicio: ${formatearHora(sesion.inicioMs)}`;

  const indice = Math.max(0, Math.min(sesion.tarjetas.length - 1, sesion.indice || 0));
  sesion.indice = indice;

  nav.replaceChildren();
  sesion.tarjetas.forEach((t, i) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "tarjeta-pill";
    pill.textContent = String(i + 1);
    pill.setAttribute("aria-label", `Tarjeta ${i + 1}: ${t.nombre}`);
    if (i === indice) pill.classList.add("activa");
    if (t.series.length > 0 && t.series.every((s) => s.hecha)) {
      pill.classList.add("completa");
    }
    pill.addEventListener("click", () => {
      const actual = cargarSesionActiva();
      if (!actual) return;
      actual.indice = i;
      guardarSesionActiva(actual);
      renderPaginaEntrenar();
    });
    nav.append(pill);
  });

  const tarjeta = sesion.tarjetas[indice];
  const delCatalogo = catalogo.find(
    (c) => c.id === tarjeta.datasetId || c.nombre === tarjeta.nombre
  );
  document.getElementById("ent-ej-nombre").textContent = tarjeta.nombre;
  document.getElementById("ent-ej-num").textContent =
    `Tarjeta ${indice + 1} de ${sesion.tarjetas.length}`;

  mostrarMediaEjercicio(document.getElementById("ent-ej-media"), {
    gif: tarjeta.gif || delCatalogo?.gif || "",
    imagen: tarjeta.imagen || delCatalogo?.imagen || ""
  });
  configurarInstruccionesPlegables(
    "ent-btn-ampliar",
    "ent-ej-instrucciones",
    tarjeta.instruccionesEs || delCatalogo?.instruccionesEs || ""
  );

  const listaSeries = document.getElementById("ent-series-lista");
  listaSeries.replaceChildren();

  tarjeta.series.forEach((s, sIdx) => {
    const fila = document.createElement("div");
    fila.className = "serie-fila";
    if (s.hecha) fila.classList.add("hecha");

    const tag = document.createElement("span");
    tag.className = "serie-tag";
    tag.textContent = `S${sIdx + 1}`;

    const inputKg = document.createElement("input");
    inputKg.type = "number";
    inputKg.step = "0.5";
    inputKg.min = "0";
    inputKg.placeholder = "kg";
    inputKg.value = s.kg;

    const badge1RM = document.createElement("span");
    badge1RM.className = "serie-1rm";
    badge1RM.textContent = texto1RM(s.kg, s.reps);

    const inputReps = document.createElement("input");
    inputReps.type = "number";
    inputReps.min = "1";
    inputReps.placeholder = "Reps";
    inputReps.value = s.reps;

    inputKg.addEventListener("input", () => {
      const act = cargarSesionActiva();
      if (!act) return;
      act.tarjetas[indice].series[sIdx].kg = inputKg.value;
      badge1RM.textContent = texto1RM(inputKg.value, inputReps.value);
      guardarSesionActiva(act);
    });

    inputReps.addEventListener("input", () => {
      const act = cargarSesionActiva();
      if (!act) return;
      act.tarjetas[indice].series[sIdx].reps = inputReps.value;
      badge1RM.textContent = texto1RM(inputKg.value, inputReps.value);
      guardarSesionActiva(act);
    });

    const btnOk = document.createElement("button");
    btnOk.type = "button";
    btnOk.className = "btn-serie-ok";
    btnOk.textContent = s.hecha ? "Hecha" : "Listo";
    btnOk.addEventListener("click", () => {
      const act = cargarSesionActiva();
      if (!act) return;
      const filaAct = act.tarjetas[indice].series[sIdx];
      if (!filaAct.hecha) {
        const regId = Date.now();
        const kgNum = Number(filaAct.kg || 0);
        const repsNum = Number(filaAct.reps || 1);
        const mensajeRecord = evaluarRecordSerie(
          act.tarjetas[indice].datasetId || "",
          act.tarjetas[indice].nombre,
          kgNum,
          repsNum
        );
        filaAct.hecha = true;
        filaAct.registroId = regId;
        datos.ejercicios.push({
          id: regId,
          fecha: act.fecha,
          datasetId: act.tarjetas[indice].datasetId || "",
          nombre: act.tarjetas[indice].nombre,
          imagen: act.tarjetas[indice].imagen || "",
          gif: act.tarjetas[indice].gif || "",
          series: 1,
          numeroSerie: sIdx + 1,
          reps: repsNum,
          peso: kgNum
        });
        pedirPermisoNotificacion();
        act.descansoFinMs = Date.now() + DESCANSO_BASE_MS;
        guardarDatos();
        if (mensajeRecord) notificarRecord(mensajeRecord);
      } else {
        if (filaAct.registroId) {
          datos.ejercicios = datos.ejercicios.filter((x) => x.id !== filaAct.registroId);
          guardarDatos();
        }
        filaAct.hecha = false;
        filaAct.registroId = null;
      }
      guardarSesionActiva(act);
      renderPaginaEntrenar();
    });

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "btn-del";
    btnDel.textContent = "×";
    btnDel.setAttribute("aria-label", `Eliminar serie ${sIdx + 1}`);
    btnDel.addEventListener("click", () => {
      const act = cargarSesionActiva();
      if (!act) return;
      const quitada = act.tarjetas[indice].series.splice(sIdx, 1)[0];
      if (quitada?.registroId) {
        datos.ejercicios = datos.ejercicios.filter((x) => x.id !== quitada.registroId);
      }
      sincronizarGrupoDesdeSesion(act);
      guardarSesionActiva(act);
      renderPaginaEntrenar();
    });

    fila.append(tag, inputKg, inputReps, badge1RM, btnOk, btnDel);
    listaSeries.append(fila);
  });

  actualizarRelojesEntrenar();
  if (!timerInterval) {
    timerInterval = setInterval(actualizarRelojesEntrenar, 250);
  }
}

const btnAddSerieFila = document.getElementById("btn-add-serie-fila");
if (btnAddSerieFila) {
  btnAddSerieFila.addEventListener("click", () => {
    const sesion = cargarSesionActiva();
    if (!sesion) return;
    const tarjeta = sesion.tarjetas[sesion.indice || 0];
    const ultima = tarjeta.series[tarjeta.series.length - 1];
    tarjeta.series.push({
      id: Date.now(),
      kg: ultima ? ultima.kg : "",
      reps: ultima ? ultima.reps : "",
      hecha: false,
      registroId: null
    });
    sincronizarGrupoDesdeSesion(sesion);
    guardarSesionActiva(sesion);
    renderPaginaEntrenar();
  });
}

const btnQuitarEjPlan = document.getElementById("btn-quitar-ej-plan");
if (btnQuitarEjPlan) {
  btnQuitarEjPlan.addEventListener("click", () => {
    const sesion = cargarSesionActiva();
    if (!sesion || sesion.tarjetas.length <= 1) return;
    const idx = sesion.indice || 0;
    const quitada = sesion.tarjetas.splice(idx, 1)[0];
    if (quitada) {
      quitada.series.forEach((s) => {
        if (s.registroId) {
          datos.ejercicios = datos.ejercicios.filter((x) => x.id !== s.registroId);
        }
      });
    }
    sesion.indice = Math.max(0, Math.min(idx, sesion.tarjetas.length - 1));
    sincronizarGrupoDesdeSesion(sesion);
    guardarSesionActiva(sesion);
    renderPaginaEntrenar();
  });
}

const formSerieSuelta = document.getElementById("form-serie-suelta");
if (formSerieSuelta) {
  formSerieSuelta.addEventListener("submit", (e) => {
    e.preventDefault();
    const sesion = cargarSesionActiva();
    const ej = catalogo.find((item) => item.id === document.getElementById("ej-select").value);
    if (!sesion || !ej) return;

    const kgVal = document.getElementById("ej-peso").value;
    const repsVal = document.getElementById("ej-reps").value;
    const tieneCarga = kgVal !== "" && repsVal !== "";
    let mensajeRecord = null;
    const seriesIniciales = [];

    if (tieneCarga) {
      const kgNum = Number(kgVal);
      const repsNum = Number(repsVal);
      const regId = Date.now();
      mensajeRecord = evaluarRecordSerie(ej.id, ej.nombre, kgNum, repsNum);
      datos.ejercicios.push({
        id: regId,
        fecha: sesion.fecha,
        datasetId: ej.id,
        nombre: ej.nombre,
        imagen: ej.imagen,
        gif: ej.gif,
        series: 1,
        numeroSerie: 1,
        reps: repsNum,
        peso: kgNum
      });
      seriesIniciales.push({
        id: regId,
        kg: kgVal,
        reps: repsVal,
        hecha: true,
        registroId: regId
      });
      pedirPermisoNotificacion();
      sesion.descansoFinMs = Date.now() + DESCANSO_BASE_MS;
    } else {
      seriesIniciales.push(
        { id: Date.now(), kg: "", reps: "", hecha: false, registroId: null },
        { id: Date.now() + 1, kg: "", reps: "", hecha: false, registroId: null }
      );
    }

    sesion.tarjetas.push({
      datasetId: ej.id,
      nombre: ej.nombre,
      categoria: ej.categoria,
      equipo: ej.equipo,
      instruccionesEs: ej.instruccionesEs,
      imagen: ej.imagen,
      gif: ej.gif,
      series: seriesIniciales
    });
    sesion.indice = sesion.tarjetas.length - 1;

    document.getElementById("ej-peso").value = "";
    document.getElementById("ej-reps").value = "";
    formSerieSuelta.hidden = true;
    if (btnToggleAddEj) {
      btnToggleAddEj.setAttribute("aria-expanded", "false");
      btnToggleAddEj.textContent = "+ Agregar ejercicio";
    }

    sincronizarGrupoDesdeSesion(sesion);
    guardarSesionActiva(sesion);
    if (mensajeRecord) notificarRecord(mensajeRecord);
    renderPaginaEntrenar();
  });
}

const btnMas15 = document.getElementById("btn-descanso-mas15");
if (btnMas15) {
  btnMas15.addEventListener("click", () => {
    const sesion = cargarSesionActiva();
    if (!sesion) return;
    const base = Math.max(Date.now(), sesion.descansoFinMs || Date.now());
    sesion.descansoFinMs = base + DESCANSO_EXTRA_MS;
    guardarSesionActiva(sesion);
    actualizarRelojesEntrenar();
  });
}

const btnOmitirDescanso = document.getElementById("btn-descanso-omitir");
if (btnOmitirDescanso) {
  btnOmitirDescanso.addEventListener("click", () => {
    const sesion = cargarSesionActiva();
    if (!sesion) return;
    sesion.descansoFinMs = null;
    guardarSesionActiva(sesion);
    actualizarRelojesEntrenar();
  });
}

const btnFinalizarEntrenar = document.getElementById("btn-finalizar-entrenar");
if (btnFinalizarEntrenar) {
  btnFinalizarEntrenar.addEventListener("click", () => finalizarSesionActiva(false, true));
}

function renderBorradorGrupo() {
  const ul = document.getElementById("lista-borrador-grupo");
  if (!ul) return;
  ul.replaceChildren();
  borradorGrupo.forEach((ej, idx) => {
    const detalle = [ej.categoria, ej.equipo].filter(Boolean).join(" · ") || "Catálogo";
    ul.append(
      crearItem(
        ej.nombre,
        detalle,
        () => {
          borradorGrupo.splice(idx, 1);
          renderBorradorGrupo();
        },
        ej.imagen || ej.gif || null
      )
    );
  });
}

function renderGrupos() {
  const ul = document.getElementById("lista-grupos");
  if (!ul) return;
  ul.replaceChildren();
  if (!datos.grupos.length) {
    ul.append(crearItem("Sin grupos guardados", "Creá tu primer grupo abajo"));
    return;
  }

  datos.grupos.forEach((g) => {
    const li = document.createElement("li");
    li.className = "item";

    const info = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = g.nombre;
    const small = document.createElement("small");
    small.textContent = g.ejercicios.map((e) => e.nombre).join(" · ");
    info.append(strong, small);

    const acciones = document.createElement("div");
    acciones.className = "acciones-grupo";

    const btnUsar = document.createElement("button");
    btnUsar.type = "button";
    btnUsar.className = "btn-usar";
    btnUsar.textContent = "Usar grupo";
    btnUsar.addEventListener("click", () => {
      guardarSesionActiva({
        grupoId: g.id,
        grupoNombre: g.nombre,
        fecha: inputFecha ? inputFecha.value : hoyLocal(),
        inicioMs: Date.now(),
        indice: 0,
        descansoFinMs: null,
        tarjetas: g.ejercicios.map(crearTarjetaInicial)
      });
      window.location.href = "./entrenar.html";
    });

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "btn-del";
    btnDel.textContent = "Borrar";
    btnDel.addEventListener("click", () => {
      datos.grupos = datos.grupos.filter((x) => x.id !== g.id);
      guardarDatos();
      renderGrupos();
    });

    acciones.append(btnUsar, btnDel);
    li.append(info, acciones);
    ul.append(li);
  });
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
  const fechaSel = inputFecha ? inputFecha.value : hoy;

  for (let d = 1; d <= totalDias; d++) {
    const fechaISO = `${prefijoMes}-${String(d).padStart(2, "0")}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cal-dia";
    btn.textContent = String(d);

    if (diasEjercitados.has(fechaISO)) btn.classList.add("ejercitado");
    if (fechaISO === hoy) btn.classList.add("hoy");
    if (fechaISO === fechaSel) btn.classList.add("seleccionado");

    btn.addEventListener("click", () => {
      if (inputFecha) inputFecha.value = fechaISO;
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
  const fecha = inputFecha ? inputFecha.value : hoyLocal();
  const ejsDia = (datos.ejercicios || []).filter((e) => e.fecha === fecha);
  const comsDia = (datos.comidas || []).filter((c) => c.fecha === fecha);
  const sesDia = (datos.sesiones || []).filter((s) => s.fecha === fecha);

  const kcal = comsDia.reduce((acc, c) => acc + Number(c.kcal || 0), 0);
  const prot = comsDia.reduce((acc, c) => acc + Number(c.prot || 0), 0);
  const series = ejsDia.reduce((acc, e) => acc + Number(e.series || 1), 0);
  const volTotal = ejsDia.reduce((acc, e) => acc + Number(e.series || 1) * e.reps * e.peso, 0);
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

  const listaSes = document.getElementById("lista-sesiones");
  if (listaSes) {
    listaSes.replaceChildren();
    if (!sesDia.length) {
      listaSes.append(crearItem("Sin sesiones hoy", "Iniciá un grupo para cronometrar"));
    } else {
      sesDia.forEach((s) => {
        listaSes.append(
          crearItem(
            s.grupo,
            `${formatearHora(s.inicioMs)} → ${formatearHora(s.finMs)} · ${formatearDuracion(s.duracionMs)}`,
            () => {
              datos.sesiones = datos.sesiones.filter((x) => x.id !== s.id);
              guardarDatos();
              render();
            }
          )
        );
      });
    }
  }

  const listaEj = document.getElementById("lista-ejercicios");
  if (listaEj) {
    listaEj.replaceChildren();
    if (!ejsDia.length) {
      listaEj.append(crearItem("Sin series hoy", "Iniciá un grupo para cargar series"));
    } else {
      ejsDia.forEach((e) => {
        const cantSeries = Number(e.series || 1);
        const vol = cantSeries * e.reps * e.peso;
        const etiquetaSerie = e.numeroSerie ? `Serie ${e.numeroSerie}` : `${cantSeries} serie`;
        listaEj.append(
          crearItem(
            e.nombre,
            `${etiquetaSerie} · ${e.reps} reps · ${e.peso} kg (${vol} kg vol.)`,
            () => {
              datos.ejercicios = datos.ejercicios.filter((x) => x.id !== e.id);
              guardarDatos();
              render();
            },
            e.imagen || e.gif || null
          )
        );
      });
    }
  }

  const listaCom = document.getElementById("lista-comidas");
  if (listaCom) {
    listaCom.replaceChildren();
    if (!comsDia.length) {
      listaCom.append(crearItem("Sin comidas hoy", "Tocá «+ Cargar comida» para calcular"));
    } else {
      comsDia.forEach((c) => {
        listaCom.append(
          crearItem(`${c.momento}: ${c.nombre}`, `${c.kcal} kcal · ${c.prot} g proteína`, () => {
            datos.comidas = datos.comidas.filter((x) => x.id !== c.id);
            sincronizarBalanceDiario(fecha);
            guardarDatos();
            render();
          })
        );
      });
    }
  }

  renderGrupos();
  renderBorradorGrupo();
  renderPaginaEntrenar();
  actualizarBarraSesionGlobal();
  renderCalendario();
  renderGraficoPeso();
  renderModuloComidas(fecha);
}

if (inputFecha) {
  inputFecha.addEventListener("change", () => {
    sessionStorage.setItem(FECHA_KEY, inputFecha.value);
    mesVisible = new Date(
      Number(inputFecha.value.slice(0, 4)),
      Number(inputFecha.value.slice(5, 7)) - 1,
      1
    );
    render();
  });
}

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

const grpCat = document.getElementById("grp-categoria");
const grpEq = document.getElementById("grp-equipment");
function actualizarComboGrupo() {
  refrescarListaEjercicios("grp");
}
if (grpCat) grpCat.addEventListener("change", actualizarComboGrupo);
if (grpEq) grpEq.addEventListener("change", actualizarComboGrupo);

const ejCat = document.getElementById("ej-categoria");
const ejEq = document.getElementById("ej-equipment");
function actualizarComboEjercicio() {
  refrescarListaEjercicios("ej");
}
if (ejCat) ejCat.addEventListener("change", actualizarComboEjercicio);
if (ejEq) ejEq.addEventListener("change", actualizarComboEjercicio);

const grpSelect = document.getElementById("grp-ej-select");
if (grpSelect) {
  grpSelect.addEventListener("change", () => {
    const ej = catalogo.find((e) => e.id === grpSelect.value);
    mostrarMediaEjercicio(document.getElementById("grp-ej-preview"), ej);
    configurarInstruccionesPlegables(
      "grp-btn-ampliar",
      "grp-ej-instrucciones",
      ej?.instruccionesEs || ""
    );
  });
}

const ejSelect = document.getElementById("ej-select");
if (ejSelect) {
  ejSelect.addEventListener("change", () => {
    const ej = catalogo.find((e) => e.id === ejSelect.value);
    mostrarMediaEjercicio(document.getElementById("ej-preview"), ej);
    configurarInstruccionesPlegables(
      "ej-btn-ampliar",
      "ej-instrucciones",
      ej?.instruccionesEs || ""
    );
  });
}

const btnAddEjGrupo = document.getElementById("btn-add-ej-grupo");
if (btnAddEjGrupo) {
  btnAddEjGrupo.addEventListener("click", () => {
    const sel = document.getElementById("grp-ej-select");
    const ej = catalogo.find((e) => e.id === sel.value);
    if (!ej) return;
    borradorGrupo.push({
      datasetId: ej.id,
      nombre: ej.nombre,
      categoria: ej.categoria,
      equipo: ej.equipo,
      instruccionesEs: ej.instruccionesEs,
      imagen: ej.imagen,
      gif: ej.gif,
      seriesDefecto: 2
    });
    sel.value = "";
    mostrarMediaEjercicio(document.getElementById("grp-ej-preview"), null);
    configurarInstruccionesPlegables("grp-btn-ampliar", "grp-ej-instrucciones", "");
    renderBorradorGrupo();
  });
}

const formGrupo = document.getElementById("form-grupo");
if (formGrupo) {
  formGrupo.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombreGrupo = document.getElementById("grupo-nombre").value.trim();
    const sel = document.getElementById("grp-ej-select");
    const pendiente = catalogo.find((item) => item.id === sel.value);
    if (pendiente) {
      borradorGrupo.push({
        datasetId: pendiente.id,
        nombre: pendiente.nombre,
        categoria: pendiente.categoria,
        equipo: pendiente.equipo,
        instruccionesEs: pendiente.instruccionesEs,
        imagen: pendiente.imagen,
        gif: pendiente.gif,
        seriesDefecto: 2
      });
    }
    if (!nombreGrupo || !borradorGrupo.length) return;
    datos.grupos.push({
      id: Date.now(),
      nombre: nombreGrupo,
      ejercicios: [...borradorGrupo]
    });
    borradorGrupo = [];
    e.target.reset();
    actualizarComboGrupo();
    guardarDatos();
    render();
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
  sincronizarBalanceDiario(fecha);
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

const btnAbrirPerfil = document.getElementById("btn-abrir-perfil");
if (btnAbrirPerfil) {
  btnAbrirPerfil.addEventListener("click", () => abrirModalPerfil(false));
}

const btnCerrarPerfil = document.getElementById("btn-cerrar-perfil");
if (btnCerrarPerfil) {
  btnCerrarPerfil.addEventListener("click", () => {
    document.getElementById("modal-perfil-unico").hidden = true;
  });
}

const formPerfilUnico = document.getElementById("form-perfil-unico");
if (formPerfilUnico) {
  formPerfilUnico.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pesoIniRaw = document.getElementById("perf-peso-inicial").value;
    const pesoIni = pesoIniRaw !== "" ? Number(pesoIniRaw) : null;
    datos.perfil = {
      sexo: document.getElementById("perf-sexo").value,
      edad: Number(document.getElementById("perf-edad").value),
      altura: Number(document.getElementById("perf-altura").value),
      pesoInicial: pesoIni,
      actividadBase: Number(document.getElementById("perf-actividad").value),
      objetivo: document.getElementById("perf-objetivo").value
    };
    const fecha = inputFecha ? inputFecha.value : hoyLocal();
    if (pesoIni && !(datos.pesos || []).length) {
      datos.pesos.push({ id: Date.now(), fecha, kg: pesoIni, nota: "Peso inicial", foto: null });
    }
    document.getElementById("modal-perfil-unico").hidden = true;
    sincronizarBalanceDiario(fecha);
    guardarDatos();
    pedirPermisoNotificacion();
    render();
  });
}

const btnAbrirComida = document.getElementById("btn-abrir-comida");
if (btnAbrirComida) {
  btnAbrirComida.addEventListener("click", () => {
    if (!datos.perfil) {
      abrirModalPerfil(true);
      return;
    }
    document.getElementById("modal-alta-comida").hidden = false;
  });
}

const btnCancelarComida = document.getElementById("btn-cancelar-comida");
if (btnCancelarComida) {
  btnCancelarComida.addEventListener("click", () => {
    document.getElementById("modal-alta-comida").hidden = true;
  });
}

const btnCerrarRespComida = document.getElementById("btn-cerrar-resp-comida");
if (btnCerrarRespComida) {
  btnCerrarRespComida.addEventListener("click", () => {
    document.getElementById("modal-respuesta-comida").hidden = true;
  });
}

const formComidaPopup = document.getElementById("form-comida-popup");
if (formComidaPopup) {
  formComidaPopup.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("btn-submit-comida");
    const momento = document.getElementById("com-momento").value;
    const texto = document.getElementById("com-texto").value.trim();
    const fecha = inputFecha ? inputFecha.value : hoyLocal();
    if (!texto) return;

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Calculando...";
    }

    let kcal = 0;
    let prot = 0;
    let nota = "";
    let utilizadasIA = null;

    try {
      const ia = await consultarCaloriasIA(fecha, texto);
      if (ia && Number.isFinite(Number(ia.comidaKcal))) {
        kcal = Math.round(Number(ia.comidaKcal));
        prot = Number(Number(ia.comidaProt || 0).toFixed(1));
        nota = String(ia.nota || "Calculado con IA aplicando porción estándar × 1.10.");
        if (Number.isFinite(Number(ia.caloriasUtilizadasDia))) {
          utilizadasIA = Number(ia.caloriasUtilizadasDia);
        }
      } else {
        const loc = estimarComidaLocalConFactor(texto);
        kcal = loc.kcal;
        prot = loc.prot;
        nota = loc.nota;
      }
    } catch (_) {
      const loc = estimarComidaLocalConFactor(texto);
      kcal = loc.kcal;
      prot = loc.prot;
      nota = loc.nota;
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Calcular y guardar";
      }
    }

    datos.comidas.push({
      id: Date.now(),
      fecha,
      momento,
      nombre: texto,
      kcal,
      prot
    });
    sincronizarBalanceDiario(fecha, utilizadasIA);
    guardarDatos();

    e.target.reset();
    document.getElementById("modal-alta-comida").hidden = true;
    document.getElementById("resp-comida-nombre").textContent = `${momento}: ${texto}`;
    document.getElementById("resp-comida-macros").textContent =
      `${kcal} kcal · ${prot.toFixed(1)} g de proteína`;
    document.getElementById("resp-comida-nota").textContent = nota;
    document.getElementById("modal-respuesta-comida").hidden = false;

    pedirPermisoNotificacion();
    render();
  });
}

const btnRecalcularBalance = document.getElementById("btn-recalcular-balance");
if (btnRecalcularBalance) {
  btnRecalcularBalance.addEventListener("click", async () => {
    const fecha = inputFecha ? inputFecha.value : hoyLocal();
    if (!datos.perfil) {
      abrirModalPerfil(true);
      return;
    }
    try {
      const ia = await consultarCaloriasIA(fecha, "");
      sincronizarBalanceDiario(
        fecha,
        ia && Number.isFinite(Number(ia.caloriasUtilizadasDia))
          ? Number(ia.caloriasUtilizadasDia)
          : null
      );
    } catch (_) {
      sincronizarBalanceDiario(fecha, null);
    }
    guardarDatos();
    render();
  });
}

asegurarPlanesPorDefecto();
window.addEventListener("resize", () => {
  renderGraficoPeso();
  renderGraficoCalorias();
});
render();
cargarCatalogo();

if (document.body.dataset.page === "comidas" && !datos.perfil) {
  abrirModalPerfil(true);
}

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

revisarRecordatoriosHorarios();
setInterval(revisarRecordatoriosHorarios, 30 * 1000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    revisarRecordatoriosHorarios();
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.error("Error al registrar el service worker:", err);
    });
  });
}
