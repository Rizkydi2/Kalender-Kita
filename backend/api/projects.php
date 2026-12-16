<?php
declare(strict_types=1);

require __DIR__ . '/_bootstrap.php';
require __DIR__ . '/_lib.php';

$pdo = db();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $projects = $pdo->query('SELECT id, name, client FROM projects ORDER BY created_at, LENGTH(id), id')->fetchAll();
        $acts = $pdo->query(
        'SELECT project_id, id, name, description, duration, start_date, resource, milestone, completed
         FROM activities ORDER BY project_id, LENGTH(id), id'
    )->fetchAll();
    $deps = $pdo->query('SELECT project_id, activity_id, depends_on_id FROM activity_deps ORDER BY depends_on_id')->fetchAll();

    $depMap = [];
    foreach ($deps as $d) {
        $depMap[$d['project_id']][$d['activity_id']][] = $d['depends_on_id'];
    }

    $itemsByProject = [];
    foreach ($acts as $a) {
        $itemsByProject[$a['project_id']][] = [
            'id' => $a['id'],
            'name' => $a['name'],
            'description' => $a['description'],
            'deps' => $depMap[$a['project_id']][$a['id']] ?? [],
            'duration' => (int)$a['duration'],
            'start' => $a['start_date'],
            'resource' => $a['resource'],
            'milestone' => (bool)$a['milestone'],
            'completed' => (bool)$a['completed'],
        ];
    }

    foreach ($projects as &$p) {
        $p['items'] = $itemsByProject[$p['id']] ?? [];
    }
    unset($p);

    respond($projects);
}

// POST ?action=import : ganti SEMUA project dari file backup JSON (atau urungkan impor)
if ($method === 'POST' && ($_GET['action'] ?? '') === 'import') {
    $list = body()['projects'] ?? null;
    if (!is_array($list)) {
        fail('Field projects wajib berupa array', 422);
    }
    $seen = [];
    foreach ($list as $p) {
        $id = is_array($p) ? (string)($p['id'] ?? '') : '';
        if (!preg_match('/^[A-Za-z0-9_-]{1,32}$/', $id)) {
            fail('ID project tidak valid: ' . $id, 422);
        }
        if (isset($seen[$id])) {
            fail('ID project harus unik: ' . $id, 422);
        }
        if (trim((string)($p['name'] ?? '')) === '') {
            fail('Nama project wajib diisi', 422);
        }
        $seen[$id] = true;
    }

    $pdo->beginTransaction();
    $pdo->exec('DELETE FROM projects');
    $ins = $pdo->prepare('INSERT INTO projects (id, name, client) VALUES (?, ?, ?)');
    foreach ($list as $p) {
        $client = trim((string)($p['client'] ?? ''));
        $ins->execute([
            (string)$p['id'],
            mb_substr(trim((string)$p['name']), 0, 100),
            mb_substr($client === '' ? 'Personal project' : $client, 0, 100),
        ]);
        replaceActivities($pdo, (string)$p['id'], is_array($p['items'] ?? null) ? $p['items'] : []);
    }
    $pdo->commit();
    respond(['imported' => count($list)]);
}

if ($method === 'POST') {
    $in = body();
    $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 100);
    $client = mb_substr(trim((string)($in['client'] ?? '')), 0, 100);
    if ($name === '') {
        fail('Nama project wajib diisi', 422);
    }
    if ($client === '') {
        $client = 'Personal project';
    }

    $id = 'p' . (int)(microtime(true) * 1000);
    $pdo->prepare('INSERT INTO projects (id, name, client) VALUES (?, ?, ?)')
        ->execute([$id, $name, $client]);

    respond(['id' => $id, 'name' => $name, 'client' => $client, 'items' => []], 201);
}

if ($method === 'DELETE') {
    $id = (string)($_GET['id'] ?? '');
    if ($id === '') {
        fail('Parameter id wajib diisi', 422);
    }
    $stmt = $pdo->prepare('DELETE FROM projects WHERE id = ?');
    $stmt->execute([$id]);
    if ($stmt->rowCount() === 0) {
        fail('Project tidak ditemukan', 404);
    }
    respond(['deleted' => $id]);
}

fail('Method tidak didukung', 405);