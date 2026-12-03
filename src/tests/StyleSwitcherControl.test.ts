import { StyleSwitcherControl } from '../components/StyleSwitcherControl';
import type {
  StyleItem,
  StyleSwitcherControlOptions,
} from '../components/StyleSwitcherControl';

const styles: StyleItem[] = [
  {
    id: 'streets',
    name: 'Streets',
    image: 'https://example.com/streets.png',
    styleUrl: 'mapbox://styles/mapbox/streets-v11',
  },
  {
    id: 'satellite',
    name: 'Satellite',
    image: 'https://example.com/satellite.png',
    styleUrl: 'mapbox://styles/mapbox/satellite-v9',
  },
  {
    id: 'dark',
    name: 'Dark',
    image: 'https://example.com/dark.png',
    styleUrl: 'mapbox://styles/mapbox/dark-v10',
    description: 'Dark theme style',
  },
];

const added: StyleSwitcherControl[] = [];

function setup(options: Partial<StyleSwitcherControlOptions> = {}) {
  const control = new StyleSwitcherControl({ styles, ...options });
  const container = control.onAdd({});
  document.body.appendChild(container);
  added.push(control);

  // A combobox, or a button in toggle mode.
  const trigger = () =>
    container.querySelector(
      '[role="combobox"], [role="button"]'
    ) as HTMLElement;
  const list = () => container.querySelector('[role="listbox"]') as HTMLElement;
  const items = () =>
    Array.from(container.querySelectorAll<HTMLElement>('[role="option"]'));
  const key = (k: string) =>
    trigger().dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
    );
  const isOpen = () =>
    !list().hidden && trigger().getAttribute('aria-expanded') === 'true';

  return { control, container, trigger, list, items, key, isOpen };
}

function pointer(
  target: EventTarget,
  type: string,
  pointerType: 'mouse' | 'touch',
  bubbles = true
) {
  const event = new MouseEvent(type, { bubbles, cancelable: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  target.dispatchEvent(event);
  return event;
}

function press(target: HTMLElement, pointerType: 'mouse' | 'touch') {
  pointer(target, 'pointerdown', pointerType);
  target.click();
}

const hover = (el: HTMLElement) => pointer(el, 'pointerenter', 'mouse', false);
const unhover = (el: HTMLElement) =>
  pointer(el, 'pointerleave', 'mouse', false);

function mockDarkMode(matches: boolean) {
  const query = {
    matches,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  };
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn(() => query),
  });
  return query;
}

afterEach(() => {
  added.splice(0).forEach(control => control.onRemove());
  document.body.innerHTML = '';
  jest.restoreAllMocks();
  mockDarkMode(false);
});

describe('options', () => {
  it('throws when both showLabels and showImages are false', () => {
    const message = 'At least one of showLabels or showImages must be true.';
    expect(
      () =>
        new StyleSwitcherControl({
          styles,
          showLabels: false,
          showImages: false,
        })
    ).toThrow(message);
  });

  it('warns and keeps previous values when an update would hide both', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation();
    const { control, items } = setup({ showImages: false });

    expect(() =>
      control.updateOptions({ showLabels: false, theme: 'dark' })
    ).not.toThrow();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Keeping their previous values.')
    );
    expect(items()[0].querySelector('span')).toBeTruthy();
    expect(items()[0].querySelector('img')).toBeNull();
  });

  it('uses defaults when options are explicitly undefined', () => {
    const { list } = setup({
      maxHeight: undefined,
      animationDuration: undefined,
    });
    expect(list().style.maxHeight).toBe('300px');
    expect(list().style.animationDuration).toBe('200ms');
  });

  it('restores a default when updateOptions receives undefined', () => {
    const { control, list } = setup({ maxHeight: 500, animationDuration: 400 });
    expect(list().style.maxHeight).toBe('500px');
    expect(list().style.animationDuration).toBe('400ms');

    control.updateOptions({
      maxHeight: undefined,
      animationDuration: undefined,
    });
    expect(list().style.maxHeight).toBe('300px');
    expect(list().style.animationDuration).toBe('200ms');
  });

  it('leaves omitted keys unchanged and keeps styles on undefined', () => {
    const { control, list, items } = setup({ maxHeight: 500 });
    control.updateOptions({ theme: 'dark', styles: undefined });
    expect(list().style.maxHeight).toBe('500px');
    expect(items()).toHaveLength(styles.length);
  });

  it('can be updated before being added to a map', () => {
    const control = new StyleSwitcherControl({ styles });
    control.updateOptions({ activeStyleId: 'satellite' });
    const container = control.onAdd({});
    added.push(control);
    expect(container.querySelector('[role="combobox"]')?.textContent).toBe(
      'Satellite'
    );
  });
});

