# Diseño del juego

## Loop principal

El jugador entra al Hub, elige clase, crea o se une a una sala, juega rondas y gana XP/monedas. Las rondas combinan combate, captura de zonas y cristales para abrir portales. Cuando un equipo llega al objetivo o el portal llega a 100%, se reinicia la ronda con mayor dificultad.

## Progreso largo

El progreso local usa XP, monedas, niveles, rangos, misiones y logros. La idea es que completar todos los contratos, llegar a nivel 80, obtener 1000 bajas y juntar monedas lleve muchas sesiones.

## Clases

- Vanguard: vida alta, rifle estable y escudo.
- Striker: rápido, SMG y ráfaga de habilidad.
- Ranger: daño alto, baja cadencia, triple rail.
- Bulwark: tanque/soporte, escopeta de fragmentos y curación de área.

## Online

El servidor mantiene salas, jugadores, bots, balas, pickups, zonas, puntuación y eventos. El cliente renderiza y envía input. No se usan dependencias externas para que sea fácil subirlo a Render.
