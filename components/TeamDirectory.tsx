'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Mail, Phone, Network, List, ClipboardList, Search,
  CornerLeftUp, ChevronDown, ChevronRight, Users,
} from 'lucide-react';
import type { DirectoryPerson, Role, RoleKey } from '@/lib/types';
import { useDirectory } from '@/hooks/useDirectory';
import { ROLE_ICON, ROLE_ACCENT } from '@/lib/roleDisplay';

/* ───────────────────────── helpers ───────────────────────── */

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
}

type Org = {
  roleByKey: Record<string, Role>;
  childrenByRole: Record<string, Role[]>;
  peopleByRole: Record<string, DirectoryPerson[]>;
  depthByRole: Record<string, number>;
  orderedRoles: Role[]; // depth-first, top → bottom
  topRoles: Role[];
};

function buildOrg(roles: Role[], people: DirectoryPerson[]): Org {
  const roleByKey: Record<string, Role> = {};
  roles.forEach((r) => (roleByKey[r.key] = r));

  const childrenByRole: Record<string, Role[]> = {};
  roles.forEach((r) => {
    if (r.reportsTo) (childrenByRole[r.reportsTo] ??= []).push(r);
  });

  const peopleByRole: Record<string, DirectoryPerson[]> = {};
  people.forEach((p) => (peopleByRole[p.role.key] ??= []).push(p));

  const depthByRole: Record<string, number> = {};
  const orderedRoles: Role[] = [];
  const topRoles = roles.filter((r) => !r.reportsTo || !roleByKey[r.reportsTo]);
  const seen = new Set<string>(); // guards against bad data / cycles

  const walk = (r: Role, depth: number) => {
    if (seen.has(r.key)) return;
    seen.add(r.key);
    depthByRole[r.key] = depth;
    orderedRoles.push(r);
    (childrenByRole[r.key] ?? []).forEach((c) => walk(c, depth + 1));
  };
  topRoles.forEach((r) => walk(r, 0));

  return { roleByKey, childrenByRole, peopleByRole, depthByRole, orderedRoles, topRoles };
}

/** Everyone below this role (all levels). */
function countBelow(roleKey: string, org: Org, guard = new Set<string>()): number {
  if (guard.has(roleKey)) return 0;
  guard.add(roleKey);
  return (org.childrenByRole[roleKey] ?? []).reduce(
    (sum, c) => sum + (org.peopleByRole[c.key]?.length ?? 0) + countBelow(c.key, org, guard),
    0,
  );
}

/* ───────────────────────── small pieces ───────────────────────── */

function Avatar({ name, roleKey, size = 36 }: { name: string; roleKey: RoleKey; size?: number }) {
  const accent = ROLE_ACCENT[roleKey];
  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-full flex items-center justify-center shrink-0 font-semibold text-[12px] border ${accent.border} ${accent.softBg} ${accent.text}`}
    >
      {initials(name)}
    </div>
  );
}

function ReportsTo({ role, org }: { role: Role; org: Org }) {
  if (!role.reportsTo) {
    return (
      <div className="flex items-center gap-1.5 text-[11px] text-faint">
        <Network size={11} /> Top of the organisation
      </div>
    );
  }
  const bossRole = org.roleByKey[role.reportsTo];
  const bosses = org.peopleByRole[role.reportsTo] ?? [];
  if (!bossRole) return null;

  return (
    <div className="flex items-start gap-1.5 text-[11px] rounded-lg bg-surface-alt border border-border px-2 py-1.5">
      <CornerLeftUp size={12} className="text-faint mt-0.5 shrink-0" />
      <div className="min-w-0">
        <span className="text-faint">Reports to </span>
        {bosses.length > 0 ? (
          <span className="text-primary font-medium">{bosses.map((b) => b.name).join(', ')}</span>
        ) : (
          <span className="text-faint italic">vacant</span>
        )}
        <Link
          href={`/team/${bossRole.key}`}
          className={`block font-mono truncate hover:underline ${ROLE_ACCENT[bossRole.key].text}`}
        >
          {bossRole.label}
        </Link>
      </div>
    </div>
  );
}

/* ───────────────────────── list view ───────────────────────── */

function PersonCard({ person, org }: { person: DirectoryPerson; org: Org }) {
  const role = org.roleByKey[person.role.key];
  const accent = ROLE_ACCENT[person.role.key];
  const below = countBelow(person.role.key, org);

  return (
    <div className="bg-surface border border-border rounded-xl p-4 flex flex-col gap-3 hover:border-gold/60 transition-colors">
      <div className="flex items-center gap-3">
        <Avatar name={person.name} roleKey={person.role.key} size={40} />
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-semibold truncate">{person.name}</div>
          <div className={`text-[11px] font-mono truncate ${accent.text}`}>{person.role.label}</div>
        </div>
        <Link
          href={`/team/${person.role.key}`}
          title={`View ${person.role.label}'s task board`}
          className="w-7 h-7 flex items-center justify-center rounded-md border border-border text-faint hover:text-primary hover:border-gold shrink-0"
        >
          <ClipboardList size={13} />
        </Link>
      </div>

      {role && <ReportsTo role={role} org={org} />}

      <div className="flex flex-col gap-1 text-[11.5px] text-muted">
        <a href={`mailto:${person.email}`} className="flex items-center gap-1.5 hover:text-primary truncate">
          <Mail size={11} className="text-faint shrink-0" /> {person.email}
        </a>
        {person.phone && (
          <a href={`tel:${person.phone}`} className="flex items-center gap-1.5 hover:text-primary">
            <Phone size={11} className="text-faint shrink-0" /> {person.phone}
          </a>
        )}
      </div>

      {below > 0 && (
        <div className="flex items-center gap-1.5 text-[11px] text-faint border-t border-border pt-2">
          <Users size={11} /> {below} {below === 1 ? 'person' : 'people'} below in the hierarchy
        </div>
      )}
    </div>
  );
}

