import { ImageResponse } from "next/og";
import { donoDoLink, listarFavoritos } from "@/lib/favoritos-db";

export const alt = "Favoritos compartilhados no Cineverso";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PALCO = "#0f1e22";
const LETREIRO = "#f4ebd6";
const LAMPADA = "#f2b33d";
const TINTA = "#1a1208";

function Lampadas({ quantidade }: { quantidade: number }) {
  return (
    <div style={{ display: "flex", gap: 14 }}>
      {Array.from({ length: quantidade }, (_, indice) => (
        <div
          key={indice}
          style={{
            width: 10,
            height: 10,
            borderRadius: 999,
            background: indice % 2 === 0 ? "#ffd57a" : "#7a5410",
            boxShadow: indice % 2 === 0 ? `0 0 10px ${LAMPADA}` : "none",
          }}
        />
      ))}
    </div>
  );
}

export default async function Imagem({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const dono = await donoDoLink(token);
  const todos = dono ? await listarFavoritos(dono.id) : [];
  const filmes = todos.slice(0, 4);
  const nome = dono?.nome ?? "alguém";
  const total = todos.length;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: `radial-gradient(circle at 20% 0%, #1d3a40 0%, ${PALCO} 60%)`,
          color: "#eef2ee",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, letterSpacing: 8 }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: LAMPADA, boxShadow: `0 0 16px ${LAMPADA}` }} />
          CINEVERSO
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 18,
              padding: "22px 28px",
              borderRadius: 10,
              background: "#2a1d0c",
              width: filmes.length > 0 ? 520 : 1072,
            }}
          >
            <Lampadas quantidade={filmes.length > 0 ? 17 : 36} />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                padding: "22px 26px",
                borderRadius: 6,
                background: LETREIRO,
                color: TINTA,
              }}
            >
              <div style={{ fontSize: 26, letterSpacing: 4, textTransform: "uppercase" }}>Favoritos de</div>
              <div
                style={{
                  fontSize: nome.length > 22 ? 46 : 62,
                  fontWeight: 700,
                  lineHeight: 1.02,
                  textTransform: "uppercase",
                  marginTop: 6,
                }}
              >
                {nome}
              </div>
            </div>
            <Lampadas quantidade={filmes.length > 0 ? 17 : 36} />
          </div>

          {filmes.length > 0 ? (
            <div style={{ display: "flex", gap: 14 }}>
              {filmes.map((filme, indice) => (
                // eslint-disable-next-line @next/next/no-img-element -- ImageResponse só aceita <img>
                <img
                  key={filme.id}
                  src={filme.src}
                  alt=""
                  width={118}
                  height={177}
                  style={{
                    borderRadius: 6,
                    objectFit: "cover",
                    transform: `translateY(${indice % 2 === 0 ? -14 : 14}px)`,
                    boxShadow: "0 18px 36px rgba(0,0,0,0.55)",
                  }}
                />
              ))}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", fontSize: 28, color: "#9fb2b3" }}>
          {total === 0
            ? "Uma lista de filmes compartilhada no Cineverso"
            : `${total === 1 ? "1 filme favorito" : `${total} filmes favoritos`} · abra para comparar com os seus`}
        </div>
      </div>
    ),
    size,
  );
}
