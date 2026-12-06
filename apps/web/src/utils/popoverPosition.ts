export interface RectLike {
  readonly top: number;
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

export interface PopoverLayoutInput {
  readonly anchor: RectLike;
  readonly preferredWidth: number;
  readonly measuredHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly preferredAlign?: 'left' | 'right' | 'center';
  readonly preferredSide?: 'bottom' | 'top';
  readonly gap?: number;
  readonly padding?: number;
}

export interface PopoverLayoutResult {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly maxHeight: number;
  readonly placement: 'bottom' | 'top';
  readonly isAnchorOffscreen: boolean;
}

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(val, min), max);
}

/**
 * Pure viewport-safe layout math for portal popovers and hover tooltips.
 * Guarantees the floating card never overflows any edge of the viewport,
 * automatically flipping vertically when space below is insufficient.
 */
export function computePopoverLayout(input: PopoverLayoutInput): PopoverLayoutResult {
  const gap = input.gap ?? 6;
  const padding = input.padding ?? 12;
  const align = input.preferredAlign ?? 'left';
  const preferredSide = input.preferredSide ?? 'bottom';

  const vw = Math.max(240, input.viewportWidth);
  const vh = Math.max(240, input.viewportHeight);
  const { anchor } = input;

  const isAnchorOffscreen =
    anchor.bottom < -4 ||
    anchor.top > vh + 4 ||
    anchor.right < -4 ||
    anchor.left > vw + 4;

  const maxAllowedWidth = Math.max(200, vw - padding * 2);
  const width = Math.min(Math.max(180, input.preferredWidth), maxAllowedWidth);

  let rawLeft: number;
  if (align === 'right') {
    rawLeft = anchor.right - width;
  } else if (align === 'center') {
    rawLeft = anchor.left + anchor.width / 2 - width / 2;
  } else {
    rawLeft = anchor.left;
  }
  const left = Math.round(clamp(rawLeft, padding, vw - width - padding));

  const spaceBelow = Math.max(0, vh - anchor.bottom - gap - padding);
  const spaceAbove = Math.max(0, anchor.top - gap - padding);
  const desiredHeight = Math.max(40, input.measuredHeight);

  let placement: 'bottom' | 'top' = preferredSide;
  if (preferredSide === 'bottom') {
    if (spaceBelow < desiredHeight && spaceAbove > spaceBelow) {
      placement = 'top';
    }
  } else if (spaceAbove < desiredHeight && spaceBelow > spaceAbove) {
    placement = 'bottom';
  }

  const availableVertical = placement === 'bottom' ? spaceBelow : spaceAbove;
  const maxHeight = Math.max(120, Math.min(vh - padding * 2, Math.floor(availableVertical)));
  const clampedHeight = Math.min(desiredHeight, maxHeight);

  let rawTop: number;
  if (placement === 'bottom') {
    rawTop = anchor.bottom + gap;
  } else {
    rawTop = anchor.top - gap - clampedHeight;
  }

  const top = Math.round(clamp(rawTop, padding, vh - clampedHeight - padding));

  return {
    top,
    left,
    width: Math.round(width),
    maxHeight,
    placement,
    isAnchorOffscreen,
  };
}
