const BASE = '/api';

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${BASE}/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Permintaan gagal (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

const q = encodeURIComponent;

export const api = {
  listProjects: () => request('projects.php'),
  createProject: (project) => request('projects.php', { method: 'POST', body: project }),
  deleteProject: (id) => request(`projects.php?id=${q(id)}`, { method: 'DELETE' }),

  createActivity: (pid, activity) =>
    request(`activities.php?project_id=${q(pid)}`, { method: 'POST', body: activity }),
  updateActivity: (pid, id, activity) =>
    request(`activities.php?project_id=${q(pid)}&id=${q(id)}`, { method: 'PUT', body: activity }),
  deleteActivity: (pid, id) =>
    request(`activities.php?project_id=${q(pid)}&id=${q(id)}`, { method: 'DELETE' }),
  importActivities: (pid, items) =>
    request(`activities.php?project_id=${q(pid)}&action=import`, { method: 'POST', body: { items } }),
};