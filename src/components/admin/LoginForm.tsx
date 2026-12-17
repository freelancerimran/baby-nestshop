'use client';
import { useFormState, useFormStatus } from 'react-dom';
import { loginAction } from '@/actions/auth';

function Submit() {
  const { pending } = useFormStatus();
  return <button disabled={pending} className="btn btn-primary w-full py-3">{pending ? 'Signing in…' : 'Sign in'}</button>;
}

export function LoginForm() {
  const [state, action] = useFormState(loginAction, null);
  return (
    <form action={action} className="space-y-4">
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="username" className="input" /></div>
      <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{state.error}</p>}
      <Submit />
    </form>
  );
}
