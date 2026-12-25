// «Usar mi ubicación» al escoger la parcela (captura de campo de planta, cuadrilla y externo). Las cuentas, en `cercania.js`.
import { useMemo, useState } from "react";
import { Ic } from "../icons";
import { limitesDe } from "../mapa.js";
import { dondeEstan, porCercania } from "../cercania.js";

export function useCercania({ parcelas = [], eventos = [] }) {
  const [yo, setYo] = useState(null), [buscando, setBuscando] = useState(false), [dice, setDice] = useState("");
  const activas = useMemo(() => (parcelas || []).filter(p => p && p.activo !== false), [parcelas]), donde = useMemo(() => dondeEstan(activas, limitesDe(eventos || [])), [activas, eventos]);
  const lista = useMemo(() => porCercania(activas, donde, yo), [activas, donde, yo]);
  const buscar = () => {
    if (!navigator.geolocation) { setDice("Este teléfono no da su ubicación. Escoge la parcela de la lista."); return; }
    setBuscando(true); setDice("");
    navigator.geolocation.getCurrentPosition(p => { setYo({ lat: p.coords.latitude, lng: p.coords.longitude }); setBuscando(false); },
      e => { setBuscando(false); setDice(e?.code === 1 ? "El teléfono no dejó ver tu ubicación. Escoge la parcela de la lista." : "No se pudo saber dónde estás. Escoge la parcela de la lista."); }, { timeout: 8000 });
  };
  // Si de ninguna parcela se sabe dónde está, el botón no serviría de nada: no se ofrece.
  const control = !donde.size ? null : yo ? <div className="gps-chip mb-3"><Ic e="📍" /> Las más cercanas primero{donde.size < activas.length ? "; de las demás no se sabe dónde están" : ""}</div>
    : <><button className="btn btn-outline mb-3" onClick={buscar} disabled={buscando}>{buscando ? <><span className="spinner" />&nbsp;Localizando...</> : "Usar mi ubicación"}</button>{dice && <div className="text-sm mb-3" role="status" style={{ color: "var(--gold)" }}>{dice}</div>}</>;
  return { lista, control, olvida: () => { setYo(null); setDice(""); } };   // al terminar de registrar: para el siguiente ya puede estar en otro lado
}
export const Distancia = ({ km }) => (km == null ? null : <div className="pc-dist"><span style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>{km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`}</span><span style={{ fontSize: 10, color: "var(--muted)" }}>de aquí</span></div>);
