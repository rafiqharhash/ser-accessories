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
  Select,
  useToast,
} from "@/components/ui";
import type { AdminTeamMemberDTO } from "@/server/modules/admins/service";
import {
  ADMIN_ROLES,
  createAdminSchema,
  strongPasswordSchema,
} from "@/shared/schemas/admin-catalog";

type Role = (typeof ADMIN_ROLES)[number];

const KNOWN_ERRORS = new Set([
  "USERNAME_EXISTS",
  "USERNAME_INVALID",
  "EMAIL_EXISTS",
  "PASSWORD_TOO_SHORT",
  "PASSWORD_WEAK",
  "LAST_OWNER",
  "CANNOT_CHANGE_SELF",
  "USE_ACCOUNT_PAGE",
]);

interface ApiResult {
  data?: { member: AdminTeamMemberDTO };
  error?: { code?: string; details?: Record<string, string[] | undefined> };
}

/** Owners add admins, choose their role, set temporary passwords and turn access on or off. */
export function AdminTeamClient({
  initialMembers,
  currentAdminId,
}: {
  initialMembers: AdminTeamMemberDTO[];
  currentAdminId: string;
}) {
  const t = useTranslations("Admin.team");
  const tRoles = useTranslations("Admin.roles");
  const tCommon = useTranslations("Common");
  const { toast } = useToast();

  const [members, setMembers] = useState(initialMembers);
  const [form, setForm] = useState({
    username: "",
    name: "",
    email: "",
    role: "staff" as Role,
    password: "",
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string>();

  const [resetTarget, setResetTarget] = useState<AdminTeamMemberDTO | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string>();
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const roleOptions = ADMIN_ROLES.map((value) => ({ value, label: tRoles(value) }));

  function mapError(code: string | undefined): string {
    return code && KNOWN_ERRORS.has(code)
      ? t(`errors.${code}` as "errors.GENERIC")
      : t("errors.GENERIC");
  }

  /** Field errors from zod carry the code as their message (e.g. PASSWORD_WEAK). */
  function firstCode(result: ApiResult): string | undefined {
    const details = result.error?.details;
    const fromField = details && Object.values(details).flat().find(Boolean);
    return fromField ?? result.error?.code;
  }

  async function send(url: string, method: "POST" | "PATCH", body: unknown) {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as ApiResult;
    return { ok: res.ok && Boolean(json.data?.member), json };
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(undefined);

    const parsed = createAdminSchema.safeParse(form);
    if (!parsed.success) {
      setCreateError(mapError(parsed.error.issues[0]?.message));
      return;
    }

    setCreating(true);
    try {
      const { ok, json } = await send("/api/admin/team", "POST", form);
      if (!ok) {
        setCreateError(mapError(firstCode(json)));
        return;
      }
      setMembers((prev) => [...prev, json.data!.member]);
      setForm({ username: "", name: "", email: "", role: "staff", password: "" });
      toast(t("createdToast"), "success");
    } catch {
      setCreateError(t("errors.GENERIC"));
    } finally {
      setCreating(false);
    }
  }

  async function update(
    member: AdminTeamMemberDTO,
    change: { active?: boolean; role?: Role },
  ) {
    setUpdatingId(member.id);
    try {
      const { ok, json } = await send(`/api/admin/team/${member.id}`, "PATCH", change);
      if (!ok) {
        toast(mapError(firstCode(json)), "error");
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
      const { ok, json } = await send(`/api/admin/team/${resetTarget.id}`, "PATCH", {
        newPassword: parsed.data,
      });
      if (!ok) {
        setResetError(mapError(firstCode(json)));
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
        <p className="mb-2 type-eyebrow">{t("eyebrow")}</p>
        <h1 className="text-section">{t("title")}</h1>
        <p className="mt-2 text-base text-umber">{t("subtitle")}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>{t("createCard")}</CardTitle>
        </CardHeader>
        <CardBody className="pb-6">
          <form onSubmit={handleCreate} noValidate className="space-y-4">
            {createError && (
              <p
                role="alert"
                className="rounded-lg border border-red-400/50 bg-red-400/10 px-3 py-2 text-small text-red-800"
              >
                {createError}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label={t("usernameLabel")}
                hint={t("usernameHint")}
                dir="ltr"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="text-start"
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                required
              />
              <Input
                label={t("nameLabel")}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
              <Input
                type="email"
                dir="ltr"
                className="text-start"
                label={t("emailLabel")}
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
              <Select
                label={t("roleLabel")}
                options={roleOptions}
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as Role }))}
              />
              <Input
                type="password"
                autoComplete="new-password"
                label={t("passwordLabel")}
                hint={t("passwordHint")}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                required
              />
            </div>
            <p className="text-small text-umber">{t("rolesHelp")}</p>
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
        <CardBody className="overflow-x-auto pb-6">
          <table className="w-full min-w-[640px] text-start text-sm">
            <thead className="border-b border-espresso/12 text-small text-umber">
              <tr>
                <th className="py-3 text-start font-medium">{t("colMember")}</th>
                <th className="py-3 text-start font-medium">{t("colRole")}</th>
                <th className="py-3 text-start font-medium">{t("colStatus")}</th>
                <th className="py-3 text-end font-medium">{t("colActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-espresso/10">
              {members.map((member) => {
                const isSelf = member.id === currentAdminId;
                const busy = updatingId === member.id;
                return (
                  <tr key={member.id}>
                    <td className="py-3 pe-4">
                      <p className="text-espresso">
                        {member.name}{" "}
                        {isSelf && <span className="text-umber">({t("you")})</span>}
                      </p>
                      <p dir="ltr" className="text-start text-small text-umber">
                        @{member.username}
                        {member.email ? ` · ${member.email}` : ""}
                      </p>
                    </td>
                    <td className="py-3 pe-4">
                      {isSelf ? (
                        <Badge variant={member.role === "owner" ? "gold" : "outline"}>
                          {tRoles(member.role)}
                        </Badge>
                      ) : (
                        <Select
                          aria-label={t("roleFor", { name: member.name })}
                          options={roleOptions}
                          value={member.role}
                          disabled={busy}
                          onChange={(e) =>
                            void update(member, { role: e.target.value as Role })
                          }
                          className="min-w-32"
                        />
                      )}
                    </td>
                    <td className="py-3 pe-4">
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
                      {isSelf ? (
                        <span className="text-small text-umber">{t("selfHint")}</span>
                      ) : (
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() =>
                              void update(member, { active: !member.active })
                            }
                          >
                            {member.active ? t("disable") : t("enable")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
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
                );
              })}
            </tbody>
          </table>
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
              autoComplete="new-password"
              label={t("newPasswordLabel")}
              hint={t("passwordHint")}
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
