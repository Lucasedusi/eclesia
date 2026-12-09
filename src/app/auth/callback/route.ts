import type { NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSafeRedirect } from "@/modules/auth/utils/safe-redirect";

const EMAIL_OTP_TYPES = new Set<EmailOtpType>(["email", "recovery", "email_change"]);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const code = params.get("code");
  let destination = "/recuperar-senha?erro=link-invalido";

  if (!params.has("error") && (code || (tokenHash && type && EMAIL_OTP_TYPES.has(type)))) {
    const supabase = await createClient();
    const { error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: type! });

    if (!error) {
      const fallback = type && type !== "recovery" ? "/onboarding" : "/redefinir-senha";
      destination = type === "recovery" ? "/redefinir-senha" : getSafeRedirect(params.get("next"), fallback);
    } else if (type && type !== "recovery") {
      destination = "/login?erro=link-invalido";
    }
  }

  // A relative Location keeps the session cookie on the browser's host behind a proxy.
  return new Response(null, {
    status: 303,
    headers: {
      Location: destination,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
