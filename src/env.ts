export function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const SECRETS = ["ORBITWRAPPED_SECRET", "BOOKORBIT_ADMIN_KEY", "OIDC_CLIENT_SECRET", "INVITE_CODE"];
/** For programs that run code from themes, which has no business knowing any of these. */
export const withoutSecrets = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !SECRETS.includes(name)));
