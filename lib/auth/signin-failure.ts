/** Infrastructure failure must not be presented as a rejected password. */
export function signinFailure(error:{code?:string;status?:number}|null|undefined){
 if(error?.status===402)return 'provider-limit';
 if(error?.status===429)return 'rate-limited';
 if(['invalid_credentials','email_not_confirmed','user_not_found'].includes(error?.code||''))return 'invalid';
 return 'unavailable';
}
