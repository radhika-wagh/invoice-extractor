import styles from "./bill-preview.module.css";

interface PdfPreviewProps {
  url: string;
  fileName: string;
}

export function PdfPreview({ url, fileName }: PdfPreviewProps) {
  return (
    <div className={styles.pdfWrapper}>
      <iframe
        src={url}
        title={`PDF preview of ${fileName}`}
        className={styles.pdfFrame}
      />
      <p className={styles.pdfFallback}>
        <a href={url} target="_blank" rel="noreferrer">
          Open PDF
        </a>
      </p>
    </div>
  );
}
