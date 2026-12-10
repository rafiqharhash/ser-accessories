import type { Banner } from "@/generated/prisma/client";
import type { LocalizedText } from "@/shared/types/product";
import { opt } from "./_util";

export interface BannerDoc {
  _id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  image: string;
  imageKey?: string;
  link: string;
  active: boolean;
  sortOrder: number;
  version: number;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toBannerDoc(row: Banner): BannerDoc {
  return {
    _id: row.id,
    title: { ar: row.titleAr, en: row.titleEn },
    subtitle: { ar: row.subtitleAr, en: row.subtitleEn },
    image: row.image,
    imageKey: opt(row.imageKey),
    link: row.link,
    active: row.active,
    sortOrder: row.sortOrder,
    version: row.version,
    updatedBy: opt(row.updatedBy),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
