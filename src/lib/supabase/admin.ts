import "server-only";
import { createClient } from "@supabase/supabase-js";

// Cliente com poderes de administrador: ignora todas as regras de RLS.
// Use apenas para operações que exigem isso, como criar contas de login,
// e sempre depois de confirmar que quem pediu tem crachá do ADM.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}