import { Injectable, computed, inject, signal } from '@angular/core';
import { SUPABASE_CLIENTE, SUPABASE_CONFIGURADO } from './supabase.client';
import { Administrador, ResultadoAcceso } from './modelos';

interface RegistroAdministrador {
  nombre: string;
  correo: string;
  contrasena: string;
  codigo: string;
}

const CODIGO_INVITACION = 'TALLER-2026';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SUPABASE_CLIENTE);
  private readonly configurado = inject(SUPABASE_CONFIGURADO);
  private readonly sesionActual = signal<Administrador | null>(null);
  private readonly listoState = signal(false);
  private readonly esAdminState = signal(false);
  private readonly accesoPendienteState = signal(false);

  readonly sesion = this.sesionActual.asReadonly();
  readonly autenticado = computed(() => this.sesionActual() !== null);
  readonly esAdmin = this.esAdminState.asReadonly();
  readonly listo = this.listoState.asReadonly();
  readonly accesoPendiente = this.accesoPendienteState.asReadonly();

  constructor() {
    void this.inicializar();
  }

  async inicializar(): Promise<void> {
    if (!this.configurado) {
      this.listoState.set(true);
      return;
    }

    const { data } = await this.supabase.auth.getSession();
    if (data.session?.user) {
      this.sesionActual.set(this.mapearUsuario(data.session.user));
      await Promise.all([
        this.cargarPerfil(data.session.user.id, data.session.user.email ?? ''),
        this.cargarRol(data.session.user.id),
      ]);
    } else {
      this.esAdminState.set(false);
    }

    this.supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (!user) {
        this.sesionActual.set(null);
        this.esAdminState.set(false);
        return;
      }
      this.sesionActual.set(this.mapearUsuario(user));
      void this.cargarPerfil(user.id, user.email ?? '');
      void this.verificarAcceso(user.id);
    });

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
      await this.supabase.auth.signOut();
    }
    this.sesionActual.set(null);
    this.esAdminState.set(false);
    this.accesoPendienteState.set(false);
  }

  limpiarAccesoPendiente(): void {
    this.accesoPendienteState.set(false);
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
