import { useState, useRef, useEffect, useCallback } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  Play, PlusCircle, CheckCircle2, Clock, ArrowLeft, Users,
  BookOpen, Trash2, Sparkles, FileText, Video, Image as ImageIcon,
  X, GripVertical, ChevronLeft, ChevronRight, AlignLeft, Upload, ZoomIn, ZoomOut,
} from "lucide-react";
import {
  useGetCourse, useGetCurrentUser, useCreateLesson, useDeleteLesson,
  useEnrollInCourse, useUpdateCourse, useDeleteCourse,
  getGetCourseQueryKey, getGetLessonQueryKey, getListMyEnrollmentsQueryKey,
} from "@workspace/api-client-react";
import { B } from "@/lib/brand";
import { DashboardLayout, Card, Pill, PrimaryButton, GoldButton, inputStyle } from "@/components/DashboardLayout";

type LessonKind = "video" | "reading";

const EMOJI_PRESETS = ["🌙","📖","☪️","✏️","📜","🎓","🕌","📚","🧠","⭐","📝","🔬","🎨","🌍","🕋"];
const COVER_COLORS = [
  "#1B2B5E","#C9A84C","#166534","#be185d","#4338ca","#0f766e","#b45309","#334155",
];

/* ── PDF Slide Player ── */
function PdfSlidePlayer({ pdfUrl, title }: { pdfUrl: string; title?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1.0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const renderTaskRef = useRef<any>(null);

  useEffect(() => {
    if (!pdfUrl) return;
    const scriptId = "pdfjs-script";

    const loadPdf = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (!document.getElementById(scriptId)) {
          await new Promise<void>((res, rej) => {
            const s = document.createElement("script");
            s.id = scriptId;
            s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
            s.onload = () => res();
            s.onerror = () => rej(new Error("Failed to load PDF.js"));
            document.head.appendChild(s);
          });
        }

        const pdfjsLib = (window as any).pdfjsLib;
        if (!pdfjsLib) throw new Error("PDF.js not available");

        pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

        const loadingTask = pdfjsLib.getDocument(pdfUrl);
        const pdf = await loadingTask.promise;
        setPdfDoc(pdf);
        setTotalPages(pdf.numPages);
        setCurrentPage(1);
        setIsLoading(false);
      } catch (err: any) {
        setError(err?.message ?? "Failed to load PDF");
        setIsLoading(false);
      }
    };

    loadPdf();
  }, [pdfUrl]);

  const renderPage = useCallback(async (pageNum: number, doc: any, scl: number) => {
    if (!doc || !canvasRef.current) return;

    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    }

    try {
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: scl });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const buffer = document.createElement("canvas");
      buffer.width = viewport.width;
      buffer.height = viewport.height;
      const bufferCtx = buffer.getContext("2d");
      if (!bufferCtx) return;

      canvas.style.opacity = "0";
      const renderTask = page.render({ canvasContext: bufferCtx, viewport });
      renderTaskRef.current = renderTask;
      await renderTask.promise;
      renderTaskRef.current = null;

      canvas.width = viewport.width;
      canvas.height = viewport.height;
      ctx.drawImage(buffer, 0, 0);
      canvas.style.opacity = "1";
    } catch (err: any) {
      if (err?.name !== "RenderingCancelledException") {
        console.error("Render error:", err);
      }
    }
  }, []);

  useEffect(() => {
    if (pdfDoc) renderPage(currentPage, pdfDoc, scale);
  }, [pdfDoc, currentPage, scale, renderPage]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setCurrentPage((p) => Math.min(p + 1, totalPages));
      } else if (e.key === "ArrowLeft") {
        setCurrentPage((p) => Math.max(p - 1, 1));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [totalPages]);

  const goTo = (page: number) => setCurrentPage(Math.max(1, Math.min(page, totalPages)));

  return (
    <div style={{
      background: "#18202e",
      borderRadius: 18,
      overflow: "hidden",
      boxShadow: "0 8px 40px rgba(0,0,0,.35)",
      display: "flex",
      flexDirection: "column",
      userSelect: "none",
      width: "fit-content",
      maxWidth: "100%",
      margin: "18px auto",
    }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "12px 18px",
        background: "#111827",
        borderBottom: "1px solid rgba(255,255,255,.07)",
        gap: 12,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <FileText size={15} color={B.gold}/>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#fff", opacity: .85 }}>
            {title ?? "PDF Lesson"}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {totalPages > 0 && (
            <span style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,.5)", fontVariantNumeric: "tabular-nums" }}>
              {currentPage} / {totalPages}
            </span>
          )}
          <button onClick={() => setScale((s) => Math.max(.6, s - .2))} style={iconBtnStyle} title="Zoom out"><ZoomOut size={14}/></button>
          <button onClick={() => setScale((s) => Math.min(3, s + .2))} style={iconBtnStyle} title="Zoom in"><ZoomIn size={14}/></button>
        </div>
      </div>

      <div style={{
        flex: 1, overflowY: "auto", overflowX: "auto",
        background: "#1e2535",
        display: "flex", alignItems: "flex-start", justifyContent: "center",
        padding: "18px 14px",
        minHeight: 280,
      }}>
        {isLoading && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, margin: "auto", paddingTop: 60 }}>
            <div style={{ width: 36, height: 36, border: `3px solid ${B.gold}44`, borderTop: `3px solid ${B.gold}`, borderRadius: "50%", animation: "spin 1s linear infinite" }}/>
            <span style={{ color: "rgba(255,255,255,.45)", fontSize: 13 }}>Loading PDF…</span>
          </div>
        )}
        {error && (
          <div style={{ color: "#f87171", fontSize: 14, textAlign: "center", margin: "auto", paddingTop: 60 }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>⚠️</div>
            {error}
          </div>
        )}
        {!isLoading && !error && (
          <canvas ref={canvasRef} style={{
            boxShadow: "0 4px 32px rgba(0,0,0,.5)",
            borderRadius: 6,
            width: "auto",
            maxWidth: "100%",
            maxHeight: 520,
            height: "auto",
            display: "block",
            transition: "opacity .15s ease",
          }}/>
        )}
      </div>

      {totalPages > 0 && (
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          gap: 10, padding: "14px 20px",
          background: "#111827",
          borderTop: "1px solid rgba(255,255,255,.07)",
        }}>
          <button onClick={() => goTo(1)} disabled={currentPage === 1} style={navBtnStyle(currentPage === 1)} title="First page">«</button>
          <button onClick={() => goTo(currentPage - 1)} disabled={currentPage === 1} style={{ ...navBtnStyle(currentPage === 1), display: "flex", alignItems: "center", gap: 4 }} title="Previous (← key)"><ChevronLeft size={15}/> Prev</button>
          <div style={{ display: "flex", gap: 5, maxWidth: 280, overflowX: "auto" }}>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
              .reduce<(number | "…")[]>((acc, p, idx, arr) => {
                if (idx > 0 && typeof arr[idx - 1] === "number" && (p as number) - (arr[idx - 1] as number) > 1) acc.push("…");
                acc.push(p);
                return acc;
              }, [])
              .map((p, i) =>
                p === "…" ? (
                  <span key={`ellipsis-${i}`} style={{ color: "rgba(255,255,255,.3)", fontSize: 12, padding: "0 4px", alignSelf: "center" }}>…</span>
                ) : (
                  <button key={p} onClick={() => goTo(p as number)} style={{
                    width: 30, height: 30, borderRadius: 8,
                    border: currentPage === p ? `2px solid ${B.gold}` : "1.5px solid rgba(255,255,255,.12)",
                    background: currentPage === p ? `${B.gold}22` : "transparent",
                    color: currentPage === p ? B.gold : "rgba(255,255,255,.45)",
                    fontSize: 12, fontWeight: 700, cursor: "pointer",
                    flexShrink: 0,
                  }}>
                    {p}
                  </button>
                )
              )}
          </div>
          <button onClick={() => goTo(currentPage + 1)} disabled={currentPage === totalPages} style={{ ...navBtnStyle(currentPage === totalPages), display: "flex", alignItems: "center", gap: 4 }} title="Next (→ key)">Next <ChevronRight size={15}/></button>
          <button onClick={() => goTo(totalPages)} disabled={currentPage === totalPages} style={navBtnStyle(currentPage === totalPages)} title="Last page">»</button>
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

