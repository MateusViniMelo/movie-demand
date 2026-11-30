-- Descobrir pessoas: opt-in e curtidas (match = curtida nos dois sentidos).
ALTER TABLE "usuarios" ADD COLUMN "descobrivel" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "curtidas" (
    "de_id" UUID NOT NULL,
    "para_id" UUID NOT NULL,
    "gostou" BOOLEAN NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "curtidas_pkey" PRIMARY KEY ("de_id","para_id"),
    CONSTRAINT "curtidas_de_id_fkey" FOREIGN KEY ("de_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "curtidas_para_id_fkey" FOREIGN KEY ("para_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "curtidas_nao_a_si" CHECK ("de_id" <> "para_id")
);
CREATE INDEX "curtidas_para_id_idx" ON "curtidas"("para_id");
