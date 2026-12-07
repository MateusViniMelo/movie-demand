# Cineverso — MVP e recomendações para o Tema 10

**Disciplina:** Redes Multimídia (EN05228), UFPA
**Tema 10:** Sistemas de Informação Multimídia sob Demanda e Personalização de Conteúdo
**Objetivo do tema:** investigar sistemas que entregam conteúdo conforme solicitação, perfil ou contexto.
**Implementação mínima pedida:** protótipo de catálogo, busca ou recomendação de conteúdo multimídia.
**Métricas sugeridas:** tempo de resposta, precisão, qualidade da recomendação, usabilidade.

Este documento parte do que já existe em `movie-demand`. Ele define o recorte do MVP, liga cada conceito do tema ao código e diz o que falta para fechar a avaliação.

---

## 1. Resumo

O Cineverso já cobre as três frentes da implementação mínima: **catálogo**, **busca** e **recomendação**. Faltam as medições. O MVP proposto aqui não pede tela nova. Ele pede três coisas:

1. **Instrumentar** o tempo de resposta das rotas de busca e de recomendação.
2. **Medir a qualidade** da busca (precisão@k) e da recomendação (precisão@k, cobertura, diversidade) com um gabarito pequeno.
3. **Comparar** PostgreSQL puro com PostgreSQL + Redis, como já descreve `.specs/experimento/experimento.md`.

Com isso, cada métrica do enunciado ganha um número medido no próprio app.

---

## 2. O que já existe (estado atual)

| Área | O que faz | Onde está |
| --- | --- | --- |
| Catálogo | Filmes do TMDB gravados no PostgreSQL pelo seed (gêneros, coleção, elenco, trailer, imagens, listas) | `data/tmdb`, `prisma/schema.prisma`, `prisma/seed.mjs` |
| Vitrine (home) | Carrossel de Populares e fileiras Novidades, Mais bem avaliados e Em Cartaz | `app/page.tsx`, `lib/vitrine.ts` |
| Ficha do filme | Still, meta, sinopse, elenco, trailer embutido, carrossel de imagens, recomendações; nota da comunidade (1–5), não média TMDB | `app/filme/[id]/page.tsx`, `lib/avaliacoes.mjs` |
| Avaliações | Pessoa autenticada grava/altera/remove nota inteira 1–5; média só com pelo menos uma avaliação | `lib/avaliacoes.mjs`, `lib/avaliacoes-db.ts` |
| Busca textual | Full-text do PostgreSQL (`to_tsvector('portuguese', …)`) em título, título original e sinopse; prefixo no último termo; 5 no topo, 10 por página | `lib/busca.mjs`, `lib/busca-db.ts`, `app/api/busca/route.ts`, `app/busca/page.tsx` |
| Recomendação por item | Para um filme, até 12 parecidos por gênero, coleção e elenco | `lib/recomendacoes.mjs` (`recomendar`), `app/api/recomendacoes/route.ts` |
| Contexto implícito | O último clique numa fileira fica no `localStorage` e a home mostra "Recomendações" para ele | `CHAVE_RECOMENDACAO`, `components/recomendacoes.tsx` |
| Conta e favoritos | Cadastro, login com sessão em cookie, favoritos por usuário | `lib/conta.mjs`, `lib/sessao.ts`, `lib/favoritos-db.ts` |
| Recomendação por perfil | Perfil de gosto a partir de todos os favoritos e gêneros que mais pesam | `recomendarPeloPerfil`, `app/perfil` |
| Comparação de gostos | Link público de favoritos; afinidade (cosseno dos gêneros) e "para os dois" (média geométrica) | `compararGostos`, `recomendarParaDois`, `app/favoritos/[token]` |
| Infra de cache | Redis 8 no Compose e cliente pronto; nenhuma tela usa | `docker-compose.yml`, `lib/redis.ts` |
| SEO | Sitemap, robots, canônica, Open Graph | `app/sitemap.ts`, `app/robots.ts`, `lib/seo.mjs` |
| Testes | `node:test` sobre a lógica pura e contratos | `tests/` |

