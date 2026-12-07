import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Plus, Trash2, RotateCcw, X, AlertTriangle, Search, PanelLeft, FolderKanban, FolderPlus, FileDown } from 'lucide-react';
import logo from './assets/logo.png';
import './style.css';
import { date, plus, calculate } from './cpm.js';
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

const sample = [
  {
    id: 'A01',
    name: 'Kickoff proyek',
    description: 'Penyelarasan tujuan dan ruang lingkup',
    deps: [],
    duration: 2,
    start: '2026-11-02',
    resource: 'Project Manager',
    priority: 'Tinggi',
  },
  {
    id: 'A02',
    name: 'Riset kebutuhan',
    description: 'Wawancara dan pemetaan kebutuhan',
    deps: ['A01'],
    duration: 3,
    start: '2026-11-04',
    resource: 'Product Team',
    priority: 'Tinggi',
  },
  {
    id: 'A03',
    name: 'Desain UI/UX',
    description: 'Wireframe dan desain antarmuka',
    deps: ['A02'],
    duration: 4,
    start: '2026-11-07',
    resource: 'Design Team',
    priority: 'Tinggi',
  },
  {
    id: 'A04',
    name: 'Arsitektur sistem',
    description: 'Rancangan teknis dan struktur data',
    deps: ['A02'],
    duration: 3,
    start: '2026-11-07',
    resource: 'Tech Lead',
    priority: 'Sedang',
  },
  {
    id: 'A05',
    name: 'Pengembangan FE',
    description: 'Implementasi halaman dan komponen',
    deps: ['A03'],
    duration: 6,
    start: '2026-11-11',
    resource: 'Frontend Dev',
    priority: 'Tinggi',
  },
  {
    id: 'A06',
    name: 'Pengembangan BE',
    description: 'API, layanan, dan basis data',
    deps: ['A04'],
    duration: 5,
    start: '2026-11-10',
    resource: 'Backend Dev',
    priority: 'Tinggi',
  },
  {
    id: 'A07',
    name: 'Integrasi sistem',
    description: 'Integrasi frontend dan backend',
    deps: ['A05', 'A06'],
    duration: 3,
    start: '2026-11-17',
    resource: 'Full-stack Dev',
    priority: 'Tinggi',
  },
  {
    id: 'A08',
    name: 'Pengujian QA',
    description: 'Pengujian fungsional dan perbaikan',
    deps: ['A07'],
    duration: 4,
    start: '2026-11-20',
    resource: 'QA Engineer',
    priority: 'Tinggi',
  },
  {
    id: 'A09',
    name: 'Dokumentasi',
    description: 'Panduan teknis dan pengguna',
    deps: ['A06'],
    duration: 3,
    start: '2026-11-15',
    resource: 'Tech Writer',
    priority: 'Sedang',
  },
  {
    id: 'A10',
    name: 'Peluncuran',
    description: 'Deployment dan serah terima proyek',
    deps: ['A08', 'A09'],
    duration: 1,
    start: '2026-11-24',
    resource: 'DevOps',
    priority: 'Tinggi',
  },
  {
    id: 'A11',
    name: 'Review stakeholder',
    description: 'Persetujuan desain bersama stakeholder',
    deps: ['A03'],
    duration: 2,
    start: '2026-11-11',
    resource: 'Product Owner',
    priority: 'Rendah',
  },
];
const initialProjects = [{ id: 'p1', name: 'Website Redesign', client: 'Acme Studio', items: [] }];
const fmt = (d) => d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const LIMIT = { name: 50, description: 100, resource: 20 };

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
  const [mobileNav, setMobileNav] = useState(false);
  const [collapsed, setCollapsed] = useState(() => store.get('kk-sidebar-collapsed') === '1');
  const [projectForm, setProjectForm] = useState({ name: '', client: '' });
  const [form, setForm] = useState({
    name: '',
    resource: '',
    start: '2026-11-02',
    duration: 1,
    description: '',
    priority: 'Sedang',
  });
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
  useEffect(() => {
    store.set('planora-active-project', activeId);
  }, [activeId]);
  const activeProject = projects.find((p) => p.id === activeId) || projects[0];
  const items = activeProject?.items || [];
  const setItems = (updater) =>
    setProjects((old) =>
      old.map((p) =>
        p.id === activeId ? { ...p, items: typeof updater === 'function' ? updater(p.items) : updater } : p,
      ),
    );
  const calc = useMemo(() => calculate(items), [items]);
  const critical = calc.rows.filter((x) => x.float === 0);
  const start = items.length ? new Date(Math.min(...items.map((x) => date(x.start).getTime()))) : null;
  const finish = items.length
    ? new Date(Math.max(...items.map((x) => plus(x.start, x.duration - 1).getTime())))
    : null;
  const exportReport = () => {
    if (!activeProject) return;
    const esc = (value) =>
      String(value ?? '—').replace(
        /[&<>\"']/g,
        (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' })[ch],
      );
    const reportDate = fmt(new Date());
    const scheduleRows = calc.rows
      .map(
        (a) =>
          `<tr><td>${esc(a.id)}</td><td>${esc(a.name)}</td><td>${esc(a.description || '—')}</td><td>${a.duration} hari</td><td>${esc(fmt(date(a.start)))}</td><td>${esc(fmt(plus(a.start, a.duration - 1)))}</td><td>${esc(a.resource)}</td><td>${esc(a.priority || 'Sedang')}</td></tr>`,
      )
      .join('');
    const cpmRows = calc.rows
      .map(
        (a) =>
          `<tr><td>${esc(a.id)}</td><td>${esc(a.name)}</td><td>${a.duration}</td><td>${a.es}</td><td>${a.ef}</td><td>${a.ls}</td><td>${a.lf}</td><td>${a.float}</td><td>${a.float === 0 ? 'Kritis' : 'Non-kritis'}</td></tr>`,
      )
      .join('');
    const path = critical.length ? critical.map((a) => a.id).join(' → ') : 'Belum tersedia';
    const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Laporan Proyek - ${esc(activeProject.name)}</title><style>
   *{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#18233b;margin:28px}h1{font-size:25px;margin:0 0 6px}h2{font-size:16px;margin:26px 0 10px;border-bottom:1px solid #dce1e9;padding-bottom:7px}p{margin:4px 0;color:#5d687b}.brand{font-size:11px;color:#525252;margin-bottom:24px}.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:20px 0}.meta div{border:1px solid #e0e5ec;border-radius:7px;padding:12px}.meta b{display:block;font-size:17px;margin-top:5px}.path{background:#f3f5f8;border-radius:7px;padding:12px;line-height:1.7}table{border-collapse:collapse;width:100%;font-size:9px;margin-top:8px}th{background:#f0f3f7;text-align:left;color:#44516a}th,td{border:1px solid #dfe4eb;padding:7px;vertical-align:top;overflow-wrap:anywhere;word-break:break-word}footer{margin-top:25px;border-top:1px solid #e1e5eb;padding-top:10px;color:#7a8495;font-size:9px}@media print{body{margin:14mm}.no-print{display:none}h2{break-after:avoid}tr{break-inside:avoid}}
   </style></head><body><div class="brand">Kalender Kita · Project report</div><h1>${esc(activeProject.name)}</h1><p>${esc(activeProject.client || 'Personal project')} · Laporan dibuat ${esc(reportDate)}</p><div class="meta"><div>Total aktivitas<b>${items.length}</b></div><div>Durasi proyek (CPM)<b>${calc.project} hari</b></div><div>Aktivitas kritis<b>${critical.length}</b></div></div><h2>Critical Path Analysis</h2><div class="path"><b>Jalur kritis:</b> ${esc(path)}<br><b>Mulai proyek:</b> ${start ? esc(fmt(start)) : 'Belum dijadwalkan'} &nbsp; <b>Estimasi selesai:</b> ${finish ? esc(fmt(finish)) : 'Belum dijadwalkan'}</div><table><thead><tr><th>ID</th><th>Aktivitas</th><th>Durasi</th><th>ES</th><th>EF</th><th>LS</th><th>LF</th><th>Float</th><th>Status</th></tr></thead><tbody>${cpmRows || '<tr><td colspan="9">Belum ada aktivitas</td></tr>'}</tbody></table><h2>Project Schedule</h2><table><thead><tr><th>ID</th><th>Aktivitas</th><th>Deskripsi</th><th>Durasi</th><th>Mulai</th><th>Selesai</th><th>Penanggung jawab</th><th>Prioritas</th></tr></thead><tbody>${scheduleRows || '<tr><td colspan="9">Belum ada aktivitas</td></tr>'}</tbody></table><footer>Kalender Kita · Project Schedule Management · ${esc(reportDate)}</footer><script>window.addEventListener('load',()=>{setTimeout(()=>window.print(),300)});<\/script></body></html>`;
    const win = window.open('', '_blank', 'width=1100,height=800');
    if (!win) {
      alert('Izinkan pop-up untuk mengekspor laporan.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };
  const openAdd = () => {
    if (!activeProject) return;
    setEditing(null);
    setForm({
      name: '',
      resource: '',
      start: items.length ? iso(plus(iso(finish), 1)) : '2026-11-02',
      duration: 1,
      description: '',
      priority: 'Sedang',
    });
    setModal(true);
  };
    const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.resource.trim() || !form.start || Number(form.duration) < 1) return;
    const payload = {
      name: form.name.trim().slice(0, LIMIT.name),
      resource: form.resource.trim().slice(0, LIMIT.resource),
      start: form.start,
      duration: +form.duration,
      description: form.description.slice(0, LIMIT.description),
      priority: form.priority,
    };
    try {
      if (editing) {
        const updated = await api.updateActivity(activeProject.id, editing, payload);
        setItems((old) => old.map((a) => (a.id === editing ? updated : a)));
      } else {
        const created = await api.createActivity(activeProject.id, payload);
        setItems((old) => [...old, created]);
      }
      setModal(false);
    } catch (err) {
      alert(err.message);
    }
  };
  const remove = async (id) => {
    const children = items.filter((a) => a.deps.includes(id));
    if (children.length) {
      setConfirm({ type: 'blocked', id, children });
      return;
    }
    try {
      await api.deleteActivity(activeProject.id, id);
      setItems((old) => old.filter((a) => a.id !== id));
    } catch (err) {
      alert(err.message);
    }
    setConfirm(null);
  };
  const filtered = calc.rows.filter((a) =>
    [a.id, a.name, a.resource, a.priority || 'Sedang'].join(' ').toLowerCase().includes(query.toLowerCase()),
  );
  const useSample = async () => {
    try {
      await api.importActivities(activeProject.id, sample);
      setItems(sample);
      setConfirm(null);
    } catch (err) {
      alert(err.message);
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
    } catch (err) {
      alert(err.message);
    }
  };
  const deleteProject = async (id) => {
    if (!projects.some((p) => p.id === id)) return;
    try {
      await api.deleteProject(id);
      const remaining = projects.filter((p) => p.id !== id);
      setProjects(remaining);
      if (activeId === id) setActiveId(remaining[0]?.id || '');
      setConfirm(null);
      setQuery('');
    } catch (err) {
      alert(err.message);
    }
  };
  const switchProject = (id) => {
    setActiveId(id);
    setQuery('');
    setMobileNav(false);
  };
  useEffect(() => store.set('kk-sidebar-collapsed', collapsed ? '1' : '0'), [collapsed]);
  // Satu tombol: laci di layar kecil, rail ciut di desktop
  const toggleNav = () =>
    window.matchMedia('(max-width: 650px)').matches ? setMobileNav((v) => !v) : setCollapsed((v) => !v);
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
          <p>Pastikan Laragon sudah Start All, lalu muat ulang halaman.</p>
        </div>
      </div>
    );
  const pct = (d) => `${(d / (calc.project || 1)) * 100}%`;
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''} ${collapsed ? 'collapsed' : ''}`}>
        <div className="side-brand">
          <img src={logo} alt="" width="24" height="24" />
          <span>Kalender Kita</span>
        </div>
        <div className="side-label">Daftar project</div>
        <nav className="project-nav">
          {projects.map((p) => (
            <div key={p.id} className={`project-nav-row ${p.id === activeId ? 'selected' : ''}`}>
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
        <button
          className="new-project-side"
          onClick={() => {
            setProjectForm({ name: '', client: '' });
            setProjectModal(true);
          }}
        >
          <FolderPlus size={16} /> <span>Buat project baru</span>
        </button>
        <div className="side-bottom">Data tersimpan di browser ini</div>
      </aside>
      {mobileNav && (
        <button className="nav-scrim" aria-label="Tutup navigasi" onClick={() => setMobileNav(false)} />
      )}
      <div className="workspace">
        <header className="topbar">
          <button
            className="mobile-menu"
            title="Sidebar"
            aria-label="Buka atau ciutkan sidebar"
            onClick={toggleNav}
          >
            <PanelLeft size={20} />
          </button>
          <div className="top-brand">
            Workspace <i>/</i> <b>{activeProject?.name || 'Belum ada project'}</b>
          </div>
        </header>
        <main className="main" id="overview">
          <div className="heading">
            <div>
              <h1>Project schedule management</h1>
              <p className="project-name">
                {activeProject ? (
                  <>
                    {activeProject.name} <i>·</i> {activeProject.client}
                  </>
                ) : (
                  'Buat project baru untuk mulai menyusun jadwal.'
                )}
              </p>
            </div>
            <div className="heading-actions">
              <button className="outline" onClick={exportReport} disabled={!activeProject}>
                <FileDown size={16} /> Export report
              </button>
              <button className="primary" onClick={openAdd} disabled={!activeProject}>
                <Plus size={16} /> Tambah aktivitas
              </button>
            </div>
          </div>
          <section className="stats">
            <Stat
              label="Total aktivitas"
              value={items.length}
              note={items.length ? 'Seluruh aktivitas proyek' : 'Tambahkan aktivitas pertama'}
            />
            <Stat
              label="Mulai proyek"
              value={start ? fmt(start) : '—'}
              note={start ? 'Tanggal mulai paling awal' : 'Belum dijadwalkan'}
            />
            <Stat
              label="Selesai proyek"
              value={finish ? fmt(finish) : '—'}
              note={finish ? 'Estimasi jadwal selesai' : 'Belum dijadwalkan'}
            />
            <Stat
              label="Aktivitas kritis"
              value={items.length ? critical.length : 0}
              note={items.length ? 'Tidak memiliki float' : 'Menunggu analisis'}
              accent
            />
          </section>
          <section className="panel cpm-panel" id="critical">
            <div className="section-head">
              <div>
                <h2>Critical path analysis</h2>
                <p>Temukan aktivitas yang menentukan tanggal selesai</p>
              </div>
            </div>
            {items.length ? (
              <>
                <div className="critical-banner">
                  <div className="path">
                    <span className="banner-label">Jalur kritis</span>
                    <ol className="path-chain">
                      {critical.map((a) => (
                        <li key={a.id} title={a.name}>
                          <b>{a.id}</b>
                          <span>{a.name}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="duration">
                    <b>{calc.project}</b>
                    <span>
                      hari
                      <br />
                      durasi proyek
                    </span>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="cpm-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Aktivitas</th>
                        <th className="num">Durasi</th>
                        <th className="num">ES</th>
                        <th className="num">EF</th>
                        <th className="num">LS</th>
                        <th className="num">LF</th>
                        <th className="num">Float</th>
                        <th>Status</th>
                        <th className="timeline-cell">
                          <div className="axis">
                            <span>Hari 0</span>
                            <span>{calc.project}</span>
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {calc.rows.map((a, i) => (
                        <tr key={a.id}>
                          <td className="id-cell">{a.id}</td>
                          <td className="activity-cell">{a.name}</td>
                          <td className="num">{a.duration} hari</td>
                          <td className="num">{a.es}</td>
                          <td className="num">{a.ef}</td>
                          <td className="num">{a.ls}</td>
                          <td className="num">{a.lf}</td>
                          <td className={`num ${a.float === 0 ? 'zero' : ''}`}>{a.float}</td>
                          <td>
                            <span className={`status ${a.float === 0 ? 'critical' : 'normal'}`}>
                              {a.float === 0 ? 'Kritis' : 'Non-kritis'}
                            </span>
                          </td>
                          <td className="timeline-cell">
                            <div className="track" role="img" aria-label={`Hari ${a.es} sampai ${a.ef}`}>
                              {a.float > 0 && <i className="slack" style={{ left: pct(a.ef), width: pct(a.lf - a.ef) }} />}
                              <i
                                className={`bar ${a.float === 0 ? 'critical' : ''}`}
                                style={{ left: pct(a.es), width: pct(a.ef - a.es), '--i': i }}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="footnote">
                  ES / EF: mulai / selesai paling awal <span>·</span> LS / LF: mulai / selesai paling lambat{' '}
                  <span>·</span> Float dihitung dalam hari kalender
                </div>
              </>
            ) : (
              <Empty
                title="Jalur kritis belum tersedia"
                desc="Analisis jadwal akan muncul setelah aktivitas ditambahkan"
              />
            )}
          </section>
          <section className="panel schedule-panel" id="schedule">
            <div className="section-head schedule-head">
              <div>
                <h2>Project schedule</h2>
                <p>Semua detail aktivitas</p>
              </div>
              {items.length > 0 && (
                <button className="outline" onClick={openAdd}>
                  <Plus size={16} /> Aktivitas baru
                </button>
              )}
            </div>
            {items.length ? (
              <>
                <div className="toolbar">
                  <div className="search">
                    <Search size={16} />
                    <input
                      placeholder="Cari aktivitas"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  <span className="count">
                    {filtered.length} dari {items.length} aktivitas
                  </span>
                </div>
                <div className="table-wrap">
                  <table className="schedule-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Nama aktivitas</th>
                        <th>Deskripsi</th>
                        <th className="num">Durasi</th>
                        <th>Mulai</th>
                        <th>Selesai</th>
                        <th>Penanggung jawab</th>
                        <th>Prioritas</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((a) => (
                        <tr key={a.id}>
                          <td className="id-cell">{a.id}</td>
                          <td className="activity-cell">{a.name}</td>
                          <td className="description">{a.description || '—'}</td>
                          <td className="num">{a.duration} hari</td>
                          <td>{fmt(date(a.start))}</td>
                          <td>{fmt(plus(a.start, a.duration - 1))}</td>
                          <td className="resource-cell">{a.resource}</td>
                          <td>
                            <span className={`priority priority-${(a.priority || 'Sedang').toLowerCase()}`}>
                              {a.priority || 'Sedang'}
                            </span>
                          </td>
                          <td>
                            <button
                              className="delete"
                              title="Hapus aktivitas"
                              onClick={() => setConfirm({ type: 'delete', id: a.id })}
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!filtered.length && (
                    <div className="no-results">Tidak ada aktivitas yang cocok dengan pencarian</div>
                  )}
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
              </>
            ) : (
              <Empty
                title="Belum ada aktivitas"
                desc="Tambahkan aktivitas untuk melihat jadwal dan jalur kritis"
                action={
                  <>
                    <button
                      className="primary"
                      onClick={
                        activeProject
                          ? openAdd
                          : () => {
                              setProjectForm({ name: '', client: '' });
                              setProjectModal(true);
                            }
                      }
                    >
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
            )}
          </section>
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
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setModal(false)}>
          <form className="modal" onSubmit={save}>
            <div className="modal-top">
              <button type="button" className="icon-button" aria-label="Tutup" onClick={() => setModal(false)}>
                <X size={16} />
              </button>
            </div>
            <h3>{editing ? 'Edit aktivitas' : 'Tambah aktivitas'}</h3>
            <p className="modal-desc">Atur informasi dan tingkat kepentingan aktivitas</p>
            <label>
              Nama aktivitas <em>*</em>
              <input
                autoFocus
                required
                maxLength={LIMIT.name}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Contoh: Review stakeholder"
              />
              <small className="field-help">
                {form.name.length}/{LIMIT.name} karakter
              </small>
            </label>
            <label>
              Penanggung jawab <em>*</em>
              <input
                required
                maxLength={LIMIT.resource}
                value={form.resource}
                onChange={(e) => setForm({ ...form, resource: e.target.value })}
                placeholder="Nama penanggung jawab"
              />
              <small className="field-help">
                {form.resource.length}/{LIMIT.resource} karakter
              </small>
            </label>
            <label>
              Prioritas{' '}
              <select
                value={form.priority || 'Sedang'}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="Tinggi">Tinggi</option>
                <option value="Sedang">Sedang</option>
                <option value="Rendah">Rendah</option>
              </select>
              <small className="field-help">Tentukan tingkat kepentingan aktivitas</small>
            </label>
            <div className="form-row">
              <label>
                Tanggal mulai <em>*</em>
                <input
                  type="date"
                  required
                  value={form.start}
                  onChange={(e) => setForm({ ...form, start: e.target.value })}
                />
              </label>
              <label>
                Durasi (hari) <em>*</em>
                <input
                  type="number"
                  min="1"
                  required
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: e.target.value })}
                />
              </label>
            </div>
            <label>
              Deskripsi
              <textarea
                rows="3"
                maxLength={LIMIT.description}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Tujuan aktivitas"
              />
              <small className="field-help">
                {form.description.length}/{LIMIT.description} karakter
              </small>
            </label>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setModal(false)}>
                Batal
              </button>
              <button className="primary" type="submit">
                Simpan aktivitas
              </button>
            </div>
          </form>
        </div>
      )}
      {projectModal && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setProjectModal(false)}>
          <form className="modal project-modal" onSubmit={createProject}>
            <div className="modal-top">
              <button type="button" className="icon-button" aria-label="Tutup" onClick={() => setProjectModal(false)}>
                <X size={16} />
              </button>
            </div>
            <h3>Buat project baru</h3>
            <p className="modal-desc">Tambahkan project untuk mulai mengatur aktivitas dan jadwalnya</p>
            <label>
              Nama project <em>*</em>
              <input
                autoFocus
                required
                value={projectForm.name}
                onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
                placeholder="Contoh: Pengembangan Aplikasi"
              />
            </label>
            <label>
              Nama klien / organisasi
              <input
                value={projectForm.client}
                onChange={(e) => setProjectForm({ ...projectForm, client: e.target.value })}
                placeholder="Contoh: Acme Studio"
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setProjectModal(false)}>
                Batal
              </button>
              <button className="primary" type="submit">
                <Plus size={16} /> Buat project
              </button>
            </div>
          </form>
        </div>
      )}
      {confirm && (
        <div className="overlay">
          <div className="confirm-modal">
            <div className={`warning-icon ${confirm.type === 'reset' ? 'neutral' : ''}`}>{confirm.type === 'reset' ? <RotateCcw /> : <AlertTriangle />}</div>
            <h3>
              {confirm.type === 'reset'
                ? 'Kembali ke rencana awal?'
                : confirm.type === 'blocked'
                  ? 'Aktivitas masih digunakan'
                  : confirm.type === 'delete-project'
                    ? 'Hapus project ini?'
                    : 'Hapus aktivitas ini?'}
            </h3>
            <p>
              {confirm.type === 'reset'
                ? 'Seluruh aktivitas pada project ini akan diganti dengan 11 aktivitas contoh.'
                : confirm.type === 'blocked'
                  ? `${confirm.id} masih menjadi aktivitas sebelumnya untuk ${confirm.children.map((x) => x.id).join(', ')}. Hapus aktivitas turunan terlebih dahulu agar urutan aktivitas tetap valid.`
                  : confirm.type === 'delete-project'
                    ? `Project “${projects.find((p) => p.id === confirm.id)?.name}” beserta seluruh aktivitas dan jadwal di dalamnya akan dihapus. Tindakan ini tidak dapat dibatalkan.`
                    : `${confirm.id} · ${items.find((a) => a.id === confirm.id)?.name} akan dihapus. Jadwal akan menyesuaikan.`}
            </p>
            {confirm.type === 'reset' && <small>Data contoh: 02–24 Nov 2026 · 23 hari.</small>}
            <div className="confirm-actions">
              <button className="secondary" onClick={() => setConfirm(null)}>
                Batal
              </button>
              {confirm.type === 'blocked' ? (
                <button className="primary" onClick={() => setConfirm(null)}>
                  Mengerti
                </button>
              ) : (
                <button
                  className={confirm.type === 'reset' ? 'primary' : 'danger'}
                  onClick={() =>
                    confirm.type === 'reset'
                      ? useSample()
                      : confirm.type === 'delete-project'
                        ? deleteProject(confirm.id)
                        : remove(confirm.id)
                  }
                >
                  {confirm.type === 'reset' ? 'Reset sekarang' : 'Ya, hapus'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
function Stat({ label, value, note, accent }) {
  return (
    <div className={`stat ${accent ? 'stat-accent' : ''}`}>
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
