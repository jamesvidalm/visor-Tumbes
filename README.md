# Visor Hidrológico – Cuenca del Río Tumbes

Dashboard estático para GitHub Pages. La interfaz carga los datos directamente desde las carpetas públicas del repositorio mediante la API de GitHub.

## 1. Estructura que debes mantener

```text
visor-Tumbes/
├── index.html
├── styles.css
├── app.js
├── config.js
├── README.md
├── data/
│   ├── caudal/
│   │   └── caudal_el_tigre_cabo_inga_72h.csv
│   ├── lluvia/
│   │   └── Lluvia_Areal_ElTigre_YYYYMMDD_HHMMSS.xlsx
│   └── pronostico/
│       └── pronostico_ElTigre_YYYYMMDD_HH.xlsx
└── shapefiles/
    └── cuenca_PuyandoTumbes.zip
```

Puedes conservar versiones antiguas de los Excel en las carpetas. La aplicación selecciona el nombre más reciente en orden alfabético, por lo que los sufijos de fecha y hora deben usar el formato indicado.

## 2. Formato de los archivos

### Caudal observado (CSV)
Nombre fijo: `caudal_el_tigre_cabo_inga_72h.csv`

Columnas obligatorias:
- `fecha_hora`
- `caudal_el_tigre_m3s`
- `caudal_cabo_inga_m3s`

Se aceptan fechas `dd-mm-yy HH:MM` o fechas ISO. Los espacios vacíos se interpretan como datos faltantes, no como cero.

### Lluvia areal (Excel)
Nombre variable: `Lluvia_Areal_ElTigre_*.xlsx`

Columnas obligatorias:
- `Fecha`
- `GFS_mm_h`
- `ECMWF_mm_h`
- `ICON_mm_h`
- `JMA_mm_h`

La aplicación grafica la precipitación horaria del producto elegido y calcula su acumulado sumando los valores disponibles del tramo mostrado. El archivo de ejemplo no incluye una columna de precipitación observada; por eso el dashboard no inventa ni dibuja lluvia observada.

### Pronóstico de caudal (Excel)
Nombre variable: `pronostico_ElTigre_*.xlsx`

Columnas obligatorias:
- `Fecha`
- `GFS`
- `ECMWF`
- `ICON`
- `JMA`

Los valores se interpretan como caudal en m³/s. Los vacíos se mantienen como faltantes.

### Cuenca (Shapefile)
Sube un ZIP llamado `cuenca_PuyandoTumbes.zip` con todos los componentes del shapefile: `.shp`, `.shx`, `.dbf` y `.prj`. El shapefile debe estar correctamente definido en WGS84 (EPSG:4326) para que coincida con el mapa web.

## 3. Actualización de datos

1. Genera los nuevos Excel de lluvia y pronóstico.
2. Súbelos a sus carpetas correspondientes sin cambiar los encabezados.
3. Reemplaza el CSV fijo de caudales por la versión actualizada.
4. Recarga la página. El botón `⟳` vuelve a consultar GitHub.

**Importante:** el repositorio debe ser público para que la API pública de GitHub pueda leer los archivos sin token. GitHub Pages no puede listar archivos del directorio por sí mismo; este proyecto usa la API pública de contenidos.

## 4. Publicar en GitHub Pages

En GitHub:
1. Abre `Settings` → `Pages`.
2. En `Build and deployment`, selecciona `Deploy from a branch`.
3. Selecciona `main` y carpeta `/ (root)`.
4. Guarda y espera la publicación.

La URL será `https://jamesvidalm.github.io/visor-Tumbes/` si Pages está habilitado para ese repositorio.

## 5. Configuración

En `config.js` puedes cambiar:
- propietario, repositorio y rama;
- nombres de carpetas;
- umbrales de caudal;
- coordenadas de estaciones (si luego quieres mostrar marcadores de estaciones).

Los umbrales iniciales de 750, 900 y 1200 m³/s son valores de presentación del diseño y deben validarse/cambiarse por los umbrales oficiales que correspondan a la estación seleccionada.

## 6. Limitaciones conocidas de esta primera versión

- El archivo de pronóstico proporcionado contiene pronósticos para El Tigre; no contiene pronóstico de Cabo Inga. Al seleccionar Cabo Inga se muestra únicamente su caudal observado y se informa que falta su pronóstico; no se dibujan las curvas de El Tigre.
- El shape indicado debe entregarse como ZIP con sus archivos auxiliares; un `.shp` aislado no basta.
- El mapa usa Esri World Imagery como fondo satelital. Google Maps requiere configuración de una API key y sus condiciones de uso; no se cargan mosaicos de Google de forma no autorizada.
- Los gráficos distinguen los productos/modelos, pero no calculan una combinación multimodelo ni corrigen sesgos. La comparación es directa a partir de los valores del Excel.