**Recorte de dados:** quatro listas do TMDB com 20 filmes cada (`popular`, `top_rated`, `now_playing`, `upcoming`), mais o top 10 populares por gênero; o pool durável tem cerca de 173 fichas (inclui títulos que saíram de cartaz e os únicos do top por gênero).

### 2.1. Como a recomendação pontua hoje

Para uma origem *o* e um candidato *c*:

```
nota(o, c) = gênero + coleção + elenco

gênero  = Σ_{g ∈ G(c) ∩ G(o)} (1/|G(o)|) / |G(c)|    (0 a 1)
coleção = 0,30 se os dois são da mesma coleção
elenco  = 0,15 se dividem alguém dos 5 primeiros do elenco
```

O candidato só entra se `gênero > 0` ou se for da mesma coleção. O desempate segue a nota de similaridade e o `id`. No perfil, o peso de cada gênero é a fração dele entre os favoritos (os pesos somam 1).

É uma **filtragem baseada em conteúdo**, sobre metadados. Ela é explicável e não sofre de *cold start* de item. Os limites estão na seção 6.

---

## 3. Conceitos do tema ligados ao código

| Conceito | Como aparece no Cineverso |
| --- | --- |
| **VoD (vídeo sob demanda)** | O usuário escolhe o que ver e quando. A ficha entrega o trailer sob pedido (embed do YouTube vindo de `trailerUrl`). Não há streaming próprio; o vídeo vem de CDN de terceiros. |
| **Metadados** | Título, sinopse, gêneros, coleção, elenco, datas, idiomas, países, imagens. Normalizados em tabelas (`filme_generos`, `elenco`, `colecoes`). A nota na ficha é avaliação da comunidade (1–5), não média importada do TMDB. |
| **Indexação** | Vetor `tsvector` com dicionário `portuguese` (stemming e stopwords). Chaves primárias e únicas nas junções. |
| **Busca / recuperação** | Consulta `tsquery` com prefixo, ordenada por relevância e paginada. |
| **Recomendação** | Por item (ficha), por contexto (último clique) e por perfil (favoritos). |
| **Personalização** | Perfil de gosto, gêneros do perfil, afinidade entre duas pessoas e lista "para os dois". |
| **Cache** | Redis previsto entre Next.js e PostgreSQL (experimento). |

---

## 4. MVP proposto

O MVP fecha o tema com **medição**. Cada item abaixo é pequeno e usa código que já existe.

### 4.1. Escopo

| # | Entrega | Métrica do enunciado | Esforço |
| --- | --- | --- | --- |
| M1 | Cabeçalho `Server-Timing` e log de duração nas rotas `/api/busca` e `/api/recomendacoes` | Tempo de resposta | Baixo |
| M2 | Cache Redis (cache-aside) atrás de uma variável `CACHE=on/off` nas leituras de recomendação, busca, ficha e listas | Tempo de resposta | Médio |
| M3 | Script k6 para os cenários C1 a C4 + busca + recomendação, com e sem cache | Tempo de resposta, throughput | Baixo |
| M4 | Gabarito de busca: 15 consultas com os filmes relevantes marcados | Precisão | Baixo |
| M5 | Avaliação offline da recomendação: precisão@k, cobertura e diversidade | Qualidade da recomendação | Médio |
| M6 | Teste de usabilidade com 5 pessoas: 4 tarefas + questionário SUS | Usabilidade | Baixo |
| M7 | Página `/experimento` (opcional) com a tabela de resultados | Apresentação | Médio |

Fica **fora** do MVP: streaming próprio (HLS/DASH), filtragem colaborativa e busca por metadados com filtros. Esses itens estão na seção 6.

### 4.2. M1 — Tempo de resposta no servidor

Medir em volta da consulta e devolver no cabeçalho. O DevTools e o k6 leem o `Server-Timing` sem código extra.

```ts
// app/api/recomendacoes/route.ts
export async function GET(request: Request) {
  const inicio = performance.now();
  const filme = new URL(request.url).searchParams.get("filme") ?? "";
  const resultado = await carregarRecomendacoes(filme);
  const ms = (performance.now() - inicio).toFixed(1);
  return Response.json(resultado.corpo, {
    status: resultado.status,
    headers: { ...cabecalhoDaApi(), "Server-Timing": `rec;dur=${ms}` },
  });
}
```

