export interface IControl {
  onAdd(map: unknown): HTMLElement;
  onRemove(map: unknown): void;
}

export interface StyleItem {
  id: string;
  name: string;
  /** Thumbnail URL or data URI. Displayed at 32×32 CSS px, so 96×96 is plenty. */
  image: string;
  styleUrl: string;
  description?: string;
}

export interface StyleSwitcherControlOptions {
  styles: StyleItem[];
  /** Currently active style ID (defaults to the first style) */
  activeStyleId?: string;
  onBeforeStyleChange?: (from: StyleItem, to: StyleItem) => void;
  onAfterStyleChange?: (from: StyleItem, to: StyleItem) => void;
  showLabels?: boolean;
  showImages?: boolean;
  animationDuration?: number;
  /**
   * Height cap for the open list, in px. Defaults to 300 for the `default`
   * and `outlined` designs. `circle` and `tiles` fit the space left in the
   * map instead, unless this is set.
   */
  maxHeight?: number;
  theme?: 'light' | 'dark' | 'auto';
  /**
   * Visual design: `default` (solid list), `outlined` (translucent list),
   * `circle` (round thumbnails) or `tiles` (square cards in a row).
   */
  design?: StyleSwitcherDesign;
  classNames?: Partial<StyleSwitcherClassNames>;
  /**
   * Switch styles with a single button instead of a list: it shows the next
   * style, and a click or Enter/Space changes to it, cycling through
   * `styles`. The list never opens. Works with every design.
   */
  toggle?: boolean;
  /** Enable RTL (Right-to-Left) layout */
  rtl?: boolean;
}

export type StyleSwitcherDesign = 'default' | 'outlined' | 'circle' | 'tiles';

export interface StyleSwitcherClassNames {
  container: string;
  list: string;
  item: string;
  itemSelected: string;
  /** Applied to the option highlighted by keyboard navigation */
  itemActive: string;
  itemHideLabel: string;
  dark: string;
  light: string;
  outlined: string;
  /** Applied to the container when design is 'circle' */
  circle: string;
  /** Applied to the container when design is 'tiles' */
  tiles: string;
}

const DEFAULT_CLASS_NAMES: StyleSwitcherClassNames = {
  container:
    'maplibregl-ctrl maplibregl-ctrl-group mapboxgl-ctrl mapboxgl-ctrl-group style-switcher',
  list: 'style-switcher-list',
  item: 'style-switcher-item',
  itemSelected: 'selected',
  itemActive: 'active',
  itemHideLabel: 'hide-label',
  dark: 'style-switcher-dark',
  light: 'style-switcher-light',
  outlined: 'style-switcher-outlined',
  circle: 'style-switcher-circle',
  tiles: 'style-switcher-tiles',
};

const ARIA_LABEL = 'Style switcher';
const DEFAULT_MAX_HEIGHT = 300;
/** Space kept between a fitted list and the map edge, in px. */
const FIT_MARGIN = 10;
/** Smallest fitted list height, about one circle or tile, in px. */
const FIT_MIN = 60;
const MAP_SELECTOR = '.maplibregl-map, .mapboxgl-map';
const CORNER_SELECTOR = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
  .flatMap(c => [`.maplibregl-ctrl-${c}`, `.mapboxgl-ctrl-${c}`])
  .join(', ');
const CORNER_PATTERN =
  /\b(maplibregl|mapboxgl)-ctrl-(top|bottom)-(left|right)\b/;

// Only these designs add a class; any other value (e.g. from plain JS) must
// not index unrelated class names such as 'list'.
const DESIGN_CLASS_KEYS = ['outlined', 'circle', 'tiles'] as const;
const isDesignClassKey = (
  design: string
): design is (typeof DESIGN_CLASS_KEYS)[number] =>
  (DESIGN_CLASS_KEYS as readonly string[]).includes(design);

/** Passing `undefined` for an option restores its default. */
function resolveOptions(options: StyleSwitcherControlOptions) {
  const resolved = {
    ...options,
    showLabels: options.showLabels ?? true,
    showImages: options.showImages ?? true,
    animationDuration: options.animationDuration ?? 200,
    theme: options.theme ?? 'light',
    design: options.design ?? 'default',
    rtl: options.rtl ?? false,
    toggle: options.toggle ?? false,
  };
  if (!resolved.showLabels && !resolved.showImages) {
    throw new Error('At least one of showLabels or showImages must be true.');
  }
  return resolved;
}

