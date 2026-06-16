import {
  createBackgroundSvgElement,
  viewBoxDimensions,
} from "@/lib/svgMetadata";

const SVG_NS = "http://www.w3.org/2000/svg";
const MAX_EXPORT_WIDTH = 3000;

const waitForNextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

const addBackgroundFill = (
  exportSvg: SVGSVGElement,
  viewBox: string
): void => {
  const { x, y, width, height } = viewBoxDimensions(viewBox);
  const bgRect = document.createElementNS(SVG_NS, "rect");
  bgRect.setAttribute("x", String(x));
  bgRect.setAttribute("y", String(y));
  bgRect.setAttribute("width", String(width));
  bgRect.setAttribute("height", String(height));
  bgRect.setAttribute("fill", "#F5F6F7");
  exportSvg.insertBefore(bgRect, exportSvg.firstChild);
};

const rasterizeSvgElement = async (
  exportSvg: SVGSVGElement,
  pixelWidth: number,
  pixelHeight: number
): Promise<Blob | null> => {
  const mount = document.createElement("div");
  mount.style.cssText = [
    "position:fixed",
    "left:0",
    "top:0",
    "opacity:0.01",
    "pointer-events:none",
    "z-index:-1",
    "overflow:hidden",
    `width:${pixelWidth}px`,
    `height:${pixelHeight}px`,
  ].join(";");

  mount.appendChild(exportSvg);
  document.body.appendChild(mount);

  try {
    await waitForNextFrame();
    await waitForNextFrame();

    const markup = new XMLSerializer().serializeToString(exportSvg);

    const loadSvgImage = async (): Promise<HTMLImageElement> => {
      if (markup.length < 1_500_000) {
        const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
        try {
          return await new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error("SVG data URL load failed"));
            img.src = dataUrl;
          });
        } catch {
          /* fall through to blob URL */
        }
      }

      const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      try {
        return await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error("SVG blob URL load failed"));
          img.src = url;
        });
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    const image = await loadSvgImage();

    if (image.naturalWidth === 0 || image.naturalHeight === 0) {
      console.error("Rasterized SVG has zero dimensions");
      return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;

    const context = canvas.getContext("2d");
    if (!context) return null;

    context.fillStyle = "#F5F6F7";
    context.fillRect(0, 0, pixelWidth, pixelHeight);
    context.drawImage(image, 0, 0, pixelWidth, pixelHeight);

    return await new Promise((resolve) => {
      canvas.toBlob((pngBlob) => resolve(pngBlob), "image/png");
    });
  } finally {
    document.body.removeChild(mount);
  }
};

export async function rasterizeBackgroundToPng(
  sourceSvgString: string,
  viewBox: string
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const { width, height } = viewBoxDimensions(viewBox);
  if (width <= 0 || height <= 0) return null;

  const scale = Math.min(2, MAX_EXPORT_WIDTH / width);
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);

  const exportSvg = createBackgroundSvgElement(
    sourceSvgString,
    viewBox,
    pixelWidth,
    pixelHeight
  );

  if (!exportSvg) {
    console.error("Could not build background SVG element");
    return null;
  }

  addBackgroundFill(exportSvg, viewBox);

  return rasterizeSvgElement(exportSvg, pixelWidth, pixelHeight);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