O mesmo vale para `/api/busca` (`busca;dur=…`). Ao ligar o cache, acrescentar `cache;desc="hit"` ou `"miss"`.

### 4.3. M2 — Cache Redis (cache-aside)

`lerCatalogo()` em `lib/recomendacoes-db.ts` lê o catálogo inteiro (filmes + gêneros + elenco) a cada pedido. É o alvo mais claro: o resultado só muda quando o seed roda.

```ts
// lib/cache.ts
import { redis } from "@/lib/redis";

const LIGADO = process.env.CACHE === "on";

export async function emCache<T>(chave: string, ttl: number, ler: () => Promise<T>): Promise<T> {
  if (!LIGADO) return ler();
  if (!redis.isOpen) await redis.connect();
  const guardado = await redis.get(chave);
  if (guardado) return JSON.parse(guardado) as T;      // HIT
  const valor = await ler();                            // MISS
  await redis.set(chave, JSON.stringify(valor), { EX: ttl });
  return valor;
}
```

Chaves sugeridas:

| Chave | Conteúdo | TTL |
| --- | --- | --- |
| `cat:v1` | catálogo usado pela recomendação | 24 h (o seed apaga com `DEL`) |
| `rec:v1:{filmeId}` | resposta de `/api/recomendacoes` | 24 h |
| `busca:v1:{texto}:{pagina}:{tamanho}` | resposta de `/api/busca` | 10 min |
| `filme:v1:{id}` | ficha (C1/C2) | 24 h |
| `lista:v1:{slug}` | lista da home (C4) | 1 h |

Favoritos e perfil **não** entram no cache: mudam a cada clique e são por usuário. O `v1` da chave permite invalidar tudo trocando a versão.

**Atenção:** `JSON.stringify` não aceita `BigInt` (`receita`). Converter para string antes de gravar a ficha.

### 4.4. M3 — Carga com k6

```js
// bench/catalogo.k6.js
import http from "k6/http";
import { check } from "k6";

export const options = {
  scenarios: {
    leve:  { executor: "constant-vus", vus: 10, duration: "1m" },
    medio: { executor: "constant-vus", vus: 50, duration: "1m", startTime: "1m10s" },
  },
};

const IDS = [/* ids do seed */];
const TERMOS = ["guerra", "amor", "vingador", "espaço", "família"];

export default function () {
  const id = IDS[Math.floor(Math.random() * IDS.length)];
  const termo = TERMOS[Math.floor(Math.random() * TERMOS.length)];
  check(http.get(`${__ENV.BASE}/api/recomendacoes?filme=${id}`), { "rec 200": (r) => r.status === 200 });
  check(http.get(`${__ENV.BASE}/api/busca?q=${termo}&tamanho=10`), { "busca 200": (r) => r.status === 200 });
}
```

Rodar com `CACHE=off` e com `CACHE=on`. No `on`, separar a **rodada fria** (cache vazio, `FLUSHDB` antes) da **rodada quente**. Registrar média, mediana, P95 e throughput, como na seção 8 do experimento.

Cuidados para a comparação ser justa:

- Mesma máquina, mesmo seed e `next build && next start` (nunca `next dev`).
- Aquecer o servidor 30 s antes de medir.
- Repetir cada rodada 3 vezes e usar a mediana das rodadas.
- Ler o hit rate com `redis-cli INFO stats` (`keyspace_hits` e `keyspace_misses`).

### 4.5. M4 — Precisão da busca

Montar `bench/gabarito-busca.json` com 15 necessidades de informação e os ids relevantes, escolhidos à mão por duas pessoas do grupo. Na divergência, a terceira decide.

```json
[
  { "consulta": "vingadores", "relevantes": [299534, 24428] },
  { "consulta": "animação família", "relevantes": [/* … */] }
]
```

Métricas:

```
Precisão@k   = |relevantes ∩ top-k| / k
Revocação@k  = |relevantes ∩ top-k| / |relevantes|
MRR          = média de 1/posição do primeiro relevante
```

Usar k = 5 (o que o topo mostra) e k = 10 (uma página). Incluir consultas com erro de digitação ("vingadoress") e com termo em inglês: elas mostram o limite do full-text e justificam a seção 6.

