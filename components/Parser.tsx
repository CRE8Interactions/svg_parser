"use client";
import { Data, MapDisplay, RowData, SeatData, SectionData } from "@/app/page";
import {
  DEFAULT_VIEWBOX,
  extractBackgroundSvg,
  parseViewBox,
} from "@/lib/svgMetadata";
import {
  downloadBlob,
  rasterizeBackgroundToPng,
} from "@/lib/rasterizeBackground";
import { Dispatch, SetStateAction, useState } from "react";
import { v4 as uuidv4 } from "uuid";

interface ParsedData {
  sections: { [key: string]: SectionData };
  rows: { [key: string]: RowData };
  seats: { [key: string]: SeatData };
}

interface SvgqcProject {
  version?: number;
  svg: string;
  capacities?: Record<string, number>;
}

export default function Parser({
  setUploaded,
  setResult,
  setFileName,
  setBackground,
  setMapDisplay,
}: {
  setUploaded: Dispatch<SetStateAction<boolean>>;
  setResult: Dispatch<SetStateAction<Data>>;
  setFileName: Dispatch<SetStateAction<string>>;
  setBackground: Dispatch<SetStateAction<any>>;
  setMapDisplay: Dispatch<SetStateAction<MapDisplay>>;
}) {
  const [backgroundFileName, setBackgroundFileName] = useState('');
  const [svgBackgroundDetected, setSvgBackgroundDetected] = useState(false);
  const [backgroundPngBlob, setBackgroundPngBlob] = useState<Blob | null>(null);
  const [isGeneratingBackgroundPng, setIsGeneratingBackgroundPng] = useState(false);
  const [backgroundPngError, setBackgroundPngError] = useState<string | null>(null);
  const [downloadBaseName, setDownloadBaseName] = useState('map');
  const [pendingBackgroundExport, setPendingBackgroundExport] = useState<{
    viewBox: string;
    sourceSvgString: string;
  } | null>(null);

  const generateBackgroundPng = (sourceSvgString: string, viewBox: string) => {
    setIsGeneratingBackgroundPng(true);
    setBackgroundPngBlob(null);
    setBackgroundPngError(null);

    rasterizeBackgroundToPng(sourceSvgString, viewBox)
      .then((pngBlob) => {
        if (pngBlob) {
          setBackgroundPngBlob(pngBlob);
          setBackgroundPngError(null);
        } else {
          setBackgroundPngError(
            "Could not generate background PNG. Try again or upload a PNG manually."
          );
        }
      })
      .catch(() => {
        setBackgroundPngError(
          "Could not generate background PNG. Try again or upload a PNG manually."
        );
      })
      .finally(() => setIsGeneratingBackgroundPng(false));
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const name = file.name.toLowerCase();

      let svgString: string;
      let capacities: Record<string, number> | undefined;

      if (name.endsWith(".svgqc") || name.endsWith(".json")) {
        try {
          const project = JSON.parse(text) as SvgqcProject;
          if (typeof project.svg !== "string") {
            alert("Invalid project file: missing svg field");
            return;
          }
          svgString = project.svg;
          capacities = project.capacities;
        } catch {
          alert("Invalid project file: could not parse JSON");
          return;
        }
      } else {
        svgString = text;
      }

      const parsedData = parseSVG(svgString);
      const finalData = capacities
        ? applyCapacities(parsedData, capacities)
        : parsedData;

      const parseWarning = getParseWarning(svgString, finalData);
      if (parseWarning) {
        alert(parseWarning);
        return;
      }

      const viewBox = parseViewBox(svgString);
      const svgBackground = extractBackgroundSvg(svgString);
      const baseName = file.name.replace(/\.(svg|svgqc|json)$/i, "");

      console.log("parsedData: ", finalData);
      setResult(finalData);
      setFileName(baseName);
      setDownloadBaseName(baseName);
      setMapDisplay({ viewBox, svgBackground });
      setSvgBackgroundDetected(Boolean(svgBackground));
      setBackgroundPngBlob(null);
      setBackgroundPngError(null);
      setUploaded(true);

      if (svgBackground) {
        setPendingBackgroundExport({ viewBox, sourceSvgString: svgString });
        generateBackgroundPng(svgString, viewBox);
      } else {
        setPendingBackgroundExport(null);
        setIsGeneratingBackgroundPng(false);
      }
    };
    reader.readAsText(file);
  };

  interface UUIDArrays {
    [key: string]: string[];
  }

  const handleBackgroundUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/png'];
    if (!validTypes.includes(file.type)) {
      alert('Please upload a valid image file PNG!!!');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const imageDataUrl = e.target?.result as string;
      setBackground(imageDataUrl);
      setBackgroundFileName(file.name);
      console.log("Background image uploaded:", file.name);
    };
    reader.readAsDataURL(file); // Use readAsDataURL for images
  };

  const clearBackground = () => {
    setBackground(null);
    setBackgroundFileName("");
    // Reset the file input
    const fileInput = document.getElementById('backgroundFile') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  };

  const handleDownloadBackgroundPng = () => {
    if (!backgroundPngBlob) return;
    downloadBlob(backgroundPngBlob, `${downloadBaseName}-background.png`);
  };

  return (
    <div className='max-w-5xl flex flex-col justify-center items-center gap-6'>
      {/* SVG File Upload */}
      <div className="flex flex-col items-center gap-2">
        <label htmlFor="svgFile" className="text-sm font-medium">
          Upload SVG or SVGQC File:
        </label>
        <input
          type='file'
          name='svgFile'
          id='svgFile'
          accept='.svg,.svgqc,.json'
          onChange={handleFileUpload}
          className='file-input w-full max-w-xs'
        />
      </div>

      {/* Background Image Upload */}
      <div className="flex flex-col items-center gap-2">
        <label htmlFor="backgroundFile" className="text-sm font-medium">
          Upload Background Image (optional .png override):
        </label>
        <input
          type='file'
          name='backgroundFile'
          id='backgroundFile'
          accept='image/*'
          onChange={handleBackgroundUpload}
          className='file-input w-full max-w-xs'
        />
        {svgBackgroundDetected && !backgroundFileName && (
          <span className="text-sm text-green-600">
            Vector background extracted from SVG
          </span>
        )}
        {svgBackgroundDetected && (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadBackgroundPng}
              disabled={isGeneratingBackgroundPng || !backgroundPngBlob}
              className="btn btn-sm btn-outline btn-primary"
            >
              {isGeneratingBackgroundPng
                ? "Generating background PNG..."
                : "Download Background PNG"}
            </button>
            {backgroundPngError && pendingBackgroundExport && (
              <button
                type="button"
                onClick={() =>
                  generateBackgroundPng(
                    pendingBackgroundExport.sourceSvgString,
                    pendingBackgroundExport.viewBox
                  )
                }
                disabled={isGeneratingBackgroundPng}
                className="btn btn-sm btn-ghost text-amber-400"
              >
                Retry PNG generation
              </button>
            )}
          </div>
        )}
        {backgroundPngError && (
          <span className="text-sm text-amber-400 text-center max-w-sm">
            {backgroundPngError}
          </span>
        )}
        {backgroundFileName && (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-green-600">✓ {backgroundFileName}</span>
            <button
              onClick={clearBackground}
              className="text-red-500 hover:text-red-700 text-xs"
            >
              Remove
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const applyCapacities = (
  data: ParsedData,
  capacities: Record<string, number>
): ParsedData => {
  const sections = { ...data.sections };

  Object.entries(sections).forEach(([sectionId, section]) => {
    if (section.zoomable) return;

    const count = lookupCapacity(section.sectionNumber, capacities);
    if (!count || count <= 0) return;

    sections[sectionId] = {
      ...section,
      spots: Array.from({ length: count }, () => uuidv4()),
    };
  });

  return { ...data, sections };
};

const lookupCapacity = (
  sectionNumber: string,
  capacities: Record<string, number>
): number => {
  if (capacities[sectionNumber]) return capacities[sectionNumber];

  const match = Object.entries(capacities).find(
    ([key]) =>
      key === sectionNumber ||
      key.startsWith(`${sectionNumber} `) ||
      key.startsWith(`${sectionNumber}_`)
  );

  return match?.[1] ?? 0;
};

const getParseWarning = (svgString: string, data: ParsedData): string | null => {
  if (Object.keys(data.seats).length > 0) return null;

  const parser = new DOMParser();
  const svgDoc = parser.parseFromString(svgString, "image/svg+xml");
  const rectCount = svgDoc.querySelectorAll("rect").length;

  const hasStructuredSeats = Array.from(svgDoc.querySelectorAll("rect")).some(
    (rect) => {
      const marker = `${rect.getAttribute("class") ?? ""} ${rect.getAttribute("id") ?? ""}`;
      return /sec-[^-\s]+-row-[^-\s]+-seat-/i.test(marker);
    }
  );

  if (rectCount > 0 && !hasStructuredSeats) {
    return (
      "This SVG looks like a flattened export: it has seat shapes but no " +
      "sec-X-row-Y-seat-Z labels or section groups. Export a .svgqc file from " +
      "svg-map-checker instead, or use a structured SVG with named sections, rows, and seats."
    );
  }

  return null;
};

const parseSVG = (svgString: string): ParsedData => {
  const parser = new DOMParser();
  const svgDoc = parser.parseFromString(svgString, "image/svg+xml");

  const sections = getSections(svgDoc);
  const { sectionData, rowData, seatData } = parseSections(sections);

  return {
    sections: sectionData,
    rows: rowData,
    seats: seatData,
  };
};

/** BlockTickets exports use class; svg-map-checker / Figma exports use id (e.g. sec-228_YZ). */
const getGroupKey = (el: Element): string => {
  const className = el.getAttribute("class")?.split(" ")[0];
  if (className?.startsWith("sec-")) return className;
  const id = el.getAttribute("id") ?? "";
  if (id.startsWith("sec-")) return id.replace(/_(YZ|NZ)$/, "");
  return "";
};

const getSectionNumber = (el: Element): string => {
  const id = el.getAttribute("id") ?? "";
  if (/^sec-[^-]+(?:_[^-]+)*$/.test(id) && !id.includes("-row-")) {
    return id.slice(4);
  }

  const className = el.getAttribute("class")?.split(" ")[0] ?? "";
  if (className.startsWith("sec-") && !className.includes("-row-")) {
    return className.slice(4);
  }

  return getGroupKey(el).slice(4);
};

const isIdentifierGroup = (el: Element): boolean =>
  (el.getAttribute("class") ?? "").split(" ").includes("identifier");

const isZoomableGroup = (el: Element): boolean => {
  const className = el.getAttribute("class") ?? "";
  if (className.split(" ").includes("YZ")) return true;
  return (el.getAttribute("id") ?? "").endsWith("_YZ");
};

const isGaSection = (el: Element): boolean => {
  if (isIdentifierGroup(el)) return false;
  const className = el.getAttribute("class") ?? "";
  if (className.split(" ").includes("NZ")) return true;
  return /_NZ$/.test(el.getAttribute("id") ?? "");
};

const isSeatmapSectionGroup = (el: Element): boolean => {
  if (isIdentifierGroup(el)) return false;

  const id = el.getAttribute("id") ?? "";
  const className = el.getAttribute("class") ?? "";

  if (id.includes("-row-") || className.includes("-row-")) return false;

  if (isZoomableGroup(el)) {
    return getSectionNumber(el).length > 0;
  }

  return isGaSection(el);
};

const getSections = (svgDoc: Document): Element[] => {
  return Array.from(
    svgDoc.querySelectorAll('g[class*="sec-"], g[id^="sec-"]')
  ).filter(isSeatmapSectionGroup);
};

const parseSections = (sections: Element[]) => {
  const sectionData: { [key: string]: SectionData } = {};
  const rowData: { [key: string]: RowData } = {};
  const seatData: { [key: string]: SeatData } = {};

  sections.forEach((section, sectionIndex) => {
    const sectionId = uuidv4();
    const sectionInfo = extractSectionInfo(section, sectionId);
    const { newRowData, newSeatData, sectionRows } = processSectionContent(
      section,
      sectionInfo
    );

    Object.assign(rowData, newRowData);
    Object.assign(seatData, newSeatData);

    sectionData[sectionId] = generateSectionMetadata(sectionInfo, sectionRows);
  });

  return { sectionData, rowData, seatData };
};

const extractSectionInfo = (section: Element, sectionId: string) => {
  const sectionNumber = getSectionNumber(section);
  const isZoomable = isZoomableGroup(section);

  const identifierGroup = section.querySelector(
    'g[class*="identifier"], g[id^="identifier"]'
  );
  const [sectionPath, identifierPath] = Array.from(
    identifierGroup?.querySelectorAll("path") ||
      section.querySelectorAll(":scope > path, :scope path[id]")
  );

  const overviewPath =
    section.ownerDocument?.querySelector(
      `#SECTIONS path[id="${sectionNumber}"]`
    ) ??
    section.ownerDocument?.querySelector(
      `#SECTIONS path[id="${sectionNumber.replace(/_NZ$/, "")}"]`
    );

  const directPath =
    section.querySelector(":scope > path") ??
    section.querySelector("path[id]");

  const sectionName = sectionNumber;
  return {
    id: sectionId,
    sectionNumber,
    sectionName,
    isZoomable,
    fill:
      sectionPath?.getAttribute("fill") ??
      directPath?.getAttribute("fill") ??
      overviewPath?.getAttribute("fill"),
    stroke:
      sectionPath?.getAttribute("stroke") ??
      directPath?.getAttribute("stroke") ??
      overviewPath?.getAttribute("stroke"),
    strokeWidth:
      sectionPath?.getAttribute("stroke-width") ??
      directPath?.getAttribute("stroke-width") ??
      overviewPath?.getAttribute("stroke-width"),
    path:
      sectionPath?.getAttribute("d") ??
      directPath?.getAttribute("d") ??
      overviewPath?.getAttribute("d") ??
      null,
    identifier: {
      path:
        identifierPath?.getAttribute("d") ??
        sectionPath?.getAttribute("d") ??
        directPath?.getAttribute("d"),
      fill: identifierPath?.getAttribute("fill"),
      opacity: identifierPath?.getAttribute("fill-opacity"),
    },
    hasRows:
      section.querySelectorAll(
        `g[class^="sec-${sectionNumber}-row-"], g[id^="sec-${sectionNumber}-row-"]`
      ).length > 0,
  };
};

const generateSectionMetadata = (
  sectionInfo: any,
  rows: string[]
): SectionData => {
  return {
    sectionId: sectionInfo.id,
    sectionNumber: sectionInfo.sectionNumber,
    sectionName: sectionInfo.sectionName,
    path: sectionInfo.path,
    rows: rows,
    zoomable: sectionInfo.isZoomable,
    fill: sectionInfo.fill,
    stroke: sectionInfo.stroke,
    strokeWidth: sectionInfo.strokeWidth,
    identifier: {
      path: sectionInfo.identifier.path,
      fill: sectionInfo.identifier.fill,
      opacity: sectionInfo.identifier.opacity,
    },
    screenshot: null,
  };
};

const parseRows = (rows: NodeListOf<Element>, sectionInfo: any) => {
  const rowData: { [key: string]: RowData } = {};
  const seatData: { [key: string]: SeatData } = {};

  rows.forEach((row: Element) => {
    const rowId = uuidv4();
    const rowKey = getGroupKey(row);
    const rowNumber = rowKey.split("-").pop() ?? "";

    // Get all seats for this row
    const seats = row.querySelectorAll(
      `rect[class^="${rowKey}"], rect[id^="${rowKey}-seat"]`
    );

    // Find the path element for this row
    const pathElement = row.querySelector(
      `path[class="${rowKey}-path"], path[id="${rowKey}-path"]`
    );
    const pathD = pathElement ? pathElement.getAttribute("d") : undefined;

    const seatIds: string[] = [];

    seats.forEach((seat: Element) => {
      const seatKey =
        seat.getAttribute("class")?.split(" ")[0] ||
        seat.getAttribute("id") ||
        "";
      const isAccessible = seatKey.includes("DA");
      const seatNumber = seatKey.split("-").pop()?.split(" ")[0] ?? "";
      const seatId = uuidv4();
      const metrics = extractSeatMetrics(seat);

      seatData[seatId] = {
        seatId: seatId,
        sectionId: sectionInfo.id,
        rowId: rowId,
        sectionNumber: sectionInfo.sectionNumber,
        rowNumber: rowNumber,
        seatNumber: seatNumber,
        selected: false,
        accessible: isAccessible,
        ...metrics,
      };

      seatIds.push(seatId);
    });

    rowData[rowId] = {
      rowId: rowId,
      sectionId: sectionInfo.id,
      sectionNumber: sectionInfo.sectionNumber,
      rowNumber: rowNumber,
      seats: seatIds,
      path: pathD || undefined,
      screenshot: null,
    };
  });

  return { rowData, seatData };
};

const createVirtualRow = (
  seats: NodeListOf<Element>,
  uniqueRowNumber: number,
  sectionInfo: any
) => {
  const seatData: { [key: string]: SeatData } = {};
  const rowId = uuidv4();

  const seatIds = Array.from(seats).map((seat, index) => {
    const seatId = uuidv4();
    const metrics = extractSeatMetrics(seat);

    seatData[seatId] = {
      sectionId: sectionInfo.id,
      rowId: rowId,
      seatId: seatId,
      sectionNumber: sectionInfo.sectionNumber,
      rowNumber: uniqueRowNumber.toString(),
      seatNumber: (index + 1).toString(),
      selected: false,
      accessible: false,
      ...metrics,
    };

    return seatId;
  });

  const virtualRowData: RowData = {
    rowId: rowId,
    sectionId: sectionInfo.id,
    sectionNumber: sectionInfo.sectionNumber,
    rowNumber: uniqueRowNumber.toString(),
    seats: seatIds,
    path: undefined,
    screenshot: null,
  };

  return { virtualRowData, seatData };
};

// Rest of the utility functions remain the same
const extractSeatMetrics = (seat: Element) => {
  const x = parseFloat(seat.getAttribute("x") || "0");
  const y = parseFloat(seat.getAttribute("y") || "0");
  const w = parseFloat(seat.getAttribute("width") || "0");
  const h = parseFloat(seat.getAttribute("height") || "0");

  const corners = [
    { x, y },
    { x: x + w, y },
    { x, y: y + h },
    { x: x + w, y: y + h },
  ];

  const transformPoint = getAccumulatedTransform(seat);
  const transformed = corners.map(transformPoint);
  const xs = transformed.map((point) => point.x);
  const ys = transformed.map((point) => point.y);

  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);

  return {
    cx: minX,
    cy: minY,
    w: maxX - minX || w,
    h: maxY - minY || h,
  };
};

type Point = { x: number; y: number };
type TransformFn = (point: Point) => Point;

const getAccumulatedTransform = (el: Element): TransformFn => {
  const transforms: TransformFn[] = [];
  let current: Element | null = el;

  while (current && current.nodeName.toLowerCase() !== "svg") {
    const transformAttr = current.getAttribute("transform");
    if (transformAttr) {
      transforms.unshift(parseTransformAttribute(transformAttr));
    }
    current = current.parentElement;
  }

  return (point) =>
    transforms.reduce((currentPoint, transform) => transform(currentPoint), point);
};

const parseTransformAttribute = (transform: string): TransformFn => {
  const operations = transform.match(/[a-zA-Z]+\([^)]*\)/g) ?? [];

  return (point) =>
    operations.reduce((currentPoint, operation) => {
      const [name, rawValues] = operation.split("(");
      const values = rawValues
        .replace(")", "")
        .split(/[\s,]+/)
        .filter(Boolean)
        .map(Number);

      switch (name) {
        case "translate": {
          const [tx = 0, ty = 0] = values;
          return { x: currentPoint.x + tx, y: currentPoint.y + ty };
        }
        case "rotate": {
          const [angle, cx = 0, cy = 0] = values;
          const radians = (angle * Math.PI) / 180;
          const cos = Math.cos(radians);
          const sin = Math.sin(radians);
          const dx = currentPoint.x - cx;
          const dy = currentPoint.y - cy;
          return {
            x: cx + dx * cos - dy * sin,
            y: cy + dx * sin + dy * cos,
          };
        }
        case "scale": {
          const [sx, sy = sx] = values;
          return { x: currentPoint.x * sx, y: currentPoint.y * sy };
        }
        case "matrix": {
          const [a, b, c, d, e, f] = values;
          return {
            x: a * currentPoint.x + c * currentPoint.y + e,
            y: b * currentPoint.x + d * currentPoint.y + f,
          };
        }
        default:
          return currentPoint;
      }
    }, point);
};