const iconBtnStyle: React.CSSProperties = {
  background: "rgba(255,255,255,.07)",
  border: "1px solid rgba(255,255,255,.1)",
  borderRadius: 8,
  color: "rgba(255,255,255,.6)",
  cursor: "pointer",
  padding: "5px 8px",
  display: "flex",
  alignItems: "center",
  transition: "background .15s",
};

const navBtnStyle = (disabled: boolean): React.CSSProperties => ({
  background: disabled ? "rgba(255,255,255,.03)" : "rgba(255,255,255,.07)",
  border: `1px solid rgba(255,255,255,${disabled ? ".05" : ".12"})`,
  borderRadius: 9,
  color: disabled ? "rgba(255,255,255,.2)" : "rgba(255,255,255,.7)",
  cursor: disabled ? "not-allowed" : "pointer",
  padding: "7px 12px",
  fontSize: 12,
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  gap: 4,
});

/* ── Reading lesson rendered as a pretty card ── */
function ReadingCard({ content }: { content: string }) {
  const lines = (content ?? "").replace(/\r\n/g, "\n").split("\n");
  const nodes: React.ReactNode[] = [];
  let buf: string[] = [];
  let listBuf: string[] = [];

  const flushBuf = () => {
    if (!buf.length) return;
    nodes.push(<p key={`p${nodes.length}`} style={{ margin: "0 0 14px", color: B.text, lineHeight: 1.8 }}>{renderInline(buf.join(" "))}</p>);
    buf = [];
  };
  const flushList = () => {
    if (!listBuf.length) return;
    nodes.push(
      <ul key={`ul${nodes.length}`} style={{ margin: "0 0 14px 20px", padding: 0 }}>
        {listBuf.map((it, i) => <li key={i} style={{ marginBottom: 5, color: B.text, lineHeight: 1.7 }}>{renderInline(it)}</li>)}
      </ul>
    );
    listBuf = [];
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { flushBuf(); flushList(); continue; }
    if (line.startsWith("# ")) {
      flushBuf(); flushList();
      nodes.push(<h2 key={`h${nodes.length}`} style={{ fontFamily: "'Playfair Display',serif", fontWeight: 800, color: B.navy, fontSize: 22, margin: "4px 0 14px" }}>{renderInline(line.slice(2))}</h2>);
      continue;
    }
    if (line.startsWith("## ")) {
      flushBuf(); flushList();
      nodes.push(<h3 key={`h${nodes.length}`} style={{ fontFamily: "'Playfair Display',serif", fontWeight: 700, color: B.navy, fontSize: 17, margin: "14px 0 8px" }}>{renderInline(line.slice(3))}</h3>);
      continue;
    }
    if (line.startsWith("> ")) {
      flushBuf(); flushList();
      nodes.push(<blockquote key={`q${nodes.length}`} style={{ margin: "0 0 14px", padding: "12px 18px", borderLeft: `4px solid ${B.gold}`, background: B.offW, borderRadius: "0 10px 10px 0", color: B.navy, fontWeight: 600, fontStyle: "italic" }}>{renderInline(line.slice(2))}</blockquote>);
      continue;
    }
    if (/^[-*]\s+/.test(line)) { flushBuf(); listBuf.push(line.replace(/^[-*]\s+/, "")); continue; }
    flushList(); buf.push(line);
  }
  flushBuf(); flushList();
  return <>{nodes}</>;
}

function renderInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0; let m: RegExpExecArray | null; let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(<strong key={`b${i++}`} style={{ color: B.navy }}>{m[1]}</strong>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/* ── Add lesson panel ── */
function AddLessonPanel({
  defaultKind, onSave, onCancel, isLoading, initialLesson, mode,
}: {
  defaultKind: LessonKind; onSave: (data: any) => void; onCancel: () => void; isLoading: boolean;
  initialLesson?: any; mode?: "add" | "edit";
}) {
  const [form, setForm] = useState({
    title: initialLesson?.title ?? "",
    description: initialLesson?.description ?? "",
    kind: (initialLesson?.kind as LessonKind) ?? defaultKind,
    videoUrl: initialLesson?.videoUrl ?? "",
    content: initialLesson?.content ?? "",
    durationMinutes: initialLesson?.durationMin?.toString() ?? "10",
    xpReward: initialLesson?.xpReward?.toString() ?? "20",
  });
  const [videoFileName, setVideoFileName] = useState(initialLesson?.videoUrl ? "Lesson video" : "");
  const [videoObjectUrl, setVideoObjectUrl] = useState<string | null>(initialLesson?.videoUrl ?? null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [pdfFileName, setPdfFileName] = useState(initialLesson?.content?.startsWith("__pdf__:") ? "Lesson PDF" : "");
  const [pdfObjectUrl, setPdfObjectUrl] = useState<string | null>(initialLesson?.content?.startsWith("__pdf__:") ? initialLesson.content : null);
  const videoFileRef = useRef<HTMLInputElement>(null);
  const pdfFileRef = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!initialLesson) return;
    setForm({
      title: initialLesson.title ?? "",
      description: initialLesson.description ?? "",
      kind: (initialLesson.kind as LessonKind) ?? defaultKind,
      videoUrl: initialLesson.videoUrl ?? "",
      content: initialLesson.content ?? "",
      durationMinutes: initialLesson.durationMin?.toString() ?? "10",
      xpReward: initialLesson.xpReward?.toString() ?? "20",
    });
    setPdfObjectUrl(initialLesson.content?.startsWith("__pdf__:") ? initialLesson.content : null);
    setPdfFileName(initialLesson.content?.startsWith("__pdf__:") ? "Lesson PDF" : "");
    setVideoFileName(initialLesson.videoUrl ? "Lesson video" : "");
    setVideoObjectUrl(initialLesson.videoUrl ?? null);
  }, [initialLesson, defaultKind]);

  const importVideoFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      window.alert("Please select a video file.");
      return;
    }

    setIsUploadingVideo(true);
    try {
      const formData = new FormData();
      formData.append("video", file);

      const res = await fetch("/api/lessons/upload-video", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || "Failed to upload video.");
      }

      const { videoUrl } = await res.json();
      setVideoObjectUrl(videoUrl);
      setVideoFileName(file.name);
      set("videoUrl", videoUrl);
    } catch (err: any) {
      window.alert(err?.message ?? "Could not upload video. Please try again.");
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const importDocFile = (file?: File) => {
    if (!file) return;
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      window.alert("Please select a PDF file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      setPdfObjectUrl(dataUrl);
      setPdfFileName(file.name);
      set("content", `__pdf__:${dataUrl}`);
    };
    reader.readAsDataURL(file);
  };

  const canSave = form.title.trim() !== "" &&
    (form.kind === "video" ? !!form.videoUrl : !!pdfObjectUrl);

  return (
    <div style={{ background: `${B.gold}0A`, border: `1.5px dashed ${B.gold}88`, borderRadius: 16, padding: 20, marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <h4 style={{ fontFamily: "'Playfair Display',serif", fontWeight: 800, color: B.navy, margin: 0, fontSize: 15 }}>
          {mode === "edit" ? "Edit" : "Add"} {form.kind === "video" ? "Video Lesson" : "Reading Lesson"}
        </h4>
        <button onClick={onCancel} style={{ background: "none", border: "none", cursor: "pointer", color: B.muted }}><X size={16}/></button>
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        <input placeholder="Lesson title *" value={form.title} onChange={(e) => set("title", e.target.value)} style={inputStyle}/>
        <textarea placeholder="Lesson description" value={form.description} onChange={(e) => set("description", e.target.value)} style={{ ...inputStyle, minHeight: 60, resize: "vertical" }}/>

        {form.kind === "video" ? (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center" }}>
              <input placeholder="Video URL (YouTube or .mp4)" value={form.videoUrl} onChange={(e) => set("videoUrl", e.target.value)} style={inputStyle}/>
              <button type="button" onClick={() => videoFileRef.current?.click()} disabled={isUploadingVideo} style={{
                border: `1.5px solid ${B.light}`, borderRadius: 10, padding: "10px 14px",
                background: B.white, color: B.navy, cursor: isUploadingVideo ? "wait" : "pointer", fontWeight: 700, fontSize: 13,
                opacity: isUploadingVideo ? 0.6 : 1,
              }}>
                {isUploadingVideo ? "Uploading…" : "Import"}
              </button>
            </div>
            {videoFileName && (
              <div style={{ fontSize: 12, color: B.muted }}>
                Imported: <strong style={{ color: B.navy }}>{videoFileName}</strong>
              </div>
            )}
            <input ref={videoFileRef} type="file" accept="video/*" style={{ display: "none" }} disabled={isUploadingVideo}
              onChange={(e) => { importVideoFile(e.target.files?.[0]); if (e.target) e.target.value = ""; }}/>
          </>
        ) : (
          <>
            <input ref={pdfFileRef} type="file" accept="application/pdf" style={{ display: "none" }}
              onChange={(e) => { importDocFile(e.target.files?.[0]); if (e.target) e.target.value = ""; }}/>

            {!pdfObjectUrl ? (
              <button
                type="button"
                onClick={() => pdfFileRef.current?.click()}
                style={{
                  width: "100%", padding: "28px 20px", borderRadius: 14,
                  border: `2px dashed ${B.gold}66`, background: `${B.gold}08`,
                  cursor: "pointer", display: "flex", flexDirection: "column",
                  alignItems: "center", gap: 10, color: B.muted,
                }}
              >
                <Upload size={28} color={B.gold}/>
                <div>
                  <div style={{ fontWeight: 700, color: B.navy, fontSize: 14, marginBottom: 3 }}>Import PDF</div>
                  <div style={{ fontSize: 12 }}>Click to browse — PDF files</div>
                </div>
              </button>
            ) : (
              <div style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "12px 16px", borderRadius: 12,
                border: `1.5px solid ${B.success}44`, background: `${B.success}08`,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <FileText size={18} color={B.success}/>
                  <div>
                    <div style={{ fontWeight: 700, color: B.navy, fontSize: 13 }}>{pdfFileName}</div>
                    <div style={{ fontSize: 11, color: B.muted }}>PDF ready to upload</div>
                  </div>
                </div>
                <button type="button" onClick={() => { setPdfObjectUrl(null); setPdfFileName(""); set("content", ""); }}
                  style={{ background: "none", border: "none", cursor: "pointer", color: B.muted }}>
                  <X size={15}/>
                </button>
              </div>
            )}
          </>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <input placeholder="XP reward" value={form.xpReward} onChange={(e) => set("xpReward", e.target.value)} style={inputStyle} type="number" min={0}/>
          {form.kind === "video" && (
            <input placeholder="Duration (minutes)" value={form.durationMinutes ?? "10"} onChange={(e) => set("durationMinutes", e.target.value)} style={inputStyle} type="number" min={0}/>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <GoldButton onClick={() => { if (canSave) onSave(form); }} disabled={isLoading || !canSave}>
          {form.kind === "video"
            ? (mode === "edit"
                ? <><Video size={13}/> Update Video</>
                : <><Video size={13}/> Add Video</>)
            : (mode === "edit"
                ? <><FileText size={13}/> Update Reading</>
                : <><FileText size={13}/> Add Reading</>)}
        </GoldButton>
        <button onClick={onCancel} style={{ background: "none", border: `1.5px solid ${B.light}`, borderRadius: 10, padding: "9px 18px", color: B.muted, fontWeight: 600, cursor: "pointer", fontSize: 13 }}>Cancel</button>
      </div>
    </div>
  );
}

/* ── Thumbnail/Banner editor for staff ── */
function ThumbnailEditor({ course, onSave }: { course: any; onSave: (data: any) => void }) {
  const [open, setOpen] = useState(false);
  const [thumbnailUrl, setThumbnailUrl] = useState(course.thumbnailUrl ?? "");
  const [bannerUrl, setBannerUrl] = useState(course.bannerUrl ?? "");
  const [emoji, setEmoji] = useState(course.coverEmoji ?? "📘");
  const [color, setColor] = useState(course.coverColor ?? B.navy);
  const importImage = (field: "thumbnail" | "banner", file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      window.alert("Please select an image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const next = String(reader.result ?? "");
      if (field === "thumbnail") setThumbnailUrl(next);
      else setBannerUrl(next);
    };
    reader.readAsDataURL(file);
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        padding: "7px 14px", borderRadius: 99, fontSize: 12, fontWeight: 700, cursor: "pointer",
        border: `1.5px solid ${B.light}`, background: B.white, color: B.muted, fontFamily: "inherit",
      }}>
        <ImageIcon size={13}/> Edit Thumbnail / Banner
      </button>
    );
  }

  return (
    <div style={{ background: B.white, border: `1.5px solid ${B.light}`, borderRadius: 14, padding: 16, marginTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontWeight: 700, color: B.navy, fontSize: 13 }}>Edit Course Media</div>
        <button onClick={() => setOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", color: B.muted }}><X size={15}/></button>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <div>
          <label style={{ fontSize: 11, fontWeight: 700, color: B.muted, display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: ".07em" }}>Thumbnail URL (cards)</label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8 }}>
            <input value={thumbnailUrl} onChange={(e) => setThumbnailUrl(e.target.value)} placeholder="https://…" style={inputStyle}/>
            <label style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 12px", borderRadius: 10, border: `1.5px solid ${B.light}`, cursor: "pointer", fontSize: 12, fontWeight: 700, color: B.navy, background: B.offW }}>
              Import
              <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => importImage("thumbnail", e.target.files?.[0])} />
            </label>
          </div>
        </div>
        <div>
          <label style={{ fontSize: 11, fontWeight: 700, color: B.muted, display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: ".07em" }}>Banner URL (course page header)</label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8 }}>
            <input value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} placeholder="https://…" style={inputStyle}/>
            <label style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 12px", borderRadius: 10, border: `1.5px solid ${B.light}`, cursor: "pointer", fontSize: 12, fontWeight: 700, color: B.navy, background: B.offW }}>
              Import
              <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => importImage("banner", e.target.files?.[0])} />
            </label>
          </div>
        </div>
        {!thumbnailUrl && (
          <>
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: B.muted, display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: ".07em" }}>Emoji</label>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {EMOJI_PRESETS.map((em) => (
                  <button key={em} type="button" onClick={() => setEmoji(em)} style={{ width: 32, height: 32, borderRadius: 7, border: `1.5px solid ${emoji === em ? B.gold : B.light}`, background: emoji === em ? `${B.gold}14` : B.offW, fontSize: 17, cursor: "pointer" }}>{em}</button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: B.muted, display: "block", marginBottom: 5, textTransform: "uppercase", letterSpacing: ".07em" }}>Colour</label>
              <div style={{ display: "flex", gap: 6 }}>
                {COVER_COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setColor(c)} style={{ width: 26, height: 26, borderRadius: 6, border: `2.5px solid ${color === c ? B.gold : "transparent"}`, background: c, cursor: "pointer" }}/>
                ))}
              </div>
            </div>
          </>
        )}
        <div style={{ display: "flex", gap: 8 }}>
          <PrimaryButton onClick={() => { onSave({ thumbnailUrl, bannerUrl, coverEmoji: emoji, coverColor: color }); setOpen(false); }}>Save</PrimaryButton>
          <button onClick={() => setOpen(false)} style={{ background: "none", border: `1.5px solid ${B.light}`, borderRadius: 10, padding: "9px 14px", color: B.muted, fontWeight: 600, cursor: "pointer", fontSize: 12 }}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