describe('active style', () => {
  it('defaults to the first style', () => {
    expect(setup().trigger().textContent).toBe('Streets');
  });

  it('uses activeStyleId', () => {
    const { trigger, items } = setup({ activeStyleId: 'satellite' });
    expect(trigger().textContent).toBe('Satellite');
    expect(items()[1].getAttribute('aria-selected')).toBe('true');
    expect(items()[0].getAttribute('aria-selected')).toBe('false');
  });

  it('warns and falls back when the constructor id is unknown', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation();
    const onAfterStyleChange = jest.fn();
    const { trigger, items, control } = setup({
      activeStyleId: 'unknown',
      onAfterStyleChange,
    });
    expect(warn).toHaveBeenCalledWith(
      'StyleSwitcherControl: activeStyleId "unknown" does not match any style. Using first style instead.'
    );
    expect(trigger().textContent).toBe('Streets');

    // `from` must be the fallback style, never undefined.
    items()[1].click();
    expect(onAfterStyleChange).toHaveBeenCalledWith(styles[0], styles[1]);
    expect(control).toBeDefined();
  });

  it('updates via updateOptions without firing callbacks', () => {
    const onAfterStyleChange = jest.fn();
    const { control, trigger } = setup({ onAfterStyleChange });
    control.updateOptions({ activeStyleId: 'satellite' });
    expect(trigger().textContent).toBe('Satellite');
    expect(onAfterStyleChange).not.toHaveBeenCalled();
  });

  it('keeps the selection when updateOptions gets an unknown id', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation();
    const { control, trigger } = setup({ activeStyleId: 'satellite' });
    control.updateOptions({ activeStyleId: 'nope', styles });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Keeping previous selection.')
    );
    expect(trigger().textContent).toBe('Satellite');
  });

  it('uses the first new style for new styles plus an unknown id', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation();
    const { control, trigger } = setup({ activeStyleId: 'streets' });
    const next = [styles[1], styles[0]];
    control.updateOptions({ styles: next, activeStyleId: 'nope' });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Using first style instead.')
    );
    expect(trigger().textContent).toBe('Satellite');
  });

  it('accepts a combined update of styles and a new id', () => {
    const { control, trigger } = setup();
    const next: StyleItem[] = [
      { id: 'a', name: 'A', image: 'a.png', styleUrl: 'a' },
      { id: 'b', name: 'B', image: 'b.png', styleUrl: 'b' },
    ];
    control.updateOptions({ styles: next, activeStyleId: 'b' });
    expect(trigger().textContent).toBe('B');
  });

  it('falls back to the first style when the active one is removed', () => {
    const onAfterStyleChange = jest.fn();
    const { control, trigger, items } = setup({ onAfterStyleChange });
    const next = [styles[1], styles[2]];
    control.updateOptions({ styles: next });
    expect(trigger().textContent).toBe('Satellite');

    items()[1].click();
    expect(onAfterStyleChange).toHaveBeenCalledWith(next[0], next[1]);
  });

  it('keeps the selection when the new list still contains it', () => {
    const { control, trigger } = setup({ activeStyleId: 'satellite' });
    control.updateOptions({ styles: [styles[2], styles[1]] });
    expect(trigger().textContent).toBe('Satellite');
  });
});

describe('selecting a style', () => {
  it('fires callbacks in order and exposes the new state to onAfter', () => {
    const calls: string[] = [];
    const ref: { trigger?: () => HTMLElement } = {};
    const { trigger, items } = setup({
      onBeforeStyleChange: (from, to) => {
        calls.push(`before ${from.id}>${to.id} ${ref.trigger?.().textContent}`);
      },
      onAfterStyleChange: (from, to) => {
        calls.push(`after ${from.id}>${to.id} ${ref.trigger?.().textContent}`);
      },
    });
    ref.trigger = trigger;

    items()[1].click();
    expect(calls).toEqual([
      'before streets>satellite Streets',
      'after streets>satellite Satellite',
    ]);
    expect(items()[1].classList.contains('selected')).toBe(true);
    expect(items()[0].classList.contains('selected')).toBe(false);
  });

  it('does nothing when choosing the active style', () => {
    const onBeforeStyleChange = jest.fn();
    const onAfterStyleChange = jest.fn();
    const { items } = setup({ onBeforeStyleChange, onAfterStyleChange });
    items()[0].click();
    expect(onBeforeStyleChange).not.toHaveBeenCalled();
    expect(onAfterStyleChange).not.toHaveBeenCalled();
  });

  it('works without callbacks and from a click on the thumbnail', () => {
    const { items, trigger } = setup();
    items()[1].querySelector('img')?.click();
    expect(trigger().textContent).toBe('Satellite');
  });
});

