"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import type { Block, Section } from "@/types";

interface Props {
  block: Block;
  onUpdate: (id: string, changes: Partial<Block>) => void;
  onDelete: (id: string) => void;
  onSplit: (id: string) => void;
  onMergeDown: (id: string) => void;
  canMergeDown: boolean;
}

const SECTION_LABELS: Record<Section, string> = {
  intro: "INTRO",
  core: "CORE",
  closing: "CLOSING",
};

const SECTION_COLORS: Record<Section, string> = {
  intro: "#1a4a6b",
  core: "#2d5a27",
  closing: "#7a3b1e",
};

const SECTION_BG: Record<Section, string> = {
  intro: "#e8f2f9",
  core: "#e8f0e6",
  closing: "#f5eae0",
};

export default function BlockCard({ block, onUpdate, onDelete, onSplit, onMergeDown, canMergeDown }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const [expanded, setExpanded] = useState(true);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const sectionColor = SECTION_COLORS[block.section];
  const sectionBg = SECTION_BG[block.section];

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        border: `1px solid ${sectionColor}40`,
        borderLeft: `3px solid ${sectionColor}`,
        background: "var(--surface)",
        borderRadius: "4px",
        marginBottom: "8px",
        overflow: "hidden",
      }}
    >
      {/* Header row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "6px 8px",
          background: sectionBg,
          borderBottom: expanded ? `1px solid ${sectionColor}20` : "none",
        }}
      >
        {/* Drag handle */}
        <span
          {...attributes}
          {...listeners}
          style={{
            cursor: isDragging ? "grabbing" : "grab",
            color: "var(--text-muted)",
            fontSize: "14px",
            userSelect: "none",
            flexShrink: 0,
            lineHeight: 1,
          }}
          title="Drag to reorder"
        >
          ⠿
        </span>

        {/* Section badge */}
        <select
          value={block.section}
          onChange={(e) => onUpdate(block.id, { section: e.target.value as Section })}
          style={{
            fontSize: "10px",
            fontFamily: "var(--font-mono)",
            fontWeight: 500,
            color: sectionColor,
            background: "transparent",
            border: "none",
            padding: "1px 2px",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <option value="intro">INTRO</option>
          <option value="core">CORE</option>
          <option value="closing">CLOSING</option>
        </select>

        {/* Title */}
        <input
          type="text"
          value={block.title}
          onChange={(e) => onUpdate(block.id, { title: e.target.value })}
          placeholder="Block title…"
          style={{
            flex: 1,
            fontSize: "12px",
            fontFamily: "var(--font-mono)",
            fontWeight: 500,
            color: "var(--text)",
            background: "transparent",
            border: "none",
            padding: "1px 0",
            minWidth: 0,
            outline: "none",
          }}
        />

        {/* Minutes */}
        <input
          type="number"
          value={block.minutes}
          min={1}
          max={180}
          onChange={(e) => onUpdate(block.id, { minutes: parseInt(e.target.value) || 1 })}
          style={{
            width: "44px",
            fontSize: "11px",
            fontFamily: "var(--font-mono)",
            color: "var(--text-muted)",
            background: "transparent",
            border: "1px solid var(--border)",
            borderRadius: "3px",
            padding: "1px 4px",
            textAlign: "center",
            flexShrink: 0,
          }}
          title="Duration in minutes"
        />
        <span style={{ fontSize: "10px", color: "var(--text-muted)", flexShrink: 0 }}>min</span>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: "2px", flexShrink: 0 }}>
          <button
            onClick={() => setExpanded(!expanded)}
            title={expanded ? "Collapse" : "Expand"}
            style={btnStyle}
          >
            {expanded ? "▴" : "▾"}
          </button>
          <button onClick={() => onSplit(block.id)} title="Split block at blank line" style={btnStyle}>
            ⊟
          </button>
          {canMergeDown && (
            <button onClick={() => onMergeDown(block.id)} title="Merge with block below" style={btnStyle}>
              ⊕
            </button>
          )}
          <button
            onClick={() => onDelete(block.id)}
            title="Delete block"
            style={{ ...btnStyle, color: "#c0392b" }}
          >
            ✕
          </button>
        </div>
      </div>

      {/* Body */}
      {expanded && (
        <textarea
          value={block.body}
          onChange={(e) => onUpdate(block.id, { body: e.target.value })}
          placeholder="Block content…"
          rows={Math.max(2, (block.body.match(/\n/g) || []).length + 2)}
          style={{
            display: "block",
            width: "100%",
            padding: "8px 10px",
            fontSize: "12px",
            color: "var(--text)",
            background: "var(--surface)",
            border: "none",
            outline: "none",
            fontFamily: "var(--font-mono)",
            lineHeight: 1.6,
          }}
        />
      )}
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  background: "transparent",
  border: "none",
  padding: "2px 4px",
  fontSize: "13px",
  color: "var(--text-muted)",
  borderRadius: "3px",
  lineHeight: 1,
  cursor: "pointer",
};