### 4.6. M5 — Qualidade da recomendação

Sem histórico real de usuários, a avaliação é **offline** e usa dois sinais objetivos do TMDB como proxy:

1. **Mesma coleção** (sequências): se *o* tem coleção, os outros filmes dela devem aparecer no topo.
2. **Lista "similar"/"recommendations" do TMDB**: baixar uma vez para os filmes do recorte e usar como gabarito externo.

Métricas por filme de origem, depois a média:

| Métrica | Definição | Leitura |
| --- | --- | --- |
| Precisão@k | relevantes no top-k / k | Acerto |
| nDCG@k | ganho descontado pela posição | Ordem |
| Cobertura de catálogo | filmes distintos recomendados / total | Evita sempre os mesmos |
| Diversidade intra-lista | 1 − média da similaridade de gêneros entre pares da lista | Evita lista monótona |
| Popularidade média | média de `popularidade` dos recomendados | Viés de popularidade |

**Linha de base:** comparar com "os 12 mais populares do mesmo primeiro gênero". Se o algoritmo atual não ganhar dessa base, vale ajustar os pesos.

**Teste de pesos:** variar `COLECAO` (0,1 a 0,5) e `ELENCO` (0 a 0,3) e registrar precisão e diversidade. O ganho em uma costuma custar a outra; o gráfico dessa troca é um bom resultado para o seminário.

Também dá para fazer uma avaliação humana curta: 5 pessoas dão nota de 1 a 5 à lista de 5 filmes de origem.

### 4.7. M6 — Usabilidade

Teste moderado com 5 participantes (pega a maior parte dos problemas graves):

| Tarefa | Sucesso quando |
| --- | --- |
| T1. Encontrar um filme pelo nome | Abre a ficha certa |
| T2. Assistir ao trailer de um filme de ação | Trailer toca |
| T3. Favoritar 3 filmes e achar recomendações para você | Chega em `/perfil` e vê a lista |
| T4. Comparar seus gostos com um colega pelo link | Vê a afinidade |

Medir taxa de sucesso, tempo por tarefa e número de erros. No fim, aplicar o **SUS** (10 perguntas, nota de 0 a 100; acima de 68 é a média do mercado).

### 4.8. Tabela final de resultados

| Métrica | Como medir | Meta do MVP |
| --- | --- | --- |
| Tempo de resposta (P95) — recomendação, sem cache | k6 | Registrar |
| Tempo de resposta (P95) — recomendação, cache quente | k6 | < 50% do sem cache |
| Hit rate | `INFO stats` | > 90% na rodada quente |
| Throughput | k6 | Registrar nos dois cenários |
| Precisão@5 da busca | gabarito M4 | ≥ 0,6 |
| MRR da busca | gabarito M4 | ≥ 0,7 |
| Precisão@12 da recomendação | gabarito TMDB/coleção | Acima da linha de base |
| Cobertura do catálogo | M5 | ≥ 60% |
| SUS | questionário M6 | ≥ 68 |

As metas são referências para a discussão. O trabalho reporta o valor medido, mesmo abaixo da meta.

---

## 5. Roteiro de execução

| Etapa | Entregas | Pronto quando |
| --- | --- | --- |
| 1 | M1 | `Server-Timing` aparece no DevTools nas duas rotas |
| 2 | M2 | `CACHE=on` mostra `hit` na segunda chamada; `CACHE=off` não toca o Redis |
| 3 | M3 | Tabela da seção 10.1 do experimento preenchida |
| 4 | M4 + M5 | Scripts em `bench/` imprimem as métricas; resultados em `docs/resultados.md` |
| 5 | M6 | Planilha com tempos, erros e SUS das 5 pessoas |
| 6 | Seminário | Slides com arquitetura, fórmula da nota, tabelas e gráfico da troca precisão × diversidade |

Os scripts M4 e M5 podem reutilizar `recomendar()` e `textoDaBusca()` direto, porque são funções puras em `.mjs`. Rodam com `node bench/avaliar-recomendacao.mjs` sem subir o Next.

---

## 5.1. Jornada — onde estamos