describe('mouse', () => {
  it('opens on hover and closes on leave', () => {
    const { container, isOpen } = setup();
    expect(isOpen()).toBe(false);
    hover(container);
    expect(isOpen()).toBe(true);
    unhover(container);
    expect(isOpen()).toBe(false);
  });

  it('stays open after selecting so the pointer is not left stranded', () => {
    const { container, items, isOpen, trigger } = setup();
    hover(container);
    press(items()[1], 'mouse');
    expect(trigger().textContent).toBe('Satellite');
    expect(isOpen()).toBe(true);
  });

  it('does not close when clicking the trigger while hovering', () => {
    const { container, trigger, isOpen } = setup();
    hover(container);
    press(trigger(), 'mouse');
    expect(isOpen()).toBe(true);
  });

  it('reopens on click after Escape closed it during hover', () => {
    const { container, trigger, key, isOpen } = setup();
    hover(container);
    key('Escape');
    expect(isOpen()).toBe(false);
    press(trigger(), 'mouse');
    expect(isOpen()).toBe(true);
  });

  it('lets a press on the trigger focus it natively', () => {
    const { trigger } = setup();
    const event = pointer(trigger(), 'mousedown', 'mouse');
    expect(event.defaultPrevented).toBe(false);
  });

  it('does not move focus when pressing inside the control', () => {
    const { container, trigger, items, isOpen } = setup();
    trigger().focus();
    hover(container);

    // Without preventDefault, the browser would blur the trigger on press,
    // closing the list before the option's click could fire.
    const event = pointer(items()[1], 'mousedown', 'mouse');
    expect(event.defaultPrevented).toBe(true);
    expect(isOpen()).toBe(true);
  });
});

describe('touch', () => {
  it('ignores touch hover events', () => {
    const { container, isOpen } = setup();
    pointer(container, 'pointerenter', 'touch', false);
    expect(isOpen()).toBe(false);
  });

  it('toggles with taps on the trigger', () => {
    const { trigger, isOpen } = setup();
    press(trigger(), 'touch');
    expect(isOpen()).toBe(true);
    press(trigger(), 'touch');
    expect(isOpen()).toBe(false);
  });

  it('closes after selecting', () => {
    const { trigger, items, isOpen } = setup();
    press(trigger(), 'touch');
    press(items()[1], 'touch');
    expect(trigger().textContent).toBe('Satellite');
    expect(isOpen()).toBe(false);
  });

  it('closes when tapping outside, but not inside', () => {
    const { trigger, items, isOpen } = setup();
    press(trigger(), 'touch');
    pointer(items()[0], 'pointerdown', 'touch');
    expect(isOpen()).toBe(true);
    pointer(document.body, 'pointerdown', 'touch');
    expect(isOpen()).toBe(false);
  });
});

describe('shadow DOM', () => {
  it('does not treat presses inside a shadow root as outside', () => {
    const control = new StyleSwitcherControl({ styles });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const container = control.onAdd({});
    host.attachShadow({ mode: 'open' }).appendChild(container);
    added.push(control);

    hover(container);
    const option = container.querySelector('[role="option"]') as HTMLElement;
    const event = new MouseEvent('pointerdown', {
      bubbles: true,
      composed: true,
    });
    option.dispatchEvent(event);
    expect(
      container
        .querySelector('[role="combobox"]')
        ?.getAttribute('aria-expanded')
    ).toBe('true');

    pointer(document.body, 'pointerdown', 'mouse');
    expect(
      container
        .querySelector('[role="combobox"]')
        ?.getAttribute('aria-expanded')
    ).toBe('false');
  });
});

describe('keyboard', () => {
  it.each(['Enter', ' ', 'ArrowDown', 'ArrowUp'])('opens with %j', k => {
    const { key, isOpen } = setup();
    key(k);
    expect(isOpen()).toBe(true);
  });

  it('does not open on focus alone', () => {
    const { trigger, isOpen } = setup();
    trigger().focus();
    expect(isOpen()).toBe(false);
  });

  // Regression: the list used to be destroyed as soon as focus moved to an
  // option, because that blurred the container. Real focus is required here.
  it('keeps real focus on the trigger and stays open while navigating', () => {
    const { trigger, key, isOpen } = setup();
    trigger().focus();
    key('Enter');
    key('ArrowDown');
    key('ArrowDown');
    expect(document.activeElement).toBe(trigger());
    expect(isOpen()).toBe(true);
  });

  it('starts on the selected option and exposes the highlight to AT', () => {
    const { trigger, items, key } = setup({ activeStyleId: 'satellite' });
    expect(trigger().hasAttribute('aria-activedescendant')).toBe(false);
    key('Enter');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(items()[1].id);
    expect(items()[1].classList.contains('active')).toBe(true);
  });

  it('shows no highlight when opened by pointer', () => {
    const mouse = setup();
    hover(mouse.container);
    press(mouse.items()[1], 'mouse');
    expect(mouse.container.querySelector('.active')).toBeNull();
    expect(mouse.trigger().hasAttribute('aria-activedescendant')).toBe(false);

    const touch = setup();
    press(touch.trigger(), 'touch');
    expect(touch.container.querySelector('.active')).toBeNull();
  });

  it('continues from the selected style after a pointer open', () => {
    const { container, trigger, items, key } = setup({
      activeStyleId: 'satellite',
    });
    hover(container);
    key('ArrowDown');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(items()[2].id);
  });

  it('closes without selecting on Enter when nothing is highlighted', () => {
    const onAfterStyleChange = jest.fn();
    const { container, key, isOpen } = setup({ onAfterStyleChange });
    hover(container);
    expect(() => key('Enter')).not.toThrow();
    expect(isOpen()).toBe(false);
    expect(onAfterStyleChange).not.toHaveBeenCalled();
  });

  it('moves with arrows, Home and End, and clamps at the ends', () => {
    const { trigger, items, key } = setup();
    const current = () => trigger().getAttribute('aria-activedescendant');
    key('Enter');
    key('ArrowUp');
    expect(current()).toBe(items()[0].id);
    key('ArrowDown');
    expect(current()).toBe(items()[1].id);
    expect(items()[0].classList.contains('active')).toBe(false);
    key('End');
    key('ArrowDown');
    expect(current()).toBe(items()[2].id);
    key('Home');
    expect(current()).toBe(items()[0].id);
  });

  it.each(['Enter', ' '])('selects the highlight and closes with %j', k => {
    const onAfterStyleChange = jest.fn();
    const { key, isOpen, trigger } = setup({ onAfterStyleChange });
    key('Enter');
    key('ArrowDown');
    key(k);
    expect(onAfterStyleChange).toHaveBeenCalledWith(styles[0], styles[1]);
    expect(isOpen()).toBe(false);
    expect(trigger().hasAttribute('aria-activedescendant')).toBe(false);
  });

  it('closes with Escape without selecting, keeping focus', () => {
    const onAfterStyleChange = jest.fn();
    const { trigger, key, isOpen } = setup({ onAfterStyleChange });
    trigger().focus();
    key('Enter');
    key('ArrowDown');
    key('Escape');
    expect(isOpen()).toBe(false);
    expect(onAfterStyleChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger());
  });

  it('closes on blur', () => {
    const { trigger, key, isOpen } = setup();
    trigger().focus();
    key('Enter');
    trigger().blur();
    expect(isOpen()).toBe(false);
  });

  it('only prevents the default action of keys it handles', () => {
    const { trigger, key } = setup();
    key('Enter');
    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    trigger().dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });

  it('scrolls the highlighted option into view', () => {
    const { items, key } = setup();
    const scrollIntoView = jest.fn();
    items()[1].scrollIntoView = scrollIntoView;
    key('Enter');
    key('ArrowDown');
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });
});

