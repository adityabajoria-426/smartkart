import {z} from 'zod';
export const listAction=z.object({
  action:z.enum(['create','rename','duplicate','repeat','delete','select','copy-guest']),
  name:z.string().trim().min(1).max(60).optional(),
  id:z.string().max(100).optional(),revision:z.number().int().nonnegative().optional(),requestId:z.string().uuid(),
});
export type ListAction=z.infer<typeof listAction>;
export type SavedList={id:string;name:string;revision:number;updatedAt:string;itemCount:number;checkedCount:number;isDefault:boolean};
