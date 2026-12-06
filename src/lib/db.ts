import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { SEED_CARD_FOCUS, SEED_CARD_RARITY, SEED_COURSES } from "./seed-data";
import { hashPassword } from "./password";

export const STORAGE_DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), "storage");
export const UPLOADS_DIR = path.join(STORAGE_DIR, "uploads");

export function newId() {
  return randomUUID().replace(/-/g, "").slice(0, 16);
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS community (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  avatar TEXT,
  description TEXT
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  avatar TEXT,
  bio TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- token = SHA-256 del valor de la cookie (si alguien copia la base de datos, no puede usar las sesiones)
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  access TEXT NOT NULL DEFAULT 'open',
  min_level INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS modules (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  video_url TEXT,
  content TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, lesson_id)
);
CREATE TABLE IF NOT EXISTS watchlist (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, course_id)
);
CREATE INDEX IF NOT EXISTS idx_modules_course ON modules(course_id);
CREATE INDEX IF NOT EXISTS idx_lessons_module ON lessons(module_id);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(course_id);

-- Álbum de cromos: uno por curso (course_id) o especiales (course_id NULL)
CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  course_id TEXT UNIQUE REFERENCES courses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image TEXT,
  focus INTEGER NOT NULL DEFAULT 75,
  rarity TEXT NOT NULL DEFAULT 'comun',
  active INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Cromos conseguidos. El id sirve también como código de verificación del certificado.
CREATE TABLE IF NOT EXISTS user_cards (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, card_id)
);
CREATE INDEX IF NOT EXISTS idx_user_cards_user ON user_cards(user_id);

-- Comunidad
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  admins_only INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at);
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
-- «Me gusta»: cada uno da 1 punto al autor (author_id) → niveles y clasificación
CREATE TABLE IF NOT EXISTS likes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, kind, target_id)
);
CREATE INDEX IF NOT EXISTS idx_likes_author ON likes(author_id, created_at);
CREATE INDEX IF NOT EXISTS idx_likes_target ON likes(kind, target_id);

-- Calendario
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 60,
  link TEXT,
  cover TEXT,
  recurrence TEXT NOT NULL DEFAULT 'none',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Intentos fallidos de inicio de sesión (límite contra ataques de fuerza bruta)
CREATE TABLE IF NOT EXISTS login_attempts (
  key TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_login_attempts ON login_attempts(key, at);

-- Gamificación: días con actividad (rachas) y logros conseguidos
CREATE TABLE IF NOT EXISTS user_days (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  PRIMARY KEY (user_id, day)
);
CREATE TABLE IF NOT EXISTS user_achievements (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0,
  earned_at TEXT NOT NULL DEFAULT (datetime('now')),
  seen_at TEXT,
  PRIMARY KEY (user_id, code)
);

-- Premios de misiones diarias (cofre) y retos semanales
-- Monedas que no salen de otra tabla: cofre gratis, premios de liga y compras (en negativo).
CREATE TABLE IF NOT EXISTS coin_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  kind TEXT NOT NULL,             -- 'free_chest' | 'league' | 'buy_rescue' …
  ref TEXT NOT NULL,              -- evita duplicados: hora del cofre, semana de la liga…
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, kind, ref)
);
CREATE INDEX IF NOT EXISTS idx_coin_ledger_user ON coin_ledger(user_id, created_at);
CREATE TABLE IF NOT EXISTS rewards (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,             -- 'daily' | 'weekly'
  period TEXT NOT NULL,           -- '2026-12-03' o '2026-W49'
  xp INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, kind, period)
);

-- Tests al final de las lecciones
CREATE TABLE IF NOT EXISTS quiz_questions (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  question TEXT NOT NULL,
  options TEXT NOT NULL,          -- JSON: ["opción A", "opción B", …]
  correct INTEGER NOT NULL,       -- índice de la opción correcta
  explanation TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_quiz_lesson ON quiz_questions(lesson_id, position);
CREATE TABLE IF NOT EXISTS quiz_results (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  best_score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  xp INTEGER NOT NULL DEFAULT 0,  -- XP ya dado (como mucho 6: 3 por aprobar + 3 por sacar pleno)
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, lesson_id)
);