describe('thumbnails', () => {
  it('reuses the same DOM across open, close and selection', () => {
    const { container, items, trigger } = setup();
    const before = items().map(item => item.querySelector('img'));
    const triggerImage = trigger().querySelector('img');

    hover(container);
    unhover(container);
    hover(container);
    expect(items().map(item => item.querySelector('img'))).toEqual(before);
    expect(trigger().querySelector('img')).toBe(triggerImage);

    items()[1].click();
    expect(items().map(item => item.querySelector('img'))).toEqual(before);
  });

  it('does not rebuild for a new but identical styles or classNames', () => {
    const { control, items } = setup({ classNames: { item: 'custom' } });
    const before = items()[0];
    control.updateOptions({
      styles: styles.map(style => ({ ...style })),
      classNames: { item: 'custom' },
    });
    expect(items()[0]).toBe(before);
  });

  it('keeps trigger focus when the content is rebuilt', () => {
    const { control, trigger } = setup();
    trigger().focus();
    control.updateOptions({ showLabels: false });
    expect(document.activeElement).toBe(trigger());
  });

  it('updates thumbnails when the content does change', () => {
    const { control, trigger } = setup();
    control.updateOptions({
      styles: [{ ...styles[0], image: 'https://example.com/new.png' }],
    });
    expect(trigger().querySelector('img')?.getAttribute('src')).toBe(
      'https://example.com/new.png'
    );
  });

  it('defers list images and reserves their layout box', () => {
    const { items, trigger } = setup();
    const img = items()[0].querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('decoding')).toBe('async');
    expect(img.getAttribute('width')).toBe('32');
    expect(img.getAttribute('height')).toBe('32');
    expect(trigger().querySelector('img')?.getAttribute('loading')).toBe(
      'eager'
    );
  });

  it('names images only when there is no visible label', () => {
    expect(setup().items()[0].querySelector('img')?.alt).toBe('');
    const noLabels = setup({ showLabels: false });
    expect(noLabels.items()[0].querySelector('img')?.alt).toBe('Streets');
    expect(noLabels.trigger().querySelector('img')?.alt).toBe('Streets');
  });
});

