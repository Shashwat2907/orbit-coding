import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {reviewedDigitSquares,digitSquaresSource} from '../lib/domain/editorial-references.ts';
import {editorialIssues} from '../lib/domain/editorial-quality.ts';
const source=`class Solution {public: string maxSumOfSquares(int num,int sum){
if(sum>num*9)return "";int slots=num;string result="";int rest=sum;
while(rest>=10){result+=to_string(9);rest-=9;slots--;}
if(rest<10)result+=to_string(rest);slots--;while(slots--){result+="0";}return result;}};`;
test('reviewed references require the exact known algorithm and correct problem, and preserve source bytes',()=>{
 const r=reviewedDigitSquares(source,digitSquaresSource)!;assert(r);assert.equal(r.editorial[2].cpp,source);
 assert.deepEqual(editorialIssues({...r,classification:'baseline',changes:[],generatedAt:'now',evidenceIds:[]},source),[]);
 assert.equal(reviewedDigitSquares(source.replace('rest-=9','rest-=8'),digitSquaresSource),undefined);
 assert.equal(reviewedDigitSquares(source.replace('result+="0"','result+=" 0"'),digitSquaresSource),undefined);
 assert.equal(reviewedDigitSquares(source,digitSquaresSource.replace('maximize-sum-of-squares-of-digits','two-sum')),undefined);
 assert.equal(reviewedDigitSquares('#define sum 0\n'+source,digitSquaresSource),undefined);
});
test('reviewed C++ references compile and agree with an independent exhaustive small-input oracle', {skip:!existsSync('/usr/bin/clang++')},()=>{
 const r=reviewedDigitSquares(source,digitSquaresSource)!,folder=mkdtempSync(join(tmpdir(),'orbit-editorial-reference-'));
 try{for(const entry of r.editorial){
  const path=join(folder,entry.level+'.cpp'),binary=join(folder,entry.level);
  const oracle=`std::string oracle(int n,int sum){int start=1;for(int i=1;i<n;i++)start*=10;std::string best;int score=-1;for(int value=start;value<start*10;value++){auto s=std::to_string(value);int total=0,squared=0;for(char c:s){int d=c-'0';total+=d;squared+=d*d;}if(total==sum&&(squared>score||(squared==score&&s>best))){score=squared;best=s;}}return best;}`;
  const large=entry.level==='Brute'?'':`for(int sum: {1,9,1800000,1800001}){auto out=s.maxSumOfSquares(200000,sum);if(sum>1800000){if(!out.empty())return 3;continue;}if(out.size()!=200000||out[0]=='0')return 4;long long total=0;int partial=0;char last='9';for(char c:out){if(c<'0'||c>'9'||c>last)return 5;last=c;total+=c-'0';if(c>'0'&&c<'9')partial++;}if(total!=sum||partial>1)return 6;}`;
  writeFileSync(path,'#include <string>\n#include <algorithm>\n#include <iostream>\nusing namespace std;\n'+entry.cpp+'\n'+oracle+'\nint main(){Solution s;for(int n=1;n<=3;n++)for(int sum=1;sum<=9*n+1;sum++){auto actual=s.maxSumOfSquares(n,sum);auto expected=oracle(n,sum);if(actual!=expected){std::cerr<<n<<":"<<sum<<":"<<actual<<":"<<expected;return 2;}}'+large+'std::cout<<"verified";}');
  execFileSync('/usr/bin/clang++',['-std=c++17','-O1',path,'-o',binary],{timeout:30000});
  assert.equal(execFileSync(binary,{timeout:10000,encoding:'utf8'}),'verified',entry.level);
 }}finally{rmSync(folder,{recursive:true,force:true});}
});
