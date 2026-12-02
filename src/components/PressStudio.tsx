import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen, Feather, Utensils, FileUp, Plus, Trash2, ArrowUp, ArrowDown,
  Download, Sparkles, Sliders, Image as ImageIcon, CheckCircle2, Lock,
  KeyRound, Cloud, Layers, Eye, X, Wand2, AlertCircle, Palette, Baby
} from 'lucide-react';
import {
  type BookProject,
  type BookGenre,
  type BookSection,
  type CoverTemplateId,
  TRIM_SIZES,
  CHRISTINE_DEFAULT_AUTHOR_BIO,
  CHRISTINE_DEFAULT_ALSO_BY,
  getTrimSpec,
  calculateGutterInches,
  calculateFullWrapDimensions,
  createStarterProject
} from '../lib/press/types';
import { compileInteriorPdf } from '../lib/press/pdf-engine';
import { renderEbookCoverJpg, compileFullWrapCoverPdf } from '../lib/press/cover-engine';
import { compileEpub3 } from '../lib/press/epub-engine';
import { importDocxManuscript, splitRawTextIntoSections } from '../lib/press/docx-import';
import type { PressPass } from './MembershipModal';

const PROJECT_STORAGE_KEY = 'csapress_active_project_v1';
const PASS_STORAGE_KEY = 'csapress_pass_v1';

const COVER_PRESETS: { id: CoverTemplateId; label: string; bg: string; accent: string; text: string }[] = [
  { id: 'midnight-gold', label: 'Midnight & Gold', bg: '#0A1128', accent: '#D4AF37', text: '#FAF9F6' },
  { id: 'ivory-classic', label: 'Ivory Classic', bg: '#FAF7F0', accent: '#B38F1D', text: '#0A1128' },
  { id: 'velvet-poetry', label: 'Velvet Plum', bg: '#22142B', accent: '#E0B84C', text: '#FAF9F6' },
  { id: 'botanical-cookbook', label: 'Botanical Sage', bg: '#1E352B', accent: '#D4AF37', text: '#FAF9F6' }
];

