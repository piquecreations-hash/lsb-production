"use client";

import { useState, useCallback, useRef } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";

import BlockCard from "./BlockCard";
import LessonCardPreview from "./LessonCardPreview";
import type { Block, Lesson, Section } from "@/types";

const FORBIDDEN = /\b(maybe|suggest|recommend|consider|crux|peak|climax|dramaturgy)\b/gi;

function validateText(text: string): string | null {
  const match = text.match(FORBIDDEN);
  if (match) return `Forbidden word(s) detected: ${[...new Set(match.map((m) => m.toLowerCase()))].join(", ")}`;
  return null;
}

interface Props {
  initialLesson: Lesson;
}

export default function Board({ initialLesson }: Props) {
  const [lesson, setLesson] = useState<Lesson>(initialLesson);
  const [blocks, setBlocks] = useState<Block[]>(initialLesson.blocks);
  const [rawText, setRawText] = useState("");
  const [titleEditing, setTitleEditing] = useState(false);
  const [status, setStatus] = useState<{ msg: string; type: "ok" | "err" | "info" } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const showStatus = (msg: string, type: "ok" | "err" | "info" = "ok") => {
    setStatus({ msg, type });
    setTimeout(() => setStatus(null), 3000);
  };

  // ─── Import to Blocks ────────────────────────────────────────────────
  const handleImport = async () => {
    if (!rawText.trim()) { showStatus("Paste some text first.", "err"); return; }
    const err = validateText(rawText);
    if (err) { showStatus(err, "err"); return; }

    const res = await fetch(`/api/lessons/${lesson.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawText }),
    });
    const updated: Lesson = await res.json();
    setBlocks(updated.blocks);
    showStatus(`Imported ${updated.blocks.length} blocks.`, "ok");
  };

  // ─── Clean Formatting ────────────────────────────────────────────────
  const handleCleanFormatting = () => {
    const cleaned = rawText
      .replace(/^[\*•◦▸▶▷○●►→\-–—]+\s*/gm, "- ")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]+$/gm, "")
      .replace(/\t/g, "  ")
      .trim();
    setRawText(cleaned);
    showStatus("Formatting normalized.", "info");
  };

  // ─── Remove Exact Duplicates (in textarea) ───────────────────────────
  const handleRemoveDuplicates = () => {
    const lines = rawText.split("\n");
    const seen = new Set<string>();
    const deduped = lines.filter((l) => {
      const t = l.trim();
      if (t === "") return true;
      if (seen.has(t)) return false;
      seen.add(t);
      return true;
    });
    setRawText(deduped.join("\n"));
    showStatus("Exact duplicates removed.", "info");
  };

  // ─── Save block changes (debounced) ─────────────────────────────────
  const scheduleBlockSave = useCallback((blockId: string, changes: Partial<Block>) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const body: Record<string, unknown> = {};
      if (changes.title !== undefined) body.title = changes.title;
      if (changes.body !== undefined) body.body = changes.body;
      if (changes.minutes !== undefined) body.minutes = changes.minutes;
      if (changes.section !== undefined) body.section = changes.section;
      await fetch(`/api/blocks/${blockId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }, 600);
  }, []);

  const handleBlockUpdate = useCallback(
    (id: string, changes: Partial<Block>) => {
      setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...changes } : b)));
      scheduleBlockSave(id, changes);
    },
    [scheduleBlockSave]
  );

  // ─── Delete block ────────────────────────────────────────────────────
  const handleDeleteBlock = async (id: string) => {
    await fetch(`/api/blocks/${id}`, { method: "DELETE" });
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  // ─── Add blank block ─────────────────────────────────────────────────
  const handleAddBlock = async () => {
    const order = blocks.length;
    const res = await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId: lesson.id, title: "", body: "", minutes: 5, section: "core", order }),
    });
    const block: Block = await res.json();
    setBlocks((prev) => [...prev, block]);
  };

  // ─── Split block ─────────────────────────────────────────────────────
  const handleSplitBlock = async (id: string) => {
    const block = blocks.find((b) => b.id === id);
    if (!block) return;
    const parts = block.body.split(/\n{2,}/);
    if (parts.length < 2) { showStatus("No blank line found to split on.", "info"); return; }

    const [first, ...rest] = parts;
    // Update the existing block with only the first part
    await fetch(`/api/blocks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: first.trim() }),
    });

    // Create new blocks for the rest
    const insertIdx = blocks.findIndex((b) => b.id === id);
    const newBlocks: Block[] = [];
    for (let i = 0; i < rest.length; i++) {
      const res = await fetch("/api/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: lesson.id,
          title: rest[i].split("\n")[0].slice(0, 60),
          body: rest[i].trim(),
          minutes: 5,
          section: block.section,
          order: insertIdx + i + 1,
        }),
      });
      newBlocks.push(await res.json());
    }

    setBlocks((prev) => {
      const updated = prev.map((b) => (b.id === id ? { ...b, body: first.trim() } : b));
      updated.splice(insertIdx + 1, 0, ...newBlocks);
      return updated;
    });
    showStatus(`Split into ${1 + rest.length} blocks.`, "ok");
  };

  // ─── Merge block with next ────────────────────────────────────────────
  const handleMergeDown = async (id: string) => {
    const idx = blocks.findIndex((b) => b.id === id);
    if (idx < 0 || idx >= blocks.length - 1) return;
    const a = blocks[idx];
    const b = blocks[idx + 1];
    const mergedBody = [a.body, b.body].filter(Boolean).join("\n\n");
    const mergedTitle = a.title || b.title;

    await fetch(`/api/blocks/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: mergedTitle, body: mergedBody }),
    });
    await fetch(`/api/blocks/${b.id}`, { method: "DELETE" });

    setBlocks((prev) => {
      const next = [...prev];
      next[idx] = { ...a, title: mergedTitle, body: mergedBody };
      next.splice(idx + 1, 1);
      return next;
    });
    showStatus("Blocks merged.", "ok");
  };

  // ─── Drag end ────────────────────────────────────────────────────────
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIdx = blocks.findIndex((b) => b.id === active.id);
    const newIdx = blocks.findIndex((b) => b.id === over.id);
    const reordered = arrayMove(blocks, oldIdx, newIdx).map((b, i) => ({ ...b, order: i }));
    setBlocks(reordered);

    await fetch("/api/blocks/reorder", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId: lesson.id, orderedIds: reordered.map((b) => b.id) }),
    });
  };

  // ─── Title save ──────────────────────────────────────────────────────
  const handleTitleSave = async (newTitle: string) => {
    setTitleEditing(false);
    if (newTitle === lesson.title) return;
    await fetch(`/api/lessons/${lesson.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTitle }),
    });
    setLesson((prev) => ({ ...prev, title: newTitle }));
  };

  // ─── Render ──────────────────────────────────────────────────────────
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
      {/* Top bar */}
      <header
        style={{
          background: "var(--surface)",
          borderBottom: "1px solid var(--border)",
          padding: "10px 20px",
          display: "flex",
          alignItems: "center",
          gap: "16px",
          flexShrink: 0,
          zIndex: 10,
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            fontWeight: 500,
            letterSpacing: ".15em",
            color: "var(--accent)",
            background: "var(--accent-light)",
            padding: "3px 8px",
            borderRadius: "3px",
            border: "1px solid var(--accent)",
            flexShrink: 0,
          }}
        >
          LSB v0.1
        </span>

        {titleEditing ? (
          <input
            autoFocus
            defaultValue={lesson.title}
            onBlur={(e) => handleTitleSave(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleTitleSave((e.target as HTMLInputElement).value);
              if (e.key === "Escape") setTitleEditing(false);
            }}
            style={{
              fontSize: "1rem",
              fontFamily: "var(--font-serif)",
              color: "var(--text)",
              background: "transparent",
              border: "none",
              borderBottom: "1px solid var(--accent)",
              outline: "none",
              minWidth: "240px",
            }}
          />
        ) : (
          <h1
            onClick={() => setTitleEditing(true)}
            title="Click to edit title"
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "1rem",
              margin: 0,
              color: "var(--text)",
              cursor: "text",
              fontWeight: 400,
            }}
          >
            {lesson.title}
          </h1>
        )}

        {status && (
          <span
            style={{
              marginLeft: "auto",
              fontSize: "11px",
              fontFamily: "var(--font-mono)",
              padding: "3px 10px",
              borderRadius: "3px",
              background: status.type === "err" ? "#fde8e8" : status.type === "info" ? "#e8f0fe" : "#e8f0e6",
              color: status.type === "err" ? "#c0392b" : status.type === "info" ? "#1a4a6b" : "#2d5a27",
              border: `1px solid ${status.type === "err" ? "#f5b7b1" : status.type === "info" ? "#b3c6f0" : "#a8d5a2"}`,
            }}
          >
            {status.msg}
          </span>
        )}
      </header>

      {/* 3-column body */}
      <div
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "280px 1fr 300px",
          gap: "0",
          overflow: "hidden",
        }}
      >
        {/* ── LEFT: Raw Input ── */}
        <div
          style={{
            borderRight: "1px solid var(--border)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "12px 14px 8px",
              borderBottom: "1px solid var(--border)",
              fontFamily: "var(--font-mono)",
              fontSize: "10px",
              letterSpacing: ".1em",
              color: "var(--text-muted)",
            }}
          >
            RAW INPUT
          </div>
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={"Paste your lesson notes here...\n\nUse blank lines to separate blocks.\nBullets, headings — anything goes."}
            style={{
              flex: 1,
              padding: "12px 14px",
              border: "none",
              outline: "none",
              background: "var(--bg)",
              color: "var(--text)",
              resize: "none",
              fontSize: "12px",
              fontFamily: "var(--font-mono)",
              lineHeight: 1.7,
            }}
          />
          <div
            style={{
              padding: "10px 12px",
              borderTop: "1px solid var(--border)",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            <button onClick={handleImport} style={primaryBtnStyle}>
              ↓ Import to Blocks
            </button>
            <button onClick={handleCleanFormatting} style={secondaryBtnStyle}>
              ⊞ Clean Formatting
            </button>
            <button onClick={handleRemoveDuplicates} style={secondaryBtnStyle}>
              ⊟ Remove Exact Duplicates
            </button>
          </div>
        </div>

        {/* ── MIDDLE: Blocks ── */}
        <div style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div
            style={{
              padding: "12px 14px 8px",
              borderBottom: "1px solid var(--border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "10px",
                letterSpacing: ".1em",
                color: "var(--text-muted)",
              }}
            >
              BLOCKS ({blocks.length})
            </span>
            <button onClick={handleAddBlock} style={{ ...secondaryBtnStyle, padding: "3px 10px" }}>
              + Add Block
            </button>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px" }}>
            {blocks.length === 0 ? (
              <div style={{ color: "var(--text-muted)", fontSize: "12px", textAlign: "center", marginTop: "60px" }}>
                Import text or add a block manually.
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                  {blocks.map((block, idx) => (
                    <BlockCard
                      key={block.id}
                      block={block}
                      onUpdate={handleBlockUpdate}
                      onDelete={handleDeleteBlock}
                      onSplit={handleSplitBlock}
                      onMergeDown={handleMergeDown}
                      canMergeDown={idx < blocks.length - 1}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            )}
          </div>
        </div>

        {/* ── RIGHT: Preview + Export ── */}
        <div
          style={{
            borderLeft: "1px solid var(--border)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "12px 14px 8px",
              borderBottom: "1px solid var(--border)",
              fontFamily: "var(--font-mono)",
              fontSize: "10px",
              letterSpacing: ".1em",
              color: "var(--text-muted)",
            }}
          >
            LESSON CARD
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px", display: "flex", flexDirection: "column" }}>
            <LessonCardPreview lessonTitle={lesson.title} blocks={blocks} lessonId={lesson.id} />
          </div>
        </div>
      </div>
    </div>
  );
}

const primaryBtnStyle: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  background: "var(--accent)",
  color: "#fff",
  border: "none",
  borderRadius: "4px",
  fontSize: "12px",
  fontFamily: "var(--font-mono)",
  fontWeight: 500,
  cursor: "pointer",
  textAlign: "left",
};

const secondaryBtnStyle: React.CSSProperties = {
  width: "100%",
  padding: "6px 12px",
  background: "var(--surface2)",
  color: "var(--text)",
  border: "1px solid var(--border)",
  borderRadius: "4px",
  fontSize: "11px",
  fontFamily: "var(--font-mono)",
  cursor: "pointer",
  textAlign: "left",
};
