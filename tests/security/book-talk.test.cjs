// League Talk rules (database.rules.json, book/<season>/talk and /reacts).
// Identity = Sportsbook league-code link: book/<season>/links/<owner>/<uid> must equal the pin hash.
const fs=require('node:fs');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {ref,set,get,push,remove,serverTimestamp}=require('firebase/database');
(async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-cte-network',database:{host:'127.0.0.1',port:9000,rules:fs.readFileSync(process.env.CTE_BOOK_RULES||'../../database.rules.json','utf8')}});
 try{
  const S='book/2026',H='a'.repeat(64),J='b'.repeat(64);
  await env.withSecurityRulesDisabled(async c=>{await set(ref(c.database(),S),{pins:{brendan:H,jacob:J,mike:'c'.repeat(64)},links:{brendan:{'uid-b':H},jacob:{'uid-j':J},mike:{'uid-m-stale':'0'.repeat(64)}}});});
  const brendan=env.authenticatedContext('uid-b').database(),jacob=env.authenticatedContext('uid-j').database(),stranger=env.authenticatedContext('uid-x').database(),staleMike=env.authenticatedContext('uid-m-stale').database(),anon=env.unauthenticatedContext().database();
  const T=S+'/talk/2026-12-01-week-12-recap',msg=(owner,text='Dad keeps the mug.')=>({owner,text,at:serverTimestamp()});

  // Reading: any signed-in device (the site signs visitors in anonymously); never unauthenticated.
  await assertSucceeds(get(ref(stranger,S+'/talk')));await assertFails(get(ref(anon,S+'/talk')));
  await assertSucceeds(get(ref(stranger,S+'/reacts')));

  // Posting: only as the owner this device is linked to.
  const mine=push(ref(jacob,T));await assertSucceeds(set(mine,msg('jacob')));
  await assertFails(set(push(ref(jacob,T)),msg('brendan')));            // impersonation
  await assertFails(set(push(ref(stranger,T)),msg('jacob')));           // unlinked device
  await assertFails(set(push(ref(staleMike,T)),msg('mike')));           // code was reset
  await assertFails(set(push(ref(jacob,T)),{owner:'jacob',text:'x',at:1}));               // client-chosen time
  await assertFails(set(push(ref(jacob,T)),msg('jacob','')));                               // empty
  await assertFails(set(push(ref(jacob,T)),msg('jacob','x'.repeat(401))));                // too long
  await assertSucceeds(set(push(ref(jacob,T)),msg('jacob','x'.repeat(400))));
  await assertFails(set(push(ref(jacob,T)),{...msg('jacob'),extra:'nope'}));              // extra fields
  await assertFails(set(push(ref(jacob,S+'/talk/Bad Thread!')),msg('jacob')));           // thread id format
  await assertFails(set(ref(jacob,T+'/'+mine.key),msg('jacob','edited')));               // no edits

  // Deleting: the author or the commissioner (brendan), nobody else.
  const other=push(ref(jacob,T));await assertSucceeds(set(other,msg('jacob','delete me')));
  await assertFails(remove(ref(stranger,T+'/'+other.key)));
  const bm=push(ref(brendan,T));await assertSucceeds(set(bm,msg('brendan','commish')));
  await assertFails(remove(ref(jacob,T+'/'+bm.key)));
  await assertSucceeds(remove(ref(jacob,T+'/'+other.key)));
  await assertSucceeds(remove(ref(brendan,T+'/'+mine.key)));
  await assertFails(remove(ref(jacob,T)));                                                  // no wiping a thread

  // Reactions: one per owner per thread, fixed set, only as yourself.
  const R=S+'/reacts/2026-12-01-week-12-recap';
  await assertSucceeds(set(ref(jacob,R+'/jacob'),'fire'));
  await assertSucceeds(set(ref(jacob,R+'/jacob'),'skull'));
  await assertFails(set(ref(jacob,R+'/brendan'),'trash'));
  await assertFails(set(ref(jacob,R+'/jacob'),'<script>'));
  await assertFails(set(ref(stranger,R+'/jacob'),'fire'));
  await assertSucceeds(set(ref(jacob,R+'/jacob'),null));

  // The new branches open nothing else under book/.
  await assertFails(get(ref(jacob,S+'/pins')));await assertFails(get(ref(jacob,S+'/links')));
  console.log('PASS League Talk rules: linked-owner posting, no impersonation or stale codes, server timestamps, size and shape limits, author/commissioner delete, reaction set, pins/links still private.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
