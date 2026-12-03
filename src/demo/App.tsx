import { useEffect, useRef, useState } from 'react';
import {
  StyleSwitcherControl,
  getStylePresets,
  type StyleItem,
  type StyleSwitcherDesign,
} from '../index.ts';
import maplibregl from 'maplibre-gl';

// Register RTL text plugin for proper Arabic script rendering
maplibregl.setRTLTextPlugin(
  'https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.3.0/dist/mapbox-gl-rtl-text.js',
  false
);

// Every bundled preset, with its thumbnail and any vendored style served from
// this demo's public/ folder, so the demo works before a release is on the CDN.
const localFile = (url: string) => url.split('/').pop() as string;
const styles: StyleItem[] = getStylePresets().map(style => ({
  ...style,
  image: './' + localFile(style.image),
  styleUrl: style.styleUrl.includes('/dist/styles/')
    ? './styles/' + localFile(style.styleUrl)
    : style.styleUrl,
}));

const DESIGNS: StyleSwitcherDesign[] = [
  'default',
  'outlined',
  'circle',
  'tiles',
];
const POSITIONS = [
  'bottom-left',
  'bottom-right',
  'top-left',
  'top-right',
] as const;
type Position = (typeof POSITIONS)[number];

const LABELS = ['on', 'off'] as const;
const MODES = ['list', 'toggle'] as const;

// ?design=tiles&position=top-right&labels=off&mode=toggle preselects the
// pickers.
const params = new URLSearchParams(window.location.search);
const pick = <T extends string>(
  value: string | null,
  allowed: readonly T[],
  fallback: T
) => (allowed.includes(value as T) ? (value as T) : fallback);
const initialDesign = pick(params.get('design'), DESIGNS, 'outlined');
const initialPosition = pick(params.get('position'), POSITIONS, 'bottom-left');
const initialLabels = pick(params.get('labels'), LABELS, 'on');
const initialMode = pick(params.get('mode'), MODES, 'list');

export const App = () => {
  const [design, setDesign] = useState<StyleSwitcherDesign>(initialDesign);
  const [position, setPosition] = useState<Position>(initialPosition);
  const [labels, setLabels] = useState(initialLabels);
  const [mode, setMode] = useState(initialMode);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const switcherRef = useRef<StyleSwitcherControl | null>(null);
  const appliedPosition = useRef<Position>(initialPosition);
  // Theme detection hook
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleThemeChange = (e: MediaQueryListEvent) => {
      setIsDarkMode(e.matches);
    };

    mediaQuery.addEventListener('change', handleThemeChange);
    return () => mediaQuery.removeEventListener('change', handleThemeChange);
  }, []);

  useEffect(() => {
    const mapContainer = document.getElementById('map');
    if (!mapContainer) {
      console.error('Map container not found!');
      return;
    }
    const defaultStyle = styles[0];
    const map = new maplibregl.Map({
      container: 'map',
      // Use a simple, reliable style first
      style: defaultStyle.styleUrl,
      // Center on Dubai, UAE
      center: [55.2708, 25.2048],
      zoom: 10,
      attributionControl: false,
    });
    // Add navigation control (zoom/rotation)
    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    // Add compact attribution control
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-right'
    );

    // Add style switcher control
    const styleSwitcher = new StyleSwitcherControl({
      styles: styles,
      theme: 'auto',
      design: initialDesign,
      showLabels: initialLabels === 'on',
      showImages: true,
      toggle: initialMode === 'toggle',
      activeStyleId: defaultStyle.id,
      onBeforeStyleChange: (from, to) => {
        console.log('Changing style from', from.name, 'to', to.name);
      },
      onAfterStyleChange: (_from, to) => {
        map.setStyle(to.styleUrl);
        console.log('Style changed to', to.name);
      },
    });
    map.addControl(styleSwitcher, appliedPosition.current);
    mapRef.current = map;
    switcherRef.current = styleSwitcher;

    return () => {
      map.remove();
      mapRef.current = switcherRef.current = null;
    };
  }, []); // Empty dependency array

  useEffect(() => {
    switcherRef.current?.updateOptions({
      design,
      showLabels: labels === 'on',
      toggle: mode === 'toggle',
    });
  }, [design, labels, mode]);

  // A control's corner is fixed when it is added, so moving it re-adds it.
  // appliedPosition skips the first run, where the control is already there.
  useEffect(() => {
    const map = mapRef.current;
    const switcher = switcherRef.current;
    if (!map || !switcher || appliedPosition.current === position) return;
    appliedPosition.current = position;
    map.removeControl(switcher);
    map.addControl(switcher, position);
  }, [position]);

  const pickerStyle = {
    display: 'flex',
    gap: '6px',
    alignItems: 'center',
    color: isDarkMode ? '#ddd' : '#444',
    fontSize: '14px',
  };
  const buttonStyle = (active: boolean) => ({
    padding: '4px 10px',
    font: 'inherit',
    cursor: 'pointer',
    borderRadius: '6px',
    border: `1px solid ${active ? '#0066cc' : isDarkMode ? '#555' : '#ccc'}`,
    background: active ? '#0066cc' : isDarkMode ? '#2a2a2a' : '#fff',
    color: active ? '#fff' : isDarkMode ? '#ddd' : '#333',
  });

  return (
    <div
      style={{
        padding: '40px',
        backgroundColor: isDarkMode ? '#1a1a1a' : '#f5f5f5',
        minHeight: '100vh',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        transition: 'background-color 0.3s ease',
      }}
    >
      <h1
        style={{
          textAlign: 'center',
          marginBottom: '30px',
          color: isDarkMode ? '#ffffff' : '#333',
          fontSize: '2rem',
          fontWeight: '600',
          margin: '0 0 30px 0',
          transition: 'color 0.3s ease',
        }}
      >
        Map Style Switcher Demo
      </h1>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '12px 32px',
          marginBottom: '16px',
        }}
      >
        <div style={pickerStyle} role="group" aria-label="Design">
          Design:
          {DESIGNS.map(d => (
            <button
              key={d}
              type="button"
              aria-pressed={design === d}
              style={buttonStyle(design === d)}
              onClick={() => setDesign(d)}
            >
              {d}
            </button>
          ))}
        </div>
        {(
          [
            ['Labels', LABELS, labels, setLabels],
            ['Mode', MODES, mode, setMode],
          ] as const
        ).map(([label, values, value, set]) => (
          <div key={label} style={pickerStyle} role="group" aria-label={label}>
            {label}:
            {values.map(v => (
              <button
                key={v}
                type="button"
                aria-pressed={value === v}
                style={buttonStyle(value === v)}
                onClick={() => (set as (v: string) => void)(v)}
              >
                {v}
              </button>
            ))}
          </div>
        ))}
        <div style={pickerStyle} role="group" aria-label="Position">
          Position:
          {POSITIONS.map(p => (
            <button
              key={p}
              type="button"
              aria-pressed={position === p}
              style={buttonStyle(position === p)}
              onClick={() => setPosition(p)}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
      <div
        id="map"
        style={{
          width: '100%',
          height: '100%',
          flex: 1,
          border: isDarkMode ? '1px solid #444' : '1px solid #ddd',
          borderRadius: '12px',
          boxShadow: isDarkMode
            ? '0 4px 12px rgba(0, 0, 0, 0.3)'
            : '0 4px 12px rgba(0, 0, 0, 0.1)',
          overflow: 'hidden',
          minHeight: '500px',
          transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
        }}
      />
    </div>
  );
};
