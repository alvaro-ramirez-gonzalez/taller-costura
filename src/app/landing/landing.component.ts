import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../admin/core/catalog.service';
import { WorkshopService } from '../admin/core/workshop.service';
import { HeaderComponent } from '../header/header.component';
import { HeroComponent } from '../hero/hero.component';
import { ProductCardComponent } from '../product-card/product-card.component';
import { ServiceCardComponent } from '../service-card/service-card.component';
import { ContactComponent } from '../contact/contact.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, HeaderComponent, HeroComponent, ProductCardComponent, ServiceCardComponent, ContactComponent],
  templateUrl: './landing.component.html',
})
export class LandingComponent {
  private readonly catalogo = inject(CatalogService);
  private readonly taller = inject(WorkshopService);

  readonly productos = this.catalogo.destacadosActivos;
  readonly totalProductosActivos = this.catalogo.activos;
  readonly tallerDatos = this.taller.datos;

  get nombreTaller(): string {
    return this.tallerDatos().nombre;
  }

  get whatsapp(): string {
    return this.tallerDatos().whatsapp;
  }

  anio = new Date().getFullYear();

  // Datos de las 3 tarjetas de servicios.
  servicios = [
    {
      titulo: 'Arreglos y ajustes',
      descripcion: 'Bastas, entalles, cambios de cierres y ajustes precisos para que tus prendas favoritas vuelvan a quedarte perfectas.',
      precio: 'Cotización por cantidad',
      etiqueta: 'Ajuste al cuerpo',
      icono: 'straighten',
      beneficios: ['Bastas y dobladillos', 'Cambio de cierres', 'Ajustes de mangas y hombros'],
    },
    {
      titulo: 'Confección a medida',
      descripcion: 'Vestidos, camisas, pantalones y más, confeccionados con tus medidas y a partir de la idea que imaginas.',
      precio: 'Cotización por cantidad',
      etiqueta: 'Prenda exclusiva',
      icono: 'draw',
      beneficios: ['Toma de medidas personalizada', 'Prueba de calce', 'Acabados hechos para durar'],
    },
    {
      titulo: 'Uniformes y pedidos por lote',
      descripcion: 'Prendas para empresas, colegios y equipos, con costuras reforzadas y tallas consistentes.',
      precio: 'Cotización por cantidad',
      etiqueta: 'Empresas y equipos',
      icono: 'inventory_2',
      beneficios: ['Precios por volumen', 'Muestra antes de confeccionar', 'Bordados opcionales'],
    },
  ];

  // Lista de nombres para el selector del formulario de contacto.
  get titulosServicios(): string[] {
    const productosActivos = this.catalogo.productos().filter((producto) => producto.estado === 'activo');
    return [...new Set([...this.servicios.map((s) => s.titulo), ...productosActivos.map((p) => p.nombre)])];
  }
}
