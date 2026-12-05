import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {Pool} from 'pg';
import {authDatabaseConfiguration,verifyAuthDatabaseRole} from '../lib/auth/self-hosted-node.ts';
import {privateOwnerConfiguration,provisionPrivateOwner} from '../lib/auth/private-owner.ts';
import {collectPrivateOwnerInput,privateOwnerFailure} from './private-owner-input.mjs';

// Passwords are never command arguments, environment values, history or log output.
let rl,pool,stage='arguments';
try{
 const [mode,...extra]=process.argv.slice(2);
 if(!['create','reset'].includes(mode)||extra.length)throw new Error('Use create or reset, without account details on the command line.');
 stage='configuration';privateOwnerConfiguration(process.env);
 stage='terminal';
 if(!process.stdin.isTTY||!process.stdout.isTTY)throw new Error('Run account setup in your own interactive terminal. Password input must remain private.');
 pool=new Pool(authDatabaseConfiguration(process.env));
 pool.on('error',()=>{});
 stage='database-connection';let client=await pool.connect();
 try{stage='role-check';await verifyAuthDatabaseRole(client);}finally{client.release();}
 // Do not hold a database session while the owner reads prompts or types.
 stage='input';
 let muted=false;
 const output=new Writable({write(chunk,encoding,done){if(!muted)process.stdout.write(chunk,encoding);done();}});
 rl=createInterface({input:process.stdin,output,terminal:true,historySize:0});
 async function hidden(label){process.stdout.write(label);muted=true;try{return await rl.question('');}finally{muted=false;process.stdout.write('\n');}}
 const input=await collectPrivateOwnerInput(mode,{question:label=>rl.question(label),hidden,notice:message=>console.error(message)});
 stage='database-reconnect';client=await pool.connect();
 try{
  stage='role-check';await verifyAuthDatabaseRole(client);
  stage='account-write';await provisionPrivateOwner(client,process.env,input);
  console.log(mode==='create'?'Private Orbit account created. Sign in using Orbit’s normal form.':'Private password changed. Previous login sessions and recovery tokens were revoked.');
 }finally{client.release();}
}catch(error){
 // Driver/library errors can include SQL parameters. Never print them here.
 console.error(privateOwnerFailure(stage,error));
 process.exitCode=1;
}finally{rl?.close();await pool?.end();}
