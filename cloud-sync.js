const SUPABASE_URL = "https://rtfdfdpitkkuwejzaowr.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_SVi_T8aSQ9nRz8Rj0Hbfuw_ddZTefGl";

const SYNC_SESSION_KEY = "fittracker_sb_session_v1";
const SYNC_META_KEY = "fittracker_sb_meta_v1";
const IDB_NAME = "fittracker_db";
const IDB_STORE = "estado";

let syncTimer = null;
let sincronizando = false;

function configSupabaseLista() {
  return (
    SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("PEGAR_") &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes("PEGAR_")
  );
}

function abrirDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGuardarDatos(valor) {
  try {
    const db = await abrirDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(valor, "datos");
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch (_) {}
}

async function idbLeerDatos() {
  try {
    const db = await abrirDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get("datos");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (_) {
    return null;
  }
}

function leerSesionCloud() {
  try {
    const raw = localStorage.getItem(SYNC_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function guardarSesionCloud(sesion) {
  if (!sesion) {
    localStorage.removeItem(SYNC_SESSION_KEY);
    return;
  }
  localStorage.setItem(SYNC_SESSION_KEY, JSON.stringify(sesion));
}

function leerMetaSync() {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    return raw ? JSON.parse(raw) : { actualizadoEn: 0 };
  } catch (_) {
    return { actualizadoEn: 0 };
  }
}

function guardarMetaSync(ms) {
  localStorage.setItem(SYNC_META_KEY, JSON.stringify({ actualizadoEn: ms }));
}

function actualizarTextoEstadoCloud(msg) {
  const el = document.getElementById("cloud-status");
  if (el) el.textContent = msg;
}

function normalizarContenidoDatos(parsed) {
  return {
    pesos: Array.isArray(parsed?.pesos) ? parsed.pesos : [],
    ejercicios: Array.isArray(parsed?.ejercicios) ? parsed.ejercicios : [],
    comidas: Array.isArray(parsed?.comidas) ? parsed.comidas : [],
    grupos: Array.isArray(parsed?.grupos) ? parsed.grupos : [],
    sesiones: Array.isArray(parsed?.sesiones) ? parsed.sesiones : [],
    perfil: parsed?.perfil && typeof parsed.perfil === "object" ? parsed.perfil : null,
    balanceCalorico:
      parsed?.balanceCalorico && typeof parsed.balanceCalorico === "object"
        ? parsed.balanceCalorico
        : {}
  };
}

async function renovarTokenSiHaceFalta() {
  const sesion = leerSesionCloud();
  if (!sesion || !sesion.refresh_token) return null;
  const venceMs = Number(sesion.expires_at || 0) * 1000;
  if (venceMs > Date.now() + 60 * 1000) return sesion;

  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY
    },
    body: JSON.stringify({ refresh_token: sesion.refresh_token })
  });
  if (!res.ok) {
    guardarSesionCloud(null);
    return null;
  }
  const nueva = await res.json();
  guardarSesionCloud(nueva);
  return nueva;
}

async function iniciarSesionSupabase(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY
    },
    body: JSON.stringify({ email, password })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error_description || err.msg || `HTTP ${res.status}`);
  }
  const sesion = await res.json();
  guardarSesionCloud(sesion);
  return sesion;
}

