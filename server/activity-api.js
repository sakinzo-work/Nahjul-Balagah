import {openDatabase,verifyFirebaseToken} from './study-api.js';

const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff'}});
const readBody=async request=>{try{return await request.json()}catch{return null}};
export async function activityApi(request,env){
 if(new URL(request.url).pathname!=='/api/activity')return json({error:'Not found.'},404);
 if(request.method!=='POST')return json({error:'Method not allowed.'},405);
 const origin=request.headers.get('Origin');if(origin&&origin!==new URL(request.url).origin)return json({error:'Request origin is not allowed.'},403);
 const auth=request.headers.get('Authorization');if(!auth?.startsWith('Bearer '))return json({error:'Sign in to continue.'},401);
 let identity;try{identity=await verifyFirebaseToken(auth.slice(7))}catch{return json({error:'Your sign-in has expired. Please sign in again.'},401)}
 if(!env.MONGODB_URI)return json({error:'Activity storage is not configured.'},503);
 const body=await readBody(request)||{};
 const seconds=Math.max(0,Math.min(300,Number(body.activeSeconds)||0));
 const path=typeof body.path==='string'?body.path.slice(0,180):'/';
 let connection;
 try{
  connection=await openDatabase(env);const now=new Date();
  await connection.db.collection('users').updateOne({_id:identity.sub},{$set:{email:identity.email||null,lastSeenAt:now,lastActiveAt:now,currentPath:path},$setOnInsert:{createdAt:now},$inc:{totalActiveSeconds:seconds}},{upsert:true});
  return json({ok:true});
 }catch(error){console.error('Activity storage unavailable',{name:error?.name||'Error'});return json({error:'Activity storage is temporarily unavailable.'},503)}
 finally{if(connection)await connection.close().catch(()=>{})}
}
export default activityApi;
