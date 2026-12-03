import type { StyleItem } from './components/StyleSwitcherControl.js';

// The build replaces this token with the package version (rollup.config.js).
// Typed as string so the unbuilt check below is not narrowed away.
const VERSION: string = '__PACKAGE_VERSION__';

// Thumbnails and vendored styles ship in the npm package and are served by
// jsDelivr pinned to this version, so a released preset never changes under
// you. Unbuilt source (tests, the demo) falls back to the latest release.
const ASSET_BASE = `https://cdn.jsdelivr.net/npm/map-gl-style-switcher@${
  VERSION.startsWith('__') ? 'latest' : VERSION
}/dist/`;

const preset = (
  id: string,
  name: string,
  thumbnail: string,
  styleUrl: string,
  description: string
): StyleItem =>
  Object.freeze({
    id,
    name,
    image: `${ASSET_BASE}thumbnails/${thumbnail}`,
    // Bare names are styles vendored into this package.
    styleUrl: styleUrl.startsWith('https://')
      ? styleUrl
      : `${ASSET_BASE}styles/${styleUrl}`,
    description,
  });

/**
 * Ready-made basemap styles that need no API key, keyed by style id. Each
 * provider sets its own usage terms; the attribution comes with the style.
 */
export const stylePresets = Object.freeze({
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
    'arcgis-hybrid.json',
    'Hybrid satellite style from Esri'
  ),
  osm: preset(
    'osm',
    'OSM',
    'osm.png',
    'osm.json',
    'OpenStreetMap standard raster tiles'
  ),
} as const satisfies Record<string, StyleItem>);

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
    // hasOwn, so names like "constructor" do not match Object.prototype.
    if (!Object.prototype.hasOwnProperty.call(stylePresets, id)) {
      throw new Error(
        `StyleSwitcher: unknown style preset "${String(id)}". Known presets: ${Object.keys(stylePresets).join(', ')}`
      );
    }
    return { ...stylePresets[id] };
  });
}
