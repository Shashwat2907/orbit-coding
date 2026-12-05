import {compare} from 'bcryptjs';
import {verifyPassword} from 'better-auth/crypto';

/** Preserve a verified owner's legacy bcrypt credential during identity migration.
 * New/changed passwords continue to use Better Auth's scrypt implementation. */
export async function verifyOrbitPassword(input:{hash:string;password:string}){
 try{
  if(input.hash.startsWith('$2')){
   const match=input.hash.match(/^\$2[aby]\$(\d{2})\$[./A-Za-z0-9]{53}$/);
   if(!match||Number(match[1])<4||Number(match[1])>14)return false;
   return await compare(input.password,input.hash);
  }
  return await verifyPassword(input);
 }catch{return false;}
}
