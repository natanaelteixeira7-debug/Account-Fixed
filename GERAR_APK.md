# Como usar o Account Fixed no celular e gerar o arquivo `.apk`

O **Account Fixed** salva seus dados automaticamente na nuvem com **Firebase Firestore** (sem precisar criar tabelas SQL nem configurar chaves manuais no Netlify) e já está pronto como **PWA instalável** e projeto **Capacitor** para `.apk` Android.

---

## Opção 1: Instalar direto no celular (mais rápido, sem PC)

- **Android (Chrome):** Abra a URL publicada do app no Chrome, toque no botão **"App / APK"** (ou **"Instalar App"**) no topo da tela, ou abra o menu `⋮` do navegador e selecione **Instalar aplicativo**.
- **iPhone / iPad (Safari):** Abra a URL no Safari, toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.

> Se publicar no Netlify (`*.netlify.app`), adicione apenas o domínio do seu site em **Firebase Console → Authentication → Settings → Authorized domains** para liberar o botão **Entrar com Google**.

---

## Opção 2: Gerar `.apk` automaticamente na nuvem (GitHub Actions)

Este projeto já inclui o fluxo pronto em `.github/workflows/build-apk.yml`:

1. Envie este projeto para um repositório no **GitHub**.
2. Acesse a aba **Actions** no GitHub e execute **Gerar APK Android (Account Fixed)** (ou faça um `push` na branch `main`).
3. Ao finalizar, baixe o artefato **`account-fixed-debug-apk`** contendo o `app-debug.apk` pronto para instalar no Android.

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