function joinClasses(...classes: (string | false)[]): string {
  return classes.filter(Boolean).join(' ');
}

let instanceCount = 0;

/**
 * Select-only combobox (WAI-ARIA APG pattern). DOM focus stays on the trigger
 * and the highlighted option is exposed through aria-activedescendant, so
 * moving through the list never blurs the control.
 *
 * The DOM is built once and only rebuilt when the rendered content changes.
 * Opening just unhides the list, so `loading="lazy"` defers its thumbnails
 * until the first open and they are never re-created afterwards.
 */
export class StyleSwitcherControl implements IControl {
  private _options: ReturnType<typeof resolveOptions>;
  private _activeStyleId: string | undefined;
  private _expanded = false;
  private _highlightedIndex = -1;
  /** Pointer type of the press that precedes a click ('' for keyboard/AT). */
  private _pressPointerType = '';
  private _contentKey: string | null = null;
  private readonly _idPrefix = `style-switcher-${++instanceCount}`;

  private _container: HTMLElement | null = null;
  private _list: HTMLElement | null = null;
  private _trigger: HTMLElement | null = null;
  private _items: HTMLElement[] = [];
  private _darkModeQuery: MediaQueryList | null = null;
  /** Re-fits an open circle or tiles list when the map is resized. */
  private _resizeObserver: ResizeObserver | null = null;

