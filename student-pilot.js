// Keep the same live clock and assistance controls when the portal itself
// enters native fullscreen. Never clone the DOM or create extra listeners.
const pilot = document.getElementById('phasePanel');
const schedule = document.getElementById('phaseSchedule');
const home = pilot?.parentElement;
function syncPilotFullscreen() {
  if (!pilot || !home || !schedule) return;
  const active = document.fullscreenElement;
  if (active && (active.id === 'summarySetup' || active.id === 'diagramHost')) {
    if (pilot.parentElement !== active) active.prepend(pilot);
  } else if (pilot.parentElement !== home) {
    home.insertBefore(pilot, schedule);
  }
}
document.addEventListener('fullscreenchange', syncPilotFullscreen);
