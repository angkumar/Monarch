import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  FileText,
  KeyRound,
  Landmark,
  LogOut,
  Mail,
  MessageSquare,
  Plug,
  Plus,
  ScrollText,
  Shield,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { formatDate, formatDateTime, labelize } from '@/lib/format';
import { NotificationPreferences } from '@/components/NotificationPreferences';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  CopyButton,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Panel,
  SectionHead,
  Select,
  Skeleton,
  Status,
  useToast,
} from '@/components/ui';

type SettingsSection = 'business' | 'team' | 'invitations' | 'integrations' | 'notifications' | 'account' | 'audit';

interface Member {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'member';
  createdAt: string;
}

interface Invitation {
  id: string;
  email: string | null;
  role: 'admin' | 'member';
  code: string;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
  joinUrl: string;
}

interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  userName: string | null;
}

function Row({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="grid gap-2.5 py-5 sm:grid-cols-[minmax(0,232px)_minmax(0,1fr)] sm:gap-8">
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block text-[14px] font-semibold text-ink">
            {label}
          </label>
        ) : (
          <p className="text-[14px] font-semibold text-ink">{label}</p>
        )}
        {hint ? <p className="mt-1.5 max-w-[40ch] text-[13px] leading-relaxed text-muted">{hint}</p> : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function InlineError({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="border-l-2 border-bad bg-surface-2 px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">
      {children}
    </div>
  );
}

function IntegrationRow({
  icon: Icon,
  name,
  description,
  tone,
  state,
}: {
  icon: LucideIcon;
  name: string;
  description: string;
  tone: 'good' | 'neutral' | 'warn';
  state: string;
}) {
  return (
    <div className="flex items-start gap-3.5 py-5">
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[4px] border border-line bg-surface-2">
        <Icon size={16} className="text-muted" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] font-semibold text-ink">{name}</p>
        <p className="mt-1 max-w-[64ch] text-[13.5px] leading-relaxed text-muted">{description}</p>
      </div>
      <Status tone={tone}>{state}</Status>
    </div>
  );
}

