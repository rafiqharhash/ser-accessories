"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, buttonStyles } from "@/components/ui";

export interface ReceiptViewerProps {
  present: boolean;
  isPdf: boolean;
  url?: string;
  mediaUnavailable?: boolean;
  onRefreshLinks: () => void;
  refreshing?: boolean;
}

export function ReceiptViewer({
  present,
  isPdf,
  url,
  mediaUnavailable,
  onRefreshLinks,
  refreshing,
}: ReceiptViewerProps) {
  const t = useTranslations("Admin.orderDetail");
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  if (!present) {
    return <p className="text-sm text-umber">{t("noReceipt")}</p>;
  }

  if (mediaUnavailable || !url) {
    return (
      <div className="space-y-3 border border-amber-400/40 bg-canvas/60 p-4 text-sm text-amber-800">
        <p>{t("mediaUnavailable")}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={onRefreshLinks}
          disabled={refreshing}
        >
          {t("refreshLinks")}
        </Button>
      </div>
    );
  }

  if (isPdf) {
    return (
      <div className="space-y-3 border border-espresso/20 bg-canvas/60 p-4">
        <p className="text-sm text-espresso/80">{t("pdfHint")}</p>
        <div className="flex flex-wrap gap-2">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonStyles("primary", "sm")}
          >
            {t("openPdf")}
          </a>
          <Button
            variant="outline"
            size="sm"
            onClick={onRefreshLinks}
            disabled={refreshing}
          >
            {t("refreshLinks")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
          disabled={zoom >= 3}
        >
          {t("zoomIn")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
          disabled={zoom <= 0.5}
        >
          {t("zoomOut")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setRotation((r) => (r + 90) % 360)}
        >
          {t("rotate")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setZoom(1);
            setRotation(0);
          }}
        >
          {t("zoomReset")}
        </Button>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonStyles("ghost", "sm")}
        >
          {t("openInNewTab")}
        </a>
        <Button variant="ghost" size="sm" onClick={onRefreshLinks} disabled={refreshing}>
          {t("refreshLinks")}
        </Button>
      </div>

      <div
        aria-label={t("receiptViewerLabel")}
        className="flex max-h-[28rem] min-h-64 items-center justify-center overflow-auto border border-espresso/20 bg-canvas p-4"
      >
        {/* Presigned private S3 URLs are short-lived and dynamic, so a plain <img> avoids image-optimizer proxying. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={t("receiptViewerLabel")}
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
          }}
          className="max-h-96 max-w-full object-contain transition-transform duration-200"
        />
      </div>
    </div>
  );
}
