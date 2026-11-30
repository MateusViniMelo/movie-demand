// Descobrir pessoas — "Tinder de filmes". Lógica pura, sem banco.
import { compararGostos } from "./recomendacoes.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Id de usuário vindo do cliente: só UUID. */
export function idDePessoa(bruto) {
  return typeof bruto === "string" && UUID.test(bruto) ? bruto.toLowerCase() : null;
}

/**
 * Ordena quem pode aparecer no cartão: maior afinidade de gêneros primeiro,
 * depois mais favoritos em comum, depois o id (ordem estável).
 * `meus` e `candidato.filmes` são filmes no formato do catálogo de recomendação.
 * Candidato sem favorito fica de fora: não há o que comparar.
 */
export function ordenarCandidatos(meus, candidatos) {
  if (!Array.isArray(meus) || meus.length === 0) return [];
  return (candidatos ?? [])
    .filter((candidato) => Array.isArray(candidato?.filmes) && candidato.filmes.length > 0)
    .map((candidato) => {
      const { afinidade, emComum, generos } = compararGostos(meus, candidato.filmes);
      return { ...candidato, afinidade, emComum, generos };
    })
    .sort(
      (a, b) =>
        b.afinidade - a.afinidade || b.emComum.length - a.emComum.length || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
}

/** Há match quando eu curti e a outra pessoa já tinha me curtido. */
export function deuMatch(gostei, reciproca) {
  return gostei === true && reciproca === true;
}

/** Frase curta para o cartão a partir da afinidade (0 a 100). */
export function rotuloDaAfinidade(afinidade) {
  if (afinidade >= 85) return "Almas gêmeas do cinema";
  if (afinidade >= 65) return "Gostos muito parecidos";
  if (afinidade >= 40) return "Dá para dividir a pipoca";
  if (afinidade > 0) return "Gostos diferentes";
  return "Nada em comum ainda";
}
