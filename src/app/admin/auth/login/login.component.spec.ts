import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { proveedoresSupabaseFake } from '../../core/testing/proveedores-fake';
import { reiniciarSupabaseFake } from '../../core/testing/supabase-fake';
import { LoginComponent } from './login.component';

function crearConParametros(params: Record<string, string>) {
  const ruta = TestBed.inject(ActivatedRoute);
  Object.defineProperty(ruta, 'snapshot', {
    configurable: true,
    value: { queryParamMap: convertToParamMap(params) },
  });
  return TestBed.createComponent(LoginComponent);
}

describe('LoginComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    reiniciarSupabaseFake();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), ...proveedoresSupabaseFake()],
    }).compileComponents();
  });

  it('muestra el formulario de acceso en español', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Iniciar sesión');
    expect(texto).toContain('¿Olvidaste tu contraseña?');
    expect(fixture.nativeElement.querySelector('#login-correo')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#login-contrasena')).toBeTruthy();
  });

  it('ofrece volver a la página principal', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    const volver = (fixture.nativeElement as HTMLElement).querySelector('.auth-volver');
    expect(volver?.textContent).toContain('Volver a la página principal');
    expect(volver?.getAttribute('href')).toBe('/');
  });

  it('bloquea el envío y muestra error cuando los campos están vacíos', async () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const componente = fixture.componentInstance;
    fixture.detectChanges();

    await componente.enviar();
    fixture.detectChanges();

    expect(componente.error()).toContain('Revisa los campos');
    expect(componente.formulario.invalid).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Escribe tu correo electrónico');
  });

  it('muestra la cancelación de Google sin el aviso de permisos', () => {
    sessionStorage.setItem('auth-google-pendiente', '1');
    const fixture = crearConParametros({
      error: 'access_denied',
      error_description: 'User denied access',
    });
    const componente = fixture.componentInstance;
    fixture.detectChanges();

    expect(componente.error()).toContain('Cancelaste');
    expect(componente.error()).not.toContain('permisos');
    expect(sessionStorage.getItem('auth-google-pendiente')).toBeNull();
  });

  it('informa un error del proveedor distinto de la falta de permisos', () => {
    const fixture = crearConParametros({
      error: 'server_error',
      error_description: 'Provider is not enabled',
    });
    const componente = fixture.componentInstance;
    fixture.detectChanges();

    expect(componente.error()).toContain('No pudimos iniciar sesión con Google');
    expect(componente.error()).not.toContain('permisos');
  });

  it('alterna la visibilidad de la contraseña', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const componente = fixture.componentInstance;

    expect(componente.mostrarContrasena()).toBe(false);
    componente.alternarContrasena();
    expect(componente.mostrarContrasena()).toBe(true);
  });
});
