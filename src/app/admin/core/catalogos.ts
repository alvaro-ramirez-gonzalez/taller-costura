import { CategoriaProducto, EstadoPedido, EstadoProducto, EstadoSolicitud } from './modelos';

export const CATEGORIAS_PRODUCTO: CategoriaProducto[] = [
  'Bolsos',
  'Mochilas',
  'Tapices',
  'Maceteros',
];

export const ESTADOS_PRODUCTO: Array<{ valor: EstadoProducto; etiqueta: string }> = [
  { valor: 'activo', etiqueta: 'Activo' },
  { valor: 'oculto', etiqueta: 'Oculto' },
];

export const ESTADOS_PEDIDO: EstadoPedido[] = ['pendiente', 'en proceso', 'listo', 'entregado'];

export const ETIQUETA_ESTADO: Record<EstadoPedido, string> = {
  pendiente: 'Pendiente',
  'en proceso': 'En proceso',
  listo: 'Listo',
  entregado: 'Entregado',
};

export const CLASE_ESTADO: Record<EstadoPedido, string> = {
  pendiente: 'estado--pendiente',
  'en proceso': 'estado--proceso',
  listo: 'estado--listo',
  entregado: 'estado--entregado',
};

export const ESTADOS_SOLICITUD: EstadoSolicitud[] = ['nueva', 'contactada', 'confirmada', 'cancelada'];

export const ETIQUETA_SOLICITUD: Record<EstadoSolicitud, string> = {
  nueva: 'Nueva',
  contactada: 'Contactada',
  confirmada: 'Confirmada',
  cancelada: 'Cancelada',
};

export const CLASE_SOLICITUD: Record<EstadoSolicitud, string> = {
  nueva: 'estado--pendiente',
  contactada: 'estado--proceso',
  confirmada: 'estado--listo',
  cancelada: 'estado--entregado',
};

export const ICONO_CATEGORIA: Record<CategoriaProducto, string> = {
  Bolsos: 'shopping_bag',
  Mochilas: 'backpack',
  Tapices: 'wall_art',
  Maceteros: 'potted_plant',
};
