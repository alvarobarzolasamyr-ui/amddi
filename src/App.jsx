import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

const ESTADOS = ["Nuevo", "Contactado", "Cotizado", "Cerrado"];

const SERVICIOS = [
  "Tesis de Pregrado",
  "Tesis de Maestría",
  "Tesis de Doctorado / MBA",
  "Proyecto Empresarial",
  "Asesoría y Estadística",
];

// Cierre automatico tras 15 minutos de inactividad
const TIEMPO_INACTIVIDAD_MS = 15 * 60 * 1000;

function LogoAmddi({ claro = false }) {
  return (
    <div className="brand-logo">
      <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <polygon
          points="20,2 36,11 36,29 20,38 4,29 4,11"
          stroke="#00d08a"
          strokeWidth="2.8"
          fill={claro ? "rgba(0, 208, 138, 0.14)" : "#ecfdf5"}
        />
        <path
          d="M11 26V15L20 22L29 15V26"
          stroke={claro ? "#ffffff" : "#334155"}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="brand-text">
        <span className={`brand-title ${claro ? "text-white" : ""}`}>AMDDI</span>
        <span className={`brand-subtitle ${claro ? "text-slate-300" : ""}`}>
          Tesis &amp; Proyectos Empresariales
        </span>
      </div>
    </div>
  );
}

function enlaceWhatsApp(cliente) {
  if (!cliente?.telefono) return null;
  const limpio = String(cliente.telefono).replace(/\D/g, "");
  if (!limpio) return null;
  const conCodigo = limpio.length === 9 ? `51${limpio}` : limpio;
  const texto = encodeURIComponent(
    `Hola ${cliente.nombre || ""}, te saludamos del equipo de AMDDI S.A.C. respecto a tu consulta sobre ${cliente.servicio || "asesoría académica"}.`
  );
  return `https://wa.me/${conCodigo}?text=${texto}`;
}

