"use client";

import type { Position } from "@/lib/positions";
import { SpeechPlayer } from "./SpeechPlayer";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MaterialSummary } from "@/lib/materials";
import { ConnectsStrip } from "./ConnectsStrip";
import { PaperSummaryCard } from "./PaperSummaryCard";
import { QuizPanel } from "./QuizPanel";
import { DocumentViewer } from "./DocumentViewer";
import { ReadingChat } from "./ReadingChat";
import { TeachBack } from "./TeachBack";
import { SelectionMenu } from "./SelectionMenu";
import { noteRequest } from "@/lib/note-request";

export function SavedMaterialView({ id }: { id: string }) {
  const [position, setPosition] = useState<Position | null>();
  const [expanded, setExpanded] = useState(false);
  const [material, setMaterial] = useState<MaterialSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    noteRequest<{ material: MaterialSummary; position?: Position | null }>(
      `/api/materials/${encodeURIComponent(id)}`, "Could not load this reading.", { signal: controller.signal },
    )
      .then(({ material, position }) => {
        if (controller.signal.aborted) return;
        setPosition(position);
        setMaterial(material);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load material.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id]);

  if (loading) {
    return (
      <div className="card page-narrow">
        <p className="status">Loading saved reading...</p>
      </div>
    );
  }

  if (error || !material) {
    return (
      <div className="card page-narrow">
        <p className="error" role="alert">
          {error ?? "Material not found."}
        </p>
        <Link href="/read" className="clear-btn">
          Add a new page
        </Link>
      </div>
    );
  }

  return (
    <SpeechPlayer>
    <div className="study-reader">
      <DocumentViewer initial={position} material={material} expanded={expanded} setExpanded={setExpanded} />
      <StudyTools initial={material} onAsk={() => setExpanded(false)} />
      <Link href="/read" className="inline-link another-page">+ Add another page or paper</Link>
    </div>
    </SpeechPlayer>
  );
}

export function StudyTools({ initial, passage = "", onAsk }: {
  initial: MaterialSummary; passage?: string; onAsk?: () => void;
}) {
  const [selectedPassage, setSelectedPassage] = useState(passage);
  const [material, setMaterial] = useState(initial);
  return (
    <>
      <div className="study-panel">
        <ReadingChat material={material} passage={selectedPassage} clear={() => setSelectedPassage("")} />
        <TeachBack key={material.id} id={material.id} />
        <ConnectsStrip materialId={material.id} automatic={!!material.discoveryPending} />
        <details className="study-tools">
          <summary>Study tools · Summary and quiz</summary>
          <div className="stack" data-selectable="tools">
            <PaperSummaryCard material={material} onUpdated={setMaterial} />
            <QuizPanel materialId={material.id} />
          </div>
        </details>
      </div>
      <SelectionMenu materialId={material.id} language={material.language} onAsk={(text) => {
        onAsk?.();
        setSelectedPassage(text);
        requestAnimationFrame(() => {
          const input = document.getElementById("doubt-input");
          input?.focus({ preventScroll: true });
          input?.scrollIntoView({ block: "center" });
        });
      }} />
    </>
  );
}
