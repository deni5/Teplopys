import "server-only";
import QRCode from "qrcode";

/** PNG (1200 px, для друку) і SVG як data-URL для показу й завантаження. */
export async function qrImages(url: string) {
  const [png, svg] = await Promise.all([
    QRCode.toDataURL(url, { width: 1200, margin: 2, errorCorrectionLevel: "M" }),
    QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M" }),
  ]);
  return { png, svgHref: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
}