/* ══ MAIN PAGE ══ */
export default function CourseDetail() {
  const [, params] = useRoute<{ id: string }>("/courses/:id");
  const id = parseInt(params?.id ?? "0", 10);
  const qc = useQueryClient();
  const me = useGetCurrentUser();
  const user = me.data?.user;
  const isStaff = !!user?.isAdmin || user?.role === "teacher";
  const isStudent = !!user && !isStaff;

  const courseQ = useGetCourse(id, { query: { enabled: id > 0 } });
  const data: any = courseQ.data;
  const course = data?.course;
  const lessons: any[] = data?.lessons ?? [];
  const isEnrolled = !!data?.enrolled;
  const completedSet = new Set<number>((data?.completedLessonIds ?? []) as number[]);
  const progress = data?.progress ?? 0;

  const enroll = useEnrollInCourse();
  const createLesson = useCreateLesson();
  const deleteLesson = useDeleteLesson();
  const updateCourse = useUpdateCourse();
  const deleteCourse = useDeleteCourse();
  const [, setLocation] = useLocation();
  
  const [tab, setTab] = useState<LessonKind>("video");
  const [showAdd, setShowAdd] = useState(false);
  const [activeDocumentLesson, setActiveDocumentLesson] = useState<any | null>(null);
  const [editingLesson, setEditingLesson] = useState<any | null>(null);
  const [isUpdatingLesson, setIsUpdatingLesson] = useState(false);

  const onDeleteCourse = async () => {
    if (!course) return;
    if (!window.confirm(`Permanently delete "${course.title}"? This will remove all lessons, enrollments, and progress for this course. This cannot be undone.`)) {
      return;
    }
    try {
      await deleteCourse.mutateAsync({ id });
      setLocation("/courses");
    } catch (err: any) {
      window.alert(err?.message ?? "Couldn't delete course.");
    }
  };
  const onDelete = async (lessonId: number) => {
    if (!course) return;
    if (!window.confirm("Permanently delete this lesson? This cannot be undone.")) {
      return;
    }

    // Close reader panel immediately before the async work starts
    if (activeDocumentLesson?.id === lessonId) {
      setActiveDocumentLesson(null);
    }

    // Optimistically remove from cache so the row disappears instantly
    const queryKey = getGetCourseQueryKey(id);
    const previous = qc.getQueryData(queryKey);
    qc.setQueryData(queryKey, (old: any) => {
      if (!old || !Array.isArray(old.lessons)) return old;
      return { ...old, lessons: old.lessons.filter((l: any) => l.id !== lessonId) };
    });

    try {
      await deleteLesson.mutateAsync({ id: lessonId, courseId: id });
      // Do NOT call invalidateQueries here — useDeleteLesson's onSettled already
      // handles it. A second invalidation races with the first and can momentarily
      // re-surface the deleted lesson from stale server data.
    } catch (err: any) {
      // Restore previous cache on failure
      if (previous !== undefined) {
        qc.setQueryData(queryKey, previous as any);
      } else {
        await qc.invalidateQueries({ queryKey, exact: true, refetchType: "all" });
      }
      window.alert(err?.message ?? "Couldn't delete lesson.");
    }
  };

  const videos = lessons.filter((l) => (l.kind ?? "video") === "video");
  const readings = lessons.filter((l) => l.kind === "reading");

  const getDocumentSource = (lesson: any) => {
    const content = lesson?.content ?? "";
    if (content.startsWith("__pdf__:")) return { type: "pdf", url: content.replace("__pdf__:", "") };
    return { type: "none", url: "" };
  };
  const visible = tab === "video"
    ? videos
    : readings.filter((lesson) => !activeDocumentLesson || lesson.id !== activeDocumentLesson.id);
  const shouldShowEmptyPlaceholder = visible.length === 0 && (tab === "video" ? true : readings.length === 0);

  const onEnroll = async () => {
    await enroll.mutateAsync({ id });
    await qc.invalidateQueries({ queryKey: getGetCourseQueryKey(id) });
    await qc.invalidateQueries({ queryKey: getListMyEnrollmentsQueryKey() });
  };

  const onAddLesson = async (form: any) => {
    // Capture the base64 PDF content before the mutation. The server cannot
    // persist it, so the cache will lose it after the success refetch unless we
    // manually restore it.
    const clientContent = form.kind === "reading" ? (form.content ?? "") : "";

    const created = await createLesson.mutateAsync({
      courseId: id,
      data: {
        title: form.title,
        description: form.description,
        kind: form.kind,
        videoUrl: form.kind === "video" ? form.videoUrl : "",
        content: clientContent,
        durationMin: parseInt(form.durationMinutes, 10) || 10,
        xpReward: parseInt(form.xpReward, 10) || 20,
      } as any,
    });

    // After onSuccess runs, the cache lesson has the server shape (no content).
    // Patch the content back so the PDF viewer works immediately without refresh.
    if (form.kind === "reading" && clientContent && created?.id) {
      qc.setQueryData(getGetCourseQueryKey(id), (old: any) => {
        if (!old || !Array.isArray(old.lessons)) return old;
        return {
          ...old,
          lessons: old.lessons.map((l: any) =>
            l.id === created.id ? { ...l, content: clientContent } : l
          ),
        };
      });
    }

    setTab(form.kind);
    setShowAdd(false);
  };

  const onUpdateLesson = async (form: any) => {
    if (!editingLesson) return;
    try {
      setIsUpdatingLesson(true);
      const payload = {
        title: form.title,
        description: form.description,
        kind: form.kind,
        durationMin: parseInt(form.durationMinutes, 10) || 10,
        videoUrl: form.kind === "video" ? form.videoUrl : "",
        content: form.kind === "reading" ? (form.content ?? "") : null,
      };
      const res = await fetch(`/api/lessons/${editingLesson.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const message = await res.text();
        throw new Error(message || "Failed to update lesson.");
      }
      const updated = await res.json();

      qc.setQueryData(getGetCourseQueryKey(id), (old: any) => {
        if (!old || !Array.isArray(old.lessons)) return old;
        return {
          ...old,
          lessons: old.lessons.map((l: any) =>
            l.id === editingLesson.id
              ? { ...l, ...updated, durationMinutes: updated.durationMin }
              : l
          ),
        };
      });

      setEditingLesson(null);
      setActiveDocumentLesson((current) =>
        current?.id === editingLesson.id
          ? { ...current, ...updated, durationMinutes: updated.durationMin }
          : current
      );

      await qc.invalidateQueries({ queryKey: getGetCourseQueryKey(id) });
      await qc.invalidateQueries({ queryKey: getGetLessonQueryKey(editingLesson.id) });
    } catch (err: any) {
      window.alert(err?.message ?? "Couldn't update lesson.");
    } finally {
      setIsUpdatingLesson(false);
    }
  };

  const onUpdateThumbnail = async (patch: any) => {
    try {
      const payload = {
        thumbnailUrl: patch.thumbnailUrl ?? null,
        bannerUrl: patch.bannerUrl ?? null,
        coverEmoji: patch.coverEmoji ?? course.coverEmoji,
        coverColor: patch.coverColor ?? course.coverColor,
      };
      await updateCourse.mutateAsync({ id, data: payload as any });
      await qc.invalidateQueries({ queryKey: getGetCourseQueryKey(id) });
      await qc.invalidateQueries({ queryKey: ["courses"] });
    } catch (err: any) {
      window.alert(err?.message ?? "Couldn't update course media. Try a smaller image or a direct URL.");
    }
  };

  return (
    <DashboardLayout
      title={course?.title ?? "Course"}
      subtitle={course ? `${course.subject} · ${course.level}` : ""}
      action={isStaff && course ? (
        <button
          onClick={onDeleteCourse}
          disabled={deleteCourse.isPending}
          style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700,
            background: B.white, color: B.error,
            border: `1.5px solid ${B.error}33`,
            cursor: deleteCourse.isPending ? "wait" : "pointer",
            opacity: deleteCourse.isPending ? 0.6 : 1,
          }}
          title="Delete this course"
        >
          <Trash2 size={14}/>
          {deleteCourse.isPending ? "Deleting…" : "Delete Course"}
        </button>
      ) : undefined}
    >
      <div style={{ marginBottom: 18 }}>
        <Link
          href="/courses"
          style={{
            color: B.navy,
            textDecoration: "none",
            fontSize: 13,
            fontWeight: 700,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 12px",
            borderRadius: 10,
            border: `1.5px solid rgba(0,0,0,.18)`,
            background: B.white,
          }}
        >
          <ArrowLeft size={13}/> All Courses
        </Link>
      </div>

      {!course ? (
        <div style={{ color: B.muted }}>Loading…</div>
      ) : (
        <>
          {/* ── Course hero ── */}
          <div style={{
            borderRadius: 22, overflow: "hidden", marginBottom: 22,
            border: `1px solid ${B.light}`,
            boxShadow: "0 4px 24px rgba(27,43,94,.09)",
          }}>
            <div style={{ position: "relative", minHeight: 220 }}>
              {course.bannerUrl ? (
                <img src={course.bannerUrl} alt="" style={{ width: "100%", height: 220, objectFit: "cover", display: "block" }}/>
              ) : course.thumbnailUrl ? (
                <img src={course.thumbnailUrl} alt="" style={{ width: "100%", height: 220, objectFit: "cover", display: "block" }}/>
              ) : (
                <div style={{
                  width: "100%", height: 220,
                  background: `linear-gradient(135deg, ${course.coverColor ?? B.navy} 0%, ${course.coverColor ?? B.navy}dd 100%)`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 90, position: "relative", overflow: "hidden",
                }}>
                  <div style={{ position: "absolute", inset: 0, opacity: .06, backgroundImage: `radial-gradient(circle, #fff 1px, transparent 1px)`, backgroundSize: "24px 24px" }}/>
                  <span style={{ position: "relative", zIndex: 1 }}>{course.coverEmoji}</span>
                </div>
              )}
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(0,0,0,.05) 15%, rgba(0,0,0,.55) 100%)" }}/>

                {/* Overlay content */}
                <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "20px 28px", color: B.white }}>
                  <h2 style={{ fontFamily: "'Playfair Display',serif", fontWeight: 900, fontSize: 26, margin: 0, textShadow: "0 2px 10px rgba(0,0,0,.3)" }}>{course.subject}</h2>
                </div>

                {/* Enroll button */}
                {isStudent && !isEnrolled && (
                  <button onClick={onEnroll} disabled={enroll.isPending} style={{
                    position: "absolute", top: 18, right: 18,
                    background: `linear-gradient(135deg, ${B.gold}, ${B.goldD})`,
                    color: B.white, border: "none", padding: "11px 22px", borderRadius: 12,
                    fontWeight: 800, fontSize: 14, cursor: "pointer",
                    boxShadow: "0 6px 20px rgba(201,168,76,.4)",
                  }}>
                    Enroll Free
                  </button>
                )}
                {isStudent && isEnrolled && (
                  <div style={{
                    position: "absolute", top: 18, right: 18,
                    background: "rgba(255,255,255,.18)", backdropFilter: "blur(8px)",
                    color: B.white, padding: "10px 18px", borderRadius: 12,
                    fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", gap: 6,
                    border: "1px solid rgba(255,255,255,.3)",
                  }}>
                    <CheckCircle2 size={15}/> Enrolled
                  </div>
                )}
            </div>

            {/* Info bar */}
            <div style={{ background: B.white, padding: "16px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: 20, fontSize: 13, color: B.muted, fontWeight: 600 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}><Video size={14}/> {videos.length} videos</span>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}><FileText size={14}/> {readings.length} readings</span>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}><Users size={14}/> {course.enrolledCount ?? 0} enrolled</span>
                {course.teacherName && <span>Taught by {course.teacherName}</span>}
              </div>

              {isEnrolled && lessons.length > 0 && (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ background: B.light, borderRadius: 999, height: 6, width: 160, overflow: "hidden" }}>
                    <div style={{ width: `${progress}%`, height: "100%", background: `linear-gradient(90deg, ${B.gold}, ${B.goldL})` }}/>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: B.navy }}>{progress}%</div>
                </div>
              )}

              {/* Description */}
              {course.description && (
                <p style={{ margin: 0, fontSize: 13.5, color: B.muted, lineHeight: 1.65, width: "100%", borderTop: `1px solid ${B.light}`, paddingTop: 14, marginTop: 4 }}>
                  {course.description}
                </p>
              )}

              {/* Staff: thumbnail editor */}
              {isStaff && <ThumbnailEditor course={course} onSave={onUpdateThumbnail}/>}
            </div>
          </div>

          {/* ── Lessons ── */}
          {/* Tab row */}
          <div style={{ display: "flex", gap: 4, marginBottom: 14, borderBottom: `1.5px solid ${B.light}` }}>
            {([["video", "Videos", videos.length], ["reading", "Reading", readings.length]] as const).map(([k, label, count]) => (
              <button key={k} onClick={() => { setTab(k as LessonKind); setShowAdd(false); }} style={{
                background: "transparent", border: "none",
                borderBottom: `3px solid ${tab === k ? B.gold : "transparent"}`,
                color: tab === k ? B.navy : B.muted, fontWeight: 700, fontSize: 14,
                padding: "10px 18px", cursor: "pointer", marginBottom: -1.5, fontFamily: "inherit",
                display: "inline-flex", alignItems: "center", gap: 7,
                transition: "color .15s",
              }}>
                {k === "video" ? <Video size={14}/> : <AlignLeft size={14}/>}
                {label}
                <span style={{ fontSize: 11, background: tab === k ? `${B.gold}20` : B.light, color: tab === k ? B.gold : B.muted, padding: "1px 7px", borderRadius: 99, fontWeight: 800 }}>{count}</span>
              </button>
            ))}
          </div>

          <Card
            title={tab === "video" ? "Video Lessons" : "Reading Lessons"}
            action={isStaff && (
              <GoldButton onClick={() => setShowAdd((v) => !v)} style={{ padding: "7px 14px", fontSize: 12 }}>
                <PlusCircle size={13}/> Add {tab === "video" ? "Video" : "Reading"}
              </GoldButton>
            )}
          >
            {showAdd && isStaff && (
              <AddLessonPanel
                defaultKind={tab}
                onSave={onAddLesson}
                onCancel={() => setShowAdd(false)}
                isLoading={createLesson.isPending}
              />
            )}

            {editingLesson ? (
              <AddLessonPanel
                defaultKind={editingLesson.kind ?? "reading"}
                initialLesson={editingLesson}
                mode="edit"
                onSave={onUpdateLesson}
                onCancel={() => setEditingLesson(null)}
                isLoading={isUpdatingLesson}
              />
            ) : null}

            {activeDocumentLesson ? (
              (() => {
                const doc = getDocumentSource(activeDocumentLesson);
                return (
                  <div style={{ margin: "18px 0", borderRadius: 20, overflow: "hidden", border: `1.5px solid ${B.light}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", background: B.offW, borderBottom: `1px solid ${B.light}` }}>
                      <div>
                        <div style={{ fontWeight: 700, color: B.navy }}>{activeDocumentLesson.title}</div>
                        {activeDocumentLesson.description ? (
                          <div style={{ fontSize: 13, color: B.muted, lineHeight: 1.6, maxWidth: 760, marginTop: 6 }}>
                            {activeDocumentLesson.description}
                          </div>
                        ) : null}
                      </div>
                      <button onClick={() => setActiveDocumentLesson(null)} style={{ border: "none", background: "transparent", color: B.muted, cursor: "pointer", padding: 6, borderRadius: 10 }} title="Close reader">
                        <X size={16}/>
                      </button>
                    </div>
                    <PdfSlidePlayer pdfUrl={doc.url} title={activeDocumentLesson.title} />
                  </div>
                );
              })()
            ) : null}

            {shouldShowEmptyPlaceholder ? (
              <div style={{ textAlign: "center", padding: "40px 20px", background: B.offW, borderRadius: 14, border: `1.5px dashed ${B.light}` }}>
                <div style={{ fontSize: 32, marginBottom: 8, opacity: .4 }}>{tab === "video" ? "🎬" : "📖"}</div>
                <div style={{ fontWeight: 700, color: B.navy, marginBottom: 4, fontSize: 15 }}>No {tab === "video" ? "videos" : "reading material"} yet</div>
                <div style={{ fontSize: 13, color: B.muted }}>
                  {isStaff ? `Click "Add ${tab === "video" ? "Video" : "Reading"}" to add content.` : "Your teacher hasn't added this yet."}
                </div>
              </div>
            ) : (
              <div style={{ display: activeDocumentLesson ? "none" : "flex", flexDirection: "column", gap: 8 }}>
                {visible.map((l: any, i: number) => {
                  const done = completedSet.has(l.id) || l.completed;
                  const kind: LessonKind = l.kind === "reading" ? "reading" : "video";
                  return (
                    <div
                      key={l.id}
                      className="lesson-row"
                      style={{
                        display: "grid",
                        gridTemplateColumns: "44px 1fr auto auto",
                        alignItems: "center", gap: 14, padding: "14px 16px",
                        borderRadius: 14, border: `1.5px solid ${done ? B.success + "44" : B.light}`,
                        background: done ? `${B.success}08` : B.offW,
                      }}
                    >
                      <div style={{
                        width: 36, height: 36, borderRadius: 10,
                        background: done ? B.success : `linear-gradient(135deg, ${B.navy}, ${B.navyL})`,
                        color: B.white, display: "flex", alignItems: "center", justifyContent: "center",
                        fontWeight: 800, fontSize: 13, flexShrink: 0,
                      }}>
                        {done ? <CheckCircle2 size={17}/> : i + 1}
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: B.navy, fontSize: 14, marginBottom: 3 }}>{l.title}</div>
                        
                        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                          {l.durationMinutes > 0 && (
                            <span style={{ fontSize: 11.5, color: B.muted, display: "flex", alignItems: "center", gap: 4 }}>
                              <Clock size={11}/> {l.durationMinutes} min{kind === "reading" ? " read" : ""}
                            </span>
                          )}
                          <span style={{ fontSize: 11.5, color: B.gold, display: "flex", alignItems: "center", gap: 4, fontWeight: 700 }}>
                            <Sparkles size={11}/> {l.xpReward} XP
                          </span>
                          {l.hasQuiz && <Pill color={B.gold}>Quiz</Pill>}
                          {done && <Pill color={B.success}>Completed</Pill>}
                        </div>
                      </div>

{kind === "video" ? (
                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <Link href={`/lessons/${l.id}`} style={{
                              background: `linear-gradient(135deg, ${B.navy}, ${B.navyL})`,
                              color: B.white, textDecoration: "none",
                              padding: "8px 16px", borderRadius: 10, fontSize: 12.5, fontWeight: 700,
                              display: "inline-flex", alignItems: "center", gap: 6,
                            }}>
                              <Play size={12}/> Watch
                              <ChevronRight size={12}/>
                            </Link>
                            {isStaff && (
                              <button type="button" onClick={() => setEditingLesson(l)} style={{
                                background: "transparent", border: "1px solid rgba(0,0,0,0.25)", outline: "1px solid rgba(0,0,0,0.15)", color: B.navy,
                                padding: "8px 16px", borderRadius: 10, fontSize: 12.5, fontWeight: 700,
                                cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6,
                              }}>
                                Edit
                              </button>
                            )}
                          </div>
                        ) : l.content?.startsWith("__pdf__:") ? (
                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <button type="button" onClick={() => setActiveDocumentLesson(l)} style={{
                              background: `linear-gradient(135deg, ${B.navy}, ${B.navyL})`,
                              color: B.white, border: "none", padding: "8px 16px", borderRadius: 10,
                              fontSize: 12.5, fontWeight: 700, cursor: "pointer", display: "inline-flex",
                              alignItems: "center", gap: 6,
                            }}>
                              <BookOpen size={12}/> Read
                              <ChevronRight size={12}/>
                            </button>
                            {isStaff && (
                              <button type="button" onClick={() => setEditingLesson(l)} style={{
                                background: "transparent", border: "1px solid rgba(0,0,0,0.25)", outline: "1px solid rgba(0,0,0,0.15)", color: B.navy,
                                padding: "8px 16px", borderRadius: 10, fontSize: 12.5, fontWeight: 700,
                                cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6,
                              }}>
                                Edit
                              </button>
                            )}
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <Link href={`/lessons/${l.id}`} style={{
                              background: `linear-gradient(135deg, ${B.navy}, ${B.navyL})`,
                              color: B.white, textDecoration: "none",
                              padding: "8px 16px", borderRadius: 10, fontSize: 12.5, fontWeight: 700,
                              display: "inline-flex", alignItems: "center", gap: 6,
                            }}>
                              <BookOpen size={12}/> Read
                              <ChevronRight size={12}/>
                            </Link>
                            {isStaff && (
                              <button type="button" onClick={() => setEditingLesson(l)} style={{
                                background: "transparent", border: "1px solid rgba(0,0,0,0.25)", outline: "1px solid rgba(0,0,0,0.15)", color: B.navy,
                                padding: "8px 16px", borderRadius: 10, fontSize: 12.5, fontWeight: 700,
                                cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6,
                              }}>
                                Edit
                              </button>
                            )}
                          </div>
                        )}

                      {isStaff && (
                        <button type="button" onClick={() => onDelete(l.id)} disabled={deleteLesson.isPending} style={{
                          background: "transparent", border: "1px solid rgba(0,0,0,0.25)", outline: "1px solid rgba(0,0,0,0.15)", color: B.error,
                          padding: 8, borderRadius: 9, cursor: deleteLesson.isPending ? "wait" : "pointer", display: "flex",
                          opacity: deleteLesson.isPending ? 0.5 : 1,
                        }} title="Delete lesson">
                          <Trash2 size={14}/>
                        </button>
                      )}

                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </DashboardLayout>
  );
}