export default function Settings() {
  const { activeBusiness, activeBusinessId, role, user, refreshSession, logout } = useSession();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [section, setSection] = useState<SettingsSection>('business');
  const canManage = role === 'owner' || role === 'admin';
  const isOwner = role === 'owner';

  const [businessName, setBusinessName] = useState(activeBusiness?.name ?? '');
  const [currency, setCurrency] = useState(activeBusiness?.currency ?? 'USD');
  const [businessError, setBusinessError] = useState<string | null>(null);

  useEffect(() => {
    setBusinessName(activeBusiness?.name ?? '');
    setCurrency(activeBusiness?.currency ?? 'USD');
  }, [activeBusiness]);

  const updateBusiness = useMutation({
    mutationFn: () => api('/businesses/current', { method: 'PATCH', body: { name: businessName.trim(), currency } }),
    onSuccess: async () => {
      addToast('Business profile updated');
      await refreshSession();
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => setBusinessError(error.message),
  });

  const membersQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'members'],
    queryFn: () => api<Member[]>('/businesses/members'),
    enabled: Boolean(activeBusinessId),
  });
  const invitesQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'invitations'],
    queryFn: () => api<Invitation[]>('/businesses/invitations'),
    enabled: Boolean(activeBusinessId && canManage),
  });
  const auditQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'audit-log'],
    queryFn: () => api<AuditEntry[]>('/businesses/audit-log?limit=100'),
    enabled: Boolean(activeBusinessId && canManage),
  });
  const assistantQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'assistant', 'status'],
    queryFn: () => api<{ aiEnabled: boolean; model: string | null }>('/assistant/status'),
    enabled: Boolean(activeBusinessId),
  });

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [createdInvite, setCreatedInvite] = useState<Invitation | null>(null);
  const [removeMember, setRemoveMember] = useState<Member | null>(null);

  const createInvite = useMutation({
    mutationFn: () =>
      api<Invitation>('/businesses/invitations', {
        method: 'POST',
        body: { email: inviteEmail.trim() || undefined, role: inviteRole },
      }),
    onSuccess: (invitation) => {
      setCreatedInvite(invitation);
      setInviteEmail('');
      addToast('Invite code created', { description: 'Share the link or code with your teammate.' });
      void queryClient.invalidateQueries({ queryKey: ['app', activeBusinessId, 'invitations'] });
    },
    onError: (error: Error) => addToast('Could not create the invite', { tone: 'error', description: error.message }),
  });

  const changeRole = useMutation({
    mutationFn: ({ member, nextRole }: { member: Member; nextRole: string }) =>
      api(`/businesses/members/${member.id}`, { method: 'PATCH', body: { role: nextRole } }),
    onSuccess: () => {
      addToast('Member role updated');
      void queryClient.invalidateQueries({ queryKey: ['app', activeBusinessId, 'members'] });
    },
    onError: (error: Error) => addToast('Could not change the role', { tone: 'error', description: error.message }),
  });

  const deleteMember = useMutation({
    mutationFn: (member: Member) => api(`/businesses/members/${member.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setRemoveMember(null);
      addToast('Member removed');
      void queryClient.invalidateQueries({ queryKey: ['app', activeBusinessId, 'members'] });
    },
    onError: (error: Error) => addToast('Could not remove the member', { tone: 'error', description: error.message }),
  });

  const revokeInvite = useMutation({
    mutationFn: (invite: Invitation) => api(`/businesses/invitations/${invite.id}`, { method: 'DELETE' }),
    onSuccess: (_, invite) => {
      if (createdInvite?.id === invite.id) setCreatedInvite(null);
      addToast('Invite revoked');
      void queryClient.invalidateQueries({ queryKey: ['app', activeBusinessId, 'invitations'] });
    },
    onError: (error: Error) => addToast('Could not revoke the invite', { tone: 'error', description: error.message }),
  });

  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [profileEmail, setProfileEmail] = useState(user?.email ?? '');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setProfileName(user?.name ?? '');
    setProfileEmail(user?.email ?? '');
  }, [user]);

  const updateProfile = useMutation({
    mutationFn: () => api('/auth/profile', { method: 'PATCH', body: { name: profileName.trim(), email: profileEmail.trim() } }),
    onSuccess: async () => {
      addToast('Account details updated');
      await refreshSession();
    },
    onError: (error: Error) => setProfileError(error.message),
  });

  async function changePassword() {
    setPasswordError(null);
    if (newPassword.length < 10) {
      setPasswordError('Use at least 10 characters for the new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await api('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      addToast('Password changed', { description: 'Other sessions were signed out.' });
    } catch (caught) {
      setPasswordError(caught instanceof Error ? caught.message : 'The password could not be changed.');
    } finally {
      setSavingPassword(false);
    }
  }

  const joinedUrl = createdInvite ? `${window.location.origin}${createdInvite.joinUrl}` : '';
  const openInvites = (invitesQuery.data ?? []).filter((invite) => !invite.acceptedAt).length;

  const sections: Array<{ id: SettingsSection; label: string; icon: LucideIcon; count?: number }> = [
    { id: 'business', label: 'Business profile', icon: Building2 },
    { id: 'team', label: 'Team', icon: Users, count: membersQuery.data?.length },
    ...(canManage ? [{ id: 'invitations' as SettingsSection, label: 'Invitations', icon: Mail, count: openInvites }] : []),
    { id: 'integrations', label: 'Integrations', icon: Plug },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'account', label: 'Account', icon: UserRound },
    ...(canManage ? [{ id: 'audit' as SettingsSection, label: 'Audit log', icon: ScrollText }] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Business identity, people, connections, reminder preferences and your account. Changes that affect financial records are written to the audit log."
      />

      <div className="grid gap-6 lg:grid-cols-[236px_minmax(0,1fr)] lg:gap-10">
        <nav
          aria-label="Settings sections"
          className="flex gap-1 overflow-x-auto pb-2 lg:sticky lg:top-[72px] lg:flex-col lg:self-start lg:overflow-visible lg:pb-0"
        >
          {sections.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={
                  'flex h-10 shrink-0 items-center gap-2.5 rounded px-3 text-left text-[14px] transition lg:w-full ' +
                  (active ? 'bg-brand-soft font-semibold text-ink' : 'font-medium text-muted hover:bg-surface-2 hover:text-ink')
                }
              >
                <item.icon size={17} strokeWidth={1.8} className={active ? 'text-brand' : 'text-muted'} aria-hidden="true" />
                <span className="whitespace-nowrap lg:truncate">{item.label}</span>
                {item.count !== undefined && item.count > 0 ? (
                  <span className="ml-auto pl-2 text-[12.5px] font-semibold tabular-nums text-muted">{item.count}</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="flex min-w-0 flex-col gap-6">
          {section === 'business' ? (
            <Panel>
              <div className="px-5 py-5">
                <SectionHead
                  title="Business profile"
                  description="The name appears in the sidebar and on exported reports. The currency is fixed once records exist."
                />
                {businessError ? (
                  <div className="mt-4">
                    <InlineError>{businessError}</InlineError>
                  </div>
                ) : null}
                <form
                  className="mt-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setBusinessError(null);
                    updateBusiness.mutate();
                  }}
                >
                  <div className="divide-y divide-line">
                    <Row label="Business name" htmlFor="settings-business-name" hint="Use the legal or trading name your team recognises.">
                      <Input
                        id="settings-business-name"
                        value={businessName}
                        onChange={(event) => setBusinessName(event.target.value)}
                        disabled={!canManage}
                        required
                        className="max-w-[360px]"
                      />
                    </Row>
                    <Row
                      label="Reporting currency"
                      htmlFor="settings-currency"
                      hint="Every amount in the workspace is displayed in this currency."
                    >
                      <Select
                        id="settings-currency"
                        value={currency}
                        onChange={(event) => setCurrency(event.target.value)}
                        disabled={!canManage}
                        className="max-w-[240px]"
                      >
                        <option value="USD">USD · US dollar</option>
                        <option value="EUR">EUR · Euro</option>
                        <option value="GBP">GBP · Pound sterling</option>
                        <option value="CAD">CAD · Canadian dollar</option>
                        <option value="AUD">AUD · Australian dollar</option>
                      </Select>
                    </Row>
                    <Row label="A separate ledger" hint="Run another business with its own records, members and audit log.">
                      <Button
                        size="sm"
                        variant="secondary"
                        type="button"
                        onClick={() => window.location.assign('/onboarding?new=1')}
                      >
                        <Plus size={14} /> Add a business
                      </Button>
                    </Row>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <p className="flex items-start gap-2 text-[13px] leading-relaxed text-muted">
                      <Shield size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                      <span>
                        Your role is <span className="capitalize text-ink">{role ?? 'unknown'}</span>.{' '}
                        {canManage ? 'Owners and admins can edit this section.' : 'Only owners and admins can edit this section.'}
                      </span>
                    </p>
                    {canManage ? (
                      <Button type="submit" variant="primary" loading={updateBusiness.isPending} disabled={!businessName.trim()}>
                        Save profile
                      </Button>
                    ) : null}
                  </div>
                </form>
              </div>
            </Panel>
          ) : null}

          {section === 'team' ? (
            <Panel>
              <div className="px-5 py-5">
                <SectionHead
                  title="Team"
                  description={`People with access to ${activeBusiness?.name ?? 'this business'}. Every API request checks membership.`}
                  action={<span className="text-[12.5px] font-medium tabular-nums text-muted">{membersQuery.data?.length ?? 0} total</span>}
                />

                <div className="-mx-5 mt-4 overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Member</th>
                        <th scope="col">Role</th>
                        <th scope="col">Joined</th>
                        <th scope="col">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {membersQuery.isLoading ? (
                        <tr>
                          <td colSpan={4}>
                            <Skeleton className="h-10 w-full" />
                          </td>
                        </tr>
                      ) : (
                        membersQuery.data?.map((member) => (
                          <tr key={member.id}>
                            <td>
                              <div className="flex items-center gap-3">
                                <Avatar name={member.name} />
                                <div className="min-w-0">
                                  <div className="text-[13.5px] font-semibold text-ink">
                                    {member.name}
                                    {member.userId === user?.id ? <span className="font-medium text-muted"> (you)</span> : null}
                                  </div>
                                  <div className="mt-0.5 text-[12.5px] text-muted">{member.email}</div>
                                </div>
                              </div>
                            </td>
                            <td>
                              {isOwner && member.role !== 'owner' && member.userId !== user?.id ? (
                                <Select
                                  aria-label={`Role for ${member.name}`}
                                  value={member.role}
                                  onChange={(event) => changeRole.mutate({ member, nextRole: event.target.value })}
                                  className="h-10 w-[124px] text-[13.5px]"
                                >
                                  <option value="member">Member</option>
                                  <option value="admin">Admin</option>
                                </Select>
                              ) : (
                                <Badge tone={member.role === 'admin' ? 'info' : 'neutral'}>{labelize(member.role)}</Badge>
                              )}
                            </td>
                            <td className="whitespace-nowrap text-[13px] text-muted">{formatDate(member.createdAt)}</td>
                            <td className="actions w-10">
                              {isOwner && member.role !== 'owner' && member.userId !== user?.id ? (
                                <button
                                  type="button"
                                  className="icon-btn hover:text-bad"
                                  aria-label={`Remove ${member.name}`}
                                  title={`Remove ${member.name}`}
                                  onClick={() => setRemoveMember(member)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              ) : null}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <p className="mt-4 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
                  {isOwner
                    ? 'Owners change roles and remove members. Admins can add records and manage invitations.'
                    : 'Only the business owner can change roles or remove members.'}
                </p>
              </div>
            </Panel>
          ) : null}

          {section === 'invitations' && canManage ? (
            <Panel>
              <div className="px-5 py-5">
                <SectionHead
                  title="Invitations"
                  description="Codes expire after 14 days. This version does not send email: copy the link and share it yourself."
                />

                <form
                  className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px_auto] sm:items-end"
                  onSubmit={(event) => {
                    event.preventDefault();
                    createInvite.mutate();
                  }}
                >
                  <Field label="Email" htmlFor="invite-email" optional>
                    <Input
                      id="invite-email"
                      type="email"
                      value={inviteEmail}
                      onChange={(event) => setInviteEmail(event.target.value)}
                      placeholder="teammate@business.com"
                    />
                  </Field>
                  <Field label="Role" htmlFor="invite-role">
                    <Select
                      id="invite-role"
                      value={inviteRole}
                      onChange={(event) => setInviteRole(event.target.value as typeof inviteRole)}
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </Select>
                  </Field>
                  <Button type="submit" variant="primary" loading={createInvite.isPending}>
                    <KeyRound size={15} /> Create invite
                  </Button>
                </form>

                {createdInvite ? (
                  <div className="mt-5 border-l-2 border-brand bg-surface-2 px-4 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[13.5px] font-semibold text-ink">New invite code</p>
                      <Badge tone="neutral">{labelize(createdInvite.role)}</Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <code className="mono rounded border border-line bg-surface px-2.5 py-1.5 text-[13px] tracking-wider text-ink">
                        {createdInvite.code}
                      </code>
                      <CopyButton value={createdInvite.code} label="Copy code" />
                      <CopyButton value={joinedUrl} label="Copy link" />
                    </div>
                    <p className="mt-3 break-all text-[13px] leading-relaxed text-muted">
                      Send this link to {createdInvite.email ?? 'your teammate'}: {joinedUrl}
                    </p>
                  </div>
                ) : null}

                <div className="mt-5 border-t border-line">
                  {invitesQuery.isLoading ? (
                    <div className="flex flex-col gap-2 py-4">
                      {Array.from({ length: 2 }).map((_, index) => (
                        <Skeleton key={index} className="h-8 w-full" />
                      ))}
                    </div>
                  ) : (invitesQuery.data?.length ?? 0) === 0 ? (
                    <EmptyState
                      compact
                      icon={KeyRound}
                      title="No invitations"
                      description="Create a code above to invite a teammate. They join through the link, and you choose their role."
                    />
                  ) : (
                    invitesQuery.data?.map((invite) => {
                      const expired = !invite.acceptedAt && invite.expiresAt < new Date().toISOString().slice(0, 10);
                      return (
                        <div
                          key={invite.id}
                          className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line py-3.5 last:border-b-0"
                        >
                          <code className="mono text-[13px] tracking-[0.06em] text-ink">{invite.code}</code>
                          <Status tone={invite.acceptedAt ? 'good' : expired ? 'neutral' : 'warn'}>
                            {invite.acceptedAt ? 'Accepted' : expired ? 'Expired' : 'Open'}
                          </Status>
                          <span className="text-[13px] capitalize text-muted">{invite.role}</span>
                          <span className="min-w-0 flex-1 truncate text-[13px] text-muted">
                            {invite.email ?? 'Any email'} · expires {formatDate(invite.expiresAt)}
                          </span>
                          {!invite.acceptedAt ? (
                            <CopyButton value={`${window.location.origin}${invite.joinUrl}`} label="Link" />
                          ) : null}
                          {!invite.acceptedAt ? (
                            <button
                              type="button"
                              className="icon-btn hover:text-bad"
                              aria-label={`Revoke invite ${invite.code}`}
                              title="Revoke invite"
                              onClick={() => revokeInvite.mutate(invite)}
                            >
                              <Trash2 size={15} />
                            </button>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </Panel>
          ) : null}

          {section === 'integrations' ? (
            <Panel>
              <div className="px-5 py-5">
                <SectionHead
                  title="Integrations"
                  description="What this workspace is actually connected to. Nothing here moves money or sends email."
                />
                <div className="divide-y divide-line">
                  <IntegrationRow
                    icon={FileText}
                    name="Document storage"
                    description="Uploaded PDFs and images are stored privately and served only to members of this business through an authenticated route."
                    tone="good"
                    state="Connected"
                  />
                  <IntegrationRow
                    icon={MessageSquare}
                    name="AI model"
                    description={
                      assistantQuery.data?.aiEnabled
                        ? `${assistantQuery.data.model ?? 'A configured model'} may rewrite an answer as narrative. Every figure is computed and checked first.`
                        : 'No model is configured. Answers to questions are computed directly from your records.'
                    }
                    tone={assistantQuery.data?.aiEnabled ? 'good' : 'neutral'}
                    state={assistantQuery.data?.aiEnabled ? 'Model enabled' : 'Computed mode'}
                  />
                  <IntegrationRow
                    icon={Mail}
                    name="Email and SMS"
                    description="Not available in this version. Reminders appear in the notification centre only."
                    tone="neutral"
                    state="Not connected"
                  />
                  <IntegrationRow
                    icon={Landmark}
                    name="Bank feeds and payments"
                    description="Not connected. MONARCH reads the records you add and never initiates a payment or a bank transfer."
                    tone="neutral"
                    state="Not connected"
                  />
                </div>
                <p className="mt-4 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
                  Connection settings are held server-side. There is no third-party connection flow on this screen, so
                  nothing can be enabled here by mistake.
                </p>
              </div>
            </Panel>
          ) : null}

          {section === 'notifications' ? (
            <Panel>
              <div className="px-5 py-5">
                <SectionHead
                  title="Notification preferences"
                  description="Choose which records create an in-app reminder for your account in this business."
                />
                <div className="mt-4">
                  <NotificationPreferences />
                </div>
                <p className="mt-4 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
                  MONARCH checks the workspace when you open notifications and on a background interval. It creates one
                  reminder per record and does not repeat a reminder you have read. Dismissed reminders do not return for
                  the same record. No email or SMS is sent.
                </p>
              </div>
            </Panel>
          ) : null}

          {section === 'account' ? (
            <>
              <Panel>
                <div className="px-5 py-5">
                  <SectionHead title="Your account" description="Your name and sign-in email. They are shared across every business you belong to." />
                  <form
                    className="mt-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      setProfileError(null);
                      updateProfile.mutate();
                    }}
                  >
                    <div className="divide-y divide-line">
                      {profileError ? (
                        <div className="pt-4">
                          <InlineError>{profileError}</InlineError>
                        </div>
                      ) : null}
                      <Row label="Name" htmlFor="account-name" hint="Shown on records you create and in the audit log.">
                        <Input
                          id="account-name"
                          value={profileName}
                          onChange={(event) => setProfileName(event.target.value)}
                          required
                          className="max-w-[360px]"
                        />
                      </Row>
                      <Row label="Email" htmlFor="account-email" hint="Used to sign in. Changing it does not sign out other sessions.">
                        <Input
                          id="account-email"
                          type="email"
                          value={profileEmail}
                          onChange={(event) => setProfileEmail(event.target.value)}
                          required
                          className="max-w-[360px]"
                        />
                      </Row>
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                      <Button variant="ghost" size="sm" type="button" onClick={() => void logout()}>
                        <LogOut size={15} /> Sign out
                      </Button>
                      <Button type="submit" variant="primary" loading={updateProfile.isPending}>
                        Save account
                      </Button>
                    </div>
                  </form>
                </div>
              </Panel>

              <Panel>
                <div className="px-5 py-5">
                  <SectionHead title="Password" description="Changing your password signs out other browsers. Use at least 10 characters." />
                  <form
                    className="mt-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void changePassword();
                    }}
                  >
                    <div className="divide-y divide-line">
                      {passwordError ? (
                        <div className="pt-4">
                          <InlineError>{passwordError}</InlineError>
                        </div>
                      ) : null}
                      <Row label="Current password" htmlFor="current-password">
                        <Input
                          id="current-password"
                          type="password"
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(event) => setCurrentPassword(event.target.value)}
                          required
                          className="max-w-[300px]"
                        />
                      </Row>
                      <Row label="New password" htmlFor="new-password" hint="At least 10 characters.">
                        <Input
                          id="new-password"
                          type="password"
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                          minLength={10}
                          required
                          className="max-w-[300px]"
                        />
                      </Row>
                      <Row label="Confirm new password" htmlFor="confirm-password">
                        <Input
                          id="confirm-password"
                          type="password"
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                          required
                          className="max-w-[300px]"
                        />
                      </Row>
                    </div>
                    <div className="mt-5 flex justify-end border-t border-line pt-4">
                      <Button type="submit" variant="secondary" loading={savingPassword}>
                        Update password
                      </Button>
                    </div>
                  </form>
                </div>
              </Panel>
            </>
          ) : null}

          {section === 'audit' && canManage ? (
            <Panel className="overflow-hidden">
              <div className="px-5 pb-4 pt-5">
                <SectionHead
                  title="Audit log"
                  description="Durable actions taken by members of this business, newest first. Financial and membership changes are always recorded."
                  action={<span className="text-[12.5px] font-medium tabular-nums text-muted">Latest {auditQuery.data?.length ?? 0}</span>}
                />
              </div>
              {auditQuery.isLoading ? (
                <div className="flex flex-col gap-2 px-5 pb-5">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-9 w-full" />
                  ))}
                </div>
              ) : (auditQuery.data?.length ?? 0) === 0 ? (
                <div className="border-t border-line">
                  <EmptyState
                    compact
                    icon={ScrollText}
                    title="No events yet"
                    description="Changing a record, a member role or a financial detail writes an entry here."
                  />
                </div>
              ) : (
                <div className="max-h-[560px] overflow-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Action</th>
                        <th scope="col">Record</th>
                        <th scope="col">By</th>
                        <th scope="col">When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditQuery.data?.map((entry) => (
                        <tr key={entry.id}>
                          <td>
                            <div className="text-[13.5px] font-semibold text-ink">{labelize(entry.action.replace(/\./g, ' · '))}</div>
                            {Object.keys(entry.metadata).length > 0 ? (
                              <div className="mt-1 max-w-[380px] truncate text-[12.5px] text-muted">
                                {Object.entries(entry.metadata)
                                  .slice(0, 3)
                                  .map(([key, value]) => `${labelize(key)}: ${String(value)}`)
                                  .join(' · ')}
                              </div>
                            ) : null}
                          </td>
                          <td className="text-[13px] text-muted">{labelize(entry.entityType)}</td>
                          <td className="text-[13px] text-muted">{entry.userName ?? 'System'}</td>
                          <td className="whitespace-nowrap text-[13px] text-muted">{formatDateTime(entry.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(removeMember)}
        onOpenChange={(open) => {
          if (!open) setRemoveMember(null);
        }}
        title={`Remove ${removeMember?.name ?? 'this member'}?`}
        description="They lose access to this business immediately. Their account and other businesses are not affected."
        confirmLabel="Remove member"
        destructive
        onConfirm={() => {
          if (removeMember) deleteMember.mutate(removeMember);
        }}
        loading={deleteMember.isPending}
      />
    </div>
  );
}
