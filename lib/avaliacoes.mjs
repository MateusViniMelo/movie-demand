/** Repositório em memória para testes da seam de avaliação. */
export function criarRepositorioEmMemoria() {
  /** @type {Map<string, number>} */
  const notas = new Map();
  const chave = (usuarioId, filmeId) => `${usuarioId}:${filmeId}`;
  return {
    async upsert({ usuarioId, filmeId, nota }) {
      notas.set(chave(usuarioId, filmeId), nota);
    },
    async delete({ usuarioId, filmeId }) {
      notas.delete(chave(usuarioId, filmeId));
    },
    async findNota({ usuarioId, filmeId }) {
      const valor = notas.get(chave(usuarioId, filmeId));
      return valor === undefined ? null : valor;
    },
    async agregar(filmeId) {
      let soma = 0;
      let quantidade = 0;
      const sufixo = `:${filmeId}`;
      for (const [k, nota] of notas) {
        if (k.slice(k.lastIndexOf(":")) === sufixo) {
          soma += nota;
          quantidade += 1;
        }
      }
      return { soma, quantidade };
    },
  };
}

function notaInteiraValida(nota) {
  return Number.isInteger(nota) && nota >= 1 && nota <= 5;
}

function filmeIdValido(filmeId) {
  return Number.isSafeInteger(filmeId) && filmeId > 0;
}

/** Grava ou atualiza a nota de uma pessoa autenticada (1–5). */
export async function gravarAvaliacao(repo, { usuarioId, filmeId, nota }) {
  if (!usuarioId) return { ok: false, erro: "Entre na sua conta para avaliar." };
  if (!filmeIdValido(filmeId)) return { ok: false, erro: "Filme inválido." };
  if (!notaInteiraValida(nota)) return { ok: false, erro: "Nota inválida." };
  await repo.upsert({ usuarioId, filmeId, nota });
  return { ok: true, nota };
}

/** Remove a nota da pessoa autenticada. */
export async function removerAvaliacao(repo, { usuarioId, filmeId }) {
  if (!usuarioId) return { ok: false, erro: "Entre na sua conta para avaliar." };
  if (!filmeIdValido(filmeId)) return { ok: false, erro: "Filme inválido." };
  await repo.delete({ usuarioId, filmeId });
  return { ok: true };
}

/** Nota da pessoa no filme, ou null se ausente / sem sessão. */
export async function lerNotaDoUsuario(repo, { usuarioId, filmeId }) {
  if (!usuarioId || !filmeIdValido(filmeId)) return null;
  return repo.findNota({ usuarioId, filmeId });
}

/**
 * Média aritmética e contagem das avaliações do filme.
 * Sem avaliações → null (não inventa média zero).
 */
export async function lerMediaDoFilme(repo, { filmeId }) {
  if (!filmeIdValido(filmeId)) return null;
  const { soma, quantidade } = await repo.agregar(filmeId);
  if (quantidade === 0) return null;
  return { media: soma / quantidade, quantidade };
}

/**
 * Helper de UI otimista (não faz parte da seam de persistência).
 * Recalcula a média da comunidade após gravar/alterar/remover a nota da pessoa.
 * `anterior` é o agregado numérico atual (ou null).
 */
export function mediaAposAvaliacao(anterior, { notaAnterior, notaNova }) {
  const quantidade = anterior?.quantidade ?? 0;
  const soma = anterior ? anterior.media * quantidade : 0;
  const tinha = Number.isInteger(notaAnterior) && notaAnterior >= 1 && notaAnterior <= 5;
  const nova = Number.isInteger(notaNova) && notaNova >= 1 && notaNova <= 5;

  let somaNova = soma;
  let quantidadeNova = quantidade;
  if (tinha) {
    somaNova -= notaAnterior;
    quantidadeNova -= 1;
  }
  if (nova) {
    somaNova += notaNova;
    quantidadeNova += 1;
  }
  if (quantidadeNova <= 0) return null;
  return { media: somaNova / quantidadeNova, quantidade: quantidadeNova };
}