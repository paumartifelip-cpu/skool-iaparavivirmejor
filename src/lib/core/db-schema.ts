// Esquema de la base de datos (Postgres: Supabase en producción, Postgres local para probar).
// Se aplica solo al arrancar si la versión guardada es más vieja (db.ts → ready()).
// Las fechas se guardan como texto UTC «AAAA-MM-DD HH:MM:SS» (como siempre): datetime() y sqldate() lo mantienen.

import { charId, charImage, EXCLUSIVE_CHARACTERS, GAME_CHARACTERS } from "@/lib/game/vm-rules";
import { EARN } from "@/lib/rewards/earn-rules";

export const SCHEMA_VERSION = 42;

export const SCHEMA_SQL = String.raw`
-- Fechas como texto UTC «AAAA-MM-DD HH:MM:SS», igual que antes (así no cambia nada en el código ni en los datos)
CREATE OR REPLACE FUNCTION datetime(t text) RETURNS text LANGUAGE sql STABLE STRICT SET timezone TO 'UTC' SET search_path TO pg_catalog AS
$$ SELECT to_char(CASE WHEN t = 'now' THEN now() ELSE t::timestamptz END, 'YYYY-MM-DD HH24:MI:SS') $$;
CREATE OR REPLACE FUNCTION datetime(t text, m text) RETURNS text LANGUAGE sql STABLE STRICT SET timezone TO 'UTC' SET search_path TO pg_catalog AS
$$ SELECT to_char(CASE WHEN t = 'now' THEN now() ELSE t::timestamptz END + m::interval, 'YYYY-MM-DD HH24:MI:SS') $$;
CREATE OR REPLACE FUNCTION sqldate(t text) RETURNS text LANGUAGE sql STABLE STRICT SET timezone TO 'UTC' SET search_path TO pg_catalog AS
$$ SELECT to_char(CASE WHEN t = 'now' THEN now() ELSE t::timestamptz END, 'YYYY-MM-DD') $$;
CREATE OR REPLACE FUNCTION sqldate(t text, m text) RETURNS text LANGUAGE sql STABLE STRICT SET timezone TO 'UTC' SET search_path TO pg_catalog AS
$$ SELECT to_char(CASE WHEN t = 'now' THEN now() ELSE t::timestamptz END + m::interval, 'YYYY-MM-DD') $$;

CREATE TABLE IF NOT EXISTS community (
  id BIGINT PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  avatar TEXT,
  description TEXT,
  about_html TEXT NOT NULL DEFAULT '',
  about_media TEXT,
  price_text TEXT NOT NULL DEFAULT '',
  level_names TEXT
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  avatar TEXT,
  bio TEXT,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  location TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  last_seen_at TEXT,
  last_level BIGINT NOT NULL DEFAULT 1,
  mint_at TEXT,
  frame TEXT,
  card_design TEXT,
  name_color TEXT,
  badge TEXT,
  card_seen BIGINT NOT NULL DEFAULT 0,
  goal TEXT,
  celebration TEXT,
  last_rank BIGINT NOT NULL DEFAULT 0,
  email_alerts BIGINT NOT NULL DEFAULT 1,
  active_cards TEXT
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_alerts BIGINT NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS active_cards TEXT;
-- Cómo quiere ver la escuela: aventura (con juego) o master (solo estudio). NULL = todavía no lo ha elegido.
ALTER TABLE users ADD COLUMN IF NOT EXISTS view_mode TEXT;
-- Recorrido por la escuela al entrar (0 = sin empezar … 99 = hecho). Los que ya estaban, por hecho.
ALTER TABLE users ADD COLUMN IF NOT EXISTS tour_step INTEGER;
UPDATE users SET tour_step = 99 WHERE tour_step IS NULL;
ALTER TABLE users ALTER COLUMN tour_step SET DEFAULT 0;
-- Móvil (opcional): si lo pone, en su ficha sale «Envíame un mensaje» (WhatsApp).
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT;
-- Membresía (Stripe). access: «libre» (cuentas de antes, invitaciones y las que da Pau) o «pago» (entra mientras pague).
ALTER TABLE users ADD COLUMN IF NOT EXISTS access TEXT NOT NULL DEFAULT 'libre';
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS sub_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS sub_status TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS sub_plan TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS sub_until TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS sub_cancel BIGINT NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer);
-- Cada pago empezado en la web: quién es, con qué contraseña entrará y si ya ha entrado con él.
CREATE TABLE IF NOT EXISTS stripe_checkouts (
  session_id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT,
  plan TEXT NOT NULL,
  user_id TEXT,
  created_user BIGINT NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  completed_at TEXT,
  login_used_at TEXT
);
-- Promoción 3x2: ha pagado con ese cupón y espera a que paguen sus dos compañeros y Pau los valide (/members/3x2).
ALTER TABLE users ADD COLUMN IF NOT EXISTS trio_wait BIGINT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS trios (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  grupo TEXT,
  at TEXT NOT NULL DEFAULT datetime('now'),
  ok_at TEXT
);
-- Avisos de Stripe ya procesados (Stripe puede mandar el mismo dos veces).
CREATE TABLE IF NOT EXISTS stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  expires_at TEXT NOT NULL,
  created_at TEXT,
  last_used_at TEXT,
  device TEXT,
  ip TEXT
);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS created_at TEXT, ADD COLUMN IF NOT EXISTS last_used_at TEXT, ADD COLUMN IF NOT EXISTS device TEXT, ADD COLUMN IF NOT EXISTS ip TEXT;
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover TEXT,
  position BIGINT NOT NULL DEFAULT 0,
  published BIGINT NOT NULL DEFAULT 1,
  access TEXT NOT NULL DEFAULT 'open',
  min_level BIGINT NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  formal_title TEXT,
  shelf TEXT,
  unlock_days BIGINT NOT NULL DEFAULT 0,
  sequential BIGINT NOT NULL DEFAULT 0,
  difficulty BIGINT NOT NULL DEFAULT 0,
  after_course TEXT,
  premiere_at TEXT,
  badge TEXT,
  bonus_coins BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS modules (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  title TEXT NOT NULL,
  position BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  title TEXT NOT NULL,
  position BIGINT NOT NULL DEFAULT 0,
  video_url TEXT,
  content TEXT NOT NULL DEFAULT '',
  published BIGINT NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  completed_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, lesson_id)
);
CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  course_id TEXT UNIQUE REFERENCES courses(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image TEXT,
  focus BIGINT NOT NULL DEFAULT 75,
  rarity TEXT NOT NULL DEFAULT 'comun',
  active BIGINT NOT NULL DEFAULT 1,
  position BIGINT NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  ability TEXT NOT NULL DEFAULT '',
  season BIGINT
);
CREATE TABLE IF NOT EXISTS user_cards (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  unlocked_at TEXT NOT NULL DEFAULT datetime('now'),
  holo_at TEXT,
  copies BIGINT NOT NULL DEFAULT 0,
  level BIGINT NOT NULL DEFAULT 1,
  version TEXT NOT NULL DEFAULT 'normal',
  earned_at TEXT,
  UNIQUE (user_id, card_id)
);
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '',
  position BIGINT NOT NULL DEFAULT 0,
  admins_only BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  pinned BIGINT NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS likes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, kind, target_id)
);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  duration_min BIGINT NOT NULL DEFAULT 60,
  link TEXT,
  cover TEXT,
  recurrence TEXT NOT NULL DEFAULT 'none',
  created_at TEXT NOT NULL DEFAULT datetime('now')
);
-- «De qué vamos a hablar»: frase corta que escribe Pau y sale en el mensaje de «Compartir por WhatsApp»
ALTER TABLE events ADD COLUMN IF NOT EXISTS topic TEXT;
-- Prueba gratis (enlaces de 7 días y 1 mes): hasta cuándo entra sin pagar, y qué avisos por correo se le han mandado (1 = «quedan 2 días», 2 = «ha terminado»)
ALTER TABLE users ADD COLUMN IF NOT EXISTS trial_until TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS trial_mail BIGINT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  kind TEXT NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  target_id TEXT,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  read_at TEXT
);
CREATE TABLE IF NOT EXISTS rate_hits (
  key TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS login_attempts (
  key TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS user_days (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  day TEXT NOT NULL,
  PRIMARY KEY (user_id, day)
);
CREATE TABLE IF NOT EXISTS user_achievements (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  code TEXT NOT NULL,
  xp BIGINT NOT NULL DEFAULT 0,
  earned_at TEXT NOT NULL DEFAULT datetime('now'),
  seen_at TEXT,
  PRIMARY KEY (user_id, code)
);
CREATE TABLE IF NOT EXISTS quiz_questions (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  position BIGINT NOT NULL DEFAULT 0,
  question TEXT NOT NULL,
  options TEXT NOT NULL,
  correct BIGINT NOT NULL,
  explanation TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS quiz_results (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  best_score BIGINT NOT NULL,
  total BIGINT NOT NULL,
  attempts BIGINT NOT NULL DEFAULT 1,
  xp BIGINT NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, lesson_id)
);
CREATE TABLE IF NOT EXISTS rewards (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  kind TEXT NOT NULL,
  period TEXT NOT NULL,
  xp BIGINT NOT NULL,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, kind, period)
);
CREATE TABLE IF NOT EXISTS watchlist (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, course_id)
);
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL DEFAULT datetime('now'),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS coin_ledger (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  amount BIGINT NOT NULL,
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  UNIQUE (user_id, kind, ref)
);
CREATE TABLE IF NOT EXISTS game_rolls (
  day TEXT PRIMARY KEY,
  d1 BIGINT NOT NULL,
  d2 BIGINT NOT NULL,
  created_at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS pique_log (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  amount BIGINT NOT NULL DEFAULT 0,
  detail TEXT NOT NULL DEFAULT '',
  revenge_of TEXT,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  seen_at TEXT
);
CREATE TABLE IF NOT EXISTS game_notices (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  code TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🔓',
  title TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  href TEXT,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  seen_at TEXT,
  PRIMARY KEY (user_id, code)
);
CREATE TABLE IF NOT EXISTS season_claims (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  season BIGINT NOT NULL,
  tier BIGINT NOT NULL,
  claimed_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, season, tier)
);
CREATE TABLE IF NOT EXISTS city (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  season BIGINT NOT NULL,
  building TEXT NOT NULL,
  level BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, season, building)
);
CREATE TABLE IF NOT EXISTS gangs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  created_at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS gang_members (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  gang_id TEXT NOT NULL REFERENCES gangs(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  joined_at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS gang_claims (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  week TEXT NOT NULL,
  PRIMARY KEY (user_id, week)
);
CREATE TABLE IF NOT EXISTS user_items (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  item_id TEXT NOT NULL,
  bought_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, item_id)
);
CREATE TABLE IF NOT EXISTS sbc_claims (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  sbc_id TEXT NOT NULL,
  period TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, sbc_id, period)
);
CREATE TABLE IF NOT EXISTS student_of_week (
  week TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  coins BIGINT NOT NULL,
  created_at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS gang_ledger (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  gang_id TEXT NOT NULL REFERENCES gangs(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  amount BIGINT NOT NULL,
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  UNIQUE (gang_id, kind, ref)
);
CREATE TABLE IF NOT EXISTS world_owners (
  country TEXT PRIMARY KEY,
  gang_id TEXT NOT NULL REFERENCES gangs(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  paid BIGINT NOT NULL,
  capital BIGINT NOT NULL DEFAULT 0,
  since TEXT NOT NULL DEFAULT datetime('now'),
  tribute_at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS world_log (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  country TEXT NOT NULL,
  gang_id TEXT REFERENCES gangs(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  from_gang TEXT REFERENCES gangs(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  price BIGINT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS user_division (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  division BIGINT NOT NULL DEFAULT 10,
  best BIGINT NOT NULL DEFAULT 10
);
CREATE TABLE IF NOT EXISTS division_weeks (
  week TEXT PRIMARY KEY,
  at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS division_log (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  week TEXT NOT NULL,
  from_div BIGINT NOT NULL,
  to_div BIGINT NOT NULL,
  PRIMARY KEY (user_id, week)
);
CREATE TABLE IF NOT EXISTS equipo_lineups (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  slots TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS equipo_matches (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  day TEXT NOT NULL,
  comp TEXT NOT NULL,
  rival_name TEXT NOT NULL,
  rival_crest TEXT,
  rival_user BIGINT NOT NULL DEFAULT 0,
  me BIGINT NOT NULL,
  them BIGINT NOT NULL,
  gf BIGINT NOT NULL,
  ga BIGINT NOT NULL,
  rounds TEXT NOT NULL,
  coins BIGINT NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, day)
);
CREATE TABLE IF NOT EXISTS game_questions (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  question TEXT NOT NULL,
  options TEXT NOT NULL,
  correct BIGINT NOT NULL,
  explanation TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendiente',
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  reviewed_at TEXT
);
CREATE TABLE IF NOT EXISTS vm_members (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  team TEXT NOT NULL,
  joined_at TEXT NOT NULL DEFAULT datetime('now'),
  five TEXT NOT NULL DEFAULT '[]',
  pity BIGINT NOT NULL DEFAULT 0,
  protectors BIGINT NOT NULL DEFAULT 0,
  active_cards TEXT
);
ALTER TABLE vm_members ADD COLUMN IF NOT EXISTS active_cards TEXT;
CREATE TABLE IF NOT EXISTS vm_countries (
  country TEXT PRIMARY KEY,
  team TEXT NOT NULL,
  defense BIGINT,
  since TEXT NOT NULL DEFAULT datetime('now'),
  shield_until TEXT
);
CREATE TABLE IF NOT EXISTS vm_progress (
  country TEXT NOT NULL,
  team TEXT NOT NULL,
  points BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (country, team)
);
CREATE TABLE IF NOT EXISTS vm_attacks (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  team TEXT NOT NULL,
  country TEXT NOT NULL,
  kind TEXT NOT NULL,
  day TEXT NOT NULL,
  questions TEXT NOT NULL,
  powers TEXT NOT NULL DEFAULT '{}',
  score BIGINT,
  hits BIGINT,
  status TEXT NOT NULL DEFAULT 'jugando',
  defender_team TEXT,
  defender_id TEXT REFERENCES users(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  defender_powers TEXT,
  deadline TEXT,
  def_by TEXT REFERENCES users(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  def_score BIGINT,
  def_hits BIGINT,
  won BIGINT,
  damage BIGINT NOT NULL DEFAULT 0,
  effect TEXT,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  finished_at TEXT
);
CREATE TABLE IF NOT EXISTS vm_answers (
  attack_id TEXT NOT NULL REFERENCES vm_attacks(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  side TEXT NOT NULL,
  idx BIGINT NOT NULL,
  user_id TEXT,
  question_id TEXT NOT NULL,
  shown_at BIGINT NOT NULL,
  answered_at BIGINT,
  choice BIGINT,
  correct BIGINT,
  points BIGINT,
  removed TEXT,
  PRIMARY KEY (attack_id, side, idx)
);
CREATE TABLE IF NOT EXISTS lesson_first (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  lesson_id TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, lesson_id)
);
INSERT INTO lesson_first (user_id, lesson_id, at) SELECT user_id, lesson_id, completed_at FROM lesson_progress ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS quiz_try (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  answers TEXT NOT NULL DEFAULT '{}',
  failed_at TEXT,
  PRIMARY KEY (user_id, lesson_id)
);
CREATE TABLE IF NOT EXISTS vm_lesson_credit (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  lesson_id TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, lesson_id)
);
CREATE TABLE IF NOT EXISTS vm_log (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  at TEXT NOT NULL DEFAULT datetime('now'),
  kind TEXT NOT NULL,
  country TEXT NOT NULL,
  team TEXT NOT NULL,
  from_team TEXT,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE
);
CREATE TABLE IF NOT EXISTS vm_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS vm_unlocks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  code TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  seen_at TEXT,
  PRIMARY KEY (user_id, code)
);
CREATE TABLE IF NOT EXISTS vm_packs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  source TEXT NOT NULL,
  ref TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT datetime('now'),
  opened_at TEXT,
  result TEXT,
  UNIQUE (user_id, source, ref)
);
CREATE TABLE IF NOT EXISTS vm_gifts (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  from_id TEXT REFERENCES users(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  to_id TEXT REFERENCES users(id) ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE,
  card_id TEXT NOT NULL,
  day TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS vm_locked (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  version TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, card_id)
);
CREATE TABLE IF NOT EXISTS vm_intro (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  card_id TEXT NOT NULL,
  seen_at TEXT,
  PRIMARY KEY (user_id, card_id)
);
CREATE TABLE IF NOT EXISTS vm_duos (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  status TEXT NOT NULL DEFAULT 'invitado',
  since TEXT NOT NULL DEFAULT datetime('now')
);
CREATE TABLE IF NOT EXISTS vm_five_solo (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  five TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS vm_extra (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  day TEXT NOT NULL,
  bought BIGINT NOT NULL DEFAULT 0,
  won BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
-- Temporadas del mapa: premios individuales y quién lució 🏆 (con la insignia que llevaba antes, para devolvérsela)
CREATE TABLE IF NOT EXISTS vm_season_awards (
  season BIGINT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  award TEXT NOT NULL,
  value BIGINT NOT NULL DEFAULT 0,
  prev_badge TEXT,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (season, user_id, award)
);
CREATE TABLE IF NOT EXISTS vm_cities (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  country TEXT NOT NULL,
  kind TEXT NOT NULL,
  bought_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, country, kind)
);
CREATE TABLE IF NOT EXISTS vm_city_claim (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  day TEXT NOT NULL
);
-- El álbum da monedas cada día (5.1): el último día que se recogieron
CREATE TABLE IF NOT EXISTS vm_album_claim (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  day TEXT NOT NULL
);
-- Racha: los huevos misteriosos abiertos (la tabla conserva su nombre antiguo). run_start = primer día de esa racha, k = 1, 2… dentro de ella;
-- n = su número en tu colección (0 = el primero). Se quedan aunque luego se rompa la racha.
CREATE TABLE IF NOT EXISTS streak_temples (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  run_start TEXT NOT NULL,
  k BIGINT NOT NULL,
  n BIGINT NOT NULL,
  temple TEXT NOT NULL,
  finished_at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, run_start, k)
);
CREATE TABLE IF NOT EXISTS path_open (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  step TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, step)
);
CREATE TABLE IF NOT EXISTS objective_claims (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  goal TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, goal)
);
CREATE INDEX IF NOT EXISTS idx_modules_course ON modules(course_id);
CREATE INDEX IF NOT EXISTS idx_lessons_module ON lessons(module_id);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(course_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_user ON user_cards(user_id);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
CREATE INDEX IF NOT EXISTS idx_likes_author ON likes(author_id, created_at);
CREATE INDEX IF NOT EXISTS idx_likes_target ON likes(kind, target_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_login_attempts ON login_attempts(key, at);
CREATE INDEX IF NOT EXISTS idx_rate_hits ON rate_hits(key, at);
CREATE INDEX IF NOT EXISTS idx_quiz_lesson ON quiz_questions(lesson_id, position);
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
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at);
CREATE INDEX IF NOT EXISTS idx_coin_ledger_user ON coin_ledger(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pique_actor ON pique_log(actor_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pique_target ON pique_log(target_id, created_at);
CREATE INDEX IF NOT EXISTS idx_gang_members ON gang_members(gang_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_pique_revenge_once ON pique_log(revenge_of) WHERE revenge_of IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_gang_ledger ON gang_ledger(gang_id, created_at);
CREATE INDEX IF NOT EXISTS idx_world_owners_gang ON world_owners(gang_id);
CREATE INDEX IF NOT EXISTS idx_world_log_at ON world_log(at);
CREATE INDEX IF NOT EXISTS idx_gq_status ON game_questions(status);
CREATE INDEX IF NOT EXISTS idx_vm_members_team ON vm_members(team);
CREATE INDEX IF NOT EXISTS idx_vm_attacks_user ON vm_attacks(user_id, day);
CREATE INDEX IF NOT EXISTS idx_vm_attacks_status ON vm_attacks(status, deadline);
CREATE INDEX IF NOT EXISTS idx_vm_attacks_def ON vm_attacks(defender_id, status);
CREATE INDEX IF NOT EXISTS idx_vm_answers_user ON vm_answers(user_id, shown_at);
CREATE INDEX IF NOT EXISTS idx_vm_gifts_from ON vm_gifts(from_id, day);
CREATE INDEX IF NOT EXISTS idx_vm_duos_a ON vm_duos(a, status);
CREATE INDEX IF NOT EXISTS idx_vm_duos_b ON vm_duos(b, status);
CREATE OR REPLACE VIEW xp_events WITH (security_invoker = true) AS
      SELECT author_id AS user_id, ${EARN.like} AS xp, created_at AS at, 'like' AS source FROM likes
      -- Una lección copiada en varios cursos paga una vez (mismo vídeo o, sin vídeo, mismo título). Lo cobrado antes
      -- del 15-12-2026 se queda como estaba (si no, a quien ya lo gastó le quedaría saldo negativo).
      UNION ALL SELECT user_id, ${EARN.lesson}, MIN(completed_at), 'lesson' FROM (
        SELECT p.user_id, p.completed_at, COALESCE(NULLIF(l.video_url, ''), lower(trim(l.title))) AS k,
          CASE WHEN p.completed_at < '2026-12-15 00:00:00' THEN p.lesson_id ELSE '' END AS old
        FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id) x GROUP BY user_id, k, old
      -- +10 por cada personaje del álbum (de curso); los del juego no dan (se sacan en sobres o se compran)
      UNION ALL SELECT u.user_id, ${EARN.card}, u.unlocked_at, 'card' FROM user_cards u JOIN cards k ON k.id = u.card_id WHERE k.course_id IS NOT NULL OR k.season IS NOT NULL
      UNION ALL SELECT user_id, ${EARN.holo}, holo_at, 'holo' FROM user_cards WHERE holo_at IS NOT NULL
      UNION ALL SELECT user_id, xp, earned_at, 'achievement' FROM user_achievements
      UNION ALL SELECT user_id, xp, updated_at, 'quiz' FROM quiz_results WHERE xp > 0
      UNION ALL SELECT user_id, xp, created_at, 'reward' FROM rewards
      UNION ALL SELECT user_id, amount, created_at, kind FROM coin_ledger WHERE amount > 0 AND kind <> 'pique';
CREATE OR REPLACE VIEW coin_events WITH (security_invoker = true) AS
      SELECT user_id, xp AS coins, at, source FROM xp_events
      UNION ALL SELECT user_id, amount, created_at, kind FROM coin_ledger WHERE amount < 0 OR kind = 'pique';

CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

-- Pasaporte (niveles 01–100): premios recogidos de cada nivel (una sola vez por nivel, aunque bajes y vuelvas a subir)
CREATE TABLE IF NOT EXISTS pass_claims (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  level BIGINT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, level)
);
-- Pasaporte: XP perdida por pasar semanas sin aprender (una fila por semana; se resta de tu XP)
CREATE TABLE IF NOT EXISTS pass_decay (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  week TEXT NOT NULL,
  xp BIGINT NOT NULL,
  from_level BIGINT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (user_id, week)
);
-- Comunidad: cada vez que alguien comparte una publicación fuera (gana 1 Paúnto; máximo SHARE_DAILY al día)
CREATE TABLE IF NOT EXISTS post_shares (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE,
  post_id TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now')
);
CREATE INDEX IF NOT EXISTS post_shares_user ON post_shares (user_id, at);
CREATE INDEX IF NOT EXISTS likes_author ON likes (author_id);
-- Enlace de invitación: ahora son seis cifras («/invitacion/482715»). El de antes se guarda aparte y sigue valiendo;
-- el nuevo se crea solo cuando Pau abre Miembros. Si estaba apagado («»), sigue apagado.
INSERT INTO app_meta (key, value) SELECT 'invite_code_old', value FROM app_meta WHERE key = 'invite_code' AND value ~ '[^0-9]'
  ON CONFLICT (key) DO UPDATE SET value = excluded.value;
DELETE FROM app_meta WHERE key = 'invite_code' AND value ~ '[^0-9]';
-- Solo puede haber un administrador (Pau): la propia base de datos rechaza un segundo.
CREATE UNIQUE INDEX IF NOT EXISTS users_un_admin ON users (role) WHERE role = 'admin';
-- Al pasar del rango (Bronce, Plata…) a los niveles 01–100, la última subida apuntada se borra una sola vez:
-- así nadie ve una celebración falsa por el cambio de escala.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_meta WHERE key = 'pasaporte_niveles') THEN
    UPDATE users SET last_rank = 0;
    INSERT INTO app_meta (key, value) VALUES ('pasaporte_niveles', '1');
  END IF;
END $$;
-- Ruleta de premios (arboldenavidad.paumartifelip.com): los cuentos que regala y los giros (5 por persona: mismo email o mismo navegador)
CREATE TABLE IF NOT EXISTS ruleta_cuentos (
  num BIGINT PRIMARY KEY,
  title TEXT NOT NULL,
  ref TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ruleta_giros (
  id TEXT PRIMARY KEY,
  grupo TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  device TEXT NOT NULL,
  slot BIGINT NOT NULL,
  bono BIGINT NOT NULL DEFAULT 0,
  cuento BIGINT,
  at TEXT NOT NULL DEFAULT datetime('now')
);
ALTER TABLE ruleta_giros DROP CONSTRAINT IF EXISTS ruleta_giros_email_key;
ALTER TABLE ruleta_giros DROP CONSTRAINT IF EXISTS ruleta_giros_device_key;
-- Premios gordos: su número (seis cifras, al azar y sin repetir) y cuándo lo dio Pau por validado (vacío: aún no)
ALTER TABLE ruleta_giros ADD COLUMN IF NOT EXISTS codigo TEXT;
ALTER TABLE ruleta_giros ADD COLUMN IF NOT EXISTS validado TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS ruleta_giros_codigo ON ruleta_giros (codigo);
CREATE INDEX IF NOT EXISTS ruleta_giros_email ON ruleta_giros (email);
CREATE INDEX IF NOT EXISTS ruleta_giros_device ON ruleta_giros (device);
-- Lo que la gente cuenta en eventos.paumartifelip.com antes de una clase (src/lib/eventos). done: 1 = ya resuelto
CREATE TABLE IF NOT EXISTS evento_problemas (
  id TEXT PRIMARY KEY,
  evento TEXT NOT NULL,
  name TEXT NOT NULL,
  problem TEXT NOT NULL,
  done BIGINT NOT NULL DEFAULT 0,
  at TEXT NOT NULL DEFAULT datetime('now')
);
ALTER TABLE evento_problemas ADD COLUMN IF NOT EXISTS device TEXT;
-- Quién se ha apuntado a cada clase. device: un número al azar de su navegador, para no contar dos veces a la misma persona
CREATE TABLE IF NOT EXISTS evento_apuntados (
  id TEXT PRIMARY KEY,
  evento TEXT NOT NULL,
  device TEXT NOT NULL,
  name TEXT NOT NULL,
  zone TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL DEFAULT datetime('now'),
  UNIQUE (evento, device)
);
-- El correo para los avisos de la clase (src/lib/eventos/avisos.ts). avisos: 0 = ha pedido que no le escribamos
ALTER TABLE evento_apuntados ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE evento_apuntados ADD COLUMN IF NOT EXISTS avisos BIGINT NOT NULL DEFAULT 1;
-- Qué avisos ha recibido cada correo: se apunta antes de mandarlo, para no repetirlo nunca
CREATE TABLE IF NOT EXISTS evento_avisos (
  evento TEXT NOT NULL,
  aviso TEXT NOT NULL,
  email TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (evento, aviso, email)
);
-- Accesos con nombre (src/lib/auth/accesos.ts): un enlace con los días que elija Pau. El nombre es solo para él
CREATE TABLE IF NOT EXISTS accesos (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  days BIGINT NOT NULL,
  max_uses BIGINT NOT NULL DEFAULT 1,
  expires_at TEXT,
  off BIGINT NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT datetime('now')
);
-- kind: «gratis» (por días) o «skool» (ya ha pagado en Skool: entra hasta ends_at, el día de su renovación)
ALTER TABLE accesos ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'gratis';
ALTER TABLE accesos ADD COLUMN IF NOT EXISTS ends_at TEXT;
-- «skool»: lo que tiene hasta trial_until no es una prueba gratis, es lo que ya pagó en Skool
ALTER TABLE users ADD COLUMN IF NOT EXISTS trial_kind TEXT;
-- Quién ha entrado con cada acceso (sin borrar la fila si la cuenta se borra: ese hueco ya está gastado)
CREATE TABLE IF NOT EXISTS accesos_usos (
  acceso_id TEXT NOT NULL REFERENCES accesos(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT datetime('now'),
  PRIMARY KEY (acceso_id, user_id)
);
-- Los personajes del juego (5.3): la lista manda en vm-rules.ts (GAME_CHARACTERS). Cada uno con su forma y su habilidad.
${gameCharsSql()}
`;