-- Notificaciones (me gusta, comentarios, respuestas)
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  target_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);

-- Registro de actividad sensible (inicios de sesión, contraseñas, acciones de admin).
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at);

-- Índices para que todo siga rápido con muchos miembros (y para borrar en cascada sin recorrer tablas enteras).
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_progress_lesson ON lesson_progress(lesson_id, completed_at);
CREATE INDEX IF NOT EXISTS idx_progress_user_time ON lesson_progress(user_id, completed_at);
CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id);
CREATE INDEX IF NOT EXISTS idx_posts_category ON posts(category_id, created_at);
CREATE INDEX IF NOT EXISTS idx_comments_user ON comments(user_id);
CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments(parent_id);
CREATE INDEX IF NOT EXISTS idx_notifications_actor ON notifications(actor_id);
CREATE INDEX IF NOT EXISTS idx_notifications_post ON notifications(post_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_card ON user_cards(card_id);
CREATE INDEX IF NOT EXISTS idx_watchlist_course ON watchlist(course_id);

-- Juego: la tirada diaria de la escuela (2 dados a las 20:00, hora de España). Se tira la primera vez que alguien la mira.
CREATE TABLE IF NOT EXISTS game_rolls (
  day TEXT PRIMARY KEY,
  d1 INTEGER NOT NULL,
  d2 INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Juego: cartas de pique usadas (foco mediático, inspección, trato). seen_at = la víctima ya lo ha visto.
CREATE TABLE IF NOT EXISTS pique_log (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL DEFAULT 0,
  detail TEXT NOT NULL DEFAULT '',
  revenge_of TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  seen_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_pique_actor ON pique_log(actor_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pique_target ON pique_log(target_id, created_at);
-- Cada pique solo se puede devolver una vez (aunque lleguen dos peticiones a la vez)
CREATE UNIQUE INDEX IF NOT EXISTS idx_pique_revenge_once ON pique_log(revenge_of) WHERE revenge_of IS NOT NULL;
`;

/** Añade una columna si todavía no existe (migraciones sencillas). */
function addColumn(db: DatabaseSync, table: string, column: string, def: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`);
}

function migrate(db: DatabaseSync) {
  // Personajes de curso: comprarlos ya no es acabar el curso. earned_at = cuándo lo acabó (es su certificado).
  if (!(db.prepare("PRAGMA table_info(user_cards)").all() as { name: string }[]).some((c) => c.name === "earned_at")) {
    db.exec("ALTER TABLE user_cards ADD COLUMN earned_at TEXT");
    db.exec("UPDATE user_cards SET earned_at = unlocked_at WHERE card_id IN (SELECT id FROM cards WHERE course_id IS NOT NULL)");
  }
  addColumn(db, "users", "location", "TEXT");
  addColumn(db, "users", "lat", "REAL");
  addColumn(db, "users", "lng", "REAL");
  addColumn(db, "users", "last_seen_at", "TEXT");
  addColumn(db, "community", "about_html", "TEXT NOT NULL DEFAULT ''");
  addColumn(db, "community", "about_media", "TEXT");
  addColumn(db, "community", "price_text", "TEXT NOT NULL DEFAULT ''");
  addColumn(db, "community", "level_names", "TEXT");
  addColumn(db, "users", "last_level", "INTEGER NOT NULL DEFAULT 1");
  addColumn(db, "users", "last_rank", "INTEGER NOT NULL DEFAULT 0"); // rango único (levels.ts): el último celebrado
  addColumn(db, "courses", "formal_title", "TEXT");
  addColumn(db, "courses", "shelf", "TEXT");
  // Desbloqueo por tiempo (días desde que entró) y lecciones en orden
  addColumn(db, "courses", "unlock_days", "INTEGER NOT NULL DEFAULT 0");
  addColumn(db, "courses", "sequential", "INTEGER NOT NULL DEFAULT 0");
  addColumn(db, "courses", "difficulty", "INTEGER NOT NULL DEFAULT 0"); // 0 = automática (según lecciones)
  addColumn(db, "courses", "after_course", "TEXT"); // acceso «after»: se abre al terminar este otro curso
  addColumn(db, "courses", "premiere_at", "TEXT"); // acceso «date»: se estrena en esta fecha (ISO)
  addColumn(db, "courses", "badge", "TEXT"); // etiqueta en la portada: nuevo, popular…
  addColumn(db, "courses", "bonus_coins", "INTEGER NOT NULL DEFAULT 0"); // monedas extra al terminarlo
  addColumn(db, "cards", "ability", "TEXT NOT NULL DEFAULT ''");
  // Brillo holográfico: terminó el curso y aprobó todos sus tests (antes se llamaba gold_at).
  const ucCols = (db.prepare("PRAGMA table_info(user_cards)").all() as { name: string }[]).map((c) => c.name);
  if (ucCols.includes("gold_at") && !ucCols.includes("holo_at")) db.exec("ALTER TABLE user_cards RENAME COLUMN gold_at TO holo_at");
  else addColumn(db, "user_cards", "holo_at", "TEXT");
  // Sobres y niveles: copias de cada cromo (para subirlo de nivel) y su nivel (1–5). Cuándo recogió lo que producen.
  addColumn(db, "user_cards", "copies", "INTEGER NOT NULL DEFAULT 0");
  addColumn(db, "user_cards", "level", "INTEGER NOT NULL DEFAULT 1");
  addColumn(db, "users", "mint_at", "TEXT");
  // Juego: avisos (desbloqueos, bienvenida), pase de temporada, ciudad, pandillas y marcos de foto.
  addColumn(db, "users", "frame", "TEXT");
  // Primera semana: qué quiere conseguir (su ruta de 5 lecciones) o «none» si no quiere ruta.
  addColumn(db, "users", "goal", "TEXT");
  // Tienda: la celebración que sale al completar una lección.
  addColumn(db, "users", "celebration", "TEXT");
  addColumn(db, "cards", "season", "INTEGER");
  db.exec(`
    CREATE TABLE IF NOT EXISTS game_notices (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      emoji TEXT NOT NULL DEFAULT '🔓',
      title TEXT NOT NULL,
      text TEXT NOT NULL DEFAULT '',
      href TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      seen_at TEXT,
      PRIMARY KEY (user_id, code)
    );
    CREATE TABLE IF NOT EXISTS season_claims (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      season INTEGER NOT NULL,
      tier INTEGER NOT NULL,
      claimed_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, season, tier)
    );
    CREATE TABLE IF NOT EXISTS city (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      season INTEGER NOT NULL,
      building TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (user_id, season, building)
    );
    CREATE TABLE IF NOT EXISTS gangs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      emoji TEXT NOT NULL,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS gang_members (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      gang_id TEXT NOT NULL REFERENCES gangs(id) ON DELETE CASCADE,
      joined_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_gang_members ON gang_members(gang_id);
    CREATE TABLE IF NOT EXISTS gang_claims (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      week TEXT NOT NULL,
      PRIMARY KEY (user_id, week)
    );`);
  // Tu carta de alumno (media que sube), mercado, retos de plantilla y alumno de la semana.
  addColumn(db, "users", "card_design", "TEXT");
  addColumn(db, "users", "name_color", "TEXT");
  addColumn(db, "users", "badge", "TEXT");
  addColumn(db, "users", "card_seen", "INTEGER NOT NULL DEFAULT 0"); // última media que vio (para la salida al subir)
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_items (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL,
      bought_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, item_id)
    );
    CREATE TABLE IF NOT EXISTS sbc_claims (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sbc_id TEXT NOT NULL,
      period TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, sbc_id, period)
    );
    CREATE TABLE IF NOT EXISTS student_of_week (
      week TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      coins INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );`);

  // El mundo (las pandillas conquistan países con su tesoro) y las divisiones semanales.
  db.exec(`
    CREATE TABLE IF NOT EXISTS gang_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gang_id TEXT NOT NULL REFERENCES gangs(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      amount INTEGER NOT NULL,
      kind TEXT NOT NULL,             -- 'aporte' | 'conquista' | 'tributo' | 'reembolso'
      ref TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (gang_id, kind, ref)
    );
    CREATE INDEX IF NOT EXISTS idx_gang_ledger ON gang_ledger(gang_id, created_at);
    CREATE TABLE IF NOT EXISTS world_owners (
      country TEXT PRIMARY KEY,
      gang_id TEXT NOT NULL REFERENCES gangs(id) ON DELETE CASCADE,
      paid INTEGER NOT NULL,
      capital INTEGER NOT NULL DEFAULT 0,
      since TEXT NOT NULL DEFAULT (datetime('now')),
      tribute_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_world_owners_gang ON world_owners(gang_id);
    CREATE TABLE IF NOT EXISTS world_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      country TEXT NOT NULL,
      gang_id TEXT REFERENCES gangs(id) ON DELETE SET NULL,
      from_gang TEXT REFERENCES gangs(id) ON DELETE SET NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      price INTEGER NOT NULL,
      at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_world_log_at ON world_log(at);
    CREATE TABLE IF NOT EXISTS user_division (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      division INTEGER NOT NULL DEFAULT 10,
      best INTEGER NOT NULL DEFAULT 10
    );
    CREATE TABLE IF NOT EXISTS division_weeks (
      week TEXT PRIMARY KEY,
      at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS division_log (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      week TEXT NOT NULL,
      from_div INTEGER NOT NULL,
      to_div INTEGER NOT NULL,
      PRIMARY KEY (user_id, week)
    );`);

  // Tu Equipo: los 5 cromos de cada alumno y su duelo de cada día.
  db.exec(`
    CREATE TABLE IF NOT EXISTS equipo_lineups (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      slots TEXT NOT NULL,            -- JSON: 5 ids de cromo o null (becario)
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS equipo_matches (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL,              -- día en España: un duelo al día
      comp TEXT NOT NULL,             -- la competición de ese día
      rival_name TEXT NOT NULL,
      rival_crest TEXT,
      rival_user INTEGER NOT NULL DEFAULT 0,
      me INTEGER NOT NULL,            -- fuerza de cada equipo
      them INTEGER NOT NULL,
      gf INTEGER NOT NULL,            -- rondas ganadas
      ga INTEGER NOT NULL,
      rounds TEXT NOT NULL,
      coins INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, day)
    );`);

  // La vuelta al mundo (docs/juego-vuelta-al-mundo.md): equipos, mapa, ataques, retos y banco de preguntas.
  addColumn(db, "user_cards", "version", "TEXT NOT NULL DEFAULT 'normal'"); // normal · oro · leyenda
  db.exec(`
    CREATE TABLE IF NOT EXISTS game_questions (
      id TEXT PRIMARY KEY,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      options TEXT NOT NULL,          -- JSON: 4 opciones
      correct INTEGER NOT NULL,
      explanation TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pendiente', -- pendiente · aprobada · rechazada
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_gq_status ON game_questions(status);
    CREATE TABLE IF NOT EXISTS vm_members (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      team TEXT NOT NULL,
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      five TEXT NOT NULL DEFAULT '[]', -- tus 5: ids de cromo
      pity INTEGER NOT NULL DEFAULT 0  -- sobres seguidos sin Leyenda
    );
    CREATE INDEX IF NOT EXISTS idx_vm_members_team ON vm_members(team);
    CREATE TABLE IF NOT EXISTS vm_countries (
      country TEXT PRIMARY KEY,
      team TEXT NOT NULL,
      defense INTEGER,                -- null en las capitales
      since TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS vm_progress (
      country TEXT NOT NULL,
      team TEXT NOT NULL,
      points INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (country, team)
    );
    CREATE TABLE IF NOT EXISTS vm_attacks (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      team TEXT NOT NULL,
      country TEXT NOT NULL,
      kind TEXT NOT NULL,             -- libre · reto · guiado
      day TEXT NOT NULL,              -- día en España (para el límite diario)
      questions TEXT NOT NULL,        -- JSON: ids de las 5 preguntas
      powers TEXT NOT NULL DEFAULT '{}', -- habilidades del atacante al empezar
      score INTEGER,
      hits INTEGER,
      status TEXT NOT NULL DEFAULT 'jugando', -- jugando · esperando · terminado
      defender_team TEXT,
      defender_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      defender_powers TEXT,
      deadline TEXT,
      def_by TEXT REFERENCES users(id) ON DELETE SET NULL, -- quien respondió (defensor o rescate)
      def_score INTEGER,
      def_hits INTEGER,
      won INTEGER,                    -- 1 si ganó el atacante
      damage INTEGER NOT NULL DEFAULT 0,
      effect TEXT,                    -- lo que pasó en el mapa
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      finished_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_vm_attacks_user ON vm_attacks(user_id, day);
    CREATE INDEX IF NOT EXISTS idx_vm_attacks_status ON vm_attacks(status, deadline);
    CREATE INDEX IF NOT EXISTS idx_vm_attacks_def ON vm_attacks(defender_id, status);
    CREATE TABLE IF NOT EXISTS vm_answers (
      attack_id TEXT NOT NULL REFERENCES vm_attacks(id) ON DELETE CASCADE,
      side TEXT NOT NULL,             -- a (atacante) · d (defensor)
      idx INTEGER NOT NULL,
      user_id TEXT,
      question_id TEXT NOT NULL,
      shown_at INTEGER NOT NULL,      -- ms del servidor
      answered_at INTEGER,
      choice INTEGER,
      correct INTEGER,
      points INTEGER,
      PRIMARY KEY (attack_id, side, idx)
    );
    CREATE INDEX IF NOT EXISTS idx_vm_answers_user ON vm_answers(user_id, shown_at);
    CREATE TABLE IF NOT EXISTS vm_lesson_credit (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL,
      at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, lesson_id)
    );
    CREATE TABLE IF NOT EXISTS vm_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at TEXT NOT NULL DEFAULT (datetime('now')),
      kind TEXT NOT NULL,             -- conquista · robo · defensa
      country TEXT NOT NULL,
      team TEXT NOT NULL,
      from_team TEXT,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS vm_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    -- Tus 5 de quien no está en un equipo (los administradores): así también pueden elegirlos y verlos
    CREATE TABLE IF NOT EXISTS vm_five_solo (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, five TEXT NOT NULL DEFAULT '[]');
    -- Ataques de más de un día: comprados en la tienda o ganados con Contraataque
    CREATE TABLE IF NOT EXISTS vm_extra (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, bought INTEGER NOT NULL DEFAULT 0, won INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day));
    -- Ciudades que compra cada jugador en los países de su equipo, y cuándo recogió por última vez
    CREATE TABLE IF NOT EXISTS vm_cities (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, country TEXT NOT NULL, kind TEXT NOT NULL, bought_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, country, kind));
    CREATE TABLE IF NOT EXISTS vm_city_claim (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL);
    -- El camino del juego: paradas que ya tiene abiertas cada alumno (no se vuelven a cerrar)
    CREATE TABLE IF NOT EXISTS path_open (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, step TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, step));
    -- Primeros pasos reclamados (objectives.ts)
    CREATE TABLE IF NOT EXISTS objective_claims (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, goal TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, goal));
    CREATE TABLE IF NOT EXISTS vm_unlocks (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      at TEXT NOT NULL DEFAULT (datetime('now')),
      seen_at TEXT,
      PRIMARY KEY (user_id, code)
    );
    CREATE TABLE IF NOT EXISTS vm_packs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      source TEXT NOT NULL,           -- victoria · diario · racha · tienda · continente · mes · curso
      ref TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      opened_at TEXT,
      result TEXT,                    -- JSON de lo que salió
      UNIQUE (user_id, source, ref)
    );
    CREATE TABLE IF NOT EXISTS vm_gifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      to_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      card_id TEXT NOT NULL,
      day TEXT NOT NULL,
      at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_vm_gifts_from ON vm_gifts(from_id, day);
    -- Personajes de curso que salieron en un sobre (Oro o Leyenda) antes de hacer el curso: con candado.
    CREATE TABLE IF NOT EXISTS vm_locked (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
      version TEXT NOT NULL,
      at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, card_id)
    );
    CREATE TABLE IF NOT EXISTS vm_intro (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      card_id TEXT NOT NULL,
      seen_at TEXT,
      PRIMARY KEY (user_id, card_id)
    );`);
  // Los 13 primeros personajes especiales (no van ligados a un curso). Cada uno con su habilidad.
  const SPECIALS: [string, string, string][] = [
    ["robin-bolsillos", "Robin Bolsillos", "golpe"],
    ["duplicata", "Duplicata", "doble"],
    ["tere-vancha", "Tere Vancha", "revancha"],
    ["ramiro-todo", "Ramiro Todo", "vista"],
    ["otto-vez", "Otto Vez", "extra"],
    ["paco-raza", "Paco Raza", "muralla"],
    ["leo-mucho", "Leo Mucho", "estudio"],
    ["paco-ciencia", "Paco Ciencia", "tiempo"],
    ["lola-pista", "Lola Pista", "vigia"],
    ["salva-dora", "Salva Dora", "salvavidas"],
    ["pepe-seta", "Pepe Seta", "botin"],
    ["fortu-nata", "Fortu Nata", "suerte"],
    ["juan-todos", "Juan Todos", "equipo"],
  ];
  const addSpecial = db.prepare(
    "INSERT OR IGNORE INTO cards (id, course_id, name, description, image, rarity, ability, active, position) VALUES (?, NULL, ?, 'Personaje especial de La vuelta al mundo', ?, 'plata', ?, 1, ?)",
  );
  SPECIALS.forEach(([slug, name, ab], i) => addSpecial.run(`esp-${slug}`, name, `/seed/personajes/${slug}.jpg`, ab, 900 + i));
  // Racha compartida: dos compañeros del mismo equipo (una por persona)
  db.exec(`CREATE TABLE IF NOT EXISTS vm_duos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- quien invita
    b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- invitado
    status TEXT NOT NULL DEFAULT 'invitado', -- invitado · activa · terminada
    since TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_vm_duos_a ON vm_duos(a, status);
  CREATE INDEX IF NOT EXISTS idx_vm_duos_b ON vm_duos(b, status);`);
  addColumn(db, "vm_members", "protectors", "INTEGER NOT NULL DEFAULT 0"); // protectores de racha guardados (como mucho 2)
  // Ya no hay capitales: las 4 que se sembraban al principio (sin defensa) quedan libres para conquistar.
  db.exec(`DELETE FROM vm_countries WHERE defense IS NULL AND country IN ('IS', 'PA', 'TN', 'LK');`);
  // Escudo: hasta cuándo no se puede retar un país
  addColumn(db, "vm_countries", "shield_until", "TEXT");
  // Descarte: las respuestas malas que se han quitado en esa pregunta (JSON)
  addColumn(db, "vm_answers", "removed", "TEXT");

  // Rarezas: de común/rara/épica/legendaria a normal/plata/oro.
  db.exec("UPDATE cards SET rarity = 'plata' WHERE rarity IN ('rara', 'epica'); UPDATE cards SET rarity = 'oro' WHERE rarity = 'legendaria';");

  // Monedas GANADAS (internamente «xp»: dan el nivel y la clasificación): 1 por «me gusta» recibido, 2 por lección completada, 10 por cromo conseguido, 15 al hacerlo holográfico y lo que den los logros.
  db.exec(`DROP VIEW IF EXISTS xp_events;
    CREATE VIEW xp_events AS
      SELECT author_id AS user_id, 1 AS xp, created_at AS at, 'like' AS source FROM likes
      UNION ALL SELECT user_id, 2, completed_at, 'lesson' FROM lesson_progress
      UNION ALL SELECT user_id, 10, unlocked_at, 'card' FROM user_cards
      UNION ALL SELECT user_id, 15, holo_at, 'holo' FROM user_cards WHERE holo_at IS NOT NULL
      UNION ALL SELECT user_id, xp, earned_at, 'achievement' FROM user_achievements
      UNION ALL SELECT user_id, xp, updated_at, 'quiz' FROM quiz_results WHERE xp > 0
      UNION ALL SELECT user_id, xp, created_at, 'reward' FROM rewards
      UNION ALL SELECT user_id, amount, created_at, kind FROM coin_ledger WHERE amount > 0 AND kind <> 'pique';`);

  // Monedero: lo ganado (xp_events) menos lo gastado (apuntes negativos de coin_ledger), más lo que llega por los piques
  // (las monedas de un pique cambian de monedero, pero no cuentan como ganadas: no suben la clasificación ni el nivel).
  db.exec(`DROP VIEW IF EXISTS coin_events;
    CREATE VIEW coin_events AS
      SELECT user_id, xp AS coins, at, source FROM xp_events
      UNION ALL SELECT user_id, amount, created_at, kind FROM coin_ledger WHERE amount < 0 OR kind = 'pique';`);

  const version = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  if (version < 1) {
    // v1: las sesiones pasan a guardarse como hash; convertimos las que ya existen para no cerrar la sesión a nadie.
    const rows = db.prepare("SELECT token FROM sessions").all() as { token: string }[];
    const upd = db.prepare("UPDATE sessions SET token = ? WHERE token = ?");
    for (const r of rows) upd.run(createHash("sha256").update(r.token).digest("hex"), r.token);
    db.exec("PRAGMA user_version = 1");
  }
  if (version < 2) {
    // v2: el número de la carta pasa de «media» a rango; se vuelve a empezar lo visto para no celebrar de más
    db.exec("UPDATE users SET card_seen = 0; PRAGMA user_version = 2");
  }
}

function seed(db: DatabaseSync) {
  const hasCommunity = db.prepare("SELECT 1 FROM community WHERE id = 1").get();
  if (!hasCommunity) {
    db.prepare("INSERT INTO community (id, name, avatar, description) VALUES (1, ?, ?, ?)").run(
      "IA para Vivir Mejor (by Pau)",
      "/seed/avatar.png",
      "La comunidad para aprender a usar la IA y vivir mejor."
    );
  }

  const adminEmail = (process.env.ADMIN_EMAIL || "admin@local").toLowerCase();
  const hasAdmin = db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get();
  if (!hasAdmin) {
    const password = process.env.ADMIN_PASSWORD || "";
    // En producción no se crea nunca un admin con una contraseña de ejemplo o corta.
    if (process.env.NODE_ENV === "production" && (password.length < 12 || /^(cambiame|admin|password)/i.test(password))) {
      throw new Error("Falta ADMIN_PASSWORD (mínimo 12 caracteres) en el archivo .env para crear el administrador.");
    }
    db.prepare(
      "INSERT INTO users (id, email, name, password_hash, role, avatar) VALUES (?, ?, ?, ?, 'admin', ?)"
    ).run(newId(), adminEmail, process.env.ADMIN_NAME || "Pau", hashPassword(password || "cambiame"), "/seed/avatar.png");
  }

  const courseCount = (db.prepare("SELECT COUNT(*) AS n FROM courses").get() as { n: number }).n;
  if (courseCount === 0) {
    const insCourse = db.prepare(
      "INSERT INTO courses (id, title, description, cover, position) VALUES (?, ?, ?, ?, ?)"
    );
    const insModule = db.prepare("INSERT INTO modules (id, course_id, title, position) VALUES (?, ?, ?, 0)");
    SEED_COURSES.forEach((c, i) => {
      const id = newId();
      insCourse.run(id, c.title, c.description, `/seed/covers/${String(i + 1).padStart(2, "0")}.jpg`, i);
      insModule.run(newId(), id, "Módulo 1");
    });
  }

  // Categorías iniciales de la comunidad
  const catCount = (db.prepare("SELECT COUNT(*) AS n FROM categories").get() as { n: number }).n;
  if (catCount === 0) {
    const ins = db.prepare("INSERT INTO categories (id, name, emoji, position, admins_only) VALUES (?, ?, ?, ?, ?)");
    [
      ["General", "💬", 0],
      ["Preséntate", "👋", 0],
      ["Dudas", "🙋", 0],
      ["Logros", "🏆", 0],
      ["Anuncios", "📣", 1],
    ].forEach(([name, emoji, adminsOnly], i) => ins.run(newId(), name, emoji, i, adminsOnly));
  }

  // Un cromo por cada curso que todavía no lo tenga (menos «Más cursos próximamente»)
  const missing = db
    .prepare(
      `SELECT c.id, c.title, c.position FROM courses c
       WHERE NOT EXISTS (SELECT 1 FROM cards k WHERE k.course_id = c.id)`
    )
    .all() as { id: string; title: string; position: number }[];
  const insCard = db.prepare(
    "INSERT INTO cards (id, course_id, name, focus, rarity, active, position) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  for (const c of missing) {
    const comingSoon = /próximamente/i.test(c.title);
    insCard.run(
      newId(), c.id, c.title.replace(/^[^\p{L}\d]+/u, "").trim() || c.title,
      SEED_CARD_FOCUS[c.position] ?? 75, SEED_CARD_RARITY[c.position] ?? "comun", comingSoon ? 0 : 1, c.position
    );
  }
}

function open(): DatabaseSync {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const db = new DatabaseSync(path.join(STORAGE_DIR, "app.db"), { timeout: 10000 });
  // WAL: lecturas y escrituras a la vez; synchronous NORMAL es seguro con WAL y mucho más rápido.
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA temp_store = MEMORY; PRAGMA cache_size = -32000;");
  // Todo de una vez y reservando la escritura: si dos procesos arrancan a la vez (el build usa varios), el segundo espera
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(SCHEMA);
    migrate(db);
    seed(db);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  return db;
}

// Se abre la primera vez que se usa (no al importar), para no bloquear la base de datos durante el build.
const g = globalThis as unknown as { __db?: DatabaseSync };
type Params = (string | number | null)[];
type Stmt = {
  get: (...p: Params) => unknown;
  all: (...p: Params) => unknown[];
  run: (...p: Params) => { changes: number | bigint };
};

function real(): DatabaseSync {
  return g.__db ?? (g.__db = open());
}

// node:sqlite devuelve objetos sin prototipo; los copiamos a objetos normales
// para poder pasarlos a componentes de cliente.
export const db = {
  prepare(sql: string): Stmt {
    const s = real().prepare(sql);
    return {
      get: (...p) => {
        const r = s.get(...p);
        return r ? { ...r } : undefined;
      },
      all: (...p) => s.all(...p).map((r) => ({ ...r })),
      run: (...p) => s.run(...p),
    };
  },
  exec(sql: string) {
    real().exec(sql);
  },
};

let txDepth = 0;
/**
 * Todo o nada: si algo falla a mitad, no queda nada a medias (ni monedas cobradas sin premio).
 * BEGIN IMMEDIATE reserva la escritura desde el principio: aunque haya varias copias del servidor,
 * dos cobros del mismo premio no se pueden cruzar. Si ya estamos dentro de una, se reutiliza.
 */
export function tx<T>(fn: () => T): T {
  if (txDepth > 0) return fn();
  db.exec("BEGIN IMMEDIATE");
  txDepth++;
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  } finally {
    txDepth--;
  }
}
