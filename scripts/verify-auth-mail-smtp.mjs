import assert from 'node:assert/strict';
import {createServer} from 'node:tls';
import {createServer as createPlainServer} from 'node:net';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {smtpAuthMailSender} from '../lib/auth/mail-smtp.ts';
const directory=await mkdtemp(join(tmpdir(),'orbit-smtp-test-')),sockets=new Set(),messages=[];
let server,plainServer;
try{
 const key=join(directory,'fixture.key'),cert=join(directory,'fixture.crt');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'ignore'});
 server=createServer({key:await readFile(key),cert:await readFile(cert)},socket=>{
  sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});
  let buffer='',data=false,body='';socket.setEncoding('utf8');socket.write('220 localhost fixture\r\n');
  socket.on('data',chunk=>{
   buffer+=chunk;let end;
   while((end=buffer.indexOf('\r\n'))>=0){
    const line=buffer.slice(0,end);buffer=buffer.slice(end+2);
    if(data){if(line==='.') {messages.push(body);body='';data=false;socket.write('250 accepted\r\n');}else body+=line+'\r\n';continue;}
    if(/^EHLO|^HELO/.test(line))socket.write('250-localhost\r\n250 AUTH PLAIN\r\n');
    else if(/^AUTH PLAIN/.test(line))socket.write('235 authenticated\r\n');
    else if(/^MAIL FROM|^RCPT TO|^RSET/.test(line))socket.write('250 ok\r\n');
    else if(line==='DATA'){data=true;socket.write('354 send message\r\n');}
    else if(line==='QUIT'){socket.end('221 bye\r\n');}
    else socket.write('500 unsupported fixture command\r\n');
   }
  });
 });
 server.on('tlsClientError',()=>{});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const config={ORBIT_SMTP_HOST:'localhost',ORBIT_SMTP_PORT:String(server.address().port),ORBIT_SMTP_SECURITY:'tls',ORBIT_SMTP_USER:'fixture',ORBIT_SMTP_PASSWORD:'fixture-only-password',ORBIT_MAIL_FROM:'orbit@fixture.invalid',ORBIT_SMTP_CA:(await readFile(cert)).toString()};
 const message={to:'learner@fixture.invalid',subject:'Verify your Orbit account',text:'Fixture only. https://orbit.fixture.invalid/auth/confirm?kind=verify&token=synthetic'};
 await smtpAuthMailSender(config)(message);
 assert.equal(messages.length,1);assert.match(messages[0],/Verify your Orbit account/);assert.match(messages[0],/learner@fixture.invalid/);
 await assert.rejects(smtpAuthMailSender({...config,ORBIT_SMTP_CA:''})(message),error=>{assert.equal(String(error),'Error: Authentication email delivery is unavailable.');return true;});
 assert.equal(messages.length,1);
 const commands=[];
 plainServer=createPlainServer(socket=>{
  sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});socket.setEncoding('utf8');
  socket.write('220 localhost downgrade fixture\r\n');let buffer='';
  socket.on('data',chunk=>{buffer+=chunk;let end;while((end=buffer.indexOf('\r\n'))>=0){
   const line=buffer.slice(0,end);buffer=buffer.slice(end+2);commands.push(line);
   if(/^EHLO/.test(line))socket.write('250-localhost\r\n250 AUTH PLAIN\r\n');else socket.write('500 TLS is unavailable\r\n');
  }});
 });
 await new Promise((resolve,reject)=>{plainServer.once('error',reject);plainServer.listen(0,'127.0.0.1',resolve);});
 await assert.rejects(smtpAuthMailSender({...config,ORBIT_SMTP_SECURITY:'starttls',ORBIT_SMTP_PORT:String(plainServer.address().port),ORBIT_SMTP_CA:''})(message));
 assert(!commands.some(line=>/^AUTH|^MAIL FROM|^DATA/.test(line)),'No credentials or message may cross an unencrypted SMTP connection.');
 console.log('PASS: real loopback TLS SMTP delivery, certificate verification and STARTTLS downgrade rejection; no external email sent');
}finally{
 for(const socket of sockets)socket.destroy();
 if(server?.listening)await new Promise(resolve=>server.close(resolve));
 if(plainServer?.listening)await new Promise(resolve=>plainServer.close(resolve));
 await rm(directory,{recursive:true,force:true});
}
