export type Role = 'guest' | 'member' | 'staff' | 'admin';
export type Viewer = {
  role: Role; account: {id:string;name:string;email:string}|null;
  shopperMode:'guest'|'member'; listRevision:number; listId?:string; listName?:string;
};
export const canOperate = (role:Role) => role==='staff'||role==='admin';
export const SHOPPER_ACTIONS = new Set(['list-add','list-check','list-remove','list-demo','list-quantity','help']);
