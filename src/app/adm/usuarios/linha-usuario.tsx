"use client";

import { startTransition, useActionState, useState } from "react";
import {
  alternarAtivo,
  editarUsuario,
  redefinirSenha,
  type Resultado,
} from "./actions";
import { rotuloNivel, rotuloSetor } from "@/lib/rotulos";
import { Campo, CamposCrachas, type Cliente } from "./campos";

export type Usuario = {
  id: string;
  nome: string;
  apelido: string | null;
  email: string | null;
  ativo: boolean;
  precisa_trocar_senha: boolean;
  perfil_setores: { setor: string; nivel: string }[];
  cliente_membros: { cliente_id: string; clientes: { nome: string } | null }[];
};

type Props = {
  usuario: Usuario;
  clientes: Cliente[];
  souEu: boolean;
};

export function LinhaUsuario({ usuario: u, clientes, souEu }: Props) {
  const [editando, setEditando] = useState(false);

  const [resultado, formAction, salvando] = useActionState(
    async (anterior: Resultado, formData: FormData) => {
      const novoResultado = await editarUsuario(anterior, formData);
      if (novoResultado?.sucesso) {
        setEditando(false);
      }
      return novoResultado;
    },
    null
  );

  const [resultadoSenha, acaoRedefinir, redefinindo] = useActionState(
    redefinirSenha,
    null
  );

  if (editando) {
    return (
      <li className="rounded-lg border border-foreground/20 p-4">
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            const dados = new FormData(evento.currentTarget);
            startTransition(() => formAction(dados));
          }}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="id" value={u.id} />
          <p className="text-sm text-foreground/60">{u.email}</p>

          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome" name="nome" defaultValue={u.nome} required />
            <Campo rotulo="Apelido" name="apelido" defaultValue={u.apelido ?? ""} />
          </div>

          <CamposCrachas
            clientes={clientes}
            crachasIniciais={u.perfil_setores}
            clientesIniciais={u.cliente_membros.map((v) => v.cliente_id)}
          />

          {resultado?.erro && <p className="text-sm text-red-500">{resultado.erro}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={salvando}
              className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-50"
            >
              {salvando ? "Salvando..." : "Salvar"}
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
      </li>
    );
  }

  return (
    <li
      className={`rounded-lg border border-foreground/20 px-4 py-3 ${
        u.ativo ? "" : "opacity-60"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium">
            {u.nome}
            {u.apelido && (
              <span className="font-normal text-foreground/60"> ({u.apelido})</span>
            )}
          </p>
          <p className="text-sm text-foreground/60">{u.email}</p>
        </div>
        <div className="flex flex-col items-end gap-1 text-xs">
          {!u.ativo && (
            <span className="rounded bg-red-500/20 px-2 py-0.5 text-red-400">
              Desativado
            </span>
          )}
          {u.precisa_trocar_senha && (
            <span className="rounded bg-yellow-500/20 px-2 py-0.5 text-yellow-400">
              Aguardando nova senha
            </span>
          )}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        {u.perfil_setores.map((s) => (
          <span
            key={s.setor}
            className="rounded-full border border-foreground/20 px-2 py-0.5"
          >
            {rotuloSetor[s.setor]} · {rotuloNivel[s.nivel]}
          </span>
        ))}
        {u.cliente_membros.map(
          (v) =>
            v.clientes && (
              <span
                key={v.cliente_id}
                className="rounded-full bg-foreground/10 px-2 py-0.5"
              >
                Marca: {v.clientes.nome}
              </span>
            )
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setEditando(true)}
          className="rounded-md border border-foreground/20 px-3 py-1 text-sm"
        >
          Editar
        </button>

        {!souEu && (
          <form action={acaoRedefinir}>
            <input type="hidden" name="id" value={u.id} />
            <button
              disabled={redefinindo}
              onClick={(evento) => {
                if (
                  !confirm(
                    `Gerar uma nova senha provisória para ${u.nome}? A senha atual deixa de funcionar.`
                  )
                ) {
                  evento.preventDefault();
                }
              }}
              className="rounded-md border border-foreground/20 px-3 py-1 text-sm disabled:opacity-50"
            >
              {redefinindo ? "Gerando..." : "Redefinir senha"}
            </button>
          </form>
        )}

        {!souEu && (
          <form action={alternarAtivo}>
            <input type="hidden" name="id" value={u.id} />
            <input type="hidden" name="ativar" value={u.ativo ? "false" : "true"} />
            <button
              onClick={(evento) => {
                if (
                  u.ativo &&
                  !confirm(`Desativar ${u.nome}? A pessoa não vai mais conseguir entrar.`)
                ) {
                  evento.preventDefault();
                }
              }}
              className="rounded-md border border-foreground/20 px-3 py-1 text-sm"
            >
              {u.ativo ? "Desativar" : "Reativar"}
            </button>
          </form>
        )}
      </div>

      {resultado?.sucesso && (
        <p className="mt-2 text-sm text-green-400">{resultado.sucesso}</p>
      )}

      {resultadoSenha?.sucesso && (
        <p className="mt-2 rounded-md bg-yellow-500/15 px-3 py-2 text-sm text-yellow-300">
          Nova senha provisória de {u.nome}:{" "}
          <code className="select-all font-bold">{resultadoSenha.sucesso}</code>
          <br />
          Anote agora e passe para a pessoa: ela não será mostrada de novo.
        </p>
      )}
      {resultadoSenha?.erro && (
        <p className="mt-2 text-sm text-red-500">{resultadoSenha.erro}</p>
      )}
    </li>
  );
}