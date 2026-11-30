# M6 — Teste de usabilidade do Cineverso

**Métrica do enunciado:** usabilidade.
**Método:** teste moderado com 5 participantes, 5 tarefas, pensamento em voz alta e, no fim, o questionário SUS.
**Duração:** cerca de 20 minutos por pessoa.
**Resultado:** taxa de sucesso, tempo e erros por tarefa e nota SUS (0 a 100), calculados por `node bench/usabilidade/calcular.mjs`.

---

## 1. Por que 5 pessoas

Nielsen e Landauer (1993) mostraram que 5 participantes já encontram cerca de 85% dos problemas de usabilidade de uma interface. Para um protótipo acadêmico, é o equilíbrio entre esforço e retorno. Diga no seminário que o número serve para **achar problemas**, não para dar significância estatística.

**Perfil:** pessoas que usam algum serviço de streaming (Netflix, Prime, Max…). De preferência **fora do grupo**: quem fez o app sabe onde tudo está.

---

## 2. Preparação (uma vez, antes do primeiro participante)

| # | O quê | Como |
| --- | --- | --- |
| 1 | Subir o app em build de produção | `npm run db:up`, `npm run build` e `npm start` (ou usar o deploy da Vercel) |
| 2 | Criar a conta do "colega" | Em `/cadastrar`, crie uma conta de teste (nome **Colega**), favorite *Vingadores: Ultimato*, *O Senhor dos Anéis: O Retorno do Rei* e *A Viagem de Chihiro*. Em **Meu perfil**, clique **Copiar link** e guarde o link |
| 3 | Sair da conta | Cada participante começa deslogado, na home |
| 4 | Imprimir ou abrir | Folha de observação (seção 6) e questionário SUS (seção 7) |
| 5 | Cronômetro | Celular. Ou grave a tela (OBS) com autorização |

**Entre um participante e outro:** saia da conta, limpe o `localStorage` (DevTools → Application → Clear site data) e volte para a home. Assim a fileira "Recomendações" não aparece com o clique da pessoa anterior.

---

## 3. Roteiro do moderador

Leia em voz alta. Não ajude durante as tarefas.

> "Obrigado por participar. Estamos testando o **site**, não você: se algo for difícil, é um problema do site, e é isso que queremos descobrir.
> Vou pedir algumas tarefas. Tente fazer como faria em casa e, se puder, vá falando o que está pensando: o que procura, o que esperava acontecer.
> Eu não vou poder ajudar durante as tarefas, mas se quiser desistir de uma, é só dizer 'desisto', sem problema nenhum.
> Vou cronometrar e anotar. Nada é gravado com seu nome. Podemos começar?"

**Durante a tarefa:**

- Se a pessoa perguntar "é aqui?", responda: "O que você acha?"
- Se ela travar por **mais de 2 minutos** ou disser "desisto", encerre a tarefa como **falha** e siga para a próxima.
- Anote cada **erro**: clique num caminho errado, voltar, abrir a tela errada.

---

## 4. Tarefas

Leia uma de cada vez. Entregue o texto em um cartão, se possível.

| # | Cenário lido para a pessoa | Sucesso quando | Caminho esperado | Conceito do tema |
| --- | --- | --- | --- | --- |
| **T1** | "Um amigo comentou de um filme chamado **O Poderoso Chefão**. Encontre a página dele." | Está em `/filme/238` | Busca no topo → digitar → clicar no resultado | Busca / recuperação |
| **T2** | "Você quer ver se vale a pena assistir: **assista ao trailer** desse filme." | O trailer começa a tocar | Na ficha, área do trailer → play | VoD (conteúdo sob demanda) |
| **T3** | "Você quer guardar filmes para depois. **Crie uma conta** e **favorite 3 filmes** de que você gosta." | 3 filmes aparecem nos favoritos | Criar conta → abrir fichas → **Favoritar** (×3) | Perfil do usuário |
| **T4** | "Agora encontre **filmes recomendados para você**, com base no que favoritou." | Vê a fileira **Recomendados para você** | Topo → **Meu perfil** | Personalização |
| **T5** | "Seu colega te mandou este link [entregar o link do passo 2]. Descubra **quanto vocês combinam** e um filme **para assistirem juntos**." | Diz a % de afinidade e cita um filme de **Para vocês assistirem juntos** | Abrir o link logado | Personalização em grupo |

**Tempo de referência** (o grupo deve medir fazendo cada tarefa 1 vez, sabendo o caminho): anote na folha. Serve de base para comparar o tempo de quem não conhece o app.

---

## 5. Depois das tarefas

