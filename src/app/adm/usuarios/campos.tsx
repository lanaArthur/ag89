"use client";

import { useState } from "react";
import { rotuloSetor } from "@/lib/rotulos";

export type Cliente = { id: string; nome: string };
export type Cracha = { setor: string; nivel: string };

const SETORES = ["adm", "planejamento", "criacao", "cliente"];

export function Campo({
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

type PropsCrachas = {
  clientes: Cliente[];
  crachasIniciais?: Cracha[];
  clientesIniciais?: string[];
};

export function CamposCrachas({
  clientes,
  crachasIniciais = [],
  clientesIniciais = [],
}: PropsCrachas) {
  const [setores, setSetores] = useState<string[]>(
    crachasIniciais.map((c) => c.setor)
  );
  const ehCliente = setores.includes("cliente");

  function alternarSetor(setor: string) {
    setSetores((atuais) =>
      atuais.includes(setor)
        ? atuais.filter((s) => s !== setor)
        : [...atuais, setor]
    );
  }

  function nivelInicial(setor: string) {
    return crachasIniciais.find((c) => c.setor === setor)?.nivel ?? "membro";
  }

  return (
    <>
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
                  defaultValue={nivelInicial(setor)}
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
              <input
                type="checkbox"
                name="clientes"
                value={cliente.id}
                defaultChecked={clientesIniciais.includes(cliente.id)}
              />
              {cliente.nome}
            </label>
          ))}
        </fieldset>
      )}
    </>
  );
}