"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  useToast,
} from "@/components/ui";
import type { AdminTeamMemberDTO } from "@/lib/admin/team-service";
import { createStaffSchema, strongPasswordSchema } from "@/lib/schemas/admin-5b";

export function AdminTeamClient({
  initialMembers,
}: {
  initialMembers: AdminTeamMemberDTO[];
}) {
  const t = useTranslations("Admin.team");
  const tRoles = useTranslations("Admin.roles");
  const tCommon = useTranslations("Common");
  const { toast } = useToast();

  const [members, setMembers] = useState(initialMembers);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string>();

  const [resetTarget, setResetTarget] = useState<AdminTeamMemberDTO | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string>();
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  function mapError(code: string | undefined): string {
    switch (code) {
      case "EMAIL_EXISTS":
      case "PASSWORD_TOO_SHORT":
      case "PASSWORD_WEAK":
      case "OWNER_PROTECTED":
        return t(`errors.${code}`);
      default:
        return t("errors.GENERIC");
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(undefined);

    const parsed = createStaffSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      setCreateError(mapError(parsed.error.issues[0]?.message));
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = (await res.json()) as {
        data?: { member: AdminTeamMemberDTO };
        error?: { code?: string };
      };
      if (!res.ok || !json.data?.member) {
        setCreateError(mapError(json.error?.code));
        return;
      }

      setMembers((prev) => [...prev, json.data!.member]);
      setName("");
      setEmail("");
      setPassword("");
      toast(t("createdToast"), "success");
    } catch {
      setCreateError(t("errors.GENERIC"));
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(member: AdminTeamMemberDTO) {
    setUpdatingId(member.id);
    try {
      const res = await fetch(`/api/admin/team/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !member.active }),
      });
      const json = (await res.json()) as {
        data?: { member: AdminTeamMemberDTO };
        error?: { code?: string };
      };
      if (!res.ok || !json.data?.member) {
        toast(mapError(json.error?.code), "error");
        return;
      }
      setMembers((prev) => prev.map((m) => (m.id === member.id ? json.data!.member : m)));
      toast(t("updatedToast"), "success");
    } catch {
      toast(t("errors.GENERIC"), "error");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleResetPassword() {
    if (!resetTarget) return;
    setResetError(undefined);

    const parsed = strongPasswordSchema.safeParse(newPassword);
    if (!parsed.success) {
      setResetError(mapError(parsed.error.issues[0]?.message));
      return;
    }

    setUpdatingId(resetTarget.id);
    try {
      const res = await fetch(`/api/admin/team/${resetTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: parsed.data }),
      });
      const json = (await res.json()) as {
        data?: { member: AdminTeamMemberDTO };
        error?: { code?: string };
      };
      if (!res.ok || !json.data?.member) {
        setResetError(mapError(json.error?.code));
        return;
      }
      setMembers((prev) =>
        prev.map((m) => (m.id === resetTarget.id ? json.data!.member : m)),
      );
      setResetTarget(null);
      setNewPassword("");
      toast(t("updatedToast"), "success");
    } catch {
      setResetError(t("errors.GENERIC"));
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header>
        <p className="mb-2 type-eyebrow text-gold">{t("eyebrow")}</p>
        <h1 className="text-section font-bold">{t("title")}</h1>
        <p className="mt-1 text-base text-cream/70">{t("subtitle")}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>{t("createCard")}</CardTitle>
        </CardHeader>
        <CardBody className="pb-6">
          <form onSubmit={handleCreate} className="space-y-4">
            {createError && (
              <p
                role="alert"
                className="border border-red-400/50 bg-red-400/10 px-3 py-2 text-small text-red-200"
              >
                {createError}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label={t("nameLabel")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                type="email"
                dir="ltr"
                className="text-start"
                label={t("emailLabel")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                type="password"
                label={t("passwordLabel")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={creating}>
              {creating ? t("creating") : t("createButton")}
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("membersCard")}</CardTitle>
        </CardHeader>
        <CardBody className="pb-6">
          {/* Mobile stacked cards */}
          <ul className="space-y-3 md:hidden">
            {members.map((member) => (
              <li
                key={member.id}
                className="space-y-3 border border-gold/25 bg-ink/50 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-heading text-cream">{member.name}</p>
                    <p dir="ltr" className="truncate text-start text-small text-muted">
                      {member.email}
                    </p>
                  </div>
                  <Badge variant={member.role === "owner" ? "gold" : "outline"}>
                    {tRoles(member.role)}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={member.active ? "success" : "danger"}>
                    {member.active ? t("active") : t("disabled")}
                  </Badge>
                  {member.mustChangePassword && (
                    <Badge variant="muted">{t("mustChangeBadge")}</Badge>
                  )}
                </div>

                <div className="border-t border-gold/15 pt-3">
                  {member.role === "owner" ? (
                    <span className="text-small text-muted">{t("ownerProtected")}</span>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={updatingId === member.id}
                        onClick={() => void toggleActive(member)}
                      >
                        {member.active ? t("disable") : t("enable")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setResetTarget(member);
                          setNewPassword("");
                          setResetError(undefined);
                        }}
                      >
                        {t("resetPassword")}
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-gold/25 text-small text-gold-light">
                <tr>
                  <th className="py-3 text-start font-heading">{t("colMember")}</th>
                  <th className="py-3 text-start font-heading">{t("colRole")}</th>
                  <th className="py-3 text-start font-heading">{t("colStatus")}</th>
                  <th className="py-3 text-end font-heading">{t("colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {members.map((member) => (
                  <tr key={member.id}>
                    <td className="py-3">
                      <p className="text-cream">{member.name}</p>
                      <p dir="ltr" className="text-start text-small text-muted">
                        {member.email}
                      </p>
                    </td>
                    <td className="py-3">
                      <Badge variant={member.role === "owner" ? "gold" : "outline"}>
                        {tRoles(member.role)}
                      </Badge>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant={member.active ? "success" : "danger"}>
                          {member.active ? t("active") : t("disabled")}
                        </Badge>
                        {member.mustChangePassword && (
                          <Badge variant="muted">{t("mustChangeBadge")}</Badge>
                        )}
                      </div>
                    </td>
                    <td className="py-3 text-end">
                      {member.role === "owner" ? (
                        <span className="text-small text-muted">
                          {t("ownerProtected")}
                        </span>
                      ) : (
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={updatingId === member.id}
                            onClick={() => void toggleActive(member)}
                          >
                            {member.active ? t("disable") : t("enable")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setResetTarget(member);
                              setNewPassword("");
                              setResetError(undefined);
                            }}
                          >
                            {t("resetPassword")}
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      <Modal
        open={resetTarget !== null}
        onClose={() => updatingId === null && setResetTarget(null)}
        closeLabel={tCommon("close")}
        title={t("resetModalTitle")}
        footer={
          <>
            <Button
              variant="ghost"
              disabled={updatingId !== null}
              onClick={() => setResetTarget(null)}
            >
              {t("cancel")}
            </Button>
            <Button
              disabled={updatingId !== null}
              onClick={() => void handleResetPassword()}
            >
              {updatingId !== null ? t("saving") : t("confirmReset")}
            </Button>
          </>
        }
      >
        {resetTarget && (
          <div className="space-y-4">
            <p className="text-sm">{t("resetModalText", { name: resetTarget.name })}</p>
            <Input
              type="password"
              label={t("newPasswordLabel")}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setResetError(undefined);
              }}
              error={resetError}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
