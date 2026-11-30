import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatAdminDateTime } from "@/lib/admin/format";
import { AdminEmptyState, AdminErrorState, AdminPageHeader } from "../_components/admin-ui";

export const metadata: Metadata = {
  title: "Chatbot messages",
};

export const dynamic = "force-dynamic";

type ChatRow = {
  id: string;
  session_id: string;
  question: string;
  answer: string;
  created_at: string;
};

export default async function AdminChatsPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select("id, session_id, question, answer, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  // One conversation per chat window, newest conversation first, turns in order.
  const conversations = new Map<string, ChatRow[]>();
  for (const row of (data ?? []) as ChatRow[]) {
    conversations.set(row.session_id, [row, ...(conversations.get(row.session_id) ?? [])]);
  }
  const missingTable = error && (error.code === "42P01" || error.code === "PGRST205");

  return (
    <>
      <AdminPageHeader
        kicker="Inbox / Chatbot"
        title="Chatbot messages"
        description="Everything visitors asked the website chat assistant, with the answer they got. Newest conversations first."
      />

      {missingTable ? (
        <AdminErrorState
          title="Chat history is not set up yet"
          message="Apply supabase/migrations/20261103000200_chat_messages.sql in the Supabase SQL Editor. New chats are saved from then on."
        />
      ) : error ? (
        <AdminErrorState title="Chatbot messages could not load" message={error.message} />
      ) : conversations.size === 0 ? (
        <AdminEmptyState
          title="No chatbot messages yet"
          description="Questions visitors ask the chat assistant on the public site will appear here."
        />
      ) : (
        <div className="admin-page-sections">
          {Array.from(conversations.values()).map((turns) => (
            <section className="admin-panel" key={turns[0].session_id}>
              <div className="admin-panel-header">
                <div>
                  <p className="admin-kicker">
                    {formatAdminDateTime(turns[0].created_at)} · {turns.length} message{turns.length === 1 ? "" : "s"}
                  </p>
                  <h2>{turns[0].question.length > 90 ? `${turns[0].question.slice(0, 90)}…` : turns[0].question}</h2>
                </div>
              </div>
              <dl className="admin-chat-log">
                {turns.map((turn) => (
                  <div key={turn.id}>
                    <dt>Visitor · {formatAdminDateTime(turn.created_at)}</dt>
                    <dd>{turn.question}</dd>
                    <dt>Assistant</dt>
                    <dd className="admin-field-hint">{turn.answer || "—"}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
