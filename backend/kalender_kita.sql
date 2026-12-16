CREATE DATABASE IF NOT EXISTS kalender_kita
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE kalender_kita;

CREATE TABLE IF NOT EXISTS projects (
  id VARCHAR(32) NOT NULL,
  name VARCHAR(100) NOT NULL,
  client VARCHAR(100) NOT NULL DEFAULT 'Personal project',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS activities (
  project_id VARCHAR(32) NOT NULL,
  id VARCHAR(10) NOT NULL,
  name VARCHAR(50) NOT NULL,
  description VARCHAR(100) NOT NULL DEFAULT '',
  duration SMALLINT UNSIGNED NOT NULL,
  start_date DATE NOT NULL,
  resource VARCHAR(20) NOT NULL,
  milestone TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (project_id, id),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS activity_deps (
  project_id VARCHAR(32) NOT NULL,
  activity_id VARCHAR(10) NOT NULL,
  depends_on_id VARCHAR(10) NOT NULL,
  PRIMARY KEY (project_id, activity_id, depends_on_id),
  FOREIGN KEY (project_id, activity_id) REFERENCES activities(project_id, id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, depends_on_id) REFERENCES activities(project_id, id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT IGNORE INTO projects (id, name, client) VALUES ('p1', 'Website Redesign', 'Acme Studio');

completed TINYINT(1) NOT NULL DEFAULT 0,