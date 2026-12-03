// React entry point for custom map instances - pure React hook (no react-map-gl dependency)
export { useStyleSwitcher } from './components/useStyleSwitcher.js';
export type { UseStyleSwitcherOptions } from './components/useStyleSwitcher.js';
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
