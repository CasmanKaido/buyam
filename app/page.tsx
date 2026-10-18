import { isDemo } from '../lib/demo-config';
import { currentUser } from '../lib/auth';
import ShoppingIntake from './shopping-intake';
export default async function Home() {
  const user = await currentUser();
  const email=user?.email_confirmed_at?user.email||null:null;
  return <ShoppingIntake email={email} demo={isDemo()}/>;
}
