// Providers sometimes return a noise marker instead of an empty transcript.
// Treat that as missing speech so it never becomes a coaching question.
export function usableTranscript(value){
 const text=typeof value==='string'?value.trim():'';
 if(/^(?:<(?:noise|silence|inaudible|no speech)>|\[(?:noise|silence|inaudible|blank_audio|background noise|no speech)\])\.?$/i.test(text))return '';
 return text;
}
