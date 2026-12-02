import mammoth from "mammoth";
import type { BookGenre, BookSection } from "./types";

/**
 * Browser-side .docx Word Manuscript Importer using open-source mammoth.js.
 * Preserves exact line breaks & stanzas for Poetry, splits Chapters/Poems/Stories cleanly
 * so every main title starts on its own fresh page in Print & eBook exports.
 */
export async function importDocxManuscript(file: File, genre: BookGenre): Promise<BookSection[]> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  const raw = (result.value || "").replace(/\r\n/g, "\n").trim();

  if (!raw) {
    throw new Error("The uploaded Word document appears to be empty.");
  }

  return splitRawTextIntoSections(raw, genre, file.name.replace(/\.docx$/i, ""));
}

export function splitRawTextIntoSections(rawText: string, genre: BookGenre, fallbackTitle = "Untitled Section"): BookSection[] {
  const text = rawText.replace(/\r\n/g, "\n").trim();
  const now = Date.now();

  if (genre === "poetry") {
    // Split on triple blank lines OR clear poem/chapter headers (# Title, POEM 1, CHAPTER 1, I. Title, 1. Title, or ALL-CAPS short line)
    const blocks = text
      .split(/\n{3,}|(?=^(?:#{1,3}\s+|POEM\s+\d+|CHAPTER\s+[\w\d]+|PART\s+[\w\d]+|[IVXLCDM]+\.\s+|\d+\.\s+[A-Z]))/im)
      .map((b) => b.trim())
      .filter(Boolean);

    if (blocks.length === 0) {
      return [{ id: `sec_${now}_0`, title: fallbackTitle, body: text }];
    }
    return blocks.map((block, idx) => {
      const lines = block.split("\n");
      const first = lines[0].replace(/^#{1,3}\s+/, "").trim();
      const looksLikeTitle =
        first.length > 0 &&
        first.length <= 80 &&
        lines.length >= 2 &&
        (lines[1].trim() === "" ||
          /^#{1,3}\s+|^(?:POEM|CHAPTER|PART|[IVXLCDM]+\.|\d+\.)/i.test(lines[0]) ||
          first === first.toUpperCase());

      if (looksLikeTitle) {
        return {
          id: `sec_${now}_${idx}`,
          title: first,
          body: lines.slice(1).join("\n").replace(/^\n+/, "")
        };
      }
      return {
        id: `sec_${now}_${idx}`,
        title: `Poem ${idx + 1}`,
        body: block
      };
    });
  }

  if (genre === "cookbook") {
    const blocks = text.split(/\n{3,}|(?=^(?:#{1,3}\s+|RECIPE\s*\d*[:.\s]))/im).map((b) => b.trim()).filter(Boolean);
    return (blocks.length ? blocks : [text]).map((block, idx) => {
      const lines = block.split("\n").map((l) => l.trim());
      const title = lines[0]?.replace(/^#{1,3}\s+/, "") || `Recipe ${idx + 1}`;
      const lowerAll = block.toLowerCase();
      const ingIdx = lowerAll.indexOf("ingredients");
      const stepIdx = lowerAll.search(/instructions|directions|method|steps/);

      let ingredients = "";
      let steps = "";
      let intro = "";

      if (ingIdx !== -1 && stepIdx > ingIdx) {
        intro = block.slice(lines[0].length, ingIdx).trim();
        ingredients = block.slice(ingIdx, stepIdx).replace(/^ingredients:?\s*/i, "").trim();
        steps = block.slice(stepIdx).replace(/^(instructions|directions|method|steps):?\s*/i, "").trim();
      } else {
        intro = lines.slice(1, 3).join(" ");
        steps = lines.slice(1).join("\n");
      }

      return {
        id: `sec_${now}_${idx}`,
        title,
        subtitle: "Imported Recipe",
        prepTime: "15 mins",
        cookTime: "30 mins",
        servings: "4 servings",
        body: intro,
        ingredients,
        steps,
        chefNotes: ""
      };
    });
  }

  if (genre === "coloring-activity") {
    const blocks = text.split(/\n{3,}|(?=^(?:#{1,3}\s+|PAGE\s+\d+|ACTIVITY\s+\d+))/im).map((b) => b.trim()).filter(Boolean);
    return (blocks.length ? blocks : [text]).map((block, idx) => {
      const lines = block.split("\n");
      const title = lines[0]?.replace(/^#{1,3}\s+/, "").trim() || `Page ${idx + 1}`;
      const body = lines.slice(1).join("\n").trim() || block;
      return {
        id: `sec_${now}_${idx}`,
        title,
        subtitle: "Coloring & Activity Sheet",
        body,
        activityPrompt: ""
      };
    });
  }

  // Novel / Devotional / Kids Storybook: split on Chapter / Part / Page / Story headings or triple blank lines
  const chapters = text
    .split(/\n{3,}|(?=^(?:#{1,2}\s+|CHAPTER\s+[\w\d]+|PART\s+[\w\d]+|STORY\s+[\w\d]+|PAGE\s+\d+))/im)
    .map((c) => c.trim())
    .filter(Boolean);

  if (chapters.length <= 1) {
    return [{ id: `sec_${now}_0`, title: fallbackTitle || "Chapter One", body: text }];
  }

  return chapters.map((chap, idx) => {
    const lines = chap.split("\n");
    const first = lines[0].replace(/^#{1,2}\s+/, "").trim();
    const rest = lines.slice(1).join("\n").replace(/^\n+/, "");
    return {
      id: `sec_${now}_${idx}`,
      title: first || `Chapter ${idx + 1}`,
      body: rest || chap
    };
  });
}