| Etapa | Estado | O que foi feito |
| --- | --- | --- |
| M1 | ✅ Feito | `lib/medicao.ts` (`medirRota`) põe `Server-Timing: <rota>;dur=<ms>, cache;desc="hit\|miss\|off\|erro"` em `/api/busca`, `/api/recomendacoes`, `/api/filme/[id]` e `/api/listas`, e escreve `[medicao] …` no log |
| M2 | ✅ Feito | `lib/cache.ts` (`emCache`, cache-aside com TTL e chave versionada `v1:`). Ligado em `lerCatalogo` (recomendação), `buscarFilmes`, `carregarFilme` e `carregarVitrine`. `CACHE=on` liga; se o Redis cair, a resposta vem do Postgres |
| M3 | ✅ Feito | 6 rodadas (sem cache, Redis frio, Redis quente × 10 e 50 VUs). Redução média de 57% a 83%; hit rate 99,8%. Ver [resultados.md](resultados.md) |
| M4 | ✅ Feito | Busca: precisão 0,73, MRR 0,78, acerto no topo 5 em 81% das consultas. Nome: perfeito; erro de digitação e sem acento: zero. `bench/avaliar-busca.mjs` |
| M5 | ✅ Feito | Recomendação: R@12 0,85 e MRR 0,65 contra 0,43 e 0,14 da linha de base; cobertura 100%. Falha em Batman (metadados). `bench/avaliar-recomendacao.mjs` |
| M6 | 🟡 Pronto para aplicar | Protocolo, 5 tarefas, roteiro, folha de observação e SUS em [m6-usabilidade.md](m6-usabilidade.md). Planilhas e cálculo em `bench/usabilidade/`. Falta aplicar com 5 pessoas |
| M7 | ⏳ Opcional | — |
| R3 | ✅ Feito | Busca sem acento + aproximada por trigramas. MRR 0,78 → 0,97; acerto no topo 5: 81% → 100%. Ver [resultados.md](resultados.md) |
| R4 | ✅ Feito | Legenda "por que recomendamos" embaixo de cada pôster (ficha, home e Meu perfil): "Mesma coleção · Elenco em comum", "Drama · Crime". Até 2 motivos, coleção e elenco primeiro |
| R7 | ✅ Feito | Híbrido metadados + enredo (TF-IDF de título e sinopse, peso 0,5). MRR 0,65 → 0,81, nDCG 0,64 → 0,74. Batman só sobe de 0/2 para 1/2: a regra de gênero penaliza filmes com muitos gêneros. Ver [resultados.md](resultados.md) |
| Gênero | ✅ Testado | Atual × Jaccard × cosseno. Nenhuma resolve Batman: os gêneros dos dois filmes quase não se cruzam. Mantida a regra atual com enredo 0,5 (melhor MRR). Opção `regraGenero` para o experimento |
| Descobrir | ✅ Feito | "Tinder de filmes": cartões de pessoas ordenados pela afinidade dos favoritos; Curtir/Passar (botões, ← →, arrastar); match quando as duas curtem. Ver seção 6.4 |

Rotas novas, só para medir os cenários do experimento: `/api/filme/{id}` (C1/C2, ficha com gêneros e elenco) e `/api/listas` (C4, listas da home). C3 (filmes por gênero) ainda não tem tela no app e ficou de fora.

**Primeira leitura com `curl`** (máquina local, uma chamada cada, ainda não é resultado):

| Rota | Sem cache (2ª chamada) | Cache quente |
| --- | ---: | ---: |
| `/api/listas` | 15,0 ms | 2,8 ms |
| `/api/filme/155` | 7,7 ms | 2,3 ms |
| `/api/recomendacoes?filme=155` | 14,0 ms | 5,5 ms |
| `/api/busca?q=guerra` | 15,6 ms | 1,5 ms |

### Como rodar o M3

1. Sem k6 instalado, use o Docker (a pasta `bench` precisa ser montada pelo caminho absoluto):
   `docker run --rm -v "E:/Projetos/TCKUBIRIM/movie-demand/bench:/bench" grafana/k6 run -e BASE=http://host.docker.internal:3000 -e RESULTADOS=/bench/resultados -e CENARIO=pg /bench/catalogo.k6.js`