/**
 * Seguridad en Supabase: su API pública (con la clave «anon») puede leer cualquier tabla del esquema public
 * que no tenga RLS. La web entra con su propio usuario de la base de datos, así que cerramos todo lo demás:
 * RLS activado sin ninguna regla = nadie más puede leer ni escribir. Si los roles de Supabase no existen
 * (Postgres local), no pasa nada.
 */
export const LOCKDOWN_SQL = String.raw`
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
  END IF;
END $$;
`;

/** Da de alta (o pone al día) los personajes del juego desde la lista de vm-rules.ts. */
function gameCharsSql() {
  const q = (x: string) => `'${x.replace(/'/g, "''")}'`;
  const rows = [...GAME_CHARACTERS, ...EXCLUSIVE_CHARACTERS].map(
    (c, i) => `(${q(charId(c.slug))}, ${q(c.name)}, 'Personaje del juego', ${q(charImage(c))}, ${q(c.tier)}, ${q(c.ability)}, 1, ${900 + i})`,
  );
  return `INSERT INTO cards (id, name, description, image, rarity, ability, active, position) VALUES
${rows.join(",\n")}
ON CONFLICT (id) DO UPDATE SET name = excluded.name, description = excluded.description, image = excluded.image, rarity = excluded.rarity, ability = excluded.ability, active = 1, position = excluded.position;`;
}
