"use client";

import { startTransition, useActionState, useState } from "react";
import { salvarFicha, type ResultadoFicha } from "./actions";

export type Ficha = {
  instagram: string | null;
  logo_arquivo: string | null;
  manual_arquivo: string | null;
  cores: string[];
  tom_de_voz: string | null;
  observacoes: string | null;
  atualizado_em: string;
};

type Props = {
  clienteId: string;
  ficha: Ficha | null;
  children: React.ReactNode;
};

export function EditorFicha({ clienteId, ficha, children }: Props) {
  const [editando, setEditando] = useState(false);
  const [cores, setCores] = useState<string[]>([]);

  const [resultado, formAction, salvando] = useActionState(
    async (anterior: ResultadoFicha, formData: FormData) => {
      const novoResultado = await salvarFicha(anterior, formData);
      if (novoResultado?.sucesso) {
        setEditando(false);
      }
      return novoResultado;
    },
    null
  );

  function abrirEditor() {
    // Sempre começa com as cores atuais da ficha
    setCores((ficha?.cores ?? []).map((cor) => cor.toUpperCase()));
    setEditando(true);
  }

  function trocarCor(indice: number, novaCor: string) {
    setCores((atuais) => atuais.map((c, i) => (i === indice ? novaCor : c)));
  }

  if (!editando) {
    return (
      <>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Ficha da marca</h2>
          <button
            type="button"
            onClick={abrirEditor}
            className="rounded-md border border-foreground/20 px-3 py-1 text-sm"
          >
            Editar ficha
          </button>
        </div>
        {resultado?.sucesso && (
          <p className="text-sm text-green-400">{resultado.sucesso}</p>
        )}
        {children}
      </>
    );
  }

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        const dados = new FormData(evento.currentTarget);
        startTransition(() => formAction(dados));
      }}
      className="flex flex-col gap-5"
    >
      <h2 className="text-lg font-semibold">Editando a ficha</h2>
      <input type="hidden" name="cliente_id" value={clienteId} />

      <label className="flex flex-col gap-1 text-sm">
        Instagram
        <input
          name="instagram"
          defaultValue={ficha?.instagram ?? ""}
          placeholder="@marca"
          className="rounded-md border border-foreground/20 bg-transparent px-3 py-2"
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm">Cores</legend>
        {cores.map((cor, indice) => {
          const valida = /^#?[0-9a-fA-F]{6}$/.test(cor);
          const corDoSeletor = valida
            ? `#${cor.replace("#", "").toLowerCase()}`
            : "#000000";

          return (
            <div key={indice} className="flex items-center gap-3">
              <input
                type="color"
                value={corDoSeletor}
                onChange={(evento) =>
                  trocarCor(indice, evento.target.value.toUpperCase())
                }
                aria-label="Escolher na paleta"
                className="h-9 w-12 cursor-pointer rounded border border-foreground/20 bg-transparent"
              />
              <input
                name="cores"
                value={cor}
                onChange={(evento) => trocarCor(indice, evento.target.value.trim())}
                placeholder="#1A4D8F"
                maxLength={7}
                className={`w-28 rounded-md border bg-transparent px-2 py-1 font-mono text-sm ${
                  valida ? "border-foreground/20" : "border-red-500"
                }`}
              />
              <button
                type="button"
                onClick={() => setCores((atuais) => atuais.filter((_, i) => i !== indice))}
                className="text-sm text-foreground/60 hover:text-red-400"
              >
                Remover
              </button>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => setCores((atuais) => [...atuais, "#000000"])}
          className="self-start rounded-md border border-foreground/20 px-3 py-1 text-sm"
        >
          + Adicionar cor
        </button>
      </fieldset>

      <label className="flex flex-col gap-1 text-sm">
        Tom de voz
        <textarea
          name="tom_de_voz"
          rows={4}
          defaultValue={ficha?.tom_de_voz ?? ""}
          placeholder="Como a marca fala? Ex.: próximo, divertido, sem gírias."
          className="rounded-md border border-foreground/20 bg-transparent px-3 py-2"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Observações
        <textarea
          name="observacoes"
          rows={4}
          defaultValue={ficha?.observacoes ?? ""}
          placeholder="O que a equipe precisa lembrar sempre sobre esta marca."
          className="rounded-md border border-foreground/20 bg-transparent px-3 py-2"
        />
      </label>

      {resultado?.erro && <p className="text-sm text-red-500">{resultado.erro}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={salvando}
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
        >
          {salvando ? "Salvando..." : "Salvar ficha"}
        </button>
        <button
          type="button"
          onClick={() => setEditando(false)}
          className="rounded-md px-4 py-2 text-foreground/60"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