function formatearFechaHora(fechaIso) {
  if (!fechaIso) return "Sin registro";
  return new Date(fechaIso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function App() {
  const [seccionCrm, setSeccionCrm] = useState("dashboard"); // "dashboard" | "kanban" | "directorio" | "seguridad"
  const [session, setSession] = useState(null);
  const [verificandoSesion, setVerificandoSesion] = useState(true);

  // Perfil y control de roles
  const [perfil, setPerfil] = useState(null);
  const [cargandoPerfil, setCargandoPerfil] = useState(false);
  const [usuariosSistema, setUsuariosSistema] = useState([]);
  const [avisoSesionExpirada, setAvisoSesionExpirada] = useState("");
  const timerInactividadRef = useRef(null);

  const esAdmin = perfil?.rol === "admin";

  // Login
  const [emailLogin, setEmailLogin] = useState("");
  const [passwordLogin, setPasswordLogin] = useState("");
  const [cargandoLogin, setCargandoLogin] = useState(false);
  const [errorLogin, setErrorLogin] = useState("");

  // Datos del CRM
  const [clientes, setClientes] = useState([]);
  const [cargandoCrm, setCargandoCrm] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [filtroServicio, setFiltroServicio] = useState("Todos");
  const [busqueda, setBusqueda] = useState("");

  // Ficha lateral (Drawer)
  const [clienteActivo, setClienteActivo] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [avisoDrawer, setAvisoDrawer] = useState("");

  // Modal nuevo prospecto
  const [mostrarNuevoModal, setMostrarNuevoModal] = useState(false);
  const [errorModal, setErrorModal] = useState("");
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: "",
    empresa: "",
    email: "",
    telefono: "",
    servicio: SERVICIOS[0],
    asesor_id: "",
    notas: "",
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setVerificandoSesion(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setVerificandoSesion(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) {
      cargarPerfilYDatos(session.user);
    } else {
      setPerfil(null);
      setUsuariosSistema([]);
      setClientes([]);
      setClienteActivo(null);
      setSeccionCrm("dashboard");
    }
  }, [session]);

  // Cierre de sesion automatico por inactividad
  useEffect(() => {
    if (!session) return;

    const reiniciarTemporizador = () => {
      if (timerInactividadRef.current) {
        clearTimeout(timerInactividadRef.current);
      }
      timerInactividadRef.current = setTimeout(async () => {
        await supabase.auth.signOut();
        setAvisoSesionExpirada(
          "Tu sesión se cerró automáticamente tras 15 minutos de inactividad por seguridad."
        );
      }, TIEMPO_INACTIVIDAD_MS);
    };

    const eventos = ["mousemove", "keydown", "click", "scroll"];
    eventos.forEach((ev) => window.addEventListener(ev, reiniciarTemporizador));
    reiniciarTemporizador();

    return () => {
      if (timerInactividadRef.current) clearTimeout(timerInactividadRef.current);
      eventos.forEach((ev) => window.removeEventListener(ev, reiniciarTemporizador));
    };
  }, [session]);

  async function cargarPerfilYDatos(user) {
    setCargandoPerfil(true);
    const { data: miPerfil } = await supabase
      .from("perfiles")
      .select("*")
      .eq("id", user.id)
      .single();

    const perfilActual = miPerfil || {
      id: user.id,
      email: user.email,
      nombre: user.email?.split("@")[0] || "Usuario",
      rol: "asesor",
    };
    setPerfil(perfilActual);

    if (perfilActual.rol === "admin") {
      const { data: listaPerfiles } = await supabase
        .from("perfiles")
        .select("*")
        .order("rol", { ascending: true })
        .order("email", { ascending: true });
      if (listaPerfiles) setUsuariosSistema(listaPerfiles);
    } else {
      setUsuariosSistema([perfilActual]);
      if (seccionCrm === "seguridad") {
        setSeccionCrm("dashboard");
      }
    }

    await cargarClientes();
    setCargandoPerfil(false);
  }

  async function cargarClientes() {
    setCargandoCrm(true);
    const { data, error } = await supabase
      .from("clientes")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setClientes(data);
    }
    setCargandoCrm(false);
  }

  async function iniciarSesion(e) {
    e.preventDefault();
    setErrorLogin("");
    setAvisoSesionExpirada("");
    setCargandoLogin(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: emailLogin.trim(),
        password: passwordLogin,
      });

      if (error) {
        if (error.message.includes("Invalid login credentials")) {
          setErrorLogin("Correo o contraseña incorrectos.");
        } else if (error.message.includes("Email not confirmed")) {
          setErrorLogin("El usuario no está confirmado en Supabase.");
        } else {
          setErrorLogin(`Error: ${error.message}`);
        }
      } else {
        setEmailLogin("");
        setPasswordLogin("");
      }
    } catch {
      setErrorLogin("Error de conexión con Supabase.");
    } finally {
      setCargandoLogin(false);
    }
  }

  async function cerrarSesion() {
    await supabase.auth.signOut();
    setClientes([]);
    setClienteActivo(null);
    setPerfil(null);
  }

  function nombreAsesor(asesorId) {
    if (!asesorId) return "Sin asignar";
    const encontrado = usuariosSistema.find((u) => u.id === asesorId);
    return encontrado ? encontrado.email : "Asesor asignado";
  }

  function abrirFicha(cliente) {
    setClienteActivo(cliente);
    setEditForm({
      nombre: cliente.nombre || "",
      empresa: cliente.empresa || "",
      email: cliente.email || "",
      telefono: cliente.telefono || "",
      servicio: cliente.servicio || SERVICIOS[0],
      estado: cliente.estado || "Nuevo",
      asesor_id: cliente.asesor_id || "",
      notas: cliente.notas || "",
    });
    setAvisoDrawer("");
  }

  async function guardarFicha(e) {
    e.preventDefault();
    if (!clienteActivo || !editForm || !session) return;
    setGuardandoEdicion(true);
    setAvisoDrawer("");

    const payload = {
      nombre: editForm.nombre.trim(),
      empresa: editForm.empresa.trim(),
      email: editForm.email.trim(),
      telefono: editForm.telefono.trim(),
      servicio: editForm.servicio,
      estado: editForm.estado,
      notas: editForm.notas.trim(),
      actualizado_por: session.user.email,
      updated_at: new Date().toISOString(),
    };

    if (esAdmin) {
      payload.asesor_id = editForm.asesor_id || null;
    }

    const { error } = await supabase
      .from("clientes")
      .update(payload)
      .eq("id", clienteActivo.id);

    if (!error) {
      const actualizado = { ...clienteActivo, ...payload };
      setClientes((prev) =>
        prev.map((c) => (c.id === clienteActivo.id ? actualizado : c))
      );
      setClienteActivo(actualizado);
      setAvisoDrawer("Cambios guardados y registrados en auditoría.");
    } else {
      setAvisoDrawer("No tienes permisos o ocurrió un error al guardar.");
    }
    setGuardandoEdicion(false);
  }

  async function agregarClienteManual(e) {
    e.preventDefault();
    if (!session) return;
    setErrorModal("");

    const asesorAsignado = esAdmin
      ? nuevoCliente.asesor_id || session.user.id
      : session.user.id;

    const { error } = await supabase.from("clientes").insert([
      {
        nombre: nuevoCliente.nombre.trim(),
        empresa: nuevoCliente.empresa.trim(),
        email: nuevoCliente.email.trim(),
        telefono: nuevoCliente.telefono.trim(),
        servicio: nuevoCliente.servicio,
        notas: nuevoCliente.notas.trim(),
        estado: "Nuevo",
        activo: true,
        asesor_id: asesorAsignado,
        creado_por: session.user.email,
        actualizado_por: session.user.email,
      },
    ]);

    if (error) {
      setErrorModal("No se pudo registrar el prospecto. Verifica políticas RLS en Supabase.");
      return;
    }

    setMostrarNuevoModal(false);
    setNuevoCliente({
      nombre: "",
      empresa: "",
      email: "",
      telefono: "",
      servicio: SERVICIOS[0],
      asesor_id: "",
      notas: "",
    });
    cargarClientes();
  }

  async function cambiarEstado(id, nuevoEstado) {
    if (!session) return;
    const payload = {
      estado: nuevoEstado,
      actualizado_por: session.user.email,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("clientes").update(payload).eq("id", id);

    if (!error) {
      setClientes((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...payload } : c))
      );
      if (clienteActivo?.id === id) {
        setClienteActivo((prev) => ({ ...prev, ...payload }));
        setEditForm((prev) => ({ ...prev, estado: nuevoEstado }));
      }
    }
  }

  async function archivarCliente(id) {
    if (!esAdmin || !session) return;
    if (
      !window.confirm(
        "Este prospecto pasará a la papelera de archivados (borrado lógico) y podrá restaurarse luego. ¿Continuar?"
      )
    ) {
      return;
    }

    const payload = {
      activo: false,
      actualizado_por: session.user.email,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("clientes").update(payload).eq("id", id);
    if (!error) {
      setClientes((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...payload } : c))
      );
      if (clienteActivo?.id === id) {
        setClienteActivo(null);
      }
    }
  }

  async function restaurarCliente(id) {
    if (!esAdmin || !session) return;
    const payload = {
      activo: true,
      actualizado_por: session.user.email,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("clientes").update(payload).eq("id", id);
    if (!error) {
      setClientes((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...payload } : c))
      );
    }
  }

  async function cambiarRolUsuario(userId, nuevoRol) {
    if (!esAdmin || userId === session?.user?.id) return;
    const { error } = await supabase
      .from("perfiles")
      .update({ rol: nuevoRol })
      .eq("id", userId);

    if (!error) {
      setUsuariosSistema((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, rol: nuevoRol } : u))
      );
    }
  }

  function exportarCSV() {
    if (!esAdmin) return;
    const encabezados = [
      "Fecha Registro",
      "Nombre",
      "Universidad / Empresa",
      "Correo",
      "Teléfono",
      "Servicio",
      "Estado",
      "Asesor Asignado",
      "Última Modificación Por",
      "Notas",
    ];
    const filas = clientesFiltrados.map((c) => [
      new Date(c.created_at).toLocaleDateString("es-PE"),
      c.nombre || "",
      c.empresa || "",
      c.email || "",
      c.telefono || "",
      c.servicio || "",
      c.estado || "Nuevo",
      nombreAsesor(c.asesor_id),
      c.actualizado_por || c.creado_por || "",
      c.notas || "",
    ]);

    const csv =
      "\uFEFF" +
      [encabezados, ...filas]
        .map((fila) =>
          fila.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")
        )
        .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `AMDDI_CRM_Prospectos_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // Separar activos de archivados
  const clientesActivos = clientes.filter((c) => c.activo !== false);
  const clientesArchivados = clientes.filter((c) => c.activo === false);

  const totalClientes = clientesActivos.length;
  const conteoEstado = (est) =>
    clientesActivos.filter((c) => (c.estado || "Nuevo") === est).length;
  const tasaCierre =
    totalClientes > 0
      ? Math.round((conteoEstado("Cerrado") / totalClientes) * 100)
      : 0;

  const clientesFiltrados = clientesActivos.filter((c) => {
    const estadoCliente = c.estado || "Nuevo";
    const okEstado = filtroEstado === "Todos" || estadoCliente === filtroEstado;
    const okServicio = filtroServicio === "Todos" || c.servicio === filtroServicio;
    const q = busqueda.toLowerCase();
    const okTexto =
      (c.nombre || "").toLowerCase().includes(q) ||
      (c.empresa || "").toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q) ||
      (c.telefono || "").toLowerCase().includes(q);
    return okEstado && okServicio && okTexto;
  });

  if (verificandoSesion || (session && cargandoPerfil && !perfil)) {
    return (
      <div className="app-shell">
        <main className="login-page">
          <div className="login-card">
            <div className="login-brand">
              <LogoAmddi />
            </div>
            <p className="login-sub">Verificando credenciales y permisos de acceso...</p>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // PANTALLA DE INICIO DE SESION CORPORATIVO
  // =========================================================================
  if (!session) {
    return (
      <div className="app-shell">
        <main className="login-page">
          <div className="login-card">
            <div className="login-brand">
              <LogoAmddi />
            </div>
            <h2>CRM Corporativo AMDDI S.A.C.</h2>
            <p className="login-sub">
              Sistema interno con acceso autenticado y control por roles.
            </p>

            {avisoSesionExpirada && (
              <div className="alert alert-err" style={{ marginBottom: "1rem" }}>
                {avisoSesionExpirada}
              </div>
            )}

            <form onSubmit={iniciarSesion} className="stack-form">
              <label>
                Correo corporativo
                <input
                  type="email"
                  placeholder="usuario@amddi.com"
                  required
                  value={emailLogin}
                  onChange={(e) => setEmailLogin(e.target.value)}
                />
              </label>
              <label>
                Contraseña
                <input
                  type="password"
                  placeholder="Ingresa tu contraseña"
                  required
                  value={passwordLogin}
                  onChange={(e) => setPasswordLogin(e.target.value)}
                />
              </label>
              <button type="submit" className="btn-emerald btn-full" disabled={cargandoLogin}>
                {cargandoLogin ? "Validando credenciales..." : "Ingresar al CRM"}
              </button>
            </form>

            {errorLogin && <div className="alert alert-err">{errorLogin}</div>}

            <p className="login-sub" style={{ marginTop: "1.25rem", marginBottom: 0 }}>
              Conexión cifrada HTTPS - Acceso exclusivo para personal autorizado.
            </p>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // PANEL CRM CORPORATIVO
  // =========================================================================
  return (
    <div className="crm-layout">
      <aside className="crm-sidebar">
        <div className="sidebar-header">
          <LogoAmddi claro />
          <span className="corp-tag">
            {esAdmin ? "Rol: Administrador" : "Rol: Asesor Comercial"}
          </span>
        </div>

        <nav className="sidebar-nav">
          <button
            className={`side-link ${seccionCrm === "dashboard" ? "active" : ""}`}
            onClick={() => setSeccionCrm("dashboard")}
          >
            Resumen Ejecutivo
          </button>
          <button
            className={`side-link ${seccionCrm === "kanban" ? "active" : ""}`}
            onClick={() => setSeccionCrm("kanban")}
          >
            Embudo Kanban
          </button>
          <button
            className={`side-link ${seccionCrm === "directorio" ? "active" : ""}`}
            onClick={() => setSeccionCrm("directorio")}
          >
            Directorio de Clientes
          </button>
          {esAdmin && (
            <button
              className={`side-link ${seccionCrm === "seguridad" ? "active" : ""}`}
              onClick={() => setSeccionCrm("seguridad")}
            >
              Seguridad y Auditoría
            </button>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="user-avatar">
              {session.user.email?.[0]?.toUpperCase() || "A"}
            </div>
            <div className="user-meta">
              <strong>{esAdmin ? "Administrador" : "Asesor"}</strong>
              <span>{session.user.email}</span>
            </div>
          </div>
          <button className="side-logout" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="crm-main">
        <header className="crm-topbar">
          <div>
            <h1>
              {seccionCrm === "dashboard" && "Resumen Ejecutivo"}
              {seccionCrm === "kanban" && "Embudo Comercial (Kanban)"}
              {seccionCrm === "directorio" && "Directorio de Prospectos"}
              {seccionCrm === "seguridad" && "Seguridad, Roles y Auditoría"}
            </h1>
            <p className="muted">
              {esAdmin
                ? "Vista global corporativa - Permisos de administración y exportación habilitados"
                : "Vista restringida por RLS - Solo visualizas tus prospectos asignados"}
            </p>
          </div>
          <div className="crm-topbar-actions">
            <button className="btn-outline" onClick={cargarClientes}>
              Actualizar
            </button>
            {esAdmin && (
              <button className="btn-gold" onClick={exportarCSV}>
                Exportar Excel
              </button>
            )}
            <button
              className="btn-emerald"
              onClick={() => {
                setErrorModal("");
                setNuevoCliente((prev) => ({
                  ...prev,
                  asesor_id: session.user.id,
                }));
                setMostrarNuevoModal(true);
              }}
            >
              Nuevo prospecto
            </button>
          </div>
        </header>

        <div className="crm-body">
          {/* SUB-VISTA A: RESUMEN EJECUTIVO */}
          {seccionCrm === "dashboard" && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card kpi-dark">
                  <span>{esAdmin ? "Total prospectos" : "Mis prospectos"}</span>
                  <strong>{totalClientes}</strong>
                  <small>Registros activos protegidos por RLS</small>
                </div>
                <div className="kpi-card kpi-emerald">
                  <span>Nuevos por atender</span>
                  <strong>{conteoEstado("Nuevo")}</strong>
                  <small>Pendientes de primer contacto</small>
                </div>
                <div className="kpi-card kpi-gold">
                  <span>En negociación / Cotizados</span>
                  <strong>{conteoEstado("Contactado") + conteoEstado("Cotizado")}</strong>
                  <small>Seguimiento comercial activo</small>
                </div>
                <div className="kpi-card kpi-teal">
                  <span>Tasa de cierre</span>
                  <strong>{tasaCierre}%</strong>
                  <small>{conteoEstado("Cerrado")} clientes cerrados</small>
                </div>
              </div>

              <div className="dashboard-grid">
                <section className="panel-card">
                  <div className="panel-card-head">
                    <h3>Avance del Embudo</h3>
                    <span className="chip-gold">Tiempo real</span>
                  </div>
                  <div className="bar-list">
                    {ESTADOS.map((est) => {
                      const cant = conteoEstado(est);
                      const pct = totalClientes ? Math.round((cant / totalClientes) * 100) : 0;
                      return (
                        <div key={est} className="bar-row">
                          <div className="bar-labels">
                            <strong>{est}</strong>
                            <span>
                              {cant} ({pct}%)
                            </span>
                          </div>
                          <div className="bar-track">
                            <div
                              className={`bar-fill fill-${est.toLowerCase()}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <h3>Demanda por Servicio</h3>
                    <span className="chip-emerald">AMDDI S.A.C.</span>
                  </div>
                  <div className="bar-list">
                    {SERVICIOS.map((srv) => {
                      const cant = clientesActivos.filter((c) => c.servicio === srv).length;
                      const pct = totalClientes ? Math.round((cant / totalClientes) * 100) : 0;
                      return (
                        <div key={srv} className="bar-row">
                          <div className="bar-labels">
                            <span>{srv}</span>
                            <strong>{cant}</strong>
                          </div>
                          <div className="bar-track">
                            <div
                              className="bar-fill fill-emerald"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              <section className="panel-card">
                <div className="panel-card-head">
                  <h3>Últimos prospectos registrados</h3>
                  <button
                    className="btn-text-emerald"
                    onClick={() => setSeccionCrm("directorio")}
                  >
                    Ver todos
                  </button>
                </div>
                {clientesActivos.length === 0 ? (
                  <p className="muted">No hay prospectos activos asignados a tu cuenta.</p>
                ) : (
                  <div className="recent-list">
                    {clientesActivos.slice(0, 5).map((c) => {
                      const est = c.estado || "Nuevo";
                      return (
                        <div
                          key={c.id}
                          className="recent-item"
                          onClick={() => abrirFicha(c)}
                        >
                          <div>
                            <div className="cell-main">{c.nombre}</div>
                            <div className="cell-sub">
                              {c.servicio || "Consulta"} - {c.empresa || "Sin especificar"}
                            </div>
                          </div>
                          <div className="recent-right">
                            <span className={`pill st-${est.toLowerCase()}`}>
                              {est}
                            </span>
                            <span className="nowrap small-date">
                              {new Date(c.created_at).toLocaleDateString("es-PE")}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {/* SUB-VISTA B: EMBUDO KANBAN */}
          {seccionCrm === "kanban" && (
            <div className="kanban-board">
              {ESTADOS.map((est, idxCol) => {
                const tarjetas = clientesActivos.filter(
                  (c) => (c.estado || "Nuevo") === est
                );
                return (
                  <div key={est} className="kanban-col">
                    <div className={`kanban-col-head head-${est.toLowerCase()}`}>
                      <span>{est}</span>
                      <span className="col-count">{tarjetas.length}</span>
                    </div>
                    <div className="kanban-cards">
                      {tarjetas.length === 0 ? (
                        <div className="kanban-empty">Sin prospectos en esta etapa</div>
                      ) : (
                        tarjetas.map((c) => (
                          <div
                            key={c.id}
                            className="kanban-card"
                            onClick={() => abrirFicha(c)}
                          >
                            <div className="kcard-top">
                              <strong>{c.nombre}</strong>
                              <span className="kcard-date">
                                {new Date(c.created_at).toLocaleDateString("es-PE")}
                              </span>
                            </div>
                            <p className="kcard-meta">
                              {c.empresa || "Sin universidad / empresa"}
                            </p>
                            <span className="kcard-service">
                              {c.servicio || "Servicio general"}
                            </span>
                            {c.notas && <p className="kcard-note">"{c.notas}"</p>}

                            <div
                              className="kcard-actions"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {idxCol > 0 && (
                                <button
                                  className="btn-step"
                                  onClick={() => cambiarEstado(c.id, ESTADOS[idxCol - 1])}
                                >
                                  Anterior
                                </button>
                              )}
                              {enlaceWhatsApp(c) && (
                                <a
                                  href={enlaceWhatsApp(c)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="wa-pill"
                                >
                                  WhatsApp
                                </a>
                              )}
                              {idxCol < ESTADOS.length - 1 && (
                                <button
                                  className="btn-step btn-step-next"
                                  onClick={() => cambiarEstado(c.id, ESTADOS[idxCol + 1])}
                                >
                                  Avanzar
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SUB-VISTA C: DIRECTORIO COMPLETO */}
          {seccionCrm === "directorio" && (
            <>
              <div className="crm-toolbar">
                <input
                  type="text"
                  placeholder="Buscar por nombre, universidad/empresa, correo o teléfono..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
                <select
                  value={filtroServicio}
                  onChange={(e) => setFiltroServicio(e.target.value)}
                >
                  <option value="Todos">Todos los servicios</option>
                  {SERVICIOS.map((srv) => (
                    <option key={srv} value={srv}>
                      {srv}
                    </option>
                  ))}
                </select>
                <select
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                >
                  <option value="Todos">Todos los estados</option>
                  {ESTADOS.map((est) => (
                    <option key={est} value={est}>
                      {est}
                    </option>
                  ))}
                </select>
              </div>

              {cargandoCrm ? (
                <div className="empty-box">Cargando prospectos...</div>
              ) : clientesFiltrados.length === 0 ? (
                <div className="empty-box">
                  No se encontraron prospectos activos con esos filtros.
                </div>
              ) : (
                <div className="table-card">
                  <table className="crm-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Cliente / Carrera</th>
                        <th>Contacto</th>
                        <th>Servicio</th>
                        {esAdmin && <th>Asesor</th>}
                        <th>Estado</th>
                        <th>Última Edición</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clientesFiltrados.map((c) => {
                        const waUrl = enlaceWhatsApp(c);
                        const est = c.estado || "Nuevo";
                        return (
                          <tr key={c.id}>
                            <td className="nowrap">
                              {new Date(c.created_at).toLocaleDateString("es-PE")}
                            </td>
                            <td>
                              <div className="cell-main">{c.nombre}</div>
                              <div className="cell-sub">
                                {c.empresa || "Sin especificar"}
                              </div>
                            </td>
                            <td>
                              <div className="cell-main">{c.email}</div>
                              <div className="cell-sub">
                                {c.telefono || "Sin teléfono"}{" "}
                                {waUrl && (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="wa-pill"
                                  >
                                    WhatsApp
                                  </a>
                                )}
                              </div>
                            </td>
                            <td>{c.servicio || "Sin especificar"}</td>
                            {esAdmin && (
                              <td className="cell-sub">{nombreAsesor(c.asesor_id)}</td>
                            )}
                            <td>
                              <select
                                className={`status-select st-${est.toLowerCase()}`}
                                value={est}
                                onChange={(e) => cambiarEstado(c.id, e.target.value)}
                              >
                                {ESTADOS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <div className="cell-sub">
                                {c.actualizado_por || c.creado_por || "Sistema"}
                              </div>
                              <div className="small-date">
                                {formatearFechaHora(c.updated_at || c.created_at)}
                              </div>
                            </td>
                            <td>
                              <button
                                className="btn-outline-sm"
                                onClick={() => abrirFicha(c)}
                              >
                                Ver ficha
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {/* SUB-VISTA D: SEGURIDAD, ROLES Y PAPELERA (SOLO ADMINISTRADOR) */}
          {seccionCrm === "seguridad" && esAdmin && (
            <>
              <div className="dashboard-grid">
                <section className="panel-card">
                  <div className="panel-card-head">
                    <h3>Controles de Seguridad Activos</h3>
                    <span className="chip-emerald">En producción</span>
                  </div>
                  <div className="security-list">
                    <div className="security-item">
                      <span>Row Level Security (RLS) por rol en Supabase</span>
                      <strong className="status-ok">ACTIVO</strong>
                    </div>
                    <div className="security-item">
                      <span>Bloqueo total de accesos anónimos (rol anon)</span>
                      <strong className="status-ok">ACTIVO</strong>
                    </div>
                    <div className="security-item">
                      <span>Exportación Excel restringida solo a Administrador</span>
                      <strong className="status-ok">ACTIVO</strong>
                    </div>
                    <div className="security-item">
                      <span>Borrado lógico recuperable (sin DELETE físico)</span>
                      <strong className="status-ok">ACTIVO</strong>
                    </div>
                    <div className="security-item">
                      <span>Cierre de sesión por inactividad (15 minutos)</span>
                      <strong className="status-ok">ACTIVO</strong>
                    </div>
                    <div className="security-item">
                      <span>Auditoría de usuario y fecha por modificación</span>
                      <strong className="status-ok">ACTIVO</strong>
                    </div>
                  </div>
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <h3>Gestión de Roles del Equipo</h3>
                    <span className="chip-gold">{usuariosSistema.length} usuarios</span>
                  </div>
                  <div className="table-card">
                    <table className="crm-table" style={{ minWidth: "100%" }}>
                      <thead>
                        <tr>
                          <th>Usuario Corporativo</th>
                          <th>Rol Asignado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usuariosSistema.map((u) => (
                          <tr key={u.id}>
                            <td>
                              <div className="cell-main">{u.email}</div>
                              <div className="cell-sub">
                                {u.id === session.user.id ? "Sesión actual" : "Personal autorizado"}
                              </div>
                            </td>
                            <td>
                              <select
                                className={
                                  u.rol === "admin"
                                    ? "status-select role-badge-admin"
                                    : "status-select role-badge-asesor"
                                }
                                value={u.rol}
                                disabled={u.id === session.user.id}
                                onChange={(e) => cambiarRolUsuario(u.id, e.target.value)}
                              >
                                <option value="admin">Administrador</option>
                                <option value="asesor">Asesor</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>

              <section className="panel-card">
                <div className="panel-card-head">
                  <h3>Papelera de Prospectos Archivados (Borrado Lógico)</h3>
                  <span className="chip-gold">{clientesArchivados.length} archivados</span>
                </div>
                {clientesArchivados.length === 0 ? (
                  <p className="muted">
                    No hay prospectos archivados. Los registros desactivados aparecen aquí para evitar pérdida definitiva de datos.
                  </p>
                ) : (
                  <div className="table-card">
                    <table className="crm-table">
                      <thead>
                        <tr>
                          <th>Cliente</th>
                          <th>Servicio</th>
                          <th>Archivado por</th>
                          <th>Fecha</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientesArchivados.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <div className="cell-main">{c.nombre}</div>
                              <div className="cell-sub">{c.email}</div>
                            </td>
                            <td>{c.servicio || "Sin especificar"}</td>
                            <td>{c.actualizado_por || "Administrador"}</td>
                            <td className="nowrap">{formatearFechaHora(c.updated_at)}</td>
                            <td>
                              <button
                                className="btn-restore"
                                onClick={() => restaurarCliente(c.id)}
                              >
                                Restaurar
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>

      {/* PANEL LATERAL DESLIZABLE (FICHA DE CLIENTE + AUDITORIA) */}
      {clienteActivo && editForm && (
        <div className="drawer-overlay" onClick={() => setClienteActivo(null)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <span className="chip-emerald">Ficha del prospecto</span>
                <h2>{clienteActivo.nombre}</h2>
              </div>
              <button
                className="btn-outline-sm"
                onClick={() => setClienteActivo(null)}
              >
                Cerrar
              </button>
            </div>

            {enlaceWhatsApp(clienteActivo) && (
              <a
                href={enlaceWhatsApp(clienteActivo)}
                target="_blank"
                rel="noreferrer"
                className="btn-wa-full"
              >
                Contactar por WhatsApp con saludo AMDDI
              </a>
            )}

            <div className="audit-box">
              <div>
                <strong>Creado por:</strong> {clienteActivo.creado_por || "Registro previo"} (
                {formatearFechaHora(clienteActivo.created_at)})
              </div>
              <div>
                <strong>Última modificación:</strong>{" "}
                {clienteActivo.actualizado_por || "Sin cambios"} (
                {formatearFechaHora(clienteActivo.updated_at)})
              </div>
            </div>

            <form onSubmit={guardarFicha} className="stack-form">
              <label>
                Estado comercial
                <select
                  value={editForm.estado}
                  onChange={(e) => setEditForm({ ...editForm, estado: e.target.value })}
                >
                  {ESTADOS.map((est) => (
                    <option key={est} value={est}>
                      {est}
                    </option>
                  ))}
                </select>
              </label>

              {esAdmin && (
                <label>
                  Asesor responsable
                  <select
                    value={editForm.asesor_id}
                    onChange={(e) =>
                      setEditForm({ ...editForm, asesor_id: e.target.value })
                    }
                  >
                    <option value="">Sin asignar (solo visible para Admin)</option>
                    {usuariosSistema.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.email} ({u.rol})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label>
                Nombre completo
                <input
                  type="text"
                  required
                  value={editForm.nombre}
                  onChange={(e) => setEditForm({ ...editForm, nombre: e.target.value })}
                />
              </label>
              <label>
                Universidad / Carrera o Empresa
                <input
                  type="text"
                  value={editForm.empresa}
                  onChange={(e) => setEditForm({ ...editForm, empresa: e.target.value })}
                />
              </label>
              <div className="form-row-2">
                <label>
                  Correo
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  />
                </label>
                <label>
                  WhatsApp / Teléfono
                  <input
                    type="tel"
                    value={editForm.telefono}
                    onChange={(e) =>
                      setEditForm({ ...editForm, telefono: e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Servicio solicitado
                <select
                  value={editForm.servicio}
                  onChange={(e) =>
                    setEditForm({ ...editForm, servicio: e.target.value })
                  }
                >
                  {SERVICIOS.map((srv) => (
                    <option key={srv} value={srv}>
                      {srv}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Notas de seguimiento interno
                <textarea
                  rows="4"
                  placeholder="Acuerdos, cotización enviada, fecha de próxima llamada..."
                  value={editForm.notas}
                  onChange={(e) => setEditForm({ ...editForm, notas: e.target.value })}
                />
              </label>

              {avisoDrawer && <div className="alert alert-ok">{avisoDrawer}</div>}

              <div className="drawer-footer">
                {esAdmin ? (
                  <button
                    type="button"
                    className="btn-delete"
                    onClick={() => archivarCliente(clienteActivo.id)}
                  >
                    Archivar prospecto
                  </button>
                ) : (
                  <span className="small-date">Borrado restringido a Admin</span>
                )}
                <button
                  type="submit"
                  className="btn-emerald"
                  disabled={guardandoEdicion}
                >
                  {guardandoEdicion ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* MODAL NUEVO PROSPECTO */}
      {mostrarNuevoModal && (
        <div className="modal-overlay" onClick={() => setMostrarNuevoModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>Registrar nuevo prospecto</h3>
            <form onSubmit={agregarClienteManual} className="stack-form">
              <label>
                Nombre completo *
                <input
                  type="text"
                  required
                  value={nuevoCliente.nombre}
                  onChange={(e) =>
                    setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })
                  }
                />
              </label>
              <label>
                Universidad / Carrera o Empresa
                <input
                  type="text"
                  value={nuevoCliente.empresa}
                  onChange={(e) =>
                    setNuevoCliente({ ...nuevoCliente, empresa: e.target.value })
                  }
                />
              </label>
              <div className="form-row-2">
                <label>
                  Correo *
                  <input
                    type="email"
                    required
                    value={nuevoCliente.email}
                    onChange={(e) =>
                      setNuevoCliente({ ...nuevoCliente, email: e.target.value })
                    }
                  />
                </label>
                <label>
                  WhatsApp / Teléfono
                  <input
                    type="tel"
                    value={nuevoCliente.telefono}
                    onChange={(e) =>
                      setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Servicio
                <select
                  value={nuevoCliente.servicio}
                  onChange={(e) =>
                    setNuevoCliente({ ...nuevoCliente, servicio: e.target.value })
                  }
                >
                  {SERVICIOS.map((srv) => (
                    <option key={srv} value={srv}>
                      {srv}
                    </option>
                  ))}
                </select>
              </label>

              {esAdmin && (
                <label>
                  Asignar a asesor
                  <select
                    value={nuevoCliente.asesor_id}
                    onChange={(e) =>
                      setNuevoCliente({ ...nuevoCliente, asesor_id: e.target.value })
                    }
                  >
                    {usuariosSistema.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.email} ({u.rol})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label>
                Nota inicial
                <textarea
                  rows="2"
                  placeholder="Ej. Escribió por WhatsApp consultando tiempos de entrega"
                  value={nuevoCliente.notas}
                  onChange={(e) =>
                    setNuevoCliente({ ...nuevoCliente, notas: e.target.value })
                  }
                />
              </label>

              {errorModal && <div className="alert alert-err">{errorModal}</div>}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setMostrarNuevoModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-emerald">
                  Guardar prospecto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}