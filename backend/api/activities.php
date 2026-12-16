<?php
declare(strict_types=1);

require __DIR__ . '/_bootstrap.php';
require __DIR__ . '/_lib.php';

$pdo = db();
$method = $_SERVER['REQUEST_METHOD'];
$projectId = (string)($_GET['project_id'] ?? '');
if ($projectId === '') {
    fail('Parameter project_id wajib diisi', 422);
}

$exists = $pdo->prepare('SELECT 1 FROM projects WHERE id = ?');
$exists->execute([$projectId]);
if (!$exists->fetchColumn()) {
    fail('Project tidak ditemukan', 404);
}

// POST ?project_id=..&action=import : ganti semua aktivitas project (data contoh / urungkan)
if ($method === 'POST' && ($_GET['action'] ?? '') === 'import') {
    $items = body()['items'] ?? null;
    if (!is_array($items)) {
        fail('Field items wajib berupa array', 422);
    }
    $pdo->beginTransaction();
    replaceActivities($pdo, $projectId, $items);
    $pdo->commit();
    respond(['imported' => count($items)]);
}

// POST ?project_id=.. : tambah satu aktivitas (ID dibuat server)
if ($method === 'POST') {
    $c = cleanActivity(body());
    checkDeps($pdo, $projectId, $c['deps']);

    $pdo->beginTransaction();
    $q = $pdo->prepare(
        'SELECT COALESCE(MAX(CAST(SUBSTRING(id, 2) AS UNSIGNED)), 0) + 1 FROM activities WHERE project_id = ?'
    );
    $q->execute([$projectId]);
    $id = 'A' . str_pad((string)$q->fetchColumn(), 2, '0', STR_PAD_LEFT);

    $pdo->prepare(
        'INSERT INTO activities (project_id, id, name, description, duration, start_date, resource, milestone, completed)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([$projectId, $id, $c['name'], $c['description'], $c['duration'], $c['start'], $c['resource'], $c['milestone'], $c['completed']]);

    $insDep = $pdo->prepare('INSERT INTO activity_deps (project_id, activity_id, depends_on_id) VALUES (?, ?, ?)');
    foreach ($c['deps'] as $dep) {
        $insDep->execute([$projectId, $id, $dep]);
    }
    $pdo->commit();

    respond(findActivity($pdo, $projectId, $id), 201);
}

// PUT ?project_id=..&id=A01 : ubah aktivitas beserta dependensinya
if ($method === 'PUT') {
    $id = (string)($_GET['id'] ?? '');
    if (findActivity($pdo, $projectId, $id) === null) {
        fail('Aktivitas tidak ditemukan', 404);
    }
    $c = cleanActivity(body());
    checkDeps($pdo, $projectId, $c['deps']);
    if (in_array($id, $c['deps'], true) || array_intersect($c['deps'], descendantsOf($pdo, $projectId, $id))) {
        fail('Dependensi membentuk siklus', 422);
    }

    $pdo->beginTransaction();
    $pdo->prepare(
        'UPDATE activities
         SET name = ?, description = ?, duration = ?, start_date = ?, resource = ?, milestone = ?, completed = ?
         WHERE project_id = ? AND id = ?'
    )->execute([$c['name'], $c['description'], $c['duration'], $c['start'], $c['resource'], $c['milestone'], $c['completed'], $projectId, $id]);

    $pdo->prepare('DELETE FROM activity_deps WHERE project_id = ? AND activity_id = ?')->execute([$projectId, $id]);
    $insDep = $pdo->prepare('INSERT INTO activity_deps (project_id, activity_id, depends_on_id) VALUES (?, ?, ?)');
    foreach ($c['deps'] as $dep) {
        $insDep->execute([$projectId, $id, $dep]);
    }
    $pdo->commit();

    respond(findActivity($pdo, $projectId, $id));
}

// DELETE ?project_id=..&id=A01 : hapus, ditolak jika masih jadi dependensi aktivitas lain
if ($method === 'DELETE') {
    $id = (string)($_GET['id'] ?? '');
    if (findActivity($pdo, $projectId, $id) === null) {
        fail('Aktivitas tidak ditemukan', 404);
    }

    $c = $pdo->prepare('SELECT activity_id FROM activity_deps WHERE project_id = ? AND depends_on_id = ?');
    $c->execute([$projectId, $id]);
    $children = $c->fetchAll(PDO::FETCH_COLUMN);
    if ($children) {
        respond(['error' => 'Aktivitas masih menjadi dependensi aktivitas lain', 'children' => $children], 409);
    }

    $pdo->prepare('DELETE FROM activities WHERE project_id = ? AND id = ?')->execute([$projectId, $id]);
    respond(['deleted' => $id]);
}

fail('Method tidak didukung', 405);