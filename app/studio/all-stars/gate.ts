// Les prototypes All Stars ne sont jamais servis sur le site public. Ils restent visibles en
// développement et sur l'aperçu Vercel de la branche, protégé par la connexion Vercel
// (les aperçus sont construits en NODE_ENV=production, d'où VERCEL_ENV).
export const isPublicProduction = () =>
  process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production";
