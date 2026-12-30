# NEXUS BILLING

Plataforma SaaS de facturación y gestión empresarial multiempresa, construida con React + TypeScript + Vite + Tailwind CSS y Supabase (base de datos, autenticación, almacenamiento).

## Variables de entorno

Copia `.env.example` a `.env` y completa:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Estos valores se obtienen en el panel de Supabase, en Settings > API, del proyecto `nexus-billing`.

## Desarrollo local

```
npm install
npm run dev
```

## Build de producción

```
npm run build
```

## Despliegue

El proyecto incluye `netlify.toml` con la configuración de build y las reglas de redirección necesarias para una aplicación de una sola página (SPA). Al conectar este repositorio a Netlify, solo falta configurar las variables de entorno `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Site settings > Environment variables.
