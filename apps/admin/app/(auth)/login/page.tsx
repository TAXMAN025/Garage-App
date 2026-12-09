import { LoginForm } from './LoginForm';

export const metadata = { title: 'Log in · Garage Admin' };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-bgScreen p-g6">
      <div className="flex w-full max-w-sm flex-col gap-g6 rounded-md border border-border bg-bgCard p-g7">
        <div className="flex flex-col gap-g2">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary text-h3 text-textOnPrimary">
            G
          </span>
          <h1 className="text-h1">Garage Admin</h1>
          <p className="text-textSecondary">
            Staff sign-in. Email and password; real auth arrives in P0.5.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
