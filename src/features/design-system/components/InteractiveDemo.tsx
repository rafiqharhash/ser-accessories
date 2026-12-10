"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";

/** Interactive part of the showcase (modal + toast + form fields). */
export function InteractiveDemo() {
  const t = useTranslations("DesignSystem");
  const tc = useTranslations("Common");
  const ts = useTranslations("Sizes");
  const { toast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <Block title={t("forms")}>
        <div className="grid gap-6 md:grid-cols-2">
          <Input label={t("inputLabel")} placeholder={t("inputPlaceholder")} />
          <Input
            label={t("inputLabel")}
            placeholder={t("inputPlaceholder")}
            error={t("inputError")}
          />
          <Select
            label={t("selectLabel")}
            placeholder={t("selectPlaceholder")}
            options={[
              { value: "s", label: ts("s") },
              { value: "m", label: ts("m") },
              { value: "l", label: ts("l") },
            ]}
          />
          <Textarea label={t("textareaLabel")} placeholder={t("textareaPlaceholder")} />
        </div>
      </Block>

      <Block title={t("cards")}>
        <div className="grid gap-6 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <Card key={i} interactive>
              <CardHeader className="flex items-start justify-between gap-3">
                <CardTitle>{t("cardTitle")}</CardTitle>
                {i === 0 && <Badge variant="gold">{t("badgeNew")}</Badge>}
              </CardHeader>
              <CardBody>{t("cardText")}</CardBody>
              <CardFooter>
                <Button variant="outline" size="sm">
                  {t("cardAction")}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </Block>

      <Block title={t("modal")}>
        <Button onClick={() => setModalOpen(true)}>{t("modalOpen")}</Button>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={t("modalTitle")}
          closeLabel={tc("close")}
          footer={
            <>
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                {t("modalCancel")}
              </Button>
              <Button onClick={() => setModalOpen(false)}>{t("modalConfirm")}</Button>
            </>
          }
        >
          {t("modalBody")}
        </Modal>
      </Block>

      <Block title={t("toast")}>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => toast(t("toastSuccess"), "success")}>
            {t("toastSuccess")}
          </Button>
          <Button variant="outline" onClick={() => toast(t("toastError"), "error")}>
            {t("toastError")}
          </Button>
          <Button variant="ghost" onClick={() => toast(t("toastInfo"), "info")}>
            {t("toastInfo")}
          </Button>
        </div>
      </Block>
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-16">
      <h2 className="mb-2 text-2xl text-gold-deep">{title}</h2>
      <div className="mb-8 gold-line opacity-60" />
      {children}
    </section>
  );
}
