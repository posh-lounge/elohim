'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { UserPlus, Wifi, WifiOff, Loader2, ListChecks, ChevronDown, UserCircle, ImageOff, FileDown } from 'lucide-react';
import type { Employee } from '@/lib/types';
import { useEmployees, useUpdateEmployee } from '@/hooks/useEmployees';
import { AddEmployeeModal } from './AddEmployeeModal';
import { EmployeeResponsibilitiesModal } from './EmployeeResponsibilitiesModal';
import { SalaryEditor } from './SalaryEditor';
import { EmployeeProfileModal } from './EmployeeProfileModal';

function fmtRWF(n: number) {
  return n.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' RWF';
}

function fmtDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/* ---------- Department helpers (kept in this file) ---------- */

const DEPT_COLORS = ['#C9A227', '#1AA890', '#3B82F6', '#A855F7', '#EF4444', '#F97316', '#14B8A6', '#64748B'];

function deptKey(e: Employee) {
  return (e.department || '').trim() || 'Unassigned';
}

function deptColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return DEPT_COLORS[h % DEPT_COLORS.length];
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const pad = (n: number) => String(n).padStart(2, '0');

function groupByDepartment(list: Employee[]): [string, Employee[]][] {
  const m = new Map<string, Employee[]>();
  [...list]
    .sort((a, b) => deptKey(a).localeCompare(deptKey(b)) || a.name.localeCompare(b.name))
    .forEach((e) => {
      const k = deptKey(e);
      m.set(k, [...(m.get(k) ?? []), e]);
    });
  return [...m.entries()];
}

