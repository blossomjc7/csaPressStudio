import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont, type PDFPage } from "pdf-lib";
import {
  type BookProject,
  type BookSection,
  type BindingType,
  getTrimSpec,
  calculateGutterInches
} from "./types";

const PT = 72; // 72 PDF points = 1 inch

/**
 * Safely maps rich typographic Unicode characters into clean WinAnsi characters
 * supported natively by PDF Standard Fonts so compilation NEVER crashes on smart punctuation.
 */
function safePdfText(input: string): string {
  return (input || "")
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2014/g, " — ")
    .replace(/\u2013/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "*")
    .replace(/\u2726|\u2727|\u2736|\u273B|\u2766/g, "*")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, " ");
}

function wrapTextLine(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = safePdfText(text);
  if (!clean.trim()) return [""];
  const leadingSpaces = clean.match(/^(\s+)/)?.[1] || "";
  const words = clean.trim().split(/\s+/);
  const lines: string[] = [];
  let current = leadingSpaces;

  for (const word of words) {
    const candidate = current.trim() ? `${current} ${word}` : `${leadingSpaces}${word}`;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current.trim()) lines.push(current);
      // If a single word exceeds maxWidth, slice cleanly
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        let chunk = "";
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, size) <= maxWidth) chunk += ch;
          else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current.trim()) lines.push(current);
  return lines.length ? lines : [""];
}

export interface CompiledPdfResult {
  bytes: Uint8Array;
  totalPages: number;
  gutterIn: number;
  widthIn: number;
  heightIn: number;
  tocEntries: { title: string; page: number }[];
}

