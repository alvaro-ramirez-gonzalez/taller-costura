import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { SUPABASE_CLIENTE, SUPABASE_CONFIGURADO } from './supabase.client';
import { Administrador, ResultadoAcceso } from './modelos';

interface RegistroAdministrador {
  nombre: string;
  correo: string;
  contrasena: string;
  codigo: string;
}

const CODIGO_INVITACION = 'TALLER-2026';
const MINUTOS_INACTIVIDAD = 30;
const UMBRAL_INACTIVIDAD_MS = MINUTOS_INACTIVIDAD * 60 * 1000;
const INTERVALO_VERIFICACION_MS = 30_000;
const CLAVE_ULTIMA_ACTIVIDAD = 'taller-ultima-actividad';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SUPABASE_CLIENTE);
  private readonly configurado = inject(SUPABASE_CONFIGURADO);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sesionActual = signal<Administrador | null>(null);
  private readonly listoState = signal(false);
  private readonly esAdminState = signal(false);
  private readonly accesoPendienteState = signal(false);
  private ultimaActividad = 0;
  private temporizadorInactividad: ReturnType<typeof setInterval> | null = null;

  readonly sesion = this.sesionActual.asReadonly();
  readonly autenticado = computed(() => this.sesionActual() !== null);
  readonly esAdmin = this.esAdminState.asReadonly();
  readonly listo = this.listoState.asReadonly();
  readonly accesoPendiente = this.accesoPendienteState.asReadonly();

  constructor() {
    this.ultimaActividad = this.leerUltimaActividad();
    this.instalarEscuchasActividad();
    this.temporizadorInactividad = setInterval(() => {
      if (this.autenticado() && !this.sesionVigente()) void this.cerrarSesion();
    }, INTERVALO_VERIFICACION_MS);
    this.destroyRef.onDestroy(() => this.removerEscuchasActividad());
    void this.inicializar();
  }

  /** Indica si la sesión sigue dentro del tiempo de inactividad permitido. */
  sesionVigente(): boolean {
    if (this.ultimaActividad <= 0) return true;
    return Date.now() - this.ultimaActividad < UMBRAL_INACTIVIDAD_MS;
  }

  /** Registra interacción del usuario. La renovación automática del token no la cuenta. */
  registrarActividad(ahora = Date.now()): void {
    this.ultimaActividad = ahora;
    try {
      localStorage.setItem(CLAVE_ULTIMA_ACTIVIDAD, String(ahora));
    } catch {
      // Almacenamiento bloqueado: la inactividad se sigue controlando en memoria.
    }
  }

  async inicializar(): Promise<void> {
    if (!this.configurado) {
      this.listoState.set(true);
      return;
    }

    // Suscribirse antes de leer la sesión para no perder eventos durante la espera.
    this.supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user;
      if (event === 'SIGNED_OUT' || !user) {
        this.sesionActual.set(null);
        this.esAdminState.set(false);
        this.limpiarActividad();
        return;
      }
      this.sesionActual.set(this.mapearUsuario(user));
      // TOKEN_REFRESHED no cuenta como actividad: el auto-refresh duraría para siempre.
      if (event === 'SIGNED_IN') this.registrarActividad();
      void this.cargarPerfil(user.id, user.email ?? '');
      void this.verificarAcceso(user.id);
    });

    const { data } = await this.supabase.auth.getSession();
    if (data.session?.user) {
      if (!this.sesionVigente()) {
        await this.cerrarSesion();
        this.listoState.set(true);
        return;
      }
      this.registrarActividad();
      this.sesionActual.set(this.mapearUsuario(data.session.user));
      await Promise.all([
        this.cargarPerfil(data.session.user.id, data.session.user.email ?? ''),
        this.cargarRol(data.session.user.id),
      ]);
    } else {
      this.esAdminState.set(false);
    }

    this.listoState.set(true);
  }

  async iniciarSesion(correo: string, contrasena: string): Promise<ResultadoAcceso> {
    if (!this.configurado) {
      return { ok: false, error: 'Supabase no está configurado. Agrega tu anon key en environments.' };
    }

    this.accesoPendienteState.set(false);
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email: correo.trim().toLowerCase(),
      password: contrasena,
    });

    if (error) {
      return this.mapearErrorAuth(error.message, 'login');
    }

    if (data.user) {
      this.registrarActividad();
      this.sesionActual.set(this.mapearUsuario(data.user));
      await Promise.all([
        this.cargarPerfil(data.user.id, data.user.email ?? correo),
        this.cargarRol(data.user.id),
      ]);
    }
    if (!this.esAdminState()) {
      if (this.configurado) await this.supabase.auth.signOut();
      this.sesionActual.set(null);
      return {
        ok: false,
        error: 'Tu cuenta no tiene permisos de administrador. Si te registraste con Google, espera a que un administrador apruebe tu acceso.',
      };
    }
    return { ok: true };
  }

  async iniciarSesionConGoogle(returnUrl = '/admin/resumen'): Promise<ResultadoAcceso> {
    if (!this.configurado) {
      return { ok: false, error: 'Supabase no está configurado. Agrega tu anon key en environments.' };
    }

    this.accesoPendienteState.set(false);
    const redirectTo = new URL('/admin/login', window.location.origin);
    redirectTo.searchParams.set('returnUrl', returnUrl);

    const { error } = await this.supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectTo.toString() },
    });

    if (error) {
      return { ok: false, error: 'No pudimos iniciar sesión con Google. Inténtalo de nuevo.' };
    }

    return { ok: true };
  }

  async registrar(datos: RegistroAdministrador): Promise<ResultadoAcceso> {
    if (!this.configurado) {
      return { ok: false, error: 'Supabase no está configurado. Agrega tu anon key en environments.' };
    }

    if (datos.codigo.trim().toUpperCase() !== CODIGO_INVITACION) {
      return {
        ok: false,
        campo: 'codigo',
        error: 'El código de invitación no es válido. Solicítalo al administrador del taller.',
      };
    }

    const correo = datos.correo.trim().toLowerCase();
    const nombre = datos.nombre.trim();
    const { data, error } = await this.supabase.auth.signUp({
      email: correo,
      password: datos.contrasena,
      options: {
        data: { nombre },
      },
    });

    if (error) {
      return this.mapearErrorAuth(error.message, 'registro');
    }

    if (data.user) {
      this.registrarActividad();
      this.sesionActual.set({
        id: data.user.id,
        nombre,
        correo,
        creadoEn: data.user.created_at ?? new Date().toISOString(),
      });
      await Promise.all([this.cargarPerfil(data.user.id, correo), this.cargarRol(data.user.id)]);
    }

    if (!this.esAdminState()) {
      if (this.configurado) await this.supabase.auth.signOut();
      this.sesionActual.set(null);
      return {
        ok: false,
        error:
          'La cuenta fue creada, pero no tiene rol de administrador. Un administrador debe asignarte el rol antes de ingresar.',
      };
    }

    return { ok: true };
  }

  async cerrarSesion(): Promise<void> {
    if (this.configurado) {
      try {
        // Revoca el refresh token en el servidor; si falla, al menos se borra este dispositivo.
        const { error } = await this.supabase.auth.signOut({ scope: 'global' });
        if (error) await this.supabase.auth.signOut({ scope: 'local' });
      } catch {
        try {
          await this.supabase.auth.signOut({ scope: 'local' });
        } catch {
          // La limpieza local se hace de todas formas más abajo.
        }
      }
    }
    this.limpiarEstadoSesion();
  }

  limpiarAccesoPendiente(): void {
    this.accesoPendienteState.set(false);
  }

  private readonly alInteractuar = (): void => {
    // Antes de inicializar no se puede saber si hay sesión guardada que haya caducado.
    if (!this.listo()) return;
    if (this.autenticado() && !this.sesionVigente()) {
      void this.cerrarSesion();
      return;
    }
    this.registrarActividad();
  };

  private readonly alCambiarVisibilidad = (): void => {
    if (document.visibilityState === 'visible') this.alInteractuar();
  };

  private instalarEscuchasActividad(): void {
    const eventos = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'focus'] as const;
    for (const evento of eventos) {
      window.addEventListener(evento, this.alInteractuar, { passive: true });
    }
    document.addEventListener('visibilitychange', this.alCambiarVisibilidad);
  }

  private removerEscuchasActividad(): void {
    const eventos = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'focus'] as const;
    for (const evento of eventos) {
      window.removeEventListener(evento, this.alInteractuar);
    }
    document.removeEventListener('visibilitychange', this.alCambiarVisibilidad);
    if (this.temporizadorInactividad !== null) {
      clearInterval(this.temporizadorInactividad);
      this.temporizadorInactividad = null;
    }
  }

  private limpiarEstadoSesion(): void {
    this.sesionActual.set(null);
    this.esAdminState.set(false);
    this.accesoPendienteState.set(false);
    this.limpiarActividad();
    try {
      sessionStorage.removeItem('auth-google-pendiente');
    } catch {
      // Almacenamiento de sesión no disponible.
    }
  }

  private limpiarActividad(): void {
    this.ultimaActividad = 0;
    try {
      localStorage.removeItem(CLAVE_ULTIMA_ACTIVIDAD);
    } catch {
      // Almacenamiento bloqueado: sólo se limpia el valor en memoria.
    }
  }

  private leerUltimaActividad(): number {
    try {
      const valor = Number(localStorage.getItem(CLAVE_ULTIMA_ACTIVIDAD));
      return Number.isFinite(valor) && valor > 0 ? valor : 0;
    } catch {
      return 0;
    }
  }

  private async cargarRol(userId: string): Promise<void> {
    const { data, error } = await this.supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();

    if (this.sesionActual()?.id !== userId) return;
    const esAdmin = !error && data?.role === 'admin';
    this.esAdminState.set(esAdmin);
    if (!esAdmin) {
      this.accesoPendienteState.set(true);
    }
  }

  private async verificarAcceso(userId: string): Promise<void> {
    await this.cargarRol(userId);
    if (this.sesionActual()?.id !== userId) return;
    if (this.esAdminState()) return;

    this.accesoPendienteState.set(true);
    if (this.configurado) await this.supabase.auth.signOut();
    this.sesionActual.set(null);
    this.esAdminState.set(false);
  }

  private async cargarPerfil(userId: string, correoFallback: string): Promise<void> {
    const { data } = await this.supabase
      .from('profiles')
      .select('id,nombre,correo,created_at')
      .eq('id', userId)
      .maybeSingle();

    if (!data) return;
    const actual = this.sesionActual();
    if (!actual || actual.id !== userId) return;
    this.sesionActual.set({
      id: data.id,
      nombre: data.nombre ?? actual.nombre,
      correo: data.correo ?? correoFallback,
      creadoEn: data.created_at ?? actual.creadoEn,
    });
  }

  private mapearUsuario(user: { id: string; email?: string; created_at?: string; user_metadata?: Record<string, unknown> }): Administrador {
    const metadata = user.user_metadata ?? {};
    // Google envía `full_name` y `name`; el registro por correo envía `nombre`.
    const nombre =
      this.textoMetadata(metadata['nombre']) ??
      this.textoMetadata(metadata['full_name']) ??
      this.textoMetadata(metadata['name']) ??
      user.email?.split('@')[0] ??
      'Administrador';
    return {
      id: user.id,
      nombre,
      correo: user.email ?? '',
      creadoEn: user.created_at ?? new Date().toISOString(),
    };
  }

  private textoMetadata(valor: unknown): string | null {
    if (typeof valor !== 'string') return null;
    const texto = valor.trim();
    return texto === '' ? null : texto;
  }

  private mapearErrorAuth(mensaje: string, contexto: 'login' | 'registro'): ResultadoAcceso {
    const texto = mensaje.toLowerCase();
    if (texto.includes('invalid login credentials')) {
      return {
        ok: false,
        campo: contexto === 'login' ? 'contrasena' : undefined,
        error: contexto === 'login'
          ? 'Correo o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.'
          : 'No pudimos crear la cuenta con esos datos.',
      };
    }
    if (texto.includes('already registered') || texto.includes('already been registered') || texto.includes('user already registered')) {
      return {
        ok: false,
        campo: 'correo',
        error: 'Ya existe una cuenta con este correo. Inicia sesión o usa otro correo.',
      };
    }
    if (texto.includes('password') && texto.includes('least')) {
      return { ok: false, campo: 'contrasena', error: 'La contraseña no cumple los requisitos de seguridad.' };
    }
    if (texto.includes('email')) {
      return { ok: false, campo: 'correo', error: 'El correo no tiene un formato válido o no se pudo usar.' };
    }
    return { ok: false, error: 'No pudimos completar la solicitud. Inténtalo de nuevo.' };
  }
}
