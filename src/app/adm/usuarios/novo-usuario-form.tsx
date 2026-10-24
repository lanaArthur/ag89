"use client";

import { startTransition, useActionState, useState } from "react";
import { criarUsuario, type Resultado } from "./actions";
import { Campo, CamposCrachas, type Cliente } from "./campos";

// Senha aleatória de 10 caracteres, sem letras que se confundem (l, I, O, 0, 1)
function gerarSenha() {
  const caracteres = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const sorteio = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(sorteio, (n) => caracteres[n % caracteres.length]).join("");
}

export function NovoUsuarioForm({ clientes }: { clientes: Cliente[] }) {
  const [aberto, setAberto] = useState(false);
  const [senha, setSenha] = useState("");

  const [resultado, formAction, salvando] = useActionState(
    async (anterior: Resultado, formData: FormData) => {
      const novoResultado = await criarUsuario(anterior, formData);
      if (novoResultado?.sucesso) {
        setAberto(false);
        setSenha("");
      }
      return novoResultado;
    },
    null
  );

  return (
    <section>
      {resultado?.sucesso && (
        <p className="mb-3 rounded-md bg-green-500/15 px-3 py-2 text-sm text-green-400">
          {resultado.sucesso}
        </p>
      )}

      {!aberto ? (
        <button
          type="button"
          onClick={() => setAberto(true)}
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          + Novo usuário
        </button>
      ) : (
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            const dados = new FormData(evento.currentTarget);
            startTransition(() => formAction(dados));
          }}
          className="flex flex-col gap-4 rounded-lg border border-foreground/20 p-4"
        >
          <h2 className="text-lg font-semibold">Novo usuário</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome" name="nome" required />
            <Campo rotulo="Apelido" name="apelido" />
            <Campo rotulo="E-mail" name="email" type="email" required />
            <label className="flex flex-col gap-1 text-sm">
              Senha provisória
              <div className="flex gap-2">
                <input
                  name="senha"
                  value={senha}
                  onChange={(evento) => setSenha(evento.target.value)}
                  required
                  minLength={8}
                  className="min-w-0 flex-1 rounded-md border border-foreground/20 bg-transparent px-3 py-2"
                />
                <button
                  type="button"
                  onClick={() => setSenha(gerarSenha())}
                  className="rounded-md border border-foreground/20 px-3 text-sm"
                >
                  Gerar
                </button>
              </div>
            </label>
          </div>

          <CamposCrachas clientes={clientes} />

          {resultado?.erro && <p className="text-sm text-red-500">{resultado.erro}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={salvando}
              className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
            >
              {salvando ? "Criando..." : "Criar usuário"}
            </button>
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="rounded-md px-4 py-2 text-foreground/60"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}