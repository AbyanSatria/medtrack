import {
  Dimensions,
  PixelRatio,
  StyleSheet,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from "react-native";

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

const BASE_WIDTH = 375;

function getClampedScale(factor: number): number {
  const { width } = Dimensions.get("window");
  const rawRatio = width / BASE_WIDTH;
  // Clamp agar proporsional di HP kecil (320dp), HP besar/DPI rapat (412-460dp), hingga tablet
  const clampedRatio = Math.min(Math.max(rawRatio, 0.92), 1.35);
  return 1 + (clampedRatio - 1) * factor;
}

/**
 * Responsive Font Size:
 * Menyesuaikan ukuran huruf terhadap lebar layar HP & mengangkat teks kecil (10-13pt)
 * agar tetap nyaman dibaca di HP dengan kerapatan DPI tinggi.
 */
export function rf(size: number, factor = 0.75): number {
  const readableBase =
    size <= 12 ? size + 1.5 : size <= 14 ? size + 1 : size + 0.5;
  const scaled = readableBase * getClampedScale(factor);
  return Math.round(PixelRatio.roundToNearestPixel(scaled));
}

/**
 * Responsive Spacing / Padding / Gap:
 */
export function rs(size: number, factor = 0.5): number {
  const scaled = size * getClampedScale(factor);
  return Math.round(PixelRatio.roundToNearestPixel(scaled));
}

const FONT_PROPS = new Set(["fontSize", "lineHeight"]);
const SPACING_PROPS = new Set([
  "padding",
  "paddingHorizontal",
  "paddingVertical",
  "paddingTop",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "gap",
  "rowGap",
  "columnGap",
  "minHeight",
]);

/**
 * Drop-in replacement untuk StyleSheet.create() yang otomatis membuat
 * ukuran huruf dan jarak elemen responsif terhadap ukuran layar tiap HP.
 */
export function createResponsiveStyles<T extends NamedStyles<T>>(
  styles: T | NamedStyles<T>
): T {
  const scaledStyles: Record<string, Record<string, unknown>> = {};

  for (const [key, styleObj] of Object.entries(styles)) {
    const nextObj: Record<string, unknown> = { ...(styleObj as object) };

    for (const [prop, val] of Object.entries(nextObj)) {
      if (typeof val !== "number") continue;

      if (FONT_PROPS.has(prop)) {
        nextObj[prop] = rf(val);
      } else if (SPACING_PROPS.has(prop) && val > 0) {
        nextObj[prop] = rs(val);
      }
    }

    scaledStyles[key] = nextObj;
  }

  return StyleSheet.create(scaledStyles as T);
}
