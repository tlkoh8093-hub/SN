import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "https://mqovhixuwlnvayiflswq.supabase.co";
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_8zO2zG61OxjXOrQk8CTp0g_dCudUXpa";

export const supabase = createClient(supabaseUrl, supabasePublishableKey);

export type SupabaseSessionRow = {
  id: string;
  subject: string;
  unit: string;
  date: string;
  active: boolean;
};

export type SupabaseEntryRow = {
  id: string;
  session_id: string;
  student: string;
  summary: string;
  level: "understood" | "unsure" | "needHelp";
  submitted_at: string;
};
