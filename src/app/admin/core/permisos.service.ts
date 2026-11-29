import { Injectable, computed, inject, signal } from '@angular/core';
import { UsuarioAcceso } from './modelos';
import { SUPABASE_CLIENTE, SUPABASE_CONFIGURADO } from './supabase.client';

interface PerfilFila {
  id: string;
  nombre: string;
  correo: string;
  avatar_url?: string | null;
  proveedor?: string | null;
  created_at: string;
}

interface RolFila {
  user_id: string;
  role: string;
}

@Injectable({ providedIn: 'root' })
export class PermisosService {
  private readonly supabase = inject(SUPABASE_CLIENTE);
  private readonly configurado = inject(SUPABASE_CONFIGURADO);

  private readonly usuariosState = signal<UsuarioAcceso[]>([]);
  private readonly cargandoState = signal(false);

  readonly usuarios = this.usuariosState.asReadonly();
  readonly cargando = this.cargandoState.asReadonly();
  readonly total = computed(() => this.usuariosState().length);
  readonly administradores = computed(() => this.usuariosState().filter((u) => u.esAdmin).length);
  readonly pendientes = computed(() => this.usuariosState().filter((u) => !u.esAdmin).length);

  async cargar(): Promise<void> {
    if (!this.configurado) return;
    this.cargandoState.set(true);

    const [perfilesRes, rolesRes] = await Promise.all([
      this.cargarPerfiles(),
      this.supabase.from('user_roles').select('user_id,role').eq('role', 'admin'),
    ]);

    this.cargandoState.set(false);
    if (perfilesRes.error || !perfilesRes.data) return;

    const rolesAdmin = new Set(
      (rolesRes.error || !rolesRes.data ? [] : (rolesRes.data as RolFila[])).map((r) => r.user_id),
    );

    this.usuariosState.set(
      (perfilesRes.data as PerfilFila[]).map((fila) => this.mapearUsuario(fila, rolesAdmin.has(fila.id))),
    );
  }

  private async cargarPerfiles() {
    const completo = await this.supabase
      .from('profiles')
      .select('id,nombre,correo,avatar_url,proveedor,created_at')
      .order('created_at', { ascending: false });
    if (!completo.error) return completo;

    return this.supabase
      .from('profiles')
      .select('id,nombre,correo,created_at')
      .order('created_at', { ascending: false });
  }

  async otorgarAdmin(userId: string): Promise<boolean> {
    if (!this.configurado) return false;
    const { error } = await this.supabase
      .from('user_roles')
      .upsert({ user_id: userId, role: 'admin' }, { onConflict: 'user_id' });

    if (error) return false;
    this.usuariosState.update((usuarios) =>
      usuarios.map((u) => (u.id === userId ? { ...u, esAdmin: true } : u)),
    );
    return true;
  }

  async revocarAdmin(userId: string, usuarioActualId: string | undefined): Promise<{ ok: boolean; error?: string }> {
    if (!this.configurado) return { ok: false, error: 'Supabase no está configurado.' };
    if (userId === usuarioActualId) {
      return { ok: false, error: 'No puedes quitarte tu propio acceso de administrador.' };
    }

    const { error } = await this.supabase
      .from('user_roles')
      .delete()
      .eq('user_id', userId)
      .eq('role', 'admin');

    if (error) return { ok: false, error: 'No pudimos actualizar el permiso. Inténtalo de nuevo.' };
    this.usuariosState.update((usuarios) =>
      usuarios.map((u) => (u.id === userId ? { ...u, esAdmin: false } : u)),
    );
    return { ok: true };
  }

  private mapearUsuario(fila: PerfilFila, esAdmin: boolean): UsuarioAcceso {
    return {
      id: fila.id,
      nombre: fila.nombre,
      correo: fila.correo,
      avatarUrl: fila.avatar_url ?? '',
      proveedor: fila.proveedor ?? 'email',
      creadoEn: fila.created_at,
      esAdmin,
    };
  }
}