2. Subir a base e gerar o build: `npm run db:up`, `npm run db:seed`, `npm run build`.
3. **Rodada sem cache:** em um terminal `CACHE=off npm start`; no outro `k6 run -e CENARIO=pg bench/catalogo.k6.js`.
4. Parar o servidor. `npm run cache:limpar`.
5. **Rodada fria:** `CACHE=on npm start`; `k6 run -e CENARIO=redis-frio bench/catalogo.k6.js`.
6. **Rodada quente** (sem limpar): `k6 run -e CENARIO=redis-quente bench/catalogo.k6.js`.
7. Repetir com `-e VUS=50`. Depois `node bench/tabela.mjs` imprime a tabela Markdown para colar em `docs/resultados.md`.
8. `npm run cache:stats` mostra `keyspace_hits` e `keyspace_misses` do Redis.

No PowerShell, a variável vai antes assim: `$env:CACHE="on"; npm start`.

---

## 6. Recomendações de evolução

Ordenadas por ganho para o tema dividido pelo esforço.

### 6.1. Curto prazo (cabem no prazo do seminário)

1. **Cache do catálogo em memória além do Redis.** `lerCatalogo()` é idêntico para todos. Um `Map` no processo com TTL já corta a maior parte da latência e vira um terceiro cenário do experimento (sem cache × Redis × memória). Bom para discutir latência de rede até o Redis.
2. **Índice GIN no vetor de busca.** Hoje o `to_tsvector` é calculado em cada consulta. Uma coluna gerada com índice GIN deixa a busca estável quando o catálogo crescer:
   ```sql
   ALTER TABLE filmes ADD COLUMN busca tsvector
     GENERATED ALWAYS AS (to_tsvector('portuguese', titulo || ' ' || titulo_original || ' ' || sinopse)) STORED;
   CREATE INDEX filmes_busca_gin ON filmes USING GIN (busca);
   ```
   Medir com `EXPLAIN ANALYZE` antes e depois. Com ~70 filmes a diferença é pequena; com as 5.000 fichas sintéticas do roadmap, aparece.
3. ✅ **Tolerância a erro de digitação** (feito, ver resultados). Extensão `pg_trgm` com `similarity(titulo, $1)` como plano B quando o full-text volta vazio, e `unaccent` para "acao" achar "ação".
4. ✅ **Explicar a recomendação** (feito). A nota já é separada em partes (`partesDaNota`). Mostrar "Mesmo gênero: Ação · Mesma coleção" embaixo do pôster custa pouco e melhora a confiança e o SUS.
5. **Busca por metadados (filtros).** Gênero, década, duração e nota mínima em `/busca`. Já está no roadmap e liga direto o conceito de "metadados" do tema à recuperação.

### 6.2. Médio prazo

6. **Usar o histórico de cliques, não só o último.** Guardar os últimos N filmes vistos (sessão ou `localStorage`) e montar o perfil com decaimento por tempo. Aproxima a recomendação por contexto da recomendação por perfil, sem exigir login.
7. ✅ **Similaridade por texto da sinopse** (feito com TF-IDF). TF-IDF ou embeddings (`pgvector`) da sinopse como quarto termo da nota. Resolve filmes com gêneros genéricos, como "Drama".
8. **Filtragem colaborativa simples.** Com favoritos de vários usuários: "quem favoritou X também favoritou Y" (co-ocorrência). Combinar com a nota de conteúdo num modelo **híbrido** e comparar com a versão atual na mesma avaliação offline.
9. **Re-rank por diversidade (MMR).** Depois de pontuar, escolher cada próximo item penalizando os parecidos com os já escolhidos. Ataca a métrica de diversidade sem perder muita precisão.
10. **Invalidação de cache por evento.** O seed publica uma versão nova (`cat:v2`) em vez de depender do TTL. Discute coerência × desempenho.

### 6.3. Longo prazo (para o lado "Redes")

