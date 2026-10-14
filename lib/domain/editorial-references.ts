import type {AttemptReview} from './types.ts';
import {problemIdentity} from './problem-history.ts';

export const digitSquaresSource='https://leetcode.com/problems/maximize-sum-of-squares-of-digits/';
// Deliberately exact recognition. A different algorithm, signature, macro or
// control flow must use general analysis; it must not inherit this explanation.
const compact=(code:string)=>code.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\s+/g,token=>/^\s+$/.test(token)?'':token);
const greedySource=/^classSolution\{public:(?:std::)?stringmaxSumOfSquares\(intnum,intsum\)\{if\(sum>num\*9\)return"";int([A-Za-z_]\w*)=num;(?:std::)?string([A-Za-z_]\w*)="";int([A-Za-z_]\w*)=sum;while\(\3>=10\)\{\2\+=(?:std::)?to_string\(9\);\3-=9;\1--;\}if\(\3<10\)\2\+=(?:std::)?to_string\(\3\);\1--;while\(\1--\)\{\2\+="0";\}return\2;\}\};$/;
export function reviewedDigitSquares(source:string,url:string):Pick<AttemptReview,'summary'|'editorial'|'uncertainty'|'recallPrompt'|'referenceSource'>|undefined{
 const match=compact(source).match(greedySource);
 if(problemIdentity(url)!==problemIdentity(digitSquaresSource)||!match||new Set(match.slice(1)).size!==3||match.slice(1).some(name=>['num','sum'].includes(name)))return;
 const reference:Pick<AttemptReview,'summary'|'editorial'|'uncertainty'|'recallPrompt'|'referenceSource'>={
 referenceSource:digitSquaresSource,
 summary:'You concentrate the digit sum into 9s, append the remaining digit, then pad with zeros. Concentration maximizes the sum of squared digit values; arranging those values in descending order selects the largest number among tied scores. Your temp >= 10 loop leaves a final remainder from 1 to 9, so a remaining 9 is handled by the same remainder branch.',
 editorial:[{
  level:'Brute',approach:'Enumerate digit strings and compare both score and value',relationship:'alternative',
  intuition:'Check the definition directly: valid strings have exactly num digits, a nonzero first digit and the required digit sum. Compare their squared-digit scores, then choose the larger string when scores tie. Strings avoid overflowing a machine integer.',
  explanation:'Start at 1 followed by num−1 zeros. For each candidate, calculate its digit sum and score. Update the best result only for a larger score or an equal score with a larger value. Increment the string with carry until all digits wrap. This is an educational reference for tiny num (for example, up to four digits), not a practical submission at the full constraints. It has no artificial num cutoff that returns a false impossibility.',
  cpp:`#include <string>
class Solution {
public:
    std::string maxSumOfSquares(int num, int sum) {
        if (sum < 1 || sum > 9 * num) return "";
        std::string current(num, '0'), best;
        current[0] = '1';
        long long bestScore = -1;
        while (true) {
            int digitSum = 0;
            long long score = 0;
            for (char c : current) {
                int d = c - '0';
                digitSum += d;
                score += 1LL * d * d;
            }
            if (digitSum == sum &&
                (score > bestScore || (score == bestScore && current > best))) {
                bestScore = score;
                best = current;
            }
            int i = num - 1;
            while (i >= 0 && current[i] == '9') current[i--] = '0';
            if (i < 0) break;
            ++current[i];
        }
        return best;
    }
};`,
  walkthrough:'For num=2, sum=3, 12 and 21 each score 5; 30 scores 9, so the best result is 30. For num=2, sum=17, 89 and 98 both score 145; the tie selects 98. For num=1, sum=10, the capacity guard returns an empty string.',
  time:'O(10^num × num); exponentially many candidates, suitable only for tiny inputs',space:'O(num) auxiliary candidate storage, plus O(num) output'
 },{
  level:'Better',approach:'Fill a pre-sized output one digit at a time',relationship:'alternative',
  intuition:'For 9 > a ≥ b > 0, moving one unit from b to a changes the score by (a+1)²+(b−1)²−a²−b² = 2(a−b)+2 > 0. Therefore the best multiset contains as many 9s as possible, at most one partial digit, and zeros. Sorting these digits descending breaks ties by number value; positions do not change the score.',
  explanation:'Pre-size the output to num zeros. At each position, write min(9, remainingSum) and subtract it. Remaining digits may be zero; reserving one unit for each later position would incorrectly produce 21 instead of 30 for (2,3). This is a simpler variant of your greedy method, with the same O(num) time bound rather than a separate faster algorithm.',
  cpp:`#include <string>
#include <algorithm>
class Solution {
public:
    std::string maxSumOfSquares(int num, int sum) {
        if (sum < 1 || sum > 9 * num) return "";
        std::string result(num, '0');
        int remaining = sum;
        for (int i = 0; i < num; ++i) {
            int digit = std::min(9, remaining);
            result[i] = char('0' + digit);
            remaining -= digit;
        }
        return result;
    }
};`,
  walkthrough:'For (2,3), write 3, remaining=0; write 0, giving 30. For (2,17), write 9, remaining=8; write 8, giving 98. For (2,18), write two 9s. For (1,10), the capacity guard returns an empty string.',
  time:'O(num)',space:'O(1) auxiliary state, plus O(num) output'
 },{
  level:'Optimal',approach:'Your captured greedy construction',relationship:'submitted',cpp:source,
  intuition:'The same exchange argument concentrates value into large digits. Your code implements that multiset as a block of 9s, one remainder digit and trailing zeros. Descending order gives the largest tied number. For valid inputs, returning num characters requires Ω(num) output work, so this linear construction meets that output bound.',
  explanation:'Reject sum > 9*num. While temp >= 10, append 9, subtract 9 from temp and decrement n. A valid positive sum leaves temp between 1 and 9; append it and decrement n once. Append zero while n-- evaluates a positive old value. The post-decrement also changes n when the final condition is false; this does not append another character. This explanation applies to the exact recognised code; the source below is unchanged.',
  walkthrough:'For (2,17): append 9 → temp=8,n=1; append 8 → n=0; while(n--) evaluates 0, executes no body and leaves n=-1; output 98. For (2,3): append 3 → n=1; the padding loop appends one 0, then stops; output 30. For (2,18): the first loop appends 9 and leaves temp=9,n=1; the remainder branch appends the other 9. The platform requires positive sum; sum=0 is outside its input constraints.',
  time:'O(num), using amortized string appends',space:'O(1) auxiliary scalar state, plus O(num) output'
 }],
 uncertainty:'A reviewed local reference matched this exact problem and captured implementation. The brute method is educational and infeasible at the full constraints. Capture and acceptance do not establish independent mastery; assistance and work outside the capture remain separate. Orbit does not execute generated code during normal analysis.',
 recallPrompt:'Explain the exchange 2(a−b)+2, then trace (2,18). Why is a final remainder of 9 valid, and why does while(n--) leave n=-1 without adding an extra zero?'
 };
 const personalise=(text:string)=>text.replace(/\btemp\b/g,match[3]).replace(/\bn\b/g,match[1]);
 reference.summary=personalise(reference.summary);
 const submitted=reference.editorial[2];submitted.explanation=personalise(submitted.explanation);submitted.walkthrough=personalise(submitted.walkthrough!);
 reference.recallPrompt=personalise(reference.recallPrompt);
 return reference;
}
