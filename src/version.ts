declare const __VERSION__: string

/** Numéro de version du site, calculé à la compilation (voir vite.config.ts). */
export const VERSION: string = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev'
