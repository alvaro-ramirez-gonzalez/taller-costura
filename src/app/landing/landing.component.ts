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
      titulo: 'Bolsos y mochilas tejidos',
      descripcion: 'Bolsos y mochilas hechos a mano con hilos resistentes, diseños propios y detalles que los hacen únicos.',
      precio: 'Cotización según el modelo',
      etiqueta: 'Tejido a mano',
      icono: 'shopping_bag',
      beneficios: ['Diseños exclusivos', 'Colores a elección', 'Asas y remates reforzados'],
    },
    {
      titulo: 'Tapices y decoración',
      descripcion: 'Tapices tejidos para dar calidez a tus espacios, con texturas, colores y medidas pensadas para tu hogar.',
      precio: 'Cotización según medidas',
      etiqueta: 'Decoración artesanal',
      icono: 'wall_art',
      beneficios: ['Medidas personalizadas', 'Paleta de colores a elección', 'Piezas únicas'],
    },
    {
      titulo: 'Maceteros tejidos',
      descripcion: 'Maceteros y fundas tejidas para plantas, elaborados a mano con fibras naturales y acabados cuidados.',
      precio: 'Cotización por unidad',
      etiqueta: 'Detalle para el hogar',
      icono: 'potted_plant',
      beneficios: ['Distintos tamaños', 'Fibras naturales', 'Ideal para regalo'],
    },
  ];

  // Lista de nombres para el selector del formulario de contacto.
  get titulosServicios(): string[] {
    const productosActivos = this.catalogo.productos().filter((producto) => producto.estado === 'activo');
    return [...new Set([...this.servicios.map((s) => s.titulo), ...productosActivos.map((p) => p.nombre)])];
  }
}