describe('rendering', () => {
  it('builds the ARIA structure with unique ids per control', () => {
    const a = setup();
    const b = setup();
    expect(a.trigger().getAttribute('aria-label')).toBe('Style switcher');
    expect(a.trigger().getAttribute('aria-haspopup')).toBe('listbox');
    expect(a.trigger().getAttribute('aria-controls')).toBe(a.list().id);
    expect(a.trigger().tabIndex).toBe(0);
    expect(a.list().id).not.toBe(b.list().id);
    expect(a.items()[0].id).not.toBe(b.items()[0].id);
  });

  it('uses the description as the tooltip, falling back to the name', () => {
    const { items } = setup();
    expect(items()[0].title).toBe('Streets');
    expect(items()[2].title).toBe('Dark theme style');
  });

  it('respects showLabels and showImages, including on update', () => {
    const { control, items, trigger } = setup({ showLabels: false });
    expect(items()[0].classList.contains('hide-label')).toBe(true);
    expect(trigger().classList.contains('hide-label')).toBe(true);
    expect(trigger().querySelector('span')).toBeNull();

    control.updateOptions({ showLabels: true, showImages: false });
    expect(items()[0].classList.contains('hide-label')).toBe(false);
    expect(items()[0].querySelector('img')).toBeNull();
    expect(trigger().querySelector('img')).toBeNull();
    expect(trigger().textContent).toBe('Streets');
  });

  it('syncs the dir attribute with rtl', () => {
    const { control, container } = setup({ rtl: true });
    expect(container.getAttribute('dir')).toBe('rtl');
    control.updateOptions({ rtl: false });
    expect(container.hasAttribute('dir')).toBe(false);
  });

  it('applies custom class names, including multiple tokens', () => {
    const { container, items, list, control, trigger, key } = setup({
      classNames: {
        container: 'my-switcher extra',
        list: 'my-list',
        item: 'my-item',
        itemSelected: 'my-selected',
        itemActive: 'my-active',
        dark: 'my-dark theme',
      },
      theme: 'dark',
    });
    expect(container.className).toBe('my-switcher extra my-dark theme');
    expect(list().className).toBe('my-list');
    expect(items()[0].className).toBe('my-item my-selected');
    expect(trigger().className).toBe('my-item my-selected');
    key('Enter');
    expect(items()[0].className).toBe('my-item my-selected my-active');

    control.updateOptions({ classNames: { container: 'renamed' } });
    expect(container.classList.contains('my-switcher')).toBe(false);
    expect(container.classList.contains('renamed')).toBe(true);
    expect(list().className).toBe('style-switcher-list');
  });

  it('hides the list inline, so custom list classes cannot reveal it', () => {
    const { container, list } = setup({ classNames: { list: 'my-list' } });
    expect(list().style.display).toBe('none');
    hover(container);
    expect(list().style.display).toBe('');
    unhover(container);
    expect(list().style.display).toBe('none');
  });

  it('applies the outlined design and can remove it', () => {
    const { control, container } = setup({ design: 'outlined' });
    expect(container.classList.contains('style-switcher-outlined')).toBe(true);
    control.updateOptions({ design: 'default' });
    expect(container.classList.contains('style-switcher-outlined')).toBe(false);
  });

  it('applies one design class at a time when switching designs', () => {
    const { control, container } = setup({ design: 'circle' });
    const designClasses = () =>
      [...container.classList].filter(c =>
        /^style-switcher-(outlined|circle|tiles)$/.test(c)
      );
    expect(designClasses()).toEqual(['style-switcher-circle']);
    control.updateOptions({ design: 'tiles' });
    expect(designClasses()).toEqual(['style-switcher-tiles']);
    control.updateOptions({ design: undefined });
    expect(designClasses()).toEqual([]);
  });

  it('uses custom class names for the circle and tiles designs', () => {
    const { control, container } = setup({
      design: 'tiles',
      classNames: { tiles: 'my-tiles', circle: 'my-circle' },
    });
    expect(container.classList.contains('my-tiles')).toBe(true);
    control.updateOptions({ design: 'circle' });
    expect(container.classList.contains('my-circle')).toBe(true);
    expect(container.classList.contains('my-tiles')).toBe(false);
  });

  it('ignores unknown design values from plain JS', () => {
    const { container } = setup({
      design: 'list' as StyleSwitcherControlOptions['design'],
    });
    expect(container.classList.contains('style-switcher-list')).toBe(false);
    expect(container.classList.contains('undefined')).toBe(false);
  });

  it('moves with ArrowLeft and ArrowRight only in the tiles design', () => {
    const highlighted = (c: HTMLElement, t: HTMLElement) =>
      c.querySelector(`#${t.getAttribute('aria-activedescendant')}`)
        ?.textContent;

    const tiles = setup({ design: 'tiles' });
    tiles.key('Enter');
    expect(highlighted(tiles.container, tiles.trigger())).toBe('Streets');
    tiles.key('ArrowRight');
    expect(highlighted(tiles.container, tiles.trigger())).toBe('Satellite');
    tiles.key('ArrowLeft');
    expect(highlighted(tiles.container, tiles.trigger())).toBe('Streets');

    const list = setup();
    list.key('Enter');
    list.key('ArrowRight');
    expect(highlighted(list.container, list.trigger())).toBe('Streets');
  });

  it('keeps the same DOM and selection when only the design changes', () => {
    const { control, container, items } = setup({ activeStyleId: 'dark' });
    const before = items();
    control.updateOptions({ design: 'tiles' });
    expect(items()).toEqual(before);
    expect(container.querySelector('[role="combobox"]')?.textContent).toBe(
      'Dark'
    );
  });
});

