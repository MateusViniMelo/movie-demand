import { urlDoPoster } from "./cartaz.mjs";
import { idDoFilme } from "./filme.mjs";
import { cosseno, vetoresDoCatalogo } from "./similaridade-texto.mjs";

export const CHAVE_RECOMENDACAO = "cineverso.recomendacao";

const COLECAO = 0.3;
const ELENCO = 0.15;
const LIMITE = 12;
/** R7: peso da similaridade de título + sinopse (TF-IDF, cosseno de 0 a 1). 0 desliga. */
export const PESO_TEXTO = 0.5;
/** R7: cosseno mínimo para o enredo, sozinho, pôr um filme na lista. */
export const LIMIAR_TEXTO = 0.1;
/**
 * Regra do termo de gênero em `pontuar`:
 * "atual"   — Σ(1/|G(o)|) / |G(c)|, a de `partesDaNota` (penaliza candidato com muitos gêneros);
 * "jaccard" — |G(o) ∩ G(c)| / |G(o) ∪ G(c)|;
 * "cosseno" — |G(o) ∩ G(c)| / √(|G(o)|·|G(c)|).
 */
export const REGRA_GENERO = "atual";

export function generoPorRegra(origem, candidato, regra) {
  const a = conjuntoGeneros(origem?.generos);
  const b = conjuntoGeneros(candidato?.generos);
  if (a.length === 0 || b.length === 0) return 0;
  const daOrigem = new Set(a);
  const comum = b.filter((id) => daOrigem.has(id)).length;
  if (regra === "jaccard") return comum / (a.length + b.length - comum);
  if (regra === "cosseno") return comum / Math.sqrt(a.length * b.length);
  return null;
}
const FILEIRAS = new Set(["Novidades", "Mais bem avaliados", "Filmes em Cartaz"]);

export function gravaEscolha(titulo) {
  return FILEIRAS.has(titulo);
}

export function registrarClique(armazenamento, filmeId) {
  try {
    armazenamento.setItem(CHAVE_RECOMENDACAO, JSON.stringify({ versao: 1, filmeId }));
  } catch {
    return;
  }
}

export function lerRecomendacao(bruto) {
  if (typeof bruto !== "string") return null;
  let dados;
  try {
    dados = JSON.parse(bruto);
  } catch {
    return null;
  }
  if (!dados || typeof dados !== "object" || dados.versao !== 1) return null;
  if (typeof dados.filmeId !== "number" || !Number.isSafeInteger(dados.filmeId)) return null;
  return idDoFilme(String(dados.filmeId));
}

export function lerArmazenamento(armazenamento) {
  try {
    return lerRecomendacao(armazenamento.getItem(CHAVE_RECOMENDACAO));
  } catch {
    return null;
  }
}

export function pedidoDaRecomendacao(filmeId) {
  return `/api/recomendacoes?filme=${filmeId}`;
}

export function pedidoSeHouver(filmeId) {
  if (filmeId === null) return null;
  return pedidoDaRecomendacao(filmeId);
}

export function eventoAtualizaRecomendacao(chave) {
  return chave === CHAVE_RECOMENDACAO;
}

export function filmesDaResposta(status, corpo) {
  if (status !== 200 || !corpo || !Array.isArray(corpo.filmes)) return [];
  return corpo.filmes;
}

function conjuntoGeneros(generos) {
  const ids = [];
  const vistos = new Set();
  for (const id of generos ?? []) {
    if (!Number.isInteger(id) || vistos.has(id)) continue;
    vistos.add(id);
    ids.push(id);
  }
  return ids;
}

function cincoElenco(elenco) {
  const porPessoa = new Map();
  for (const item of elenco ?? []) {
    if (!Number.isInteger(item?.pessoaId) || !Number.isInteger(item?.ordem)) continue;
    const atual = porPessoa.get(item.pessoaId);
    if (atual === undefined || item.ordem < atual) porPessoa.set(item.pessoaId, item.ordem);
  }
  return [...porPessoa.entries()]
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
    .slice(0, 5)
    .map(([pessoaId]) => pessoaId);
}

function temPoster(filme) {
  return typeof filme?.posterPath === "string" && filme.posterPath !== "";
}

