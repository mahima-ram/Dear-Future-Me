
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

function jsonResponse(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req) => {
  // Allow browser preflight requests.
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    const authorization = req.headers.get("Authorization");

    if (!authorization) {
      return jsonResponse({ error: "You must be signed in." }, 401);
    }

    const supabase = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        {
          global: {
            headers: { Authorization: authorization },
          },
        },
    );

    const { data: { user }, error: userError } =
        await supabase.auth.getUser();

    if (userError || !user?.email) {
      return jsonResponse(
          { error: "Could not verify your account." },
          401,
      );
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY is not configured.");
    }

    const emailResponse = await fetch(
        "https://api.resend.com/emails",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${resendApiKey}`,
          },
          body: JSON.stringify({
            from: "Dear Future Me <onboarding@resend.dev>",
            to: [user.email],
            subject: "A little note from Dear Future Me",
            html: `
            <div style="font-family: Georgia, serif; max-width: 560px; margin: auto; padding: 24px; color: #443d34;">
              <h2 style="font-weight: normal;">Hello, future you.</h2>
              <p>This is a test email from Dear Future Me!</p>
              <p>Your email delivery connection is working.</p>
              <p style="margin-top: 32px;">With care,<br />Dear Future Me</p>
            </div>
          `,
          }),
        },
    );

    const emailResult = await emailResponse.json();

    if (!emailResponse.ok) {
      console.error("Resend error:", emailResult);
      return jsonResponse(
          { error: "Resend could not send the email." },
          502,
      );
    }

    console.log("Test email sent successfully.");

    return jsonResponse({
      message: "Test email sent successfully!",
    });
  } catch (error) {
    console.error("Function error:", error);

    return jsonResponse(
        { error: "Something went wrong while sending the email." },
        500,
    );
  }
});
