"use server";

import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { activeSession } from "../services/active-session";
import { ACTIVITY_COOKIE } from "../services/session-window";
import { requestPasswordRecovery } from "../services/password-recovery.service";
import { cacheTags } from "@/lib/cache-tags";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  CHURCH_CONTEXT_COOKIE,
  getAuthenticatedDestination,
  requireAccessContext,
} from "../services/access-context.service";
import type { ActionState } from "../types/auth.types";
import { LOGIN_FORM_URL } from "../constants/auth-entry";
import { getSafeRedirect } from "../utils/safe-redirect";
import { getInitialRegistrationAvailability } from "../services/initial-registration.service";
import {
  forgotPasswordSchema,
  loginSchema,
  signUpSchema,
  updatePasswordSchema,
} from "../validations/auth.schemas";
import { z } from "zod";

function validationFailure(error: {
  flatten: () => { fieldErrors: Record<string, string[]> };
}): ActionState {
  return {
    status: "error",
    message: "Revise os campos destacados.",
    fieldErrors: error.flatten().fieldErrors,
  };
}

export async function loginAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });

  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createClient();
  const signInStartedAt = process.env.VERCEL_TARGET_ENV === "staging" ? performance.now() : undefined;
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user?.id || !data.session) {
    return {
      status: "error",
      message: "Não foi possível entrar. Confira seus dados e tente novamente.",
    };
  }

  if (signInStartedAt !== undefined) {
    console.info("[login-performance]", {
      operation: "login.signInWithPassword",
      durationMs: Math.round(performance.now() - signInStartedAt),
    });
  }

  const automaticDestination = await getAuthenticatedDestination({ client: supabase, user: data.user });
  const requestedDestination = getSafeRedirect(
    parsed.data.next,
    automaticDestination,
  );
  const isPreparationDestination =
    requestedDestination === "/redefinir-senha";
  const redirectTo =
    automaticDestination === "/" || isPreparationDestination
      ? requestedDestination
      : automaticDestination;

  redirect(redirectTo, RedirectType.replace);
}

export async function signUpAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    passwordConfirmation: formData.get("passwordConfirmation"),
    acceptedTerms: formData.get("acceptedTerms"),
  });

  if (!parsed.success) return validationFailure(parsed.error);

  let registrationAvailable = false;

  try {
    registrationAvailable = (
      await getInitialRegistrationAvailability()
    ).available;
  } catch {
    return {
      status: "error",
      message:
        "Não foi possível validar o cadastro inicial. Confira a configuração do servidor e tente novamente.",
    };
  }

  if (!registrationAvailable) {
    return {
      status: "error",
      message:
        "O cadastro inicial já foi concluído. Novos usuários devem entrar por convite do Administrador.",
    };
  }

  const admin = createAdminClient();
  const configuredAt = new Date().toISOString();
  const { data: createdUser, error: createError } =
    await admin.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.fullName,
        accepted_terms: true,
        account_origin: "INITIAL_ADMIN",
        credentials_configured_at: configuredAt,
      },
      app_metadata: {
        account_origin: "INITIAL_ADMIN",
      },
    });

  if (createError || !createdUser.user) {
    return {
      status: "error",
      message:
        createError?.status === 422
          ? "O cadastro inicial já foi iniciado. Entre com a conta criada ou recupere sua senha."
          : "Não foi possível criar a conta administrativa. Tente novamente.",
    };
  }

  const supabase = await createClient();

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (signInError) {
    await admin.auth.admin.deleteUser(createdUser.user.id);
    return {
      status: "error",
      message:
        "A conta não pôde ser iniciada com segurança. Tente criar o cadastro novamente.",
    };
  }

  updateTag(cacheTags.initialRegistration);

  redirect("/onboarding", RedirectType.replace);
}

export async function forgotPasswordAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) return validationFailure(parsed.error);

  await requestPasswordRecovery(parsed.data.email);

  return {
    status: "success",
    message:
      "Se o e-mail estiver cadastrado, você receberá as instruções para redefinir sua senha.",
  };
}

export async function confirmRecoveryAction(formData: FormData) {
  const hash = formData.get("token_hash");
  const invalid = "/recuperar-senha?erro=link-invalido";
  if (typeof hash !== "string" || !/^[\w-]{16,256}$/.test(hash)) redirect(invalid);
  const supabase = await createClient();
  const { error, data } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: hash });
  if (error || !data.session) redirect(invalid);
  redirect("/redefinir-senha", RedirectType.replace);
}

