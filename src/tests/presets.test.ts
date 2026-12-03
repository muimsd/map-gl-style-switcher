import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { getStylePresets, stylePresets } from '../presets';
import type { StylePresetId } from '../presets';

const publicDir = join(process.cwd(), 'public');

describe('stylePresets', () => {
  it('keys every preset by its own id', () => {
    for (const [key, style] of Object.entries(stylePresets)) {
      expect(style.id).toBe(key);
    }
  });

  it('points every thumbnail at a small file in public/', () => {
    for (const style of Object.values(stylePresets)) {
      const file = style.image.split('/').pop() as string;
      const path = join(publicDir, file);
      expect(existsSync(path)).toBe(true);
      expect(readFileSync(path).length).toBeLessThan(10_000);
    }
  });

  it('uses https style URLs', () => {
    for (const style of Object.values(stylePresets)) {
      expect(style.styleUrl).toMatch(/^https:\/\//);
    }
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

  it('returns copies, so edits do not leak into the presets', () => {
    const [voyager] = getStylePresets(['voyager']);
    voyager.name = 'Changed';
    expect(stylePresets.voyager.name).toBe('Voyager');
  });

  it('throws on an unknown id', () => {
    expect(() => getStylePresets(['nope' as StylePresetId])).toThrow(
      /unknown style preset "nope"/
    );
  });
});
