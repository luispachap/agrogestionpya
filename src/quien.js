// Quién firma lo que se hace. Con la vista de otro perfil, la cuenta que mira (`vista.de`); con una persona cobrando en
// la caja de la bodega (`cajero`, src/cajeros.js), esa persona, a cuenta de la cuenta de la bodega.
export const quienDe = (session) => session.cajero
  ? { id: session.cajero.id, nombre: session.cajero.nombre, rol: "cajero", porCuenta: session.id }
  : { id: session.id, nombre: session.nombre, rol: session.role, ...(session.vista ? { porCuenta: session.vista.de } : {}) };
