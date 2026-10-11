import test from 'node:test';
import assert from 'node:assert/strict';
import {usableTranscript} from '../shared/voice-transcript.mjs';
test('noise markers never become coaching questions, while actual words and code identifiers remain intact',()=>{
 for(const value of ['<noise>',' [BLANK_AUDIO] ','[background noise]','<silence>',undefined,''])assert.equal(usableTranscript(value),'');
 for(const value of ['How do I reduce noise?','Check nums[i] <= k.','Can you hear me?'])assert.equal(usableTranscript(value),value);
});
