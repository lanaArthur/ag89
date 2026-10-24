"use client";

import { startTransition, useActionState, useState } from "react";
import { criarUsuario, type ResultadoCriacao } from "./actions";
import { rotuloSetor } from "@/lib/rotulos";

type Cliente = { id: string; nome: string };

const SETORES = ["adm", "planejamento", "criacao", "cliente"];

// Senha aleatória de 10 caracteres, sem letras que se confundem (l, I, O, 0, 1)
function gerarSenha() {
  const caracteres = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const sorteio = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(sorteio, (n) => caracteres[n % caracteres.length]).join("");
}

export function NovoUsuarioForm({ clientes }: { clientes: Cliente[] }) {
  const [aberto, setAberto] = useState(false);
  const [setores, setSetores] = useState<string[]>([]);
  const [senha, setSenha] = useState("");

  const [resultado, formAction, salvando] = useActionState(
    async (anterior: ResultadoCriacao, formData: FormData) => {
      const novoResultado = await criarUsuario(anterior, formData);
      if (novoResultado?.sucesso) {
        setAberto(false);
        setSetores([]);
        setSenha("");
      }
      return novoResultado;
    },
    null
  );

  const ehCliente = setores.includes("cliente");

  function alternarSetor(setor: string) {
    setSetores((atuais) =>
      atuais.includes(setor)
        ? atuais.filter((s) => s !== setor)
        : [...atuais, setor]
    );
  }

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

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Setores</legend>
            {SETORES.map((setor) => {
              const marcado = setores.includes(setor);
              return (
                <div key={setor} className="flex items-center gap-3">
                  <label className="flex w-40 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="setores"
                      value={setor}
                      checked={marcado}
                      onChange={() => alternarSetor(setor)}
                    />
                    {rotuloSetor[setor]}
                  </label>
                  {marcado && setor !== "cliente" && (
                    <select
                      name={`nivel_${setor}`}
                      defaultValue="membro"
                      className="rounded-md border border-foreground/20 bg-background px-2 py-1 text-sm"
                    >
                      <option value="membro">Membro</option>
                      <option value="gestor">Gestor</option>
                    </select>
                  )}
                </div>
              );
            })}
          </fieldset>

          {ehCliente && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">
                Marca(s) que a pessoa pode acessar
              </legend>
              {clientes.map((cliente) => (
                <label key={cliente.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="clientes" value={cliente.id} />
                  {cliente.nome}
                </label>
              ))}
            </fieldset>
          )}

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

function Campo({
  rotulo,
  ...props
}: { rotulo: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {rotulo}
      <input
        {...props}
        className="rounded-md border border-foreground/20 bg-transparent px-3 py-2"
      />
    </label>
  );
}