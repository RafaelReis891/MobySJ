import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { config } from '../config/supabase.js';

export const supabase = config.supabaseUrl && config.supabaseAnonKey
  ? createClient(config.supabaseUrl, config.supabaseAnonKey)
  : null;

function ensureConfigured() {
  if (!supabase) throw new Error('Supabase não configurado. Defina window.VOLTZIA_CONFIG para acessar o painel.');
}

export async function requireProfile() {
  ensureConfigured();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { location.href = 'login.html'; throw new Error('Sessão não encontrada'); }
  const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (error || !profile) { await supabase.auth.signOut(); location.href = 'login.html'; throw new Error('Perfil sem permissão'); }
  return { user, profile };
}

export async function signIn(email, password) {
  ensureConfigured();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const { data: profile, error: profileError } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
  if (profileError || !profile) { await supabase.auth.signOut(); throw new Error('Este usuário ainda não possui perfil administrativo.'); }
  return { user: data.user, profile };
}