export function partesDaNota(origem, candidato) {
  const generosOrigem = conjuntoGeneros(origem?.generos);
  const generosCandidato = conjuntoGeneros(candidato?.generos);
  const daOrigem = new Set(generosOrigem);
  let genero = 0;
  if (generosOrigem.length > 0 && generosCandidato.length > 0) {
    const peso = 1 / generosOrigem.length;
    let soma = 0;
    for (const id of generosCandidato) {
      if (daOrigem.has(id)) soma += peso;
    }
    genero = soma / generosCandidato.length;
  }
  const mesmaColecao = origem?.colecaoId != null && origem.colecaoId === candidato?.colecaoId;
  const colecao = mesmaColecao ? COLECAO : 0;
  const nomes = new Set(cincoElenco(origem?.elenco));
  const elenco = cincoElenco(candidato?.elenco).some((id) => nomes.has(id)) ? ELENCO : 0;
  const nota = genero + colecao + elenco;
  return {
    genero,
    colecao,
    elenco,
    nota,
    entra: nota > 0 && (genero > 0 || mesmaColecao),
  };
}

/** Pontua cada candidato contra a origem. `opcoes.pesoTexto` sobrepõe PESO_TEXTO (usado na avaliação). */
export function pontuar(origem, filmes, opcoes = {}) {
  const pesoTexto = opcoes.pesoTexto ?? PESO_TEXTO;
  const vetores = pesoTexto > 0 ? vetoresDoCatalogo(filmes) : null;
  const vetorOrigem = vetores?.get(origem?.id);
  const escolhidos = [];
  for (const candidato of filmes ?? []) {
    if (candidato?.id === origem?.id || !temPoster(candidato)) continue;
    const partes = partesDaNota(origem, candidato);
    const alternativo = generoPorRegra(origem, candidato, opcoes.regraGenero ?? REGRA_GENERO);
    if (alternativo !== null) {
      partes.nota += alternativo - partes.genero;
      partes.genero = alternativo;
    }
    const texto = vetores ? cosseno(vetorOrigem, vetores.get(candidato.id)) : 0;
    const enredo = texto >= LIMIAR_TEXTO;
    if (!partes.entra && !enredo) continue;
    escolhidos.push({ filme: candidato, nota: partes.nota + pesoTexto * texto, texto });
  }
  escolhidos.sort(
    (a, b) =>
      b.nota - a.nota ||
      b.filme.votos - a.filme.votos ||
      b.filme.notaMedia - a.filme.notaMedia ||
      a.filme.id - b.filme.id,
  );
  return escolhidos.slice(0, LIMITE);
}

export function recomendar(origem, filmes, opcoes) {
  return pontuar(origem, filmes, opcoes).map((item) => item.filme);
}

/**
 * Resume os favoritos num perfil de gosto. O peso de cada gênero é a fração das
 * aparições dele entre os gêneros dos favoritos (os pesos somam 1); com um único
 * favorito vale 1/|gêneros|, como em `partesDaNota`.
 */
export function perfilDosFavoritos(favoritos) {
  const contagem = new Map();
  let total = 0;
  const colecoes = new Set();
  const elenco = new Set();
  const ids = new Set();
  for (const filme of favoritos ?? []) {
    if (!filme || ids.has(filme.id)) continue;
    ids.add(filme.id);
    for (const id of conjuntoGeneros(filme.generos)) {
      contagem.set(id, (contagem.get(id) ?? 0) + 1);
      total += 1;
    }
    if (filme.colecaoId != null) colecoes.add(filme.colecaoId);
    for (const pessoaId of cincoElenco(filme.elenco)) elenco.add(pessoaId);
  }
  const generos = new Map();
  for (const [id, vezes] of contagem) generos.set(id, vezes / total);
  return { ids, generos, colecoes, elenco };
}

export function partesDaNotaDoPerfil(perfil, candidato) {
  const generosCandidato = conjuntoGeneros(candidato?.generos);
  let genero = 0;
  if (perfil.generos.size > 0 && generosCandidato.length > 0) {
    let soma = 0;
    for (const id of generosCandidato) soma += perfil.generos.get(id) ?? 0;
    genero = soma / generosCandidato.length;
  }
  const mesmaColecao = candidato?.colecaoId != null && perfil.colecoes.has(candidato.colecaoId);
  const colecao = mesmaColecao ? COLECAO : 0;
  const elenco = cincoElenco(candidato?.elenco).some((id) => perfil.elenco.has(id)) ? ELENCO : 0;
  const nota = genero + colecao + elenco;
  return { genero, colecao, elenco, nota, entra: nota > 0 && (genero > 0 || mesmaColecao) };
}

