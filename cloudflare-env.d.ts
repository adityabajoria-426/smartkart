declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    SMARTKART_AUTH_MODE?: string;
    SMARTKART_ACCESS_ISSUER?: string;
    SMARTKART_ACCESS_AUDIENCE?: string;
    SMARTKART_DEV_AUTH_KEY?: string;
    SMARTKART_ADMIN_EMAILS?: string;
    BUCKET?: R2Bucket;
  }
}
