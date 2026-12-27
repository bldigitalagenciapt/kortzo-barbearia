import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./client";
import type { Database } from "./types";

type DynamicTable = {
  Row: Record<string, unknown>;
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: [];
};

type DynamicFunction = {
  Args: Record<string, unknown>;
  Returns: unknown;
};

type DynamicDatabase = {
  __InternalSupabase: Database["__InternalSupabase"];
  public: {
    Tables: Record<string, DynamicTable>;
    Views: Record<string, DynamicTable>;
    Functions: Record<string, DynamicFunction>;
    Enums: Record<string, string>;
    CompositeTypes: Record<string, Record<string, unknown>>;
  };
};

/**
 * Ponte temporária para tabelas/RPCs de uma migration nova. O tipo gerado pelo
 * Lovable Cloud volta a ser a fonte principal assim que a migration é aplicada.
 */
export function asDynamicClient(client: unknown) {
  return client as SupabaseClient<DynamicDatabase>;
}

export const dynamicSupabase = asDynamicClient(supabase);