/** Recomenda a partir de todos os favoritos, sem repetir nenhum deles. */
export function recomendarPeloPerfil(favoritos, filmes) {
  const perfil = perfilDosFavoritos(favoritos);
  if (perfil.ids.size === 0) return [];
  const escolhidos = [];
  for (const candidato of filmes ?? []) {
    if (perfil.ids.has(candidato?.id) || !temPoster(candidato)) continue;
    const partes = partesDaNotaDoPerfil(perfil, candidato);
    if (!partes.entra) continue;
    escolhidos.push({ filme: candidato, nota: partes.nota });
  }
  escolhidos.sort(
    (a, b) =>
      b.nota - a.nota ||
      b.filme.votos - a.filme.votos ||
      b.filme.notaMedia - a.filme.notaMedia ||
      a.filme.id - b.filme.id,
  );
  return escolhidos.slice(0, LIMITE).map((item) => item.filme);
}

/** Os gêneros que mais pesam no perfil, do maior para o menor; empate pelo menor id. */
export function generosDoPerfil(perfil, limite = 3) {
  return [...perfil.generos.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, limite)
    .map(([id]) => id);
}

export function cartazDaRecomendacao(filme) {
  return {
    id: filme.id,
    titulo: filme.titulo,
    src: urlDoPoster(filme.posterPath, "w500"),
  };
}

/**
 * Compara dois conjuntos de favoritos. A afinidade é o cosseno entre os pesos de
 * gênero dos dois perfis, de 0 a 100: 100 quando a proporção de gêneros é a mesma.
 * Os gêneros em comum vêm pelo menor peso entre os dois, do maior para o menor.
 */
export function compararGostos(favoritosA, favoritosB) {
  const a = perfilDosFavoritos(favoritosA);
  const b = perfilDosFavoritos(favoritosB);
  const emComum = [...a.ids].filter((id) => b.ids.has(id));
  let produto = 0;
  for (const [id, peso] of a.generos) produto += peso * (b.generos.get(id) ?? 0);
  const norma = (perfil) => Math.sqrt([...perfil.generos.values()].reduce((soma, peso) => soma + peso * peso, 0));
  const divisor = norma(a) * norma(b);
  const afinidade = divisor > 0 ? Math.round((100 * produto) / divisor) : 0;
  const generos = [...a.generos.keys()]
    .filter((id) => b.generos.has(id))
    .map((id) => [id, Math.min(a.generos.get(id), b.generos.get(id))])
    .sort((x, y) => y[1] - x[1] || x[0] - y[0])
    .map(([id]) => id);
  return { afinidade: Math.min(100, afinidade), emComum, generos };
}

/**
 * Recomenda o que agrada aos dois: a nota é a média geométrica das notas de cada
 * perfil, então um filme que não entra para um dos dois fica de fora. Nenhum
 * favorito de qualquer um volta como recomendação.
 */
export function recomendarParaDois(favoritosA, favoritosB, filmes) {
  const a = perfilDosFavoritos(favoritosA);
  const b = perfilDosFavoritos(favoritosB);
  if (a.ids.size === 0 || b.ids.size === 0) return [];
  const escolhidos = [];
  for (const candidato of filmes ?? []) {
    if (a.ids.has(candidato?.id) || b.ids.has(candidato?.id) || !temPoster(candidato)) continue;
    const notaA = partesDaNotaDoPerfil(a, candidato);
    const notaB = partesDaNotaDoPerfil(b, candidato);
    if (!notaA.entra || !notaB.entra) continue;
    escolhidos.push({ filme: candidato, nota: Math.sqrt(notaA.nota * notaB.nota) });
  }
  escolhidos.sort(
    (x, y) =>
      y.nota - x.nota ||
      y.filme.votos - x.filme.votos ||
      y.filme.notaMedia - x.filme.notaMedia ||
      x.filme.id - y.filme.id,
  );
  return escolhidos.slice(0, LIMITE).map((item) => item.filme);
}

/**
 * R4 — o que o candidato divide com a origem: gêneros em comum (na ordem do
 * candidato), mesma coleção e alguém dos 5 primeiros do elenco.
 */
