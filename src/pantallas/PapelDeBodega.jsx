// El papel que sale de la impresora de la bodega (ticket, recibo de compra, recibo de pago, reporte del día): el logo
// arriba y el texto abajo. En pantalla el logo va chico; impreso, centrado a lo ancho del rollo. (15 dic: el
// programa anterior imprimía el logo; Luis mandó el nuevo.)
import logo from "../logo-recibo.png";

export default function PapelDeBodega({ texto, nombre, conLogo = true }) {
  return (<div className="pos-papel printable">
    {conLogo && <img className="pos-logo" src={logo} alt="P&A Agroselectos" />}
    <pre className="pos-ticket" aria-label={nombre}>{texto}</pre>
  </div>);
}
