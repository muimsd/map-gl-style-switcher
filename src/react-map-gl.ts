// React entry point for react-map-gl integration - includes component using useControl
export { MapGLStyleSwitcher } from './components/MapGLStyleSwitcher.js';
export type { MapGLStyleSwitcherProps } from './components/MapGLStyleSwitcher.js';
export { StyleSwitcherControl } from './components/StyleSwitcherControl.js';
export type {
  StyleItem,
  StyleSwitcherControlOptions,
  StyleSwitcherClassNames,
  StyleSwitcherDesign,
  IControl,
} from './types/index.js';
export { stylePresets, getStylePresets } from './presets.js';
export type { StylePresetId } from './presets.js';
