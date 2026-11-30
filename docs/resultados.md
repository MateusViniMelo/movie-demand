# Resultados — M3: PostgreSQL × PostgreSQL + Redis

**Data:** 28/11/2026 · **Ambiente:** máquina local (Windows 11), `next start` (build de produção), PostgreSQL 17 e Redis 8 no Docker Compose, k6 na imagem `grafana/k6`.
**Carga:** 1 minuto por rodada. Cada iteração faz 4 pedidos em sequência: ficha (C1/C2), listas (C4), recomendação (REC) e busca (BUSCA). Roda com 10 e com 50 usuários virtuais (VUs).
**Dados brutos:** `bench/resultados/*.json`. A tabela completa sai de `node bench/tabela.mjs`.

## 1. Latência média (ms), vista pelo k6

| Operação | VUs | PostgreSQL | Redis quente | Redução |
| --- | ---: | ---: | ---: | ---: |
| C1/C2 — ficha com elenco | 10 | 57,7 | 11,9 | **79%** |
| C4 — listas da home | 10 | 72,7 | 15,6 | **79%** |
| REC — recomendação | 10 | 49,7 | 21,4 | **57%** |
| BUSCA — busca textual | 10 | 51,6 | 17,4 | **66%** |
| C1/C2 — ficha com elenco | 50 | 265,8 | 49,7 | **81%** |
| C4 — listas da home | 50 | 406,2 | 68,3 | **83%** |
| REC — recomendação | 50 | 438,5 | 115,1 | **74%** |
| BUSCA — busca textual | 50 | 366,1 | 95,3 | **74%** |

`Redução = (L_PostgreSQL − L_Redis) / L_PostgreSQL × 100`

## 2. P95 (ms) e throughput