export async function updatePasswordAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = updatePasswordSchema.safeParse({
    password: formData.get("password"),
    passwordConfirmation: formData.get("passwordConfirmation"),
  });
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createClient();
  const sessionEnded: ActionState = {
    status: "error",
    message: "Sua sessão terminou. Solicite um novo link de recuperação.",
    redirectTo: "/recuperar-senha",
  };
  if (!await activeSession(supabase)) return sessionEnded;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return sessionEnded;

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.status === 401 || error.code === "session_not_found") return sessionEnded;
    if (error.code === "same_password" || error.code === "weak_password") {
      return {
        status: "error", message: "Escolha outra senha.",
        fieldErrors: { password: [error.code === "same_password"
          ? "A nova senha precisa ser diferente da atual."
          : "Use uma senha mais forte."] },
      };
    }
    if (error.code === "reauthentication_needed" || error.code === "reauthentication_not_valid") {
      return { status: "error", message: "Confirme sua identidade com um novo link de recuperação.", redirectTo: "/recuperar-senha" };
    }
    return { status: "error", message: "Não foi possível salvar a nova senha. Tente novamente." };
  }

  return { status: "success", message: "Sua senha foi alterada.", redirectTo: await getAuthenticatedDestination() };
}

export async function logoutAction(formData?: FormData) {
  const supabase = await createClient();
  const expected = formData?.get("sessionId");
  if (expected && (await activeSession(supabase))?.id !== expected) redirect(LOGIN_FORM_URL);
  await supabase.auth.signOut();

  const cookieStore = await cookies();
  cookieStore.delete(CHURCH_CONTEXT_COOKIE);
  cookieStore.delete(ACTIVITY_COOKIE);
  redirect(LOGIN_FORM_URL, RedirectType.replace);
}

export async function switchAccessAction(formData: FormData) {
  const id = z.uuid().safeParse(formData.get("accessId"));
  if (!id.success) return;
  const supabase = await createClient();
  if (!await activeSession(supabase)) redirect("/login");
  const { data: churchId, error } = await supabase.rpc("select_my_church_access", { p_access_id: id.data });
  if (error || !churchId) redirect("/acesso-negado");
  await selectChurch(churchId);
}

export async function switchChurchAction(formData: FormData) {
  const churchId = String(formData.get("churchId") ?? "");
  const supabase = await createClient();
  if (!await activeSession(supabase)) redirect("/login");
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !churchId) return;

  const { count } = await supabase
    .from("user_church_access")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", user.id)
    .eq("church_id", churchId)
    .eq("status", "ACTIVE")
    .is("deleted_at", null);

  if (!count) return;
  await selectChurch(churchId);
}

async function selectChurch(churchId: string) {
  const cookieStore = await cookies();
  cookieStore.set(CHURCH_CONTEXT_COOKIE, churchId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });

  revalidatePath("/", "layout");
  redirect("/");
}

const profileSchema = z.object({
  fullName: z.string().trim().min(3, "Informe seu nome completo."),
  displayName: z.string().trim().min(2, "Informe como deseja ser chamado."),
  phone: z.string().trim().max(24).optional(),
  whatsapp: z.string().trim().max(24).optional().default(""),
  locale: z.enum(["pt-BR"]).optional(),
  timezone: z.string().trim().min(3).optional(),
});

export async function updateProfileAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName"),
    displayName: formData.get("displayName"),
    phone: formData.get("phone") ?? undefined,
    whatsapp: formData.get("whatsapp") || "",
    locale: formData.get("locale") ?? undefined,
    timezone: formData.get("timezone") ?? undefined,
  });
  if (!parsed.success) return validationFailure(parsed.error);

  const context = await requireAccessContext();
  if (context.access.role === "VIEWER") {
    return { status: "error", message: "Seu perfil permite apenas consulta." };
  }
  const supabase = await createClient();

  const { data: updatedProfile, error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      display_name: parsed.data.displayName,
      ...(parsed.data.phone !== undefined && { phone: parsed.data.phone || null }),
      whatsapp: parsed.data.whatsapp || null,
      ...(parsed.data.locale !== undefined && { locale: parsed.data.locale }),
      ...(parsed.data.timezone !== undefined && { timezone: parsed.data.timezone }),
    })
    .eq("id", context.profile.id)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (error || !updatedProfile)
    return {
      status: "error",
      message: "Não foi possível atualizar seu perfil.",
    };
  revalidatePath("/", "layout");
  return { status: "success", message: "Perfil atualizado com sucesso." };
}
