// Configuración del repositorio. No modificar los nombres de las columnas.
window.APP_CONFIG = {
  githubOwner: "jamesvidalm",
  githubRepo: "visor-Tumbes",
  branch: "main",
  paths: {
    observedFlow: "data/caudal",
    rainfall: "data/lluvia",
    forecast: "data/pronostico",
    watershed: "shapefiles/cuenca_PuyandoTumbes.zip"
  },
  observedFlowFilename: "caudal_el_tigre_cabo_inga_72h.csv",
  rainfallPrefix: "Lluvia_Areal_ElTigre_",
  forecastPrefix: "pronostico_ElTigre_",
  // Umbrales configurables en m3/s. Ajustar a los umbrales oficiales de cada estación.
  thresholds: { yellow: 750, orange: 900, red: 1200 },
  // Si el shape solo contiene el polígono de cuenca, se dibujará el límite.
  // El punto de El Tigre es referencial; reemplazar por coordenadas oficiales si se desea mostrarlo.
  stations: {
    el_tigre: { name: "El Tigre", lat: null, lon: null },
    cabo_inga: { name: "Cabo Inga", lat: null, lon: null }
  }
};