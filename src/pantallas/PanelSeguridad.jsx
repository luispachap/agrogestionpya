import { preguntar } from "../avisar.js";
import { unico } from "../calculos.js";
import { useState } from "react";
import { LLAVES } from "../supabase";
import { today, hashPin, lsSet } from "../piezas.jsx";
import { Ic } from "../icons.jsx";

/* ════════════ SEGURIDAD ════════════ */
/* Cambia los PINs de dirección (admin, dueño, finanzas). Se guardan SOLO como
   hash SHA-256 sincronizado en la nube: no quedan legibles en ningún lado.
   Mientras no se configuren, el panel de inicio lo marca en rojo. */
export default function PanelSeguridad({ data, add, upd, session, onClose }) {
  const cfg = (data.config_seguridad || [])[0] || null;
  const [pins, setPins] = useState({ admin: "", dueno: "", finanzas: "" });
  const [msg, setMsg] = useState(null);
  const ROLES = [
    { k: "admin", label: "Administrador" },
    { k: "dueno", label: "Dueño / Dirección" },
    { k: "finanzas", label: "Finanzas" },
  ];

  const guardar = async () => {
    const aCambiar = ROLES.filter(r => (pins[r.k] || "").trim() !== "");
    if (aCambiar.length === 0) { setMsg({ tipo: "err", txt: "Escribe al menos un PIN nuevo." }); return; }
    for (const r of aCambiar) {
      const p = pins[r.k].trim();
      if (!/^\d{6,10}$/.test(p)) { setMsg({ tipo: "err", txt: `El PIN de ${r.label} debe ser de 6 a 10 dígitos (números).` }); return; }
    }
    // Un PIN repetido no deja entrar a NADIE de los que lo comparten (así está la entrada, a propósito). Antes se podía poner
    // aquí el PIN de un trabajador, o el mismo a dos perfiles, y los dos se quedaban sin poder entrar sin saber por qué.
    const nuevos = aCambiar.map(r => pins[r.k].trim());
    if (new Set(nuevos).size < nuevos.length) { setMsg({ tipo: "err", txt: "No pongas el mismo PIN a dos perfiles: ninguno de los dos podría entrar." }); return; }
    const deGente = ["trabajadores", "encargados", "agronomos", "cuadrillas", "externos"].flatMap(sec => (data[sec] || []).filter(x => x.pin).map(x => String(x.pin).trim()));
    if (nuevos.some(n => deGente.includes(n))) { setMsg({ tipo: "err", txt: "Ese PIN ya lo usa alguien del personal. Escoge otro: con un PIN repetido no entra ninguno de los dos." }); return; }
    for (const r of ROLES.filter(x => !aCambiar.includes(x))) {
      const otro = cfg?.["pin_" + r.k]; if (!otro) continue;
      for (const n of nuevos) if ((await hashPin(n)) === otro) { setMsg({ tipo: "err", txt: `Ese PIN ya es el de ${r.label}. Escoge otro: con un PIN repetido no entra ninguno de los dos.` }); return; }
    }
    const nuevo = { ...(cfg || { id: "seguridad" }) };
    for (const r of aCambiar) {
      const h = await hashPin(pins[r.k]);
      if (!h) { setMsg({ tipo: "err", txt: "Tu navegador no soporta el modo seguro. Usa Chrome/Safari actualizado." }); return; }
      nuevo["pin_" + r.k] = h;
    }
    nuevo.actualizadoPor = session.id;
    nuevo.fecha = today();
    if (cfg) upd("config_seguridad", nuevo); else add("config_seguridad", nuevo);
    setPins({ admin: "", dueno: "", finanzas: "" });
    setMsg({ tipo: "ok", txt: `PIN${aCambiar.length > 1 ? "es" : ""} de ${aCambiar.map(r => r.label).join(", ")} actualizado${aCambiar.length > 1 ? "s" : ""}. Avisa el nuevo PIN solo a quien corresponda.` });
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn-ghost" onClick={onClose}>‹</button>
        <h2>Seguridad</h2>
      </div>
      <div className="section-pad">
        <div className="text-xs text-muted mb-3" style={{ paddingLeft: 4 }}>
          Los PINs de dirección se guardan cifrados: ni la app ni la base de datos los enseñan (el de cada trabajador sí se ve en su ficha, para podérselo decir). Usa 6 a 10 dígitos y no los compartas por mensaje. El PIN sirve en un teléfono donde alguien ya entró con su cuenta (ahí queda guardado, cifrado); en un teléfono nuevo se entra primero con correo y contraseña. Un PIN no puede repetirse con el de nadie más.
        </div>
        {msg && (
          <div className="card" style={{ background: msg.tipo === "ok" ? "rgba(228,178,63,.08)" : "rgba(229,80,57,.08)", border: `1px solid ${msg.tipo === "ok" ? "rgba(228,178,63,.3)" : "rgba(229,80,57,.3)"}` }}>
            <div className="text-sm" style={{ color: msg.tipo === "ok" ? "var(--safe)" : "var(--red)" }}>{msg.txt}</div>
          </div>
        )}
        <div className="card">
          <div className="card-title">PINs de dirección</div>
          {ROLES.map(r => {
            const configurado = cfg && cfg["pin_" + r.k];
            return (
              <div key={r.k} className="form-group">
                <label className="form-label">
                  {r.label} · {configurado
                    ? <span style={{ color: "var(--safe)" }}>PIN propio configurado ✓</span>
                    : <span className="text-muted">sin PIN: sólo entra con su cuenta (correo y contraseña)</span>}
                </label>
                <input type="password" inputMode="numeric" className="inp" placeholder="Nuevo PIN (6 a 10 dígitos)" value={pins[r.k]} onChange={e => setPins(p => ({ ...p, [r.k]: e.target.value }))} />
              </div>
            );
          })}
          <button className="btn btn-accent" style={{ width: "100%" }} onClick={guardar}>Guardar PINs nuevos</button>
        </div>
        <div className="card" style={{ border: "1px solid rgba(245,166,35,.35)", background: "rgba(245,166,35,.05)" }}>
          <div className="card-title" style={{ color: "var(--gold)" }}>Recargar TODOS los dispositivos</div>
          <div className="text-xs text-muted mb-3">
            Manda una orden para que <b>todos los dispositivos</b> borren su copia local y recarguen desde la nube la próxima vez que abran la app. Úsalo después de una limpieza en el servidor, para no tener que entrar a cada teléfono. No borra nada de la nube.
          </div>
          <button className="btn btn-outline" style={{ width: "100%", borderColor: "var(--gold)", color: "var(--gold)" }} onClick={async () => {
            if (!(await preguntar("Todos los dispositivos borrarán su copia local y recargarán desde la nube al abrir la app. Un aparato con registros sin subir espera a subirlos antes de recargar. ¿Mandar la orden?"))) return;
            const token = `r${unico()}`;
            const nuevo = { ...(cfg || { id: "seguridad" }), resetToken: token, resetFecha: today(), resetPor: session.id };
            if (cfg) upd("config_seguridad", nuevo); else add("config_seguridad", nuevo);
            // Este mismo dispositivo ya queda al día con el token (no se recarga a sí mismo)
            try { lsSet(LLAVES.reset, token); } catch { /* ignorar */ }
            setMsg({ tipo: "ok", txt: "Orden enviada. Cada dispositivo se recargará desde la nube la próxima vez que abra la app." });
          }}><Ic e="🔄" /> Mandar orden de recarga a todos</button>
        </div>
        <div className="card" style={{ background: "rgba(245,166,35,.06)", border: "1px solid rgba(245,166,35,.25)" }}>
          <div className="card-title">Recordatorios importantes</div>
          <div className="text-sm" style={{ lineHeight: 1.6 }}>
            1. Cada quien entra con <b>su propia cuenta</b> (correo y contraseña). Nadie presta la suya.<br />
            2. Cada trabajador usa <b>su PIN personal</b> (se pone o se cambia en Equipo). Un PIN no se repite.<br />
            3. Para dirección y administración, lo seguro es entrar con cuenta. Ponerles PIN aquí es opcional y no se recomienda.
          </div>
        </div>
      </div>
    </div>
  );
}
