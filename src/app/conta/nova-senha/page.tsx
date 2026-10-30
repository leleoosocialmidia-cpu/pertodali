import { AuthCard, AuthForm, Field } from "@/components/AuthForm";
import { updatePassword } from "@/lib/auth/actions";

export const metadata = { title: "Nova senha" };

export default function Page() {
  return (
    <AuthCard title="Criar nova senha">
      <AuthForm action={updatePassword} submitLabel="Salvar senha">
        <Field label="Nova senha (mín. 8 caracteres)" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </AuthForm>
    </AuthCard>
  );
}
