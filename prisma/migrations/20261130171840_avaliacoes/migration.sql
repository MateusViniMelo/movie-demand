-- CreateTable
CREATE TABLE "avaliacoes" (
    "usuario_id" UUID NOT NULL,
    "filme_id" INTEGER NOT NULL,
    "nota" INTEGER NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "avaliacoes_pkey" PRIMARY KEY ("usuario_id","filme_id")
);

-- CreateIndex
CREATE INDEX "avaliacoes_filme_id_idx" ON "avaliacoes"("filme_id");

-- AddForeignKey
ALTER TABLE "avaliacoes" ADD CONSTRAINT "avaliacoes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
