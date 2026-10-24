"use client";

import { useActionState } from "react";
import { cadastrarCliente } from "./actions";

export function NovoClienteForm() {
  const [erro, formAction, carregando] = useActionState(cadastrarCliente, null);

  return (
    <form action={formAction} className="mt-3 flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          name="nome"
          placeholder="Nome do novo cliente"
          required
          className="flex-1 rounded-md border border-foreground/20 bg-transparent px-3 py-2"
        />
        <button
          type="submit"
          disabled={carregando}
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
        >
          {carregando ? "Salvando..." : "Cadastrar"}
        </button>
      </div>
      {erro && <p className="text-sm text-red-500">{erro}</p>}
    </form>
  );
}