"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ACCEPT_TYPES,
  getFileKind,
  getFileValidationError,
} from "../lib/file-rules";
import { PdfPreview } from "./pdf-preview";
import styles from "./bill-preview.module.css";

interface PreviewState {
  file: File;
  url: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BillPreview() {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const validationError = file ? getFileValidationError(file) : null;
  const isValidFile = file !== null && validationError === null;
  const fileKind = isValidFile ? getFileKind(file) : null;

  useEffect(() => {
    if (!file || getFileValidationError(file) !== null) {
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview({ file, url });

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
  }

  function handleClear() {
    setFile(null);
    setPreview(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  const activePreview =
    isValidFile && preview !== null && preview.file === file ? preview : null;
  const imageLoadFailed =
    activePreview !== null && failedUrl === activePreview.url;

  return (
    <section className={styles.container}>
      <div className={styles.controls}>
        <label htmlFor={inputId} className={styles.label}>
          Choose a bill (photo or PDF)
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ACCEPT_TYPES}
          onChange={handleChange}
        />
        {file !== null && (
          <button
            type="button"
            onClick={handleClear}
            className={styles.clearButton}
          >
            Clear
          </button>
        )}
      </div>

      {validationError !== null && (
        <p role="alert" className={styles.error}>
          {validationError}
        </p>
      )}

      {isValidFile && (
        <>
          <p className={styles.fileMeta}>
            {file.name} ({formatFileSize(file.size)})
          </p>

          {activePreview !== null && (
            <div className={styles.previewBox}>
              {fileKind === "image" &&
                (imageLoadFailed ? (
                  <p role="alert" className={styles.error}>
                    This image could not be displayed in your browser.
                  </p>
                ) : (
                  <img
                    src={activePreview.url}
                    alt={`Preview of ${file.name}`}
                    className={styles.image}
                    onError={() => setFailedUrl(activePreview.url)}
                  />
                ))}

              {fileKind === "pdf" && (
                <PdfPreview url={activePreview.url} fileName={file.name} />
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
