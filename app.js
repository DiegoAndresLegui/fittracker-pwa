const STORAGE_KEY = "fittracker_data_v1";

function cargarDatos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return { pesos: [], ejercicios: [], comidas: [] };
}

let datos = cargarDatos();

function guardarDatos() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(datos));
}

function hoyLocal() {
  const ahora = new Date();
  const offset = ahora.getTimezoneOffset() * 60000;
  return new Date(ahora.getTime() - offset).toISOString().slice(0, 10);
}

const inputFecha = document.getElementById("fecha-activa");
inputFecha.value = hoyLocal();

const estado = document.getElementById("estado");
function actualizarEstado() {
  estado.textContent = navigator.onLine ? "En línea" : "Sin conexión (guardado local)";
}
window.addEventListener("online", actualizarEstado);
window.addEventListener("offline", actualizarEstado);
actualizarEstado();

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

function crearItem(titulo, subtitulo, onDelete) {
  const li = document.createElement("li");
  li.className = "item";
  const info = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = titulo;
  const small = document.createElement("small");
  small.textContent = subtitulo;
  info.append(strong, small);

  const del = document.createElement("button");
  del.type = "button";
  del.className = "btn-del";
  del.textContent = "Borrar";
  del.addEventListener("click", onDelete);

  li.append(info, del);
  return li;
}

function render() {
  const fecha = inputFecha.value;
  const ejsDia = datos.ejercicios.filter((e) => e.fecha === fecha);
  const comsDia = datos.comidas.filter((c) => c.fecha === fecha);

  const kcal = comsDia.reduce((acc, c) => acc + c.kcal, 0);
  const prot = comsDia.reduce((acc, c) => acc + c.prot, 0);
  const series = ejsDia.reduce((acc, e) => acc + e.series, 0);
  const pesosOrdenados = [...datos.pesos].sort((a, b) => b.fecha.localeCompare(a.fecha));

  document.getElementById("res-kcal").textContent = `${Math.round(kcal)} kcal`;
  document.getElementById("res-prot").textContent = `${prot.toFixed(1)} g`;
  document.getElementById("res-series").textContent = String(series);
  document.getElementById("res-peso").textContent = pesosOrdenados.length
    ? `${pesosOrdenados[0].kg} kg`
    : "—";

  const listaPeso = document.getElementById("lista-peso");
  listaPeso.replaceChildren();
  if (!pesosOrdenados.length) {
    listaPeso.append(crearItem("Sin registros", "Carga tu primer peso arriba", () => {}));
    listaPeso.querySelector(".btn-del").remove();
  } else {
    pesosOrdenados.forEach((p) => {
      listaPeso.append(
        crearItem(`${p.kg} kg`, `${p.fecha}${p.nota ? " · " + p.nota : ""}`, () => {
          datos.pesos = datos.pesos.filter((x) => x.id !== p.id);
          guardarDatos();
          render();
        })
      );
    });
  }

  const listaEj = document.getElementById("lista-ejercicios");
  listaEj.replaceChildren();
  if (!ejsDia.length) {
    listaEj.append(crearItem("Sin ejercicios hoy", "Agrega series, reps y carga", () => {}));
    listaEj.querySelector(".btn-del").remove();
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

  const listaCom = document.getElementById("lista-comidas");
  listaCom.replaceChildren();
  if (!comsDia.length) {
    listaCom.append(crearItem("Sin comidas hoy", "Registra calorías y proteína", () => {}));
    listaCom.querySelector(".btn-del").remove();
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
  renderCalendario();}

inputFecha.addEventListener("change", render);

document.getElementById("form-peso").addEventListener("submit", (e) => {
  e.preventDefault();
  datos.pesos.push({
    id: Date.now(),
    fecha: inputFecha.value,
    kg: Number(document.getElementById("peso-kg").value),
    nota: document.getElementById("peso-nota").value.trim()
  });
  e.target.reset();
  guardarDatos();
  render();
});

document.getElementById("form-ejercicio").addEventListener("submit", (e) => {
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

document.getElementById("form-comida").addEventListener("submit", (e) => {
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
let mesVisible = new Date(
  Number(inputFecha.value.slice(0, 4)),
  Number(inputFecha.value.slice(5, 7)) - 1,
  1
);

function renderCalendario() {
  const anio = mesVisible.getFullYear();
  const mes = mesVisible.getMonth();
  const prefijoMes = `${anio}-${String(mes + 1).padStart(2, "0")}`;

  const nombreMes = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric"
  }).format(mesVisible);
  document.getElementById("cal-titulo").textContent = nombreMes;

  const diasEjercitados = new Set(
    datos.ejercicios
      .filter((e) => e.fecha.startsWith(prefijoMes))
      .map((e) => e.fecha)
  );

  const grid = document.getElementById("cal-grid");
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
      render();
    });

    grid.append(btn);
  }

  const total = diasEjercitados.size;
  document.getElementById("cal-resumen").textContent =
    total === 1
      ? "1 día ejercitado este mes"
      : `${total} días ejercitados este mes`;
}

document.getElementById("cal-prev").addEventListener("click", () => {
  mesVisible = new Date(mesVisible.getFullYear(), mesVisible.getMonth() - 1, 1);
  renderCalendario();
});

document.getElementById("cal-next").addEventListener("click", () => {
  mesVisible = new Date(mesVisible.getFullYear(), mesVisible.getMonth() + 1, 1);
  renderCalendario();
});

inputFecha.addEventListener("change", () => {
  mesVisible = new Date(
    Number(inputFecha.value.slice(0, 4)),
    Number(inputFecha.value.slice(5, 7)) - 1,
    1
  );
  renderCalendario();
});
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.error("Error al registrar el service worker:", err);
    });
  });
}
