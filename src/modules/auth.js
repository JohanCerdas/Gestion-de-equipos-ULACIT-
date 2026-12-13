import { escape } from '../lib/ui.js';
export function loginView(configured, brand, message = '', testDemo = false) {
  return `<div class="login-layout"><section class="login-intro">${brand}<div><p class="eyebrow">RECURSOS PARA APRENDER</p><h1>El equipo que necesita.<br>Cuando lo necesita.</h1><p>Reserve, consulte y gestione los equipos de la universidad en un solo lugar.</p></div><small>Gestión de equipos · ULACIT</small></section>
    <main id="main" class="login-main"><div class="login-card"><p class="eyebrow">BIENVENIDO</p><h2>Acceda a su portal</h2><p class="muted">Gestione sus reservas y préstamos.</p>
    <div class="access-roles"><span>Administrador</span><span>Usuario</span></div>
    <form id="login-form"><label>Correo electrónico<input type="email" name="email" autocomplete="username" maxlength="254" required ${configured ? '' : 'disabled'}></label><label for="login-password">Contraseña</label><div class="password-field"><input type="password" id="login-password" name="password" autocomplete="current-password" required ${configured ? '' : 'disabled'}><button type="button" id="toggle-password" aria-controls="login-password" aria-pressed="false" aria-label="Mostrar contraseña" ${configured ? '' : 'disabled'}>Mostrar</button></div><p class="form-error" role="alert">${escape(message)}</p><button class="button full" type="submit" ${configured ? '' : 'disabled'}>Iniciar sesión</button></form>
    <p class="muted small">Ingrese con su cuenta. El portal se abrirá según el rol asignado por el administrador.</p>
    ${!configured ? '<div class="notice" role="status">El acceso está pendiente de activar. Primero se debe conectar el proyecto de Supabase y crear las cuentas iniciales.</div>' : ''}
    ${testDemo ? '<div class="demo-login"><h3>Entorno de pruebas</h3><p class="muted small">Datos ficticios en memoria. Sin autenticación real. Los cambios se pierden al recargar.</p><div class="button-row"><button class="button secondary" data-demo="user">Demo usuario</button><button class="button secondary" data-demo="admin">Demo administrador</button></div></div>' : ''}
    <p class="login-footer">Horario de Costa Rica · UTC−6</p></div></main></div>`;
}
