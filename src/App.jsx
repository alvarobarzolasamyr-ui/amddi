import { useEffect, useState } from "react";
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
  const limpio = cliente.telefono.replace(/\D/g, "");
  if (!limpio) return null;
  const conCodigo = limpio.length === 9 ? `51${limpio}` : limpio;
  const texto = encodeURIComponent(
    `Hola ${cliente.nombre}, te saludamos del equipo de AMDDI S.A.C. respecto a tu consulta sobre ${cliente.servicio || "asesoría académica"}.`
  );
  return `https://wa.me/${conCodigo}?text=${texto}`;
}

export default function App() {
  const [vista, setVista] = useState("web"); // "web" | "login" | "crm"
  const [seccionCrm, setSeccionCrm] = useState("dashboard"); // "dashboard" | "kanban" | "directorio"
  const [session, setSession] = useState(null);

  // Formulario público
  const [form, setForm] = useState({
    nombre: "",
    empresa: "",
    email: "",
    telefono: "",
    servicio: SERVICIOS[0],
  });
  const [enviando, setEnviando] = useState(false);
  const [mensajeWeb, setMensajeWeb] = useState({ tipo: "", texto: "" });

  // Login
  const [emailLogin, setEmailLogin] = useState("");
  const [passwordLogin, setPasswordLogin] = useState("");
  const [cargandoLogin, setCargandoLogin] = useState(false);
  const [errorLogin, setErrorLogin] = useState("");

  // CRM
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
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: "",
    empresa: "",
    email: "",
    telefono: "",
    servicio: SERVICIOS[0],
    notas: "",
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        setVista("crm");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session && vista === "crm") {
      cargarClientes();
    }
  }, [session, vista]);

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

  async function enviarFormulario(e) {
    e.preventDefault();
    setEnviando(true);
    setMensajeWeb({ tipo: "", texto: "" });

    const { error } = await supabase.from("clientes").insert([
      {
        nombre: form.nombre.trim(),
        empresa: form.empresa.trim(),
        email: form.email.trim(),
        telefono: form.telefono.trim(),
        servicio: form.servicio,
        estado: "Nuevo",
      },
    ]);

    if (error) {
      setMensajeWeb({
        tipo: "error",
        texto: "No se pudo registrar tu solicitud. Intenta nuevamente.",
      });
    } else {
      setMensajeWeb({
        tipo: "ok",
        texto: "¡Solicitud recibida! Un especialista de AMDDI S.A.C. te contactará hoy.",
      });
      setForm({
        nombre: "",
        empresa: "",
        email: "",
        telefono: "",
        servicio: SERVICIOS[0],
      });
    }
    setEnviando(false);
  }

  async function iniciarSesion(e) {
    e.preventDefault();
    setErrorLogin("");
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
        setVista("crm");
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
    setVista("web");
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
      notas: cliente.notas || "",
    });
    setAvisoDrawer("");
  }

  async function guardarFicha(e) {
    e.preventDefault();
    if (!clienteActivo || !editForm) return;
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
    };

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
      setAvisoDrawer("Cambios guardados correctamente.");
    } else {
      setAvisoDrawer("No se pudieron guardar los cambios.");
    }
    setGuardandoEdicion(false);
  }

  async function agregarClienteManual(e) {
    e.preventDefault();
    const { error } = await supabase.from("clientes").insert([
      {
        nombre: nuevoCliente.nombre.trim(),
        empresa: nuevoCliente.empresa.trim(),
        email: nuevoCliente.email.trim(),
        telefono: nuevoCliente.telefono.trim(),
        servicio: nuevoCliente.servicio,
        notas: nuevoCliente.notas.trim(),
        estado: "Nuevo",
      },
    ]);

    if (!error) {
      setMostrarNuevoModal(false);
      setNuevoCliente({
        nombre: "",
        empresa: "",
        email: "",
        telefono: "",
        servicio: SERVICIOS[0],
        notas: "",
      });
      cargarClientes();
    }
  }

  async function cambiarEstado(id, nuevoEstado) {
    const { error } = await supabase
      .from("clientes")
      .update({ estado: nuevoEstado })
      .eq("id", id);

    if (!error) {
      setClientes((prev) =>
        prev.map((c) => (c.id === id ? { ...c, estado: nuevoEstado } : c))
      );
      if (clienteActivo?.id === id) {
        setClienteActivo((prev) => ({ ...prev, estado: nuevoEstado }));
        setEditForm((prev) => ({ ...prev, estado: nuevoEstado }));
      }
    }
  }

  async function eliminarCliente(id) {
    if (!window.confirm("¿Seguro que deseas eliminar este prospecto del CRM?")) return;
    const { error } = await supabase.from("clientes").delete().eq("id", id);
    if (!error) {
      setClientes((prev) => prev.filter((c) => c.id !== id));
      if (clienteActivo?.id === id) {
        setClienteActivo(null);
      }
    }
  }

  function exportarCSV() {
    const encabezados = [
      "Fecha",
      "Nombre",
      "Universidad / Empresa",
      "Correo",
      "Teléfono",
      "Servicio",
      "Estado",
      "Notas",
    ];
    const filas = clientesFiltrados.map((c) => [
      new Date(c.created_at).toLocaleDateString("es-PE"),
      c.nombre,
      c.empresa || "",
      c.email,
      c.telefono || "",
      c.servicio || "",
      c.estado,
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

  // Métricas y filtros
  const totalClientes = clientes.length;
  const conteoEstado = (est) => clientes.filter((c) => c.estado === est).length;
  const tasaCierre =
    totalClientes > 0
      ? Math.round((conteoEstado("Cerrado") / totalClientes) * 100)
      : 0;

  const clientesFiltrados = clientes.filter((c) => {
    const okEstado = filtroEstado === "Todos" || c.estado === filtroEstado;
    const okServicio = filtroServicio === "Todos" || c.servicio === filtroServicio;
    const q = busqueda.toLowerCase();
    const okTexto =
      c.nombre.toLowerCase().includes(q) ||
      (c.empresa || "").toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.telefono || "").toLowerCase().includes(q);
    return okEstado && okServicio && okTexto;
  });

  // =========================================================================
  // VISTA 3: PANEL CRM CORPORATIVO (SIDEBAR + DASHBOARD + KANBAN + DIRECTORIO)
  // =========================================================================
  if (vista === "crm" && session) {
    return (
      <div className="crm-layout">
        {/* BARRA LATERAL CORPORATIVA AMDDI */}
        <aside className="crm-sidebar">
          <div className="sidebar-header">
            <LogoAmddi claro />
            <span className="corp-tag">CRM Corporativo</span>
          </div>

          <nav className="sidebar-nav">
            <button
              className={`side-link ${seccionCrm === "dashboard" ? "active" : ""}`}
              onClick={() => setSeccionCrm("dashboard")}
            >
              <span>📊</span> Resumen Ejecutivo
            </button>
            <button
              className={`side-link ${seccionCrm === "kanban" ? "active" : ""}`}
              onClick={() => setSeccionCrm("kanban")}
            >
              <span>🗂️</span> Embudo Kanban
            </button>
            <button
              className={`side-link ${seccionCrm === "directorio" ? "active" : ""}`}
              onClick={() => setSeccionCrm("directorio")}
            >
              <span>📋</span> Directorio de Clientes
            </button>
          </nav>

          <div className="sidebar-footer">
            <div className="user-pill">
              <div className="user-avatar">
                {session.user.email?.[0]?.toUpperCase() || "A"}
              </div>
              <div className="user-meta">
                <strong>Administrador</strong>
                <span>{session.user.email}</span>
              </div>
            </div>
            <button className="side-action" onClick={() => setVista("web")}>
              🌐 Ver página pública
            </button>
            <button className="side-logout" onClick={cerrarSesion}>
              Cerrar sesión
            </button>
          </div>
        </aside>

        {/* CONTENIDO PRINCIPAL DEL CRM */}
        <div className="crm-main">
          <header className="crm-topbar">
            <div>
              <h1>
                {seccionCrm === "dashboard" && "Resumen Ejecutivo"}
                {seccionCrm === "kanban" && "Embudo Comercial (Kanban)"}
                {seccionCrm === "directorio" && "Directorio de Prospectos"}
              </h1>
              <p className="muted">
                AMDDI S.A.C. — Gestión de asesorías y proyectos empresariales
              </p>
            </div>
            <div className="crm-topbar-actions">
              <button className="btn-outline" onClick={cargarClientes}>
                ↻ Actualizar
              </button>
              <button className="btn-gold" onClick={exportarCSV}>
                ⬇ Exportar Excel
              </button>
              <button className="btn-emerald" onClick={() => setMostrarNuevoModal(true)}>
                + Nuevo prospecto
              </button>
            </div>
          </header>

          <div className="crm-body">
            {/* SUB-VISTA A: DASHBOARD EJECUTIVO */}
            {seccionCrm === "dashboard" && (
              <>
                <div className="kpi-grid">
                  <div className="kpi-card kpi-dark">
                    <span>Total prospectos</span>
                    <strong>{totalClientes}</strong>
                    <small>Base activa en Supabase</small>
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
                  {/* Distribución por etapa */}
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

                  {/* Distribución por servicio AMDDI */}
                  <section className="panel-card">
                    <div className="panel-card-head">
                      <h3>Demanda por Servicio</h3>
                      <span className="chip-emerald">AMDDI S.A.C.</span>
                    </div>
                    <div className="bar-list">
                      {SERVICIOS.map((srv) => {
                        const cant = clientes.filter((c) => c.servicio === srv).length;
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

                {/* Últimos ingresos */}
                <section className="panel-card">
                  <div className="panel-card-head">
                    <h3>Últimos prospectos registrados</h3>
                    <button
                      className="btn-text-emerald"
                      onClick={() => setSeccionCrm("directorio")}
                    >
                      Ver todos →
                    </button>
                  </div>
                  {clientes.length === 0 ? (
                    <p className="muted">Aún no hay prospectos registrados.</p>
                  ) : (
                    <div className="recent-list">
                      {clientes.slice(0, 5).map((c) => (
                        <div
                          key={c.id}
                          className="recent-item"
                          onClick={() => abrirFicha(c)}
                        >
                          <div>
                            <div className="cell-main">{c.nombre}</div>
                            <div className="cell-sub">
                              {c.servicio || "Consulta"} • {c.empresa || "Sin especificar"}
                            </div>
                          </div>
                          <div className="recent-right">
                            <span className={`pill st-${c.estado.toLowerCase()}`}>
                              {c.estado}
                            </span>
                            <span className="nowrap small-date">
                              {new Date(c.created_at).toLocaleDateString("es-PE")}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* SUB-VISTA B: EMBUDO KANBAN */}
            {seccionCrm === "kanban" && (
              <div className="kanban-board">
                {ESTADOS.map((est, idxCol) => {
                  const tarjetas = clientes.filter((c) => c.estado === est);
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
                              {c.notas && <p className="kcard-note">“{c.notas}”</p>}

                              <div
                                className="kcard-actions"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {idxCol > 0 && (
                                  <button
                                    className="btn-step"
                                    title="Etapa anterior"
                                    onClick={() => cambiarEstado(c.id, ESTADOS[idxCol - 1])}
                                  >
                                    ←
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
                                    title={`Mover a ${ESTADOS[idxCol + 1]}`}
                                    onClick={() => cambiarEstado(c.id, ESTADOS[idxCol + 1])}
                                  >
                                    Avanzar →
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
                    No se encontraron prospectos con esos filtros.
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
                          <th>Estado</th>
                          <th>Seguimiento</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientesFiltrados.map((c) => {
                          const waUrl = enlaceWhatsApp(c);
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
                                  {c.telefono || "—"}{" "}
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
                              <td>{c.servicio || "—"}</td>
                              <td>
                                <select
                                  className={`status-select st-${c.estado.toLowerCase()}`}
                                  value={c.estado}
                                  onChange={(e) => cambiarEstado(c.id, e.target.value)}
                                >
                                  {ESTADOS.map((est) => (
                                    <option key={est} value={est}>
                                      {est}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="note-preview">
                                {c.notas ? c.notas : <span className="muted">Sin notas</span>}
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
          </div>
        </div>

        {/* PANEL LATERAL DESLIZABLE (FICHA DE CLIENTE) */}
        {clienteActivo && editForm && (
          <div className="drawer-overlay" onClick={() => setClienteActivo(null)}>
            <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
              <div className="drawer-head">
                <div>
                  <span className="chip-emerald">Ficha del prospecto</span>
                  <h2>{clienteActivo.nombre}</h2>
                </div>
                <button
                  className="btn-close-x"
                  onClick={() => setClienteActivo(null)}
                >
                  ✕
                </button>
              </div>

              {enlaceWhatsApp(clienteActivo) && (
                <a
                  href={enlaceWhatsApp(clienteActivo)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-wa-full"
                >
                  💬 Contactar por WhatsApp con saludo AMDDI
                </a>
              )}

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
                  <button
                    type="button"
                    className="btn-delete"
                    onClick={() => eliminarCliente(clienteActivo.id)}
                  >
                    Eliminar prospecto
                  </button>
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

  // =========================================================================
  // VISTA 1 (WEB PÚBLICA) Y VISTA 2 (LOGIN CORPORATIVO)
  // =========================================================================
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="clickable" onClick={() => setVista("web")}>
            <LogoAmddi />
          </div>

          <nav className="nav-menu">
            <button
              className={`nav-item ${vista === "web" ? "active" : ""}`}
              onClick={() => setVista("web")}
            >
              Inicio
            </button>
            {vista === "web" && (
              <>
                <a href="#servicios" className="nav-item">
                  Servicios
                </a>
                <a href="#contacto" className="nav-item">
                  Contáctanos
                </a>
              </>
            )}

            {session ? (
              <button className="btn-emerald" onClick={() => setVista("crm")}>
                Ir al Panel CRM
              </button>
            ) : (
              <button
                className="btn-gold"
                onClick={() => {
                  setErrorLogin("");
                  setVista("login");
                }}
              >
                Iniciar sesión
              </button>
            )}
          </nav>
        </div>
      </header>

      {vista === "web" && (
        <main>
          <section className="hero-banner" id="contacto">
            <div className="hero-inner">
              <div className="hero-copy">
                <span className="hero-badge">¡Somos tu mejor opción!</span>
                <h1>
                  TESIS PARA GENTE <span className="text-emerald">QUE TRABAJA</span>
                </h1>
                <p className="hero-levels">
                  PREGRADO <span>•</span> MAESTRÍA <span>•</span> DOCTORADO <span>•</span> MBA
                </p>

                <ul className="hero-list">
                  <li>Asesoría personalizada paso a paso</li>
                  <li>Compromiso total con tu aprobación</li>
                  <li>Especialistas de todas las carreras profesionales</li>
                </ul>

                <div className="gold-seal">
                  <strong>TESIS APROBADA</strong>
                  <span>Respaldo AMDDI S.A.C.</span>
                </div>
              </div>

              <div className="quote-card">
                <h2>Solicita tu asesoría</h2>
                <p className="quote-sub">
                  Déjanos tus datos y un especialista se comunicará contigo hoy mismo.
                </p>
                <form onSubmit={enviarFormulario} className="stack-form">
                  <label>
                    Nombre completo *
                    <input
                      type="text"
                      placeholder="Ej. María Torres"
                      required
                      value={form.nombre}
                      onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                    />
                  </label>
                  <label>
                    Universidad / Carrera o Empresa
                    <input
                      type="text"
                      placeholder="Ej. Ingeniería / Administración"
                      value={form.empresa}
                      onChange={(e) => setForm({ ...form, empresa: e.target.value })}
                    />
                  </label>
                  <div className="form-row-2">
                    <label>
                      Correo electrónico *
                      <input
                        type="email"
                        placeholder="correo@ejemplo.com"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </label>
                    <label>
                      WhatsApp / Teléfono *
                      <input
                        type="tel"
                        placeholder="999 888 777"
                        required
                        value={form.telefono}
                        onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    Tipo de servicio
                    <select
                      value={form.servicio}
                      onChange={(e) => setForm({ ...form, servicio: e.target.value })}
                    >
                      {SERVICIOS.map((srv) => (
                        <option key={srv} value={srv}>
                          {srv}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button type="submit" className="btn-emerald btn-full" disabled={enviando}>
                    {enviando ? "Enviando solicitud..." : "Solicitar información"}
                  </button>
                </form>

                {mensajeWeb.texto && (
                  <div
                    className={`alert ${mensajeWeb.tipo === "ok" ? "alert-ok" : "alert-err"}`}
                  >
                    {mensajeWeb.texto}
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="services-section" id="servicios">
            <div className="section-inner">
              <h2 className="section-title">Nuestros Servicios</h2>
              <p className="section-desc">
                Acompañamiento integral para estudiantes, profesionales y emprendedores.
              </p>
              <div className="services-grid">
                <article className="service-card">
                  <div className="service-dot" />
                  <h3>Tesis de Pregrado</h3>
                  <p>Asesoría desde la elección del tema, marco teórico, resultados y sustentación.</p>
                </article>
                <article className="service-card">
                  <div className="service-dot" />
                  <h3>Maestría, Doctorado y MBA</h3>
                  <p>Investigación rigurosa con metodología avanzada, normas APA y análisis estadístico.</p>
                </article>
                <article className="service-card">
                  <div className="service-dot" />
                  <h3>Proyectos Empresariales</h3>
                  <p>Planes de negocio, estudios de mercado y evaluación financiera para emprendimientos.</p>
                </article>
                <article className="service-card">
                  <div className="service-dot" />
                  <h3>Investigación Sostenible</h3>
                  <p>Redacción académica, corrección de observaciones y levantamiento de similitud.</p>
                </article>
              </div>
            </div>
          </section>

          <footer className="footer">
            <p>
              © {new Date().getFullYear()} AMDDI S.A.C. — Tesis &amp; Proyectos Empresariales.
            </p>
          </footer>
        </main>
      )}

      {vista === "login" && !session && (
        <main className="login-page">
          <div className="login-card">
            <div className="login-brand">
              <LogoAmddi />
            </div>
            <h2>Portal CRM Corporativo</h2>
            <p className="login-sub">Ingresa con tus credenciales autorizadas de AMDDI S.A.C.</p>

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
                  placeholder="••••••••"
                  required
                  value={passwordLogin}
                  onChange={(e) => setPasswordLogin(e.target.value)}
                />
              </label>
              <button type="submit" className="btn-emerald btn-full" disabled={cargandoLogin}>
                {cargandoLogin ? "Validando acceso..." : "Ingresar al CRM"}
              </button>
            </form>

            {errorLogin && <div className="alert alert-err">{errorLogin}</div>}

            <button className="btn-back-link" onClick={() => setVista("web")}>
              ← Volver a la página principal
            </button>
          </div>
        </main>
      )}
    </div>
  );
}