"use client";

import { useActionState } from "react";
import { trocarSenha } from "./actions";
import { sair } from "../painel/actions";

export default function TrocarSenhaPage() {
  const [erro, formAction, salvando] = useActionState(trocarSenha, null);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="flex w-full max-w-sm flex-col gap-4">
        <form
          action={formAction}
          className="flex flex-col gap-4 rounded-xl border border-foreground/20 p-8"
        >
          <h1 className="text-2xl font-bold">Crie sua senha</h1>
          <p className="text-sm text-foreground/70">
            Você entrou com uma senha provisória. Para continuar, defina uma senha só sua.
          </p>

          <label className="flex flex-col gap-1 text-sm">
            Nova senha
            <input
              name="senha"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="rounded-md border border-foreground/20 bg-transparent px-3 py-2"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm">
            Repita a nova senha
            <input
              name="confirmacao"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="rounded-md border border-foreground/20 bg-transparent px-3 py-2"
            />
          </label>

          {erro && <p className="text-sm text-red-500">{erro}</p>}

          <button
            type="submit"
            disabled={salvando}
            className="rounded-md bg-foreground px-3 py-2 font-medium text-background disabled:opacity-50"
          >
            {salvando ? "Salvando..." : "Salvar e continuar"}
          </button>
        </form>

        <form action={sair} className="text-center">
          <button className="text-sm text-foreground/60 hover:underline">Sair</button>
        </form>
      </div>
    </main>
  );
}