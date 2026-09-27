import { env } from 'cloudflare:workers';
import { makeSeed } from '@/lib/demo';
import { initializeStore } from './foundation';
import catalogue from '@/lib/catalogue.json';
import { initializeCatalogue } from './catalogue';
export function binding(){if(!env.DB)throw new Error('Demo database is unavailable');return env.DB;}
export function adminEmails(){return ((env as unknown as {SMARTKART_ADMIN_EMAILS?:string}).SMARTKART_ADMIN_EMAILS??'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);}
export async function prepareStore(){const db=binding();await initializeStore(db,makeSeed());await initializeCatalogue(db,catalogue);return db;}