export async function compileInteriorPdf(
  project: BookProject,
  options: { bindingOverride?: BindingType; sampleOnly?: boolean } = {}
): Promise<CompiledPdfResult> {
  const binding = options.bindingOverride || project.binding;
  const sampleOnly = Boolean(options.sampleOnly);
  const trim = getTrimSpec(project.trimSize);

  const bleedIn = project.includeBleed ? 0.125 : 0;
  const pageWidthPt = (trim.widthIn + bleedIn) * PT;
  const pageHeightPt = (trim.heightIn + bleedIn * 2) * PT;

  const sectionsToRender: BookSection[] = sampleOnly
    ? project.sections.slice(0, 2)
    : project.sections;

  // Estimate page count first to determine exact KDP / POD dynamic gutter
  const totalWords = sectionsToRender.reduce(
    (acc, s) => acc + (s.body || "").split(/\s+/).length + (s.ingredients || "").split(/\s+/).length + (s.steps || "").split(/\s+/).length,
    0
  );
  const estPages = Math.max(24, Math.ceil(totalWords / (project.genre === "poetry" ? 90 : 240)) + 8);
  const gutterIn = calculateGutterInches(estPages, binding);
  const outerIn = (binding === "hardcover" ? 0.65 : 0.55) + bleedIn;
  const topIn = (binding === "hardcover" ? 0.78 : 0.72) + bleedIn;
  const bottomIn = (binding === "hardcover" ? 0.78 : 0.72) + bleedIn;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(safePdfText(project.title));
  pdfDoc.setAuthor(safePdfText(project.author));
  pdfDoc.setCreator("CSA Press Studio (press.csaonlineshop.com)");

  const useSans = project.fontStyle === "sans-modern";
  const fontRegular = await pdfDoc.embedFont(useSans ? StandardFonts.Helvetica : StandardFonts.TimesRoman);
  const fontBold = await pdfDoc.embedFont(useSans ? StandardFonts.HelveticaBold : StandardFonts.TimesRomanBold);
  const fontItalic = await pdfDoc.embedFont(useSans ? StandardFonts.HelveticaOblique : StandardFonts.TimesRomanItalic);
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontSansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.08, 0.1, 0.14);
  const muted = rgb(0.36, 0.4, 0.48);
  const gold = rgb(0.71, 0.56, 0.11);
  const lightRule = rgb(0.84, 0.8, 0.7);
  const cardBg = rgb(0.97, 0.96, 0.94);

  const pages: { page: PDFPage; isFrontMatter: boolean; suppressHeader: boolean; sectionTitle?: string }[] = [];

  const getMargins = (pageIndex1Based: number) => {
    const isOdd = pageIndex1Based % 2 === 1; // Right-hand recto page
    const left = (isOdd ? gutterIn : outerIn) * PT;
    const right = (isOdd ? outerIn : gutterIn) * PT;
    const top = topIn * PT;
    const bottom = bottomIn * PT;
    return {
      left,
      right,
      top,
      bottom,
      contentWidth: pageWidthPt - left - right,
      contentTop: pageHeightPt - top,
      contentBottom: bottom
    };
  };

  const addPage = (isFrontMatter = false, suppressHeader = false, sectionTitle?: string) => {
    const page = pdfDoc.addPage([pageWidthPt, pageHeightPt]);
    pages.push({ page, isFrontMatter, suppressHeader, sectionTitle });
    return { page, pageNum: pages.length, m: getMargins(pages.length) };
  };

  const drawCentered = (page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = ink, m?: ReturnType<typeof getMargins>) => {
    const clean = safePdfText(text);
    const w = font.widthOfTextAtSize(clean, size);
    const centerX = m ? m.left + m.contentWidth / 2 : pageWidthPt / 2;
    page.drawText(clean, { x: centerX - w / 2, y, size, font, color });
  };

  // --- FRONT MATTER ---
  if (project.frontMatter.includeHalfTitle) {
    const { page, m } = addPage(true, true);
    drawCentered(page, project.title, pageHeightPt * 0.62, fontBold, 20, ink, m);
  }

  if (project.frontMatter.includeTitlePage) {
    const { page, m } = addPage(true, true);
    const titleLines = wrapTextLine(project.title, fontBold, 26, m.contentWidth);
    let ty = pageHeightPt * 0.66;
    for (const line of titleLines) {
      drawCentered(page, line, ty, fontBold, 26, ink, m);
      ty -= 32;
    }
    if (project.subtitle.trim()) {
      ty -= 6;
      const subLines = wrapTextLine(project.subtitle, fontItalic, 13.5, m.contentWidth * 0.9);
      for (const line of subLines) {
        drawCentered(page, line, ty, fontItalic, 13.5, muted, m);
        ty -= 19;
      }
    }
    // Decorative Gold Rule
    const cx = m.left + m.contentWidth / 2;
    page.drawLine({
      start: { x: cx - 36, y: ty - 10 },
      end: { x: cx + 36, y: ty - 10 },
      thickness: 1.2,
      color: gold
    });
    drawCentered(page, project.author, pageHeightPt * 0.3, fontRegular, 14, ink, m);
    if (project.frontMatter.publisherName.trim()) {
      drawCentered(page, project.frontMatter.publisherName.toUpperCase(), m.bottom + 24, fontSansBold, 8.5, muted, m);
    }
  }

  if (project.frontMatter.includeCopyright) {
    const { page, m } = addPage(true, true);
    let cy = m.bottom + 185;
    const lines = [
      `${project.title}${project.subtitle ? `: ${project.subtitle}` : ""}`,
      `Copyright (c) ${project.frontMatter.copyrightYear || new Date().getFullYear()} by ${project.author}`,
      "",
      "All rights reserved. No part of this publication may be reproduced, distributed, or transmitted in any form or by any means without the prior written permission of the author, except in the case of brief quotations embodied in critical reviews and certain other noncommercial uses permitted by copyright law.",
      "",
      project.frontMatter.publisherName ? `Published by ${project.frontMatter.publisherName}` : "",
      project.frontMatter.isbnPaperback ? `Paperback ISBN: ${project.frontMatter.isbnPaperback}` : "",
      project.frontMatter.isbnHardcover ? `Hardcover ISBN: ${project.frontMatter.isbnHardcover}` : "",
      project.frontMatter.isbnEbook ? `eBook ISBN: ${project.frontMatter.isbnEbook}` : "",
      "",
      "Typeset & formatted with CSA Press Studio."
    ].filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== ""));

    for (const rawLine of lines) {
      if (!rawLine) {
        cy -= 8;
        continue;
      }
      const wrapped = wrapTextLine(rawLine, fontRegular, 9, m.contentWidth);
      for (const wl of wrapped) {
        page.drawText(wl, { x: m.left, y: cy, size: 9, font: fontRegular, color: muted });
        cy -= 13;
      }
    }
  }

  if (project.frontMatter.dedication.trim()) {
    const { page, m } = addPage(true, true);
    const dLines = wrapTextLine(project.frontMatter.dedication, fontItalic, 12.5, m.contentWidth * 0.8);
    let dy = pageHeightPt * 0.62;
    for (const dl of dLines) {
      drawCentered(page, dl, dy, fontItalic, 12.5, ink, m);
      dy -= 19;
    }
  }

  // Reserve a Table of Contents page (filled after Pass 1 records exact page numbers!)
  let tocPageInfo: { page: PDFPage; m: ReturnType<typeof getMargins> } | null = null;
  if (project.frontMatter.includeToc) {
    const t = addPage(true, true);
    tocPageInfo = { page: t.page, m: t.m };
  }

  const tocEntries: { title: string; page: number }[] = [];
  const bodySize = Math.max(9.5, Math.min(14, project.fontSizePt || 11));
  const leading = bodySize * (project.lineHeight || 1.42);

  // --- BODY CONTENT BY GENRE ---
  let activePageObj: { page: PDFPage; pageNum: number; m: ReturnType<typeof getMargins> } | null = null;
  let cursorY = 0;

  const ensureBodyPage = (forceNew = false, suppressHeader = false, sectionTitle = "", forceRecto = false) => {
    if (!activePageObj || forceNew) {
      if (forceRecto && pages.length % 2 === 1) {
        // Add blank verso so chapter begins cleanly on right-hand odd page
        addPage(false, true);
      }
      activePageObj = addPage(false, suppressHeader, sectionTitle);
      cursorY = activePageObj.m.contentTop - (suppressHeader ? 0 : 18);
    }
    return activePageObj;
  };

  for (let sIdx = 0; sIdx < sectionsToRender.length; sIdx++) {
    const sec = sectionsToRender[sIdx];
    const startFresh =
      sIdx === 0 ||
      project.genre === "novel" ||
      project.genre === "cookbook" ||
      (project.genre === "poetry" && project.poetryOptions.onePoemPerPage);

    const forceRecto = project.genre === "novel" && project.novelOptions.startChaptersOnRecto;
    const pObj = ensureBodyPage(startFresh, startFresh, sec.title, forceRecto);

    if (!startFresh && cursorY - 120 < pObj.m.contentBottom) {
      ensureBodyPage(true, true, sec.title);
    }

    const curr = activePageObj!;
    const sectionStartPage = curr.pageNum;
    tocEntries.push({ title: sec.title, page: sectionStartPage });

    // Top chapter/poem sink on fresh page
    if (startFresh) {
      cursorY = curr.m.contentTop - (project.genre === "cookbook" ? 10 : 54);
    } else {
      cursorY -= 26;
    }

    // Section Title + Subtitle + Epigraph
    const titleSize = project.genre === "cookbook" ? 18 : 17;
    const titleWrapped = wrapTextLine(sec.title, fontBold, titleSize, curr.m.contentWidth);
    for (const tl of titleWrapped) {
      if (project.genre === "cookbook") {
        curr.page.drawText(tl, { x: curr.m.left, y: cursorY, size: titleSize, font: fontBold, color: ink });
      } else {
        drawCentered(curr.page, tl, cursorY, fontBold, titleSize, ink, curr.m);
      }
      cursorY -= titleSize + 5;
    }

    if (sec.subtitle?.trim()) {
      const subWrapped = wrapTextLine(sec.subtitle, fontItalic, 11, curr.m.contentWidth);
      for (const sl of subWrapped) {
        if (project.genre === "cookbook") {
          curr.page.drawText(sl, { x: curr.m.left, y: cursorY, size: 11, font: fontItalic, color: gold });
        } else {
          drawCentered(curr.page, sl, cursorY, fontItalic, 11, muted, curr.m);
        }
        cursorY -= 15;
      }
    }

    // Subtle divider line
    if (project.genre === "cookbook") {
      curr.page.drawLine({
        start: { x: curr.m.left, y: cursorY + 4 },
        end: { x: curr.m.left + curr.m.contentWidth, y: cursorY + 4 },
        thickness: 1,
        color: gold
      });
      cursorY -= 12;
    } else {
      const cx = curr.m.left + curr.m.contentWidth / 2;
      curr.page.drawLine({
        start: { x: cx - 24, y: cursorY + 2 },
        end: { x: cx + 24, y: cursorY + 2 },
        thickness: 0.8,
        color: gold
      });
      cursorY -= 18;
    }

    if (sec.epigraph?.trim()) {
      const epiLines = wrapTextLine(sec.epigraph, fontItalic, 9.8, curr.m.contentWidth * 0.82);
      for (const el of epiLines) {
        drawCentered(curr.page, el, cursorY, fontItalic, 9.8, muted, curr.m);
        cursorY -= 13.5;
      }
      cursorY -= 12;
    }

    // =========================================================
    // 1. POETRY STANZA-KEEP ENGINE (HERO FEATURE)
    // =========================================================
    if (project.genre === "poetry") {
      const stanzas = (sec.body || "")
        .replace(/\r\n/g, "\n")
        .split(/\n\s*\n/)
        .map((st) => st.split("\n"))
        .filter((lines) => lines.some((l) => l.trim().length > 0));

      // Optical Centering: find the widest verse line across the entire poem
      let maxPoemLineW = 0;
      for (const st of stanzas) {
        for (const rawLine of st) {
          const w = fontRegular.widthOfTextAtSize(safePdfText(rawLine), bodySize);
          if (w > maxPoemLineW) maxPoemLineW = w;
        }
      }
      const clampedBlockW = Math.min(maxPoemLineW, curr.m.contentWidth);
      const stanzaGapPt = leading * (project.poetryOptions.stanzaGapLines || 1.45);

      for (const stanzaLines of stanzas) {
        // Pre-measure every wrapped line of the stanza BEFORE drawing
        const renderedLines: { text: string; isWrappedContinuation: boolean }[] = [];
        for (const rawLine of stanzaLines) {
          const wrapped = wrapTextLine(rawLine, fontRegular, bodySize, curr.m.contentWidth - 16);
          wrapped.forEach((wl, idx) => renderedLines.push({ text: wl, isWrappedContinuation: idx > 0 }));
        }
        const stanzaHeightPt = renderedLines.length * leading;
        const availableFullHeight = curr.m.contentTop - curr.m.contentBottom - 24;

        // TRUE STANZA-KEEP RULE: if stanza won't fit completely on current page, move ENTIRE stanza to next page!
        if (
          project.poetryOptions.keepStanzasTogether &&
          cursorY - stanzaHeightPt < activePageObj!.m.contentBottom &&
          stanzaHeightPt <= availableFullHeight
        ) {
          ensureBodyPage(true, false, sec.title);
        }

        for (const item of renderedLines) {
          if (cursorY - leading < activePageObj!.m.contentBottom) {
            ensureBodyPage(true, false, sec.title);
          }
          const pm = activePageObj!.m;
          const lineW = fontRegular.widthOfTextAtSize(item.text, bodySize);
          const hangIndent = item.isWrappedContinuation ? 14 : 0;

          let drawX = pm.left + hangIndent;
          if (project.poetryOptions.alignment === "center") {
            drawX = pm.left + (pm.contentWidth - lineW) / 2;
          } else if (project.poetryOptions.alignment === "optical-center") {
            const blockLeft = pm.left + Math.max(0, (pm.contentWidth - clampedBlockW) / 2);
            drawX = blockLeft + hangIndent;
          }

          activePageObj!.page.drawText(item.text, {
            x: drawX,
            y: cursorY,
            size: bodySize,
            font: fontRegular,
            color: ink
          });
          cursorY -= leading;
        }

        // Crisp pause between stanzas
        cursorY -= stanzaGapPt * 0.72;
      }
    }

    // =========================================================
    // 2. COOKBOOK RECIPE LAYOUT ENGINE
    // =========================================================
    else if (project.genre === "cookbook") {
      const pm = activePageObj!.m;

      // Meta Bar: Prep | Cook | Servings
      const metaParts = [
        sec.prepTime ? `PREP: ${sec.prepTime}` : "",
        sec.cookTime ? `COOK: ${sec.cookTime}` : "",
        sec.servings ? `SERVES: ${sec.servings}` : ""
      ].filter(Boolean);

      if (metaParts.length) {
        activePageObj!.page.drawRectangle({
          x: pm.left,
          y: cursorY - 14,
          width: pm.contentWidth,
          height: 22,
          color: cardBg,
          borderColor: lightRule,
          borderWidth: 0.6
        });
        const metaText = safePdfText(metaParts.join("    |    "));
        activePageObj!.page.drawText(metaText, {
          x: pm.left + 10,
          y: cursorY - 6,
          size: 8.5,
          font: fontSansBold,
          color: ink
        });
        cursorY -= 28;
      }

      // Optional uploaded dish photo
      if (sec.imageDataUrl && sec.imageDataUrl.startsWith("data:image/")) {
        try {
          const base64 = sec.imageDataUrl.split(",")[1];
          const bin = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          const img = sec.imageDataUrl.includes("image/png")
            ? await pdfDoc.embedPng(bin)
            : await pdfDoc.embedJpg(bin);
          const maxImgW = pm.contentWidth;
          const maxImgH = 160;
          const scale = Math.min(maxImgW / img.width, maxImgH / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          activePageObj!.page.drawImage(img, {
            x: pm.left + (pm.contentWidth - drawW) / 2,
            y: cursorY - drawH,
            width: drawW,
            height: drawH
          });
          cursorY -= drawH + 14;
        } catch {
          // skip unreadable image cleanly
        }
      }

      // Recipe Introduction
      if (sec.body?.trim()) {
        const introLines = wrapTextLine(sec.body, fontItalic, bodySize, pm.contentWidth);
        for (const il of introLines) {
          activePageObj!.page.drawText(il, { x: pm.left, y: cursorY, size: bodySize, font: fontItalic, color: muted });
          cursorY -= leading;
        }
        cursorY -= 10;
      }

      // Two-Column Recipe Layout: Left 36% Ingredients, Right 60% Method Steps
      const colGap = 18;
      const leftColW = pm.contentWidth * 0.36;
      const rightColW = pm.contentWidth - leftColW - colGap;
      const rightColX = pm.left + leftColW + colGap;

      const startColsY = cursorY;
      let leftY = startColsY;
      let rightY = startColsY;

      // Ingredients Column
      activePageObj!.page.drawText("INGREDIENTS", {
        x: pm.left,
        y: leftY,
        size: 9.5,
        font: fontSansBold,
        color: gold
      });
      leftY -= 15;
      const ingItems = (sec.ingredients || "").split("\n").map((l) => l.trim()).filter(Boolean);
      for (const ing of ingItems) {
        const wrapped = wrapTextLine(`* ${ing}`, fontRegular, bodySize - 0.8, leftColW - 4);
        for (const wl of wrapped) {
          if (leftY < pm.contentBottom + 20) break;
          activePageObj!.page.drawText(wl, { x: pm.left, y: leftY, size: bodySize - 0.8, font: fontRegular, color: ink });
          leftY -= leading * 0.92;
        }
        leftY -= 3;
      }

      // Instructions Column
      activePageObj!.page.drawText("INSTRUCTIONS", {
        x: rightColX,
        y: rightY,
        size: 9.5,
        font: fontSansBold,
        color: gold
      });
      rightY -= 15;
      const stepItems = (sec.steps || "").split("\n").map((l) => l.trim()).filter(Boolean);
      for (let i = 0; i < stepItems.length; i++) {
        const stepText = `${i + 1}. ${stepItems[i].replace(/^\d+\.\s*/, "")}`;
        const wrapped = wrapTextLine(stepText, fontRegular, bodySize - 0.4, rightColW);
        if (rightY - wrapped.length * leading < activePageObj!.m.contentBottom) {
          ensureBodyPage(true, false, sec.title);
          rightY = activePageObj!.m.contentTop - 20;
        }
        for (const wl of wrapped) {
          activePageObj!.page.drawText(wl, {
            x: activePageObj!.page === curr.page ? rightColX : activePageObj!.m.left,
            y: rightY,
            size: bodySize - 0.4,
            font: fontRegular,
            color: ink
          });
          rightY -= leading * 0.96;
        }
        rightY -= 5;
      }

      cursorY = Math.min(leftY, rightY) - 10;

      // Chef's Note Callout
      if (sec.chefNotes?.trim()) {
        const noteLines = wrapTextLine(`Chef's Note: ${sec.chefNotes}`, fontItalic, bodySize - 0.8, pm.contentWidth - 18);
        const boxH = noteLines.length * (leading * 0.92) + 14;
        if (cursorY - boxH < activePageObj!.m.contentBottom) {
          ensureBodyPage(true, false, sec.title);
        }
        const npm = activePageObj!.m;
        activePageObj!.page.drawRectangle({
          x: npm.left,
          y: cursorY - boxH,
          width: npm.contentWidth,
          height: boxH,
          color: cardBg,
          borderColor: gold,
          borderWidth: 0.6
        });
        let ny = cursorY - 14;
        for (const nl of noteLines) {
          activePageObj!.page.drawText(nl, { x: npm.left + 9, y: ny, size: bodySize - 0.8, font: fontItalic, color: ink });
          ny -= leading * 0.92;
        }
        cursorY -= boxH + 10;
      }
    }

    // =========================================================
    // 3. NOVEL & DEVOTIONAL PROSE TYPESETTING ENGINE
    // =========================================================
    else {
      const paragraphs = (sec.body || "")
        .replace(/\r\n/g, "\n")
        .split(/\n\s*\n/)
        .map((p) => p.replace(/\n+/g, " ").trim())
        .filter(Boolean);

      const indentPt = (project.novelOptions.firstLineIndentIn || 0.3) * PT;
      let isAfterBreak = true;

      for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
        const para = paragraphs[pIdx];

        // Scene break detector (*** or ---)
        if (/^(\*\s*\*\s*\*|---|###)$/.test(para)) {
          cursorY -= leading * 0.6;
          if (cursorY - leading * 2 < activePageObj!.m.contentBottom) {
            ensureBodyPage(true, false, sec.title);
          }
          drawCentered(activePageObj!.page, project.novelOptions.sceneBreakSymbol || "*   *   *", cursorY, fontRegular, bodySize, gold, activePageObj!.m);
          cursorY -= leading * 1.3;
          isAfterBreak = true;
          continue;
        }

        const useDropCap = pIdx === 0 && project.novelOptions.dropCaps && para.length > 20;
        const firstLineIndent = isAfterBreak ? 0 : indentPt;
        isAfterBreak = false;

        if (useDropCap) {
          const dropLetter = safePdfText(para[0].toUpperCase());
          const restText = para.slice(1);
          const dropSize = bodySize * 3.1;
          const dropW = fontBold.widthOfTextAtSize(dropLetter, dropSize) + 5;
          const pm = activePageObj!.m;

          if (cursorY - leading * 3 < pm.contentBottom) {
            ensureBodyPage(true, false, sec.title);
          }
          activePageObj!.page.drawText(dropLetter, {
            x: activePageObj!.m.left,
            y: cursorY - leading * 1.35,
            size: dropSize,
            font: fontBold,
            color: gold
          });

          // Wrap first 2 lines around drop cap, remainder full width
          const words = safePdfText(restText).split(/\s+/);
          let lineIdx = 0;
          let current = "";
          for (const word of words) {
            const availW = lineIdx < 2 ? activePageObj!.m.contentWidth - dropW : activePageObj!.m.contentWidth;
            const candidate = current ? `${current} ${word}` : word;
            if (fontRegular.widthOfTextAtSize(candidate, bodySize) <= availW) {
              current = candidate;
            } else {
              const xOff = lineIdx < 2 ? activePageObj!.m.left + dropW : activePageObj!.m.left;
              activePageObj!.page.drawText(current, { x: xOff, y: cursorY, size: bodySize, font: fontRegular, color: ink });
              cursorY -= leading;
              lineIdx++;
              if (cursorY < activePageObj!.m.contentBottom) {
                ensureBodyPage(true, false, sec.title);
                lineIdx = 99;
              }
              current = word;
            }
          }
          if (current) {
            const xOff = lineIdx < 2 ? activePageObj!.m.left + dropW : activePageObj!.m.left;
            activePageObj!.page.drawText(current, { x: xOff, y: cursorY, size: bodySize, font: fontRegular, color: ink });
            cursorY -= leading;
          }
          cursorY -= 2;
        } else {
          // Standard indented prose paragraph with widow/orphan awareness
          const words = safePdfText(para).split(/\s+/);
          const paraLines: { text: string; indent: number }[] = [];
          let current = "";
          let isFirst = true;

          for (const word of words) {
            const availW = activePageObj!.m.contentWidth - (isFirst ? firstLineIndent : 0);
            const candidate = current ? `${current} ${word}` : word;
            if (fontRegular.widthOfTextAtSize(candidate, bodySize) <= availW) {
              current = candidate;
            } else {
              if (current) paraLines.push({ text: current, indent: isFirst ? firstLineIndent : 0 });
              isFirst = false;
              current = word;
            }
          }
          if (current) paraLines.push({ text: current, indent: isFirst ? firstLineIndent : 0 });

          for (let li = 0; li < paraLines.length; li++) {
            if (cursorY < activePageObj!.m.contentBottom) {
              ensureBodyPage(true, false, sec.title);
            }
            activePageObj!.page.drawText(paraLines[li].text, {
              x: activePageObj!.m.left + paraLines[li].indent,
              y: cursorY,
              size: bodySize,
              font: fontRegular,
              color: ink
            });
            cursorY -= leading;
          }
          cursorY -= 2;
        }
      }
    }
  }

  // --- BACK MATTER: ABOUT THE AUTHOR ---
  if (project.backMatter.aboutAuthor.trim() && !sampleOnly) {
    const { page, m } = addPage(false, true);
    let ay = m.contentTop - 46;
    drawCentered(page, "About the Author", ay, fontBold, 16, ink, m);
    ay -= 28;
    const bioLines = wrapTextLine(project.backMatter.aboutAuthor, fontRegular, bodySize, m.contentWidth);
    for (const bl of bioLines) {
      page.drawText(bl, { x: m.left, y: ay, size: bodySize, font: fontRegular, color: ink });
      ay -= leading;
    }
    if (project.backMatter.alsoBy.trim()) {
      ay -= 22;
      drawCentered(page, "Also by " + project.author, ay, fontItalic, 12, gold, m);
      ay -= 18;
      const alsoLines = wrapTextLine(project.backMatter.alsoBy, fontRegular, bodySize - 0.5, m.contentWidth * 0.85);
      for (const al of alsoLines) {
        drawCentered(page, al, ay, fontRegular, bodySize - 0.5, muted, m);
        ay -= leading;
      }
    }
  }

  // --- PASS 2: FILL TABLE OF CONTENTS WITH REAL FINAL PAGE NUMBERS ---
  if (tocPageInfo) {
    const { page, m } = tocPageInfo;
    let ty = m.contentTop - 36;
    drawCentered(page, "Contents", ty, fontBold, 18, ink, m);
    ty -= 28;
    for (const entry of tocEntries) {
      if (ty < m.contentBottom + 16) break;
      const label = safePdfText(entry.title);
      const pgStr = String(entry.page);
      const pgW = fontRegular.widthOfTextAtSize(pgStr, 10.5);
      page.drawText(label, { x: m.left, y: ty, size: 10.5, font: fontRegular, color: ink });
      page.drawText(pgStr, { x: m.left + m.contentWidth - pgW, y: ty, size: 10.5, font: fontBold, color: gold });
      ty -= 18;
    }
  }

  // --- PASS 3: RUNNING HEADERS, PAGE NUMBERS & OPTIONAL SAMPLE WATERMARK ---
  pages.forEach((pInfo, idx) => {
    const pageNum = idx + 1;
    const m = getMargins(pageNum);
    const isOdd = pageNum % 2 === 1;

    if (!pInfo.isFrontMatter) {
      if (project.runningHeaders && !pInfo.suppressHeader) {
        const headerText = safePdfText(isOdd ? project.title : project.author).toUpperCase();
        drawCentered(pInfo.page, headerText, pageHeightPt - m.top + 14, fontSans, 7.5, muted, m);
      }
      if (project.pageNumbers) {
        drawCentered(pInfo.page, String(pageNum), m.bottom - 22, fontRegular, 9.5, muted, m);
      }
    }

    if (sampleOnly) {
      pInfo.page.drawText("CSA PRESS STUDIO - SAMPLE PREVIEW", {
        x: pageWidthPt * 0.14,
        y: pageHeightPt * 0.36,
        size: 18,
        font: fontSansBold,
        color: rgb(0.75, 0.72, 0.65),
        opacity: 0.32,
        rotate: degrees(38)
      });
    }
  });

  const bytes = await pdfDoc.save();
  return {
    bytes,
    totalPages: pages.length,
    gutterIn,
    widthIn: trim.widthIn + bleedIn,
    heightIn: trim.heightIn + bleedIn * 2,
    tocEntries
  };
}
