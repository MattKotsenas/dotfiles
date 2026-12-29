// rpiv-todo dynamically imports this optional peer and supplies English fallbacks without it.
declare module "@juicesharp/rpiv-i18n" {
  export function scope(namespace: string): (key: string, fallback: string) => string;
}
declare module "@juicesharp/rpiv-i18n/loader" {
  export function registerLocalesFromDir(namespace: string, url: string, options?: { label?: string }): void;
}