const processRowAreas = (data: ParsedData): ParsedData => {
  const updatedData = { ...data };

  Object.values(updatedData.rows).forEach((row) => {
    const seatMetrics = row.seats.map((seatId) => ({
      ...updatedData.seats[seatId],
      maxX: updatedData.seats[seatId].cx + updatedData.seats[seatId].w,
      maxY: updatedData.seats[seatId].cy + updatedData.seats[seatId].h,
    }));

    const bounds = calculateRowBounds(seatMetrics);
    console.log("---GenRowPath---");
    row.path = generateRowPath(bounds);
  });

  return updatedData;
};

const calculateRowBounds = (seatMetrics: any[]) => {
  const maxWidth = Math.max(...seatMetrics.map((seat) => seat.w));
  const maxHeight = Math.max(...seatMetrics.map((seat) => seat.h));

  return {
    minX: Math.min(...seatMetrics.map((seat) => seat.cx)) - maxWidth / 2,
    minY: Math.min(...seatMetrics.map((seat) => seat.cy)) - maxHeight / 2,
    maxX: Math.max(...seatMetrics.map((seat) => seat.maxX)) + maxWidth / 2,
    maxY: Math.max(...seatMetrics.map((seat) => seat.maxY)) + maxHeight / 2,
  };
};

const generateRowPath = (bounds: any) => {
  return `M ${bounds.minX} ${bounds.minY} L ${bounds.maxX} ${bounds.minY} L ${bounds.maxX} ${bounds.maxY} L ${bounds.minX} ${bounds.maxY} Z`;
};

const processSectionContent = (section: Element, sectionInfo: any) => {
  if (!sectionInfo.isZoomable) {
    return { newRowData: {}, newSeatData: {}, sectionRows: [] };
  }

  const rows = section.querySelectorAll(
    `g[class^="sec-${sectionInfo.sectionNumber}-row-"], g[id^="sec-${sectionInfo.sectionNumber}-row-"]`
  );

  const { rowData, seatData } = parseRows(rows, sectionInfo);
  return {
    newRowData: rowData,
    newSeatData: seatData,
    sectionRows: Object.keys(rowData),
  };
};
