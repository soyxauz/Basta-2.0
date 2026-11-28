# Basta 2.0 — Mazo Digital de 500+ Cartas

Aplicación web interactiva en español para jugar **Basta 2.0** con estética oscura de mesa, cartas físicas fieles al juego original (azules clásicas y rojas/doradas de reto), selector completo en cuadrícula `5×N` y soporte para cartas personalizadas ilimitadas.

## Características principales

- **Mazo base de 500 cartas curadas** organizadas en 4 secciones:
  - **Clásicas** (150 cartas)
  - **Creativas y TikTok** (150 cartas)
  - **Cultura Pop** (100 cartas)
  - **Retos Difíciles** (100 cartas)
- **Dos modos de juego:**
  - **Aleatorio:** roba cartas sin repetir hasta agotar el filtro activo.
  - **Ganador:** abre el selector visual en cuadrícula `5×N` para que quien ganó la ronda elija la siguiente carta.
- **Cuadrícula virtualizada `5×N`:** filas estrictas de 5 cartas en escritorio y móvil, con buscador instantáneo (por texto, género, sección o `#número`) y filtros combinables.
- **Filtros multiselección en borrador:** combina múltiples secciones, géneros y color de carta (`Todas`, `Azul`, `Roja`) antes de pulsar **Aplicar**.
- **Cartas personalizadas (`> 500`):** creación individual o por lote (*varias a la vez*), secciones nuevas, edición desde **Mis cartas** y persistencia local automática (`localStorage`).
- **Historial de rondas:** registro persistente con salto directo a rondas anteriores, navegación con botones (`Retroceder` / `Siguiente`) o teclado (`←` / `→`) y reinicio seguro.

## Tecnologías

- React 19 + TypeScript 5.8
- Vite 6
- Lucide React

## Desarrollo local

```bash
npm install
npm run dev
```

Compilación para producción:

```bash
npm run build
npm run preview
```
