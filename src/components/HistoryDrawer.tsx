"use client";

import { useEffect, useState } from "react";
import { BookmarkPlus, Clock, FolderOpen, Trash2, X } from "lucide-react";
import {
  DraftSnapshot,
  deleteDraftSnapshot,
  listDraftSnapshots,
  saveDraftSnapshot,
} from "@/lib/draft-history";
import { WorkspaceState } from "@/lib/types";
import { cn } from "@/lib/utils";

export function HistoryDrawer({
  open,
  onClose,
  currentState,
  onLoadSnapshot,
}: {
  open: boolean;
  onClose: () => void;
  currentState: WorkspaceState;
  onLoadSnapshot: (snap: DraftSnapshot) => void;
}) {
  const [snapshots, setSnapshots] = useState<DraftSnapshot[]>([]);
  const [labelInput, setLabelInput] = useState("");
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const list = await listDraftSnapshots();
    setSnapshots(list);
  }

  useEffect(() => {
    if (open) void refresh();
  }, [open]);

  if (!open) return null;

  async function handleSave() {
    setSaving(true);
    try {
      await saveDraftSnapshot(currentState, labelInput || undefined);
      setLabelInput("");
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await deleteDraftSnapshot(id);
    await refresh();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#182016]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                Local Draft History
              </h2>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                Stored in browser IndexedDB. No account needed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Save current snapshot */}
        <div className="border-b border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-[#111610]">
          <div className="flex gap-2">
            <input
              type="text"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleSave();
              }}
              placeholder="Snapshot label (e.g. v2 APA Draft)"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Save
            </button>
          </div>
        </div>

        {/* Snapshot list */}
        <div className="pane-scroll flex-1 space-y-2 overflow-y-auto p-3.5">
          {snapshots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No saved snapshots yet. Save a version before switching styles or editing heavily.
            </div>
          ) : (
            snapshots.map((snap) => (
              <div
                key={snap.id}
                className="rounded-xl border border-slate-200 bg-white p-3 transition hover:border-indigo-300 dark:border-slate-800 dark:bg-[#1b2419] dark:hover:border-indigo-500/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {snap.label}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {snap.styleName}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {snap.title}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold",
                      snap.score >= 85
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    )}
                  >
                    {snap.score}%
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                  <span className="font-mono text-[10px] text-slate-400">
                    {new Date(snap.savedAt).toLocaleString()} · {snap.errorCount} rules
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadSnapshot(snap);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                    >
                      <FolderOpen className="h-3 w-3" />
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(snap.id)}
                      aria-label={`Delete snapshot ${snap.label}`}
                      className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
