// Move existing live controls when the portal enters native fullscreen.
// Never clone the DOM or create extra listeners.
const pilot = document.getElementById('phasePanel');
const schedule = document.getElementById('phaseSchedule');
const home = pilot?.parentElement;
const instructions = document.getElementById('appInstructionsBar');
const instructionsHome = instructions?.parentElement;
const instructionsNext = instructions?.nextElementSibling;

function syncPilotFullscreen() {
  if (!pilot || !home || !schedule) return;
  const active = document.fullscreenElement;
  if (active && (active.id === 'summarySetup' || active.id === 'diagramHost')) {
    if (pilot.parentElement !== active) active.prepend(pilot);
    if (instructions && instructions.parentElement !== active) active.prepend(instructions);
  } else {
    if (pilot.parentElement !== home) home.insertBefore(pilot, schedule);
    if (instructions && instructionsHome && instructions.parentElement !== instructionsHome) {
      instructionsHome.insertBefore(instructions, instructionsNext || null);
    }
  }
}
document.addEventListener('fullscreenchange', syncPilotFullscreen);
