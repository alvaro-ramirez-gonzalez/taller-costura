import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { CatalogService } from '../admin/core/catalog.service';
import { proveedoresSupabaseFake } from '../admin/core/testing/proveedores-fake';
import { establecerFilas, reiniciarSupabaseFake } from '../admin/core/testing/supabase-fake';
import { LandingComponent } from './landing.component';

async function configurar(): Promise<void> {
  TestBed.resetTestingModule();
  await TestBed.configureTestingModule({
    imports: [LandingComponent],
    providers: [provideRouter([]), ...proveedoresSupabaseFake()],
  }).compileComponents();
}

function montar(): HTMLElement {
  const fixture = TestBed.createComponent(LandingComponent);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function filaProducto(nombre: string, estado: 'activo' | 'oculto', destacado = false) {
  return {
    id: nombre,
    nombre,
    descripcion: 'Descripción del producto de prueba.',
    categoria: 'Confección' as const,
    precio: 540,
    imagenes: [],
    estado,
    destacado,
    created_at: new Date().toISOString(),
  };
}

describe('LandingComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    reiniciarSupabaseFake();
  });

  it('publica solo los productos activos destacados', async () => {
    await configurar();
    const catalogo = TestBed.inject(CatalogService);
    establecerFilas({
      products: [
        filaProducto('Blusa de seda a medida', 'activo', true),
        filaProducto('Pantalón sin destacar', 'activo'),
        filaProducto('Muestra confidencial del taller', 'oculto', true),
      ],
    });
    await catalogo.cargar();

    const elemento = montar();
    const texto = elemento.textContent ?? '';
    const seccionProductos = elemento.querySelector('#productos');

    expect(texto).toContain('Productos del taller');
    expect(seccionProductos?.textContent).toContain('Blusa de seda a medida');
    expect(seccionProductos?.textContent).not.toContain('Pantalón sin destacar');
    expect(seccionProductos?.textContent).not.toContain('Muestra confidencial del taller');
    expect(texto).toContain('1 pieza disponible');
    expect(texto).toContain('$540.00');
    expect(elemento.querySelectorAll('.producto').length).toBeGreaterThan(0);
  });

  it('oculta la sección si no hay productos destacados activos', async () => {
    await configurar();
    const catalogo = TestBed.inject(CatalogService);
    establecerFilas({
      products: [
        filaProducto('Pieza activa sin destacar', 'activo'),
        filaProducto('Muestra confidencial del taller', 'oculto', true),
      ],
    });
    await catalogo.cargar();

    const elemento = montar();

    expect(elemento.querySelector('#productos')).toBeNull();
    expect(elemento.textContent).not.toContain('Muestra confidencial del taller');
  });
});
