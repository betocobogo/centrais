# Central de Aprovação · GitHub Pages + Supabase

O cliente abre um link e usa sem conta. A equipe entra com o e-mail (link de acesso, sem senha).
Tudo o que um faz aparece na hora para o outro.

## O que tem nesta pasta
- `index.html`: página inicial do site (não lista os clientes).
- `config.js`: onde vão as duas chaves do Supabase.
- `supabase-adapter.js`: liga as centrais ao Supabase. Não precisa mexer.
- `hype-studio/` e `std45/`: as centrais (uma pasta por cliente, sem mês no endereço; a página abre no mês do post mais recente). `hype-studio` (página, artes do planejamento em `img/` e arquivos enviados pela página em `up/`).
- `supabase/1-estrutura.sql` e `supabase/2-dados-hype-studio.sql`: scripts do banco.

## 1. Supabase (uma vez)
1. Crie uma conta em supabase.com e um projeto novo (região **South America (São Paulo)**). Guarde a senha do banco.
2. Abra **SQL Editor**, clique em **New query**, cole todo o `supabase/1-estrutura.sql`.
   No fim do arquivo, troque `SEU-EMAIL@exemplo.com.br` pelo seu e-mail (e adicione uma linha para cada pessoa da equipe). Clique em **Run**.
3. Nova query com todo o `supabase/2-dados-hype-studio.sql` → **Run**. Isso traz aprovações, comentários, legendas editadas e posts novos da central atual.
4. **Project Settings → API**: copie **Project URL** e a chave **anon public** e cole no `config.js`.

## 2. GitHub (uma vez)
1. Crie um repositório novo (ex.: `centrais`). No plano gratuito do GitHub, o Pages exige repositório **público**.
2. **Add file → Upload files**: arraste todo o conteúdo desta pasta (as pastas junto). **Commit changes**.
3. **Settings → Pages**: em *Build and deployment*, escolha **Deploy from a branch**, branch **main**, pasta **/ (root)** → **Save**. Em 1 a 2 minutos o site sai em `https://SEU-USUARIO.github.io/centrais/`.

## 3. Ligar o login da equipe ao endereço do site
No Supabase, **Authentication → URL Configuration**:
- **Site URL**: `https://SEU-USUARIO.github.io/centrais/`
- **Redirect URLs** → **Add URL**: `https://SEU-USUARIO.github.io/centrais/**`

## 4. Pronto
- Link da central para o cliente: `https://SEU-USUARIO.github.io/centrais/hype-studio/`
- Equipe: clique em **Entrar (equipe)**, digite o e-mail, abra o link que chega no e-mail **no mesmo navegador**.
- Teste: abra o link numa janela anônima (como cliente) e em outra janela com login (como equipe).

## Centrais novas
Cada central nova é só mais uma pasta (ex.: `kruchin-2026-12/`). O Claude monta a pasta; você envia para o repositório em **Add file → Upload files**. Não precisa rodar SQL de novo.

## Bom saber
- **Projetos gratuitos do Supabase pausam depois de 7 dias sem nenhum acesso.** Se pausar, entre no painel do Supabase e clique em *Restore*. No plano Pro isso não acontece.
- O envio de e-mails de login do Supabase gratuito é limitado (poucos por hora). Para uma equipe pequena basta; para mais, configure um SMTP próprio em *Authentication → Emails*.
- Repositório público: os arquivos do site (artes e textos dos planejamentos) ficam visíveis no GitHub. O endereço não aparece em buscadores, mas não é secreto.
- Arquivos até 20 MB por envio pela página (imagens PNG/JPG/WebP e vídeos MP4/MOV).
