"use client";

import { useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { registrarArquivo } from "./actions";

type Props = {
  clienteId: string;
  tipo: "logo" | "manual";
  rotulo: string;
  aceita: string;
  limiteMb: number;
};

export function EnviarArquivo({ clienteId, tipo, rotulo, aceita, limiteMb }: Props) {
  const entrada = useRef<HTMLInputElement>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [enviando, iniciarEnvio] = useTransition();

  function aoEscolher(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = ""; // permite escolher o mesmo arquivo de novo depois
    if (!arquivo) {
      return;
    }
    if (arquivo.size > limiteMb * 1024 * 1024) {
      setMensagem(`O arquivo passa de ${limiteMb} MB.`);
      return;
    }

    iniciarEnvio(async () => {
      setMensagem(null);
      const extensao = arquivo.name.split(".").pop()?.toLowerCase() ?? "bin";
      const caminho = `${clienteId}/${tipo}-${Date.now()}.${extensao}`;

      // 1. Envia direto do navegador para o Storage (o RLS confere a permissão)
      const supabase = createClient();
      const { error } = await supabase.storage
        .from("marcas")
        .upload(caminho, arquivo, { contentType: arquivo.type });
      if (error) {
        console.error("Erro no envio:", error);
        setMensagem("Não foi possível enviar o arquivo.");
        return;
      }

      // 2. Registra na ficha; se falhar, apaga o arquivo enviado
      const resultado = await registrarArquivo(clienteId, tipo, caminho);
      if (resultado?.erro) {
        await supabase.storage.from("marcas").remove([caminho]);
      }
      setMensagem(resultado?.erro ?? resultado?.sucesso ?? null);
    });
  }

  return (
    <div className="flex items-center gap-3">
      <input
        ref={entrada}
        type="file"
        accept={aceita}
        onChange={aoEscolher}
        className="hidden"
      />
      <button
        type="button"
        disabled={enviando}
        onClick={() => entrada.current?.click()}
        className="rounded-md border border-foreground/20 px-3 py-1 text-sm disabled:opacity-50"
      >
        {enviando ? "Enviando..." : rotulo}
      </button>
      {mensagem && <span className="text-sm text-foreground/60">{mensagem}</span>}
    </div>
  );
}
