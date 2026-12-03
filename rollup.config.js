import typescript from '@rollup/plugin-typescript';
import resolve from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';
import { dts } from 'rollup-plugin-dts';
import MagicString from 'magic-string';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  copyFileSync,
} from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, 'package.json'), 'utf8'));

// Custom plugin to copy CSS without minification
const copyCSS = () => ({
  name: 'copy-css',
  buildStart() {
    // Ensure dist directory exists
    if (!existsSync('dist')) {
      mkdirSync('dist', { recursive: true });
    }
    // Read and copy CSS file as-is
    const cssContent = readFileSync('src/styles/style-switcher.css', 'utf8');
    writeFileSync('dist/map-gl-style-switcher.css', cssContent);
    console.log('✓ CSS file copied to dist/map-gl-style-switcher.css');

    // Preset assets ship in the package, so jsDelivr can serve them pinned to
    // this exact version (see src/presets.ts). Only files the presets name
    // are copied, so demo-only files in public/ never ship.
    const presets = readFileSync('src/presets.ts', 'utf8');
    const named = ext =>
      [...presets.matchAll(/'([\w-]+\.(?:png|json))'/g)]
        .map(m => m[1])
        .filter(file => file.endsWith(ext));
    for (const [from, to, ext] of [
      ['public', 'dist/thumbnails', '.png'],
      ['public/styles', 'dist/styles', '.json'],
    ]) {
      mkdirSync(to, { recursive: true });
      for (const file of named(ext)) {
        copyFileSync(join(from, file), join(to, file));
      }
    }
    console.log('✓ Preset thumbnails and styles copied to dist/');
  },
});

// Pins preset asset URLs to the version being built. Runs on the compiled
// chunks, before terser, and keeps the sourcemap in step.
const injectVersion = () => ({
  name: 'inject-version',
  renderChunk(code) {
    if (!code.includes('__PACKAGE_VERSION__')) return null;
    const s = new MagicString(code);
    s.replaceAll('__PACKAGE_VERSION__', pkg.version);
    return { code: s.toString(), map: s.generateMap({ hires: true }) };
  },
});

// ES modules build configuration with multiple entry points
const esConfig = {
  input: {
    index: 'src/index.ts',
    react: 'src/react.ts',
    'react-map-gl': 'src/react-map-gl.ts',
  },
  external: [
    'mapbox-gl',
    'maplibre-gl',
    'react',
    'react-dom',
    'react-map-gl',
    'react-map-gl/maplibre',
  ],
  output: {
    dir: 'dist',
    format: 'es',
    sourcemap: true,
    exports: 'named',
    entryFileNames: '[name].js',
  },
  plugins: [
    copyCSS(), // Copy CSS first
    injectVersion(),
    resolve({
      browser: true,
      preferBuiltins: false,
    }),
    typescript({
      tsconfig: './tsconfig.build.json',
      declaration: false, // We'll generate declarations separately
      outDir: 'dist',
      rootDir: 'src',
    }),
  ],
  onwarn(warning, warn) {
    // Suppress certain warnings
    if (warning.code === 'THIS_IS_UNDEFINED') return;
    if (warning.code === 'EMPTY_BUNDLE') return;
    warn(warning);
  },
};

// UMD build for main entry only (for CDN usage)
const umdConfig = {
  input: 'src/index.ts',
  external: [
    'mapbox-gl',
    'maplibre-gl',
    'react',
    'react-dom',
    'react-map-gl',
    'react-map-gl/maplibre',
  ],
  output: {
    file: 'dist/index.umd.js',
    format: 'umd',
    name: 'mapglstyleswitcher',
    sourcemap: true,
    exports: 'named',
    globals: {
      'mapbox-gl': 'mapboxgl',
      'maplibre-gl': 'maplibregl',
      react: 'React',
      'react-dom': 'ReactDOM',
      'react-map-gl': 'ReactMapGL',
      'react-map-gl/maplibre': 'ReactMapGL',
    },
  },
  plugins: [
    resolve({
      browser: true,
      preferBuiltins: false,
    }),
    typescript({
      tsconfig: './tsconfig.build.json',
      declaration: false,
      outDir: 'dist',
      rootDir: 'src',
    }),
    injectVersion(),
    terser(),
  ],
  onwarn(warning, warn) {
    if (warning.code === 'THIS_IS_UNDEFINED') return;
    if (warning.code === 'EMPTY_BUNDLE') return;
    warn(warning);
  },
};

// Type definitions build
const dtsConfig = {
  input: {
    index: 'src/index.ts',
    react: 'src/react.ts',
    'react-map-gl': 'src/react-map-gl.ts',
  },
  output: {
    dir: 'dist',
    format: 'es',
    entryFileNames: '[name].d.ts',
  },
  plugins: [
    dts({
      tsconfig: './tsconfig.build.json',
    }),
  ],
  external: [
    'mapbox-gl',
    'maplibre-gl',
    'react',
    'react-dom',
    'react-map-gl',
    'react-map-gl/maplibre',
  ],
};

export default [esConfig, umdConfig, dtsConfig];
