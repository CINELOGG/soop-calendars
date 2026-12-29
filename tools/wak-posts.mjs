import {createHash} from 'node:crypto';

// The local Pages copy may lag behind GitHub. Only a verified reconstruction
// is used, including corrections and removals near the front of the list.
export function boardDelta(posts){
 if(!Array.isArray(posts)||!posts.length)throw Error('missing board posts');
 const n=Math.min(posts.length,24);
 return JSON.stringify({v:1,head:posts.slice(0,n),anchor:posts[n]?.[1]??null,
   sha:createHash('sha256').update(JSON.stringify(posts)).digest('hex')})+'\n';
}