1. Entregue o **SUS** (seção 7). A pessoa responde sozinha, sem conversa.
2. Faça 3 perguntas abertas e anote as respostas:
   - "O que foi mais fácil?"
   - "O que foi mais confuso?"
   - "As recomendações fizeram sentido para você? Por quê?"

A última pergunta alimenta a **qualidade percebida da recomendação**, que complementa o M5.

---

## 6. Folha de observação (uma por participante)

Preencha à mão e depois passe para `bench/usabilidade/tarefas.csv`.

```
Participante: P__   Data: __/__/____   Usa streaming? ( ) sim ( ) não   Já conhecia o app? ( ) sim ( ) não

Tarefa | Sucesso (S / P / F) | Tempo (s) | Erros | Observações (onde travou, o que disse)
T1     |                     |           |       |
T2     |                     |           |       |
T3     |                     |           |       |
T4     |                     |           |       |
T5     |                     |           |       |

S = sucesso sem ajuda · P = sucesso parcial (chegou perto ou por caminho muito longo) · F = falha ou desistiu

Mais fácil: ______________________________________________
Mais confuso: ____________________________________________
Recomendações fizeram sentido? ___________________________
```

---

## 7. Questionário SUS (System Usability Scale)

Brooke (1996), traduzido. Marque de **1 (discordo totalmente)** a **5 (concordo totalmente)**. Responda pela primeira impressão.

| # | Afirmação | 1 | 2 | 3 | 4 | 5 |
| --- | --- | :-: | :-: | :-: | :-: | :-: |
| 1 | Eu acho que gostaria de usar este site com frequência. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 2 | Eu achei o site desnecessariamente complexo. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 3 | Eu achei o site fácil de usar. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 4 | Eu acho que precisaria da ajuda de uma pessoa técnica para usar este site. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 5 | Eu achei que as várias funções do site estão bem integradas. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 6 | Eu achei que o site tem muita inconsistência. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 7 | Eu imagino que a maioria das pessoas aprenderia a usar este site rapidamente. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 8 | Eu achei o site muito complicado de usar. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 9 | Eu me senti muito confiante usando o site. | ☐ | ☐ | ☐ | ☐ | ☐ |
| 10 | Eu precisei aprender muitas coisas antes de conseguir usar o site. | ☐ | ☐ | ☐ | ☐ | ☐ |

**Não mude a ordem nem o texto:** as perguntas ímpares são positivas e as pares, negativas, de propósito.

### Como a nota é calculada (o script faz isso)

```
Ímpares (1,3,5,7,9):  contribuição = resposta − 1
Pares   (2,4,6,8,10): contribuição = 5 − resposta
SUS = (soma das 10 contribuições) × 2,5          → 0 a 100
```

| SUS | Leitura (Bangor et al., 2009) |
| ---: | --- |
| ≥ 85 | Excelente |
| 73–84 | Bom |
| 68–72 | Na média (68 é a média de mercado) |
| 51–67 | OK, abaixo da média |
| ≤ 50 | Ruim |

---

## 8. Registrar e calcular

1. Copie os modelos:
   - `bench/usabilidade/tarefas.modelo.csv` → `bench/usabilidade/tarefas.csv`
   - `bench/usabilidade/sus.modelo.csv` → `bench/usabilidade/sus.csv`
2. Preencha uma linha por participante e tarefa (`tarefas.csv`) e uma linha por participante (`sus.csv`).
3. Rode:

```bash
node bench/usabilidade/calcular.mjs
```

O script imprime as tabelas em Markdown, prontas para colar em `docs/resultados.md`:

- por tarefa: taxa de sucesso (parcial vale 0,5), tempo médio dos sucessos e erros médios;
- SUS de cada participante, média, desvio padrão e leitura.

Para ver como fica a saída antes do teste, rode `node bench/usabilidade/calcular.mjs --exemplo`. Os dados desse exemplo são **fictícios**: não vão para o trabalho.

---

## 9. Ética e privacidade

- Peça consentimento verbal no início. Se gravar a tela, peça autorização explícita.
- Use códigos (P1…P5), nunca nomes, nas planilhas e nos slides.
- A conta criada na T3 é de teste: apague-a depois (ou use e-mails fictícios como `p1@teste.local`).

---

## Referências

- Brooke, J. *SUS: A "quick and dirty" usability scale*, 1996.
- Bangor, A.; Kortum, P.; Miller, J. *Determining what individual SUS scores mean: adding an adjective rating scale*. Journal of Usability Studies, 2009.
- Nielsen, J.; Landauer, T. *A mathematical model of the finding of usability problems*. INTERCHI, 1993.
