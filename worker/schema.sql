CREATE TABLE IF NOT EXISTS cabins (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_uk TEXT NOT NULL,
  name_en TEXT NOT NULL,
  line_uk TEXT NOT NULL,
  line_en TEXT NOT NULL,
  about_uk TEXT NOT NULL,
  about_en TEXT NOT NULL,
  has_uk TEXT NOT NULL,
  has_en TEXT NOT NULL,
  guests INTEGER NOT NULL CHECK (guests > 0),
  area INTEGER NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  is_active INTEGER NOT NULL DEFAULT 1
);

-- kind 'off' is nights the staff closed; it has no guest. date_to is the day of departure.
CREATE TABLE IF NOT EXISTS stays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'stay' CHECK (kind IN ('stay', 'off')),
  cabin_id INTEGER NOT NULL REFERENCES cabins(id),
  date_from TEXT NOT NULL,
  date_to TEXT NOT NULL,
  guests INTEGER,
  tub INTEGER NOT NULL DEFAULT 0,
  price INTEGER,
  name TEXT,
  phone TEXT,
  comment TEXT,
  status TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'done', 'no_show', 'cancelled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS stays_to ON stays (date_to);

-- One row per taken night. The primary key is what makes a double booking impossible.
CREATE TABLE IF NOT EXISTS nights (
  cabin_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  token TEXT NOT NULL,
  PRIMARY KEY (cabin_id, date)
);
CREATE INDEX IF NOT EXISTS nights_token ON nights (token);

CREATE TABLE IF NOT EXISTS attempts (key TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_key ON attempts (key, at);

-- DEMO DATA: cabins, prices and texts are made up.
INSERT OR IGNORE INTO cabins (id, slug, name_uk, name_en, line_uk, line_en, about_uk, about_en, has_uk, has_en, guests, area, price) VALUES
  (1, 'vatra', 'Ватра', 'Vatra',
   'Великий дім із вогнищем надворі', 'The big house with a fire pit outside',
   'Дім для компанії або родини. Скляний фасад дивиться на галявину з вогнищем, усередині піч, довгий стіл і кухня, де вистачить місця двом кухарям.', 'A house for friends or a family. The glass front faces a clearing with a fire pit. Inside are a stove, a long table and a kitchen with room for two cooks.',
   'Три спальні|Піч і запас дров|Повна кухня|Вогнище й крісла надворі|Вайфай у вітальні', 'Three bedrooms|A stove and firewood|Full kitchen|Fire pit and chairs outside|Wi-Fi in the living room',
   6, 110, 6800),
  (2, 'smereka', 'Смерека', 'Smereka',
   'Трикутна хатинка на двох', 'An A-frame for two',
   'Найменший дім: схований у ялинах дах до землі й одна кімната під ним. Ліжко стоїть просто перед вікном, тож уставати зранку не обов’язково.', 'The smallest one: a roof down to the ground among the spruces and a single room under it. The bed stands right at the window, so getting up is optional.',
   'Ліжко біля вікна|Тепла підлога|Маленька кухня|Душ|Гірлянда на фасаді', 'Bed by the window|Heated floor|Small kitchen|Shower|String lights outside',
   2, 34, 3900),
  (3, 'tysha', 'Тиша', 'Tysha',
   'Скляні стіни й ліс навколо', 'Glass walls and forest all around',
   'Сучасний дім на краю лісу. Вітальня скляна з трьох боків, посередині чавунна піч. Вдень усередині стільки ж світла, як надворі.', 'A modern house at the edge of the forest. The living room is glass on three sides with a cast-iron stove in the middle. By day it is as bright inside as out.',
   'Дві спальні|Чавунна піч|Повна кухня|Тераса|Книжки замість телевізора', 'Two bedrooms|Cast-iron stove|Full kitchen|Terrace|Books instead of a TV',
   4, 72, 5200);
