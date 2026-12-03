import type { StyleItem } from './components/StyleSwitcherControl.js';

// Thumbnails are served from this repository's public/ folder through the
// jsDelivr CDN, so presets work without copying any image into your app.
const THUMBNAIL_BASE =
  'https://cdn.jsdelivr.net/gh/muimsd/map-gl-style-switcher@main/public/';

const preset = (
  id: string,
  name: string,
  thumbnail: string,
  styleUrl: string,
  description: string
): StyleItem => ({
  id,
  name,
  image: THUMBNAIL_BASE + thumbnail,
  styleUrl,
  description,
});

/**
 * Ready-made basemap styles that need no API key, keyed by style id. Each
 * provider sets its own usage terms; the attribution comes with the style.
 */
export const stylePresets = {
  voyager: preset(
    'voyager',
    'Voyager',
    'voyager.png',
    'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
    'Voyager style from CARTO'
  ),
  positron: preset(
    'positron',
    'Positron',
    'positron.png',
    'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
    'Positron style from CARTO'
  ),
  'dark-matter': preset(
    'dark-matter',
    'Dark Matter',
    'dark.png',
    'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
    'Dark Matter style from CARTO'
  ),
  liberty: preset(
    'liberty',
    'Liberty',
    'liberty.png',
    'https://tiles.openfreemap.org/styles/liberty',
    'Liberty style from OpenFreeMap'
  ),
  bright: preset(
    'bright',
    'Bright',
    'bright.png',
    'https://tiles.openfreemap.org/styles/bright',
    'Bright style from OpenFreeMap'
  ),
  fiord: preset(
    'fiord',
    'Fiord',
    'fiord.png',
    'https://tiles.openfreemap.org/styles/fiord',
    'Fiord dark blue style from OpenFreeMap'
  ),
  colorful: preset(
    'colorful',
    'Colorful',
    'colorful.png',
    'https://tiles.versatiles.org/assets/styles/colorful/style.json',
    'Colorful style from VersaTiles'
  ),
  eclipse: preset(
    'eclipse',
    'Eclipse',
    'eclipse.png',
    'https://tiles.versatiles.org/assets/styles/eclipse/style.json',
    'Eclipse dark style from VersaTiles'
  ),
  graybeard: preset(
    'graybeard',
    'Graybeard',
    'graybeard.png',
    'https://tiles.versatiles.org/assets/styles/graybeard/style.json',
    'Graybeard grey style from VersaTiles'
  ),
  'arcgis-hybrid': preset(
    'arcgis-hybrid',
    'ArcGIS Hybrid',
    'arcgis-hybrid.png',
    'https://raw.githubusercontent.com/go2garret/maps/main/src/assets/json/arcgis_hybrid.json',
    'Hybrid satellite style from Esri'
  ),
  osm: preset(
    'osm',
    'OSM',
    'osm.png',
    'https://raw.githubusercontent.com/go2garret/maps/main/src/assets/json/openStreetMap.json',
    'OpenStreetMap standard raster tiles'
  ),
} as const satisfies Record<string, StyleItem>;

export type StylePresetId = keyof typeof stylePresets;

/**
 * Returns preset styles as a fresh array for the `styles` option: the given
 * ids in the given order, or every preset when called without arguments.
 *
 * @example
 * new StyleSwitcherControl({
 *   styles: getStylePresets(['voyager', 'liberty', 'dark-matter']),
 *   onAfterStyleChange: (_from, to) => map.setStyle(to.styleUrl),
 * });
 */
export function getStylePresets(ids?: readonly StylePresetId[]): StyleItem[] {
  const keys = ids ?? (Object.keys(stylePresets) as StylePresetId[]);
  return keys.map(id => {
    const style: StyleItem | undefined = stylePresets[id];
    if (!style) {
      throw new Error(
        `StyleSwitcher: unknown style preset "${String(id)}". Known presets: ${Object.keys(stylePresets).join(', ')}`
      );
    }
    return { ...style };
  });
}
