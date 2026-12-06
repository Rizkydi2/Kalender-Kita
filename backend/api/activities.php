<?php
declare(strict_types=1);

require __DIR__ . '/_bootstrap.php';

const PRIORITIES = ['Rendah', 'Sedang', 'Tinggi'];

function validate(array $in): array
{
    $name = trim((string)($in['name'] ?? ''));
    $resource = trim((string)($in['resource'] ?? ''));
    $description = (string)($in['description'] ?? '');
    $start = (string)($in['start'] ?? '');
    $duration = (int)($in['duration'] ?? 0);
    $priority = (string)($in['priority'] ?? 'Sedang');

    if ($name === '' || $resource === '') {
        fail('Nama dan penanggung jawab wajib diisi', 422);
    }
    $d = DateTime::createFromFormat('Y-m-d', $start);
    if ($d === false || $d->format('Y-m-d') !== $start) {
        fail('Tanggal mulai harus berformat YYYY-MM-DD', 422);
    }
    if ($duration < 1 || $duration > 3650) {
        fail('Durasi harus antara 1 dan 3650 hari', 422);
    }
    if (!in_array($priority, PRIORITIES, true)) {
        fail('Prioritas tidak valid', 422);
    }

    return [
        mb_substr($name, 0, 50),
        mb_substr($description, 0, 100),
        $duration,
        $start,
        mb_substr($resource, 0, 20),
        $priority,
    ];
}

function findActivity(PDO $pdo, string $pid, string $id): ?array
{
    $s = $pdo->prepare(
        'SELECT id, name, description, duration, start_date, resource, priority
         FROM activities WHERE project_id = ? AND id = ?'
    );
    $s->execute([$pid, $id]);
    $a = $s->fetch();
    if (!$a) {
        return null;
    }
    $d = $pdo->prepare('SELECT depends_on_id FROM activity_deps WHERE project_id = ? AND activity_id = ? ORDER BY depends_on_id');
    $d->execute([$pid, $id]);

    return [
        'id' => $a['id'],
        'name' => $a['name'],
        'description' => $a['description'],
        'deps' => $d->fetchAll(PDO::FETCH_COLUMN),
        'duration' => (int)$a['duration'],
        'start' => $a['start_date'],
        'resource' => $a['resource'],
        'priority' => $a['priority'],
    ];
}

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

// POST ?project_id=..&action=import : ganti semua aktivitas (untuk "Gunakan data contoh")
if ($method === 'POST' && ($_GET['action'] ?? '') === 'import') {
    $items = body()['items'] ?? null;
    if (!is_array($items)) {
        fail('Field items wajib berupa array', 422);
    }
    $ids = array_map(fn($x) => (string)($x['id'] ?? ''), $items);
    foreach ($ids as $id) {
        if (!preg_match('/^[A-Za-z0-9_-]{1,10}$/', $id)) {
            fail('ID aktivitas tidak valid: ' . $id, 422);
        }
    }
    if (count($ids) !== count(array_unique($ids))) {
        fail('ID aktivitas harus unik', 422);
    }

    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM activities WHERE project_id = ?')->execute([$projectId]);

    $ins = $pdo->prepare(
        'INSERT INTO activities (project_id, id, name, description, duration, start_date, resource, priority)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    foreach ($items as $it) {
        [$name, $desc, $dur, $start, $res, $prio] = validate($it);
        $ins->execute([$projectId, (string)$it['id'], $name, $desc, $dur, $start, $res, $prio]);
    }

    $insDep = $pdo->prepare('INSERT INTO activity_deps (project_id, activity_id, depends_on_id) VALUES (?, ?, ?)');
    foreach ($items as $it) {
        foreach (array_unique((array)($it['deps'] ?? [])) as $dep) {
            if (!in_array($dep, $ids, true) || $dep === $it['id']) {
                fail('Dependensi tidak valid: ' . $dep, 422);
            }
            $insDep->execute([$projectId, (string)$it['id'], (string)$dep]);
        }
    }
    $pdo->commit();
    respond(['imported' => count($items)]);
}

// POST ?project_id=.. : tambah satu aktivitas (ID dibuat server)
if ($method === 'POST') {
    [$name, $desc, $dur, $start, $res, $prio] = validate(body());

    $q = $pdo->prepare('SELECT COALESCE(MAX(CAST(SUBSTRING(id, 2) AS UNSIGNED)), 0) + 1 FROM activities WHERE project_id = ?');
    $q->execute([$projectId]);
    $id = 'A' . str_pad((string)$q->fetchColumn(), 2, '0', STR_PAD_LEFT);

    $pdo->prepare(
        'INSERT INTO activities (project_id, id, name, description, duration, start_date, resource, priority)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([$projectId, $id, $name, $desc, $dur, $start, $res, $prio]);

    respond(findActivity($pdo, $projectId, $id), 201);
}

// PUT ?project_id=..&id=A01 : ubah aktivitas (dependensi tidak diubah)
if ($method === 'PUT') {
    $id = (string)($_GET['id'] ?? '');
    if (findActivity($pdo, $projectId, $id) === null) {
        fail('Aktivitas tidak ditemukan', 404);
    }
    [$name, $desc, $dur, $start, $res, $prio] = validate(body());

    $pdo->prepare(
        'UPDATE activities
         SET name = ?, description = ?, duration = ?, start_date = ?, resource = ?, priority = ?
         WHERE project_id = ? AND id = ?'
    )->execute([$name, $desc, $dur, $start, $res, $prio, $projectId, $id]);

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