export const DEFAULT_VIEWBOX = "0 0 3000 2250";

export interface ViewBoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const CONTENT_PADDING = 32;

const unionRects = (...rects: ViewBoxRect[]): ViewBoxRect => {
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  const right = Math.max(...rects.map((rect) => rect.x + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height));

  return { x, y, width: right - x, height: bottom - y };
};

const formatViewBox = (rect: ViewBoxRect): string =>
  `${rect.x} ${rect.y} ${rect.width} ${rect.height}`;

const getClipPathRects = (svg: Element): ViewBoxRect[] => {
  const rects: ViewBoxRect[] = [];

  svg.querySelectorAll("clipPath rect").forEach((rect) => {
    const width = parseFloat(rect.getAttribute("width") || "0");
    const height = parseFloat(rect.getAttribute("height") || "0");
    if (width <= 0 || height <= 0) return;

    rects.push({
      x: parseFloat(rect.getAttribute("x") || "0"),
      y: parseFloat(rect.getAttribute("y") || "0"),
      width,
      height,
    });
  });

  return rects;
};

const removeClipPaths = (root: Element): void => {
  root.querySelectorAll("[clip-path]").forEach((el) => {
    el.removeAttribute("clip-path");
  });
};

const measureContentViewBox = (svg: Element): ViewBoxRect | null => {
  if (typeof document === "undefined") return null;

  const measureSvg = document.createElementNS(SVG_NS, "svg");
  measureSvg.setAttribute("viewBox", "0 0 10000 10000");
  measureSvg.setAttribute("width", "10000");
  measureSvg.setAttribute("height", "10000");
  measureSvg.style.cssText =
    "position:fixed;left:-10000px;top:-10000px;visibility:hidden;pointer-events:none;overflow:visible";

  const wrapper = document.createElementNS(SVG_NS, "g");
  Array.from(svg.childNodes).forEach((node) => {
    wrapper.appendChild(node.cloneNode(true));
  });
  removeClipPaths(wrapper);

  measureSvg.appendChild(wrapper);
  document.body.appendChild(measureSvg);

  try {
    const bbox = wrapper.getBBox();
    if (
      !Number.isFinite(bbox.width) ||
      !Number.isFinite(bbox.height) ||
      bbox.width <= 0 ||
      bbox.height <= 0
    ) {
      return null;
    }

    return {
      x: bbox.x - CONTENT_PADDING,
      y: bbox.y - CONTENT_PADDING,
      width: bbox.width + CONTENT_PADDING * 2,
      height: bbox.height + CONTENT_PADDING * 2,
    };
  } catch {
    return null;
  } finally {
    document.body.removeChild(measureSvg);
  }
};

export function parseViewBox(svgString: string): string {
  if (typeof DOMParser === "undefined") return DEFAULT_VIEWBOX;

  const doc = new DOMParser().parseFromString(svgString, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg.tagName.toLowerCase() !== "svg") return DEFAULT_VIEWBOX;

  const rects: ViewBoxRect[] = [];

  // svg-map-checker bakes the current zoom into viewBox on export, so measure
  // actual content bounds instead of trusting the declared viewBox alone.
  const measured = measureContentViewBox(svg);
  if (measured) rects.push(measured);

  rects.push(...getClipPathRects(svg));

  if (rects.length === 0) {
    const viewBox = svg.getAttribute("viewBox");
    if (viewBox) rects.push(viewBoxDimensions(viewBox));
  }

  if (rects.length === 0) return DEFAULT_VIEWBOX;

  return formatViewBox(unionRects(...rects));
}

export function viewBoxDimensions(viewBox: string): ViewBoxRect {
  const parts = viewBox.trim().split(/[\s,]+/).map(Number);
  if (parts.length === 4 && parts.every((n) => !Number.isNaN(n))) {
    return { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
  }
  return { x: 0, y: 0, width: 3000, height: 2250 };
}

const isSeatRect = (el: Element): boolean => {
  if (el.tagName.toLowerCase() !== "rect") return false;
  const cls = el.getAttribute("class") ?? "";
  const id = el.getAttribute("id") ?? "";
  return /-seat-/i.test(`${cls} ${id}`) || el.hasAttribute("data-sec");
};

const isSeatSectionGroup = (el: Element): boolean => {
  if (el.tagName.toLowerCase() !== "g") return false;
  const cls = el.getAttribute("class") ?? "";
  const id = el.getAttribute("id") ?? "";
  return id.startsWith("sec-") || /\bsec-/.test(cls);
};

const isSectionGroup = (el: Element): boolean => {
  if (isSeatSectionGroup(el)) return true;
  const id = el.getAttribute("id") ?? "";
  return id === "SECTIONS";
};

const isWheelchairIcon = (el: Element): boolean => {
  const cls = el.getAttribute("class") ?? "";
  return cls.includes("seat-wheelchair") || cls.includes("wheelchair-icon");
};

const removeSeatElements = (root: Element): void => {
  const toRemove: Element[] = [];

  root.querySelectorAll("rect").forEach((rect) => {
    if (isSeatRect(rect)) toRemove.push(rect);
  });

  root.querySelectorAll("g").forEach((g) => {
    if (isSeatSectionGroup(g) || isWheelchairIcon(g)) toRemove.push(g);
  });

  toRemove.forEach((el) => el.remove());
};

const stripFilters = (root: Element): void => {
  root.querySelectorAll("[filter]").forEach((el) => {
    el.removeAttribute("filter");
  });
};

const removeInteractiveElements = (root: Element): void => {
  removeSeatElements(root);

  root.querySelectorAll("g").forEach((g) => {
    if ((g.getAttribute("id") ?? "") === "SECTIONS") {
      g.remove();
    }
  });
};

export function extractBackgroundSvg(svgString: string): string | null {
  if (typeof DOMParser === "undefined") return null;

  const doc = new DOMParser().parseFromString(svgString, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg.tagName.toLowerCase() !== "svg") return null;

  const clone = svg.cloneNode(true) as Element;
  removeInteractiveElements(clone);
  removeClipPaths(clone);

  const serializer = new XMLSerializer();
  const content = Array.from(clone.childNodes)
    .map((node) => serializer.serializeToString(node))
    .join("");

  return content.trim() || null;
}

export function createBackgroundSvgElement(
  svgString: string,
  viewBox: string,
  pixelWidth: number,
  pixelHeight: number
): SVGSVGElement | null {
  if (typeof DOMParser === "undefined") return null;

  const doc = new DOMParser().parseFromString(svgString, "image/svg+xml");
  const sourceSvg = doc.documentElement;
  if (sourceSvg.tagName.toLowerCase() !== "svg") return null;

  const { x, y, width, height } = viewBoxDimensions(viewBox);
  if (width <= 0 || height <= 0) return null;

  const clone = sourceSvg.cloneNode(true) as SVGSVGElement;
  removeSeatElements(clone);
  removeClipPaths(clone);
  stripFilters(clone);

  clone.setAttribute("xmlns", SVG_NS);
  clone.setAttribute("viewBox", `${x} ${y} ${width} ${height}`);
  clone.setAttribute("width", String(pixelWidth));
  clone.setAttribute("height", String(pixelHeight));
  clone.removeAttribute("style");
  clone.removeAttribute("preserveAspectRatio");

  return document.importNode(clone, true) as SVGSVGElement;
}
