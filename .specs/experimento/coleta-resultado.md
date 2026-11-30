# Resultado da coleta — experimento Redis

- **Data:** 2026-11-27
- **Host:** local (Docker Compose: PostgreSQL + Redis)
- **Comando:** `npm run experimento:coleta`
- **Protocolo:** N=50, warm-up=5, concorrência=1 (padrão local 50/5/1)
- **Amostra:** filme=969681, gênero=12, página=1, tamanho=10

Latências em ms; throughput em req/s.

| Operação | Cenário | Latência média | Mediana | P95 | Throughput |
| -------- | ------- | -------------: | ------: | --: | ---------: |
| C1 | PostgreSQL | 1.77 | 1.50 | 1.81 | 564.66 |
| C1 | Redis (cache vazio) | 0.30 | 0.28 | 0.42 | 3295.44 |
| C1 | Redis (cache quente) | 0.30 | 0.28 | 0.44 | 3287.06 |
| C2 | PostgreSQL | 1.40 | 1.37 | 1.71 | 713.55 |
| C2 | Redis (cache vazio) | 0.29 | 0.28 | 0.42 | 3385.42 |
| C2 | Redis (cache quente) | 0.29 | 0.28 | 0.38 | 3344.23 |
| C3 | PostgreSQL | 2.37 | 2.31 | 2.79 | 420.84 |
| C3 | Redis (cache vazio) | 0.27 | 0.25 | 0.43 | 3550.36 |
| C3 | Redis (cache quente) | 0.27 | 0.25 | 0.36 | 3686.06 |
| C4 | PostgreSQL | 3.43 | 3.33 | 4.07 | 291.56 |
| C4 | Redis (cache vazio) | 0.33 | 0.31 | 0.46 | 2987.52 |
| C4 | Redis (cache quente) | 0.40 | 0.39 | 0.58 | 2497.25 |

## Hit-rate (§8.5)

- Hit rate (B): C1 B-cold 100.00%
- Hit rate (B): C1 B-warm 100.00%
- Hit rate (B): C2 B-cold 100.00%
- Hit rate (B): C2 B-warm 100.00%
- Hit rate (B): C3 B-cold 100.00%
- Hit rate (B): C3 B-warm 100.00%
- Hit rate (B): C4 B-cold 100.00%
- Hit rate (B): C4 B-warm 100.00%

## Redução percentual B-warm vs A (§8.6)

- Redução (B-warm vs A): C1 82.93%
- Redução (B-warm vs A): C2 78.96%
- Redução (B-warm vs A): C3 88.81%
- Redução (B-warm vs A): C4 88.44%
