import { readFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { getStylePresets, stylePresets } from '../presets';
import type { StylePresetId } from '../presets';

// Walk up from the working directory, so the test also passes when Jest is
// started from a subfolder.
function findPublicDir(): string {
  let dir = process.cwd();
  while (!existsSync(join(dir, 'public', 'styles'))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error('public/ not found');
    dir = parent;
  }
  return join(dir, 'public');
}
const publicDir = findPublicDir();
const fileName = (url: string) => url.split('/').pop() as string;
const ASSET_BASE =
  /^https:\/\/cdn\.jsdelivr\.net\/npm\/map-gl-style-switcher@[^/]+\/dist\//;

describe('stylePresets', () => {
  it('keys every preset by its own id', () => {
    for (const [key, style] of Object.entries(stylePresets)) {
      expect(style.id).toBe(key);
    }
  });

  it('points every thumbnail at a small file shipped from public/', () => {
    for (const style of Object.values(stylePresets)) {
      expect(style.image).toMatch(ASSET_BASE);
      const path = join(publicDir, fileName(style.image));
      expect(existsSync(path)).toBe(true);
      expect(readFileSync(path).length).toBeLessThan(10_000);
    }
  });

  it('serves vendored styles from the package and the rest over https', () => {
    for (const style of Object.values(stylePresets)) {
      expect(style.styleUrl).toMatch(/^https:\/\//);
      if (ASSET_BASE.test(style.styleUrl)) {
        const path = join(publicDir, 'styles', fileName(style.styleUrl));
        const json = JSON.parse(readFileSync(path, 'utf8'));
        expect(json.version).toBe(8);
      }
    }
    expect(stylePresets.osm.styleUrl).toMatch(/\/dist\/styles\/osm\.json$/);
  });

  it('is frozen, so the shared presets cannot be changed', () => {
    expect(Object.isFrozen(stylePresets)).toBe(true);
    expect(Object.isFrozen(stylePresets.voyager)).toBe(true);
    expect(() => {
      (stylePresets.voyager as { name: string }).name = 'Changed';
    }).toThrow(TypeError);
  });
});

describe('getStylePresets', () => {
  it('returns every preset when called without ids', () => {
    expect(getStylePresets().map(s => s.id)).toEqual(Object.keys(stylePresets));
  });

  it('returns the requested presets in order', () => {
    expect(getStylePresets(['liberty', 'voyager']).map(s => s.id)).toEqual([
      'liberty',
      'voyager',
    ]);
  });

  it('returns editable copies', () => {
    const [voyager] = getStylePresets(['voyager']);
    voyager.name = 'Changed';
    expect(voyager.name).toBe('Changed');
    expect(stylePresets.voyager.name).toBe('Voyager');
  });

  it.each(['nope', 'constructor', 'toString', '__proto__'])(
    'throws on the unknown id %s',
    id => {
      expect(() => getStylePresets([id as StylePresetId])).toThrow(
        /unknown style preset/
      );
    }
  );
});
