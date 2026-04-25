"use client";

import type { Block, Section } from "@/types";

interface Props {
  lessonTitle: string;
  blocks: Block[];
  lessonId: string;
}

const SECTIONS: { key: Section; label: string; color: string }[] = [
  { key: "intro", label: "Intro", color: "#1a4a6b" },
  { key: "core", label: "Core", color: "#2d5a27" },
  { key: "closing", label: "Closing", color: "#7a3b1e" },
];

export default function LessonCardPreview({ lessonTitle, blocks, lessonId }: Props) {
  const totalMinutes = blocks.reduce((s, b) => s + b.minutes, 0);

  const downloadExport = async (format: string) => {
    const url = `/api/export?lessonId=${lessonId}&format=${format}`;
    if (format === "pdf") {
      // Open in new tab for print-to-PDF or server PDF
      window.open(url, "_blank");
      return;
    }
    const res = await fetch(url);
    const blob = await res.blob();
    const ext = format === "json" ? "json" : format === "md" ? "md" : "html";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${lessonTitle.replace(/\s+/g, "_")}.${ext}`;
    a.click();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Preview */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "6px",
          padding: "20px",
          marginBottom: "12px",
        }}
      >
        {/* Title */}
        <div style={{ marginBottom: "16px", borderBottom: "2px solid var(--border-strong)", paddingBottom: "12px" }}>
          <h2
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "1.4rem",
              margin: "0 0 4px",
              fontWeight: 400,
              color: "var(--text)",
            }}
          >
            {lessonTitle || "Untitled Lesson"}
          </h2>
          <div style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
            {blocks.length} blocks &bull; {totalMinutes} min total
          </div>
        </div>

        {/* Sections */}
        {SECTIONS.map(({ key, label, color }) => {
          const sBlocks = blocks.filter((b) => b.section === key);
          if (sBlocks.length === 0) return null;
          const sTotal = sBlocks.reduce((s, b) => s + b.minutes, 0);

          return (
            <div key={key} style={{ marginBottom: "20px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  borderBottom: `1px solid ${color}40`,
                  paddingBottom: "4px",
                  marginBottom: "8px",
                }}
              >
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "10px",
                    fontWeight: 500,
                    letterSpacing: ".1em",
                    color,
                    textTransform: "uppercase",
                  }}
                >
                  {label}
                </span>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>{sTotal} min</span>
              </div>

              {sBlocks.map((b) => (
                <div
                  key={b.id}
                  style={{
                    marginBottom: "8px",
                    padding: "8px 10px",
                    background: "var(--surface2)",
                    borderRadius: "4px",
                    borderLeft: `2px solid ${color}60`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: b.body ? "4px" : 0,
                    }}
                  >
                    <span style={{ fontWeight: 500, fontSize: "12px", color: "var(--text)" }}>
                      {b.title || <em style={{ color: "var(--text-muted)" }}>Untitled</em>}
                    </span>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)", flexShrink: 0, marginLeft: "8px" }}>
                      {b.minutes} min
                    </span>
                  </div>
                  {b.body && (
                    <div style={{ fontSize: "11px", color: "var(--text-muted)", whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                      {b.body.slice(0, 200)}
                      {b.body.length > 200 && "…"}
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })}

        {blocks.length === 0 && (
          <div style={{ color: "var(--text-muted)", fontSize: "12px", textAlign: "center", marginTop: "40px" }}>
            No blocks yet.
          </div>
        )}
      </div>

      {/* Export buttons */}
      <div
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "6px",
          padding: "12px",
        }}
      >
        <div style={{ fontSize: "10px", color: "var(--text-muted)", marginBottom: "8px", letterSpacing: ".08em" }}>
          EXPORT
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
          {[
            { fmt: "html", label: "HTML", icon: "⊞" },
            { fmt: "md", label: "Markdown", icon: "⊟" },
            { fmt: "json", label: "JSON Backup", icon: "{ }" },
            { fmt: "pdf", label: "PDF / Print", icon: "⊠" },
          ].map(({ fmt, label, icon }) => (
            <button
              key={fmt}
              onClick={() => downloadExport(fmt)}
              disabled={blocks.length === 0}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 10px",
                background: "var(--surface2)",
                border: "1px solid var(--border)",
                borderRadius: "4px",
                fontSize: "11px",
                color: "var(--text)",
                fontFamily: "var(--font-mono)",
                cursor: blocks.length === 0 ? "not-allowed" : "pointer",
                opacity: blocks.length === 0 ? 0.5 : 1,
                transition: "background .15s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-light)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "var(--surface2)")}
            >
              <span style={{ fontSize: "13px" }}>{icon}</span>
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
