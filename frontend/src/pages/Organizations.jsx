import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ChevronUp,
  MapPin,
  Plus,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users
} from 'lucide-react';
import { api } from '../api';
import { useToast } from '../components/Toast';
import {
  Avatar,
  Badge,
  Breadcrumbs,
  EmptyState,
  Field,
  PageHeader,
  Skeleton
} from '../components/ui';

const ORG_TYPES = ['college', 'office', 'hostel', 'library', 'event', 'other'];

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function roleLabel(role) {
  return role === 'org_admin' ? 'Org admin' : 'Member';
}

function OrgSkeleton() {
  return (
    <div className="org-grid" aria-hidden="true">
      {[0, 1, 2].map((key) => (
        <div className="org-card" key={key}>
          <div className="org-title">
            <Skeleton style={{ width: 38, height: 38, borderRadius: 10, flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <Skeleton className="text title" style={{ width: '70%' }} />
              <Skeleton className="text" style={{ width: '45%' }} />
            </div>
          </div>
          <Skeleton className="text" style={{ width: '92%' }} />
          <Skeleton className="text" style={{ width: '65%' }} />
        </div>
      ))}
    </div>
  );
}

export default function Organizations() {
  const { push } = useToast();
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState({
    name: '',
    slug: '',
    orgType: 'college',
    city: '',
    description: ''
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [joiningId, setJoiningId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [membersByOrg, setMembersByOrg] = useState({});
  const formRef = useRef(null);
  const nameRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api('/organizations')
      .then((data) => {
        if (active) setOrgs(data.organizations || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const joinedCount = orgs.filter((org) => org.myRole).length;
  const adminCount = orgs.filter((org) => org.myRole === 'org_admin').length;

  function focusCreate() {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    formRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => nameRef.current?.focus(), 320);
  }

  function updateField(field, value) {
    setForm((current) => {
      if (field === 'name' && !slugTouched) {
        return { ...current, name: value, slug: slugify(value) };
      }
      return { ...current, [field]: value };
    });
    setFormErrors((current) => (current[field] ? { ...current, [field]: '' } : current));
  }

  function updateSlug(value) {
    setSlugTouched(true);
    setForm((current) => ({ ...current, slug: slugify(value) }));
    setFormErrors((current) => (current.slug ? { ...current, slug: '' } : current));
  }

  async function create(e) {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Enter a workspace name.';
    if (!form.slug) nextErrors.slug = 'Enter a short slug for links.';
    if (Object.keys(nextErrors).length) {
      setFormErrors(nextErrors);
      push('Check the highlighted fields.', 'error');
      return;
    }
    setCreating(true);
    try {
      await api('/organizations', {
        method: 'POST',
        body: {
          name: form.name.trim(),
          slug: form.slug,
          orgType: form.orgType,
          city: form.city.trim(),
          description: form.description.trim()
        }
      });
      setForm({ name: '', slug: '', orgType: 'college', city: '', description: '' });
      setSlugTouched(false);
      setFormErrors({});
      setReloadKey((key) => key + 1);
      push('Workspace created. You are its org admin.');
    } catch (err) {
      setFormErrors({ slug: err.message });
    } finally {
      setCreating(false);
    }
  }

  async function join(org) {
    setJoiningId(org.id);
    try {
      await api(`/organizations/${org.id}/join`, { method: 'POST', body: {} });
      setReloadKey((key) => key + 1);
      setExpandedId(org.id);
      setMembersByOrg((current) => ({ ...current, [org.id]: undefined }));
      loadMembers(org.id);
      push(`You joined ${org.name}.`);
    } catch (err) {
      push(err.message, 'error');
    } finally {
      setJoiningId(null);
    }
  }

  async function loadMembers(orgId) {
    setMembersByOrg((current) => ({
      ...current,
      [orgId]: { loading: true, error: '', list: current[orgId]?.list || [] }
    }));
    try {
      const data = await api(`/organizations/${orgId}/members`);
      setMembersByOrg((current) => ({
        ...current,
        [orgId]: { loading: false, error: '', list: data.members || [] }
      }));
    } catch (err) {
      setMembersByOrg((current) => ({
        ...current,
        [orgId]: { loading: false, error: err.message, list: [] }
      }));
    }
  }

  function toggleMembers(org) {
    if (expandedId === org.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(org.id);
    if (!membersByOrg[org.id]?.list) loadMembers(org.id);
  }

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Dashboard', to: '/dashboard' }]} current="Organizations" />
      <PageHeader
        eyebrow="Workspaces"
        title="Organization workspaces"
        description="Colleges, offices, hostels, libraries, and events keep memberships and reports in separate spaces. Only members can see a workspace member list."
        actions={
          <button className="btn" type="button" onClick={focusCreate}>
            <Plus size={16} aria-hidden="true" />
            Create workspace
          </button>
        }
      />

      <div className="stats-grid org-stats">
        {[
          { label: 'Active workspaces', value: orgs.length, hint: 'Workspaces open to join.', icon: Building2 },
          { label: 'Your memberships', value: joinedCount, hint: 'Workspaces you belong to.', icon: UserCheck },
          { label: 'Workspaces you administer', value: adminCount, hint: 'Where you are an org admin.', icon: ShieldCheck }
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div className="stat-card" key={stat.label}>
              <div className="stat-card-top">
                <span className="stat-label">{stat.label}</span>
                <span className="icon-tile" aria-hidden="true">
                  <Icon size={17} />
                </span>
              </div>
              {loading ? (
                <Skeleton style={{ width: 48, height: 30, borderRadius: 8 }} />
              ) : (
                <span className="stat-value">{stat.value}</span>
              )}
              <span className="stat-hint">{stat.hint}</span>
            </div>
          );
        })}
      </div>

      {error && (
        <div className="banner error" role="alert">
          <span>We could not load workspaces. {error}</span>
          <button type="button" className="link-btn" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      )}

      <div className="org-layout">
        <div className="stack">
          <section className="section-panel" aria-labelledby="org-list-heading">
            <div className="panel-head">
              <h2 id="org-list-heading">Available workspaces</h2>
              {!loading && !error && <Badge tone="neutral">{orgs.length} total</Badge>}
            </div>
            {loading ? (
              <OrgSkeleton />
            ) : error ? null : orgs.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No workspaces yet"
                description="Create the first workspace for your college, office, hostel, library, or event."
                action={
                  <button className="btn" type="button" onClick={focusCreate}>
                    Create a workspace
                  </button>
                }
              />
            ) : (
              <div className="org-grid">
                {orgs.map((org) => {
                  const memberState = membersByOrg[org.id];
                  const expanded = expandedId === org.id;
                  return (
                    <article className="org-card" key={org.id}>
                      <div className="org-card-top">
                        <div className="org-title">
                          <span className="icon-tile" aria-hidden="true">
                            <Building2 size={17} />
                          </span>
                          <div>
                            <h3>{org.name}</h3>
                            <span className="org-city">
                              <MapPin size={12} aria-hidden="true" />
                              {org.city || 'Location not set'}
                            </span>
                          </div>
                        </div>
                        <Badge tone="neutral">{org.type}</Badge>
                      </div>
                      {org.description ? (
                        <p>{org.description}</p>
                      ) : (
                        <p className="muted">No description yet.</p>
                      )}
                      <div className="org-meta">
                        {org.myRole ? (
                          <Badge
                            tone={org.myRole === 'org_admin' ? 'teal' : 'green'}
                            icon={org.myRole === 'org_admin' ? ShieldCheck : Check}
                          >
                            {roleLabel(org.myRole)}
                          </Badge>
                        ) : (
                          <span>Not a member</span>
                        )}
                        <span className="id-text">{org.slug}</span>
                      </div>
                      <div className="org-card-actions">
                        {org.myRole ? (
                          <button
                            className="btn ghost sm"
                            type="button"
                            onClick={() => toggleMembers(org)}
                            aria-expanded={expanded}
                          >
                            <Users size={15} aria-hidden="true" />
                            {expanded ? 'Hide members' : 'View members'}
                            {expanded && <ChevronUp size={14} aria-hidden="true" />}
                          </button>
                        ) : (
                          <button
                            className="btn sm"
                            type="button"
                            onClick={() => join(org)}
                            disabled={joiningId === org.id}
                          >
                            <UserPlus size={15} aria-hidden="true" />
                            {joiningId === org.id ? 'Joining…' : 'Join workspace'}
                          </button>
                        )}
                      </div>

                      {expanded && (
                        <div className="org-members" aria-live="polite">
                          <div className="org-members-head">
                            <h4>
                              Members
                              {memberState?.list ? ` · ${memberState.list.length}` : ''}
                            </h4>
                            <button
                              type="button"
                              className="link-btn"
                              onClick={() => loadMembers(org.id)}
                              disabled={memberState?.loading}
                            >
                              Refresh
                            </button>
                          </div>
                          {memberState?.loading ? (
                            <div className="stack-sm" aria-label="Loading members">
                              {[0, 1, 2].map((key) => (
                                <div className="member-row" key={key} aria-hidden="true">
                                  <Skeleton style={{ width: 30, height: 30, borderRadius: '50%', flexShrink: 0 }} />
                                  <div style={{ flex: 1 }}>
                                    <Skeleton className="text" style={{ width: '45%' }} />
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : memberState?.error ? (
                            <p className="banner error" role="alert">
                              {memberState.error}
                            </p>
                          ) : !memberState?.list?.length ? (
                            <p className="help">No members to show.</p>
                          ) : (
                            <div>
                              {memberState.list.map((member, index) => (
                                <div className="member-row" key={`${org.id}-${member.name}-${index}`}>
                                  <Avatar name={member.name} />
                                  <span className="member-copy">
                                    <strong>{member.name}</strong>
                                    <span>{member.email || 'Email hidden by member'}</span>
                                  </span>
                                  <Badge tone={member.role === 'org_admin' ? 'teal' : 'neutral'}>
                                    {roleLabel(member.role)}
                                  </Badge>
                                </div>
                              ))}
                            </div>
                          )}
                          <p className="org-member-note">
                            Email addresses appear only when the member has not hidden them.
                          </p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="org-aside">
          <section className="section-panel" id="create-workspace" ref={formRef} aria-labelledby="create-org-heading">
            <div className="panel-head">
              <h2 id="create-org-heading">Create a workspace</h2>
            </div>
            <p className="help">
              You become the org admin. Members can join later and reports stay inside the workspace
              where they are filed.
            </p>
            <form className="stack-sm org-create" onSubmit={create} noValidate>
              <Field label="Name" htmlFor="org-name" error={formErrors.name}>
                <input
                  id="org-name"
                  ref={nameRef}
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  autoComplete="organization"
                  aria-invalid={Boolean(formErrors.name)}
                  aria-describedby={formErrors.name ? 'org-name-error' : undefined}
                />
              </Field>
              <Field
                label="Slug"
                htmlFor="org-slug"
                error={formErrors.slug}
                hint="Lowercase letters, numbers, and hyphens. Used in links."
              >
                <input
                  id="org-slug"
                  value={form.slug}
                  onChange={(e) => updateSlug(e.target.value)}
                  autoComplete="off"
                  aria-invalid={Boolean(formErrors.slug)}
                  aria-describedby={formErrors.slug ? 'org-slug-error' : 'org-slug-hint'}
                />
              </Field>
              <Field label="Type" htmlFor="org-type">
                <select
                  id="org-type"
                  value={form.orgType}
                  onChange={(e) => updateField('orgType', e.target.value)}
                >
                  {ORG_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="City" htmlFor="org-city">
                <input
                  id="org-city"
                  value={form.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  autoComplete="address-level2"
                />
              </Field>
              <Field label="Description" htmlFor="org-description">
                <textarea
                  id="org-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                />
              </Field>
              <button className="btn" type="submit" disabled={creating}>
                <Plus size={15} aria-hidden="true" />
                {creating ? 'Creating…' : 'Create workspace'}
              </button>
            </form>
          </section>
          <p className="form-note">
            <Users size={15} aria-hidden="true" />
            <span>
              Workspace member lists are limited to active members. Moderators and admins may access
              them for moderation, and every access is recorded in the audit log.
            </span>
          </p>
        </aside>
      </div>
    </>
  );
}
