import { Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { formatearFecha, iniciales } from '../core/formato';
import { UsuarioAcceso } from '../core/modelos';
import { PermisosService } from '../core/permisos.service';
import { ToastService } from '../core/toast.service';
import { PageHeaderComponent } from '../shared/page-header.component';

type FiltroPermiso = 'todos' | 'admin' | 'pendiente';

@Component({
  selector: 'app-permissions',
  standalone: true,
  imports: [PageHeaderComponent],
  templateUrl: './permissions.component.html',
  styles: `
    .permiso-usuario {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 0;
    }

    .permiso-avatar,
    .permiso-iniciales {
      width: 2.5rem;
      height: 2.5rem;
      border-radius: 999px;
      flex: none;
    }

    .permiso-avatar {
      object-fit: cover;
      border: 1px solid var(--adm-linea);
      background: var(--adm-fondo);
    }

    .permiso-iniciales {
      display: grid;
      place-items: center;
      background: var(--adm-tinta);
      color: var(--adm-blanco);
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.04em;
    }

    .permiso-datos {
      display: grid;
      gap: 0.1rem;
      min-width: 0;
    }

    .permiso-nombre {
      margin: 0;
      color: var(--adm-tinta);
      font-size: 0.88rem;
      font-weight: 700;
      overflow-wrap: anywhere;
    }

    .permiso-correo {
      margin: 0;
      color: var(--adm-gris);
      font-size: 0.78rem;
      overflow-wrap: anywhere;
    }

    .permiso-meta {
      display: grid;
      gap: 0.15rem;
      font-size: 0.78rem;
      color: var(--adm-gris-oscuro);
    }

    .permiso-proveedor {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      width: fit-content;
      padding: 0.15rem 0.5rem;
      border-radius: 999px;
      background: var(--adm-fondo);
      border: 1px solid var(--adm-linea);
      color: var(--adm-gris-oscuro);
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }

    .permiso-acciones {
      display: flex;
      justify-content: flex-end;
    }

    .permiso-movil {
      display: grid;
      gap: 0.75rem;
      padding: 0.95rem;
      border: 1px solid var(--adm-linea);
      border-radius: var(--adm-radio);
      background: var(--adm-blanco);
      box-shadow: var(--adm-sombra-suave);
    }

    .permiso-movil__cabecera {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .permiso-movil__pie {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    @media (min-width: 901px) {
      .lista-permisos-movil {
        display: none;
      }
    }

    @media (max-width: 900px) {
      .tabla-permisos {
        display: none;
      }
    }
  `,
})
export class PermissionsComponent {
  private readonly servicio = inject(PermisosService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly usuarios = this.servicio.usuarios;
  readonly cargando = this.servicio.cargando;
  readonly sesion = this.auth.sesion;
  readonly filtro = signal<FiltroPermiso>('todos');
  readonly procesando = signal<string | null>(null);

  readonly filtrados = computed(() => {
    const filtro = this.filtro();
    const usuarios = this.usuarios();
    if (filtro === 'admin') return usuarios.filter((u) => u.esAdmin);
    if (filtro === 'pendiente') return usuarios.filter((u) => !u.esAdmin);
    return usuarios;
  });

  readonly sinResultados = computed(() => this.usuarios().length > 0 && this.filtrados().length === 0);

  constructor() {
    void this.servicio.cargar();
  }

  contar(filtro: FiltroPermiso): number {
    if (filtro === 'admin') return this.usuarios().filter((u) => u.esAdmin).length;
    if (filtro === 'pendiente') return this.usuarios().filter((u) => !u.esAdmin).length;
    return this.usuarios().length;
  }

  iniciales(nombre: string): string {
    return iniciales(nombre);
  }

  formatearFecha(valor: string): string {
    return formatearFecha(valor);
  }

  etiquetaProveedor(proveedor: string): string {
    if (proveedor === 'google') return 'Google';
    if (proveedor === 'email') return 'Correo';
    return proveedor;
  }

  esUsuarioActual(usuario: UsuarioAcceso): boolean {
    return this.sesion()?.id === usuario.id;
  }

  recargar(): void {
    void this.servicio.cargar();
  }

  async otorgar(usuario: UsuarioAcceso): Promise<void> {
    this.procesando.set(usuario.id);
    const ok = await this.servicio.otorgarAdmin(usuario.id);
    this.procesando.set(null);
    if (!ok) {
      this.toast.mostrar('No pudimos otorgar el acceso. Inténtalo de nuevo.', 'error');
      return;
    }
    this.toast.mostrar(`${usuario.nombre} ahora tiene acceso de administrador.`);
  }

  async revocar(usuario: UsuarioAcceso): Promise<void> {
    this.procesando.set(usuario.id);
    const resultado = await this.servicio.revocarAdmin(usuario.id, this.sesion()?.id);
    this.procesando.set(null);
    if (!resultado.ok) {
      this.toast.mostrar(resultado.error ?? 'No pudimos revocar el acceso.', 'error');
      return;
    }
    this.toast.mostrar(`Se revocó el acceso de administrador para ${usuario.nombre}.`);
  }
}
