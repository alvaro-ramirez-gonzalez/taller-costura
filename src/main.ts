import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig)
  .then(() => cargarMomentos())
  .catch((err) => console.error(err));

/**
 * Carga los efectos visuales desde public/ en tiempo de ejecución.
 * Así Vite no intenta resolverlos como módulos del bundle y no genera
 * el error de pre-transform en desarrollo.
 */
function cargarMomentos(): void {
  const script = document.createElement('script');
  script.type = 'module';
  script.src = new URL('assets/moments/moments.js', document.baseURI).href;
  document.head.appendChild(script);
}
