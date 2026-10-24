import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import { modeloDeIA } from "./modelo";

// ---------- O que pedimos para a IA ----------

const esquemaManual = z.object({
  instagram: z
    .string()
    .nullable()
    .describe("Perfil do Instagram da marca, começando com @. null se o manual não informar."),

  cores: z
    .array(
      z.object({
        hex: z.string().describe("Código hexadecimal no formato #RRGGBB, sem nenhum outro caractere."),
        nome: z.string().nullable().describe("Nome da cor no manual, se houver."),
        uso: z
          .string()
          .nullable()
          .describe("Para que a cor é usada: principal, apoio, fundo, destaque, textos..."),
      })
    )
    .describe("Todas as cores da paleta oficial, da mais importante para a menos importante."),

  tipografia: z
    .array(
      z.object({
        fonte: z.string().describe("Nome da fonte ou família tipográfica."),
        uso: z
          .string()
          .nullable()
          .describe("Onde usar: títulos, subtítulos, textos longos, destaques..."),
      })
    )
    .describe("As fontes oficiais da marca."),

  tomDeVoz: z.object({
    personalidade: z
      .string()
      .nullable()
      .describe("De 3 a 6 adjetivos que descrevem a personalidade da marca."),
    comoFala: z
      .string()
      .nullable()
      .describe(
        "Como a marca se comunica, em 4 a 8 frases, com detalhes concretos: formalidade, pessoa do discurso, uso de humor, emojis, gírias, termos técnicos."
      ),
    usar: z.array(z.string()).describe("Palavras, expressões ou atitudes recomendadas."),
    evitar: z.array(z.string()).describe("Palavras, expressões ou atitudes que a marca deve evitar."),
    origem: z
      .enum(["explicito", "inferido"])
      .describe(
        "explicito se o manual tem uma seção sobre tom de voz; inferido se foi deduzido dos textos do manual."
      ),
  }),

  publicoAlvo: z
    .string()
    .nullable()
    .describe("Para quem a marca fala, em 2 a 4 frases. null se o manual não indicar."),

  logo: z
    .array(z.string())
    .describe(
      "Regras de uso do logo: área de proteção, tamanho mínimo, versões permitidas, fundos e usos proibidos."
    ),

  imagens: z
    .array(z.string())
    .describe("Diretrizes de fotografia, ilustração, vídeo, grafismos e composição."),

  paraInstagram: z
    .array(z.string())
    .describe(
      "De 3 a 8 recomendações práticas para posts, carrosséis, reels e stories, baseadas no que o manual diz."
    ),
});

type Manual = z.infer<typeof esquemaManual>;

// ---------- O que devolvemos para a ficha ----------

export type DadosExtraidos = {
  instagram: string | null;
  cores: string[];
  tomDeVoz: string | null;
  observacoes: string | null;
};

const INSTRUCOES = `
Você é especialista em branding e trabalha numa agência de publicidade que produz conteúdo audiovisual para Instagram (posts, carrosséis, reels e stories).

Sua tarefa é ler o manual de marca anexado e montar uma ficha de referência para a equipe de planejamento e criação. Essa ficha vai ser consultada todos os dias por quem cria conteúdo para a marca, então precisa ser detalhada, específica e prática.

Regras:
- Leia o documento inteiro, incluindo imagens, tabelas e páginas de exemplo.
- Seja específico: use os nomes, códigos, medidas e termos que aparecem no manual.
- Não invente. Se uma informação não aparece no manual, deixe o campo nulo ou a lista vazia.
- A única exceção é o tom de voz: se o manual não tiver uma seção sobre ele, deduza a partir dos próprios textos do manual e marque a origem como "inferido".
- Cores: se o manual trouxer apenas RGB, CMYK ou Pantone, converta para hexadecimal. Escreva o código no formato #RRGGBB, sem nenhum outro caractere.
- Escreva em português do Brasil, em frases claras e diretas.
`.trim();

export async function extrairFichaDoManual(pdf: Uint8Array): Promise<DadosExtraidos> {
  const { output } = await generateText({
    model: modeloDeIA(),
    maxRetries: 2,
    system: INSTRUCOES,
    output: Output.object({ schema: esquemaManual }),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: "Monte a ficha de referência desta marca a partir do manual anexado." },
          { type: "file", data: pdf, mediaType: "application/pdf" },
        ],
      },
    ],
  });

  return montarFicha(output);
}

// ---------- Organização da resposta nos campos da ficha ----------

// Fica só com os 6 caracteres do código de cada cor, descartando qualquer sobra
function limparCor(cor: string): string | null {
  const encontrada = cor.match(/[0-9a-fA-F]{6}/);
  return encontrada ? `#${encontrada[0].toUpperCase()}` : null;
}

// Monta uma lista com título; devolve null se não houver nenhum item
function listar(titulo: string, itens: string[]): string | null {
  const validos = itens.map((item) => item.trim()).filter((item) => item !== "");
  if (validos.length === 0) {
    return null;
  }
  return `${titulo}\n${validos.map((item) => `- ${item}`).join("\n")}`;
}

// Junta os blocos que existem, separados por uma linha em branco
function juntar(blocos: (string | null)[]): string | null {
  const texto = blocos.filter((bloco) => bloco).join("\n\n");
  return texto || null;
}

function montarFicha(manual: Manual): DadosExtraidos {
  // Descarta as cores que não têm um código válido
  const cores = manual.cores.flatMap((cor) => {
    const hex = limparCor(cor.hex);
    return hex ? [{ ...cor, hex }] : [];
  });

  const tom = manual.tomDeVoz;
  const tomDeVoz = juntar([
    tom.personalidade ? `Personalidade: ${tom.personalidade}` : null,
    tom.comoFala,
    listar("Usar:", tom.usar),
    listar("Evitar:", tom.evitar),
    tom.origem === "inferido"
      ? "(Deduzido a partir dos textos do manual, que não tem uma seção específica de tom de voz.)"
      : null,
  ]);

  const observacoes = juntar([
    manual.publicoAlvo ? `Público-alvo: ${manual.publicoAlvo}` : null,
    listar(
      "Paleta:",
      cores.map((cor) =>
        [cor.hex, cor.nome, cor.uso ? `(${cor.uso})` : null].filter((parte) => parte).join(" ")
      )
    ),
    listar(
      "Tipografia:",
      manual.tipografia.map((t) => (t.uso ? `${t.fonte}: ${t.uso}` : t.fonte))
    ),
    listar("Logo:", manual.logo),
    listar("Fotografia, vídeo e composição:", manual.imagens),
    listar("Para o Instagram:", manual.paraInstagram),
  ]);

  return {
    instagram: manual.instagram,
    cores: [...new Set(cores.map((cor) => cor.hex))],
    tomDeVoz,
    observacoes,
  };
}
