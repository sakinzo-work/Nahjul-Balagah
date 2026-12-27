import {openDatabase,verifyFirebaseToken} from './study-api.js';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff'}});
const allowed=(identity,env)=>{
 const emails=String(env.ADMIN_EMAILS||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean);
 const uids=String(env.ADMIN_UIDS||'').split(',').map(v=>v.trim()).filter(Boolean);
 return Boolean((identity.email&&emails.includes(String(identity.email).toLowerCase()))||uids.includes(identity.sub));
};
export async function adminApi(request,env){
 if(new URL(request.url).pathname!=='/api/admin')return json({error:'Not found.'},404);
 if(request.method!=='GET')return json({error:'Method not allowed.'},405);
 const origin=request.headers.get('Origin');if(origin&&origin!==new URL(request.url).origin)return json({error:'Request origin is not allowed.'},403);
 const auth=request.headers.get('Authorization');if(!auth?.startsWith('Bearer '))return json({error:'Sign in as an administrator.'},401);
 let identity;try{identity=await verifyFirebaseToken(auth.slice(7))}catch{return json({error:'Your sign-in has expired. Please sign in again.'},401)}
 if(!allowed(identity,env))return json({error:'You do not have permission to view this dashboard.'},403);
 if(!env.MONGODB_URI)return json({error:'Cloud database is not configured.'},503);
 let connection;
 try{
  connection=await openDatabase(env);const users=await connection.db.collection('users').find({}, {projection:{_id:1,email:1,createdAt:1,lastSeenAt:1,lastActiveAt:1,totalActiveSeconds:1,currentPath:1}}).sort({lastSeenAt:-1}).limit(500).toArray();
  const now=Date.now();return json({totalUsers:users.length,activeNow:users.filter(u=>u.lastSeenAt&&now-new Date(u.lastSeenAt).getTime()<5*60*1000).length,users:users.map(u=>({id:String(u._id),email:u.email||'Unknown',createdAt:u.createdAt,lastSeenAt:u.lastSeenAt,lastActiveAt:u.lastActiveAt,totalActiveSeconds:Number(u.totalActiveSeconds)||0,currentPath:u.currentPath||'/'}))});
 }catch(error){console.error('Admin storage unavailable',{name:error?.name||'Error'});return json({error:'Admin data is temporarily unavailable.'},503)}
 finally{if(connection)await connection.close().catch(()=>{})}
}
export default adminApi;
