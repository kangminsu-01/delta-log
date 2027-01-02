// Server checks admin rights again for each directory save.
window.verifyTeamAdmin=async function(){
 try{
  if(!window.supabase||!navigator.onLine)return false;
  const storage=localStorage.getItem('deltaStaySignedIn')==='0'?sessionStorage:localStorage;
  const client=window.supabase.createClient('https://gvdtazabgrrefbzsrmfh.supabase.co','sb_publishable_dHIELpmMTPAFPGbMqA1E3w_-M5VAltz',{auth:{storage,autoRefreshToken:false,detectSessionInUrl:false,persistSession:true}});
  const {data:{user}}=await client.auth.getUser();
  if(!user)return false;
  const {data,error}=await client.rpc('is_admin');
  if(error||data!==true)return false;
  window.teamAdminId=user.id;
  window.writeTeamDirectory=async(expected_revision,changes)=>{
   const result=await client.rpc('save_hub_teams',{expected_revision,changes}).abortSignal(AbortSignal.timeout(15000));
   if(result.error)throw result.error;
   return result.data;
  };
  const revoke=()=>{
   window.writeTeamDirectory=null;window.teamAdminId=null;
   teamAccess=false;teamEdit=false;splitDraft=null;splitSelection.clear();teamSelected.clear();
   teamHistory=[];teamMap=new Map(publishedTeams);teamNotice='';syncTeams();rebuild();invalidateHubPreviews();if(hubReady)render(false)
  };
  client.auth.onAuthStateChange((event,s)=>{if(!s||s.user.id!==user.id)revoke()});

  return true;
 }catch{return false}
}
