"""Las preguntas de la app («¿seguro?», «escribe el motivo») ya no son ventanas del navegador: las hace la app en su
propio cuadro (src/avisar.js). Para que cada recorrido las conteste con LA MISMA regla con que contestaba las ventanas,
aquí se le entrega a su manejador de siempre algo con la forma de un diálogo del navegador (type, message,
default_value, accept, dismiss), y la respuesta se le da a la app por el mismo camino que usa su cuadro.
Uso:  import dialogos as _preguntas  →  pg.on("dialog", manejador); _preguntas.conectar(pg, manejador)"""

class _Dialogo:
    def __init__(self, tipo, mensaje, defecto):
        self.type, self.message, self.default_value = tipo, mensaje, defecto
        self.respuesta = {"acepta": False, "texto": None}        # sin respuesta = «no», igual que cerrar la ventana
    def accept(self, texto=None):
        self.respuesta = {"acepta": True, "texto": self.default_value if texto is None else texto}
    def dismiss(self):
        self.respuesta = {"acepta": False, "texto": None}

_GUION = """addEventListener('agro:dialogo', async (e) => {
  const d = e.detail; if (!window.dialogoDeLaApp) return;
  const r = await window.dialogoDeLaApp(d.tipo, d.mensaje, d.defecto || '');
  d.responder(d.tipo === 'prompt' ? (r.acepta ? r.texto : null) : r.acepta);
})"""

def conectar(pg, manejador):
    # Si el recorrido cambia de manejador a media prueba, vale el último (como con pg.on).
    ya = hasattr(pg, "_manejador_de_dialogos"); pg._manejador_de_dialogos = manejador
    if ya: return
    def contesta(tipo, mensaje, defecto):
        d = _Dialogo(tipo, mensaje, defecto); pg._manejador_de_dialogos(d); return d.respuesta
    pg.expose_function("dialogoDeLaApp", contesta)
    pg.add_init_script(_GUION)
