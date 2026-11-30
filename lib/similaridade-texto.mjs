// R7 — similaridade de texto (TF-IDF + cosseno) entre título e sinopse dos filmes.
// Sem serviço externo: o vocabulário sai do próprio catálogo.

const PARADAS = new Set(
  `que para com por uma uns umas dos das nos nas pelo pela pelos pelas seu sua seus suas ele ela eles elas
  isso este esta esse essa aquele aquela mais mas como quando onde quem qual sobre entre ate apos antes depois
  sem sob tem ter tinha sao foi ser era estao esta seja vez tambem muito muita muitos muitas todo toda todos
  todas outro outra outros outras ainda mesmo mesma cada desde contra the and`.split(/\s+/),
);

/** Palavras do texto sem acento, sem stopwords, cortadas nas 6 primeiras letras (radical grosseiro). */
export function termos(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((palavra) => palavra.length >= 3 && !PARADAS.has(palavra))
    .map((palavra) => palavra.slice(0, 6));
}

function textoDoFilme(filme) {
  return `${filme?.titulo ?? ""} ${filme?.tituloOriginal ?? ""} ${filme?.sinopse ?? ""}`;
}

/** Vetores TF-IDF normalizados, um por filme: Map id → Map termo → peso. */
export function vetoresTfIdf(filmes) {
  const porFilme = new Map();
  const df = new Map();
  for (const filme of filmes ?? []) {
    if (!filme) continue;
    const tf = new Map();
    for (const termo of termos(textoDoFilme(filme))) tf.set(termo, (tf.get(termo) ?? 0) + 1);
    porFilme.set(filme.id, tf);
    for (const termo of tf.keys()) df.set(termo, (df.get(termo) ?? 0) + 1);
  }
  const total = porFilme.size;
  const vetores = new Map();
  for (const [id, tf] of porFilme) {
    const vetor = new Map();
    let norma = 0;
    for (const [termo, vezes] of tf) {
      const idf = Math.log(total / df.get(termo));
      if (idf <= 0) continue;
      const peso = (1 + Math.log(vezes)) * idf;
      vetor.set(termo, peso);
      norma += peso * peso;
    }
    norma = Math.sqrt(norma);
    if (norma > 0) for (const [termo, peso] of vetor) vetor.set(termo, peso / norma);
    vetores.set(id, vetor);
  }
  return vetores;
}

const memo = new WeakMap();

/** Vetores do catálogo, calculados uma vez por array de filmes. */
export function vetoresDoCatalogo(filmes) {
  if (!Array.isArray(filmes)) return new Map();
  let vetores = memo.get(filmes);
  if (!vetores) {
    vetores = vetoresTfIdf(filmes);
    memo.set(filmes, vetores);
  }
  return vetores;
}

/** Cosseno entre dois vetores normalizados (0 a 1). */
export function cosseno(a, b) {
  if (!a || !b) return 0;
  const [menor, maior] = a.size <= b.size ? [a, b] : [b, a];
  let soma = 0;
  for (const [termo, peso] of menor) soma += peso * (maior.get(termo) ?? 0);
  return soma;
}