| Cenário | VUs | P95 C1/C2 | P95 C4 | P95 REC | P95 BUSCA | Throughput (iterações/s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| PostgreSQL | 10 | 75,2 | 93,4 | 69,1 | 67,0 | 42,9 |
| Redis frio | 10 | 21,2 | 24,9 | 32,7 | 29,5 | 147,5 |
| Redis quente | 10 | 18,7 | 24,3 | 31,5 | 28,1 | 148,6 |
| PostgreSQL | 50 | 411,2 | 673,5 | 601,3 | 544,9 | 33,7 |
| Redis frio | 50 | 84,8 | 109,5 | 140,7 | 138,2 | 164,9 |
| Redis quente | 50 | 82,3 | 119,1 | 183,6 | 160,4 | 151,5 |

Cada iteração faz 4 pedidos, então o total de pedidos por segundo é 4 vezes a última coluna.

**Hit rate do Redis:** 76.402 hits e 136 misses no total, ou **99,8%**. Na rodada fria ficou em 99,7%: o cache esquenta nos primeiros segundos, porque os 72 filmes e os 10 termos se repetem.

## 3. Leitura dos resultados

1. **A hipótese se confirma neste ambiente.** O cache reduziu a latência média de 57% a 83% em todas as operações.
2. **O ganho cresce com a carga.** Com 50 VUs, o PostgreSQL satura: o throughput **cai** de 42,9 para 33,7 iterações/s e a latência média sobe 5 a 9 vezes. Com Redis, o throughput sobe para cerca de 150 e se mantém. Ou seja, o cache tira a fila do banco.
3. **A recomendação ganha menos.** O Redis devolve o catálogo inteiro, mas a nota de cada candidato continua sendo calculada a cada pedido (REC tem 12,4 ms de servidor com cache, contra 5 a 8 ms das outras). Guardar a resposta pronta por filme (`rec:{id}`) atacaria esse resto.
4. **Frio × quente quase não difere** neste teste, pelo motivo do hit rate acima. Um teste frio de verdade mediria só os primeiros pedidos ou usaria um catálogo muito maior.
5. **Com 50 VUs, o tempo no servidor é cerca de metade do total.** O resto é fila no Node e rede até o container. O Redis não resolve isso; mais instâncias ou cache HTTP resolveriam (recomendação R12).

## 4. Limitações

- **Uma execução por cenário.** O plano pedia 3 repetições, com a mediana delas. Os números devem ser lidos como tendência, não como valor definitivo.
- **Tudo na mesma máquina.** Rede local quase sem latência. Com Upstash e Vercel, cada ida ao Redis atravessa a internet e o ganho tende a ser menor nas consultas leves.
- **Catálogo pequeno** (72 filmes) e consultas repetidas, o que favorece o cache.
- **C3** (filmes por gênero) não foi medido: o app ainda não tem essa consulta.

---

# Resultados — M4: precisão da busca textual

**Script:** `node bench/avaliar-busca.mjs` · **Gabarito:** `bench/gabarito-busca.json` (16 consultas, rascunho a revisar em grupo).
A avaliação chama a mesma função da rota `/api/busca` (`executarBusca`), direto no PostgreSQL, e pede a página 1 com 10 resultados.

| Grupo | Consultas | Precisão | P@5 | R@10 | Acerto@5 | MRR | Tempo médio (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Todas** | 16 | **0,73** | 0,28 | **0,67** | **0,81** | **0,78** | 11,2 |
| Item conhecido | 4 | 1,00 | 0,35 | 1,00 | 1,00 | 1,00 | 13,7 |
| Título em inglês | 1 | 1,00 | 0,40 | 1,00 | 1,00 | 1,00 | 13,6 |
| Tema | 9 | 0,75 | 0,29 | 0,63 | 0,89 | 0,83 | 11,3 |
| Erro de digitação | 1 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 4,6 |
| Sem acento | 1 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 4,8 |

- **Precisão** = relevantes devolvidos ÷ devolvidos. Uma consulta sem resultado conta 0.
- **P@5** tem teto abaixo de 1, porque a maioria das consultas tem só 1 a 3 relevantes. Por isso Precisão, R@10 e MRR dizem mais.

**Leitura**

1. **Busca por nome é perfeita** (MRR 1,0), inclusive pelo título original em inglês, que entra no vetor (AD-008).
2. **Busca por tema acha algo relevante no topo 5 em 8 de 9 consultas**, mas perde parte dos relevantes:
   - "prisão" não acha *À Espera de um Milagre*, cuja sinopse fala em "penitenciária" e "celas".
   - "assalto a banco" não acha *Masterplan*, que fala em "roubar".
   - "espaço" devolve um filme errado e perde *Devoradores de Estrelas*, que fala em "espaçonave". O stemming não liga as duas palavras.
   - Full-text só casa palavras, não sinônimos.
3. **Erro de digitação e falta de acento zeram a busca.** "vingadres" e "sao paulo" não devolvem nada. Isso justifica a recomendação R3 (`pg_trgm` + `unaccent`).
4. **Tempo:** cerca de 11 ms por consulta no banco, sem cache (os números do cache estão no M3).

---

# Resultados — M5: qualidade da recomendação

**Script:** `node bench/avaliar-recomendacao.mjs` · **Gabarito:** `bench/gabarito-recomendacao.json` (12 filmes de origem, rascunho a revisar em grupo).
A avaliação chama a mesma função da rota `/api/recomendacoes` (`recomendar`).
**Linha de base:** os 12 filmes mais votados que dividem ao menos um gênero com a origem.

### Acerto (com gabarito)

| Algoritmo | P@5 | R@12 | nDCG@12 | Acerto@5 | MRR |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Conteúdo (atual)** | **0,28** | **0,85** | **0,64** | **0,83** | **0,65** |
| Base: populares do gênero | 0,08 | 0,43 | 0,20 | 0,33 | 0,14 |

### Comportamento (sem gabarito, todas as 72 origens)

| Algoritmo | Cobertura | Diversidade | Votos médios | Tamanho médio | Listas vazias | Tempo/lista (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Conteúdo (atual)** | **100%** | 0,63 | **5.131** | 11,7 | 0 | 0,61 |
| Base: populares do gênero | 76% | 0,70 | 9.773 | 11,7 | 0 | 0,006 |

- **Cobertura:** filmes distintos que aparecem em alguma lista ÷ catálogo.
- **Diversidade:** 1 − média do Jaccard de gêneros entre pares da lista (0 = todos iguais, 1 = nenhum gênero em comum).
- **Votos médios:** proxy de viés de popularidade.

### Por origem (algoritmo atual)

| Origem | Relevantes no top 12 | RR |
| --- | ---: | ---: |
| O Poderoso Chefão | 2/2 | 1,00 |
| Vingadores: Ultimato | 2/2 | 1,00 |
| Batman: O Cavaleiro das Trevas | **0/2** | 0,00 |
| O Senhor dos Anéis: O Retorno do Rei | 2/2 | 1,00 |
| A Viagem de Chihiro | 3/3 | 1,00 |
| Um Sonho de Liberdade | 3/3 | 1,00 |
| Chainsaw Man – O Filme | 1/1 | 1,00 |
| Resident Evil | 2/2 | 0,33 |
| Sobrenatural: Agora Entre Nós | 2/3 | 0,50 |
| Girls Like Girls | 2/2 | 0,50 |
| Michael | 1/2 | 0,33 |
| Devoradores de Estrelas | 1/1 | 0,14 |

**Leitura**

1. **O algoritmo atual ganha da linha de base em todas as métricas de acerto.** Encontra 85% dos relevantes contra 43%, e o MRR é 4,6 vezes maior. Coleção e elenco pesam: *O Poderoso Chefão* traz a Parte II em 1º lugar e *Vingadores* traz o outro *Vingadores*.
2. **Cobre o catálogo inteiro** (100% contra 76%) e recomenda filmes menos óbvios (metade dos votos médios). A base fica presa aos campeões de bilheteria.
3. **O preço é um pouco menos de diversidade** (0,63 contra 0,70): a lista se parece mais com a origem, como esperado de uma filtragem por conteúdo.
4. **O ponto fraco são os metadados.** Para *Batman*, os relevantes (*Batman: A Queda do Morcego* e *Cara-de-Barro*) dividem só um gênero com a origem e ficam fora do top 12, atrás de thrillers de crime. O algoritmo não sabe que todos se passam em Gotham. Em *Devoradores de Estrelas*, *Klara e o Sol* aparece só em 7º. A similaridade pela sinopse (R7) ou por palavras-chave do TMDB atacaria isso.
5. **Custo:** cerca de 0,6 ms para pontuar o catálogo inteiro por pedido. Com 72 filmes é desprezível; o tempo da rota está na leitura do banco, que o cache já resolveu no M3.

### Limitações do M4 e do M5

- **Os gabaritos são rascunhos** julgados por uma pessoa, a partir de título e sinopse. Antes do seminário, duas pessoas do grupo devem revisá-los, com uma terceira decidindo os empates.
- **Poucas consultas e origens** (16 e 12). Os números servem para comparar abordagens, não como valor absoluto.
- **Relevância binária.** Não há "muito relevante" e "pouco relevante".

---

# Resultados — R3: busca tolerante a acento e erro de digitação

**O que mudou** (`lib/busca.mjs`, migração `20261128150000_busca_tolerante`):

1. Extensões `unaccent` e `pg_trgm` no PostgreSQL.
2. O full-text compara **sem acento dos dois lados**: `to_tsvector('portuguese', unaccent(...)) @@ to_tsquery('portuguese', unaccent($1))`.
3. Sem resultado e com texto de 4 letras ou mais: busca **aproximada** por `word_similarity` (trigramas) no título e no título original, com mínimo 0,5. A resposta vem com `modo: "aproximada"`.
4. Uma stopword sozinha ("de") continua sem resultado (teste BUS-20).

**Antes × depois** (mesmo gabarito e script do M4: `node bench/avaliar-busca.mjs`)

| Grupo | Precisão | R@10 | Acerto@5 | MRR | Tempo (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Todas — antes** | 0,73 | 0,67 | 0,81 | 0,78 | 11,2 |
| **Todas — depois** | **0,89** | **0,88** | **1,00** | **0,97** | 10,4 |
| Erro de digitação ("vingadres") | 0 → **1,00** | 0 → **1,00** | 0 → **1** | 0 → **1,00** | |
| Sem acento ("sao paulo") | 0 → **1,00** | 0 → **1,00** | 0 → **1** | 0 → **1,00** | |
| Tema | 0,75 → 0,80 | 0,63 → **0,78** | 0,89 → **1,00** | 0,83 → **0,94** | |

**Leitura**

1. **Os dois casos que zeravam passaram a acertar no 1º lugar.** "vingadres" devolve os dois *Vingadores* pela busca aproximada, e "sao paulo" acha o show em São Paulo pelo full-text sem acento.
2. **As buscas por tema também melhoraram, efeito colateral do `unaccent`.** "máfia" passou a achar *O Poderoso Chefão* (a sinopse diz "mafiosa") e "espaço" passou a achar *Devoradores de Estrelas* ("espaçonave"). A hipótese é que, sem acento, o stemmer e o prefixo do último termo (`:*`) casam formas que antes ficavam separadas. Os filmes errados também aumentaram um pouco (precisão em "espaço": 0,50).
3. **Continua sem sinônimos.** "prisão" ainda não acha "penitenciária", e "assalto" não acha "roubar". Isso pede dicionário de sinônimos (`thesaurus` do PostgreSQL) ou busca semântica com embeddings (R7).
4. **Sem custo de tempo:** 10,4 ms contra 11,2 ms. A busca aproximada só roda quando a exata não acha nada.

**Limitação:** sem índice, `unaccent` e `word_similarity` varrem a tabela. Com 72 filmes não importa. Para milhares, usar um índice GIN com `gin_trgm_ops` e uma coluna gerada com o vetor sem acento (R2).

---

# Resultados — R7: similaridade de enredo (título + sinopse)

**O que mudou**
- `lib/similaridade-texto.mjs` calcula TF-IDF com cosseno sobre título, título original e sinopse. Antes, tira acentos e stopwords e corta cada palavra nas 6 primeiras letras. Não usa nenhum serviço externo.
- Em `lib/recomendacoes.mjs` (`pontuar`), a nota passa a ser:

```
nota = gênero + coleção (0,30) + elenco (0,15) + 0,5 × cosseno(enredo)
```

- Um candidato agora também entra na lista **só pelo enredo**, se o cosseno for ≥ 0,1, mesmo sem gênero em comum.
- A legenda da R4 ganhou o motivo **"Enredo parecido"**.
- O catálogo em cache passou a levar a sinopse (chave `catalogo2`).
- A recomendação por perfil e a "para os dois" continuam só com metadados.

**Escolha do peso** (`node bench/avaliar-recomendacao.mjs`, gabarito do M5)

| Algoritmo | P@5 | R@12 | nDCG@12 | Acerto@5 | MRR | Votos médios |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Metadados (M5, peso 0) | 0,28 | 0,85 | 0,64 | 0,83 | 0,65 | 5.131 |
| Híbrido 0,25 | 0,32 | 0,85 | 0,72 | 0,83 | 0,81 | 4.139 |
| **Híbrido 0,5 (escolhido)** | **0,32** | **0,89** | **0,74** | 0,83 | **0,81** | 4.182 |
| Híbrido 0,75 | 0,32 | 0,89 | 0,74 | 0,83 | 0,82 | 4.190 |
| Híbrido 1,0 | 0,32 | 0,89 | 0,74 | 0,83 | 0,82 | 4.119 |
| Base: populares do gênero | 0,08 | 0,43 | 0,20 | 0,33 | 0,14 | 9.773 |

O ganho estabiliza a partir de 0,5. Escolhi o menor peso do patamar, para o texto não dominar os metadados. A cobertura (100%), a diversidade (0,63) e o tempo (cerca de 0,6 ms por lista) quase não mudam.

**Por origem: metadados → híbrido 0,5**

| Origem | Achados (antes → depois) | RR (antes → depois) |
| --- | ---: | ---: |
| Resident Evil | 2/2 → 2/2 | 0,33 → **1,00** |
| Sobrenatural: Agora Entre Nós | 2/3 → 2/3 | 0,50 → **1,00** |
| Girls Like Girls | 2/2 → 2/2 | 0,50 → **1,00** |
| Michael | 1/2 → **2/2** | 0,33 → 0,50 |
| Batman: O Cavaleiro das Trevas | 0/2 → **1/2** | 0,00 → 0,09 |
| Devoradores de Estrelas | 1/1 → 1/1 | 0,14 → 0,17 |
| O Poderoso Chefão | 2/2 → **1/2** | 1,00 → 1,00 |
| As outras 5 | iguais | iguais |

**Leitura**

1. **O enredo melhora a ordem mais que a cobertura.** O MRR subiu 25% (0,65 → 0,81) e o nDCG 16% (0,64 → 0,74): os filmes certos sobem para o topo. Em 3 origens, o primeiro relevante foi para o 1º lugar.
2. **O caso Batman melhorou pouco.** *Batman: A Queda do Morcego* agora entra (11º, com a legenda "Enredo parecido · Ação"), mas não sobe. O motivo está na **regra de gênero**: ela divide pelo número de gêneros do candidato. Um thriller com 1 gênero em comum pontua 0,33, e *A Queda do Morcego* (4 gêneros, 1 em comum) pontua 0,08. A sinopse ajuda, mas não compensa essa penalidade. (O teste seguinte mostra que trocar a regra de gênero também não resolve: ver "Regra de gênero".)
3. **Houve uma perda:** *O Poderoso Chefão* deixou de trazer *No Limite da Justiça* (máfia), empurrado por dramas de enredo parecido. Mostra a troca entre texto e metadados.
4. **Menos viés de popularidade:** os votos médios das listas caíram de 5.131 para 4.182, ou seja, aparecem mais filmes de nicho.

**Limitações:** sinopses curtas (1 a 3 frases) e algumas vazias (*El despertar*, *Resident Dead*). TF-IDF só casa palavras, não significado ("prisão" × "penitenciária"). Embeddings (`pgvector`) resolveriam isso, mas pedem um modelo externo ou local.

---

# Resultados — Regra de gênero: atual × Jaccard × cosseno

**Hipótese (da R7):** a regra atual divide pelo número de gêneros do candidato e afunda filmes com muitos gêneros, como *Batman: A Queda do Morcego*. Uma medida simétrica resolveria.

**O que mudou:** `generoPorRegra` e a opção `regraGenero` em `pontuar` (`lib/recomendacoes.mjs`). O padrão continua `"atual"` (`REGRA_GENERO`). `partesDaNota` não mudou.

| Regra | Fórmula |
| --- | --- |
| Atual | Σ(1/\|G(o)\|) / \|G(c)\| |
| Jaccard | \|G(o) ∩ G(c)\| / \|G(o) ∪ G(c)\| |
| Cosseno | \|G(o) ∩ G(c)\| / √(\|G(o)\| · \|G(c)\|) |

**Resultados** (`PESOS=0,0.5,1 node bench/avaliar-recomendacao.mjs`)

| Regra · peso do enredo | P@5 | R@12 | nDCG@12 | MRR | Batman (achados · RR) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Atual · 0 | 0,28 | 0,85 | 0,64 | 0,65 | 0/2 · 0,00 |
| Jaccard · 0 | 0,28 | 0,85 | 0,69 | 0,69 | — |
| Cosseno · 0 | 0,28 | 0,85 | 0,69 | 0,69 | — |
| **Atual · 0,5 (padrão)** | 0,32 | 0,89 | **0,74** | **0,81** | 1/2 · 0,09 |
| Jaccard · 0,5 | 0,32 | 0,89 | 0,72 | 0,72 | — |
| Cosseno · 0,5 | 0,32 | 0,89 | 0,72 | 0,72 | 0/2 · 0,00 |
| Jaccard · 1 | 0,32 | **0,93** | 0,73 | 0,73 | 1/2 · 0,10 |
| Cosseno · 1 | 0,33 | **0,93** | 0,74 | 0,73 | — |

**Leitura**

1. **A hipótese não se confirmou para Batman.** Com nenhuma regra ele passa de 1/2 nem do RR 0,10. *O Cavaleiro das Trevas* (Ação, Thriller, Crime) e *A Queda do Morcego* (Aventura, Animação, Drama, Ação) dividem 1 de 6 gêneros, e qualquer medida de sobreposição dá nota baixa. **O limite está nos metadados, não na fórmula:** um é animação, o outro é live-action, e só o "universo" (Gotham, Batman) os liga. Isso pede um dado que o catálogo não tem, como as palavras-chave do TMDB ("dc comics", "gotham city"), ou embeddings.
2. **Sem enredo, as regras simétricas são melhores** (MRR 0,65 → 0,69). **Com enredo, a regra atual vence** (0,81 contra 0,72). Ao favorecer filmes de poucos gêneros, ela deixa o texto decidir o desempate, e isso combinou bem com o TF-IDF neste gabarito.
3. **Jaccard e cosseno com enredo 1,0 têm a melhor revocação** (0,93): acham mais relevantes, mas mais abaixo na lista. A escolha depende do objetivo. Para uma fileira em que a pessoa olha os primeiros pôsteres, o MRR pesa mais.
4. **Decisão:** manter **regra atual com enredo 0,5**. As outras regras ficam disponíveis em `regraGenero` para o experimento.

**Lição para o seminário:** uma hipótese plausível ("a fórmula penaliza") foi testada e refutada pelos dados. A medição mostrou que o gargalo era a **informação disponível**, não o algoritmo.
