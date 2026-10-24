"use client";

import { useActionState, useState } from "react";
import { alternarArquivamento, renomearCliente } from "./actions";

type Props = {
  id: string;
  nome: string;
  arquivado: boolean;
};

export function LinhaCliente({ id, nome, arquivado }: Props) {
  const [editando, setEditando] = useState(false);

  const [erro, formAction, salvando] = useActionState(
    async (estadoAnterior: string | null, formData: FormData) => {
      const resultado = await renomearCliente(estadoAnterior, formData);
      if (!resultado) {
        setEditando(false);
      }
      return resultado;
    },
    null
  );

  if (editando) {
    return (
      <li className="rounded-lg border border-foreground/20 px-4 py-3">
        <form action={formAction} className="flex gap-2">
          <input type="hidden" name="id" value={id} />
          <input
            name="nome"
            defaultValue={nome}
            required
            autoFocus
            className="flex-1 rounded-md border border-foreground/20 bg-transparent px-3 py-1"
          />
          <button
            type="submit"
            disabled={salvando}
            className="rounded-md bg-foreground px-3 py-1 text-sm font-medium text-background disabled:opacity-50"
          >
            {salvando ? "Salvando..." : "Salvar"}
          </button>
          <button
            type="button"
            onClick={() => setEditando(false)}
            className="rounded-md px-3 py-1 text-sm text-foreground/60"
          >
            Cancelar
          </button>
        </form>
        {erro && <p className="mt-2 text-sm text-red-500">{erro}</p>}
      </li>
    );
  }

  return (
    <li
      className={`flex items-center justify-between rounded-lg border border-foreground/20 px-4 py-3 ${
        arquivado ? "opacity-60" : ""
      }`}
    >
      <span>{nome}</span>
      <div className="flex gap-2">
        {!arquivado && (
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="rounded-md border border-foreground/20 px-3 py-1 text-sm"
          >
            Renomear
          </button>
        )}
        <form action={alternarArquivamento}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="arquivar" value={arquivado ? "false" : "true"} />
          <button
            onClick={(evento) => {
              if (!arquivado && !confirm(`Arquivar ${nome}?`)) {
                evento.preventDefault();
              }
            }}
            className="rounded-md border border-foreground/20 px-3 py-1 text-sm"
          >
            {arquivado ? "Reativar" : "Arquivar"}
          </button>
        </form>
      </div>
    </li>
  );
}