export function motivosDaRecomendacao(origem, candidato, texto = 0) {
  const daOrigem = new Set(conjuntoGeneros(origem?.generos));
  const nomes = new Set(cincoElenco(origem?.elenco));
  return {
    enredo: texto >= LIMIAR_TEXTO,
    colecao: origem?.colecaoId != null && origem.colecaoId === candidato?.colecaoId,
    elenco: cincoElenco(candidato?.elenco).some((id) => nomes.has(id)),
    generos: conjuntoGeneros(candidato?.generos).filter((id) => daOrigem.has(id)),
  };
}

/** R4 — o mesmo, contra um perfil de favoritos: gêneros do candidato que pesam no perfil, do maior peso para o menor. */
export function motivosDoPerfil(perfil, candidato) {
  return {
    colecao: candidato?.colecaoId != null && perfil.colecoes.has(candidato.colecaoId),
    elenco: cincoElenco(candidato?.elenco).some((id) => perfil.elenco.has(id)),
    generos: conjuntoGeneros(candidato?.generos)
      .filter((id) => perfil.generos.has(id))
      .sort((a, b) => perfil.generos.get(b) - perfil.generos.get(a) || a - b),
  };
}

/**
 * R4 — texto curto para a legenda do pôster, até duas partes:
 * "Mesma coleção · Ação", "Elenco em comum · Drama", "Ação · Thriller".
 * `nomes` é um Map de id do gênero para o nome; sem nome, o gênero fica de fora.
 */
export function textoDoMotivo(motivo, nomes) {
  const partes = [];
  if (motivo?.colecao) partes.push("Mesma coleção");
  if (motivo?.enredo) partes.push("Enredo parecido");
  if (motivo?.elenco) partes.push("Elenco em comum");
  for (const id of motivo?.generos ?? []) {
    const nome = nomes?.get(id);
    if (nome) partes.push(nome);
  }
  return partes.slice(0, 2).join(" · ");
}

export function decidirRecomendacao(consulta, filmes, nomesGeneros) {
  const id = idDoFilme(typeof consulta === "string" ? consulta : "");
  if (id === null) return { status: 404, corpo: { filmes: [] } };
  const origem = (filmes ?? []).find((filme) => filme.id === id);
  if (!origem) return { status: 404, corpo: { filmes: [] } };
  const escolhidos = pontuar(origem, filmes);
  const corpo = { filmes: escolhidos.map((item) => cartazDaRecomendacao(item.filme)) };
  if (nomesGeneros) {
    corpo.motivos = Object.fromEntries(
      escolhidos.map(({ filme, texto }) => [
        filme.id,
        textoDoMotivo(motivosDaRecomendacao(origem, filme, texto), nomesGeneros),
      ]),
    );
  }
  return { status: 200, corpo };
}

export async function atenderRecomendacao(consulta, lerFilmes, lerNomesGeneros) {
  try {
    const [filmes, nomes] = await Promise.all([lerFilmes(), lerNomesGeneros ? lerNomesGeneros() : undefined]);
    return decidirRecomendacao(consulta, filmes, nomes);
  } catch {
    return { status: 500, corpo: { filmes: [] } };
  }
}

/** R4 — junta a legenda de `corpo.motivos` em cada filme da resposta. */
export function filmesComMotivo(filmes, corpo) {
  const motivos = corpo && typeof corpo.motivos === "object" && corpo.motivos !== null ? corpo.motivos : {};
  return filmes.map((filme) => {
    const motivo = motivos[filme.id];
    return typeof motivo === "string" && motivo !== "" ? { ...filme, motivo } : filme;
  });
}

export function filmeDaLinha(linha) {
  return {
    id: linha.id,
    titulo: linha.titulo,
    posterPath: linha.posterPath,
    colecaoId: linha.colecaoId,
    votos: linha.votos,
    notaMedia: linha.notaMedia,
    ...(typeof linha.sinopse === "string" ? { sinopse: linha.sinopse } : {}),
    ...(typeof linha.tituloOriginal === "string" ? { tituloOriginal: linha.tituloOriginal } : {}),
    generos: (linha.generos ?? []).map((item) => item.generoId),
    elenco: (linha.elencos ?? []).map((item) => ({
      pessoaId: item.pessoaId,
      ordem: item.ordem,
    })),
  };
}
