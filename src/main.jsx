import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Plus,
  Trash2,
  RotateCcw,
  X,
  AlertTriangle,
  Search,
  PanelLeft,
  FolderKanban,
  FolderPlus,
  FileDown,
  Pencil,
  Sun,
  Moon,
  Database,
  ChevronDown,
  Download,
  Upload,
  FileSpreadsheet,
} from 'lucide-react';
import logo from './assets/logo.png';
import './style.css';
import { date, plus, iso, calculate, descendants } from './cpm.js';
import { LIMIT, sanitizeProjects, toCsv } from './data.js';
import { Gantt, ZOOM } from './gantt.jsx';
import { initFx, lockScroll, scrollToId } from './fx.js';
import { api } from './api.js';

const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

const mk = (id, name, description, deps, duration, start, resource) => ({ id, name, description, deps, duration, start, resource });
const sample = [
  mk('A01', 'Kickoff proyek', 'Penyelarasan tujuan dan ruang lingkup', [], 2, '2026-11-02', 'Project Manager'),
  mk('A02', 'Riset kebutuhan', 'Wawancara dan pemetaan kebutuhan', ['A01'], 3, '2026-11-04', 'Product Team'),
  mk('A03', 'Desain UI/UX', 'Wireframe dan desain antarmuka', ['A02'], 4, '2026-11-07', 'Design Team'),
  mk('A04', 'Arsitektur sistem', 'Rancangan teknis dan struktur data', ['A02'], 3, '2026-11-07', 'Tech Lead'),
  mk('A05', 'Pengembangan FE', 'Implementasi halaman dan komponen', ['A03'], 6, '2026-11-11', 'Frontend Dev'),
  mk('A06', 'Pengembangan BE', 'API, layanan, dan basis data', ['A04'], 5, '2026-11-10', 'Backend Dev'),
  mk('A07', 'Integrasi sistem', 'Integrasi frontend dan backend', ['A05', 'A06'], 3, '2026-11-17', 'Full-stack Dev'),
  mk('A08', 'Pengujian QA', 'Pengujian fungsional dan perbaikan', ['A07'], 4, '2026-11-20', 'QA Engineer'),
  mk('A09', 'Dokumentasi', 'Panduan teknis dan pengguna', ['A06'], 3, '2026-11-15', 'Tech Writer'),
  mk('A10', 'Peluncuran', 'Deployment dan serah terima proyek', ['A08', 'A09'], 1, '2026-11-24', 'DevOps'),
  mk('A11', 'Review stakeholder', 'Persetujuan desain bersama stakeholder', ['A03'], 2, '2026-11-11', 'Product Owner'),
].map((a) => ({ ...a, milestone: ['A03', 'A07', 'A08', 'A10'].includes(a.id) }));
const initialProjects = [{ id: 'p1', name: 'Website Redesign', client: 'Acme Studio', items: [] }];
const emptyForm = { name: '', resource: '', start: '2026-11-02', duration: 1, description: '', milestone: false, deps: [] };

