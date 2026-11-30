import { formatarDuracao, urlDoPoster } from "./cartaz.mjs";

function caminhoDeImagem(path, tamanho = "w1280") {
  if (typeof path !== "string" || path === "") return null;
  return urlDoPoster(path, tamanho);
}

function anoDaFicha(dataLancamento) {
  if (dataLancamento == null || dataLancamento === "") return null;
  const data = dataLancamento instanceof Date ? dataLancamento : new Date(dataLancamento);
  if (Number.isNaN(data.getTime())) return null;
  const ano = data.getUTCFullYear();
  if (!Number.isFinite(ano) || ano < 1000 || ano > 9999) return null;
  return String(ano);
}

function generosDaFicha(generos) {
  if (!Array.isArray(generos)) return [];
  const itens = [];
  for (const item of generos) {
    const nome = typeof item?.genero?.nome === "string" ? item.genero.nome.trim() : "";
    const id = Number(item?.genero?.id);
    if (!nome || !Number.isInteger(id) || id <= 0) continue;
    itens.push({ id, nome });
  }
  return itens;
}

export function formatarMedia(media) {
  if (!Number.isFinite(media)) return null;
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(media);
}

function mediaComunidadeDaFicha(entrada) {
  if (!entrada || typeof entrada !== "object") return null;
  const quantidade = Number(entrada.quantidade);
  const media = Number(entrada.media);
  if (!(quantidade > 0) || !Number.isFinite(media)) return null;
  const texto = formatarMedia(media);
  if (!texto) return null;
  return { media: texto, quantidade, valor: media };
}

function notaDoUsuarioDaFicha(nota) {
  return Number.isInteger(nota) && nota >= 1 && nota <= 5 ? nota : null;
}

function duracaoDaFicha(linha) {
  const minutos = Number(linha?.duracaoMin);
  if (!Number.isFinite(minutos) || minutos <= 0) return null;
  return formatarDuracao(minutos);
}

function dataDaFicha(dataLancamento) {
  if (dataLancamento == null || dataLancamento === "") return null;
  const data = dataLancamento instanceof Date ? dataLancamento : new Date(dataLancamento);
  if (Number.isNaN(data.getTime())) return null;
  const dia = String(data.getUTCDate()).padStart(2, "0");
  const mes = String(data.getUTCMonth() + 1).padStart(2, "0");
  const ano = data.getUTCFullYear();
  if (!Number.isFinite(ano) || ano < 1000 || ano > 9999) return null;
  return `${dia}/${mes}/${ano}`;
}

function metaDaFicha(linha) {
  const partes = [];
  const ano = anoDaFicha(linha?.dataLancamento);
  if (ano) partes.push(ano);

  const duracao = duracaoDaFicha(linha);
  if (duracao) partes.push(duracao);

  partes.push(...generosDaFicha(linha?.generos).map((genero) => genero.nome));

  return partes.join(" · ");
}

function trailerDaFicha(linha) {
  const url = typeof linha?.trailerUrl === "string" ? linha.trailerUrl.trim() : "";
  return url || null;
}

function idDoYoutube(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\./, "");
  if (host === "youtu.be") {
    const id = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    return /^[\w-]{6,}$/.test(id) ? id : null;
  }
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    if (parsed.pathname.startsWith("/embed/")) {
      const id = parsed.pathname.split("/")[2] ?? "";
      return /^[\w-]{6,}$/.test(id) ? id : null;
    }
    const id = parsed.searchParams.get("v") ?? "";
    return /^[\w-]{6,}$/.test(id) ? id : null;
  }
  return null;
}

function trailerEmbedDaFicha(linha) {
  const url = trailerDaFicha(linha);
  if (!url) return null;
  const id = idDoYoutube(url);
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

const ELENCO_PRINCIPAL = 8;

function elencoDaFicha(elencos) {
  if (!Array.isArray(elencos)) return [];
  const itens = [];
  for (const item of elencos) {
    const nome = typeof item?.pessoa?.nome === "string" ? item.pessoa.nome.trim() : "";
    if (!nome) continue;
    const personagem = typeof item?.personagem === "string" ? item.personagem.trim() : "";
    const ordem = Number(item?.ordem);
    const pessoaId = Number(item?.pessoaId);
    itens.push({
      nome,
      personagem,
      foto: caminhoDeImagem(item?.pessoa?.fotoPath, "w185"),
      ordem: Number.isFinite(ordem) ? ordem : Number.POSITIVE_INFINITY,
      pessoaId: Number.isFinite(pessoaId) ? pessoaId : Number.POSITIVE_INFINITY,
    });
  }
  itens.sort((a, b) => {
    if (a.ordem !== b.ordem) return a.ordem - b.ordem;
    return a.pessoaId - b.pessoaId;
  });
  return itens.slice(0, ELENCO_PRINCIPAL).map(({ pessoaId, nome, personagem, foto }) => ({
    pessoaId,
    nome,
    personagem,
    foto,
  }));
}

function imagensDaFicha(linha, titulo) {
  const imagens = [];
  const vistos = new Set();
  const poster = caminhoDeImagem(linha?.posterPath, "w780");
  if (poster && !vistos.has(poster)) {
    vistos.add(poster);
    imagens.push({
      src: poster,
      tipo: "poster",
      alt: titulo ? `Pôster de ${titulo}` : "Pôster do filme",
    });
  }
  const fundo = caminhoDeImagem(linha?.backdropPath, "w1280");
  if (fundo && !vistos.has(fundo)) {
    vistos.add(fundo);
    imagens.push({
      src: fundo,
      tipo: "fundo",
      alt: titulo ? `Cena de ${titulo}` : "Imagem do filme",
    });
  }
  return imagens;
}

function detalheDaFicha(linha) {
  return [duracaoDaFicha(linha), dataDaFicha(linha?.dataLancamento)].filter(Boolean).join(" · ");
}

export function fichaDoFilme(linha, avaliacao = {}) {
  const titulo = typeof linha?.titulo === "string" ? linha.titulo : "";
  const sinopse = typeof linha?.sinopse === "string" ? linha.sinopse.trim() : "";
  return {
    titulo,
    fundo: caminhoDeImagem(linha?.backdropPath) ?? caminhoDeImagem(linha?.posterPath),
    poster: caminhoDeImagem(linha?.posterPath, "w500"),
    meta: metaDaFicha(linha),
    detalhe: detalheDaFicha(linha),
    ano: anoDaFicha(linha?.dataLancamento),
    data: dataDaFicha(linha?.dataLancamento),
    duracao: duracaoDaFicha(linha),
    mediaComunidade: mediaComunidadeDaFicha(avaliacao?.mediaComunidade),
    notaDoUsuario: notaDoUsuarioDaFicha(avaliacao?.notaDoUsuario),
    generos: generosDaFicha(linha?.generos),
    sinopse,
    trailerUrl: trailerDaFicha(linha),
    trailerEmbed: trailerEmbedDaFicha(linha),
    imagens: imagensDaFicha(linha, titulo),
    elenco: elencoDaFicha(linha?.elencos),
  };
}

const ID_MAX = 2147483647;

export function idDoFilme(bruto) {
  if (typeof bruto !== "string" || !/^[1-9]\d*$/.test(bruto)) return null;
  const id = Number(bruto);
  if (!Number.isSafeInteger(id) || id > ID_MAX) return null;
  return id;
}

export function caminhoDoFilme(id) {
  return `/filme/${id}`;
}
