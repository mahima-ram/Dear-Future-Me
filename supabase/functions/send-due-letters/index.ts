import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

function escapeHtml(text: string) {
  return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
}

console.log("Scheduled letter delivery function  started.");

export default {
  fetch: withSupabase({ auth: "secret" }, async (_req, ctx) => {
    const today = new Date().toISOString().slice(0, 10);

    // Find scheduled letters that are due and haven't been emailed.
    const { data: letters, error } = await ctx.supabaseAdmin
        .from("letters")
        .select("id, user_id, text, delivery_date, email_sent_at")
        .eq("status", "scheduled")
        .lte("delivery_date", today)
        .is("email_sent_at", null)
        .order("delivery_date", { ascending: true })
        .limit(50);

    if (error) {
      console.error("Could not retrieve due letters:", error.message);

      return Response.json(
          { error: "Could not retrieve scheduled letters." },
          { status: 500 },
      );
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    if (!resendApiKey) {
      return Response.json(
          { error: "Resend API key is missing." },
          { status: 500 },
      );
    }

    let sent = 0;
    let failed = 0;

    // Process each due letter individually.
    for (const letter of letters ?? []) {
      try {
        // Look up the letter owner's email address.
        const { data: userData, error: userError } =
            await ctx.supabaseAdmin.auth.admin.getUserById(
                letter.user_id,
            );

        const recipientEmail = userData?.user?.email;

        if (userError || !recipientEmail) {
          console.error("Could not find recipient:", letter.id);
          failed++;
          continue;
        }

        const letterHtml = escapeHtml(letter.text ?? "")
            .replace(/\r?\n/g, "<br />");

        // Send the letter using Resend.
        const emailResponse = await fetch(
            "https://api.resend.com/emails",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${resendApiKey}`,
                "Idempotency-Key": `dear-future-me/${letter.id}`,
              },
              body: JSON.stringify({
                from: "Dear Future Me <onboarding@resend.dev>",
                to: [recipientEmail],
                subject: "A letter from your past self",
                html: `
                <div style="font-family: Georgia, serif; max-width: 600px; margin: auto; padding: 32px; color: #443d34; line-height: 1.8;">
                  <h2 style="font-weight: normal;">Dear Future You,</h2>
                  <div style="margin: 32px 0;">${letterHtml}</div>
                  <p style="margin-top: 40px;">With care,<br />Your past self</p>
                  <p style="font-size: 12px; color: #999; margin-top: 32px;">
                    Delivered by Dear Future Me
                  </p>
                </div>
              `,
              }),
            },
        );

        if (!emailResponse.ok) {
          const resendError = await emailResponse.text();
          console.error("Resend failed:", letter.id, resendError);
          failed++;
          continue;
        }

        // Record the successful send in the database.
        const { data: updatedLetter, error: updateError } =
            await ctx.supabaseAdmin
                .from("letters")
                .update({ email_sent_at: new Date().toISOString() })
                .eq("id", letter.id)
                .is("email_sent_at", null)
                .select("id")
                .maybeSingle();

        if (updateError || !updatedLetter) {
          console.error("Could not record email delivery:", letter.id);
          failed++;
          continue;
        }

        sent++;
        console.log("Successfully sent letter:", letter.id);
      } catch (error) {
        console.error("Error processing letter:", letter.id, error);
        failed++;
      }
    }

    return Response.json({
      message: "Scheduled letter processing completed.",
      totalDue: letters?.length ?? 0,
      sent,
      failed,
    });
  }),
};
