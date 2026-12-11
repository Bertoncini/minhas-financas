# Minhas Finanças

App para o casal acompanhar gastos, saldos, cartões e contas fixas, com dados do Open Finance (Pluggy/Meu Pluggy).

- App: Expo (React Native) com TypeScript. Android nativo e PWA para iPhone.
- Backend: Supabase (Auth, Postgres com RLS e Edge Functions).
- Dados bancários: Pluggy, pelo conector MeuPluggy.

## Configuração

1. Crie o projeto no Supabase e rode as migrations de `supabase/migrations` na ordem (`0001` a `0005`).
2. Publique as funções:
   ```
   npx supabase functions deploy pluggy-connect-token --use-api
   npx supabase functions deploy pluggy-sync --use-api
   npx supabase functions deploy pluggy-webhook --use-api --no-verify-jwt
   ```
3. Guarde as chaves no servidor (nunca no app):
   ```
   npx supabase secrets set PLUGGY_CLIENT_ID=... PLUGGY_CLIENT_SECRET=... PLUGGY_WEBHOOK_SECRET=...
   ```
   Opcional: `PLUGGY_SIGNING_SECRET` (assinatura HMAC do webhook).
4. No painel do Pluggy, cadastre o webhook `https://<projeto>.supabase.co/functions/v1/pluggy-webhook` com o header `X-Webhook-Secret`.
5. Copie `.env.example` para `.env` e preencha `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

## Android (APK)

```
cd android
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
```

O APK fica em `android/app/build/outputs/apk/release/`. Para instalar, copie para o celular e permita a instalação de fontes desconhecidas.
Alternativa na nuvem: `npx eas-cli build --platform android --profile preview`.

Para publicar o APK, use **Releases** do GitHub (anexe o arquivo). Não coloque o APK no histórico do git.

## PWA (iPhone)

```
npm run build:web      # gera dist/
npm run serve:web      # testa em http://localhost:8090
```

Publicação: hospedagem estática com HTTPS (Cloudflare Pages, Netlify, Vercel ou GitHub Pages).
Em subpasta (GitHub Pages), defina `EXPO_BASE_URL=/nome-do-repo` antes do build. O workflow `.github/workflows/deploy-pwa.yml` já faz isso e exige os secrets `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

No iPhone: abra o link no **Safari**, toque em Compartilhar e em **Adicionar à Tela de Início**.

## Variáveis

| Variável | Uso |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Chave pública (anon/publishable). Nunca use a `service_role` |
| `EXPO_PUBLIC_PLUGGY_SANDBOX` | `true` mostra os conectores de teste do Pluggy (desenvolvimento) |
| `EXPO_BASE_URL` | Subpasta de hospedagem da PWA |

As variáveis `EXPO_PUBLIC_*` ficam embutidas no app e na PWA. Elas são públicas por natureza. A proteção dos dados vem do login e das regras RLS do banco.