/** Builds the directory page (like the sample PDF) and opens the print dialog -> "Save as PDF". */
function exportDirectoryPdf(list: Employee[], subtitle: string) {
  const groups = groupByDepartment(list);

  const sections = groups
    .map(
      ([dept, people], i) => `
      <section>
        <div class="sec-head">
          <div class="badge">${pad(i + 1)}</div>
          <div><h2>${esc(dept)}</h2><p>Department personnel and assigned roles</p></div>
        </div>
        <table>
          <thead><tr><th style="width:70px">No.</th><th>Full name</th><th>Position / Role</th></tr></thead>
          <tbody>
            ${people
              .map(
                (e, n) =>
                  `<tr><td class="no">${pad(n + 1)}</td><td class="name">${esc(e.name)}</td><td>${esc(e.position ?? '')}</td></tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </section>`,
    )
    .join('');

  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Department Staff Directory</title>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: 'Poppins', Arial, sans-serif; color: #12304a; margin: 0; }
    .bar { width: 44px; height: 4px; background: #1aa890; border-radius: 4px; margin: 0 auto 14px; }
    .eyebrow { text-align: center; color: #1aa890; font-size: 10px; letter-spacing: .22em; font-weight: 600; }
    h1 { text-align: center; font-size: 26px; margin: 6px 0 4px; }
    .sub { text-align: center; color: #7b8a99; font-size: 12px; margin-bottom: 18px; }
    .stats { display: flex; gap: 12px; margin-bottom: 20px; }
    .stat { flex: 1; border: 1px solid #e3e8ee; border-radius: 12px; padding: 12px 16px; }
    .stat b { display: block; font-size: 22px; }
    .stat span { font-size: 9px; letter-spacing: .12em; color: #7b8a99; text-transform: uppercase; }
    section { border: 1px solid #e3e8ee; border-radius: 12px; overflow: hidden; margin-bottom: 16px; }
    .sec-head { display: flex; gap: 14px; align-items: center; padding: 14px 20px; color: #fff; background: linear-gradient(135deg,#0f2640,#143454); break-after: avoid; }
    .badge { width: 34px; height: 34px; border-radius: 9px; border: 1px solid #ffffff44; background: #ffffff18; display: grid; place-items: center; font-weight: 600; font-size: 13px; }
    h2 { margin: 0; font-size: 16px; }
    .sec-head p { margin: 2px 0 0; font-size: 10px; color: #b8c6d6; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    th { background: #f3f6f9; text-align: left; font-size: 9px; letter-spacing: .1em; text-transform: uppercase; color: #7b8a99; padding: 9px 20px; }
    td { padding: 9px 20px; border-top: 1px solid #e3e8ee; color: #4b5d70; }
    tr { break-inside: avoid; }
    tbody tr:nth-child(even) td { background: #f9fbfc; }
    td.no { color: #8a97a5; }
    td.name { font-weight: 600; color: #12304a; }
    .foot { display: flex; justify-content: space-between; border-top: 1px solid #e3e8ee; padding-top: 8px; font-size: 8.5px; letter-spacing: .08em; color: #8a97a5; text-transform: uppercase; }
  </style></head><body>
    <div class="bar"></div>
    <div class="eyebrow">STAFF &amp; ADMINISTRATION</div>
    <h1>Department Staff Directory</h1>
    <div class="sub">${esc(subtitle)}</div>
    <div class="stats">
      <div class="stat"><b>${groups.length}</b><span>Departments</span></div>
      <div class="stat"><b>${list.length}</b><span>Listed staff</span></div>
      <div class="stat"><b>${today}</b><span>Generated</span></div>
    </div>
    ${sections}
    <div class="foot"><span>Department Staff Directory</span><span>Staff structure &amp; assignments</span></div>
  </body></html>`;

  // Hidden iframe avoids popup blockers
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow!.document;
  doc.open();
  doc.write(html);
  doc.close();

  const run = () => {
    iframe.contentWindow!.focus();
    iframe.contentWindow!.print();
    setTimeout(() => iframe.remove(), 2000);
  };
  const fonts = (doc as Document & { fonts?: FontFaceSet }).fonts;
  (fonts?.ready ?? Promise.resolve()).then(() => setTimeout(run, 150));
}

/* ---------- Avatar ---------- */

function RosterAvatar({ employee, size = 28 }: { employee: Employee; size?: number }) {
  const initials = employee.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  if (employee.profilePhotoPath) {
    return (
      <img
        src={`/${employee.profilePhotoPath}`}
        alt={employee.name}
        className="rounded-full object-cover border border-border flex-shrink-0"
        style={{ width: size, height: size }}
        onError={(ev) => {
          (ev.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
    );
  }

  return (
    <div
      className="rounded-full bg-gold-soft flex items-center justify-center text-primary font-semibold flex-shrink-0 border border-border"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {initials || <ImageOff size={Math.round(size * 0.5)} />}
    </div>
  );
}

/* ---------- Component ---------- */

export function EmployeeRegistry({ canManage }: { canManage: boolean }) {
  const employeesQuery = useEmployees();
  const updateEmployee = useUpdateEmployee();
  const [showAdd, setShowAdd] = useState(false);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [respTarget, setRespTarget] = useState<Employee | null>(null);
  const [salaryTarget, setSalaryTarget] = useState<Employee | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [filter, setFilter] = useState<'all' | 'permanent' | 'contractor'>('all');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [dept, setDept] = useState<string>('all');
  const [exporting, setExporting] = useState(false);

  const allEmployees = employeesQuery.data?.pages.flatMap((p) => p.employees) ?? [];
  const total = employeesQuery.data?.pages[0]?.total ?? 0;

  // Keep loading the remaining pages so the department list and filter are complete
  useEffect(() => {
    if (employeesQuery.hasNextPage && !employeesQuery.isFetchingNextPage) {
      employeesQuery.fetchNextPage();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeesQuery.hasNextPage, employeesQuery.isFetchingNextPage]);

  // Always the freshest copy from the query cache, so the modal updates after a save
  const profileTarget = allEmployees.find((e) => e.id === profileId) ?? null;

  const toggleActive = (e: Employee) => {
    setBusyId(e.id);
    updateEmployee.mutate({ id: e.id, isActive: !e.isActive }, { onSettled: () => setBusyId(null) });
  };

  const departments = useMemo(
    () => [...new Set(allEmployees.map(deptKey))].sort((a, b) => a.localeCompare(b)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [employeesQuery.data],
  );

  const activeCount = allEmployees.filter((e) => e.isActive).length;
  const inactiveCount = allEmployees.length - activeCount;

  const inStatus = allEmployees.filter((e) => (status === 'active' ? e.isActive : !e.isActive));
  const filtered = inStatus.filter(
    (e) => (filter === 'all' || e.employmentType === filter) && (dept === 'all' || deptKey(e) === dept),
  );
  const permCount = inStatus.filter((e) => e.employmentType === 'permanent').length;
  const contractorCount = inStatus.filter((e) => e.employmentType === 'contractor').length;

  const grouped = useMemo(
    () => groupByDepartment(filtered),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [employeesQuery.data, status, filter, dept],
  );

  const handleExport = async () => {
    setExporting(true);
    try {
      // Make sure every page is loaded, not just what is on screen
      let res: { hasNextPage?: boolean; data?: typeof employeesQuery.data } = {
        hasNextPage: employeesQuery.hasNextPage,
        data: employeesQuery.data,
      };
      while (res.hasNextPage) res = await employeesQuery.fetchNextPage();
      const all = (res.data ?? employeesQuery.data)?.pages.flatMap((p) => p.employees) ?? [];
      const rows = all.filter(
        (e) =>
          (status === 'active' ? e.isActive : !e.isActive) &&
          (filter === 'all' || e.employmentType === filter) &&
          (dept === 'all' || deptKey(e) === dept),
      );
      exportDirectoryPdf(rows, dept === 'all' ? 'Staff structure and departmental assignments' : `${dept} department`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex gap-1 p-1 rounded-lg border border-border bg-surface-alt">
            {(['active', 'inactive'] as const).map((s) => (
              <button
                key={s}
                onClick={() => { setStatus(s); setFilter('all'); }}
                className={`text-xs px-3 py-1.5 rounded-md capitalize font-semibold transition ${
                  status === s ? 'bg-gold text-[#1A1408]' : 'text-muted hover:text-primary'
                }`}
              >
                {s} ({s === 'active' ? activeCount : inactiveCount})
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
            {(['all', 'permanent', 'contractor'] as const).map((f) => (
              <button
                key={f} onClick={() => setFilter(f)}
                className={`text-xs px-2.5 py-1.5 rounded-lg border capitalize ${filter === f ? 'border-gold bg-gold-soft text-primary' : 'border-border text-muted'}`}
              >{f}{f === 'permanent' && ` (${permCount})`}{f === 'contractor' && ` (${contractorCount})`}</button>
            ))}
          </div>

          <select
            value={dept}
            onChange={(ev) => setDept(ev.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-primary"
          >
            <option value="all">All departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>

          <span className="text-[11px] text-faint">{allEmployees.length} of {total} loaded</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExport} disabled={exporting || !employeesQuery.data}
            className="flex items-center gap-1.5 border border-border text-primary rounded-lg px-3 py-1.5 text-xs hover:bg-surface-alt disabled:opacity-50"
          >
            {exporting ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />} Export PDF
          </button>
          {canManage && status === 'active' && (
            <button
              onClick={() => setShowAdd(true)}
              className="flex items-center gap-1.5 bg-gold text-[#1A1408] font-bold rounded-lg px-3 py-1.5 text-xs"
            ><UserPlus size={13} /> Add employee</button>
          )}
        </div>
      </div>

      {employeesQuery.isLoading && <div className="text-sm text-faint py-8">Loading roster…</div>}

      {employeesQuery.data && (
        <div className="border border-border rounded-xl overflow-hidden">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="bg-surface-alt text-left text-faint font-mono text-[10.5px] uppercase tracking-wide">
                <th className="px-4 py-2.5 font-semibold">Employee</th>
                <th className="px-4 py-2.5 font-semibold">Position</th>
                <th className="px-4 py-2.5 font-semibold">Department</th>
                <th className="px-4 py-2.5 font-semibold">Type</th>
                <th className="px-4 py-2.5 font-semibold">Salary</th>
                <th className="px-4 py-2.5 font-semibold">System access</th>
                <th className="px-4 py-2.5 font-semibold">Hired</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-faint">
                    {status === 'active'
                      ? 'No active employees to show.'
                      : 'No inactive employees — everyone on the roster is active.'}
                  </td>
                </tr>
              )}
              {grouped.map(([deptName, list]) => {
                const color = deptColor(deptName);
                return (
                  <Fragment key={deptName}>
                    <tr className="bg-surface-alt border-t border-border">
                      <td colSpan={8} className="px-4 py-2">
                        <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
                          {deptName}
                          <span className="font-mono text-faint font-normal">{list.length} {list.length === 1 ? 'person' : 'people'}</span>
                        </span>
                      </td>
                    </tr>
                    {list.map((e) => {
                      const isBusy = busyId === e.id;
                      return (
                        <tr
                          key={e.id}
                          className={`border-t border-border-soft ${!e.isActive ? 'opacity-60' : ''}`}
                          style={{ boxShadow: `inset 3px 0 0 ${color}` }}
                        >
                          <td className="px-4 py-2.5">
                            <button
                              onClick={() => setProfileId(e.id)}
                              className="flex items-center gap-2.5 text-left group"
                              title="View profile"
                            >
                              <RosterAvatar employee={e} size={30} />
                              <span className="font-semibold group-hover:text-gold transition">{e.name}</span>
                            </button>
                          </td>
                          <td className="px-4 py-2.5 text-muted">{e.position}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className="text-[10.5px] px-2 py-0.5 rounded-full border"
                              style={{ borderColor: color, color }}
                            >{deptName}</span>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`text-[10.5px] font-mono px-2 py-0.5 rounded-full border capitalize ${e.employmentType === 'permanent' ? 'text-success border-success' : 'text-gold border-gold'}`}>
                              {e.employmentType}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            {e.baseSalary ? fmtRWF(e.baseSalary) : '—'}
                            {canManage && (
                              <button
                                onClick={() => setSalaryTarget(e)}
                                className="ml-2 text-[10px] px-2 py-0.5 rounded border border-border text-muted hover:bg-surface-alt"
                              >Edit</button>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            {e.hasSystemAccess
                              ? <span className="flex items-center gap-1 text-[11px] text-success"><Wifi size={12} /> Yes</span>
                              : <span className="flex items-center gap-1 text-[11px] text-faint"><WifiOff size={12} /> No</span>}
                          </td>
                          <td className="px-4 py-2.5 text-faint">{fmtDate(e.hireDate)}</td>
                          <td className="px-4 py-2.5">
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => setProfileId(e.id)} title="View profile"
                                className="w-7 h-7 flex items-center justify-center rounded-md border border-border bg-surface-alt text-muted hover:text-gold hover:border-gold transition"
                              ><UserCircle size={13} /></button>
                              <button
                                onClick={() => setRespTarget(e)} title="Responsibilities"
                                className="w-7 h-7 flex items-center justify-center rounded-md border border-border bg-surface-alt text-muted"
                              ><ListChecks size={13} /></button>
                              {canManage && (
                                <button
                                  onClick={() => toggleActive(e)} disabled={isBusy}
                                  className={`text-[11px] px-2.5 py-1 rounded-md border ${e.isActive ? 'border-danger text-danger' : 'border-success text-success'} disabled:opacity-40`}
                                >{isBusy ? <Loader2 size={11} className="animate-spin inline" /> : (e.isActive ? 'Deactivate' : 'Reactivate')}</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {employeesQuery.hasNextPage && (
        <button
          onClick={() => employeesQuery.fetchNextPage()} disabled={employeesQuery.isFetchingNextPage}
          className="w-full flex items-center justify-center gap-1.5 mt-3 py-2.5 rounded-lg border border-border text-muted text-xs disabled:opacity-50"
        >
          {employeesQuery.isFetchingNextPage
            ? <><Loader2 size={13} className="animate-spin" /> Loading…</>
            : <><ChevronDown size={13} /> Load more</>}
        </button>
      )}

      {showAdd && <AddEmployeeModal onClose={() => setShowAdd(false)} />}
      {respTarget && <EmployeeResponsibilitiesModal employee={respTarget} onClose={() => setRespTarget(null)} />}
      {salaryTarget && <SalaryEditor employee={salaryTarget} onClose={() => setSalaryTarget(null)} />}
      {profileTarget && (
        <EmployeeProfileModal
          employee={profileTarget}
          canManage={canManage}
          onClose={() => setProfileId(null)}
        />
      )}
    </div>
  );
}