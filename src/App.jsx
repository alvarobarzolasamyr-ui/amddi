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

function LogoAmddi() {
  return (
    <div className="brand-logo">
      <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <polygon
          points="20,2 36,11 36,29 20,38 4,29 4,11"
          stroke="#00b87c"
          strokeWidth="2.8"
          fill="#ecfdf5"
        />
        <path
          d="M11 26V15L20 22L29 15V26"
          stroke="#334155"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="brand-text">
        <span className="brand-title">AMDDI</span>
        <span className="brand-subtitle">Tesis &amp; Proyectos Empresariales</span>
      </div>
    </div>
  );
}

function enlaceWhatsApp(telefono) {
  if (!telefono) return null;
  const limpio = telefono.replace(/\D/g, "");
  if (!limpio) return null;
  const conCodigo = limpio.length === 9 ? `51${limpio}` : limpio;
  return `https://wa.me/${conCodigo}`;
}

export default function App() {
  const [vista, setVista] = useState("web"); // "web" | "login" | "crm"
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
  const [busqueda, setBusqueda] = useState("");
  const [notaGuardadaId, setNotaGuardadaId] = useState(null);

  // Registro manual dentro del CRM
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
        texto: "No se pudo registrar tu solicitud. Verifica la conexión e intenta de nuevo.",
      });
    } else {
      setMensajeWeb({
        tipo: "ok",
        texto: "¡Solicitud recibida! Un asesor de AMDDI S.A.C. se pondrá en contacto contigo.",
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
          setErrorLogin("El usuario no está confirmado en Supabase (activa Auto Confirm User).");
        } else {
          setErrorLogin(`Error al iniciar sesión: ${error.message}`);
        }
      } else {
        setEmailLogin("");
        setPasswordLogin("");
        setVista("crm");
      }
    } catch {
      setErrorLogin("No se pudo conectar con Supabase. Revisa VITE_SUPABASE_URL en Vercel.");
    } finally {
      setCargandoLogin(false);
    }
  }

  async function cerrarSesion() {
    await supabase.auth.signOut();
    setClientes([]);
    setVista("web");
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
    }
  }

  async function guardarNota(id, nuevaNota) {
    const { error } = await supabase
      .from("clientes")
      .update({ notas: nuevaNota })
      .eq("id", id);

    if (!error) {
      setClientes((prev) =>
        prev.map((c) => (c.id === id ? { ...c, notas: nuevaNota } : c))
      );
      setNotaGuardadaId(id);
      setTimeout(() => setNotaGuardadaId(null), 1500);
    }
  }

  async function eliminarCliente(id) {
    if (!window.confirm("¿Seguro que deseas eliminar este prospecto?")) return;
    const { error } = await supabase.from("clientes").delete().eq("id", id);
    if (!error) {
      setClientes((prev) => prev.filter((c) => c.id !== id));
    }
  }

  const clientesFiltrados = clientes.filter((c) => {
    const coincideEstado = filtroEstado === "Todos" || c.estado === filtroEstado;
    const texto = busqueda.toLowerCase();
    const coincideTexto =
      c.nombre.toLowerCase().includes(texto) ||
      (c.empresa || "").toLowerCase().includes(texto) ||
      c.email.toLowerCase().includes(texto) ||
      (c.servicio || "").toLowerCase().includes(texto);
    return coincideEstado && coincideTexto;
  });

  const totalNuevos = clientes.filter((c) => c.estado === "Nuevo").length;
  const totalProceso = clientes.filter(
    (c) => c.estado === "Contactado" || c.estado === "Cotizado"
  ).length;
  const totalCerrados = clientes.filter((c) => c.estado === "Cerrado").length;

  return (
    <div className="app-shell">
      {/* BARRA SUPERIOR */}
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
              <div className="nav-user-group">
                <button
                  className={`btn-emerald ${vista === "crm" ? "btn-active" : ""}`}
                  onClick={() => setVista("crm")}
                >
                  Panel CRM
                </button>
                <button className="btn-ghost-danger" onClick={cerrarSesion}>
                  Cerrar sesión
                </button>
              </div>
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

      {/* VISTA 1: PÁGINA PRINCIPAL PÚBLICA */}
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

                <div className="seal-row">
                  <div className="gold-seal">
                    <strong>TESIS APROBADA</strong>
                    <span>Respaldo AMDDI S.A.C.</span>
                  </div>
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
                  <div className={`alert ${mensajeWeb.tipo === "ok" ? "alert-ok" : "alert-err"}`}>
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
            <p>© {new Date().getFullYear()} AMDDI S.A.C. — Tesis &amp; Proyectos Empresariales. Plataforma de gestión CRM.</p>
          </footer>
        </main>
      )}

      {/* VISTA 2: LOGIN CON USUARIO Y CONTRASEÑA */}
      {vista === "login" && !session && (
        <main className="login-page">
          <div className="login-card">
            <div className="login-brand">
              <LogoAmddi />
            </div>
            <h2>Acceso al CRM Interno</h2>
            <p className="login-sub">Ingresa con tu usuario y contraseña corporativos.</p>

            <form onSubmit={iniciarSesion} className="stack-form">
              <label>
                Correo / Usuario
                <input
                  type="email"
                  placeholder="admin@amddi.com"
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

      {/* VISTA 3: PANEL CRM PROTEGIDO */}
      {vista === "crm" && session && (
        <main className="crm-page">
          <div className="crm-container">
            <div className="crm-top">
              <div>
                <h1>Panel CRM — AMDDI S.A.C.</h1>
                <p className="muted">
                  Sesión activa: <strong>{session.user.email}</strong>
                </p>
              </div>
              <div className="crm-actions">
                <button className="btn-outline" onClick={cargarClientes}>
                  Actualizar
                </button>
                <button className="btn-emerald" onClick={() => setMostrarNuevoModal(true)}>
                  + Nuevo prospecto
                </button>
              </div>
            </div>

            {/* TARJETAS KPI */}
            <div className="kpi-grid">
              <div className="kpi-card">
                <span>Total prospectos</span>
                <strong>{clientes.length}</strong>
              </div>
              <div className="kpi-card kpi-blue">
                <span>Nuevos</span>
                <strong>{totalNuevos}</strong>
              </div>
              <div className="kpi-card kpi-amber">
                <span>En seguimiento / Cotizados</span>
                <strong>{totalProceso}</strong>
              </div>
              <div className="kpi-card kpi-green">
                <span>Cerrados</span>
                <strong>{totalCerrados}</strong>
              </div>
            </div>

            {/* FILTROS */}
            <div className="crm-toolbar">
              <input
                type="text"
                placeholder="Buscar por nombre, universidad/empresa, correo o servicio..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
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

            {/* TABLA DE PROSPECTOS */}
            {cargandoCrm ? (
              <div className="empty-box">Cargando prospectos...</div>
            ) : clientesFiltrados.length === 0 ? (
              <div className="empty-box">
                No se encontraron prospectos. Registra uno desde la web o con el botón "+ Nuevo prospecto".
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
                      <th>Notas internas</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clientesFiltrados.map((c) => {
                      const waUrl = enlaceWhatsApp(c.telefono);
                      return (
                        <tr key={c.id}>
                          <td className="nowrap">
                            {new Date(c.created_at).toLocaleDateString("es-PE")}
                          </td>
                          <td>
                            <div className="cell-main">{c.nombre}</div>
                            <div className="cell-sub">{c.empresa || "Sin especificar"}</div>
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
                          <td>
                            <div className="note-cell">
                              <input
                                type="text"
                                className="note-input"
                                defaultValue={c.notas || ""}
                                placeholder="Añadir nota..."
                                onBlur={(e) => guardarNota(c.id, e.target.value)}
                              />
                              {notaGuardadaId === c.id && (
                                <span className="saved-tag">✓ Guardado</span>
                              )}
                            </div>
                          </td>
                          <td>
                            <button
                              className="btn-delete"
                              onClick={() => eliminarCliente(c.id)}
                            >
                              Eliminar
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* MODAL PARA AGREGAR CLIENTE MANUALMENTE */}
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
                    <input
                      type="text"
                      placeholder="Ej. Escribió por WhatsApp preguntando precios"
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
        </main>
      )}
    </div>
  );
}