describe('theme', () => {
  const has = (el: HTMLElement, theme: string) =>
    el.classList.contains(`style-switcher-${theme}`);

  it('applies light by default, and dark on request', () => {
    expect(has(setup().container, 'light')).toBe(true);
    const dark = setup({ theme: 'dark' }).container;
    expect(has(dark, 'dark')).toBe(true);
    expect(has(dark, 'light')).toBe(false);
  });

  it.each([
    [true, 'dark'],
    [false, 'light'],
  ])('auto with prefers-dark=%s applies %s', (matches, theme) => {
    mockDarkMode(matches);
    expect(has(setup({ theme: 'auto' }).container, theme)).toBe(true);
  });

  it('tracks OS changes in auto mode and detaches on remove', () => {
    const query = mockDarkMode(false);
    const { control, container } = setup({ theme: 'auto' });
    expect(has(container, 'light')).toBe(true);

    const [, onChange] = query.addEventListener.mock.calls[0];
    query.matches = true;
    onChange();
    expect(has(container, 'dark')).toBe(true);
    expect(has(container, 'light')).toBe(false);

    control.onRemove();
    expect(query.removeEventListener).toHaveBeenCalledWith('change', onChange);
  });

  it('starts tracking OS changes when switched to auto after mount', () => {
    const query = mockDarkMode(false);
    const { control, container } = setup({ theme: 'light' });
    control.updateOptions({ theme: 'auto' });

    const [, onChange] = query.addEventListener.mock.calls[0];
    query.matches = true;
    onChange();
    expect(has(container, 'dark')).toBe(true);
  });

  it('only subscribes to OS changes while in auto mode', () => {
    const query = mockDarkMode(false);
    const { control } = setup({ theme: 'light' });
    expect(window.matchMedia).not.toHaveBeenCalled();

    control.updateOptions({ theme: 'auto' });
    control.updateOptions({ maxHeight: 100 });
    expect(query.addEventListener).toHaveBeenCalledTimes(1);

    control.updateOptions({ theme: 'dark' });
    expect(query.removeEventListener).toHaveBeenCalledTimes(1);
  });

  it('works where matchMedia is unavailable', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: undefined,
    });
    expect(has(setup({ theme: 'auto' }).container, 'light')).toBe(true);
  });
});

describe('empty styles', () => {
  it('renders nothing and cannot open', () => {
    const { container, control } = setup({ styles: [] });
    expect(container.childElementCount).toBe(0);
    hover(container);
    expect(() => control.updateOptions({ theme: 'dark' })).not.toThrow();
    expect(container.childElementCount).toBe(0);
  });

  it('closes when emptied, and recovers when styles return', () => {
    const { container, control, isOpen, trigger } = setup();
    hover(container);
    control.updateOptions({ styles: [] });
    expect(container.childElementCount).toBe(0);

    control.updateOptions({ styles });
    expect(isOpen()).toBe(false);
    expect(trigger().textContent).toBe('Streets');
  });
});

describe('lifecycle', () => {
  it('removes the element and its document listener', () => {
    const remove = jest.spyOn(document, 'removeEventListener');
    const { control, container } = setup();
    hover(container);
    control.onRemove();
    expect(container.isConnected).toBe(false);
    expect(remove).toHaveBeenCalledWith(
      'pointerdown',
      expect.any(Function),
      true
    );
  });

  it('only listens on the document while open', () => {
    const add = jest.spyOn(document, 'addEventListener');
    const remove = jest.spyOn(document, 'removeEventListener');
    const { container } = setup();
    expect(add).not.toHaveBeenCalledWith(
      'pointerdown',
      expect.any(Function),
      true
    );

    hover(container);
    expect(add).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);
    unhover(container);
    expect(remove).toHaveBeenCalledWith(
      'pointerdown',
      expect.any(Function),
      true
    );
  });

  it('is safe to remove twice, and events after removal are harmless', () => {
    const { control, container } = setup();
    const items = container.querySelectorAll<HTMLElement>('[role="option"]');
    hover(container);
    control.onRemove();
    expect(() => {
      control.onRemove();
      unhover(container);
      hover(container);
      items[1].click();
      pointer(document.body, 'pointerdown', 'mouse');
      control.updateOptions({ theme: 'dark' });
    }).not.toThrow();
  });

  it('can be re-added after removal, collapsed and with its selection', () => {
    const { control, container, items } = setup();
    hover(container);
    items()[1].click();
    control.onRemove();

    const next = control.onAdd({});
    expect(next).not.toBe(container);
    expect(next.querySelector('[role="combobox"]')?.textContent).toBe(
      'Satellite'
    );
    expect(
      next.querySelector('[role="combobox"]')?.getAttribute('aria-expanded')
    ).toBe('false');
    expect(next.querySelector<HTMLElement>('[role="listbox"]')?.hidden).toBe(
      true
    );
    expect(next.querySelectorAll('[role="option"]')).toHaveLength(
      styles.length
    );
  });
});

