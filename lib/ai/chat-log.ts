import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "@/lib/env";

/**
 * Save one chatbot question and its answer for the admin (Chatbot messages).
 * Best-effort: a missing table (20261103000200 not applied) or an outage is
 * logged and ignored, so the visitor's chat never fails because of it.
 */
export async function logChatTurn(session: string | undefined, question: string, answer: string) {
  if (!session || !question.trim()) return;
  try {
    const env = getSupabasePublicEnv();
    const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { error } = await supabase.rpc("log_chat_turn", {
      p_session: session,
      p_question: question,
      p_answer: answer,
    });
    if (error) console.error("Chat log skipped:", error.code);
  } catch {
    console.error("Chat log skipped.");
  }
}