function ListView({ org, query }: { org: Org; query: string }) {
  const q = query.trim().toLowerCase();
  const matches = (p: DirectoryPerson) =>
    !q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q) || p.role.label.toLowerCase().includes(q);

  const sections = org.orderedRoles
    .map((role) => ({ role, people: (org.peopleByRole[role.key] ?? []).filter(matches) }))
    .filter((s) => (q ? s.people.length > 0 : true));

  if (sections.length === 0) {
    return <div className="text-sm text-faint py-8">No one matches “{query}”.</div>;
  }

  return (
    <div className="flex flex-col gap-6">
      {sections.map(({ role, people }) => {
        const Icon = ROLE_ICON[role.key];
        const accent = ROLE_ACCENT[role.key];
        const depth = org.depthByRole[role.key] ?? 0;
        const bossRole = role.reportsTo ? org.roleByKey[role.reportsTo] : undefined;

        return (
          <section key={role.key} style={{ marginLeft: q ? 0 : Math.min(depth, 3) * 14 }}
            className={!q && depth > 0 ? 'border-l border-border pl-4' : ''}>
            <div className="flex items-center gap-2 mb-2.5">
              <div className={`w-7 h-7 rounded-md flex items-center justify-center ${accent.softBg}`}>
                <Icon size={14} className={accent.text} />
              </div>
              <h3 className="text-[13px] font-semibold">{role.label}</h3>
              <span className="text-[11px] text-faint">{people.length}</span>
              {bossRole && (
                <span className="text-[11px] text-faint flex items-center gap-1 ml-auto">
                  <CornerLeftUp size={11} /> reports to {bossRole.label}
                </span>
              )}
            </div>

            {people.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {people.map((p) => <PersonCard key={p.id} person={p} org={org} />)}
              </div>
            ) : (
              <div className="text-[12px] text-faint italic border border-dashed border-border rounded-xl px-4 py-3">
                Vacant position
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

/* ───────────────────────── org chart ───────────────────────── */

function OrgChartNode({
  role, org, collapsed, toggle, query,
}: {
  role: Role; org: Org; collapsed: Set<string>; toggle: (k: string) => void; query: string;
}) {
  const people = org.peopleByRole[role.key] ?? [];
  const Icon = ROLE_ICON[role.key];
  const accent = ROLE_ACCENT[role.key];
  const children = org.childrenByRole[role.key] ?? [];
  const isCollapsed = collapsed.has(role.key);
  const q = query.trim().toLowerCase();
  const hit = !!q && people.some((p) => p.name.toLowerCase().includes(q));

  return (
    <div className="flex flex-col items-center">
      <div
        className={`bg-surface border rounded-xl w-[200px] overflow-hidden transition-colors ${hit ? 'border-gold ring-1 ring-gold' : accent.border}`}
      >
        <Link
          href={`/team/${role.key}`}
          className={`flex items-center gap-2 px-3 py-2 border-b border-border hover:bg-elevated ${accent.softBg}`}
        >
          <Icon size={14} className={accent.text} />
          <span className="text-[12px] font-semibold truncate flex-1">{role.label}</span>
          <span className="text-[10px] text-faint">{people.length}</span>
        </Link>

        <div className="px-3 py-2 flex flex-col gap-1.5">
          {people.length > 0 ? (
            people.map((p) => (
              <div key={p.id} className="flex items-center gap-2" title={p.email}>
                <Avatar name={p.name} roleKey={role.key} size={22} />
                <span className="text-[11.5px] truncate">{p.name}</span>
              </div>
            ))
          ) : (
            <div className="text-[11px] text-faint italic">vacant</div>
          )}
        </div>

        {children.length > 0 && (
          <button
            onClick={() => toggle(role.key)}
            className="w-full flex items-center justify-center gap-1 text-[10.5px] text-faint hover:text-primary border-t border-border py-1"
          >
            {isCollapsed ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
            {isCollapsed ? `Show ${children.length} below` : `${children.length} report${children.length > 1 ? 's' : ''} here`}
          </button>
        )}
      </div>

      {children.length > 0 && !isCollapsed && (
        <>
          <div className="w-px h-5 bg-border" />
          <div className="flex">
            {children.map((c, i) => {
              const only = children.length === 1;
              const first = i === 0;
              const last = i === children.length - 1;
              return (
                <div key={c.key} className="relative flex flex-col items-center px-3 pt-5">
                  {/* horizontal connector bar */}
                  {!only && (
                    <div
                      className={`absolute top-0 h-px bg-border ${
                        first ? 'left-1/2 right-0' : last ? 'left-0 right-1/2' : 'left-0 right-0'
                      }`}
                    />
                  )}
                  {/* vertical stub down to the child */}
                  <div className="absolute top-0 left-1/2 w-px h-5 bg-border" />
                  <OrgChartNode role={c} org={org} collapsed={collapsed} toggle={toggle} query={query} />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function ChartView({ org, query }: { org: Org; query: string }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toggle = (k: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });

  const allParents = org.orderedRoles.filter((r) => (org.childrenByRole[r.key] ?? []).length > 0).map((r) => r.key);

  return (
    <>
      <div className="flex items-center justify-between mb-2">
        <div className="text-[11px] text-faint">Click a role to open its task board. Names show who sits in each role.</div>
        <div className="flex gap-3 text-[11px]">
          <button onClick={() => setCollapsed(new Set())} className="text-muted hover:text-primary">Expand all</button>
          <button onClick={() => setCollapsed(new Set(allParents))} className="text-muted hover:text-primary">Collapse all</button>
        </div>
      </div>
      <div className="overflow-x-auto py-4 bg-surface-alt/40 border border-border rounded-xl">
        <div className="flex justify-center gap-10 min-w-max px-6">
          {org.topRoles.map((r) => (
            <OrgChartNode key={r.key} role={r} org={org} collapsed={collapsed} toggle={toggle} query={query} />
          ))}
        </div>
      </div>
    </>
  );
}

/* ───────────────────────── main ───────────────────────── */

export function TeamDirectory({ roles }: { roles: Role[] }) {
  const directoryQuery = useDirectory();
  const [view, setView] = useState<'list' | 'chart'>('list');
  const [query, setQuery] = useState('');

  const org = useMemo(() => buildOrg(roles, directoryQuery.data ?? []), [roles, directoryQuery.data]);

  const tab = (active: boolean) =>
    `flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border ${active ? 'border-gold bg-gold-soft text-primary' : 'border-border text-muted'}`;

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <div className="text-[13px] text-muted">
          {directoryQuery.data ? `${directoryQuery.data.length} people · ${roles.length} roles` : 'Loading…'}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email or role"
              className="bg-surface border border-border rounded-lg pl-7 pr-2.5 py-1.5 text-xs w-52 outline-none focus:border-gold"
            />
          </div>
          <button onClick={() => setView('list')} className={tab(view === 'list')}><List size={13} /> List</button>
          <button onClick={() => setView('chart')} className={tab(view === 'chart')}><Network size={13} /> Org chart</button>
        </div>
      </div>

      {directoryQuery.isLoading && <div className="text-sm text-faint py-8">Loading directory…</div>}

      {directoryQuery.data && view === 'list' && <ListView org={org} query={query} />}
      {directoryQuery.data && view === 'chart' && org.topRoles.length > 0 && <ChartView org={org} query={query} />}
    </div>
  );
}