describe('list height', () => {
  const rect = (top: number, bottom: number) =>
    ({
      top,
      bottom,
      left: 0,
      right: 0,
      width: 0,
      height: bottom - top,
    }) as DOMRect;

  // Places the control in a map corner and fakes the layout jsdom lacks.
  function inCorner(
    corner: string,
    options: Partial<StyleSwitcherControlOptions>,
    listRect: DOMRect
  ) {
    const map = document.createElement('div');
    map.className = 'maplibregl-map';
    const cornerEl = document.createElement('div');
    cornerEl.className = `maplibregl-ctrl-${corner}`;
    map.appendChild(cornerEl);
    document.body.appendChild(map);
    const ctx = setup(options);
    cornerEl.appendChild(ctx.container);
    map.getBoundingClientRect = () => rect(100, 700);
    ctx.list().getBoundingClientRect = () => listRect;
    return ctx;
  }

  afterEach(() => {
    document.querySelectorAll('.maplibregl-map').forEach(m => m.remove());
  });

  it('fits circle and tiles to the room above a bottom corner', () => {
    for (const design of ['circle', 'tiles'] as const) {
      const { trigger, list } = inCorner(
        'bottom-left',
        { design },
        rect(400, 600)
      );
      hover(trigger().parentElement as HTMLElement);
      // 600 (list bottom) - 100 (map top) - 10 margin
      expect(list().style.maxHeight).toBe('490px');
    }
  });

  it('fits the room below a top corner', () => {
    const { trigger, list } = inCorner(
      'top-right',
      { design: 'circle' },
      rect(200, 400)
    );
    hover(trigger().parentElement as HTMLElement);
    expect(list().style.maxHeight).toBe('490px');
  });

  it('keeps the 300px cap for the list designs', () => {
    const { trigger, list } = inCorner(
      'bottom-left',
      { design: 'outlined' },
      rect(400, 600)
    );
    hover(trigger().parentElement as HTMLElement);
    expect(list().style.maxHeight).toBe('300px');
  });

  it('uses an explicit maxHeight in every design', () => {
    const { trigger, list } = inCorner(
      'bottom-left',
      { design: 'circle', maxHeight: 200 },
      rect(400, 600)
    );
    hover(trigger().parentElement as HTMLElement);
    expect(list().style.maxHeight).toBe('200px');
  });

  it('falls back to 300px outside a map', () => {
    const { trigger, list } = setup({ design: 'circle' });
    hover(trigger().parentElement as HTMLElement);
    expect(list().style.maxHeight).toBe('300px');
  });

  it('falls back to 300px when the map has no size', () => {
    const { container, list } = inCorner(
      'bottom-left',
      { design: 'circle' },
      rect(400, 600)
    );
    (
      container.closest('.maplibregl-map') as HTMLElement
    ).getBoundingClientRect = () => rect(0, 0);
    hover(container);
    expect(list().style.maxHeight).toBe('300px');
  });

  it('keeps a small minimum instead of the 300px cap when room is short', () => {
    const { container, list } = inCorner(
      'bottom-left',
      { design: 'tiles' },
      rect(100, 120)
    );
    hover(container);
    expect(list().style.maxHeight).toBe('60px');
  });

  it('stops short of the controls in the opposite corner', () => {
    const { container, list } = inCorner(
      'top-left',
      { design: 'circle' },
      rect(200, 400)
    );
    const map = container.closest('.maplibregl-map') as HTMLElement;
    const opposite = document.createElement('div');
    opposite.className = 'maplibregl-ctrl-bottom-left';
    opposite.appendChild(document.createElement('div'));
    opposite.getBoundingClientRect = () => rect(650, 700);
    map.appendChild(opposite);
    // An empty corner on the other side is ignored.
    const other = document.createElement('div');
    other.className = 'maplibregl-ctrl-bottom-right';
    other.getBoundingClientRect = () => rect(300, 700);
    map.appendChild(other);
    hover(container);
    // 650 (opposite stack top) - 200 (list top) - 10 margin
    expect(list().style.maxHeight).toBe('440px');
  });

  it('finds its corner through a wrapper element', () => {
    const { container, list } = inCorner(
      'top-right',
      { design: 'circle' },
      rect(200, 400)
    );
    const corner = container.parentElement as HTMLElement;
    const wrapper = document.createElement('div');
    corner.appendChild(wrapper);
    wrapper.appendChild(container);
    hover(container);
    expect(list().style.maxHeight).toBe('490px');
  });

  it("ignores a nested map's corners", () => {
    const { container, list } = inCorner(
      'top-left',
      { design: 'circle' },
      rect(200, 400)
    );
    const map = container.closest('.maplibregl-map') as HTMLElement;
    // A minimap, earlier in the DOM, with a tall bottom-left stack.
    const mini = document.createElement('div');
    mini.className = 'maplibregl-map';
    const miniCorner = document.createElement('div');
    miniCorner.className = 'maplibregl-ctrl-bottom-left';
    miniCorner.appendChild(document.createElement('div'));
    miniCorner.getBoundingClientRect = () => rect(250, 300);
    mini.appendChild(miniCorner);
    map.prepend(mini);
    hover(container);
    expect(list().style.maxHeight).toBe('490px');
  });

  it('reaches past opposite controls that leave too little room', () => {
    const { container, list } = inCorner(
      'top-left',
      { design: 'circle' },
      rect(200, 400)
    );
    const map = container.closest('.maplibregl-map') as HTMLElement;
    const opposite = document.createElement('div');
    opposite.className = 'maplibregl-ctrl-bottom-left';
    opposite.appendChild(document.createElement('div'));
    opposite.getBoundingClientRect = () => rect(240, 700);
    map.appendChild(opposite);
    hover(container);
    // 240 - 200 - 10 = 30 is under the minimum, so it uses the map edge.
    expect(list().style.maxHeight).toBe('490px');
  });

  it('falls back to 300px when the control has no layout', () => {
    const { container, list } = inCorner(
      'bottom-left',
      { design: 'circle' },
      rect(0, 0)
    );
    hover(container);
    expect(list().style.maxHeight).toBe('300px');
  });

  it('re-fits an open list when the map is resized', () => {
    const callbacks: ResizeObserverCallback[] = [];
    const disconnect = jest.fn();
    const original = window.ResizeObserver;
    window.ResizeObserver = class {
      constructor(cb: ResizeObserverCallback) {
        callbacks.push(cb);
      }
      observe() {}
      unobserve() {}
      disconnect = disconnect;
    } as unknown as typeof ResizeObserver;
    try {
      const { container, list } = inCorner(
        'bottom-left',
        { design: 'circle' },
        rect(400, 600)
      );
      hover(container);
      expect(list().style.maxHeight).toBe('490px');
      const map = container.closest('.maplibregl-map') as HTMLElement;
      map.getBoundingClientRect = () => rect(300, 700);
      callbacks[0]([], {} as ResizeObserver);
      expect(list().style.maxHeight).toBe('290px');
      unhover(container);
      expect(disconnect).toHaveBeenCalled();
    } finally {
      window.ResizeObserver = original;
    }
  });
});