function triggerBlobDownload(bytes: Uint8Array | string, filename: string, mime: string) {
  let url = '';
  if (typeof bytes === 'string' && bytes.startsWith('data:')) {
    url = bytes;
  } else {
    const blob = new Blob([bytes as BlobPart], { type: mime });
    url = URL.createObjectURL(blob);
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (!url.startsWith('data:')) setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export default function PressStudio() {
  const [project, setProject] = useState<BookProject>(() => createStarterProject('poetry'));
  const [activeTab, setActiveTab] = useState<'write' | 'layout' | 'cover' | 'export'>('write');
  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [pass, setPass] = useState<PressPass | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const [showPasteModal, setShowPasteModal] = useState(false);
  const [rawPasteText, setRawPasteText] = useState('');
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [aiBlurbLoading, setAiBlurbLoading] = useState(false);
  const [cloudSaving, setCloudSaving] = useState(false);
  const [compiledPageCount, setCompiledPageCount] = useState<number | null>(null);
  const [showCoverGuides, setShowCoverGuides] = useState(true);

  const docxInputRef = useRef<HTMLInputElement>(null);
  const coverImgRef = useRef<HTMLInputElement>(null);
  const sectionImgRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const savedProj = localStorage.getItem(PROJECT_STORAGE_KEY);
      if (savedProj) {
        const parsed: BookProject = JSON.parse(savedProj);
        if (parsed?.sections?.length) {
          setProject({
            ...parsed,
            coloringOptions: parsed.coloringOptions || { singleSidedBlankBacks: true, showPageBorder: true },
            frontMatter: { ...parsed.frontMatter, includeToc: parsed.frontMatter?.includeToc ?? true }
          });
          setActiveSectionId(parsed.sections[0].id);
        }
      } else {
        setActiveSectionId(project.sections[0]?.id || '');
      }
      const savedPass = localStorage.getItem(PASS_STORAGE_KEY);
      if (savedPass) setPass(JSON.parse(savedPass));
    } catch {
      setActiveSectionId(project.sections[0]?.id || '');
    }

    const onPass = (e: any) => {
      setPass(e.detail);
      if (e.detail?.isPaid) setShowUpgradeModal(false);
    };
    window.addEventListener('press-pass-updated', onPass);
    return () => window.removeEventListener('press-pass-updated', onPass);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(project));
    } catch {}
  }, [project]);

  const activeSection = useMemo(
    () => project.sections.find((s) => s.id === activeSectionId) || project.sections[0],
    [project.sections, activeSectionId]
  );

  const trimSpec = useMemo(() => getTrimSpec(project.trimSize), [project.trimSize]);

  const metrics = useMemo(() => {
    const words = project.sections.reduce(
      (sum, s) =>
        sum +
        (s.body || '').trim().split(/\s+/).filter(Boolean).length +
        (s.ingredients || '').trim().split(/\s+/).filter(Boolean).length +
        (s.steps || '').trim().split(/\s+/).filter(Boolean).length,
      0
    );
    const estInteriorPages =
      compiledPageCount ||
      Math.max(
        24,
        project.genre === 'coloring-activity'
          ? project.sections.length * (project.coloringOptions?.singleSidedBlankBacks ? 2 : 1) + 8
          : project.genre === 'poetry' || project.genre === 'kids-storybook'
            ? project.sections.length * 2 + 8
            : Math.ceil(words / (project.genre === 'cookbook' ? 140 : 250)) + 8
      );
    const gutterIn = calculateGutterInches(estInteriorPages, project.binding);
    const wrapDims = calculateFullWrapDimensions(trimSpec, estInteriorPages, project.paperStock, project.binding);
    const stanzaCount = activeSection
      ? (activeSection.body || '').replace(/\r\n/g, '\n').split(/\n\s*\n/).filter((st) => st.trim()).length
      : 0;
    return { words, estInteriorPages, gutterIn, wrapDims, stanzaCount };
  }, [project, trimSpec, compiledPageCount, activeSection]);

  const notify = (type: 'ok' | 'err', text: string) => {
    setStatusBanner({ type, text });
    setTimeout(() => setStatusBanner((prev) => (prev?.text === text ? null : prev)), 4800);
  };

  const switchGenreTemplate = (genre: BookGenre) => {
    const fresh = createStarterProject(genre);
    setProject(fresh);
    setActiveSectionId(fresh.sections[0].id);
    setCompiledPageCount(null);
    const labelMap: Record<BookGenre, string> = {
      poetry: 'Poetry Collection',
      novel: 'Novel / Devotional',
      cookbook: 'Cookbook & Recipes',
      'kids-storybook': 'Kids Picture Storybook',
      'coloring-activity': 'Coloring & Activity Book'
    };
    notify('ok', `Loaded ${labelMap[genre]} template (${fresh.trimSize.replace('x', '" × ')}") with Table of Contents & Christine A.’s website links!`);
  };

  const updateSection = (patch: Partial<BookSection>) => {
    if (!activeSection) return;
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      sections: prev.sections.map((s) => (s.id === activeSection.id ? { ...s, ...patch } : s))
    }));
  };

  const addSection = () => {
    const n = project.sections.length + 1;
    let newSec: BookSection;
    if (project.genre === 'poetry') {
      newSec = {
        id: `sec_${Date.now()}`,
        title: `Poem ${n}`,
        subtitle: '',
        epigraph: '',
        body: 'Write your first stanza here,\nLine by deliberate line.\n\nLeave one blank line between stanzas\nTo keep each stanza whole on the page.'
      };
    } else if (project.genre === 'cookbook') {
      newSec = {
        id: `sec_${Date.now()}`,
        title: `Recipe ${n}`,
        subtitle: 'Family Favorite',
        prepTime: '15 mins',
        cookTime: '30 mins',
        servings: '4 servings',
        body: 'Short warm recipe introduction.',
        ingredients: '1 cup main ingredient\n2 tbsp olive oil\nPinch of sea salt',
        steps: 'Preheat oven and prepare pan.\nCombine ingredients gently.\nBake until golden and fragrant.',
        chefNotes: ''
      };
    } else if (project.genre === 'kids-storybook') {
      newSec = {
        id: `sec_${Date.now()}`,
        title: `Chapter ${n}: New Adventure`,
        subtitle: `Page Spread ${n}`,
        epigraph: '',
        body: 'Write your warm, child-friendly story paragraphs here. Upload a matching illustration above to create a full picture-book spread!'
      };
    } else if (project.genre === 'coloring-activity') {
      newSec = {
        id: `sec_${Date.now()}`,
        title: `Page ${n}: New Coloring Sheet`,
        subtitle: 'Coloring & Activity Page',
        body: 'Short encouraging caption or Bible verse for young artists.',
        activityPrompt: 'Activity Challenge: Draw or write something fun below!'
      };
    } else {
      newSec = {
        id: `sec_${Date.now()}`,
        title: `Chapter ${n}`,
        subtitle: '',
        epigraph: '',
        body: 'Begin your new chapter here. Use *** on its own line for a decorative scene break.'
      };
    }

    setProject((prev) => ({ ...prev, sections: [...prev.sections, newSec] }));
    setActiveSectionId(newSec.id);
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= project.sections.length) return;
    const copy = [...project.sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setProject((prev) => ({ ...prev, sections: copy }));
  };

  const deleteSection = (id: string) => {
    if (project.sections.length <= 1) {
      notify('err', 'A book needs at least one section.');
      return;
    }
    const next = project.sections.filter((s) => s.id !== id);
    setProject((prev) => ({ ...prev, sections: next }));
    if (activeSectionId === id) setActiveSectionId(next[0].id);
  };

  const handleDocxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importDocxManuscript(file, project.genre);
      setProject((prev) => ({
        ...prev,
        title: prev.title || file.name.replace(/\.docx$/i, ''),
        sections: imported
      }));
      setActiveSectionId(imported[0].id);
      setCompiledPageCount(null);
      notify('ok', `Imported ${imported.length} sections from ${file.name} — each main title will start on a fresh page!`);
    } catch (err: any) {
      notify('err', err?.message || 'Could not read .docx file. Ensure it is a valid Word .docx document.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSmartPasteApply = () => {
    if (!rawPasteText.trim()) return;
    const imported = splitRawTextIntoSections(rawPasteText, project.genre);
    setProject((prev) => ({ ...prev, sections: imported }));
    setActiveSectionId(imported[0].id);
    setShowPasteModal(false);
    setRawPasteText('');
    setCompiledPageCount(null);
    notify('ok', `Structured ${imported.length} clean sections — every main title starts on a new page!`);
  };

  const handleImageFile = (file: File, target: 'cover' | 'section') => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (target === 'cover') {
        setProject((prev) => ({ ...prev, cover: { ...prev.cover, frontImageDataUrl: dataUrl } }));
        notify('ok', 'Front cover artwork uploaded & fitted cleanly!');
      } else {
        updateSection({ imageDataUrl: dataUrl });
        notify('ok', 'Page illustration uploaded!');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateBlurb = async () => {
    setAiBlurbLoading(true);
    try {
      const excerpt = project.sections.slice(0, 2).map((s) => `${s.title}\n${s.body}`).join('\n\n').slice(0, 1400);
      const res = await fetch('/api/ai-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'blurb',
          title: project.title,
          subtitle: project.subtitle,
          author: project.author,
          genre: project.genre,
          excerpt
        })
      });
      const data = await res.json();
      if (data?.success && data.blurb) {
        setProject((prev) => ({ ...prev, cover: { ...prev.cover, backBlurb: data.blurb } }));
        notify('ok', 'Bookstore back-cover blurb generated!');
      } else {
        notify('err', data?.error || 'Could not generate blurb right now.');
      }
    } catch {
      notify('err', 'Connection error generating blurb.');
    } finally {
      setAiBlurbLoading(false);
    }
  };

  const handleCloudSave = async () => {
    if (!pass?.isPaid) {
      setShowUpgradeModal(true);
      return;
    }
    setCloudSaving(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userKey: pass.userKey, project })
      });
      const data = await res.json();
      if (data?.success) notify('ok', 'Manuscript synced safely to CSA Press Cloud!');
      else notify('err', data?.error || 'Cloud sync failed.');
    } catch {
      notify('err', 'Cloud sync error.');
    } finally {
      setCloudSaving(false);
    }
  };

  const safeSlug = (project.title || 'book').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'csa-book';

  const handleExportPdf = async (binding: 'paperback' | 'hardcover', sampleOnly = false) => {
    if (!sampleOnly && !pass?.isPaid) {
      setShowUpgradeModal(true);
      return;
    }
    setExporting(sampleOnly ? 'sample' : binding);
    try {
      const res = await compileInteriorPdf(project, { bindingOverride: binding, sampleOnly });
      if (!sampleOnly) setCompiledPageCount(res.totalPages);
      const tag = sampleOnly ? 'SAMPLE' : `${binding.toUpperCase()}-${project.trimSize}`;
      triggerBlobDownload(res.bytes, `${safeSlug}-${tag}.pdf`, 'application/pdf');
      notify(
        'ok',
        `${sampleOnly ? 'Free Sample PDF' : `${binding === 'hardcover' ? 'Hardcover' : 'Paperback'} Print PDF`} ready! (${res.totalPages} pages • ${res.widthIn.toFixed(3)}" × ${res.heightIn.toFixed(3)}" • ${res.gutterIn}" mirror gutter • TOC included)`
      );
    } catch (err: any) {
      notify('err', `PDF compilation error: ${err?.message || 'Unknown error'}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportEpub = async () => {
    if (!pass?.isPaid) {
      setShowUpgradeModal(true);
      return;
    }
    setExporting('epub');
    try {
      const coverJpg = await renderEbookCoverJpg(project);
      const epubBytes = await compileEpub3(project, coverJpg, false);
      triggerBlobDownload(epubBytes, `${safeSlug}.epub`, 'application/epub+zip');
      notify('ok', 'Valid EPUB 3 eBook exported with clickable Table of Contents, page breaks per chapter & embedded cover!');
    } catch (err: any) {
      notify('err', `EPUB compilation error: ${err?.message || 'Unknown error'}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportFullWrapCover = async (binding: 'paperback' | 'hardcover') => {
    if (!pass?.isPaid) {
      setShowUpgradeModal(true);
      return;
    }
    setExporting(`cover-${binding}`);
    try {
      let exactPages = compiledPageCount;
      if (!exactPages) {
        const interior = await compileInteriorPdf(project, { bindingOverride: binding, sampleOnly: false });
        exactPages = interior.totalPages;
        setCompiledPageCount(exactPages);
      }
      const res = await compileFullWrapCoverPdf(project, exactPages, binding);
      triggerBlobDownload(
        res.bytes,
        `${safeSlug}-${binding.toUpperCase()}-COVER-${res.dims.totalWidthIn.toFixed(2)}x${res.dims.totalHeightIn.toFixed(2)}.pdf`,
        'application/pdf'
      );
      notify(
        'ok',
        `300 DPI Full-Wrap ${binding === 'hardcover' ? 'Hardcover Casewrap' : 'Paperback'} Cover PDF ready! (${res.dims.totalWidthIn}" × ${res.dims.totalHeightIn}" • Spine: ${res.dims.spineIn}")`
      );
    } catch (err: any) {
      notify('err', `Cover export error: ${err?.message || 'Unknown error'}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportEbookCover = async () => {
    if (!pass?.isPaid) {
      setShowUpgradeModal(true);
      return;
    }
    setExporting('cover-ebook');
    try {
      const jpg = await renderEbookCoverJpg(project);
      triggerBlobDownload(jpg, `${safeSlug}-EBOOK-COVER-1600x2560.jpg`, 'image/jpeg');
      notify('ok', 'Standalone 1600×2560 eBook Front Cover JPG downloaded!');
    } catch (err: any) {
      notify('err', err?.message || 'Cover export error');
    } finally {
      setExporting(null);
    }
  };

  const previewFontClass =
    project.fontStyle === 'serif-editorial'
      ? 'font-book-lora'
      : project.fontStyle === 'sans-modern'
        ? 'font-sans'
        : 'font-book-garamond';

  const sectionUnitPlural =
    project.genre === 'poetry'
      ? 'Poems'
      : project.genre === 'cookbook'
        ? 'Recipes'
        : project.genre === 'kids-storybook'
          ? 'Story Spreads'
          : project.genre === 'coloring-activity'
            ? 'Activity Pages'
            : 'Chapters';

  return (
    <div id="press-studio" className="w-full max-w-7xl mx-auto">
      <input ref={docxInputRef} type="file" accept=".docx" className="hidden" onChange={handleDocxUpload} />
      <input ref={coverImgRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && handleImageFile(e.target.files[0], 'cover')} />
      <input ref={sectionImgRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && handleImageFile(e.target.files[0], 'section')} />

      {/* Top 5-Genre & Import Control Bar */}
      <div className="rounded-2xl bg-[#162347] border border-[#D4AF37]/30 p-4 mb-5 flex flex-wrap items-center justify-between gap-3 shadow-xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#D4AF37] mr-1">
            Book Niche:
          </span>
          {[
            { id: 'poetry' as BookGenre, label: 'Poetry', icon: <Feather className="w-3.5 h-3.5" /> },
            { id: 'novel' as BookGenre, label: 'Novel / Devotional', icon: <BookOpen className="w-3.5 h-3.5" /> },
            { id: 'cookbook' as BookGenre, label: 'Cookbook', icon: <Utensils className="w-3.5 h-3.5" /> },
            { id: 'kids-storybook' as BookGenre, label: 'Kids Storybook', icon: <Baby className="w-3.5 h-3.5" /> },
            { id: 'coloring-activity' as BookGenre, label: 'Coloring & Activity', icon: <Palette className="w-3.5 h-3.5" /> }
          ].map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => switchGenreTemplate(g.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-montserrat font-bold transition cursor-pointer ${
                project.genre === g.id
                  ? 'bg-[#D4AF37] text-[#0A1128]'
                  : 'bg-[#0A1128] text-slate-300 border border-white/10 hover:border-[#D4AF37]/50'
              }`}
            >
              {g.icon}
              <span>{g.label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => docxInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0A1128] border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-[#0A1128] text-[#D4AF37] text-xs font-montserrat font-bold transition cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Import .docx</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPasteModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0A1128] border border-white/15 hover:border-[#D4AF37] text-slate-200 text-xs font-montserrat font-semibold transition cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Smart Paste</span>
          </button>
          <button
            type="button"
            onClick={handleCloudSave}
            disabled={cloudSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/15 text-white text-xs font-montserrat font-semibold transition cursor-pointer"
          >
            <Cloud className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>{cloudSaving ? 'Syncing...' : 'Cloud Save'}</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`mb-5 p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
            statusBanner.type === 'ok'
              ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusBanner.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{statusBanner.text}</span>
          </div>
          <button type="button" onClick={() => setStatusBanner(null)} className="text-white/60 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex flex-wrap p-1.5 rounded-2xl sm:rounded-full bg-[#162347] border border-[#D4AF37]/25 gap-1">
          {[
            { id: 'write' as const, label: '1. Write & Structure', icon: <Feather className="w-3.5 h-3.5" /> },
            { id: 'layout' as const, label: '2. Trim, TOC & Author Bio', icon: <Sliders className="w-3.5 h-3.5" /> },
            { id: 'cover' as const, label: '3. Full-Wrap Cover Maker', icon: <ImageIcon className="w-3.5 h-3.5" /> },
            { id: 'export' as const, label: '4. Export Print PDF & EPUB 3', icon: <Download className="w-3.5 h-3.5" /> }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-montserrat font-bold transition cursor-pointer ${
                activeTab === t.id ? 'bg-[#D4AF37] text-[#0A1128]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="text-[11px] font-montserrat text-slate-300 bg-[#162347]/70 border border-white/10 rounded-full px-4 py-2">
          <strong className="text-[#D4AF37]">{trimSpec.widthIn}" × {trimSpec.heightIn}"</strong> • {project.binding.toUpperCase()} • ~{metrics.estInteriorPages}p • Spine <strong className="text-[#D4AF37]">{metrics.wrapDims.spineIn}"</strong>
        </div>
      </div>

      {/* =======================================================
          TAB 1: WRITE & STRUCTURE + LIVE SPREAD PREVIEW
         ======================================================= */}
      {activeTab === 'write' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Outline Rail */}
          <div className="lg:col-span-3 rounded-2xl bg-[#162347]/90 border border-white/10 p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="space-y-2 border-b border-white/10 pb-3">
                <input
                  type="text"
                  value={project.title}
                  onChange={(e) => setProject({ ...project, title: e.target.value })}
                  placeholder="Book Title"
                  className="w-full px-3 py-2 rounded-lg bg-[#0A1128] border border-white/15 focus:border-[#D4AF37] outline-none font-serif-editorial font-bold text-sm text-white"
                />
                <input
                  type="text"
                  value={project.author}
                  onChange={(e) => setProject({ ...project, author: e.target.value })}
                  placeholder="Author Name"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#0A1128] border border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-200"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#D4AF37]">
                  {sectionUnitPlural} ({project.sections.length})
                </span>
                <button
                  type="button"
                  onClick={addSection}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D4AF37] text-[#0A1128] text-[10px] font-montserrat font-bold cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>

              <p className="text-[10px] text-slate-400 leading-snug">
                Every item below automatically starts on a <strong>fresh new page</strong> in Paperback, Hardcover &amp; EPUB 3.
              </p>

              <div className="space-y-1.5 max-h-[390px] overflow-y-auto pr-1">
                {project.sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className={`rounded-xl p-2.5 border transition flex items-center justify-between gap-2 cursor-pointer ${
                      activeSection?.id === sec.id
                        ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                        : 'bg-[#0A1128]/60 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                    onClick={() => setActiveSectionId(sec.id)}
                  >
                    <div className="truncate text-xs font-medium flex-1">
                      <span className="text-[#D4AF37] mr-1.5">{idx + 1}.</span>
                      {sec.title || 'Untitled'}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => moveSection(idx, -1)} className="p-1 text-slate-400 hover:text-white cursor-pointer" title="Move up"><ArrowUp className="w-3 h-3" /></button>
                      <button type="button" onClick={() => moveSection(idx, 1)} className="p-1 text-slate-400 hover:text-white cursor-pointer" title="Move down"><ArrowDown className="w-3 h-3" /></button>
                      <button type="button" onClick={() => deleteSection(sec.id)} className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer" title="Delete"><Trash2 className="w-3 h-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 text-[11px] text-slate-400 flex items-center justify-between">
              <span>{metrics.words.toLocaleString()} words</span>
              <span>~{metrics.estInteriorPages} pages</span>
            </div>
          </div>

          {/* Center Manuscript Editor */}
          <div className="lg:col-span-5 rounded-2xl bg-[#162347]/90 border border-white/10 p-5 space-y-4">
            {activeSection && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-montserrat font-bold uppercase tracking-wider text-[#D4AF37] mb-1">
                      Main Title (Starts New Page)
                    </label>
                    <input
                      type="text"
                      value={activeSection.title}
                      onChange={(e) => updateSection({ title: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0A1128] border border-white/15 focus:border-[#D4AF37] outline-none text-sm font-bold text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-montserrat font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Optional Subtitle / Verse Tag
                    </label>
                    <input
                      type="text"
                      value={activeSection.subtitle || ''}
                      onChange={(e) => updateSection({ subtitle: e.target.value })}
                      placeholder="Optional subtitle"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0A1128] border border-white/15 focus:border-[#D4AF37] outline-none text-sm text-slate-200"
                    />
                  </div>
                </div>

                {/* KIDS STORYBOOK & COLORING/ACTIVITY ARTWORK UPLOADER */}
                {(project.genre === 'kids-storybook' || project.genre === 'coloring-activity') && (
                  <div className="rounded-xl bg-[#0A1128]/80 border border-[#D4AF37]/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-300">
                      <strong className="text-[#D4AF37] block">
                        {project.genre === 'coloring-activity' ? 'Coloring / Activity Line-Art Image' : 'Storybook Page Illustration'}
                      </strong>
                      <span>{activeSection.imageDataUrl ? 'Artwork attached & sized for print' : 'Upload PNG or JPG artwork for this page'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => sectionImgRef.current?.click()}
                        className="px-3.5 py-2 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] font-montserrat font-bold text-xs cursor-pointer"
                      >
                        {activeSection.imageDataUrl ? 'Replace Art' : '+ Upload Page Art'}
                      </button>
                      {activeSection.imageDataUrl && (
                        <button
                          type="button"
                          onClick={() => updateSection({ imageDataUrl: undefined })}
                          className="px-3 py-2 rounded-full bg-white/10 hover:bg-rose-500/20 text-xs text-slate-200 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {project.genre === 'cookbook' ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <input type="text" value={activeSection.prepTime || ''} onChange={(e) => updateSection({ prepTime: e.target.value })} placeholder="Prep (15m)" className="px-3 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white" />
                      <input type="text" value={activeSection.cookTime || ''} onChange={(e) => updateSection({ cookTime: e.target.value })} placeholder="Cook (35m)" className="px-3 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white" />
                      <input type="text" value={activeSection.servings || ''} onChange={(e) => updateSection({ servings: e.target.value })} placeholder="Serves (4)" className="px-3 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white" />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <input type="text" value={activeSection.body} onChange={(e) => updateSection({ body: e.target.value })} placeholder="Short warm recipe description..." className="flex-1 px-3 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-slate-200" />
                      <button type="button" onClick={() => sectionImgRef.current?.click()} className="px-3 py-2 rounded-xl bg-[#0A1128] border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold shrink-0 cursor-pointer">
                        {activeSection.imageDataUrl ? 'Change Photo' : '+ Dish Photo'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-montserrat font-bold uppercase tracking-wider text-[#D4AF37] mb-1">Ingredients (one per line)</label>
                        <textarea rows={8} value={activeSection.ingredients || ''} onChange={(e) => updateSection({ ingredients: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white leading-relaxed" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-montserrat font-bold uppercase tracking-wider text-[#D4AF37] mb-1">Instructions (one step per line)</label>
                        <textarea rows={8} value={activeSection.steps || ''} onChange={(e) => updateSection({ steps: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white leading-relaxed" />
                      </div>
                    </div>
                    <input type="text" value={activeSection.chefNotes || ''} onChange={(e) => updateSection({ chefNotes: e.target.value })} placeholder="Optional Chef's Note or Serving Tip..." className="w-full px-3.5 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs italic text-slate-200" />
                  </div>
                ) : project.genre === 'coloring-activity' ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-montserrat font-bold uppercase tracking-wider text-slate-300 mb-1">
                        Top Page Caption / Encouragement
                      </label>
                      <textarea rows={3} value={activeSection.body} onChange={(e) => updateSection({ body: e.target.value })} placeholder="Short encouraging caption or Bible verse above the coloring frame..." className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white leading-relaxed" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-montserrat font-bold uppercase tracking-wider text-[#D4AF37] mb-1">
                        Bottom Activity Prompt / Tracing Question (adds 2 kid writing lines)
                      </label>
                      <textarea rows={3} value={activeSection.activityPrompt || ''} onChange={(e) => updateSection({ activityPrompt: e.target.value })} placeholder="Optional activity question or puzzle prompt below the coloring art..." className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white leading-relaxed" />
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-[10px] font-montserrat font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Optional Epigraph / Opening Quote
                      </label>
                      <input
                        type="text"
                        value={activeSection.epigraph || ''}
                        onChange={(e) => updateSection({ epigraph: e.target.value })}
                        placeholder="Optional italic opening quote..."
                        className="w-full px-3.5 py-2 rounded-xl bg-[#0A1128] border border-white/10 focus:border-[#D4AF37] outline-none text-xs italic text-slate-200"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[10px] font-montserrat font-bold uppercase tracking-wider text-[#D4AF37]">
                          {project.genre === 'poetry'
                            ? `Stanzas & Verse (${metrics.stanzaCount} stanzas — Stanza-Keep Active)`
                            : project.genre === 'kids-storybook'
                              ? 'Storybook Text (Large Kid-Friendly Print Type)'
                              : 'Chapter Prose (use *** for scene breaks)'}
                        </label>
                        {project.genre === 'novel' && (
                          <button
                            type="button"
                            onClick={() => updateSection({ body: `${activeSection.body.trimEnd()}\n\n***\n\n` })}
                            className="text-[10px] font-montserrat font-bold text-[#D4AF37] hover:underline cursor-pointer"
                          >
                            + Scene Break
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={project.genre === 'kids-storybook' ? 10 : 15}
                        value={activeSection.body}
                        onChange={(e) => updateSection({ body: e.target.value })}
                        placeholder={
                          project.genre === 'poetry'
                            ? 'Write stanza lines here...\nPress Enter once for next line.\nPress Enter twice for a clean stanza break (never split across pages!).'
                            : 'Write paragraphs separated by a blank line...'
                        }
                        className="w-full px-4 py-3.5 rounded-xl bg-[#0A1128] border border-white/15 focus:border-[#D4AF37] outline-none text-sm text-white leading-relaxed resize-y"
                      />
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          {/* Right Real-Time Print Page Preview */}
          <div className="lg:col-span-4 rounded-2xl bg-[#111B36] border border-[#D4AF37]/25 p-5 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3">
              <span className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#D4AF37] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                Live Page ({trimSpec.widthIn}" × {trimSpec.heightIn}")
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-[9px] font-montserrat font-bold">
                {project.genre === 'poetry' ? 'STANZA-KEEP ON' : project.genre === 'coloring-activity' && project.coloringOptions?.singleSidedBlankBacks ? '1-SIDED SAFE' : 'NEW PAGE / CH'}
              </span>
            </div>

            <div
              className={`w-full max-w-[330px] bg-[#FAF9F6] text-[#111827] rounded-sm shadow-2xl border border-slate-300 p-5 flex flex-col justify-between overflow-hidden ${previewFontClass}`}
              style={{ aspectRatio: `${trimSpec.widthIn} / ${trimSpec.heightIn}` }}
            >
              <div className={`overflow-y-auto pr-1 flex-1 ${project.genre === 'coloring-activity' && project.coloringOptions?.showPageBorder ? 'border-2 border-[#0A1128] p-3' : ''}`}>
                {project.runningHeaders && project.genre !== 'coloring-activity' && project.genre !== 'kids-storybook' && (
                  <div className="text-[8px] font-montserrat tracking-[0.2em] uppercase text-slate-400 text-center mb-3">
                    {project.title}
                  </div>
                )}

                {activeSection && (
                  <>
                    <h4 className={`font-bold text-[#0A1128] ${project.genre === 'cookbook' ? 'text-left text-base' : 'text-center text-sm sm:text-base'} mt-1`}>
                      {activeSection.title}
                    </h4>
                    {activeSection.subtitle && (
                      <p className={`italic text-[10.5px] text-slate-500 ${project.genre === 'cookbook' ? 'text-left' : 'text-center'} mt-0.5`}>
                        {activeSection.subtitle}
                      </p>
                    )}
                    {project.genre !== 'coloring-activity' && (
                      <div className={`h-px bg-[#D4AF37] my-2.5 ${project.genre === 'cookbook' ? 'w-full' : 'w-10 mx-auto'}`} />
                    )}

                    {activeSection.epigraph && (
                      <p className="italic text-[10px] text-slate-500 text-center mb-3 px-2">{activeSection.epigraph}</p>
                    )}

                    {project.genre === 'poetry' && (
                      <div className={project.poetryOptions.alignment === 'center' ? 'text-center' : project.poetryOptions.alignment === 'optical-center' ? 'w-fit mx-auto text-left' : 'text-left'}>
                        {(activeSection.body || '').replace(/\r\n/g, '\n').split(/\n\s*\n/).filter((st) => st.trim()).map((stanza, idx) => (
                          <div key={idx} className="mb-3 text-[11px] leading-[1.45] whitespace-pre-wrap">{stanza}</div>
                        ))}
                      </div>
                    )}

                    {project.genre === 'kids-storybook' && (
                      <div className="space-y-3">
                        {activeSection.imageDataUrl ? (
                          <img src={activeSection.imageDataUrl} alt="Story art" className="w-full h-36 object-contain rounded bg-white border border-slate-200" />
                        ) : (
                          <div className="w-full h-28 rounded border border-dashed border-[#D4AF37]/60 bg-amber-50/40 flex items-center justify-center text-[10px] italic text-slate-500">
                            Illustration Frame (Upload in Editor)
                          </div>
                        )}
                        <div className="space-y-2 text-[12px] leading-[1.55] text-slate-800">
                          {(activeSection.body || '').split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
                        </div>
                      </div>
                    )}

                    {project.genre === 'coloring-activity' && (
                      <div className="space-y-2.5 mt-2">
                        {activeSection.body && <p className="text-[10px] italic text-center text-slate-600">{activeSection.body}</p>}
                        {activeSection.imageDataUrl ? (
                          <img src={activeSection.imageDataUrl} alt="Coloring art" className="w-full h-44 object-contain bg-white" />
                        ) : (
                          <div className="w-full h-40 border border-slate-300 bg-white flex items-center justify-center text-[10px] italic text-slate-400">
                            Coloring / Maze Artwork Area
                          </div>
                        )}
                        {activeSection.activityPrompt && (
                          <div className="pt-1 space-y-2">
                            <p className="text-[10px] font-bold text-[#0A1128]">{activeSection.activityPrompt}</p>
                            <div className="h-3 border-b border-slate-400" />
                            <div className="h-3 border-b border-slate-400" />
                          </div>
                        )}
                      </div>
                    )}

                    {project.genre === 'novel' && (
                      <div className="space-y-1 text-[11px] leading-[1.48] text-slate-800">
                        {(activeSection.body || '').replace(/\r\n/g, '\n').split(/\n\s*\n/).filter((p) => p.trim()).map((para, idx) =>
                          /^(\*\s*\*\s*\*|---|###)$/.test(para.trim()) ? (
                            <div key={idx} className="text-center text-[#B38F1D] py-2 text-xs tracking-widest">{project.novelOptions.sceneBreakSymbol}</div>
                          ) : (
                            <p key={idx} className={idx === 0 ? '' : 'indent-5'}>
                              {idx === 0 && project.novelOptions.dropCaps ? (
                                <>
                                  <span className="float-left text-3xl leading-[0.82] font-bold text-[#B38F1D] pr-1.5 pt-0.5">{para.trim()[0]}</span>
                                  {para.trim().slice(1)}
                                </>
                              ) : para}
                            </p>
                          )
                        )}
                      </div>
                    )}

                    {project.genre === 'cookbook' && (
                      <div className="space-y-2.5 text-[10px]">
                        <div className="bg-[#F2EFE7] border border-[#E2DAC4] px-2.5 py-1 text-[8.5px] font-montserrat font-bold text-slate-700 text-center">
                          PREP {activeSection.prepTime || '—'} • COOK {activeSection.cookTime || '—'} • SERVES {activeSection.servings || '—'}
                        </div>
                        {activeSection.imageDataUrl && <img src={activeSection.imageDataUrl} alt="Dish" className="w-full h-24 object-cover rounded" />}
                        {activeSection.body && <p className="italic text-slate-600">{activeSection.body}</p>}
                        <div className="grid grid-cols-12 gap-2.5 pt-1">
                          <div className="col-span-5 space-y-1">
                            <div className="font-montserrat font-bold text-[8.5px] text-[#B38F1D] uppercase">Ingredients</div>
                            {(activeSection.ingredients || '').split('\n').filter(Boolean).map((l, i) => <div key={i} className="leading-snug">• {l}</div>)}
                          </div>
                          <div className="col-span-7 space-y-1">
                            <div className="font-montserrat font-bold text-[8.5px] text-[#B38F1D] uppercase">Method</div>
                            {(activeSection.steps || '').split('\n').filter(Boolean).map((l, i) => <div key={i} className="leading-snug"><strong>{i + 1}.</strong> {l}</div>)}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {project.pageNumbers && (
                <div className="text-[9px] text-slate-400 text-center pt-2 border-t border-slate-200/60">1</div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('export')}
              className="mt-4 w-full py-2.5 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] font-montserrat font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Proceed to Export Print PDF & EPUB →
            </button>
          </div>
        </div>
      )}

      {/* =======================================================
          TAB 2: TRIM SIZE, TOC, GENRE TYPOGRAPHY & AUTHOR BIO URLS
         ======================================================= */}
      {activeTab === 'layout' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-[#162347]/90 border border-white/10 p-6 space-y-5">
            <div>
              <p className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#D4AF37]">
                Worldwide Print Compatibility (8 Global Trim Sizes)
              </p>
              <h3 className="font-serif-editorial text-2xl font-bold text-white mt-1">
                Book Trim Size, Binding & Paper
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TRIM_SIZES.map((t) => {
                const isRec = t.recommendedFor.includes(project.genre);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setProject({ ...project, trimSize: t.id })}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      project.trimSize === t.id
                        ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                        : 'bg-[#0A1128]/70 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-montserrat font-bold">{t.widthIn}" × {t.heightIn}"</span>
                      {isRec && <span className="text-[9px] px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-bold">RECOMMENDED</span>}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">{t.note}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-montserrat font-bold uppercase tracking-wider text-slate-300 mb-1.5">Default Binding</label>
                <div className="flex gap-2">
                  {(['paperback', 'hardcover'] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setProject({ ...project, binding: b })}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-montserrat font-bold capitalize border cursor-pointer ${
                        project.binding === b ? 'bg-[#D4AF37] text-[#0A1128] border-[#D4AF37]' : 'bg-[#0A1128] text-slate-300 border-white/10'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-montserrat font-bold uppercase tracking-wider text-slate-300 mb-1.5">Paper Stock (Spine Math)</label>
                <select
                  value={project.paperStock}
                  onChange={(e) => setProject({ ...project, paperStock: e.target.value as any })}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white"
                >
                  <option value="cream">Cream 55lb (0.0025"/pg)</option>
                  <option value="white">White 55lb (0.00225"/pg)</option>
                  <option value="color">Premium Color 70lb (0.00235"/pg)</option>
                </select>
              </div>
            </div>

            {/* Genre-Specific Typography & Bleed Rules */}
            <div className="rounded-xl bg-[#0A1128]/70 border border-[#D4AF37]/25 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-montserrat font-bold uppercase tracking-widest text-[#D4AF37]">
                  Genre Layout Rules
                </span>
                <span className="text-[10px] font-montserrat font-bold text-emerald-300">
                  ✓ Every Title Starts New Page
                </span>
              </div>

              {project.genre === 'poetry' && (
                <div className="space-y-3 text-xs">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span><strong>Keep Stanzas Together</strong> (never split a stanza across pages)</span>
                    <input type="checkbox" checked={project.poetryOptions.keepStanzasTogether} onChange={(e) => setProject({ ...project, poetryOptions: { ...project.poetryOptions, keepStanzasTogether: e.target.checked } })} className="accent-[#D4AF37] w-4 h-4" />
                  </label>
                  <div className="flex items-center justify-between gap-2">
                    <span>Verse Alignment:</span>
                    <select
                      value={project.poetryOptions.alignment}
                      onChange={(e) => setProject({ ...project, poetryOptions: { ...project.poetryOptions, alignment: e.target.value as any } })}
                      className="px-3 py-1.5 rounded-lg bg-[#162347] border border-white/15 text-xs text-white"
                    >
                      <option value="optical-center">Optical Center Block (Recommended)</option>
                      <option value="left">Flush Left</option>
                      <option value="center">Centered Lines</option>
                    </select>
                  </div>
                </div>
              )}

              {project.genre === 'coloring-activity' && (
                <div className="space-y-3 text-xs">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span><strong>Single-Sided Blank Back Pages</strong> (stops markers bleeding through!)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(project.coloringOptions?.singleSidedBlankBacks)}
                      onChange={(e) => setProject({ ...project, coloringOptions: { ...(project.coloringOptions || { showPageBorder: true }), singleSidedBlankBacks: e.target.checked } })}
                      className="accent-[#D4AF37] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span><strong>Crisp Printable Page Border</strong> around coloring sheets</span>
                    <input
                      type="checkbox"
                      checked={Boolean(project.coloringOptions?.showPageBorder)}
                      onChange={(e) => setProject({ ...project, coloringOptions: { ...(project.coloringOptions || { singleSidedBlankBacks: true }), showPageBorder: e.target.checked } })}
                      className="accent-[#D4AF37] w-4 h-4"
                    />
                  </label>
                </div>
              )}

              {project.genre === 'novel' && (
                <div className="space-y-3 text-xs">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span><strong>Editorial Drop Caps</strong> on chapter opening paragraph</span>
                    <input type="checkbox" checked={project.novelOptions.dropCaps} onChange={(e) => setProject({ ...project, novelOptions: { ...project.novelOptions, dropCaps: e.target.checked } })} className="accent-[#D4AF37] w-4 h-4" />
                  </label>
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span><strong>Start Chapters on Right-Hand (Recto) Page</strong></span>
                    <input type="checkbox" checked={project.novelOptions.startChaptersOnRecto} onChange={(e) => setProject({ ...project, novelOptions: { ...project.novelOptions, startChaptersOnRecto: e.target.checked } })} className="accent-[#D4AF37] w-4 h-4" />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">Font Size ({project.fontSizePt}pt)</label>
                  <input type="range" min={10} max={16} step={0.5} value={project.fontSizePt} onChange={(e) => setProject({ ...project, fontSizePt: Number(e.target.value) })} className="w-full accent-[#D4AF37]" />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">Typography Family</label>
                  <select value={project.fontStyle} onChange={(e) => setProject({ ...project, fontStyle: e.target.value as any })} className="w-full px-2.5 py-1.5 rounded-lg bg-[#162347] border border-white/15 text-xs text-white">
                    <option value="serif-classic">Classic Book Serif (Garamond / Times)</option>
                    <option value="serif-editorial">Editorial Serif (Lora)</option>
                    <option value="sans-modern">Clean Modern Sans (Helvetica)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Front & Back Matter Builder */}
          <div className="rounded-2xl bg-[#162347]/90 border border-white/10 p-6 space-y-4">
            <div>
              <p className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#D4AF37]">
                Bookstore-Standard Pages
              </p>
              <h3 className="font-serif-editorial text-2xl font-bold text-white mt-1">
                Table of Contents, ISBN &amp; About the Author
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { key: 'includeHalfTitle', label: 'Half-Title Page' },
                { key: 'includeTitlePage', label: 'Full Title Page' },
                { key: 'includeCopyright', label: 'Copyright & ISBN Page' },
                { key: 'includeToc', label: 'Table of Contents (PDF + EPUB)' }
              ].map((item) => (
                <label key={item.key} className="flex items-center gap-2 p-2.5 rounded-xl bg-[#0A1128]/70 border border-white/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={(project.frontMatter as any)[item.key]}
                    onChange={(e) => setProject({ ...project, frontMatter: { ...project.frontMatter, [item.key]: e.target.checked } })}
                    className="accent-[#D4AF37]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-montserrat font-bold uppercase text-slate-400 mb-1">Book Subtitle</label>
                <input type="text" value={project.subtitle} onChange={(e) => setProject({ ...project, subtitle: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] font-montserrat font-bold uppercase text-slate-400 mb-1">Imprint / Publisher Name</label>
                <input type="text" value={project.frontMatter.publisherName} onChange={(e) => setProject({ ...project, frontMatter: { ...project.frontMatter, publisherName: e.target.value } })} className="w-full px-3 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Paperback ISBN</label>
                <input type="text" value={project.frontMatter.isbnPaperback} onChange={(e) => setProject({ ...project, frontMatter: { ...project.frontMatter, isbnPaperback: e.target.value } })} placeholder="Optional" className="w-full px-2.5 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Hardcover ISBN</label>
                <input type="text" value={project.frontMatter.isbnHardcover} onChange={(e) => setProject({ ...project, frontMatter: { ...project.frontMatter, isbnHardcover: e.target.value } })} placeholder="Optional" className="w-full px-2.5 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">eBook ISBN</label>
                <input type="text" value={project.frontMatter.isbnEbook} onChange={(e) => setProject({ ...project, frontMatter: { ...project.frontMatter, isbnEbook: e.target.value } })} placeholder="Optional" className="w-full px-2.5 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white" />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-montserrat font-bold uppercase text-slate-400 mb-1">Dedication Page (leave blank to omit)</label>
              <input type="text" value={project.frontMatter.dedication} onChange={(e) => setProject({ ...project, frontMatter: { ...project.frontMatter, dedication: e.target.value } })} className="w-full px-3.5 py-2 rounded-xl bg-[#0A1128] border border-white/15 text-xs italic text-white" />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-[10px] font-montserrat font-bold uppercase text-[#D4AF37]">
                  About the Author &amp; Website Directory (Clickable in EPUB!)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setProject({
                      ...project,
                      backMatter: {
                        aboutAuthor: CHRISTINE_DEFAULT_AUTHOR_BIO,
                        alsoBy: CHRISTINE_DEFAULT_ALSO_BY
                      }
                    });
                    notify('ok', 'Inserted Christine A.’s full author bio & live website URLs!');
                  }}
                  className="text-[10px] font-montserrat font-bold text-[#D4AF37] hover:underline cursor-pointer"
                >
                  ✨ Insert Christine A. Bio &amp; All URLs
                </button>
              </div>
              <textarea
                rows={7}
                value={project.backMatter.aboutAuthor}
                onChange={(e) => setProject({ ...project, backMatter: { ...project.backMatter, aboutAuthor: e.target.value } })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white leading-relaxed"
              />
            </div>
          </div>
        </div>
      )}

      {/* =======================================================
          TAB 3: FULL-WRAP COVER MAKER (300 DPI + AUTO SPINE)
         ======================================================= */}
      {activeTab === 'cover' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl bg-[#162347]/90 border border-white/10 p-6 space-y-4">
            <div>
              <p className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#D4AF37]">
                300 DPI Print & eBook Cover Designer
              </p>
              <h3 className="font-serif-editorial text-2xl font-bold text-white mt-1">
                Full-Wrap Cover Studio
              </h3>
            </div>

            <div>
              <label className="block text-[10px] font-montserrat font-bold uppercase text-slate-400 mb-2">Editorial Palette Presets</label>
              <div className="grid grid-cols-2 gap-2">
                {COVER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProject({ ...project, cover: { ...project.cover, template: p.id, bgColor: p.bg, accentColor: p.accent, textColor: p.text } })}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 text-xs cursor-pointer ${
                      project.cover.template === p.id ? 'border-[#D4AF37] bg-[#0A1128]' : 'border-white/10 bg-[#0A1128]/60'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full border border-white/30 shrink-0" style={{ background: p.bg }} />
                    <span className="font-semibold text-white">{p.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => coverImgRef.current?.click()}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] font-montserrat font-bold text-xs cursor-pointer"
              >
                {project.cover.frontImageDataUrl ? 'Replace Front Cover Image' : 'Upload Front Cover Art (JPG/PNG)'}
              </button>
              {project.cover.frontImageDataUrl && (
                <button
                  type="button"
                  onClick={() => setProject({ ...project, cover: { ...project.cover, frontImageDataUrl: undefined } })}
                  className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-rose-500/20 text-xs text-slate-200 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Background</label>
                <input type="color" value={project.cover.bgColor} onChange={(e) => setProject({ ...project, cover: { ...project.cover, bgColor: e.target.value } })} className="w-full h-9 rounded-lg bg-[#0A1128] border border-white/15 cursor-pointer" />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Accent / Gold</label>
                <input type="color" value={project.cover.accentColor} onChange={(e) => setProject({ ...project, cover: { ...project.cover, accentColor: e.target.value } })} className="w-full h-9 rounded-lg bg-[#0A1128] border border-white/15 cursor-pointer" />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Title Text</label>
                <input type="color" value={project.cover.textColor} onChange={(e) => setProject({ ...project, cover: { ...project.cover, textColor: e.target.value } })} className="w-full h-9 rounded-lg bg-[#0A1128] border border-white/15 cursor-pointer" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-montserrat font-bold uppercase text-[#D4AF37]">Back-Cover Blurb</label>
                <button
                  type="button"
                  onClick={handleGenerateBlurb}
                  disabled={aiBlurbLoading}
                  className="inline-flex items-center gap-1 text-[10px] font-montserrat font-bold text-[#D4AF37] hover:underline cursor-pointer"
                >
                  <Sparkles className={`w-3 h-3 ${aiBlurbLoading ? 'animate-spin' : ''}`} />
                  {aiBlurbLoading ? 'Writing...' : 'AI Write Blurb'}
                </button>
              </div>
              <textarea
                rows={4}
                value={project.cover.backBlurb}
                onChange={(e) => setProject({ ...project, cover: { ...project.cover, backBlurb: e.target.value } })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A1128] border border-white/15 text-xs text-white leading-relaxed"
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={project.cover.showBarcodeBox} onChange={(e) => setProject({ ...project, cover: { ...project.cover, showBarcodeBox: e.target.checked } })} className="accent-[#D4AF37]" />
                <span>Show ISBN Barcode Safe Zone</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showCoverGuides} onChange={(e) => setShowCoverGuides(e.target.checked)} className="accent-[#D4AF37]" />
                <span>Trim/Spine Guides</span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-[#111B36] border border-[#D4AF37]/25 p-6 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="text-xs font-montserrat font-bold text-[#D4AF37]">
                Full-Wrap Blueprint ({metrics.wrapDims.totalWidthIn}" × {metrics.wrapDims.totalHeightIn}" incl. {metrics.wrapDims.bleedIn}" bleed)
              </div>
              <span className="text-[11px] text-slate-300">
                Auto Spine: <strong className="text-white">{metrics.wrapDims.spineIn}"</strong> ({metrics.wrapDims.spineTextAllowed ? 'Spine Text Active' : 'Under 79p — Spine Clean'})
              </span>
            </div>

            <div className="w-full overflow-x-auto py-2">
              <div
                className="mx-auto rounded shadow-2xl overflow-hidden grid relative border border-white/15"
                style={{
                  backgroundColor: project.cover.bgColor,
                  color: project.cover.textColor,
                  gridTemplateColumns: '1fr 34px 1fr',
                  minHeight: '360px',
                  maxWidth: '640px'
                }}
              >
                <div className={`p-5 sm:p-6 flex flex-col justify-between relative ${showCoverGuides ? 'border-r border-dashed border-[#D4AF37]/50' : ''}`}>
                  <div>
                    <div className="font-serif-editorial font-bold text-sm text-center mb-1.5" style={{ color: project.cover.accentColor }}>
                      {project.title}
                    </div>
                    <div className="w-8 h-0.5 mx-auto mb-3" style={{ backgroundColor: project.cover.accentColor }} />
                    <p className="text-[10px] sm:text-[11px] leading-relaxed whitespace-pre-line opacity-90">
                      {project.cover.backBlurb}
                    </p>
                  </div>
                  <div className="flex items-end justify-between gap-2 pt-4">
                    <p className="text-[9px] italic opacity-80 max-w-[58%]" style={{ color: project.cover.accentColor }}>
                      {project.cover.authorBioShort}
                    </p>
                    {project.cover.showBarcodeBox && (
                      <div className="w-20 h-11 bg-white text-slate-500 text-[7px] font-montserrat font-bold flex items-center justify-center text-center px-1 shrink-0">
                        ISBN BARCODE
                      </div>
                    )}
                  </div>
                </div>

                <div className={`flex items-center justify-center bg-black/15 ${showCoverGuides ? 'border-r border-dashed border-[#D4AF37]/50' : ''}`}>
                  {metrics.wrapDims.spineTextAllowed ? (
                    <span className="font-serif-editorial text-[10px] font-bold tracking-wider whitespace-nowrap" style={{ writingMode: 'vertical-rl', color: project.cover.accentColor }}>
                      {project.title} • {project.author}
                    </span>
                  ) : (
                    <span className="text-[8px] opacity-40" style={{ writingMode: 'vertical-rl' }}>SPINE</span>
                  )}
                </div>

                <div className="relative p-5 sm:p-6 flex flex-col items-center justify-between text-center overflow-hidden">
                  {project.cover.frontImageDataUrl && (
                    <>
                      <img src={project.cover.frontImageDataUrl} alt="Cover art" className="absolute inset-0 w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-b from-[#0A1128]/70 via-[#0A1128]/20 to-[#0A1128]/75" />
                    </>
                  )}
                  <div className="relative z-10 w-full pt-3">
                    <div className="font-montserrat text-[8px] font-bold uppercase tracking-[0.22em] mb-3" style={{ color: project.cover.accentColor }}>
                      {project.genre === 'poetry' ? 'A COLLECTION OF POETRY' : project.genre === 'cookbook' ? 'A CULINARY EDITION' : project.genre === 'kids-storybook' ? 'CHILDREN’S STORYBOOK' : project.genre === 'coloring-activity' ? 'COLORING & ACTIVITY BOOK' : project.frontMatter.publisherName || 'CSA PRESS EDITION'}
                    </div>
                    <div className="font-serif-editorial text-xl sm:text-2xl font-bold leading-tight mb-2.5">{project.title}</div>
                    <div className="w-10 h-0.5 mx-auto mb-2.5" style={{ backgroundColor: project.cover.accentColor }} />
                    {project.subtitle && <div className="font-serif-editorial italic text-xs opacity-90">{project.subtitle}</div>}
                  </div>
                  <div className="relative z-10 pb-2 font-montserrat text-[11px] font-bold tracking-[0.18em] uppercase" style={{ color: project.cover.accentColor }}>
                    {project.author}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5 justify-end">
              <button type="button" onClick={handleExportEbookCover} disabled={Boolean(exporting)} className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white text-xs font-montserrat font-bold cursor-pointer">
                {exporting === 'cover-ebook' ? 'Rendering...' : 'Download eBook Cover JPG'}
              </button>
              <button type="button" onClick={() => handleExportFullWrapCover(project.binding)} disabled={Boolean(exporting)} className="px-5 py-2.5 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] text-xs font-montserrat font-bold cursor-pointer">
                {exporting?.startsWith('cover-') ? 'Compiling 300 DPI PDF...' : `Export 300 DPI ${project.binding === 'hardcover' ? 'Hardcover' : 'Paperback'} Wrap PDF`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =======================================================
          TAB 4: ALL 4 MARKETPLACE-READY EXPORTS
         ======================================================= */}
      {activeTab === 'export' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-[#162347] border border-[#D4AF37]/35 p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-[10px] font-montserrat uppercase tracking-wider text-slate-400">Worldwide Trim</div>
              <div className="font-serif-editorial text-xl font-bold text-white mt-0.5">{trimSpec.widthIn}" × {trimSpec.heightIn}"</div>
            </div>
            <div>
              <div className="text-[10px] font-montserrat uppercase tracking-wider text-slate-400">Dynamic Mirror Gutter</div>
              <div className="font-serif-editorial text-xl font-bold text-[#D4AF37] mt-0.5">{metrics.gutterIn}" inside</div>
            </div>
            <div>
              <div className="text-[10px] font-montserrat uppercase tracking-wider text-slate-400">Auto Spine Width</div>
              <div className="font-serif-editorial text-xl font-bold text-white mt-0.5">{metrics.wrapDims.spineIn}"</div>
            </div>
            <div>
              <div className="text-[10px] font-montserrat uppercase tracking-wider text-slate-400">Page Break &amp; TOC</div>
              <div className="font-serif-editorial text-base font-bold text-emerald-300 mt-0.5 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                New Page + TOC
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-[#111B36] border border-white/10 hover:border-[#D4AF37]/45 p-6 flex flex-col justify-between transition">
              <div>
                <span className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#D4AF37]">Export 1 • Print Paperback</span>
                <h4 className="font-serif-editorial text-2xl font-bold text-white mt-1 mb-2">Paperback Interior PDF</h4>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Vector print-ready interior PDF formatted to <strong>{trimSpec.widthIn}" × {trimSpec.heightIn}"</strong> with dynamic mirror gutters, dotted Table of Contents, fresh page per chapter/title, and {project.genre === 'poetry' ? 'true Stanza-Keep pagination' : project.genre === 'coloring-activity' ? 'single-sided bleed-protection backs' : 'bookstore typography'}.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={() => handleExportPdf('paperback', false)} disabled={Boolean(exporting)} className="flex-1 py-3 px-4 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] font-montserrat font-bold text-xs uppercase tracking-wider cursor-pointer">
                  {exporting === 'paperback' ? 'Compiling PDF...' : pass?.isPaid ? 'Download Full Paperback PDF' : 'Unlock Full Paperback PDF'}
                </button>
                <button type="button" onClick={() => handleExportPdf('paperback', true)} disabled={Boolean(exporting)} className="py-3 px-4 rounded-full bg-white/10 hover:bg-white/15 text-slate-200 font-montserrat font-semibold text-xs cursor-pointer">
                  {exporting === 'sample' ? '...' : 'Free Sample'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#111B36] border border-white/10 hover:border-[#D4AF37]/45 p-6 flex flex-col justify-between transition">
              <div>
                <span className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#4A90E2]">Export 2 • Print Hardcover</span>
                <h4 className="font-serif-editorial text-2xl font-bold text-white mt-1 mb-2">Hardcover Interior PDF</h4>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Compiled with hardcover safety margins, deeper inside gutter ({calculateGutterInches(metrics.estInteriorPages, 'hardcover')}"), Table of Contents, and guaranteed new page per main title.
                  {!trimSpec.hardcoverSupported && (
                    <span className="block text-[#D4AF37] mt-1.5">
                      Tip: For global Hardcover, pick 5.5"×8.5", 6"×9", 7"×10", 8"×10", 8.5"×8.5", or 8.5"×11" in Tab 2.
                    </span>
                  )}
                </p>
              </div>
              <button type="button" onClick={() => handleExportPdf('hardcover', false)} disabled={Boolean(exporting)} className="w-full py-3 px-4 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] font-montserrat font-bold text-xs uppercase tracking-wider cursor-pointer">
                {exporting === 'hardcover' ? 'Compiling Hardcover PDF...' : pass?.isPaid ? 'Download Full Hardcover PDF' : 'Unlock Hardcover PDF'}
              </button>
            </div>

            <div className="rounded-2xl bg-[#111B36] border border-white/10 hover:border-[#D4AF37]/45 p-6 flex flex-col justify-between transition">
              <div>
                <span className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#6B8E7B]">Export 3 • Reflowable eBook</span>
                <h4 className="font-serif-editorial text-2xl font-bold text-white mt-1 mb-2">Marketplace-Ready EPUB 3 (.epub)</h4>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Spec-compliant EPUB 3.0 + NCX with <strong>visible clickable Table of Contents page</strong>, guaranteed page break per chapter/title, embedded cover &amp; artwork, clickable author URLs, and Poetry Stanza-Keep CSS.
                </p>
              </div>
              <button type="button" onClick={handleExportEpub} disabled={Boolean(exporting)} className="w-full py-3 px-4 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] font-montserrat font-bold text-xs uppercase tracking-wider cursor-pointer">
                {exporting === 'epub' ? 'Packaging EPUB 3...' : pass?.isPaid ? 'Download Ready .epub eBook' : 'Unlock EPUB 3 Export'}
              </button>
            </div>

            <div className="rounded-2xl bg-[#111B36] border border-white/10 hover:border-[#D4AF37]/45 p-6 flex flex-col justify-between transition">
              <div>
                <span className="text-[10px] font-montserrat font-bold uppercase tracking-widest text-[#D4AF37]">Export 4 • Full-Wrap Print & eBook Cover</span>
                <h4 className="font-serif-editorial text-2xl font-bold text-white mt-1 mb-2">300 DPI Full-Wrap Cover PDF</h4>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Front + Auto-Calculated Spine ({metrics.wrapDims.spineIn}") + Back Cover + bleed compiled into an exact-dimension 300 DPI Print PDF, plus standalone 1600×2560 eBook Front Cover JPG.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button type="button" onClick={() => handleExportFullWrapCover('paperback')} disabled={Boolean(exporting)} className="py-2.5 px-3 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] font-montserrat font-bold text-[11px] cursor-pointer">
                  {exporting === 'cover-paperback' ? '...' : 'Paperback Wrap'}
                </button>
                <button type="button" onClick={() => handleExportFullWrapCover('hardcover')} disabled={Boolean(exporting)} className="py-2.5 px-3 rounded-full bg-white/10 hover:bg-[#D4AF37] text-white hover:text-[#0A1128] font-montserrat font-bold text-[11px] transition cursor-pointer">
                  {exporting === 'cover-hardcover' ? '...' : 'Hardcover Wrap'}
                </button>
                <button type="button" onClick={handleExportEbookCover} disabled={Boolean(exporting)} className="py-2.5 px-3 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 font-montserrat font-semibold text-[11px] cursor-pointer">
                  {exporting === 'cover-ebook' ? '...' : 'eBook JPG'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SMART PASTE MODAL */}
      {showPasteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1128]/85 backdrop-blur-sm" onClick={() => setShowPasteModal(false)}>
          <div className="relative w-full max-w-xl rounded-2xl bg-[#0F1A36] border border-[#D4AF37]/40 p-6 sm:p-8 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setShowPasteModal(false)} className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            <h3 className="font-serif-editorial text-2xl font-bold mb-2">Smart Paste Full Manuscript</h3>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
              Separate chapters/poems/stories with <strong># Title</strong>, <strong>Chapter 1</strong>, <strong>Poem 1</strong>, or <strong>3 blank lines</strong> — each one will become its own section and start on a fresh page!
            </p>
            <textarea
              rows={10}
              value={rawPasteText}
              onChange={(e) => setRawPasteText(e.target.value)}
              placeholder="Paste your manuscript here..."
              className="w-full px-4 py-3 rounded-xl bg-[#0A1128] border border-white/15 focus:border-[#D4AF37] outline-none text-xs text-white mb-4"
            />
            <div className="flex justify-end gap-2.5">
              <button type="button" onClick={() => setShowPasteModal(false)} className="px-4 py-2 rounded-full bg-white/10 text-xs cursor-pointer">Cancel</button>
              <button type="button" onClick={handleSmartPasteApply} className="px-6 py-2 rounded-full bg-[#D4AF37] text-[#0A1128] font-montserrat font-bold text-xs uppercase cursor-pointer">
                Auto-Split Into Book Sections
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UPGRADE & LICENSE UNLOCK MODAL */}
      {showUpgradeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1128]/85 backdrop-blur-sm" onClick={() => setShowUpgradeModal(false)}>
          <div className="relative w-full max-w-lg rounded-2xl bg-[#0F1A36] border border-[#D4AF37]/45 p-6 sm:p-8 shadow-2xl text-white text-center" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setShowUpgradeModal(false)} className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center mx-auto mb-4">
              <Lock className="w-6 h-6" />
            </div>
            <p className="text-[10px] font-montserrat font-bold uppercase tracking-[0.2em] text-[#D4AF37] mb-2">
              Unlock Clean Marketplace Exports
            </p>
            <h3 className="font-serif-editorial text-2xl sm:text-3xl font-bold mb-2">
              Ready to Publish Your Book?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
              Download a free watermarked 2-section sample anytime, or unlock a CSA Press Studio Pass for clean Paperback PDFs, Hardcover PDFs, Valid EPUB 3 eBooks &amp; 300 DPI Full-Wrap Covers.
            </p>
            <div className="space-y-3">
              <button type="button" onClick={() => { setShowUpgradeModal(false); handleExportPdf('paperback', true); }} className="w-full py-3 px-6 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-montserrat font-semibold text-xs cursor-pointer">
                Download Free 2-Section Sample PDF First
              </button>
              <a href="https://csaonlineshop.gumroad.com/l/csapress-single?wanted=true" className="gumroad-button w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] font-montserrat font-bold text-xs uppercase tracking-wider">
                <Layers className="w-4 h-4" />
                <span>Unlock Single Book Pass — $9</span>
              </a>
              <a href="#pricing" onClick={() => setShowUpgradeModal(false)} className="w-full inline-flex items-center justify-center py-2.5 px-6 rounded-full text-xs text-slate-300 hover:text-white underline">
                Compare All 3 Author Plans ($9 / $29 yr / $59 Lifetime)
              </a>
              <button type="button" onClick={() => { setShowUpgradeModal(false); window.dispatchEvent(new CustomEvent('open-press-signin')); }} className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37]/10 font-montserrat font-bold text-xs cursor-pointer">
                <KeyRound className="w-4 h-4" />
                <span>Already Have a Pass or Author Master Key? Unlock Here</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
