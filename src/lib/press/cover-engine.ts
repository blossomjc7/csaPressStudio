import { PDFDocument } from "pdf-lib";
import {
  type BookProject,
  type BindingType,
  getTrimSpec,
  calculateFullWrapDimensions
} from "./types";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCoverImageFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const scale = Math.max(w / img.width, h / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = (text || "").replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      out.push("");
      continue;
    }
    const words = para.trim().split(/\s+/);
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
      } else {
        if (line) out.push(line);
        line = w;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/**
 * Generates a high-resolution 1600x2560 eBook Front Cover JPEG data URL
 * (used both for standalone eBook upload AND embedded inside EPUB 3).
 */
export async function renderEbookCoverJpg(project: BookProject): Promise<string> {
  const W = 1600;
  const H = 2560;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  await paintFrontPanel(ctx, project, 0, 0, W, H);
  return canvas.toDataURL("image/jpeg", 0.94);
}

async function paintFrontPanel(
  ctx: CanvasRenderingContext2D,
  project: BookProject,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const { bgColor, accentColor, textColor, frontImageDataUrl, template, titleScale } = project.cover;

  // Base background
  ctx.fillStyle = bgColor || "#0A1128";
  ctx.fillRect(x, y, w, h);

  // Uploaded full-bleed cover image if provided
  if (frontImageDataUrl) {
    try {
      const img = await loadImage(frontImageDataUrl);
      drawCoverImageFit(ctx, img, x, y, w, h);
      // Soft gradient scrim top & bottom so typography remains crisp
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, "rgba(10, 17, 40, 0.72)");
      grad.addColorStop(0.35, "rgba(10, 17, 40, 0.2)");
      grad.addColorStop(0.7, "rgba(10, 17, 40, 0.2)");
      grad.addColorStop(1, "rgba(10, 17, 40, 0.78)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
    } catch {
      // fall back to color background
    }
  } else {
    // Subtle radial luxury glow
    const rad = ctx.createRadialGradient(x + w / 2, y + h * 0.35, w * 0.05, x + w / 2, y + h * 0.35, w * 0.85);
    rad.addColorStop(0, "rgba(212, 175, 55, 0.16)");
    rad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = rad;
    ctx.fillRect(x, y, w, h);

    // Classic editorial inner frame (only when using pure typographic template)
    if (template !== "velvet-poetry") {
      const inset = w * 0.075;
      ctx.strokeStyle = accentColor || "#D4AF37";
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = Math.max(2, w * 0.0028);
      ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
      ctx.globalAlpha = 1;
    }
  }

  const cx = x + w / 2;
  const maxTextW = w * 0.78;
  const scale = titleScale || 1;

  // Genre Eyebrow
  ctx.fillStyle = accentColor || "#D4AF37";
  ctx.font = `700 ${Math.round(w * 0.023)}px Montserrat, sans-serif`;
  ctx.textAlign = "center";
  const eyebrow =
    project.genre === "poetry"
      ? "A COLLECTION OF POETRY"
      : project.genre === "cookbook"
        ? "A CULINARY EDITION"
        : project.genre === "kids-storybook"
          ? "CHILDREN’S STORYBOOK EDITION"
          : project.genre === "coloring-activity"
            ? "COLORING & ACTIVITY EDITION"
            : project.frontMatter.publisherName.toUpperCase() || "CSA PRESS EDITION";
  ctx.fillText(eyebrow, cx, y + h * 0.14);

  // Title
  const titleFontSize = Math.round(w * 0.088 * scale);
  ctx.fillStyle = textColor || "#FAF9F6";
  ctx.font = `700 ${titleFontSize}px "Playfair Display", Georgia, serif`;
  const titleLines = wrapCanvasText(ctx, project.title, maxTextW);
  let ty = y + h * 0.25;
  for (const line of titleLines) {
    ctx.fillText(line, cx, ty);
    ty += titleFontSize * 1.18;
  }

  // Gold accent bar
  ctx.fillStyle = accentColor || "#D4AF37";
  ctx.fillRect(cx - w * 0.12, ty + h * 0.01, w * 0.24, Math.max(3, h * 0.0025));

  // Subtitle
  if (project.subtitle.trim()) {
    const subSize = Math.round(w * 0.036);
    ctx.fillStyle = textColor || "#FAF9F6";
    ctx.globalAlpha = 0.9;
    ctx.font = `italic 500 ${subSize}px "Playfair Display", Georgia, serif`;
    const subLines = wrapCanvasText(ctx, project.subtitle, maxTextW * 0.92);
    let sy = ty + h * 0.055;
    for (const line of subLines) {
      ctx.fillText(line, cx, sy);
      sy += subSize * 1.35;
    }
    ctx.globalAlpha = 1;
  }

  // Author Credit at bottom (clean, zero dedication clutter!)
  const authorSize = Math.round(w * 0.044);
  ctx.fillStyle = accentColor || "#D4AF37";
  ctx.font = `600 ${authorSize}px Montserrat, sans-serif`;
  ctx.fillText((project.author || "Author").toUpperCase(), cx, y + h * 0.89);
}

/**
 * Compiles a 300 DPI Full-Wrap Print Cover PDF (Paperback or Hardcover Casewrap)
 * with exact dynamic spine width, back blurb, optional barcode safe box, and bleed.
 */
export async function compileFullWrapCoverPdf(
  project: BookProject,
  pageCount: number,
  bindingOverride?: BindingType
): Promise<{ bytes: Uint8Array; dims: ReturnType<typeof calculateFullWrapDimensions>; previewDataUrl: string }> {
  const binding = bindingOverride || project.binding;
  const trim = getTrimSpec(project.trimSize);
  const dims = calculateFullWrapDimensions(trim, pageCount, project.paperStock, binding);

  const DPI = 300;
  const canvasW = Math.round(dims.totalWidthIn * DPI);
  const canvasH = Math.round(dims.totalHeightIn * DPI);

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d")!;

  const { bgColor, accentColor, textColor, backBlurb, authorBioShort, showBarcodeBox } = project.cover;
  const bleedPx = dims.bleedIn * DPI;
  const backWpx = dims.backW * DPI;
  const spineWpx = dims.spineIn * DPI;
  const frontWpx = dims.frontW * DPI;
  const contentHpx = canvasH - bleedPx * 2;

  const backX = bleedPx;
  const spineX = bleedPx + backWpx;
  const frontX = spineX + spineWpx;

  // Full background fill across bleed
  ctx.fillStyle = bgColor || "#0A1128";
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Paint Front Cover Panel (extending cleanly into outer bleed!)
  await paintFrontPanel(ctx, project, frontX, bleedPx, frontWpx, contentHpx);

  // Paint Spine Text (only when spine width >= 0.25" & >= 79 pages per global print specs)
  if (dims.spineTextAllowed) {
    ctx.save();
    ctx.translate(spineX + spineWpx / 2, canvasH / 2);
    ctx.rotate(Math.PI / 2); // Standard US/UK top-to-bottom spine orientation
    const spineFontSize = Math.min(Math.round(spineWpx * 0.48), 54);
    ctx.fillStyle = accentColor || "#D4AF37";
    ctx.font = `700 ${spineFontSize}px "Playfair Display", Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${project.title}   •   ${project.author}`, 0, 0);
    ctx.restore();
  }

  // Paint Back Cover Blurb & Author Bio
  const backPad = backWpx * 0.12;
  const backTextW = backWpx - backPad * 2;
  const backCenterX = backX + backWpx / 2;

  ctx.fillStyle = accentColor || "#D4AF37";
  ctx.font = `700 ${Math.round(backWpx * 0.036)}px "Playfair Display", Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText(project.title, backCenterX, bleedPx + contentHpx * 0.14);

  ctx.fillStyle = accentColor || "#D4AF37";
  ctx.fillRect(backCenterX - backWpx * 0.1, bleedPx + contentHpx * 0.165, backWpx * 0.2, 4);

  const blurbFontSize = Math.round(backWpx * 0.027);
  ctx.fillStyle = textColor || "#FAF9F6";
  ctx.font = `400 ${blurbFontSize}px Inter, sans-serif`;
  ctx.textAlign = "left";
  const blurbLines = wrapCanvasText(ctx, backBlurb, backTextW);
  let by = bleedPx + contentHpx * 0.23;
  for (const bl of blurbLines) {
    if (by > bleedPx + contentHpx * 0.68) break;
    if (bl) ctx.fillText(bl, backX + backPad, by);
    by += blurbFontSize * 1.5;
  }

  // Short author note on back cover
  if (authorBioShort.trim()) {
    const bioSize = Math.round(backWpx * 0.022);
    ctx.fillStyle = accentColor || "#D4AF37";
    ctx.font = `italic 500 ${bioSize}px "Playfair Display", Georgia, serif`;
    const bioLines = wrapCanvasText(ctx, authorBioShort, backTextW * 0.65);
    let bioY = bleedPx + contentHpx * 0.78;
    for (const line of bioLines) {
      ctx.fillText(line, backX + backPad, bioY);
      bioY += bioSize * 1.4;
    }
  }

  // Optional Lower-Right Back Barcode Safe Box (standard 2.0" x 1.2")
  if (showBarcodeBox) {
    const bcW = 2.0 * DPI;
    const bcH = 1.2 * DPI;
    const bcX = backX + backWpx - bcW - 0.5 * DPI;
    const bcY = bleedPx + contentHpx - bcH - 0.5 * DPI;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(bcX, bcY, bcW, bcH);
    ctx.fillStyle = "#64748B";
    ctx.font = `600 ${Math.round(0.08 * DPI)}px Montserrat, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("ISBN BARCODE ZONE", bcX + bcW / 2, bcY + bcH / 2 + 8);
  }

  const jpgDataUrl = canvas.toDataURL("image/jpeg", 0.94);

  // Embed 300 DPI cover into exact-inch print PDF via pdf-lib
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${project.title} — Full-Wrap ${binding === "hardcover" ? "Hardcover" : "Paperback"} Cover`);
  pdfDoc.setAuthor(project.author);
  pdfDoc.setCreator("CSA Press Studio");

  const page = pdfDoc.addPage([dims.totalWidthIn * 72, dims.totalHeightIn * 72]);
  const bin = Uint8Array.from(atob(jpgDataUrl.split(",")[1]), (c) => c.charCodeAt(0));
  const embedded = await pdfDoc.embedJpg(bin);
  page.drawImage(embedded, {
    x: 0,
    y: 0,
    width: dims.totalWidthIn * 72,
    height: dims.totalHeightIn * 72
  });

  const bytes = await pdfDoc.save();
  return { bytes, dims, previewDataUrl: jpgDataUrl };
}
