// Read-only admin check. Drafts are exported locally, never sent to the server.
window.verifyTeamAdmin=async function(){
 try{
  if(!window.supabase||!navigator.onLine)return false;
  const storage=localStorage.getItem('deltaStaySignedIn')==='0'?sessionStorage:localStorage;
  const client=window.supabase.createClient('https://gvdtazabgrrefbzsrmfh.supabase.co','sb_publishable_dHIELpmMTPAFPGbMqA1E3w_-M5VAltz',{auth:{storage,autoRefreshToken:false,detectSessionInUrl:false,persistSession:true}});
  const {data:{user}}=await client.auth.getUser();
  if(!user)return false;
  const {data,error}=await client.rpc('is_admin');
  if(error||data!==true)return false;
  const revoke=()=>{teamAccess=false;teamEdit=false;splitDraft=null;splitSelection.clear();teamSelected.clear();teamHistory=[];teamMap.clear();syncTeams();rebuild();if(hubReady)render(false)};
  client.auth.onAuthStateChange((event,s)=>{if(!s||s.user.id!==user.id)revoke()});
  window.addEventListener('offline',revoke);
  return true;
 }catch{return false}
}
