import { createDemo } from './demo';
import { createLive } from './supabase';
import type { Backend } from './types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

/** With no Supabase keys in .env, the app runs in demo mode. */
export const api: Backend = url && key ? createLive(url, key) : createDemo();