  constructor(options: StyleSwitcherControlOptions) {
    this._options = resolveOptions(options);
    this._reconcileActiveStyleId(options.activeStyleId, true);
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onAdd(_map?: unknown): HTMLElement {
    const container = document.createElement('div');

    const list = document.createElement('div');
    list.id = `${this._idPrefix}-list`;
    this._setListVisible(list, false);
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', ARIA_LABEL);

    const trigger = document.createElement('div');
    trigger.tabIndex = 0;

    container.addEventListener('pointerenter', this._onPointerHover);
    container.addEventListener('pointerleave', this._onPointerHover);
    container.addEventListener('pointerdown', this._onPointerDown);
    container.addEventListener('mousedown', this._onMouseDown);
    container.addEventListener('click', this._onClick);
    trigger.addEventListener('keydown', this._onKeyDown);
    trigger.addEventListener('blur', () => this._setExpanded(false));

    this._container = container;
    this._list = list;
    this._trigger = trigger;
    this._sync();
    return container;
  }

  onRemove(): void {
    document.removeEventListener(
      'pointerdown',
      this._onDocumentPointerDown,
      true
    );
    this._subscribeToDarkMode(false);
    this._observeMapResize(false);
    this._container?.remove();
    this._container = this._list = this._trigger = null;
    this._items = [];
    this._contentKey = null;
    this._expanded = false;
    this._highlightedIndex = -1;
  }

  /**
   * Update options at any time. Omitted keys are unchanged; a key explicitly
   * set to `undefined` is restored to its default (except `styles` and
   * `activeStyleId`, which keep their current value).
   */
  updateOptions(updates: Partial<StyleSwitcherControlOptions>): void {
    const styles = updates.styles ?? this._options.styles;
    const stylesChanged = styles !== this._options.styles;
    const next = { ...this._options, ...updates, styles };
    if (next.showLabels === false && next.showImages === false) {
      // Unlike the constructor this does not throw: it may run inside a React
      // effect, and two separate updates can pass through this state.
      console.warn(
        'StyleSwitcherControl: at least one of showLabels or showImages must be true. Keeping their previous values.'
      );
      next.showLabels = this._options.showLabels;
      next.showImages = this._options.showImages;
    }
    this._options = resolveOptions(next);
    this._reconcileActiveStyleId(updates.activeStyleId, stylesChanged);
    this._sync();
  }

  /** Keeps _activeStyleId pointing at a style in the current list. */
  private _reconcileActiveStyleId(
    requestedId: string | undefined,
    stylesChanged: boolean
  ): void {
    const { styles } = this._options;
    const exists = (id: string | undefined) => styles.some(s => s.id === id);

    if (requestedId !== undefined && exists(requestedId)) {
      this._activeStyleId = requestedId;
      return;
    }
    if (requestedId !== undefined) {
      console.warn(
        `StyleSwitcherControl: activeStyleId "${requestedId}" does not match any style. ${
          stylesChanged
            ? 'Using first style instead.'
            : 'Keeping previous selection.'
        }`
      );
      if (stylesChanged) this._activeStyleId = undefined;
    }
    if (!exists(this._activeStyleId)) {
      this._activeStyleId = styles[0]?.id;
    }
  }

  private _sync(): void {
    if (!this._container || !this._list) return;
    this._subscribeToDarkMode(this._options.theme === 'auto');
    this._syncContainer();

    const { styles, showLabels, showImages, classNames } = this._options;
    const contentKey = JSON.stringify([
      styles,
      showLabels,
      showImages,
      classNames,
    ]);
    if (contentKey !== this._contentKey) {
      this._contentKey = contentKey;
      this._rebuildContent();
    }

    this._syncTriggerRole();
    this._applyMaxHeight();
    // design or maxHeight may have changed whether an open list fits.
    if (this._expanded) this._observeMapResize(true);
    this._list.style.animationDuration = `${this._options.animationDuration}ms`;
    this._syncSelection();
  }

  private _subscribeToDarkMode(subscribe: boolean): void {
    if (subscribe && !this._darkModeQuery) {
      this._darkModeQuery =
        window.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
      this._darkModeQuery?.addEventListener('change', this._syncContainer);
    } else if (!subscribe && this._darkModeQuery) {
      this._darkModeQuery.removeEventListener('change', this._syncContainer);
      this._darkModeQuery = null;
    }
  }

  private _syncContainer = (): void => {
    if (!this._container) return;
    const { theme, design, rtl } = this._options;
    const classNames = this._classNames;
    const isDark =
      theme === 'dark' || (theme === 'auto' && !!this._darkModeQuery?.matches);

    this._container.className = joinClasses(
      classNames.container,
      isDark ? classNames.dark : classNames.light,
      isDesignClassKey(design) && classNames[design]
    );
    if (rtl) {
      this._container.setAttribute('dir', 'rtl');
    } else {
      this._container.removeAttribute('dir');
    }
  };

  // A combobox that opens the list, or in toggle mode a plain button.
  private _syncTriggerRole(): void {
    const trigger = this._trigger;
    if (!trigger || !this._list) return;
    if (this._options.toggle) {
      this._setExpanded(false);
      trigger.setAttribute('role', 'button');
      for (const name of ['aria-haspopup', 'aria-controls', 'aria-expanded']) {
        trigger.removeAttribute(name);
      }
    } else {
      trigger.setAttribute('role', 'combobox');
      trigger.removeAttribute('aria-disabled');
      trigger.setAttribute('aria-label', ARIA_LABEL);
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-controls', this._list.id);
      trigger.setAttribute('aria-expanded', String(this._expanded));
    }
  }

  /** In toggle mode, the style the next click switches to. */
  private get _nextStyle(): StyleItem | undefined {
    const { styles } = this._options;
    return styles[(this._selectedIndex + 1) % styles.length];
  }

  private _rebuildContent(): void {
    if (!this._container || !this._list || !this._trigger) return;
    const { styles } = this._options;

    this._list.className = this._classNames.list;
    this._items = styles.map((style, index) => {
      const item = document.createElement('div');
      item.id = `${this._idPrefix}-option-${index}`;
      item.setAttribute('role', 'option');
      item.title = style.description || style.name;
      this._appendItemContent(item, style, 'lazy');
      return item;
    });
    this._list.replaceChildren(...this._items);

    // Force the trigger's content to be redrawn by _syncSelection.
    this._trigger.replaceChildren();
    delete this._trigger.dataset.styleId;

    if (styles.length) {
      // Re-parenting a connected trigger would drop its keyboard focus.
      if (this._trigger.parentNode !== this._container) {
        this._container.replaceChildren(this._list, this._trigger);
      }
    } else {
      this._setExpanded(false);
      this._container.replaceChildren();
    }
    if (this._highlightedIndex >= 0) {
      this._highlightedIndex = this._selectedIndex;
    }
  }

  private _appendItemContent(
    parent: HTMLElement,
    style: StyleItem,
    loading: 'lazy' | 'eager'
  ): void {
    const { showImages, showLabels } = this._options;
    if (showImages) {
      const img = document.createElement('img');
      // Set before src, so the browser cannot start an eager fetch.
      img.setAttribute('loading', loading);
      img.setAttribute('decoding', 'async');
      img.width = 32;
      img.height = 32;
      // Decorative next to a visible label, otherwise it names the item.
      img.alt = showLabels ? '' : style.name;
      img.src = style.image;
      parent.appendChild(img);
    }
    if (showLabels) {
      const span = document.createElement('span');
      span.textContent = style.name;
      parent.appendChild(span);
    }
  }

  /** Updates only what depends on the selected or highlighted item. */
  private _syncSelection(): void {
    const { styles } = this._options;
    const selectedIndex = this._selectedIndex;
    const classNames = this._classNames;
    const hideLabel = !this._options.showLabels && classNames.itemHideLabel;

    this._items.forEach((item, index) => {
      item.className = joinClasses(
        classNames.item,
        index === selectedIndex && classNames.itemSelected,
        index === this._highlightedIndex && classNames.itemActive,
        hideLabel
      );
      item.setAttribute('aria-selected', String(index === selectedIndex));
    });

    const trigger = this._trigger;
    const { toggle } = this._options;
    // Toggle mode previews the style a click switches to, so it is not
    // marked selected. With one style there is nothing to switch to.
    const canSwitch = toggle && styles.length > 1;
    const shown = canSwitch ? this._nextStyle : styles[selectedIndex];
    if (!trigger || !shown) return;

    trigger.className = joinClasses(
      classNames.item,
      !toggle && classNames.itemSelected,
      hideLabel
    );
    trigger.title = canSwitch
      ? `Switch to ${shown.name}`
      : shown.description || shown.name;
    if (toggle) {
      trigger.setAttribute(
        'aria-label',
        canSwitch ? `Switch to ${shown.name}` : ARIA_LABEL
      );
      if (canSwitch) trigger.removeAttribute('aria-disabled');
      else trigger.setAttribute('aria-disabled', 'true');
    }
    if (trigger.dataset.styleId !== shown.id) {
      trigger.dataset.styleId = shown.id;
      trigger.replaceChildren();
      this._appendItemContent(trigger, shown, 'eager');
    }
    if (this._highlightedIndex >= 0) {
      trigger.setAttribute(
        'aria-activedescendant',
        this._items[this._highlightedIndex].id
      );
    } else {
      trigger.removeAttribute('aria-activedescendant');
    }
  }

  private _setExpanded(expanded: boolean): void {
    if (!this._options.styles.length || this._options.toggle) expanded = false;
    if (this._expanded === expanded) return;
    this._expanded = expanded;
    this._highlightedIndex = -1;
    if (!this._list || !this._trigger) return;
    this._setListVisible(this._list, expanded);
    this._trigger.setAttribute('aria-expanded', String(expanded));
    if (expanded) {
      // Capture phase: the map may stop propagation of events on its canvas.
      document.addEventListener(
        'pointerdown',
        this._onDocumentPointerDown,
        true
      );
    } else {
      document.removeEventListener(
        'pointerdown',
        this._onDocumentPointerDown,
        true
      );
    }
    this._observeMapResize(expanded);
    this._syncSelection();
  }

  // The inline style also covers custom list classes that set `display`, which
  // would otherwise override the `hidden` attribute.
  private _setListVisible(list: HTMLElement, visible: boolean): void {
    list.hidden = !visible;
    list.style.display = visible ? '' : 'none';
    if (visible) this._applyMaxHeight();
  }

  // An open touch list can outlive a phone rotation, and the opposite
  // corner can grow (e.g. expanding a compact attribution), so it re-fits.
  private _observeMapResize(observe: boolean): void {
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
    const layout = observe && this._fitsMap && this._cornerLayout();
    if (!layout || typeof ResizeObserver === 'undefined') return;
    this._resizeObserver = new ResizeObserver(() => this._applyMaxHeight());
    this._resizeObserver.observe(layout.map);
    if (layout.opposite) this._resizeObserver.observe(layout.opposite);
  }

  /**
   * The map, the control's corner and the corner the list grows towards.
   * Corners are matched by ancestry and the opposite one among the corner's
   * siblings, so wrappers and nested maps (e.g. a minimap) do not confuse it.
   */
  private _cornerLayout(): {
    map: Element;
    fromTop: boolean;
    opposite: Element | null;
  } | null {
    const map = this._container?.closest(MAP_SELECTOR);
    if (!map) return null;
    const corner = this._container?.closest(CORNER_SELECTOR);
    const match = corner?.className.match(CORNER_PATTERN);
    if (!corner || !match || !map.contains(corner)) {
      return { map, fromTop: false, opposite: null };
    }
    const fromTop = match[2] === 'top';
    const oppositeClass = `${match[1]}-ctrl-${fromTop ? 'bottom' : 'top'}-${match[3]}`;
    const opposite =
      Array.from(corner.parentElement?.children ?? []).find(el =>
        el.classList.contains(oppositeClass)
      ) ?? null;
    return { map, fromTop, opposite };
  }

  private get _fitsMap(): boolean {
    const { design, maxHeight } = this._options;
    return (
      maxHeight === undefined && (design === 'circle' || design === 'tiles')
    );
  }

  // Circle and tiles show every style when the map has room, rather than a
  // 300px window with a scrollbar macOS hides. The list grows away from its
  // corner while the trigger side stays put, so measuring once it is shown
  // gives the room up to the far map edge.
  private _applyMaxHeight(): void {
    const list = this._list;
    if (!list) return;
    const { maxHeight } = this._options;
    const layout = this._fitsMap ? this._cornerLayout() : null;
    if (!layout || list.hidden) {
      list.style.maxHeight = `${maxHeight ?? DEFAULT_MAX_HEIGHT}px`;
      return;
    }
    const { map, fromTop, opposite } = layout;
    const mapRect = map.getBoundingClientRect();
    // Layout offsets ignore the fade-in transform, which shifts the list's
    // bounding box while it animates. Without layout (tests), use the box.
    const parent = list.offsetParent;
    const box = list.getBoundingClientRect();
    // Nothing to measure (a hidden map or control): keep the usual cap.
    if (!mapRect.height || (!parent && !box.width && !box.height)) {
      list.style.maxHeight = `${DEFAULT_MAX_HEIGHT}px`;
      return;
    }
    const top = parent
      ? parent.getBoundingClientRect().top + list.offsetTop
      : box.top;
    const bottom = parent ? top + list.offsetHeight : box.bottom;
    // max-height sizes the content box, so the padding comes off too.
    const { paddingTop, paddingBottom } = getComputedStyle(list);
    const padding =
      (parseFloat(paddingTop) || 0) + (parseFloat(paddingBottom) || 0);
    const fit = (edge: number) =>
      Math.floor((fromTop ? edge - top : bottom - edge) - FIT_MARGIN - padding);
    const toMapEdge = fit(fromTop ? mapRect.bottom : mapRect.top);
    // The list stops short of the controls in the opposite corner
    // (attribution, scale, logo), unless that leaves almost no room.
    const oppositeRect = opposite?.childElementCount
      ? opposite.getBoundingClientRect()
      : null;
    const toControls = oppositeRect
      ? fit(fromTop ? oppositeRect.top : oppositeRect.bottom)
      : toMapEdge;
    const fitted = toControls >= FIT_MIN ? toControls : toMapEdge;
    list.style.maxHeight = `${Math.max(fitted, FIT_MIN)}px`;
  }

  private _highlight(index: number): void {
    const last = this._options.styles.length - 1;
    this._highlightedIndex = Math.max(0, Math.min(index, last));
    this._syncSelection();
    this._items[this._highlightedIndex].scrollIntoView?.({ block: 'nearest' });
  }

  private _select(style: StyleItem): void {
    const from = this._options.styles[this._selectedIndex];
    if (!from || style.id === from.id) return;
    this._options.onBeforeStyleChange?.(from, style);
    this._activeStyleId = style.id;
    this._syncSelection();
    this._options.onAfterStyleChange?.(from, style);
  }

  private _selectNext(): void {
    const next = this._nextStyle;
    if (next) this._select(next);
  }

  private get _selectedIndex(): number {
    return this._options.styles.findIndex(s => s.id === this._activeStyleId);
  }

  /** Where arrow keys move from: pointer-opened lists have no highlight yet. */
  private get _keyboardIndex(): number {
    return this._highlightedIndex >= 0
      ? this._highlightedIndex
      : this._selectedIndex;
  }

  private get _classNames(): StyleSwitcherClassNames {
    return { ...DEFAULT_CLASS_NAMES, ...this._options.classNames };
  }

  // Hover only applies to a real mouse: touch input opens and closes by tap.
  private _onPointerHover = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      this._setExpanded(e.type === 'pointerenter');
    }
  };

  private _onPointerDown = (e: PointerEvent): void => {
    this._pressPointerType = e.pointerType;
  };

  // A press on the trigger focuses it natively, so keys work after a click
  // without showing the focus ring that a scripted focus() would. A press
  // anywhere else must not blur it, or the list would close before `click`.
  private _onMouseDown = (e: MouseEvent): void => {
    if (!this._trigger?.contains(e.target as Node)) e.preventDefault();
  };

  // composedPath, because e.target is retargeted at a shadow root boundary.
  private _onDocumentPointerDown = (e: Event): void => {
    if (!this._container || !e.composedPath().includes(this._container)) {
      this._setExpanded(false);
    }
  };

  private _onClick = (e: MouseEvent): void => {
    const viaMouse = this._pressPointerType === 'mouse';
    this._pressPointerType = '';
    const target = e.target as Node;

    if (this._trigger?.contains(target) && this._options.toggle) {
      this._selectNext();
      return;
    }
    if (this._trigger?.contains(target)) {
      // A hovering mouse has already opened the list, so never toggle it shut.
      this._setExpanded(viaMouse || !this._expanded);
      return;
    }
    const index = this._items.findIndex(item => item.contains(target));
    if (index >= 0) {
      this._select(this._options.styles[index]);
      // A mouse closes the list by leaving it; there is no hover on touch.
      if (!viaMouse) this._setExpanded(false);
    }
  };

  private _onKeyDown = (e: KeyboardEvent): void => {
    if (this._options.toggle) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      // A held key would reload the map style at the key-repeat rate.
      if (!e.repeat) this._selectNext();
      return;
    }
    const handled = this._expanded
      ? this._handleExpandedKey(e.key)
      : this._handleCollapsedKey(e.key);
    if (handled) e.preventDefault();
  };

  private _handleCollapsedKey(key: string): boolean {
    if (!['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(key)) return false;
    this._setExpanded(true);
    this._highlight(this._selectedIndex);
    return true;
  }

  private _handleExpandedKey(key: string): boolean {
    switch (key) {
      case 'ArrowDown':
        this._highlight(this._keyboardIndex + 1);
        return true;
      case 'ArrowUp':
        this._highlight(this._keyboardIndex - 1);
        return true;
      // Tiles are laid out as a row, so left and right move too. The row
      // is never mirrored for rtl (see the CSS), so neither are the keys.
      case 'ArrowRight':
      case 'ArrowLeft':
        if (this._options.design !== 'tiles') return false;
        this._highlight(this._keyboardIndex + (key === 'ArrowRight' ? 1 : -1));
        return true;
      case 'Home':
        this._highlight(0);
        return true;
      case 'End':
        this._highlight(this._options.styles.length - 1);
        return true;
      case 'Enter':
      case ' ':
        if (this._highlightedIndex >= 0) {
          this._select(this._options.styles[this._highlightedIndex]);
        }
        this._setExpanded(false);
        return true;
      case 'Escape':
        this._setExpanded(false);
        return true;
      default:
        return false;
    }
  }
}
