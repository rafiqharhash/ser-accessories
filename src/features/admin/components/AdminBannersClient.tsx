"use client";

import { useId, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Badge,
  Button,
  buttonStyles,
  Card,
  CardBody,
  Input,
  Modal,
  useToast,
} from "@/components/ui";
import type { AdminBannerDTO } from "@/server/modules/banners/admin-service";
import { localize } from "@/shared/utils/format";
import { bannerInputSchema } from "@/shared/schemas/admin-catalog";
import { toPublicMediaUrl } from "@/shared/schemas/upload";
import { ClientUploadError, uploadFileToS3 } from "@/client/upload-client";

export function AdminBannersClient({
  initialBanners,
}: {
  initialBanners: AdminBannerDTO[];
}) {
  const t = useTranslations("Admin.banners");
  const tCommon = useTranslations("Common");
  const tUpload = useTranslations("Checkout.uploadErrors");
  const locale = useLocale();
  const { toast } = useToast();
  const uploadId = useId();

  const [banners, setBanners] = useState(initialBanners);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBannerDTO | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminBannerDTO | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const [titleEn, setTitleEn] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [subtitleEn, setSubtitleEn] = useState("");
  const [subtitleAr, setSubtitleAr] = useState("");
  const [link, setLink] = useState("/shop");
  const [image, setImage] = useState("");
  const [imageKey, setImageKey] = useState<string | undefined>();
  const [active, setActive] = useState(true);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>();

  function openCreate() {
    setEditing(null);
    setTitleEn("");
    setTitleAr("");
    setSubtitleEn("");
    setSubtitleAr("");
    setLink("/shop");
    setImage("");
    setImageKey(undefined);
    setActive(true);
    setFormError(undefined);
    setModalOpen(true);
  }

  function openEdit(banner: AdminBannerDTO) {
    setEditing(banner);
    setTitleEn(banner.title.en);
    setTitleAr(banner.title.ar);
    setSubtitleEn(banner.subtitle.en);
    setSubtitleAr(banner.subtitle.ar);
    setLink(banner.link);
    setImage(banner.image);
    setImageKey(banner.imageKey);
    setActive(banner.active);
    setFormError(undefined);
    setModalOpen(true);
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    try {
      setUploadProgress(0);
      const key = await uploadFileToS3({
        file,
        purpose: "banner-image",
        onProgress: setUploadProgress,
      });
      setImageKey(key);
      setImage(toPublicMediaUrl(key));
    } catch (caught) {
      const code = caught instanceof ClientUploadError ? caught.code : "UPLOAD_FAILED";
      toast(tUpload(code), "error");
    } finally {
      setUploadProgress(null);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(undefined);

    const payload = {
      title: { ar: titleAr.trim(), en: titleEn.trim() },
      subtitle: { ar: subtitleAr.trim(), en: subtitleEn.trim() },
      image: image.trim(),
      ...(imageKey ? { imageKey } : {}),
      link: link.trim(),
      active,
    };

    const parsed = bannerInputSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(t("error"));
      return;
    }

    setSaving(true);
    try {
      const endpoint = editing
        ? `/api/admin/banners/${editing.id}`
        : "/api/admin/banners";
      const method = editing ? "PATCH" : "POST";
      const body = editing ? { ...parsed.data, version: editing.version } : parsed.data;

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as {
        data?: { banner: AdminBannerDTO };
      };
      if (!res.ok || !json.data?.banner) {
        setFormError(t("error"));
        return;
      }

      if (editing) {
        setBanners((prev) =>
          prev.map((b) => (b.id === editing.id ? json.data!.banner : b)),
        );
      } else {
        setBanners((prev) => [...prev, json.data!.banner]);
      }

      setModalOpen(false);
      toast(t("savedToast"), "success");
    } catch {
      setFormError(t("error"));
    } finally {
      setSaving(false);
    }
  }

  async function persistOrder(nextList: AdminBannerDTO[]) {
    setBanners(nextList);
    try {
      const res = await fetch("/api/admin/banners/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: nextList.map((b) => b.id) }),
      });
      const json = (await res.json()) as {
        data?: { banners: AdminBannerDTO[] };
      };
      if (!res.ok || !json.data?.banners) throw new Error("REORDER_FAILED");
      setBanners(json.data.banners);
      toast(t("reorderedToast"), "success");
    } catch {
      toast(t("error"), "error");
    }
  }

  function moveBanner(from: number, to: number) {
    if (to < 0 || to >= banners.length || from === to) return;
    const next = [...banners];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    void persistOrder(next);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/banners/${pendingDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast(t("error"), "error");
        return;
      }
      setBanners((prev) => prev.filter((b) => b.id !== pendingDelete.id));
      setPendingDelete(null);
      toast(t("deletedToast"), "success");
    } catch {
      toast(t("error"), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 type-eyebrow">{t("eyebrow")}</p>
          <h1 className="text-section font-bold">{t("title")}</h1>
          <p className="mt-1 text-base text-espresso/70">{t("subtitle")}</p>
        </div>
        <Button onClick={openCreate}>{t("newBanner")}</Button>
      </header>

      {banners.length === 0 ? (
        <Card>
          <CardBody className="space-y-3 py-14 text-center">
            <h2 className="text-lg text-gold-deep">{t("emptyTitle")}</h2>
            <p className="text-sm text-espresso/70">{t("emptyText")}</p>
            <Button variant="outline" size="sm" onClick={openCreate}>
              {t("newBanner")}
            </Button>
          </CardBody>
        </Card>
      ) : (
        <ul className="space-y-4">
          {banners.map((banner, idx) => {
            const title = localize(banner.title, locale);
            const subtitle = localize(banner.subtitle, locale);

            return (
              <li
                key={banner.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) moveBanner(dragIndex, idx);
                  setDragIndex(null);
                }}
              >
                <Card>
                  <CardBody className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={banner.image}
                      alt={title}
                      width={160}
                      height={96}
                      loading="lazy"
                      decoding="async"
                      className="h-24 w-40 shrink-0 border border-espresso/12 object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-medium text-espresso">{title}</h3>
                        <Badge variant={banner.active ? "success" : "muted"}>
                          {banner.active ? "ON" : "OFF"}
                        </Badge>
                      </div>
                      {subtitle && <p className="text-sm text-espresso/75">{subtitle}</p>}
                      {banner.link && (
                        <p dir="ltr" className="text-start text-small text-umber">
                          {banner.link}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={idx === 0}
                        onClick={() => moveBanner(idx, idx - 1)}
                      >
                        {t("moveUp")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={idx === banners.length - 1}
                        onClick={() => moveBanner(idx, idx + 1)}
                      >
                        {t("moveDown")}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(banner)}
                      >
                        {t("edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-700"
                        onClick={() => setPendingDelete(banner)}
                      >
                        {t("delete")}
                      </Button>
                    </div>
                  </CardBody>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        closeLabel={tCommon("close")}
        title={editing ? t("editBanner") : t("newBanner")}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p
              role="alert"
              className="rounded-lg border border-red-400/50 bg-red-400/10 px-3 py-2 text-small text-red-800"
            >
              {formError}
            </p>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <input
                id={uploadId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="peer sr-only"
                onChange={(e) => {
                  void handleUpload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <label
                htmlFor={uploadId}
                className={buttonStyles("outline", "sm", "cursor-pointer")}
              >
                {t("uploadImage")}
              </label>
              {uploadProgress !== null && (
                <span className="text-small text-gold-deep">
                  {t("uploading", { percent: uploadProgress })}
                </span>
              )}
            </div>
            {image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                alt={titleEn || "Banner preview"}
                width={640}
                height={112}
                loading="lazy"
                decoding="async"
                className="h-28 w-full border border-espresso/12 object-cover"
              />
            )}
          </div>

          <Input
            label={t("titleEn")}
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            required
          />
          <Input
            label={t("titleAr")}
            value={titleAr}
            onChange={(e) => setTitleAr(e.target.value)}
            required
          />
          <Input
            label={t("subtitleEn")}
            value={subtitleEn}
            onChange={(e) => setSubtitleEn(e.target.value)}
          />
          <Input
            label={t("subtitleAr")}
            value={subtitleAr}
            onChange={(e) => setSubtitleAr(e.target.value)}
          />
          <Input
            dir="ltr"
            className="text-start"
            label={t("linkLabel")}
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />

          <label className="flex cursor-pointer items-center gap-2 text-sm text-espresso">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="size-4 accent-espresso"
            />
            {t("activeLabel")}
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" disabled={saving} onClick={() => setModalOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={saving || !image}>
              {saving ? t("saving") : t("save")}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={pendingDelete !== null}
        onClose={() => !saving && setPendingDelete(null)}
        closeLabel={tCommon("close")}
        title={t("confirmDeleteTitle")}
        footer={
          <>
            <Button
              variant="ghost"
              disabled={saving}
              onClick={() => setPendingDelete(null)}
            >
              {t("cancel")}
            </Button>
            <Button disabled={saving} onClick={() => void confirmDelete()}>
              {t("confirmDeleteButton")}
            </Button>
          </>
        }
      >
        {pendingDelete && (
          <p className="text-sm">
            {t("confirmDeleteText", {
              title: localize(pendingDelete.title, locale),
            })}
          </p>
        )}
      </Modal>
    </div>
  );
}
