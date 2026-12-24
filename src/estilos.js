// Los estilos de toda la app, en un solo texto. Salieron de App.jsx (etapa 1 de docs/PARTIR-APP.md) sin cambiar ni una
// regla. Todo color nuevo va como variable CSS, nunca quemado, o se rompe en uno de los dos temas.
export const CSS = `
.fam{position:sticky;top:0;z-index:30;background:var(--bg);border-bottom:1px solid var(--border);padding:8px 14px 0}
.fam-n{font-family:'Plus Jakarta Sans',sans-serif;font-weight:700;font-size:12px;color:var(--muted);letter-spacing:.04em;text-transform:uppercase;display:flex;align-items:center;gap:6px;margin-bottom:6px}
.fam-tira{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.fam-tira::-webkit-scrollbar{display:none}
.fam-p{flex:0 0 auto;background:none;border:none;border-bottom:3px solid transparent;color:var(--muted);font-family:'Nunito',sans-serif;font-weight:700;font-size:14px;padding:8px 12px 9px;cursor:pointer;white-space:nowrap}
.fam-p.on{color:var(--text);border-bottom-color:var(--accent)}
@media print{.fam{display:none}}

*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
html,body,#root{height:100%;}
html{font-size:16px;}
body{background:#0A1005;background-image:radial-gradient(125% 80% at 50% -8%,#1F2B12 0%,#0C1207 40%,#070B04 100%);background-attachment:fixed;color:#EAF2DC;font-family:'Nunito',-apple-system,system-ui,sans-serif;min-height:100vh;overflow-x:hidden;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;}
.agro-root{background:#0C1207;color:#EAF2DC;font-family:'Nunito',-apple-system,system-ui,sans-serif;min-height:100vh;width:100%;}
h1,h2,h3{font-family:'Plus Jakarta Sans',-apple-system,system-ui,sans-serif;letter-spacing:-.015em;line-height:1.15;}
input,select,textarea{font-family:'Nunito',-apple-system,system-ui,sans-serif;}
::-webkit-scrollbar{width:4px;}::-webkit-scrollbar-track{background:#16200D;}::-webkit-scrollbar-thumb{background:#3A4A22;border-radius:2px;}
:root{--pincel-1:#2F6B3A;--pincel-2:#2F5B7A;--pincel-3:#7A5A1E;--pincel-4:#6B2F5E;--pincel-5:#2F6B6B;--pincel-6:#6B3A2F;--bg:#0C1207;--surface:#151D0E;--card:#131B0B;--card2:#0E1408;--border:#2B361B;--border-soft:#22301399;--accent:#E4B23F;--accent-deep:#C99427;--gold:#E4B23F;--red:#E36464;--blue:#6FB4E2;--text:#F4F1E2;--muted:#8FA077;--safe:#9FD648;--money:#C6F067;--brand:#84C001;--shadow:0 2px 10px rgba(0,0,0,.28);--shadow-lg:0 18px 44px rgba(0,0,0,.45);--ring:0 0 0 3px rgba(228,178,63,.16);--green:var(--safe);--danger:var(--red);--surface2:var(--card2);--text-muted:var(--muted);--bg-2:var(--card2);}
.app{display:flex;flex-direction:column;min-height:100vh;max-width:480px;margin:0 auto;position:relative;background:#0C1207;}
.screen{flex:1;overflow-y:auto;padding-bottom:150px;}
.bottom-nav{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;background:rgba(12,18,7,.97);backdrop-filter:blur(20px);border-top:1px solid var(--border);display:flex;z-index:50;padding:8px 4px 12px;}
.bn-item{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 4px;border:none;background:transparent;cursor:pointer;color:var(--muted);transition:color .15s;font-family:'Nunito',sans-serif;position:relative;}
.bn-item.active{color:var(--accent);}
.bn-item.active::after{content:"";position:absolute;top:0;left:50%;transform:translateX(-50%);width:24px;height:3px;border-radius:0 0 4px 4px;background:var(--accent);box-shadow:0 0 12px rgba(228,178,63,.6);}
.bn-item .bn-icon{font-size:22px;transition:transform .15s;}
.bn-item.active .bn-icon{transform:translateY(-2px);}
.bn-item .bn-label{font-size:10px;font-weight:700;letter-spacing:.5px;}
.bn-badge{position:absolute;top:4px;right:calc(50% - 18px);background:var(--red);color:#fff;font-size:9px;font-weight:800;padding:1px 5px;border-radius:10px;min-width:16px;text-align:center;}
.top-bar{padding:10px 20px 10px;display:flex;align-items:center;gap:12px;position:sticky;top:0;z-index:40;background:linear-gradient(to bottom,var(--bg) 85%,transparent);}
.top-bar h2{font-family:'Plus Jakarta Sans',sans-serif;font-size:21px;font-weight:800;letter-spacing:-.02em;flex:1;}
/* El título y sus botones no se salen de lo ancho: lo que no cabe baja a un segundo renglón. */
.top-bar{flex-wrap:wrap;}
@media(max-width:360px){.top-bar{padding-left:12px;padding-right:12px;gap:6px;}.top-bar h2{font-size:19px;}}
.top-bar h2{min-width:6.2em;}
.avatar-btn{width:38px;height:38px;border-radius:50%;background:var(--accent);border:none;font-weight:800;font-size:15px;color:#0a1405;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;}
.card{background:linear-gradient(180deg,var(--card) 0%,var(--card2) 100%);border:1px solid var(--border);border-radius:20px;padding:20px;margin-bottom:14px;box-shadow:var(--shadow);transition:transform .2s cubic-bezier(.2,.8,.2,1),box-shadow .2s,border-color .2s;}
.card.ab{border-color:var(--accent);}
.parte-titulo{font-family:'Plus Jakarta Sans',sans-serif;font-size:17px;font-weight:800;letter-spacing:-.01em;margin:18px 4px 10px;}
section:first-child > .parte-titulo{margin-top:4px;}
.card-title{font-family:'Plus Jakarta Sans',sans-serif;font-size:15px;font-weight:700;letter-spacing:-.01em;margin-bottom:14px;}
.stat-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;}
.stat-card{background:linear-gradient(180deg,var(--card) 0%,var(--card2) 100%);border:1px solid var(--border);border-radius:16px;padding:16px 14px;box-shadow:var(--shadow);}
.stat-card.wide{grid-column:1/-1;}
.stat-label{font-size:10px;font-weight:700;color:var(--muted);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:6px;}
.stat-val{font-family:'Plus Jakarta Sans',sans-serif;font-size:23px;font-weight:800;letter-spacing:-.02em;}
.stat-sub{font-size:11px;color:var(--muted);margin-top:3px;}
.btn{padding:14px 20px;border-radius:14px;border:none;font-size:15px;font-weight:700;font-family:'Nunito',sans-serif;cursor:pointer;transition:transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s,filter .18s,background .18s;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;}
.btn:where(:not(.btn-accent,.btn-outline,.btn-danger,.btn-ghost)){background:var(--card2);color:var(--text);border:1.5px solid var(--border);}
.btn-accent{background:linear-gradient(180deg,#F0C355 0%,var(--accent) 55%,var(--accent-deep) 100%);color:#0a1405;box-shadow:0 6px 18px rgba(228,178,63,.26),inset 0 1px 0 rgba(255,255,255,.28);}
.btn-accent:hover{filter:brightness(1.05);box-shadow:0 9px 26px rgba(228,178,63,.34),inset 0 1px 0 rgba(255,255,255,.28);}
.btn-accent:active{transform:scale(.97);}
.btn-outline{background:transparent;border:1.5px solid var(--border);color:var(--text);}
.btn-danger{background:rgba(224,82,82,.12);border:1px solid rgba(224,82,82,.3);color:var(--red);}
.btn:disabled,.btn-accent:disabled,.btn-outline:disabled,.btn-danger:disabled{opacity:.42;cursor:default;box-shadow:none;filter:none;transform:none;}
.btn-sm{padding:8px 16px;font-size:13px;border-radius:10px;width:auto;}
.btn-num{padding:8px 10px;font-size:15px;font-weight:700;border-radius:8px;border:1.5px solid var(--border);background:var(--card-2,rgba(255,255,255,.04));color:var(--text);cursor:pointer;}
.btn-num:active{background:var(--accent);color:#fff;}
@media print{
  body{background:#fff !important;}
  body *{visibility:hidden;}
  .printable, .printable *{visibility:visible;}
  .printable{position:absolute;left:0;top:0;width:100%;margin:0;box-shadow:none;border-radius:0;border:none;}
}
.btn-ghost{background:transparent;border:none;color:var(--muted);padding:8px;font-size:18px;cursor:pointer;width:auto;}
.inp{width:100%;background:var(--card2);border:1.5px solid var(--border);border-radius:12px;padding:14px 16px;color:var(--text);font-size:16px;font-family:'Nunito',sans-serif;outline:none;transition:border-color .2s;-webkit-appearance:none;}
.inp:focus{border-color:var(--accent);box-shadow:var(--ring);}
.inp::placeholder{color:var(--muted);}
select.inp{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%237A9A60' fill='none' stroke-width='2'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 16px center;padding-right:40px;}
.form-label{font-size:12px;font-weight:700;color:var(--muted);letter-spacing:1px;text-transform:uppercase;margin-bottom:8px;display:block;}
.form-group{margin-bottom:16px;}
textarea.inp{min-height:90px;resize:none;}
.inp-row{display:flex;gap:10px;align-items:flex-end;}
/* Teléfono angosto (22 dic, el de Luis mide 309 puntos): dos fechas lado a lado no caben y empujaban la pantalla de lado.
   Una fecha pide su ancho; si no caben las dos en el renglón, la segunda baja. Nada más cambia en un teléfono normal. */
.inp{min-width:0;max-width:100%;}
.screen input[type="file"]{max-width:100%;}
.screen input[type="date"].inp{min-width:150px;}
.screen input[type="month"].inp{min-width:200px;}
.screen div:has(> input[type="date"]),.screen div:has(> input[type="month"]){min-width:150px;}
.screen div:has(> input[type="date"] ~ input[type="date"]),.screen div:has(> div > input[type="date"]),.screen div:has(> div > input[type="month"]){flex-wrap:wrap;}
.screen div:has(> input[type="date"] ~ input[type="date"]){min-width:0;}
.pill-group{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;}
.pill{padding:10px 16px;border-radius:50px;border:1.5px solid var(--border);background:var(--card2);color:var(--muted);font-size:14px;font-weight:700;cursor:pointer;transition:all .15s;font-family:'Nunito',sans-serif;}
.pill.active{background:rgba(228,178,63,.15);border-color:var(--accent);color:var(--accent);}
/* Tarima chips para el pool de la corrida */
.tarima-chip{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 13px;border-radius:13px;border:1.5px solid var(--border);background:var(--card2);cursor:pointer;transition:all .15s;margin-bottom:7px;}
.tarima-chip:hover{border-color:var(--muted);}
.tarima-chip.sel{border-color:var(--accent);background:rgba(228,178,63,.09);}
.tarima-chip.corriendo{border-color:var(--accent);background:rgba(228,178,63,.16);box-shadow:0 0 0 1px var(--accent);}
.tarima-chip .tc-cod{font-family:'JetBrains Mono',monospace;font-weight:800;font-size:13px;color:var(--text);letter-spacing:.5px;}
.tarima-chip .tc-meta{font-size:11px;color:var(--muted);margin-top:1px;}
.tarima-chip .tc-saldo{font-size:15px;font-weight:800;color:var(--accent);white-space:nowrap;}
.tarima-chip.vacia .tc-saldo{color:var(--muted);}
.tc-badge{font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.7px;padding:2px 7px;border-radius:20px;background:var(--accent);color:#0b1407;}
/* Toggle deslizante */
.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:13px;background:var(--card2);border:1.5px solid var(--border);}
.toggle-row.on{border-color:var(--gold);background:rgba(228,178,63,.08);}
.tgl{position:relative;width:42px;height:24px;border-radius:20px;background:var(--border);transition:all .2s;flex-shrink:0;cursor:pointer;}
.tgl.on{background:var(--gold);}
.tgl::after{content:"";position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;transition:all .2s;}
.tgl.on::after{transform:translateX(18px);}
.option-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;}
.option-card{background:var(--card2);border:2px solid var(--border);border-radius:16px;padding:18px 12px;cursor:pointer;text-align:center;transition:all .15s;}
.option-card.chica{padding:8px 10px;border-radius:12px;display:grid;grid-template-columns:auto 1fr;column-gap:8px;align-items:center;text-align:left;}.option-card.chica .oc-icon{margin:0;grid-row:span 2;width:32px;height:32px;font-size:16px;}.option-card.chica .oc-sub{margin-top:0;}
.option-card.active{border-color:var(--accent);background:rgba(228,178,63,.08);}
.option-card:active{transform:scale(.96);}
.option-card .oc-icon{font-size:30px;display:block;margin-bottom:8px;}
.option-card .oc-label{font-size:13px;font-weight:700;color:var(--text);}
.option-card .oc-label,.option-card .oc-sub{display:block;}
.option-card .oc-sub{font-size:11px;color:var(--muted);margin-top:3px;}
.badge{display:inline-flex;align-items:center;padding:3px 10px;border-radius:50px;font-size:11px;font-weight:700;}
.badge-green{background:rgba(132,192,1,.12);color:var(--safe);border:1px solid rgba(132,192,1,.25);}
.badge-red{background:rgba(224,82,82,.12);color:var(--red);border:1px solid rgba(224,82,82,.25);}
.badge-gold{background:rgba(228,178,63,.12);color:var(--gold);border:1px solid rgba(228,178,63,.25);}
.badge-blue{background:rgba(74,159,212,.12);color:var(--blue);border:1px solid rgba(74,159,212,.25);}
.badge-gray{background:rgba(122,154,96,.08);color:var(--muted);border:1px solid rgba(122,154,96,.15);}
.alert{display:flex;gap:12px;padding:14px 16px;border-radius:14px;margin-bottom:10px;align-items:flex-start;}
.alert-red{background:rgba(224,82,82,.08);border:1px solid rgba(224,82,82,.2);}
.alert-gold{background:rgba(228,178,63,.08);border:1px solid rgba(228,178,63,.2);}
.alert-green{background:rgba(132,192,1,.08);border:1px solid rgba(132,192,1,.2);}
.alert-blue{background:rgba(74,159,212,.08);border:1px solid rgba(74,159,212,.2);}
.alert-icon{font-size:20px;flex-shrink:0;}
.alert-body{flex:1;}
.alert-title{font-size:13px;font-weight:800;margin-bottom:2px;}
.alert-red .alert-title{color:var(--red);}
.alert-gold .alert-title{color:var(--gold);}
.alert-green .alert-title{color:var(--safe);}
.alert-blue .alert-title{color:var(--blue);}
.alert-desc{font-size:12px;color:var(--muted);line-height:1.4;}
.list-item{display:flex;align-items:center;gap:14px;padding:14px 0;border-bottom:1px solid var(--border);}
.list-item:last-child{border-bottom:none;}
.li-icon{width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;background:rgba(228,178,63,.1);overflow:hidden;}
.li-icon img{width:100%;height:100%;object-fit:cover;border-radius:12px;}
.li-body{flex:1;min-width:0;}
/* Un nombre no se corta en una línea con puntos (22 dic: «MARIA GUADALU…», «Ajo 2026 …»): toma hasta tres renglones. */
.li-title{font-size:14px;font-weight:700;overflow:hidden;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;}
.li-sub{font-size:12px;color:var(--muted);margin-top:2px;}
.li-right{text-align:right;flex-shrink:0;}
.empezar-paso{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;padding:10px 0;border:none;border-top:1px solid var(--border);background:transparent;color:var(--text);font-family:inherit;text-align:left;cursor:pointer;}
.empezar-paso:first-of-type{border-top:none;}
/* «AgroGestión te pregunta»: una pregunta a la vez, con respuestas del tamaño de un dedo. */
.preg-texto{font-size:17px;font-weight:700;line-height:1.3;margin:8px 0 10px;}
.preg-dice{font-size:13px;margin:4px 0 2px;}
.preg-opciones{display:flex;flex-wrap:wrap;gap:8px;}
.preg-opciones.preg-columna{flex-direction:column;}
.preg-op{min-height:46px;padding:8px 14px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:inherit;font-size:15px;font-weight:600;text-align:left;cursor:pointer;}
.preg-op.preg-op-suave{background:transparent;font-weight:500;color:var(--muted);}
.preg-op.activa{border-color:var(--accent);color:var(--accent);background:transparent;}
.preg-op.preg-mes{min-width:58px;text-align:center;text-transform:capitalize;padding:6px 8px;}
.preg-op.preg-mes small{display:block;font-size:10px;font-weight:500;color:var(--muted);}
.preg-plegada{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;border:none;background:transparent;color:var(--text);font-family:inherit;font-size:14px;text-align:left;cursor:pointer;padding:0;}
.preg-plegada span:first-of-type{flex:1;}
.card.preg.preg-min{padding-top:8px;padding-bottom:8px;}
/* Las tarjetas que salen solas en el inicio se pueden quitar (✕) y volver a poner. La ✕ mide 40 px para el dedo y no hace más alta la tarjeta. */
.tarjeta-cab{display:flex;align-items:flex-start;gap:8px;margin-bottom:4px;}
.tarjeta-cab-tx{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 10px;}
.tarjeta-x{flex-shrink:0;width:40px;height:40px;margin:-10px -10px -10px 0;border:none;border-radius:50%;background:transparent;color:var(--muted);font-family:inherit;font-size:15px;line-height:1;cursor:pointer;}
.tarjeta-x:hover,.tarjeta-x:focus-visible{color:var(--text);background:var(--surface2);}
.preg-min-fila{display:flex;align-items:center;gap:2px;}
.preg-min-fila .preg-plegada{flex:1;min-width:0;width:auto;}
.preg-min-fila .tarjeta-x{margin:0 -10px 0 0;}
.deshacer.tarjeta-quitada{margin:0 0 14px;}
.mn-ir .mn-chip{margin-left:auto;}
.mn-volver .mn-tx{flex:1;}
.mn-volver .mn-s{white-space:normal;overflow:visible;}
.mn-quitadas .acc-tit{margin:12px 14px 4px;}
@media print{.tarjeta-x{display:none}}
.li-val{font-family:'Plus Jakarta Sans',sans-serif;font-size:14px;font-weight:700;color:var(--money);}
.li-val-sub{font-size:11px;color:var(--muted);}
/* ── Checador, credenciales y jornadas ── */
.chk-lugar{display:flex;flex-direction:column;gap:6px;margin-bottom:10px;}
.chk-cam{position:relative;width:100%;aspect-ratio:4/3;max-height:42vh;background:#000;border-radius:16px;overflow:hidden;border:1px solid var(--border);}
.chk-cam video{width:100%;height:100%;object-fit:cover;}
.chk-cam-falla{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:20px;text-align:center;color:#ddd;font-size:14px;}
.chk-voltear{position:absolute;right:10px;bottom:10px;padding:8px 12px;border-radius:50px;border:none;background:rgba(0,0,0,.6);color:#fff;font-family:'Nunito',sans-serif;font-size:12px;font-weight:700;cursor:pointer;}
.chk-aviso{margin:12px 0;padding:16px;border-radius:16px;text-align:center;border:2px solid var(--border);background:var(--card2);min-height:92px;display:flex;flex-direction:column;justify-content:center;}
.chk-aviso-t{font-family:'Plus Jakarta Sans',sans-serif;font-size:22px;font-weight:800;line-height:1.15;}
.chk-aviso-l{font-size:16px;font-weight:700;margin-top:4px;}
.chk-aviso.espera .chk-aviso-t{font-size:18px;color:var(--muted);}
.chk-aviso.espera .chk-aviso-l{font-size:13px;color:var(--muted);font-weight:600;}
.chk-aviso.entrada{border-color:var(--safe);background:rgba(132,192,1,.14);}
.chk-aviso.entrada .chk-aviso-l{color:var(--safe);}
.chk-aviso.salida{border-color:var(--blue);background:rgba(111,180,226,.14);}
.chk-aviso.salida .chk-aviso-l{color:var(--blue);}
.chk-aviso.aviso{border-color:var(--gold);background:rgba(228,178,63,.12);}
.chk-aviso.mal{border-color:var(--red);background:rgba(227,100,100,.12);}
.msj-fila{display:flex;gap:12px;align-items:center;width:100%;text-align:left;padding:10px 4px;background:none;border:none;border-bottom:1px solid var(--border-soft);color:var(--text);cursor:pointer;font:inherit;}
.msj-avatar{flex:none;width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;background:rgba(132,192,1,.16);color:var(--brand);}
.msj-avatar.grupo{background:rgba(228,178,63,.14);color:var(--accent);}
.msj-avatar.asistente{background:rgba(88,166,222,.16);background:color-mix(in srgb,var(--blue) 18%,transparent);color:var(--blue);}
.msj-sello{margin-left:8px;font-size:10.5px;font-weight:800;letter-spacing:.3px;text-transform:uppercase;color:var(--blue);border:1px solid color-mix(in srgb,var(--blue) 45%,transparent);border-radius:8px;padding:1px 6px;vertical-align:middle;}
.msj-conv-asistente{background:color-mix(in srgb,var(--blue) 6%,transparent);border-radius:12px;border-bottom:1px solid var(--border);padding-left:8px;padding-right:8px;margin-bottom:4px;}
.msj-bienvenida{margin:14px auto 10px;max-width:420px;padding:14px;border-radius:14px;border:1px solid color-mix(in srgb,var(--blue) 30%,var(--border));background:color-mix(in srgb,var(--blue) 8%,var(--surface));font-size:13.5px;line-height:1.4;display:flex;flex-direction:column;gap:7px;text-align:center;}
.msj-bienvenida i{color:var(--muted);font-size:13px;}
.msj-avatar.chico{width:36px;height:36px;font-size:15px;}
.msj-fila-medio{flex:1;min-width:0;}
.msj-fila-t{font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.msj-fila-s{font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px;}
.msj-fila-der{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:11px;color:var(--muted);}
.msj-nuevos{min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:var(--brand);color:#0C1207;font-weight:800;font-size:11px;display:inline-flex;align-items:center;justify-content:center;}
.msj-fab{position:fixed;right:max(20px,calc(50% - 220px));bottom:calc(154px + env(safe-area-inset-bottom));width:52px;height:52px;border-radius:50%;border:none;background:var(--brand);color:#0C1207;font-size:24px;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow-lg);z-index:45;cursor:pointer;}
.msj-pantalla{position:fixed;top:0;left:0;right:0;margin:0 auto;width:100%;max-width:480px;height:100vh;height:100dvh;min-height:0;z-index:70;display:flex;flex-direction:column;background:var(--bg);color:var(--text);overflow:hidden;}
.msj-cabeza{flex:none;display:flex;align-items:center;gap:8px;padding:8px 8px;padding-top:calc(8px + env(safe-area-inset-top));background:var(--surface);border-bottom:1px solid var(--border);}
.msj-cabeza h2{font-family:'Plus Jakarta Sans',sans-serif;font-size:16px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.msj-cabeza-medio{flex:1;min-width:0;background:none;border:none;color:inherit;text-align:left;font:inherit;cursor:pointer;padding:2px 0;}
.msj-cabeza-s{font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.msj-ico{flex:none;width:40px;height:40px;border-radius:50%;border:none;background:none;color:var(--text);font-size:21px;display:flex;align-items:center;justify-content:center;cursor:pointer;}
.msj-ico:active{background:var(--card2);}
.msj-ico.fuerte{background:var(--accent);color:#0C1207;}
.msj-ico.rojo{background:var(--red);color:#fff;}
.msj-pend{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 14px;background:rgba(228,178,63,.10);border:none;border-bottom:1px solid var(--border);color:var(--gold);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;width:100%;text-align:left;}
.msj-hilo{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:8px 10px 10px;position:relative;}
.msj-dia{display:flex;justify-content:center;margin:10px 0 8px;position:sticky;top:0;z-index:2;pointer-events:none;}
.msj-dia span{background:var(--surface);border:1px solid var(--border);color:var(--muted);font-size:11.5px;font-weight:700;padding:3px 12px;border-radius:12px;}
.msj-corte{display:flex;justify-content:center;margin:10px 0;}
.msj-corte span{background:rgba(132,192,1,.14);color:var(--brand);font-size:12px;font-weight:800;padding:4px 14px;border-radius:12px;}
.msj-renglon{display:flex;margin:2px 0;}
.msj-renglon.mio{justify-content:flex-end;}
.msj-renglon.junto{margin-top:1px;}
.msj-renglon:not(.junto){margin-top:8px;}
.msj-burbuja{max-width:84%;min-width:84px;padding:7px 10px 5px;border-radius:14px;border-top-left-radius:4px;background:var(--surface);border:1px solid var(--border);box-shadow:var(--shadow);overflow-wrap:anywhere;}
.msj-burbuja.mio{border-top-left-radius:14px;border-top-right-radius:4px;background:var(--card2);background:color-mix(in srgb,var(--brand) 20%,var(--surface));border-color:color-mix(in srgb,var(--brand) 32%,var(--border));border-left-width:1px;}
.msj-burbuja.asistente{background:var(--card2);background:color-mix(in srgb,var(--blue) 12%,var(--surface));border-color:color-mix(in srgb,var(--blue) 30%,var(--border));border-left-width:1px;}
.msj-burbuja.ancha{width:84%;}
.msj-quien{font-size:12.5px;font-weight:800;color:var(--accent);margin-bottom:2px;}
.msj-burbuja.asistente .msj-quien{color:var(--blue);}
.msj-texto{font-size:15px;line-height:1.35;white-space:pre-line;}
.msj-cita{border-left:3px solid var(--accent);background:rgba(0,0,0,.14);border-radius:6px;padding:4px 8px;font-size:12.5px;color:var(--muted);margin-bottom:4px;}
.msj-nota{font-size:12px;color:var(--muted);margin-top:3px;}
.msj-pie{display:flex;justify-content:flex-end;align-items:center;gap:4px;font-size:10.5px;color:var(--muted);margin-top:2px;}
.msj-palomitas{display:inline-flex;align-items:center;gap:4px;border:0;background:transparent;color:var(--muted);font-size:10.5px;padding:8px 2px 8px 6px;margin:-8px 0;min-height:32px;cursor:pointer;letter-spacing:-1px}
.msj-palomitas span + span{letter-spacing:0}
.msj-palomitas.leido{color:var(--blue)}
.msj-quien{font-size:12px;line-height:1.45;text-align:left}
.msj-img{display:block;max-width:100%;max-height:280px;border-radius:10px;margin:2px 0 4px;cursor:pointer;object-fit:cover;}
.msj-doc{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;margin:2px 0 4px;border-radius:10px;border:1px solid var(--border);background:rgba(0,0,0,.12);color:var(--text);font:inherit;font-size:13.5px;text-align:left;cursor:pointer;}
.msj-doc b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;}
.msj-audio{display:block;width:230px;max-width:100%;height:40px;margin:2px 0 4px;}
.msj-prop-chip{display:flex;align-items:center;gap:6px;width:100%;margin-top:5px;padding:5px 9px;border-radius:9px;border:1px solid var(--border);background:rgba(0,0,0,.12);color:var(--muted);font:inherit;font-size:12px;font-weight:700;text-align:left;cursor:pointer;}
.msj-prop-chip.espera{color:var(--gold);border-color:rgba(228,178,63,.3);}
.msj-prop-chip.listo{color:var(--safe);}
.msj-prop-chip span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.msj-pregunta{font-size:12.5px;color:var(--gold);margin-top:4px;font-weight:700;}
.msj-abajo{position:absolute;right:14px;bottom:76px;width:40px;height:40px;border-radius:50%;border:1px solid var(--border);background:var(--surface);color:var(--text);font-size:19px;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow-lg);z-index:3;cursor:pointer;}
.msj-barra{flex:none;background:var(--surface);border-top:1px solid var(--border);padding:6px 6px;padding-bottom:calc(6px + env(safe-area-inset-bottom));}
.msj-barra-fila{display:flex;align-items:flex-end;gap:4px;}
.msj-caja{flex:1;min-width:0;resize:none;border:1px solid var(--border);background:var(--card2);color:var(--text);border-radius:20px;padding:9px 14px;font:inherit;font-size:16px;line-height:1.3;max-height:120px;outline:none;}
.msj-caja:focus{border-color:var(--accent);}
.msj-prev{display:flex;align-items:center;gap:8px;padding:4px 6px 8px;font-size:13px;}
.msj-prev img{height:56px;border-radius:8px;}
.msj-prev .msj-prev-n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.msj-grabando{flex:1;display:flex;align-items:center;gap:8px;padding:0 10px;height:40px;font-weight:800;color:var(--red);}
.msj-grabando i{width:10px;height:10px;border-radius:50%;background:var(--red);animation:msjLate 1s infinite;}
@keyframes msjLate{50%{opacity:.25;}}
.msj-adj{display:flex;gap:8px;padding:4px 6px 8px;}
.msj-adj button{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 4px;border-radius:12px;border:1px solid var(--border);background:var(--card2);color:var(--text);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;}
.msj-adj button .ic{font-size:22px;color:var(--accent);}
.msj-opcion{display:flex;align-items:center;gap:12px;width:100%;padding:13px 4px;background:none;border:none;border-bottom:1px solid var(--border-soft);color:var(--text);font:inherit;font-size:15px;font-weight:700;text-align:left;cursor:pointer;}
.msj-opcion .ic{font-size:20px;color:var(--accent);}
.msj-visor{position:fixed;inset:0;z-index:95;background:rgba(0,0,0,.94);display:flex;align-items:center;justify-content:center;}
.msj-visor img{max-width:100%;max-height:100%;object-fit:contain;}
.msj-visor button{position:absolute;top:calc(10px + env(safe-area-inset-top));right:10px;width:42px;height:42px;border-radius:50%;border:none;background:rgba(255,255,255,.14);color:#fff;font-size:22px;cursor:pointer;}
.msj-solo{flex:none;padding:10px 14px;text-align:center;font-size:12.5px;color:var(--muted);background:var(--surface);border-top:1px solid var(--border);}
@media (min-width:900px){.msj-pantalla{max-width:760px;border-left:1px solid var(--border);border-right:1px solid var(--border);}.msj-burbuja{max-width:68%;}.msj-burbuja.ancha{width:68%;}.msj-pantalla .modal-sheet{max-width:560px;}}
.chat-pregunta{padding:8px;border-radius:10px;background:var(--card2);}
.chk-toca{margin-top:10px;padding-top:10px;border-top:1px solid var(--border);text-align:left;}
.chk-toca-t{font-size:13px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;}
.chk-toca-l{font-size:16px;font-weight:600;line-height:1.3;margin-top:4px;color:var(--text);}
.chk-pin-caja{height:48px;border:1.5px solid var(--border);border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:26px;letter-spacing:8px;margin-bottom:8px;background:var(--card2);}
.chk-teclas{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
.chk-teclas button{height:58px;border-radius:14px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-family:'Plus Jakarta Sans',sans-serif;font-size:24px;font-weight:700;cursor:pointer;}
.chk-teclas button:active{transform:scale(.97);}
.chk-teclas button.sec{font-size:14px;color:var(--muted);}
.chk-teclas button.ok{font-size:16px;background:var(--accent);border-color:var(--accent);color:#0a1405;}
.chk-teclas button.ok:disabled{opacity:.4;}
.stat-row.chk-tres{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
.stat-row.chk-tres .stat-card{min-width:0;padding:12px 10px;}
.qr svg{width:100%;height:100%;display:block;}
.cred-hoja{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:6px;}
.cred{background:#fff;color:#1a1a1a;border:2px solid #1f3a1e;border-radius:10px;padding:12px 8px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px;page-break-inside:avoid;break-inside:avoid;}
.cred img{width:34px;height:34px;object-fit:contain;}
.cred-emp{font-size:10px;letter-spacing:1.5px;color:#555;font-weight:700;}
.cred-nom{font-size:15px;font-weight:800;color:#1f3a1e;line-height:1.15;margin-top:4px;}
.cred-cat{font-size:11px;color:#666;text-transform:capitalize;}
.deshacer{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 12px 0;padding:8px 12px;border:1px solid var(--border);border-radius:12px;background:var(--card2);font-size:13px;}.deshacer span{flex:1;min-width:140px;}
@media print{.deshacer{display:none}}
.hoy-fila{display:flex;gap:12px;padding:9px 0;border-top:1px solid var(--border-soft);}.hoy-t{width:96px;flex-shrink:0;font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.4px;padding-top:2px;}.hoy-d{flex:1;min-width:0;font-size:14px;font-weight:700;}.hoy-d .text-xs{font-weight:400;margin-top:2px;}
.falta-fila{padding:10px 0;border-top:1px solid var(--border-soft);}.falta-nombre{margin-bottom:6px;font-size:14px;}
.pin-hoja{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;}.pin-tira{border:1.5px dashed var(--border);border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:2px;}.pin-tira b{font-size:24px;letter-spacing:4px;}.pin-tira small{font-size:10px;color:var(--muted);}
@media print{.pin-hoja{grid-template-columns:repeat(3,1fr);gap:5mm;padding:8mm;}.pin-tira{color:#000;border-color:#000;}.pin-tira small{color:#333;}}
@media print{.cred-hoja{grid-template-columns:repeat(3,1fr);gap:6mm;padding:8mm;}.cred{border-width:1.5px;}}
.jor-fila{width:100%;display:flex;align-items:center;gap:12px;padding:11px 2px;background:transparent;border:none;border-top:1px solid var(--border-soft);color:var(--text);font-family:'Nunito',sans-serif;text-align:left;cursor:pointer;}
.card-title + .jor-fila,.text-xs + .jor-fila{border-top:none;}
.jor-punto{width:10px;height:10px;border-radius:50%;flex-shrink:0;background:var(--muted);}
.jor-punto.verde{background:var(--safe);}.jor-punto.ambar{background:var(--gold);}.jor-punto.vacio{background:transparent;border:1.5px solid var(--muted);}
.jor-etq{font-size:10px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:var(--gold);border:1px solid var(--gold);border-radius:50px;padding:2px 7px;flex-shrink:0;}
.jor-marca{padding:10px 0;border-top:1px solid var(--border-soft);font-size:14px;}
.card-title + .jor-marca{border-top:none;}
.jor-acc{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;}
.jor-acc button{padding:7px 12px;border-radius:50px;border:1.5px solid var(--border);background:transparent;color:var(--text);font-family:'Nunito',sans-serif;font-size:12px;font-weight:700;cursor:pointer;}
/* ── Cuadrillas y mano de obra ── */
.rep-fichas{display:flex;flex-wrap:wrap;gap:8px;}
.rep-ficha{display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:9px 12px;border-radius:12px;border:1.5px solid var(--border);background:var(--card2);color:var(--text);font-family:'Nunito',sans-serif;cursor:pointer;text-align:left;min-height:46px;}
.rep-ficha.on{border-color:var(--accent);background:rgba(228,178,63,.14);}
.rep-nom{font-size:13px;font-weight:800;line-height:1.15;}
.rep-hr{font-size:11px;color:var(--muted);}
.rep-barra{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(74px + env(safe-area-inset-bottom));width:calc(100% - 24px);max-width:456px;z-index:60;background:var(--surface);border:1.5px solid var(--accent);border-radius:18px;padding:14px;box-shadow:0 10px 40px rgba(0,0,0,.45);}
.dj-fila{display:grid;grid-template-columns:1fr 96px 70px;gap:8px;align-items:center;margin-bottom:6px;font-size:13px;font-weight:700;}
.dj-fila .inp{padding:10px 12px;}
.dj-parejo{display:flex;gap:8px;align-items:flex-start;font-size:13px;margin-bottom:6px;}
.mo-dos{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid var(--border-soft);}
.mo-cab{width:100%;display:flex;align-items:center;gap:10px;background:transparent;border:none;color:var(--text);font-family:'Nunito',sans-serif;text-align:left;cursor:pointer;padding:0;}
.mo-act{display:grid;grid-template-columns:1fr auto auto;gap:12px;align-items:center;padding:9px 0;border-top:1px solid var(--border-soft);font-size:14px;}
.mo-cab + .mo-act{margin-top:12px;}
/* ── Menú y accesos del inicio ── */
.acc-link{background:transparent;border:none;color:var(--accent);font-family:'Nunito',sans-serif;font-size:13px;font-weight:700;cursor:pointer;padding:6px 4px;}
.acc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
.acc{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 6px 12px;background:var(--card2);border:1px solid var(--border);border-radius:14px;cursor:pointer;color:var(--text);font-family:'Nunito',sans-serif;min-height:92px;}
.acc:active{transform:scale(.97);}
.acc-ic{font-size:22px;color:var(--accent);display:flex;}
.acc-n{font-size:12px;font-weight:700;line-height:1.2;text-align:center;}
.acc-tit{font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:var(--muted);margin:18px 0 4px;}
.acc-todo{width:100%;margin-top:14px;padding:12px;background:transparent;border:1px dashed var(--border);border-radius:12px;color:var(--text);font-family:'Nunito',sans-serif;font-size:13px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;}
.mn-hoja{padding-bottom:calc(24px + env(safe-area-inset-bottom));min-height:70vh;}
.barra-app{display:flex;align-items:center;gap:10px;padding:9px 16px;padding-top:calc(9px + env(safe-area-inset-top));background:var(--surface);border-bottom:1px solid var(--border);font-size:13px;color:var(--muted);min-height:48px;position:sticky;top:0;z-index:50;transition:transform .22s ease;}
.barra-app.oculta{transform:translateY(-100%);}
.barra-app-logo{width:28px;height:28px;border-radius:7px;object-fit:contain;flex:none;}
.barra-app-marca{font-weight:800;font-size:16px;color:var(--text);letter-spacing:.2px;flex:none;}
.barra-app-quien{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.barra-app-estado{flex:none;display:flex;align-items:center;gap:5px;font-weight:700;}
.barra-app-lupa{flex:none;width:40px;height:40px;margin:-6px -8px -6px 0;display:flex;align-items:center;justify-content:center;background:none;border:none;border-radius:50%;color:var(--text);font-size:20px;cursor:pointer;}
.barra-app-lupa:active{background:var(--card2);}
.barra-app-punto{width:9px;height:9px;border-radius:50%;background:var(--safe);}
.barra-app-estado.aviso{color:var(--gold);} .barra-app-estado.aviso .barra-app-punto{background:var(--gold);}
.barra-app-estado.mal{color:var(--red);} .barra-app-estado.mal .barra-app-punto{background:var(--red);}
@media (display-mode: standalone){
  .app::before{content:"";position:fixed;top:0;left:0;right:0;height:env(safe-area-inset-top,0px);background:var(--surface);z-index:60;}
}
/* LO QUE VA PEGADO ARRIBA (14 dic, tras verlo Luis en su teléfono). .screen tiene su propio desborde y no se
   desliza: lo que está DENTRO de ella no se pega a la ventana, y un top distinto de cero ahí lo EMPUJA hacia abajo
   (el título tapaba lo de abajo y quedaba un hueco arriba). Por eso el título de la pantalla (.top-bar) se queda en
   top:0 y sólo se pegan las piezas que viven fuera de .screen: la barra, la franja de la vista y las pestañas de
   la familia en el teléfono (.fam.fija), cada una debajo de la anterior. */
.fam.fija{top:calc(env(safe-area-inset-top,0px) + var(--barra-alto,0px) + var(--vista-alto,0px));transition:top .22s ease;z-index:45;padding:0 4px;background:var(--surface);border-bottom:1px solid var(--border);box-shadow:0 8px 14px -12px rgba(0,0,0,.7);}
.fam.fija .fam-n{display:none;}
.fam.fija .fam-tira{gap:0;padding-right:22px;-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 26px),transparent);}
.fam.fija .fam-p{flex:1 0 auto;min-height:46px;padding:11px 13px 10px;font-size:14.5px;text-align:center;color:var(--text);opacity:.7;}
.fam.fija .fam-p.on{opacity:1;color:var(--accent);}
.ancla-de-forma{scroll-margin-top:calc(env(safe-area-inset-top,0px) + var(--barra-alto,0px) + var(--vista-alto,0px) + 54px);}
.mn-dentro{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;padding:0 8px 10px 52px;}
.mn-dentro button{min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-family:'Nunito',sans-serif;font-size:13px;font-weight:700;cursor:pointer;}
.mn-dentro button.on{border-color:var(--accent);color:var(--accent);}
.franja-vista{position:sticky;top:calc(env(safe-area-inset-top,0px) + var(--barra-alto,0px));z-index:60;display:flex;align-items:center;gap:10px;min-height:40px;box-sizing:border-box;padding:4px 12px;background:var(--gold);color:#1b1b1b;font-size:12.5px;font-weight:700;transition:top .22s ease;}
.franja-vista span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.franja-vista button{flex:none;min-height:32px;padding:0 12px;border-radius:8px;border:1px solid rgba(0,0,0,.35);background:rgba(255,255,255,.55);color:#1b1b1b;font-weight:800;font-size:12.5px;cursor:pointer;}
.ver-como{border:1px dashed var(--border);border-radius:12px;padding:10px 12px;}
.ver-como-ops{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}
.instalar-btn{width:100%;min-height:44px;display:flex;align-items:center;justify-content:center;gap:8px;border:1px solid var(--border);border-radius:12px;font-size:13px;}
.instalar-pasos{margin:8px 0 0;padding:10px 12px 10px 30px;border:1px solid var(--border);border-radius:12px;font-size:13px;line-height:1.5;color:var(--text);}
.instalar-pasos li{margin-bottom:4px;}
.mn-ayuda{font-size:12px;color:var(--muted);line-height:1.45;margin:0 2px 12px;}
.parcela-acciones{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;}
.parcela-acciones .btn{min-height:46px;justify-content:center;}
.parcela-filtros{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;}
.parcela-filtros button{min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-family:'Nunito',sans-serif;font-size:13px;font-weight:700;cursor:pointer;}
.parcela-filtros button.on{border-color:var(--accent);color:var(--accent);}
.parcela-renglon{padding:8px 0;border-top:1px solid var(--border-soft);}
/* La hoja en PDF (Luis, 18 dic): en pantalla, a todo lo ancho como vista previa; al imprimir, sólo ella, tamaño carta. */
.hoja-capa{position:fixed;inset:0;z-index:4000;background:#e9ece6;overflow:auto;padding:max(12px,env(safe-area-inset-top)) 10px 24px;}
.hoja-barra{display:flex;justify-content:space-between;gap:8px;max-width:816px;margin:0 auto 6px;position:sticky;top:0;z-index:1;}
.hoja-barra .btn-outline{background:#fff;color:#1d221c;border-color:#8a9186;}
.hoja-ayuda{max-width:816px;margin:0 auto 10px;font-size:12px;color:#4a5246;}
.hoja-pdf{max-width:816px;margin:0 auto;background:#fff;color:#1d221c;padding:28px 30px;box-shadow:0 2px 10px rgba(0,0,0,.12);font-size:12px;line-height:1.35;}
.hoja-enc{display:flex;gap:14px;align-items:center;border-bottom:3px solid #1f3a1e;padding-bottom:10px;margin-bottom:14px;}
.hoja-logo{width:62px;height:62px;object-fit:contain;flex:none;}
.hoja-enc-txt{flex:1;min-width:0;}
.hoja-marca{font-weight:800;letter-spacing:.12em;font-size:11px;color:#1f3a1e;}
.hoja-titulo{font-size:20px;margin:2px 0;color:#1f3a1e;font-weight:800;}
.hoja-periodo{font-size:12px;color:#4a5246;}
.hoja-emitido{font-size:10px;color:#5e665a;text-align:right;flex:none;max-width:34%;}
.hoja-sec{margin:14px 0;break-inside:avoid-page;}
.hoja-sec h2{font-size:13px;color:#1f3a1e;margin:0 0 6px;padding-bottom:3px;border-bottom:1px solid #c9d2c4;text-transform:uppercase;letter-spacing:.05em;}
.hoja-sec.sub h2{text-transform:none;letter-spacing:0;font-size:12.5px;border-bottom-style:dotted;}
.hoja-tabla{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;}
.hoja-tabla th{background:#1f3a1e;color:#fff;font-weight:700;text-align:left;padding:5px 6px;font-size:10.5px;}
.hoja-tabla td{padding:4px 6px;border-bottom:1px solid #e3e8df;vertical-align:top;}
.hoja-tabla tbody tr:nth-child(even) td{background:#f5f7f3;}
.hoja-tabla .num{text-align:right;white-space:nowrap;}
.hoja-tabla tr.subtotal td{font-weight:700;background:#eaf0e6;}
.hoja-tabla tfoot td{font-weight:800;border-top:2px solid #1f3a1e;border-bottom:0;background:#fff;}
.hoja-tabla.para-firmar tbody td{height:34px;vertical-align:middle;background:#fff !important;border-bottom:1px solid #9aa895;}
.hoja-tabla.para-firmar th:last-child{width:36%;}
.hoja-nota{font-size:10.5px;color:#4a5246;margin:5px 0 0;}
.hoja-pie{margin-top:18px;padding-top:8px;border-top:1px solid #c9d2c4;font-size:9.5px;color:#5e665a;}
.hoja-pie p{margin:3px 0;}
@media (max-width:600px){.hoja-pdf{padding:16px 12px;font-size:11px;}.hoja-tabla th,.hoja-tabla td{padding:3px 4px;}.hoja-emitido{display:none;}.hoja-titulo{font-size:17px;}}
@media print{
  @page{size:letter;margin:12mm;}
  body.con-hoja > *:not(.hoja-capa){display:none !important;}
  body.con-hoja .hoja-capa, body.con-hoja .hoja-capa *{visibility:visible !important;}
  body.con-hoja .hoja-capa{position:static;inset:auto;overflow:visible;background:#fff;padding:0;}
  body.con-hoja .hoja-barra, body.con-hoja .hoja-ayuda{display:none !important;}
  body.con-hoja .hoja-pdf{max-width:none;box-shadow:none;padding:0;font-size:10.5px;}
  body.con-hoja .hoja-emitido{display:block;}
  .hoja-tabla thead{display:table-header-group;}
  .hoja-tabla tr{break-inside:avoid;}
  .hoja-tabla th, .hoja-tabla tbody tr:nth-child(even) td, .hoja-tabla tr.subtotal td{-webkit-print-color-adjust:exact;print-color-adjust:exact;}
}
.boton-pdf{flex:none;}
.dis-fila{display:flex;justify-content:space-between;align-items:center;width:100%;background:none;border:0;border-bottom:1px solid var(--border);padding:8px 0;min-height:40px;color:var(--text);cursor:pointer;font:inherit;}
.dis-opciones{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;}
.dis-chip{min-height:36px;border:1px solid var(--border);background:var(--card);color:var(--text);border-radius:18px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;}
.dis-chip.on{background:var(--accent);border-color:var(--accent);color:#fff;}
.chip-txt,.chip-x{background:none;border:0;color:inherit;font:inherit;padding:0;cursor:pointer;}
.dis-grupo{border-bottom:1px solid var(--border);padding:2px 0;}
.ciclo-cabeza{display:flex;justify-content:space-between;gap:8px;width:100%;background:none;border:0;padding:4px 0;min-height:40px;color:var(--text);font:inherit;font-size:14px;text-align:left;cursor:pointer;}
.ciclo-cabeza:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ciclo-detalle{margin-top:4px;display:flex;flex-direction:column;gap:3px;}
.ciclo-parcelas{margin-top:4px;padding-left:8px;border-left:2px solid var(--border-soft);display:flex;flex-direction:column;gap:2px;}
.ciclos-cultivo + .ciclos-cultivo{margin-top:10px;}
.bn-registrar .bn-mas{display:flex;align-items:center;justify-content:center;width:38px;height:38px;margin-top:-6px;border-radius:50%;background:var(--accent);color:var(--bg);font-size:26px;font-weight:800;line-height:1;box-shadow:0 3px 10px rgba(0,0,0,.25);}
.bn-registrar .bn-label{color:var(--accent);font-weight:800;}
.eldia-hub{display:flex;flex-direction:column;gap:10px;}
.eldia-ir{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:14px;border-radius:16px;border:1px solid var(--border);background:var(--card);color:var(--text);cursor:pointer;font-family:'Nunito',sans-serif;}
.eldia-ir.principal{border-color:var(--accent);}
.eldia-ic{display:flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:12px;background:var(--card2);color:var(--accent);flex:0 0 auto;}
.eldia-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}
.eldia-n{font-weight:800;font-size:15.5px;}
.eldia-s{font-size:13px;color:var(--muted);}
.eldia-fl{font-size:22px;color:var(--muted);}
.eldia-otras{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}
.eldia-otras button{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-family:'Nunito',sans-serif;font-size:13.5px;font-weight:700;cursor:pointer;}
.pos-mas{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px;padding:8px;}
.pos-mas button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;min-height:52px;padding:8px 12px;border-radius:12px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-family:'Nunito',sans-serif;cursor:pointer;}
.pos-mas button b{font-size:14.5px;}
.pos-mas button span{font-size:12px;color:var(--muted);}
.pos-mas button.on{border-color:var(--accent);}
.mn-sec + .mn-sec{border-top:1px solid var(--border-soft);margin-top:2px;}
.mn-st{font-family:'Plus Jakarta Sans',sans-serif;font-size:11.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--accent);padding:12px 14px 2px;}
.lat-st{font-family:'Nunito',sans-serif;font-size:11px;font-weight:800;color:var(--muted);padding:8px 14px 2px;opacity:.85;}
.mn-grupo{border:1px solid var(--border);border-radius:14px;margin-bottom:8px;overflow:hidden;background:var(--card2);}
.mn-cab{width:100%;display:flex;align-items:center;gap:12px;padding:14px;background:transparent;border:none;color:var(--text);font-family:'Nunito',sans-serif;cursor:pointer;text-align:left;}
.mn-cab-fila{display:flex;align-items:center;}
.mn-cab-fila .mn-cab{flex:1;min-width:0;}
.mn-grupo.escondido{opacity:.55;border-style:dashed;}
.enf-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.enf{display:flex;flex-direction:column;gap:3px;text-align:left;padding:12px;background:var(--card2);border:1.5px solid var(--border);border-radius:12px;color:var(--text);font-family:'Nunito',sans-serif;cursor:pointer;}
.enf.on{border-color:var(--accent);background:rgba(228,178,63,.08);}
.enf-n{font-size:14px;font-weight:800;}
.enf-s{font-size:11px;color:var(--muted);line-height:1.3;}
.mn-gn{flex:1;font-size:15px;font-weight:800;}
.mn-cu{font-size:12px;color:var(--muted);font-weight:700;}
.mn-fl{width:18px;text-align:center;font-size:18px;color:var(--muted);line-height:1;}
.mn-ic{font-size:20px;color:var(--accent);display:flex;flex-shrink:0;width:24px;justify-content:center;}
.mn-fila{display:flex;flex-wrap:wrap;align-items:center;gap:4px;border-top:1px solid var(--border-soft);padding-right:6px;}
.acc-tit + .mn-fila{border-top:none;}
.mn-fila.aqui{background:rgba(228,178,63,.07);}
.mn-ir{flex:1;min-width:0;display:flex;align-items:center;gap:12px;padding:11px 8px 11px 14px;background:transparent;border:none;color:var(--text);font-family:'Nunito',sans-serif;cursor:pointer;text-align:left;}
.mn-tx{display:flex;flex-direction:column;min-width:0;}
.mn-n{font-size:14px;font-weight:700;}
.mn-s{font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.mn-pin{width:40px;height:40px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:transparent;border:none;color:var(--muted);opacity:.6;font-size:19px;cursor:pointer;border-radius:10px;}
.mn-pin.on{color:var(--accent);opacity:1;}
.mn-pin.on .ic{fill:currentColor;}
.mn-pin:disabled{opacity:.2;cursor:default;}
.mn-chip{flex-shrink:0;padding:6px 10px;border-radius:50px;border:1.5px solid var(--border);background:transparent;color:var(--muted);font-family:'Nunito',sans-serif;font-size:11px;font-weight:800;cursor:pointer;}
.mn-chip.on{background:var(--accent);border-color:var(--accent);color:#0a1405;}
.bn-item .bn-label{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.tabs-pill{display:flex;gap:6px;overflow-x:auto;padding:0 20px 12px;scrollbar-width:none;}
.tabs-pill::-webkit-scrollbar{display:none;}
.mp-pagina{position:fixed;inset:0;z-index:800;background:#0b0f08;display:flex;flex-direction:column;}
.mp-mapa{position:absolute;inset:0;background:#0b0f08;}
.mp-arriba{position:absolute;top:0;left:0;right:0;z-index:1000;padding:calc(10px + env(safe-area-inset-top)) 10px 0;display:flex;flex-direction:column;gap:8px;pointer-events:none;}
.mp-arriba>*{pointer-events:auto;}
.mp-barra{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:18px;background:color-mix(in srgb,var(--surface) 86%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid var(--border);box-shadow:0 8px 28px rgba(0,0,0,.35);color:var(--text);}
.mp-titulo{font-family:'Syne',sans-serif;font-weight:800;font-size:16px;line-height:1.1;}
.mp-sub{font-size:12px;color:var(--muted);line-height:1.25;}
/* Teléfono angosto (309 puntos): que quepan el título y cuántas parcelas tienen límite, sin cortarse. */
@media(max-width:360px){.mp-barra{gap:6px;padding:7px 8px;}.mp-barra .mp-boton{width:38px;height:38px;}.mp-titulo{font-size:15px;}}
.mp-vistas{overflow:visible;gap:6px;}
.mp-vistas .mp-pildora{flex:1 1 0;min-width:0;padding:8px 4px;text-align:center;overflow:hidden;text-overflow:ellipsis;}
.mp-pagina .leaflet-bottom.leaflet-left .leaflet-control-scale{margin-bottom:22px;}
.mp-boton{width:42px;height:42px;flex-shrink:0;border-radius:14px;border:1px solid var(--border);background:color-mix(in srgb,var(--surface) 90%,transparent);color:var(--text);font-size:19px;display:flex;align-items:center;justify-content:center;cursor:pointer;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);}
.mp-boton:disabled{opacity:.5;}
.mp-boton.mp-plano{border:none;background:transparent;backdrop-filter:none;}
.mp-pildoras,.mp-fila{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
.mp-pildoras{flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px;scrollbar-width:none;}
.mp-pildora{padding:8px 14px;border-radius:50px;border:1px solid var(--border);background:color-mix(in srgb,var(--surface) 88%,transparent);color:var(--text);font-size:13px;font-weight:700;font-family:'Nunito',sans-serif;white-space:nowrap;cursor:pointer;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);}
.mp-pildora.activa{background:var(--accent);border-color:var(--accent);color:#0a1405;}
.mp-pildora:disabled{opacity:.45;}
/* Dentro de una hoja el fondo ya es liso: sin desenfoque. Con una lista larga (24 parcelas, 48 botones) el teléfono dejaba la hoja en blanco al deslizar. */
.mp-hoja .mp-pildora{backdrop-filter:none;-webkit-backdrop-filter:none;background:var(--surface);}
.mp-hoja .mp-pildora.activa{background:var(--accent);}
.mp-renglon span.mp-fila{flex-direction:row;flex-shrink:0;gap:6px;}
.mp-renglon .mp-pildora{padding:8px 11px;}
.mp-aviso,.mp-dice{padding:10px 14px;border-radius:14px;font-size:13px;line-height:1.35;background:color-mix(in srgb,var(--surface) 92%,transparent);border:1px solid var(--accent);color:var(--text);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);}
.mp-dice{border-color:var(--border);cursor:pointer;}
.mp-flotan{position:absolute;right:10px;bottom:calc(150px + env(safe-area-inset-bottom));z-index:1000;display:flex;flex-direction:column;gap:8px;}
.mp-hoja{position:absolute;left:0;right:0;bottom:0;z-index:1001;max-height:54vh;overflow-y:auto;padding:14px 16px calc(16px + env(safe-area-inset-bottom));background:var(--surface);color:var(--text);border-top:1px solid var(--border);border-radius:22px 22px 0 0;box-shadow:0 -12px 36px rgba(0,0,0,.4);}
.mp-hoja.mp-cerrada{padding-top:6px;padding-bottom:calc(8px + env(safe-area-inset-bottom));}
.mp-hoja.mp-chica{max-height:70vh;}
.mp-asa{width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 2px;background:transparent;border:none;color:var(--text);font-size:14px;font-weight:700;font-family:'Nunito',sans-serif;cursor:pointer;text-align:left;}
.mp-hoja-titulo{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:6px;}
.mp-nota{font-size:12px;color:var(--muted);line-height:1.4;margin:6px 0;}
.mp-ojo{font-size:13px;line-height:1.4;padding:8px 10px;border-radius:12px;border:1px solid var(--gold);color:var(--text);margin:6px 0;display:flex;flex-direction:column;align-items:flex-start;}
.mp-cabeza{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:8px;}
.mp-nombre{font-family:'Syne',sans-serif;font-weight:800;font-size:20px;line-height:1.15;word-break:break-word;}
.mp-chip{padding:5px 11px;border-radius:50px;border:1.5px solid var(--border);font-size:13px;font-weight:700;}
.mp-datos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px;}
.mp-dato{padding:10px 12px;border-radius:14px;background:var(--card2);border:1px solid var(--border-soft);display:flex;flex-direction:column;gap:1px;min-width:0;}
.mp-dato small{font-size:11px;color:var(--muted);font-weight:700;}
.mp-dato b{font-size:16px;}
.mp-dato i{font-size:11px;color:var(--muted);font-style:normal;}
.mp-renglon{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--border-soft);}
.mp-renglon span{display:flex;flex-direction:column;min-width:0;font-size:14px;}
.mp-renglon small{font-size:12px;color:var(--muted);}
.mp-renglon.mp-alto{flex-direction:column;align-items:stretch;}
.mp-con-texto{font-weight:800;font-family:'Syne',sans-serif;}
.mp-boton[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:#0a1405;}
.mp-ojo.mp-rojo{border-color:var(--red);}
.mp-ojo.mp-azul{border-color:var(--border);}
.mp-liga{background:none;border:none;padding:0;color:var(--accent);font:inherit;font-weight:700;text-decoration:underline;cursor:pointer;min-height:24px;}
.mp-barra-r{padding:6px 0;}
.mp-barra-t{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:13px;}
.mp-barra-t span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.mp-barra-t b{white-space:nowrap;}
.mp-barra-t small{color:var(--muted);font-weight:600;}
.mp-barra-h{height:8px;border-radius:6px;background:var(--card2);border:1px solid var(--border-soft);overflow:hidden;margin-top:3px;}
.mp-barra-h i{display:block;height:100%;border-radius:6px;background:var(--accent);}
.mp-meses{display:flex;align-items:flex-end;gap:4px;height:92px;padding-top:6px;overflow-x:auto;}
.mp-mes{flex:1 0 26px;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;}
.mp-mes i{display:block;width:100%;border-radius:5px 5px 0 0;background:var(--accent);}
.mp-mes small{font-size:9px;color:var(--muted);white-space:nowrap;}
.mp-parcela-r,.mp-resumen-r{display:block;width:100%;text-align:left;font-family:inherit;color:var(--text);background:var(--card2);border:1px solid var(--border-soft);border-radius:14px;padding:10px 12px;margin-top:8px;cursor:pointer;}
.mp-parcela-r small{display:block;margin-top:4px;font-size:12px;color:var(--muted);}
.mp-resumen-r{display:flex;justify-content:space-between;align-items:center;gap:10px;}
.mp-resumen-r span{display:flex;flex-direction:column;min-width:0;font-size:14px;}
.mp-resumen-r small{font-size:12px;color:var(--muted);}
.mp-leyenda{display:inline-flex;align-items:center;gap:6px;font-size:13px;}
.mp-leyenda i{width:14px;height:14px;border-radius:4px;border:1px solid rgba(0,0,0,.4);display:inline-block;}
.mp-esq{width:18px;height:18px;margin:6px;border-radius:50%;background:#fff;border:3px solid #E4B23F;box-shadow:0 1px 6px rgba(0,0,0,.6);}
.mp-esq.mp-esq-sel{background:#E4B23F;border-color:#fff;transform:scale(1.25);}
.mp-esq.mp-medio{width:12px;height:12px;margin:9px;border-width:2px;border-color:#fff;background:rgba(255,255,255,.35);}
.mp-pixelada{image-rendering:pixelated;image-rendering:crisp-edges;}
.mp-aviso.mp-capa{border-color:var(--blue);font-size:12px;padding:8px 12px;}
.mp-lectura{display:flex;gap:12px;align-items:center;margin-top:8px;padding:10px 12px;border-radius:14px;background:var(--card2);border:1px solid var(--border-soft);}
.mp-lectura-n{display:flex;flex-direction:column;align-items:center;min-width:74px;}
.mp-lectura-n small{font-size:10px;color:var(--muted);font-weight:700;text-align:center;}
.mp-lectura-n b{font-family:'Syne',sans-serif;font-size:30px;line-height:1.05;}
.mp-escala{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:11px;color:var(--muted);}
.mp-escala i{flex:1;height:10px;border-radius:6px;border:1px solid var(--border);}
.mp-escala em{font-style:normal;display:inline-flex;align-items:center;gap:4px;}
.mp-escala u{width:12px;height:10px;border-radius:3px;background:#969696;display:inline-block;}
.mp-grafica{width:100%;height:auto;display:block;margin-top:4px;}
.mp-tira{display:flex;gap:6px;overflow-x:auto;padding:6px 0 4px;scrollbar-width:thin;}
.mp-fecha{flex-shrink:0;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:54px;padding:6px 8px;border-radius:12px;border:1px solid var(--border);background:transparent;color:var(--text);font:700 12px 'Nunito',sans-serif;cursor:pointer;}
.mp-fecha i{width:8px;height:8px;border-radius:50%;border:1.5px solid transparent;}
.mp-fecha small{font-size:10px;color:var(--muted);font-weight:600;}
.mp-fecha.activa{border-color:var(--text);background:var(--card2);}
.mp-fecha.otra{border-color:var(--blue);}
.mp-lista{margin:6px 0 0;padding-left:18px;font-size:12px;line-height:1.45;}
.leaflet-tooltip.mp-rotulo{background:rgba(8,12,5,.72);border:none;color:#fff;font:700 12px/1.25 'Nunito',sans-serif;text-align:center;padding:4px 8px;border-radius:9px;box-shadow:none;}
.leaflet-tooltip.mp-rotulo::before{display:none;}
.leaflet-tooltip.mp-rancho{background:transparent;font-size:13px;text-shadow:0 1px 4px #000,0 0 2px #000;letter-spacing:.04em;text-transform:uppercase;}
.leaflet-tooltip.mp-falta{background:rgba(8,12,5,.5);font-weight:600;}
.mp-lejos .leaflet-tooltip.mp-rotulo:not(.mp-rancho){display:none;}
.mp-pagina .leaflet-control-attribution{font-size:9px;background:rgba(0,0,0,.45);color:#ddd;}
.mp-pagina .leaflet-control-attribution a{color:#ddd;}
.mp-pagina .leaflet-bottom{bottom:calc(52px + env(safe-area-inset-bottom));}
@media(min-width:900px){.mp-hoja{left:auto;right:16px;bottom:16px;width:400px;max-height:76vh;border-radius:22px;border:1px solid var(--border);}.mp-arriba{max-width:520px;}.mp-flotan{right:auto;left:12px;bottom:96px;}}
.tab-pill{padding:8px 18px;border-radius:50px;border:1.5px solid var(--border);background:transparent;color:var(--muted);font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;font-family:'Nunito',sans-serif;transition:all .15s;}
.tab-pill.active{background:var(--accent);border-color:var(--accent);color:#0a1405;}
.acc-row{display:flex;gap:8px;flex-wrap:wrap;}
.acc-row button{flex:1 1 auto;min-height:40px;padding:9px 14px;border-radius:12px;border:1.5px solid var(--border);background:transparent;color:var(--text);font-family:inherit;font-size:13px;font-weight:700;cursor:pointer;}
.acc-row button:first-child{background:var(--accent);border-color:var(--accent);color:#0a1405;}
.acc-row button:disabled{opacity:.5;cursor:default;}
.login-bg{min-height:100vh;display:flex;flex-direction:column;background:radial-gradient(ellipse at 50% 0%,#233012 0%,#101708 45%,#0A0F05 100%);position:relative;}
.login-hero{flex:1;min-height:240px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:40px 20px 20px;}
.login-logo{animation:float 4s ease-in-out infinite;display:flex;align-items:center;justify-content:center;}
.login-logo-img{max-width:164px;max-height:164px;object-fit:contain;filter:drop-shadow(0 12px 30px rgba(0,0,0,.55)) drop-shadow(0 0 46px rgba(228,178,63,.22));}
@keyframes float{0%,100%{transform:translateY(0);}50%{transform:translateY(-10px);}}
.login-brand{font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;font-weight:700;color:var(--accent);letter-spacing:3px;text-transform:uppercase;}
.login-title{font-family:'Plus Jakarta Sans',sans-serif;font-size:33px;font-weight:800;color:var(--text);text-align:center;padding:0 20px;line-height:1.05;letter-spacing:-.01em;}
.login-sheet{background:var(--card);border-radius:28px 28px 0 0;padding:32px 24px 48px;width:100%;position:relative;z-index:1;border-top:1px solid var(--border);box-shadow:0 -12px 40px rgba(0,0,0,.4);}
.login-sheet h3{font-family:'Plus Jakarta Sans',sans-serif;font-size:17px;font-weight:700;margin-bottom:20px;}
.role-cards{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:24px;}
.role-card{background:var(--card2);border:2px solid var(--border);border-radius:16px;padding:16px 8px;cursor:pointer;text-align:center;transition:all .15s;}
.role-card:active{transform:scale(.95);}
.role-card.active{border-color:var(--accent);background:rgba(228,178,63,.08);}
.role-card .rc-icon{font-size:28px;display:block;margin-bottom:6px;}
.role-card .rc-label{font-size:11px;font-weight:800;color:var(--text);font-family:'Plus Jakarta Sans',sans-serif;letter-spacing:.5px;}
.reg-step{padding:20px;}
.step-indicator{display:flex;gap:6px;margin-bottom:24px;}
.step-dot{flex:1;height:4px;border-radius:2px;background:var(--border);transition:background .3s;}
.step-dot.done{background:var(--accent);}
.big-question{font-family:'Plus Jakarta Sans',sans-serif;font-size:20px;font-weight:800;margin-bottom:6px;line-height:1.3;}
.big-sub{font-size:14px;color:var(--muted);margin-bottom:24px;}
.parcela-card{background:var(--card2);border:2px solid var(--border);border-radius:18px;margin-bottom:10px;cursor:pointer;display:flex;align-items:stretch;overflow:hidden;transition:all .15s;}
.parcela-card:active{transform:scale(.98);}
.parcela-card.active{border-color:var(--accent);background:rgba(228,178,63,.06);}
.parcela-thumb{width:72px;flex-shrink:0;object-fit:cover;}
.parcela-thumb-ph{width:72px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:28px;background:rgba(228,178,63,.06);}
.parcela-body{flex:1;padding:14px;}
.pc-name{font-size:16px;font-weight:800;}
.pc-sub{font-size:13px;color:var(--muted);margin-top:2px;}
.pc-tag{font-size:11px;color:var(--accent);font-weight:700;margin-top:4px;}
.pc-dist{padding:14px;text-align:right;flex-shrink:0;display:flex;flex-direction:column;align-items:flex-end;justify-content:center;}
.act-card{background:var(--card2);border:2px solid var(--border);border-radius:16px;padding:16px;cursor:pointer;display:flex;flex-direction:column;align-items:center;text-align:center;transition:all .15s;}
.act-card:active{transform:scale(.96);}
.act-card.active{border-color:var(--accent);background:rgba(228,178,63,.08);}
.act-card .ac-icon{font-size:28px;margin-bottom:8px;}
.act-card .ac-name{font-size:13px;font-weight:700;}
.act-card .ac-sug{font-size:10px;color:var(--accent);margin-top:3px;font-weight:700;}
.act-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;}
.horas-display{text-align:center;margin-bottom:8px;}
.horas-big{font-family:'Plus Jakarta Sans',sans-serif;font-size:48px;font-weight:800;color:var(--accent);line-height:1;}
.horas-unit{font-size:16px;color:var(--muted);margin-top:4px;}
.horas-slider{width:100%;height:44px;-webkit-appearance:none;appearance:none;background:var(--card2);border-radius:22px;outline:none;cursor:pointer;border:1.5px solid var(--border);}
.horas-slider::-webkit-slider-thumb{-webkit-appearance:none;width:36px;height:36px;border-radius:50%;background:var(--accent);cursor:pointer;border:3px solid var(--bg);}
.ins-chip{display:flex;align-items:center;gap:10px;background:var(--card2);border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin-bottom:8px;}
.ins-chip .ic-body{flex:1;}
.ins-chip .ic-name{font-size:13px;font-weight:700;}
.ins-chip .ic-qty{font-size:12px;color:var(--muted);}
.ins-chip .ic-del{background:none;border:none;color:var(--red);font-size:16px;cursor:pointer;padding:4px;}
.confirm-card{background:var(--card2);border-radius:16px;overflow:hidden;margin-bottom:20px;}
.confirm-row{display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border-bottom:1px solid var(--border);}
.confirm-row:last-child{border-bottom:none;}
.cr-label{font-size:12px;color:var(--muted);font-weight:700;width:88px;flex-shrink:0;padding-top:2px;}
.cr-val{font-size:14px;font-weight:700;flex:1;line-height:1.4;}
.success-screen{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:70vh;padding:40px 24px;text-align:center;}
.success-circle{width:100px;height:100px;border-radius:50%;background:rgba(228,178,63,.15);border:3px solid var(--accent);display:flex;align-items:center;justify-content:center;font-size:44px;margin-bottom:24px;animation:popIn .4s cubic-bezier(.175,.885,.32,1.275);}
@keyframes popIn{0%{transform:scale(0);}100%{transform:scale(1);}}
.success-title{font-family:'Plus Jakarta Sans',sans-serif;font-size:22px;font-weight:800;margin-bottom:8px;}
.success-sub{font-size:15px;color:var(--muted);}
.ai-fab{position:fixed;bottom:90px;right:20px;width:52px;height:52px;border-radius:50%;background:var(--accent);border:none;box-shadow:0 8px 24px rgba(228,178,63,.35);cursor:pointer;font-size:22px;z-index:60;transition:all .2s;}
.ai-fab:active{transform:scale(.92);}
/* Al deslizar hacia abajo se quita para no tapar lo que se lee (importes, botones de la orilla); al deslizar hacia arriba regresa. */
.ai-fab.guardado{transform:translateY(140px);opacity:0;pointer-events:none;}
@media(max-width:360px){.ai-fab{width:46px;height:46px;right:12px;font-size:20px;}}
/* EL PUNTO DE VENTA DE LA BODEGA (13 dic): una sola pantalla para vender. */
.pos-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}
.pos-frecuente{border-color:var(--accent)!important;}
.pos-espera{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;}
.pos-productos{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin-top:8px;}
.pos-prod{display:flex;flex-direction:column;gap:2px;align-items:flex-start;justify-content:center;min-height:58px;padding:8px 10px;border-radius:12px;border:1.5px solid var(--border);background:var(--card2);color:var(--text);font-family:inherit;font-size:13px;text-align:left;cursor:pointer;}
.pos-prod b{font-weight:800;line-height:1.15;}.pos-prod span{font-size:12px;color:var(--money);font-weight:700;}
.pos-prod.puesto{border-color:var(--safe);}
.pos-renglon{padding:8px 0;border-top:1px solid var(--border-soft);}.pos-renglon:first-child{border-top:none;padding-top:0;}
.pos-renglon-fila{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;}
.pos-renglon-fila .inp{padding:10px 12px;margin-top:2px;}
.pos-importe{font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:16px;color:var(--money);padding-bottom:10px;min-width:74px;text-align:right;}
.pos-dif{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;}.pos-dif-botones{display:flex;gap:4px;flex-shrink:0;}
.pos-dif-botones .btn{min-width:44px;min-height:40px;}
.pos-nota{padding:6px 0;border-top:1px solid var(--border-soft);gap:8px;}.pos-nota input{width:20px;height:20px;vertical-align:middle;margin-right:6px;}
.pos-lleva{display:flex;align-items:center;gap:8px;margin-top:10px;min-height:40px;}.pos-lleva input{width:20px;height:20px;}
.pos-total{font-family:'Plus Jakarta Sans',sans-serif;font-size:28px;color:var(--money);}
.pos-pagos{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;}
.pos-pagos .btn{min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;}
.pos-pagos .btn small{font-size:10px;opacity:.6;font-weight:600;}
.pos-pagos-4{grid-template-columns:repeat(4,1fr);gap:6px;margin-top:6px;}.pos-pagos-4 .btn{padding:6px 2px;font-size:13px;min-height:50px;}
.pos-cobro{position:sticky;bottom:calc(76px + env(safe-area-inset-bottom));z-index:5;background:var(--card);border:1.5px solid var(--border);border-radius:16px;padding:10px 12px;box-shadow:0 -10px 18px -8px rgba(0,0,0,.45);margin-bottom:14px;}
.pos-cobro .pos-total{font-size:24px;}
@media (min-width:900px){.pos-cobro{bottom:14px;}}
@media (hover:none){.pos-pagos .btn small{display:none;}}
.pos-ticket{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.35;white-space:pre-wrap;background:var(--card2);border-radius:10px;padding:10px;margin-top:8px;color:var(--text);}
.pos-val{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;}.pos-val th,.pos-val td{padding:4px 6px;text-align:right;white-space:nowrap;}.pos-val th:first-child,.pos-val td:first-child{text-align:left;white-space:normal;}.pos-val tr.fuerte td{font-weight:700;border-top:1px solid var(--border);}.pos-val th{color:var(--text-muted);font-size:12px;}
.pos-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;}
.pos-tile{background:var(--card2);border-radius:10px;padding:10px;min-width:0;}
.pos-tile-v{font-size:20px;font-weight:800;font-variant-numeric:tabular-nums;}
.pos-cuenta{background:var(--gold);color:#fff;border-radius:999px;padding:0 8px;font-size:12px;font-weight:700;}
.pos-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:8px;}
.pos-cal-s{font-size:11px;color:var(--text-muted);text-align:center;font-weight:700;}
.pos-cal-d{min-height:50px;border:1px solid var(--border);border-radius:8px;background:var(--card);color:var(--text);display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:4px 1px;cursor:pointer;min-width:0;}
.pos-cal-d.real{background:color-mix(in srgb,var(--accent) 18%,var(--card));}
.pos-cal-d.pron{border-style:dashed;border-color:var(--gold);}
.pos-cal-d.hoy{outline:2px solid var(--accent);}
.pos-cal-d.sel{box-shadow:0 0 0 2px var(--gold) inset;}
.pos-cal-n{font-size:12px;font-weight:700;}
.pos-cal-v{font-size:10px;line-height:1.1;text-align:center;font-variant-numeric:tabular-nums;overflow:hidden;max-width:100%;}
.pos-papel{margin-top:8px;background:var(--card2);border-radius:10px;padding:10px;}
.pos-papel .pos-ticket{margin-top:0;padding:0;background:none;}
.pos-logo{display:block;width:150px;max-width:60%;margin:0 auto 8px;background:#fff;border-radius:6px;padding:4px;}
@media print{.pos-papel{background:#fff;padding:0;width:72mm;border-radius:0;}.pos-ticket{background:#fff;color:#000;font-size:11pt;padding:0;width:72mm;}.pos-logo{width:52mm;max-width:none;padding:0;margin:0 auto 3mm;}}
.pos-precio-fila{display:grid;grid-template-columns:1fr 110px;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--border-soft);}
.pos-precio-fila .inp{padding:10px 12px;}
@media (min-width:900px){.pos-venta{display:grid;grid-template-columns:1.2fr 1fr;gap:14px;align-items:start;}.pos-venta > [aria-label="Venta registrada"],.pos-venta > .pos-espera{grid-column:1 / -1;}.pos-venta > [aria-label="Productos"]{grid-row:span 3;}}
/* FACILIDAD DE CAPTURA (28 nov): al capturar paso a paso el botón de seguir va SIEMPRE a la vista, pegado abajo, y el
   flotante de Mensajes se quita de ahí para no taparlo. Lo que se toca mide al menos 40 px. */
.app:has(.reg-step) .ai-fab,.app:has(.captura) .ai-fab,.app:has(.tabla-cortes) .ai-fab{display:none;}
.reg-step > .gap-row:has(> .btn-accent){position:fixed;left:0;right:0;margin:0 auto;max-width:480px;bottom:calc(64px + env(safe-area-inset-bottom));z-index:40;background:var(--bg);padding:10px 20px 12px;box-shadow:0 -14px 14px -8px var(--bg);}
.reg-step:has(> .gap-row > .btn-accent){padding-bottom:96px;}
/* En una captura que no va por pasos, «Guardar» se queda pegado arriba de la barra de abajo mientras la forma no acabe de caber. */
.screen:has(.captura){overflow:visible;}
.captura > .btn.btn-accent:last-child{position:sticky;bottom:calc(76px + env(safe-area-inset-bottom));z-index:5;box-shadow:0 0 0 6px var(--card),0 -14px 12px -6px var(--card);}
/* El pie de una captura: el aviso de lo que falta va PEGADO arriba del botón de guardar y se queda fijo con él. Suelto
   en la forma podía quedar fuera de la pantalla (el botón está fijo abajo, el aviso no) y parecía que no pasaba nada. */
.captura > .captura-pie:last-child{position:sticky;bottom:calc(76px + env(safe-area-inset-bottom));z-index:5;background:var(--card);box-shadow:0 0 0 6px var(--card),0 -14px 12px -6px var(--card);}
.top-bar .btn-ghost{min-width:44px;min-height:44px;}
.tab-pill,.btn-sm{min-height:40px;}
.fam-p{min-height:42px;}
.jor-acc button{min-height:40px;}
.reentrada{font-size:12px;font-weight:700;line-height:1.35;border-radius:8px;padding:6px 8px;margin-top:6px;}
.reentrada-roja{background:rgba(232,90,82,.16);color:var(--red);}
.reentrada-azul{background:rgba(90,150,232,.14);color:var(--blue,#7fb0ff);}
.igual-ultima{display:flex;flex-direction:column;gap:2px;width:100%;text-align:left;background:rgba(228,178,63,.10);border:1.5px solid var(--accent);border-radius:16px;padding:12px 16px;margin-bottom:14px;cursor:pointer;color:var(--text);font-family:'Nunito',sans-serif;}
.igual-ultima .iu-t{font-weight:800;font-size:15px;color:var(--accent);}.igual-ultima .iu-s{font-size:13px;color:var(--muted);}
.horas-rapidas{display:flex;gap:8px;justify-content:center;margin:4px 0 12px;}
.modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:90;display:flex;align-items:flex-end;justify-content:center;animation:fadeIn .2s;}
.modal-sheet{background:var(--surface);width:100%;max-width:480px;max-height:88vh;overflow-y:auto;border-radius:20px 20px 0 0;padding:20px;animation:slideUp .28s cubic-bezier(.25,.46,.45,.94);}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
.ai-panel{position:fixed;inset:0;background:var(--bg);z-index:80;display:flex;flex-direction:column;animation:slideUp .3s cubic-bezier(.25,.46,.45,.94);max-width:480px;margin:0 auto;}
@keyframes slideUp{from{transform:translateY(100%);}to{transform:translateY(0);}}
.ai-header{padding:16px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:12px;}
.ai-dot{width:8px;height:8px;border-radius:50%;background:var(--accent);animation:pulse 2s infinite;}
@keyframes pulse{0%,100%{opacity:1;transform:scale(1);}50%{opacity:.5;transform:scale(1.4);}}
.ai-messages{flex:1;overflow-y:auto;padding:16px 20px;display:flex;flex-direction:column;gap:12px;}
.ai-msg{padding:12px 16px;border-radius:16px;font-size:14px;line-height:1.5;max-width:88%;white-space:pre-wrap;}
.ai-msg.assistant{background:rgba(228,178,63,.07);border:1px solid rgba(228,178,63,.15);align-self:flex-start;border-radius:4px 16px 16px 16px;}
.ai-msg.user{background:rgba(255,255,255,.06);align-self:flex-end;border-radius:16px 4px 16px 16px;}
.ai-typing{display:flex;gap:5px;align-items:center;padding:12px 16px;background:rgba(228,178,63,.07);border-radius:4px 16px 16px 16px;width:fit-content;}
.ai-dot-sm{width:7px;height:7px;border-radius:50%;background:var(--accent);animation:bounce .7s infinite;}
.ai-dot-sm:nth-child(2){animation-delay:.15s;}
.ai-dot-sm:nth-child(3){animation-delay:.3s;}
@keyframes bounce{0%,100%{transform:translateY(0);}50%{transform:translateY(-6px);}}
.ai-input-bar{padding:12px 16px 24px;border-top:1px solid var(--border);display:flex;gap:10px;}
.ai-input{flex:1;background:var(--card);border:1.5px solid var(--border);border-radius:14px;padding:12px 16px;color:var(--text);font-size:15px;outline:none;font-family:'Nunito',sans-serif;}
.ai-input:focus{border-color:var(--accent);}
.ai-send-btn{width:46px;height:46px;border-radius:14px;background:var(--accent);border:none;color:#0a1405;font-size:18px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;}
.divider{border:none;border-top:1px solid var(--border);margin:16px 0;}
.section-pad{padding:0 20px;}
.gap-row{display:flex;gap:10px;}
.flex-b{display:flex;align-items:center;justify-content:space-between;gap:10px;}
.flex-b>:first-child{min-width:0;}
.text-accent{color:var(--accent);}
.text-muted{color:var(--muted);}
.text-red{color:var(--red);}
.font-bold{font-weight:800;}
.font-syne{font-family:'Plus Jakarta Sans',sans-serif;}
.text-sm{font-size:13px;}
.text-xs{font-size:11px;}
.mt-2{margin-top:10px;}.mt-3{margin-top:16px;}
.mb-2{margin-bottom:10px;}.mb-3{margin-bottom:16px;}
.gps-chip{display:inline-flex;align-items:center;gap:6px;background:rgba(74,159,212,.1);border:1px solid rgba(74,159,212,.25);color:var(--blue);border-radius:50px;padding:5px 12px;font-size:12px;font-weight:700;}
.spinner{width:18px;height:18px;border:2px solid var(--border);border-top-color:var(--accent);border-radius:50%;animation:spin .7s linear infinite;display:inline-block;}
@keyframes spin{to{transform:rotate(360deg);}}
.num-btn{width:48px;height:48px;border-radius:12px;background:var(--card);border:1.5px solid var(--border);color:var(--text);font-size:22px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.num-btn:active{background:rgba(228,178,63,.1);border-color:var(--accent);}
.num-val{flex:1;text-align:center;font-family:'Plus Jakarta Sans',sans-serif;font-size:32px;font-weight:800;color:var(--accent);}
.num-input-big{display:flex;align-items:center;gap:12px;}
.progress{height:5px;background:var(--card2);border-radius:3px;overflow:hidden;margin-top:6px;}
.progress-fill{height:100%;border-radius:3px;transition:width .4s;}
.progress-fill.green{background:var(--accent);}
.progress-fill.gold{background:var(--gold);}
.progress-fill.red{background:var(--red);}
.offline-bar{background:rgba(224,82,82,.15);border-bottom:1px solid rgba(224,82,82,.3);padding:8px 20px;display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--red);}
.sync-bar{background:rgba(228,178,63,.1);border-bottom:1px solid rgba(228,178,63,.2);padding:8px 20px;display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--gold);}
.online-bar{background:rgba(132,192,1,.08);border-bottom:1px solid rgba(132,192,1,.15);padding:6px 20px;display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:var(--safe);animation:fadeOut 3s forwards 2s;}
@keyframes fadeOut{to{opacity:0;height:0;padding:0;overflow:hidden;}}
.fuel-row{display:flex;gap:12px;align-items:center;background:var(--card2);border:1.5px solid var(--border);border-radius:14px;padding:14px;margin-bottom:12px;}
.fuel-icon{font-size:28px;flex-shrink:0;}
.fuel-inputs{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.fuel-label{font-size:11px;color:var(--muted);font-weight:700;margin-bottom:4px;}
.fuel-inp{background:var(--card);border:1px solid var(--border);border-radius:8px;padding:8px 12px;color:var(--text);font-size:16px;width:100%;font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;outline:none;}
.fuel-inp:focus{border-color:var(--accent);}
.feno-month{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;border:1.5px solid var(--border);background:var(--card2);color:var(--muted);transition:all .15s;}
.feno-month.active{background:var(--accent);border-color:var(--accent);color:#0a1405;}
.feno-months{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;}
.parcela-foto{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px;margin-bottom:12px;}
.foto-ph{width:100%;aspect-ratio:16/9;background:var(--card2);border:2px dashed var(--border);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;margin-bottom:12px;gap:8px;}
.cal-table{border-collapse:collapse;width:100%;font-size:12px;}
.cal-table th,.cal-table td{border:1px solid var(--border);text-align:center;}
.cal-corner{background:var(--card2);padding:8px 6px;font-weight:800;color:var(--muted);position:sticky;left:0;z-index:2;min-width:96px;}
.cal-mes{background:var(--card2);padding:8px 4px;font-weight:700;color:var(--muted);min-width:44px;}
.cal-parcela{background:var(--card2);padding:8px 6px;font-weight:700;text-align:left;position:sticky;left:0;z-index:1;min-width:96px;white-space:nowrap;}
.cal-celda{height:42px;padding:2px;}
.cal-cell-content{display:flex;align-items:center;justify-content:center;gap:2px;position:relative;}
.cal-tag{color:#0a1405;font-size:8px;font-weight:800;padding:1px 3px;border-radius:4px;}

/* ════ INTERACCIÓN FINA ════ */
@media (hover:hover){
  .parcela-card:hover,.option-card:hover,.act-card:hover,.role-card:hover{border-color:rgba(228,178,63,.45);transform:translateY(-2px);}
  .pill:hover,.tab-pill:hover{border-color:rgba(228,178,63,.4);color:var(--text);}
  .btn-outline:hover{border-color:rgba(228,178,63,.45);}
  .list-item:hover .li-title{color:var(--accent);}
}

/* ════ TABLETA DE PIE (600 a 899px): la misma app del teléfono, a todo lo ancho ════ */
@media (min-width:600px) and (max-width:899px){
  .reg-step > .gap-row:has(> .btn-accent){max-width:none;}
  .app{max-width:none;}
  .bottom-nav{max-width:none;justify-content:center;gap:24px;}
  .bn-item{flex:0 1 120px;}
  .modal-sheet,.ai-panel{max-width:620px;}
  .modal-overlay{align-items:center;}.modal-sheet{border-radius:18px;}
  .msj-pantalla{max-width:none;}
  .section-pad{padding:0 28px;}
  .fam{padding:8px 28px 0;}
  .stat-row{grid-template-columns:repeat(auto-fit,minmax(180px,1fr));}
  .acc-grid{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));}
  .rep-barra{max-width:620px;}
  .section-pad:has(> .card + .card + .card){display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:0 14px;align-items:start;}
  .section-pad:has(> .card + .card + .card) > :not(.card),.section-pad:has(> .card + .card + .card) > .card:has(table),.section-pad:has(> .card + .card + .card) > .card:has(+ :not(.card)){grid-column:1/-1;}
}

/* ════ TABLETA Y COMPUTADORA ════
   De 900px en adelante la navegación es una columna a la izquierda con el menú completo, y el contenido usa el ancho
   que haya. De 1200px en adelante, las pantallas que son una fila de tarjetas las acomodan en columnas. */
@media (min-width:900px){
  body{background:var(--bg);}
  .app{max-width:1680px;padding-left:252px;}
  .screen{padding-bottom:96px;}
  .captura > .btn.btn-accent:last-child{bottom:14px;}
  .captura > .captura-pie:last-child{bottom:14px;}
  .reg-step > .gap-row:has(> .btn-accent){bottom:0;max-width:none;left:calc(max(0px, 50% - 840px) + 252px);right:max(0px, calc(50% - 840px));padding:12px 28px 16px;}
  .bottom-nav{top:0;bottom:0;left:max(0px,calc(50% - 840px));right:auto;transform:none;width:252px;max-width:252px;flex-direction:column;border-top:none;border-right:1px solid var(--border);padding:18px 10px;gap:2px;justify-content:flex-start;overflow-y:auto;scrollbar-width:thin;}
  .bn-item{flex:0 0 auto;flex-direction:row;justify-content:flex-start;gap:12px;padding:10px 12px;border-radius:10px;width:100%;}
  .bn-item.active{background:rgba(228,178,63,.12);}
  .bn-item.active::after{display:none;}
  .bn-item .bn-icon{font-size:18px;}
  .bn-item .bn-label{font-size:14px;}
  .bn-badge{position:static;margin-left:auto;}
  .lat{margin-top:10px;padding-top:6px;border-top:1px solid var(--border);}
  .lat-gn{font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);padding:12px 12px 4px;}
  .lat-f{display:flex;align-items:center;gap:10px;width:100%;background:none;border:none;border-radius:8px;padding:7px 12px;color:var(--text);font-family:'Nunito',sans-serif;font-size:14px;font-weight:600;text-align:left;cursor:pointer;}
  .lat-f:hover{background:rgba(228,178,63,.08);}
  .lat-f.on{background:rgba(228,178,63,.14);color:var(--accent);}
  .lat-ic{color:var(--muted);display:inline-flex;font-size:16px;}.lat-f.on .lat-ic{color:var(--accent);}
  .ai-panel,.modal-sheet{max-width:640px;}
  .modal-overlay{align-items:center;}
  .modal-sheet{border-radius:18px;}
  .section-pad{padding:20px 32px;}
  .stat-row{gap:14px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));}
  .top-bar{padding:22px 32px 14px;}
  .login-logo-img{max-width:220px;max-height:160px;}
  .grid-2{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
  .fam{padding:10px 32px 0;}
  .fam-p{font-size:15px;padding:9px 16px 10px;}
  .acc-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));}
  .rep-barra{left:calc(50% + 126px);}
}
@media (min-width:1200px){
  /* Tres o más tarjetas seguidas se acomodan en columnas; lo que no es tarjeta (títulos, filtros, tablas) va a todo lo ancho. */
  .section-pad:has(> .card + .card + .card){display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:0 16px;align-items:start;}
  .section-pad:has(> .card + .card + .card) > :not(.card){grid-column:1/-1;}
  .section-pad:has(> .card + .card + .card) > .card:has(table),.section-pad:has(> .card + .card + .card) > .card:has(svg.grafica),.section-pad:has(> .card + .card + .card) > .card.ancha,.section-pad:has(> .card + .card + .card) > .card:has(+ :not(.card)){grid-column:1/-1;}
}

/* ═════════ REDISEÑO 2a · Hacienda de Oro ═════════ */
svg.ic{display:inline-block;vertical-align:-.125em;flex-shrink:0;}
.alert-icon,.oc-icon,.rc-icon,.li-icon,.ac-icon,.bn-icon,.fuel-icon{display:inline-flex;align-items:center;justify-content:center;}
.alert-red .alert-icon{color:var(--red);}.alert-gold .alert-icon{color:var(--gold);}.alert-green .alert-icon{color:var(--safe);}.alert-blue .alert-icon{color:var(--blue);}
.li-icon{color:var(--accent);}.fuel-icon{color:var(--accent);}.ai-fab{color:#241A04;display:flex;align-items:center;justify-content:center;}
.rc-icon{color:var(--muted);font-size:26px;}.role-card.active .rc-icon{color:var(--accent);}
.act-card .ac-icon{color:var(--accent);}.success-circle{color:var(--safe);}
.option-card .oc-icon{width:40px;height:40px;border-radius:12px;font-size:20px;margin:0 auto 8px;background:rgba(228,178,63,.12);color:var(--accent);}
.option-grid .option-card:nth-child(5n+1) .oc-icon{background:rgba(132,192,1,.13);color:#A5D94A;}
.option-grid .option-card:nth-child(5n+2) .oc-icon{background:rgba(228,178,63,.13);color:#E4B23F;}
.option-grid .option-card:nth-child(5n+3) .oc-icon{background:rgba(122,95,184,.18);color:#A893DD;}
.option-grid .option-card:nth-child(5n+4) .oc-icon{background:rgba(86,167,221,.15);color:#7FBDE6;}
.option-grid .option-card:nth-child(5n) .oc-icon{background:rgba(201,79,61,.15);color:#E8907F;}
html[data-tema="claro"] .option-grid .option-card:nth-child(5n+1) .oc-icon{background:#EEF5E2;color:#4C7A12;}
html[data-tema="claro"] .option-grid .option-card:nth-child(5n+2) .oc-icon{background:#FAF0D8;color:#A87812;}
html[data-tema="claro"] .option-grid .option-card:nth-child(5n+3) .oc-icon{background:#EFE9F7;color:#6B4FAF;}
html[data-tema="claro"] .option-grid .option-card:nth-child(5n+4) .oc-icon{background:#E8F1F8;color:#2E6E9E;}
html[data-tema="claro"] .option-grid .option-card:nth-child(5n) .oc-icon{background:#FDEEEA;color:#B84B38;}

/* Encabezado con saludo */
.tb-fecha{font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:1px;}
.dot-live{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--brand);box-shadow:0 0 8px rgba(132,192,1,.7);margin-right:2px;}
.dot-live.off{background:var(--red);box-shadow:0 0 8px rgba(227,100,100,.7);}

/* Tarjeta héroe (utilidad) con brillo dorado */
.stat-hero{background:linear-gradient(160deg,#1B2510 0%,#131B0B 100%);border:1px solid #3A4A22;border-radius:20px;position:relative;overflow:hidden;padding:20px;}
.stat-hero::after{content:"";position:absolute;top:-34px;right:-34px;width:130px;height:130px;border-radius:50%;background:radial-gradient(circle,rgba(228,178,63,.16) 0%,transparent 70%);pointer-events:none;}
.stat-hero .stat-label{color:var(--gold);letter-spacing:2px;}

/* Login premium */
.login-bg{position:relative;background:radial-gradient(120% 70% at 50% -5%,#233012 0%,#101708 45%,#0A0F05 100%);}
.login-logo-img{filter:drop-shadow(0 16px 40px rgba(228,178,63,.25));}
.login-title{position:relative;padding-top:22px;}
.login-title::before{content:"";position:absolute;top:6px;left:50%;transform:translateX(-50%);width:104px;height:4px;border-radius:3px;background:linear-gradient(90deg,#D89B1D 0 25%,#C94F3D 0 50%,#84C001 0 75%,#7A5FB8 0 100%);}
.login-brand{color:var(--gold);letter-spacing:4px;text-transform:uppercase;font-weight:700;}

/* Botón de tema */
.theme-btn{width:38px;height:38px;border-radius:50%;border:1.5px solid var(--border);background:var(--card);color:var(--muted);font-size:17px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .2s;}
.theme-btn:hover{color:var(--accent);border-color:var(--accent);}

/* Seguridad en pantallas con notch */
.bottom-nav{padding-bottom:calc(12px + env(safe-area-inset-bottom));}

/* ═════════ MODO CLARO (Campo Claro) ═════════ */
html[data-tema="claro"]{color-scheme:light;}
html[data-tema="claro"] :root,html[data-tema="claro"] .agro-root{}
html[data-tema="claro"] body{background:#F6F3E8;background-image:linear-gradient(180deg,#FBF8EE 0%,#F4F0DF 100%);color:#3D4A2E;}
html[data-tema="claro"] .agro-root,html[data-tema="claro"] .app{background:#F6F3E8;color:#3D4A2E;}
html[data-tema="claro"] .app{--pincel-1:#BFE3C4;--pincel-2:#BFD6EA;--pincel-3:#F1DDB0;--pincel-4:#E8C4DF;--pincel-5:#BFE6E3;--pincel-6:#EECBC0;--bg:#F6F3E8;--surface:#FFFDF6;--card:#FFFDF6;--card2:#FAF7EC;--border:#E2DCC4;--border-soft:#E6DFC8;--accent:#C8901B;--accent-deep:#A87812;--gold:#B8830F;--red:#C94F3D;--blue:#2E6E9E;--text:#24321B;--muted:#7A8468;--safe:#4C8A22;--money:#3A6519;--brand:#4C8A22;--shadow:0 2px 10px rgba(101,90,50,.08);--shadow-lg:0 18px 44px rgba(101,90,50,.16);--ring:0 0 0 3px rgba(200,144,27,.18);--green:var(--safe);--danger:var(--red);--surface2:var(--card2);--text-muted:var(--muted);--bg-2:var(--card2);}
html[data-tema="claro"] .bottom-nav{background:rgba(255,253,246,.97);}
html[data-tema="claro"] ::-webkit-scrollbar-track{background:#EFE9D5;}html[data-tema="claro"] ::-webkit-scrollbar-thumb{background:#CBC29F;}
html[data-tema="claro"] .login-bg{background:linear-gradient(180deg,#FBF8EE 0%,#F4F0DF 100%);}
html[data-tema="claro"] .login-logo-img{filter:drop-shadow(0 14px 30px rgba(76,110,34,.25));}
html[data-tema="claro"] .stat-hero{background:#FFFDF6;border-color:#E2DCC4;}
html[data-tema="claro"] .stat-hero::after{background:radial-gradient(circle,rgba(200,144,27,.14) 0%,transparent 70%);}
html[data-tema="claro"] .btn-accent{color:#241A04;}
html[data-tema="claro"] .avatar-btn,html[data-tema="claro"] .feno-month.active{color:#241A04;}
html[data-tema="claro"] .ai-msg.user{background:rgba(0,0,0,.05);}
html[data-tema="claro"] .ai-send-btn{color:#241A04;}
html[data-tema="claro"] .cal-tag{color:#241A04;}
html[data-tema="claro"] .ai-fab{color:#241A04;}
html[data-tema="claro"] .num-btn:active{color:#241A04;}

/* Escritorio: más columnas en accesos rápidos */
@media (min-width:900px){
  .option-grid{grid-template-columns:repeat(auto-fill,minmax(128px,1fr));}
  .login-bg{justify-content:center;}
  .login-sheet{max-width:520px;margin:0 auto;border-radius:26px;border:1px solid var(--border);width:100%;}
  .login-hero{padding-top:24px;}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms !important;transition-duration:.01ms !important;}}

.clima-fila{margin:0 0 8px;padding:0 4px}
.card.clima{overflow:hidden}
.orden-xl{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.orden-xl-c{border:1px solid var(--border);border-radius:12px;padding:10px 12px;min-width:0}
.clima-alerta{display:flex;gap:8px;align-items:flex-start;margin-top:8px;padding:8px 10px;border-radius:10px;font-size:13px;line-height:1.35;font-weight:600}
.clima-alerta.roja{background:rgba(229,83,61,.14);color:var(--red);border:1px solid rgba(229,83,61,.35)}
.clima-alerta.ambar{background:rgba(228,178,63,.12);color:var(--gold);border:1px solid rgba(228,178,63,.3)}
.clima-alerta-x{flex:0 0 auto;background:none;border:0;color:inherit;opacity:.7;font-size:15px;min-width:40px;min-height:40px;margin:-10px -8px -10px 0;cursor:pointer}
.clima-alerta-p{flex:0 0 8px;width:8px;height:8px;border-radius:50%;background:currentColor;margin-top:5px}
.clima-hoy{display:flex;align-items:center;gap:12px;margin-top:10px;padding:12px;border-radius:14px;background:linear-gradient(135deg,rgba(90,160,220,.16),rgba(228,178,63,.10));border:1px solid var(--border)}
.clima-hoy-t{flex:1 1 auto;min-width:0}
.clima-hoy-dia{font-size:13px;font-weight:700;text-transform:capitalize}.clima-hoy-dia span{font-weight:500;color:var(--muted);text-transform:none}
.clima-temp{display:flex;align-items:baseline;gap:8px;font-family:'Plus Jakarta Sans',sans-serif;line-height:1.05}
.clima-temp b{font-size:34px;font-weight:800;letter-spacing:-.02em}.clima-temp span{font-size:17px;font-weight:600;color:var(--muted)}
.clima-temp.chica{justify-content:center;gap:5px}.clima-temp.chica b{font-size:17px}.clima-temp.chica span{font-size:13px}
.clima-hoy-d{flex:0 0 auto;display:flex;flex-direction:column;gap:6px;text-align:right}
.clima-hoy-d div{display:flex;flex-direction:column;line-height:1.15}.clima-hoy-d span{font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:700}.clima-hoy-d b{font-size:14px}
.clima-dias{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}
.clima-dia{display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 6px;border-radius:12px;border:1px solid var(--border);text-align:center;min-width:0}
.clima-dia.fria{border-color:rgba(90,160,220,.55);background:rgba(90,160,220,.08)}
.clima-dia-n{font-size:12px;font-weight:700;text-transform:capitalize}
.clima-dia-ll{font-size:11px;color:var(--muted);display:flex;flex-direction:column;align-items:center;gap:3px;width:100%}
.clima-barra{display:block;width:70%;height:4px;border-radius:3px;background:var(--border);overflow:hidden}.clima-barra i{display:block;height:100%;border-radius:3px;background:#5AA0DC}
.clima-chip-helada{display:inline-block;margin-top:3px;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:700;background:rgba(90,160,220,.2);color:#8CC4F0}
html[data-tema="claro"] .clima-chip-helada{color:#1F5F96}
.clima-hoy-dia span i{font-style:normal}
.clima-dia .clima-chip-helada{border-radius:8px;line-height:1.2;padding:3px 5px;max-width:100%}
/* Teléfono angosto (el de Luis mide unos 309 puntos, 21 dic): «Hoy» en dos pisos —el cielo y la temperatura arriba, lluvia y
   viento abajo a todo lo ancho— porque lado a lado se encimaban; y el cielo en su propio renglón, sin el punto colgando. */
@media (max-width:360px){
  .clima-hoy{flex-wrap:wrap;gap:10px;padding:10px}
  .clima-hoy-t{flex:1 1 0}
  .clima-hoy-dia span{display:block}.clima-hoy-dia span i{display:none}
  .clima-temp b{font-size:30px}
  .clima-hoy-d{flex:1 1 100%;flex-direction:row;justify-content:space-between;text-align:left;gap:10px;padding-top:8px;border-top:1px solid var(--border)}
  .clima-hoy-d div:last-child{text-align:right}
  .clima-dias{gap:6px}.clima-dia{padding:8px 3px}
  .clima-alerta{font-size:12.5px;padding:7px 8px}
}
.cielo{display:inline-block;width:30px;height:30px;flex:0 0 auto}.cielo.grande{width:54px;height:54px}
.cielo-sol circle{fill:var(--accent);stroke:none}.cielo-sol line{stroke:var(--accent);stroke-width:2}
.cielo-nube{stroke:var(--text);stroke-width:2;fill:rgba(160,175,190,.22)}g.cielo-nube line{fill:none}
.cielo-gota line{stroke:#5AA0DC;stroke-width:2}.cielo-gota circle{fill:#8CC4F0}
.cielo-rayo{fill:var(--accent);stroke:var(--accent);stroke-width:1}
@media (min-width:900px){
  .clima-hoy{padding:14px 18px;gap:16px}.cielo.grande{width:62px;height:62px}
  .card.tutorial{max-width:760px}.tutorial-img{max-height:300px}
  .msj-fab{right:32px;bottom:32px}
  .ai-fab{bottom:24px;right:24px}
}
@media (min-width:1200px){
  .section-pad:has(> .card + .card + .card) > .card[role="status"],.section-pad:has(> .card + .card + .card) > .card[role="alert"]{grid-column:1/-1}
}
.clima-fila .tarjeta-x{min-height:40px}
.tutorial-fila{display:flex;justify-content:flex-end;padding:0 14px}
.tutorial-en-titulo{display:inline-flex;flex:0 0 auto;}
/* El «?» de la ayuda: un círculo chico dentro de un botón de 40 (lo que mide un dedo). */
.tutorial-ayuda{width:40px;height:40px;min-height:40px;padding:0;border:0;background:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent;}
.tutorial-ayuda span{width:26px;height:26px;border-radius:50%;border:1.5px solid var(--border);color:var(--text-muted);font-family:'Plus Jakarta Sans',sans-serif;font-size:14px;font-weight:800;line-height:1;display:flex;align-items:center;justify-content:center;}
.tutorial-ayuda.abierta span{border-color:var(--accent);color:var(--accent);}
.avisos-app{position:fixed;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 16px));z-index:1100;display:flex;flex-direction:column;gap:6px;pointer-events:none;background:transparent;min-height:0}
.aviso-app{display:flex;align-items:flex-start;gap:8px;background:var(--card);color:var(--text);border:1px solid var(--accent);border-left:5px solid var(--accent);border-radius:12px;padding:10px 6px 10px 12px;font-size:14px;line-height:1.35;box-shadow:var(--shadow-lg)}
.aviso-app span{flex:1 1 auto}
.dialogo-fondo{position:fixed;inset:0;z-index:1200;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;min-height:0}
.dialogo-app{width:min(460px,100%);max-height:85vh;overflow:auto;background:var(--card);color:var(--text);border:1px solid var(--border);border-radius:16px;padding:18px 16px 14px;box-shadow:var(--shadow-lg)}
.dialogo-dice{white-space:pre-line;font-size:15px;line-height:1.4;margin-bottom:12px}
.dialogo-botones{display:flex;gap:8px;margin-top:12px}
.dialogo-botones .btn{flex:1;min-height:44px}
.aviso-app button{pointer-events:auto;flex:0 0 auto;min-width:40px;min-height:40px;border:0;background:transparent;color:var(--muted);font-size:16px;cursor:pointer}
.tutorial-ayuda.nueva span{border-color:var(--accent);background:var(--accent);color:#1a1405;box-shadow:0 0 0 4px rgba(226,176,62,.22);}
.card.tutorial{margin:10px 16px;border:1px solid var(--accent)}
.card.tutorial-opinion{margin:10px 16px;border:1px solid var(--gold)}
.tutorial-img{display:block;width:100%;height:auto;max-height:46vh;object-fit:contain;border-radius:10px;margin-top:8px;border:1px solid var(--border);background:#0C1207}
`;
