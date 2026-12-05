"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { type DragEvent, useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import {
  ACCEPTED_EXTENSIONS,
  canManageDocuments,
  describeUploadError,
  formatSize,
  hasInFlight,
  validateFile,
} from "@/lib/documents";
import { createPoller } from "@/lib/polling";
import type { DocumentOut, DocumentStatus } from "@/lib/types";
import { buttonClass } from "@/lib/ui";
import { useMe } from "@/lib/user-context";

const POLL_MS = 3000;
const STATUS_LABEL: Record<DocumentStatus, { text: string; className: string }> = {
  queued: { text: "Antre", className: "bg-surface-alt text-foreground" },
  processing: { text: "Diproses", className: "bg-info-soft text-info-text" },
  ready: { text: "Siap", className: "bg-success-soft text-success-text" },
  failed: { text: "Gagal", className: "bg-danger-soft text-danger-text" },
};

export default function KnowledgePage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const canManage = canManageDocuments(me, id);
  const [documents, setDocuments] = useState<DocumentOut[] | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    setDocuments(await api.listDocuments(id));
  }, [id]);

  useEffect(() => {
    api
      .listDocuments(id)
      .then(setDocuments)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Tidak dapat memuat dokumen."));
  }, [id]);

  const inFlight = documents !== null && hasInFlight(documents);
  useEffect(() => {
    if (!inFlight) return;
    const poller = createPoller({
      run: refresh,
      intervalMs: POLL_MS,
      isHidden: () => document.visibilityState === "hidden",
    });
    poller.start();
    return () => poller.stop();
  }, [inFlight, refresh]);

  async function upload(files: FileList | File[]) {
    setError("");
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const problem = validateFile(file);
        if (problem) {
          setError(`${file.name}: ${problem}`);
          continue;
        }
        try {
          await api.uploadDocument(id, file);
        } catch (e) {
          setError(`${file.name}: ${describeUploadError(e)}`);
        }
      }
      await refresh();
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (canManage && !uploading) void upload(event.dataTransfer.files);
  }

  async function act(action: () => Promise<unknown>, fallback: string) {
    setError("");
    try {
      await action();
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : fallback);
    }
  }

  function remove(doc: DocumentOut) {
    if (!window.confirm(`Hapus "${doc.filename}"? Potongan teksnya juga akan dihapus.`)) return;
    void act(() => api.deleteDocument(id, doc.id), "Dokumen tidak dapat dihapus.");
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Knowledge</h1>
        <Link href={`/workspaces/${id}`} className="text-sm text-muted hover:text-foreground">
          Kembali ke workspace
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted">
        Dokumen yang diunggah menjadi sumber jawaban AI Assistant untuk workspace ini.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger-text">
          {error}
        </p>
      )}

      {canManage && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`mt-4 rounded-lg border border-neutral border-dashed p-6 text-center text-sm ${
            dragging ? "border-primary bg-surface-alt" : "border-line"
          }`}
        >
          <p>Tarik berkas ke sini, atau</p>
          <input
            ref={fileInput}
            type="file"
            multiple
            accept={ACCEPTED_EXTENSIONS.join(",")}
            disabled={uploading}
            onChange={(e) => e.target.files && void upload(e.target.files)}
            className="sr-only"
            id="file-input"
          />
          <label
            htmlFor="file-input"
            className={`${buttonClass} mt-2 inline-block cursor-pointer ${uploading ? "opacity-50" : ""}`}
          >
            {uploading ? "Mengunggah…" : "Pilih berkas"}
          </label>
          <p className="mt-2 text-xs text-muted">PDF, DOCX, TXT, MD. Maksimal 20 MB per berkas.</p>
        </div>
      )}

      {documents === null ? (
        !error && <p className="mt-6 text-sm text-muted">Memuat…</p>
      ) : documents.length === 0 ? (
        <p className="mt-6 rounded-lg border border-line bg-surface p-6 text-center text-sm text-muted">
          Belum ada dokumen
        </p>
      ) : (
        <table className="mt-6 w-full rounded-lg border border-line bg-surface text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="px-3 py-2">Nama</th>
              <th className="px-3 py-2">Ukuran</th>
              <th className="px-3 py-2">Hal.</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Diunggah</th>
              {canManage && <th className="px-3 py-2" />}
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => {
              const status = STATUS_LABEL[doc.status];
              return (
                <tr key={doc.id} className="border-t border-line align-top">
                  <td className="px-3 py-2 break-all">{doc.filename}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{formatSize(doc.size_bytes)}</td>
                  <td className="px-3 py-2">{doc.page_count ?? "–"}</td>
                  <td className="px-3 py-2">
                    <span className={`chip ${status.className}`}>{status.text}</span>
                    {doc.status === "failed" && doc.error && (
                      <p className="mt-1 text-xs text-danger-text">{doc.error}</p>
                    )}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {new Date(doc.created_at).toLocaleString("id-ID")}
                  </td>
                  {canManage && (
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {doc.status === "failed" && (
                        <button
                          onClick={() =>
                            void act(() => api.retryDocument(id, doc.id), "Tidak dapat mencoba ulang.")
                          }
                          className="btn btn-secondary btn-sm mr-2"
                        >
                          Coba lagi
                        </button>
                      )}
                      <button onClick={() => remove(doc)} className="btn btn-danger btn-sm">
                        Hapus
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
