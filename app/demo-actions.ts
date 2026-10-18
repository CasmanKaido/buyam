'use server';
import { redirect } from 'next/navigation';
import { isDemo } from '../lib/demo-config';
import { resetDemoStore } from '../lib/demo-store';
export async function resetDemo() {
  if (!isDemo()) throw new Error('Demo mode is unavailable');
  resetDemoStore();
  redirect('/account');
}
