"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import type { InviteCreated, Member, Role, Workspace } from "@/lib/types";
import { buttonClass, inputClass } from "@/lib/ui";
import { useMe } from "@/lib/user-context";

const ROLES = ["manager", "member", "viewer"] as const;

export default function WorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useMe();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invite, setInvite] = useState<InviteCreated | null>(null);
  const [error, setError] = useState("");

  const canAdmin = user.is_admin || workspace?.role === "admin";
  const fail = (e: unknown, fallback: string) => setError(e instanceof ApiError ? e.message : fallback);

  const load = useCallback(() => {
    const failLoad = (e: unknown, fallback: string) =>
      setError(e instanceof ApiError ? e.message : fallback);
    api
      .get<Workspace>(`/workspaces/${id}`)
      .then(setWorkspace)
      .catch((e) => failLoad(e, "Workspace not found"));
    api
      .get<Member[]>(`/workspaces/${id}/members`)
      .then(setMembers)
      .catch((e) => failLoad(e, "Could not load members"));
  }, [id]);
  useEffect(load, [load]);

  async function changeRole(userId: string, role: Role) {
    setError("");
    try {
      await api.patch(`/workspaces/${id}/members/${userId}`, { role });
      load();
    } catch (e) {
      fail(e, "Could not change role");
    }
  }

  async function remove(userId: string) {
    setError("");
    try {
      await api.delete(`/workspaces/${id}/members/${userId}`);
      load();
    } catch (e) {
      fail(e, "Could not remove member");
    }
  }

  async function sendInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    try {
      const created = await api.post<InviteCreated>(`/workspaces/${id}/invites`, {
        email: form.get("email"),
        role: form.get("role"),
      });
      setInvite(created);
      formElement.reset();
    } catch (e) {
      fail(e, "Could not create invitation");
    }
  }

  return (
    <div>
      <h1 className="text-3xl">{workspace?.name ?? "Workspace"}</h1>
      {error && <p className="mt-2 text-sm text-danger-text">{error}</p>}
      <nav className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link href={`/workspaces/${id}/knowledge`} className="chip hover:bg-surface-alt hover:text-foreground">
          Knowledge
        </Link>
        <Link href={`/workspaces/${id}/assistant`} className="chip hover:bg-surface-alt hover:text-foreground">
          AI Assistant
        </Link>
        <Link href={`/workspaces/${id}/data`} className="chip hover:bg-surface-alt hover:text-foreground">
          Tanya data
        </Link>
        <Link href={`/workspaces/${id}/data/sources`} className="chip hover:bg-surface-alt hover:text-foreground">
          Sumber data
        </Link>
      </nav>

      <h2 className="mt-6 text-lg font-medium">Members</h2>
      <table className="card mt-3 w-full text-sm">
        <thead className="text-left text-muted">
          <tr>
            <th className="px-4 py-2">Email</th>
            <th className="px-4 py-2">Role</th>
            {canAdmin && <th className="px-4 py-2" />}
          </tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.user_id} className="border-t border-line">
              <td className="px-4 py-2">{m.email}</td>
              <td className="px-4 py-2">
                {canAdmin && m.role !== "admin" ? (
                  <select className="field w-auto py-1" value={m.role} onChange={(e) => changeRole(m.user_id, e.target.value as Role)}>
                    {ROLES.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                ) : (
                  m.role
                )}
              </td>
              {canAdmin && (
                <td className="px-4 py-2 text-right">
                  {m.user_id !== user.id && (
                    <button onClick={() => remove(m.user_id)} className="btn btn-danger btn-sm">
                      Remove
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {canAdmin && (
        <>
          <h2 className="mt-8 text-lg font-medium">Invite a user</h2>
          <form onSubmit={sendInvite} className="mt-2 flex gap-2">
            <input
              name="email"
              type="email"
              required
              placeholder="email@company.com"
              className={`${inputClass} mt-0`}
            />
            <select name="role" defaultValue="member" className="field w-auto">
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <button className={buttonClass}>Create invitation</button>
          </form>
          {invite && (
            <div className="mt-3 rounded-lg border border-success bg-success-soft p-3 text-sm text-success-text">
              <p>
                Invitation for <strong>{invite.email}</strong>. Share this link once; it is not shown
                again:
              </p>
              <code className="mt-1 block break-all">{`${window.location.origin}${invite.accept_path}`}</code>
            </div>
          )}
        </>
      )}
    </div>
  );
}
