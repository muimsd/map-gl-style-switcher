import React, { useEffect, useRef } from 'react';
import { useControl } from 'react-map-gl/maplibre';
import { StyleSwitcherControl } from './StyleSwitcherControl';
import type {
  StyleItem,
  StyleSwitcherClassNames,
  StyleSwitcherDesign,
} from './StyleSwitcherControl';

export interface MapGLStyleSwitcherProps {
  /** Array of map styles to choose from */
  styles: StyleItem[];
  /** Currently active style ID */
  activeStyleId?: string;
  /** Theme of the control */
  theme?: 'light' | 'dark' | 'auto';
  /** Design variant of the control */
  design?: StyleSwitcherDesign;
  /** Whether to show style labels */
  showLabels?: boolean;
  /** Whether to show style images */
  showImages?: boolean;
  /** Position of the control on the map */
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  /** Animation duration in milliseconds */
  animationDuration?: number;
  /** Height cap for the open list (circle and tiles fit the map by default) */
  maxHeight?: number;
  /** Right-to-left layout */
  rtl?: boolean;
  /** One button that cycles to the next style on click; no list */
  toggle?: boolean;
  /** Custom CSS class names */
  classNames?: Partial<StyleSwitcherClassNames>;
  /** Callback when style is about to change */
  onBeforeStyleChange?: (from: StyleItem, to: StyleItem) => void;
  /** Callback when style has changed */
  onAfterStyleChange?: (from: StyleItem, to: StyleItem) => void;
  /** Simplified callback that just returns the new style URL */
  onStyleChange?: (styleUrl: string) => void;
}

/**
 * React component for adding a style switcher control to react-map-gl Map
 *
 * @example
 * ```tsx
 * import { MapGLStyleSwitcher } from 'map-gl-style-switcher';
 * import { Map } from 'react-map-gl/maplibre';
 * import 'map-gl-style-switcher/dist/map-gl-style-switcher.css';
 *
 * function MyMap() {
 *   const [mapStyle, setMapStyle] = useState('style-url');
 *
 *   return (
 *     <Map mapStyle={mapStyle} ...otherProps>
 *       <MapGLStyleSwitcher
 *         styles={styles}
 *         activeStyleId="voyager"
 *         onStyleChange={setMapStyle}
 *         position="bottom-left"
 *       />
 *     </Map>
 *   );
 * }
 * ```
 */
export const MapGLStyleSwitcher: React.FC<MapGLStyleSwitcherProps> = ({
  styles,
  activeStyleId,
  theme = 'light',
  design,
  showLabels = true,
  showImages = true,
  position = 'bottom-left',
  animationDuration,
  maxHeight,
  rtl,
  toggle,
  classNames,
  onBeforeStyleChange,
  onAfterStyleChange,
  onStyleChange,
}) => {
  // Keep callback refs up-to-date every render so the control always calls
  // the latest version without needing to recreate or update the control
  // instance each time a callback identity changes.
  const onBeforeStyleChangeRef = useRef(onBeforeStyleChange);
  const onAfterStyleChangeRef = useRef(onAfterStyleChange);
  const onStyleChangeRef = useRef(onStyleChange);
  onBeforeStyleChangeRef.current = onBeforeStyleChange;
  onAfterStyleChangeRef.current = onAfterStyleChange;
  onStyleChangeRef.current = onStyleChange;

  // Use the instance useControl returns: StrictMode double-invokes its factory
  // and discards one result, so a ref set inside it can point at the wrong one.
  // Callbacks are intentionally delegated through refs so they never need to
  // cause a control recreation.
  const control = useControl(
    () => {
      const ctrl = new StyleSwitcherControl({
        styles,
        activeStyleId,
        theme,
        design,
        showLabels,
        showImages,
        animationDuration,
        maxHeight,
        rtl,
        toggle,
        classNames,
        onBeforeStyleChange: (from, to) =>
          onBeforeStyleChangeRef.current?.(from, to),
        onAfterStyleChange: (from, to) => {
          onAfterStyleChangeRef.current?.(from, to);
          onStyleChangeRef.current?.(to.styleUrl);
        },
      });
      return ctrl;
    },
    { position }
  );

  // Propagate non-callback prop changes to the existing control instance.
  // Callbacks are excluded because they are handled via refs above. The first
  // run is skipped: the factory above has just received these same values.
  const isMount = useRef(true);
  const appliedActiveId = useRef(activeStyleId);
  useEffect(() => {
    if (isMount.current) {
      isMount.current = false;
      return;
    }
    // Only a changed id is sent: re-sending the old one would undo the style
    // the user has picked since.
    const idChanged = activeStyleId !== appliedActiveId.current;
    appliedActiveId.current = activeStyleId;
    control?.updateOptions({
      styles,
      activeStyleId: idChanged ? activeStyleId : undefined,
      theme,
      design,
      showLabels,
      showImages,
      animationDuration,
      maxHeight,
      rtl,
      toggle,
      classNames,
    });
  }, [
    styles,
    activeStyleId,
    theme,
    design,
    showLabels,
    showImages,
    animationDuration,
    maxHeight,
    rtl,
    toggle,
    classNames,
    control,
  ]);

  return null;
};

export default MapGLStyleSwitcher;