async function subirRespaldoNube() {
  if (!configSupabaseLista() || !navigator.onLine || sincronizando) return;
  const sesion = await renovarTokenSiHaceFalta();
  if (!sesion || !sesion.user?.id) return;

  sincronizando = true;
  try {
    const ahoraIso = new Date().toISOString();
    const res = await fetch(`${SUPABASE_URL}/rest/v1/respaldos?on_conflict=usuario_id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${sesion.access_token}`,
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify({
        usuario_id: sesion.user.id,
        contenido: datos,
        actualizado_en: ahoraIso
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ms = Date.parse(ahoraIso);
    guardarMetaSync(ms);
    actualizarTextoEstadoCloud(`Sincronizado (${new Date(ms).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })})`);
  } catch (err) {
    actualizarTextoEstadoCloud(`Pendiente de subir (${err.message})`);
  } finally {
    sincronizando = false;
  }
}

async function sincronizarAlAbrir() {
  if (!configSupabaseLista()) {
    actualizarTextoEstadoCloud("Falta pegar SUPABASE_URL y SUPABASE_ANON_KEY en cloud-sync.js");
    return;
  }

  const localIdb = await idbLeerDatos();
  const metaLocal = leerMetaSync();
  if (localIdb) {
    datos = normalizarContenidoDatos(localIdb);
    if (typeof render === "function") render();
  }

  if (!navigator.onLine) {
    actualizarTextoEstadoCloud("Sin conexión · guardado en IndexedDB");
    return;
  }

  const sesion = await renovarTokenSiHaceFalta();
  if (!sesion || !sesion.user?.id) {
    actualizarTextoEstadoCloud("Iniciá sesión para sincronizar iPhone y PC");
    return;
  }

  try {
    const url = `${SUPABASE_URL}/rest/v1/respaldos?usuario_id=eq.${encodeURIComponent(sesion.user.id)}&select=contenido,actualizado_en`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${sesion.access_token}`
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const filas = await res.json();

    if (!filas.length) {
      await subirRespaldoNube();
      return;
    }

    const remoto = filas[0];
    const remotoMs = Date.parse(remoto.actualizado_en || 0) || 0;

    if (remotoMs > (metaLocal.actualizadoEn || 0)) {
      datos = normalizarContenidoDatos(remoto.contenido);
      await idbGuardarDatos(datos);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(datos));
      } catch (_) {}
      guardarMetaSync(remotoMs);
      if (typeof render === "function") render();
      actualizarTextoEstadoCloud(`Actualizado desde la nube (${new Date(remotoMs).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })})`);
    } else if ((metaLocal.actualizadoEn || 0) > remotoMs) {
      await subirRespaldoNube();
    } else {
      actualizarTextoEstadoCloud("Al día con Supabase");
    }
  } catch (err) {
    actualizarTextoEstadoCloud(`Error de red (${err.message})`);
  }
}

window.notificarCambioDatosCloud = function () {
  const ahora = Date.now();
  guardarMetaSync(ahora);
  idbGuardarDatos(datos);
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    subirRespaldoNube();
  }, 1200);
};

function montarTarjetaCloud() {
  if (document.body.dataset.page !== "home") return;
  const cont = document.querySelector("main.container");
  if (!cont || document.getElementById("card-cloud-sync")) return;

  const card = document.createElement("section");
  card.id = "card-cloud-sync";
  card.className = "card form-grid";

  const h2 = document.createElement("h2");
  h2.textContent = "Nube (Supabase)";

  const status = document.createElement("p");
  status.id = "cloud-status";
  status.className = "muted";
  status.textContent = "Comprobando conexión...";

  const form = document.createElement("form");
  form.id = "form-cloud-login";
  form.className = "form-grid";

  const email = document.createElement("input");
  email.id = "cloud-email";
  email.type = "email";
  email.placeholder = "Tu correo";
  email.required = true;

  const pass = document.createElement("input");
  pass.id = "cloud-pass";
  pass.type = "password";
  pass.placeholder = "Tu contraseña";
  pass.required = true;

  const btnLogin = document.createElement("button");
  btnLogin.type = "submit";
  btnLogin.textContent = "Conectar cuenta";

  form.append(email, pass, btnLogin);

  const acciones = document.createElement("div");
  acciones.id = "cloud-acciones";
  acciones.className = "row-2";

  const btnSync = document.createElement("button");
  btnSync.type = "button";
  btnSync.className = "btn-gold";
  btnSync.textContent = "Sincronizar ahora";
  btnSync.addEventListener("click", () => sincronizarAlAbrir());

  const btnSalir = document.createElement("button");
  btnSalir.type = "button";
  btnSalir.className = "btn-ghost";
  btnSalir.textContent = "Cerrar sesión";
  btnSalir.addEventListener("click", () => {
    guardarSesionCloud(null);
    pintarEstadoFormularioCloud();
    actualizarTextoEstadoCloud("Sesión cerrada en este dispositivo");
  });

  acciones.append(btnSync, btnSalir);
  card.append(h2, status, form, acciones);
  cont.append(card);

  function pintarEstadoFormularioCloud() {
    const activa = Boolean(leerSesionCloud());
    form.hidden = activa;
    acciones.hidden = !activa;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      actualizarTextoEstadoCloud("Conectando...");
      await iniciarSesionSupabase(email.value.trim(), pass.value);
      form.reset();
      pintarEstadoFormularioCloud();
      await sincronizarAlAbrir();
    } catch (err) {
      actualizarTextoEstadoCloud(`Error: ${err.message}`);
    }
  });

  pintarEstadoFormularioCloud();
}

if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}

window.addEventListener("online", () => {
  sincronizarAlAbrir();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    sincronizarAlAbrir();
  }
});

montarTarjetaCloud();
sincronizarAlAbrir();