11. **Streaming adaptativo próprio.** Empacotar alguns trailers de domínio público em HLS com várias taxas (ffmpeg) e tocar com `hls.js`. Permite medir *startup delay*, trocas de bitrate e *rebuffering* com a rede limitada no DevTools.
12. **CDN e cache HTTP.** `Cache-Control: s-maxage` nas rotas públicas e medir o efeito do edge da Vercel contra o Redis. Separa o cache de aplicação do cache de rede.
13. **Teste A/B da recomendação.** Duas variantes de pesos e a taxa de clique na fileira como métrica online.

---

### 6.4. Descobrir pessoas ("Tinder de filmes") — feito

**Personalização entre pessoas:** em vez de recomendar filmes para uma pessoa, o sistema recomenda **pessoas** com gosto parecido, usando os mesmos metadados (gêneros dos favoritos).

| Parte | Onde |
| --- | --- |
| Opt-in "Aparecer no Descobrir" (desligado por padrão) e tabela `curtidas` | `prisma/schema.prisma`, migração `20261128190000_descobrir_pessoas` |
| Ordem dos cartões: afinidade (cosseno dos gêneros) → favoritos em comum | `lib/match.mjs` (`ordenarCandidatos`), testes em `tests/match.test.mjs` |
| Próximo cartão, curtida, matches | `lib/match-db.ts`, `lib/acoes-match.ts` |
| Telas | `/descobrir` (cartão), `/matches` (lista), `/matches/{id}` (afinidade, "para assistirem juntos", favoritos) e a seção no `/perfil` |

**Regras**
- Só vê e só aparece quem ligou o Descobrir. O cartão mostra nome e favoritos; o e-mail nunca.
- Curtir ou passar fica gravado, e a pessoa não volta. **Match** = as duas curtiram.
- `/matches/{id}` só existe se houver match (404 caso contrário), para não revelar quem está no Descobrir.

**Dados de demonstração:** `npm run db:seed:pessoas -- seu@email` cria 20 personas fictícias (`@demo.cineverso.test`), cada uma com 3 a 6 favoritos de um estilo (máfia, heróis, animação, terror, romance, anime, ficção, comédia, Batman/DC, ecléticos…), o que gera afinidades variadas. 1 a cada 3 (7 de 20) já curte a conta indicada, para dar match ao curtir de volta. Para remover: `node prisma/seed-pessoas.mjs --remover`.

**Para o seminário:** dá para medir a qualidade do "match" como no M5, perguntando se o perfil com maior afinidade era mesmo o que a pessoa curtiria. E a taxa de match (matches ÷ curtidas) serve como métrica online.

## 7. Riscos e limitações

- **Catálogo pequeno** (~70 filmes): as latências absolutas ficam baixas e o ganho do cache pode ficar dentro do ruído. Rodar também com as fichas sintéticas, se houver tempo.
- **Gabarito proxy:** a lista do TMDB e a coleção não são o gosto real de uma pessoa. Dizer isso na apresentação.
- **Redis local × Upstash:** no Compose o Redis está na mesma máquina; na Vercel com Upstash há uma ida pela rede. Os números dos dois ambientes não se comparam direto.
- **Trailers externos:** o VoD depende do YouTube. O sistema controla o catálogo e a recomendação, não a entrega do vídeo.
- **Privacidade:** o perfil usa só favoritos e o último clique, guardados no banco ou no navegador. O link público mostra os favoritos de quem compartilhou; deixar isso claro na tela.

---

## 8. Como rodar

Ver o [README da raiz](../README.md). Em resumo:

```bash
npm install
npm run db:up
npx prisma migrate dev
npm run db:seed
npm run build && npm start   # medir sempre em build de produção
```

Depois de implementar M2: `CACHE=on npm start` liga o cache e `CACHE=off npm start` desliga.

---

## 9. Referências

- Ricci, F.; Rokach, L.; Shapira, B. *Recommender Systems Handbook*. Springer.
- Manning, C.; Raghavan, P.; Schütze, H. *Introduction to Information Retrieval*. Cambridge University Press (precisão, revocação, MRR, nDCG).
- Brooke, J. *SUS: A quick and dirty usability scale* (1996).
- PostgreSQL — *Full Text Search* e *pg_trgm*.
- Redis — padrão *cache-aside*.
- Grafana k6 — documentação de cenários e métricas.
- The Movie Database (TMDB) API.
- `.specs/experimento/experimento.md` deste repositório (experimento de cache).
