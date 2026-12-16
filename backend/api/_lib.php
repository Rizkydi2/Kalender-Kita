<?php
declare(strict_types=1);

function cleanActivity(array $in): array
{
    $name = trim((string)($in['name'] ?? ''));
    $resource = trim((string)($in['resource'] ?? ''));
    $description = (string)($in['description'] ?? '');
    $start = (string)($in['start'] ?? '');
    $duration = (int)($in['duration'] ?? 0);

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

    $deps = [];
    foreach ((array)($in['deps'] ?? []) as $dep) {
        if (is_string($dep) && $dep !== '') {
            $deps[] = $dep;
        }
    }

    return [
        'name' => mb_substr($name, 0, 50),
        'description' => mb_substr($description, 0, 100),
        'duration' => $duration,
        'start' => $start,
        'resource' => mb_substr($resource, 0, 20),
        'milestone' => ($in['milestone'] ?? false) === true ? 1 : 0,
        'completed' => ($in['completed'] ?? false) === true ? 1 : 0,
        'deps' => array_values(array_unique($deps)),
    ];
}

function findActivity(PDO $pdo, string $pid, string $id): ?array
{
    $s = $pdo->prepare(
        'SELECT id, name, description, duration, start_date, resource, milestone, completed'
    );
    $s->execute([$pid, $id]);
    $a = $s->fetch();
    if (!$a) {
        return null;
    }
    $d = $pdo->prepare(
        'SELECT depends_on_id FROM activity_deps WHERE project_id = ? AND activity_id = ? ORDER BY depends_on_id'
    );
    $d->execute([$pid, $id]);

    return [
        'id' => $a['id'],
        'name' => $a['name'],
        'description' => $a['description'],
        'deps' => $d->fetchAll(PDO::FETCH_COLUMN),
        'duration' => (int)$a['duration'],
        'start' => $a['start_date'],
        'resource' => $a['resource'],
        'milestone' => (bool)$a['milestone'],
        'completed' => (bool)$a['completed'],
    ];
}

// Semua dependensi harus merujuk aktivitas yang ada di project yang sama.
function checkDeps(PDO $pdo, string $pid, array $deps): void
{
    if (!$deps) {
        return;
    }
    $marks = implode(',', array_fill(0, count($deps), '?'));
    $s = $pdo->prepare("SELECT COUNT(*) FROM activities WHERE project_id = ? AND id IN ($marks)");
    $s->execute([$pid, ...$deps]);
    if ((int)$s->fetchColumn() !== count($deps)) {
        fail('Dependensi merujuk aktivitas yang tidak ada', 422);
    }
}

// Semua aktivitas turunan (langsung maupun tidak langsung) dari $id.
function descendantsOf(PDO $pdo, string $pid, string $id): array
{
    $s = $pdo->prepare('SELECT activity_id, depends_on_id FROM activity_deps WHERE project_id = ?');
    $s->execute([$pid]);
    $children = [];
    foreach ($s->fetchAll() as $r) {
        $children[$r['depends_on_id']][] = $r['activity_id'];
    }
    $seen = [];
    $stack = [$id];
    while ($stack) {
        $cur = (string)array_pop($stack);
        foreach ($children[$cur] ?? [] as $child) {
            if (!isset($seen[$child])) {
                $seen[$child] = true;
                $stack[] = $child;
            }
        }
    }
    return array_map('strval', array_keys($seen));
}

// Mengganti SEMUA aktivitas sebuah project (dipakai impor, data contoh, dan urungkan).
// Panggil di dalam transaksi.
function replaceActivities(PDO $pdo, string $pid, array $items): void
{
    $ids = [];
    foreach ($items as $it) {
        $id = is_array($it) ? (string)($it['id'] ?? '') : '';
        if (!preg_match('/^[A-Za-z0-9_-]{1,10}$/', $id)) {
            fail('ID aktivitas tidak valid: ' . $id, 422);
        }
        if (isset($ids[$id])) {
            fail('ID aktivitas harus unik: ' . $id, 422);
        }
        $ids[$id] = true;
    }

    $pdo->prepare('DELETE FROM activities WHERE project_id = ?')->execute([$pid]);

    $ins = $pdo->prepare(
        'INSERT INTO activities (project_id, id, name, description, duration, start_date, resource, milestone, completed)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $rows = [];
    foreach ($items as $it) {
        $c = cleanActivity($it);
        $id = (string)$it['id'];
        $ins->execute([$pid, $id, $c['name'], $c['description'], $c['duration'], $c['start'], $c['resource'], $c['milestone'], $c['completed']]);
        $rows[] = [$id, $c['deps']];
    }

    $insDep = $pdo->prepare('INSERT INTO activity_deps (project_id, activity_id, depends_on_id) VALUES (?, ?, ?)');
    foreach ($rows as [$id, $deps]) {
        foreach ($deps as $dep) {
            // dependensi yang tidak ada dibuang diam-diam, sama seperti di frontend
            if ($dep !== $id && isset($ids[$dep])) {
                $insDep->execute([$pid, $id, $dep]);
            }
        }
    }
}