const fmt = (d) => d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
const short = (d) => d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
const FILTERS = [['all', 'Semua'], ['milestone', 'Milestone']];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
const download = (name, text, type) => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function App() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeId, setActiveId] = useState(() => store.get('planora-active-project') || 'p1');
  const [modal, setModal] = useState(false);
  const [projectModal, setProjectModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [zoom, setZoom] = useState(() => (ZOOM[store.get('kk-zoom')] ? store.get('kk-zoom') : 'week'));
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light');
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [collapsed, setCollapsed] = useState(() => store.get('kk-sidebar-collapsed') === '1');
  const [projectForm, setProjectForm] = useState({ name: '', client: '' });
  const [form, setForm] = useState(emptyForm);
  const [scrolled, setScrolled] = useState(false);
  const [spy, setSpy] = useState('');
  const menuRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    api
      .listProjects()
      .then((data) => {
        if (!Array.isArray(data)) throw new Error('Respons API tidak valid');
        setProjects(data);
        setActiveId((cur) => (data.some((p) => p.id === cur) ? cur : data[0]?.id || ''));
      })
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => store.set('planora-active-project', activeId), [activeId]);
  useEffect(() => store.set('kk-sidebar-collapsed', collapsed ? '1' : '0'), [collapsed]);
  useEffect(() => store.set('kk-zoom', zoom), [zoom]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    store.set('kk-theme', theme);
  }, [theme]);
  useEffect(() => initFx(), []);
  useEffect(() => lockScroll(modal || projectModal || !!confirm), [modal, projectModal, confirm]);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 8);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  useEffect(() => {
    if (menu) menuRef.current?.querySelector('[role=menuitem]:not(:disabled)')?.focus();
  }, [menu]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setModal(false);
      setProjectModal(false);
      setConfirm(null);
      setMenu(false);
      setMobileNav(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const onDown = (e) => !menuRef.current?.contains(e.target) && setMenu(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menu]);

  const activeProject = projects.find((p) => p.id === activeId) || projects[0];
  const items = activeProject?.items || [];
  useEffect(() => {
    if (!items.length) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setSpy(e.target.id)),
      { rootMargin: '-30% 0px -60% 0px' },
    );
    ['timeline', 'milestone', 'schedule'].forEach((id) => document.getElementById(id) && io.observe(document.getElementById(id)));
    return () => io.disconnect();
  }, [items.length > 0]);
  const setItems = (updater) =>
    setProjects((old) =>
      old.map((p) =>
        p.id === activeProject?.id ? { ...p, items: typeof updater === 'function' ? updater(p.items) : updater } : p,
      ),
    );
  const calc = useMemo(() => calculate(items), [items]);
  const milestones = calc.rows.filter((x) => x.milestone);
  const dayAt = (n) => plus(iso(new Date(calc.base)), n);
  const start = items.length ? dayAt(Math.min(...calc.rows.map((row) => row.es))) : null;
  const finish = items.length ? dayAt(calc.project - 1) : null;

  // Pesan di bawah layar dengan tombol urungkan; dipakai untuk hapus, reset, dan impor.
  const notify = (msg, undo) => setToast({ msg, undo });
  const restoreItems = (pid, prev) => async () => {
    try {
      await api.importActivities(pid, prev);
      setProjects((old) => old.map((p) => (p.id === pid ? { ...p, items: prev } : p)));
    } catch (err) {
      notify(err.message);
    }
  };

  const openAdd = () => {
    if (!activeProject) return;
    setToast(null);
    setEditing(null);
    setForm({ ...emptyForm, start: items.length ? iso(dayAt(calc.project)) : '2026-11-02' });
    setModal(true);
  };
  const openEdit = (id) => {
    const a = items.find((x) => x.id === id);
    if (!a) return;
    setToast(null);
    setEditing(id);
    setForm({
      name: a.name,
      resource: a.resource,
      start: a.start,
      duration: a.duration,
      description: a.description || '',
      milestone: a.milestone === true,
      deps: a.deps || [],
    });
    setModal(true);
  };
  const save = async (e) => {
    e.preventDefault();
    const duration = Math.round(Number(form.duration));
    if (!form.name.trim() || !form.resource.trim() || !form.start || !(duration >= 1)) return;
    const next = {
      name: form.name.trim().slice(0, LIMIT.name),
      resource: form.resource.trim().slice(0, LIMIT.resource),
      start: form.start,
      duration,
      deps: form.deps,
      description: form.description.slice(0, LIMIT.description),
      milestone: form.milestone === true,
      completed: form.milestone === true && items.find((a) => a.id === editing)?.completed === true,
    };
    try {
      if (editing) {
        const updated = await api.updateActivity(activeProject.id, editing, next);
        setItems((old) => old.map((a) => (a.id === editing ? updated : a)));
      } else {
        const created = await api.createActivity(activeProject.id, next);
        setItems((old) => [...old, created]);
      }
      setModal(false);
    } catch (err) {
      notify(err.message);
    }
  };
  const toggleCompleted = async (id, completed) => {
  const item = items.find((a) => a.id === id);
  try {
    const updated = await api.updateActivity(activeProject.id, id, { ...item, completed });
    setItems((old) => old.map((a) => (a.id === id ? updated : a)));
  } catch (err) {
    notify(err.message);
  }
};
  const remove = async (id) => {
    const children = items.filter((a) => (a.deps || []).includes(id));
    if (children.length) return setConfirm({ type: 'blocked', id, children });
    const prev = items;
    try {
      await api.deleteActivity(activeProject.id, id);
      setItems((old) => old.filter((a) => a.id !== id));
      notify(`${id} dihapus`, restoreItems(activeProject.id, prev));
    } catch (err) {
      notify(err.message);
    }
  };
  const useSample = async () => {
    const prev = items;
    try {
      await api.importActivities(activeProject.id, sample);
      setItems(sample);
      setConfirm(null);
      notify('Data contoh dimuat', restoreItems(activeProject.id, prev));
    } catch (err) {
      notify(err.message);
    }
  };
  const createProject = async (e) => {
    e.preventDefault();
    if (!projectForm.name.trim()) return;
    try {
      const created = await api.createProject({
        name: projectForm.name.trim(),
        client: projectForm.client.trim(),
      });
      setProjects((old) => [...old, created]);
      setActiveId(created.id);
      setProjectForm({ name: '', client: '' });
      setProjectModal(false);
      setQuery('');
      setFilter('all');
    } catch (err) {
      notify(err.message);
    }
  };
  const deleteProject = async (id) => {
    if (!projects.some((p) => p.id === id)) return;
    try {
      await api.deleteProject(id);
      const remaining = projects.filter((p) => p.id !== id);
      setProjects(remaining);
      if (activeProject?.id === id) setActiveId(remaining[0]?.id || '');
      setConfirm(null);
      setQuery('');
    } catch (err) {
      notify(err.message);
    }
  };
  const switchProject = (id) => {
    setActiveId(id);
    setQuery('');
    setFilter('all');
    setMobileNav(false);
  };
  // Satu tombol: laci di layar kecil, rail ciut di desktop
  const toggleNav = () =>
    window.matchMedia('(max-width: 650px)').matches ? setMobileNav((v) => !v) : setCollapsed((v) => !v);

  const exportJson = () => {
    setMenu(false);
    const body = { app: 'kalender-kita', version: 1, exportedAt: new Date().toISOString(), projects };
    download(`kalender-kita-backup-${iso(new Date())}.json`, JSON.stringify(body, null, 2), 'application/json');
  };
  const exportCsv = () => {
    setMenu(false);
    if (!activeProject) return;
    const head = ['ID', 'Aktivitas', 'Deskripsi', 'Penanggung jawab', 'Mulai', 'Selesai', 'Estimasi durasi (hari)', 'Aktivitas sebelumnya', 'Milestone'];
    const rows = calc.rows.map((a) => [
      a.id, a.name, a.description, a.resource, iso(dayAt(a.es)), iso(dayAt(a.ef - 1)), a.duration, (a.deps || []).join(' '), a.milestone ? 'Ya' : 'Tidak',
    ]);
    download(`${slug(activeProject.name)}.csv`, `﻿${toCsv([head, ...rows])}`, 'text/csv;charset=utf-8');
  };
  const importJson = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let next;
    try {
      next = sanitizeProjects(JSON.parse(await file.text()));
      if (!next?.length) throw new Error('invalid');
    } catch {
      return notify('File tidak valid. Gunakan file backup JSON dari Kalender Kita.');
    }
    const prevProjects = projects;
    const prevActive = activeProject?.id;
    try {
      await api.importProjects(next);
      const fresh = await api.listProjects();
      setProjects(fresh);
      setActiveId(fresh[0]?.id || '');
      notify(`${fresh.length} project diimpor, data lama diganti`, async () => {
        try {
          await api.importProjects(prevProjects);
          setProjects(await api.listProjects());
          setActiveId(prevActive || '');
        } catch (err) {
          notify(err.message);
        }
      });
    } catch (err) {
      notify(err.message);
    }
  };
  const exportReport = () => {
    if (!activeProject) return;
    setMenu(false);
    const esc = (value) =>
      String(value ?? '—').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
    const reportDate = fmt(new Date());
    const scheduleRows = calc.rows
      .map(
        (a) =>
          `<tr><td>${esc(a.id)}</td><td>${esc(a.name)}</td><td>${esc((a.deps || []).join(', ') || '—')}</td><td>${a.duration} hari</td><td>${esc(fmt(dayAt(a.es)))}</td><td>${esc(fmt(dayAt(a.ef - 1)))}</td><td>${esc(a.resource)}</td><td>${a.milestone ? 'Ya' : '—'}</td></tr>`,
      )
      .join('');
    const milestoneSummary = milestones.length ? milestones.map((a) => `${esc(a.id)} — ${esc(a.name)} (target ${esc(fmt(dayAt(a.ef - 1)))}, penanggung jawab: ${esc(a.resource)})`).join('<br>') : 'Belum ada milestone';
    const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Laporan Proyek - ${esc(activeProject.name)}</title><style>
   *{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#18233b;margin:28px}h1{font-size:25px;margin:0 0 6px}h2{font-size:16px;margin:26px 0 10px;border-bottom:1px solid #dce1e9;padding-bottom:7px}p{margin:4px 0;color:#5d687b}.brand{font-size:11px;color:#525252;margin-bottom:24px}.meta{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:20px 0}.meta div{border:1px solid #e0e5ec;border-radius:7px;padding:12px}.meta b{display:block;font-size:17px;margin-top:5px}.path{background:#f3f5f8;border-radius:7px;padding:12px;line-height:1.7}table{border-collapse:collapse;width:100%;font-size:9px;margin-top:8px}th{background:#f0f3f7;text-align:left;color:#44516a}th,td{border:1px solid #dfe4eb;padding:7px;vertical-align:top;overflow-wrap:anywhere;word-break:break-word}footer{margin-top:25px;border-top:1px solid #e1e5eb;padding-top:10px;color:#7a8495;font-size:9px}@media print{body{margin:14mm}h2{break-after:avoid}tr{break-inside:avoid}}
   </style></head><body><div class="brand">Kalender Kita · Project report</div><h1>${esc(activeProject.name)}</h1><p>${esc(activeProject.client || 'Personal project')} · Laporan dibuat ${esc(reportDate)}</p><div class="meta"><div>Total aktivitas<b>${items.length}</b></div><div>Durasi proyek<b>${calc.project} hari</b></div><div>Milestone<b>${milestones.length}</b></div><div>Penanggung jawab<b>${new Set(items.map((a) => a.resource)).size}</b></div></div><h2>Milestone</h2><div class="path">${milestoneSummary}</div><h2>Project Schedule</h2><table><thead><tr><th>ID</th><th>Aktivitas</th><th>Aktivitas sebelumnya</th><th>Estimasi durasi</th><th>Mulai</th><th>Selesai</th><th>Penanggung jawab</th><th>Milestone</th></tr></thead><tbody>${scheduleRows || '<tr><td colspan="8">Belum ada aktivitas</td></tr>'}</tbody></table><footer>Kalender Kita · Project Schedule Management · ${esc(reportDate)}</footer><script>window.addEventListener('load',()=>{setTimeout(()=>window.print(),300)});<\/script></body></html>`;
    const win = window.open('', '_blank', 'width=1100,height=800');
    if (!win) return notify('Izinkan pop-up untuk mengekspor laporan.');
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const q = query.trim().toLowerCase();
  const filtered = calc.rows.filter((a) => {
    if (filter === 'milestone' && !a.milestone) return false;
    return [a.id, a.name, a.description, a.resource, ...(a.deps || [])].join(' ').toLowerCase().includes(q);
  });
  const blocked = editing ? descendants(items, editing) : new Set();
  const choices = items.filter((a) => a.id !== editing && !blocked.has(a.id));
  const previewFinish = (() => {
    if (!form.start || !(Number(form.duration) >= 1)) return '—';
    const requestedStart = date(form.start).getTime();
    const dependencyStart = form.deps.map((id) => calc.rows.find((row) => row.id === id)).filter(Boolean).reduce((latest, row) => Math.max(latest, dayAt(row.ef).getTime()), requestedStart);
    return fmt(plus(iso(new Date(Math.max(requestedStart, dependencyStart))), Math.max(0, Math.round(Number(form.duration)) - 1)));
  })();
  const toggleDep = (id) =>
    setForm((f) => ({ ...f, deps: f.deps.includes(id) ? f.deps.filter((d) => d !== id) : [...f.deps, id] }));
  const menuKeys = (e) => {
    const els = [...e.currentTarget.querySelectorAll('[role=menuitem]:not(:disabled)')];
    const i = els.indexOf(document.activeElement);
    const go = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: els.length - 1 }[e.key];
    if (go === undefined) return;
    e.preventDefault();
    els[(go + els.length) % els.length]?.focus();
  };
  const openNewProject = () => {
    setProjectForm({ name: '', client: '' });
    setProjectModal(true);
  };

  if (loading)
    return (
      <div className="app-shell">
        <p style={{ margin: 'auto' }}>Memuat data…</p>
      </div>
    );
  if (loadError)
    return (
      <div className="app-shell">
        <div style={{ margin: 'auto', textAlign: 'center' }}>
          <b>Tidak bisa terhubung ke server</b>
          <p>{loadError}</p>
          <p>Pastikan Laragon sudah Start All dan <code>npm run api</code> berjalan, lalu muat ulang halaman.</p>
        </div>
      </div>
    );

  return (
    <div className="app-shell">
      <aside data-lenis-prevent className={`sidebar ${mobileNav ? 'sidebar-open' : ''} ${collapsed ? 'collapsed' : ''}`}>
        <div className="side-brand">
          <img src={logo} alt="" width="24" height="24" />
          <span>Kalender Kita</span>
        </div>
        <div className="side-label">Daftar project</div>
        <nav className="project-nav" data-lenis-prevent>
          {projects.map((p) => (
            <div key={p.id} className={`project-nav-row ${p.id === activeProject?.id ? 'selected' : ''}`}>
              <button className="project-nav-item" title={p.name} onClick={() => switchProject(p.id)}>
                <span className="project-initial" aria-hidden="true">
                  {p.name.trim()[0]?.toUpperCase()}
                </span>
                <span className="project-nav-copy">
                  <b>{p.name}</b>
                  <small>{p.client}</small>
                </span>
                <span className="project-count">{p.items.length}</span>
              </button>
              <button
                className="project-delete"
                title={`Hapus project ${p.name}`}
                aria-label={`Hapus project ${p.name}`}
                onClick={() => setConfirm({ type: 'delete-project', id: p.id })}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </nav>
        <button className="new-project-side" onClick={openNewProject}>
          <FolderPlus size={16} /> <span>Buat project baru</span>
        </button>
        <div className="side-bottom">Data proyek tersimpan di database MySQL</div>
      </aside>
      {mobileNav && <button className="nav-scrim" aria-label="Tutup navigasi" onClick={() => setMobileNav(false)} />}
      <div className="workspace">
        <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
          <button className="mobile-menu" title="Sidebar" aria-label="Buka atau ciutkan sidebar" onClick={toggleNav}>
            <PanelLeft size={20} />
          </button>
          <div className="top-brand">
            Workspace <i>/</i> <b>{activeProject?.name || 'Belum ada project'}</b>
          </div>
          {items.length > 0 && (
            <nav className="top-nav" aria-label="Bagian halaman">
              {[['timeline', 'Timeline'], ['milestone', 'Milestone'], ['schedule', 'Jadwal']].map(([id, label]) => (
                <button key={id} aria-current={spy === id ? 'true' : undefined} onClick={() => scrollToId(id)}>
                  {label}
                </button>
              ))}
            </nav>
          )}
          <span className="top-date">
            {new Date().toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
          <button
            className="icon-btn"
            title={theme === 'dark' ? 'Tema terang' : 'Tema gelap'}
            aria-label={theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>
        <main className="main" id="overview">
          <div className="heading">
            <div>
              <h1>{activeProject?.name || 'Kalender Kita'}</h1>
              <p className="project-name">
                {activeProject ? (
                  <>
                    {activeProject.client}
                    {start && (
                      <>
                        {' '}
                        <i>·</i> {fmt(start)} – {fmt(finish)}
                      </>
                    )}
                  </>
                ) : (
                  'Buat project baru untuk mulai menyusun jadwal.'
                )}
              </p>
            </div>
            <div className="heading-actions">
              <div className="menu-wrap" ref={menuRef}>
                <button className="outline" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
                  <Database size={16} /> Data <ChevronDown size={14} />
                </button>
                {menu && (
                  <div className="menu" role="menu" data-lenis-prevent onKeyDown={menuKeys}>
                    <button role="menuitem" onClick={exportReport} disabled={!activeProject}>
                      <FileDown size={16} /> Laporan (PDF)
                    </button>
                    <button role="menuitem" onClick={exportCsv} disabled={!items.length}>
                      <FileSpreadsheet size={16} /> Ekspor CSV
                    </button>
                    <hr />
                    <button role="menuitem" onClick={exportJson}>
                      <Download size={16} /> Backup semua (JSON)
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenu(false);
                        fileRef.current?.click();
                      }}
                    >
                      <Upload size={16} /> Impor backup
                    </button>
                  </div>
                )}
                <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importJson} />
              </div>
              <button className="primary" onClick={openAdd} disabled={!activeProject}>
                <Plus size={16} /> Tambah aktivitas
              </button>
            </div>
          </div>
          <section className="stats">
            <Stat label="Total aktivitas" value={items.length} note="Aktivitas dalam project" />
            <Stat label="Mulai proyek" value={start ? fmt(start) : '—'} note="Tanggal mulai terawal" />
            <Stat label="Selesai proyek" value={finish ? fmt(finish) : '—'} note={finish ? `${calc.project} hari estimasi` : 'Belum dijadwalkan'} />
            <Stat label="Milestone" value={milestones.length} note="Pencapaian penting" accent />
          </section>
          {!items.length ? (
            <section className="panel spot">
              <Empty
                title={activeProject ? 'Belum ada aktivitas' : 'Belum ada project'}
                desc="Tambahkan aktivitas untuk melihat timeline, milestone, dan jadwal"
                action={
                  <>
                    <button className="primary" onClick={activeProject ? openAdd : openNewProject}>
                      <Plus size={16} /> {activeProject ? 'Tambah aktivitas pertama' : 'Buat project pertama'}
                    </button>
                    {activeProject && (
                      <button className="sample-button" onClick={useSample}>
                        <RotateCcw size={16} /> Gunakan data contoh
                      </button>
                    )}
                  </>
                }
              />
            </section>
          ) : (
            <>
              <section className="panel spot" id="timeline">
                <div className="section-head">
                  <div>
                    <h2>Timeline</h2>
                    <p>Visualisasi rentang tanggal dan durasi setiap aktivitas</p>
                  </div>
                  <div className="seg" role="group" aria-label="Skala timeline">
                    {Object.entries(ZOOM).map(([k, v]) => (
                      <button key={k} aria-pressed={zoom === k} onClick={() => setZoom(k)}>
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
                <Gantt calc={calc} zoom={zoom} onEdit={openEdit} />
                <div className="legend">
                  <span><i className="sw" /> Durasi aktivitas</span>
                  <span><i className="sw today" /> Hari ini</span>
                  <span>◆ Milestone</span>
                </div>
              </section>
              <section className="panel spot milestone-panel" id="milestone">
                <div className="section-head">
                  <div>
                    <h2>Milestone</h2>
                    <p>Ringkasan target penting dari aktivitas yang ada di Project Schedule</p>
                  </div>
                  <button className="outline" onClick={openAdd}>
                    <Plus size={16} /> Tambah aktivitas milestone
                  </button>
                </div>
                {milestones.length ? (
                  <>
                    <div className="milestone-overview">
                      <div className="milestone-overview-icon" aria-hidden="true">✦</div>
                      <div className="milestone-overview-copy">
                        <b>{milestones.length} pencapaian penting</b>
                        <span>Target utama yang ditandai dari aktivitas proyek</span>
                      </div>
                      <span className="milestone-overview-total">{milestones.length.toString().padStart(2, '0')}</span>
                    </div>
                    <div className="milestone-list">
                      {[...milestones].sort((a, b) => a.es - b.es).map((a, index) => (
                        <button className="milestone-item" key={a.id} onClick={() => openEdit(a.id)} title={`Edit ${a.name}`}>
                          <span className="milestone-date">
                            <b>{short(dayAt(a.ef - 1)).split(' ')[0]}</b>
                            <small>{short(dayAt(a.ef - 1)).split(' ').slice(1).join(' ')}</small>
                          </span>
                          <span className="milestone-mark" aria-hidden="true">◆</span>
                          <span className="milestone-copy">
                            <span className="milestone-kicker">MILESTONE {String(index + 1).padStart(2, '0')} · {a.id}</span>
                            <b>{a.name}</b>
                            <small>{a.resource} <i>·</i> {a.duration} hari <i>·</i> Mulai {short(dayAt(a.es))}</small>
                          </span>
                          <span className="milestone-edit"><Pencil size={14} /> Edit</span>
                        </button>
                      ))}
                    </div>
                    <div className="milestone-overview">
  <div className="milestone-overview-icon" aria-hidden="true">✦</div>
  <div className="milestone-overview-copy">
    <b>{milestones.filter((a) => a.completed).length}/{milestones.length} milestone tercapai</b>
    <span>Centang milestone setelah target berhasil diselesaikan</span>
    <div className="milestone-progress" role="progressbar" aria-label="Progres milestone" aria-valuemin="0" aria-valuemax={milestones.length} aria-valuenow={milestones.filter((a) => a.completed).length}>
      <span style={{ width: `${milestones.length ? (milestones.filter((a) => a.completed).length / milestones.length) * 100 : 0}%` }} />
    </div>
  </div>
  <span className="milestone-overview-total">{milestones.length.toString().padStart(2, '0')}</span>
</div>
<div className="milestone-list">
  {[...milestones].sort((a, b) => a.es - b.es).map((a, index) => {
    const due = dayAt(a.ef - 1);
    const overdue = !a.completed && due < new Date(new Date().setHours(0, 0, 0, 0));
    return (
      <div className={`milestone-item${a.completed ? ' is-complete' : ''}`} key={a.id}>
        <span className="milestone-date">
          <b>{short(due).split(' ')[0]}</b>
          <small>{short(due).split(' ').slice(1).join(' ')}</small>
        </span>
        <span className="milestone-mark" aria-hidden="true">◆</span>
        <span className="milestone-copy">
          <span className="milestone-kicker">MILESTONE {String(index + 1).padStart(2, '0')} · {a.id}</span>
          <b>{a.name}</b>
          <small>{a.resource} <i>·</i> {a.duration} hari <i>·</i> Mulai {short(dayAt(a.es))}</small>
          <span className={`milestone-status ${a.completed ? 'completed' : overdue ? 'overdue' : 'upcoming'}`}>{a.completed ? 'Tercapai' : overdue ? 'Terlambat' : 'Mendatang'}</span>
        </span>
        <label className="milestone-check">
          <input type="checkbox" checked={!!a.completed} onChange={(e) => toggleCompleted(a.id, e.target.checked)} />
          <span>Tandai tercapai</span>
        </label>
        <button className="milestone-edit" onClick={() => openEdit(a.id)} title={`Edit ${a.name}`}><Pencil size={14} /> Edit</button>
      </div>
    );
  })}
</div>
                  </>
                  
                ) : (
                  <div className="milestone-empty">
                    <span className="milestone-mark" aria-hidden="true">◆</span>
                    <b>Belum ada milestone</b>
                    <p>Tandai aktivitas sebagai milestone saat menambah atau mengedit aktivitas.</p>
                  </div>
                )}
              </section>
              <section className="panel spot schedule-panel" id="schedule">
                <div className="section-head schedule-head">
                  <div>
                    <h2>Project schedule</h2>
                    <p>Semua detail aktivitas</p>
                  </div>
                  <button className="outline" onClick={openAdd}>
                    <Plus size={16} /> Aktivitas baru
                  </button>
                </div>
                <div className="toolbar">
                  <div className="search">
                    <Search size={16} />
                    <input
                      type="search"
                      aria-label="Cari aktivitas"
                      placeholder="Cari nama, ID, atau penanggung jawab"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  <div className="seg chips" role="group" aria-label="Filter aktivitas">
                    {FILTERS.map(([k, label]) => (
                      <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <span className="count">
                    {filtered.length} dari {items.length}
                  </span>
                </div>
                <div className="table-wrap schedule-table-wrap">
                  <table className="schedule-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Aktivitas</th>
                        <th>Aktivitas sebelumnya</th>
                        <th>Mulai</th>
                        <th>Selesai</th>
                        <th className="num">Durasi</th>
                        <th>Penanggung jawab</th>
                        <th>Milestone</th>
                        <th className="actions-col">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((a) => {
                        return (
                          <tr key={a.id}>
                            <td className="id-cell"><span className="id-pill">{a.id}</span></td>
                            <td className="activity-cell">
                              <span className="activity-name">{a.name}{a.milestone && <span className="schedule-milestone-tag">◆ Milestone</span>}</span>
                              {a.description && <small>{a.description}</small>}
                            </td>
                            <td className="dep-cell">{(a.deps || []).length ? <span className="dep-pills">{a.deps.map((dep) => <span className="dep-pill" key={dep}>{dep}</span>)}</span> : <span className="table-muted">—</span>}</td>
                            <td><span className="date-cell">{short(dayAt(a.es))}</span></td>
                            <td><span className="date-cell">{short(dayAt(a.ef - 1))}</span></td>
                            <td className="num"><span className="duration-pill">{a.duration} hari</span></td>
                            <td className="resource-cell"><span className="resource-avatar">{(a.resource || '?').trim().charAt(0).toUpperCase()}</span><span>{a.resource}</span></td>
                            <td>{a.milestone ? <span className="schedule-milestone-tag">◆ Milestone</span> : '—'}</td>
                            <td className="actions-col">
                              <button className="row-btn" title="Edit aktivitas" aria-label={`Edit ${a.id}`} onClick={() => openEdit(a.id)}>
                                <Pencil size={16} />
                              </button>
                              <button className="row-btn delete" title="Hapus aktivitas" aria-label={`Hapus ${a.id}`} onClick={() => remove(a.id)}>
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {!filtered.length && <div className="no-results">Tidak ada aktivitas yang cocok dengan pencarian atau filter</div>}
                </div>
                <div className="table-footer">
                  <span>
                    {items.length} aktivitas{' '}
                    <span className="scroll-hint">
                      <i>·</i> Geser tabel untuk melihat semua kolom
                    </span>
                  </span>
                  <button className="text-button" onClick={() => setConfirm({ type: 'reset' })}>
                    <RotateCcw size={16} /> Reset data contoh
                  </button>
                </div>
              </section>
            </>
          )}
          <footer>
            <div className="footer-brand">
              <b>Kalender Kita</b>
              <span>Project schedule management</span>
            </div>
            <span>© 2026 Kalender Kita</span>
          </footer>
        </main>
      </div>
      {modal && (
        <div className="overlay" data-lenis-prevent onMouseDown={(e) => e.target === e.currentTarget && setModal(false)}>
          <form className="modal" role="dialog" aria-modal="true" aria-label={editing ? 'Edit aktivitas' : 'Tambah aktivitas'} onSubmit={save}>
            <div className="modal-top">
              <button type="button" className="icon-button" aria-label="Tutup" onClick={() => setModal(false)}>
                <X size={16} />
              </button>
            </div>
            <h3>{editing ? `Edit ${editing}` : 'Tambah aktivitas'}</h3>
            <p className="modal-desc">Lengkapi enam informasi utama aktivitas proyek</p>
            <label>
              Nama aktivitas <em>*</em>
              <input autoFocus required maxLength={LIMIT.name} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Contoh: Review stakeholder" />
              <small className="field-help">{form.name.length}/{LIMIT.name} karakter</small>
            </label>
            <label>
              Penanggung jawab <em>*</em>
              <input required maxLength={LIMIT.resource} value={form.resource} onChange={(e) => setForm({ ...form, resource: e.target.value })} placeholder="Nama penanggung jawab" />
              <small className="field-help">{form.resource.length}/{LIMIT.resource} karakter</small>
            </label>
            <div className="form-row">
              <label>
                Estimasi durasi (hari) <em>*</em>
                <input type="number" min="1" max="3650" step="1" required value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
              </label>
              <label>
                Tanggal mulai <em>*</em>
                <input type="date" required value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
              </label>
            </div>
            <label className="finish-preview">
              Estimasi tanggal selesai
              <input type="text" readOnly value={previewFinish} />
              <small className="field-help">Tanggal selesai menyesuaikan otomatis jika dependency membuat aktivitas bergeser.</small>
            </label>
            <label className="milestone-toggle">
              <span>
                <b>Jadikan milestone</b>
                <small className="field-help">Aktivitas tetap tampil di Project Schedule dan juga masuk ke daftar Milestone.</small>
              </span>
              <input type="checkbox" checked={form.milestone} onChange={(e) => setForm({ ...form, milestone: e.target.checked })} />
            </label>
            <fieldset className="deps-field">
              <legend>Aktivitas sebelumnya</legend>
              {choices.length ? (
                <div className="deps" data-lenis-prevent>
                  {choices.map((a) => (
                    <label className="dep" key={a.id}>
                      <input type="checkbox" checked={form.deps.includes(a.id)} onChange={() => toggleDep(a.id)} />
                      <b>{a.id}</b>
                      <span>{a.name}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="deps-empty">Belum ada aktivitas lain yang bisa dipilih.</p>
              )}
              <small className="field-help">Tanggal mulai dan selesai akan menyesuaikan jika aktivitas pendahulu selesai lebih lambat.</small>
            </fieldset>
            <label>
              Deskripsi
              <textarea rows="2" maxLength={LIMIT.description} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Tujuan aktivitas" />
              <small className="field-help">{form.description.length}/{LIMIT.description} karakter</small>
            </label>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setModal(false)}>Batal</button>
              <button className="primary" type="submit">Simpan aktivitas</button>
            </div>
          </form>
        </div>
      )}
      {projectModal && (
        <div className="overlay" data-lenis-prevent onMouseDown={(e) => e.target === e.currentTarget && setProjectModal(false)}>
          <form className="modal project-modal" role="dialog" aria-modal="true" aria-label="Buat project baru" onSubmit={createProject}>
            <div className="modal-top">
              <button type="button" className="icon-button" aria-label="Tutup" onClick={() => setProjectModal(false)}>
                <X size={16} />
              </button>
            </div>
            <h3>Buat project baru</h3>
            <p className="modal-desc">Tambahkan project untuk mulai mengatur aktivitas dan jadwalnya</p>
            <label>
              Nama project <em>*</em>
              <input autoFocus required value={projectForm.name} onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })} placeholder="Contoh: Pengembangan Aplikasi" />
            </label>
            <label>
              Nama klien / organisasi
              <input value={projectForm.client} onChange={(e) => setProjectForm({ ...projectForm, client: e.target.value })} placeholder="Contoh: Acme Studio" />
            </label>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setProjectModal(false)}>Batal</button>
              <button className="primary" type="submit">
                <Plus size={16} /> Buat project
              </button>
            </div>
          </form>
        </div>
      )}
      {confirm && (
        <div className="overlay" data-lenis-prevent>
          <div className="confirm-modal" role="alertdialog" aria-modal="true">
            <div className={`warning-icon ${confirm.type === 'reset' ? 'neutral' : ''}`}>
              {confirm.type === 'reset' ? <RotateCcw /> : <AlertTriangle />}
            </div>
            <h3>
              {confirm.type === 'reset'
                ? 'Kembali ke rencana awal?'
                : confirm.type === 'blocked'
                  ? 'Aktivitas masih digunakan'
                  : 'Hapus project ini?'}
            </h3>
            <p>
              {confirm.type === 'reset'
                ? 'Seluruh aktivitas pada project ini akan diganti dengan 11 aktivitas contoh. Kamu bisa mengurungkannya sesaat setelah itu.'
                : confirm.type === 'blocked'
                  ? `${confirm.id} masih menjadi aktivitas sebelumnya untuk ${confirm.children.map((x) => x.id).join(', ')}. Lepaskan keterkaitannya lewat Edit, atau hapus aktivitas turunan terlebih dahulu.`
                  : `Project “${projects.find((p) => p.id === confirm.id)?.name}” beserta seluruh aktivitas dan jadwal di dalamnya akan dihapus. Tindakan ini tidak dapat dibatalkan.`}
            </p>
            {confirm.type === 'reset' && <small>Data contoh: 02–24 Nov 2026 · 23 hari.</small>}
            <div className="confirm-actions">
              <button className="secondary" onClick={() => setConfirm(null)}>Batal</button>
              {confirm.type === 'blocked' ? (
                <button className="primary" onClick={() => setConfirm(null)}>Mengerti</button>
              ) : (
                <button
                  className={confirm.type === 'reset' ? 'primary' : 'danger'}
                  onClick={() => (confirm.type === 'reset' ? useSample() : deleteProject(confirm.id))}
                >
                  {confirm.type === 'reset' ? 'Reset sekarang' : 'Ya, hapus'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo();
                setToast(null);
              }}
            >
              Urungkan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function Stat({ label, value, note, accent }) {
  return (
    <div className={`stat tilt spot ${accent ? 'stat-accent' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}
function Empty({ title, desc, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <FolderKanban size={21} />
      </div>
      <b>{title}</b>
      <p>{desc}</p>
      {action && <div className="empty-actions">{action}</div>}
    </div>
  );
}
createRoot(document.getElementById('root')).render(<App />);