describe('toggle', () => {
  it('shows the next style as a button and never opens the list', () => {
    const { container, trigger, isOpen, list } = setup({ toggle: true });
    expect(trigger().getAttribute('role')).toBe('button');
    expect(trigger().hasAttribute('aria-expanded')).toBe(false);
    expect(trigger().hasAttribute('aria-haspopup')).toBe(false);
    expect(trigger().getAttribute('aria-label')).toBe('Switch to Satellite');
    expect(trigger().textContent).toBe('Satellite');
    expect(trigger().classList.contains('selected')).toBe(false);

    hover(container);
    expect(isOpen()).toBe(false);
    expect(list().hidden).toBe(true);
  });

  it('cycles through the styles on click and wraps around', () => {
    const onAfterStyleChange = jest.fn();
    const { trigger } = setup({ toggle: true, onAfterStyleChange });
    press(trigger(), 'mouse');
    expect(onAfterStyleChange).toHaveBeenLastCalledWith(styles[0], styles[1]);
    expect(trigger().textContent).toBe('Dark');
    press(trigger(), 'touch');
    press(trigger(), 'mouse');
    expect(onAfterStyleChange).toHaveBeenLastCalledWith(styles[2], styles[0]);
    expect(onAfterStyleChange).toHaveBeenCalledTimes(3);
  });

  it('switches with Enter and Space, and ignores arrow keys', () => {
    const onAfterStyleChange = jest.fn();
    const { key, isOpen } = setup({ toggle: true, onAfterStyleChange });
    key('ArrowDown');
    expect(isOpen()).toBe(false);
    expect(onAfterStyleChange).not.toHaveBeenCalled();
    key('Enter');
    key(' ');
    expect(onAfterStyleChange).toHaveBeenCalledTimes(2);
    expect(onAfterStyleChange).toHaveBeenLastCalledWith(styles[1], styles[2]);
  });

  it('can be turned on and off with updateOptions', () => {
    const { control, container, trigger, isOpen } = setup();
    hover(container);
    expect(isOpen()).toBe(true);

    control.updateOptions({ toggle: true });
    expect(isOpen()).toBe(false);
    expect(trigger().getAttribute('role')).toBe('button');

    control.updateOptions({ toggle: false });
    expect(trigger().getAttribute('role')).toBe('combobox');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().getAttribute('aria-label')).toBe('Style switcher');
    expect(trigger().textContent).toBe('Streets');
    expect(trigger().classList.contains('selected')).toBe(true);
  });

  it('is disabled with a single style', () => {
    const onAfterStyleChange = jest.fn();
    const { trigger } = setup({
      toggle: true,
      styles: [styles[0]],
      onAfterStyleChange,
    });
    expect(trigger().getAttribute('aria-disabled')).toBe('true');
    expect(trigger().getAttribute('aria-label')).toBe('Style switcher');
    expect(trigger().textContent).toBe('Streets');
    press(trigger(), 'mouse');
    expect(onAfterStyleChange).not.toHaveBeenCalled();
  });

  it('ignores a held key', () => {
    const onAfterStyleChange = jest.fn();
    const { trigger } = setup({ toggle: true, onAfterStyleChange });
    const held = new KeyboardEvent('keydown', {
      key: 'Enter',
      repeat: true,
      bubbles: true,
      cancelable: true,
    });
    trigger().dispatchEvent(held);
    expect(held.defaultPrevented).toBe(true);
    expect(onAfterStyleChange).not.toHaveBeenCalled();
  });
});

describe('circle without labels', () => {
  it('renders image-only options', () => {
    const { items } = setup({ design: 'circle', showLabels: false });
    for (const item of items()) {
      expect(item.querySelector('span')).toBeNull();
      expect(item.querySelector('img')?.alt).toBeTruthy();
      expect(item.classList.contains('hide-label')).toBe(true);
    }
  });
});
