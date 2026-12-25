#!/bin/sh
# Corre TODAS las pruebas, de la más barata a la más cara. Para si alguna falla.
# Uso: sh pruebas/todo.sh
#      PARTE=2/4 sh pruebas/todo.sh   sólo ese pedazo de los recorridos (la 1 lleva además el revisor, las reglas y la base). Son para
#      correrla entre varias máquinas a la vez (Luis, 24 dic: «usa agentes para avanzar más rápido»): la batería es buena si pasan TODAS.
set -e
cd "$(dirname "$0")/.."
k=1; n=1; i=0; if [ -n "$PARTE" ]; then k=${PARTE%/*}; n=${PARTE#*/}; fi
[ "$k" -ge 1 ] && [ "$k" -le "$n" ] || { echo "PARTE se escribe 2/4"; exit 2; }
toca() { i=$((i + 1)); [ $(((i - 1) % n + 1)) -eq "$k" ]; }
if [ "$k" -eq 1 ]; then
echo "── 0/4 · el revisor de código (lo que compila y truena en la pantalla)"; npm run lint --silent && echo "   sin errores"
echo "── 1/4 · cálculos, reglas y nombres sin definir"; npm test 2>&1 | grep -E "^# (pass|fail)"
echo "── 2/4 · la base armada desde cero y atacada directo"; npm run test:base > /tmp/agro-base.log 2>&1 || true; grep -E "^not ok|^# (pass|fail)" /tmp/agro-base.log; grep -q "^# fail 0" /tmp/agro-base.log || { echo "   (el detalle quedó en /tmp/agro-base.log)"; grep -A14 "^not ok" /tmp/agro-base.log | head -40; exit 1; }
printf "   la función del servidor que pide la lectura con IA (sin red, sin gasto): "; node --test pruebas/funcion_ia.test.mjs 2>&1 | grep -E "^# (pass|fail)" | tr "\n" " "; echo
printf "   la función que le pide a la IA entender un mensaje (sin red, sin gasto): "; node --test pruebas/funcion_entender.test.mjs 2>&1 | grep -E "^# (pass|fail)" | tr "\n" " "; echo
printf "   la función que le pide a la IA su opinión del expediente de una parcela (sin red, sin gasto): "; node --test pruebas/funcion_opinion.test.mjs 2>&1 | grep -E "^# (pass|fail)" | tr "\n" " "; echo
printf "   la función que lee la foto de un papel con IA (sin red, sin gasto): "; node --test pruebas/funcion_papel.test.mjs 2>&1 | grep -E "^# (pass|fail)" | tr "\n" " "; echo
printf "   la función que pasa al SAT la descarga masiva (sin red, sin e.firma de verdad): "; node --test pruebas/funcion_sat.test.mjs 2>&1 | grep -E "^# (pass|fail)" | tr "\n" " "; echo
printf "   el respaldo de punta a punta, en local (dos servidores de base de datos de verdad): "; if ls /usr/lib/postgresql/*/bin/initdb >/dev/null 2>&1 && id postgres >/dev/null 2>&1; then sh pruebas/respaldo_local/ensayo.sh > /tmp/agro-ensayo.log 2>&1 && echo "$(grep -c "^PASA" /tmp/agro-ensayo.log) comprobaciones pasan" || { grep "^FALLA" /tmp/agro-ensayo.log; echo "   ^^^ FALLÓ el ensayo local del respaldo"; exit 1; }; else echo "no se corrió (esta máquina no tiene PostgreSQL)"; fi
fi
echo "── 3/4 · compilación"; npm run build 2>&1 | grep -E "modules|built"
echo "── 4/4 · navegador real"
pkill -f "vite" 2>/dev/null || true
npx vite preview --port 4173 >/dev/null 2>&1 &
npx vite --port 5173 --bypass-lock >/dev/null 2>&1 &
VITE_SUPABASE_URL=http://localhost:5199 VITE_SUPABASE_ANON_KEY=prueba CACHE_VITE=node_modules/.vite-5174 npx vite --port 5174 --bypass-lock >/dev/null 2>&1 &
python3 -c "import time; time.sleep(6)"
falla=0
for t in humo recorrido dialogos instalar puerta_pos caja_personas administrador archivos campo arranque cuentas menu ancho parcela ciclo_ajo facilidad reentrada arrancar checador cuadrillas eventuales almacen dosaparatos pagos prestaciones sensibles fallos mes bajas cruces decisiones importar rayas excel_rayas raya_costo lista_nomina entrada ia plan jornada reasignacion organizacion ejecutores entrega sinsenal sinsenal_cuenta version pantallas auditoria_dinero auditoria_proveedores auditoria_paquete auditoria_donde_trabajaron auditoria_facturas auditoria_bodega auditoria_pagos auditoria_almacen auditoria_semana auditoria_agronomo auditoria_identidad auditoria_camino auditoria_entregas auditoria_cobros auditoria_ausencias auditoria_campo auditoria_captura auditoria_numeros auditoria_banco auditoria_papeles auditoria_control auditoria_agronomia auditoria_eldia auditoria_organizacion auditoria_mensajes mensajes dicho auditoria_importar auditoria_hoja_pagos auditoria_personal auditoria_cuadrillas auditoria_prestaciones auditoria_corrida auditoria_captura2 auditoria_ciclo auditoria_reportes auditoria_coherencia auditoria_cambio_de_anio auditoria_entregas2 auditoria_compras auditoria_papeles2 auditoria_checador auditoria_cortes auditoria_cortes2 auditoria_migue auditoria_maquinas auditoria_festivo auditoria_gps auditoria_aguinaldo auditoria_contrasena auditoria_primer_dia auditoria_primera_semana auditoria_preguntas auditoria_sat auditoria_integridad auditoria_clima auditoria_antes_aplicar auditoria_salidas auditoria_qr auditoria_explicar auditoria_tutoriales auditoria_riego auditoria_nutricion auditoria_propuestas auditoria_visitas auditoria_direccion vista auditoria_socios auditoria_pos auditoria_caja_bodega; do
  toca || continue
  printf "   %s: " "$t"
  # El resultado es el de la prueba, no el de "tail": si truena a medias también cuenta como falla.
  if python3 pruebas/${t}_navegador.py > /tmp/agro_prueba.log 2>&1; then tail -1 /tmp/agro_prueba.log; else grep "^FALLA" /tmp/agro_prueba.log | cut -c1-600 | head -6; tail -3 /tmp/agro_prueba.log; echo "   ^^^ FALLÓ $t"; falla=1; fi
done
# El mapa y el satélite necesitan una copia local de la librería del mapa (no se baja de internet en una prueba).
if [ -n "$LEAFLET" ] && [ -f "$LEAFLET/leaflet.js" ]; then
  for t in mapa satelite auditoria_mapa auditoria_varita auditoria_recorrido; do
    toca || continue
    printf "   %s: " "$t"
    if LEAFLET="$LEAFLET" python3 pruebas/${t}_navegador.py > /tmp/agro_prueba.log 2>&1; then tail -1 /tmp/agro_prueba.log; else grep "^FALLA" /tmp/agro_prueba.log | cut -c1-600 | head -6; tail -3 /tmp/agro_prueba.log; echo "   ^^^ FALLÓ $t"; falla=1; fi
  done
else echo "   mapa, satelite, auditoria_mapa, auditoria_varita y auditoria_recorrido: no se corrieron (falta LEAFLET=/ruta/a/leaflet/dist)"; fi
pkill -f "vite" 2>/dev/null || true
exit $falla
