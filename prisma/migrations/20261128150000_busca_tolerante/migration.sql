-- R3: busca tolerante a acento e a erro de digitação.
-- unaccent: "sao paulo" casa "São Paulo". pg_trgm: "vingadres" casa "Vingadores" por similaridade.
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
