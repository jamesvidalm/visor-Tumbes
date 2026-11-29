// Configuración del repositorio GitHub Pages.
window.APP_CONFIG = {
  githubOwner: "jamesvidalm",
  githubRepo: "visor-Tumbes",
  branch: "main",
  paths: {
    observedFlow: "data/caudal",
    rainfall: "data/lluvia",
    forecast: "data/pronostico",
    watershed: "shapefiles/cuenca_PuyandoTumbes"
  },
  observedFlowFilename: "caudal_el_tigre_cabo_inga_72h.csv",
  rainfallPrefix: "Lluvia_Areal_ElTigre_",
  forecastPrefix: "pronostico_ElTigre_",
  // Umbrales de referencia configurables (m³/s).
  thresholds: { yellow: 600, orange: 800, red: 1000 },
  // Coordenadas proporcionadas para la estación hidrológica El Tigre.
  stations: {
    el_tigre: { name: "El Tigre", lat: -3.768891, lon: -80.456881 }
  }
};
