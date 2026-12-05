import {redirect} from 'next/navigation';
import {independentRuntime,requireWorkspaceUser} from '@/lib/server/identity';
import '../../signin/signin.css';
export const dynamic='force-dynamic';

/** Authentication acceptance only: never load or initialize the learning store. */
export default async function VerifyAccount(){
  if(!independentRuntime)redirect('/');
  const user=await requireWorkspaceUser('/setup/verify');
  return <main className="orbit-signin"><section aria-labelledby="verified-title" data-account-verified="true"><span className="signin-brand">orbit</span><p>PRIVATE ACCOUNT CHECK</p><h1 id="verified-title">Account verified.</h1><p>You’re signed in as {user.email}.</p><p>Your existing progress is safe in your current workspace. This check verifies your sign-in without creating or moving learning records.</p><form action="/auth/session" method="post"><input type="hidden" name="action" value="signout"/><input type="hidden" name="return_to" value="/setup/verify"/><button type="submit">Sign out</button></form></section></main>;
}
