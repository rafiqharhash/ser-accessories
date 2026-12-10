"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge, Button, buttonStyles } from "@/components/ui";
import { ClientUploadError, uploadFileToS3 } from "@/lib/upload-client";

export interface ReceiptUploaderProps {
  receiptKey?: string;
  onChange: (key: string | undefined) => void;
  error?: string;
}

export function ReceiptUploader({ receiptKey, onChange, error }: ReceiptUploaderProps) {
  const t = useTranslations("Checkout");
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string>();
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function startUpload(selectedFile: File) {
    setUploading(true);
    setUploadError(undefined);
    setProgress(0);
    onChange(undefined);

    try {
      const key = await uploadFileToS3({
        file: selectedFile,
        purpose: "receipt",
        onProgress: setProgress,
      });
      onChange(key);
    } catch (caught) {
      const code = caught instanceof ClientUploadError ? caught.code : "UPLOAD_FAILED";
      setUploadError(t(`uploadErrors.${code}`));
      setProgress(null);
    } finally {
      setUploading(false);
    }
  }

  function handleFileSelect(selected: File | undefined) {
    if (!selected) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    setFile(selected);
    if (selected.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(selected));
    } else {
      setPreviewUrl(undefined);
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
    void startUpload(selected);
  }

  function handleRemove() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(undefined);
    setProgress(null);
    setUploadError(undefined);
    onChange(undefined);
  }

  const displayError = uploadError ?? error;

  return (
    <div className="space-y-3">
      <div>
        <p className="type-label text-gold-light">{t("receiptLabel")}</p>
        <p className="mt-1 text-small text-muted">{t("receiptHint")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept="image/*,.heic,.heif,application/pdf"
          className="peer sr-only"
          onChange={(event) => handleFileSelect(event.target.files?.[0])}
        />
        <label
          htmlFor={inputId}
          className={buttonStyles(
            "outline",
            "sm",
            "cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold-light",
          )}
        >
          {file ? t("replaceReceipt") : t("chooseReceipt")}
        </label>

        {file && !uploading && (
          <Button variant="ghost" size="sm" onClick={handleRemove}>
            {t("removeReceipt")}
          </Button>
        )}

        {uploadError && file && !uploading && (
          <Button variant="outline" size="sm" onClick={() => void startUpload(file)}>
            {t("retryUpload")}
          </Button>
        )}
      </div>

      {uploading && progress !== null && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-small text-gold-light">
            <span>{t("uploading", { percent: progress })}</span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 w-full overflow-hidden bg-ink"
          >
            <div
              className="h-full bg-linear-to-r from-gold-dark via-gold to-gold-light transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {file && !uploading && !uploadError && receiptKey && (
        <div className="flex flex-wrap items-center gap-3 border border-gold/30 bg-ink/60 p-3">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={file.name}
              width={64}
              height={64}
              loading="lazy"
              decoding="async"
              className="size-16 border border-gold/25 object-cover"
            />
          ) : (
            <Badge variant="outline">
              {file.type === "application/pdf" ? "PDF" : "IMG"}
            </Badge>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate text-sm text-cream">{file.name}</p>
            <Badge variant="success">
              {file.type === "application/pdf" ? t("pdfAttached") : t("uploaded")}
            </Badge>
          </div>
        </div>
      )}

      {displayError && (
        <p role="alert" className="text-sm text-red-300">
          {displayError}
        </p>
      )}
    </div>
  );
}
