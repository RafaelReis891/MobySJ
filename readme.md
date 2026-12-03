# Voltzia — plataforma de vendas e gestão de motos elétricas

Base funcional em HTML, CSS e JavaScript modular, com integração preparada para Supabase.

## Identidade do site

Edite `assets/js/config/brand.js` para alterar o nome, a descrição, o texto auxiliar e a letra/símbolo da marca. O arquivo também aponta para o favicon em `assets/images/favicon.svg`; substitua esse SVG para trocar o desenho do ícone.

## Executar localmente

No PowerShell, execute `.\iniciar-site.ps1`. No Prompt de Comando, execute
`iniciar-site.cmd`. Esses scripts entram na pasta do projeto e iniciam o
servidor usando `py` ou `python` automaticamente. A aplicação funciona em
modo demonstração sem credenciais e usa dados locais para permitir a navegação.

## Configurar Supabase

Edite `assets/js/config/supabase.js` ou defina `window.VOLTZIA_CONFIG` antes dos módulos:

```js
window.VOLTZIA_CONFIG = {
  supabaseUrl: 'https://SEU-PROJETO.supabase.co',
  supabaseAnonKey: 'SUA-CHAVE-ANON',
  usePublicBackend: true
};
```

Execute as migrations em `supabase/migrations/` na ordem numérica (incluindo `007_external_product_image_urls.sql`), publique `supabase/functions/create-lead` e crie o bucket `product-images` como público para imagens de catálogo. Para publicar a função pelo terminal: `supabase functions deploy create-lead --project-ref xsnqmmdckowiatpgxbkq`. No cadastro/edição de produtos, imagens podem ser enviadas ao Storage ou informadas por URL HTTP/HTTPS, uma por linha.

## Rotas principais

- `index.html`: landing page
- `modelos.html`: catálogo com filtros
- `produto.html?id=...`: detalhe e captação de lead
- `contato.html`: formulário geral
- `admin/login.html`: autenticação
- `admin/dashboard.html`: painel administrativo

O modo demonstração não deve ser usado em produção. Em produção, todas as mutações devem passar pelo Supabase/RLS e pela Edge Function de leads.
