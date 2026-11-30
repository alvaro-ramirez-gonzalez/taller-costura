import { Component, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { WorkshopService } from '../../core/workshop.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly taller = inject(WorkshopService);

  readonly tallerNombre = this.taller.datos;
  readonly mostrarContrasena = signal(false);
  readonly cargando = signal(false);
  readonly cargandoGoogle = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly anio = new Date().getFullYear();

  private readonly returnUrl: string;

  readonly formulario = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    contrasena: ['', [Validators.required]],
  });

  constructor() {
    const parametros = this.ruta.snapshot.queryParamMap;
    this.returnUrl = this.urlSegura(parametros.get('returnUrl'));

    if (parametros.get('sesion') === 'cerrada') {
      this.aviso.set('Cerraste sesión correctamente. Tus datos siguen guardados en este equipo.');
    } else if (parametros.get('sesion') === 'inactiva') {
      this.aviso.set('Cerramos tu sesión por inactividad. Vuelve a iniciar sesión para continuar.');
    } else if (parametros.get('registrado') === '1') {
      this.aviso.set('La cuenta de administrador quedó creada. Ya puedes iniciar sesión.');
    }

    // Un error del proveedor manda sobre el aviso genérico de "sin permisos".
    const codigoErrorOauth = parametros.get('error');
    const descripcionErrorOauth = parametros.get('error_description') ?? '';
    if (codigoErrorOauth || descripcionErrorOauth) {
      sessionStorage.removeItem('auth-google-pendiente');
      const cancelado =
        codigoErrorOauth === 'access_denied' ||
        descripcionErrorOauth.toLowerCase().includes('access_denied');
      this.error.set(
        cancelado
          ? 'Cancelaste el inicio de sesión con Google. Puedes intentarlo de nuevo cuando quieras.'
          : 'No pudimos iniciar sesión con Google. Inténtalo de nuevo en unos minutos.',
      );
    }

    effect(() => {
      if (!this.auth.listo()) return;

      const pendienteGoogle = sessionStorage.getItem('auth-google-pendiente') === '1';

      if (this.auth.autenticado() && this.auth.esAdmin()) {
        sessionStorage.removeItem('auth-google-pendiente');
        void this.router.navigateByUrl(this.returnUrl);
        return;
      }

      // Solo se muestra este rechazo si venimos de Google y no hubo un error del proveedor.
      if (pendienteGoogle && !this.auth.autenticado()) {
        sessionStorage.removeItem('auth-google-pendiente');
        this.cargandoGoogle.set(false);
        this.error.set(
          'Tu cuenta de Google fue registrada, pero aún no tiene permiso de acceso. Un administrador debe aprobarla desde Permisos.',
        );
        return;
      }

      if (this.auth.accesoPendiente() && this.auth.autenticado() && !this.auth.esAdmin()) {
        sessionStorage.removeItem('auth-google-pendiente');
        void this.resolverAccesoPendiente();
      }
    });
  }

  get correo() {
    return this.formulario.controls.correo;
  }

  get contrasena() {
    return this.formulario.controls.contrasena;
  }

  mensajeCorreo(): string {
    const control = this.correo;
    if (!control.touched || control.valid) return '';
    if (control.hasError('required')) return 'Escribe tu correo electrónico.';
    if (control.hasError('email')) return 'El correo no tiene un formato válido.';
    return 'Revisa este campo.';
  }

  mensajeContrasena(): string {
    const control = this.contrasena;
    if (!control.touched || control.valid) return '';
    return 'Escribe tu contraseña.';
  }

  alternarContrasena(): void {
    this.mostrarContrasena.update((valor) => !valor);
  }

  recuperarContrasena(): void {
    this.error.set('');
    this.aviso.set(
      'Por seguridad, la recuperación de acceso la gestiona el administrador del taller. Escríbele para restablecer tu contraseña.',
    );
  }

  async entrarConGoogle(): Promise<void> {
    this.error.set('');
    this.aviso.set('');
    this.cargandoGoogle.set(true);
    sessionStorage.setItem('auth-google-pendiente', '1');

    const resultado = await this.auth.iniciarSesionConGoogle(this.returnUrl);
    if (!resultado.ok) {
      sessionStorage.removeItem('auth-google-pendiente');
      this.cargandoGoogle.set(false);
      this.error.set(resultado.error ?? 'No pudimos iniciar sesión con Google. Inténtalo de nuevo.');
    }
  }

  async enviar(): Promise<void> {
    this.error.set('');
    this.aviso.set('');

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.error.set('Revisa los campos marcados antes de continuar.');
      return;
    }

    this.cargando.set(true);
    const resultado = await this.auth.iniciarSesion(
      this.formulario.controls.correo.value,
      this.formulario.controls.contrasena.value,
    );
    this.cargando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error ?? 'No pudimos iniciar sesión. Inténtalo de nuevo.');
      if (resultado.campo === 'correo') this.correo.markAsTouched();
      if (resultado.campo === 'contrasena') this.contrasena.markAsTouched();
      return;
    }

    await this.router.navigateByUrl(this.returnUrl);
  }

  private async resolverAccesoPendiente(): Promise<void> {
    await this.auth.cerrarSesion();
    this.cargandoGoogle.set(false);
    this.error.set(
      'Tu cuenta fue registrada, pero aún no tiene permiso de acceso. Un administrador debe aprobarla desde Permisos.',
    );
  }

  private urlSegura(valor: string | null): string {
    if (valor && valor.startsWith('/admin') && !valor.startsWith('//')) return valor;
    return '/admin/resumen';
  }
}
