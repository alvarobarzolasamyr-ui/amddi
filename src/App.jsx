import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

const ESTADOS = ["Nuevo", "Contactado", "Cotizado", "Cerrado"];

export default function App() {
  const [vista, setVista] = useState("web"); // "web" | "login" | "crm"
  const [session, setSession] = useState(null);

  // Estado del formulario público
  const [form, setForm] = useState({
    nombre: "",
    empresa: "",
    email: "",
    telefono: "",
    servicio: "",
  });
  const [enviando, setEnviando] = useState(false);
  const [mensajeWeb, setMensajeWeb] = useState("");

  // Estado del login
  const [emailLogin, setEmailLogin] = useState("");
  const [passwordLogin, setPasswordLogin] = useState("");
  const [errorLogin, setErrorLogin] = useState("");

  // Estado del CRM
  const [clientes, setClientes] = useState([]);
  const [cargandoCrm, setCargandoCrm] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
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
    setMensajeWeb("");

    // No se usa .select() aquí porque los visitantes públicos solo tienen permiso INSERT
    const { error } = await supabase.from("clientes").insert([
      {
        nombre: form.nombre.trim(),
        empresa: form.empresa.trim(),
        email: form.email.trim(),
        telefono: form.telefono.trim(),
        servicio: form.servicio.trim(),
        estado: "Nuevo",
      },
    ]);

    if (error) {
      setMensajeWeb("Ocurrió un error al enviar la solicitud. Intenta nuevamente.");
    } else {
      setMensajeWeb("¡Gracias! Tu solicitud fue registrada. Un asesor de AMDDI S.A.C. te contactará.");
      setForm({ nombre: "", empresa: "", email: "", telefono: "", servicio: "" });
    }
    setEnviando(false);
  }

  async function iniciarSesion(e) {
    e.preventDefault();
    setErrorLogin("");
    const { error } = await supabase.auth.signInWithPassword({
      email: emailLogin.trim(),
      password: passwordLogin,
    });

    if (error) {
      setErrorLogin("Correo o contraseña incorrectos.");
    } else {
      setEmailLogin("");
      setPasswordLogin("");
      setVista("crm");
    }
  }

  async function cerrarSesion() {
    await supabase.auth.signOut();
    setClientes([]);
    setVista("web");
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
    }
  }

  async function eliminarCliente(id) {
    if (!window.confirm("¿Seguro que deseas eliminar este registro?")) return;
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
      c.email.toLowerCase().includes(texto);
    return coincideEstado && coincideTexto;
  });

  return (
    <div className="app-container">
      <header className="navbar">
        <div className="logo" onClick={() => setVista("web")}>
          AMDDI S.A.C.
        </div>
        <nav className="nav-actions">
          <button
            className={vista === "web" ? "btn-link active" : "btn-link"}
            onClick={() => setVista("web")}
          >
            Inicio
          </button>
          {session ? (
            <>
              <button
                className={vista === "crm" ? "btn-primary" : "btn-outline"}
                onClick={() => setVista("crm")}
              >
                Panel CRM
              </button>
              <button className="btn-danger" onClick={cerrarSesion}>
                Salir
              </button>
            </>
          ) : (
            <button className="btn-primary" onClick={() => setVista("login")}>
              Acceso CRM
            </button>
          )}
        </nav>
      </header>

      {/* VISTA 1: PÁGINA WEB PÚBLICA */}
      {vista === "web" && (
        <main className="main-web">
          <section className="hero">
            <h1>Soluciones empresariales y técnicas con AMDDI S.A.C.</h1>
            <p>
              Atención personalizada para proyectos, cotizaciones y soporte corporativo.
              Déjanos tus datos y nuestro equipo comercial se comunicará contigo.
            </p>
          </section>

          <section className="card form-card">
            <h2>Solicita una cotización</h2>
            <form onSubmit={enviarFormulario} className="form-grid">
              <input
                type="text"
                placeholder="Nombre completo *"
                required
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              />
              <input
                type="text"
                placeholder="Empresa"
                value={form.empresa}
                onChange={(e) => setForm({ ...form, empresa: e.target.value })}
              />
              <input
                type="email"
                placeholder="Correo electrónico *"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <input
                type="tel"
                placeholder="Teléfono / WhatsApp"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
              />
              <textarea
                rows="3"
                placeholder="¿Qué servicio o producto necesitas?"
                value={form.servicio}
                onChange={(e) => setForm({ ...form, servicio: e.target.value })}
              />
              <button type="submit" className="btn-primary" disabled={enviando}>
                {enviando ? "Enviando..." : "Enviar solicitud"}
              </button>
            </form>
            {mensajeWeb && <p className="feedback">{mensajeWeb}</p>}
          </section>
        </main>
      )}

      {/* VISTA 2: LOGIN INTERNO */}
      {vista === "login" && !session && (
        <main className="center-box">
          <div className="card login-card">
            <h2>Acceso al CRM Interno</h2>
            <form onSubmit={iniciarSesion} className="form-grid">
              <input
                type="email"
                placeholder="Correo corporativo"
                required
                value={emailLogin}
                onChange={(e) => setEmailLogin(e.target.value)}
              />
              <input
                type="password"
                placeholder="Contraseña"
                required
                value={passwordLogin}
                onChange={(e) => setPasswordLogin(e.target.value)}
              />
              <button type="submit" className="btn-primary">
                Ingresar
              </button>
            </form>
            {errorLogin && <p className="error-msg">{errorLogin}</p>}
          </div>
        </main>
      )}

      {/* VISTA 3: PANEL CRM PROTEGIDO */}
      {vista === "crm" && session && (
        <main className="main-crm">
          <div className="crm-header">
            <div>
              <h2>Gestión de Prospectos — AMDDI S.A.C.</h2>
              <p className="subtext">Total registrados: {clientes.length}</p>
            </div>
            <button className="btn-outline" onClick={cargarClientes}>
              Actualizar lista
            </button>
          </div>

          <div className="crm-filters">
            <input
              type="text"
              placeholder="Buscar por nombre, empresa o correo..."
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

          {cargandoCrm ? (
            <p>Cargando prospectos...</p>
          ) : clientesFiltrados.length === 0 ? (
            <div className="card">No hay clientes para mostrar con este filtro.</div>
          ) : (
            <div className="table-wrapper">
              <table className="crm-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Cliente / Empresa</th>
                    <th>Contacto</th>
                    <th>Servicio</th>
                    <th>Estado</th>
                    <th>Notas internas</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {clientesFiltrados.map((c) => (
                    <tr key={c.id}>
                      <td>{new Date(c.created_at).toLocaleDateString("es-PE")}</td>
                      <td>
                        <strong>{c.nombre}</strong>
                        <div className="subtext">{c.empresa || "Sin empresa"}</div>
                      </td>
                      <td>
                        <div>{c.email}</div>
                        <div className="subtext">{c.telefono || "—"}</div>
                      </td>
                      <td>{c.servicio || "—"}</td>
                      <td>
                        <select
                          className={`badge estado-${c.estado.toLowerCase()}`}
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
                        <input
                          type="text"
                          className="nota-input"
                          defaultValue={c.notas || ""}
                          placeholder="Escribe y sal del campo..."
                          onBlur={(e) => guardarNota(c.id, e.target.value)}
                        />
                      </td>
                      <td>
                        <button
                          className="btn-danger-sm"
                          onClick={() => eliminarCliente(c.id)}
                        >
                          Borrar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      )}
    </div>
  );
}