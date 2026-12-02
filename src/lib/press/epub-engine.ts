import JSZip from "jszip";
import type { BookProject, BookSection } from "./types";

function escXml(s: string): string {
  return (s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function linkifyAuthorBioHtml(raw: string): string {
  return (raw || "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => {
      if (!line.trim()) return `<p style="height:0.6em;margin:0;">&#160;</p>`;
      const escaped = escXml(line);
      const linked = escaped.replace(
        /(https?:\/\/[^\s<|]+)/g,
        '<a href="$1" class="author-link">$1</a>'
      );
      return `<p class="author-line">${linked}</p>`;
    })
    .join("\n");
}

function buildSectionHtml(sec: BookSection, project: BookProject, embeddedImgHref?: string): string {
  const subtitleHtml = sec.subtitle?.trim() ? `<p class="subtitle">${escXml(sec.subtitle)}</p>` : "";
  const epigraphHtml = sec.epigraph?.trim() ? `<blockquote class="epigraph">${escXml(sec.epigraph)}</blockquote>` : "";
  const imgHtml = embeddedImgHref
    ? `<div class="section-art"><img src="${embeddedImgHref}" alt="${escXml(sec.title)}" /></div>`
    : "";

  if (project.genre === "poetry") {
    const stanzas = (sec.body || "")
      .replace(/\r\n/g, "\n")
      .split(/\n\s*\n/)
      .map((st) => st.split("\n"))
      .filter((lines) => lines.some((l) => l.trim().length > 0));

    const alignClass =
      project.poetryOptions.alignment === "center"
        ? "poetry-center"
        : project.poetryOptions.alignment === "optical-center"
          ? "poetry-optical"
          : "poetry-left";

    const stanzasHtml = stanzas
      .map((lines) => {
        const linesHtml = lines
          .map((line) => {
            const lead = line.match(/^(\s+)/)?.[1] || "";
            const nbsp = lead.replace(/ /g, "&#160;").replace(/\t/g, "&#160;&#160;&#160;&#160;");
            return `<p class="verse-line">${nbsp}${escXml(line.trimStart()) || "&#160;"}</p>`;
          })
          .join("\n");
        return `<div class="stanza">\n${linesHtml}\n</div>`;
      })
      .join("\n");

    return `
      <section class="chapter-page poem ${alignClass}">
        <h1 class="chapter-title">${escXml(sec.title)}</h1>
        ${subtitleHtml}
        <hr class="ornament" />
        ${epigraphHtml}
        <div class="poem-body">
          ${stanzasHtml}
        </div>
      </section>
    `;
  }

  if (project.genre === "kids-storybook") {
    const paras = (sec.body || "")
      .replace(/\r\n/g, "\n")
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\n+/g, " ").trim())
      .filter(Boolean)
      .map((p) => `<p class="kids-para">${escXml(p)}</p>`)
      .join("\n");

    return `
      <section class="chapter-page kids-story">
        <h1 class="chapter-title">${escXml(sec.title)}</h1>
        ${subtitleHtml}
        <hr class="ornament" />
        ${imgHtml}
        ${paras}
      </section>
    `;
  }

  if (project.genre === "coloring-activity") {
    return `
      <section class="chapter-page activity-sheet">
        <h1 class="chapter-title">${escXml(sec.title)}</h1>
        ${subtitleHtml}
        ${sec.body?.trim() ? `<p class="activity-caption">${escXml(sec.body)}</p>` : ""}
        ${imgHtml}
        ${sec.activityPrompt?.trim() ? `<div class="chef-note"><strong>Activity Prompt:</strong> ${escXml(sec.activityPrompt)}</div>` : ""}
      </section>
    `;
  }

  if (project.genre === "cookbook") {
    const meta = [
      sec.prepTime ? `<strong>Prep:</strong> ${escXml(sec.prepTime)}` : "",
      sec.cookTime ? `<strong>Cook:</strong> ${escXml(sec.cookTime)}` : "",
      sec.servings ? `<strong>Serves:</strong> ${escXml(sec.servings)}` : ""
    ].filter(Boolean).join(" &#160;|&#160; ");

    const ingList = (sec.ingredients || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<li>${escXml(l)}</li>`)
      .join("\n");

    const stepList = (sec.steps || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `<li>${escXml(l.replace(/^\d+\.\s*/, ""))}</li>`)
      .join("\n");

    return `
      <section class="chapter-page recipe">
        <h1 class="chapter-title">${escXml(sec.title)}</h1>
        ${subtitleHtml}
        ${meta ? `<p class="recipe-meta">${meta}</p>` : ""}
        ${imgHtml}
        ${sec.body?.trim() ? `<p class="recipe-intro">${escXml(sec.body)}</p>` : ""}
        <h2 class="recipe-subhead">Ingredients</h2>
        <ul class="ingredients-list">${ingList}</ul>
        <h2 class="recipe-subhead">Instructions</h2>
        <ol class="steps-list">${stepList}</ol>
        ${sec.chefNotes?.trim() ? `<div class="chef-note"><strong>Chef’s Note:</strong> ${escXml(sec.chefNotes)}</div>` : ""}
      </section>
    `;
  }

  // Novel / Devotional prose
  const paragraphs = (sec.body || "")
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\n+/g, " ").trim())
    .filter(Boolean);

  let afterBreak = true;
  const bodyHtml = paragraphs
    .map((p, idx) => {
      if (/^(\*\s*\*\s*\*|---|###)$/.test(p)) {
        afterBreak = true;
        return `<p class="scene-break">${escXml(project.novelOptions.sceneBreakSymbol || "* * *")}</p>`;
      }
      const cls = idx === 0 && project.novelOptions.dropCaps ? "first-para drop-cap" : afterBreak ? "first-para" : "body-para";
      afterBreak = false;
      return `<p class="${cls}">${escXml(p)}</p>`;
    })
    .join("\n");

  return `
    <section class="chapter-page chapter">
      <h1 class="chapter-title">${escXml(sec.title)}</h1>
      ${subtitleHtml}
      <hr class="ornament" />
      ${epigraphHtml}
      ${bodyHtml}
    </section>
  `;
}

function wrapXhtml(title: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body>
${body}
</body>
</html>`;
}

/**
 * Builds a 100% spec-compliant EPUB 3.0 + EPUB 2 NCX archive:
 * - Uncompressed mimetype first
 * - Visible clickable Table of Contents page INCLUDED right in the reading spine
 * - Every chapter/poem/story/recipe/activity starts cleanly on its own new page
 * - Embedded Cover JPG + any uploaded Storybook/Recipe/Coloring images
 * - Clickable author website links on About the Author page
 */
export async function compileEpub3(
  project: BookProject,
  coverJpgDataUrl: string,
  sampleOnly = false
): Promise<Uint8Array> {
  const zip = new JSZip();

  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const coverBase64 = coverJpgDataUrl.split(",")[1];
  zip.file("OEBPS/cover.jpg", coverBase64, { base64: true });

  const css = `
body {
  font-family: Georgia, "Times New Roman", serif;
  line-height: ${project.lineHeight || 1.45};
  margin: 1.2em;
  color: #1A1F2C;
}
section.chapter-page {
  page-break-before: always;
  break-before: page;
}
h1.chapter-title {
  font-size: 1.65em;
  text-align: center;
  margin-top: 1.5em;
  margin-bottom: 0.35em;
  page-break-after: avoid;
  break-after: avoid;
}
p.subtitle {
  text-align: center;
  font-style: italic;
  color: #555E6F;
  margin-top: 0;
  margin-bottom: 1em;
}
hr.ornament {
  width: 3.5em;
  border: none;
  border-top: 1.5px solid #B38F1D;
  margin: 0.8em auto 1.4em auto;
}
blockquote.epigraph {
  font-style: italic;
  text-align: center;
  color: #4A5568;
  margin: 0 1.5em 1.5em 1.5em;
}
.section-art {
  text-align: center;
  margin: 1em 0 1.4em 0;
}
.section-art img {
  max-width: 100%;
  max-height: 60vh;
}
/* POETRY STANZA-KEEP & HANGING INDENT */
.poem-body { margin-top: 1.2em; }
.poetry-optical .poem-body {
  display: table;
  margin-left: auto;
  margin-right: auto;
  text-align: left;
}
.poetry-center .poem-body { text-align: center; }
div.stanza {
  break-inside: avoid;
  page-break-inside: avoid;
  -webkit-column-break-inside: avoid;
  margin-bottom: 1.35em;
}
p.verse-line {
  margin: 0;
  padding-left: 1.4em;
  text-indent: -1.4em;
  line-height: 1.4;
}
.poetry-center p.verse-line { padding-left: 0; text-indent: 0; }
/* NOVEL PROSE */
p.first-para { text-indent: 0; margin: 0 0 0.35em 0; }
p.body-para { text-indent: 1.5em; margin: 0 0 0.35em 0; }
p.drop-cap::first-letter {
  font-size: 2.8em;
  float: left;
  line-height: 0.85;
  padding-right: 0.14em;
  color: #B38F1D;
  font-weight: bold;
}
p.scene-break {
  text-align: center;
  color: #B38F1D;
  margin: 1.4em 0;
  letter-spacing: 0.25em;
}
/* KIDS STORYBOOK & ACTIVITY */
p.kids-para {
  font-size: 1.18em;
  line-height: 1.65;
  margin: 0 0 0.9em 0;
}
p.activity-caption {
  text-align: center;
  font-style: italic;
  color: #4A5568;
  margin-bottom: 1em;
}
/* COOKBOOK */
p.recipe-meta {
  text-align: center;
  background: #F6F4EE;
  border: 1px solid #DFD7C2;
  padding: 0.55em 0.8em;
  font-size: 0.9em;
  margin-bottom: 1em;
}
p.recipe-intro { font-style: italic; color: #3D4554; margin-bottom: 1.2em; }
h2.recipe-subhead {
  font-size: 1.05em;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: #9A7B16;
  border-bottom: 1px solid #E2D9C3;
  padding-bottom: 0.25em;
  margin-top: 1.2em;
}
ul.ingredients-list, ol.steps-list { margin: 0.6em 0 1em 1.2em; line-height: 1.55; }
div.chef-note {
  background: #FAF8F2;
  border-left: 3px solid #B38F1D;
  padding: 0.7em 1em;
  margin-top: 1.2em;
  font-style: italic;
}
/* TOC & FRONT/BACK MATTER */
nav#toc ol { list-style-type: none; padding-left: 0; line-height: 1.9; }
nav#toc li { border-bottom: 1px dotted #D6CFC0; padding: 0.2em 0; }
nav#toc a { text-decoration: none; color: #0A1128; }
p.author-line { margin: 0 0 0.45em 0; line-height: 1.55; }
a.author-link { color: #9A7B16; text-decoration: underline; word-break: break-all; }
.title-page { text-align: center; margin-top: 22%; }
.title-page h1 { font-size: 2.1em; margin-bottom: 0.3em; }
.title-page .author { margin-top: 3em; font-weight: bold; letter-spacing: 0.08em; }
.copyright-page { font-size: 0.85em; color: #4A5568; margin-top: 18%; }
.dedication-page { text-align: center; font-style: italic; margin-top: 28%; }
.cover-wrap { text-align: center; margin: 0; padding: 0; }
.cover-wrap img { max-width: 100%; max-height: 100vh; }
`;
  zip.file("OEBPS/styles.css", css);

  const spineItems: { id: string; href: string; title: string; includeInToc?: boolean }[] = [];
  const extraManifestImages: { id: string; href: string; mediaType: string }[] = [];

  // 1. Cover
  zip.file(
    "OEBPS/cover.xhtml",
    wrapXhtml("Cover", `<div class="cover-wrap"><img src="cover.jpg" alt="${escXml(project.title)}" /></div>`)
  );
  spineItems.push({ id: "cover-page", href: "cover.xhtml", title: "Cover", includeInToc: false });

  // 2. Title Page
  zip.file(
    "OEBPS/title.xhtml",
    wrapXhtml(
      project.title,
      `<div class="title-page">
        <h1>${escXml(project.title)}</h1>
        ${project.subtitle ? `<p class="subtitle">${escXml(project.subtitle)}</p>` : ""}
        <hr class="ornament" />
        <p class="author">${escXml(project.author)}</p>
        ${project.frontMatter.publisherName ? `<p style="margin-top:4em;font-size:0.8em;color:#64748B;">${escXml(project.frontMatter.publisherName)}</p>` : ""}
      </div>`
    )
  );
  spineItems.push({ id: "title-page", href: "title.xhtml", title: "Title Page", includeInToc: true });

  // 3. Copyright Page
  if (project.frontMatter.includeCopyright) {
    zip.file(
      "OEBPS/copyright.xhtml",
      wrapXhtml(
        "Copyright",
        `<div class="copyright-page">
          <p><strong>${escXml(project.title)}</strong></p>
          <p>Copyright © ${escXml(project.frontMatter.copyrightYear || String(new Date().getFullYear()))} by ${escXml(project.author)}.</p>
          <p>All rights reserved. No part of this book may be reproduced without written permission from the author, except brief quotations in reviews.</p>
          ${project.frontMatter.isbnEbook ? `<p>eBook ISBN: ${escXml(project.frontMatter.isbnEbook)}</p>` : ""}
          ${project.frontMatter.publisherName ? `<p>Published by ${escXml(project.frontMatter.publisherName)}.</p>` : ""}
        </div>`
      )
    );
    spineItems.push({ id: "copyright-page", href: "copyright.xhtml", title: "Copyright", includeInToc: true });
  }

  // 4. Dedication
  if (project.frontMatter.dedication.trim()) {
    zip.file(
      "OEBPS/dedication.xhtml",
      wrapXhtml("Dedication", `<div class="dedication-page"><p>${escXml(project.frontMatter.dedication)}</p></div>`)
    );
    spineItems.push({ id: "dedication-page", href: "dedication.xhtml", title: "Dedication", includeInToc: true });
  }

  // 5. VISIBLE TABLE OF CONTENTS PAGE INSIDE THE READING SPINE!
  if (project.frontMatter.includeToc) {
    spineItems.push({ id: "nav", href: "toc.xhtml", title: "Table of Contents", includeInToc: false });
  }

  // 6. Content Sections (each on its own XHTML document = guaranteed new page in every eReader!)
  const sections = sampleOnly ? project.sections.slice(0, 2) : project.sections;
  sections.forEach((sec, idx) => {
    let embeddedHref: string | undefined;
    if (sec.imageDataUrl && sec.imageDataUrl.startsWith("data:image/")) {
      const isPng = sec.imageDataUrl.includes("image/png");
      const ext = isPng ? "png" : "jpg";
      const imgHref = `images/sec_${idx + 1}.${ext}`;
      const b64 = sec.imageDataUrl.split(",")[1];
      if (b64) {
        zip.file(`OEBPS/${imgHref}`, b64, { base64: true });
        extraManifestImages.push({
          id: `img_sec_${idx + 1}`,
          href: imgHref,
          mediaType: isPng ? "image/png" : "image/jpeg"
        });
        embeddedHref = imgHref;
      }
    }
    const filename = `sec_${idx + 1}.xhtml`;
    const bodyHtml = buildSectionHtml(sec, project, embeddedHref);
    zip.file(`OEBPS/${filename}`, wrapXhtml(sec.title, bodyHtml));
    spineItems.push({ id: `sec_${idx + 1}`, href: filename, title: sec.title, includeInToc: true });
  });

  // 7. Back Matter: About the Author (with clickable website URLs!)
  if (project.backMatter.aboutAuthor.trim() && !sampleOnly) {
    zip.file(
      "OEBPS/about.xhtml",
      wrapXhtml(
        "About the Author",
        `<section class="chapter-page">
          <h1 class="chapter-title">About the Author</h1>
          <hr class="ornament" />
          ${linkifyAuthorBioHtml(project.backMatter.aboutAuthor)}
          ${project.backMatter.alsoBy.trim() ? `<p style="margin-top:1.5em;"><strong>Also by ${escXml(project.author)}:</strong> ${escXml(project.backMatter.alsoBy)}</p>` : ""}
        </section>`
      )
    );
    spineItems.push({ id: "about-page", href: "about.xhtml", title: "About the Author", includeInToc: true });
  }

  const bookUuid = `urn:uuid:csapress-${project.id}`;
  const modifiedIso = new Date().toISOString().replace(/\.\d+Z$/, "Z");

  // Build visible clickable Table of Contents (toc.xhtml)
  const tocNavItems = spineItems.filter((i) => i.includeInToc);
  const navListHtml = tocNavItems
    .map((item) => `      <li><a href="${item.href}">${escXml(item.title)}</a></li>`)
    .join("\n");

  zip.file(
    "OEBPS/toc.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Table of Contents</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1 class="chapter-title">Table of Contents</h1>
    <hr class="ornament" />
    <ol>
${navListHtml}
    </ol>
  </nav>
</body>
</html>`
  );

  // EPUB 2 Legacy NCX
  const ncxPoints = tocNavItems
    .map(
      (item, idx) => `    <navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}">
      <navLabel><text>${escXml(item.title)}</text></navLabel>
      <content src="${item.href}"/>
    </navPoint>`
    )
    .join("\n");

  zip.file(
    "OEBPS/toc.ncx",
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escXml(bookUuid)}"/>
    <meta name="dtb:depth" content="1"/>
  </head>
  <docTitle><text>${escXml(project.title)}</text></docTitle>
  <navMap>
${ncxPoints}
  </navMap>
</ncx>`
  );

  const manifestEntries = [
    `<item id="nav" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    `<item id="css" href="styles.css" media-type="text/css"/>`,
    `<item id="cover-image" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/>`,
    ...extraManifestImages.map((img) => `<item id="${img.id}" href="${img.href}" media-type="${img.mediaType}"/>`),
    ...spineItems
      .filter((item) => item.id !== "nav")
      .map((item) => `<item id="${item.id}" href="${item.href}" media-type="application/xhtml+xml"/>`)
  ].join("\n    ");

  const spineEntries = spineItems.map((item) => `<itemref idref="${item.id}"/>`).join("\n    ");

  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${escXml(project.frontMatter.isbnEbook || bookUuid)}</dc:identifier>
    <dc:title>${escXml(project.title)}</dc:title>
    <dc:creator>${escXml(project.author)}</dc:creator>
    <dc:language>en</dc:language>
    <dc:publisher>${escXml(project.frontMatter.publisherName || "CSA Press")}</dc:publisher>
    <meta property="dcterms:modified">${modifiedIso}</meta>
    <meta name="cover" content="cover-image"/>
  </metadata>
  <manifest>
    ${manifestEntries}
  </manifest>
  <spine toc="ncx">
    ${spineEntries}
  </spine>
</package>`
  );

  return await zip.generateAsync({ type: "uint8array", mimeType: "application/epub+zip" });
}
