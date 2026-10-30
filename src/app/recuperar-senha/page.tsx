import { AuthCard, AuthForm, Field } from "@/components/AuthForm";
import { requestPasswordReset } from "@/lib/auth/actions";
import { env } from "@/lib/env";

export const metadata = { title: "Recuperar senha" };

export default function Page() {
  return (
    <AuthCard title="Recuperar senha">
      {!env.NEXT_PUBLIC_EMAIL_ENABLED ? (
        <p role="status" className="text-sm">
          Durante a fase de testes o PertoDali ainda não envia e-mails, então a recuperação de senha está indisponível.
          Se você esqueceu a senha, fale com quem convidou você para os testes.
        </p>
      ) : (
      <AuthForm action={requestPasswordReset} submitLabel="Enviar link">
        <Field label="E-mail" name="email" type="email" autoComplete="email" required />
      </AuthForm>
      )}
    </AuthCard>
  );
}
