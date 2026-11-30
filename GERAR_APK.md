# Como usar o Account Fixed no celular e gerar o arquivo `.apk`

O **Account Fixed** está pronto tanto como **PWA instalável** (funciona direto no Android e iPhone sem precisar de loja) quanto empacotado com **Capacitor** para gerar o arquivo `.apk` nativo do Android.

---

## Opção 1: Instalar direto no celular (mais rápido, sem PC)

- **Android (Chrome):** Abra a URL publicada do app no Chrome, toque no botão **"App / APK"** (ou **"Instalar App"**) no topo da tela, ou abra o menu `⋮` do navegador e selecione **Instalar aplicativo**. O Android cria um pacote WebAPK nativo na sua tela inicial com funcionamento offline.
- **iPhone / iPad (Safari):** Abra a URL no Safari, toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.

---

## Opção 2: Gerar `.apk` automaticamente na nuvem (GitHub Actions)

Este projeto já inclui o fluxo pronto em `.github/workflows/build-apk.yml`:

1. Envie este projeto para um repositório no **GitHub**.
2. *(Opcional)* Se usar Supabase em produção, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em **Settings → Secrets and variables → Actions**.
3. Acesse a aba **Actions** no GitHub e execute **Gerar APK Android (Account Fixed)** (ou faça um `push` na branch `main`).
4. Ao finalizar, baixe o artefato **`account-fixed-debug-apk`** contendo o `app-debug.apk` pronto para instalar no Android.

---

## Opção 3: Gerar `.apk` no seu computador (Capacitor + Android Studio)

Com **Node.js 20+** e **Android Studio** instalados:

```bash
npm install
npm run apk:add
npm run apk:open
```

No Android Studio:
1. Aguarde a sincronização do Gradle terminar.
2. Acesse **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
3. O arquivo será gerado em `android/app/build/outputs/apk/debug/app-debug.apk`.

Sempre que alterar o código web, execute `npm run apk:sync` antes de gerar um novo `.apk`.

---

## Opção 4: Gerar `.apk` pela URL publicada (PWABuilder)

Como o `manifest.webmanifest`, o Service Worker e os ícones `192x192` e `512x512` (incluindo `maskable`) já estão configurados:

1. Publique o aplicativo em uma URL HTTPS.
2. Acesse **pwabuilder.com**, cole a URL publicada e clique em **Package for stores → Android**.
3. Baixe o `.apk` gerado pronto para instalação.
