import { AuthCard, AuthForm, Field } from "@/components/AuthForm";
import { requestPasswordReset } from "@/lib/auth/actions";

export const metadata = { title: "Recuperar senha" };

export default function Page() {
  return (
    <AuthCard title="Recuperar senha">
      <AuthForm action={requestPasswordReset} submitLabel="Enviar link">
        <Field label="E-mail" name="email" type="email" autoComplete="email" required />
      </AuthForm>
    </AuthCard>
  );
}
