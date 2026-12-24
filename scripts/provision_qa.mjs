// Run locally once after the SQL migration. Never commit or upload service-role credentials.
// Env: DELTA_QA_URL, DELTA_QA_SERVICE_ROLE_KEY, DELTA_QA_PUBLIC_KEY, DELTA_QA_PASSWORD.
// The user must supply credentials through environment variables, not chat.
const env=process.env,base=env.DELTA_QA_URL?.replace(/\/$/,''),service=env.DELTA_QA_SERVICE_ROLE_KEY,publicKey=env.DELTA_QA_PUBLIC_KEY,password=env.DELTA_QA_PASSWORD;
if(!base||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base)||!service||!publicKey||!password||password.length<24)throw Error('Set valid QA environment variables (password minimum 24 characters).');
const personas=['onboarding','speed','longtime','international','sync'];
async function api(path,{key=service,token=key,method='GET',body,prefer}={}){
 const r=await fetch(base+path,{method,headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('QA API failed: '+method+' '+path.split('?')[0]+' HTTP '+r.status);
 return r.status===204?null:await r.json();
}
// Verify migration before creating anything.
await api('/rest/v1/delta_qa_accounts?select=persona&limit=1');
for(const [i,persona] of personas.entries()){
 const email='delta-qa-0'+(i+1)+'@example.com';
 // Existing identities are never overwritten. Only verified QA roster IDs can be reused.
 let roster=await api('/rest/v1/delta_qa_accounts?select=user_id&persona=eq.'+persona);
 let user;
 if(roster.length){
  const existing=await api('/auth/v1/admin/users/'+roster[0].user_id);
  user=existing.user||existing;
  if(user.email!==email||user.app_metadata?.delta_qa_persona!==persona)throw Error('QA roster mismatch for '+persona);
 }else{
  const result=await api('/auth/v1/admin/users',{method:'POST',body:{email,password,email_confirm:true,app_metadata:{delta_qa_persona:persona},user_metadata:{name:'DELTA QA '+persona.toUpperCase(),team:'QA TEST',deltaIdentity:{familyKo:'테스트',givenKo:['가입','스피드','기록','해외','동기화'][i],familyEn:'QA',givenEn:persona,team:'QA TEST'},age14Confirmed:true}}});
  user=result.user||result;
  if(!user.id||user.email!==email||user.app_metadata?.delta_qa_persona!==persona)throw Error('QA account creation not verified');
  await api('/rest/v1/delta_qa_accounts',{method:'POST',body:{user_id:user.id,persona},prefer:'return=minimal'});
 }
 const auth=await api('/auth/v1/token?grant_type=password',{method:'POST',key:publicKey,body:{email,password}});
 if(auth.user?.id!==user.id||!auth.access_token)throw Error('QA authentication not verified');
 await api('/rest/v1/rpc/register_member',{method:'POST',key:publicKey,token:auth.access_token,body:{}});
 await api('/rest/v1/members?user_id=eq.'+user.id,{method:'PATCH',body:{status:'approved'},prefer:'return=minimal'});
 const member=await api('/rest/v1/members?select=user_id,status&user_id=eq.'+user.id);
 if(member.length!==1||member[0].status!=='approved')throw Error('QA approval failed');
 // Assert the account is NOT a production administrator.
 if(await api('/rest/v1/rpc/is_admin',{method:'POST',key:publicKey,token:auth.access_token,body:{}})!==false)throw Error('QA admin check failed');
 if(await api('/rest/v1/rpc/delta_qa_persona',{method:'POST',key:publicKey,token:auth.access_token,body:{}})!==persona)throw Error('QA persona not verified');
 console.log('Verified approved QA persona: '+persona);
}
