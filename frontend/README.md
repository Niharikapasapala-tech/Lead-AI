# Clerk authentication

Create a Clerk application and add its publishable key to `frontend/.env.local`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_publishable_key
```

Restart the Vite dev server after setting the key. Without it, the app displays a
configuration message instead of attempting authentication.

# AI chat

The authenticated dashboard's **AI chat** page sends messages to the Django
endpoint `POST /api/v1/chatbot/chat/`. The Vite development proxy forwards `/api`
requests to `http://127.0.0.1:8000` by default; set `VITE_API_TARGET` to use a
different backend address. Configure `OPENROUTER_API_KEY` on the backend to
enable generated responses.

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
