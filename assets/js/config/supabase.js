// A vitrine usa o Supabase quando há credenciais. Produtos de demonstração
// são usados somente sem configuração ou quando usePublicBackend é false.
const providedConfig = window.VOLTZIA_CONFIG;
export const config = providedConfig ? {
  ...providedConfig,
  usePublicBackend: providedConfig.usePublicBackend ?? Boolean(providedConfig.supabaseUrl && providedConfig.supabaseAnonKey)
} : {
  supabaseUrl: 'https://xsnqmmdckowiatpgxbkq.supabase.co',
  supabaseAnonKey: 'sb_publishable_5h4NZtvAojUPXrl9zHWRcA_bjb-9EtY',
  usePublicBackend: true
};
export const isSupabaseConfigured = Boolean(config.supabaseUrl && config.supabaseAnonKey);
