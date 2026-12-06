<?php
declare(strict_types=1);

require __DIR__ . '/_bootstrap.php';

$pdo = db();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $projects = $pdo->query('SELECT id, name, client FROM projects ORDER BY created_at, LENGTH(id), id')->fetchAll();
    $acts = $pdo->query(
        'SELECT project_id, id, name, description, duration, start_date, resource, priority
         FROM activities ORDER BY project_id, LENGTH(id), id'
    )->fetchAll();
    $deps = $pdo->query('SELECT project_id, activity_id, depends_on_id FROM activity_deps')->fetchAll();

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
            'priority' => $a['priority'],
        ];
    }

    foreach ($projects as &$p) {
        $p['items'] = $itemsByProject[$p['id']] ?? [];
    }
    unset($p);

    respond($projects);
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