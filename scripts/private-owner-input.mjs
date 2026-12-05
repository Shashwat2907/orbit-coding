import {PrivateOwnerInputError,validatePrivateOwnerInput} from '../lib/auth/private-owner.ts';

/** Readers own the terminal; this helper never prints or records their values. */
export async function collectPrivateOwnerInput(mode,{question,hidden,notice}){
 let email=await question('Orbit email: '),name=mode==='create'?await question('Display name: '):undefined;
 let password,confirmation,field='password';
 for(;;){
  if(field==='password'){
   password=await hidden('New password (hidden, at least 12 characters): ');
   confirmation=await hidden('Confirm password (hidden): ');
   if(password!==confirmation){notice('The two passwords did not match. Please enter them again. Nothing has been saved.');continue;}
  }
  try{return validatePrivateOwnerInput({mode,email,name,password});}
  catch(error){
   if(!(error instanceof PrivateOwnerInputError)||error.field==='mode')throw error;
   notice(error.message);field=error.field;
   if(field==='email')email=await question('Orbit email: ');
   if(field==='name')name=await question('Display name: ');
  }
 }
}

/** Arbitrary driver errors can contain SQL parameters. Return only static guidance. */
export function privateOwnerFailure(stage,error){
 const prefix=`Private account setup stopped at ${stage}.`;
 if(stage==='arguments')return prefix+' Use npm run setup:owner or npm run recover:owner.';
 if(stage==='configuration')return prefix+' The private database configuration needs checking. No account was changed.';
 if(stage==='terminal')return prefix+' Run the command in your own interactive Terminal. Passwords cannot be read from a pipe.';
 if(stage==='input')return prefix+' Input was cancelled or the terminal closed. No account was changed.';
 if(error?.code==='28P01')return prefix+' The server database login was rejected. This is a connection setting, not the password you just chose.';
 if(['ENOTFOUND','EAI_AGAIN','ECONNREFUSED','ETIMEDOUT'].includes(error?.code))return prefix+' The database could not be reached. No account was changed.';
 if(error?.code==='42501')return prefix+' The database role lacks the required permission. No account was changed.';
 if(error?.code==='42P01')return prefix+' The authentication tables are missing. No account was changed.';
 if(stage==='role-check')return prefix+' The database login did not pass the restricted-role check. No account was changed.';
 return prefix+' The database operation could not finish. No password is printed or written to a file. Share this stage name for diagnosis; do not share your password.';
}
