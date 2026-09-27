declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    SMARTKART_ADMIN_EMAILS?: string;
    BUCKET?: R2Bucket;
  }
}
