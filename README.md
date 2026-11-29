# Visor Hidrológico – Cuenca del Río Tumbes

Dashboard estático para GitHub Pages. La vista contiene el mapa de la cuenca a la izquierda y los gráficos de precipitación/caudal a la derecha. Solo se representa la estación hidrológica **El Tigre**.

## Estructura en GitHub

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
    ├── cuenca_PuyandoTumbes.shp
    ├── cuenca_PuyandoTumbes.shx
    ├── cuenca_PuyandoTumbes.dbf
    └── cuenca_PuyandoTumbes.prj
```

Los nombres de los archivos Excel pueden cambiar: el dashboard selecciona el más reciente que comience con `Lluvia_Areal_ElTigre_` y `pronostico_ElTigre_`.

## Datos

- Caudal observado: CSV `caudal_el_tigre_cabo_inga_72h.csv`. Se lee `fecha_hora` y `caudal_el_tigre_m3s`. Las demás columnas se ignoran.
- Lluvia areal: Excel con columnas `Fecha`, `GFS_mm_h`, `ECMWF_mm_h`, `ICON_mm_h`, `JMA_mm_h`.
- Pronóstico de caudal: Excel con columnas `Fecha`, `GFS`, `ECMWF`, `ICON`, `JMA`.
- Se comparan los cuatro modelos; al seleccionar un modelo se resalta su curva, sin eliminar las demás.

## Shapefile y sistema de coordenadas

El dashboard lee los componentes individuales del shapefile directamente desde `shapefiles/`; no requiere que se compriman en ZIP.

**Importante:** el pantallazo del repositorio muestra un archivo `.pri`, pero no muestra un `.prj`. Si el shapefile tiene coordenadas proyectadas (metros), debe estar el archivo de proyección `.prj` correspondiente y con el mismo nombre base. El código intenta leer `.pri` como alternativa solo si su contenido es WKT de proyección. No se debe asignar WGS84 arbitrariamente: eso desplazaría la cuenca.

Componentes recomendados:
- `.shp`: geometrías.
- `.shx`: índice.
- `.dbf`: atributos.
- `.prj`: definición del sistema de coordenadas. Es necesario si las coordenadas no están en longitud/latitud.

El mapa transforma la geometría a WGS84 para mostrarla correctamente sobre el fondo satelital. La estación El Tigre se marca en las coordenadas proporcionadas: **latitud -3.768891, longitud -80.456881**.

## Línea de último dato observado

En el hidrograma se dibuja una línea vertical discontinua en la fecha/hora del último registro válido de `caudal_el_tigre_m3s`. La línea se actualiza automáticamente cuando se reemplaza el CSV y se recargan los datos.

## Publicar en GitHub Pages

1. Subir estos archivos a la rama `main`.
2. Abrir `Settings` → `Pages`.
3. Seleccionar `Deploy from a branch`, rama `main` y carpeta `/ (root)`.
4. Guardar. La dirección será `https://jamesvidalm.github.io/visor-Tumbes/`.

## Configuración

En `config.js` se configuran propietario/repositorio, rutas y umbrales de referencia (750, 900 y 1200 m³/s). Ajustar esos umbrales a los niveles oficiales que correspondan antes de usar las alertas operativamente.
