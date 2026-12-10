import { LoginForm } from './LoginForm';

export const metadata = { title: 'Log in · Garage Admin' };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-g6">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-xl bg-bgCard shadow-float md:grid-cols-2">
        <section className="hidden flex-col justify-between gap-g6 bg-primary p-g7 text-textOnPrimary md:flex">
          <span className="flex size-12 items-center justify-center rounded-full bg-bgCard text-h3 text-primary">
            G
          </span>
          <div className="flex flex-col gap-g3">
            <span className="w-fit rounded-full bg-accent px-g3 py-g1 text-label text-onAccent">
              Surat operations
            </span>
            <h2 className="text-display">Keep every roadside job moving.</h2>
            <p className="text-body">
              Live jobs, mechanics, KYC, pricing and payouts in one place.
            </p>
          </div>
        </section>
        <div className="flex flex-col gap-g6 p-g7">
          <div className="flex flex-col gap-g2">
            <span className="flex size-12 items-center justify-center rounded-full bg-primary text-h3 text-textOnPrimary md:hidden">
              G
            </span>
            <h1 className="text-h1">Welcome back</h1>
            <p className="text-textSecondary">Staff sign-in with your email and password.</p>
          </div>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
